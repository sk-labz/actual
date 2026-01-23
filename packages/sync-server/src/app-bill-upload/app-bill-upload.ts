import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import express, {
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import multer from 'multer';

import {
  requestLoggerMiddleware,
  validateSessionMiddleware,
} from '../util/middlewares.js';

import { tunnelManager } from './tunnel-manager.js';

const app = express();
app.use(requestLoggerMiddleware);

export { app as handlers };

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ─── Upload Token Management ─────────────────────────────────────────────────

type UploadToken = {
  token: string;
  createdAt: number;
  expiresAt: number;
  accounts: Array<{ id: string; name: string }>;
};

const uploadTokens = new Map<string, UploadToken>();
const TOKEN_LIFETIME_MS = 15 * 60 * 1000; // 15 minutes

// Clean up expired tokens periodically
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of uploadTokens.entries()) {
    if (entry.expiresAt <= now) {
      uploadTokens.delete(key);
    }
  }
}, 60 * 1000);

function validateUploadAuth(req: Request, res: Response, next: NextFunction) {
  const uploadToken =
    (req.headers['x-upload-token'] as string) ||
    (req.query.uploadToken as string);

  if (uploadToken && uploadTokens.has(uploadToken)) {
    const entry = uploadTokens.get(uploadToken)!;
    if (entry.expiresAt > Date.now()) {
      (req as any).uploadTokenData = entry;
      next();
      return;
    }
    uploadTokens.delete(uploadToken);
  }

  // Fall back to session validation
  validateSessionMiddleware(req, res, next);
}

// ─── Pending Transaction Queue ────────────────────────────────────────────────

type PendingTransaction = {
  id: string;
  accountId: string;
  transaction: {
    account: string;
    date: string;
    amount: number;
    payee_name: string;
    imported_payee: string;
    notes: string;
    imported_id: string;
  };
  createdAt: number;
  status: 'pending' | 'processed';
};

const pendingTransactions: PendingTransaction[] = [];

// ─── File Upload Setup ────────────────────────────────────────────────────────

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'application/pdf'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Unsupported file type: ${file.mimetype}`));
    }
  },
});

// ─── Routes ───────────────────────────────────────────────────────────────────

// Serve mobile upload page (no auth needed - token is in the URL)
app.get('/mobile', (_req: Request, res: Response) => {
  res.sendFile('mobile-upload.html', { root: __dirname });
});

// Generate upload token (requires session auth)
app.use(express.json());

app.post(
  '/generate-upload-token',
  validateSessionMiddleware,
  (req: Request, res: Response) => {
    const { accounts } = req.body || {};
    const token = crypto.randomBytes(32).toString('hex');
    const now = Date.now();

    uploadTokens.set(token, {
      token,
      createdAt: now,
      expiresAt: now + TOKEN_LIFETIME_MS,
      accounts: accounts || [],
    });

    res.json({
      status: 'ok',
      data: {
        uploadToken: token,
        expiresIn: TOKEN_LIFETIME_MS / 1000,
      },
    });
  },
);

// Upload bill image/PDF -> forward to OCR service
app.post(
  '/upload-bill',
  validateUploadAuth,
  upload.single('file'),
  async (req: Request, res: Response) => {
    if (!req.file) {
      res.status(400).json({ status: 'error', reason: 'No file uploaded' });
      return;
    }

    const ocrUrl = process.env.OCR_SERVICE_URL || 'http://localhost:5015';

    try {
      const formData = new FormData();
      const arrayBuffer = req.file.buffer.buffer.slice(
        req.file.buffer.byteOffset,
        req.file.buffer.byteOffset + req.file.buffer.byteLength,
      ) as ArrayBuffer;
      const blob = new Blob([arrayBuffer], { type: req.file.mimetype });
      formData.append('file', blob, req.file.originalname || 'upload');

      const ocrResponse = await fetch(`${ocrUrl}/ocr/extract-image`, {
        method: 'POST',
        body: formData,
      });

      if (!ocrResponse.ok) {
        const errText = await ocrResponse.text();
        res
          .status(502)
          .json({ status: 'error', reason: `OCR service error: ${errText}` });
        return;
      }

      const ocrData = await ocrResponse.json();
      res.json(ocrData);
    } catch (err: any) {
      console.error('OCR service request failed:', err);
      res.status(502).json({
        status: 'error',
        reason: `OCR service unavailable: ${err.message}`,
      });
    }
  },
);

// Parse text -> forward to OCR service
app.post(
  '/parse-text',
  validateUploadAuth,
  async (req: Request, res: Response) => {
    const { text } = req.body;

    if (!text || typeof text !== 'string' || !text.trim()) {
      res.status(400).json({ status: 'error', reason: 'No text provided' });
      return;
    }

    const ocrUrl = process.env.OCR_SERVICE_URL || 'http://localhost:5015';

    try {
      const ocrResponse = await fetch(`${ocrUrl}/ocr/extract-text`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });

      if (!ocrResponse.ok) {
        const errText = await ocrResponse.text();
        res
          .status(502)
          .json({ status: 'error', reason: `OCR service error: ${errText}` });
        return;
      }

      const ocrData = await ocrResponse.json();
      res.json(ocrData);
    } catch (err: any) {
      console.error('OCR service request failed:', err);
      res.status(502).json({
        status: 'error',
        reason: `OCR service unavailable: ${err.message}`,
      });
    }
  },
);

// Get accounts (from the upload token data)
app.get('/accounts', validateUploadAuth, (req: Request, res: Response) => {
  const tokenData = (req as any).uploadTokenData as UploadToken | undefined;
  const accounts = tokenData?.accounts || [];

  res.json({ status: 'ok', data: { accounts } });
});

// Queue a transaction (from mobile)
app.post(
  '/create-transaction',
  validateUploadAuth,
  (req: Request, res: Response) => {
    const { accountId, amount, date, payee_name, notes } = req.body;

    if (!accountId || !date || amount === undefined || amount === null) {
      res.status(400).json({
        status: 'error',
        reason: 'Missing required fields: accountId, date, amount',
      });
      return;
    }

    const id = crypto.randomUUID();
    const transaction = {
      account: accountId,
      date,
      amount: typeof amount === 'number' ? amount : parseInt(amount, 10),
      payee_name: payee_name || '',
      imported_payee: payee_name || '',
      notes: notes || '',
      imported_id: `bill-upload-${id}`,
    };

    pendingTransactions.push({
      id,
      accountId,
      transaction,
      createdAt: Date.now(),
      status: 'pending',
    });

    res.json({ status: 'ok', data: { transactionId: id } });
  },
);

// Get pending transactions (desktop polls this)
app.get(
  '/pending-transactions',
  validateSessionMiddleware,
  (_req: Request, res: Response) => {
    const pending = pendingTransactions.filter(t => t.status === 'pending');
    res.json({ status: 'ok', data: { transactions: pending } });
  },
);

// Mark transactions as processed
app.post(
  '/mark-processed',
  validateSessionMiddleware,
  (req: Request, res: Response) => {
    const { ids } = req.body;
    if (Array.isArray(ids)) {
      for (const id of ids) {
        const t = pendingTransactions.find(pt => pt.id === id);
        if (t) t.status = 'processed';
      }
    }
    res.json({ status: 'ok' });
  },
);

// ─── Tunnel Management ────────────────────────────────────────────────────────

app.post(
  '/tunnel/start',
  validateSessionMiddleware,
  async (req: Request, res: Response) => {
    try {
      const port = parseInt(
        (req.body?.port as string) || process.env.ACTUAL_PORT || '5006',
        10,
      );
      const url = await tunnelManager.start(port);
      res.json({ status: 'ok', data: { tunnelUrl: url } });
    } catch (err: any) {
      res.status(500).json({ status: 'error', reason: err.message });
    }
  },
);

app.post(
  '/tunnel/stop',
  validateSessionMiddleware,
  (_req: Request, res: Response) => {
    tunnelManager.stop();
    res.json({ status: 'ok' });
  },
);

app.get(
  '/tunnel/status',
  validateSessionMiddleware,
  (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      data: {
        running: tunnelManager.isRunning,
        url: tunnelManager.url,
      },
    });
  },
);
