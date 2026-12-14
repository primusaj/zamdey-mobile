import React, { useRef } from 'react';
import { Animated, TouchableOpacity, StyleSheet, Platform } from 'react-native';

export default function ScaleButton({
  children,
  onPress,
  style,
  activeScale = 0.96,
  disabled = false,
  ...rest
}) {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const useNative = Platform.OS !== 'web';

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: activeScale,
      useNativeDriver: useNative,
      friction: 6,
      tension: 120,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: useNative,
      friction: 6,
      tension: 120,
    }).start();
  };

  const flat = StyleSheet.flatten(style) || {};
  const {
    padding,
    paddingTop,
    paddingBottom,
    paddingLeft,
    paddingRight,
    paddingHorizontal,
    paddingVertical,
    flexDirection,
    alignItems,
    justifyContent,
    gap,
    rowGap,
    columnGap,
    flexWrap,
    ...outerStyle
  } = flat;

  const innerStyle = {
    ...(padding !== undefined ? { padding } : {}),
    ...(paddingTop !== undefined ? { paddingTop } : {}),
    ...(paddingBottom !== undefined ? { paddingBottom } : {}),
    ...(paddingLeft !== undefined ? { paddingLeft } : {}),
    ...(paddingRight !== undefined ? { paddingRight } : {}),
    ...(paddingHorizontal !== undefined ? { paddingHorizontal } : {}),
    ...(paddingVertical !== undefined ? { paddingVertical } : {}),
    ...(flexDirection !== undefined ? { flexDirection } : {}),
    ...(alignItems !== undefined ? { alignItems } : {}),
    ...(justifyContent !== undefined ? { justifyContent } : {}),
    ...(gap !== undefined ? { gap } : {}),
    ...(rowGap !== undefined ? { rowGap } : {}),
    ...(columnGap !== undefined ? { columnGap } : {}),
    ...(flexWrap !== undefined ? { flexWrap } : {}),
    ...(outerStyle.height !== undefined || outerStyle.flex !== undefined
      ? { flex: 1 }
      : outerStyle.minHeight !== undefined
        ? { minHeight: outerStyle.minHeight }
        : {}),
    ...(outerStyle.width !== undefined || outerStyle.flex !== undefined
      ? { width: '100%' }
      : {}),
  };

  return (
    <Animated.View style={[outerStyle, { transform: [{ scale: scaleAnim }] }]}>
      <TouchableOpacity
        {...rest}
        activeOpacity={0.9}
        disabled={disabled}
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={innerStyle}
      >
        {children}
      </TouchableOpacity>
    </Animated.View>
  );
}
