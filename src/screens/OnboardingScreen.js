import React, { useState, useRef, useCallback, useContext } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Animated,
  Easing,
  PanResponder,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '../navigation/Navigator';
import { FeedbackContext } from '../context/FeedbackContext';
import { ZamdeyBadge } from '../components/ZamdeyLogo';
import AppIcon from '../components/AppIcon';
import ScaleButton from '../components/ScaleButton';
import { THEME, TABULAR_NUMS, rf, rlh, IS_NATIVE_MOBILE } from '../constants/theme';
import slideFeastImg from '../assets/images/onboarding_local_feast_1798146303116.jpg';
import slidePayImg from '../assets/images/onboarding_momo_pay_1798146321893.jpg';
import slideDeliveryImg from '../assets/images/onboarding_cameroon_delivery_1798146322673.jpg';

const ONBOARDING_DONE_KEY = 'zamdey_onboarding_v1_done';
const ONBOARDING_SLIDES_KEY = 'zamdey_onboarding_v1_slides_seen';

const toImageSource = (asset) => (typeof asset === 'string' ? { uri: asset } : asset);

const SLIDES = [
  {
    id: 'local-kitchens',
    kicker: 'Local kitchens',
    title: 'Fresh Cameroonian meals, cooked nearby',
    description:
      'Explore Achu, Eru, Kati Kati, Suya, and daily specials from approved kitchens across Bamenda and Bambilli.',
    image: slideFeastImg,
    alt: 'Authentic Cameroonian feast with grilled chicken, yellow soup, sweet plantains, and greens',
    fallbackIcon: 'silverware-fork-knife',
    fallbackBg: '#0E2E3F',
  },
  {
    id: 'smooth-checkout',
    kicker: 'Simple payments',
    title: 'Pay effortlessly in XAF, your way',
    description:
      'Confirm in seconds with MTN Mobile Money prompts or pay cash comfortably when your rider arrives.',
    image: slidePayImg,
    alt: 'Grilled beef skewers beside a sealed takeaway bag and phone confirming a 3,500 XAF payment',
    fallbackIcon: 'wallet',
    fallbackBg: '#0A2836',
  },
  {
    id: 'live-handoff',
    kicker: 'Live tracking',
    title: 'Follow every order straight to your door',
    description:
      'Track prep and dispatch in real time, then verify safe handoff with your personal 4-digit PIN.',
    image: slideDeliveryImg,
    alt: 'Friendly courier handing a sealed brown kraft food delivery bag to a smiling customer at her doorway',
    fallbackIcon: 'moped',
    fallbackBg: '#0C2F39',
  },
];

export default function OnboardingScreen() {
  const navigation = useNavigation();
  const feedback = useContext(FeedbackContext);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [imgErrors, setImgErrors] = useState({});
  const transitionAnim = useRef(new Animated.Value(1)).current;
  const slideOpacities = useRef(
    SLIDES.map((_, i) => new Animated.Value(i === 0 ? 1 : 0)),
  ).current;
  const indexRef = useRef(0);
  indexRef.current = currentIndex;

  const animateToSlide = useCallback(
    (nextIdx) => {
      const clamped = Math.max(0, Math.min(SLIDES.length - 1, nextIdx));
      if (clamped === indexRef.current) return;

      const prevIdx = indexRef.current;
      Animated.timing(transitionAnim, {
        toValue: 0,
        duration: 110,
        easing: Easing.out(Easing.quad),
        useNativeDriver: false,
      }).start(() => {
        setCurrentIndex(clamped);
        Animated.parallel([
          Animated.timing(slideOpacities[prevIdx], {
            toValue: 0,
            duration: 300,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: false,
          }),
          Animated.timing(slideOpacities[clamped], {
            toValue: 1,
            duration: 300,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: false,
          }),
          Animated.spring(transitionAnim, {
            toValue: 1,
            friction: 9,
            tension: 70,
            useNativeDriver: false,
          }),
        ]).start();
      });
    },
    [slideOpacities, transitionAnim],
  );

  const finishSlides = useCallback(
    async (nextScreen = 'LocationPermission', skipped = false) => {
      const pairs = [
        ['hasSeenOnboarding', 'true'],
        [ONBOARDING_SLIDES_KEY, 'true'],
      ];
      if (nextScreen === 'MainTabs') {
        pairs.push(['hasOpenedApp', 'true']);
        pairs.push([ONBOARDING_DONE_KEY, 'true']);
      }
      await AsyncStorage.multiSet(pairs);
      if (skipped) {
        feedback?.showToast?.('Welcome to Zamdey', 'info', {
          subtitle: 'Set your zone anytime from Home',
        });
      }
      navigation.replace(nextScreen);
    },
    [feedback, navigation],
  );

  const handleExistingAccount = useCallback(async () => {
    await AsyncStorage.multiSet([
      ['hasSeenOnboarding', 'true'],
      [ONBOARDING_SLIDES_KEY, 'true'],
    ]);
    navigation.navigate('Auth');
  }, [navigation]);

  const handleNext = useCallback(() => {
    if (indexRef.current < SLIDES.length - 1) {
      animateToSlide(indexRef.current + 1);
    } else {
      finishSlides('LocationPermission');
    }
  }, [animateToSlide, finishSlides]);

  const handlePrev = useCallback(() => {
    if (indexRef.current > 0) {
      animateToSlide(indexRef.current - 1);
    }
  }, [animateToSlide]);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_evt, gesture) =>
        Math.abs(gesture.dx) > 18 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
      onPanResponderRelease: (_evt, gesture) => {
        if (gesture.dx < -45 && indexRef.current < SLIDES.length - 1) {
          animateToSlide(indexRef.current + 1);
        } else if (gesture.dx > 45 && indexRef.current > 0) {
          animateToSlide(indexRef.current - 1);
        }
      },
    }),
  ).current;

  const slide = SLIDES[currentIndex];
  const isLast = currentIndex === SLIDES.length - 1;
  const isFirst = currentIndex === 0;

  const copyTranslateY = transitionAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [12, 0],
  });

  const mediaScale = transitionAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1.035, 1],
  });

  return (
    <View style={styles.container} {...panResponder.panHandlers}>
      <View style={styles.heroWrap}>
        <View style={[styles.heroFallback, { backgroundColor: slide.fallbackBg }]}>
          <AppIcon name={slide.fallbackIcon} size={56} color="rgba(236, 253, 245, 0.35)" />
        </View>

        {SLIDES.map((item, idx) => (
          <Animated.View
            key={item.id}
            pointerEvents="none"
            style={[
              styles.heroImageLayer,
              {
                opacity: slideOpacities[idx],
                transform: [{ scale: idx === currentIndex ? mediaScale : 1.02 }],
              },
            ]}
          >
            {!imgErrors[item.id] && (
              <Image
                source={toImageSource(item.image)}
                style={styles.heroImage}
                resizeMode="cover"
                accessibilityLabel={item.alt}
                onError={() =>
                  setImgErrors((prev) => ({
                    ...prev,
                    [item.id]: true,
                  }))
                }
              />
            )}
          </Animated.View>
        ))}

        <View style={styles.topScrim} pointerEvents="none" />
        <View style={styles.bottomScrim} pointerEvents="none" />

        <View style={styles.topBar}>
          <View style={styles.brandGlass}>
            <ZamdeyBadge size={26} />
            <Text style={styles.brandName}>Zamdey</Text>
          </View>

          <TouchableOpacity
            style={styles.skipGlass}
            onPress={() => finishSlides('MainTabs', true)}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Skip onboarding"
          >
            <Text style={styles.skipText}>Skip</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.sheet}>
        <View style={styles.progressRow}>
          {SLIDES.map((item, idx) => {
            const isActive = idx === currentIndex;
            const isVisited = idx < currentIndex;
            return (
              <TouchableOpacity
                key={item.id}
                onPress={() => animateToSlide(idx)}
                style={styles.segmentHit}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={`Go to step ${idx + 1}: ${item.kicker}`}
              >
                <View
                  style={[
                    styles.segmentTrack,
                    isVisited && styles.segmentVisited,
                    isActive && styles.segmentActive,
                  ]}
                />
              </TouchableOpacity>
            );
          })}
        </View>

        <Animated.View
          style={[
            styles.copyBlock,
            {
              opacity: transitionAnim,
              transform: [{ translateY: copyTranslateY }],
            },
          ]}
        >
          <Text style={styles.kicker}>
            0{currentIndex + 1} of 0{SLIDES.length} · {slide.kicker}
          </Text>
          <Text style={styles.title}>{slide.title}</Text>
          <Text style={styles.desc}>{slide.description}</Text>
        </Animated.View>

        <View style={styles.actions}>
          <ScaleButton style={styles.primaryBtn} onPress={handleNext}>
            <Text style={styles.primaryBtnText}>
              {isLast ? 'Choose Delivery Zone' : 'Continue'}
            </Text>
            <AppIcon
              name={isLast ? 'map-marker-outline' : 'arrow-right'}
              size={18}
              color="#FFFFFF"
            />
          </ScaleButton>

          <View style={styles.secondaryRow}>
            {!isFirst ? (
              <TouchableOpacity
                style={styles.backTextBtn}
                onPress={handlePrev}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel="Previous step"
              >
                <AppIcon name="chevron-left" size={18} color={THEME.colors.inkSecondary} />
                <Text style={styles.backText}>Back</Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.spacerLeft} />
            )}

            <TouchableOpacity
              style={styles.signInBtn}
              onPress={handleExistingAccount}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Sign in to an existing account"
            >
              <Text style={styles.signInPrompt}>
                Already a member? <Text style={styles.signInAction}>Sign In</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#071B26',
  },
  heroWrap: {
    flex: 1.45,
    minHeight: 340,
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#0A2533',
  },
  heroFallback: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroImageLayer: {
    ...StyleSheet.absoluteFillObject,
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  topScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 118,
    ...(Platform.OS === 'web'
      ? {
          backgroundImage:
            'linear-gradient(180deg, rgba(6, 20, 30, 0.62) 0%, rgba(6, 20, 30, 0.16) 62%, rgba(6, 20, 30, 0) 100%)',
        }
      : {
          backgroundColor: 'rgba(6, 20, 30, 0.24)',
        }),
  },
  bottomScrim: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 96,
    ...(Platform.OS === 'web'
      ? {
          backgroundImage:
            'linear-gradient(0deg, rgba(6, 20, 30, 0.42) 0%, rgba(6, 20, 30, 0) 100%)',
        }
      : {
          backgroundColor: 'transparent',
        }),
  },
  topBar: {
    position: 'absolute',
    top: 14,
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 4,
  },
  brandGlass: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 7,
    paddingRight: 13,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(7, 24, 34, 0.46)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    ...(Platform.OS === 'web'
      ? {
          backdropFilter: 'blur(18px) saturate(160%)',
          WebkitBackdropFilter: 'blur(18px) saturate(160%)',
        }
      : {}),
  },
  brandName: {
    fontFamily: THEME.font,
    fontSize: rf(16),
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  skipGlass: {
    minWidth: 64,
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(7, 24, 34, 0.46)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    ...(Platform.OS === 'web'
      ? {
          backdropFilter: 'blur(18px) saturate(160%)',
          WebkitBackdropFilter: 'blur(18px) saturate(160%)',
        }
      : {}),
  },
  skipText: {
    fontFamily: THEME.font,
    fontSize: rf(14),
    fontWeight: '600',
    color: '#FFFFFF',
  },
  sheet: {
    backgroundColor: THEME.colors.surface,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    marginTop: -28,
    paddingHorizontal: 24,
    paddingTop: 14,
    paddingBottom: 22,
    justifyContent: 'space-between',
    minHeight: 276,
    ...(Platform.OS === 'web'
      ? {
          boxShadow: '0 -12px 32px rgba(6, 18, 28, 0.16)',
        }
      : {}),
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  segmentHit: {
    flex: 1,
    minHeight: 24,
    justifyContent: 'center',
  },
  segmentTrack: {
    height: 3.5,
    borderRadius: 2,
    backgroundColor: '#E5EBF1',
  },
  segmentVisited: {
    backgroundColor: THEME.colors.primaryBorder,
  },
  segmentActive: {
    backgroundColor: THEME.colors.primary,
  },
  copyBlock: {
    marginTop: 6,
    marginBottom: 22,
  },
  kicker: {
    fontFamily: THEME.font,
    fontSize: rf(13),
    fontWeight: '600',
    color: THEME.colors.primaryDark,
    marginBottom: 8,
    letterSpacing: 0.1,
    ...TABULAR_NUMS,
  },
  title: {
    fontFamily: THEME.font,
    fontSize: rf(26),
    fontWeight: '800',
    color: THEME.colors.ink,
    lineHeight: rlh(32),
    letterSpacing: -0.6,
    marginBottom: 9,
  },
  desc: {
    fontFamily: THEME.font,
    fontSize: rf(15),
    fontWeight: '400',
    color: THEME.colors.inkSecondary,
    lineHeight: rlh(22),
  },
  actions: {
    width: '100%',
  },
  primaryBtn: {
    backgroundColor: THEME.colors.ink,
    height: IS_NATIVE_MOBILE ? 56 : 54,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    fontFamily: THEME.font,
    fontSize: rf(16),
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  secondaryRow: {
    marginTop: 6,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  spacerLeft: {
    width: 12,
  },
  backTextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 44,
    paddingRight: 12,
  },
  backText: {
    fontFamily: THEME.font,
    fontSize: rf(14.5),
    fontWeight: '600',
    color: THEME.colors.inkSecondary,
  },
  signInBtn: {
    minHeight: 44,
    justifyContent: 'center',
    paddingLeft: 8,
    marginLeft: 'auto',
  },
  signInPrompt: {
    fontFamily: THEME.font,
    fontSize: rf(14),
    fontWeight: '500',
    color: THEME.colors.inkMuted,
  },
  signInAction: {
    color: THEME.colors.primaryDark,
    fontWeight: '700',
  },
});
