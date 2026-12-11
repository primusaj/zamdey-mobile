import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Animated } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '../navigation/Navigator';
import { getZones } from '../api/client';
import AppIcon from '../components/AppIcon';

const COLORS = { primary: '#00B14F', white: '#FFFFFF' };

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
      const [hasSeenOnboarding, savedLocRaw, userString, backendZones] = await Promise.all([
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

      if (!hasValidZone && Array.isArray(backendZones) && backendZones.length > 0 && (userString || hasSeenOnboarding)) {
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

      if (userString || hasSeenOnboarding) {
        navigation.replace(hasValidZone ? 'MainTabs' : 'LocationPermission');
      } else {
        navigation.replace('Onboarding');
      }
    };

    init();
  }, [fadeAnim, scaleAnim, navigation]);

  return (
    <View style={styles.container}>
      <Animated.View
        style={[
          styles.logoContainer,
          { opacity: fadeAnim, transform: [{ scale: scaleAnim }] },
        ]}
      >
        <AppIcon name="chef-hat" size={76} color={COLORS.white} />
        <Text style={styles.title}>Zamdey</Text>
        <Text style={styles.subtitle}>Food Delivery</Text>
      </Animated.View>

      <View style={styles.loader}>
        <ActivityIndicator size="small" color={COLORS.white} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 600,
  },
  logoContainer: { alignItems: 'center' },
  title: {
    fontSize: 42,
    fontWeight: '900',
    color: COLORS.white,
    marginTop: 10,
    letterSpacing: 1,
  },
  subtitle: {
    fontSize: 15,
    color: 'rgba(255,255,255,0.85)',
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginTop: 4,
  },
  loader: { position: 'absolute', bottom: 48 },
});
