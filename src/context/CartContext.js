import React, { createContext, useState, useEffect, useContext } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthContext } from './AuthContext';
import { FeedbackContext } from './FeedbackContext';
import { saveGuestOrderRecord } from '../api/client';

export const CartContext = createContext(null);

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
          const validItems = Array.isArray(parsedCart)
            ? parsedCart.filter((i) => i && (i.menu_item_id || i.id))
            : [];
          if (validItems.length > 0) {
            setCartItems(validItems);
            return;
          }
        }

        if (user) {
          const guestRaw = await AsyncStorage.getItem('cart_guest');
          const guestItems = guestRaw ? JSON.parse(guestRaw) : [];
          const validGuest = Array.isArray(guestItems)
            ? guestItems.filter((i) => i && (i.menu_item_id || i.id))
            : [];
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

  const commitAddToCart = (item, qtyToAdd) => {
    const itemId = item.menu_item_id || item.id;
    const restaurantId = item.restaurant_id || item.restaurant?.id;

    setCartItems((prev) => {
      const exists = prev.find((i) => (i.menu_item_id || i.id) === itemId);
      if (exists) {
        return prev.map((i) =>
          (i.menu_item_id || i.id) === itemId
            ? { ...i, quantity: (i.quantity || 1) + qtyToAdd }
            : i,
        );
      }
      return [
        ...prev,
        {
          ...item,
          menu_item_id: itemId,
          restaurant_id: restaurantId,
          quantity: qtyToAdd,
        },
      ];
    });

    if (feedback?.showToast) {
      feedback.showToast(`Added ${item.name} to basket`);
    }
  };

  const addToCart = (item) => {
    const itemId = item?.menu_item_id || item?.id;
    const restaurantId = item?.restaurant_id || item?.restaurant?.id;
    const qtyToAdd = item?.quantity && item.quantity > 0 ? item.quantity : 1;
    if (!itemId) return;

    const currentResId = cartItems[0]?.restaurant_id;
    if (
      cartItems.length > 0 &&
      currentResId &&
      restaurantId &&
      String(currentResId) !== String(restaurantId)
    ) {
      const currentResName = cartItems[0]?.restaurant_name || 'another restaurant';
      const newResName = item.restaurant_name || 'this restaurant';

      if (feedback?.showAlert) {
        feedback.showAlert(
          'Start a new basket?',
          `Your basket currently has items from ${currentResName}. Replace it with ${item.name} from ${newResName}?`,
          [
            { text: 'Keep Current', style: 'cancel' },
            {
              text: 'Replace Basket',
              style: 'default',
              onPress: () => {
                setCartItems([
                  {
                    ...item,
                    menu_item_id: itemId,
                    restaurant_id: restaurantId,
                    quantity: qtyToAdd,
                  },
                ]);
                feedback.showToast(`Started new basket with ${item.name}`);
              },
            },
          ],
        );
      }
      return;
    }

    commitAddToCart(item, qtyToAdd);
  };

  const removeFromCart = (id) => {
    setCartItems((prev) => prev.filter((i) => (i.menu_item_id || i.id) !== id));
  };

  const updateQuantity = (id, qty) => {
    setCartItems((prev) => {
      if (qty <= 0) return prev.filter((i) => (i.menu_item_id || i.id) !== id);
      return prev.map((i) => ((i.menu_item_id || i.id) === id ? { ...i, quantity: qty } : i));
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
        addToCart,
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
