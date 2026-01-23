"""Extract structured transaction data from raw text (OCR output or SMS text)."""

import re
from datetime import datetime, date
from typing import Optional


def parse_transaction(raw_text: str) -> dict:
    """Parse raw text and extract amount, date, payee, and notes."""
    amount = _extract_amount(raw_text)
    extracted_date = _extract_date(raw_text)
    payee = _extract_payee(raw_text)
    notes = _extract_notes(raw_text)

    # Calculate confidence based on how many fields were extracted
    fields_found = sum([
        amount is not None,
        extracted_date is not None,
        payee is not None,
    ])
    confidence = fields_found / 3.0

    return {
        "amount": amount,
        "date": extracted_date,
        "payee_name": payee,
        "notes": notes,
        "confidence": round(confidence, 2),
    }


def _extract_amount(text: str) -> Optional[int]:
    """Extract monetary amount and return as integer cents."""
    # Common patterns for amounts on invoices and SMS
    patterns = [
        # "Total: $123.45" or "Amount Due: $1,234.56"
        r'(?:total|amount\s*due|amount|balance\s*due|grand\s*total|net\s*amount|sum|pay|paid|charged|debited|credited)\s*[:=-]?\s*\$?\s*([\d,]+\.?\d*)',
        # "$123.45" standalone dollar amounts
        r'\$\s*([\d,]+\.\d{2})',
        # "Rs. 1,234.56" or "Rs 1234" or "INR 1,234.00"
        r'(?:Rs\.?|INR|EUR|GBP|USD)\s*([\d,]+\.?\d*)',
        # "123.45 USD" or "1,234.56 EUR"
        r'([\d,]+\.\d{2})\s*(?:USD|EUR|GBP|INR)',
        # SMS patterns: "debited Rs.1234" or "credited $50.00"
        r'(?:debited|credited|paid|received|sent|transferred)\s*(?:Rs\.?|INR|\$|EUR|GBP)?\s*([\d,]+\.?\d*)',
        # Fallback: any number with decimal that looks like money
        r'(?<!\d)([\d,]+\.\d{2})(?!\d)',
    ]

    for pattern in patterns:
        match = re.search(pattern, text, re.IGNORECASE)
        if match:
            amount_str = match.group(1).replace(",", "")
            try:
                amount_float = float(amount_str)
                if 0.01 <= amount_float <= 999999.99:
                    return int(round(amount_float * 100))
            except ValueError:
                continue

    return None


def _extract_date(text: str) -> Optional[str]:
    """Extract date and return as YYYY-MM-DD string."""
    today = date.today()

    # Labeled date patterns
    labeled_patterns = [
        # "Date: 01/15/2026" or "Invoice Date: Jan 15, 2026"
        r'(?:date|invoice\s*date|bill\s*date|due\s*date|transaction\s*date|txn\s*date)\s*[:=-]?\s*(.+?)(?:\n|$)',
    ]

    for pattern in labeled_patterns:
        match = re.search(pattern, text, re.IGNORECASE)
        if match:
            date_str = match.group(1).strip()
            parsed = _try_parse_date(date_str)
            if parsed:
                return parsed

    # Standalone date patterns
    date_patterns = [
        # MM/DD/YYYY or MM-DD-YYYY
        (r'(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})', 'MDY'),
        # YYYY-MM-DD
        (r'(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})', 'YMD'),
        # DD/MM/YYYY (try after MDY)
        (r'(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})', 'DMY'),
        # "Jan 15, 2026" or "January 15 2026"
        (r'([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})', 'NAMED_MDY'),
        # "15 Jan 2026"
        (r'(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})', 'NAMED_DMY'),
    ]

    for pattern, fmt in date_patterns:
        match = re.search(pattern, text)
        if match:
            try:
                if fmt == 'MDY':
                    m, d, y = int(match.group(1)), int(match.group(2)), int(match.group(3))
                    if 1 <= m <= 12 and 1 <= d <= 31:
                        return f"{y:04d}-{m:02d}-{d:02d}"
                elif fmt == 'YMD':
                    y, m, d = int(match.group(1)), int(match.group(2)), int(match.group(3))
                    if 1 <= m <= 12 and 1 <= d <= 31:
                        return f"{y:04d}-{m:02d}-{d:02d}"
                elif fmt == 'DMY':
                    d, m, y = int(match.group(1)), int(match.group(2)), int(match.group(3))
                    if 1 <= m <= 12 and 1 <= d <= 31:
                        return f"{y:04d}-{m:02d}-{d:02d}"
                elif fmt == 'NAMED_MDY':
                    parsed = _try_parse_date(match.group(0))
                    if parsed:
                        return parsed
                elif fmt == 'NAMED_DMY':
                    parsed = _try_parse_date(match.group(0))
                    if parsed:
                        return parsed
            except (ValueError, IndexError):
                continue

    # Default to today if no date found
    return today.strftime("%Y-%m-%d")


def _try_parse_date(date_str: str) -> Optional[str]:
    """Try to parse a date string with multiple formats."""
    formats = [
        "%m/%d/%Y", "%m-%d-%Y", "%m.%d.%Y",
        "%Y-%m-%d", "%Y/%m/%d",
        "%d/%m/%Y", "%d-%m-%Y",
        "%B %d, %Y", "%B %d %Y",
        "%b %d, %Y", "%b %d %Y",
        "%d %B %Y", "%d %b %Y",
        "%d %B, %Y", "%d %b, %Y",
    ]
    for fmt in formats:
        try:
            dt = datetime.strptime(date_str.strip(), fmt)
            return dt.strftime("%Y-%m-%d")
        except ValueError:
            continue
    return None


def _extract_payee(text: str) -> Optional[str]:
    """Extract vendor/payee name from text."""
    # Labeled patterns
    patterns = [
        r'(?:from|bill\s*from|vendor|merchant|company|seller|payee|biller|paid\s*to|sent\s*to)\s*[:=-]?\s*(.+?)(?:\n|$)',
    ]

    for pattern in patterns:
        match = re.search(pattern, text, re.IGNORECASE)
        if match:
            payee = match.group(1).strip()
            # Clean up: remove trailing punctuation, limit length
            payee = re.sub(r'[,;.]+$', '', payee).strip()
            if 2 <= len(payee) <= 100:
                return payee

    # SMS patterns: "from VENDOR_NAME" or "to VENDOR_NAME" or "at VENDOR_NAME"
    sms_patterns = [
        r'(?:paid\s+to|sent\s+to|transferred\s+to|at)\s+([A-Z][A-Za-z0-9\s&\'-]+?)(?:\s+on|\s+for|\s+ref|\.|\n|$)',
        r'(?:from)\s+([A-Z][A-Za-z0-9\s&\'-]+?)(?:\s+on|\s+for|\s+ref|\.|\n|$)',
    ]

    for pattern in sms_patterns:
        match = re.search(pattern, text)
        if match:
            payee = match.group(1).strip()
            if 2 <= len(payee) <= 100:
                return payee

    # Fallback: first non-empty line that looks like a name (not a number/date)
    lines = [l.strip() for l in text.split('\n') if l.strip()]
    for line in lines[:5]:
        # Skip lines that are mostly numbers or very short
        if len(line) < 3 or len(line) > 80:
            continue
        if re.match(r'^[\d\s\-/.$,]+$', line):
            continue
        # Skip common header words
        if re.match(r'^(invoice|receipt|bill|statement|date|total|amount|tax)', line, re.IGNORECASE):
            continue
        return line

    return None


def _extract_notes(text: str) -> Optional[str]:
    """Extract description/notes from text."""
    patterns = [
        r'(?:description|memo|note|reference|ref|remarks|particulars|narration)\s*[:=-]?\s*(.+?)(?:\n|$)',
        r'(?:invoice\s*#?|inv\s*#?|bill\s*#?|receipt\s*#?|ref\s*#?)\s*[:=-]?\s*(\S+)',
    ]

    notes_parts = []
    for pattern in patterns:
        match = re.search(pattern, text, re.IGNORECASE)
        if match:
            note = match.group(1).strip()
            if note and len(note) <= 200:
                notes_parts.append(note)

    return "; ".join(notes_parts) if notes_parts else None
