from pydantic import BaseModel
from datetime import datetime
from typing import Optional, Any


# ============ Project Schemas ============

class ProjectBase(BaseModel):
    name: str
    path: str
    description: Optional[str] = None
    default_model: str = "sonnet"
    allowed_tools: str = "all"


class ProjectCreate(ProjectBase):
    pass


class ProjectUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    default_model: Optional[str] = None
    allowed_tools: Optional[str] = None
    is_active: Optional[bool] = None


class ProjectResponse(ProjectBase):
    id: int
    is_active: bool
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


# ============ Session Schemas ============

class SessionBase(BaseModel):
    project_id: int
    title: Optional[str] = None


class SessionCreate(SessionBase):
    pass


class SessionResponse(SessionBase):
    id: int
    claude_session_id: Optional[str] = None
    status: str
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class SessionWithMessages(SessionResponse):
    messages: list["MessageResponse"] = []


# ============ Message Schemas ============

class MessageBase(BaseModel):
    role: str
    content: str


class MessageCreate(MessageBase):
    session_id: int
    tool_name: Optional[str] = None
    tool_input: Optional[dict] = None
    tool_output: Optional[str] = None
    is_error: bool = False
    cost_usd: Optional[str] = None


class MessageResponse(MessageBase):
    id: int
    session_id: int
    tool_name: Optional[str] = None
    tool_input: Optional[dict] = None
    tool_output: Optional[str] = None
    is_error: bool
    cost_usd: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


# ============ WebSocket Schemas ============

class WSPromptRequest(BaseModel):
    """WebSocket request to send a prompt."""
    type: str = "prompt"
    prompt: str
    session_id: Optional[int] = None  # For resume


class WSEventResponse(BaseModel):
    """WebSocket response event."""
    type: str  # system, assistant, user, error
    subtype: Optional[str] = None
    session_id: Optional[str] = None
    content: Optional[str] = None
    message: Optional[str] = None
    tool_name: Optional[str] = None
    tool_input: Optional[dict] = None
    tool_result: Optional[str] = None
    cost_usd: Optional[float] = None
    is_error: bool = False


# ============ Directory Listing ============

class DirectoryItem(BaseModel):
    name: str
    path: str
    is_directory: bool


class DirectoryListResponse(BaseModel):
    path: str
    items: list[DirectoryItem]


# ============ Legacy Schemas (for backward compatibility) ============

class ConversationBase(BaseModel):
    title: Optional[str] = None


class ConversationCreate(ConversationBase):
    pass


class ConversationResponse(ConversationBase):
    id: int
    created_at: datetime
    updated_at: Optional[datetime] = None
    is_active: bool

    class Config:
        from_attributes = True


class ConversationWithMessages(ConversationResponse):
    messages: list[MessageResponse] = []


class ChatRequest(BaseModel):
    message: str
    conversation_id: Optional[int] = None


class ChatResponse(BaseModel):
    conversation_id: int
    message: MessageResponse
    response: MessageResponse
