import React from 'react';
import { requestWidgetUpdate } from 'react-native-android-widget';
import type { AppData } from '../store';
import { todayKey } from '../utils/date';
import { buildSnapshot } from './snapshot';
import { TodayWidget, WIDGET_NAME } from './TodayWidget';

/** Redesenha o widget com o estado atual do app (se houver algum na tela inicial). */
export async function updateWidget(s: AppData): Promise<void> {
  const data = buildSnapshot(s, todayKey());
  await requestWidgetUpdate({
    widgetName: WIDGET_NAME,
    renderWidget: (info) => <TodayWidget data={data} compact={info.height < 130} />,
  });
}
