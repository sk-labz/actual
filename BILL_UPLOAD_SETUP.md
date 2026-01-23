# Bill Upload Feature - Setup & Testing Guide

## Prerequisites

1. **Install `cloudflared`** (for mobile tunnels):
   ```bash
   # macOS
   brew install cloudflare/cloudflare/cloudflared
   ```

2. **Install `poppler`** (for PDF support in OCR service):
   ```bash
   # macOS
   brew install poppler
   ```

## Starting Services

### Option A: Docker (recommended for production)

```bash
cd /Users/sk_labz/Project/Claude-AB-Testing/Development/Tasks/TASK_3275/model_a
docker compose -f docker-compose_a.yml up --build
```

This starts both the main Actual server and the OCR service.

### Option B: Local Development

You need **3 services** running:

#### 1. Start OCR Service (Terminal 1)

```bash
cd packages/ocr-service
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 5015
```

Verify:
```bash
curl http://localhost:5015/health
# Returns: {"status":"UP"}
```

#### 2. Start Sync Server + Frontend (Terminal 2)

**IMPORTANT**: Use `start:server-dev` which starts the sync server in development mode (proxies frontend) AND the Vite dev server together:

```bash
OCR_SERVICE_URL=http://localhost:5015 yarn start:server-dev
```

This starts:
- Sync server on **port 5006** (with bill-upload routes and frontend proxy)
- Vite dev server on port 3001 (hot reload, proxied through 5006)

#### 3. Access the App

**IMPORTANT**: Open **http://localhost:5006** (NOT port 3001).

The sync server at port 5006 serves both the frontend (proxied from Vite) and the API routes. The bill-upload feature requires API access to the sync server, so you must access through port 5006.

#### 4. Configure Server URL (first time only)

When you first open the app at `http://localhost:5006`:
1. You'll see the server setup screen
2. Set the server URL to `http://localhost:5006`
3. Create a password or log in
4. Create or open a budget

## Testing

### Desktop File Upload

1. Click **"Bill Upload"** in the left sidebar
2. Drag an invoice image (JPEG/PNG) or PDF into the drop zone, or click "Choose File"
3. Extracted fields (amount, date, payee, notes) appear in an editable form
4. Select an account from the dropdown
5. Click **"Save Transaction"**
6. Verify the transaction appears in the selected account's register

### Desktop Text Paste

1. Click the **"Text / SMS"** tab
2. Paste a payment notification, e.g.:
   ```
   Payment of $45.99 to Netflix on Jan 15, 2026. Ref: NF-12345
   ```
3. Click **"Extract"**
4. Review extracted fields, select account, save

### Mobile Upload via Tunnel

1. In the **QR Code Panel** on the right, click **"Enable Mobile Upload"**
2. Wait for QR code (~5-10s for tunnel to establish)
3. Scan QR code with your phone
4. On mobile: take a photo of a bill or paste SMS text
5. After extraction, select account and tap **"Save Transaction"**
6. On desktop, the transaction appears in **"Pending from Mobile"** queue
7. Click **"Review"** to load into extraction form, confirm and save

### Direct OCR Testing (curl)

```bash
# Image upload
curl -X POST http://localhost:5015/ocr/extract-image \
  -F "file=@/path/to/invoice.jpg"

# Text extraction
curl -X POST http://localhost:5015/ocr/extract-text \
  -H "Content-Type: application/json" \
  -d '{"text": "Payment of $125.50 to Electric Company on 2026-01-20. Ref: EC-9876"}'
```

## Troubleshooting

| Issue | Fix |
|-------|-----|
| "API error 404" on Bill Upload page | You're accessing port 3001 directly. Use **http://localhost:5006** instead |
| "No server" shown in top-right | Server URL not configured. Go to Settings and set it to `http://localhost:5006` |
| OCR returns empty/wrong data | PaddleOCR models download on first run (~200MB). Check OCR service logs |
| Tunnel fails to start | Verify `cloudflared` is installed: `which cloudflared` |
| "OCR service unavailable" on upload | Check `OCR_SERVICE_URL` env var and that the OCR service is running on port 5015 |
| Mobile page shows "Token expired" | Generate a new QR code - tokens last 15 minutes |
| Transaction not appearing in account | Check the account register; verify the date filter includes the transaction date |
