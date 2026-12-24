import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Easing, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '../navigation/Navigator';
import { getZones } from '../api/client';
import ZamdeyLogo from '../components/ZamdeyLogo';
import { THEME, rf } from '../constants/theme';

const ONBOARDING_DONE_KEY = 'zamdey_onboarding_v1_done';
const ONBOARDING_SLIDES_KEY = 'zamdey_onboarding_v1_slides_seen';

function withTimeout(promise, ms, fallback = null) {
  return Promise.race([
    promise.catch(() => fallback),
    new Promise((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

export default function SplashScreen() {
  const navigation = useNavigation();
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.9)).current;
  const copyOpacity = useRef(new Animated.Value(0)).current;
  const copyTranslateY = useRef(new Animated.Value(12)).current;
  const glowScale = useRef(new Animated.Value(0.85)).current;
  const progress = useRef(new Animated.Value(0)).current;
  const screenOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    let mounted = true;
    const startTs = Date.now();

    Animated.parallel([
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 480,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.spring(logoScale, {
        toValue: 1,
        friction: 7,
        tension: 48,
        useNativeDriver: false,
      }),
      Animated.timing(glowScale, {
        toValue: 1.08,
        duration: 1600,
        easing: Easing.out(Easing.quad),
        useNativeDriver: false,
      }),
      Animated.sequence([
        Animated.delay(180),
        Animated.parallel([
          Animated.timing(copyOpacity, {
            toValue: 1,
            duration: 420,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: false,
          }),
          Animated.timing(copyTranslateY, {
            toValue: 0,
            duration: 420,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: false,
          }),
        ]),
      ]),
    ]).start();

    Animated.timing(progress, {
      toValue: 0.72,
      duration: 900,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();

    const init = async () => {
      const [entries, backendZones] = await Promise.all([
        AsyncStorage.multiGet([
          ONBOARDING_DONE_KEY,
          ONBOARDING_SLIDES_KEY,
          'userLocation',
          'user',
          'token',
        ]).catch(() => []),
        withTimeout(getZones(), 3200, []),
      ]);

      if (!mounted) return;

      const store = Object.fromEntries(entries || []);
      const isSignedIn = Boolean(store.user && store.token);
      const isDone = store[ONBOARDING_DONE_KEY] === 'true' || isSignedIn;
      const slidesSeen = store[ONBOARDING_SLIDES_KEY] === 'true';
      const savedLocRaw = store.userLocation;

      if (savedLocRaw && Array.isArray(backendZones) && backendZones.length > 0) {
        try {
          const parsedLoc = JSON.parse(savedLocRaw);
          const matchedZone = backendZones.find(
            (z) => String(z.id) === String(parsedLoc.zone_id),
          );
          if (matchedZone) {
            await AsyncStorage.setItem(
              'userLocation',
              JSON.stringify({
                address: matchedZone.name,
                zone_id: String(matchedZone.id),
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

      if (isDone && Array.isArray(backendZones) && backendZones.length > 0 && !savedLocRaw) {
        const defaultZone = backendZones[0];
        await AsyncStorage.setItem(
          'userLocation',
          JSON.stringify({
            address: defaultZone.name,
            zone_id: String(defaultZone.id),
            delivery_fee: defaultZone.delivery_fee,
          }),
        );
      }

      const targetRoute = isDone
        ? 'MainTabs'
        : slidesSeen
          ? 'LocationPermission'
          : 'Onboarding';

      const minHoldMs = isDone ? 780 : 1650;
      const elapsed = Date.now() - startTs;
      const remaining = Math.max(0, minHoldMs - elapsed);

      await new Promise((resolve) => setTimeout(resolve, remaining));
      if (!mounted) return;

      Animated.parallel([
        Animated.timing(progress, {
          toValue: 1,
          duration: 200,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }),
        Animated.timing(screenOpacity, {
          toValue: 0,
          duration: 220,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: false,
        }),
      ]).start(() => {
        if (mounted) {
          navigation.replace(targetRoute);
        }
      });
    };

    init();

    return () => {
      mounted = false;
    };
  }, [copyOpacity, copyTranslateY, glowScale, logoOpacity, logoScale, navigation, progress, screenOpacity]);

  const progressTranslateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-136, 0],
  });

  return (
    <Animated.View style={[styles.container, { opacity: screenOpacity }]}>
      <Animated.View
        style={[
          styles.ambientGlowOuter,
          { transform: [{ scale: glowScale }] },
        ]}
      />
      <Animated.View
        style={[
          styles.ambientGlowInner,
          { transform: [{ scale: glowScale }] },
        ]}
      />

      <View style={styles.centerContent}>
        <Animated.View
          style={[
            styles.logoContainer,
            {
              opacity: logoOpacity,
              transform: [{ scale: logoScale }],
            },
          ]}
        >
          <ZamdeyLogo variant="full-light" width={172} />
        </Animated.View>

        <Animated.View
          style={[
            styles.copyBlock,
            {
              opacity: copyOpacity,
              transform: [{ translateY: copyTranslateY }],
            },
          ]}
        >
          <Text style={styles.tagline}>Local kitchens, delivered hot</Text>
          <Text style={styles.metaText}>Bamenda · Bambilli</Text>
        </Animated.View>
      </View>

      <View style={styles.footer}>
        <View style={styles.progressTrack}>
          <Animated.View
            style={[
              styles.progressFill,
              {
                transform: [{ translateX: progressTranslateX }],
              },
            ]}
          />
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#071B26',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? {
          backgroundImage:
            'radial-gradient(circle at 50% 42%, #113B50 0%, #0A2533 52%, #061720 100%)',
        }
      : {}),
  },
  ambientGlowOuter: {
    position: 'absolute',
    width: 340,
    height: 340,
    borderRadius: 170,
    backgroundColor: 'rgba(0, 177, 79, 0.12)',
  },
  ambientGlowInner: {
    position: 'absolute',
    width: 196,
    height: 196,
    borderRadius: 98,
    backgroundColor: 'rgba(0, 209, 79, 0.08)',
  },
  centerContent: {
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  logoContainer: {
    alignItems: 'center',
  },
  copyBlock: {
    alignItems: 'center',
    marginTop: 18,
  },
  tagline: {
    fontFamily: THEME.font,
    fontSize: rf(16.5),
    fontWeight: '600',
    color: 'rgba(240, 253, 244, 0.94)',
    letterSpacing: 0.2,
    textAlign: 'center',
  },
  metaText: {
    fontFamily: THEME.font,
    marginTop: 6,
    fontSize: rf(13.5),
    fontWeight: '500',
    color: 'rgba(203, 213, 225, 0.68)',
    letterSpacing: 0.4,
    textAlign: 'center',
  },
  footer: {
    position: 'absolute',
    bottom: 54,
    alignItems: 'center',
  },
  progressTrack: {
    width: 136,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    overflow: 'hidden',
  },
  progressFill: {
    width: 136,
    height: 3,
    borderRadius: 2,
    backgroundColor: THEME.colors.primary,
  },
});
