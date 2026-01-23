"""FastAPI OCR service for bill/invoice text extraction."""

import os
import logging

from fastapi import FastAPI, File, UploadFile, HTTPException
from pydantic import BaseModel

from ocr_engine import extract_from_image, extract_from_pdf
from parser import parse_transaction

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="Actual Budget OCR Service", version="1.0.0")


class TextInput(BaseModel):
    text: str


class ExtractedData(BaseModel):
    amount: int | None = None
    date: str | None = None
    payee_name: str | None = None
    notes: str | None = None
    confidence: float = 0.0


class OcrResponse(BaseModel):
    status: str = "ok"
    data: dict


@app.get("/health")
async def health():
    return {"status": "UP"}


@app.post("/ocr/extract-image")
async def extract_image(file: UploadFile = File(...)):
    """Extract transaction data from an uploaded image or PDF."""
    if not file.content_type:
        raise HTTPException(status_code=400, detail="No content type provided")

    allowed_types = ["image/jpeg", "image/png", "application/pdf"]
    if file.content_type not in allowed_types:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type: {file.content_type}. Allowed: {allowed_types}",
        )

    file_bytes = await file.read()
    if len(file_bytes) == 0:
        raise HTTPException(status_code=400, detail="Empty file")

    logger.info(f"Processing file: {file.filename}, type: {file.content_type}, size: {len(file_bytes)} bytes")

    try:
        if file.content_type == "application/pdf":
            raw_text = extract_from_pdf(file_bytes)
        else:
            raw_text = extract_from_image(file_bytes)
    except Exception as e:
        logger.error(f"OCR extraction failed: {e}")
        raise HTTPException(status_code=500, detail=f"OCR extraction failed: {str(e)}")

    if not raw_text.strip():
        return OcrResponse(
            status="ok",
            data={
                "raw_text": "",
                "extracted": ExtractedData().model_dump(),
            },
        )

    extracted = parse_transaction(raw_text)

    return OcrResponse(
        status="ok",
        data={
            "raw_text": raw_text,
            "extracted": extracted,
        },
    )


@app.post("/ocr/extract-text")
async def extract_text(input: TextInput):
    """Extract transaction data from pasted text (SMS, notifications, etc.)."""
    if not input.text.strip():
        raise HTTPException(status_code=400, detail="Empty text")

    logger.info(f"Processing text input: {len(input.text)} chars")

    extracted = parse_transaction(input.text)

    return OcrResponse(
        status="ok",
        data={
            "raw_text": input.text,
            "extracted": extracted,
        },
    )


if __name__ == "__main__":
    import uvicorn

    port = int(os.environ.get("PORT", "5015"))
    uvicorn.run(app, host="0.0.0.0", port=port)
