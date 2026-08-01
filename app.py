# from services.loader import load_document
# from services.splitter import split_documents


# documents = load_document("data/sample.pdf")
# chunks = split_documents(documents)

# print("Total pages:", len(documents))
# print("Total chunks:", len(chunks))

# print("\nFirst chunk:\n")
# print(chunks[0].page_content)

# print("\nFirst chunk metadata:\n")
# print(chunks[0].metadata)

#-----------------------------><-----------------------------

# from services.loader import load_document
# from services.splitter import split_documents
# from services.vector_store import create_vector_store


# documents = load_document("data/sample.pdf")

# chunks = split_documents(documents)

# vector_store = create_vector_store(chunks)

# print("Total pages:", len(documents))
# print("Total chunks:", len(chunks))
# print("FAISS vector store created successfully.")


#-----------------------------><-----------------------------
# from services.retriever import get_retriever

# retriever = get_retriever()

# query = "What is a stateful directed graph?"

# docs = retriever.invoke(query)

# for i, doc in enumerate(docs, 1):
#     print(f"\nResult {i}\n")
#     print(doc.page_content)
#     print(doc.metadata)


#-----------------------------><-----------------------------




"""Development entry point for the DocuMind API."""

import uvicorn


if __name__ == "__main__":
    uvicorn.run("backend.main:app", host="127.0.0.1", port=8000, reload=True)
