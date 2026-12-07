from typing import AsyncIterable

from langchain_core.messages import AIMessage, ToolMessage
from langchain.agents import create_agent
from langchain_google_genai import ChatGoogleGenerativeAI

from langgraph.checkpoint.memory import MemorySaver
from langgraph.checkpoint.serde.jsonplus import JsonPlusSerializer
from langgraph.errors import GraphRecursionError

from doc_agent.tools import *
from doc_agent.types import *
from doc_agent.prompts import *

from dotenv import load_dotenv

load_dotenv()

DOC_AGENT_CACHE = os.environ["DOC_AGENT_CACHE"]
os.makedirs(DOC_AGENT_CACHE, exist_ok=True)


memory = MemorySaver(
    serde=JsonPlusSerializer(
        allowed_msgpack_modules=[("doc_agent.agent", "DocAgentResponse")]
    )
)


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
            system_prompt=SYSTEM_INSTRUCTION,
            response_format=DocAgentResponse,
            state_schema=DocAgentState,
        )

    async def astream(self, req: DocAgentRequest) -> AsyncIterable[DocAgentResponse]:
        inputs = {"messages": [("user", req.user_input)]}
        config = {
            "configurable": {
                "thread_id": req.context_id,
                "upload_file_dir": os.path.join(DOC_AGENT_CACHE, req.context_id),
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
