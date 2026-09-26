import React, { createContext, useState, useEffect, useContext } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { AuthContext } from './AuthContext'; 

export const CartContext = createContext();

export const CartProvider = ({ children }) => {
  const [cartItems, setCartItems] = useState([]);
  // 🚨 NEW: Track the currently active order ID so they don't lose the tracking page
  const [activeOrderId, setActiveOrderId] = useState(null);
  const { user } = useContext(AuthContext); 

  // 1. LOAD CART & ACTIVE ORDER (The "Clean App" Logic)
  useEffect(() => {
    const loadState = async () => {
      try {
        // Always try to load a lingering active order first
        const storedOrderId = await AsyncStorage.getItem('activeOrderId');
        if (storedOrderId) {
            setActiveOrderId(storedOrderId);
        }

        // 🛑 GUEST CHECK
        if (!user) {
          console.log("👤 Guest Mode: Starting with clean cart.");
          await AsyncStorage.removeItem('cart_guest'); 
          setCartItems([]);
          return;
        }

        // 👤 USER CHECK
        console.log(`👤 User ${user.id} logged in. Loading their cart...`);
        const storedCart = await AsyncStorage.getItem(`cart_${user.id}`);
        
        if (storedCart) {
          const parsedCart = JSON.parse(storedCart);
          const validItems = Array.isArray(parsedCart) 
            ? parsedCart.filter(i => i && (i.menu_item_id || i.id)) 
            : [];
          setCartItems(validItems);
        }
      } catch (error) {
        console.log("Error loading cart state:", error);
      }
    };

    loadState();
  }, [user]); 

  // 2. SAVE CART (Data Separation)
  useEffect(() => {
    const saveCart = async () => {
      try {
        const storageKey = user ? `cart_${user.id}` : 'cart_guest';
        await AsyncStorage.setItem(storageKey, JSON.stringify(cartItems));
      } catch (e) {
        console.log("Error saving cart:", e);
      }
    };

    if (cartItems.length > 0 || user) saveCart();
  }, [cartItems, user]);

  const addToCart = (item) => {
    const itemId = item.menu_item_id || item.id;
    const restaurantId = item.restaurant_id || item.restaurant?.id;

    if (!itemId) return;
    
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    setCartItems(prev => {
      const exists = prev.find(i => (i.menu_item_id || i.id) === itemId);
      if (exists) {
        return prev.map(i => (i.menu_item_id || i.id) === itemId ? { ...i, quantity: (i.quantity || 1) + 1 } : i);
      }
      return [...prev, { ...item, menu_item_id: itemId, restaurant_id: restaurantId, quantity: 1 }];
    });
  };

  const removeFromCart = (id) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setCartItems(prev => prev.filter(i => (i.menu_item_id || i.id) !== id));
  };
  
  const updateQuantity = (id, qty) => {
    setCartItems(prev => {
      if (qty <= 0) return prev.filter(i => (i.menu_item_id || i.id) !== id);
      return prev.map(i => (i.menu_item_id || i.id) === id ? { ...i, quantity: qty } : i);
    });
  };

  const clearCart = async () => {
    setCartItems([]);
    const storageKey = user ? `cart_${user.id}` : 'cart_guest';
    await AsyncStorage.removeItem(storageKey);
  };

  // 🚨 NEW: Function to set and persist an active order when checkout finishes
  const saveActiveOrder = async (orderId) => {
      setActiveOrderId(orderId);
      await AsyncStorage.setItem('activeOrderId', orderId.toString());
  };

  // 🚨 NEW: Function to clear the active order once it is DELIVERED
  const clearActiveOrder = async () => {
      setActiveOrderId(null);
      await AsyncStorage.removeItem('activeOrderId');
  };

  const getTotalPrice = () => 
    cartItems.reduce((total, item) => total + ((item.price || 0) * (item.quantity || 1)), 0);

  return (
    <CartContext.Provider value={{ 
        cartItems, activeOrderId, 
        addToCart, removeFromCart, updateQuantity, clearCart, 
        getTotalPrice, saveActiveOrder, clearActiveOrder 
    }}>
      {children}
    </CartContext.Provider>
  );
};