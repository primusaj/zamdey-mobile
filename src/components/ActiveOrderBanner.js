import React, { useContext, useEffect, useRef } from 'react';
import { Animated, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useNavigation } from '../navigation/Navigator';
import { CartContext } from '../context/CartContext';
import AppIcon from './AppIcon';

export default function ActiveOrderBanner() {
  const navigation = useNavigation();
  const { activeOrderId } = useContext(CartContext);
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!activeOrderId) return undefined;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.15, duration: 800, useNativeDriver: false }),
        Animated.timing(scale, { toValue: 1, duration: 800, useNativeDriver: false }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [activeOrderId, scale]);

  if (!activeOrderId) return null;

  return (
    <TouchableOpacity
      style={styles.bannerContainer}
      activeOpacity={0.9}
      onPress={() => navigation.navigate('TrackOrder', { orderId: activeOrderId })}
    >
      <View style={styles.content}>
        <Animated.View style={[styles.iconRing, { transform: [{ scale }] }]}>
          <AppIcon name="moped" size={20} color="#FFFFFF" />
        </Animated.View>

        <View style={styles.textContainer}>
          <Text style={styles.title}>Active Delivery in Progress</Text>
          <Text style={styles.subtitle}>Tap here to track your order in real-time</Text>
        </View>

        <AppIcon name="chevron-right" size={22} color="#00B14F" />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  bannerContainer: {
    backgroundColor: '#E8F5E9',
    marginHorizontal: 20,
    marginTop: 10,
    marginBottom: 15,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#C8E6C9',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  iconRing: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#00B14F',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  textContainer: { flex: 1 },
  title: { fontSize: 14, fontWeight: '800', color: '#0A2533', marginBottom: 2 },
  subtitle: { fontSize: 12, fontWeight: '600', color: '#00B14F' },
});
