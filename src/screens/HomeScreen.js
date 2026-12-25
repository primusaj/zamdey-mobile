import React, { useEffect, useState, useContext, useCallback, useRef } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  FlatList,
  TextInput,
  TouchableOpacity,
  Text,
  ActivityIndicator,
  RefreshControl,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useFocusEffect } from '../navigation/Navigator';

import ScaleButton from '../components/ScaleButton';
import AnimatedHeart from '../components/AnimatedHeart';
import ActiveOrderBanner from '../components/ActiveOrderBanner';
import AppIcon from '../components/AppIcon';
import RemoteImage from '../components/RemoteImage';
import { ZamdeyBadge } from '../components/ZamdeyLogo';
import { KeyboardSafeView, dismissKeyboard } from '../components/KeyboardUX';

import { CartContext } from '../context/CartContext';
import { NotificationContext } from '../context/NotificationContext';
import { THEME, TABULAR_NUMS, CARD_SHADOW, IS_NATIVE_MOBILE, rf, rlh } from '../constants/theme';
import {
  getMenu,
  getRestaurants,
  getHomeContent,
  getZones,
  getLastApiError,
  isApprovedRestaurant,
  normalizeMediaUrl,
  pickMediaUrl,
} from '../api/client';
import { mixMealsAcrossVendors } from '../utils/mealMix';

const SCREEN_PADDING = 20;

const formatImageUrl = (url) => normalizeMediaUrl(url, null);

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

const PLACEHOLDER_PROMOS = [
  {
    id: 'placeholder-promo-1',
    isPlaceholder: true,
    kicker: 'Zamdey Specials',
    title: 'Fresh deals coming soon',
    subtitle: 'Local kitchen offers appear here when launched.',
    targetSection: 'Restaurants',
    color: THEME.colors.ink,
    icon: 'tag',
  },
  {
    id: 'placeholder-promo-2',
    isPlaceholder: true,
    kicker: 'Fast Local Delivery',
    title: 'Pay smoothly with MTN MoMo',
    subtitle: 'Verified kitchens across Bamenda & Bambilli.',
    targetSection: 'Meals',
    color: THEME.colors.primarySoft,
    icon: 'moped',
  },
];

const PLACEHOLDER_CATEGORIES = [
  {
    id: 'placeholder-all',
    name: 'All',
    icon: 'silverware-fork-knife',
    color: '#ECFDF5',
    icon_color: '#047857',
    isPlaceholder: true,
  },
  {
    id: 'placeholder-traditional',
    name: 'Traditional & Local',
    icon: 'pot-steam',
    color: '#E0F2F1',
    icon_color: '#00695C',
    isPlaceholder: true,
  },
  {
    id: 'placeholder-grills',
    name: 'Grills & BBQ',
    icon: 'grill',
    color: '#FFF7ED',
    icon_color: '#C2410C',
    isPlaceholder: true,
  },
  {
    id: 'placeholder-rice',
    name: 'Rice Dishes',
    icon: 'bowl-rice',
    color: '#FEFCE8',
    icon_color: '#A16207',
    isPlaceholder: true,
  },
  {
    id: 'placeholder-fast',
    name: 'Fast Food',
    icon: 'hamburger',
    color: '#FEF2F2',
    icon_color: '#B91C1C',
    isPlaceholder: true,
  },
  {
    id: 'placeholder-drinks',
    name: 'Drinks',
    icon: 'cup',
    color: '#EFF6FF',
    icon_color: '#1D4ED8',
    isPlaceholder: true,
  },
];

export default function HomeScreen() {
  const navigation = useNavigation();
  const { addToCart } = useContext(CartContext);
  const { unreadCount = 0, refreshUnreadCount } = useContext(NotificationContext) || {};

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [locationName, setLocationName] = useState('Select delivery zone');
  const [userZoneId, setUserZoneId] = useState(null);
  const [activeFilter, setActiveFilter] = useState('All');

  const [popularMeals, setPopularMeals] = useState([]);
  const [allRestaurants, setAllRestaurants] = useState([]);
  const [dynamicCategories, setDynamicCategories] = useState([]);
  const [dynamicPromos, setDynamicPromos] = useState([]);
  const [loadError, setLoadError] = useState(null);
  const [mediaRetryToken, setMediaRetryToken] = useState(0);
  const hasLoadedOnceRef = useRef(false);
  const lastFocusRefreshRef = useRef(0);

  const syncLocationWithZones = useCallback(async () => {
    try {
      const [locRaw, activeZones] = await Promise.all([
        AsyncStorage.getItem('userLocation'),
        getZones(),
      ]);

      if (!Array.isArray(activeZones) || activeZones.length === 0) {
        setLocationName('No active zones');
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



  const fetchData = useCallback(async ({ silent = false } = {}) => {
    try {
      if (!silent) {
        setLoading(true);
      }
      const [mealsData, restaurantsData, contentData, activeZones] = await Promise.all([
        getMenu(),
        getRestaurants(userZoneId),
        getHomeContent(),
        getZones(),
      ]);

      const apiErr = getLastApiError();
      const gotAnyCoreData =
        (Array.isArray(mealsData) && mealsData.length > 0) ||
        (Array.isArray(restaurantsData) && restaurantsData.length > 0);
      setLoadError(!gotAnyCoreData && apiErr ? apiErr : null);

      const zoneById = new Map((activeZones || []).map((z) => [String(z.id), z]));

      const approvedRestaurants = (restaurantsData || []).filter(isApprovedRestaurant);
      const approvedIds = new Set(approvedRestaurants.map((r) => String(r.id)));
      const restaurantNameById = new Map(
        approvedRestaurants.map((r) => [String(r.id), r.name || r.restaurant_name]),
      );

      if (contentData && contentData.success) {
        const cats = (contentData.categories || []).filter(
          (c) => c && c.id && c.name && c.is_active !== false && c.is_active !== 0,
        );
        const nextCategories =
          cats.length > 0
            ? [
                {
                  id: 'all',
                  name: 'All',
                  icon: 'silverware-fork-knife',
                  color: '#ECFDF5',
                  icon_color: '#047857',
                },
                ...cats,
              ]
            : [];
        setDynamicCategories(nextCategories);
        setDynamicPromos(
          (contentData.promotions || []).filter(
            (p) =>
              p &&
              p.id &&
              p.title &&
              p.is_active !== false &&
              p.is_active !== 0 &&
              (!p.restaurant_id || approvedIds.has(String(p.restaurant_id))),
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
              ? 'Free delivery'
              : `${Number(z.delivery_fee).toLocaleString()} XAF`
            : '';
        return {
          id: r.id,
          name: r.name || r.restaurant_name,
          image: pickMediaUrl(r, [
            'cover_image',
            'image',
            'image_url',
            'banner_url',
            'banner',
            'photo_url',
            'thumbnail',
            'logo_url',
            'logo',
          ]),
          logo: pickMediaUrl(r, [
            'logo_url',
            'logo',
            'photo_url',
            'thumbnail',
            'cover_image',
            'image',
            'image_url',
          ]),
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

      const restaurantById = new Map(approvedRestaurants.map((r) => [String(r.id), r]));

      const hasApprovedList = approvedIds.size > 0;
      const formattedMeals = (mealsData || [])
        .filter((item) => {
          if (item.is_available === false || item.is_available === 0) return false;
          const resId = String(item.restaurant_id || item.restaurantId || '');
          if (!resId) return false;
          if (hasApprovedList) return approvedIds.has(resId);
          if (item.restaurant && typeof item.restaurant === 'object') {
            return isApprovedRestaurant({ id: resId, ...item.restaurant });
          }
          return true;
        })
        .map((item) => {
          const resId = item.restaurant_id || item.restaurantId;
          const res = restaurantById.get(String(resId));
          return {
            menu_item_id: item.id || item.menu_item_id,
            name: item.name,
            price: item.price,
            category: item.category || 'General',
            image: pickMediaUrl(item, ['image_url', 'image', 'photo_url']),
            rating: item.rating || 4.5,
            prep_time: item.prep_time || '20-30 min',
            description: item.description || '',
            restaurant_id: resId,
            restaurant_zone_id: res?.zone_id ? String(res.zone_id) : null,
            restaurant_rating: res?.rating || 4.8,
            restaurant_name:
              item.restaurant_name ||
              res?.name ||
              res?.restaurant_name ||
              restaurantNameById.get(String(resId)) ||
              '',
            restaurant_phone:
              res?.phone || res?.restaurant_phone || res?.contact_phone || res?.phone_number || '',
            restaurant_location: res?.location || res?.address || '',
            isAvailable: true,
          };
        });

      setPopularMeals(
        mixMealsAcrossVendors(formattedMeals, { userZoneId, restaurantById }),
      );
      hasLoadedOnceRef.current = true;
      lastFocusRefreshRef.current = Date.now();
    } catch (error) {
      console.error('Failed to load home data', error);
      setLoadError(String(error?.message || 'Unable to reach Zamdey servers.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userZoneId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useFocusEffect(
    useCallback(() => {
      syncLocationWithZones();
      if (refreshUnreadCount) refreshUnreadCount();
      if (hasLoadedOnceRef.current && Date.now() - lastFocusRefreshRef.current > 2500) {
        setMediaRetryToken((n) => n + 1);
        fetchData({ silent: true });
      }
    }, [syncLocationWithZones, refreshUnreadCount, fetchData]),
  );

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    setMediaRetryToken((n) => n + 1);
    fetchData({ silent: true });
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

  const handleSeeAll = (section) => {
    navigation.navigate('SeeAll', {
      title: section === 'Meals' ? 'Popular Dishes' : 'Approved Kitchens',
      data: section === 'Meals' ? filteredMeals : filteredRestaurants,
      type: section,
    });
  };

  const filteredMeals = mixMealsAcrossVendors(filterList(popularMeals), { userZoneId });
  const filteredRestaurants = filterList(allRestaurants);
  const homeMeals = filteredMeals.slice(0, 6);
  const mealRows = [];
  for (let i = 0; i < homeMeals.length; i += 2) {
    mealRows.push(homeMeals.slice(i, i + 2));
  }
  const displayedPromos = dynamicPromos.length > 0 ? dynamicPromos : PLACEHOLDER_PROMOS;
  const displayedCategories =
    dynamicCategories.length > 0 ? dynamicCategories : PLACEHOLDER_CATEGORIES;

  useEffect(() => {
    if (
      activeFilter !== 'All' &&
      !displayedCategories.some((c) => c.name === activeFilter)
    ) {
      setActiveFilter('All');
    }
  }, [activeFilter, displayedCategories]);

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      {/* Top Location & Notification Bar */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.locationTrigger}
          onPress={() => navigation.navigate('LocationPermission')}
          activeOpacity={0.78}
        >
          <ZamdeyBadge size={38} />
          <View style={styles.locationTextCol}>
            <Text style={styles.deliverLabel}>Delivering to</Text>
            <View style={styles.locRow}>
              <Text style={styles.locText} numberOfLines={1}>
                {locationName}
              </Text>
              <AppIcon name="chevron-down" size={16} color={THEME.colors.primaryDark} />
            </View>
          </View>
        </TouchableOpacity>

        <ScaleButton
          style={styles.bellBtn}
          onPress={() => navigation.navigate('Notifications')}
        >
          <AppIcon name="bell-ring-outline" size={20} color={THEME.colors.ink} />
          {unreadCount > 0 && (
            <View style={styles.bellBadge}>
              <Text style={styles.bellBadgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
            </View>
          )}
        </ScaleButton>
      </View>

      <KeyboardSafeView>
        {/* Search Bar */}
        <View style={styles.searchWrapper}>
          <View style={[styles.searchBar, searchFocused && styles.searchBarFocused]}>
            <AppIcon
              name="magnify"
              size={19}
              color={searchFocused ? THEME.colors.primary : THEME.colors.inkSubtle}
            />
            <TextInput
              placeholder="Search dishes or local kitchens..."
              style={styles.input}
              placeholderTextColor={THEME.colors.inkSubtle}
              value={searchQuery}
              onChangeText={setSearchQuery}
              returnKeyType="search"
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              onSubmitEditing={dismissKeyboard}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity
                onPress={() => setSearchQuery('')}
                style={styles.clearBtn}
                accessibilityLabel="Clear search"
              >
                <AppIcon name="close-circle" size={18} color={THEME.colors.inkSubtle} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        <ScrollView
          contentContainerStyle={{ paddingBottom: 96 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={[THEME.colors.primary]}
            />
          }
        >
        <ActiveOrderBanner />

        {/* Promotions Carousel (Shows placeholders until live promotions launch) */}
        <View style={styles.promoSection}>
          {loading ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: SCREEN_PADDING }}
            >
              {[0, 1].map((idx) => (
                <View key={idx} style={styles.promoSkeletonCard} />
              ))}
            </ScrollView>
          ) : (
            <FlatList
              data={displayedPromos}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: SCREEN_PADDING }}
              keyExtractor={(item) => item.id.toString()}
              renderItem={({ item }) => {
                const bg = item.color || THEME.colors.ink;
                const lightSurface = isLightHex(bg);
                const titleColor = lightSurface ? THEME.colors.ink : '#FFFFFF';
                const kickerColor = lightSurface
                  ? 'rgba(10, 37, 51, 0.72)'
                  : 'rgba(255, 255, 255, 0.80)';
                const subColor = lightSurface
                  ? 'rgba(10, 37, 51, 0.72)'
                  : 'rgba(255, 255, 255, 0.80)';
                const promoImg = pickMediaUrl(item, ['image_url', 'image', 'banner_url', 'photo_url']);
                const isPlaceholder = Boolean(item.isPlaceholder);

                return (
                  <ScaleButton
                    style={[
                      styles.promoCard,
                      { backgroundColor: bg },
                      isPlaceholder && lightSurface && styles.promoPlaceholderBorder,
                    ]}
                    onPress={() => {
                      if (item.restaurant_id) {
                        navigation.navigate('RestaurantMenuScreen', {
                          restaurantId: item.restaurant_id,
                          restaurantName: item.restaurant?.restaurant_name,
                        });
                      } else if (item.targetSection) {
                        handleSeeAll(item.targetSection);
                      } else {
                        handleSeeAll('Restaurants');
                      }
                    }}
                  >
                    <View style={styles.promoInnerRow}>
                      <View style={styles.promoLeftCol}>
                        <Text style={[styles.promoKicker, { color: kickerColor }]} numberOfLines={1}>
                          {isPlaceholder
                            ? item.kicker
                            : item.restaurant?.restaurant_name
                              ? item.restaurant.restaurant_name
                              : 'Featured offer'}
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

                      <View
                        style={[
                          styles.promoMediaFrame,
                          {
                            borderColor: lightSurface
                              ? 'rgba(10, 37, 51, 0.12)'
                              : 'rgba(255, 255, 255, 0.24)',
                            backgroundColor: lightSurface
                              ? 'rgba(0, 177, 79, 0.10)'
                              : 'rgba(255, 255, 255, 0.12)',
                          },
                        ]}
                      >
                        <RemoteImage
                          uri={promoImg}
                          style={styles.promoMediaImg}
                          resizeMode="cover"
                          fallbackIcon={item.icon || 'silverware-fork-knife'}
                          fallbackIconSize={28}
                          fallbackIconColor={lightSurface ? THEME.colors.primaryDark : '#FFFFFF'}
                          fallbackBgColor="transparent"
                        />
                      </View>
                    </View>
                  </ScaleButton>
                );
              }}
            />
          )}
        </View>

        {/* Categories Filter Bar (Shows placeholders when backend categories are empty) */}
        <View style={styles.categorySection}>
          {loading ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.catScroll}
            >
              {[104, 128, 112, 98, 118].map((w, idx) => (
                <View key={idx} style={[styles.catSkeletonTile, { width: w }]} />
              ))}
            </ScrollView>
          ) : (
            <FlatList
              data={displayedCategories}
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
                            ? THEME.colors.primary
                            : item.color || THEME.colors.canvas,
                        },
                      ]}
                    >
                      <AppIcon
                        name={item.icon || 'food'}
                        size={16}
                        color={isSelected ? '#FFFFFF' : item.icon_color || THEME.colors.ink}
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
          )}
        </View>

        {/* Popular Near You (Light Editorial Cards) */}
        <View style={{ marginBottom: 26 }}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Popular near you</Text>
            <TouchableOpacity
              style={styles.seeAllBtn}
              onPress={() => handleSeeAll('Meals')}
              activeOpacity={0.75}
            >
              <Text style={styles.seeAllText}>See all</Text>
              <AppIcon name="chevron-right" size={16} color={THEME.colors.primaryDark} />
            </TouchableOpacity>
          </View>

          {loading ? (
            <ActivityIndicator color={THEME.colors.primary} style={{ marginVertical: 24 }} />
          ) : mealRows.length === 0 ? (
            loadError ? (
              <View style={styles.errorCard}>
                <AppIcon name="wifi-off" size={32} color={THEME.colors.danger} />
                <Text style={styles.emptyStateTitle}>Couldn&apos;t load menu</Text>
                <Text style={styles.emptyText}>
                  {String(loadError).toLowerCase().includes('ssl') ||
                  String(loadError).toLowerCase().includes('secure connection')
                    ? `Secure connection failed (${String(loadError).slice(0, 120)}). Check your device date & time, VPN, or try switching between Wi-Fi and mobile data.`
                    : `Unable to load menu right now (${String(loadError).slice(0, 120)}). Please check your internet connection and try again.`}
                </Text>
                <TouchableOpacity
                  style={styles.retryBtn}
                  onPress={() => fetchData({ silent: false })}
                  activeOpacity={0.82}
                >
                  <AppIcon name="refresh" size={16} color="#FFFFFF" />
                  <Text style={styles.retryBtnText}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>No matching dishes available.</Text>
              </View>
            )
          ) : (
            <View style={styles.mealsGrid}>
              {mealRows.map((row, rowIndex) => (
                <View key={`row-${rowIndex}`} style={styles.mealsGridRow}>
                  {row.map((meal) => (
                    <ScaleButton
                      key={meal.menu_item_id}
                      onPress={() => navigation.navigate('MealDetails', { meal })}
                      style={[styles.mealCard, CARD_SHADOW]}
                    >
                      <View style={styles.mealMediaWrap}>
                        <RemoteImage
                          uri={meal.image}
                          style={styles.mealImg}
                          resizeMode="cover"
                          fallbackIcon="food"
                          fallbackIconSize={32}
                        />
                        <View style={styles.heartWrap}>
                          <AnimatedHeart item={meal} size={16} />
                        </View>
                      </View>

                      <View style={styles.mealBody}>
                        <View style={styles.mealCopyTop}>
                          <Text style={styles.mealTitle} numberOfLines={1}>
                            {meal.name}
                          </Text>
                          <Text style={styles.mealRestaurant} numberOfLines={1}>
                            {meal.restaurant_name}
                          </Text>
                          <Text style={styles.mealMetaLine} numberOfLines={1}>
                            ★ {meal.rating} · {meal.prep_time}
                          </Text>
                        </View>

                        <View style={styles.mealFooter}>
                          <Text style={styles.mealPrice} numberOfLines={1}>
                            {Number(meal.price).toLocaleString()} XAF
                          </Text>
                          <TouchableOpacity
                            style={[
                              styles.addBtn,
                              !meal.isAvailable && { backgroundColor: THEME.colors.inkSubtle },
                            ]}
                            disabled={!meal.isAvailable}
                            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                            onPress={(e) => {
                              if (e && typeof e.stopPropagation === 'function') {
                                e.stopPropagation();
                              }
                              addToCart(meal);
                            }}
                            activeOpacity={0.82}
                          >
                            <AppIcon name="plus" size={17} color="#FFFFFF" />
                          </TouchableOpacity>
                        </View>
                      </View>
                    </ScaleButton>
                  ))}
                  {row.length === 1 && <View style={styles.mealCardSpacer} />}
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Approved Kitchens (Clean Light Editorial Cards) */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Approved kitchens</Text>
            <TouchableOpacity
              style={styles.seeAllBtn}
              onPress={() => handleSeeAll('Restaurants')}
              activeOpacity={0.75}
            >
              <Text style={styles.seeAllText}>See all</Text>
              <AppIcon name="chevron-right" size={16} color={THEME.colors.primaryDark} />
            </TouchableOpacity>
          </View>

          {loading ? (
            <ActivityIndicator color={THEME.colors.primary} style={{ marginTop: 20 }} />
          ) : (
            <View style={{ paddingHorizontal: SCREEN_PADDING }}>
              {filteredRestaurants.length > 0 ? (
                filteredRestaurants.map((item) => {
                  const isFar =
                    userZoneId &&
                    item.zone_id &&
                    String(item.zone_id) !== String(userZoneId);
                  const subtitleText =
                    item.slogan || (item.tags || []).slice(0, 3).join(' · ') || 'Fresh local kitchen';

                  return (
                    <TouchableOpacity
                      key={item.id}
                      activeOpacity={0.92}
                      onPress={() =>
                        navigation.navigate('RestaurantMenuScreen', { restaurantId: item.id })
                      }
                      style={[styles.resCard, CARD_SHADOW]}
                    >
                      <View style={styles.resMediaWrap}>
                        <RemoteImage
                          uri={item.image}
                          fallbackUri={item.logo}
                          style={styles.resBannerImg}
                          resizeMode="cover"
                          fallbackIcon="store"
                          fallbackIconSize={36}
                          fallbackBgColor={THEME.colors.ink}
                          fallbackIconColor="rgba(255,255,255,0.55)"
                          retryToken={mediaRetryToken}
                        />
                        <View style={styles.resTimeChip}>
                          <AppIcon name="clock-outline" size={13} color="#FFFFFF" />
                          <Text style={styles.resTimeChipText}>
                            {isFar ? `Extended · ${item.time}` : item.time}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.resBody}>
                        <View style={styles.resTopRow}>
                          <RemoteImage
                            uri={item.logo}
                            fallbackUri={item.image}
                            style={styles.resLogo}
                            fallbackIcon="store"
                            fallbackIconSize={20}
                            fallbackIconColor={THEME.colors.primaryDark}
                            fallbackBgColor={THEME.colors.primarySoft}
                            retryToken={mediaRetryToken}
                          />

                          <View style={{ flex: 1 }}>
                            <View style={styles.resNameRow}>
                              <Text style={styles.resName} numberOfLines={1}>
                                {item.name}
                              </Text>
                              <AppIcon name="check-decagram" size={16} color={THEME.colors.primary} />
                            </View>
                            <Text style={styles.resSlogan} numberOfLines={1}>
                              {subtitleText}
                            </Text>
                          </View>

                          <AppIcon name="chevron-right" size={18} color={THEME.colors.inkSubtle} />
                        </View>

                        <View style={styles.resDivider} />

                        <View style={styles.resMetaRow}>
                          <View style={styles.resRatingInline}>
                            <AppIcon name="star" size={13} color={THEME.colors.star} filled />
                            <Text style={styles.resMetaBold}>{item.rating}</Text>
                          </View>
                          {item.location ? (
                            <Text style={styles.resMetaMuted} numberOfLines={1}>
                              · {item.location}
                            </Text>
                          ) : null}
                          {item.deliveryFee ? (
                            <Text style={styles.resMetaGreen} numberOfLines={1}>
                              · {item.deliveryFee}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                    </TouchableOpacity>
                  );
                })
              ) : (
                <View style={styles.emptyState}>
                  <AppIcon name="store-off" size={36} color={THEME.colors.inkSubtle} />
                  <Text style={styles.emptyStateTitle}>No kitchens match your filter</Text>
                  <Text style={styles.emptyText}>
                    Try clearing your search or choosing another category.
                  </Text>
                </View>
              )}
            </View>
          )}
        </View>
        </ScrollView>
      </KeyboardSafeView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.colors.canvas },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: 12,
    paddingBottom: 10,
    gap: 12,
  },
  locationTrigger: {
    flex: 1,
    minHeight: THEME.hitTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  locationTextCol: { flex: 1 },
  deliverLabel: {
    fontFamily: THEME.font,
    fontSize: rf(13),
    color: THEME.colors.inkMuted,
    fontWeight: '600',
  },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 1 },
  locText: {
    fontFamily: THEME.font,
    fontSize: rf(17),
    fontWeight: '800',
    color: THEME.colors.ink,
    letterSpacing: -0.25,
    flexShrink: 1,
  },
  bellBtn: {
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: 13,
    width: THEME.hitTarget,
    height: THEME.hitTarget,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  bellBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: THEME.colors.danger,
    minWidth: IS_NATIVE_MOBILE ? 21 : 19,
    height: IS_NATIVE_MOBILE ? 21 : 19,
    borderRadius: 11,
    paddingHorizontal: 4,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: THEME.colors.canvas,
    zIndex: 10,
  },
  bellBadgeText: {
    fontFamily: THEME.font,
    color: '#FFFFFF',
    fontSize: rf(11),
    fontWeight: '700',
    ...TABULAR_NUMS,
  },
  searchWrapper: { paddingHorizontal: SCREEN_PADDING, marginTop: 4, marginBottom: 14 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: THEME.radius.md,
    paddingLeft: 14,
    paddingRight: 6,
    height: IS_NATIVE_MOBILE ? 54 : 50,
  },
  searchBarFocused: {
    borderColor: THEME.colors.primary,
    borderWidth: 1.5,
  },
  input: {
    fontFamily: THEME.font,
    flex: 1,
    marginLeft: 10,
    fontSize: rf(16),
    fontWeight: '500',
    color: THEME.colors.ink,
  },
  clearBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  promoSection: { marginBottom: 18 },
  promoSkeletonCard: {
    width: IS_NATIVE_MOBILE ? 326 : 308,
    height: IS_NATIVE_MOBILE ? 156 : 138,
    marginRight: 14,
    borderRadius: THEME.radius.xl,
    backgroundColor: THEME.colors.canvasAlt,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  promoCard: {
    width: IS_NATIVE_MOBILE ? 326 : 308,
    minHeight: IS_NATIVE_MOBILE ? 156 : 138,
    marginRight: 14,
    borderRadius: THEME.radius.xl,
    overflow: 'hidden',
  },
  promoPlaceholderBorder: {
    borderWidth: 1,
    borderColor: THEME.colors.primaryBorder,
  },
  promoInnerRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 16,
    gap: 14,
  },
  promoLeftCol: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    gap: 4,
  },
  promoKicker: {
    fontFamily: THEME.font,
    fontSize: rf(12.5),
    fontWeight: '700',
    letterSpacing: 0.15,
  },
  promoTitle: {
    fontFamily: THEME.font,
    fontSize: rf(18.5),
    fontWeight: '800',
    lineHeight: rlh(24),
    letterSpacing: -0.35,
  },
  promoDesc: {
    fontFamily: THEME.font,
    fontSize: rf(13.5),
    lineHeight: rlh(18.5),
    fontWeight: '500',
  },
  promoMediaFrame: {
    width: IS_NATIVE_MOBILE ? 76 : 82,
    height: IS_NATIVE_MOBILE ? 76 : 82,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1.5,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  promoMediaImg: {
    width: '100%',
    height: '100%',
  },
  promoMediaFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categorySection: { marginBottom: 22 },
  catScroll: {
    paddingHorizontal: SCREEN_PADDING,
    gap: 9,
  },
  catSkeletonTile: {
    height: THEME.hitTarget,
    borderRadius: THEME.radius.md,
    backgroundColor: THEME.colors.canvasAlt,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  catTile: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.md,
    paddingVertical: IS_NATIVE_MOBILE ? 8 : 7,
    paddingLeft: 8,
    paddingRight: 15,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    minHeight: IS_NATIVE_MOBILE ? 50 : 46,
    gap: 9,
  },
  catTileActive: {
    backgroundColor: THEME.colors.ink,
    borderColor: THEME.colors.ink,
  },
  catIconTile: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catLabel: {
    fontFamily: THEME.font,
    fontSize: rf(14.5),
    fontWeight: '600',
    color: THEME.colors.ink,
  },
  catLabelActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: SCREEN_PADDING,
    marginBottom: 14,
    alignItems: 'center',
  },
  sectionTitle: {
    fontFamily: THEME.font,
    fontSize: rf(21.5),
    fontWeight: '800',
    color: THEME.colors.ink,
    letterSpacing: -0.4,
  },
  seeAllBtn: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingLeft: 8,
  },
  seeAllText: {
    fontFamily: THEME.font,
    fontSize: rf(15),
    fontWeight: '700',
    color: THEME.colors.primaryDark,
  },
  mealsGrid: {
    paddingHorizontal: SCREEN_PADDING,
    gap: 12,
  },
  mealsGridRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 12,
  },
  mealCard: {
    flex: 1,
    minWidth: 0,
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.lg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    overflow: 'hidden',
  },
  mealCardSpacer: {
    flex: 1,
  },
  mealMediaWrap: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: THEME.colors.surfaceSubtle,
    position: 'relative',
    overflow: 'hidden',
  },
  mealImg: {
    width: '100%',
    height: '100%',
  },
  mealImgFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heartWrap: {
    position: 'absolute',
    top: 8,
    right: 8,
    zIndex: 10,
  },
  mealBody: {
    flex: 1,
    padding: 12,
    justifyContent: 'space-between',
  },
  mealCopyTop: {
    marginBottom: 10,
  },
  mealTitle: {
    fontFamily: THEME.font,
    fontSize: rf(15.5),
    lineHeight: rlh(21),
    fontWeight: '700',
    color: THEME.colors.ink,
    textTransform: 'capitalize',
  },
  mealRestaurant: {
    fontFamily: THEME.font,
    fontSize: rf(13),
    color: THEME.colors.inkMuted,
    fontWeight: '500',
    marginTop: 2,
  },
  mealMetaLine: {
    fontFamily: THEME.font,
    fontSize: rf(12.5),
    color: THEME.colors.inkMuted,
    fontWeight: '500',
    marginTop: 4,
    ...TABULAR_NUMS,
  },
  mealFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  mealPrice: {
    flex: 1,
    minWidth: 0,
    fontFamily: THEME.font,
    fontSize: rf(15),
    fontWeight: '800',
    color: THEME.colors.primaryDark,
    ...TABULAR_NUMS,
  },
  addBtn: {
    backgroundColor: THEME.colors.primary,
    width: 36,
    height: 36,
    flexShrink: 0,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: { marginTop: 4, paddingBottom: 16 },
  resCard: {
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.xl,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginBottom: 16,
  },
  resMediaWrap: {
    height: 170,
    width: '100%',
    backgroundColor: THEME.colors.ink,
    position: 'relative',
    overflow: 'hidden',
    borderTopLeftRadius: THEME.radius.xl - 1,
    borderTopRightRadius: THEME.radius.xl - 1,
  },
  resBannerImg: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  resBannerFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resTimeChip: {
    position: 'absolute',
    top: 12,
    left: 12,
    zIndex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(10, 37, 51, 0.80)',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
  },
  resTimeChipText: {
    fontFamily: THEME.font,
    color: '#FFFFFF',
    fontSize: rf(13),
    fontWeight: '600',
    ...TABULAR_NUMS,
  },
  resBody: {
    padding: 16,
  },
  resTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  resLogo: {
    width: 46,
    height: 46,
    borderRadius: 13,
    overflow: 'hidden',
    backgroundColor: THEME.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  resLogoFallback: {
    backgroundColor: THEME.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  resName: {
    fontFamily: THEME.font,
    fontSize: rf(19),
    fontWeight: '800',
    color: THEME.colors.ink,
    letterSpacing: -0.25,
    flexShrink: 1,
  },
  resSlogan: {
    fontFamily: THEME.font,
    fontSize: rf(14),
    color: THEME.colors.inkMuted,
    fontWeight: '500',
    marginTop: 3,
  },
  resDivider: {
    height: 1,
    backgroundColor: THEME.colors.hairline,
    marginVertical: 12,
  },
  resMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  resRatingInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  resMetaBold: {
    fontFamily: THEME.font,
    fontSize: rf(14),
    fontWeight: '700',
    color: THEME.colors.ink,
    ...TABULAR_NUMS,
  },
  resMetaMuted: {
    fontFamily: THEME.font,
    fontSize: rf(14),
    fontWeight: '500',
    color: THEME.colors.inkMuted,
    flexShrink: 1,
  },
  resMetaGreen: {
    fontFamily: THEME.font,
    fontSize: rf(14),
    fontWeight: '700',
    color: THEME.colors.primaryDark,
    ...TABULAR_NUMS,
  },
  emptyState: {
    padding: 36,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.lg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  emptyStateTitle: {
    fontFamily: THEME.font,
    fontSize: rf(17),
    fontWeight: '700',
    color: THEME.colors.ink,
    marginTop: 10,
  },
  emptyText: {
    fontFamily: THEME.font,
    fontSize: rf(14.5),
    color: THEME.colors.inkMuted,
    marginTop: 4,
    textAlign: 'center',
  },
  emptyCard: { padding: 20, alignItems: 'center' },
  errorCard: {
    marginHorizontal: SCREEN_PADDING,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.lg,
    borderWidth: 1,
    borderColor: THEME.colors.dangerBorder,
    gap: 4,
  },
  retryBtn: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: THEME.colors.ink,
    paddingHorizontal: 20,
    minHeight: 44,
    borderRadius: 12,
  },
  retryBtnText: {
    fontFamily: THEME.font,
    fontSize: rf(14.5),
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
