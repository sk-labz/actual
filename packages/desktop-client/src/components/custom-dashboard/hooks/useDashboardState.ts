import { useCallback, useState } from 'react';

import { send } from 'loot-core/platform/client/fetch';
import { type Widget } from 'loot-core/types/models';

import { useDashboard } from '@desktop-client/hooks/useDashboard';

export type CustomDashboardWidget = Widget & {
  type:
    | 'net-worth-summary'
    | 'spending-by-category'
    | 'budget-progress'
    | 'recent-transactions';
};

export function useCustomDashboardState(dashboardPageId: string) {
  const { data: widgets, isLoading } = useDashboard(dashboardPageId);
  const [isEditing, setIsEditing] = useState(false);

  const customWidgets = widgets.filter(
    (w): w is CustomDashboardWidget =>
      w.type === 'net-worth-summary' ||
      w.type === 'spending-by-category' ||
      w.type === 'budget-progress' ||
      w.type === 'recent-transactions',
  );

  const addWidget = useCallback(
    (
      type: CustomDashboardWidget['type'],
      meta: Widget['meta'] = null,
      width = 4,
      height = 2,
    ) => {
      send('dashboard-add-widget', {
        type,
        width,
        height,
        meta,
        dashboard_page_id: dashboardPageId,
      });
    },
    [dashboardPageId],
  );

  const removeWidget = useCallback((widgetId: string) => {
    send('dashboard-remove-widget', widgetId);
  }, []);

  const updateLayout = useCallback(
    (
      layout: Array<{
        id: string;
        x: number;
        y: number;
        width: number;
        height: number;
      }>,
    ) => {
      send(
        'dashboard-update',
        layout.map(item => ({
          id: item.id,
          width: item.width,
          height: item.height,
          x: item.x,
          y: item.y,
        })),
      );
    },
    [],
  );

  const updateWidgetMeta = useCallback(
    (widgetId: string, meta: Widget['meta']) => {
      send('dashboard-update-widget', { id: widgetId, meta });
    },
    [],
  );

  return {
    widgets: customWidgets,
    allWidgets: widgets,
    isLoading,
    isEditing,
    setIsEditing,
    addWidget,
    removeWidget,
    updateLayout,
    updateWidgetMeta,
  };
}
