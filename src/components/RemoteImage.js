import React, { useState, useEffect } from 'react';
import { View, Image, StyleSheet } from 'react-native';
import AppIcon from './AppIcon';
import { THEME } from '../constants/theme';

export default function RemoteImage({
  uri,
  style,
  resizeMode = 'cover',
  fallbackIcon = 'food',
  fallbackIconSize = 26,
  fallbackIconColor = THEME.colors.inkSubtle,
  fallbackBgColor = THEME.colors.surfaceSubtle,
  fallbackStyle,
}) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [uri]);

  if (!uri || hasError) {
    return (
      <View
        style={[
          styles.fallback,
          { backgroundColor: fallbackBgColor },
          style,
          fallbackStyle,
        ]}
      >
        <AppIcon
          name={fallbackIcon}
          size={fallbackIconSize}
          color={fallbackIconColor}
        />
      </View>
    );
  }

  return (
    <Image
      source={{ uri }}
      style={style}
      resizeMode={resizeMode}
      onError={() => setHasError(true)}
    />
  );
}

const styles = StyleSheet.create({
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
