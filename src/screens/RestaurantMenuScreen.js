import React, { useEffect, useState, useContext } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  FlatList,
  Image,
  TouchableOpacity,
  Text,
  ActivityIndicator,
} from 'react-native';
import { useNavigation, useRoute } from '../navigation/Navigator';
import { CartContext } from '../context/CartContext';
import { FeedbackContext } from '../context/FeedbackContext';
import { getMenu, getRestaurants, isApprovedRestaurant } from '../api/client';
import ScaleButton from '../components/ScaleButton';
import GradientBox from '../components/GradientBox';
import AppIcon from '../components/AppIcon';

const COLORS = {
  primary: '#00B14F',
  dark: '#0A2533',
  background: '#F5F7FA',
  card: '#FFFFFF',
  gray: '#97A1A7',
  star: '#FFC107',
  red: '#FF4D4D',
  green: '#4CAF50',
};

export default function RestaurantMenuScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { addToCart, cartItems } = useContext(CartContext);
  const feedback = useContext(FeedbackContext);

  const { restaurantId } = route.params || {};

  const [loading, setLoading] = useState(true);
  const [restaurant, setRestaurant] = useState(null);
  const [fullMenu, setFullMenu] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [activeCat, setActiveCat] = useState('All');
  const [dynamicCategories, setDynamicCategories] = useState(['All']);

  useEffect(() => {
    const loadRestaurantData = async () => {
      if (!restaurantId) {
        feedback?.showAlert?.('Error', 'Could not load restaurant details.');
        navigation.goBack();
        return;
      }

      try {
        setLoading(true);
        const [allRestaurants, allMenu] = await Promise.all([getRestaurants(), getMenu()]);
        const targetRes = allRestaurants.find(
          (r) => String(r.id) === String(restaurantId) && isApprovedRestaurant(r),
        );

        if (!targetRes) {
          feedback?.showAlert?.('Unavailable', 'This restaurant is not currently approved or active.');
          navigation.goBack();
          return;
        }

        setRestaurant({
          id: targetRes.id,
          name: targetRes.name || targetRes.restaurant_name || 'Vendor',
          image: targetRes.cover_image || targetRes.image,
          logo: targetRes.logo_url || targetRes.logo,
          slogan: targetRes.slogan || '',
          description: targetRes.description || '',
          location: targetRes.location || targetRes.address || 'Bamenda',
          rating: targetRes.rating || 4.8,
          time: targetRes.prep_time || targetRes.time || '20-40 min',
          isOpen: targetRes.is_open !== false,
        });

        const restaurantMenu = (allMenu || [])
          .filter((item) => String(item.restaurant_id || item.restaurantId) === String(restaurantId))
          .map((item) => ({
            menu_item_id: item.id || item.menu_item_id,
            id: item.id || item.menu_item_id,
            restaurant_id: restaurantId,
            restaurant_name: targetRes.name || targetRes.restaurant_name,
            name: item.name,
            description: item.description || 'Freshly prepared local dish',
            price: item.price,
            image: item.image_url || item.image,
            category: item.category || 'General',
            rating: item.rating || 4.5,
            prep_time: item.prep_time || '20-30 min',
            isAvailable:
              item.is_available !== false &&
              item.is_available !== 0 &&
              item.isAvailable !== false,
          }));

        setFullMenu(restaurantMenu);
        setMenuItems(restaurantMenu);
        const cats = Array.from(new Set(restaurantMenu.map((m) => m.category || 'General')));
        setDynamicCategories(['All', ...cats]);
      } finally {
        setLoading(false);
      }
    };

    loadRestaurantData();
  }, [restaurantId]);

  useEffect(() => {
    if (activeCat === 'All') {
      setMenuItems(fullMenu);
    } else {
      setMenuItems(fullMenu.filter((item) => (item.category || 'General') === activeCat));
    }
  }, [activeCat, fullMenu]);

  const cartTotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  if (loading || !restaurant) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 110 }}>
        <View style={styles.heroContainer}>
          <Image source={{ uri: restaurant.image }} style={styles.heroImage} />
          <GradientBox
            colors={['rgba(0,0,0,0.2)', 'rgba(0,0,0,0.88)']}
            style={styles.gradientOverlay}
          />

          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <AppIcon name="arrow-left" size={22} color="#FFFFFF" />
          </TouchableOpacity>

          <View style={styles.heroContent}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
              <Image source={{ uri: restaurant.logo }} style={styles.heroLogo} />
              <View style={{ flex: 1 }}>
                <Text style={styles.resName}>{restaurant.name}</Text>
                {restaurant.slogan ? <Text style={styles.resSlogan}>{restaurant.slogan}</Text> : null}
              </View>
            </View>

            <View style={styles.addressRow}>
              <AppIcon name="map-marker" size={14} color={COLORS.primary} />
              <Text style={styles.addressText} numberOfLines={1}>
                {' '}
                {restaurant.location}
              </Text>
            </View>

            <View style={styles.resMetaRow}>
              <View
                style={[
                  styles.badge,
                  { backgroundColor: restaurant.isOpen ? COLORS.green : COLORS.red },
                ]}
              >
                <Text style={styles.badgeText}>{restaurant.isOpen ? 'OPEN' : 'CLOSED'}</Text>
              </View>
              <View style={styles.badge}>
                <AppIcon name="star" size={12} color={COLORS.star} filled />
                <Text style={styles.badgeText}> {restaurant.rating}</Text>
              </View>
              <View style={styles.badge}>
                <AppIcon name="clock-outline" size={12} color="#FFFFFF" />
                <Text style={styles.badgeText}> {restaurant.time}</Text>
              </View>
            </View>
          </View>
        </View>

        {restaurant.description ? (
          <View style={{ paddingHorizontal: 20, paddingTop: 16 }}>
            <Text style={{ color: '#64748B', fontSize: 13, lineHeight: 20 }}>
              {restaurant.description}
            </Text>
          </View>
        ) : null}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.catScroll}
        >
          {dynamicCategories.map((cat) => (
            <TouchableOpacity
              key={cat}
              style={[styles.catPill, activeCat === cat && styles.catPillActive]}
              onPress={() => setActiveCat(cat)}
            >
              <Text style={[styles.catText, activeCat === cat && styles.catTextActive]}>
                {cat}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={styles.menuContainer}>
          <Text style={styles.sectionTitle}>Menu ({menuItems.length})</Text>

          {menuItems.length > 0 ? (
            <FlatList
              data={menuItems}
              scrollEnabled={false}
              keyExtractor={(item) => item.id.toString()}
              renderItem={({ item }) => (
                <ScaleButton
                  style={[styles.menuCard, !item.isAvailable && { opacity: 0.6 }]}
                  onPress={() => item.isAvailable && navigation.navigate('MealDetails', { meal: item })}
                >
                  <View style={styles.menuInfo}>
                    <Text style={styles.menuTitle}>{item.name}</Text>
                    <Text style={styles.menuDesc} numberOfLines={2}>
                      {item.description}
                    </Text>
                    <Text style={styles.menuPrice}>{Number(item.price).toLocaleString()} XAF</Text>
                    {!item.isAvailable && (
                      <View style={styles.soldOutBadge}>
                        <Text style={styles.soldOutText}>SOLD OUT</Text>
                      </View>
                    )}
                  </View>

                  <View style={styles.menuImageContainer}>
                    <Image source={{ uri: item.image }} style={styles.menuImage} />
                    {item.isAvailable && (
                      <TouchableOpacity
                        style={styles.addBtn}
                        onPress={(e) => {
                          if (e && typeof e.stopPropagation === 'function') {
                            e.stopPropagation();
                          }
                          addToCart(item);
                        }}
                      >
                        <AppIcon name="plus" size={18} color="#FFFFFF" />
                      </TouchableOpacity>
                    )}
                  </View>
                </ScaleButton>
              )}
            />
          ) : (
            <View style={styles.emptyState}>
              <AppIcon name="food-off" size={38} color={COLORS.gray} />
              <Text style={{ color: COLORS.gray, marginTop: 10 }}>No items in this category.</Text>
            </View>
          )}
        </View>
      </ScrollView>

      {cartCount > 0 && (
        <View style={styles.floatingContainer}>
          <ScaleButton
            style={styles.viewCartBtn}
            onPress={() => navigation.navigate('Cart')}
          >
            <View style={styles.cartCountCircle}>
              <Text style={styles.cartCountText}>{cartCount}</Text>
            </View>
            <Text style={styles.viewCartText}>View Basket</Text>
            <Text style={styles.cartTotalText}>{cartTotal.toLocaleString()} XAF</Text>
          </ScaleButton>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.background },
  heroContainer: { height: 290, width: '100%', position: 'relative' },
  heroImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  gradientOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    opacity: 0.72,
  },
  backBtn: {
    position: 'absolute',
    top: 18,
    left: 18,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  heroContent: { position: 'absolute', bottom: 18, left: 20, right: 20 },
  heroLogo: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#FFFFFF',
    marginRight: 14,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.8)',
  },
  resName: { fontSize: 24, fontWeight: '900', color: '#FFFFFF' },
  resSlogan: { fontSize: 13, color: '#E2E8F0', fontWeight: '500', marginTop: 2 },
  addressRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, marginTop: 4 },
  addressText: { color: '#F8FAFC', fontSize: 12, fontWeight: '600', marginLeft: 4 },
  resMetaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.24)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    marginRight: 8,
  },
  badgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: 'bold' },
  catScroll: { paddingHorizontal: 20, paddingBottom: 10, marginTop: 16 },
  catPill: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    marginRight: 10,
    borderWidth: 1,
    borderColor: '#EEEEEE',
  },
  catPillActive: { backgroundColor: COLORS.dark, borderColor: COLORS.dark },
  catText: { color: COLORS.gray, fontWeight: '600', fontSize: 13 },
  catTextActive: { color: '#FFFFFF', fontWeight: 'bold' },
  menuContainer: { flex: 1, paddingHorizontal: 20, paddingTop: 12 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: COLORS.dark, marginBottom: 14 },
  menuCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 12,
    marginBottom: 14,
  },
  menuInfo: { flex: 1, justifyContent: 'center', paddingRight: 10 },
  menuTitle: { fontSize: 16, fontWeight: '800', color: COLORS.dark, marginBottom: 4 },
  menuDesc: { fontSize: 12, color: COLORS.gray, marginBottom: 8, lineHeight: 17 },
  menuPrice: { fontSize: 15, fontWeight: '900', color: COLORS.primary },
  soldOutBadge: {
    marginTop: 5,
    backgroundColor: '#FFEBEE',
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  soldOutText: { color: COLORS.red, fontSize: 10, fontWeight: '900' },
  menuImageContainer: { width: 92, height: 92, position: 'relative' },
  menuImage: { width: '100%', height: '100%', borderRadius: 12, resizeMode: 'cover', backgroundColor: '#EEEEEE' },
  addBtn: {
    position: 'absolute',
    bottom: -6,
    right: -6,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyState: { alignItems: 'center', marginTop: 40 },
  floatingContainer: { position: 'absolute', bottom: 24, left: 20, right: 20 },
  viewCartBtn: {
    backgroundColor: COLORS.primary,
    height: 54,
    borderRadius: 27,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
  },
  cartCountCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(0,0,0,0.18)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cartCountText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 12 },
  viewCartText: { color: '#FFFFFF', fontSize: 16, fontWeight: 'bold' },
  cartTotalText: { color: '#FFFFFF', fontSize: 15, fontWeight: 'bold' },
});
