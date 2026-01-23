import React, { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

type TextPasteZoneProps = {
  onTextSubmit: (text: string) => void;
  isProcessing: boolean;
};

export function TextPasteZone({
  onTextSubmit,
  isProcessing,
}: TextPasteZoneProps) {
  const { t } = useTranslation();
  const [text, setText] = useState('');

  const handleSubmit = () => {
    if (text.trim()) {
      onTextSubmit(text.trim());
    }
  };

  return (
    <View style={{ gap: 12 }}>
      <textarea
        value={text}
        onChange={e => setText(e.target.value)}
        placeholder={t(
          'Paste your SMS, bank notification, or bill text here...',
        )}
        disabled={isProcessing}
        style={{
          width: '100%',
          minHeight: 120,
          padding: 12,
          border: `1px solid ${theme.tableBorder}`,
          borderRadius: 8,
          fontSize: 14,
          fontFamily: 'inherit',
          resize: 'vertical',
          backgroundColor: theme.tableBackground,
          color: theme.pageText,
          opacity: isProcessing ? 0.5 : 1,
        }}
      />

      <Button
        variant="primary"
        isDisabled={isProcessing || !text.trim()}
        onPress={handleSubmit}
      >
        <Trans>Extract Data</Trans>
      </Button>
    </View>
  );
}
