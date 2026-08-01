import os

from dotenv import load_dotenv
from langchain_community.embeddings import JinaEmbeddings
from langchain_community.vectorstores import FAISS


load_dotenv()

INDEX_PATH = "vectorstore/faiss_index"


def get_retriever(document_ids=None):
    api_key = os.getenv("JINA_API_KEY")

    if not api_key:
        raise ValueError("JINA_API_KEY is missing in the .env file.")

    embedding_model = JinaEmbeddings(
        jina_api_key=api_key,
        model_name="jina-embeddings-v5-text-small",
    )

    vector_store = FAISS.load_local(
        INDEX_PATH,
        embedding_model,
        allow_dangerous_deserialization=True,
    )

    # MMR gives relevant but less repetitive chunks.
    search_kwargs = {
        "k": 5,
        "fetch_k": 20,
        "lambda_mult": 0.7,
    }

    if document_ids:
        search_kwargs["filter"] = {
            "document_id": {
                "$in": list(set(document_ids))
            }
        }

    return vector_store.as_retriever(
        search_type="mmr",
        search_kwargs=search_kwargs,
    )