import React, { useEffect, useRef } from 'react';
import { Animated, Text, StyleSheet } from 'react-native';
import { THEME, TABULAR_NUMS, IS_NATIVE_MOBILE, rf } from '../constants/theme';

export default function AnimatedCartBadge({ count = 0 }) {
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (count > 0) {
      Animated.sequence([
        Animated.spring(scale, { toValue: 1.25, friction: 5, useNativeDriver: false }),
        Animated.spring(scale, { toValue: 1, friction: 6, useNativeDriver: false }),
      ]).start();
    }
  }, [count, scale]);

  if (!count || count <= 0) return null;

  return (
    <Animated.View style={[styles.badge, { transform: [{ scale }] }]}>
      <Text style={styles.text}>{count > 9 ? '9+' : count}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  badge: {
    minWidth: IS_NATIVE_MOBILE ? 21 : 19,
    height: IS_NATIVE_MOBILE ? 21 : 19,
    borderRadius: 11,
    backgroundColor: THEME.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  text: {
    fontFamily: THEME.font,
    color: '#FFFFFF',
    fontSize: rf(11),
    fontWeight: '700',
    ...TABULAR_NUMS,
  },
});
