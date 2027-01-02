/**
 * Real Device Local Notifications Service for GymFlow Mobile.
 * Uses expo-notifications to request Android/iOS permissions, send an immediate
 * confirmation notification when enabled, and schedule daily workout reminders.
 */

import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

const CHANNEL_ID = 'gymflow-workout-reminders';

// Ensure notifications display as heads-up banners even when the app is open
try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
} catch {
  // Ignore in unsupported environments
}

export async function enableWorkoutReminders(
  hour: number = 18,
  minute: number = 0
): Promise<{ granted: boolean; message?: string }> {
  if (Platform.OS === 'web') {
    return { granted: true };
  }

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: 'Workout Reminders',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 200, 150, 200],
        lightColor: '#EC6B3D',
      });
    }

    const existing = await Notifications.getPermissionsAsync();
    let status = existing.status;

    if (status !== 'granted') {
      const requested = await Notifications.requestPermissionsAsync();
      status = requested.status;
    }

    if (status !== 'granted') {
      return {
        granted: false,
        message: 'Notifications are turned off for GymFlow. Enable them in your phone Settings to receive daily workout reminders.',
      };
    }

    // Clear old schedules before registering a clean daily reminder
    await Notifications.cancelAllScheduledNotificationsAsync();

    // Send an immediate confirmation notification so the user knows reminders work right away
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Workout Reminders Active',
        body: "You're all set! We'll remind you daily at 6:00 PM to stay on track and keep your streak alive.",
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 2,
        channelId: Platform.OS === 'android' ? CHANNEL_ID : undefined,
      },
    });

    // Schedule recurring daily reminder
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Time to Train',
        body: 'Stay consistent — open GymFlow and log your session to keep your daily streak going!',
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
        channelId: Platform.OS === 'android' ? CHANNEL_ID : undefined,
      },
    });

    return { granted: true };
  } catch (err) {
    console.warn('[NotificationsService] enableWorkoutReminders error:', err);
    return {
      granted: false,
      message: 'We could not set up notifications right now. Please try again in a moment.',
    };
  }
}

export async function requestNotificationPermission(
  hour: number = 18,
  minute: number = 0
): Promise<{ granted: boolean; status: string }> {
  if (Platform.OS === 'web') {
    return { granted: true, status: 'granted' };
  }

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: 'Workout Reminders',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 200, 150, 200],
        lightColor: '#EC6B3D',
      });
    }

    const existing = await Notifications.getPermissionsAsync();
    let status = existing.status;

    if (status !== 'granted') {
      const requested = await Notifications.requestPermissionsAsync();
      status = requested.status;
    }

    if (status === 'granted') {
      await Notifications.cancelAllScheduledNotificationsAsync();
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Time to Train',
          body: 'Stay consistent — open GymFlow and log your session to keep your daily streak going!',
          sound: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour,
          minute,
          channelId: Platform.OS === 'android' ? CHANNEL_ID : undefined,
        },
      });
      return { granted: true, status };
    }

    return { granted: false, status };
  } catch (err) {
    console.warn('[NotificationsService] requestNotificationPermission error:', err);
    return { granted: false, status: 'error' };
  }
}

export async function hasNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return true;
  try {
    const existing = await Notifications.getPermissionsAsync();
    return existing.status === 'granted';
  } catch {
    return false;
  }
}

export async function disableWorkoutReminders(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (Platform.OS === 'android') {
      await Notifications.deleteNotificationChannelAsync(CHANNEL_ID);
    }
  } catch {
    // Ignore cancel errors
  }
}
