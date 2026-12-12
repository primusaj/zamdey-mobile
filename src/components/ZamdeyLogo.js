import React from 'react';
import { View, Image, StyleSheet } from 'react-native';
import fullLightLogo from '../../assets/images/zamdey-logo.png';
import fullDarkLogo from '../../assets/images/zamdey-logo-dark.png';
import markLightLogo from '../../assets/images/zamdey-mark.png';
import markDarkLogo from '../../assets/images/zamdey-mark-dark.png';

const FULL_LOGO_ASPECT = 523 / 613;

const NATIVE_ASSET_MAP = {
  'full-light': fullLightLogo,
  'full-dark': fullDarkLogo,
  'mark-light': markLightLogo,
  'mark-dark': markDarkLogo,
};

export function ZamdeyLogo({ variant = 'full-light', width = 140, height, style }) {
  const isMark = variant.startsWith('mark');
  const resolvedHeight =
    height || Math.round(width / (isMark ? 1 : FULL_LOGO_ASPECT));
  const source = NATIVE_ASSET_MAP[variant] || NATIVE_ASSET_MAP['full-light'];

  return (
    <Image
      source={source}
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
    shadowColor: '#0A2533',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
    elevation: 4,
  },
});

export default ZamdeyLogo;
