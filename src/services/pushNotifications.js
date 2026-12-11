import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';

const PUSH_ENABLED_KEY = 'push_notifications_enabled';
const PUSH_TOKEN_KEY = 'device_push_token';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export async function ensureServiceWorker() {
  return null;
}

export async function getPushStatus() {
  const savedEnabled = await AsyncStorage.getItem(PUSH_ENABLED_KEY);
  const storedToken = await AsyncStorage.getItem(PUSH_TOKEN_KEY);

  try {
    const settings = await Notifications.getPermissionsAsync();
    const granted = settings.status === 'granted';
    return {
      permission: granted ? 'granted' : settings.status || 'default',
      enabled: granted && savedEnabled !== 'false',
      token: storedToken,
    };
  } catch {
    return { permission: 'default', enabled: false, token: storedToken };
  }
}

export async function requestPushPermissionAndToken() {
  try {
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') {
      const req = await Notifications.requestPermissionsAsync();
      status = req.status;
    }
    const granted = status === 'granted';
    let token = await AsyncStorage.getItem(PUSH_TOKEN_KEY);

    if (granted) {
      try {
        const pushRes = await Notifications.getExpoPushTokenAsync();
        if (pushRes?.data) token = pushRes.data;
      } catch {
        if (!token) {
          token = `expo-local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        }
      }
      if (token) await AsyncStorage.setItem(PUSH_TOKEN_KEY, token);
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
    await Notifications.scheduleNotificationAsync({
      content: { title, body, data, sound: true },
      trigger: null,
    });
    return true;
  } catch {
    return false;
  }
}
