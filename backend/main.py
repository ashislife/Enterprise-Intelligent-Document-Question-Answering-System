import time
import uuid
from datetime import datetime
from pathlib import Path
from backend.chat_routes import router as chat_router
from backend.database import Base, engine, get_db

from fastapi import (
    Depends,
    FastAPI,
    File,
    HTTPException,
    UploadFile,
)
from fastapi.middleware.cors import CORSMiddleware

from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.auth import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from backend.database import get_db
from backend.models import Document, User
from backend.schemas import (
    LoginRequest,
    RegisterRequest,
    TokenResponse,
)
from services.loader import load_document
from services.rag_chain import ask_question
from services.splitter import split_documents
from services.vector_store import create_vector_store


ROOT = Path(__file__).resolve().parents[1]
UPLOAD_DIR = ROOT / "data" / "uploads"

SUPPORTED_EXTENSIONS = {".pdf", ".docx", ".txt"}
MAX_FILE_SIZE = 50 * 1024 * 1024


app = FastAPI(
    title="Enterprise Intelligent Document Question Answering System API",
    version="1.0.0",
)
Base.metadata.create_all(bind=engine)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://enterprise-intelligent-document-que.vercel.app",
    ],
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(chat_router)

class QuestionRequest(BaseModel):
    question: str
    document_ids: list[str] | None = None


def format_document(document: Document) -> dict:
    uploaded_at = document.uploaded_at or datetime.now()

    return {
        "id": document.document_id,
        "name": document.name,
        "type": document.file_type,
        "size": f"{document.size_bytes / (1024 * 1024):.1f} MB",
        "sizeBytes": document.size_bytes,
        "pages": document.pages,
        "chunks": document.chunks,
        "uploadDate": uploaded_at.strftime("%Y-%m-%d %H:%M"),
        "uploadedAt": int(uploaded_at.timestamp() * 1000),
        "status": document.status,
    }


@app.get("/api/health")
def health():
    return {"status": "ok"}


# --------------------------------------------------
# Authentication
# --------------------------------------------------

@app.post(
    "/api/auth/register",
    response_model=TokenResponse,
    status_code=201,
)
def register(
    payload: RegisterRequest,
    db: Session = Depends(get_db),
):
    full_name = payload.full_name.strip()
    email = payload.email.lower().strip()

    if not full_name:
        raise HTTPException(
            status_code=400,
            detail="Full name cannot be empty.",
        )

    if len(payload.password) < 8:
        raise HTTPException(
            status_code=400,
            detail="Password must contain at least 8 characters.",
        )

    existing_user = (
        db.query(User)
        .filter(User.email == email)
        .first()
    )

    if existing_user:
        raise HTTPException(
            status_code=400,
            detail="Email is already registered.",
        )

    user = User(
        full_name=full_name,
        email=email,
        hashed_password=hash_password(payload.password),
    )

    db.add(user)
    db.commit()
    db.refresh(user)

    return {
        "access_token": create_access_token(user.id),
        "token_type": "bearer",
    }


@app.post(
    "/api/auth/login",
    response_model=TokenResponse,
)
def login(
    payload: LoginRequest,
    db: Session = Depends(get_db),
):
    email = payload.email.lower().strip()

    user = (
        db.query(User)
        .filter(User.email == email)
        .first()
    )

    if not user or not verify_password(
        payload.password,
        user.hashed_password,
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password.",
        )

    return {
        "access_token": create_access_token(user.id),
        "token_type": "bearer",
    }


@app.get("/api/auth/me")
def get_me(
    current_user: User = Depends(get_current_user),
):
    return {
        "id": current_user.id,
        "full_name": current_user.full_name,
        "email": current_user.email,
        "created_at": current_user.created_at,
    }


# --------------------------------------------------
# User-Specific Documents
# --------------------------------------------------

@app.get("/api/documents")
def list_documents(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    documents = (
        db.query(Document)
        .filter(Document.user_id == current_user.id)
        .order_by(Document.uploaded_at.desc())
        .all()
    )

    return [
        format_document(document)
        for document in documents
    ]


@app.post(
    "/api/documents",
    status_code=201,
)
async def upload_document(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    original_name = Path(
        file.filename or "document"
    ).name

    extension = Path(original_name).suffix.lower()

    if extension not in SUPPORTED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Only PDF, DOCX, and TXT files are supported.",
        )

    contents = await file.read()

    if not contents:
        raise HTTPException(
            status_code=400,
            detail="The uploaded file is empty.",
        )

    if len(contents) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="The maximum file size is 50 MB.",
        )

    document_id = f"doc-{uuid.uuid4().hex[:12]}"

    user_upload_dir = UPLOAD_DIR / str(current_user.id)
    user_upload_dir.mkdir(
        parents=True,
        exist_ok=True,
    )

    stored_path = (
        user_upload_dir / f"{document_id}{extension}"
    )

    stored_path.write_bytes(contents)

    try:
        pages = load_document(str(stored_path))
        chunks = split_documents(pages)

        for index, chunk in enumerate(
            chunks,
            start=1,
        ):
            chunk.metadata.update(
                document_id=document_id,
                document_name=original_name,
                user_id=current_user.id,
                chunk_number=index,
            )

        create_vector_store(chunks)

    except Exception as exc:
        stored_path.unlink(missing_ok=True)

        raise HTTPException(
            status_code=500,
            detail=f"Document processing failed: {exc}",
        ) from exc

    document = Document(
        document_id=document_id,
        user_id=current_user.id,
        name=original_name,
        file_type=extension.removeprefix("."),
        stored_path=str(stored_path),
        size_bytes=len(contents),
        pages=len(pages),
        chunks=len(chunks),
        status="ready",
    )

    db.add(document)
    db.commit()
    db.refresh(document)

    return format_document(document)


@app.delete(
    "/api/documents/{document_id}",
    status_code=204,
)
def delete_document(
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    document = (
        db.query(Document)
        .filter(
            Document.document_id == document_id,
            Document.user_id == current_user.id,
        )
        .first()
    )

    if document is None:
        raise HTTPException(
            status_code=404,
            detail="Document not found.",
        )

    Path(document.stored_path).unlink(missing_ok=True)

    db.delete(document)
    db.commit()


# --------------------------------------------------
# User-Specific RAG Question
# --------------------------------------------------

@app.post("/api/questions")
def answer_question(
    payload: QuestionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    question = payload.question.strip()

    if not question:
        raise HTTPException(
            status_code=400,
            detail="Question cannot be empty.",
        )

    if not payload.document_ids:
        raise HTTPException(
            status_code=400,
            detail="Select at least one document.",
        )

    owned_documents = (
        db.query(Document)
        .filter(
            Document.user_id == current_user.id,
            Document.document_id.in_(
                payload.document_ids
            ),
        )
        .all()
    )

    owned_document_ids = {
        document.document_id
        for document in owned_documents
    }

    if len(owned_document_ids) != len(
        set(payload.document_ids)
    ):
        raise HTTPException(
            status_code=403,
            detail="One or more documents do not belong to this user.",
        )

    started = time.perf_counter()

    try:
        answer, source_documents = ask_question(
            question,
            list(owned_document_ids),
        )

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Question answering failed: {exc}",
        ) from exc

    citations = []

    for index, source in enumerate(
        source_documents,
        start=1,
    ):
        metadata = source.metadata

        citations.append({
            "id": f"cit-{uuid.uuid4().hex[:10]}",
            "documentId": metadata.get(
                "document_id",
                "",
            ),
            "documentName": (
                metadata.get("document_name")
                or Path(
                    str(
                        metadata.get(
                            "source",
                            "Document",
                        )
                    )
                ).name
            ),
            "pageNumber": (
                int(metadata.get("page", 0)) + 1
            ),
            "chunkNumber": int(
                metadata.get(
                    "chunk_number",
                    index,
                )
            ),
            "relevanceScore": 0,
            "excerpt": source.page_content[:400],
        })

    return {
        "answer": answer,
        "sources": citations,
        "responseTimeMs": round(
            (time.perf_counter() - started) * 1000
        ),
    }