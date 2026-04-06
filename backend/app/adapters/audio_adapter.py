"""Audio model adapter for music/speech generation."""

import uuid

from backend.app.adapters.base import ModelAdapter


class AudioAdapter(ModelAdapter):
    name = "audio"
    supported_types = ["text_to_audio", "text_to_speech"]

    async def generate(self, node_type: str, params: dict) -> dict:
        """Generate audio using AI API.

        MVP: returns mock placeholder result.
        Production: would call Suno / ElevenLabs / OpenAI TTS API.
        """
        prompt = params.get("text", params.get("prompt", ""))

        if node_type == "text_to_audio":
            model = params.get("model", "suno")
            duration = params.get("duration", 30)
            genre = params.get("genre", "auto")
            mock_filename = f"audio_{uuid.uuid4().hex[:8]}.mp3"
            return {
                "adapter": self.name,
                "node_type": node_type,
                "model": model,
                "prompt": prompt,
                "duration": duration,
                "genre": genre,
                "file": mock_filename,
                "mock": True,
                "status": "mock_completed",
            }

        elif node_type == "text_to_speech":
            model = params.get("model", "elevenlabs")
            voice = params.get("voice", "default")
            speed = params.get("speed", 1.0)
            mock_filename = f"tts_{uuid.uuid4().hex[:8]}.mp3"
            return {
                "adapter": self.name,
                "node_type": node_type,
                "model": model,
                "text": prompt,
                "voice": voice,
                "speed": speed,
                "file": mock_filename,
                "mock": True,
                "status": "mock_completed",
            }

        return {"error": f"Unsupported node_type: {node_type}"}

    def get_capabilities(self) -> dict:
        return {
            "name": self.name,
            "supported_types": self.supported_types,
            "models": {
                "text_to_audio": ["suno", "udio", "musicgen"],
                "text_to_speech": ["elevenlabs", "openai_tts"],
            },
            "parameters": {
                "text_to_audio": {
                    "prompt": {"type": "string", "required": True},
                    "duration": {"type": "integer", "default": 30, "options": [15, 30, 60, 120]},
                    "genre": {"type": "string", "default": "auto", "options": ["auto", "pop", "cinematic", "electronic", "ambient", "hiphop", "classical"]},
                },
                "text_to_speech": {
                    "text": {"type": "string", "required": True},
                    "voice": {"type": "string", "default": "default"},
                    "speed": {"type": "float", "default": 1.0, "min": 0.5, "max": 2.0},
                },
            },
        }
