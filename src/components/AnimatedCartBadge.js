import React, { useEffect } from 'react';
import { View, StyleSheet, Text } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withSequence } from 'react-native-reanimated';

export default function AnimatedCartBadge({ count }) {
  const scale = useSharedValue(0);

  useEffect(() => {
    if (count > 0) {
      // Pop in animation
      scale.value = withSequence(
        withSpring(1.2),
        withSpring(1)
      );
    } else {
        scale.value = withSpring(0);
    }
  }, [count]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }]
  }));

  if (count === 0) return null;

  return (
    <Animated.View style={[styles.badge, animatedStyle]}>
      <Text style={styles.text}>{count}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute', top: 5, right: 5,
    backgroundColor: '#00B14F',
    borderRadius: 10, width: 20, height: 20,
    justifyContent: 'center', alignItems: 'center',
    zIndex: 10, borderWidth: 1.5, borderColor: '#FFF'
  },
  text: { color: '#FFF', fontSize: 10, fontWeight: 'bold' }
});