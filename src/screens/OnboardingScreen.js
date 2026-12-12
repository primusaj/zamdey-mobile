import React, { useState } from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity, SafeAreaView } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '../navigation/Navigator';
import { ZamdeyBadge } from '../components/ZamdeyLogo';

const COLORS = { primary: '#00B14F', dark: '#0A2533', white: '#FFFFFF', gray: '#64748B' };

const SLIDES = [
  {
    id: '1',
    title: 'Delicious Local Food',
    description: 'Order Achu, Eru, Ndole, Suya, and fresh bowls from top Bamenda & Bambilli kitchens.',
    image: 'https://cdn-icons-png.flaticon.com/512/3081/3081840.png',
  },
  {
    id: '2',
    title: 'Seamless MoMo Pay',
    description: 'Pay effortlessly with MTN Mobile Money or Cash on Delivery right from checkout.',
    image: 'https://cdn-icons-png.flaticon.com/512/2972/2972185.png',
  },
  {
    id: '3',
    title: 'Live Order Tracking',
    description: 'Follow your meal from the kitchen to your doorstep with secure PIN verification.',
    image: 'https://cdn-icons-png.flaticon.com/512/854/854878.png',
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

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <ZamdeyBadge size={32} />
          <Text style={styles.brandName}>Zamdey</Text>
        </View>
        <TouchableOpacity onPress={() => finishOnboarding('MainTabs')}>
          <Text style={styles.skipText}>Skip</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.slideBody}>
        <View style={styles.imageContainer}>
          <Image source={{ uri: slide.image }} style={styles.image} resizeMode="contain" />
        </View>
        <Text style={styles.title}>{slide.title}</Text>
        <Text style={styles.desc}>{slide.description}</Text>
      </View>

      <View style={styles.footer}>
        <View style={styles.dotsContainer}>
          {SLIDES.map((_, index) => (
            <TouchableOpacity
              key={index}
              onPress={() => setCurrentIndex(index)}
              style={[styles.dot, currentIndex === index && styles.activeDot]}
            />
          ))}
        </View>

        <TouchableOpacity style={styles.btn} onPress={goNext} activeOpacity={0.85}>
          <Text style={styles.btnText}>
            {currentIndex === SLIDES.length - 1 ? 'Get Started' : 'Next'}
          </Text>
        </TouchableOpacity>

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
  container: { flex: 1, backgroundColor: '#FFFFFF', justifyContent: 'space-between' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 12,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandName: { fontSize: 17, fontWeight: '800', color: COLORS.dark, letterSpacing: -0.3 },
  skipText: { fontSize: 15, color: COLORS.gray, fontWeight: '700' },
  slideBody: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  imageContainer: {
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: '#F0FDF4',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 32,
  },
  image: { width: 150, height: 150 },
  title: {
    fontSize: 26,
    fontWeight: '900',
    color: COLORS.dark,
    textAlign: 'center',
    marginBottom: 12,
  },
  desc: {
    fontSize: 15,
    color: COLORS.gray,
    textAlign: 'center',
    lineHeight: 23,
  },
  footer: { paddingHorizontal: 24, paddingBottom: 34, paddingTop: 16 },
  dotsContainer: { flexDirection: 'row', justifyContent: 'center', marginBottom: 24 },
  dot: { height: 8, width: 8, borderRadius: 4, backgroundColor: '#E2E8F0', marginHorizontal: 4 },
  activeDot: { backgroundColor: COLORS.primary, width: 24 },
  btn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
  },
  btnText: { color: COLORS.white, fontSize: 17, fontWeight: '800' },
  signInLinkRow: { marginTop: 14, alignItems: 'center', paddingVertical: 4 },
  signInPromptText: { fontSize: 13.5, color: COLORS.gray, fontWeight: '600' },
  signInPromptAction: { color: COLORS.dark, fontWeight: '800' },
});
