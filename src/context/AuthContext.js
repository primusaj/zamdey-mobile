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
    const authToken = response?.token;
    if (!authToken) {
      throw new Error(response?.message || response?.error || 'Could not sign in. Please try again.');
    }
    const userData = extractUser(response);

    setUser(userData);
    setToken(authToken);
    await AsyncStorage.multiSet([
      ['user', JSON.stringify(userData)],
      ['token', authToken],
      ['hasOpenedApp', 'true'],
      ['hasSeenOnboarding', 'true'],
      ['zamdey_onboarding_v1_slides_seen', 'true'],
      ['zamdey_onboarding_v1_done', 'true'],
    ]);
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

    const extracted = extractUser(response);
    const hasAccount = Boolean(response?.token || extracted?.id);
    if (!hasAccount) {
      throw new Error(response?.message || response?.error || 'Registration failed. Please try again.');
    }

    const newUser = {
      ...extracted,
      full_name: extracted.full_name || name,
      name: extracted.name || name,
      email: extracted.email || email,
      phone: extracted.phone || phone || '',
      role: extracted.role || 'CUSTOMER',
    };
    const authToken = response?.token || null;

    setUser(newUser);
    if (authToken) setToken(authToken);

    const pairs = [
      ['user', JSON.stringify(newUser)],
      ['hasOpenedApp', 'true'],
      ['hasSeenOnboarding', 'true'],
      ['zamdey_onboarding_v1_slides_seen', 'true'],
      ['zamdey_onboarding_v1_done', 'true'],
    ];
    if (authToken) pairs.push(['token', authToken]);
    await AsyncStorage.multiSet(pairs);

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
