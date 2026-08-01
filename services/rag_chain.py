import json
import logging
import os
import re
from collections import defaultdict
from enum import Enum
from pathlib import Path

from dotenv import load_dotenv
from langchain_community.embeddings import JinaEmbeddings
from langchain_community.vectorstores import FAISS
from langchain_core.messages import HumanMessage, SystemMessage
from langchain_groq import ChatGroq

from services.retriever import get_retriever


load_dotenv(override=True)

INDEX_PATH = "vectorstore/faiss_index"

MAX_HISTORY_MESSAGES = 10
MAX_MESSAGE_CHARS = 4000
MAX_PARTIAL_SUMMARY_CHARS = 45_000
SUMMARY_GROUP_CHAR_LIMIT = 12_000

REFUSAL = (
    "The uploaded document does not explicitly mention this information."
)

logger = logging.getLogger(__name__)
logger.setLevel(logging.INFO)


class QueryIntent(str, Enum):
    ACKNOWLEDGEMENT = "ACKNOWLEDGEMENT"
    TRANSFORMATION = "TRANSFORMATION"
    DOCUMENT_SUMMARY = "DOCUMENT_SUMMARY"
    CONTEXTUAL_FOLLOW_UP = "CONTEXTUAL_FOLLOW_UP"
    NEW_DOCUMENT_QUESTION = "NEW_DOCUMENT_QUESTION"


ACKNOWLEDGEMENT_RESPONSES = {
    "ok": "Okay!",
    "okay": "Okay!",
    "done": "Okay!",
    "thanks": "You're welcome!",
    "thank you": "You're welcome!",
    "got it": "Great!",
    "understood": "Great!",
    "cool": "Glad to help!",
    "great": "Glad to help!",
    "fine": "Okay!",
    "nice": "Glad to help!",
    "alright": "Okay!",
}


DOCUMENT_SUMMARY_PATTERNS = (
    r"\bsummari[sz]e\s+(this|the|attached|whole|entire)\s+"
    r"(pdf|document|file)\b",
    r"\bsummary\s+of\s+(this|the|attached|whole|entire)\s+"
    r"(pdf|document|file)\b",
    r"\bsummari[sz]e\s+(all|both)\s+"
    r"(pdfs|documents|files)\b",
    r"\b(whole|entire)\s+(pdf|document|file)\s+summary\b",
)


TRANSFORMATION_PATTERNS = (
    r"\b(in short|in brief|short answer|shorter|briefly|brief)\b",
    r"\b(one line|single line|one sentence)\b",
    r"\bsummari[sz]e\s+(it|this|that|above|previous answer)\b",
    r"\b(make|give)\s+(it|this|that|the answer)\s+"
    r"(short|shorter|brief)\b",
    r"\b(simplify|simple language|easy language|easier)\b",
    r"\b(explain simply|explain in simple words)\b",
    r"\b(convert.*points|bullet points|in points|list format)\b",
    r"\b(convert.*table|table format)\b",
    r"\b(translate|translation)\b",
    r"\b(rephrase|rewrite|paraphrase)\b",
    r"\b(expand this|expand it|elaborate this answer)\b",
    r"\b(repeat the answer|repeat it)\b",
)


CONTEXTUAL_PATTERNS = (
    r"\b(first|second|third|fourth|fifth|last|previous|above|earlier)\b",
    r"\b(this|that|it|its|these|those|they|them)\b",
    r"\b(explain more|elaborate|continue)\b",
    r"\b(give|show|provide)\s+(me\s+)?(an?\s+)?examples?\b",
    r"\b(advantages?|disadvantages?|benefits?|limitations?)\b",
    r"\b(compare|difference|differentiate)\b",
    r"^(why|how)\s*[?.!]*$",
    r"^(why|how)\b",
)


def _get_llm():
    api_key = os.getenv("GROQ_API_KEY")

    if not api_key:
        raise ValueError("GROQ_API_KEY is missing in the .env file.")

    return ChatGroq(
        model="openai/gpt-oss-20b",
        temperature=0,
        api_key=api_key,
    )


def _get_embedding_model():
    api_key = os.getenv("JINA_API_KEY")

    if not api_key:
        raise ValueError("JINA_API_KEY is missing in the .env file.")

    return JinaEmbeddings(
        jina_api_key=api_key,
        model_name="jina-embeddings-v5-text-small",
    )


def _message_value(message, key, default=""):
    if isinstance(message, dict):
        return message.get(key, default)

    return getattr(message, key, default)


def _normalise_message(text):
    text = re.sub(
        r"[^\w\s]",
        " ",
        str(text).lower(),
    )

    return re.sub(
        r"\s+",
        " ",
        text,
    ).strip()


def _bounded_history(conversation_history):
    result = []

    for message in (
        conversation_history or []
    )[-MAX_HISTORY_MESSAGES:]:
        role = str(
            _message_value(message, "role", "user")
        ).lower()

        content = str(
            _message_value(message, "content", "")
        ).strip()

        if role not in {"user", "assistant"} or not content:
            continue

        result.append(
            {
                "role": role,
                "content": content[:MAX_MESSAGE_CHARS],
            }
        )

    return result


def _format_history(conversation_history):
    return "\n\n".join(
        (
            "Assistant"
            if message["role"] == "assistant"
            else "User"
        )
        + f": {message['content']}"
        for message in _bounded_history(conversation_history)
    )


def _get_previous_assistant_answer(conversation_history):
    for message in reversed(
        _bounded_history(conversation_history)
    ):
        if message["role"] == "assistant":
            return message["content"]

    return ""


def _fast_acknowledgement(question):
    normalised = _normalise_message(question)
    return ACKNOWLEDGEMENT_RESPONSES.get(normalised)


def _deterministic_intent(question, conversation_history):
    """
    Handle high-confidence intents before asking the LLM classifier.

    This prevents semantic requests such as "define it in one line" from being
    mistaken for simple formatting requests such as "in one line".
    """
    normalised = _normalise_message(question)
    has_history = bool(_bounded_history(conversation_history))

    if normalised in ACKNOWLEDGEMENT_RESPONSES:
        return QueryIntent.ACKNOWLEDGEMENT

    # A request to transform/summarize the previous answer.
    previous_answer_summary = re.search(
        r"\\b(summari[sz]e|shorten|condense)\\s+"
        r"(it|this|that|the previous answer|previous answer|the above|above)\\b",
        normalised,
        flags=re.IGNORECASE,
    )
    if has_history and previous_answer_summary:
        return QueryIntent.TRANSFORMATION

    # Document, chapter, unit, section, topic, or general summary requests.
    if re.search(
        r"\\b(summary|summari[sz]e|overview|synopsis)\\b",
        normalised,
        flags=re.IGNORECASE,
    ):
        return QueryIntent.DOCUMENT_SUMMARY

    # Semantic follow-ups require fresh retrieval, not trimming the old answer.
    # Examples: "define it in one line", "short definition", "what does it mean?"
    if has_history and re.search(
        r"\\b(define|definition|meaning|what does .* mean)\\b",
        normalised,
        flags=re.IGNORECASE,
    ):
        return QueryIntent.CONTEXTUAL_FOLLOW_UP

    # Pure formatting/rewriting of the previous answer.
    transformation_patterns = (
        r"^(in\\s+)?one line$",
        r"^(in\\s+)?single line$",
        r"^(in\\s+)?one sentence$",
        r"^(in\\s+)?short$",
        r"^(in\\s+)?brief$",
        r"^(make\\s+)?(it|this|that|the answer)?\\s*shorter$",
        r"^(make\\s+)?(it|this|that|the answer)?\\s*brief$",
        r"^(bullet points?|in points?|list format)$",
        r"^(convert\\s+(it|this|that)?\\s*to\\s+)?(bullet )?points?$",
        r"^(table format|convert\\s+(it|this|that)?\\s*to\\s+(a\\s+)?table)$",
        r"^(translate|translate\\s+(it|this|that)(\\s+into?\\s+\\w+)?)$",
        r"^(simplify|simplify\\s+(it|this|that)|simple language|easy language)$",
        r"^(rewrite|rephrase|paraphrase)(\\s+(it|this|that))?$",
        r"^(repeat|repeat\\s+(it|this|that|the answer))$",
    )
    if has_history and any(
        re.search(pattern, normalised, flags=re.IGNORECASE)
        for pattern in transformation_patterns
    ):
        return QueryIntent.TRANSFORMATION

    # Context-dependent requests that need query rewriting and retrieval.
    if has_history and re.search(
        r"\\b(this|that|it|its|these|those|they|them|"
        r"first|second|third|fourth|fifth|last|previous|above|earlier|"
        r"why|how|advantages?|disadvantages?|benefits?|limitations?|"
        r"compare|difference|example|explain more|continue|elaborate)\\b",
        normalised,
        flags=re.IGNORECASE,
    ):
        return QueryIntent.CONTEXTUAL_FOLLOW_UP

    return None


def _classify_intent_with_llm(question, conversation_history, llm):
    history = _format_history(conversation_history)

    prompt = f"""
Classify the latest user message into exactly one intent.

Allowed intents:
- ACKNOWLEDGEMENT
- TRANSFORMATION
- DOCUMENT_SUMMARY
- CONTEXTUAL_FOLLOW_UP
- NEW_DOCUMENT_QUESTION

Definitions:

ACKNOWLEDGEMENT:
The message only acknowledges or closes the conversation, such as:
ok, done, thanks, got it, great.

TRANSFORMATION:
The user wants the previous assistant answer reformatted or rewritten without
requesting fresh document facts. Examples:
make it shorter, bullet points, translate it, simplify it, convert to a table,
rewrite it, make the previous answer concise.

DOCUMENT_SUMMARY:
The user wants a summary of the attached document, PDF, file, chapter, unit,
section, or all attached documents. Examples:
summarize this pdf, summarize unit 2, give me a summary, summarize chapter 3,
summarize all attached documents.

CONTEXTUAL_FOLLOW_UP:
The latest message depends on the previous conversation and needs fresh document
retrieval. Examples:
explain the second point, what are its advantages, why, how, define it in one line,
give a one-line definition, what about the previous topic.

NEW_DOCUMENT_QUESTION:
A new standalone question about the attached documents.

Important distinctions:
- "in one line" alone usually means TRANSFORMATION.
- "one line definition", "define it in one line", "short definition", or
  "simple definition" means CONTEXTUAL_FOLLOW_UP because it asks for a fresh,
  semantically complete answer from the document.
- "summarize this pdf", "summarize unit 2", "summary", or "give me a summary"
  means DOCUMENT_SUMMARY.
- Use meaning and conversation context, not only exact keywords.

Recent conversation:
{history or "No previous conversation."}

Latest message:
{question}

Return only valid JSON in this exact shape:
{{"intent":"INTENT_NAME"}}
""".strip()

    response = llm.invoke(
        [
            SystemMessage(
                content="You are a strict intent classifier. Return only JSON."
            ),
            HumanMessage(content=prompt),
        ]
    )

    raw = str(response.content).strip()

    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", raw, flags=re.DOTALL)
        if not match:
            raise ValueError(f"Intent classifier returned invalid JSON: {raw}")
        data = json.loads(match.group(0))

    intent_value = str(data.get("intent", "")).strip().upper()
    return QueryIntent(intent_value)


def _fallback_intent(question, conversation_history):
    normalised = _normalise_message(question)
    has_history = bool(_bounded_history(conversation_history))

    if normalised in ACKNOWLEDGEMENT_RESPONSES:
        return QueryIntent.ACKNOWLEDGEMENT

    if re.search(
        r"\b(summary|summari[sz]e|overview|synopsis)\b",
        normalised,
        flags=re.IGNORECASE,
    ):
        return QueryIntent.DOCUMENT_SUMMARY

    if has_history and re.search(
        r"\b(definition|define|meaning)\b",
        normalised,
        flags=re.IGNORECASE,
    ):
        return QueryIntent.CONTEXTUAL_FOLLOW_UP

    if has_history and re.search(
        r"\b(shorter|brief|bullet|points|table|translate|simplify|rewrite|rephrase|paraphrase)\b",
        normalised,
        flags=re.IGNORECASE,
    ):
        return QueryIntent.TRANSFORMATION

    if has_history and re.search(
        r"\b(this|that|it|its|they|them|first|second|third|previous|above|why|how|advantages|disadvantages|benefits|limitations|compare)\b",
        normalised,
        flags=re.IGNORECASE,
    ):
        return QueryIntent.CONTEXTUAL_FOLLOW_UP

    return QueryIntent.NEW_DOCUMENT_QUESTION


def classify_intent(
    question,
    conversation_history=None,
    llm=None,
):
    normalised = _normalise_message(question)
    has_history = bool(
        _bounded_history(conversation_history)
    )

    # -------------------------
    # 1. ACKNOWLEDGEMENT
    # -------------------------
    if normalised in ACKNOWLEDGEMENT_RESPONSES:
        return QueryIntent.ACKNOWLEDGEMENT

    # -------------------------
    # 2. PURE TRANSFORMATION
    # -------------------------
    if has_history:

        transformation_commands = {
            "in one line",
            "one line",
            "single line",
            "in single line",
            "one sentence",
            "in one sentence",
            "short",
            "shorter",
            "brief",
            "briefly",
            "bullet points",
            "points",
            "in points",
            "table",
            "table format",
            "translate",
            "translate it",
            "translate in hindi",
            "rewrite",
            "rewrite it",
            "rephrase",
            "paraphrase",
            "simplify",
            "simplify it",
            "simple language",
            "easy language",
        }

        if normalised in transformation_commands:
            return QueryIntent.TRANSFORMATION

    # -------------------------
    # 3. SUMMARY
    # -------------------------
    if re.search(
        r"\b(summary|summarize|summarise|overview|synopsis)\b",
        normalised,
        flags=re.IGNORECASE,
    ):
        return QueryIntent.DOCUMENT_SUMMARY

    # -------------------------
    # 4. CONTEXTUAL FOLLOW-UP
    # -------------------------
    if has_history and re.search(
        r"\b("
        r"define|definition|meaning|"
        r"what is it|"
        r"explain|"
        r"why|"
        r"how|"
        r"advantages?|"
        r"benefits?|"
        r"limitations?|"
        r"disadvantages?|"
        r"compare|"
        r"example|"
        r"examples|"
        r"first point|"
        r"second point|"
        r"third point|"
        r"previous point|"
        r"last point|"
        r"its|their|them|that|this"
        r")\b",
        normalised,
        flags=re.IGNORECASE,
    ):
        return QueryIntent.CONTEXTUAL_FOLLOW_UP

    # -------------------------
    # 5. LLM FALLBACK
    # -------------------------
    try:
        return _classify_intent_with_llm(
            question,
            conversation_history,
            llm or _get_llm(),
        )

    except Exception:

        logger.exception(
            "LLM intent classification failed."
        )

        if has_history:
            return QueryIntent.CONTEXTUAL_FOLLOW_UP

        return QueryIntent.NEW_DOCUMENT_QUESTION

def transform_previous_answer(
    instruction,
    conversation_history,
    llm,
):
    previous_answer = _get_previous_assistant_answer(
        conversation_history
    )

    if not previous_answer:
        return None

    prompt = f"""
Transform the previous assistant answer according to the user's latest instruction.

Latest instruction:
{instruction}

Previous assistant answer:
{previous_answer}

Rules:
- Preserve the factual meaning of the previous answer.
- Do not add new facts or outside knowledge.
- Preserve existing citations when possible.
- Follow the requested format exactly.
- If one line is requested, return exactly one concise line.
- If bullet points are requested, return concise bullet points.
- If a table is requested, return a markdown table.
- If translation is requested, translate only the supplied answer.
- Return only the transformed answer.
""".strip()

    response = llm.invoke(
        [
            SystemMessage(
                content=(
                    "Transform only the supplied answer. "
                    "Never introduce additional facts."
                )
            ),
            HumanMessage(content=prompt),
        ]
    )

    return str(response.content).strip()


def rewrite_standalone_query(
    question,
    conversation_history,
    llm,
):
    history = _format_history(conversation_history)

    prompt = f"""
Rewrite the latest follow-up as one complete standalone document-search question.

Resolve:
- omitted subject
- pronouns
- first, second, last or previous point
- references to the previous answer
- words such as this, that, it, they and them
- requested answer form, such as one-line definition, short definition,
  comparison, example, advantages, or step-by-step explanation

Do not answer the question.
Do not add facts.
Return only the standalone question.

Recent conversation:
{history}

Latest follow-up:
{question}
""".strip()

    response = llm.invoke(
        [
            SystemMessage(
                content=(
                    "Rewrite contextual follow-up questions "
                    "into standalone retrieval queries."
                )
            ),
            HumanMessage(content=prompt),
        ]
    )

    rewritten = str(response.content).strip().strip('"')

    rewritten = re.sub(
        r"^(standalone (retrieval )?query|rewritten query)\s*:\s*",
        "",
        rewritten,
        flags=re.IGNORECASE,
    ).strip()

    return rewritten or question.strip()


def _source_label(document):
    metadata = document.metadata

    name = (
        metadata.get("document_name")
        or Path(
            str(metadata.get("source", "Document"))
        ).name
    )

    try:
        page = int(metadata.get("page", 0)) + 1
    except (TypeError, ValueError):
        page = 1

    return name, page


def _format_context(documents):
    sections = []

    for index, document in enumerate(documents, start=1):
        name, page = _source_label(document)

        sections.append(
            f"[Source {index}: {name}, page {page}]\n"
            f"{document.page_content}"
        )

    return "\n\n".join(sections)


def _deduplicate_documents(documents):
    unique_documents = []
    seen = set()

    for document in documents:
        metadata = document.metadata

        key = (
            metadata.get("document_id"),
            metadata.get("page"),
            metadata.get("chunk_number"),
            document.page_content[:150],
        )

        if key in seen:
            continue

        seen.add(key)
        unique_documents.append(document)

    return unique_documents


def _ensure_source_reference(answer, documents):
    text = str(answer).strip()

    if not documents or text == REFUSAL:
        return text

    if re.search(
        r"\[[^\]]+,\s*p\.\s*\d+\]",
        text,
        flags=re.IGNORECASE,
    ):
        return text

    references = []
    seen = set()

    for document in documents:
        name, page = _source_label(document)
        key = (name, page)

        if key in seen:
            continue

        seen.add(key)
        references.append(f"[{name}, p. {page}]")

    if not references:
        return text

    return f"{text}\n\nSources: {' '.join(references)}"


def _load_attached_document_chunks(document_ids):
    if not document_ids:
        return []

    vector_store = FAISS.load_local(
        INDEX_PATH,
        _get_embedding_model(),
        allow_dangerous_deserialization=True,
    )

    selected_ids = set(document_ids)
    documents = []

    stored_documents = getattr(
        vector_store.docstore,
        "_dict",
        {},
    )

    for document in stored_documents.values():
        if (
            document.metadata.get("document_id")
            in selected_ids
        ):
            documents.append(document)

    documents = _deduplicate_documents(documents)

    documents.sort(
        key=lambda document: (
            str(
                document.metadata.get(
                    "document_id",
                    "",
                )
            ),
            int(
                document.metadata.get(
                    "page",
                    0,
                )
                or 0
            ),
            int(
                document.metadata.get(
                    "chunk_number",
                    0,
                )
                or 0
            ),
        )
    )

    return documents


def _group_chunks_for_summary(documents):
    groups = []
    current_group = []
    current_length = 0

    for document in documents:
        content_length = len(document.page_content)

        if (
            current_group
            and current_length + content_length
            > SUMMARY_GROUP_CHAR_LIMIT
        ):
            groups.append(current_group)
            current_group = []
            current_length = 0

        current_group.append(document)
        current_length += content_length

    if current_group:
        groups.append(current_group)

    return groups


def _summary_source_ranges(documents):
    pages_by_document = defaultdict(set)

    for document in documents:
        name, page = _source_label(document)
        pages_by_document[name].add(page)

    references = []

    for name, pages in pages_by_document.items():
        sorted_pages = sorted(pages)

        if not sorted_pages:
            references.append(name)
        elif len(sorted_pages) == 1:
            references.append(
                f"{name}, p. {sorted_pages[0]}"
            )
        else:
            references.append(
                f"{name}, pp. "
                f"{sorted_pages[0]}–{sorted_pages[-1]}"
            )

    return references


def summarize_documents(
    question,
    document_ids,
    llm,
):
    documents = _load_attached_document_chunks(
        document_ids
    )

    if not documents:
        return REFUSAL, []

    groups = _group_chunks_for_summary(documents)
    partial_summaries = []

    for group_number, group in enumerate(
        groups,
        start=1,
    ):
        context = _format_context(group)

        prompt = f"""
Summarize this section of the attached document.

User request:
{question}

Document section:
{context}

Rules:
- Use only the supplied content.
- Do not infer or add outside information.
- Capture the important topics, definitions, methods and conclusions.
- Avoid unnecessary details and repetition.
- Keep important technical terminology.
- Return a concise but informative partial summary.
""".strip()

        response = llm.invoke(
            [
                SystemMessage(
                    content=(
                        "Summarize only the supplied "
                        "document evidence."
                    )
                ),
                HumanMessage(content=prompt),
            ]
        )

        partial_summaries.append(
            f"Section {group_number}:\n"
            f"{response.content}"
        )

    combined = "\n\n".join(partial_summaries)

    if len(combined) > MAX_PARTIAL_SUMMARY_CHARS:
        combined = combined[
            :MAX_PARTIAL_SUMMARY_CHARS
        ]

    final_prompt = f"""
Create one structured final summary from the partial summaries.

User request:
{question}

Partial summaries:
{combined}

Use this structure when relevant:

# Overview
# Main Topics
# Important Concepts and Techniques
# Applications
# Challenges or Limitations
# Key Takeaways

Rules:
- Cover the whole attached document.
- Include only sections supported by the document.
- Do not invent missing sections.
- Do not add outside knowledge.
- Do not repeat the same information.
- Keep the answer concise but complete.
- Return only the final summary.
""".strip()

    response = llm.invoke(
        [
            SystemMessage(
                content=(
                    "Create a complete but concise summary "
                    "using only the supplied partial summaries."
                )
            ),
            HumanMessage(content=final_prompt),
        ]
    )

    answer = str(response.content).strip()
    source_ranges = _summary_source_ranges(documents)

    if source_ranges:
        answer += (
            "\n\nSources: "
            + " | ".join(source_ranges)
        )

    return answer, documents


def _answer_from_retrieved_context(
    original_question,
    retrieval_query,
    documents,
    conversation_history,
    intent,
    llm,
):
    documents = _deduplicate_documents(documents)
    context = _format_context(documents)
    history = _format_history(conversation_history)

    prompt = f"""
Answer the latest user question using only the retrieved document context.

Intent:
{intent.value}

Original user question:
{original_question}

Standalone retrieval question:
{retrieval_query}

Recent conversation:
{history or "No previous conversation."}

Retrieved document context:
{context or "No relevant context was retrieved."}

GROUNDING RULES:

1. Use only the retrieved document context.
2. You may summarize, combine, compare, or rephrase facts that are supported
   by the retrieved context.
3. Do not invent facts and do not use outside or pretrained knowledge.
4. Do not relabel unrelated concepts. For example, do not present
   applications as advantages unless the document supports that relation.
5. Answer the user's actual request directly. If a definition is requested,
   provide a clean definition instead of merely shortening an earlier answer.
6. If the requested information is not supported by the retrieved context,
   reply exactly:
"{REFUSAL}"
7. Follow the user's requested length, language, and format.
8. Cite supporting evidence as [document name, p. N].
9. Do not repeat the previous answer unless explicitly requested.
""".strip()

    response = llm.invoke(
        [
            SystemMessage(
                content=(
                    "You are a strictly grounded document QA "
                    "assistant. Never infer or guess."
                )
            ),
            HumanMessage(content=prompt),
        ]
    )

    return _ensure_source_reference(
        response.content,
        documents,
    )


def ask_question(
    question,
    document_ids=None,
    conversation_history=None,
):
    original_question = question.strip()

    if not original_question:
        raise ValueError("Question cannot be empty.")

    history = _bounded_history(
        conversation_history
    )

    acknowledgement = _fast_acknowledgement(
        original_question
    )

    if acknowledgement:
        logger.info("Intent: ACKNOWLEDGEMENT")
        return acknowledgement, []

    llm = _get_llm()

    intent = classify_intent(
        original_question,
        history,
        llm=llm,
    )

    logger.info("Intent: %s", intent.value)
    logger.info(
        "Original query: %s",
        original_question,
    )

    if intent == QueryIntent.ACKNOWLEDGEMENT:
        return (
            ACKNOWLEDGEMENT_RESPONSES.get(
                _normalise_message(
                    original_question
                ),
                "Okay!",
            ),
            [],
        )

    if intent == QueryIntent.TRANSFORMATION:
        transformed = transform_previous_answer(
            original_question,
            history,
            llm,
        )

        if transformed:
            logger.info(
                "Retrieval skipped for transformation."
            )
            return transformed, []

        intent = QueryIntent.CONTEXTUAL_FOLLOW_UP

    if intent == QueryIntent.DOCUMENT_SUMMARY:
        logger.info(
            "Loading attached chunks for document summary."
        )

        return summarize_documents(
            original_question,
            document_ids,
            llm,
        )

    if intent == QueryIntent.CONTEXTUAL_FOLLOW_UP:
        retrieval_query = rewrite_standalone_query(
            original_question,
            history,
            llm,
        )
    else:
        retrieval_query = original_question

    logger.info(
        "Retrieval query: %s",
        retrieval_query,
    )

    retriever = get_retriever(
        document_ids
    )

    documents = retriever.invoke(
        retrieval_query
    )

    documents = _deduplicate_documents(
        documents
    )

    answer = _answer_from_retrieved_context(
        original_question=original_question,
        retrieval_query=retrieval_query,
        documents=documents,
        conversation_history=history,
        intent=intent,
        llm=llm,
    )

    return answer, documents