import React from 'react';
import { registerWidgetTaskHandler, type WidgetTaskHandlerProps } from 'react-native-android-widget';
import { useStore } from '../store';
import { todayKey } from '../utils/date';
import { buildSnapshot } from './snapshot';
import { TodayWidget, WIDGET_NAME } from './TodayWidget';

/**
 * Roda em segundo plano quando o Android pede para desenhar o widget
 * (ao adicionar, a cada ~30 min e quando o app pede atualização).
 * Lê os dados locais, garante as ideias do dia e desenha.
 */
async function handler({ widgetInfo, widgetAction, renderWidget }: WidgetTaskHandlerProps) {
  if (widgetInfo.widgetName !== WIDGET_NAME || widgetAction === 'WIDGET_DELETED') return;
  if (!useStore.getState().hydrated) await useStore.persist.rehydrate();
  const today = todayKey();
  const s = useStore.getState();
  if (s.settings.onboarded) s.ensureDaily(today);
  const data = buildSnapshot(useStore.getState(), today);
  renderWidget(<TodayWidget data={data} compact={widgetInfo.height < 130} />);
}

export function registerWidget(): void {
  registerWidgetTaskHandler(handler);
}
