import React, { createContext, useState, useEffect, useContext } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthContext } from './AuthContext';
import { FeedbackContext } from './FeedbackContext';
import { saveGuestOrderRecord } from '../api/client';

export const CartContext = createContext(null);

export const resolveItemId = (item) => item?.menu_item_id || item?.id || null;

export const resolveRestaurantId = (item) => {
  const raw =
    item?.restaurant_id ??
    item?.restaurantId ??
    item?.restaurant?.id ??
    item?.menu_item?.restaurant_id ??
    null;
  if (raw === undefined || raw === null || raw === '') return null;
  return String(raw);
};

export const resolveRestaurantName = (item, fallback = 'another kitchen') =>
  item?.restaurant_name ||
  item?.restaurant?.restaurant_name ||
  item?.restaurant?.name ||
  fallback;

export const sanitizeSingleVendorCart = (items) => {
  if (!Array.isArray(items) || items.length === 0) return [];
  let activeVendorId = null;
  const cleaned = [];
  for (const raw of items) {
    if (!raw) continue;
    const itemId = resolveItemId(raw);
    const resId = resolveRestaurantId(raw);
    if (!itemId || !resId) continue;
    if (!activeVendorId) {
      activeVendorId = resId;
    }
    if (resId !== activeVendorId) continue;
    cleaned.push({
      ...raw,
      menu_item_id: itemId,
      restaurant_id: resId,
      quantity: Math.max(1, Number(raw.quantity || 1)),
    });
  }
  return cleaned;
};

export const CartProvider = ({ children }) => {
  const [cartItems, setCartItems] = useState([]);
  const [activeOrderId, setActiveOrderId] = useState(null);
  const { user } = useContext(AuthContext);
  const feedback = useContext(FeedbackContext);

  useEffect(() => {
    const loadState = async () => {
      try {
        const storedOrderId = await AsyncStorage.getItem('activeOrderId');
        if (storedOrderId) {
          setActiveOrderId(storedOrderId);
        }

        const storageKey = user ? `cart_${user.id}` : 'cart_guest';
        const storedCart = await AsyncStorage.getItem(storageKey);

        if (storedCart) {
          const parsedCart = JSON.parse(storedCart);
          const sanitized = sanitizeSingleVendorCart(parsedCart);
          if (sanitized.length > 0) {
            setCartItems(sanitized);
            if (Array.isArray(parsedCart) && sanitized.length !== parsedCart.length) {
              await AsyncStorage.setItem(storageKey, JSON.stringify(sanitized));
            }
            return;
          }
          if (Array.isArray(parsedCart) && parsedCart.length > 0) {
            await AsyncStorage.removeItem(storageKey);
          }
        }

        if (user) {
          const guestRaw = await AsyncStorage.getItem('cart_guest');
          const guestItems = guestRaw ? JSON.parse(guestRaw) : [];
          const validGuest = sanitizeSingleVendorCart(guestItems);
          if (validGuest.length > 0) {
            setCartItems(validGuest);
            await AsyncStorage.setItem(storageKey, JSON.stringify(validGuest));
            await AsyncStorage.removeItem('cart_guest');
          } else {
            setCartItems([]);
          }
        } else {
          setCartItems([]);
        }
      } catch (error) {
        console.log('Error loading cart state:', error);
      }
    };
    loadState();
  }, [user]);

  useEffect(() => {
    const saveCart = async () => {
      try {
        const storageKey = user ? `cart_${user.id}` : 'cart_guest';
        await AsyncStorage.setItem(storageKey, JSON.stringify(cartItems));
      } catch (e) {
        console.log('Error saving cart:', e);
      }
    };
    saveCart();
  }, [cartItems, user]);

  const activeVendorId = cartItems.length > 0 ? resolveRestaurantId(cartItems[0]) : null;
  const activeVendorName =
    cartItems.length > 0 ? resolveRestaurantName(cartItems[0], 'Current Kitchen') : null;

  const commitAddToCart = (item, itemId, restaurantId, qtyToAdd) => {
    const normalizedItem = {
      ...item,
      menu_item_id: itemId,
      restaurant_id: restaurantId,
      quantity: qtyToAdd,
    };

    setCartItems((prev) => {
      if (prev.length > 0) {
        const existingVendorId = resolveRestaurantId(prev[0]);
        if (existingVendorId && existingVendorId !== restaurantId) {
          return prev;
        }
      }
      const exists = prev.find((i) => String(resolveItemId(i)) === String(itemId));
      if (exists) {
        return prev.map((i) =>
          String(resolveItemId(i)) === String(itemId)
            ? { ...i, quantity: (i.quantity || 1) + qtyToAdd }
            : i,
        );
      }
      return [...prev, normalizedItem];
    });

    if (feedback?.showToast) {
      feedback.showToast(`Added ${item.name} to basket`);
    }
    return normalizedItem;
  };

  const addToCart = (item, options = {}) => {
    const itemId = resolveItemId(item);
    const restaurantId = resolveRestaurantId(item);
    const qtyToAdd = Math.max(1, Number(item?.quantity || 1));
    if (!itemId) {
      options?.onCancel?.();
      return false;
    }

    if (!restaurantId) {
      if (feedback?.showAlert) {
        feedback.showAlert(
          'Kitchen unavailable',
          'Could not verify which kitchen prepares this dish.',
        );
      } else if (feedback?.showToast) {
        feedback.showToast('Could not verify kitchen for this dish.', 'error');
      }
      options?.onCancel?.();
      return false;
    }

    const currentResId = cartItems.length > 0 ? resolveRestaurantId(cartItems[0]) : null;
    if (cartItems.length > 0 && (!currentResId || currentResId !== restaurantId)) {
      const currentResName = resolveRestaurantName(cartItems[0], 'another kitchen');
      const newResName = resolveRestaurantName(item, 'this kitchen');

      if (feedback?.showAlert) {
        feedback.showAlert(
          'Start a new basket?',
          `Your basket currently has items from ${currentResName}. Only one kitchen is supported per order. Replace it with ${item.name} from ${newResName}?`,
          [
            {
              text: 'Keep Current',
              style: 'cancel',
              onPress: () => options?.onCancel?.(),
            },
            {
              text: 'Replace Basket',
              style: 'default',
              onPress: () => {
                const nextItem = {
                  ...item,
                  menu_item_id: itemId,
                  restaurant_id: restaurantId,
                  restaurant_name: item.restaurant_name || newResName,
                  quantity: qtyToAdd,
                };
                setCartItems([nextItem]);
                feedback.showToast?.(`Started new basket with ${item.name}`);
                options?.onSuccess?.(nextItem);
              },
            },
          ],
        );
      } else {
        options?.onCancel?.();
      }
      return false;
    }

    const addedItem = commitAddToCart(item, itemId, restaurantId, qtyToAdd);
    options?.onSuccess?.(addedItem);
    return true;
  };

  const replaceCartWithItems = (items, options = {}) => {
    const rawList = Array.isArray(items) ? items : [];
    const withVendor = rawList.filter((it) => resolveItemId(it) && resolveRestaurantId(it));
    if (withVendor.length === 0) {
      feedback?.showToast?.('Those dishes are no longer available to reorder.', 'error');
      options?.onCancel?.();
      return false;
    }

    const vendorSet = new Set(withVendor.map((it) => resolveRestaurantId(it)));
    if (vendorSet.size > 1) {
      feedback?.showToast?.('Orders must contain dishes from a single kitchen.', 'error');
      options?.onCancel?.();
      return false;
    }

    const sanitized = sanitizeSingleVendorCart(withVendor);
    const targetResId = resolveRestaurantId(sanitized[0]);
    const targetResName = resolveRestaurantName(sanitized[0], 'this kitchen');
    const currentResId = cartItems.length > 0 ? resolveRestaurantId(cartItems[0]) : null;

    if (cartItems.length > 0 && (!currentResId || currentResId !== targetResId)) {
      const currentResName = resolveRestaurantName(cartItems[0], 'another kitchen');
      if (feedback?.showAlert) {
        feedback.showAlert(
          'Start a new basket?',
          `Your basket currently has items from ${currentResName}. Replace it with this order from ${targetResName}?`,
          [
            {
              text: 'Keep Current',
              style: 'cancel',
              onPress: () => options?.onCancel?.(),
            },
            {
              text: 'Replace Basket',
              style: 'default',
              onPress: () => {
                setCartItems(sanitized);
                feedback.showToast?.(`Loaded basket from ${targetResName}`);
                options?.onSuccess?.(sanitized);
              },
            },
          ],
        );
      } else {
        options?.onCancel?.();
      }
      return false;
    }

    setCartItems((prev) => {
      if (prev.length === 0) return sanitized;
      const existingVendorId = resolveRestaurantId(prev[0]);
      if (existingVendorId && existingVendorId !== targetResId) {
        return prev;
      }
      const next = [...prev];
      for (const incoming of sanitized) {
        const incId = String(resolveItemId(incoming));
        const idx = next.findIndex((i) => String(resolveItemId(i)) === incId);
        if (idx >= 0) {
          next[idx] = {
            ...next[idx],
            quantity: (next[idx].quantity || 1) + (incoming.quantity || 1),
          };
        } else {
          next.push(incoming);
        }
      }
      return next;
    });

    feedback?.showToast?.(`Added order from ${targetResName} to basket`);
    options?.onSuccess?.(sanitized);
    return true;
  };

  const removeFromCart = (id) => {
    setCartItems((prev) => prev.filter((i) => String(resolveItemId(i)) !== String(id)));
  };

  const updateQuantity = (id, qty) => {
    setCartItems((prev) => {
      if (qty <= 0) return prev.filter((i) => String(resolveItemId(i)) !== String(id));
      return prev.map((i) =>
        String(resolveItemId(i)) === String(id) ? { ...i, quantity: qty } : i,
      );
    });
  };

  const clearCart = async () => {
    setCartItems([]);
    const storageKey = user ? `cart_${user.id}` : 'cart_guest';
    await AsyncStorage.removeItem(storageKey);
  };

  const saveActiveOrder = async (orderId, meta = {}) => {
    const idStr = orderId.toString();
    setActiveOrderId(idStr);
    await AsyncStorage.setItem('activeOrderId', idStr);
    await saveGuestOrderRecord(idStr, meta);
  };

  const clearActiveOrder = async () => {
    setActiveOrderId(null);
    await AsyncStorage.removeItem('activeOrderId');
  };

  const getTotalPrice = () =>
    cartItems.reduce((total, item) => total + (item.price || 0) * (item.quantity || 1), 0);

  const getTotalCount = () =>
    cartItems.reduce((total, item) => total + (item.quantity || 1), 0);

  return (
    <CartContext.Provider
      value={{
        cartItems,
        activeOrderId,
        activeVendorId,
        activeVendorName,
        addToCart,
        replaceCartWithItems,
        removeFromCart,
        updateQuantity,
        clearCart,
        getTotalPrice,
        getTotalCount,
        saveActiveOrder,
        clearActiveOrder,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};
