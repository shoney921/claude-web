#!/bin/bash

# Claude Code Web Dashboard - Start Script
# This script starts all required services

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}╭─────────────────────────────────────╮${NC}"
echo -e "${GREEN}│   Claude Code Web Dashboard         │${NC}"
echo -e "${GREEN}╰─────────────────────────────────────╯${NC}"
echo ""

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo -e "${RED}Error: Docker is not running. Please start Docker first.${NC}"
    exit 1
fi

# Check if Claude CLI is installed
if ! command -v claude &> /dev/null; then
    echo -e "${RED}Error: Claude CLI is not installed.${NC}"
    echo "Install it with: npm install -g @anthropic-ai/claude-code"
    exit 1
fi

# Load environment variables
if [ -f "$PROJECT_DIR/.env" ]; then
    export $(grep -v '^#' "$PROJECT_DIR/.env" | xargs)
    echo -e "${GREEN}✓${NC} Loaded environment variables"
else
    echo -e "${YELLOW}Warning: .env file not found. Using defaults.${NC}"
fi

# Function to cleanup on exit
cleanup() {
    echo ""
    echo -e "${YELLOW}Shutting down...${NC}"

    # Kill backend if running
    if [ ! -z "$BACKEND_PID" ]; then
        echo "Stopping backend (PID: $BACKEND_PID)..."
        kill $BACKEND_PID 2>/dev/null || true
    fi

    # Stop Docker services
    echo "Stopping Docker services..."
    docker compose -f "$PROJECT_DIR/docker-compose.yml" down

    echo -e "${GREEN}✓${NC} Shutdown complete"
}

trap cleanup EXIT

# Start Docker services (DB, Nginx)
echo ""
echo -e "${GREEN}Starting Docker services...${NC}"
docker compose -f "$PROJECT_DIR/docker-compose.yml" up -d

# Wait for PostgreSQL to be ready
echo -e "${GREEN}Waiting for PostgreSQL...${NC}"
until docker exec claude_web_db pg_isready -U postgres > /dev/null 2>&1; do
    sleep 1
done
echo -e "${GREEN}✓${NC} PostgreSQL is ready"

# Build frontend if dist doesn't exist or --build flag is passed
if [ ! -d "$PROJECT_DIR/frontend/dist" ] || [ "$1" = "--build" ]; then
    echo ""
    echo -e "${GREEN}Building frontend...${NC}"
    cd "$PROJECT_DIR/frontend"
    npm install
    npm run build
    echo -e "${GREEN}✓${NC} Frontend built"
fi

# Create Python virtual environment if it doesn't exist
if [ ! -d "$PROJECT_DIR/backend/venv" ]; then
    echo ""
    echo -e "${GREEN}Creating Python virtual environment...${NC}"
    python3 -m venv "$PROJECT_DIR/backend/venv"
    echo -e "${GREEN}✓${NC} Virtual environment created"
fi

# Install Python dependencies
echo ""
echo -e "${GREEN}Installing Python dependencies...${NC}"
source "$PROJECT_DIR/backend/venv/bin/activate"
pip install -r "$PROJECT_DIR/backend/requirements.txt" -q
echo -e "${GREEN}✓${NC} Dependencies installed"

# Start backend
echo ""
echo -e "${GREEN}Starting backend server...${NC}"
cd "$PROJECT_DIR/backend"
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload &
BACKEND_PID=$!
echo -e "${GREEN}✓${NC} Backend started (PID: $BACKEND_PID)"

# Wait for backend to be ready
echo -e "${GREEN}Waiting for backend...${NC}"
until curl -s http://localhost:8000/health > /dev/null 2>&1; do
    sleep 1
done
echo -e "${GREEN}✓${NC} Backend is ready"

echo ""
echo -e "${GREEN}╭─────────────────────────────────────╮${NC}"
echo -e "${GREEN}│   All services started!             │${NC}"
echo -e "${GREEN}╰─────────────────────────────────────╯${NC}"
echo ""
echo -e "Dashboard: ${GREEN}http://localhost${NC}"
echo -e "Backend:   ${GREEN}http://localhost:8000${NC}"
echo ""
echo -e "Press ${YELLOW}Ctrl+C${NC} to stop all services"
echo ""

# Keep script running
wait $BACKEND_PID
