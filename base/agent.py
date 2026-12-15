import inspect

from abc import ABC
from typing import Any, ClassVar

from a2a.types import AgentCard


class BaseAgent(ABC):
    NAME: ClassVar[str]
    VERSION: ClassVar[str]
    DESCRIPTION: ClassVar[str]
    SUPPORTED_INTERFACES: ClassVar[list[dict[str, Any]]]
    SUPPORTED_CONTENT_TYPES: ClassVar[list[str]]
    CAPABILITIES: ClassVar[dict[str, Any]]
    SKILLS: ClassVar[list[dict[str, Any]]]

    _REQUIRED_FIELDS: ClassVar[tuple[str, ...]] = (
        "NAME",
        "VERSION",
        "DESCRIPTION",
        "SUPPORTED_INTERFACES",
        "SUPPORTED_CONTENT_TYPES",
        "CAPABILITIES",
        "SKILLS",
    )

    def __init_subclass__(cls, **kwargs: Any) -> None:
        super().__init_subclass__(**kwargs)

        if inspect.isabstract(cls):
            return

        missing = [
            field
            for field in cls._REQUIRED_FIELDS
            if not hasattr(cls, field) or getattr(cls, field) is None
        ]
        if missing:
            raise TypeError(
                f"Class '{cls.__name__}' must define required static fields: "
                f"{', '.join(missing)}"
            )

    @property
    def agent_card(self):
        return AgentCard(
            name=self.NAME,
            version=self.VERSION,
            description=self.DESCRIPTION,
            supported_interfaces=self.SUPPORTED_INTERFACES,
            default_input_modes=self.SUPPORTED_CONTENT_TYPES,
            default_output_modes=self.SUPPORTED_CONTENT_TYPES,
            capabilities=self.CAPABILITIES,
            skills=self.SKILLS,
        )
