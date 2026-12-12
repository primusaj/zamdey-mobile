import React from 'react';
import { View, Image, StyleSheet, Platform } from 'react-native';

const FULL_LOGO_ASPECT = 523 / 613;

const ASSET_MAP = {
  'full-light': '/assets/zamdey-logo.png',
  'full-dark': '/assets/zamdey-logo-dark.png',
  'mark-light': '/assets/zamdey-mark.png',
  'mark-dark': '/assets/zamdey-mark-dark.png',
};

export function ZamdeyLogo({ variant = 'full-light', width = 140, height, style }) {
  const isMark = variant.startsWith('mark');
  const resolvedHeight =
    height || Math.round(width / (isMark ? 1 : FULL_LOGO_ASPECT));
  const uri = ASSET_MAP[variant] || ASSET_MAP['full-light'];

  return (
    <Image
      source={{ uri }}
      style={[{ width, height: resolvedHeight }, style]}
      resizeMode="contain"
      accessibilityLabel="Zamdey Logo"
    />
  );
}

export function ZamdeyBadge({ size = 36, radius, variant = 'mark-light', style }) {
  const borderRadius = radius ?? Math.round(size * 0.28);
  const iconSize = Math.round(size * 0.78);
  const isLightSurface = variant === 'mark-dark';

  return (
    <View
      style={[
        styles.badge,
        {
          width: size,
          height: size,
          borderRadius,
          backgroundColor: isLightSurface ? '#FFFFFF' : '#0A2533',
          borderColor: isLightSurface
            ? 'rgba(10, 37, 51, 0.12)'
            : 'rgba(0, 209, 79, 0.28)',
        },
        style,
      ]}
    >
      <ZamdeyLogo variant={variant} width={iconSize} height={iconSize} />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 4px 12px rgba(10, 37, 51, 0.14)' }
      : {}),
  },
});

export default ZamdeyLogo;
