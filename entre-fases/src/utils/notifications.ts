import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { ImportantDate, PeriodLog, Profile, Settings } from '../data/types';
import { getCycleInfo } from '../engine/cycle';
import { addDays, fromKey, nextAnnual, todayKey } from './date';

/**
 * Lembretes 100% locais (agendados no próprio aparelho, sem servidor).
 * Os textos são discretos de propósito: nada sobre o ciclo aparece na tela bloqueada.
 */

const CHANNEL = 'lembretes';
let lastSignature = '';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

export type NotifyStatus = 'ok' | 'off' | 'denied' | 'unsupported';

export async function ensurePermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

interface Input {
  settings: Settings;
  importantDates: ImportantDate[];
  periods: PeriodLog[];
  profile: Profile;
}

export async function syncNotifications({ settings, importantDates, periods, profile }: Input): Promise<NotifyStatus> {
  if (Platform.OS === 'web') return 'unsupported';
  const wantsDates = settings.notifyDates && importantDates.some((d) => d.remind);
  const wantsPeriod = settings.notifyPeriod && profile.cycleConsent && periods.length > 0;
  const signature = JSON.stringify([settings.notifyDaily, settings.notifyHour, wantsDates, wantsPeriod, importantDates, periods, profile.cycleLength, profile.periodLength, todayKey()]);
  if (signature === lastSignature) return 'ok';
  lastSignature = signature;

  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!settings.notifyDaily && !wantsDates && !wantsPeriod) return 'off';

  const granted = (await Notifications.getPermissionsAsync()).granted;
  if (!granted) return 'denied';

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Lembretes',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const T = Notifications.SchedulableTriggerInputTypes;
  const name = profile.nickname || profile.name || 'ela';

  if (settings.notifyDaily) {
    await Notifications.scheduleNotificationAsync({
      content: { title: 'Entre Fases', body: `Sua ideia de hoje para ${name} está pronta.` },
      trigger: { type: T.DAILY, hour: settings.notifyHour, minute: 0, channelId: CHANNEL },
    });
  }

  if (wantsDates) {
    const today = todayKey();
    for (const d of importantDates.filter((x) => x.remind)) {
      const next = d.yearly ? nextAnnual(d.date, today) : d.date;
      if (next < today) continue;
      const dayBefore = addDays(next, -1);
      if (d.yearly) {
        const before = fromKey(dayBefore);
        const on = fromKey(next);
        await Notifications.scheduleNotificationAsync({
          content: { title: 'Amanhã é um dia especial', body: `${d.title} — que tal preparar algo?` },
          trigger: { type: T.YEARLY, month: before.getMonth(), day: before.getDate(), hour: 10, minute: 0, channelId: CHANNEL },
        });
        await Notifications.scheduleNotificationAsync({
          content: { title: 'Hoje é dia de comemorar', body: d.title },
          trigger: { type: T.YEARLY, month: on.getMonth(), day: on.getDate(), hour: 9, minute: 0, channelId: CHANNEL },
        });
      } else {
        const at = fromKey(dayBefore);
        at.setHours(10, 0, 0, 0);
        if (at.getTime() > Date.now()) {
          await Notifications.scheduleNotificationAsync({
            content: { title: 'Amanhã é um dia especial', body: d.title },
            trigger: { type: T.DATE, date: at, channelId: CHANNEL },
          });
        }
      }
    }
  }

  if (wantsPeriod) {
    const info = getCycleInfo(periods, todayKey(), profile);
    if (info.nextPeriod && !info.stale) {
      const at = fromKey(addDays(info.nextPeriod, -2));
      at.setHours(10, 0, 0, 0);
      if (at.getTime() > Date.now()) {
        await Notifications.scheduleNotificationAsync({
          content: { title: 'Entre Fases', body: 'Que tal preparar algo aconchegante para os próximos dias?' },
          trigger: { type: T.DATE, date: at, channelId: CHANNEL },
        });
      }
    }
  }
  return 'ok';
}
