import React, { useContext, useRef } from 'react';
import { Animated, TouchableOpacity, StyleSheet } from 'react-native';
import { FavoritesContext } from '../context/FavoritesContext';
import AppIcon from './AppIcon';

export default function AnimatedHeart({ item, size = 20 }) {
  const { isFavorite, toggleFavorite } = useContext(FavoritesContext);
  const scale = useRef(new Animated.Value(1)).current;

  const itemId = item?.menu_item_id || item?.id;
  const liked = isFavorite(itemId);

  const handlePress = (e) => {
    if (e && typeof e.stopPropagation === 'function') {
      e.stopPropagation();
    }
    Animated.sequence([
      Animated.spring(scale, { toValue: 1.3, useNativeDriver: false }),
      Animated.spring(scale, { toValue: 1, useNativeDriver: false }),
    ]).start();
    toggleFavorite(item);
  };

  return (
    <TouchableOpacity onPress={handlePress} activeOpacity={0.8} style={styles.btn}>
      <Animated.View style={{ transform: [{ scale }] }}>
        <AppIcon
          name={liked ? 'heart' : 'heart-outline'}
          size={size}
          color={liked ? '#FF4D4D' : '#0A2533'}
          filled={liked}
        />
      </Animated.View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  btn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
