import React, { useState, useContext } from 'react';
import { 
  View, StyleSheet, Image, Dimensions, StatusBar, 
  TouchableOpacity, Text, ScrollView, Platform 
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import Animated, { FadeInUp, FadeInDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';

import { CartContext } from '../context/CartContext';
import ScaleButton from '../components/ScaleButton';
import AnimatedHeart from '../components/AnimatedHeart'; 

const { width } = Dimensions.get('window');
const SCREEN_PADDING = 20;

const COLORS = { 
  primary: '#00B14F', dark: '#0A2533', background: '#F5F7FA', card: '#FFFFFF', 
  text: '#1C1C1C', gray: '#97A1A7', lightGray: '#E8E8E8', white: '#FFFFFF',
  surface: '#F8F9FA'
};

export default function MealDetailsScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { addToCart } = useContext(CartContext);

  const { meal } = route.params || {};
  const [quantity, setQuantity] = useState(1);

  if (!meal) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>Meal information could not be loaded.</Text>
        <TouchableOpacity style={styles.backLink} onPress={() => navigation.goBack()}>
          <Text style={styles.backLinkText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const handleIncrement = () => setQuantity(prev => prev + 1);
  const handleDecrement = () => setQuantity(prev => (prev > 1 ? prev - 1 : 1));

  const handleAddToBasket = () => {
    addToCart({ ...meal, quantity: quantity });
    navigation.goBack();
  };

  const totalPrice = meal.price * quantity;
  
  // Dynamic DB Fallbacks
  const prepTime = meal.prep_time || meal.time || '20-30 min';
  const rating = meal.rating || 4.5;
  const category = meal.category || 'Popular';

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 130 }}>
        
        {/* HERO IMAGE BANNER */}
        <View style={styles.imageContainer}>
          <Image source={{ uri: meal.image }} style={styles.mealImage} />
          <LinearGradient colors={['rgba(0,0,0,0.5)', 'transparent']} style={styles.topGradient} />
          
          {/* FLOATING TOP BAR */}
          <View style={styles.topBar}>
             <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.goBack()}>
               <MaterialCommunityIcons name="chevron-left" size={28} color={COLORS.dark} />
             </TouchableOpacity>
             
             {/* 🚀 ACTIVE FAVORITE BUTTON */}
             <View style={styles.iconBtn}>
               <AnimatedHeart item={meal} />
             </View>
          </View>
        </View>

        {/* OVERLAPPING CONTENT CARD */}
        <View style={styles.contentContainer}>
          <Animated.View entering={FadeInUp.duration(400)}>
            <View style={styles.titleRow}>
               <View style={{ flex: 1 }}>
                  <Text style={styles.restaurantName} numberOfLines={1}>{meal.restaurant_name}</Text>
                  <Text style={styles.mealName}>{meal.name}</Text>
               </View>
               <Text style={styles.mealPrice}>{meal.price} XAF</Text>
            </View>
            
            {/* PREMIUM META ROW */}
            <View style={styles.metaRow}>
               <View style={styles.metaPill}>
                  <MaterialCommunityIcons name="star" size={16} color={COLORS.star} />
                  <Text style={styles.metaPillText}>{rating}</Text>
               </View>
               
               <View style={styles.metaPill}>
                  <MaterialCommunityIcons name="clock-fast" size={16} color={COLORS.primary} />
                  <Text style={styles.metaPillText}>{prepTime}</Text>
               </View>
               
               <View style={styles.metaPill}>
                  <MaterialCommunityIcons name="fire" size={16} color="#FF6B6B" />
                  <Text style={styles.metaPillText}>{category}</Text>
               </View>
            </View>
          </Animated.View>

          <View style={styles.divider} />

          <Animated.View entering={FadeInUp.delay(100).duration(400)}>
            <Text style={styles.sectionTitle}>About this meal</Text>
            <Text style={styles.descriptionText}>
              {meal.description || 'Delicious meal prepared fresh with local ingredients, served hot and ready. Perfect for satisfying your cravings any time of the day.'}
            </Text>
          </Animated.View>

          <View style={styles.divider} />

          {/* ELEGANT QUANTITY SELECTOR */}
          <Animated.View entering={FadeInUp.delay(200).duration(400)} style={styles.quantitySection}>
            <Text style={styles.sectionTitle}>Quantity</Text>
            
            <View style={styles.counterRow}>
              <TouchableOpacity style={[styles.counterBtn, quantity === 1 && { opacity: 0.5 }]} onPress={handleDecrement} activeOpacity={0.7}>
                <MaterialCommunityIcons name="minus" size={22} color={COLORS.dark} />
              </TouchableOpacity>
              
              <View style={styles.quantityDisplay}>
                 <Text style={styles.quantityText}>{quantity}</Text>
              </View>
              
              <TouchableOpacity style={[styles.counterBtn, styles.counterBtnPlus]} onPress={handleIncrement} activeOpacity={0.7}>
                <MaterialCommunityIcons name="plus" size={22} color={COLORS.white} />
              </TouchableOpacity>
            </View>
          </Animated.View>
        </View>

      </ScrollView>

      {/* PLUSH FLOATING FOOTER */}
      <Animated.View entering={FadeInDown.duration(400)} style={styles.footerContainer}>
        <ScaleButton style={styles.basketBtn} onPress={handleAddToBasket}>
          <View style={styles.basketIconWrapper}>
             <MaterialCommunityIcons name="shopping-outline" size={20} color={COLORS.primary} />
          </View>
          <Text style={styles.basketBtnText}>Add to Basket</Text>
          <Text style={styles.basketBtnPrice}>{totalPrice} XAF</Text>
        </ScaleButton>
      </Animated.View>

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  errorContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.background, padding: 20 },
  errorText: { fontSize: 16, color: COLORS.gray, fontWeight: '600', textAlign: 'center' },
  backLink: { marginTop: 15, paddingVertical: 8, paddingHorizontal: 16, backgroundColor: COLORS.dark, borderRadius: 8 },
  backLinkText: { color: COLORS.white, fontWeight: 'bold' },

  imageContainer: { height: 350, width: '100%', position: 'relative' },
  mealImage: { width: '100%', height: '100%', resizeMode: 'cover', backgroundColor: COLORS.lightGray },
  topGradient: { position: 'absolute', top: 0, left: 0, right: 0, height: 120 },
  topBar: { position: 'absolute', top: Platform.OS === 'ios' ? 55 : 40, left: 20, right: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  iconBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.white, justifyContent: 'center', alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 8, elevation: 5 },

  contentContainer: { flex: 1, backgroundColor: COLORS.white, borderTopLeftRadius: 35, borderTopRightRadius: 35, marginTop: -35, paddingHorizontal: SCREEN_PADDING, paddingTop: 30, shadowColor: '#000', shadowOffset: { width: 0, height: -5 }, shadowOpacity: 0.1, shadowRadius: 10, elevation: 10 },
  
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 15 },
  restaurantName: { fontSize: 13, color: COLORS.gray, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 6 },
  mealName: { fontSize: 26, fontWeight: '900', color: COLORS.dark, lineHeight: 32 },
  mealPrice: { fontSize: 24, fontWeight: '900', color: COLORS.primary, marginTop: 18, marginLeft: 15 },
  
  metaRow: { flexDirection: 'row', alignItems: 'center', marginTop: 5 },
  metaPill: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surface, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, marginRight: 10, borderWidth: 1, borderColor: COLORS.lightGray },
  metaPillText: { fontSize: 13, fontWeight: '700', color: COLORS.dark, marginLeft: 6 },

  divider: { height: 1, backgroundColor: COLORS.lightGray, marginVertical: 25 },
  
  sectionTitle: { fontSize: 18, fontWeight: '800', color: COLORS.dark, marginBottom: 12 },
  descriptionText: { fontSize: 15, color: '#555', lineHeight: 24, fontWeight: '400' },

  quantitySection: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  counterRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surface, borderRadius: 30, padding: 5, borderWidth: 1, borderColor: COLORS.lightGray },
  
  counterBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.white, justifyContent: 'center', alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 3, elevation: 2 },
  counterBtnPlus: { backgroundColor: COLORS.primary },
  
  quantityDisplay: { width: 40, alignItems: 'center' },
  quantityText: { fontSize: 18, fontWeight: '900', color: COLORS.dark },

  footerContainer: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: COLORS.white, paddingHorizontal: SCREEN_PADDING, paddingTop: 15, paddingBottom: Platform.OS === 'ios' ? 35 : 20, shadowColor: '#000', shadowOffset: { width: 0, height: -10 }, shadowOpacity: 0.05, shadowRadius: 15, elevation: 15, borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.03)' },
  basketBtn: { backgroundColor: COLORS.dark, height: 60, borderRadius: 20, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingRight: 20 },
  basketIconWrapper: { width: 44, height: 44, borderRadius: 15, backgroundColor: COLORS.white, justifyContent: 'center', alignItems: 'center', marginRight: 15 },
  basketBtnText: { color: COLORS.white, fontSize: 16, fontWeight: '700', flex: 1 },
  basketBtnPrice: { color: COLORS.primary, fontSize: 18, fontWeight: '900' }
});