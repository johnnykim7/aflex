"""Adapter registry for managing model adapters."""

from backend.app.adapters.base import ModelAdapter


class AdapterRegistry:
    _adapters: dict[str, ModelAdapter] = {}

    @classmethod
    def register(cls, adapter: ModelAdapter):
        cls._adapters[adapter.name] = adapter

    @classmethod
    def get(cls, name: str) -> ModelAdapter | None:
        return cls._adapters.get(name)

    @classmethod
    def get_for_type(cls, node_type: str) -> ModelAdapter | None:
        for adapter in cls._adapters.values():
            if node_type in adapter.supported_types:
                return adapter
        return None

    @classmethod
    def list_all(cls) -> list[ModelAdapter]:
        return list(cls._adapters.values())
