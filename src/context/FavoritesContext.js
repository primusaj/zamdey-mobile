import React, { createContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics'; // 👈 Import Haptics

export const FavoritesContext = createContext();

export const FavoritesProvider = ({ children }) => {
  const [favorites, setFavorites] = useState([]);

  useEffect(() => {
    loadFavorites();
  }, []);

  useEffect(() => {
    saveFavorites(favorites);
  }, [favorites]);

  const loadFavorites = async () => {
    try {
      const stored = await AsyncStorage.getItem('userFavorites');
      if (stored) setFavorites(JSON.parse(stored));
    } catch (e) {
      console.log('Error loading favorites', e);
    }
  };

  const saveFavorites = async (items) => {
    try {
      await AsyncStorage.setItem('userFavorites', JSON.stringify(items));
    } catch (e) {
      console.log('Error saving favorites', e);
    }
  };

  const toggleFavorite = (item) => {
    // 📳 HAPTIC FEEDBACK (Light Tap)
    Haptics.selectionAsync();

    setFavorites((prev) => {
      const exists = prev.find((i) => i.menu_item_id === item.menu_item_id);
      if (exists) {
        return prev.filter((i) => i.menu_item_id !== item.menu_item_id);
      } else {
        return [...prev, item];
      }
    });
  };

  const isFavorite = (itemId) => {
    return favorites.some((item) => item.menu_item_id === itemId);
  };

  return (
    <FavoritesContext.Provider value={{ favorites, toggleFavorite, isFavorite }}>
      {children}
    </FavoritesContext.Provider>
  );
};