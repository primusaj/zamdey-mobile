import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Animated, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '../navigation/Navigator';
import { getZones } from '../api/client';
import ZamdeyLogo from '../components/ZamdeyLogo';
import { THEME, rf } from '../constants/theme';

export default function SplashScreen() {
  const navigation = useNavigation();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.92)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 400, useNativeDriver: false }),
      Animated.spring(scaleAnim, { toValue: 1, friction: 7, useNativeDriver: false }),
    ]).start();

    const init = async () => {
      const [hasOpenedApp, hasSeenOnboarding, savedLocRaw, userString, backendZones] =
        await Promise.all([
          AsyncStorage.getItem('hasOpenedApp'),
          AsyncStorage.getItem('hasSeenOnboarding'),
          AsyncStorage.getItem('userLocation'),
          AsyncStorage.getItem('user'),
          getZones(),
          new Promise((resolve) => setTimeout(resolve, 600)),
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

      if (
        !hasValidZone &&
        Array.isArray(backendZones) &&
        backendZones.length > 0 &&
        (userString || hasOpenedApp === 'true' || hasSeenOnboarding)
      ) {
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
        <ZamdeyLogo variant="full-light" width={180} />
        <Text style={styles.subtitle}>Fresh local meals delivered</Text>
      </Animated.View>

      <View style={styles.loader}>
        <ActivityIndicator size="small" color={THEME.colors.primary} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.colors.ink,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 600,
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? {
          backgroundImage:
            'radial-gradient(circle at 50% 42%, #0F3547 0%, #0A2533 55%, #061822 100%)',
        }
      : {}),
  },
  ambientGlowOuter: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(0, 177, 79, 0.11)',
  },
  ambientGlowInner: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: 'rgba(163, 255, 46, 0.06)',
  },
  logoContainer: { alignItems: 'center' },
  subtitle: {
    fontFamily: THEME.font,
    marginTop: 14,
    fontSize: rf(15),
    fontWeight: '600',
    color: 'rgba(236, 253, 245, 0.82)',
    letterSpacing: 0.3,
  },
  loader: { position: 'absolute', bottom: 48 },
});
