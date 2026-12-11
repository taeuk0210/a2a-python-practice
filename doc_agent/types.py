from typing import Literal, NotRequired

from pydantic import BaseModel
from langchain.agents import AgentState


class DocAgentState(AgentState):
    upload_file_dir: NotRequired[str]
    input_pdf_path: NotRequired[str]
    parsed_json_path: NotRequired[str]
    cropped_json_path: NotRequired[str]
    grouped_json_path: NotRequired[str]
    corrected_json_path: NotRequired[str]


class DocAgentRequest(BaseModel):
    context_id: str
    user_input: str


class DocAgentResponse(BaseModel):
    status: Literal["INPUT_REQUIRED", "WORKING", "FAILED", "COMPLETED"]
    message: str
