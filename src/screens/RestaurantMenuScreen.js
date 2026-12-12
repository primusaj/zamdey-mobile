import React, { useEffect, useState, useContext, useMemo, useRef } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  FlatList,
  Image,
  TouchableOpacity,
  Text,
  TextInput,
  Modal,
  Linking,
  ActivityIndicator,
  SafeAreaView,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useRoute } from '../navigation/Navigator';
import { CartContext } from '../context/CartContext';
import { FeedbackContext } from '../context/FeedbackContext';
import { getMenu, getRestaurants, getZones, isApprovedRestaurant } from '../api/client';
import ScaleButton from '../components/ScaleButton';
import GradientBox from '../components/GradientBox';
import AnimatedHeart from '../components/AnimatedHeart';
import AppIcon from '../components/AppIcon';

const COLORS = {
  primary: '#00B14F',
  primarySoft: '#ECFDF5',
  primaryDark: '#047857',
  dark: '#0A2533',
  background: '#F5F7FA',
  card: '#FFFFFF',
  muted: '#64748B',
  gray: '#94A3B8',
  border: '#E2E8F0',
  hairline: '#F1F5F9',
  star: '#F59E0B',
  red: '#DC2626',
  redSoft: '#FEF2F2',
};

const safeImageUri = (uri) => (typeof uri === 'string' && uri.trim().length > 4 ? uri.trim() : null);

export default function RestaurantMenuScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { addToCart, updateQuantity, cartItems } = useContext(CartContext);
  const feedback = useContext(FeedbackContext);

  const { restaurantId } = route.params || {};
  const searchInputRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [restaurant, setRestaurant] = useState(null);
  const [fullMenu, setFullMenu] = useState([]);
  const [activeCat, setActiveCat] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [showInfoModal, setShowInfoModal] = useState(false);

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
          image: safeImageUri(targetRes.cover_image || targetRes.image),
          logo: safeImageUri(targetRes.logo_url || targetRes.logo),
          slogan: targetRes.slogan || '',
          description: targetRes.description || '',
          location: targetRes.location || targetRes.address || matchedZone?.name || 'Bamenda',
          rating: targetRes.rating || 4.8,
          time: targetRes.prep_time || targetRes.time || '20-35 min',
          deliveryFeeLabel: computedFeeLabel,
          phone: targetRes.phone || '',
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
            image: safeImageUri(item.image_url || item.image),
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

  const cartTotal = cartItems.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1), 0);
  const cartCount = cartItems.reduce((sum, item) => sum + Number(item.quantity || 1), 0);

  const focusSearch = () => {
    if (searchInputRef.current && typeof searchInputRef.current.focus === 'function') {
      searchInputRef.current.focus();
    }
  };

  if (loading || !restaurant) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading kitchen menu...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: cartCount > 0 ? 110 : 48 }}
      >
        {/* Cover Image & Top Bar */}
        <View style={styles.heroBanner}>
          {restaurant.image ? (
            <Image source={{ uri: restaurant.image }} style={styles.heroImage} />
          ) : (
            <View style={styles.heroImageFallback}>
              <AppIcon name="chef-hat" size={44} color="rgba(255,255,255,0.45)" />
            </View>
          )}
          <GradientBox
            colors={['rgba(10,37,51,0.45)', 'rgba(10,37,51,0.18)', 'rgba(10,37,51,0.68)']}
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

        {/* Elevated Overlapping Storefront Header Sheet */}
        <View style={styles.profileSheet}>
          <View style={styles.brandRow}>
            {restaurant.logo ? (
              <Image source={{ uri: restaurant.logo }} style={styles.brandLogo} />
            ) : (
              <View style={[styles.brandLogo, styles.brandLogoFallback]}>
                <AppIcon name="store" size={26} color={COLORS.primary} />
              </View>
            )}

            <View style={styles.brandTextCol}>
              <View style={styles.nameVerifiedRow}>
                <Text style={styles.resName} numberOfLines={2}>
                  {restaurant.name}
                </Text>
                <AppIcon name="check-decagram" size={19} color={COLORS.primary} />
              </View>
              {restaurant.slogan ? (
                <Text style={styles.resSlogan} numberOfLines={2}>
                  {restaurant.slogan}
                </Text>
              ) : null}
            </View>
          </View>

          {/* Clean Unboxed Typographic Metadata Line */}
          <View style={styles.metaLine}>
            <Text
              style={[
                styles.statusText,
                { color: restaurant.isOpen ? COLORS.primaryDark : COLORS.red },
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

          {/* 3-Column Metrics Strip */}
          <View style={styles.metricsStrip}>
            <View style={styles.metricCell}>
              <View style={styles.metricValueRow}>
                <AppIcon name="star" size={14} color={COLORS.star} filled />
                <Text style={styles.metricValue}>{restaurant.rating}</Text>
              </View>
              <Text style={styles.metricLabel}>Rating</Text>
            </View>

            <View style={styles.metricDivider} />

            <View style={styles.metricCell}>
              <View style={styles.metricValueRow}>
                <AppIcon name="clock-outline" size={14} color={COLORS.dark} />
                <Text style={styles.metricValue}>{restaurant.time}</Text>
              </View>
              <Text style={styles.metricLabel}>Prep time</Text>
            </View>

            <View style={styles.metricDivider} />

            <View style={styles.metricCell}>
              <View style={styles.metricValueRow}>
                <AppIcon name="bike" size={14} color={COLORS.primary} />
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
            <Text style={styles.infoLinkText}>Kitchen details, phone & support</Text>
            <AppIcon name="chevron-right" size={16} color={COLORS.primaryDark} />
          </TouchableOpacity>
        </View>

        {/* Search Input + Interactive Category Selector */}
        <View style={styles.controlsArea}>
          <View style={styles.searchBar}>
            <AppIcon name="magnify" size={18} color={COLORS.gray} />
            <TextInput
              ref={searchInputRef}
              style={styles.searchInput}
              placeholder={`Search dishes at ${restaurant.name}...`}
              placeholderTextColor={COLORS.gray}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity
                onPress={() => setSearchQuery('')}
                style={styles.clearSearchBtn}
              >
                <AppIcon name="close-circle" size={18} color={COLORS.gray} />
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

        {/* Popular Signature Strip */}
        {activeCat === 'All' && searchQuery.trim().length === 0 && popularDishes.length >= 2 && (
          <View style={styles.featuredSection}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Popular Picks</Text>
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
                    style={styles.featuredCard}
                    onPress={() => navigation.navigate('MealDetails', { meal: item })}
                  >
                    <View style={styles.featuredMediaWrap}>
                      {item.image ? (
                        <Image source={{ uri: item.image }} style={styles.featuredImg} />
                      ) : (
                        <View style={styles.featuredImgFallback}>
                          <AppIcon name="food" size={28} color={COLORS.gray} />
                        </View>
                      )}
                      <View style={styles.featuredHeart}>
                        <AnimatedHeart item={item} size={17} />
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
                          <View style={styles.miniQtyBadge}>
                            <Text style={styles.miniQtyBadgeText}>{qtyInCart} in basket</Text>
                          </View>
                        ) : (
                          <TouchableOpacity
                            style={styles.featuredAddBtn}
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

        {/* Categorized Menu Sections */}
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
                      style={[styles.menuCard, !item.isAvailable && styles.menuCardDisabled]}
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
                            <View style={styles.soldOutTag}>
                              <Text style={styles.soldOutText}>Sold out</Text>
                            </View>
                          )}
                        </View>
                      </View>

                      <View style={styles.menuRightCol}>
                        <View style={styles.menuImageBox}>
                          {item.image ? (
                            <Image source={{ uri: item.image }} style={styles.menuImage} />
                          ) : (
                            <View style={styles.menuImageFallback}>
                              <AppIcon name="food" size={24} color={COLORS.gray} />
                            </View>
                          )}
                          <View style={styles.menuHeartOverlay}>
                            <AnimatedHeart item={item} size={15} />
                          </View>
                        </View>

                        {item.isAvailable ? (
                          qtyInCart > 0 ? (
                            <View style={styles.stepperBox}>
                              <TouchableOpacity
                                style={styles.stepperBtn}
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
                              onPress={(e) => {
                                if (e && typeof e.stopPropagation === 'function') {
                                  e.stopPropagation();
                                }
                                addToCart(item);
                              }}
                            >
                              <AppIcon name="plus" size={15} color="#FFFFFF" />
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
              <AppIcon name="food-off" size={40} color={COLORS.gray} />
              <Text style={styles.emptyTitle}>No matching dishes</Text>
              <Text style={styles.emptySub}>
                Try clearing your search or choosing another menu category.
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

      {/* Sticky Bottom Basket CTA */}
      {cartCount > 0 && (
        <View style={styles.floatingBarWrap}>
          <ScaleButton
            style={styles.viewCartBtn}
            onPress={() => navigation.navigate('Cart')}
          >
            <View style={styles.cartCountBox}>
              <Text style={styles.cartCountText}>{cartCount}</Text>
            </View>
            <Text style={styles.viewCartText}>View Basket</Text>
            <Text style={styles.cartTotalText}>{cartTotal.toLocaleString()} XAF</Text>
          </ScaleButton>
        </View>
      )}

      {/* Restaurant Details & Contact Modal */}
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
                <AppIcon name="close" size={18} color={COLORS.dark} />
              </TouchableOpacity>
            </View>

            {restaurant.description ? (
              <Text style={styles.modalDesc}>{restaurant.description}</Text>
            ) : null}

            <View style={styles.infoList}>
              <View style={styles.infoItem}>
                <AppIcon name="map-marker-outline" size={18} color={COLORS.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.infoItemLabel}>Kitchen Location</Text>
                  <Text style={styles.infoItemVal}>{restaurant.location}</Text>
                </View>
              </View>

              <View style={styles.infoItem}>
                <AppIcon name="clock-outline" size={18} color={COLORS.dark} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.infoItemLabel}>Estimated Preparation</Text>
                  <Text style={styles.infoItemVal}>{restaurant.time}</Text>
                </View>
              </View>

              <View style={styles.infoItem}>
                <AppIcon name="shield-check" size={18} color={COLORS.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.infoItemLabel}>Verification</Text>
                  <Text style={styles.infoItemVal}>Approved & Active Zamdey Kitchen</Text>
                </View>
              </View>

              {restaurant.phone ? (
                <TouchableOpacity
                  style={styles.infoItem}
                  onPress={() => Linking.openURL(`tel:${restaurant.phone}`).catch(() => {})}
                >
                  <AppIcon name="phone-outline" size={18} color={COLORS.primary} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.infoItemLabel}>Kitchen Phone</Text>
                    <Text style={[styles.infoItemVal, { color: COLORS.primaryDark }]}>
                      {restaurant.phone} (Tap to call)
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
              <AppIcon name="headset" size={17} color={COLORS.dark} />
              <Text style={styles.reportKitchenText}>Report an Issue with this Kitchen</Text>
            </ScaleButton>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.muted,
  },
  heroBanner: {
    height: 220,
    width: '100%',
    position: 'relative',
    backgroundColor: COLORS.dark,
  },
  heroImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  heroImageFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.dark,
  },
  heroScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  },
  topActionBar: {
    position: 'absolute',
    top: 16,
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 10,
  },
  topRightActions: {
    flexDirection: 'row',
    gap: 10,
  },
  topCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(10, 37, 51, 0.56)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileSheet: {
    backgroundColor: COLORS.card,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    marginTop: -28,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 18,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  brandLogo: {
    width: 64,
    height: 64,
    borderRadius: 18,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  brandLogoFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primarySoft,
  },
  brandTextCol: {
    flex: 1,
  },
  nameVerifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  resName: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.dark,
    flexShrink: 1,
    lineHeight: 27,
  },
  resSlogan: {
    fontSize: 13,
    color: COLORS.muted,
    fontWeight: '600',
    marginTop: 3,
    lineHeight: 18,
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: 14,
    gap: 6,
  },
  statusText: {
    fontSize: 13,
    fontWeight: '800',
  },
  metaDot: {
    fontSize: 13,
    color: COLORS.gray,
    fontWeight: '700',
  },
  metaLineText: {
    fontSize: 13,
    color: COLORS.muted,
    fontWeight: '600',
    flexShrink: 1,
  },
  metricsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: COLORS.hairline,
  },
  metricCell: {
    flex: 1,
    alignItems: 'center',
  },
  metricValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metricValue: {
    fontSize: 14,
    fontWeight: '900',
    color: COLORS.dark,
  },
  metricLabel: {
    fontSize: 11,
    color: COLORS.muted,
    fontWeight: '600',
    marginTop: 3,
  },
  metricDivider: {
    width: 1,
    height: 28,
    backgroundColor: COLORS.border,
  },
  descriptionText: {
    marginTop: 14,
    fontSize: 13,
    lineHeight: 20,
    color: '#475569',
  },
  infoLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 10,
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  infoLinkText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  controlsArea: {
    paddingTop: 16,
    paddingBottom: 6,
  },
  searchBar: {
    marginHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    height: 46,
  },
  searchInput: {
    flex: 1,
    marginLeft: 10,
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.dark,
  },
  clearSearchBtn: {
    padding: 4,
  },
  catScroll: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 8,
    gap: 8,
  },
  catTab: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  catTabActive: {
    backgroundColor: COLORS.dark,
    borderColor: COLORS.dark,
  },
  catTabText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.muted,
  },
  catTabTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  featuredSection: {
    marginTop: 14,
    marginBottom: 8,
  },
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
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.dark,
  },
  sectionMeta: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.muted,
  },
  featuredCard: {
    width: 172,
    backgroundColor: COLORS.card,
    borderRadius: 18,
    marginRight: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  featuredMediaWrap: {
    height: 112,
    width: '100%',
    position: 'relative',
    backgroundColor: COLORS.hairline,
  },
  featuredImg: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  featuredImgFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featuredHeart: {
    position: 'absolute',
    top: 8,
    right: 8,
  },
  featuredBody: {
    padding: 12,
  },
  featuredTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.dark,
  },
  featuredMeta: {
    fontSize: 11,
    color: COLORS.muted,
    fontWeight: '600',
    marginTop: 3,
    marginBottom: 10,
  },
  featuredFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  featuredPrice: {
    fontSize: 14,
    fontWeight: '900',
    color: COLORS.dark,
  },
  featuredAddBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniQtyBadge: {
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  miniQtyBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  menuListWrap: {
    paddingHorizontal: 20,
    paddingTop: 14,
  },
  menuSectionBlock: {
    marginBottom: 20,
  },
  menuCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
  },
  menuCardDisabled: {
    opacity: 0.62,
  },
  menuInfo: {
    flex: 1,
    justifyContent: 'space-between',
  },
  menuTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.dark,
    lineHeight: 21,
  },
  menuSubMeta: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.muted,
    marginTop: 3,
  },
  menuDesc: {
    fontSize: 12.5,
    color: COLORS.muted,
    lineHeight: 18,
    marginTop: 6,
    marginBottom: 10,
  },
  menuPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  menuPrice: {
    fontSize: 15,
    fontWeight: '900',
    color: COLORS.primaryDark,
  },
  soldOutTag: {
    backgroundColor: COLORS.redSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  soldOutText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.red,
  },
  menuRightCol: {
    width: 104,
    alignItems: 'center',
  },
  menuImageBox: {
    width: 104,
    height: 92,
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: COLORS.hairline,
  },
  menuImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  menuImageFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuHeartOverlay: {
    position: 'absolute',
    top: 6,
    right: 6,
  },
  addActionBtn: {
    marginTop: -14,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    height: 32,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: 2,
    borderColor: COLORS.card,
  },
  addActionText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  stepperBox: {
    marginTop: -14,
    backgroundColor: COLORS.dark,
    height: 32,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
    gap: 8,
    borderWidth: 2,
    borderColor: COLORS.card,
  },
  stepperBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperQty: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
    minWidth: 14,
    textAlign: 'center',
  },
  emptyState: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.dark,
    marginTop: 12,
  },
  emptySub: {
    fontSize: 13,
    color: COLORS.muted,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 16,
  },
  resetFilterBtn: {
    backgroundColor: COLORS.dark,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  resetFilterText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  floatingBarWrap: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
  },
  viewCartBtn: {
    backgroundColor: COLORS.dark,
    height: 54,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
  },
  cartCountBox: {
    minWidth: 28,
    height: 28,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartCountText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 13,
  },
  viewCartText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  cartTotalText: {
    color: COLORS.primary,
    fontSize: 15,
    fontWeight: '900',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 37, 51, 0.55)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: COLORS.card,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 30,
  },
  modalHandle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.border,
    alignSelf: 'center',
    marginBottom: 16,
  },
  modalTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.dark,
    flex: 1,
    marginRight: 12,
  },
  modalCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalDesc: {
    fontSize: 13.5,
    color: '#475569',
    lineHeight: 20,
    marginBottom: 16,
  },
  infoList: {
    borderTopWidth: 1,
    borderTopColor: COLORS.hairline,
    paddingTop: 8,
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.hairline,
  },
  infoItemLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.muted,
  },
  infoItemVal: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.dark,
    marginTop: 2,
  },
  reportKitchenBtn: {
    marginTop: 18,
    backgroundColor: COLORS.hairline,
    height: 48,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  reportKitchenText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.dark,
  },
});
