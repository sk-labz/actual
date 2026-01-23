import React, { useCallback, useEffect, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { send } from 'loot-core/platform/client/fetch';
import { isElectron } from 'loot-core/shared/environment';

import { ExtractionResults, type ExtractedData } from './ExtractionResults';
import { FileUploadZone } from './FileUploadZone';
import { QRCodePanel } from './QRCodePanel';
import { TextPasteZone } from './TextPasteZone';
import { UploadQueue } from './UploadQueue';
import { useBillUploadApi, usePendingTransactions } from './useBillUploadApi';

import { Page } from '@desktop-client/components/Page';
import { useAccounts } from '@desktop-client/hooks/useAccounts';

type TabId = 'file' | 'text';

type OcrStatus = {
  available: boolean;
  running: boolean;
  checking: boolean;
  error?: string;
};

function useOcrServiceStatus(): OcrStatus & {
  install: (path: string) => Promise<void>;
  start: () => Promise<void>;
} {
  const [status, setStatus] = useState<OcrStatus>({
    available: false,
    running: false,
    checking: true,
  });

  useEffect(() => {
    if (!isElectron() || !window.Actual?.ocrServiceStatus) {
      // Not in Electron or IPC not available - assume OCR is external
      setStatus({ available: true, running: true, checking: false });
      return;
    }

    window.Actual.ocrServiceStatus().then(result => {
      setStatus({
        available: result.available,
        running: result.running,
        checking: false,
      });
    });
  }, []);

  const install = useCallback(async (sourcePath: string) => {
    if (!window.Actual?.ocrServiceDownload) return;
    setStatus(s => ({ ...s, checking: true, error: undefined }));
    try {
      const result = await window.Actual.ocrServiceDownload(sourcePath);
      if (result.success) {
        setStatus({ available: true, running: false, checking: false });
      } else {
        setStatus(s => ({
          ...s,
          checking: false,
          error: result.error || 'Install failed',
        }));
      }
    } catch (err: any) {
      setStatus(s => ({ ...s, checking: false, error: err.message }));
    }
  }, []);

  const start = useCallback(async () => {
    if (!window.Actual?.ocrServiceStart) return;
    setStatus(s => ({ ...s, checking: true }));
    try {
      const result = await window.Actual.ocrServiceStart();
      setStatus({ available: true, running: result.running, checking: false });
    } catch (err: any) {
      setStatus(s => ({ ...s, checking: false, error: err.message }));
    }
  }, []);

  return { ...status, install, start };
}

function OcrSetupBanner({
  ocrStatus,
}: {
  ocrStatus: OcrStatus & {
    install: (path: string) => Promise<void>;
    start: () => Promise<void>;
  };
}) {
  const { t } = useTranslation();
  const [binaryPath, setBinaryPath] = useState('');

  if (ocrStatus.checking) {
    return (
      <View
        style={{
          padding: 16,
          backgroundColor: theme.tableHeaderBackground,
          borderRadius: 8,
          marginBottom: 16,
        }}
      >
        <Trans>Checking OCR service status...</Trans>
      </View>
    );
  }

  if (ocrStatus.available && !ocrStatus.running) {
    return (
      <View
        style={{
          padding: 16,
          backgroundColor: theme.warningBackground,
          borderRadius: 8,
          marginBottom: 16,
          gap: 8,
        }}
      >
        <View style={{ fontWeight: 600, color: theme.warningText }}>
          <Trans>OCR Service Not Running</Trans>
        </View>
        <View style={{ fontSize: 13, color: theme.warningText }}>
          <Trans>
            The OCR service binary is installed but not running. Start it to
            enable bill scanning.
          </Trans>
        </View>
        <Button variant="primary" onPress={ocrStatus.start}>
          <Trans>Start OCR Service</Trans>
        </Button>
        {ocrStatus.error && (
          <View style={{ color: theme.errorText, fontSize: 12 }}>
            {ocrStatus.error}
          </View>
        )}
      </View>
    );
  }

  if (!ocrStatus.available) {
    return (
      <View
        style={{
          padding: 16,
          backgroundColor: theme.tableHeaderBackground,
          borderRadius: 8,
          marginBottom: 16,
          gap: 8,
        }}
      >
        <View style={{ fontWeight: 600, color: theme.pageText }}>
          <Trans>OCR Service Setup Required</Trans>
        </View>
        <View style={{ fontSize: 13, color: theme.pageTextSubdued }}>
          <Trans>
            To scan bills and extract transaction data, you need to install the
            OCR service. Build it from the packages/ocr-service directory:
          </Trans>
        </View>
        <View
          style={{
            fontFamily: 'monospace',
            fontSize: 12,
            backgroundColor: theme.pageBackground,
            padding: 8,
            borderRadius: 4,
            color: theme.pageText,
          }}
        >
          cd packages/ocr-service && ./build-standalone.sh
        </View>
        <View
          style={{
            flexDirection: 'row',
            gap: 8,
            alignItems: 'center',
            marginTop: 4,
          }}
        >
          <input
            type="text"
            placeholder={t('Path to ocr-service binary...')}
            value={binaryPath}
            onChange={e => setBinaryPath(e.target.value)}
            style={{
              flex: 1,
              padding: '6px 10px',
              borderRadius: 4,
              border: `1px solid ${theme.tableBorder}`,
              fontSize: 13,
            }}
          />
          <Button
            variant="primary"
            isDisabled={!binaryPath.trim()}
            onPress={() => ocrStatus.install(binaryPath.trim())}
          >
            <Trans>Install</Trans>
          </Button>
        </View>
        <View style={{ fontSize: 12, color: theme.pageTextSubdued }}>
          <Trans>
            You can still use text extraction without the OCR service. Image
            scanning requires the OCR binary.
          </Trans>
        </View>
        {ocrStatus.error && (
          <View style={{ color: theme.errorText, fontSize: 12 }}>
            {ocrStatus.error}
          </View>
        )}
      </View>
    );
  }

  return null;
}

export function BillUploadPage() {
  const { t } = useTranslation();
  const accounts = useAccounts();
  const api = useBillUploadApi();
  const pendingItems = usePendingTransactions(api);
  const ocrStatus = useOcrServiceStatus();

  const [activeTab, setActiveTab] = useState<TabId>('file');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [extractedData, setExtractedData] = useState<ExtractedData | null>(
    null,
  );
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileSelected = useCallback(
    async (file: File) => {
      setIsProcessing(true);
      setError(null);
      setExtractedData(null);
      setSuccessMessage(null);

      try {
        const result = await api.uploadFile(file);
        if (result?.data?.extracted) {
          const extracted = result.data.extracted;
          setExtractedData({
            amount: extracted.amount
              ? (Math.abs(extracted.amount) / 100).toFixed(2)
              : '',
            date: extracted.date || new Date().toISOString().split('T')[0],
            payee_name: extracted.payee_name || '',
            notes: extracted.notes || '',
            confidence: extracted.confidence || 0,
          });
        } else {
          setError(t('Could not extract data from the file'));
        }
      } catch (err: any) {
        setError(err.message || t('Upload failed'));
      } finally {
        setIsProcessing(false);
      }
    },
    [api, t],
  );

  const handleTextSubmit = useCallback(
    async (text: string) => {
      setIsProcessing(true);
      setError(null);
      setExtractedData(null);
      setSuccessMessage(null);

      try {
        const result = await api.parseText(text);
        if (result?.data?.extracted) {
          const extracted = result.data.extracted;
          setExtractedData({
            amount: extracted.amount
              ? (Math.abs(extracted.amount) / 100).toFixed(2)
              : '',
            date: extracted.date || new Date().toISOString().split('T')[0],
            payee_name: extracted.payee_name || '',
            notes: extracted.notes || '',
            confidence: extracted.confidence || 0,
          });
        } else {
          setError(t('Could not extract data from text'));
        }
      } catch (err: any) {
        setError(err.message || t('Parse failed'));
      } finally {
        setIsProcessing(false);
      }
    },
    [api, t],
  );

  const handleSave = useCallback(async () => {
    if (!extractedData || !selectedAccountId) return;

    setIsSaving(true);
    setError(null);

    try {
      const amount = -Math.round(parseFloat(extractedData.amount) * 100); // Negative for expense

      const result = await send('transactions-import', {
        accountId: selectedAccountId,
        transactions: [
          {
            account: selectedAccountId,
            date: extractedData.date,
            amount,
            payee_name: extractedData.payee_name,
            imported_payee: extractedData.payee_name,
            notes: extractedData.notes,
            imported_id: `bill-upload-${Date.now()}`,
          },
        ],
        isPreview: false,
      });

      if (result?.errors?.length > 0) {
        setError(result.errors[0].message || t('Import failed'));
      } else {
        setSuccessMessage(
          t('Transaction saved! {{count}} added.', {
            count: result?.added?.length || 1,
          }),
        );
        setExtractedData(null);
        setSelectedAccountId('');
      }
    } catch (err: any) {
      setError(err.message || t('Failed to save transaction'));
    } finally {
      setIsSaving(false);
    }
  }, [extractedData, selectedAccountId, t]);

  const handleProcessPending = useCallback(
    async (item: any) => {
      const tx = item.transaction;
      setExtractedData({
        amount: (Math.abs(tx.amount) / 100).toFixed(2),
        date: tx.date,
        payee_name: tx.payee_name || '',
        notes: tx.notes || '',
        confidence: 0,
      });
      setSelectedAccountId(item.accountId);

      // Mark as processed
      try {
        await api.markProcessed([item.id]);
      } catch {
        // Ignore
      }
    },
    [api],
  );

  const handleCancel = useCallback(() => {
    setExtractedData(null);
    setError(null);
    setSuccessMessage(null);
  }, []);

  return (
    <Page
      header={
        <View
          style={{
            fontSize: 18,
            fontWeight: 600,
            color: theme.pageText,
            marginRight: 15,
          }}
        >
          <Trans>Bill Upload</Trans>
        </View>
      }
      padding={10}
    >
      <View
        style={{
          flexDirection: 'row',
          gap: 24,
          flex: 1,
        }}
      >
        {/* Left: Upload Area */}
        <View style={{ flex: 1, gap: 16 }}>
          {/* OCR Setup Banner (Electron only) */}
          {isElectron() && <OcrSetupBanner ocrStatus={ocrStatus} />}

          {/* Tab switcher */}
          <View style={{ flexDirection: 'row', gap: 0 }}>
            <TabButton
              active={activeTab === 'file'}
              onPress={() => setActiveTab('file')}
            >
              <Trans>Photo / File</Trans>
            </TabButton>
            <TabButton
              active={activeTab === 'text'}
              onPress={() => setActiveTab('text')}
            >
              <Trans>Text / SMS</Trans>
            </TabButton>
          </View>

          {activeTab === 'file' ? (
            <FileUploadZone
              onFileSelected={handleFileSelected}
              isProcessing={isProcessing}
            />
          ) : (
            <TextPasteZone
              onTextSubmit={handleTextSubmit}
              isProcessing={isProcessing}
            />
          )}

          {/* Error display */}
          {error && (
            <View
              style={{
                padding: 12,
                backgroundColor: theme.errorBackground,
                borderRadius: 6,
                color: theme.errorText,
                fontSize: 13,
              }}
            >
              {error}
            </View>
          )}

          {/* Success display */}
          {successMessage && (
            <View
              style={{
                padding: 12,
                backgroundColor: theme.noticeBackground,
                borderRadius: 6,
                color: theme.noticeText,
                fontSize: 13,
              }}
            >
              {successMessage}
              <Button
                variant="bare"
                onPress={() => setSuccessMessage(null)}
                style={{ marginLeft: 8 }}
              >
                <Trans>Dismiss</Trans>
              </Button>
            </View>
          )}

          {/* Extraction Results */}
          {extractedData && (
            <ExtractionResults
              data={extractedData}
              accounts={accounts}
              selectedAccountId={selectedAccountId}
              onDataChange={setExtractedData}
              onAccountChange={setSelectedAccountId}
              onSave={handleSave}
              onCancel={handleCancel}
              isSaving={isSaving}
            />
          )}

          {/* Pending queue from mobile */}
          <UploadQueue items={pendingItems} onProcess={handleProcessPending} />
        </View>

        {/* Right: QR Code Panel */}
        <View style={{ width: 300, flexShrink: 0 }}>
          <QRCodePanel api={api} accounts={accounts} />
        </View>
      </View>
    </Page>
  );
}

function TabButton({
  active,
  onPress,
  children,
}: {
  active: boolean;
  onPress: () => void;
  children: React.ReactNode;
}) {
  return (
    <Button
      variant={active ? 'primary' : 'bare'}
      onPress={onPress}
      style={{
        borderRadius: 0,
        padding: '8px 20px',
        fontSize: 14,
        fontWeight: 600,
      }}
    >
      {children}
    </Button>
  );
}
