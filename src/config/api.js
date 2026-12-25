import Constants from 'expo-constants';

const configuredUrl =
  process.env.EXPO_PUBLIC_API_URL ||
  Constants?.expoConfig?.extra?.apiUrl ||
  'https://zamdey.com/api';

export const API_BASE_URL = String(configuredUrl).replace(/\/+$/, '');
