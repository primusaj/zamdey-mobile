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
import { ZamdeyBadge } from '../components/ZamdeyLogo';

import { CartContext } from '../context/CartContext';
import { NotificationContext } from '../context/NotificationContext';
import { JAKARTA_FONT } from '../constants/typography';
import {
  getMenu,
  getRestaurants,
  getHomeContent,
  getZones,
  isApprovedRestaurant,
  normalizeMediaUrl,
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

const DEFAULT_FOOD_IMG =
  'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800';

const formatImageUrl = (url) => normalizeMediaUrl(url, DEFAULT_FOOD_IMG);

const CATEGORY_SYNONYMS = {
  traditional: ['traditional', 'local', 'ndole', 'ndolé', 'achu', 'eru', 'kati', 'groundnut', 'plantain', 'fufu'],
  local: ['local', 'traditional', 'ndole', 'ndolé', 'achu', 'eru', 'kati', 'plantain', 'fufu'],
  grill: ['grill', 'grilled', 'grills', 'bbq', 'brochette', 'brochettes', 'suya', 'roasted', 'charcoal', 'fish'],
  grills: ['grill', 'grilled', 'grills', 'bbq', 'brochette', 'brochettes', 'suya', 'roasted', 'charcoal', 'fish'],
  bbq: ['bbq', 'grill', 'grilled', 'grills', 'brochette', 'brochettes', 'suya', 'roasted'],
  fast: ['fast', 'burger', 'fries', 'fried', 'shawarma', 'combo', 'combos', 'crispy'],
  rice: ['rice', 'jollof', 'fried'],
  drinks: ['drink', 'drinks', 'juice', 'folere', 'cooler', 'beverage'],
};

const matchesCategoryToken = (filterName, haystackText, tagsList) => {
  const filterNorm = String(filterName || '').toLowerCase().trim();
  if (!filterNorm || filterNorm === 'all') return true;
  if (haystackText.includes(filterNorm)) return true;
  if (tagsList.some((t) => t && (t.includes(filterNorm) || filterNorm.includes(t)))) {
    return true;
  }

  const tokens = filterNorm
    .split(/[\s&/,+-]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && t !== 'and' && t !== 'the');

  for (const tok of tokens) {
    if (haystackText.includes(tok)) return true;
    if (tagsList.some((t) => t.includes(tok))) return true;
    const syns = CATEGORY_SYNONYMS[tok];
    if (syns && syns.some((s) => haystackText.includes(s) || tagsList.some((t) => t.includes(s)))) {
      return true;
    }
  }
  return false;
};

const isLightHex = (hex) => {
  if (!hex || typeof hex !== 'string') return false;
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 165;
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
      const [mealsData, restaurantsData, contentData, activeZones] = await Promise.all([
        getMenu(),
        getRestaurants(),
        getHomeContent(),
        getZones(),
      ]);

      const zoneById = new Map((activeZones || []).map((z) => [String(z.id), z]));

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

      const formattedRestaurants = approvedRestaurants.map((r) => {
        const z = r.zone_id ? zoneById.get(String(r.zone_id)) : null;
        const computedFee = r.deliveryFee
          ? r.deliveryFee
          : z
            ? z.delivery_fee === 0
              ? 'Free'
              : `${Number(z.delivery_fee).toLocaleString()} XAF`
            : '';
        return {
          id: r.id,
          name: r.name || r.restaurant_name,
          image: formatImageUrl(r.cover_image || r.image || r.logo_url),
          logo: formatImageUrl(r.logo_url || r.logo || r.cover_image),
          slogan: r.slogan || '',
          location: r.location || r.address || z?.name || '',
          rating: r.rating || 4.8,
          time: r.time || r.prep_time || '20-40 min',
          deliveryFee: computedFee,
          tags: Array.isArray(r.tags) ? r.tags : [],
          zone_id: r.zone_id ? String(r.zone_id) : null,
        };
      });

      const locals = userZoneId
        ? formattedRestaurants.filter((r) => r.zone_id === userZoneId)
        : [];
      const others = userZoneId
        ? formattedRestaurants.filter((r) => r.zone_id !== userZoneId)
        : formattedRestaurants;
      setAllRestaurants([...locals, ...others]);

      const restaurantById = new Map(
        approvedRestaurants.map((r) => [String(r.id), r]),
      );

      const formattedMeals = (mealsData || [])
        .filter((item) => approvedIds.has(String(item.restaurant_id || item.restaurantId)))
        .map((item) => {
          const resId = item.restaurant_id || item.restaurantId;
          const res = restaurantById.get(String(resId));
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
            restaurant_name:
              item.restaurant_name ||
              res?.name ||
              res?.restaurant_name ||
              restaurantNameById.get(String(resId)) ||
              '',
            restaurant_phone:
              res?.phone || res?.restaurant_phone || res?.contact_phone || res?.phone_number || '',
            restaurant_location: res?.location || res?.address || '',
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

    const term = searchQuery.trim().toLowerCase();

    return list.filter((item) => {
      const name = (item.name || '').toLowerCase();
      const cat = (item.category || '').toLowerCase();
      const desc = (item.description || '').toLowerCase();
      const resName = (item.restaurant_name || '').toLowerCase();
      const tags = Array.isArray(item.tags)
        ? item.tags.map((t) => (typeof t === 'string' ? t.toLowerCase() : '')).filter(Boolean)
        : [];

      const matchesSearch =
        !term ||
        name.includes(term) ||
        resName.includes(term) ||
        cat.includes(term) ||
        desc.includes(term);

      const categoryHaystack = `${cat} ${name} ${desc}`.trim();
      const matchesCategory = matchesCategoryToken(activeFilter, categoryHaystack, tags);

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
        <View style={styles.headerLeft}>
          <ZamdeyBadge size={38} />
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
          <View style={styles.promoSection}>
            <FlatList
              data={dynamicPromos}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: SCREEN_PADDING }}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => {
                const bg = item.color || COLORS.dark;
                const lightSurface = isLightHex(bg);
                const titleColor = lightSurface ? COLORS.dark : '#FFFFFF';
                const kickerColor = lightSurface
                  ? 'rgba(10, 37, 51, 0.72)'
                  : 'rgba(255, 255, 255, 0.85)';
                const subColor = lightSurface
                  ? 'rgba(10, 37, 51, 0.82)'
                  : 'rgba(255, 255, 255, 0.88)';
                const ctaBg = lightSurface ? COLORS.dark : '#FFFFFF';
                const ctaText = lightSurface ? '#FFFFFF' : COLORS.dark;

                return (
                  <ScaleButton
                    style={[styles.promoCard, { backgroundColor: bg }]}
                    onPress={() => {
                      if (item.restaurant_id) {
                        navigation.navigate('RestaurantMenuScreen', {
                          restaurantId: item.restaurant_id,
                          restaurantName: item.restaurant?.restaurant_name,
                        });
                      }
                    }}
                  >
                    <View
                      style={[
                        styles.promoOrbOuter,
                        {
                          backgroundColor: lightSurface
                            ? 'rgba(10, 37, 51, 0.06)'
                            : 'rgba(255, 255, 255, 0.10)',
                        },
                      ]}
                    />
                    <View
                      style={[
                        styles.promoOrbInner,
                        {
                          backgroundColor: lightSurface
                            ? 'rgba(10, 37, 51, 0.08)'
                            : 'rgba(255, 255, 255, 0.12)',
                        },
                      ]}
                    />

                    <View style={styles.promoInnerRow}>
                      <View style={styles.promoLeftCol}>
                        <View>
                          <Text style={[styles.promoKicker, { color: kickerColor }]} numberOfLines={1}>
                            {item.restaurant?.restaurant_name
                              ? `${item.restaurant.restaurant_name} · Special`
                              : 'Featured Offer'}
                          </Text>
                          <Text style={[styles.promoTitle, { color: titleColor }]} numberOfLines={2}>
                            {item.title}
                          </Text>
                          {item.subtitle ? (
                            <Text style={[styles.promoDesc, { color: subColor }]} numberOfLines={2}>
                              {item.subtitle}
                            </Text>
                          ) : null}
                        </View>

                        <View style={[styles.promoCtaBtn, { backgroundColor: ctaBg }]}>
                          <Text style={[styles.promoCtaText, { color: ctaText }]}>Order now</Text>
                          <AppIcon name="arrow-right" size={13} color={ctaText} />
                        </View>
                      </View>

                      <View
                        style={[
                          styles.promoMediaFrame,
                          {
                            borderColor: lightSurface
                              ? 'rgba(10, 37, 51, 0.14)'
                              : 'rgba(255, 255, 255, 0.34)',
                          },
                        ]}
                      >
                        <Image
                          source={{ uri: formatImageUrl(item.image_url) }}
                          style={styles.promoMediaImg}
                        />
                      </View>
                    </View>
                  </ScaleButton>
                );
              }}
            />
          </View>
        )}

        {dynamicCategories.length > 0 && (
          <View style={styles.categorySection}>
            <FlatList
              data={dynamicCategories}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.catScroll}
              keyExtractor={(item) => item.id.toString()}
              renderItem={({ item }) => {
                const isSelected = activeFilter === item.name;
                return (
                  <ScaleButton
                    style={[styles.catTile, isSelected && styles.catTileActive]}
                    onPress={() => setActiveFilter(item.name)}
                  >
                    <View
                      style={[
                        styles.catIconTile,
                        {
                          backgroundColor: isSelected
                            ? COLORS.primary
                            : item.color || '#F1F5F9',
                        },
                      ]}
                    >
                      <AppIcon
                        name={item.icon || 'food'}
                        size={17}
                        color={isSelected ? '#FFFFFF' : item.icon_color || COLORS.dark}
                      />
                    </View>
                    <Text
                      style={[styles.catLabel, isSelected && styles.catLabelActive]}
                      numberOfLines={1}
                    >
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
    gap: 10,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  deliverLabel: { fontSize: 12, color: COLORS.gray, fontWeight: '600', marginBottom: 2 },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  locText: { fontSize: 15, fontWeight: '800', color: COLORS.dark, maxWidth: 230 },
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
  promoSection: { marginBottom: 18 },
  promoCard: {
    width: 312,
    height: 158,
    marginRight: 14,
    borderRadius: 22,
    overflow: 'hidden',
    position: 'relative',
  },
  promoOrbOuter: {
    position: 'absolute',
    right: -28,
    top: -32,
    width: 170,
    height: 170,
    borderRadius: 85,
  },
  promoOrbInner: {
    position: 'absolute',
    right: -12,
    bottom: -44,
    width: 132,
    height: 132,
    borderRadius: 66,
  },
  promoInnerRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 18,
    gap: 14,
  },
  promoLeftCol: {
    flex: 1,
    height: '100%',
    justifyContent: 'space-between',
  },
  promoKicker: {
    fontFamily: JAKARTA_FONT,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  promoTitle: {
    fontFamily: JAKARTA_FONT,
    fontSize: 17.5,
    fontWeight: '800',
    lineHeight: 21.5,
    marginTop: 4,
    letterSpacing: -0.2,
  },
  promoDesc: {
    fontFamily: JAKARTA_FONT,
    marginTop: 4,
    fontSize: 11.5,
    lineHeight: 15.5,
    fontWeight: '500',
  },
  promoCtaBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6.5,
    borderRadius: 10,
  },
  promoCtaText: {
    fontFamily: JAKARTA_FONT,
    fontSize: 12,
    fontWeight: '800',
  },
  promoMediaFrame: {
    width: 98,
    height: 98,
    borderRadius: 22,
    overflow: 'hidden',
    borderWidth: 2.5,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  promoMediaImg: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  categorySection: { marginBottom: 22 },
  catScroll: {
    paddingHorizontal: SCREEN_PADDING,
    gap: 10,
  },
  catTile: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 8,
    paddingLeft: 8,
    paddingRight: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    minHeight: 48,
    gap: 9,
  },
  catTileActive: {
    backgroundColor: COLORS.dark,
    borderColor: COLORS.dark,
  },
  catIconTile: {
    width: 32,
    height: 32,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.dark,
  },
  catLabelActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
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
