from typing import AsyncGenerator
from openai import AsyncOpenAI
from .config import get_settings

settings = get_settings()


class LLMService:
    """Service for interacting with OpenAI API."""

    def __init__(self):
        self.client = AsyncOpenAI(api_key=settings.openai_api_key)
        self.model = settings.openai_model

    async def send_message(self, message: str, conversation_context: list[dict] = None) -> AsyncGenerator[str, None]:
        """
        Send a message to OpenAI and stream the response.
        """
        messages = []

        # Add system message
        messages.append({
            "role": "system",
            "content": "You are a helpful AI assistant. Provide clear, concise, and accurate responses."
        })

        # Add conversation context
        if conversation_context:
            for m in conversation_context[-20:]:  # Last 20 messages for context
                messages.append({
                    "role": m["role"],
                    "content": m["content"]
                })

        # Add current user message
        messages.append({
            "role": "user",
            "content": message
        })

        try:
            stream = await self.client.chat.completions.create(
                model=self.model,
                messages=messages,
                stream=True,
            )

            async for chunk in stream:
                if chunk.choices[0].delta.content:
                    yield chunk.choices[0].delta.content

        except Exception as e:
            yield f"Error: {str(e)}"

    async def send_message_sync(self, message: str, conversation_context: list[dict] = None) -> str:
        """Send a message and return the complete response."""
        response_parts = []
        async for part in self.send_message(message, conversation_context):
            response_parts.append(part)
        return "".join(response_parts)


claude_service = LLMService()
