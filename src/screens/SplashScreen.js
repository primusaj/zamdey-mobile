import React, { useEffect } from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';

const COLORS = { primary: '#00B14F', white: '#FFF' };

export default function SplashScreen() {
  const navigation = useNavigation();

  useEffect(() => {
    const init = async () => {
      // 👇 TEMPORARY: Clears the memory so you ALWAYS see Onboarding
      // Comment this line out later when you are done testing!
      await AsyncStorage.removeItem('hasSeenOnboarding'); 

      // 1. Wait for 2.5 seconds (Simulate loading/branding time)
      await new Promise(resolve => setTimeout(resolve, 2500));

      // 2. Check if user has seen Onboarding before
      const hasSeenOnboarding = await AsyncStorage.getItem('hasSeenOnboarding');
      const userString = await AsyncStorage.getItem('user');

      if (userString) {
        // A. If Logged In -> Go to Main Tabs
        navigation.replace('MainTabs');
      } else if (hasSeenOnboarding) {
        // B. If Guest but seen onboarding -> Go to Location
        navigation.replace('LocationPermission'); 
      } else {
        // C. First time -> Go to Onboarding (This will run now!)
        navigation.replace('Onboarding');
      }
    };

    init();
  }, []);

  return (
    <View style={styles.container}>
      <Animated.View entering={ZoomIn.duration(1000)} style={styles.logoContainer}>
        <MaterialCommunityIcons name="chef-hat" size={80} color={COLORS.white} />
        <Text style={styles.title}>Zamdey</Text>
        <Text style={styles.subtitle}>Food Delivery</Text>
      </Animated.View>
      
      <Animated.View entering={FadeIn.delay(1000)} style={styles.loader}>
        <ActivityIndicator size="small" color={COLORS.white} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center' },
  logoContainer: { alignItems: 'center' },
  title: { fontSize: 42, fontWeight: '900', color: COLORS.white, marginTop: 10, letterSpacing: 1 },
  subtitle: { fontSize: 16, color: 'rgba(255,255,255,0.8)', letterSpacing: 2, textTransform: 'uppercase' },
  loader: { position: 'absolute', bottom: 50 }
});