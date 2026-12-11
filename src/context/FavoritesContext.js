import React, { createContext, useState, useEffect, useContext } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthContext } from './AuthContext';
import { FeedbackContext } from './FeedbackContext';

export const FavoritesContext = createContext(null);

export const FavoritesProvider = ({ children }) => {
  const [favorites, setFavorites] = useState([]);
  const { user } = useContext(AuthContext);
  const feedback = useContext(FeedbackContext);

  const storageKey = user?.id ? `favorites_${user.id}` : 'favorites_guest';

  useEffect(() => {
    const loadFavorites = async () => {
      try {
        const stored = await AsyncStorage.getItem(storageKey);
        if (stored) {
          const parsed = JSON.parse(stored);
          setFavorites(Array.isArray(parsed) ? parsed.filter((i) => i && (i.menu_item_id || i.id)) : []);
        } else {
          setFavorites([]);
        }
      } catch (e) {
        console.log('Error loading favorites', e);
      }
    };
    loadFavorites();
  }, [storageKey]);

  useEffect(() => {
    AsyncStorage.setItem(storageKey, JSON.stringify(favorites)).catch(() => {});
  }, [favorites, storageKey]);

  const toggleFavorite = (item) => {
    const itemId = item?.menu_item_id || item?.id;
    if (!itemId) return;
    setFavorites((prev) => {
      const exists = prev.find((i) => (i.menu_item_id || i.id) === itemId);
      if (exists) {
        feedback?.showToast?.('Removed from Saved');
        return prev.filter((i) => (i.menu_item_id || i.id) !== itemId);
      }
      feedback?.showToast?.('Saved to Favorites');
      return [...prev, { ...item, menu_item_id: itemId }];
    });
  };

  const clearFavorites = async () => {
    setFavorites([]);
    await AsyncStorage.removeItem(storageKey);
  };

  const isFavorite = (itemId) => favorites.some((item) => (item.menu_item_id || item.id) === itemId);

  return (
    <FavoritesContext.Provider value={{ favorites, toggleFavorite, isFavorite, clearFavorites }}>
      {children}
    </FavoritesContext.Provider>
  );
};
