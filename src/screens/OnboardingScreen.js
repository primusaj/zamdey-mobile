import React, { useState, useRef } from 'react';
import { View, StyleSheet, FlatList, Dimensions, Image, TouchableOpacity, StatusBar } from 'react-native';
import { Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Animated, { FadeInDown, Layout } from 'react-native-reanimated';

const { width, height } = Dimensions.get('window');
const COLORS = { primary: '#00B14F', dark: '#0A2533', white: '#FFF', gray: '#CCC' };

const SLIDES = [
  {
    id: '1',
    title: 'Delicious Food',
    description: 'Order from the best local restaurants with easy, on-demand delivery.',
    image: 'https://cdn-icons-png.flaticon.com/512/3081/3081840.png' // Burger Icon
  },
  {
    id: '2',
    title: 'Fast Delivery',
    description: 'Our riders are always nearby to pick up and deliver your food in minutes.',
    image: 'https://cdn-icons-png.flaticon.com/512/2972/2972185.png' // Scooter Icon
  },
  {
    id: '3',
    title: 'Live Tracking',
    description: 'Track your food in real-time from the kitchen to your doorstep.',
    image: 'https://cdn-icons-png.flaticon.com/512/854/854878.png' // Map Icon
  }
];

export default function OnboardingScreen() {
  const navigation = useNavigation();
  const [currentIndex, setCurrentIndex] = useState(0);
  const ref = useRef(null);

  const updateIndex = (e) => {
    const contentOffsetX = e.nativeEvent.contentOffset.x;
    const index = Math.round(contentOffsetX / width);
    setCurrentIndex(index);
  };

  const goNext = async () => {
    if (currentIndex < SLIDES.length - 1) {
      ref.current?.scrollToIndex({ index: currentIndex + 1 });
    } else {
      // Finish Onboarding
      await AsyncStorage.setItem('hasSeenOnboarding', 'true');
      navigation.replace('LocationPermission');
    }
  };

  const skip = async () => {
    await AsyncStorage.setItem('hasSeenOnboarding', 'true');
    navigation.replace('LocationPermission');
  };

  const renderSlide = ({ item }) => (
    <View style={{ width, alignItems: 'center', padding: 20 }}>
      <View style={styles.imageContainer}>
         <Image source={{ uri: item.image }} style={styles.image} resizeMode="contain" />
      </View>
      <Animated.View entering={FadeInDown.duration(600).springify()}>
        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.desc}>{item.description}</Text>
      </Animated.View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFF" />
      
      {/* SKIP BUTTON */}
      <View style={styles.header}>
        <TouchableOpacity onPress={skip}>
          <Text style={styles.skipText}>Skip</Text>
        </TouchableOpacity>
      </View>

      {/* SLIDES */}
      <FlatList
        ref={ref}
        data={SLIDES}
        contentContainerStyle={{ alignItems: 'center' }}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={updateIndex}
        renderItem={renderSlide}
        keyExtractor={(item) => item.id}
      />

      {/* FOOTER: Dots & Button */}
      <View style={styles.footer}>
        {/* Pagination Dots */}
        <View style={styles.dotsContainer}>
          {SLIDES.map((_, index) => (
            <Animated.View 
              key={index} 
              layout={Layout.springify()} 
              style={[styles.dot, currentIndex === index && styles.activeDot]} 
            />
          ))}
        </View>

        {/* Next/Get Started Button */}
        <TouchableOpacity style={styles.btn} onPress={goNext}>
          <Text style={styles.btnText}>
            {currentIndex === SLIDES.length - 1 ? 'Get Started' : 'Next'}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFF' },
  header: { alignItems: 'flex-end', padding: 20 },
  skipText: { fontSize: 16, color: COLORS.gray, fontWeight: '600' },
  
  imageContainer: { height: height * 0.5, justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
  image: { width: width * 0.7, height: width * 0.7 },
  
  title: { fontSize: 28, fontWeight: '800', color: COLORS.dark, textAlign: 'center', marginBottom: 10 },
  desc: { fontSize: 16, color: COLORS.gray, textAlign: 'center', lineHeight: 24, paddingHorizontal: 20 },
  
  footer: { height: height * 0.20, justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 30 },
  dotsContainer: { flexDirection: 'row', justifyContent: 'center', marginBottom: 20 },
  dot: { height: 8, width: 8, borderRadius: 4, backgroundColor: '#E0E0E0', marginHorizontal: 4 },
  activeDot: { backgroundColor: COLORS.primary, width: 24 },
  
  btn: { backgroundColor: COLORS.primary, paddingVertical: 16, borderRadius: 12, alignItems: 'center', elevation: 2 },
  btnText: { color: COLORS.white, fontSize: 18, fontWeight: 'bold' }
});