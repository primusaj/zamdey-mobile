import React, { useEffect, useState, useContext, useMemo, useRef } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  FlatList,
  TouchableOpacity,
  Text,
  TextInput,
  Modal,
  Linking,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useRoute } from '../navigation/Navigator';
import { CartContext } from '../context/CartContext';
import { FeedbackContext } from '../context/FeedbackContext';
import {
  getMenu,
  getRestaurants,
  getZones,
  isApprovedRestaurant,
  normalizeMediaUrl,
  pickMediaUrl,
} from '../api/client';
import ScaleButton from '../components/ScaleButton';
import GradientBox from '../components/GradientBox';
import AnimatedHeart from '../components/AnimatedHeart';
import AppIcon from '../components/AppIcon';
import RemoteImage from '../components/RemoteImage';
import {
  KeyboardSafeView,
  useFormAutoScroll,
  useKeyboardStatus,
  dismissKeyboard,
} from '../components/KeyboardUX';
import { THEME, TABULAR_NUMS, CARD_SHADOW, IS_NATIVE_MOBILE, rf, rlh } from '../constants/theme';

const safeImageUri = (uri) => normalizeMediaUrl(uri, null);

export default function RestaurantMenuScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { addToCart, updateQuantity, cartItems, activeVendorId, activeVendorName } =
    useContext(CartContext);
  const feedback = useContext(FeedbackContext);

  const { restaurantId } = route.params || {};
  const searchInputRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [restaurant, setRestaurant] = useState(null);
  const [fullMenu, setFullMenu] = useState([]);
  const [activeCat, setActiveCat] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [showInfoModal, setShowInfoModal] = useState(false);

  const { keyboardVisible } = useKeyboardStatus();
  const hideFloatingBasket = keyboardVisible && Platform.OS !== 'web';
  const { scrollViewRef, setOffset, scrollToField } = useFormAutoScroll(12);

  useEffect(() => {
    const loadRestaurantData = async () => {
      if (!restaurantId) {
        feedback?.showAlert?.('Error', 'Could not load restaurant details.');
        navigation.goBack();
        return;
      }

      try {
        setLoading(true);
        const [allRestaurants, allMenu, activeZones, locRaw] = await Promise.all([
          getRestaurants(),
          getMenu(),
          getZones(),
          AsyncStorage.getItem('userLocation'),
        ]);

        const targetRes = allRestaurants.find(
          (r) => String(r.id) === String(restaurantId) && isApprovedRestaurant(r),
        );

        if (!targetRes) {
          feedback?.showAlert?.('Unavailable', 'This restaurant is not currently approved or active.');
          navigation.goBack();
          return;
        }

        const savedZoneId = locRaw ? JSON.parse(locRaw).zone_id : null;
        const matchedZone =
          activeZones.find((z) => String(z.id) === String(savedZoneId)) ||
          activeZones.find((z) => String(z.id) === String(targetRes.zone_id)) ||
          activeZones[0] ||
          null;

        const computedFeeLabel = targetRes.deliveryFee
          ? targetRes.deliveryFee
          : matchedZone
            ? matchedZone.delivery_fee === 0
              ? 'Free'
              : `${Number(matchedZone.delivery_fee).toLocaleString()} XAF`
            : 'Standard';

        const resName = targetRes.name || targetRes.restaurant_name || 'Kitchen';

        setRestaurant({
          id: targetRes.id,
          name: resName,
          image: pickMediaUrl(targetRes, ['cover_image', 'image', 'banner_url', 'photo_url', 'logo_url', 'logo']),
          logo: pickMediaUrl(targetRes, ['logo_url', 'logo', 'photo_url', 'cover_image', 'image']),
          slogan: targetRes.slogan || '',
          description: targetRes.description || '',
          location: targetRes.location || targetRes.address || matchedZone?.name || 'Bamenda',
          rating: targetRes.rating || 4.8,
          time: targetRes.prep_time || targetRes.time || '20-35 min',
          deliveryFeeLabel: computedFeeLabel,
          phone:
            targetRes.phone ||
            targetRes.restaurant_phone ||
            targetRes.contact_phone ||
            targetRes.phone_number ||
            '',
          tags: Array.isArray(targetRes.tags) ? targetRes.tags.filter(Boolean) : [],
          isOpen: targetRes.is_open !== false,
        });

        const resPhone =
          targetRes.phone ||
          targetRes.restaurant_phone ||
          targetRes.contact_phone ||
          targetRes.phone_number ||
          '';
        const resLocation =
          targetRes.location || targetRes.address || matchedZone?.name || 'Bamenda';

        const restaurantMenu = (allMenu || [])
          .filter((item) => String(item.restaurant_id || item.restaurantId) === String(restaurantId))
          .map((item) => ({
            menu_item_id: item.id || item.menu_item_id,
            id: item.id || item.menu_item_id,
            restaurant_id: restaurantId,
            restaurant_name: resName,
            restaurant_phone: resPhone,
            restaurant_location: resLocation,
            name: item.name,
            description: item.description || 'Prepared fresh to order with local ingredients.',
            price: Number(item.price || 0),
            image: pickMediaUrl(item, ['image_url', 'image', 'photo_url']),
            category: item.category || 'Specials',
            rating: item.rating || 4.6,
            prep_time: item.prep_time || '20-30 min',
            isAvailable:
              item.is_available !== false &&
              item.is_available !== 0 &&
              item.isAvailable !== false,
          }));

        setFullMenu(restaurantMenu);
      } finally {
        setLoading(false);
      }
    };

    loadRestaurantData();
  }, [restaurantId]);

  const categories = useMemo(() => {
    const counts = new Map();
    for (const item of fullMenu) {
      const cat = item.category || 'Specials';
      counts.set(cat, (counts.get(cat) || 0) + 1);
    }
    return [
      { name: 'All', count: fullMenu.length },
      ...Array.from(counts.entries()).map(([name, count]) => ({ name, count })),
    ];
  }, [fullMenu]);

  const popularDishes = useMemo(() => {
    const available = fullMenu.filter((item) => item.isAvailable);
    return [...available]
      .sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0))
      .slice(0, 5);
  }, [fullMenu]);

  const filteredMenu = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return fullMenu.filter((item) => {
      const matchesCat = activeCat === 'All' || (item.category || 'Specials') === activeCat;
      const matchesSearch =
        !q ||
        (item.name || '').toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q) ||
        (item.category || '').toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [fullMenu, activeCat, searchQuery]);

  const groupedSections = useMemo(() => {
    if (activeCat !== 'All' || searchQuery.trim().length > 0) {
      return [{ title: activeCat === 'All' ? 'Matching Dishes' : activeCat, items: filteredMenu }];
    }
    const groups = new Map();
    for (const item of filteredMenu) {
      const cat = item.category || 'Specials';
      if (!groups.has(cat)) groups.set(cat, []);
      groups.get(cat).push(item);
    }
    return Array.from(groups.entries()).map(([title, items]) => ({ title, items }));
  }, [filteredMenu, activeCat, searchQuery]);

  const getCartQuantity = (mealId) => {
    const found = cartItems.find((c) => String(c.menu_item_id || c.id) === String(mealId));
    return found ? Number(found.quantity || 1) : 0;
  };

  const cartTotal = cartItems.reduce(
    (sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1),
    0,
  );
  const cartCount = cartItems.reduce((sum, item) => sum + Number(item.quantity || 1), 0);
  const isDifferentKitchenInCart = Boolean(
    activeVendorId && restaurant?.id && String(activeVendorId) !== String(restaurant.id),
  );

  const focusSearch = () => {
    scrollToField('controls');
    if (searchInputRef.current && typeof searchInputRef.current.focus === 'function') {
      searchInputRef.current.focus();
    }
  };

  if (loading || !restaurant) {
    return (
      <SafeAreaView style={styles.loadingContainer} edges={[]}>
        <ActivityIndicator size="large" color={THEME.colors.primary} />
        <Text style={styles.loadingText}>Loading kitchen menu...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <KeyboardSafeView>
        <ScrollView
          ref={scrollViewRef}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          contentContainerStyle={{ paddingBottom: cartCount > 0 && !hideFloatingBasket ? 104 : 44 }}
        >
        <View style={styles.heroBanner}>
          <RemoteImage
            uri={restaurant.image}
            fallbackUri={restaurant.logo}
            style={styles.heroImage}
            resizeMode="cover"
            fallbackIcon="chef-hat"
            fallbackIconSize={44}
            fallbackIconColor="rgba(255,255,255,0.45)"
            fallbackBgColor={THEME.colors.ink}
          />
          <GradientBox
            colors={['rgba(10,37,51,0.42)', 'rgba(10,37,51,0.12)', 'rgba(10,37,51,0.62)']}
            style={styles.heroScrim}
          />

          <View style={styles.topActionBar}>
            <TouchableOpacity
              style={styles.topCircleBtn}
              onPress={() => navigation.goBack()}
              activeOpacity={0.85}
            >
              <AppIcon name="arrow-left" size={20} color="#FFFFFF" />
            </TouchableOpacity>

            <View style={styles.topRightActions}>
              <TouchableOpacity
                style={styles.topCircleBtn}
                onPress={focusSearch}
                activeOpacity={0.85}
              >
                <AppIcon name="magnify" size={19} color="#FFFFFF" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.topCircleBtn}
                onPress={() => setShowInfoModal(true)}
                activeOpacity={0.85}
              >
                <AppIcon name="info" size={19} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        <View style={styles.profileSheet}>
          <View style={styles.brandRow}>
            <RemoteImage
              uri={restaurant.logo}
              fallbackUri={restaurant.image}
              style={styles.brandLogo}
              fallbackIcon="store"
              fallbackIconSize={24}
              fallbackIconColor={THEME.colors.primaryDark}
              fallbackBgColor={THEME.colors.primarySoft}
            />

            <View style={styles.brandTextCol}>
              <View style={styles.nameVerifiedRow}>
                <Text style={styles.resName} numberOfLines={2}>
                  {restaurant.name}
                </Text>
                <AppIcon name="check-decagram" size={18} color={THEME.colors.primary} />
              </View>
              {restaurant.slogan ? (
                <Text style={styles.resSlogan} numberOfLines={2}>
                  {restaurant.slogan}
                </Text>
              ) : null}
            </View>
          </View>

          <View style={styles.metaLine}>
            <Text
              style={[
                styles.statusText,
                { color: restaurant.isOpen ? THEME.colors.primaryDark : THEME.colors.danger },
              ]}
            >
              {restaurant.isOpen ? 'Open now' : 'Currently closed'}
            </Text>
            <Text style={styles.metaDot}>·</Text>
            <Text style={styles.metaLineText} numberOfLines={1}>
              {restaurant.location}
            </Text>
            {restaurant.tags.length > 0 ? (
              <>
                <Text style={styles.metaDot}>·</Text>
                <Text style={styles.metaLineText} numberOfLines={1}>
                  {restaurant.tags.slice(0, 2).join(' / ')}
                </Text>
              </>
            ) : null}
          </View>

          <View style={styles.metricsStrip}>
            <View style={styles.metricCell}>
              <View style={styles.metricValueRow}>
                <AppIcon name="star" size={14} color={THEME.colors.star} filled />
                <Text style={styles.metricValue}>{restaurant.rating}</Text>
              </View>
              <Text style={styles.metricLabel}>Rating</Text>
            </View>

            <View style={styles.metricDivider} />

            <View style={styles.metricCell}>
              <View style={styles.metricValueRow}>
                <AppIcon name="clock-outline" size={14} color={THEME.colors.ink} />
                <Text style={styles.metricValue}>{restaurant.time}</Text>
              </View>
              <Text style={styles.metricLabel}>Prep time</Text>
            </View>

            <View style={styles.metricDivider} />

            <View style={styles.metricCell}>
              <View style={styles.metricValueRow}>
                <AppIcon name="bike" size={14} color={THEME.colors.primaryDark} />
                <Text style={styles.metricValue}>{restaurant.deliveryFeeLabel}</Text>
              </View>
              <Text style={styles.metricLabel}>Delivery</Text>
            </View>
          </View>

          {restaurant.description ? (
            <Text style={styles.descriptionText}>{restaurant.description}</Text>
          ) : null}

          <TouchableOpacity
            style={styles.infoLinkRow}
            onPress={() => setShowInfoModal(true)}
            activeOpacity={0.75}
          >
            <Text style={styles.infoLinkText}>Kitchen info, phone & support</Text>
            <AppIcon name="chevron-right" size={16} color={THEME.colors.primaryDark} />
          </TouchableOpacity>
        </View>

        <View
          style={styles.controlsArea}
          onLayout={(e) => setOffset('controls', e.nativeEvent.layout.y)}
        >
          {isDifferentKitchenInCart && (
            <View style={styles.otherVendorBanner}>
              <AppIcon name="store" size={17} color={THEME.colors.primaryDark} />
              <Text style={styles.otherVendorBannerText} numberOfLines={2}>
                Basket holds dishes from <Text style={styles.otherVendorName}>{activeVendorName}</Text>. Adding here starts a new basket.
              </Text>
              <TouchableOpacity
                style={styles.otherVendorLinkBtn}
                onPress={() => navigation.navigate('Cart')}
                activeOpacity={0.8}
              >
                <Text style={styles.otherVendorLinkText}>View</Text>
              </TouchableOpacity>
            </View>
          )}
          <View style={[styles.searchBar, searchFocused && styles.searchBarFocused]}>
            <AppIcon
              name="magnify"
              size={18}
              color={searchFocused ? THEME.colors.primary : THEME.colors.inkSubtle}
            />
            <TextInput
              ref={searchInputRef}
              style={styles.searchInput}
              placeholder={`Search dishes at ${restaurant.name}...`}
              placeholderTextColor={THEME.colors.inkSubtle}
              value={searchQuery}
              onChangeText={setSearchQuery}
              returnKeyType="search"
              onFocus={() => {
                setSearchFocused(true);
                scrollToField('controls');
              }}
              onBlur={() => setSearchFocused(false)}
              onSubmitEditing={dismissKeyboard}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity
                onPress={() => setSearchQuery('')}
                style={styles.clearSearchBtn}
              >
                <AppIcon name="close-circle" size={18} color={THEME.colors.inkSubtle} />
              </TouchableOpacity>
            )}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.catScroll}
          >
            {categories.map((cat) => {
              const isActive = activeCat === cat.name;
              return (
                <TouchableOpacity
                  key={cat.name}
                  style={[styles.catTab, isActive && styles.catTabActive]}
                  onPress={() => setActiveCat(cat.name)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.catTabText, isActive && styles.catTabTextActive]}>
                    {cat.name} ({cat.count})
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {activeCat === 'All' && searchQuery.trim().length === 0 && popularDishes.length >= 2 && (
          <View style={styles.featuredSection}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Popular picks</Text>
              <Text style={styles.sectionMeta}>{popularDishes.length} dishes</Text>
            </View>

            <FlatList
              data={popularDishes}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 20 }}
              keyExtractor={(item) => `pop-${item.id}`}
              renderItem={({ item }) => {
                const qtyInCart = getCartQuantity(item.id);
                return (
                  <ScaleButton
                    style={[styles.featuredCard, CARD_SHADOW]}
                    onPress={() => navigation.navigate('MealDetails', { meal: item })}
                  >
                    <View style={styles.featuredMediaWrap}>
                      <RemoteImage
                        uri={item.image}
                        style={styles.featuredImg}
                        fallbackIcon="food"
                        fallbackIconSize={26}
                      />
                      <View style={styles.featuredHeart}>
                        <AnimatedHeart item={item} size={16} />
                      </View>
                    </View>

                    <View style={styles.featuredBody}>
                      <Text style={styles.featuredTitle} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <Text style={styles.featuredMeta} numberOfLines={1}>
                        ★ {item.rating} · {item.prep_time}
                      </Text>

                      <View style={styles.featuredFooter}>
                        <Text style={styles.featuredPrice}>
                          {item.price.toLocaleString()} XAF
                        </Text>

                        {qtyInCart > 0 ? (
                          <Text style={styles.miniQtyText}>{qtyInCart} added</Text>
                        ) : (
                          <TouchableOpacity
                            style={styles.featuredAddBtn}
                            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                            onPress={(e) => {
                              if (e && typeof e.stopPropagation === 'function') {
                                e.stopPropagation();
                              }
                              addToCart(item);
                            }}
                          >
                            <AppIcon name="plus" size={16} color="#FFFFFF" />
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>
                  </ScaleButton>
                );
              }}
            />
          </View>
        )}

        <View style={styles.menuListWrap}>
          {filteredMenu.length > 0 ? (
            groupedSections.map((section) => (
              <View key={section.title} style={styles.menuSectionBlock}>
                <View style={styles.sectionHeaderRowNoPad}>
                  <Text style={styles.sectionTitle}>{section.title}</Text>
                  <Text style={styles.sectionMeta}>{section.items.length} items</Text>
                </View>

                {section.items.map((item) => {
                  const qtyInCart = getCartQuantity(item.id);
                  return (
                    <ScaleButton
                      key={item.id}
                      style={[styles.menuCard, CARD_SHADOW, !item.isAvailable && styles.menuCardDisabled]}
                      onPress={() =>
                        item.isAvailable && navigation.navigate('MealDetails', { meal: item })
                      }
                    >
                      <View style={styles.menuInfo}>
                        <Text style={styles.menuTitle} numberOfLines={2}>
                          {item.name}
                        </Text>
                        <Text style={styles.menuSubMeta}>
                          {item.prep_time} · ★ {item.rating}
                        </Text>
                        <Text style={styles.menuDesc} numberOfLines={2}>
                          {item.description}
                        </Text>

                        <View style={styles.menuPriceRow}>
                          <Text style={styles.menuPrice}>
                            {item.price.toLocaleString()} XAF
                          </Text>
                          {!item.isAvailable && (
                            <Text style={styles.soldOutText}>Sold out</Text>
                          )}
                        </View>
                      </View>

                      <View style={styles.menuRightCol}>
                        <View style={styles.menuImageBox}>
                          <RemoteImage
                            uri={item.image}
                            style={styles.menuImage}
                            fallbackIcon="food"
                            fallbackIconSize={24}
                          />
                          <View style={styles.menuHeartOverlay}>
                            <AnimatedHeart item={item} size={15} />
                          </View>
                        </View>

                        {item.isAvailable ? (
                          qtyInCart > 0 ? (
                            <View style={styles.stepperBox}>
                              <TouchableOpacity
                                style={styles.stepperBtn}
                                hitSlop={{ top: 6, bottom: 6, left: 6, right: 4 }}
                                onPress={(e) => {
                                  if (e && typeof e.stopPropagation === 'function') {
                                    e.stopPropagation();
                                  }
                                  updateQuantity(item.id, qtyInCart - 1);
                                }}
                              >
                                <AppIcon name="minus" size={14} color="#FFFFFF" />
                              </TouchableOpacity>
                              <Text style={styles.stepperQty}>{qtyInCart}</Text>
                              <TouchableOpacity
                                style={styles.stepperBtn}
                                hitSlop={{ top: 6, bottom: 6, left: 4, right: 6 }}
                                onPress={(e) => {
                                  if (e && typeof e.stopPropagation === 'function') {
                                    e.stopPropagation();
                                  }
                                  addToCart(item);
                                }}
                              >
                                <AppIcon name="plus" size={14} color="#FFFFFF" />
                              </TouchableOpacity>
                            </View>
                          ) : (
                            <TouchableOpacity
                              style={styles.addActionBtn}
                              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                              onPress={(e) => {
                                if (e && typeof e.stopPropagation === 'function') {
                                  e.stopPropagation();
                                }
                                addToCart(item);
                              }}
                            >
                              <AppIcon name="plus" size={14} color="#FFFFFF" />
                              <Text style={styles.addActionText}>Add</Text>
                            </TouchableOpacity>
                          )
                        ) : null}
                      </View>
                    </ScaleButton>
                  );
                })}
              </View>
            ))
          ) : (
            <View style={styles.emptyState}>
              <AppIcon name="food-off" size={38} color={THEME.colors.inkSubtle} />
              <Text style={styles.emptyTitle}>No matching dishes</Text>
              <Text style={styles.emptySub}>
                Try clearing your search or choosing another category.
              </Text>
              <TouchableOpacity
                style={styles.resetFilterBtn}
                onPress={() => {
                  setSearchQuery('');
                  setActiveCat('All');
                }}
              >
                <Text style={styles.resetFilterText}>Show full menu</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
        </ScrollView>

        {cartCount > 0 && !hideFloatingBasket && (
          <View style={styles.floatingBarWrap}>
            <ScaleButton
              style={styles.viewCartBtn}
              onPress={() => navigation.navigate('Cart')}
            >
              <View style={styles.cartCountBox}>
                <Text style={styles.cartCountText}>{cartCount}</Text>
              </View>
              <Text style={styles.viewCartText} numberOfLines={1}>
                {isDifferentKitchenInCart ? `Basket · ${activeVendorName}` : 'View Basket'}
              </Text>
              <Text style={styles.cartTotalText}>{cartTotal.toLocaleString()} XAF</Text>
            </ScaleButton>
          </View>
        )}
      </KeyboardSafeView>

      <Modal
        visible={showInfoModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowInfoModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <View style={styles.modalTopRow}>
              <Text style={styles.modalTitle}>{restaurant.name}</Text>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setShowInfoModal(false)}
              >
                <AppIcon name="close" size={18} color={THEME.colors.ink} />
              </TouchableOpacity>
            </View>

            {restaurant.description ? (
              <Text style={styles.modalDesc}>{restaurant.description}</Text>
            ) : null}

            <View style={styles.infoList}>
              <View style={styles.infoItem}>
                <AppIcon name="map-marker-outline" size={18} color={THEME.colors.primaryDark} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.infoItemLabel}>Kitchen location</Text>
                  <Text style={styles.infoItemVal}>{restaurant.location}</Text>
                </View>
              </View>

              <View style={styles.infoItem}>
                <AppIcon name="clock-outline" size={18} color={THEME.colors.ink} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.infoItemLabel}>Estimated preparation</Text>
                  <Text style={styles.infoItemVal}>{restaurant.time}</Text>
                </View>
              </View>

              <View style={styles.infoItem}>
                <AppIcon name="shield-check" size={18} color={THEME.colors.primaryDark} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.infoItemLabel}>Verification</Text>
                  <Text style={styles.infoItemVal}>Approved Zamdey partner kitchen</Text>
                </View>
              </View>

              {restaurant.phone ? (
                <TouchableOpacity
                  style={styles.infoItem}
                  onPress={() => Linking.openURL(`tel:${restaurant.phone}`).catch(() => {})}
                >
                  <AppIcon name="phone-outline" size={18} color={THEME.colors.primaryDark} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.infoItemLabel}>Kitchen phone</Text>
                    <Text style={[styles.infoItemVal, { color: THEME.colors.primaryDark }]}>
                      {restaurant.phone} · Tap to call
                    </Text>
                  </View>
                </TouchableOpacity>
              ) : null}
            </View>

            <ScaleButton
              style={styles.reportKitchenBtn}
              onPress={() => {
                setShowInfoModal(false);
                navigation.navigate('Support', {
                  subject: `Kitchen Inquiry: ${restaurant.name}`,
                });
              }}
            >
              <AppIcon name="headset" size={17} color={THEME.colors.ink} />
              <Text style={styles.reportKitchenText}>Report an issue with this kitchen</Text>
            </ScaleButton>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.colors.canvas },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: THEME.colors.canvas,
  },
  loadingText: {
    fontFamily: THEME.font,
    marginTop: 12,
    fontSize: rf(15),
    fontWeight: '600',
    color: THEME.colors.inkMuted,
  },
  heroBanner: {
    height: 210,
    width: '100%',
    position: 'relative',
    backgroundColor: THEME.colors.ink,
  },
  heroImage: { width: '100%', height: '100%' },
  heroImageFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.colors.ink,
  },
  heroScrim: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  topActionBar: {
    position: 'absolute',
    top: 14,
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 10,
  },
  topRightActions: { flexDirection: 'row', gap: 10 },
  topCircleBtn: {
    width: THEME.hitTarget,
    height: THEME.hitTarget,
    borderRadius: THEME.radius.md,
    backgroundColor: 'rgba(10, 37, 51, 0.62)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileSheet: {
    backgroundColor: THEME.colors.surface,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    marginTop: -24,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.border,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  brandLogo: {
    width: 60,
    height: 60,
    borderRadius: 16,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  brandLogoFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.colors.primarySoft,
  },
  brandTextCol: { flex: 1 },
  nameVerifiedRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  resName: {
    fontFamily: THEME.font,
    fontSize: rf(23),
    fontWeight: '800',
    color: THEME.colors.ink,
    flexShrink: 1,
    lineHeight: rlh(29),
    letterSpacing: -0.45,
  },
  resSlogan: {
    fontFamily: THEME.font,
    fontSize: rf(14.5),
    color: THEME.colors.inkMuted,
    fontWeight: '500',
    marginTop: 3,
    lineHeight: rlh(20),
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: 14,
    gap: 6,
  },
  statusText: { fontFamily: THEME.font, fontSize: rf(14.5), fontWeight: '700' },
  metaDot: { fontFamily: THEME.font, fontSize: rf(14.5), color: THEME.colors.inkSubtle, fontWeight: '700' },
  metaLineText: {
    fontFamily: THEME.font,
    fontSize: rf(14.5),
    color: THEME.colors.inkMuted,
    fontWeight: '500',
    flexShrink: 1,
  },
  metricsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: THEME.colors.hairline,
  },
  metricCell: { flex: 1, alignItems: 'center' },
  metricValueRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metricValue: {
    fontFamily: THEME.font,
    fontSize: rf(15.5),
    fontWeight: '800',
    color: THEME.colors.ink,
    ...TABULAR_NUMS,
  },
  metricLabel: {
    fontFamily: THEME.font,
    fontSize: rf(13),
    color: THEME.colors.inkMuted,
    fontWeight: '500',
    marginTop: 3,
  },
  metricDivider: { width: 1, height: 28, backgroundColor: THEME.colors.border },
  descriptionText: {
    fontFamily: THEME.font,
    marginTop: 12,
    fontSize: rf(15),
    lineHeight: rlh(22),
    color: THEME.colors.inkSecondary,
  },
  infoLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
    minHeight: 38,
    alignSelf: 'flex-start',
  },
  infoLinkText: {
    fontFamily: THEME.font,
    fontSize: rf(14.5),
    fontWeight: '700',
    color: THEME.colors.primaryDark,
  },
  controlsArea: { paddingTop: 16, paddingBottom: 6 },
  otherVendorBanner: {
    marginHorizontal: 20,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: THEME.colors.primarySoft,
    borderWidth: 1,
    borderColor: THEME.colors.primaryBorder,
    borderRadius: THEME.radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  otherVendorBannerText: {
    flex: 1,
    minWidth: 0,
    fontFamily: THEME.font,
    fontSize: rf(13.5),
    lineHeight: rlh(19),
    color: THEME.colors.inkSecondary,
    fontWeight: '500',
  },
  otherVendorName: {
    fontWeight: '700',
    color: THEME.colors.ink,
  },
  otherVendorLinkBtn: {
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.primaryBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    minHeight: 34,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  otherVendorLinkText: {
    fontFamily: THEME.font,
    fontSize: rf(13),
    fontWeight: '700',
    color: THEME.colors.primaryDark,
  },
  searchBar: {
    marginHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    paddingLeft: 14,
    paddingRight: 6,
    height: IS_NATIVE_MOBILE ? 52 : 48,
  },
  searchBarFocused: {
    borderColor: THEME.colors.primary,
    borderWidth: 1.5,
  },
  searchInput: {
    fontFamily: THEME.font,
    flex: 1,
    marginLeft: 10,
    fontSize: rf(16),
    fontWeight: '500',
    color: THEME.colors.ink,
  },
  clearSearchBtn: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  catScroll: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 8, gap: 8 },
  catTab: {
    minHeight: IS_NATIVE_MOBILE ? 46 : 42,
    paddingHorizontal: 16,
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  catTabActive: { backgroundColor: THEME.colors.ink, borderColor: THEME.colors.ink },
  catTabText: { fontFamily: THEME.font, fontSize: rf(14.5), fontWeight: '600', color: THEME.colors.inkMuted },
  catTabTextActive: { color: '#FFFFFF', fontWeight: '700' },
  featuredSection: { marginTop: 12, marginBottom: 8 },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  sectionHeaderRowNoPad: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontFamily: THEME.font,
    fontSize: rf(20),
    fontWeight: '800',
    color: THEME.colors.ink,
    letterSpacing: -0.35,
  },
  sectionMeta: {
    fontFamily: THEME.font,
    fontSize: rf(14),
    fontWeight: '600',
    color: THEME.colors.inkMuted,
    ...TABULAR_NUMS,
  },
  featuredCard: {
    width: IS_NATIVE_MOBILE ? 190 : 176,
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.lg,
    marginRight: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  featuredMediaWrap: {
    width: '100%',
    aspectRatio: 1,
    position: 'relative',
    backgroundColor: THEME.colors.surfaceSubtle,
    overflow: 'hidden',
  },
  featuredImg: { width: '100%', height: '100%' },
  featuredImgFallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  featuredHeart: { position: 'absolute', top: 8, right: 8 },
  featuredBody: { padding: 12 },
  featuredTitle: {
    fontFamily: THEME.font,
    fontSize: rf(15.5),
    fontWeight: '700',
    color: THEME.colors.ink,
    textTransform: 'capitalize',
  },
  featuredMeta: {
    fontFamily: THEME.font,
    fontSize: rf(13),
    color: THEME.colors.inkMuted,
    fontWeight: '500',
    marginTop: 3,
    marginBottom: 10,
    ...TABULAR_NUMS,
  },
  featuredFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  featuredPrice: {
    flex: 1,
    fontFamily: THEME.font,
    fontSize: rf(15.5),
    fontWeight: '800',
    color: THEME.colors.primaryDark,
    ...TABULAR_NUMS,
  },
  featuredAddBtn: {
    width: 36,
    height: 36,
    flexShrink: 0,
    borderRadius: 10,
    backgroundColor: THEME.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniQtyText: {
    fontFamily: THEME.font,
    fontSize: rf(13),
    fontWeight: '700',
    color: THEME.colors.primaryDark,
    ...TABULAR_NUMS,
  },
  menuListWrap: { paddingHorizontal: 20, paddingTop: 14 },
  menuSectionBlock: { marginBottom: 20 },
  menuCard: {
    flexDirection: 'row',
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.lg,
    padding: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 12,
  },
  menuCardDisabled: { opacity: 0.6 },
  menuInfo: { flex: 1, minWidth: 0, justifyContent: 'space-between' },
  menuTitle: {
    fontFamily: THEME.font,
    fontSize: rf(16.5),
    fontWeight: '700',
    color: THEME.colors.ink,
    lineHeight: rlh(22),
    textTransform: 'capitalize',
  },
  menuSubMeta: {
    fontFamily: THEME.font,
    fontSize: rf(13.5),
    fontWeight: '500',
    color: THEME.colors.inkMuted,
    marginTop: 3,
    ...TABULAR_NUMS,
  },
  menuDesc: {
    fontFamily: THEME.font,
    fontSize: rf(14),
    color: THEME.colors.inkSecondary,
    lineHeight: rlh(20),
    marginTop: 6,
    marginBottom: 10,
  },
  menuPriceRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  menuPrice: {
    fontFamily: THEME.font,
    fontSize: rf(16.5),
    fontWeight: '800',
    color: THEME.colors.primaryDark,
    ...TABULAR_NUMS,
  },
  soldOutText: { fontFamily: THEME.font, fontSize: rf(13.5), fontWeight: '700', color: THEME.colors.danger },
  menuRightCol: { width: 104, flexShrink: 0, alignItems: 'center' },
  menuImageBox: {
    width: 104,
    height: 104,
    borderRadius: THEME.radius.md,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: THEME.colors.surfaceSubtle,
  },
  menuImage: { width: '100%', height: '100%' },
  menuImageFallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  menuHeartOverlay: { position: 'absolute', top: 6, right: 6 },
  addActionBtn: {
    marginTop: 8,
    width: '100%',
    backgroundColor: THEME.colors.primary,
    height: 36,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  addActionText: { fontFamily: THEME.font, color: '#FFFFFF', fontSize: rf(13.5), fontWeight: '700' },
  stepperBox: {
    marginTop: 8,
    width: '100%',
    backgroundColor: THEME.colors.ink,
    height: 36,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 5,
    gap: 8,
    borderWidth: 2,
    borderColor: THEME.colors.surface,
  },
  stepperBtn: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  stepperQty: {
    fontFamily: THEME.font,
    color: '#FFFFFF',
    fontSize: rf(14.5),
    fontWeight: '800',
    minWidth: 16,
    textAlign: 'center',
    ...TABULAR_NUMS,
  },
  emptyState: {
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.lg,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  emptyTitle: { fontFamily: THEME.font, fontSize: rf(17.5), fontWeight: '700', color: THEME.colors.ink, marginTop: 12 },
  emptySub: {
    fontFamily: THEME.font,
    fontSize: rf(14.5),
    color: THEME.colors.inkMuted,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 16,
  },
  resetFilterBtn: {
    backgroundColor: THEME.colors.ink,
    minHeight: THEME.hitTarget,
    paddingHorizontal: 20,
    borderRadius: 12,
    justifyContent: 'center',
  },
  resetFilterText: { fontFamily: THEME.font, color: '#FFFFFF', fontSize: rf(14.5), fontWeight: '700' },
  floatingBarWrap: { position: 'absolute', bottom: 16, left: 20, right: 20 },
  viewCartBtn: {
    backgroundColor: THEME.colors.ink,
    height: IS_NATIVE_MOBILE ? 58 : 56,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
  },
  cartCountBox: {
    minWidth: 30,
    height: 30,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: THEME.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartCountText: { fontFamily: THEME.font, color: '#FFFFFF', fontWeight: '800', fontSize: rf(14.5), ...TABULAR_NUMS },
  viewCartText: {
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 10,
    fontFamily: THEME.font,
    color: '#FFFFFF',
    fontSize: rf(16),
    fontWeight: '700',
  },
  cartTotalText: { fontFamily: THEME.font, color: THEME.colors.primary, fontSize: rf(16), fontWeight: '800', ...TABULAR_NUMS },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(10, 37, 51, 0.52)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: THEME.colors.surface,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: THEME.colors.border,
    alignSelf: 'center',
    marginBottom: 14,
  },
  modalTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  modalTitle: {
    fontFamily: THEME.font,
    fontSize: rf(21),
    fontWeight: '800',
    color: THEME.colors.ink,
    flex: 1,
    marginRight: 12,
  },
  modalCloseBtn: {
    width: THEME.hitTarget,
    height: THEME.hitTarget,
    borderRadius: THEME.radius.md,
    backgroundColor: THEME.colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalDesc: {
    fontFamily: THEME.font,
    fontSize: rf(15),
    color: THEME.colors.inkSecondary,
    lineHeight: rlh(22),
    marginBottom: 14,
  },
  infoList: { borderTopWidth: 1, borderTopColor: THEME.colors.hairline, paddingTop: 6 },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.hairline,
  },
  infoItemLabel: { fontFamily: THEME.font, fontSize: rf(13), fontWeight: '600', color: THEME.colors.inkMuted },
  infoItemVal: { fontFamily: THEME.font, fontSize: rf(15.5), fontWeight: '700', color: THEME.colors.ink, marginTop: 2 },
  reportKitchenBtn: {
    marginTop: 16,
    backgroundColor: THEME.colors.canvas,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    height: IS_NATIVE_MOBILE ? 52 : 50,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  reportKitchenText: { fontFamily: THEME.font, fontSize: rf(15), fontWeight: '700', color: THEME.colors.ink },
});
