import React, { createContext, useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  loginUser,
  registerUser,
  getUserProfile,
  deleteUserAccount,
} from '../api/client';

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const clearLocalSession = useCallback(async (userId) => {
    setUser(null);
    setToken(null);
    const keysToRemove = ['user', 'token', 'activeOrderId', 'guest_order_ids', 'post_login_redirect'];
    if (userId) {
      keysToRemove.push(`cart_${userId}`, `favorites_${userId}`);
    }
    await AsyncStorage.multiRemove(keysToRemove);
  }, []);

  useEffect(() => {
    const loadSession = async () => {
      try {
        const storedUser = await AsyncStorage.getItem('user');
        const storedToken = await AsyncStorage.getItem('token');

        if (storedUser && storedToken) {
          const parsedUser = JSON.parse(storedUser);
          setUser(parsedUser);
          setToken(storedToken);

          const { user: freshUser, unauthorized } = await getUserProfile();
          if (unauthorized) {
            await clearLocalSession(parsedUser?.id);
          } else if (freshUser) {
            setUser(freshUser);
            await AsyncStorage.setItem('user', JSON.stringify(freshUser));
          }
        }
      } catch (e) {
        console.log('Error loading session:', e);
      } finally {
        setIsLoading(false);
      }
    };
    loadSession();
  }, [clearLocalSession]);

  const extractUser = (data) => {
    const raw = data?.user ? data.user : (() => {
      const { token: _tok, success: _ok, message: _m, error: _e, ...rest } = data || {};
      return rest;
    })();
    let parsedAddresses = [];
    if (Array.isArray(raw?.addresses)) {
      parsedAddresses = raw.addresses;
    } else if (typeof raw?.addresses === 'string') {
      try {
        const parsed = JSON.parse(raw.addresses);
        parsedAddresses = Array.isArray(parsed) ? parsed : [];
      } catch {
        parsedAddresses = [];
      }
    }
    return {
      ...raw,
      id: raw?.id ?? raw?._id,
      addresses: parsedAddresses,
    };
  };

  const login = async (email, password) => {
    const pushToken =
      (await AsyncStorage.getItem('device_push_token').catch(() => null)) ||
      (await AsyncStorage.getItem('zamdey_push_token').catch(() => null));
    const response = await loginUser({
      email,
      password,
      ...(pushToken ? { push_token: pushToken } : {}),
    });
    const userData = extractUser(response);
    const authToken = response.token;

    setUser(userData);
    setToken(authToken);
    await AsyncStorage.setItem('user', JSON.stringify(userData));
    await AsyncStorage.setItem('token', authToken);
    return response;
  };

  const register = async (name, email, phone, password) => {
    const pushToken =
      (await AsyncStorage.getItem('device_push_token').catch(() => null)) ||
      (await AsyncStorage.getItem('zamdey_push_token').catch(() => null));
    const response = await registerUser({
      full_name: name,
      name,
      email,
      phone,
      password,
      role: 'CUSTOMER',
      ...(pushToken ? { push_token: pushToken } : {}),
    });

    if (response.token || response.user) {
      const extracted = extractUser(response);
      const newUser = {
        ...extracted,
        full_name: extracted.full_name || name,
        name: extracted.name || name,
        phone: extracted.phone || phone || '',
      };
      const authToken = response.token;
      setUser(newUser);
      setToken(authToken);
      await AsyncStorage.setItem('user', JSON.stringify(newUser));
      await AsyncStorage.setItem('token', authToken);
    }
    return response;
  };

  const updateSessionUser = async (updatedUser) => {
    setUser(updatedUser);
    await AsyncStorage.setItem('user', JSON.stringify(updatedUser));
  };

  const logout = async () => {
    const uid = user?.id;
    setUser(null);
    setToken(null);
    const keys = ['user', 'token', 'activeOrderId', 'post_login_redirect'];
    if (uid) keys.push(`favorites_${uid}`);
    await AsyncStorage.multiRemove(keys);
  };

  const deleteAccount = async () => {
    const uid = user?.id;
    await deleteUserAccount();
    await clearLocalSession(uid);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        login,
        register,
        logout,
        deleteAccount,
        setUser: updateSessionUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
