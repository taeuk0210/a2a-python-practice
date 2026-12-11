import os
import json
import shutil
from typing import Annotated, Literal

from langchain_core.tools import tool, InjectedToolCallId
from langchain_core.messages import ToolMessage
from langchain_core.runnables import RunnableConfig

from langgraph.prebuilt import InjectedState
from langgraph.types import Command

from doc_agent.engines.pdf.pymupdf import parse_block_from_pdf, crop_block_from_pdf
from doc_agent.engines.vlm.google import group_block_by_vlm, correct_block_by_vlm
from doc_agent.utils import json_load


@tool
def upload_file_tool(
    config: RunnableConfig,
    state: Annotated[dict, InjectedState],
    tool_call_id: Annotated[str, InjectedToolCallId],
    upload_pdf_path: str,
):
    """Use this tool when uploading and managing files for specific contexts.
    Args:
        input_pdf_path: input pdf file path.
    Returns:
        None
    """
    filename = os.path.basename(upload_pdf_path)
    upload_file_dir = config["configurable"]["upload_file_dir"]
    os.makedirs(upload_file_dir, exist_ok=True)

    input_pdf_path = os.path.join(upload_file_dir, filename)
    shutil.copy(upload_pdf_path, input_pdf_path)

    return Command(
        update={
            "upload_file_dir": upload_file_dir,
            "input_pdf_path": input_pdf_path,
            "messages": [
                ToolMessage(
                    content=f"Successfully uploaded {filename}.",
                    tool_call_id=tool_call_id,
                )
            ],
        }
    )


@tool
def view_json_tool(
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
        for d in data:
            d.pop("image_url")

        return json.dumps(data, ensure_ascii=False, indent=2)

    except Exception as e:
        return f"Can not get json file: {e}"


@tool
def parse_block_from_pdf_tool(
    state: Annotated[dict, InjectedState],
    tool_call_id: Annotated[str, InjectedToolCallId],
    page_indices: list[int] | None = None,
    merge_threshold: float = 10.0,
    filter_tolerance: float = 2.0,
    image_min_area: float = 2.0,
) -> Command:
    """Convert a PDF into parsed and cropped JSON files.

    Extracts blocks from the PDF, merges nearby blocks, and filters small blocks that
    are sufficiently contained within larger blocks

    Args:
        page_indices: Specific zero-based page indices to parse. This is a list of
            individual page indices, not a page range. If None, all pages are parsed.
        merge_threshold: Maximum distance between blocks for them to be merged.
        filter_tolerance: Coordinate-overlap tolerance used when filtering blocks.
            A smaller block contained within a larger block is filtered when their
            overlap satisfies this tolerance.
        image_min_area: Mininum area that filter image box

    Returns:
        Command. Updates the state with:
            parsed_json_path: Path to the JSON file containing the parsed blocks.
    """

    parsed_json_path = parse_block_from_pdf(
        input_pdf_path=state["input_pdf_path"],
        page_indices=page_indices,
        merge_threshold=merge_threshold,
        filter_tolerance=filter_tolerance,
        image_min_area=image_min_area,
    )

    return Command(
        update={
            "parsed_json_path": parsed_json_path,
            "messages": [
                ToolMessage(
                    content='Successfully converted pdf file. check json path key "parsed_json_path" by view_json_tool',
                    tool_call_id=tool_call_id,
                )
            ],
        }
    )


@tool
def crop_block_from_pdf_tool(
    state: Annotated[dict, InjectedState],
    tool_call_id: Annotated[str, InjectedToolCallId],
    mode: Literal["P", "PO", "B", "PB", "POB"],
) -> Command:
    """Crop a Page, Page with overlay or Block from PDF with JSON.

    Args:
        mode: Specific crop mode
            if "P" in mode, such as "P", "PB" then crop blocks contains "PAGE" cropping
            if "PO" in mode, such as "PO", "POB" then crop blocks contains "PAGE" cropping with block bbox overlay
            if "B" in mode, such as "B", "PB" then crop blocks contains "BLOCK" cropping

    Returns:
        Command. Updates the state with:
            cropped_json_path: Path to the JSON file containing the cropped blocks.
    """

    cropped_json_path = crop_block_from_pdf(
        input_pdf_path=state["input_pdf_path"],
        parsed_json_path=state.get("grouped_json_path") or state["parsed_json_path"],
        mode=mode,
    )

    return Command(
        update={
            "cropped_json_path": cropped_json_path,
            "messages": [
                ToolMessage(
                    content='Successfully cropped pdf file. check json path key "cropped_json_path" by view_json_tool',
                    tool_call_id=tool_call_id,
                )
            ],
        }
    )


@tool
def group_block_by_vlm_tool(
    state: Annotated[dict, InjectedState],
    tool_call_id: Annotated[str, InjectedToolCallId],
) -> Command:
    """Group a JSON block by VLM processing.

    Args:

    Returns:
        Command. Updates the state with:
            grouped_json_path: Path to the JSON file containing the grouped blocks.
    """

    grouped_json_path = group_block_by_vlm(
        parsed_json_path=state["parsed_json_path"],
        cropped_json_path=state["cropped_json_path"],
    )

    return Command(
        update={
            "grouped_json_path": grouped_json_path,
            "messages": [
                ToolMessage(
                    content='Successfully grouped JSON blocks. check json path key "grouped_json_path" by view_json_tool',
                    tool_call_id=tool_call_id,
                )
            ],
        }
    )


@tool
def correct_block_by_vlm_tool(
    state: Annotated[dict, InjectedState],
    tool_call_id: Annotated[str, InjectedToolCallId],
) -> Command:
    """Group a JSON block by VLM processing.

    Args:

    Returns:
        Command. Updates the state with:
            corrected_json_path: Path to the JSON file containing the corrected blocks.
    """

    corrected_json_path = correct_block_by_vlm(
        parsed_json_path=state["grouped_json_path"] or state["parsed_json_path"],
        cropped_json_path=state["cropped_json_path"],
    )

    return Command(
        update={
            "corrected_json_path": corrected_json_path,
            "messages": [
                ToolMessage(
                    content='Successfully corrected JSON blocks. check json path key "grouped_json_path" by view_json_tool',
                    tool_call_id=tool_call_id,
                )
            ],
        }
    )
