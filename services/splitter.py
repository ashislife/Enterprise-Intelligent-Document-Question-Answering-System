import re
from langchain_text_splitters import RecursiveCharacterTextSplitter


def split_documents(documents):
    # Clean extracted text
    for doc in documents:
        doc.page_content = re.sub(r"\s+", " ", doc.page_content).strip()

    splitter = RecursiveCharacterTextSplitter(
        chunk_size=1000,
        chunk_overlap=200,
    )

    chunks = splitter.split_documents(documents)

    if not chunks:
        raise ValueError("No chunks were created from the documents.")

    return chunks