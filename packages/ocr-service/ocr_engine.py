"""PaddleOCR wrapper for text extraction from images and PDFs."""

import io
import logging

from PIL import Image
from paddleocr import PaddleOCR

logger = logging.getLogger(__name__)

# Initialize PaddleOCR once (models loaded on first use)
_ocr_instance = None


def _get_ocr():
    global _ocr_instance
    if _ocr_instance is None:
        logger.info("Initializing PaddleOCR engine...")
        _ocr_instance = PaddleOCR(use_angle_cls=True, lang="en", show_log=False)
        logger.info("PaddleOCR engine initialized.")
    return _ocr_instance


def extract_from_image(file_bytes: bytes) -> str:
    """Run OCR on an image (JPEG/PNG) and return concatenated text."""
    ocr = _get_ocr()
    image = Image.open(io.BytesIO(file_bytes))
    # Convert to RGB if necessary (e.g. RGBA PNGs)
    if image.mode != "RGB":
        image = image.convert("RGB")

    import numpy as np
    img_array = np.array(image)
    results = ocr.ocr(img_array, cls=True)

    lines = []
    if results and results[0]:
        for line in results[0]:
            text = line[1][0] if line[1] else ""
            if text.strip():
                lines.append(text.strip())

    return "\n".join(lines)


def extract_from_pdf(file_bytes: bytes) -> str:
    """Convert PDF pages to images and run OCR on each (max 3 pages)."""
    try:
        from pdf2image import convert_from_bytes
    except ImportError:
        logger.error("pdf2image not installed")
        return ""

    images = convert_from_bytes(file_bytes, first_page=1, last_page=3, dpi=200)
    all_text = []

    for i, img in enumerate(images):
        if img.mode != "RGB":
            img = img.convert("RGB")

        import numpy as np
        img_array = np.array(img)
        ocr = _get_ocr()
        results = ocr.ocr(img_array, cls=True)

        if results and results[0]:
            for line in results[0]:
                text = line[1][0] if line[1] else ""
                if text.strip():
                    all_text.append(text.strip())

    return "\n".join(all_text)
