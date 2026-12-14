import React, { useContext } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useNavigation } from '../navigation/Navigator';
import { CartContext } from '../context/CartContext';
import AppIcon from './AppIcon';
import { THEME, CARD_SHADOW, rf } from '../constants/theme';

export default function ActiveOrderBanner() {
  const navigation = useNavigation();
  const { activeOrderId } = useContext(CartContext);

  if (!activeOrderId) return null;

  return (
    <TouchableOpacity
      style={[styles.bannerContainer, CARD_SHADOW]}
      activeOpacity={0.85}
      onPress={() => navigation.navigate('TrackOrder', { orderId: activeOrderId })}
    >
      <View style={styles.iconRing}>
        <AppIcon name="moped" size={19} color={THEME.colors.primaryDark} />
      </View>

      <View style={styles.textContainer}>
        <Text style={styles.title}>Order in progress</Text>
        <Text style={styles.subtitle}>Tap to follow live delivery updates</Text>
      </View>

      <View style={styles.arrowChip}>
        <AppIcon name="chevron-right" size={18} color={THEME.colors.primaryDark} />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  bannerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.surface,
    marginHorizontal: 20,
    marginTop: 4,
    marginBottom: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: THEME.radius.lg,
    borderWidth: 1,
    borderColor: THEME.colors.primaryBorder,
    gap: 12,
  },
  iconRing: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: THEME.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textContainer: { flex: 1 },
  title: {
    fontFamily: THEME.font,
    fontSize: rf(15.5),
    fontWeight: '700',
    color: THEME.colors.ink,
    marginBottom: 2,
  },
  subtitle: {
    fontFamily: THEME.font,
    fontSize: rf(13.5),
    fontWeight: '500',
    color: THEME.colors.primaryDark,
  },
  arrowChip: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: THEME.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
