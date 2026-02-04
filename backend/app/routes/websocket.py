import json
import os
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from ..database import get_db
from ..models import Project, Session, Message
from ..services.claude_cli import claude_cli_service, ClaudeEvent
from ..core.security import verify_websocket_token
from ..config import get_settings

settings = get_settings()

router = APIRouter()


async def save_message(
    db: AsyncSession,
    session_id: int,
    role: str,
    content: str,
    tool_name: str = None,
    tool_input: dict = None,
    tool_output: str = None,
    is_error: bool = False,
    cost_usd: str = None,
) -> Message:
    """Save a message to the database."""
    message = Message(
        session_id=session_id,
        role=role,
        content=content,
        tool_name=tool_name,
        tool_input=tool_input,
        tool_output=tool_output,
        is_error=is_error,
        cost_usd=cost_usd,
    )
    db.add(message)
    await db.commit()
    await db.refresh(message)
    return message


async def update_session_claude_id(
    db: AsyncSession,
    session: Session,
    claude_session_id: str,
):
    """Update the Claude session ID for resume support."""
    session.claude_session_id = claude_session_id
    await db.commit()


@router.websocket("/ws/{project_id}")
async def websocket_claude(
    websocket: WebSocket,
    project_id: int,
    token: str = None,
):
    """WebSocket endpoint for Claude CLI interaction."""
    # Verify token
    if not await verify_websocket_token(websocket, token):
        return

    await websocket.accept()

    async for db in get_db():
        try:
            # Get project
            result = await db.execute(
                select(Project).where(Project.id == project_id, Project.is_active == True)
            )
            project = result.scalar_one_or_none()
            if not project:
                await websocket.send_json({"type": "error", "message": "Project not found"})
                await websocket.close()
                return

            # Build full path
            working_dir = os.path.join(settings.projects_base_dir, project.path)
            if not os.path.isdir(working_dir):
                await websocket.send_json({"type": "error", "message": f"Project directory not found: {project.path}"})
                await websocket.close()
                return

            # Send connection confirmation
            await websocket.send_json({
                "type": "connected",
                "project_id": project.id,
                "project_name": project.name,
                "working_dir": working_dir,
            })

            # Current session
            current_session: Session = None

            while True:
                data = await websocket.receive_text()
                message_data = json.loads(data)
                msg_type = message_data.get("type", "prompt")

                if msg_type == "prompt":
                    prompt = message_data.get("prompt", "")
                    session_id = message_data.get("session_id")

                    if not prompt.strip():
                        await websocket.send_json({"type": "error", "message": "Empty prompt"})
                        continue

                    # Get or create session
                    if session_id:
                        result = await db.execute(
                            select(Session)
                            .where(Session.id == session_id, Session.project_id == project_id)
                        )
                        current_session = result.scalar_one_or_none()

                    if not current_session:
                        # Create new session
                        current_session = Session(
                            project_id=project_id,
                            title=prompt[:50] + "..." if len(prompt) > 50 else prompt,
                        )
                        db.add(current_session)
                        await db.commit()
                        await db.refresh(current_session)

                        await websocket.send_json({
                            "type": "session_created",
                            "session_id": current_session.id,
                            "title": current_session.title,
                        })

                    # Save user message
                    await save_message(db, current_session.id, "user", prompt)

                    # Send prompt acknowledgment
                    await websocket.send_json({
                        "type": "prompt_received",
                        "session_id": current_session.id,
                    })

                    # Prepare resume session ID if available
                    resume_id = current_session.claude_session_id

                    # Stream Claude CLI output
                    full_assistant_response = ""
                    async for event in claude_cli_service.run_prompt(
                        prompt=prompt,
                        working_dir=working_dir,
                        session_id=resume_id,
                        model=project.default_model,
                        allowed_tools=project.allowed_tools,
                    ):
                        # Send event to client
                        event_data = {
                            "type": event.type,
                            "subtype": event.subtype,
                            "session_id": event.session_id,
                            "content": event.content,
                            "message": event.message,
                            "tool_name": event.tool_name,
                            "tool_input": event.tool_input,
                            "tool_result": event.tool_result,
                            "cost_usd": event.cost_usd,
                            "is_error": event.is_error,
                        }
                        await websocket.send_json(event_data)

                        # Track assistant text
                        if event.type == "assistant" and event.subtype == "text" and event.content:
                            full_assistant_response += event.content

                        # Save Claude session ID for resume
                        if event.type == "system" and event.subtype == "init" and event.session_id:
                            await update_session_claude_id(db, current_session, event.session_id)

                        # Save tool usage
                        if event.type == "assistant" and event.subtype == "tool_use":
                            await save_message(
                                db,
                                current_session.id,
                                "tool",
                                f"Using {event.tool_name}",
                                tool_name=event.tool_name,
                                tool_input=event.tool_input,
                            )

                        # Save tool result
                        if event.type == "user" and event.subtype == "tool_result":
                            await save_message(
                                db,
                                current_session.id,
                                "tool_result",
                                event.tool_result or "",
                                tool_name=event.tool_name,
                                is_error=event.is_error,
                            )

                        # Save final result with cost
                        if event.type == "system" and event.subtype == "result":
                            if full_assistant_response:
                                await save_message(
                                    db,
                                    current_session.id,
                                    "assistant",
                                    full_assistant_response,
                                    cost_usd=str(event.cost_usd) if event.cost_usd else None,
                                )
                            current_session.status = "completed"
                            await db.commit()

                        # Handle errors
                        if event.is_error:
                            await save_message(
                                db,
                                current_session.id,
                                "error",
                                event.message or "Unknown error",
                                is_error=True,
                            )
                            current_session.status = "error"
                            await db.commit()

                    # Send completion signal
                    await websocket.send_json({
                        "type": "complete",
                        "session_id": current_session.id,
                    })

                elif msg_type == "cancel":
                    # Cancel current operation (future enhancement)
                    await websocket.send_json({"type": "cancelled"})

                elif msg_type == "ping":
                    await websocket.send_json({"type": "pong"})

        except WebSocketDisconnect:
            break
        except Exception as e:
            try:
                await websocket.send_json({"type": "error", "message": str(e)})
            except:
                pass
            break
