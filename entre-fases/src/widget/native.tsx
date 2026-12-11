import React from 'react';
import { registerWidgetTaskHandler, requestWidgetUpdate, type WidgetTaskHandlerProps } from 'react-native-android-widget';
import type { AppData } from '../store';
import { useStore } from '../store';
import { todayKey } from '../utils/date';
import { buildSnapshot } from './snapshot';
import { TodayWidget, WIDGET_NAME } from './TodayWidget';

/**
 * Roda em segundo plano quando o Android pede para desenhar o widget
 * (ao adicionar, a cada ~30 min e ao tocar). Lê os dados locais,
 * garante as ideias do dia e desenha.
 */
async function handler({ widgetInfo, widgetAction, renderWidget }: WidgetTaskHandlerProps) {
  if (widgetInfo.widgetName !== WIDGET_NAME || widgetAction === 'WIDGET_DELETED') return;
  if (!useStore.getState().hydrated) await useStore.persist.rehydrate();
  const today = todayKey();
  if (useStore.getState().settings.onboarded) useStore.getState().ensureDaily(today);
  const data = buildSnapshot(useStore.getState(), today);
  renderWidget(<TodayWidget data={data} compact={widgetInfo.height < 130} />);
}

export function register(): void {
  registerWidgetTaskHandler(handler);
}

/** Redesenha os widgets da tela inicial com o estado atual do app. */
export async function update(s: AppData): Promise<void> {
  const data = buildSnapshot(s, todayKey());
  await requestWidgetUpdate({
    widgetName: WIDGET_NAME,
    renderWidget: (info) => <TodayWidget data={data} compact={info.height < 130} />,
  });
}
