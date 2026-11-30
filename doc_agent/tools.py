import os
import json
import shutil
from typing import Annotated

from langchain_core.tools import tool, InjectedToolCallId
from langchain_core.messages import ToolMessage
from langchain_core.runnables import RunnableConfig

from langgraph.prebuilt import InjectedState
from langgraph.types import Command

from doc_agent.engines.pdf.pymupdf import (
    extract_blocks,
    merge_blocks,
    filter_blocks,
    crop_blocks,
)
from doc_agent.utils import json_dump, json_load


@tool
def upload_files(
    config: RunnableConfig,
    tool_call_id: Annotated[str, InjectedToolCallId],
    input_pdf_path: str,
):
    """Use this tool when uploading and managing files for specific contexts.
    Args:
        input_pdf_path: input pdf file path.
    Returns:
        None
    """
    filename = os.path.basename(input_pdf_path)
    upload_file_dir = config["configurable"]["upload_file_dir"]
    os.makedirs(upload_file_dir, exist_ok=True)

    upload_pdf_path = os.path.join(upload_file_dir, filename)
    shutil.copy(input_pdf_path, upload_pdf_path)

    return Command(
        update={
            "upload_pdf_path": upload_pdf_path,
            "messages": [
                ToolMessage(
                    content=f"Successfully uploaded {filename}.",
                    tool_call_id=tool_call_id,
                )
            ],
        }
    )


@tool
def convert_pdf_to_json(
    config: RunnableConfig,
    state: Annotated[dict, InjectedState],
    tool_call_id: Annotated[str, InjectedToolCallId],
    page_indices: list[int] | None = None,
    merge_threshold: float = 10.0,
    eps_threshold: float = 5.0,
) -> None:
    """Use this tool for converting pdf to json.
    Args:
        page_indices: (Optional) Specifies the list of page indices to be parsed. if set to None (default), all pages will be parsed.
        merge_threshold: (Optional)
        eps_threshold: (Optional)
    Returns:
        None
    """

    upload_pdf_path = state["upload_pdf_path"]
    parsed_json_path = upload_pdf_path.replace(".pdf", ".raw.json")
    cropped_page_json_path = upload_pdf_path.replace(".pdf", ".crop.pge.json")
    cropped_block_json_path = upload_pdf_path.replace(".pdf", ".crop.blk.json")

    blocks = extract_blocks(upload_pdf_path, page_indices)
    blocks = merge_blocks(blocks, threshold=merge_threshold)
    blocks = filter_blocks(blocks, eps=eps_threshold)
    json_dump(parsed_json_path, blocks)
    update = {
        "parsed_json_path": parsed_json_path,
        "messages": [
            ToolMessage(
                content='Successfully converted pdf file. check json path key "parsed_json_path" by get_local_json_file() tool',
                tool_call_id=tool_call_id,
            )
        ],
    }

    if page_indices:
        crop_page = crop_blocks(upload_pdf_path, blocks, mode="page")
        json_dump(cropped_page_json_path, crop_page)
        update["cropped_page_json_path"] = cropped_page_json_path

        crop_block = crop_blocks(upload_pdf_path, blocks, mode="block")
        json_dump(cropped_block_json_path, crop_block)
        update["cropped_block_json_path"] = cropped_block_json_path

    return Command(update=update)


@tool
def get_local_json_file(
    config: RunnableConfig,
    state: Annotated[dict, InjectedState],
    json_path_key: str,
    page_index: int = 0,
) -> str:
    """Use this tool to find information of the loacl JSON file.
    Args:
        json_path_key: The key in the state that stores the JSON path. ex) parsed_json_path
        page_index: (Optional) Do not arbitrarily add or subtract 1; use the input exactly as received. Specifies the page index to be passed to the LLM. default set is 0.
    Returns:
        A JSON dumped string.
    """
    try:
        if json_path_key not in state:
            raise KeyError(f"{json_path_key} is not in state.")

        jsonpath = state[json_path_key]
        if not os.path.exists(jsonpath):
            raise FileNotFoundError(f"{jsonpath} is not exist.")

        data = json_load(jsonpath)
        data = [d for d in data if d["page_index"] == page_index]

        return json.dumps(data, ensure_ascii=False, indent=2)

    except Exception as e:
        return f"Can not get json file: {e}"
