from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
import json

from .database import get_db
from .models import Conversation, Message
from .schemas import (
    ConversationCreate,
    ConversationResponse,
    ConversationWithMessages,
    ChatRequest,
    ChatResponse,
    MessageResponse,
)
from .claude_service import claude_service

router = APIRouter()


# Conversation endpoints
@router.get("/conversations", response_model=list[ConversationResponse])
async def list_conversations(db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Conversation).order_by(Conversation.updated_at.desc())
    )
    return result.scalars().all()


@router.post("/conversations", response_model=ConversationResponse)
async def create_conversation(
    conversation: ConversationCreate, db: AsyncSession = Depends(get_db)
):
    db_conversation = Conversation(**conversation.model_dump())
    db.add(db_conversation)
    await db.commit()
    await db.refresh(db_conversation)
    return db_conversation


@router.get("/conversations/{conversation_id}", response_model=ConversationWithMessages)
async def get_conversation(conversation_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Conversation)
        .options(selectinload(Conversation.messages))
        .where(Conversation.id == conversation_id)
    )
    conversation = result.scalar_one_or_none()
    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return conversation


@router.delete("/conversations/{conversation_id}")
async def delete_conversation(conversation_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Conversation).where(Conversation.id == conversation_id)
    )
    conversation = result.scalar_one_or_none()
    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found")

    await db.delete(conversation)
    await db.commit()
    return {"status": "deleted"}


# Chat endpoint
@router.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest, db: AsyncSession = Depends(get_db)):
    # Get or create conversation
    context = []
    if request.conversation_id:
        result = await db.execute(
            select(Conversation)
            .options(selectinload(Conversation.messages))
            .where(Conversation.id == request.conversation_id)
        )
        conversation = result.scalar_one_or_none()
        if not conversation:
            raise HTTPException(status_code=404, detail="Conversation not found")
        # Get context from previous messages
        context = [
            {"role": m.role, "content": m.content}
            for m in conversation.messages
        ]
    else:
        conversation = Conversation(title=request.message[:50])
        db.add(conversation)
        await db.commit()
        await db.refresh(conversation)

    # Save user message
    user_message = Message(
        conversation_id=conversation.id,
        role="user",
        content=request.message,
    )
    db.add(user_message)
    await db.commit()
    await db.refresh(user_message)

    # Get response from LLM
    response_text = await claude_service.send_message_sync(request.message, context)

    # Save assistant message
    assistant_message = Message(
        conversation_id=conversation.id,
        role="assistant",
        content=response_text,
    )
    db.add(assistant_message)
    await db.commit()
    await db.refresh(assistant_message)

    return ChatResponse(
        conversation_id=conversation.id,
        message=MessageResponse.model_validate(user_message),
        response=MessageResponse.model_validate(assistant_message),
    )


# WebSocket endpoint for streaming (registered in main.py without /api prefix)
async def websocket_chat(websocket: WebSocket, conversation_id: int):
    await websocket.accept()

    async for db in get_db():
        try:
            # Verify conversation exists
            result = await db.execute(
                select(Conversation)
                .options(selectinload(Conversation.messages))
                .where(Conversation.id == conversation_id)
            )
            conversation = result.scalar_one_or_none()
            if not conversation:
                await websocket.send_json({"error": "Conversation not found"})
                await websocket.close()
                return

            while True:
                data = await websocket.receive_text()
                message_data = json.loads(data)
                user_message_text = message_data.get("message", "")

                # Save user message
                user_message = Message(
                    conversation_id=conversation_id,
                    role="user",
                    content=user_message_text,
                )
                db.add(user_message)
                await db.commit()
                await db.refresh(user_message)

                await websocket.send_json({
                    "type": "user_message",
                    "message": {
                        "id": user_message.id,
                        "role": "user",
                        "content": user_message_text,
                    }
                })

                # Get context
                context = [
                    {"role": m.role, "content": m.content}
                    for m in conversation.messages
                ]

                # Stream response
                full_response = ""
                async for chunk in claude_service.send_message(user_message_text, context):
                    full_response += chunk
                    await websocket.send_json({
                        "type": "stream",
                        "content": chunk,
                    })

                # Save assistant message
                assistant_message = Message(
                    conversation_id=conversation_id,
                    role="assistant",
                    content=full_response,
                )
                db.add(assistant_message)
                await db.commit()
                await db.refresh(assistant_message)

                await websocket.send_json({
                    "type": "complete",
                    "message": {
                        "id": assistant_message.id,
                        "role": "assistant",
                        "content": full_response,
                    }
                })

        except WebSocketDisconnect:
            break
        except Exception as e:
            await websocket.send_json({"error": str(e)})
            break
