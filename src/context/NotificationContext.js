import React, { createContext, useState, useEffect, useRef } from 'react';
import * as Notifications from 'expo-notifications';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export const NotificationContext = createContext();

export const NotificationProvider = ({ children }) => {
  const [unreadCount, setUnreadCount] = useState(0);
  const notificationListener = useRef();
  const responseListener = useRef();

  useEffect(() => {
    notificationListener.current = Notifications.addNotificationReceivedListener(notification => {
      setUnreadCount(prev => prev + 1);
    });

    responseListener.current = Notifications.addNotificationResponseReceivedListener(response => {
      setUnreadCount(0);
    });

    return () => {
      // 🚨 FIXED: Expo SDK 53+ compatible unmount
      if (notificationListener.current && typeof notificationListener.current.remove === 'function') {
         notificationListener.current.remove();
      }
      if (responseListener.current && typeof responseListener.current.remove === 'function') {
         responseListener.current.remove();
      }
    };
  }, []);

  return (
    <NotificationContext.Provider value={{ unreadCount, setUnreadCount }}>
      {children}
    </NotificationContext.Provider>
  );
};