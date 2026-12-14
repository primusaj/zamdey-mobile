import React, { useEffect, useRef } from 'react';
import { Animated, View, Text, StyleSheet } from 'react-native';
import AppIcon from './AppIcon';
import { THEME, TABULAR_NUMS, IS_NATIVE_MOBILE, rf } from '../constants/theme';

export default function AnimatedFavoriteTabIcon({ count = 0, active = false }) {
  const iconScale = useRef(new Animated.Value(1)).current;
  const badgeScale = useRef(new Animated.Value(1)).current;
  const prevCountRef = useRef(count);

  useEffect(() => {
    if (count > prevCountRef.current) {
      Animated.parallel([
        Animated.sequence([
          Animated.spring(iconScale, { toValue: 1.24, friction: 5, useNativeDriver: false }),
          Animated.spring(iconScale, { toValue: 1, friction: 6, useNativeDriver: false }),
        ]),
        Animated.sequence([
          Animated.spring(badgeScale, { toValue: 1.3, friction: 5, useNativeDriver: false }),
          Animated.spring(badgeScale, { toValue: 1, friction: 6, useNativeDriver: false }),
        ]),
      ]).start();
    } else if (count > 0 && prevCountRef.current === 0) {
      Animated.sequence([
        Animated.spring(badgeScale, { toValue: 1.25, friction: 5, useNativeDriver: false }),
        Animated.spring(badgeScale, { toValue: 1, friction: 6, useNativeDriver: false }),
      ]).start();
    }
    prevCountRef.current = count;
  }, [count, iconScale, badgeScale]);

  const hasFavorites = count > 0;
  const iconColor = active
    ? THEME.colors.primaryDark
    : hasFavorites
      ? THEME.colors.danger
      : THEME.colors.inkSubtle;
  const isFilled = active || hasFavorites;

  return (
    <View style={styles.wrap}>
      <Animated.View style={{ transform: [{ scale: iconScale }] }}>
        <AppIcon
          name={isFilled ? 'heart' : 'heart-outline'}
          size={23}
          color={iconColor}
          filled={isFilled}
        />
      </Animated.View>

      {hasFavorites && (
        <Animated.View style={[styles.badge, { transform: [{ scale: badgeScale }] }]}>
          <Text style={styles.badgeText}>{count > 9 ? '9+' : count}</Text>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'relative',
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -6,
    right: -6,
    minWidth: IS_NATIVE_MOBILE ? 21 : 19,
    height: IS_NATIVE_MOBILE ? 21 : 19,
    borderRadius: 11,
    backgroundColor: THEME.colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    zIndex: 10,
  },
  badgeText: {
    fontFamily: THEME.font,
    color: '#FFFFFF',
    fontSize: rf(11),
    fontWeight: '700',
    ...TABULAR_NUMS,
  },
});
