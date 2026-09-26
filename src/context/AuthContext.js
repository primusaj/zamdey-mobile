import React, { createContext, useState, useEffect } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { loginUser, registerUser } from '../api/client'; 

// Tell Expo how to handle notifications when the app is OPEN and in the foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // 1. Check if user is already logged in on App Start
  useEffect(() => {
    const loadSession = async () => {
      try {
        const storedUser = await AsyncStorage.getItem('user');
        const storedToken = await AsyncStorage.getItem('token');
        
        if (storedUser && storedToken) {
          setUser(JSON.parse(storedUser));
          setToken(storedToken);
        }
      } catch (e) {
        console.log("Error loading session:", e);
      } finally {
        setIsLoading(false);
      }
    };
    loadSession();
  }, []);

  // 🚨 NEW: Ask for permissions and get the Expo Push Token
  const registerForPushNotificationsAsync = async () => {
    let pushToken = null;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'default',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#FF231F7C',
      });
    }

    if (Device.isDevice) {
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      
      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }
      
      if (finalStatus !== 'granted') {
        console.log('User denied push notification permissions!');
        return null;
      }
      
      try {
        pushToken = (await Notifications.getExpoPushTokenAsync()).data;
        console.log("📱 Push Token Generated:", pushToken);
      } catch (e) {
        console.log("Error generating push token:", e);
      }
    } else {
      console.log('Must use physical device for Push Notifications');
    }

    return pushToken;
  };

  // Helper to extract user safely from backend response
  const extractUser = (data) => {
      // If the backend returns { token, user: { id, name... } }
      if (data.user) return data.user;
      // If the backend returns { token, id, name... }
      const { token, ...userData } = data;
      return userData;
  };

  // 2. LOGIN FUNCTION
  const login = async (email, password) => {
    try {
      // 🚨 Get the push token BEFORE calling the backend
      const push_token = await registerForPushNotificationsAsync();
      
      // Pass the push_token along with the credentials
      const response = await loginUser({ email, password, push_token });
      
      const userData = extractUser(response);
      const authToken = response.token || response.token; // Handle varying backend keys
      
      setUser(userData);
      setToken(authToken);
      
      await AsyncStorage.setItem('user', JSON.stringify(userData));
      await AsyncStorage.setItem('token', authToken);
      
      console.log("✅ User logged in:", userData.id);
      return response;
    } catch (error) {
      console.log("Login Context Error:", error);
      throw error;
    }
  };

  // 3. REGISTER FUNCTION
  const register = async (name, email, phone, password) => {
    try {
      // 🚨 Get the push token BEFORE calling the backend
      const push_token = await registerForPushNotificationsAsync();

      const userData = {
        full_name: name, 
        email: email,
        phone: phone,
        password: password,
        role: 'CUSTOMER',
        push_token: push_token // Pass it directly into the creation payload!
      };

      const response = await registerUser(userData);
      
      if (response.token || response.user) {
          const newUser = extractUser(response);
          const authToken = response.token;
          
          setUser(newUser);
          setToken(authToken);
          
          await AsyncStorage.setItem('user', JSON.stringify(newUser));
          await AsyncStorage.setItem('token', authToken);
          
          console.log("✅ User registered:", newUser.id);
      }
      
      return response;
    } catch (error) {
      console.log("Register Context Error:", error);
      throw error;
    }
  };

  // 4. LOGOUT FUNCTION
  const logout = async () => {
    try {
      setUser(null);
      setToken(null);
      // Nuke everything so sessions don't bleed into each other
      await AsyncStorage.multiRemove(['user', 'token', 'activeOrderId']);
    } catch (e) {
      console.log("Logout error:", e);
    }
  };

  return (
    <AuthContext.Provider value={{ user, token, isLoading, login, register, logout, setUser }}>
      {children}
    </AuthContext.Provider>
  );
};