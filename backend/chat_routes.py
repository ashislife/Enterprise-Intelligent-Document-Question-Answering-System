import time
import uuid
from datetime import datetime
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.auth import get_current_user
from backend.database import get_db
from backend.models import Chat, Document, Message, User
from backend.schemas import (
    AskQuestionRequest,
    AttachDocumentsRequest,
    CreateChatRequest,
    UpdateChatRequest,
)
from services.rag_chain import ask_question


router = APIRouter(
    prefix="/api/chats",
    tags=["Chats"],
)


def generate_chat_title(question: str) -> str:
    words = question.strip().split()

    if not words:
        return "Document Conversation"

    title = " ".join(words[:6])

    if len(title) > 60:
        title = title[:60].rstrip()

    return title


def format_document(document: Document) -> dict:
    return {
        "id": document.document_id,
        "name": document.name,
        "type": document.file_type,
        "pages": document.pages,
        "sizeBytes": document.size_bytes,
        "status": document.status,
    }


def format_message(message: Message) -> dict:
    return {
        "id": message.id,
        "role": message.role,
        "content": message.content,
        "created_at": message.created_at,
    }


def format_chat(chat: Chat, include_messages: bool = False) -> dict:
    result = {
        "id": chat.id,
        "title": chat.title,
        "is_starred": chat.is_starred,
        "created_at": chat.created_at,
        "updated_at": chat.updated_at,
        "documents": [
            format_document(document)
            for document in chat.documents
        ],
        "message_count": len(chat.messages),
    }

    if include_messages:
        result["messages"] = [
            format_message(message)
            for message in chat.messages
        ]

    return result


def get_user_chat(
    chat_id: int,
    current_user: User,
    db: Session,
) -> Chat:
    chat = (
        db.query(Chat)
        .filter(
            Chat.id == chat_id,
            Chat.user_id == current_user.id,
        )
        .first()
    )

    if chat is None:
        raise HTTPException(
            status_code=404,
            detail="Chat not found.",
        )

    return chat


def get_owned_documents(
    document_ids: list[str],
    current_user: User,
    db: Session,
) -> list[Document]:
    unique_ids = list(set(document_ids))

    documents = (
        db.query(Document)
        .filter(
            Document.user_id == current_user.id,
            Document.document_id.in_(unique_ids),
        )
        .all()
    )

    if len(documents) != len(unique_ids):
        raise HTTPException(
            status_code=403,
            detail="One or more documents are invalid or do not belong to this user.",
        )

    return documents


def build_citations(source_documents) -> list[dict]:
    if not source_documents:
        return []

    unique_sources = []
    seen = set()

    for source in source_documents:
        metadata = source.metadata

        document_id = metadata.get("document_id", "")
        document_name = (
            metadata.get("document_name")
            or Path(
                str(
                    metadata.get(
                        "source",
                        "Document",
                    )
                )
            ).name
        )

        try:
            page_number = int(
                metadata.get("page", 0)
            ) + 1
        except (TypeError, ValueError):
            page_number = 1

        key = (
            document_id,
            page_number,
        )

        if key in seen:
            continue

        seen.add(key)

        unique_sources.append(
            {
                "documentId": document_id,
                "documentName": document_name,
                "pageNumber": page_number,
                "chunkNumber": int(
                    metadata.get(
                        "chunk_number",
                        0,
                    )
                    or 0
                ),
                "excerpt": source.page_content[:400],
            }
        )

    # Normal QA usually has only a few sources.
    if len(unique_sources) <= 10:
        return [
            {
                "id": f"cit-{uuid.uuid4().hex[:10]}",
                **source,
            }
            for source in unique_sources
        ]

    # For full-document summary, avoid showing
    # hundreds of source cards.
    grouped = {}

    for source in unique_sources:
        key = (
            source["documentId"],
            source["documentName"],
        )

        if key not in grouped:
            grouped[key] = {
                "pages": [],
                "excerpt": source["excerpt"],
            }

        grouped[key]["pages"].append(
            source["pageNumber"]
        )

    citations = []

    for (
        document_id,
        document_name,
    ), data in grouped.items():
        pages = sorted(set(data["pages"]))

        first_page = pages[0]
        last_page = pages[-1]

        page_range = (
            str(first_page)
            if first_page == last_page
            else f"{first_page}-{last_page}"
        )

        citations.append(
            {
                "id": f"cit-{uuid.uuid4().hex[:10]}",
                "documentId": document_id,
                "documentName": document_name,
                "pageNumber": first_page,
                "pageRange": page_range,
                "chunkNumber": 0,
                "excerpt": data["excerpt"],
            }
        )

    return citations


# --------------------------------------------------
# Create chat with first question
# Empty chat will never be created
# --------------------------------------------------

@router.post("", status_code=201)
def create_chat(
    payload: CreateChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    question = payload.question.strip()

    if not question:
        raise HTTPException(
            status_code=400,
            detail="Question cannot be empty.",
        )

    documents = get_owned_documents(
        payload.document_ids,
        current_user,
        db,
    )

    document_ids = [
        document.document_id
        for document in documents
    ]

    started = time.perf_counter()

    try:
        answer, source_documents = ask_question(
            question,
            document_ids,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Question answering failed: {exc}",
        ) from exc

    now = datetime.utcnow()

    chat = Chat(
        user_id=current_user.id,
        title=generate_chat_title(question),
        is_starred=False,
        created_at=now,
        updated_at=now,
    )

    chat.documents = documents

    db.add(chat)
    db.flush()

    user_message = Message(
        chat_id=chat.id,
        role="user",
        content=question,
        created_at=now,
    )

    assistant_message = Message(
        chat_id=chat.id,
        role="assistant",
        content=answer,
        created_at=datetime.utcnow(),
    )

    db.add_all([
        user_message,
        assistant_message,
    ])

    db.commit()
    db.refresh(chat)

    return {
        "chat": format_chat(
            chat,
            include_messages=True,
        ),
        "answer": answer,
        "sources": build_citations(source_documents),
        "responseTimeMs": round(
            (time.perf_counter() - started) * 1000
        ),
    }


# --------------------------------------------------
# List current user's chats
# --------------------------------------------------

@router.get("")
def list_chats(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    chats = (
        db.query(Chat)
        .filter(Chat.user_id == current_user.id)
        .order_by(Chat.updated_at.desc())
        .all()
    )

    return [
        format_chat(chat)
        for chat in chats
    ]


# --------------------------------------------------
# Get one chat
# --------------------------------------------------

@router.get("/{chat_id}")
def get_chat(
    chat_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    chat = get_user_chat(
        chat_id,
        current_user,
        db,
    )

    return format_chat(
        chat,
        include_messages=True,
    )


# --------------------------------------------------
# Rename or star/unstar chat
# --------------------------------------------------

@router.patch("/{chat_id}")
def update_chat(
    chat_id: int,
    payload: UpdateChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    chat = get_user_chat(
        chat_id,
        current_user,
        db,
    )

    if payload.title is not None:
        title = payload.title.strip()

        if not title:
            raise HTTPException(
                status_code=400,
                detail="Chat title cannot be empty.",
            )

        chat.title = title[:255]

    if payload.is_starred is not None:
        chat.is_starred = payload.is_starred

    chat.updated_at = datetime.utcnow()

    db.commit()
    db.refresh(chat)

    return format_chat(chat)


# --------------------------------------------------
# Delete chat
# Documents will not be deleted
# --------------------------------------------------

@router.delete(
    "/{chat_id}",
    status_code=204,
)
def delete_chat(
    chat_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    chat = get_user_chat(
        chat_id,
        current_user,
        db,
    )

    db.delete(chat)
    db.commit()


# --------------------------------------------------
# Attach documents to existing chat
# --------------------------------------------------

@router.post("/{chat_id}/documents")
def attach_documents(
    chat_id: int,
    payload: AttachDocumentsRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    chat = get_user_chat(
        chat_id,
        current_user,
        db,
    )

    documents = get_owned_documents(
        payload.document_ids,
        current_user,
        db,
    )

    existing_document_ids = {
        document.document_id
        for document in chat.documents
    }

    for document in documents:
        if document.document_id not in existing_document_ids:
            chat.documents.append(document)

    chat.updated_at = datetime.utcnow()

    db.commit()
    db.refresh(chat)

    return format_chat(chat)


# --------------------------------------------------
# Remove document only from chat
# Original document will remain in My Documents
# --------------------------------------------------

@router.delete(
    "/{chat_id}/documents/{document_id}",
    status_code=204,
)
def remove_document_from_chat(
    chat_id: int,
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    chat = get_user_chat(
        chat_id,
        current_user,
        db,
    )

    document = next(
        (
            item
            for item in chat.documents
            if item.document_id == document_id
        ),
        None,
    )

    if document is None:
        raise HTTPException(
            status_code=404,
            detail="Document is not attached to this chat.",
        )

    chat.documents.remove(document)
    chat.updated_at = datetime.utcnow()

    db.commit()


# --------------------------------------------------
# Ask question in existing chat
# --------------------------------------------------

@router.post("/{chat_id}/ask")
def ask_in_chat(
    chat_id: int,
    payload: AskQuestionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    chat = get_user_chat(
        chat_id,
        current_user,
        db,
    )

    question = payload.question.strip()

    if not question:
        raise HTTPException(
            status_code=400,
            detail="Question cannot be empty.",
        )

    if not chat.documents:
        raise HTTPException(
            status_code=400,
            detail="Attach at least one document to this chat.",
        )

    document_ids = [
        document.document_id
        for document in chat.documents
    ]

    # Load only this chat's most recent messages. get_user_chat above scopes the
    # chat to current_user, preventing cross-chat and cross-user memory leakage.
    recent_messages = (
        db.query(Message)
        .filter(Message.chat_id == chat.id)
        .order_by(Message.id.desc())
        .limit(10)
        .all()
    )
    recent_messages.reverse()

    conversation_history = [
        {
            "role": message.role,
            "content": message.content,
        }
        for message in recent_messages
    ]

    started = time.perf_counter()

    try:
        answer, source_documents = ask_question(
            question,
            document_ids,
            conversation_history=conversation_history,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Question answering failed: {exc}",
        ) from exc

    now = datetime.utcnow()

    user_message = Message(
        chat_id=chat.id,
        role="user",
        content=question,
        created_at=now,
    )

    assistant_message = Message(
        chat_id=chat.id,
        role="assistant",
        content=answer,
        created_at=datetime.utcnow(),
    )

    chat.updated_at = datetime.utcnow()

    db.add_all([
        user_message,
        assistant_message,
    ])

    db.commit()
    db.refresh(chat)

    return {
        "chat_id": chat.id,
        "answer": answer,
        "sources": build_citations(source_documents),
        "responseTimeMs": round(
            (time.perf_counter() - started) * 1000
        ),
    }
