import * as Notifications from 'expo-notifications';
import { SchedulableTriggerInputTypes } from 'expo-notifications';
import { parts } from '@/domain/dates';
import type { Reminder } from '@/domain/reminders';

const CHANNEL = 'vencimentos';
export async function askPermission(): Promise<boolean> {
  await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Vencimentos', importance: Notifications.AndroidImportance.DEFAULT });
  const cur = await Notifications.getPermissionsAsync();
  return cur.granted || (await Notifications.requestPermissionsAsync()).granted;
}
/** Refaz a agenda local por inteiro. Nada passa por servidor. */
export async function syncReminders(list: Reminder[]): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const r of list) {
    const p = parts(r.date);
    const date = new Date(p.y, p.m - 1, p.d, r.hour, 0, 0);
    if (date.getTime() <= Date.now()) continue;
    await Notifications.scheduleNotificationAsync({ content: { title: r.title, body: r.body }, trigger: { type: SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL } });
  }
}
