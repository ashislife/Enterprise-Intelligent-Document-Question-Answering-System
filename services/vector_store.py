import os

from dotenv import load_dotenv
from langchain_community.embeddings import JinaEmbeddings
from langchain_community.vectorstores import FAISS


load_dotenv()


def create_vector_store(chunks):
    if not chunks:
        raise ValueError("Chunks list is empty.")

    api_key = os.getenv("JINA_API_KEY")

    if not api_key:
        raise ValueError("JINA_API_KEY is missing in the .env file.")

    embedding_model = JinaEmbeddings(
        jina_api_key=api_key,
        model_name="jina-embeddings-v5-text-small",
    )

    index_path = "vectorstore/faiss_index"
    if os.path.exists(f"{index_path}/index.faiss"):
        vector_store = FAISS.load_local(
            index_path,
            embedding_model,
            allow_dangerous_deserialization=True,
        )
        vector_store.add_documents(chunks)
    else:
        vector_store = FAISS.from_documents(
            documents=chunks,
            embedding=embedding_model,
        )

    vector_store.save_local(index_path)

    return vector_store
