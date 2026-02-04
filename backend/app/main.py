from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .database import init_db
from .routes.auth import router as auth_router
from .routes.projects import router as projects_router
from .routes.websocket import router as websocket_router

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    await init_db()
    yield
    # Shutdown
    pass


app = FastAPI(
    title=settings.app_name,
    lifespan=lifespan,
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all origins for WebSocket
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(auth_router, prefix="/api")
app.include_router(projects_router, prefix="/api")
app.include_router(websocket_router)


@app.get("/health")
async def health_check():
    return {"status": "healthy"}


@app.get("/api/info")
async def app_info():
    """Get application info."""
    return {
        "name": settings.app_name,
        "projects_base_dir": settings.projects_base_dir,
        "default_model": settings.claude_default_model,
    }
