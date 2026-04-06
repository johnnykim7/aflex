"""OpenAI model adapter for image generation."""

import uuid

from backend.app.adapters.base import ModelAdapter


class OpenAIAdapter(ModelAdapter):
    name = "openai"
    supported_types = ["text_to_image", "image_to_image"]

    async def generate(self, node_type: str, params: dict) -> dict:
        """Generate image using OpenAI API.

        MVP: returns mock placeholder result.
        Production: would call OpenAI DALL-E / GPT-Image API.
        """
        prompt = params.get("text", params.get("prompt", ""))
        size = params.get("size", "1024x1024")

        # Mock result for MVP
        mock_filename = f"openai_{uuid.uuid4().hex[:8]}.png"
        return {
            "adapter": self.name,
            "node_type": node_type,
            "prompt": prompt,
            "size": size,
            "file": mock_filename,
            "mock": True,
            "status": "mock_completed",
        }

    def get_capabilities(self) -> dict:
        return {
            "name": self.name,
            "supported_types": self.supported_types,
            "models": ["dall-e-3", "gpt-image-1"],
            "parameters": {
                "prompt": {"type": "string", "required": True},
                "size": {
                    "type": "string",
                    "default": "1024x1024",
                    "options": ["1024x1024", "1792x1024", "1024x1792"],
                },
                "quality": {
                    "type": "string",
                    "default": "standard",
                    "options": ["standard", "hd"],
                },
            },
        }
