import React, { useState, useContext } from 'react';
import {
  View,
  StyleSheet,
  Image,
  TouchableOpacity,
  Text,
  ScrollView,
  SafeAreaView,
} from 'react-native';
import { useNavigation, useRoute } from '../navigation/Navigator';
import { CartContext } from '../context/CartContext';
import ScaleButton from '../components/ScaleButton';
import AnimatedHeart from '../components/AnimatedHeart';
import AppIcon from '../components/AppIcon';
import { THEME, TABULAR_NUMS } from '../constants/theme';
import { normalizeMediaUrl } from '../api/client';

export default function MealDetailsScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { addToCart } = useContext(CartContext);

  const { meal } = route.params || {};
  const [quantity, setQuantity] = useState(1);

  if (!meal) {
    return (
      <SafeAreaView style={styles.errorContainer}>
        <Text style={styles.errorText}>Dish details could not be loaded.</Text>
        <TouchableOpacity style={styles.backLink} onPress={() => navigation.goBack()}>
          <Text style={styles.backLinkText}>Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const handleAddToBasket = () => {
    addToCart({ ...meal, quantity });
    navigation.goBack();
  };

  const totalPrice = Number(meal.price || 0) * quantity;
  const prepTime = meal.prep_time || meal.time || '20-30 min';
  const rating = meal.rating || 4.5;
  const category = meal.category || 'Special';
  const media = normalizeMediaUrl(meal.image || meal.image_url, null);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 112 }}>
        <View style={styles.imageContainer}>
          {media ? (
            <Image source={{ uri: media }} style={styles.mealImage} />
          ) : (
            <View style={styles.mealImageFallback}>
              <AppIcon name="food" size={52} color={THEME.colors.inkSubtle} />
            </View>
          )}
          <View style={styles.topBar}>
            <TouchableOpacity
              style={styles.topBtn}
              onPress={() => navigation.goBack()}
              activeOpacity={0.8}
              accessibilityLabel="Go back"
            >
              <AppIcon name="arrow-left" size={20} color={THEME.colors.ink} />
            </TouchableOpacity>
            <AnimatedHeart item={meal} size={19} />
          </View>
        </View>

        <View style={styles.contentContainer}>
          {meal.restaurant_name ? (
            <TouchableOpacity
              style={styles.kitchenLinkRow}
              activeOpacity={meal.restaurant_id ? 0.75 : 1}
              onPress={() => {
                if (meal.restaurant_id) {
                  navigation.navigate('RestaurantMenuScreen', {
                    restaurantId: meal.restaurant_id,
                    restaurantName: meal.restaurant_name,
                  });
                }
              }}
            >
              <Text style={styles.restaurantName} numberOfLines={1}>
                {meal.restaurant_name}
              </Text>
              {meal.restaurant_id ? (
                <AppIcon name="chevron-right" size={15} color={THEME.colors.primaryDark} />
              ) : null}
            </TouchableOpacity>
          ) : null}

          <View style={styles.titleRow}>
            <Text style={styles.mealName}>{meal.name}</Text>
            <Text style={styles.mealPrice}>{Number(meal.price).toLocaleString()} XAF</Text>
          </View>

          <View style={styles.metaRow}>
            <View style={styles.metaInline}>
              <AppIcon name="star" size={14} color={THEME.colors.star} filled />
              <Text style={styles.metaText}>{rating}</Text>
            </View>
            <Text style={styles.metaSep}>·</Text>
            <Text style={styles.metaText}>{prepTime}</Text>
            <Text style={styles.metaSep}>·</Text>
            <Text style={styles.metaText}>{category}</Text>
          </View>

          <View style={styles.divider} />

          <Text style={styles.sectionTitle}>About this dish</Text>
          <Text style={styles.descriptionText}>
            {meal.description ||
              'Prepared fresh to order using quality local ingredients, packed warm for delivery.'}
          </Text>

          <View style={styles.divider} />

          <View style={styles.quantitySection}>
            <View>
              <Text style={styles.sectionTitle}>Quantity</Text>
              <Text style={styles.quantitySub}>Adjust portions before adding to basket</Text>
            </View>
            <View style={styles.counterRow}>
              <TouchableOpacity
                style={[styles.counterBtn, quantity === 1 && { opacity: 0.45 }]}
                onPress={() => setQuantity((prev) => (prev > 1 ? prev - 1 : 1))}
                activeOpacity={0.75}
              >
                <AppIcon name="minus" size={18} color={THEME.colors.ink} />
              </TouchableOpacity>
              <View style={styles.quantityDisplay}>
                <Text style={styles.quantityText}>{quantity}</Text>
              </View>
              <TouchableOpacity
                style={[styles.counterBtn, styles.counterBtnPlus]}
                onPress={() => setQuantity((prev) => prev + 1)}
                activeOpacity={0.8}
              >
                <AppIcon name="plus" size={18} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </ScrollView>

      <View style={styles.footerContainer}>
        <ScaleButton style={styles.basketBtn} onPress={handleAddToBasket}>
          <Text style={styles.basketBtnText}>Add to Basket</Text>
          <Text style={styles.basketBtnPrice}>{totalPrice.toLocaleString()} XAF</Text>
        </ScaleButton>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.colors.surface },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: THEME.colors.surface,
  },
  errorText: {
    fontFamily: THEME.font,
    fontSize: 15.5,
    color: THEME.colors.inkMuted,
    fontWeight: '600',
  },
  backLink: {
    marginTop: 16,
    minHeight: THEME.hitTarget,
    paddingHorizontal: 20,
    backgroundColor: THEME.colors.ink,
    borderRadius: 12,
    justifyContent: 'center',
  },
  backLinkText: {
    fontFamily: THEME.font,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  imageContainer: {
    height: 296,
    width: '100%',
    position: 'relative',
    backgroundColor: THEME.colors.surfaceSubtle,
  },
  mealImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  mealImageFallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  topBar: {
    position: 'absolute',
    top: 16,
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  topBtn: {
    width: THEME.hitTarget,
    height: THEME.hitTarget,
    borderRadius: THEME.radius.md,
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderWidth: 1,
    borderColor: 'rgba(10, 37, 51, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  contentContainer: {
    flex: 1,
    backgroundColor: THEME.colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    marginTop: -24,
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  kitchenLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 3,
    marginBottom: 6,
  },
  restaurantName: {
    fontFamily: THEME.font,
    fontSize: 13,
    color: THEME.colors.primaryDark,
    fontWeight: '700',
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 10,
  },
  mealName: {
    fontFamily: THEME.font,
    flex: 1,
    fontSize: 22,
    fontWeight: '800',
    color: THEME.colors.ink,
    lineHeight: 28,
    letterSpacing: -0.4,
  },
  mealPrice: {
    fontFamily: THEME.font,
    fontSize: 19,
    fontWeight: '800',
    color: THEME.colors.primaryDark,
    marginTop: 2,
    ...TABULAR_NUMS,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  metaInline: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: {
    fontFamily: THEME.font,
    fontSize: 13,
    fontWeight: '600',
    color: THEME.colors.inkMuted,
    ...TABULAR_NUMS,
  },
  metaSep: {
    fontFamily: THEME.font,
    fontSize: 13,
    color: THEME.colors.inkSubtle,
    fontWeight: '700',
  },
  divider: { height: 1, backgroundColor: THEME.colors.hairline, marginVertical: 20 },
  sectionTitle: {
    fontFamily: THEME.font,
    fontSize: 16,
    fontWeight: '700',
    color: THEME.colors.ink,
    marginBottom: 6,
  },
  descriptionText: {
    fontFamily: THEME.font,
    fontSize: 14.5,
    color: THEME.colors.inkSecondary,
    lineHeight: 22,
  },
  quantitySection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  quantitySub: {
    fontFamily: THEME.font,
    fontSize: 12.5,
    color: THEME.colors.inkMuted,
  },
  counterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.canvas,
    borderRadius: 16,
    padding: 4,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  counterBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: THEME.colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  counterBtnPlus: { backgroundColor: THEME.colors.primary },
  quantityDisplay: { width: 38, alignItems: 'center' },
  quantityText: {
    fontFamily: THEME.font,
    fontSize: 16,
    fontWeight: '800',
    color: THEME.colors.ink,
    ...TABULAR_NUMS,
  },
  footerContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: THEME.colors.surface,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.hairline,
  },
  basketBtn: {
    backgroundColor: THEME.colors.primary,
    height: 54,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  basketBtnText: {
    fontFamily: THEME.font,
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '700',
  },
  basketBtnPrice: {
    fontFamily: THEME.font,
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '800',
    ...TABULAR_NUMS,
  },
});
