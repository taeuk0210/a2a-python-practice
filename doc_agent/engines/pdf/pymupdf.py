import io
import base64

from collections import deque

import pymupdf
import numpy as np
from PIL import Image, ImageDraw

from doc_agent.utils import json_dump, json_load


def _get_page_indices(blocks: list[dict]) -> list[int]:
    return sorted(set(b["page_index"] for b in blocks))


def _get_block_types(blocks: list[dict]) -> list[str]:
    return sorted(set(b["block_type"] for b in blocks))


def _sort(blocks: list[dict]):
    return sorted(blocks, key=lambda b: (b["page_index"], b["bbox"][1], b["bbox"][0]))


def _clip_bbox(bbox: list[float], page_bbox: list[float]) -> list[float]:
    if bbox is None:
        return None

    x0, y0, x1, y1 = bbox
    x_min, y_min, x_max, y_max = page_bbox
    return [
        np.clip(x0, x_min, x_max),
        np.clip(y0, y_min, y_max),
        np.clip(x1, x_min, x_max),
        np.clip(y1, y_min, y_max),
    ]


def _merge(
    blocks: list[dict],
) -> dict:
    blocks = _sort(blocks)

    bbox = [
        min([b["bbox"][0] for b in blocks]),
        min([b["bbox"][1] for b in blocks]),
        max([b["bbox"][2] for b in blocks]),
        max([b["bbox"][3] for b in blocks]),
    ]

    block = {
        "block_id": max(b["block_id"] for b in blocks),
        "page_index": blocks[0]["page_index"],
        "block_type": blocks[0]["block_type"],
        "bbox": bbox,
    }

    text = "\n".join(b["text"] for b in blocks if b.get("text"))
    if text:
        block["text"] = text

    return block


def parse_block_from_pdf(
    input_pdf_path: str,
    page_indices: list[int] | None = None,
    merge_threshold: float = 10.0,
    filter_tolerance: float = 2.0,
    image_min_area: float = 2.0,
) -> str:
    """Parses blocks using python-pdf library
    - Extracts blocks from the PDF
    - Merges nearby blocks and
    - Filters small blocks that are sufficiently contained within larger blocks"""

    parsed_json_path = input_pdf_path.replace("pdf", "parse.json")

    # Extract phase

    block_id = 0
    extracted = []
    with pymupdf.open(input_pdf_path) as doc:
        page_indices = page_indices or list(range(doc.page_count))

        for page_index in page_indices:
            if page_index >= doc.page_count:
                continue

            page = doc[page_index]

            for block in page.get_text("dict").get("blocks", []):
                for line in block.get("lines", []):
                    text = " ".join(
                        s["text"].strip()
                        for s in line.get("spans", [])
                        if s.get("text")
                    ).strip()
                    if not text:
                        continue

                    block_id += 1
                    extracted.append(
                        {
                            "block_id": f"b{block_id}",
                            "page_index": page_index,
                            "block_type": "TEXT",
                            "bbox": _clip_bbox(line.get("bbox", None), page.rect),
                            "text": text,
                        }
                    )

            for info in page.get_image_info():
                block_id += 1
                extracted.append(
                    {
                        "block_id": f"b{block_id}",
                        "page_index": page_index,
                        "block_type": "IMAGE",
                        "bbox": _clip_bbox(info.get("bbox", None), page.rect),
                    }
                )

            for drawing in page.get_drawings():
                xs = []
                ys = []

                for item in drawing.get("items", []):
                    if item[0] == "l":
                        xs.extend([item[1].x, item[2].x])
                        ys.extend([item[1].y, item[2].y])
                    elif item[0] == "re":
                        xs.extend([item[1].x0, item[1].x1])
                        ys.extend([item[1].y0, item[1].y1])
                    elif item[0] == "qu":
                        xs.extend([item[1].x0, item[1].x1])
                        ys.extend([item[1].y0, item[1].y1])
                    elif item[0] == "c":
                        xs.extend([item[1].x, item[2].x, item[3].x, item[4].x])
                        ys.extend([item[1].y, item[2].y, item[3].y, item[4].y])

                block_id += 1
                extracted.append(
                    {
                        "block_id": f"b{block_id}",
                        "page_index": page_index,
                        "block_type": "IMAGE",
                        "bbox": _clip_bbox(
                            [min(xs), min(ys), max(xs), max(ys)], page.rect
                        ),
                    }
                )

    # Merge phase

    blocks = _sort(extracted)
    block_types = _get_block_types(blocks)

    merged = []
    for page_index in page_indices:
        page_blocks = [b for b in blocks if b["page_index"] == page_index]
        for block_type in block_types:
            blks = [b for b in page_blocks if b["block_type"] == block_type]

            n = len(blks)
            if n <= 1:
                merged.extend(blks)
                continue

            bboxes = np.array(
                [
                    [
                        b["bbox"][0],
                        b["bbox"][1],
                        b["bbox"][2],
                        b["bbox"][3],
                    ]
                    for b in blks
                ]
            )
            x0 = bboxes[:, 0].reshape(-1, 1)
            y0 = bboxes[:, 1].reshape(-1, 1)
            x1 = bboxes[:, 2].reshape(-1, 1)
            y1 = bboxes[:, 3].reshape(-1, 1)
            dx = np.maximum(0, np.maximum(x0 - x1.T, x0.T - x1))
            dy = np.maximum(0, np.maximum(y0 - y1.T, y0.T - y1))
            mask = (dx <= merge_threshold) & (dy <= merge_threshold)

            visited = np.zeros(n, dtype=bool)
            groups = []
            for i in range(n):
                if visited[i]:
                    continue

                queue = deque([i])
                visited[i] = True
                next_indices: list[int] = []
                current_group: list[list[int]] = []

                while queue:
                    i = queue.popleft()
                    current_group.append(i)
                    next_indices = np.where(mask[i, :] | mask[:, i])[0]

                    for idx in next_indices:
                        if not visited[idx]:
                            visited[idx] = True
                            queue.append(idx)

                if current_group:
                    groups.append(current_group)

            for group in groups:
                merged.append(_merge(blocks=[blks[i] for i in group]))

    # Filter phase

    blocks = _sort(merged)

    filtered = []

    # area-overlap
    for page_index in page_indices:
        page_blocks = [b for b in blocks if b["page_index"] == page_index]
        for block_type in block_types:
            blks = [b for b in page_blocks if b["block_type"] == block_type]

            n = len(blks)
            if n <= 1:
                filtered.extend(blks)
                continue

            bboxes = np.array(
                [
                    [
                        b["bbox"][0],
                        b["bbox"][1],
                        b["bbox"][2],
                        b["bbox"][3],
                    ]
                    for b in blks
                ]
            )
            b1 = bboxes[:, np.newaxis, :]
            b2 = bboxes[np.newaxis, :, :]

            contains_x = (b1[..., 0] - filter_tolerance <= b2[..., 0]) & (
                b1[..., 2] + filter_tolerance >= b2[..., 2]
            )
            contains_y = (b1[..., 1] - filter_tolerance <= b2[..., 1]) & (
                b1[..., 3] + filter_tolerance >= b2[..., 3]
            )
            mask = contains_x & contains_y
            np.fill_diagonal(mask, False)

            same_box = (
                (np.abs(b1[..., 0] - b2[..., 0]) <= filter_tolerance)
                & (np.abs(b1[..., 1] - b2[..., 1]) <= filter_tolerance)
                & (np.abs(b1[..., 2] - b2[..., 2]) <= filter_tolerance)
                & (np.abs(b1[..., 3] - b2[..., 3]) <= filter_tolerance)
            )
            upper_triangle = np.triu(np.ones_like(mask, dtype=bool), k=1)
            mask = np.where(same_box, mask & upper_triangle, mask)
            remove_indices = np.any(mask, axis=0)
            filtered.extend(
                [b for b, is_remove in zip(blks, remove_indices) if not is_remove]
            )

    # area-overlap
    remove_indices = []
    for i in range(len(filtered)):
        block = filtered[i]
        if block["block_type"] == "IMAGE":
            x0, y0, x1, y1 = block["bbox"]
            area = (x1 - x0) * (y1 - y0)
            if area <= image_min_area:
                remove_indices.append(i)

    filtered = [b for i, b in enumerate(filtered) if i not in remove_indices]

    blocks = _sort(filtered)

    json_dump(parsed_json_path, blocks)

    return parsed_json_path


def _crop(
    page: pymupdf.Page,
    bbox: list[float],
    crop_margin: float = 2.0,
) -> str:
    x0, y0, x1, y1 = bbox
    x0, y0, x1, y1 = (
        x0 - crop_margin,
        y0 - crop_margin,
        x1 + crop_margin,
        y1 + crop_margin,
    )
    clip = pymupdf.Rect([x0, y0, x1, y1]) & page.rect

    pixmap = page.get_pixmap(clip=clip, dpi=150)
    pixmap_bytes = pixmap.tobytes()
    base64_str = base64.b64encode(pixmap_bytes).decode("ascii")
    return f"data:image/png;base64,{base64_str}"


def _crop_with_overlay(
    page: pymupdf.Page,
    page_blocks: list[dict],
    crop_margin: float = 2.0,
    scale: float = 2.0,
    bbox_color: tuple[int] = (230, 40, 40),
) -> str:
    page_rect = page.rect
    clip = pymupdf.Rect(
        page_rect.x0 - crop_margin,
        page_rect.y0 - crop_margin,
        page_rect.x1 + crop_margin,
        page_rect.y1 + crop_margin,
    )
    clip &= page_rect

    pix = page.get_pixmap(
        matrix=pymupdf.Matrix(scale, scale),
        clip=clip,
        alpha=False,
    )

    image = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
    draw = ImageDraw.Draw(image)

    scale_x = pix.width / clip.width
    scale_y = pix.height / clip.height

    for block in page_blocks:
        bbox = block.get("bbox")
        block_id = str(block.get("block_id", ""))

        if not bbox or len(bbox) != 4:
            continue

        x1, y1, x2, y2 = map(float, bbox)

        x1 = max(x1, clip.x0)
        y1 = max(y1, clip.y0)
        x2 = min(x2, clip.x1)
        y2 = min(y2, clip.y1)

        if x1 >= x2 or y1 >= y2:
            continue

        px1 = round((x1 - clip.x0) * scale_x)
        py1 = round((y1 - clip.y0) * scale_y)
        px2 = round((x2 - clip.x0) * scale_x)
        py2 = round((y2 - clip.y0) * scale_y)

        draw.rectangle((px1, py1, px2, py2), outline=bbox_color, width=3)

        label = block_id
        text_box = draw.textbbox((0, 0), label)
        label_width = text_box[2] - text_box[0] + 8
        label_height = text_box[3] - text_box[1] + 6

        label_x = px1
        label_y = py1 - label_height
        if label_y < 0:
            label_y = py1

        draw.rectangle(
            (label_x, label_y, label_x + label_width, label_y + label_height),
            fill=bbox_color,
        )
        draw.text((label_x + 4, label_y + 2), label, fill=(255, 255, 255))

    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    encoded = base64.b64encode(buffer.getvalue()).decode("ascii")
    return f"data:image/png;base64,{encoded}"


def crop_block_from_pdf(
    input_pdf_path: str,
    parsed_json_path: str,
    mode: str,
) -> str:
    """Crops blocks using python-pdf library
    mode:
    - P: Page cropping
    - O: Page cropping with block bbox overlay
    - B: block bbox cropping"""

    cropped_json_path = parsed_json_path.replace(".json", f".crop{mode}.json")

    blocks = json_load(parsed_json_path)
    page_indices = _get_page_indices(blocks)

    cropped = []
    crop_id = 1
    with pymupdf.open(input_pdf_path) as doc:
        for page_index in page_indices:
            page = doc[page_index]
            page_blocks = [b for b in blocks if b["page_index"] == page_index]
            page_bbox = [page.rect.x0, page.rect.y0, page.rect.x1, page.rect.y1]

            if "P" in mode:
                if "O" in mode:
                    cropped.append(
                        {
                            "block_id": f"po{crop_id}",
                            "block_type": "OVERLAY",
                            "page_index": page_index,
                            "bbox": page_bbox,
                            "image_url": _crop_with_overlay(page, page_blocks),
                        }
                    )
                    crop_id += 1

                else:
                    cropped.append(
                        {
                            "block_id": f"p{crop_id}",
                            "block_type": "PAGE",
                            "page_index": page_index,
                            "bbox": page_bbox,
                            "image_url": _crop(page, page.rect),
                        }
                    )

            if "B" in mode:
                for b in page_blocks:
                    cropped.append(
                        {
                            "block_id": b["block_id"],
                            "block_type": b["block_type"],
                            "page_index": page_index,
                            "bbox": b["bbox"],
                            "image_url": _crop(page, b["bbox"]),
                        }
                    )

    json_dump(cropped_json_path, cropped)

    return cropped_json_path
