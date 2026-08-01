# 📄 Enterprise Intelligent Document Question Answering System

![Python](https://img.shields.io/badge/Python-3.10-blue)
![FastAPI](https://img.shields.io/badge/FastAPI-Backend-green)
![React](https://img.shields.io/badge/React-Frontend-61DAFB)
![LangChain](https://img.shields.io/badge/LangChain-RAG-orange)
![FAISS](https://img.shields.io/badge/FAISS-VectorDB-purple)
![SQLite](https://img.shields.io/badge/SQLite-Database-blue)
![JWT](https://img.shields.io/badge/JWT-Authentication-red)


## ⭐ Key Highlights

- Enterprise-level RAG architecture
- Multi-user authentication using JWT
- User-specific document isolation
- Semantic search using Jina Embeddings
- FAISS vector database
- Context-aware conversational memory
- Multiple document support
- Source-grounded answers with page citations
- Intelligent follow-up question handling
- Modern React + FastAPI architecture


# 📄 Enterprise Intelligent Document Question Answering System

An enterprise-grade **Retrieval-Augmented Generation (RAG)** application that enables users to upload documents, ask natural language questions, and receive context-aware answers grounded in the uploaded content.

The system combines **FastAPI**, **React**, **LangChain**, **FAISS**, **Groq LLM**, and **Jina Embeddings** to deliver fast, accurate, and source-cited responses while maintaining complete user isolation through secure authentication.

---

## ✨ Features

- 🔐 Secure JWT Authentication
- 👤 Multi-user isolated workspace
- 📂 Upload PDF, DOCX, and TXT documents
- 📚 Intelligent document indexing using FAISS
- 🧠 Retrieval-Augmented Generation (RAG)
- 💬 Context-aware conversational chat
- 📄 Multiple documents within the same conversation
- 🔍 Semantic document retrieval
- 📑 Source citation with page numbers
- 📝 Document summarization
- ✂️ Answer transformation
  - One-line answer
  - Short answer
  - Bullet points
  - Simplified explanation
- 🔄 Follow-up question understanding
- 📜 Persistent chat history
- ⚡ FastAPI REST API backend
- 🎨 Modern React frontend
- 🗄 SQLite database
- 🚀 Production-ready architecture

---

# 📌 Problem Statement

Large Language Models possess strong reasoning capabilities but cannot reliably answer questions about private documents without additional context.

This project solves that limitation by implementing a Retrieval-Augmented Generation (RAG) pipeline that retrieves only the relevant portions of uploaded documents before generating responses.

Instead of relying solely on model memory, every response is grounded in the user's uploaded documents.

---

# 🏗 System Architecture

```
                   User
                     │
                     ▼
              React Frontend
                     │
                     ▼
             FastAPI Backend
                     │
         ┌───────────┼────────────┐
         ▼                        ▼
 Authentication             Document Upload
         │                        │
         ▼                        ▼
    SQLite Database         Document Loader
                                     │
                                     ▼
                             Text Chunking
                                     │
                                     ▼
                             Jina Embeddings
                                     │
                                     ▼
                               FAISS Index
                                     │
                                     ▼
                               Top-k Retrieval
                                     │
                                     ▼
                           Groq Large Language Model
                                     │
                                     ▼
                          Source-Cited Final Response
```

---

# 🚀 Tech Stack

## Frontend

- React.js
- Vite
- React Router
- Tailwind CSS
- Lucide Icons

---

## Backend

- FastAPI
- Python
- Uvicorn
- SQLAlchemy
- JWT Authentication

---

## AI Stack

- LangChain
- Groq LLM
- Jina Embeddings
- FAISS Vector Database

---

## Database

- SQLite

---

## Supported Documents

- PDF
- DOCX
- TXT

---

# 📸 Application Screenshots

## Login Page

![Login](screenshots/login.png)

---

## Register Page

![Register](screenshots/register.png)

---

## Dashboard

![Dashboard](screenshots/dashboard.png)

# 📂 Project Structure

```text
Enterprise-Intelligent-Document-Question-Answering-System
│
├── backend/                 # FastAPI backend
├── frontend/                # React frontend
├── services/                # RAG pipeline and business logic
├── utils/                   # Helper utilities
├── vectorstore/             # FAISS vector indexes
├── data/                    # Uploaded documents
├── evaluation/              # Evaluation scripts
├── screenshots/             # Project screenshots
├── logs/                    # Application logs
│
├── app.py
├── run.py
├── requirements.txt
├── README.md
└── .env
```

---

# ⚙ Installation

## 1. Clone Repository

```bash
git clone https://github.com/ashislife/Enterprise-Intelligent-Document-Question-Answering-System.git

cd Enterprise-Intelligent-Document-Question-Answering-System
```

---

## 2. Create Virtual Environment

Windows

```bash
python -m venv venv
```

Activate

```bash
venv\Scripts\activate
```

---

## 3. Install Dependencies

```bash
pip install -r requirements.txt
```

---

# 🔑 Environment Variables

Create a `.env` file in the project root.

```env
GROQ_API_KEY=your_groq_api_key
JWT_SECRET_KEY=your_secret_key
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60
```

---

# ▶ Running the Backend

```bash
python run.py
```

or

```bash
uvicorn backend.main:app --reload
```

Backend:

```
http://127.0.0.1:8000
```

Swagger Documentation:

```
http://127.0.0.1:8000/docs
```

---

# ▶ Running the Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend:

```
http://localhost:5173
```

---

# 👤 Authentication

The application provides secure JWT-based authentication.

Features:

- User Registration
- Secure Login
- Password Hashing
- JWT Access Token
- Protected API Routes
- User Isolation

Each user has:

- Separate uploaded documents
- Separate chat history
- Separate vector index
- Separate workspace

---

# 📂 Document Management

Supported formats:

- PDF
- DOCX
- TXT

Capabilities:

- Upload multiple documents
- Attach multiple documents to one chat
- Continue conversations with existing documents
- Add new documents to existing chats
- Automatic indexing after upload

---

# 💬 Chat Features

- Multi-turn conversation
- Context-aware follow-up
- New Chat
- Chat history
- Starred chats
- Multiple documents per conversation
- Source citations
- Page number references

---

# 🤖 Intelligent Query Handling

The assistant automatically detects user intent.

Supported query types:

- General document questions
- Follow-up questions
- Summarization
- One-line answers
- Short answers
- Bullet points
- Simplification
- Rewrite previous response
- Explanation requests
- Contextual continuation

---

# 🔎 Retrieval Pipeline

1. User uploads document

2. Document is parsed

3. Text is split into chunks

4. Chunks are embedded using Jina Embeddings

5. Embeddings are stored in FAISS

6. User asks a question

7. Retriever fetches relevant chunks

8. Groq LLM generates a grounded answer

9. Source citations are attached

---

# 📡 REST API

Authentication

```
POST /auth/register

POST /auth/login
```

Documents

```
POST /documents/upload

GET /documents

DELETE /documents/{id}
```

Chats

```
POST /chats

GET /chats

GET /chats/{id}
```

Questions

```
POST /questions/ask
```

---

# 🔒 Security

- JWT Authentication
- Password Hashing
- Protected Endpoints
- User-specific Data Isolation
- Secure Document Access
- Environment Variables
- API Key Protection

# 🧠 RAG Workflow

The application follows a Retrieval-Augmented Generation (RAG) pipeline to ensure responses are grounded in uploaded documents rather than relying solely on the language model.

```text
Upload Document
       │
       ▼
Document Loader
       │
       ▼
Text Chunking
       │
       ▼
Jina Embeddings
       │
       ▼
FAISS Vector Store
       │
       ▼
User Question
       │
       ▼
Semantic Retrieval
       │
       ▼
Relevant Chunks
       │
       ▼
Groq LLM
       │
       ▼
Grounded Answer
       │
       ▼
Source Citation + Page Number
```

---

# 🧩 AI Pipeline

## Step 1 — Document Loading

Supported formats:

- PDF
- DOCX
- TXT

The uploaded document is parsed and converted into plain text.

---

## Step 2 — Text Chunking

Large documents are divided into manageable chunks to improve retrieval accuracy.

Each chunk stores metadata such as:

- Document name
- Page number
- Chunk ID

---

## Step 3 — Embedding Generation

Each chunk is converted into a dense vector using **Jina Embeddings**.

These vectors capture semantic meaning rather than simple keywords.

---

## Step 4 — Vector Storage

All embeddings are stored in **FAISS** for efficient similarity search.

---

## Step 5 — Semantic Retrieval

When a user asks a question:

- The query is embedded.
- Similar vectors are retrieved from FAISS.
- Top relevant chunks are selected.

---

## Step 6 — Answer Generation

Only the retrieved chunks are sent to the **Groq LLM**.

The model generates a response strictly based on the retrieved document context.

---

## Step 7 — Source Citation

Every response includes:

- Source document name
- Page number

This improves transparency and reduces hallucinations.

---

# 🗄 Database Schema

The backend uses **SQLite** to manage application data.

Main entities include:

### Users

- User ID
- Full Name
- Email
- Password Hash

---

### Documents

- Document ID
- Owner
- File Name
- Upload Date

---

### Chats

- Chat ID
- User ID
- Title
- Starred Status
- Created At

---

### Messages

- Message ID
- Chat ID
- Role (User / Assistant)
- Message Content
- Timestamp

---

### Chat Documents

Stores the relationship between chats and attached documents.

---

# 📈 Performance Highlights

- Fast semantic retrieval using FAISS
- Context-aware follow-up handling
- Multi-document conversations
- Source-grounded answers
- User-isolated document indexing
- Low-latency response generation

---

# 🚀 Future Improvements

Potential enhancements include:

- OCR support for scanned PDFs
- Image-based document understanding
- Hybrid search (Keyword + Semantic)
- Re-ranking models
- Streaming responses
- Role-based access control
- Cloud object storage integration
- PostgreSQL support
- Docker containerization
- CI/CD pipeline
- Multi-language document support
- Voice interaction

---

# 🚀 Deployment

Backend : Render

Frontend : Vercel

Environment Variables

- GROQ_API_KEY
- JINA_API_KEY
- JWT_SECRET_KEY
- FRONTEND_URL

After deployment, update:

VITE_API_BASE_URL=<Render Backend URL>

### Backend

- Render
- Railway
- Azure App Service
- AWS

### Frontend

- Vercel
- Netlify

### Database

- SQLite (Development)
- PostgreSQL (Production)

---

# 📄 License

This project is intended for educational, research, and portfolio purposes.

---

# 👨‍💻 Author

Ashish Kumar

B.Tech Artificial Intelligence & Machine Learning

GitHub:
https://github.com/ashislife

LinkedIn:
https://www.linkedin.com/in/ashish-kumar-1427342b3/

---

# 🙏 Acknowledgements

This project utilizes the following technologies:

- FastAPI
- React
- LangChain
- Groq
- FAISS
- Jina Embeddings
- SQLite
- SQLAlchemy
- JWT Authentication

---

# ⭐ Support

If you found this project useful:

- Star the repository
- Fork the project
- Share feedback
- Report issues

---

# 📬 Contact

For questions, suggestions, or collaboration, feel free to connect through GitHub or LinkedIn.

---

# 🎯 Conclusion

The **Enterprise Intelligent Document Question Answering System** demonstrates how Retrieval-Augmented Generation (RAG) can be combined with modern web technologies to build a secure, scalable, and context-aware document intelligence platform.

By integrating semantic retrieval, vector search, and large language models, the application provides reliable, source-grounded answers while maintaining complete user isolation and an intuitive user experience.