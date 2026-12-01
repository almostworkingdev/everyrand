import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { Ledger } from '@/core/cycles';
import type { Goal, NotifKind } from '@/core/types';
import { planNotifications } from './plan';

export { milestoneFor, planNotifications } from './plan';

const TITLES: Record<NotifKind, string> = {
  checkIn: 'Payday',
  saveFirst: 'Save first',
  countdown: 'Payday soon',
  halfway: 'Halfway to payday',
  sweep: 'Before payday',
  savingsNotDone: 'Savings',
  milestones: 'Goal',
  morning: 'Today',
  logReminder: 'Spending',
  debitHeadsUp: 'Debit order',
  unpaidNudge: 'Bills',
};

export async function setupNotifications(): Promise<void> {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
  if (Platform.OS === 'android') {
    // eslint-disable-next-line import/namespace -- enum is re-exported via export *, which the lint rule misses
    await Notifications.setNotificationChannelAsync('default', { name: 'Reminders', importance: Notifications.AndroidImportance.DEFAULT });
  }
}

let running: Promise<void> = Promise.resolve();

/** Cancels everything and schedules the next 14 days. Calls run one after another. */
export function scheduleAll(l: Ledger, outPaid: Record<string, string[]>): Promise<void> {
  running = running.then(async () => {
    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
      if (!Object.values(l.notifPrefs.on).some(Boolean)) return;
      for (const n of planNotifications(l, outPaid, Date.now())) {
        await Notifications.scheduleNotificationAsync({
          content: { title: TITLES[n.kind], body: n.body },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(n.at), channelId: 'default' },
        });
      }
    } catch {
      // Notifications are a convenience; never block the app on them.
    }
  });
  return running;
}

export async function notifyMilestone(l: Ledger, goal: Goal, text: string): Promise<void> {
  if (!l.notifPrefs.on.milestones) return;
  await Notifications.scheduleNotificationAsync({ content: { title: TITLES.milestones, body: text }, trigger: null }).catch(() => {});
  void goal;
}
