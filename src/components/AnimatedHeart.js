import React, { useContext, useRef } from 'react';
import { Animated, TouchableOpacity, StyleSheet } from 'react-native';
import { FavoritesContext } from '../context/FavoritesContext';
import AppIcon from './AppIcon';
import { THEME } from '../constants/theme';

export default function AnimatedHeart({ item, size = 18 }) {
  const { isFavorite, toggleFavorite } = useContext(FavoritesContext);
  const scale = useRef(new Animated.Value(1)).current;

  const itemId = item?.menu_item_id || item?.id;
  const liked = isFavorite(itemId);

  const handlePress = (e) => {
    if (e && typeof e.stopPropagation === 'function') {
      e.stopPropagation();
    }
    Animated.sequence([
      Animated.spring(scale, { toValue: 1.25, friction: 5, useNativeDriver: false }),
      Animated.spring(scale, { toValue: 1, friction: 6, useNativeDriver: false }),
    ]).start();
    toggleFavorite(item);
  };

  return (
    <TouchableOpacity
      onPress={handlePress}
      activeOpacity={0.8}
      style={styles.btn}
      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
      accessibilityRole="button"
      accessibilityLabel={liked ? 'Remove from saved' : 'Save dish'}
    >
      <Animated.View style={{ transform: [{ scale }] }}>
        <AppIcon
          name={liked ? 'heart' : 'heart-outline'}
          size={size}
          color={liked ? THEME.colors.danger : THEME.colors.ink}
          filled={liked}
        />
      </Animated.View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  btn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderWidth: 1,
    borderColor: 'rgba(10, 37, 51, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
