"""Runway model adapter wrapping existing runway.py logic."""

import uuid

from backend.app.adapters.base import ModelAdapter


class RunwayAdapter(ModelAdapter):
    name = "runway"
    supported_types = ["text_to_video"]

    async def generate(self, node_type: str, params: dict) -> dict:
        """Generate video using Runway API.

        MVP: returns mock placeholder result.
        Production: would call runway.generate_video() and poll for completion.
        """
        prompt = params.get("text", params.get("prompt", ""))
        duration = params.get("duration", 5)
        ratio = params.get("ratio", "16:9")

        # Mock result for MVP
        mock_filename = f"runway_{uuid.uuid4().hex[:8]}.mp4"
        return {
            "adapter": self.name,
            "node_type": node_type,
            "prompt": prompt,
            "duration": duration,
            "ratio": ratio,
            "file": mock_filename,
            "mock": True,
            "status": "mock_completed",
        }

    def get_capabilities(self) -> dict:
        return {
            "name": self.name,
            "supported_types": self.supported_types,
            "models": ["gen4.5", "gen3a_turbo"],
            "parameters": {
                "prompt": {"type": "string", "required": True},
                "image_url": {"type": "string", "required": False},
                "duration": {"type": "integer", "default": 5, "options": [5, 10]},
                "ratio": {"type": "string", "default": "16:9", "options": ["16:9", "9:16"]},
            },
        }
