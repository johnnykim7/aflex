"""Abstract base class for model adapters."""

from abc import ABC, abstractmethod


class ModelAdapter(ABC):
    name: str
    supported_types: list[str]

    @abstractmethod
    async def generate(self, node_type: str, params: dict) -> dict:
        """Execute generation and return result dict with file paths."""
        pass

    @abstractmethod
    def get_capabilities(self) -> dict:
        """Return adapter capabilities and parameter schemas."""
        pass
