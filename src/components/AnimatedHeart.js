import React, { useContext, useEffect } from 'react';
import { TouchableOpacity } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withSequence } from 'react-native-reanimated';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { FavoritesContext } from '../context/FavoritesContext';

const COLORS = { danger: '#FF4D4D', gray: '#97A1A7' };

export default function AnimatedHeart({ item, size = 24 }) {
  const { isFavorite, toggleFavorite } = useContext(FavoritesContext);
  const isFav = isFavorite(item.menu_item_id);
  
  const scale = useSharedValue(1);

  // Trigger animation whenever 'isFav' changes
  useEffect(() => {
    if (isFav) {
      scale.value = withSequence(
        withSpring(1.2), // Scale up
        withSpring(1)    // Scale back
      );
    }
  }, [isFav]);

  const handlePress = () => {
    if (!isFav) {
       Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); // Stronger pop for "Like"
    } else {
       Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    toggleFavorite(item);
  };

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }]
  }));

  return (
    <TouchableOpacity onPress={handlePress} activeOpacity={1}>
      <Animated.View style={animatedStyle}>
        <MaterialCommunityIcons 
          name={isFav ? "heart" : "heart-outline"} 
          size={size} 
          color={isFav ? COLORS.danger : COLORS.gray} 
        />
      </Animated.View>
    </TouchableOpacity>
  );
}