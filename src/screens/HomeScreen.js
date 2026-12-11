import React, { useEffect, useState, useContext, useCallback } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  FlatList,
  Image,
  TextInput,
  TouchableOpacity,
  Text,
  ActivityIndicator,
  SafeAreaView,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useFocusEffect } from '../navigation/Navigator';

import ScaleButton from '../components/ScaleButton';
import AnimatedHeart from '../components/AnimatedHeart';
import ActiveOrderBanner from '../components/ActiveOrderBanner';
import AppIcon from '../components/AppIcon';

import { CartContext } from '../context/CartContext';
import { NotificationContext } from '../context/NotificationContext';
import {
  getMenu,
  getRestaurants,
  getHomeContent,
  getZones,
  isApprovedRestaurant,
} from '../api/client';

const SCREEN_PADDING = 20;

const COLORS = {
  primary: '#00B14F',
  dark: '#0A2533',
  background: '#F5F7FA',
  card: '#FFFFFF',
  text: '#1C1C1C',
  gray: '#97A1A7',
  lightGray: '#E8E8E8',
  danger: '#FF4D4D',
  star: '#FFC107',
  overlay: 'rgba(10, 37, 51, 0.88)',
};

const formatImageUrl = (url) => {
  if (!url || typeof url !== 'string') {
    return 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800';
  }
  return url;
};

export default function HomeScreen() {
  const navigation = useNavigation();
  const { addToCart } = useContext(CartContext);
  const { unreadCount = 0, refreshUnreadCount } = useContext(NotificationContext) || {};

  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [locationName, setLocationName] = useState('Select Delivery Zone');
  const [userZoneId, setUserZoneId] = useState(null);
  const [activeFilter, setActiveFilter] = useState('All');

  const [popularMeals, setPopularMeals] = useState([]);
  const [allRestaurants, setAllRestaurants] = useState([]);
  const [dynamicCategories, setDynamicCategories] = useState([]);
  const [dynamicPromos, setDynamicPromos] = useState([]);

  const syncLocationWithZones = useCallback(async () => {
    try {
      const [locRaw, activeZones] = await Promise.all([
        AsyncStorage.getItem('userLocation'),
        getZones(),
      ]);

      if (!Array.isArray(activeZones) || activeZones.length === 0) {
        setLocationName('No Active Zones');
        setUserZoneId(null);
        return;
      }

      if (locRaw) {
        const parsed = JSON.parse(locRaw);
        const validZone = activeZones.find((z) => String(z.id) === String(parsed.zone_id));
        if (validZone) {
          setLocationName(validZone.name);
          setUserZoneId(String(validZone.id));
          return;
        }
      }

      const fallbackFirst = activeZones[0];
      await AsyncStorage.setItem(
        'userLocation',
        JSON.stringify({
          address: fallbackFirst.name,
          zone_id: fallbackFirst.id,
          delivery_fee: fallbackFirst.delivery_fee,
        }),
      );
      setLocationName(fallbackFirst.name);
      setUserZoneId(String(fallbackFirst.id));
    } catch (e) {
      console.log('Error syncing zone:', e);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      syncLocationWithZones();
      if (refreshUnreadCount) refreshUnreadCount();
    }, [syncLocationWithZones, refreshUnreadCount]),
  );

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [mealsData, restaurantsData, contentData] = await Promise.all([
        getMenu(),
        getRestaurants(),
        getHomeContent(),
      ]);

      const approvedRestaurants = (restaurantsData || []).filter(isApprovedRestaurant);
      const approvedIds = new Set(approvedRestaurants.map((r) => String(r.id)));
      const restaurantNameById = new Map(
        approvedRestaurants.map((r) => [String(r.id), r.name || r.restaurant_name]),
      );

      if (contentData && contentData.success) {
        const cats = (contentData.categories || []).filter((c) => c && c.id && c.name);
        setDynamicCategories(
          cats.length > 0
            ? [
                {
                  id: 'all',
                  name: 'All',
                  icon: 'silverware-fork-knife',
                  color: '#E0F2F1',
                  icon_color: '#00695C',
                },
                ...cats,
              ]
            : [],
        );
        setDynamicPromos(
          (contentData.promotions || []).filter(
            (p) => !p.restaurant_id || approvedIds.has(String(p.restaurant_id)),
          ),
        );
      } else {
        setDynamicCategories([]);
        setDynamicPromos([]);
      }

      const formattedRestaurants = approvedRestaurants.map((r) => ({
        id: r.id,
        name: r.name || r.restaurant_name,
        image: formatImageUrl(r.cover_image || r.image || r.logo_url),
        logo: formatImageUrl(r.logo_url || r.logo || r.cover_image),
        slogan: r.slogan || '',
        location: r.location || r.address || '',
        rating: r.rating || 4.8,
        time: r.time || r.prep_time || '20-40 min',
        deliveryFee: r.deliveryFee || '',
        tags: Array.isArray(r.tags) ? r.tags : [],
        zone_id: r.zone_id ? String(r.zone_id) : null,
      }));

      const locals = userZoneId
        ? formattedRestaurants.filter((r) => r.zone_id === userZoneId)
        : [];
      const others = userZoneId
        ? formattedRestaurants.filter((r) => r.zone_id !== userZoneId)
        : formattedRestaurants;
      setAllRestaurants([...locals, ...others]);

      const formattedMeals = (mealsData || [])
        .filter((item) => approvedIds.has(String(item.restaurant_id || item.restaurantId)))
        .map((item) => {
          const resId = item.restaurant_id || item.restaurantId;
          return {
            menu_item_id: item.id || item.menu_item_id,
            name: item.name,
            price: item.price,
            category: item.category || 'General',
            image: formatImageUrl(item.image_url || item.image),
            rating: item.rating || 4.5,
            prep_time: item.prep_time || '20-30 min',
            description: item.description || '',
            restaurant_id: resId,
            restaurant_name: item.restaurant_name || restaurantNameById.get(String(resId)) || '',
            isAvailable: item.is_available !== false && item.is_available !== 0,
          };
        });

      setPopularMeals(formattedMeals);
    } catch (error) {
      console.error('Failed to load home data', error);
    } finally {
      setLoading(false);
    }
  }, [userZoneId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filterList = (list) => {
    if (!list) return [];
    if (!searchQuery && activeFilter === 'All') return list;

    const term = searchQuery.toLowerCase();
    const filterTerm = activeFilter.toLowerCase();

    return list.filter((item) => {
      const name = (item.name || '').toLowerCase();
      const cat = (item.category || '').toLowerCase();
      const resName = (item.restaurant_name || '').toLowerCase();
      const tags = item.tags ? item.tags.map((t) => (typeof t === 'string' ? t.toLowerCase() : '')) : [];

      const matchesSearch = !term || name.includes(term) || resName.includes(term) || cat.includes(term);
      const matchesCategory =
        activeFilter === 'All' ||
        cat.includes(filterTerm) ||
        tags.some((t) => t.includes(filterTerm) || filterTerm.includes(t));

      return matchesSearch && matchesCategory;
    });
  };

  const chunkMeals = (meals) => {
    const chunks = [];
    for (let i = 0; i < meals.length; i += 2) {
      chunks.push(meals.slice(i, i + 2));
    }
    return chunks;
  };

  const handleSeeAll = (section) => {
    navigation.navigate('SeeAll', {
      title: section === 'Meals' ? 'Popular Meals' : 'Approved Restaurants',
      data: section === 'Meals' ? popularMeals : allRestaurants,
      type: section,
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.deliverLabel}>Delivering to</Text>
          <ScaleButton
            style={styles.locRow}
            onPress={() => navigation.navigate('LocationPermission')}
          >
            <Text style={styles.locText} numberOfLines={1}>
              {locationName}
            </Text>
            <AppIcon name="chevron-down" size={18} color={COLORS.primary} />
          </ScaleButton>
        </View>

        <ScaleButton style={styles.bellBtn} onPress={() => navigation.navigate('Notifications')}>
          <AppIcon name="bell-ring-outline" size={22} color={COLORS.dark} />
          {unreadCount > 0 && (
            <View style={styles.bellBadge}>
              <Text style={styles.bellBadgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
            </View>
          )}
        </ScaleButton>
      </View>

      <View style={styles.searchWrapper}>
        <View style={styles.searchBar}>
          <AppIcon name="magnify" size={20} color={COLORS.gray} />
          <TextInput
            placeholder="Search approved kitchens, meals..."
            style={styles.input}
            placeholderTextColor={COLORS.gray}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <AppIcon name="close-circle" size={18} color={COLORS.gray} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 100 }} showsVerticalScrollIndicator={false}>
        <ActiveOrderBanner />

        {dynamicPromos.length > 0 && (
          <View style={{ marginBottom: 22 }}>
            <FlatList
              data={dynamicPromos}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: SCREEN_PADDING }}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <ScaleButton
                  style={[styles.promoBanner, { backgroundColor: item.color || COLORS.primary }]}
                  onPress={() => {
                    if (item.restaurant_id) {
                      navigation.navigate('RestaurantMenuScreen', {
                        restaurantId: item.restaurant_id,
                        restaurantName: item.restaurant?.restaurant_name,
                      });
                    }
                  }}
                >
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <View style={styles.promoTag}>
                      <Text style={styles.promoTagText}>PROMO</Text>
                    </View>
                    <Text style={styles.promoTitle}>{item.title}</Text>
                    {item.subtitle && <Text style={styles.promoDesc}>{item.subtitle}</Text>}
                  </View>
                  <Image source={{ uri: formatImageUrl(item.image_url) }} style={styles.promoImg} />
                </ScaleButton>
              )}
            />
          </View>
        )}

        {dynamicCategories.length > 0 && (
          <View style={{ marginBottom: 22 }}>
            <FlatList
              data={dynamicCategories}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: SCREEN_PADDING }}
              keyExtractor={(item) => item.id.toString()}
              renderItem={({ item }) => {
                const isSelected = activeFilter === item.name;
                return (
                  <ScaleButton style={styles.catItem} onPress={() => setActiveFilter(item.name)}>
                    <View
                      style={[
                        styles.catCircle,
                        { backgroundColor: isSelected ? COLORS.primary : item.color || '#FFFFFF' },
                      ]}
                    >
                      <AppIcon
                        name={item.icon || 'food'}
                        size={22}
                        color={isSelected ? '#FFFFFF' : item.icon_color || COLORS.dark}
                      />
                    </View>
                    <Text style={[styles.catText, isSelected && styles.catTextActive]}>
                      {item.name}
                    </Text>
                  </ScaleButton>
                );
              }}
            />
          </View>
        )}

        <View style={{ marginBottom: 24 }}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Popular Near You</Text>
            <ScaleButton onPress={() => handleSeeAll('Meals')}>
              <Text style={styles.seeAllText}>See All</Text>
            </ScaleButton>
          </View>

          {loading ? (
            <ActivityIndicator color={COLORS.primary} />
          ) : (
            <FlatList
              data={chunkMeals(filterList(popularMeals))}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: SCREEN_PADDING }}
              keyExtractor={(_, index) => index.toString()}
              ListEmptyComponent={
                <View style={styles.emptyCard}>
                  <Text style={{ color: COLORS.gray }}>No meals available.</Text>
                </View>
              }
              renderItem={({ item: columnMeals }) => (
                <View style={{ marginRight: 14 }}>
                  {columnMeals.map((meal, mealIndex) => (
                    <ScaleButton
                      key={meal.menu_item_id}
                      onPress={() => navigation.navigate('MealDetails', { meal })}
                      style={[styles.mealCardWrapper, mealIndex === 0 && { marginBottom: 14 }]}
                    >
                      <View style={styles.cineMealCard}>
                        <Image source={{ uri: meal.image }} style={styles.mealBgImg} />
                        <View style={styles.cineHeartIcon}>
                          <AnimatedHeart item={meal} />
                        </View>
                        <View style={styles.cineMealOverlay}>
                          <Text style={styles.cineMealTitle} numberOfLines={1}>
                            {meal.name}
                          </Text>
                          <Text style={styles.cineMealRestaurant} numberOfLines={1}>
                            {meal.restaurant_name}
                          </Text>
                          <View style={styles.cineMealMeta}>
                            <View>
                              <Text style={styles.cineMealPrice}>
                                {Number(meal.price).toLocaleString()} XAF
                              </Text>
                              <View style={styles.cineRatingBox}>
                                <AppIcon name="star" size={12} color={COLORS.star} filled />
                                <Text style={styles.cineRatingText}>{meal.rating}</Text>
                              </View>
                            </View>
                            <TouchableOpacity
                              style={[
                                styles.cineAddBtn,
                                !meal.isAvailable && { backgroundColor: COLORS.gray },
                              ]}
                              disabled={!meal.isAvailable}
                              onPress={(e) => {
                                if (e && typeof e.stopPropagation === 'function') {
                                  e.stopPropagation();
                                }
                                addToCart(meal);
                              }}
                              activeOpacity={0.8}
                            >
                              <AppIcon name="plus" size={18} color="#FFFFFF" />
                            </TouchableOpacity>
                          </View>
                        </View>
                      </View>
                    </ScaleButton>
                  ))}
                </View>
              )}
            />
          )}
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Approved Restaurants</Text>
            <ScaleButton onPress={() => handleSeeAll('Restaurants')}>
              <Text style={styles.seeAllText}>See All</Text>
            </ScaleButton>
          </View>

          {loading ? (
            <ActivityIndicator color={COLORS.primary} style={{ marginTop: 20 }} />
          ) : (
            <View style={{ paddingHorizontal: SCREEN_PADDING }}>
              {filterList(allRestaurants).length > 0 ? (
                filterList(allRestaurants).map((item) => (
                  <View key={item.id} style={{ marginBottom: 20 }}>
                    <ScaleButton
                      onPress={() =>
                        navigation.navigate('RestaurantMenuScreen', { restaurantId: item.id })
                      }
                      style={styles.bigResCardWrapper}
                    >
                      <View style={styles.cineResCard}>
                        <Image source={{ uri: item.image }} style={styles.mealBgImg} />
                        <View style={styles.cineTopBadge}>
                          <Text style={styles.cineTopBadgeText}>
                            {userZoneId && item.zone_id && String(item.zone_id) !== String(userZoneId)
                              ? `Far Away • ${item.time}`
                              : item.time}
                          </Text>
                        </View>
                        <View style={styles.cineResOverlay}>
                          <View style={styles.cineResHeaderContainer}>
                            <Image source={{ uri: item.logo }} style={styles.cineResLogo} />
                            <View style={{ flex: 1 }}>
                              <View style={styles.cineResHeaderRow}>
                                <Text style={styles.cineResName} numberOfLines={1}>
                                  {item.name}
                                </Text>
                                <AppIcon name="check-decagram" size={18} color={COLORS.primary} />
                              </View>
                              <Text style={styles.cineResSlogan} numberOfLines={1}>
                                {item.slogan ? item.slogan : (item.tags || []).join(' • ')}
                              </Text>
                            </View>
                          </View>

                          <View style={styles.cineResMetaRow}>
                            <View style={styles.cineMetaItem}>
                              <AppIcon name="star" size={14} color={COLORS.star} filled />
                              <Text style={styles.cineMetaText}>{item.rating}</Text>
                            </View>
                            {item.location ? (
                              <>
                                <View style={styles.cineMetaDot} />
                                <View style={styles.cineMetaItem}>
                                  <AppIcon name="map-marker-outline" size={14} color={COLORS.lightGray} />
                                  <Text style={styles.cineMetaText} numberOfLines={1}>
                                    {item.location}
                                  </Text>
                                </View>
                              </>
                            ) : null}
                            {item.deliveryFee ? (
                              <>
                                <View style={styles.cineMetaDot} />
                                <View style={styles.cineMetaItem}>
                                  <AppIcon name="bike" size={14} color={COLORS.primary} />
                                  <Text style={[styles.cineMetaText, { color: COLORS.primary }]}>
                                    {item.deliveryFee}
                                  </Text>
                                </View>
                              </>
                            ) : null}
                          </View>
                        </View>
                      </View>
                    </ScaleButton>
                  </View>
                ))
              ) : (
                <View style={styles.emptyState}>
                  <AppIcon name="store-off" size={38} color={COLORS.lightGray} />
                  <Text style={{ color: COLORS.gray, marginTop: 10 }}>
                    No approved restaurants found.
                  </Text>
                </View>
              )}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: 12,
    paddingBottom: 8,
  },
  deliverLabel: { fontSize: 12, color: COLORS.gray, fontWeight: '600', marginBottom: 2 },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  locText: { fontSize: 15, fontWeight: '800', color: COLORS.dark, maxWidth: 260 },
  bellBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  bellBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: COLORS.danger,
    width: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  bellBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: 'bold' },
  searchWrapper: { paddingHorizontal: SCREEN_PADDING, marginTop: 8, marginBottom: 14 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
  },
  input: { flex: 1, marginLeft: 10, fontSize: 15, color: COLORS.dark },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: SCREEN_PADDING,
    marginBottom: 12,
    alignItems: 'center',
  },
  sectionTitle: { fontSize: 19, fontWeight: '800', color: COLORS.dark },
  seeAllText: { fontSize: 14, fontWeight: '700', color: COLORS.primary },
  emptyState: {
    padding: 36,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
  },
  emptyCard: { padding: 20, alignItems: 'center' },
  promoBanner: {
    width: 300,
    marginRight: 14,
    borderRadius: 20,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    height: 132,
  },
  promoTag: {
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 5,
    marginBottom: 6,
  },
  promoTagText: { color: '#FFFFFF', fontSize: 10, fontWeight: 'bold' },
  promoTitle: { fontSize: 18, fontWeight: '900', color: '#FFFFFF', lineHeight: 22 },
  promoDesc: { color: '#F1F5F9', marginTop: 4, fontSize: 12 },
  promoImg: { width: 78, height: 78, borderRadius: 12, resizeMode: 'cover' },
  catItem: { alignItems: 'center', marginRight: 18 },
  catCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  catText: { fontSize: 12, color: COLORS.gray, fontWeight: '600' },
  catTextActive: { color: COLORS.dark, fontWeight: '800' },
  mealCardWrapper: { width: 175 },
  cineMealCard: {
    width: '100%',
    height: 225,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: COLORS.lightGray,
    position: 'relative',
  },
  mealBgImg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%', resizeMode: 'cover' },
  cineHeartIcon: { position: 'absolute', top: 10, right: 10, zIndex: 10 },
  cineMealOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: COLORS.overlay,
    padding: 12,
  },
  cineMealTitle: { fontSize: 14, fontWeight: '800', color: '#FFFFFF', marginBottom: 2 },
  cineMealRestaurant: { fontSize: 11, color: COLORS.lightGray, fontWeight: '600', marginBottom: 8 },
  cineMealMeta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  cineMealPrice: { fontSize: 13, fontWeight: '900', color: COLORS.primary },
  cineRatingBox: { flexDirection: 'row', alignItems: 'center', marginTop: 3 },
  cineRatingText: { fontSize: 11, fontWeight: 'bold', marginLeft: 3, color: '#FFFFFF' },
  cineAddBtn: {
    backgroundColor: COLORS.primary,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigResCardWrapper: { borderRadius: 20 },
  cineResCard: {
    width: '100%',
    height: 245,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: COLORS.dark,
    position: 'relative',
  },
  cineTopBadge: {
    position: 'absolute',
    top: 14,
    left: 14,
    backgroundColor: 'rgba(0,0,0,0.65)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    zIndex: 5,
  },
  cineTopBadgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  cineResOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: COLORS.overlay,
    padding: 16,
  },
  cineResHeaderContainer: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  cineResLogo: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    marginRight: 12,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  cineResHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 },
  cineResName: { fontSize: 19, fontWeight: '900', color: '#FFFFFF', flex: 1, marginRight: 8 },
  cineResSlogan: { color: '#CBD5E1', fontSize: 12, fontWeight: '500' },
  cineResMetaRow: { flexDirection: 'row', alignItems: 'center' },
  cineMetaItem: { flexDirection: 'row', alignItems: 'center', maxWidth: '42%' },
  cineMetaText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700', marginLeft: 5 },
  cineMetaDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: COLORS.gray, marginHorizontal: 10 },
  section: { marginTop: 6, paddingBottom: 20 },
});
