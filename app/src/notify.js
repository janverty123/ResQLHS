// Local notification (sound) for when the app is in the background.
// This is NOT remote push. If the notification library fails in Expo Go,
// we just skip it: the alert screen and vibration still work.
import { Platform } from 'react-native';

let Notifications = null;
function lib() {
  if (Platform.OS === 'web') return null; // browsers: no local notifications here
  if (Notifications) return Notifications;
  try {
    Notifications = require('expo-notifications');
  } catch (e) {
    Notifications = null;
  }
  return Notifications;
}

export async function setupNotifications() {
  try {
    const N = lib();
    if (!N) return;
    N.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    if (Platform.OS === 'android') {
      await N.setNotificationChannelAsync('alerts', {
        name: 'Alerts',
        importance: N.AndroidImportance.MAX,
        sound: 'default',
        vibrationPattern: [0, 500, 300, 500],
      });
    }
    await N.requestPermissionsAsync();
  } catch (e) {
    // Skip quietly.
  }
}

export async function postLocalAlert(title, body) {
  try {
    const N = lib();
    if (!N) return;
    await N.scheduleNotificationAsync({
      content: { title, body, sound: 'default' },
      trigger: Platform.OS === 'android' ? { channelId: 'alerts' } : null,
    });
  } catch (e) {
    // Skip quietly.
  }
}
