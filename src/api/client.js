import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage'; 

// 🚨 UPDATE THIS: If you get a Network Error, your computer's IP address has changed!
const IP_ADDRESS = '172.20.10.4'; 
const BASE_URL = `http://${IP_ADDRESS}:5000/api`;

const handleNetworkError = (error) => {
    if (error.message && error.message.includes('Network request failed')) {
        throw new Error(`Connection failed. The server IP (${IP_ADDRESS}) has likely changed or your computer is offline.`);
    }
    throw error; 
};

// 1. Test Connection
export const testConnection = async () => {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    const response = await fetch(`${BASE_URL}/menu`, { signal: controller.signal });
    clearTimeout(timeoutId);
    return true;
  } catch (error) {
    return false;
  }
};

// 2. Fetch Restaurants
export const getRestaurants = async () => {
  try {
    const response = await fetch(`${BASE_URL}/restaurant`); 
    const json = await response.json();
    return Array.isArray(json) ? json : [];
  } catch (error) {
    return []; 
  }
};

// 3. Fetch Menu
export const getMenu = async () => {
  try {
    const response = await fetch(`${BASE_URL}/menu`);
    const json = await response.json();
    return Array.isArray(json) ? json : [];
  } catch (error) {
    return []; 
  }
};

// 4. Fetch Zones
export const getZones = async () => {
  try {
    const response = await fetch(`${BASE_URL}/zones`);
    const json = await response.json();
    return Array.isArray(json) ? json : [];
  } catch (error) {
    return []; 
  }
};

// 5. Create Order
export const createOrder = async (orderData) => {
  try {
    const locData = await AsyncStorage.getItem('userLocation');
    const userZoneId = locData ? JSON.parse(locData).zone_id : null;

    const token = await AsyncStorage.getItem('token');

    const finalPayload = { ...orderData, user_zone_id: userZoneId };
    
    const headers = { 'Content-Type': 'application/json' };
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${BASE_URL}/orders`, {
        method: 'POST',
        headers: headers,
        body: JSON.stringify(finalPayload),
    });

    const json = await response.json();
    if (!response.ok) throw new Error(json.error || "We couldn't process your order. Please try again.");
    return json;
  } catch (error) {
    return handleNetworkError(error);
  }
};

// 6. Link Guest Order to User
export const linkOrderToUser = async (orderId, userId) => {
  try {
    const response = await fetch(`${BASE_URL}/orders/${orderId}/assign-user`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: userId }),
    });
    return response.ok;
  } catch (error) {
    return false; 
  }
};

// 7. Get User Profile 
export const getUserProfile = async (userId) => {
  try {
    const token = await AsyncStorage.getItem('token');
    if (!token) return null;

    const response = await fetch(`${BASE_URL}/auth/profile`, {
        method: 'GET',
        headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
        }
    });
    
    const json = await response.json();
    return response.ok && json.success ? json.user : null;
  } catch (error) {
    return null; 
  }
};

// 8. Update User Profile 
export const updateUserProfile = async (userId, userData) => {
  try {
    const token = await AsyncStorage.getItem('token');
    if (!token) throw new Error("Please log in again to save your profile.");

    const response = await fetch(`${BASE_URL}/auth/profile`, {
      method: 'PATCH',
      headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json' 
      },
      body: JSON.stringify(userData),
    });
    
    const json = await response.json();
    if (!response.ok) throw new Error(json.error || json.message || "We had trouble saving your profile.");
    return json;
  } catch (error) {
    return handleNetworkError(error);
  }
};

// 9. REGISTER USER
export const registerUser = async (userData) => {
  try {
    const response = await fetch(`${BASE_URL}/auth/register`, { 
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData),
    });

    const json = await response.json();
    if (!response.ok) throw new Error(json.message || json.error || "We couldn't create your account. Please check your details.");
    return json;
  } catch (error) {
    return handleNetworkError(error);
  }
};

// 10. LOGIN USER
export const loginUser = async (credentials) => {
  try {
    const response = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials),
    });

    const json = await response.json();
    if (!response.ok) throw new Error("Incorrect email or password. Please try again.");
    return json;
  } catch (error) {
    return handleNetworkError(error);
  }
};

// 11. KITCHEN
export const getKitchenOrders = async (restaurantId) => {
  try {
    const response = await fetch(`${BASE_URL}/orders/restaurant/${restaurantId}`);
    const json = await response.json();
    return Array.isArray(json) ? json : [];
  } catch (error) {
    return [];
  }
};

export const updateOrderStatus = async (orderId, newStatus) => {
  try {
    const response = await fetch(`${BASE_URL}/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus }),
    });
    return response.ok;
  } catch (error) {
    return false;
  }
};

// 12. GET PRICE PREVIEW
export const getOrderPreview = async (previewData) => {
    try {
        const locData = await AsyncStorage.getItem('userLocation');
        const userZoneId = locData ? JSON.parse(locData).zone_id : null;

        if (!userZoneId) return null;

        const finalPayload = { ...previewData, user_zone_id: userZoneId };

        const response = await fetch(`${BASE_URL}/orders/preview`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(finalPayload),
        });

        if (!response.ok) return null;
        return await response.json();
    } catch (error) {
        return null; 
    }
};

// 13. GET ORDER HISTORY
export const getOrderHistory = async () => {
    try {
        const token = await AsyncStorage.getItem('token');
        if (!token) return [];

        const response = await fetch(`${BASE_URL}/orders/history`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) return [];
        
        const data = await response.json();
        return data.success ? data.history : [];
    } catch (error) {
        return []; 
    }
};

// 14. DELETE USER ACCOUNT (App Store Requirement)
export const deleteUserAccount = async () => {
    try {
        const token = await AsyncStorage.getItem('token');
        if (!token) throw new Error("Authentication required to delete account.");

        const response = await fetch(`${BASE_URL}/auth/profile`, {
            method: 'DELETE',
            // Restored standard standard headers to ensure API compatibility once the IP is fixed
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            }
        });

        const text = await response.text();
        let json = {};
        if (text) {
            try {
                json = JSON.parse(text);
            } catch (parseError) {
                console.warn("Could not parse JSON from delete response");
            }
        }

        if (!response.ok) throw new Error(json.error || json.message || "Failed to delete account.");
        return json;
    } catch (error) {
        return handleNetworkError(error);
    }
};

// ==========================================
// 15. NOTIFICATIONS
// ==========================================

export const getUserNotifications = async () => {
    try {
        const token = await AsyncStorage.getItem('token');
        if (!token) return { success: false, notifications: [], unreadCount: 0 };

        const response = await fetch(`${BASE_URL}/notifications`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) return { success: false, notifications: [], unreadCount: 0 };
        return await response.json();
    } catch (error) {
        return { success: false, notifications: [], unreadCount: 0 };
    }
};

export const markNotificationAsRead = async (notificationId) => {
    try {
        const token = await AsyncStorage.getItem('token');
        if (!token) return false;

        const response = await fetch(`${BASE_URL}/notifications/${notificationId}/read`, {
            method: 'PATCH',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        return response.ok;
    } catch (error) {
        return false;
    }
};

export const markAllNotificationsAsRead = async () => {
    try {
        const token = await AsyncStorage.getItem('token');
        if (!token) return false;

        const response = await fetch(`${BASE_URL}/notifications/read-all`, {
            method: 'PATCH',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        return response.ok;
    } catch (error) {
        return false;
    }
};

// ==========================================
// 16. CONTENT CMS (Home Screen)
// ==========================================

export const getHomeContent = async () => {
    try {
        const response = await fetch(`${BASE_URL}/content/home`);
        if (!response.ok) return { success: false, categories: [], promotions: [] };
        return await response.json();
    } catch (error) {
        return { success: false, categories: [], promotions: [] };
    }
};