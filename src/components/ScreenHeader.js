import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import AppIcon from './AppIcon';
import { THEME, rf } from '../constants/theme';

export default function ScreenHeader({
  title,
  subtitle,
  onBack,
  rightAction,
  transparent = false,
}) {
  return (
    <View style={[styles.header, transparent && styles.headerTransparent]}>
      {onBack ? (
        <TouchableOpacity
          onPress={onBack}
          style={styles.iconBtn}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <AppIcon name="arrow-left" size={20} color={THEME.colors.ink} />
        </TouchableOpacity>
      ) : (
        <View style={styles.placeholderSlot} />
      )}

      <View style={styles.centerBlock}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      <View style={styles.rightSlot}>{rightAction || <View style={styles.placeholderSlot} />}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    minHeight: 60,
    backgroundColor: THEME.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.hairline,
    gap: 10,
  },
  headerTransparent: {
    backgroundColor: 'transparent',
    borderBottomWidth: 0,
  },
  iconBtn: {
    width: THEME.hitTarget,
    height: THEME.hitTarget,
    borderRadius: THEME.radius.md,
    backgroundColor: THEME.colors.canvas,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderSlot: {
    width: THEME.hitTarget,
    height: THEME.hitTarget,
  },
  centerBlock: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: THEME.font,
    fontSize: rf(19),
    fontWeight: '800',
    color: THEME.colors.ink,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontFamily: THEME.font,
    fontSize: rf(13.5),
    fontWeight: '500',
    color: THEME.colors.inkMuted,
    marginTop: 1,
  },
  rightSlot: {
    minWidth: THEME.hitTarget,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
});
