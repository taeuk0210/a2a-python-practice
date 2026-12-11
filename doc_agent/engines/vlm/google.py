import os
import json
import base64
from typing import Literal, Optional
from pydantic import BaseModel

from google import genai

from doc_agent.prompts import VLM_GROUP_INSTRUCTION, VLM_CORRECT_INSTRUCTION
from doc_agent.utils import json_load, json_dump

from dotenv import load_dotenv

load_dotenv()


class GroupResponse(BaseModel):
    group_type: Literal["TEXT", "IMAGE", "TABLE"]
    source_ids: list[str]
    reason: str


class CorrectResponse(BaseModel):
    page_index: int
    block_type: Literal["TEXT", "IMAGE", "TABLE"]
    bbox: list[float]
    text: Optional[str]


client = genai.Client(api_key=os.environ["GOOGLE_API_KEY"])


def group_block_by_vlm(
    parsed_json_path: str,
    cropped_json_path: str,
    chunk_size: int = 10,
) -> str:
    """Groups blocks using VLM request"""

    grouped_json_path = parsed_json_path.replace("json", "group.json")

    parsed = json_load(parsed_json_path)
    for b in parsed:
        b["bbox"] = list(map(round, b["bbox"]))

    cropped = json_load(cropped_json_path)

    page_indices = sorted(set([b["page_index"] for b in parsed]))

    grouped = []
    group_id = 1
    grouped_ids = set()
    for start in range(0, len(page_indices), chunk_size):
        page_chunks = page_indices[start : start + chunk_size]

        request_contents = [VLM_GROUP_INSTRUCTION]

        for page_index in page_chunks:
            page_blocks_text = "\n".join(
                json.dumps(b, ensure_ascii=False)
                for b in parsed
                if b["page_index"] == page_index
            )
            overlay_image = [
                c
                for c in cropped
                if c["page_index"] == page_index and c["crop_type"] != "BLOCK"
            ][0]

            data_url = overlay_image["image_url"]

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
                    genai.types.Part.from_text(text=page_blocks_text),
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
            grouped_ids.update(group["source_ids"])
            source_blocks = [b for b in parsed if b["block_id"] in group["source_ids"]]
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

    corrected_json_path = parsed_json_path.replace("json", "correct.json")

    parsed = json_load(parsed_json_path)

    cropped = json_load(cropped_json_path)
    cropped_map = {c["block_id"]: c for c in cropped}

    corrected = []
    for start in range(0, len(parsed), chunk_size):
        block_chunks = parsed[start : start + chunk_size]

        request_contents = [VLM_CORRECT_INSTRUCTION]

        for block in block_chunks:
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

        corrected.extend([res.model_dump() for res in response.parsed])

    corrected = sorted(
        corrected, key=lambda b: (b["page_index"], b["bbox"][1], b["bbox"][0])
    )

    json_dump(corrected_json_path, corrected)

    return corrected_json_path
