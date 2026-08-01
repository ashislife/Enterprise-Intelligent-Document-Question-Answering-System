from pydantic import BaseModel, EmailStr, Field


# -----------------------------
# Authentication
# -----------------------------

class RegisterRequest(BaseModel):
    full_name: str
    email: EmailStr
    password: str


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


# -----------------------------
# Chats
# -----------------------------

class CreateChatRequest(BaseModel):
    question: str
    document_ids: list[str] = Field(min_length=1)


class AskQuestionRequest(BaseModel):
    question: str


class UpdateChatRequest(BaseModel):
    title: str | None = None
    is_starred: bool | None = None


class AttachDocumentsRequest(BaseModel):
    document_ids: list[str] = Field(min_length=1)