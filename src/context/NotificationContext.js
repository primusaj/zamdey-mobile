import React, { createContext, useState, useEffect, useCallback, useRef, useContext } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  getUserNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  registerPushToken,
  unregisterPushToken,
  sendTestNotification,
} from '../api/client';
import { AuthContext } from './AuthContext';
import { FeedbackContext } from './FeedbackContext';
import {
  ensureServiceWorker,
  getPushStatus,
  requestPushPermissionAndToken,
  setPushEnabledPreference,
  dispatchDevicePush,
} from '../services/pushNotifications';

const SEEN_NOTIF_KEY = 'seen_push_notification_ids';

export const NotificationContext = createContext(null);

export const NotificationProvider = ({ children }) => {
  const { user } = useContext(AuthContext) || {};
  const feedback = useContext(FeedbackContext);

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushPermission, setPushPermission] = useState('default');
  const [pushToken, setPushToken] = useState(null);

  const seenIdsRef = useRef(new Set());
  const initializedRef = useRef(false);
  const pushEnabledRef = useRef(false);

  useEffect(() => {
    pushEnabledRef.current = pushEnabled;
  }, [pushEnabled]);

  useEffect(() => {
    let mounted = true;
    const init = async () => {
      await ensureServiceWorker();
      try {
        const seenRaw = await AsyncStorage.getItem(SEEN_NOTIF_KEY);
        if (seenRaw) {
          const arr = JSON.parse(seenRaw);
          if (Array.isArray(arr)) {
            seenIdsRef.current = new Set(arr);
          }
        }
      } catch {
        // ignore parse errors
      }

      const status = await getPushStatus();
      if (!mounted) return;
      setPushPermission(status.permission);
      setPushEnabled(status.enabled);
      setPushToken(status.token || null);

      if (status.enabled && status.token) {
        registerPushToken({ token: status.token, platform: Platform.OS });
      }
    };
    init();
    return () => {
      mounted = false;
    };
  }, [user?.id]);

  const persistSeenIds = async () => {
    try {
      const latest = Array.from(seenIdsRef.current).slice(-120);
      await AsyncStorage.setItem(SEEN_NOTIF_KEY, JSON.stringify(latest));
    } catch {
      // ignore storage errors
    }
  };

  const refreshNotifications = useCallback(async () => {
    const res = await getUserNotifications();
    if (!res || !res.success) return [];

    const incoming = Array.isArray(res.notifications) ? res.notifications : [];
    setNotifications(incoming);
    if (typeof res.unreadCount === 'number') {
      setUnreadCount(res.unreadCount);
    }

    if (!initializedRef.current) {
      for (const n of incoming) {
        if (n?.id) seenIdsRef.current.add(String(n.id));
      }
      initializedRef.current = true;
      await persistSeenIds();
      return incoming;
    }

    const newlyArrived = incoming.filter(
      (n) => n?.id && !n.is_read && !seenIdsRef.current.has(String(n.id)),
    );

    if (newlyArrived.length > 0) {
      for (const n of newlyArrived) {
        seenIdsRef.current.add(String(n.id));
      }
      await persistSeenIds();

      const top = newlyArrived[0];
      if (feedback?.showToast) {
        feedback.showToast(`${top.title}`, 'success');
      }
      if (pushEnabledRef.current) {
        await dispatchDevicePush({
          title: top.title,
          body: top.body,
          tag: String(top.id),
          data: { id: top.id, type: top.type, target_id: top.target_id },
        });
      }
    }

    return incoming;
  }, [feedback]);

  useEffect(() => {
    refreshNotifications();
    const timer = setInterval(refreshNotifications, 8000);
    return () => clearInterval(timer);
  }, [refreshNotifications, user?.id]);

  const enablePushNotifications = async () => {
    const res = await requestPushPermissionAndToken();
    setPushPermission(res.permission);

    if (!res.granted) {
      setPushEnabled(false);
      await setPushEnabledPreference(false);
      if (res.permission === 'denied') {
        feedback?.showAlert?.(
          'Notifications Blocked',
          'Browser notifications are blocked for this site. Please allow notifications in your browser settings to receive push alerts.',
        );
      } else {
        feedback?.showToast?.('Push notifications are not supported in this browser.', 'error');
      }
      return false;
    }

    setPushEnabled(true);
    pushEnabledRef.current = true;
    if (res.token) {
      setPushToken(res.token);
      await registerPushToken({ token: res.token, platform: Platform.OS });
    }
    await dispatchDevicePush({
      title: 'Zamdey Push Notifications Enabled',
      body: 'You will receive real-time alerts for orders, Mobile Money payments, and support updates.',
      tag: 'zamdey-push-enabled',
    });
    feedback?.showToast?.('Push notifications enabled!', 'success');
    return true;
  };

  const disablePushNotifications = async () => {
    setPushEnabled(false);
    pushEnabledRef.current = false;
    await setPushEnabledPreference(false);
    if (pushToken) {
      await unregisterPushToken(pushToken);
    }
    feedback?.showToast?.('Push notifications paused');
  };

  const sendTestPush = async () => {
    const created = await sendTestNotification();
    if (created?.notification) {
      const n = created.notification;
      seenIdsRef.current.add(String(n.id));
      await persistSeenIds();
      setNotifications((prev) => [n, ...prev]);
      setUnreadCount((c) => c + 1);
      if (pushEnabledRef.current) {
        await dispatchDevicePush({
          title: n.title,
          body: n.body,
          tag: String(n.id),
        });
      }
      feedback?.showToast?.('Test notification sent!', 'success');
      return true;
    }
    return false;
  };

  const markAsRead = async (id) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)),
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));
    await markNotificationAsRead(id);
    await refreshNotifications();
  };

  const markAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
    await markAllNotificationsAsRead();
  };

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        setUnreadCount,
        pushEnabled,
        pushPermission,
        refreshUnreadCount: refreshNotifications,
        refreshNotifications,
        enablePushNotifications,
        disablePushNotifications,
        sendTestPush,
        markAsRead,
        markAllRead,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};
