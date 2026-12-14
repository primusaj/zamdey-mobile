import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, SafeAreaView } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '../navigation/Navigator';
import { ZamdeyBadge } from '../components/ZamdeyLogo';
import AppIcon from '../components/AppIcon';
import ScaleButton from '../components/ScaleButton';
import { THEME, rf, rlh, IS_NATIVE_MOBILE } from '../constants/theme';

const SLIDES = [
  {
    id: '1',
    kicker: 'Local kitchens',
    title: 'Fresh Cameroonian dishes, brought to you',
    description:
      'Order Achu, Eru, Ndole, Suya, and daily specials from approved restaurants in Bamenda and Bambili.',
    mainIcon: 'silverware-fork-knife',
    accentIcon: 'star',
    accentBg: '#FEF3C7',
    accentColor: '#D97706',
    sceneBg: '#ECFDF5',
    sceneColor: THEME.colors.primaryDark,
  },
  {
    id: '2',
    kicker: 'Flexible payments',
    title: 'Pay smoothly with MTN MoMo or Cash',
    description:
      'Complete checkout in seconds with MTN Mobile Money prompts or pay in cash when your rider arrives.',
    mainIcon: 'wallet',
    accentIcon: 'check-circle',
    accentBg: '#FEF9C3',
    accentColor: '#CA8A04',
    sceneBg: '#F0F9FF',
    sceneColor: '#0369A1',
  },
  {
    id: '3',
    kicker: 'Secure handoff',
    title: 'Follow every step with live PIN handoff',
    description:
      'Track kitchen preparation, rider dispatch, and confirm safe delivery with your 4-digit security PIN.',
    mainIcon: 'moped',
    accentIcon: 'shield-check',
    accentBg: '#DCFCE7',
    accentColor: THEME.colors.primaryDark,
    sceneBg: '#ECFDF5',
    sceneColor: THEME.colors.primaryDark,
  },
];

export default function OnboardingScreen() {
  const navigation = useNavigation();
  const [currentIndex, setCurrentIndex] = useState(0);

  const finishOnboarding = async (nextScreen = 'LocationPermission') => {
    const pairs = [['hasSeenOnboarding', 'true']];
    if (nextScreen === 'MainTabs') {
      pairs.push(['hasOpenedApp', 'true']);
    }
    await AsyncStorage.multiSet(pairs);
    navigation.replace(nextScreen);
  };

  const handleExistingAccount = async () => {
    await AsyncStorage.setItem('hasSeenOnboarding', 'true');
    navigation.navigate('Auth');
  };

  const goNext = () => {
    if (currentIndex < SLIDES.length - 1) {
      setCurrentIndex((i) => i + 1);
    } else {
      finishOnboarding('LocationPermission');
    }
  };

  const slide = SLIDES[currentIndex];
  const isLast = currentIndex === SLIDES.length - 1;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <ZamdeyBadge size={34} />
          <Text style={styles.brandName}>Zamdey</Text>
        </View>
        <TouchableOpacity
          style={styles.skipBtn}
          onPress={() => finishOnboarding('MainTabs')}
          activeOpacity={0.75}
        >
          <Text style={styles.skipText}>Skip</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.slideBody}>
        <View style={[styles.sceneFrame, { backgroundColor: slide.sceneBg }]}>
          <View style={styles.sceneInnerCard}>
            <AppIcon name={slide.mainIcon} size={52} color={slide.sceneColor} />
          </View>
          <View style={[styles.sceneBadge, { backgroundColor: slide.accentBg }]}>
            <AppIcon name={slide.accentIcon} size={20} color={slide.accentColor} filled />
          </View>
        </View>

        <Text style={styles.kicker}>{slide.kicker}</Text>
        <Text style={styles.title}>{slide.title}</Text>
        <Text style={styles.desc}>{slide.description}</Text>
      </View>

      <View style={styles.footer}>
        <View style={styles.dotsContainer}>
          {SLIDES.map((_, index) => (
            <TouchableOpacity
              key={index}
              onPress={() => setCurrentIndex(index)}
              style={styles.dotHitTarget}
              activeOpacity={0.75}
              accessibilityLabel={`Slide ${index + 1}`}
            >
              <View style={[styles.dot, currentIndex === index && styles.activeDot]} />
            </TouchableOpacity>
          ))}
        </View>

        <ScaleButton style={styles.btn} onPress={goNext}>
          <Text style={styles.btnText}>{isLast ? 'Choose Delivery Zone' : 'Continue'}</Text>
          <AppIcon name="arrow-right" size={18} color="#FFFFFF" />
        </ScaleButton>

        <TouchableOpacity
          style={styles.signInLinkRow}
          onPress={handleExistingAccount}
          activeOpacity={0.75}
        >
          <Text style={styles.signInPromptText}>
            Already have an account? <Text style={styles.signInPromptAction}>Sign In</Text>
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.colors.surface,
    justifyContent: 'space-between',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 10,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  brandName: {
    fontFamily: THEME.font,
    fontSize: rf(20),
    fontWeight: '800',
    color: THEME.colors.ink,
    letterSpacing: -0.4,
  },
  skipBtn: {
    minWidth: 56,
    minHeight: THEME.hitTarget,
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  skipText: {
    fontFamily: THEME.font,
    fontSize: rf(16),
    color: THEME.colors.inkMuted,
    fontWeight: '600',
  },
  slideBody: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  sceneFrame: {
    width: 196,
    height: 196,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 32,
    position: 'relative',
  },
  sceneInnerCard: {
    width: 112,
    height: 112,
    borderRadius: 32,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sceneBadge: {
    position: 'absolute',
    right: 22,
    bottom: 22,
    width: 46,
    height: 46,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: THEME.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kicker: {
    fontFamily: THEME.font,
    fontSize: rf(14.5),
    fontWeight: '700',
    color: THEME.colors.primaryDark,
    marginBottom: 8,
  },
  title: {
    fontFamily: THEME.font,
    fontSize: rf(27),
    fontWeight: '800',
    color: THEME.colors.ink,
    textAlign: 'center',
    lineHeight: rlh(34),
    letterSpacing: -0.5,
    marginBottom: 12,
  },
  desc: {
    fontFamily: THEME.font,
    fontSize: rf(16),
    color: THEME.colors.inkMuted,
    textAlign: 'center',
    lineHeight: rlh(24),
    fontWeight: '400',
  },
  footer: {
    paddingHorizontal: 24,
    paddingBottom: 28,
    paddingTop: 12,
  },
  dotsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    gap: 4,
  },
  dotHitTarget: {
    minWidth: 32,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    height: 7,
    width: 7,
    borderRadius: 4,
    backgroundColor: THEME.colors.border,
  },
  activeDot: {
    backgroundColor: THEME.colors.primary,
    width: 24,
  },
  btn: {
    backgroundColor: THEME.colors.primary,
    height: IS_NATIVE_MOBILE ? 58 : 54,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  btnText: {
    fontFamily: THEME.font,
    color: '#FFFFFF',
    fontSize: rf(17),
    fontWeight: '700',
  },
  signInLinkRow: {
    marginTop: 12,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signInPromptText: {
    fontFamily: THEME.font,
    fontSize: rf(15),
    color: THEME.colors.inkMuted,
    fontWeight: '500',
  },
  signInPromptAction: {
    color: THEME.colors.ink,
    fontWeight: '700',
  },
});
