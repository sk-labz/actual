import { useCallback, useEffect, useRef, useState } from 'react';

import { send } from 'loot-core/platform/client/fetch';

import { useServerURL } from '@desktop-client/components/ServerContext';

/**
 * Hook providing API calls to the bill upload endpoints on the sync server.
 * Uses the sync server URL and user token for authentication.
 */
export function useBillUploadApi() {
  const serverUrl = useServerURL();
  const tokenRef = useRef<string | null>(null);

  // Fetch user token from loot-core on mount
  useEffect(() => {
    send('get-user-token').then(token => {
      tokenRef.current = token;
    });
  }, []);

  const apiFetch = useCallback(
    async (path: string, options: RequestInit = {}) => {
      const url = `${serverUrl}/bill-upload${path}`;
      const headers: Record<string, string> = {
        ...(options.headers as Record<string, string>),
      };

      if (tokenRef.current) {
        headers['X-Actual-Token'] = tokenRef.current;
      }

      const response = await fetch(url, { ...options, headers });
      if (!response.ok) {
        const text = await response.text();
        throw new Error(`API error ${response.status}: ${text}`);
      }
      return response.json();
    },
    [serverUrl],
  );

  const uploadFile = useCallback(
    async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);

      const url = `${serverUrl}/bill-upload/upload-bill`;
      const headers: Record<string, string> = {};
      if (tokenRef.current) {
        headers['X-Actual-Token'] = tokenRef.current;
      }

      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: formData,
      });

      if (!response.ok) {
        const text = await response.text();
        throw new Error(`Upload error ${response.status}: ${text}`);
      }
      return response.json();
    },
    [serverUrl],
  );

  const parseText = useCallback(
    async (text: string) => {
      return apiFetch('/parse-text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
    },
    [apiFetch],
  );

  const generateUploadToken = useCallback(
    async (accounts: Array<{ id: string; name: string }>) => {
      return apiFetch('/generate-upload-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accounts }),
      });
    },
    [apiFetch],
  );

  const startTunnel = useCallback(async () => {
    return apiFetch('/tunnel/start', { method: 'POST' });
  }, [apiFetch]);

  const stopTunnel = useCallback(async () => {
    return apiFetch('/tunnel/stop', { method: 'POST' });
  }, [apiFetch]);

  const getTunnelStatus = useCallback(async () => {
    return apiFetch('/tunnel/status');
  }, [apiFetch]);

  const getPendingTransactions = useCallback(async () => {
    return apiFetch('/pending-transactions');
  }, [apiFetch]);

  const markProcessed = useCallback(
    async (ids: string[]) => {
      return apiFetch('/mark-processed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      });
    },
    [apiFetch],
  );

  return {
    uploadFile,
    parseText,
    generateUploadToken,
    startTunnel,
    stopTunnel,
    getTunnelStatus,
    getPendingTransactions,
    markProcessed,
  };
}

/**
 * Hook to poll for pending transactions from mobile uploads.
 */
export function usePendingTransactions(
  api: ReturnType<typeof useBillUploadApi>,
) {
  const [pending, setPending] = useState<any[]>([]);

  useEffect(() => {
    let active = true;

    const poll = async () => {
      try {
        const data = await api.getPendingTransactions();
        if (active && data?.data?.transactions) {
          setPending(data.data.transactions);
        }
      } catch {
        // Ignore errors during polling
      }
    };

    poll();
    const interval = setInterval(poll, 5000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [api]);

  return pending;
}
