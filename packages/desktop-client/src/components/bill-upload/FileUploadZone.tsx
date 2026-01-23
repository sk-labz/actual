import React, { useCallback, useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

type FileUploadZoneProps = {
  onFileSelected: (file: File) => void;
  isProcessing: boolean;
};

export function FileUploadZone({
  onFileSelected,
  isProcessing,
}: FileUploadZoneProps) {
  const { t } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (!isProcessing) setIsDragOver(true);
    },
    [isProcessing],
  );

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragOver(false);
      if (isProcessing) return;

      const file = e.dataTransfer.files[0];
      if (file && isValidFile(file)) {
        onFileSelected(file);
      }
    },
    [isProcessing, onFileSelected],
  );

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        onFileSelected(file);
      }
      // Reset so the same file can be selected again
      e.target.value = '';
    },
    [onFileSelected],
  );

  return (
    <View style={{ gap: 12 }}>
      <View
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => !isProcessing && fileInputRef.current?.click()}
        style={{
          border: `2px dashed ${isDragOver ? theme.formInputBorderSelected : theme.tableBorder}`,
          borderRadius: 12,
          padding: '40px 20px',
          textAlign: 'center',
          cursor: isProcessing ? 'default' : 'pointer',
          opacity: isProcessing ? 0.5 : 1,
          backgroundColor: isDragOver
            ? theme.tableRowBackgroundHover
            : 'transparent',
          transition: 'all 0.2s',
        }}
      >
        <View
          style={{
            fontSize: 14,
            color: theme.pageTextSubdued,
            marginBottom: 8,
          }}
        >
          {isProcessing ? (
            <Trans>Processing...</Trans>
          ) : (
            <Trans>Drag and drop a bill image or PDF here</Trans>
          )}
        </View>
        <View
          style={{
            fontSize: 12,
            color: theme.pageTextSubdued,
          }}
        >
          {t('Supports JPEG, PNG, and PDF files')}
        </View>
      </View>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,application/pdf"
        onChange={handleFileChange}
        style={{ display: 'none' }}
      />

      <Button
        variant="primary"
        isDisabled={isProcessing}
        onPress={() => fileInputRef.current?.click()}
      >
        <Trans>Choose File</Trans>
      </Button>
    </View>
  );
}

function isValidFile(file: File): boolean {
  return ['image/jpeg', 'image/png', 'application/pdf'].includes(file.type);
}
