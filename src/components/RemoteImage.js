import React, { useState, useEffect, useMemo } from 'react';
import { View, Image, StyleSheet } from 'react-native';
import AppIcon from './AppIcon';
import { THEME } from '../constants/theme';
import { normalizeMediaUrl, getMediaFallbackUrls } from '../api/client';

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
  const candidates = useMemo(() => {
    const list = [];
    const pushUnique = (val) => {
      const normalized = normalizeMediaUrl(val, null);
      if (normalized && !list.includes(normalized)) list.push(normalized);
      const mirrors = getMediaFallbackUrls(normalized);
      for (const mirror of mirrors) {
        if (mirror && !list.includes(mirror)) list.push(mirror);
      }
    };
    pushUnique(uri);
    pushUnique(fallbackUri);
    return list;
  }, [uri, fallbackUri]);

  const candidatesKey = candidates.join('|');
  const [candidateIndex, setCandidateIndex] = useState(0);

  useEffect(() => {
    setCandidateIndex(0);
  }, [candidatesKey]);

  const activeUri = candidateIndex < candidates.length ? candidates[candidateIndex] : null;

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
        setCandidateIndex((prev) => prev + 1);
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
