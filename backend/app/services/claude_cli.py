import asyncio
import json
import os
from typing import AsyncGenerator, Optional
from dataclasses import dataclass
from enum import Enum

from ..config import get_settings

settings = get_settings()


class EventType(str, Enum):
    """Claude CLI stream-json event types."""
    SYSTEM = "system"
    ASSISTANT = "assistant"
    USER = "user"
    RESULT = "result"


@dataclass
class ClaudeEvent:
    """Parsed Claude CLI stream event."""
    type: str
    subtype: Optional[str] = None
    session_id: Optional[str] = None
    message: Optional[str] = None
    content: Optional[str] = None
    tool_name: Optional[str] = None
    tool_input: Optional[dict] = None
    tool_result: Optional[str] = None
    cost_usd: Optional[float] = None
    is_error: bool = False
    raw: Optional[dict] = None


class ClaudeCLIService:
    """Service for running Claude Code CLI commands."""

    def __init__(self):
        self.active_processes: dict[str, asyncio.subprocess.Process] = {}

    async def run_prompt(
        self,
        prompt: str,
        working_dir: str,
        session_id: Optional[str] = None,
        model: Optional[str] = None,
        allowed_tools: Optional[str] = None,
    ) -> AsyncGenerator[ClaudeEvent, None]:
        """
        Run a prompt through Claude CLI and stream events.

        Args:
            prompt: The user's prompt
            working_dir: Working directory for the CLI
            session_id: Optional session ID for --resume
            model: Optional model override
            allowed_tools: Optional allowed tools override
        """
        cmd = [
            "claude",
            "-p", prompt,
            "--output-format", "stream-json",
            "--verbose",
        ]

        # Resume existing session
        if session_id:
            cmd.extend(["--resume", session_id])

        # Model selection
        effective_model = model or settings.claude_default_model
        cmd.extend(["--model", effective_model])

        # Allowed tools
        effective_tools = allowed_tools or settings.claude_allowed_tools
        if effective_tools and effective_tools != "all":
            cmd.extend(["--allowedTools", effective_tools])

        # Verify working directory exists
        if not os.path.isdir(working_dir):
            yield ClaudeEvent(
                type="error",
                message=f"Working directory does not exist: {working_dir}",
                is_error=True,
            )
            return

        try:
            process = await asyncio.create_subprocess_exec(
                *cmd,
                cwd=working_dir,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
                env={**os.environ, "TERM": "xterm-256color"},
            )

            process_id = f"{working_dir}:{id(process)}"
            self.active_processes[process_id] = process

            # Read stdout line by line
            async for line in self._read_lines(process.stdout):
                event = self._parse_event(line)
                if event:
                    yield event

            # Wait for process to complete
            await process.wait()

            # Check for errors
            if process.returncode != 0:
                stderr = await process.stderr.read()
                yield ClaudeEvent(
                    type="error",
                    message=f"Process exited with code {process.returncode}: {stderr.decode()}",
                    is_error=True,
                )

            # Cleanup
            if process_id in self.active_processes:
                del self.active_processes[process_id]

        except FileNotFoundError:
            yield ClaudeEvent(
                type="error",
                message="Claude CLI not found. Make sure 'claude' is installed and in PATH.",
                is_error=True,
            )
        except Exception as e:
            yield ClaudeEvent(
                type="error",
                message=f"Error running Claude CLI: {str(e)}",
                is_error=True,
            )

    async def _read_lines(self, stream: asyncio.StreamReader) -> AsyncGenerator[str, None]:
        """Read lines from stream asynchronously."""
        while True:
            line = await stream.readline()
            if not line:
                break
            yield line.decode("utf-8").strip()

    def _parse_event(self, line: str) -> Optional[ClaudeEvent]:
        """Parse a stream-json line into a ClaudeEvent."""
        if not line:
            return None

        try:
            data = json.loads(line)
        except json.JSONDecodeError:
            # Not JSON, might be raw output
            return ClaudeEvent(type="raw", content=line, raw={"line": line})

        event_type = data.get("type", "unknown")

        # System events (init, result)
        if event_type == "system":
            subtype = data.get("subtype")
            if subtype == "init":
                return ClaudeEvent(
                    type="system",
                    subtype="init",
                    session_id=data.get("session_id"),
                    message=f"Session started: {data.get('session_id', 'unknown')}",
                    raw=data,
                )
            elif subtype == "result":
                return ClaudeEvent(
                    type="system",
                    subtype="result",
                    session_id=data.get("session_id"),
                    cost_usd=data.get("cost_usd"),
                    message=f"Session complete. Cost: ${data.get('cost_usd', 0):.4f}",
                    raw=data,
                )

        # Assistant message events
        elif event_type == "assistant":
            subtype = data.get("subtype")
            if subtype == "text":
                return ClaudeEvent(
                    type="assistant",
                    subtype="text",
                    content=data.get("text", ""),
                    raw=data,
                )
            elif subtype == "tool_use":
                return ClaudeEvent(
                    type="assistant",
                    subtype="tool_use",
                    tool_name=data.get("name"),
                    tool_input=data.get("input"),
                    message=f"Using tool: {data.get('name')}",
                    raw=data,
                )

        # User/tool result events
        elif event_type == "user":
            subtype = data.get("subtype")
            if subtype == "tool_result":
                return ClaudeEvent(
                    type="user",
                    subtype="tool_result",
                    tool_name=data.get("name"),
                    tool_result=data.get("result"),
                    is_error=data.get("is_error", False),
                    raw=data,
                )

        # Unknown event type
        return ClaudeEvent(
            type=event_type,
            raw=data,
        )

    async def cancel(self, process_id: str) -> bool:
        """Cancel a running process."""
        if process_id in self.active_processes:
            process = self.active_processes[process_id]
            process.terminate()
            try:
                await asyncio.wait_for(process.wait(), timeout=5.0)
            except asyncio.TimeoutError:
                process.kill()
            del self.active_processes[process_id]
            return True
        return False


# Global service instance
claude_cli_service = ClaudeCLIService()
