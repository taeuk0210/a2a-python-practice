import os
import json

from typing import Any

from a2a.types import AgentCard


def json_dump(jsonpath: str, data: dict):
    os.makedirs(os.path.dirname(jsonpath), exist_ok=True)
    with open(jsonpath, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False)


def json_load(jsonpath: str) -> dict | list:
    with open(jsonpath, "r", encoding="utf-8") as f:
        return json.load(f)


def agent_to_agent_card(agent: Any) -> AgentCard:
    return AgentCard(
        name=agent.NAME,
        version=agent.VERSION,
        description=agent.DESCRIPTION,
        supported_interfaces=agent.SUPPORTED_INTERFACES,
        default_input_modes=agent.SUPPORTED_CONTENT_TYPES,
        default_output_modes=agent.SUPPORTED_CONTENT_TYPES,
        capabilities=agent.CAPABILITIES,
        skills=agent.SKILLS,
    )
