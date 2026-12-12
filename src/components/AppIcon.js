import React from 'react';
import { View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const NATIVE_ICON_ALIASES = {
  info: 'information-outline',
  'bowl-rice': 'bowl-mix',
};

const FILLED_VARIANTS = {
  'heart-outline': 'heart',
  'home-outline': 'home',
  'account-outline': 'account',
  'cart-outline': 'cart',
  'star-outline': 'star',
  'bell-ring-outline': 'bell-ring',
};

export default function AppIcon({ name, size = 22, color = '#0A2533', filled = false, style }) {
  let resolvedName = NATIVE_ICON_ALIASES[name] || name || 'silverware-fork-knife';
  if (filled && FILLED_VARIANTS[resolvedName]) {
    resolvedName = FILLED_VARIANTS[resolvedName];
  }

  return (
    <View style={[{ alignItems: 'center', justifyContent: 'center' }, style]}>
      <MaterialCommunityIcons name={resolvedName} size={size} color={color} />
    </View>
  );
}
