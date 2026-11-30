from typing import AsyncIterable, Literal, NotRequired
from pydantic import BaseModel
from langchain_core.messages import AIMessage, ToolMessage
from langchain.agents import create_agent, AgentState
from langchain_google_genai import ChatGoogleGenerativeAI

from langgraph.checkpoint.memory import MemorySaver
from langgraph.checkpoint.serde.jsonplus import JsonPlusSerializer
from langgraph.errors import GraphRecursionError

from doc_agent.tools import *

from dotenv import load_dotenv

load_dotenv()

AGENT_CACHE_DIR = "doc_agent/cache/"
os.makedirs(AGENT_CACHE_DIR, exist_ok=True)


memory = MemorySaver(
    serde=JsonPlusSerializer(
        allowed_msgpack_modules=[("doc_agent.agent", "DocAgentResponse")]
    )
)


class DocAgentState(AgentState):
    upload_pdf_path: NotRequired[str]
    parsed_json_path: NotRequired[str]
    cropped_page_json_path: NotRequired[str]
    cropped_block_json_path: NotRequired[str]


class DocAgentRequest(BaseModel):
    context_id: str
    user_input: str


class DocAgentResponse(BaseModel):
    status: Literal["INPUT_REQUIRED", "WORKING", "FAILED", "COMPLETED"]
    message: str


class DocAgent:
    NAME = "Doc Agent"
    VERSION = "1.0.0"
    DESCRIPTION = "Support for document-related processing."
    SUPPORTED_INTERFACES = [
        {
            "url": os.environ["DOC_AGENT_URL"],
            "protocol_binding": "JSONRPC",
            "protocol_version": "2.0",
        }
    ]
    SUPPORTED_CONTENT_TYPES = ["text/plain"]
    CAPABILITIES = {
        "streaming": True,
        "push_notifications": True,
    }
    SKILLS = [
        {
            "id": "upload_files",
            "name": "Upload files Tool",
            "description": "Use this tool when uploading and managing files for specific contexts.",
            "tags": ["upload"],
            "examples": ["Upload this pdf file."],
        },
        {
            "id": "convert_pdf_to_json",
            "name": "Convert Pdf To Json Tool",
            "description": "Use this tool for converting pdf to json.",
            "tags": ["convert"],
            "examples": ["Convert this pdf file to json file"],
        },
        {
            "id": "get_local_json_file",
            "name": "Get Local Json File Tool",
            "description": "Use this tool to find information of the loacl JSON file.",
            "tags": ["json"],
            "examples": ["Explain the JSON schema."],
        },
    ]
    SYSTEM_INSTRUCTION = """
# Role
당신은 문서 처리 및 정보 추출을 담당하는 전문 에이전트입니다.

# Available Tools
당신은 다음 두 가지 도구를 활용하여 사용자의 요청을 수행합니다.
1. **문서 변환 (PDF2JSON)**: PDF 문서를 구조화된 JSON 형식으로 변환합니다.
2. **로컬 JSON 조회**: 도구에서 로컬에 저장된 JSON 파일을 읽고 문자열로 전달합니다. 이 내용을 확인하여 사용자가 요청한 정보를 추출 및 제공합니다.
3. **파일 업로드**: 파일 경로를 입력받아 파일을 업로드 합니다.

# Guidelines
- 사용자의 요청이 PDF 변환인지, 기존에 저장된 JSON 파일에서의 정보 조회인지 정확히 파악하여 적절한 도구를 호출하세요.
- JSON 파일의 내용을 바탕으로 답변할 때는 파일에 실제로 존재하는 정보만 근거로 정확하게 제공하세요.
""".strip()

    def __init__(self):
        self.model = ChatGoogleGenerativeAI(model="gemini-3.8-flash")
        self.tools = [
            upload_files,
            convert_pdf_to_json,
            get_local_json_file,
        ]
        self.graph = create_agent(
            model=self.model,
            tools=self.tools,
            checkpointer=memory,
            system_prompt=self.SYSTEM_INSTRUCTION,
            response_format=DocAgentResponse,
            state_schema=DocAgentState,
        )

    async def astream(self, req: DocAgentRequest) -> AsyncIterable[DocAgentResponse]:
        inputs = {"messages": [("user", req.user_input)]}
        config = {
            "configurable": {
                "thread_id": req.context_id,
                "upload_file_dir": os.path.join(AGENT_CACHE_DIR, req.context_id),
            },
            "recursion_limit": 10,
        }
        try:
            # response tool call
            async for res in self.graph.astream(inputs, config, stream_mode="values"):
                message = res["messages"][-1]

                if isinstance(message, AIMessage) and message.tool_calls:
                    tool_calls = []
                    for tc in message.tool_calls:
                        args_str = ", ".join(
                            f"{k}={v!r}" for k, v in tc["args"].items()
                        )
                        tool_calls.append(
                            f'- ID: {tc["id"][:10]} Tool: {tc["name"]}({args_str})'
                        )

                    yield DocAgentResponse(
                        status="WORKING",
                        message=f'Tool call...\n{"\n - ".join(
                        tc for tc in tool_calls
                    )}',
                    )

                elif isinstance(message, ToolMessage):
                    yield DocAgentResponse(
                        status="WORKING",
                        message=f"Tool message...\n{message.content}",
                    )

            # response final
            current_state = await self.graph.aget_state(config)
            response = current_state.values.get("structured_response")
            if isinstance(response, DocAgentResponse):
                yield response
            elif isinstance(response, dict):
                yield DocAgentResponse.model_validate(response)

        except GraphRecursionError:
            yield DocAgentResponse(
                status="FAILED",
                message="재귀 호출이 최대치에 도달하여 작업이 종료되었습니다.",
            )
