import React, { useState, useEffect } from 'react';
import { View, Image, StyleSheet } from 'react-native';
import AppIcon from './AppIcon';
import { THEME } from '../constants/theme';

export default function RemoteImage({
  uri,
  fallbackUri,
  style,
  resizeMode = 'cover',
  fallbackIcon = 'food',
  fallbackIconSize = 26,
  fallbackIconColor = THEME.colors.inkSubtle,
  fallbackBgColor = THEME.colors.surfaceSubtle,
  fallbackStyle,
}) {
  const [primaryFailed, setPrimaryFailed] = useState(false);
  const [secondaryFailed, setSecondaryFailed] = useState(false);

  useEffect(() => {
    setPrimaryFailed(false);
    setSecondaryFailed(false);
  }, [uri, fallbackUri]);

  const activeUri =
    !primaryFailed && uri
      ? uri
      : !secondaryFailed && fallbackUri && fallbackUri !== uri
        ? fallbackUri
        : null;

  if (!activeUri) {
    const flatStyle = StyleSheet.flatten(style) || {};
    const { resizeMode: _ignoredResizeMode, ...viewSafeStyle } = flatStyle;

    return (
      <View
        style={[
          styles.fallback,
          { backgroundColor: fallbackBgColor },
          viewSafeStyle,
          fallbackStyle,
        ]}
      >
        <View style={styles.iconFrame}>
          <AppIcon
            name={fallbackIcon}
            size={fallbackIconSize}
            color={fallbackIconColor}
          />
        </View>
      </View>
    );
  }

  const flatImgStyle = StyleSheet.flatten(style) || {};
  const { resizeMode: _imgResizeMode, ...cleanImgStyle } = flatImgStyle;

  return (
    <Image
      source={{ uri: activeUri }}
      style={[
        styles.imageBase,
        cleanImgStyle,
        { backgroundColor: fallbackBgColor },
      ]}
      resizeMode={resizeMode}
      onError={() => {
        if (!primaryFailed && uri && activeUri === uri) {
          setPrimaryFailed(true);
        } else {
          setSecondaryFailed(true);
        }
      }}
    />
  );
}

const styles = StyleSheet.create({
  imageBase: {
    width: '100%',
    height: '100%',
  },
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconFrame: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
