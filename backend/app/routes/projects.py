import os
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from ..database import get_db
from ..models import Project, Session
from ..schemas import (
    ProjectCreate,
    ProjectUpdate,
    ProjectResponse,
    SessionCreate,
    SessionResponse,
    SessionWithMessages,
    DirectoryItem,
    DirectoryListResponse,
)
from ..core.security import get_current_user
from ..config import get_settings

settings = get_settings()

router = APIRouter(prefix="/projects", tags=["projects"])


# ============ Directory Listing ============

@router.get("/directories", response_model=DirectoryListResponse)
async def list_directories(
    path: str = "",
    _: str = Depends(get_current_user),
):
    """List directories under the base projects directory."""
    base_dir = settings.projects_base_dir
    full_path = os.path.join(base_dir, path) if path else base_dir

    # Security: ensure path is within base directory
    real_path = os.path.realpath(full_path)
    if not real_path.startswith(os.path.realpath(base_dir)):
        raise HTTPException(status_code=403, detail="Access denied")

    if not os.path.isdir(real_path):
        raise HTTPException(status_code=404, detail="Directory not found")

    items = []
    try:
        for entry in os.scandir(real_path):
            # Skip hidden files/directories
            if entry.name.startswith("."):
                continue
            items.append(DirectoryItem(
                name=entry.name,
                path=os.path.join(path, entry.name) if path else entry.name,
                is_directory=entry.is_dir(),
            ))
    except PermissionError:
        raise HTTPException(status_code=403, detail="Permission denied")

    # Sort: directories first, then alphabetically
    items.sort(key=lambda x: (not x.is_directory, x.name.lower()))

    return DirectoryListResponse(path=path, items=items)


# ============ Projects CRUD ============

@router.get("", response_model=list[ProjectResponse])
async def list_projects(
    db: AsyncSession = Depends(get_db),
    _: str = Depends(get_current_user),
):
    """List all projects."""
    result = await db.execute(
        select(Project).where(Project.is_active == True).order_by(Project.name)
    )
    return result.scalars().all()


@router.post("", response_model=ProjectResponse)
async def create_project(
    project: ProjectCreate,
    db: AsyncSession = Depends(get_db),
    _: str = Depends(get_current_user),
):
    """Create a new project."""
    # Verify path exists
    full_path = os.path.join(settings.projects_base_dir, project.path)
    if not os.path.isdir(full_path):
        raise HTTPException(
            status_code=400,
            detail=f"Directory does not exist: {project.path}"
        )

    # Check for duplicate path
    result = await db.execute(
        select(Project).where(Project.path == project.path)
    )
    if result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Project with this path already exists")

    db_project = Project(**project.model_dump())
    db.add(db_project)
    await db.commit()
    await db.refresh(db_project)
    return db_project


@router.get("/{project_id}", response_model=ProjectResponse)
async def get_project(
    project_id: int,
    db: AsyncSession = Depends(get_db),
    _: str = Depends(get_current_user),
):
    """Get a project by ID."""
    result = await db.execute(
        select(Project).where(Project.id == project_id)
    )
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return project


@router.patch("/{project_id}", response_model=ProjectResponse)
async def update_project(
    project_id: int,
    project_update: ProjectUpdate,
    db: AsyncSession = Depends(get_db),
    _: str = Depends(get_current_user),
):
    """Update a project."""
    result = await db.execute(
        select(Project).where(Project.id == project_id)
    )
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    update_data = project_update.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(project, key, value)

    await db.commit()
    await db.refresh(project)
    return project


@router.delete("/{project_id}")
async def delete_project(
    project_id: int,
    db: AsyncSession = Depends(get_db),
    _: str = Depends(get_current_user),
):
    """Delete a project (soft delete)."""
    result = await db.execute(
        select(Project).where(Project.id == project_id)
    )
    project = result.scalar_one_or_none()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    project.is_active = False
    await db.commit()
    return {"status": "deleted"}


# ============ Sessions CRUD ============

@router.get("/{project_id}/sessions", response_model=list[SessionResponse])
async def list_sessions(
    project_id: int,
    db: AsyncSession = Depends(get_db),
    _: str = Depends(get_current_user),
):
    """List all sessions for a project."""
    result = await db.execute(
        select(Session)
        .where(Session.project_id == project_id)
        .order_by(Session.updated_at.desc())
    )
    return result.scalars().all()


@router.post("/{project_id}/sessions", response_model=SessionResponse)
async def create_session(
    project_id: int,
    session: SessionCreate,
    db: AsyncSession = Depends(get_db),
    _: str = Depends(get_current_user),
):
    """Create a new session for a project."""
    # Verify project exists
    result = await db.execute(
        select(Project).where(Project.id == project_id)
    )
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Project not found")

    db_session = Session(project_id=project_id, title=session.title)
    db.add(db_session)
    await db.commit()
    await db.refresh(db_session)
    return db_session


@router.get("/{project_id}/sessions/{session_id}", response_model=SessionWithMessages)
async def get_session(
    project_id: int,
    session_id: int,
    db: AsyncSession = Depends(get_db),
    _: str = Depends(get_current_user),
):
    """Get a session with all messages."""
    result = await db.execute(
        select(Session)
        .options(selectinload(Session.messages))
        .where(Session.id == session_id, Session.project_id == project_id)
    )
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    return session


@router.delete("/{project_id}/sessions/{session_id}")
async def delete_session(
    project_id: int,
    session_id: int,
    db: AsyncSession = Depends(get_db),
    _: str = Depends(get_current_user),
):
    """Delete a session."""
    result = await db.execute(
        select(Session).where(Session.id == session_id, Session.project_id == project_id)
    )
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    await db.delete(session)
    await db.commit()
    return {"status": "deleted"}
