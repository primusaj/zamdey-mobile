import React, { useState, useContext } from 'react';
import {
  View,
  StyleSheet,
  Image,
  TouchableOpacity,
  Text,
  ScrollView,
} from 'react-native';
import { useNavigation, useRoute } from '../navigation/Navigator';
import { CartContext } from '../context/CartContext';
import ScaleButton from '../components/ScaleButton';
import AnimatedHeart from '../components/AnimatedHeart';
import AppIcon from '../components/AppIcon';
import { normalizeMediaUrl } from '../api/client';

const COLORS = {
  primary: '#00B14F',
  dark: '#0A2533',
  background: '#F5F7FA',
  gray: '#97A1A7',
  lightGray: '#E8E8E8',
  white: '#FFFFFF',
  surface: '#F8F9FA',
  star: '#FFC107',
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

  const handleAddToBasket = () => {
    addToCart({ ...meal, quantity });
    navigation.goBack();
  };

  const totalPrice = meal.price * quantity;
  const prepTime = meal.prep_time || meal.time || '20-30 min';
  const rating = meal.rating || 4.5;
  const category = meal.category || 'Popular';

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>
        <View style={styles.imageContainer}>
          <Image source={{ uri: normalizeMediaUrl(meal.image || meal.image_url) }} style={styles.mealImage} />
          <View style={styles.topBar}>
            <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.goBack()}>
              <AppIcon name="chevron-left" size={24} color={COLORS.dark} />
            </TouchableOpacity>
            <AnimatedHeart item={meal} size={22} />
          </View>
        </View>

        <View style={styles.contentContainer}>
          <View style={styles.titleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.restaurantName} numberOfLines={1}>
                {meal.restaurant_name}
              </Text>
              <Text style={styles.mealName}>{meal.name}</Text>
            </View>
            <Text style={styles.mealPrice}>{Number(meal.price).toLocaleString()} XAF</Text>
          </View>

          <View style={styles.metaRow}>
            <View style={styles.metaPill}>
              <AppIcon name="star" size={15} color={COLORS.star} filled />
              <Text style={styles.metaPillText}>{rating}</Text>
            </View>
            <View style={styles.metaPill}>
              <AppIcon name="clock-fast" size={15} color={COLORS.primary} />
              <Text style={styles.metaPillText}>{prepTime}</Text>
            </View>
            <View style={styles.metaPill}>
              <AppIcon name="fire" size={15} color="#FF6B6B" />
              <Text style={styles.metaPillText}>{category}</Text>
            </View>
          </View>

          <View style={styles.divider} />

          <Text style={styles.sectionTitle}>About this meal</Text>
          <Text style={styles.descriptionText}>
            {meal.description ||
              'Delicious meal prepared fresh with local ingredients, served hot and ready.'}
          </Text>

          <View style={styles.divider} />

          <View style={styles.quantitySection}>
            <Text style={styles.sectionTitle}>Quantity</Text>
            <View style={styles.counterRow}>
              <TouchableOpacity
                style={[styles.counterBtn, quantity === 1 && { opacity: 0.5 }]}
                onPress={() => setQuantity((prev) => (prev > 1 ? prev - 1 : 1))}
              >
                <AppIcon name="minus" size={20} color={COLORS.dark} />
              </TouchableOpacity>
              <View style={styles.quantityDisplay}>
                <Text style={styles.quantityText}>{quantity}</Text>
              </View>
              <TouchableOpacity
                style={[styles.counterBtn, styles.counterBtnPlus]}
                onPress={() => setQuantity((prev) => prev + 1)}
              >
                <AppIcon name="plus" size={20} color={COLORS.white} />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </ScrollView>

      <View style={styles.footerContainer}>
        <ScaleButton style={styles.basketBtn} onPress={handleAddToBasket}>
          <View style={styles.basketIconWrapper}>
            <AppIcon name="shopping-outline" size={20} color={COLORS.primary} />
          </View>
          <Text style={styles.basketBtnText}>Add to Basket</Text>
          <Text style={styles.basketBtnPrice}>{totalPrice.toLocaleString()} XAF</Text>
        </ScaleButton>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.white },
  errorContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  errorText: { fontSize: 16, color: COLORS.gray, fontWeight: '600' },
  backLink: { marginTop: 15, paddingVertical: 8, paddingHorizontal: 16, backgroundColor: COLORS.dark, borderRadius: 8 },
  backLinkText: { color: COLORS.white, fontWeight: 'bold' },
  imageContainer: { height: 320, width: '100%', position: 'relative' },
  mealImage: { width: '100%', height: '100%', resizeMode: 'cover', backgroundColor: COLORS.lightGray },
  topBar: {
    position: 'absolute',
    top: 20,
    left: 18,
    right: 18,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
  },
  contentContainer: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    marginTop: -32,
    paddingHorizontal: 20,
    paddingTop: 28,
  },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 },
  restaurantName: {
    fontSize: 12,
    color: COLORS.gray,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  mealName: { fontSize: 24, fontWeight: '900', color: COLORS.dark, lineHeight: 30 },
  mealPrice: { fontSize: 21, fontWeight: '900', color: COLORS.primary, marginTop: 16, marginLeft: 12 },
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.lightGray,
  },
  metaPillText: { fontSize: 12, fontWeight: '700', color: COLORS.dark, marginLeft: 6 },
  divider: { height: 1, backgroundColor: COLORS.lightGray, marginVertical: 22 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: COLORS.dark, marginBottom: 10 },
  descriptionText: { fontSize: 14, color: '#555555', lineHeight: 22 },
  quantitySection: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  counterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 30,
    padding: 5,
    borderWidth: 1,
    borderColor: COLORS.lightGray,
  },
  counterBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
  },
  counterBtnPlus: { backgroundColor: COLORS.primary },
  quantityDisplay: { width: 38, alignItems: 'center' },
  quantityText: { fontSize: 17, fontWeight: '900', color: COLORS.dark },
  footerContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: COLORS.white,
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  basketBtn: {
    backgroundColor: COLORS.dark,
    height: 58,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingRight: 20,
  },
  basketIconWrapper: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  basketBtnText: { color: COLORS.white, fontSize: 16, fontWeight: '700', flex: 1 },
  basketBtnPrice: { color: COLORS.primary, fontSize: 17, fontWeight: '900' },
});
