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
  retryToken = 0,
  accessibilityLabel,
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
      // Also retain raw HTTPS URL from API if normalization rewrote its origin
      if (typeof val === 'string') {
        const raw = val.trim();
        if (raw.startsWith('https://') && !list.includes(raw)) {
          list.push(raw);
        }
      }
    };
    pushUnique(uri);
    pushUnique(fallbackUri);
    return list;
  }, [uri, fallbackUri]);

  const candidatesKey = `${candidates.join('|')}#${retryToken}`;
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
        accessibilityLabel={accessibilityLabel}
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
  const failedUri = activeUri;

  return (
    <Image
      key={`${failedUri}#${retryToken}`}
      source={{ uri: failedUri }}
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.imageBase,
        cleanImgStyle,
        { backgroundColor: fallbackBgColor, overflow: 'hidden' },
      ]}
      resizeMode={resizeMode}
      onError={() => {
        setCandidateIndex((prev) =>
          candidates[prev] === failedUri ? prev + 1 : prev,
        );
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
