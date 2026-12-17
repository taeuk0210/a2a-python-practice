import os
import shutil
from urllib.parse import unquote

from fastapi import APIRouter, Depends, File, Form, Request, UploadFile
from fastapi.responses import JSONResponse, FileResponse
from fastapi.exceptions import HTTPException

from doc_agent.agent import DocAgent, DOC_AGENT_CACHE
from doc_agent.utils import json_load

router = APIRouter(prefix="/api")


def get_doc_agent(request: Request) -> DocAgent:
    return request.app.state.doc_agent


def decode_filename(filename: str) -> str:
    decoded = unquote(filename)

    if "/" in decoded or "\\" in decoded or ".." in decoded:
        raise HTTPException(status_code=400, detail="Invalid filename")
    return decoded


@router.get(
    "/health",
    summary="Health Check",
)
async def health_check():
    return JSONResponse({"status": "ok"})


@router.post(
    "/files/upload",
    summary="Upload PDF file and update agent state",
)
async def upload_file(
    file: UploadFile = File(...),
    context_id: str = Form(),
    agent: DocAgent = Depends(get_doc_agent),
):
    upload_file_dir = os.path.join(DOC_AGENT_CACHE, context_id)
    os.makedirs(upload_file_dir, exist_ok=True)

    filename = os.path.basename(file.filename)
    filepath = os.path.join(upload_file_dir, filename)

    try:
        with open(filepath, "wb") as f:
            shutil.copyfileobj(file.file, f)
    finally:
        await file.close()

    config = {"configurable": {"thread_id": context_id}}
    await agent.graph.aupdate_state(
        config=config,
        values={
            "upload_file_dir": upload_file_dir,
            "artifacts": [
                {
                    "step": "upload",
                    "filename": filename,
                    "description": "uploaded filename.",
                }
            ],
        },
    )
    return JSONResponse({"status": "ok", "filename": filename})


@router.get(
    "/contexts/{context_id}/artifacts",
    summary="Fetch Artifacts by contextId",
)
async def list_artifacts(
    context_id: str,
    agent: DocAgent = Depends(get_doc_agent),
):
    config = {"configurable": {"thread_id": context_id}}
    state = await agent.graph.aget_state(config)
    artifacts = state.values.get("artifacts", [])
    artifacts = [a for a in artifacts if a["filename"].endswith(".json")]
    return JSONResponse({"artifacts": artifacts})


@router.get(
    "/contexts/{context_id}/artifacts/{filename}",
    summary="Fetch Artifact File by contextId and filename",
)
async def get_artifact(
    context_id: str,
    filename: str = Depends(decode_filename),
    agent: DocAgent = Depends(get_doc_agent),
):
    config = {"configurable": {"thread_id": context_id}}
    state = await agent.graph.aget_state(config)

    upload_file_dir = state.values.get("upload_file_dir")
    if not upload_file_dir:
        raise HTTPException(status_code=400, detail="File not found")

    filepath = os.path.join(upload_file_dir, filename)
    data = json_load(filepath)
    return JSONResponse(data)


@router.get(
    "/files/{context_id}/{filename}",
    summary="Fetch File response",
)
async def get_file(
    context_id: str,
    filename: str = Depends(decode_filename),
    agent: DocAgent = Depends(get_doc_agent),
):
    config = {"configurable": {"thread_id": context_id}}
    state = await agent.graph.aget_state(config)

    upload_file_dir = state.values.get("upload_file_dir")
    if not upload_file_dir:
        raise HTTPException(status_code=400, detail="File not found")

    filepath = os.path.join(upload_file_dir, filename)
    return FileResponse(filepath)
