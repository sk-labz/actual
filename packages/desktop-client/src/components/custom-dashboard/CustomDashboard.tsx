import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Dialog, DialogTrigger } from 'react-aria-components';
import ReactGridLayout, { type Layout } from 'react-grid-layout';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { useResponsive } from '@actual-app/components/hooks/useResponsive';
import { Menu } from '@actual-app/components/menu';
import { Popover } from '@actual-app/components/popover';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { send } from 'loot-core/platform/client/fetch';
import { type Widget } from 'loot-core/types/models';

import { WidgetConfigModal } from './WidgetConfigModal';
import {
  BudgetProgressWidget,
  NetWorthSummaryWidget,
  RecentTransactionsWidget,
  SpendingByCategoryWidget,
} from './widgets';

import { MOBILE_NAV_HEIGHT } from '@desktop-client/components/mobile/MobileNavTabs';
import { MobilePageHeader, Page } from '@desktop-client/components/Page';
import {
  useDashboard,
  useDashboardPages,
} from '@desktop-client/hooks/useDashboard';
import { useResizeObserver } from '@desktop-client/hooks/useResizeObserver';

import './custom-dashboard.scss';

const CUSTOM_WIDGET_TYPES = [
  'net-worth-summary',
  'spending-by-category',
  'budget-progress',
  'recent-transactions',
] as const;

type CustomWidgetType = (typeof CUSTOM_WIDGET_TYPES)[number];

function isCustomWidget(widget: Widget): boolean {
  return (CUSTOM_WIDGET_TYPES as readonly string[]).includes(widget.type);
}

// eslint-disable-next-line @typescript-eslint/no-empty-function
function noop() {}

const DEFAULT_WIDGET_SIZES: Record<
  CustomWidgetType,
  { w: number; h: number; minW: number; minH: number }
> = {
  'net-worth-summary': { w: 4, h: 2, minW: 3, minH: 2 },
  'spending-by-category': { w: 4, h: 3, minW: 3, minH: 2 },
  'budget-progress': { w: 4, h: 3, minW: 3, minH: 2 },
  'recent-transactions': { w: 4, h: 3, minW: 3, minH: 2 },
};

export function CustomDashboard() {
  const { t } = useTranslation();
  const { isNarrowWidth } = useResponsive();
  const [isEditing, setIsEditing] = useState(false);
  const [configWidget, setConfigWidget] = useState<Widget | null>(null);

  // Get or create the custom dashboard page
  const { data: dashboardPages = [] } = useDashboardPages();
  const [dashboardPageId, setDashboardPageId] = useState<string | null>(null);

  useEffect(() => {
    async function ensureDashboardPage() {
      if (dashboardPages.length === 0) return;

      // Look for an existing "My Dashboard" page
      const existing = dashboardPages.find(p => p.name === 'My Dashboard');
      if (existing) {
        setDashboardPageId(existing.id);
      } else {
        // Create one
        const id = await send('dashboard-create', { name: 'My Dashboard' });
        setDashboardPageId(id);
      }
    }
    ensureDashboardPage();
  }, [dashboardPages]);

  const { data: allWidgets = [], isLoading } = useDashboard(
    dashboardPageId || '',
  );

  // Filter to only custom widgets
  const widgets = useMemo(
    () => allWidgets.filter(isCustomWidget),
    [allWidgets],
  );

  const widgetMap = useMemo(
    () => new Map(widgets.map(w => [w.id, w])),
    [widgets],
  );

  // Container width measurement
  const [containerWidth, setContainerWidth] = useState(0);
  const handleResize = useCallback((contentRect: DOMRectReadOnly) => {
    setContainerWidth(Math.floor(contentRect.width));
  }, []);
  const containerRef = useResizeObserver<HTMLDivElement>(handleResize);
  const isMounted = containerWidth > 0;

  // Layout computation
  const desktopLayout = useMemo(() => {
    return widgets.map(widget => {
      const defaults =
        DEFAULT_WIDGET_SIZES[widget.type as CustomWidgetType] ||
        DEFAULT_WIDGET_SIZES['net-worth-summary'];
      return {
        i: widget.id,
        x: widget.x,
        y: widget.y,
        w: widget.width,
        h: widget.height,
        minW: defaults.minW,
        minH: defaults.minH,
      };
    });
  }, [widgets]);

  const mobileLayout = useMemo(() => {
    const sorted = [...widgets].sort((a, b) =>
      a.y !== b.y ? a.y - b.y : a.x - b.x,
    );
    let currentY = 0;
    return sorted.map(widget => {
      const y = currentY;
      currentY += widget.height;
      return { i: widget.id, x: 0, y, w: 1, h: widget.height };
    });
  }, [widgets]);

  const currentLayout = isNarrowWidth ? mobileLayout : desktopLayout;

  const onLayoutChange = (newLayout: Layout) => {
    if (!isEditing) return;
    send(
      'dashboard-update',
      newLayout.map(item => ({
        id: item.i,
        width: item.w,
        height: item.h,
        x: item.x,
        y: item.y,
      })),
    );
  };

  const onAddWidget = (type: CustomWidgetType) => {
    if (!dashboardPageId) return;
    const defaults = DEFAULT_WIDGET_SIZES[type];
    send('dashboard-add-widget', {
      type,
      width: defaults.w,
      height: defaults.h,
      meta: null,
      dashboard_page_id: dashboardPageId,
    });
  };

  const onRemoveWidget = (widgetId: string) => {
    send('dashboard-remove-widget', widgetId);
  };

  const onWidgetMetaChange = (widgetId: string, meta: Widget['meta']) => {
    send('dashboard-update-widget', { id: widgetId, meta });
  };

  if (!dashboardPageId || isLoading) {
    return (
      <Page
        header={
          isNarrowWidth ? (
            <MobilePageHeader title={t('My Dashboard')} />
          ) : (
            <DashboardHeader
              isEditing={false}
              onToggleEdit={noop}
              onAddWidget={noop}
            />
          )
        }
        padding={10}
      >
        <View
          style={{
            flex: 1,
            justifyContent: 'center',
            alignItems: 'center',
            color: theme.pageTextSubdued,
          }}
        >
          <Trans>Loading dashboard...</Trans>
        </View>
      </Page>
    );
  }

  return (
    <Page
      header={
        isNarrowWidth ? (
          <MobilePageHeader title={t('My Dashboard')} />
        ) : (
          <DashboardHeader
            isEditing={isEditing}
            onToggleEdit={() => setIsEditing(!isEditing)}
            onAddWidget={onAddWidget}
          />
        )
      }
      padding={10}
    >
      {widgets.length === 0 ? (
        <EmptyState onAddWidget={onAddWidget} />
      ) : (
        <View
          data-testid="custom-dashboard"
          innerRef={containerRef}
          style={{ userSelect: 'none', paddingBottom: MOBILE_NAV_HEIGHT }}
        >
          {isMounted && (
            <ReactGridLayout
              width={containerWidth}
              layout={currentLayout}
              gridConfig={{
                cols: isNarrowWidth ? 1 : 12,
                rowHeight: 100,
              }}
              dragConfig={{
                enabled: !isNarrowWidth && isEditing,
              }}
              resizeConfig={{
                enabled: !isNarrowWidth && isEditing,
              }}
              onLayoutChange={!isNarrowWidth ? onLayoutChange : undefined}
            >
              {currentLayout.map(item => {
                const widget = widgetMap.get(item.i);
                if (!widget) return null;

                return (
                  <div key={item.i}>
                    {renderWidget(widget, {
                      isEditing,
                      onRemove: () => onRemoveWidget(item.i),
                      onConfigure: () => setConfigWidget(widget),
                    })}
                  </div>
                );
              })}
            </ReactGridLayout>
          )}
        </View>
      )}

      {configWidget && (
        <WidgetConfigModal
          widget={configWidget}
          onSave={meta => onWidgetMetaChange(configWidget.id, meta)}
          onClose={() => setConfigWidget(null)}
        />
      )}
    </Page>
  );
}

function renderWidget(
  widget: Widget,
  props: {
    isEditing: boolean;
    onRemove: () => void;
    onConfigure: () => void;
  },
) {
  switch (widget.type) {
    case 'net-worth-summary':
      return (
        <NetWorthSummaryWidget
          isEditing={props.isEditing}
          meta={widget.meta}
          onRemove={props.onRemove}
          onConfigure={props.onConfigure}
        />
      );
    case 'spending-by-category':
      return (
        <SpendingByCategoryWidget
          isEditing={props.isEditing}
          meta={widget.meta}
          onRemove={props.onRemove}
          onConfigure={props.onConfigure}
        />
      );
    case 'budget-progress':
      return (
        <BudgetProgressWidget
          isEditing={props.isEditing}
          meta={widget.meta}
          onRemove={props.onRemove}
          onConfigure={props.onConfigure}
        />
      );
    case 'recent-transactions':
      return (
        <RecentTransactionsWidget
          isEditing={props.isEditing}
          meta={widget.meta}
          onRemove={props.onRemove}
          onConfigure={props.onConfigure}
        />
      );
    default:
      return null;
  }
}

// ─── Dashboard Header ──────────────────────────────────────────────────────────

type DashboardHeaderProps = {
  isEditing: boolean;
  onToggleEdit: () => void;
  onAddWidget: (type: CustomWidgetType) => void;
};

function DashboardHeader({
  isEditing,
  onToggleEdit,
  onAddWidget,
}: DashboardHeaderProps) {
  const { t } = useTranslation();

  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginRight: 15,
      }}
    >
      <View style={{ fontSize: 18, fontWeight: 600, color: theme.pageText }}>
        <Trans>My Dashboard</Trans>
      </View>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        <DialogTrigger>
          <Button variant="primary">
            <Trans>Add Widget</Trans>
          </Button>
          <Popover>
            <Dialog>
              <Menu
                slot="close"
                onMenuSelect={item => {
                  onAddWidget(item as CustomWidgetType);
                }}
                items={[
                  {
                    name: 'net-worth-summary' as const,
                    text: t('Net Worth Summary'),
                  },
                  {
                    name: 'spending-by-category' as const,
                    text: t('Spending by Category'),
                  },
                  {
                    name: 'budget-progress' as const,
                    text: t('Budget Progress'),
                  },
                  {
                    name: 'recent-transactions' as const,
                    text: t('Recent Transactions'),
                  },
                ]}
              />
            </Dialog>
          </Popover>
        </DialogTrigger>

        <Button onPress={onToggleEdit}>
          {isEditing ? (
            <Trans>Done Editing</Trans>
          ) : (
            <Trans>Edit Dashboard</Trans>
          )}
        </Button>
      </View>
    </View>
  );
}

// ─── Empty State ──────────────────────────────────────────────────────────────

function EmptyState({
  onAddWidget,
}: {
  onAddWidget: (type: CustomWidgetType) => void;
}) {
  const { t } = useTranslation();

  return (
    <View
      style={{
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 40,
      }}
    >
      <View
        style={{
          fontSize: 20,
          fontWeight: 600,
          color: theme.pageText,
          marginBottom: 8,
        }}
      >
        <Trans>Welcome to Your Dashboard</Trans>
      </View>
      <View
        style={{
          fontSize: 14,
          color: theme.pageTextSubdued,
          marginBottom: 24,
          textAlign: 'center',
          maxWidth: 400,
        }}
      >
        <Trans>
          Add widgets to create your personalized financial overview. Drag and
          resize them to fit your needs.
        </Trans>
      </View>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: 12,
          justifyContent: 'center',
        }}
      >
        {[
          { type: 'net-worth-summary' as const, label: t('Net Worth Summary') },
          {
            type: 'spending-by-category' as const,
            label: t('Spending by Category'),
          },
          { type: 'budget-progress' as const, label: t('Budget Progress') },
          {
            type: 'recent-transactions' as const,
            label: t('Recent Transactions'),
          },
        ].map(item => (
          <Button
            key={item.type}
            variant="primary"
            onPress={() => onAddWidget(item.type)}
            style={{ padding: '8px 16px' }}
          >
            + {item.label}
          </Button>
        ))}
      </View>
    </View>
  );
}
