import React, { useRef } from 'react';
import { Animated, TouchableOpacity } from 'react-native';

export default function ScaleButton({
  children,
  onPress,
  style,
  activeScale = 0.96,
  disabled = false,
}) {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: activeScale,
      useNativeDriver: false,
      friction: 6,
      tension: 120,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: false,
      friction: 6,
      tension: 120,
    }).start();
  };

  return (
    <Animated.View style={[{ transform: [{ scale: scaleAnim }] }, style]}>
      <TouchableOpacity
        activeOpacity={0.9}
        disabled={disabled}
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={{ width: '100%', alignItems: 'inherit', justifyContent: 'inherit', flexDirection: 'inherit' }}
      >
        {children}
      </TouchableOpacity>
    </Animated.View>
  );
}
