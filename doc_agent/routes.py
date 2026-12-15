import os
import shutil

from fastapi import APIRouter, Depends, File, Form, Request, UploadFile
from fastapi.responses import JSONResponse

from doc_agent.agent import DocAgent, DOC_AGENT_CACHE

router = APIRouter()


def get_doc_agent(request: Request) -> DocAgent:
    return request.app.state.doc_agent


@router.get("/health", summary="Health Check")
async def health_check():
    return JSONResponse({"status": "ok"})


@router.post("/files/upload", summary="Upload PDF file and update agent state")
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
            "artifacts": [
                {
                    "step": "upload",
                    "filename": filename,
                    "description": "uploaded filename.",
                }
            ]
        },
    )
    return JSONResponse({"status": "ok", "filename": filename})
