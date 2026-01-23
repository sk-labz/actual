import React, { useRef, type CSSProperties, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { SvgDotsHorizontalTriple } from '@actual-app/components/icons/v1';
import { Menu } from '@actual-app/components/menu';
import { Popover } from '@actual-app/components/popover';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { useContextMenu } from '@desktop-client/hooks/useContextMenu';

type WidgetCardProps = {
  title: string;
  isEditing?: boolean;
  children: ReactNode;
  onRemove?: () => void;
  onConfigure?: () => void;
  style?: CSSProperties;
  headerRight?: ReactNode;
};

export function WidgetCard({
  title,
  isEditing,
  children,
  onRemove,
  onConfigure,
  style,
  headerRight,
}: WidgetCardProps) {
  const { t } = useTranslation();
  const triggerRef = useRef(null);
  const viewRef = useRef(null);
  const {
    setMenuOpen,
    menuOpen,
    handleContextMenu,
    resetPosition,
    position,
    asContextMenu,
  } = useContextMenu();

  const menuItems = [
    ...(onConfigure
      ? [{ name: 'configure' as const, text: t('Configure') }]
      : []),
    ...(onRemove ? [{ name: 'remove' as const, text: t('Remove') }] : []),
  ];

  return (
    <View
      ref={viewRef}
      onContextMenu={isEditing ? handleContextMenu : undefined}
      style={{
        backgroundColor: theme.tableBackground,
        borderRadius: 6,
        height: '100%',
        width: '100%',
        boxShadow: '0 2px 6px rgba(0, 0, 0, .15)',
        transition: 'box-shadow .25s, filter .25s',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        ...(isEditing
          ? {
              cursor: 'move',
              filter: 'grayscale(0.3)',
              ':hover': {
                filter: 'grayscale(0)',
                boxShadow: '0 4px 12px rgba(0, 0, 0, .2)',
              },
            }
          : {
              ':hover': {
                boxShadow: '0 4px 6px rgba(0, 0, 0, .15)',
              },
            }),
        ...style,
      }}
    >
      {/* Header */}
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '12px 16px 8px',
          borderBottom: `1px solid ${theme.tableBorder}`,
        }}
      >
        <View
          style={{
            fontSize: 14,
            fontWeight: 600,
            color: theme.pageTextSubdued,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            flex: 1,
          }}
        >
          {title}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          {headerRight}
          {isEditing && menuItems.length > 0 && (
            <>
              <Button
                ref={triggerRef}
                variant="bare"
                aria-label={t('Menu')}
                onPress={() => {
                  resetPosition();
                  setMenuOpen(true);
                }}
                style={{ padding: 4 }}
              >
                <SvgDotsHorizontalTriple
                  width={15}
                  height={15}
                  style={{ transform: 'rotateZ(90deg)' }}
                />
              </Button>
              <Popover
                triggerRef={asContextMenu ? viewRef : triggerRef}
                isOpen={Boolean(menuOpen)}
                onOpenChange={() => setMenuOpen(false)}
                isNonModal
                placement={asContextMenu ? 'bottom start' : 'bottom end'}
                {...position}
              >
                <Menu
                  onMenuSelect={item => {
                    setMenuOpen(false);
                    if (item === 'remove') onRemove?.();
                    if (item === 'configure') onConfigure?.();
                  }}
                  items={menuItems}
                />
              </Popover>
            </>
          )}
        </View>
      </View>

      {/* Content */}
      <View style={{ flex: 1, padding: '8px 16px 12px', overflow: 'hidden' }}>
        {children}
      </View>
    </View>
  );
}
