import AsyncStorage from '@react-native-async-storage/async-storage';

const PUSH_ENABLED_KEY = 'push_notifications_enabled';
const PUSH_TOKEN_KEY = 'device_push_token';

let swRegistration = null;

export async function ensureServiceWorker() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  if (swRegistration) return swRegistration;
  try {
    swRegistration = await navigator.serviceWorker.register('/sw-notifications.js');
    return swRegistration;
  } catch {
    return null;
  }
}

export async function getPushStatus() {
  const savedEnabled = await AsyncStorage.getItem(PUSH_ENABLED_KEY);
  const storedToken = await AsyncStorage.getItem(PUSH_TOKEN_KEY);

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { permission: 'unsupported', enabled: false, token: storedToken };
  }
  const permission = window.Notification.permission;
  const enabled = permission === 'granted' && savedEnabled !== 'false';
  return { permission, enabled, token: storedToken };
}

export async function requestPushPermissionAndToken() {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { granted: false, permission: 'unsupported', token: null };
  }

  await ensureServiceWorker();

  let permission = window.Notification.permission;
  if (permission === 'default') {
    permission = await window.Notification.requestPermission();
  }

  const granted = permission === 'granted';
  let token = await AsyncStorage.getItem(PUSH_TOKEN_KEY);
  if (granted) {
    if (!token) {
      token = `web-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      await AsyncStorage.setItem(PUSH_TOKEN_KEY, token);
    }
    await AsyncStorage.setItem(PUSH_ENABLED_KEY, 'true');
  }

  return { granted, permission, token };
}

export async function setPushEnabledPreference(enabled) {
  await AsyncStorage.setItem(PUSH_ENABLED_KEY, enabled ? 'true' : 'false');
}

export async function dispatchDevicePush({ title, body, tag, data = {} }) {
  if (!title || !body) return false;
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (window.Notification.permission !== 'granted') return false;

  try {
    const reg = await ensureServiceWorker();
    if (reg && typeof reg.showNotification === 'function') {
      await reg.showNotification(title, {
        body,
        icon: '/assets/images/favicon.png',
        tag: tag || `zamdey-${Date.now()}`,
        data,
      });
      return true;
    }
    new window.Notification(title, {
      body,
      icon: '/assets/images/favicon.png',
      tag: tag || `zamdey-${Date.now()}`,
    });
    return true;
  } catch {
    return false;
  }
}
