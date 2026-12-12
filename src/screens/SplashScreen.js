import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Animated, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '../navigation/Navigator';
import { getZones } from '../api/client';
import ZamdeyLogo from '../components/ZamdeyLogo';

const COLORS = {
  primary: '#00B14F',
  accent: '#A3FF2E',
  dark: '#0A2533',
  deepDark: '#071A24',
  white: '#FFFFFF',
};

export default function SplashScreen() {
  const navigation = useNavigation();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.85)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 450, useNativeDriver: false }),
      Animated.spring(scaleAnim, { toValue: 1, friction: 6, useNativeDriver: false }),
    ]).start();

    const init = async () => {
      const [hasOpenedApp, hasSeenOnboarding, savedLocRaw, userString, backendZones] = await Promise.all([
        AsyncStorage.getItem('hasOpenedApp'),
        AsyncStorage.getItem('hasSeenOnboarding'),
        AsyncStorage.getItem('userLocation'),
        AsyncStorage.getItem('user'),
        getZones(),
        new Promise((resolve) => setTimeout(resolve, 650)),
      ]);

      let hasValidZone = false;
      if (savedLocRaw && Array.isArray(backendZones) && backendZones.length > 0) {
        try {
          const parsedLoc = JSON.parse(savedLocRaw);
          const matchedZone = backendZones.find(
            (z) => String(z.id) === String(parsedLoc.zone_id),
          );
          if (matchedZone) {
            hasValidZone = true;
            await AsyncStorage.setItem(
              'userLocation',
              JSON.stringify({
                address: matchedZone.name,
                zone_id: matchedZone.id,
                delivery_fee: matchedZone.delivery_fee,
              }),
            );
          } else {
            await AsyncStorage.removeItem('userLocation');
          }
        } catch {
          await AsyncStorage.removeItem('userLocation');
        }
      }

      if (!hasValidZone && Array.isArray(backendZones) && backendZones.length > 0 && (userString || hasOpenedApp === 'true' || hasSeenOnboarding)) {
        const defaultZone = backendZones[0];
        await AsyncStorage.setItem(
          'userLocation',
          JSON.stringify({
            address: defaultZone.name,
            zone_id: defaultZone.id,
            delivery_fee: defaultZone.delivery_fee,
          }),
        );
        hasValidZone = true;
      }

      if (userString || hasOpenedApp === 'true') {
        navigation.replace('MainTabs');
      } else if (hasSeenOnboarding) {
        navigation.replace(hasValidZone ? 'MainTabs' : 'LocationPermission');
      } else {
        navigation.replace('Onboarding');
      }
    };

    init();
  }, [fadeAnim, scaleAnim, navigation]);

  return (
    <View style={styles.container}>
      <View style={styles.ambientGlowOuter} />
      <View style={styles.ambientGlowInner} />

      <Animated.View
        style={[
          styles.logoContainer,
          { opacity: fadeAnim, transform: [{ scale: scaleAnim }] },
        ]}
      >
        <ZamdeyLogo variant="full-light" width={186} />
        <View style={styles.taglinePill}>
          <Text style={styles.subtitle}>Food Delivery</Text>
        </View>
      </Animated.View>

      <View style={styles.loader}>
        <ActivityIndicator size="small" color={COLORS.primary} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.dark,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 600,
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? {
          backgroundImage: 'radial-gradient(circle at 50% 42%, #0F3547 0%, #0A2533 55%, #061822 100%)',
        }
      : {}),
  },
  ambientGlowOuter: {
    position: 'absolute',
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: 'rgba(0, 177, 79, 0.12)',
  },
  ambientGlowInner: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: 'rgba(163, 255, 46, 0.07)',
  },
  logoContainer: { alignItems: 'center' },
  taglinePill: {
    marginTop: 14,
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 177, 79, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(0, 209, 79, 0.28)',
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '700',
    color: 'rgba(236, 253, 245, 0.92)',
    letterSpacing: 2.6,
    textTransform: 'uppercase',
  },
  loader: { position: 'absolute', bottom: 48 },
});
