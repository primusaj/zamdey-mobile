import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';

const PUSH_ENABLED_KEY = 'push_notifications_enabled';
const PUSH_TOKEN_KEY = 'device_push_token';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

async function ensureAndroidChannel() {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Order & Payment Updates',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#00B14F',
      sound: 'default',
    });
  } catch {
    // ignore channel creation errors on older runtimes
  }
}

export async function ensureServiceWorker() {
  await ensureAndroidChannel();
  return null;
}

export async function getPushStatus() {
  const savedEnabled = await AsyncStorage.getItem(PUSH_ENABLED_KEY);
  const storedToken = await AsyncStorage.getItem(PUSH_TOKEN_KEY);
  const validToken =
    storedToken && !storedToken.startsWith('expo-local-') ? storedToken : null;

  try {
    const settings = await Notifications.getPermissionsAsync();
    const granted = settings.status === 'granted';
    return {
      permission: granted ? 'granted' : settings.status || 'default',
      enabled: granted && savedEnabled !== 'false',
      token: validToken,
    };
  } catch {
    return { permission: 'default', enabled: false, token: validToken };
  }
}

export async function requestPushPermissionAndToken() {
  try {
    await ensureAndroidChannel();
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') {
      const req = await Notifications.requestPermissionsAsync();
      status = req.status;
    }
    const granted = status === 'granted';
    let token = await AsyncStorage.getItem(PUSH_TOKEN_KEY);
    if (token && token.startsWith('expo-local-')) {
      await AsyncStorage.removeItem(PUSH_TOKEN_KEY);
      token = null;
    }

    if (granted) {
      try {
        const projectId =
          Constants?.expoConfig?.extra?.eas?.projectId ||
          Constants?.easConfig?.projectId ||
          undefined;
        const pushRes = await Notifications.getExpoPushTokenAsync(
          projectId ? { projectId } : undefined,
        );
        if (pushRes?.data) {
          token = pushRes.data;
          await AsyncStorage.setItem(PUSH_TOKEN_KEY, token);
        }
      } catch {
        // Real push token unavailable (e.g. simulator or missing EAS projectId); do not fabricate one.
      }
      await AsyncStorage.setItem(PUSH_ENABLED_KEY, 'true');
    }

    return { granted, permission: granted ? 'granted' : status, token };
  } catch {
    return { granted: false, permission: 'denied', token: null };
  }
}

export async function setPushEnabledPreference(enabled) {
  await AsyncStorage.setItem(PUSH_ENABLED_KEY, enabled ? 'true' : 'false');
}

export async function dispatchDevicePush({ title, body, data = {} }) {
  if (!title || !body) return false;
  try {
    await ensureAndroidChannel();
    await Notifications.scheduleNotificationAsync({
      content: { title, body, data, sound: true },
      trigger: null,
    });
    return true;
  } catch {
    return false;
  }
}
