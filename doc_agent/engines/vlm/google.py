import os
import json
import base64
from collections import defaultdict
from typing import Literal, Optional
from pydantic import BaseModel, Field

from google import genai

from doc_agent.prompts import (
    VLM_GROUP_INSTRUCTION,
    VLM_CORRECT_INSTRUCTION,
    VLM_INSPECT_INSTRUCTION,
)
from doc_agent.utils import json_load, json_dump

from dotenv import load_dotenv

load_dotenv()


class GroupResponse(BaseModel):
    group_type: Literal["TEXT", "IMAGE", "TABLE"]
    source_ids: list[str]
    reason: str


class CorrectResponse(BaseModel):
    block_id: str
    block_type: Literal["TEXT", "IMAGE", "TABLE"]
    text: Optional[str]


class InspectResponse(BaseModel):
    page_index: int = Field(description="Inspected zero-based page index")
    is_valid: bool = Field(description="True if layout segmentation is acceptable")
    issues: list[str] = Field(
        default_factory=list,
        description="Specific layout segmentation issues found on this page",
    )


client = genai.Client(api_key=os.environ["GOOGLE_API_KEY"])


def group_block_by_vlm(
    parsed_json_path: str,
    cropped_json_path: str,
    chunk_size: int = 10,
) -> str:
    """Groups blocks using VLM request"""

    grouped_json_path = parsed_json_path.replace(".json", ".group.json")

    parsed = json_load(parsed_json_path)
    for b in parsed:
        b["bbox"] = list(map(round, b["bbox"]))

    block_map = {b["block_id"]: b for b in parsed}
    cropped = json_load(cropped_json_path)

    parsed_by_page: dict[int, list[dict]] = defaultdict(list)
    for block in parsed:
        parsed_by_page[block["page_index"]].append(block)

    cropped_by_page = {c["page_index"]: c for c in cropped}
    page_indices = sorted(parsed_by_page.keys())

    grouped = []
    group_id = 1
    grouped_ids = set()
    for start in range(0, len(page_indices), chunk_size):
        page_chunk = page_indices[start : start + chunk_size]

        request_contents = [VLM_GROUP_INSTRUCTION]

        for page_index in page_chunk:
            crop = cropped_by_page[page_index]
            blocks_text = json.dumps(parsed_by_page[page_index], ensure_ascii=False)

            data_url = crop["image_url"]
            header, encoded = data_url.split(",", 1)
            mime_type = header.split(";")[0].removeprefix("data:")

            request_contents.extend(
                [
                    genai.types.Part.from_text(
                        text=f"=== PAGE: {page_index} IMAGE ==="
                    ),
                    genai.types.Part.from_bytes(
                        data=base64.b64decode(encoded), mime_type=mime_type
                    ),
                    genai.types.Part.from_text(text=f"=== PAGE: {page_index} JSON ==="),
                    genai.types.Part.from_text(text=blocks_text),
                ]
            )

        response = client.models.generate_content(
            model="gemini-3.8-flash",
            contents=request_contents,
            config=genai.types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=list[GroupResponse],
            ),
        )

        for group in response.parsed:
            group = group.model_dump()

            source_blocks = [
                block_map[bid]
                for bid in group["source_ids"]
                if bid in block_map and bid not in grouped_ids
            ]
            if not source_blocks:
                continue

            grouped_ids.update(b["block_id"] for b in source_blocks)

            bbox = [
                min([b["bbox"][0] for b in source_blocks]),
                min([b["bbox"][1] for b in source_blocks]),
                max([b["bbox"][2] for b in source_blocks]),
                max([b["bbox"][3] for b in source_blocks]),
            ]

            text = "\n".join([b.get("text", "") for b in source_blocks]).strip()

            grouped.append(
                {
                    "block_id": f"g{group_id}",
                    "page_index": source_blocks[0]["page_index"],
                    "block_type": group["group_type"],
                    "bbox": bbox,
                    "text": text,
                    "reason": group["reason"],
                }
            )
            group_id += 1

    ungrouped = [b for b in parsed if b["block_id"] not in grouped_ids]
    grouped.extend(ungrouped)

    grouped = sorted(
        grouped, key=lambda b: (b["page_index"], b["bbox"][1], b["bbox"][0])
    )

    json_dump(grouped_json_path, grouped)

    return grouped_json_path


def correct_block_by_vlm(
    parsed_json_path: str,
    cropped_json_path: str,
    chunk_size: int = 10,
) -> str:
    """Corrects blocks using VLM request"""

    corrected_json_path = parsed_json_path.replace(".json", ".correct.json")

    parsed = json_load(parsed_json_path)

    cropped = json_load(cropped_json_path)
    cropped_map = {c["block_id"]: c for c in cropped}

    corrected = []
    for start in range(0, len(parsed), chunk_size):
        block_chunk = parsed[start : start + chunk_size]

        request_contents = [VLM_CORRECT_INSTRUCTION]

        for block in block_chunk:
            block_text = json.dumps(block, ensure_ascii=False)
            crop = cropped_map[block["block_id"]]

            data_url = crop["image_url"]
            header, encoded = data_url.split(",", 1)
            mime_type = header.split(";")[0].removeprefix("data:")

            request_contents.extend(
                [
                    genai.types.Part.from_text(
                        text=f"=== BLOCK ID: {block["block_id"]} IMAGE ==="
                    ),
                    genai.types.Part.from_bytes(
                        data=base64.b64decode(encoded), mime_type=mime_type
                    ),
                    genai.types.Part.from_text(
                        text=f"=== BLOCK ID: {block["block_id"]} JSON ==="
                    ),
                    genai.types.Part.from_text(text=block_text),
                ]
            )

        response = client.models.generate_content(
            model="gemini-3.8-flash",
            contents=request_contents,
            config=genai.types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=list[CorrectResponse],
            ),
        )

        correct_map = {
            res.block_id: res.model_dump() for res in (response.parsed or [])
        }

        for old_block in block_chunk:
            block_id = old_block["block_id"]
            old_text = old_block.get("text")
            correct_block = correct_map.get(block_id)

            if correct_block is not None:
                corrected.append(
                    {
                        **old_block,
                        "block_type": correct_block["block_type"],
                        "old_text": old_text,
                        "text": correct_block["text"],
                    }
                )
            else:
                corrected.append(
                    {
                        **old_block,
                        "old_text": old_text,
                        "text": old_text,
                    }
                )

    corrected = sorted(
        corrected, key=lambda b: (b["page_index"], b["bbox"][1], b["bbox"][0])
    )

    json_dump(corrected_json_path, corrected)

    return corrected_json_path


def inspect_block_by_vlm(
    parsed_json_path: str,
    cropped_json_path: str,
    chunk_size: int = 10,
) -> str:
    """Inspects blocks using VLM request"""
    inspected_json_path = parsed_json_path.replace(".json", ".inspect.json")

    parsed = json_load(parsed_json_path)
    cropped = json_load(cropped_json_path)

    parsed_by_page: dict[int, list[dict]] = defaultdict(list)
    for block in parsed:
        parsed_by_page[block["page_index"]].append(block)

    cropped_by_page = {c["page_index"]: c for c in cropped}
    page_indices = sorted(parsed_by_page.keys())

    inspected = []
    for start in range(0, len(page_indices), chunk_size):
        page_chunk = page_indices[start : start + chunk_size]

        request_contents = [VLM_INSPECT_INSTRUCTION]

        for page_index in page_chunk:
            crop = cropped_by_page[page_index]
            blocks_text = json.dumps(parsed_by_page[page_index], ensure_ascii=False)

            data_url = crop["image_url"]
            header, encoded = data_url.split(",", 1)
            mime_type = header.split(";")[0].removeprefix("data:")

            request_contents.extend(
                [
                    genai.types.Part.from_text(
                        text=f"=== PAGE INDEX: {page_index} OVERLAY IMAGE ==="
                    ),
                    genai.types.Part.from_bytes(
                        data=base64.b64decode(encoded), mime_type=mime_type
                    ),
                    genai.types.Part.from_text(
                        text=f"=== PAGE INDEX: {page_index} BLOCKS JSON ==="
                    ),
                    genai.types.Part.from_text(text=blocks_text),
                ]
            )

        response = client.models.generate_content(
            model="gemini-3.8-flash",
            contents=request_contents,
            config=genai.types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=list[InspectResponse],
            ),
        )

        inspected.extend([res.model_dump() for res in response.parsed])

    inspected = sorted(inspected, key=lambda r: r["page_index"])

    json_dump(inspected_json_path, inspected)

    return inspected_json_path
