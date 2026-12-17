import os
import shutil
from typing import AsyncIterable

from langchain_core.messages import AIMessage, ToolMessage
from langchain.agents import create_agent
from langchain_google_genai import ChatGoogleGenerativeAI

from langgraph.checkpoint.memory import MemorySaver
from langgraph.checkpoint.serde.jsonplus import JsonPlusSerializer
from langgraph.errors import GraphRecursionError

from base.agent import BaseAgent
from doc_agent.tools import (
    check_artifacts_tool,
    check_json_tool,
    upload_file_tool,
    group_block_by_vlm_tool,
    crop_block_from_pdf_tool,
    correct_block_by_vlm_tool,
    parse_block_from_pdf_tool,
)
from doc_agent.types import *
from doc_agent.prompts import SYSTEM_INSTRUCTION

from dotenv import load_dotenv

load_dotenv()

DOC_AGENT_CACHE = os.environ["DOC_AGENT_CACHE"]
if os.path.exists(DOC_AGENT_CACHE):
    shutil.rmtree(DOC_AGENT_CACHE)
os.makedirs(DOC_AGENT_CACHE, exist_ok=True)


memory = MemorySaver(
    serde=JsonPlusSerializer(
        allowed_msgpack_modules=[("doc_agent.types", "DocAgentResponse")]
    )
)


class DocAgent(BaseAgent):
    NAME = "Doc Agent"
    VERSION = "1.0.0"
    DESCRIPTION = "Support for document-related processing."
    SUPPORTED_INTERFACES = [
        {
            "url": os.environ["DOC_AGENT_A2A_URL"],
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
            "id": "parse_block_from_pdf_tool",
            "name": "JSON parsing tool",
            "description": "Use this tool for parsing json component from PDF.",
            "tags": ["parsing"],
            "examples": ["parsing this pdf file to json file"],
        },
        {
            "id": "crop_block_from_pdf_tool",
            "name": "Image crop tool",
            "description": "Use this tool for cropping image from PDF with JSON information.",
            "tags": ["cropping"],
            "examples": ["Crop this pdf file with this JSON"],
        },
        {
            "id": "group_block_by_vlm_tool",
            "name": "VLM grouping tool",
            "description": "Use this tool for grouping blocks by VLM processing.",
            "tags": ["grouping"],
            "examples": ["grouping this blocks"],
        },
        {
            "id": "correct_block_by_vlm_tool",
            "name": "VLM correcting tool",
            "description": "Use this tool for correcting text by VLM processing.",
            "tags": ["correcting"],
            "examples": ["Correct this JSON blocks"],
        },
    ]

    def __init__(self):
        self.model = ChatGoogleGenerativeAI(model="gemini-3.8-flash")
        self.tools = [
            upload_file_tool,
            check_artifacts_tool,
            check_json_tool,
            parse_block_from_pdf_tool,
            crop_block_from_pdf_tool,
            group_block_by_vlm_tool,
            correct_block_by_vlm_tool,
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
            "recursion_limit": 25,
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
