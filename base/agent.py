import inspect

from abc import ABC
from typing import Any, ClassVar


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
