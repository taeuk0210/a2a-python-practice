from typing import Literal, Annotated

from pydantic import BaseModel
from langchain.agents import AgentState


class DocArtifact(BaseModel):
    step: str
    filename: str
    description: str


def _upsert(
    items: list[DocArtifact],
    add: list[DocArtifact],
) -> list[DocArtifact]:
    artifact_map = {e["filename"]: e for e in items}
    for a in add:
        artifact_map[a["filename"]] = a
    return list(artifact_map.values())


class DocAgentState(AgentState):
    upload_file_dir: str
    artifacts: Annotated[list[DocArtifact], _upsert]


class DocAgentRequest(BaseModel):
    context_id: str
    user_input: str


class DocAgentResponse(BaseModel):
    status: Literal["INPUT_REQUIRED", "WORKING", "FAILED", "COMPLETED"]
    message: str
