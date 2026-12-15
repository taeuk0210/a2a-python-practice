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
from doc_agent.engines.vlm.google import (
    group_block_by_vlm,
    correct_block_by_vlm,
    inspect_block_by_vlm,
)
from doc_agent.utils import json_load


@tool
def check_artifacts_tool(
    config: RunnableConfig,
    state: Annotated[dict, InjectedState],
):
    """Use this tool for checking your upload file list current session.

    Args:

    Returns:
        String, json-dumped filename list.
    """
    upload_file_dir = config["configurable"]["upload_file_dir"]
    os.makedirs(upload_file_dir, exist_ok=True)

    artifacts = state.get("artifacts", [])
    exists = [
        a
        for a in artifacts
        if os.path.exists(os.path.join(upload_file_dir, a["filename"]))
    ]

    return json.dumps(exists, ensure_ascii=False, indent=2)


@tool
def upload_file_tool(
    config: RunnableConfig,
    tool_call_id: Annotated[str, InjectedToolCallId],
    upload_pdf_path: str,
):
    """Use this tool when uploading and managing files for specific contexts.

    Args:
        upload_pdf_path: Input PDF file path to upload.

    Returns:
        Command. Updates the state with uploaded file artifact and tool message.
    """
    upload_file_dir = config["configurable"]["upload_file_dir"]
    filename = os.path.basename(upload_pdf_path)
    os.makedirs(upload_file_dir, exist_ok=True)

    input_pdf_path = os.path.join(upload_file_dir, filename)
    shutil.copy(upload_pdf_path, input_pdf_path)

    return Command(
        update={
            "artifacts": [
                {
                    "step": "upload",
                    "filename": filename,
                    "description": "uploaded filename.",
                }
            ],
            "messages": [
                ToolMessage(
                    content=f"Successfully uploaded {filename}.",
                    tool_call_id=tool_call_id,
                )
            ],
        }
    )


@tool
def check_json_tool(
    config: RunnableConfig,
    json_filename: str,
    page_index: int = 0,
) -> str:
    """Use this tool to find information of the local JSON file.

    Args:
        json_filename: json filename
        page_index: (Optional) use the input exactly as received and Do not arbitrarily add or subtract 1.
            Specifies the page index to be passed to the LLM. default set is 0.

    Returns:
        A JSON dumped string.
    """

    def _truncate_values(obj, max_len: int = 100):
        if isinstance(obj, dict):
            return {k: _truncate_values(v, max_len) for k, v in obj.items()}
        if isinstance(obj, list):
            return [_truncate_values(item, max_len) for item in obj]
        if isinstance(obj, str):
            return f"{obj[:max_len]}...(truncated)" if len(obj) > max_len else obj
        if obj is not None:
            s = str(obj)
            return f"{s[:max_len]}...(truncated)" if len(s) > max_len else obj
        return obj

    jsonpath = os.path.join(config["configurable"]["upload_file_dir"], json_filename)

    data = json_load(jsonpath)
    data = [_truncate_values(d) for d in data if d["page_index"] == page_index]

    return json.dumps(data, ensure_ascii=False, indent=2)


@tool
def parse_block_from_pdf_tool(
    config: RunnableConfig,
    tool_call_id: Annotated[str, InjectedToolCallId],
    pdf_filename: str,
    page_indices: list[int] | None = None,
    merge_threshold: float = 10.0,
    filter_tolerance: float = 2.0,
    image_min_area: float = 2.0,
) -> Command:
    """Convert a PDF into parsed and cropped JSON files.

    Extracts blocks from the PDF, merges nearby blocks, and filters small blocks that
    are sufficiently contained within larger blocks

    Args:
        pdf_filename: Input PDF filename in the upload directory.
        page_indices: Specific zero-based page indices to parse. This is a list of
            individual page indices, not a page range. If None, all pages are parsed.
        merge_threshold: Maximum distance between blocks for them to be merged.
        filter_tolerance: Coordinate-overlap tolerance used when filtering blocks.
            A smaller block contained within a larger block is filtered when their
            overlap satisfies this tolerance.
        image_min_area: Minimum area that filter image box

    Returns:
        Command. Updates the state with:
            artifacts: Appends parsed JSON filename metadata.
    """

    input_pdf_path = os.path.join(
        config["configurable"]["upload_file_dir"], pdf_filename
    )

    parsed_json_path = parse_block_from_pdf(
        input_pdf_path=input_pdf_path,
        page_indices=page_indices,
        merge_threshold=merge_threshold,
        filter_tolerance=filter_tolerance,
        image_min_area=image_min_area,
    )
    filename = os.path.basename(parsed_json_path)

    return Command(
        update={
            "artifacts": [
                {
                    "step": "parse",
                    "filename": filename,
                    "description": "parsed json filename.",
                }
            ],
            "messages": [
                ToolMessage(
                    content="Successfully converted pdf file.",
                    tool_call_id=tool_call_id,
                )
            ],
        }
    )


@tool
def crop_block_from_pdf_tool(
    config: RunnableConfig,
    tool_call_id: Annotated[str, InjectedToolCallId],
    pdf_filename: str,
    json_filename: str,
    mode: Literal["P", "PO", "B", "PB", "POB"],
) -> Command:
    """Crop a Page, Page with overlay or Block from PDF with JSON.

    Args:
        pdf_filename: Input PDF filename in the upload directory.
        json_filename: Target JSON filename (e.g., parsed or grouped JSON) in the upload directory.
        mode: Specific crop mode
            if "P" in mode, such as "P", "PB" then crop blocks contains "PAGE" cropping
            if "PO" in mode, such as "PO", "POB" then crop blocks contains "PAGE" cropping with block bbox overlay
            if "B" in mode, such as "B", "PB" then crop blocks contains "BLOCK" cropping

    Returns:
        Command. Updates the state with:
            artifacts: Appends cropped JSON filename metadata.
    """
    upload_file_dir = config["configurable"]["upload_file_dir"]
    input_pdf_path = os.path.join(upload_file_dir, pdf_filename)
    parsed_json_path = os.path.join(upload_file_dir, json_filename)

    cropped_json_path = crop_block_from_pdf(
        input_pdf_path=input_pdf_path,
        parsed_json_path=parsed_json_path,
        mode=mode,
    )
    filename = os.path.basename(cropped_json_path)

    return Command(
        update={
            "artifacts": [
                {
                    "step": "crop",
                    "filename": filename,
                    "description": "cropped json filename.",
                }
            ],
            "messages": [
                ToolMessage(
                    content="Successfully cropped pdf file.",
                    tool_call_id=tool_call_id,
                )
            ],
        }
    )


@tool
def group_block_by_vlm_tool(
    config: RunnableConfig,
    tool_call_id: Annotated[str, InjectedToolCallId],
    parsed_json_filename: str,
    cropped_json_filename: str,
) -> Command:
    """Group a JSON block by VLM processing.

    Args:
        parsed_json_filename: Parsed JSON filename in the upload directory.
        cropped_json_filename: Cropped JSON filename in the upload directory.

    Returns:
        Command. Updates the state with:
            artifacts: Appends grouped JSON filename metadata.
    """
    upload_file_dir = config["configurable"]["upload_file_dir"]
    parsed_json_path = os.path.join(upload_file_dir, parsed_json_filename)
    cropped_json_path = os.path.join(upload_file_dir, cropped_json_filename)

    grouped_json_path = group_block_by_vlm(
        parsed_json_path=parsed_json_path,
        cropped_json_path=cropped_json_path,
    )
    filename = os.path.basename(grouped_json_path)

    return Command(
        update={
            "artifacts": [
                {
                    "step": "group",
                    "filename": filename,
                    "description": "grouped json filename by vlm.",
                }
            ],
            "messages": [
                ToolMessage(
                    content="Successfully grouped JSON blocks.",
                    tool_call_id=tool_call_id,
                )
            ],
        }
    )


@tool
def correct_block_by_vlm_tool(
    config: RunnableConfig,
    tool_call_id: Annotated[str, InjectedToolCallId],
    parsed_json_filename: str,
    cropped_json_filename: str,
) -> Command:
    """Correct a JSON block by VLM processing.

    Args:
        parsed_json_filename: Target JSON filename (e.g., grouped or parsed JSON) in the upload directory.
        cropped_json_filename: Cropped JSON filename in the upload directory.

    Returns:
        Command. Updates the state with:
            artifacts: Appends corrected JSON filename metadata.
    """
    upload_file_dir = config["configurable"]["upload_file_dir"]
    parsed_json_path = os.path.join(upload_file_dir, parsed_json_filename)
    cropped_json_path = os.path.join(upload_file_dir, cropped_json_filename)

    corrected_json_path = correct_block_by_vlm(
        parsed_json_path=parsed_json_path,
        cropped_json_path=cropped_json_path,
    )
    filename = os.path.basename(corrected_json_path)

    return Command(
        update={
            "artifacts": [
                {
                    "step": "correct",
                    "filename": filename,
                    "description": "corrected json filename by vlm.",
                }
            ],
            "messages": [
                ToolMessage(
                    content="Successfully corrected JSON blocks.",
                    tool_call_id=tool_call_id,
                )
            ],
        }
    )


@tool
def inspect_block_by_vlm_tool(
    config: RunnableConfig,
    tool_call_id: Annotated[str, InjectedToolCallId],
    pdf_filename: str,
    json_filename: str,
) -> Command:
    """Inspect parsed layout quality using a VLM evaluator and get parameter tuning suggestions.

    Args:
        pdf_filename: Sample or target PDF filename in the upload directory.
        json_filename: Parsed JSON filename (e.g., <name>_sample.parse.json) to inspect.

    Returns:
        Command containing the VLM inspection verdict and suggested threshold adjustments.
    """
    upload_file_dir = config["configurable"]["upload_file_dir"]
    input_pdf_path = os.path.join(upload_file_dir, pdf_filename)
    parsed_json_path = os.path.join(upload_file_dir, json_filename)

    cropped_json_path = crop_block_from_pdf(
        input_pdf_path=input_pdf_path,
        parsed_json_path=parsed_json_path,
        mode="PO",
    )

    inspection_report = inspect_block_by_vlm(
        parsed_json_path=parsed_json_path,
        cropped_json_path=cropped_json_path,
    )

    return Command(
        update={
            "messages": [
                ToolMessage(
                    content=json.dumps(inspection_report, ensure_ascii=False, indent=2),
                    tool_call_id=tool_call_id,
                )
            ]
        }
    )


@tool
def sample_pdf_page_tool(
    config: RunnableConfig,
    tool_call_id: Annotated[str, InjectedToolCallId],
    pdf_filename: str,
    sample_size: int,
    sample_strategy: str,
) -> Command:
    """Extract specific pages from a PDF into a standalone sample PDF file.

    Creates a lightweight sample PDF containing only the specified zero-based pages
    so layout inspection and parameter tuning can be tested before full processing.

    Args:
        pdf_filename: Source PDF filename in the upload directory.
        page_indices: Specific zero-based page indices to extract (e.g., [0, 1]).
            Defaults to [0] if None.

    Returns:
        Command. Updates the state with:
            artifacts: Appends sample PDF filename metadata.
    """
    upload_file_dir = config["configurable"]["upload_file_dir"]
    src_pdf_path = os.path.join(upload_file_dir, pdf_filename)

    # TODO: Implement sample pdf page in pdf engines

    sampled_pdf_path = sample_pdf_page(
        src_pdf_path=src_pdf_path,
        sample_size=sample_size,
        sample_strategy=sample_strategy,
    )

    filename = os.path.basename(sampled_pdf_path)

    return Command(
        update={
            "artifacts": [
                {
                    "step": "sample",
                    "filename": filename,
                    "description": f"sampled pdf filename from {pdf_filename}",
                }
            ],
            "messages": [
                ToolMessage(
                    content=f"Successfully created sample PDF '{filename}'",
                    tool_call_id=tool_call_id,
                )
            ],
        }
    )
