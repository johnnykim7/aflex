"""Face swap model adapter for demo purposes."""

import uuid

from backend.app.adapters.base import ModelAdapter

# Demo artist library (licensed/consented)
DEMO_ARTISTS = {
    "artist_01": {"name": "Jisoo Kim", "gender": "F", "style": "K-pop Idol", "image": "/media/artists/artist_01.jpg"},
    "artist_02": {"name": "Minho Park", "gender": "M", "style": "Actor", "image": "/media/artists/artist_02.jpg"},
    "artist_03": {"name": "Yuna Lee", "gender": "F", "style": "Singer", "image": "/media/artists/artist_03.jpg"},
    "artist_04": {"name": "Jihoon Choi", "gender": "M", "style": "Model", "image": "/media/artists/artist_04.jpg"},
}


class FaceSwapAdapter(ModelAdapter):
    name = "faceswap"
    supported_types = ["face_swap"]

    async def generate(self, node_type: str, params: dict) -> dict:
        """Apply face swap to video.

        MVP: returns mock placeholder result.
        Production: would call InsightFace/SimSwap/HeyGen API.
        """
        artist_id = params.get("artist_id")
        mode = params.get("mode", "full")
        blend = params.get("blend", 0.85)

        artist = DEMO_ARTISTS.get(artist_id, {}) if artist_id else {}
        mock_filename = f"faceswap_{uuid.uuid4().hex[:8]}.mp4"

        return {
            "adapter": self.name,
            "node_type": node_type,
            "artist_id": artist_id,
            "artist_name": artist.get("name", "Custom"),
            "mode": mode,
            "blend": blend,
            "file": mock_filename,
            "mock": True,
            "status": "mock_completed",
        }

    def get_capabilities(self) -> dict:
        return {
            "name": self.name,
            "supported_types": self.supported_types,
            "models": ["insightface", "simswap", "heygen"],
            "artists": DEMO_ARTISTS,
            "parameters": {
                "artist_id": {"type": "string", "required": False},
                "mode": {
                    "type": "string",
                    "default": "full",
                    "options": ["full", "expression", "lip_sync"],
                },
                "blend": {"type": "float", "default": 0.85, "min": 0.3, "max": 1.0},
            },
        }
