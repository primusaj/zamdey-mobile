import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const BASE_URL =
  Platform.OS === 'web'
    ? '/api'
    : process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000/api';

const handleNetworkError = (error) => {
  if (error.message && error.message.includes('Network request failed')) {
    throw new Error('Connection failed. Please check your internet connection.');
  }
  throw error;
};

const parseAddressesField = (raw) => {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
};

export const isApprovedRestaurant = (r) => {
  if (!r || typeof r !== 'object') return false;
  const id = r.id ?? r.restaurant_id;
  const name = String(r.name || r.restaurant_name || '').trim();
  if (!id || !name) return false;
  if (r.is_active === false || r.is_active === 0) return false;
  if (r.is_open === false) return false;
  if (r.is_approved === false || r.is_approved === 0) return false;
  const statusVal = String(r.account_status || r.approval_status || r.status || '').toUpperCase();
  if (statusVal) {
    return statusVal === 'APPROVED' || statusVal === 'ACTIVE';
  }
  return true;
};

export const testConnection = async () => {
  try {
    const response = await fetch(`${BASE_URL}/health`);
    return response.ok;
  } catch {
    return false;
  }
};

export const getRestaurants = async () => {
  try {
    const response = await fetch(`${BASE_URL}/restaurant`);
    if (!response.ok) return [];
    const json = await response.json();
    const list = Array.isArray(json)
      ? json
      : Array.isArray(json?.restaurants)
        ? json.restaurants
        : [];
    return list.filter(isApprovedRestaurant);
  } catch {
    return [];
  }
};

export const getMenu = async () => {
  try {
    const response = await fetch(`${BASE_URL}/menu`);
    if (!response.ok) return [];
    const json = await response.json();
    const list = Array.isArray(json) ? json : Array.isArray(json?.items) ? json.items : [];
    return list.filter(
      (m) =>
        m &&
        (m.id || m.menu_item_id) &&
        String(m.name || '').trim() &&
        Number(m.price) > 0 &&
        (m.restaurant_id || m.restaurantId),
    );
  } catch {
    return [];
  }
};

export const getZones = async () => {
  try {
    const response = await fetch(`${BASE_URL}/zones`);
    if (!response.ok) return [];
    const json = await response.json();
    const list = Array.isArray(json) ? json : Array.isArray(json?.zones) ? json.zones : [];
    return list
      .filter(
        (z) =>
          z &&
          (z.id || z.zone_id) &&
          String(z.name || z.zone_name || '').trim() &&
          z.is_active !== false &&
          z.is_active !== 0,
      )
      .map((z) => {
        const rawPrice = z.base_price ?? z.delivery_fee;
        const fee =
          rawPrice !== undefined && rawPrice !== null && Number.isFinite(Number(rawPrice))
            ? Number(rawPrice)
            : 1000;
        return {
          id: String(z.id ?? z.zone_id),
          name: String(z.name || z.zone_name).trim(),
          base_price: fee,
          delivery_fee: fee,
          is_active: true,
        };
      });
  } catch {
    return [];
  }
};

export const getHomeContent = async () => {
  try {
    const response = await fetch(`${BASE_URL}/content/home`);
    if (!response.ok) return { success: false, categories: [], promotions: [] };
    const json = await response.json();
    return {
      success: Boolean(json?.success),
      categories: Array.isArray(json?.categories)
        ? json.categories.filter((c) => c && c.id && c.name)
        : [],
      promotions: Array.isArray(json?.promotions)
        ? json.promotions.filter((p) => p && p.id && p.title)
        : [],
    };
  } catch {
    return { success: false, categories: [], promotions: [] };
  }
};

export const getOrderPreview = async (previewData) => {
  try {
    const locData = await AsyncStorage.getItem('userLocation');
    const userZoneId = locData ? JSON.parse(locData).zone_id : null;
    const response = await fetch(`${BASE_URL}/orders/preview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...previewData, user_zone_id: userZoneId }),
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
};

export const createOrder = async (orderData) => {
  try {
    const locData = await AsyncStorage.getItem('userLocation');
    const userZoneId = locData ? JSON.parse(locData).zone_id : null;
    const token = await AsyncStorage.getItem('token');

    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;

    const response = await fetch(`${BASE_URL}/orders`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ ...orderData, user_zone_id: userZoneId }),
    });

    const json = await response.json();
    if (!response.ok) throw new Error(json.error || json.message || "We couldn't process your order.");
    return json;
  } catch (error) {
    return handleNetworkError(error);
  }
};

export const linkOrderToUser = async (orderId, userId) => {
  try {
    const response = await fetch(`${BASE_URL}/orders/${orderId}/assign-user`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: userId }),
    });
    return response.ok;
  } catch {
    return false;
  }
};

export const trackOrderStatus = async (orderId) => {
  try {
    const response = await fetch(`${BASE_URL}/orders/${orderId}/track`);
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
};

export const advanceOrderStep = async (orderId) => {
  try {
    const response = await fetch(`${BASE_URL}/orders/${orderId}/advance`, {
      method: 'POST',
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
};

export const getOrderHistory = async () => {
  try {
    const token = await AsyncStorage.getItem('token');
    if (!token) return [];

    const response = await fetch(`${BASE_URL}/orders/history`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });
    if (!response.ok) return [];
    const data = await response.json();
    return data.success && Array.isArray(data.history) ? data.history : [];
  } catch {
    return [];
  }
};

export const getUserProfile = async () => {
  try {
    const token = await AsyncStorage.getItem('token');
    if (!token) return { user: null, unauthorized: false };

    const response = await fetch(`${BASE_URL}/auth/profile`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });
    if (response.status === 401 || response.status === 404) {
      return { user: null, unauthorized: true };
    }
    const json = await response.json();
    const rawUser = response.ok ? json.user || (json.id || json.email ? json : null) : null;
    if (!rawUser) {
      return { user: null, unauthorized: false };
    }
    return {
      user: {
        ...rawUser,
        id: rawUser.id ?? rawUser._id,
        addresses: parseAddressesField(rawUser.addresses),
      },
      unauthorized: false,
    };
  } catch {
    return { user: null, unauthorized: false };
  }
};

export const updateUserProfile = async (userId, userData) => {
  try {
    const token = await AsyncStorage.getItem('token');
    if (!token) throw new Error('Please log in again to save your profile.');

    const response = await fetch(`${BASE_URL}/auth/profile`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(userData),
    });
    const json = await response.json();
    if (!response.ok) throw new Error(json.error || json.message || 'Could not save profile.');
    return json;
  } catch (error) {
    return handleNetworkError(error);
  }
};

export const registerUser = async (userData) => {
  try {
    const response = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData),
    });
    const json = await response.json();
    if (!response.ok) throw new Error(json.message || json.error || 'Registration failed.');
    return json;
  } catch (error) {
    return handleNetworkError(error);
  }
};

export const loginUser = async (credentials) => {
  try {
    const response = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials),
    });
    const json = await response.json();
    if (!response.ok) throw new Error(json.message || json.error || 'Incorrect email or password.');
    return json;
  } catch (error) {
    return handleNetworkError(error);
  }
};

export const deleteUserAccount = async () => {
  try {
    const token = await AsyncStorage.getItem('token');
    if (!token) throw new Error('Authentication required to delete account.');

    let response = await fetch(`${BASE_URL}/auth/profile`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });
    if (response.status === 404) {
      response = await fetch(`${BASE_URL}/customer/account`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });
    }
    const json = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(json.message || json.error || 'Failed to delete account.');
    }
    return json;
  } catch (error) {
    return handleNetworkError(error);
  }
};

export const getSupportInfo = async () => {
  try {
    const response = await fetch(`${BASE_URL}/support`);
    if (!response.ok) {
      return { success: false, support_phone: '', support_whatsapp: '' };
    }
    const json = await response.json();
    return {
      success: Boolean(json?.success ?? true),
      support_phone: json?.support_phone || json?.contacts?.phone || '',
      support_whatsapp: json?.support_whatsapp || json?.contacts?.whatsapp || '',
    };
  } catch {
    return { success: false, support_phone: '', support_whatsapp: '' };
  }
};

export const submitSupportTicket = async (ticketData) => {
  try {
    const token = await AsyncStorage.getItem('token');
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;

    const response = await fetch(`${BASE_URL}/support`, {
      method: 'POST',
      headers,
      body: JSON.stringify(ticketData),
    });
    const json = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(json.message || json.error || 'Could not submit your complaint right now.');
    }
    return json;
  } catch (error) {
    return handleNetworkError(error);
  }
};

export const getMySupportTickets = async () => {
  try {
    const token = await AsyncStorage.getItem('token');
    if (!token) return [];
    const response = await fetch(`${BASE_URL}/support/tickets`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });
    if (!response.ok) return [];
    const json = await response.json();
    return Array.isArray(json?.tickets) ? json.tickets : [];
  } catch {
    return [];
  }
};

export const getUserNotifications = async () => {
  try {
    const token = await AsyncStorage.getItem('token');
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;

    const response = await fetch(`${BASE_URL}/notifications`, { method: 'GET', headers });
    if (!response.ok) return { success: false, notifications: [], unreadCount: 0 };
    return await response.json();
  } catch {
    return { success: false, notifications: [], unreadCount: 0 };
  }
};

export const markNotificationAsRead = async (notificationId) => {
  try {
    const token = await AsyncStorage.getItem('token');
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetch(`${BASE_URL}/notifications/${notificationId}/read`, {
      method: 'PATCH',
      headers,
    });
    return response.ok;
  } catch {
    return false;
  }
};

export const markAllNotificationsAsRead = async () => {
  try {
    const token = await AsyncStorage.getItem('token');
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetch(`${BASE_URL}/notifications/read-all`, {
      method: 'PATCH',
      headers,
    });
    return response.ok;
  } catch {
    return false;
  }
};

export const registerPushToken = async ({ token: pushToken, platform }) => {
  try {
    const authToken = await AsyncStorage.getItem('token');
    const headers = { 'Content-Type': 'application/json' };
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    const response = await fetch(`${BASE_URL}/notifications/push-token`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ token: pushToken, platform }),
    });
    return response.ok;
  } catch {
    return false;
  }
};

export const unregisterPushToken = async (pushToken) => {
  try {
    const response = await fetch(`${BASE_URL}/notifications/push-token`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: pushToken }),
    });
    return response.ok;
  } catch {
    return false;
  }
};

export const sendTestNotification = async () => {
  try {
    const token = await AsyncStorage.getItem('token');
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetch(`${BASE_URL}/notifications/test`, {
      method: 'POST',
      headers,
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
};
