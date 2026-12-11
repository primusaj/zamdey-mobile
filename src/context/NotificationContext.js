import React, { createContext, useState, useEffect, useCallback } from 'react';
import { getUserNotifications } from '../api/client';

export const NotificationContext = createContext(null);

export const NotificationProvider = ({ children }) => {
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshUnreadCount = useCallback(async () => {
    const res = await getUserNotifications();
    if (res && typeof res.unreadCount === 'number') {
      setUnreadCount(res.unreadCount);
    }
  }, []);

  useEffect(() => {
    refreshUnreadCount();
    const timer = setInterval(refreshUnreadCount, 20000);
    return () => clearInterval(timer);
  }, [refreshUnreadCount]);

  return (
    <NotificationContext.Provider value={{ unreadCount, setUnreadCount, refreshUnreadCount }}>
      {children}
    </NotificationContext.Provider>
  );
};
