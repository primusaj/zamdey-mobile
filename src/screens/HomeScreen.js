import React, { useEffect, useState, useContext, useCallback } from 'react';
import { 
  View, StyleSheet, ScrollView, FlatList, Dimensions, Image, StatusBar, 
  TextInput, Platform, UIManager, TouchableOpacity, Text, ActivityIndicator, RefreshControl 
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import Animated, { FadeInDown, useAnimatedStyle, withSpring, useSharedValue, withSequence } from 'react-native-reanimated'; 

import ScaleButton from '../components/ScaleButton'; 
import AnimatedHeart from '../components/AnimatedHeart'; 
import AnimatedCartBadge from '../components/AnimatedCartBadge'; 
import ActiveOrderBanner from '../components/ActiveOrderBanner';

import { CartContext } from '../context/CartContext';
import { AuthContext } from '../context/AuthContext';
// 🚨 Added getHomeContent to fetch the CMS data
import { getMenu, getRestaurants, getUserNotifications, getHomeContent } from '../api/client'; 

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const { width } = Dimensions.get('window');
const SCREEN_PADDING = 20;

const COLORS = { 
  primary: '#00B14F', dark: '#0A2533', background: '#F5F7FA', card: '#FFFFFF', 
  text: '#1C1C1C', gray: '#97A1A7', lightGray: '#E8E8E8', danger: '#FF4D4D', star: '#FFC107',
  overlay: 'rgba(10, 37, 51, 0.85)' 
};

// 🚨 IMPORTANT: UPDATE THIS IP TO MATCH THE ONE IN YOUR client.js FILE!
const IP_ADDRESS = '172.20.10.4'; 
const BASE_SERVER_URL = process.env.EXPO_PUBLIC_API_URL 
  ? process.env.EXPO_PUBLIC_API_URL.replace('/api', '') 
  : `http://${IP_ADDRESS}:5000`;

const formatImageUrl = (url) => {
    // 1. Fallback if no URL
    if (!url || typeof url !== 'string') return 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800';
    
    // 2. If it's already a full web link (Unsplash, AWS, Cloudinary), return it as-is
    if (url.startsWith('http') || url.startsWith('https') || url.startsWith('data:')) return url;
    
    // 3. Clean up the database path (fixes Windows backslashes and leading slashes)
    const cleanPath = url.replace(/\\/g, '/').replace(/^\/+/, '');
    
    // 4. Stitch the Server IP and the Path together
    return `${BASE_SERVER_URL}/${cleanPath}`;
};

// 🛡️ FALLBACK: Just in case the DB has no categories yet
const FALLBACK_CATEGORIES = [
  { id: 'all', name: 'All', icon: 'silverware-fork-knife', color: '#E0F2F1', icon_color: '#00695C' },
  { id: 'rice', name: 'Rice & Stew', icon: 'bowl-rice', color: '#FFF3E0', icon_color: '#F57C00' },
  { id: 'trad', name: 'Traditional', icon: 'pot-steam', color: '#FFF8E1', icon_color: '#FFB300' },
];

// 🔔 CUSTOM BADGE FOR THE NOTIFICATION BELL
const AnimatedBellBadge = ({ count }) => {
  const scale = useSharedValue(1);

  useEffect(() => {
      if (count > 0) {
          scale.value = withSequence(withSpring(1.4), withSpring(1));
      }
  }, [count]);

  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  if (count === 0) return null;

  return (
      <Animated.View style={[styles.bellBadge, animatedStyle]}>
          <Text style={styles.bellBadgeText}>{count > 9 ? '9+' : count}</Text>
      </Animated.View>
  );
};

export default function HomeScreen() {
  const navigation = useNavigation();
  const { cartItems, addToCart } = useContext(CartContext);
  const { user } = useContext(AuthContext);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false); 
  const [searchQuery, setSearchQuery] = useState('');
  const [locationName, setLocationName] = useState('Select Location');
  const [userZoneId, setUserZoneId] = useState(null);
  const [activeFilter, setActiveFilter] = useState('All');
  
  const [popularMeals, setPopularMeals] = useState([]); 
  const [allRestaurants, setAllRestaurants] = useState([]);

  // 🚀 DYNAMIC CONTENT STATES (CMS)
  const [dynamicCategories, setDynamicCategories] = useState([]);
  const [dynamicPromos, setDynamicPromos] = useState([]);
  
  // 🔔 NOTIFICATION STATE
  const [unreadAlerts, setUnreadAlerts] = useState(0);

  useEffect(() => {
    const checkRedirect = async () => {
       const data = await AsyncStorage.getItem('post_login_redirect');
       if (data) {
           const { screen, params } = JSON.parse(data);
           await AsyncStorage.removeItem('post_login_redirect');
           navigation.navigate(screen, params);
       }
    };
    if (user) checkRedirect();
  }, [user]);

  // 🔔 THE NOTIFICATION POLLER (Runs when screen is active)
  useFocusEffect(
    useCallback(() => { 
        loadLocation(); 
        
        let interval;
        const fetchAlerts = async () => {
            if (!user?.id) return;
            const res = await getUserNotifications();
            if (res.success) setUnreadAlerts(res.unreadCount);
        };
        
        fetchAlerts(); // Run immediately on focus
        interval = setInterval(fetchAlerts, 30000); // Check every 30s silently
        
        return () => clearInterval(interval); // Cleanup on blur
    }, [user])
  );

  const loadLocation = async () => {
    try {
      const loc = await AsyncStorage.getItem('userLocation');
      if (loc) {
        const parsed = JSON.parse(loc);
        setLocationName(parsed.address || "Select Location");
        const zId = parsed.zone_id ? String(parsed.zone_id) : null;
        if (zId !== userZoneId) setUserZoneId(zId); 
      }
    } catch (e) { console.log(e); }
  };

  useEffect(() => { fetchData(); }, [userZoneId]);

  const fetchData = async () => {
    try {
      if (!refreshing) setLoading(true);

      // 🚀 THE MASTER FETCH: Pulls Food, Vendors, AND CMS Content all at once via client.js
      const [mealsData, restaurantsData, contentData] = await Promise.all([
          getMenu(), 
          getRestaurants(),
          getHomeContent()
      ]);

      // Handle CMS Content Mapping
      if (contentData && contentData.success) {
          setDynamicCategories([
              { id: 'all', name: 'All', icon: 'silverware-fork-knife', color: '#E0F2F1', icon_color: '#00695C' },
              ...(contentData.categories || [])
          ]);
          setDynamicPromos(contentData.promotions || []);
      }
      
      const formattedRestaurants = (restaurantsData || []).map(r => ({
          id: r.id, 
          name: r.name || r.restaurant_name || "Unknown Vendor",
          // 🚨 Robust image formatting applied here
          image: formatImageUrl(r.cover_image || r.image || r.logo_url), 
          logo: formatImageUrl(r.logo_url || r.logo || r.cover_image), 
          slogan: r.slogan || '', 
          location: r.location || r.address || 'Bamenda', 
          rating: r.rating || 4.8, 
          time: r.time || r.prep_time || '20-40 min', 
          deliveryFee: r.deliveryFee || '1000 XAF', 
          tags: r.tags?.length ? r.tags : ['Local'], 
          zone_id: r.zone_id ? String(r.zone_id) : null 
      }));

      let sortedList = [];
      let validRestaurantIds = [];

      if (userZoneId) {
        const locals = formattedRestaurants.filter(r => r.zone_id === userZoneId);
        const others = formattedRestaurants.filter(r => r.zone_id !== userZoneId);
        sortedList = [...locals, ...others];
        validRestaurantIds = locals.length > 0 ? locals.map(r => r.id) : formattedRestaurants.map(r => r.id);
      } else {
        sortedList = formattedRestaurants;
        validRestaurantIds = formattedRestaurants.map(r => r.id);
      }
      setAllRestaurants(sortedList);

      const formattedMeals = (mealsData || [])
        .filter(item => {
            const resId = item.restaurant_id || item.restaurantId;
            return validRestaurantIds.some(id => String(id) === String(resId));
        })
        .map(item => ({
            menu_item_id: item.id || item.menu_item_id, 
            name: item.name, 
            price: item.price, 
            category: item.category || 'General', 
            // 🚨 Robust image formatting applied here
            image: formatImageUrl(item.image_url || item.image), 
            rating: item.rating || 4.5, 
            description: item.description || 'Delicious local dish',
            restaurant_id: item.restaurant_id || item.restaurantId, 
            restaurant_name: item.restaurant_name || "Restaurant"
        }));

      setPopularMeals(formattedMeals);
    } catch (error) {
      console.error("Failed to load home data", error);
    } finally {
      setLoading(false); setRefreshing(false);
    }
  };

  const onRefresh = useCallback(() => { setRefreshing(true); fetchData(); }, [userZoneId]);

  const filterList = (list) => {
      if (!list) return [];
      if (!searchQuery && activeFilter === 'All') return list;
      
      const term = searchQuery.toLowerCase();
      const filterTerm = activeFilter.toLowerCase();
      
      return list.filter(item => {
          const name = (item.name || '').toLowerCase();
          const cat = (item.category || '').toLowerCase();
          const tags = item.tags ? item.tags.map(t => typeof t === 'string' ? t.toLowerCase() : '') : [];
          
          const matchesSearch = name.includes(term);
          const matchesCategory = activeFilter === 'All' || 
                                  cat.includes(filterTerm) || 
                                  tags.some(t => t.includes(filterTerm) || filterTerm.includes(t));
                                  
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
      title: section === 'Meals' ? 'Popular Meals' : 'All Restaurants', 
      data: section === 'Meals' ? popularMeals : allRestaurants, type: section 
    });
  };

  // 🔔 THE BELL CLICK HANDLER
  const handleBellPress = () => {
      if (!user) {
          AsyncStorage.setItem('post_login_redirect', JSON.stringify({ screen: 'Notifications' }));
          navigation.navigate('Auth');
      } else {
          navigation.navigate('Notifications');
      }
  };

  // 🚀 CMS INJECTED: Promo Render
  const renderPromo = ({ item }) => (
    <ScaleButton 
        style={[styles.promoBanner, { backgroundColor: item.color || COLORS.primary }]} 
        onPress={() => {
            if (item.restaurant_id) {
                navigation.navigate('RestaurantMenuScreen', { 
                    restaurantId: item.restaurant_id, 
                    restaurantName: item.restaurant?.restaurant_name 
                });
            }
        }}
    >
        <View style={{flex: 1}}>
          <View style={styles.promoTag}><Text style={styles.promoTagText}>PROMO</Text></View>
          <Text style={styles.promoTitle}>{item.title}</Text>
          {item.subtitle && <Text style={styles.promoDesc}>{item.subtitle}</Text>}
        </View>
        <Image source={{ uri: formatImageUrl(item.image_url) }} style={{width: 90, height: 90, resizeMode: 'contain'}} />
    </ScaleButton>
  );

  // 🚀 CMS INJECTED: Category Render
  const renderCategory = ({ item }) => {
    const isSelected = activeFilter === item.name;
    return (
      <ScaleButton style={styles.catItem} onPress={() => setActiveFilter(item.name)}>
        <View style={[styles.catCircle, isSelected && styles.catCircleActive, { backgroundColor: isSelected ? COLORS.primary : (item.color || '#FFF') }]}>
          <MaterialCommunityIcons name={item.icon || 'food'} size={24} color={isSelected ? '#FFF' : (item.icon_color || COLORS.dark)} />
        </View>
        <Text style={[styles.catText, isSelected && styles.catTextActive]}>{item.name}</Text>
      </ScaleButton>
    );
  };

  const renderMealColumn = useCallback(({ item: columnMeals, index }) => (
    <View style={{ marginRight: 15 }}>
      {columnMeals.map((meal, mealIndex) => (
        <Animated.View key={meal.menu_item_id?.toString() || Math.random().toString()} entering={FadeInDown.delay((index * 100) + (mealIndex * 50)).springify()}>
          <ScaleButton 
            onPress={() => navigation.navigate('MealDetails', { meal })} 
            style={[styles.mealCardWrapper, mealIndex === 0 && { marginBottom: 15 }]} 
          >
            <View style={styles.cineMealCard}>
              <Image source={{ uri: meal.image }} style={StyleSheet.absoluteFillObject} />
              
              <View style={styles.cineHeartIcon}><AnimatedHeart item={meal} /></View>
              
              <View style={styles.cineMealOverlay}>
                <Text style={styles.cineMealTitle} numberOfLines={1}>{meal.name}</Text>
                <Text style={styles.cineMealRestaurant} numberOfLines={1}>{meal.restaurant_name}</Text>
                
                <View style={styles.cineMealMeta}>
                    <View>
                        <Text style={styles.cineMealPrice}>{meal.price} XAF</Text>
                        <View style={styles.cineRatingBox}>
                          <MaterialCommunityIcons name="star" size={12} color={COLORS.star} />
                          <Text style={styles.cineRatingText}>{meal.rating}</Text>
                        </View>
                    </View>
                    <TouchableOpacity style={styles.cineAddBtn} onPress={() => addToCart(meal)} activeOpacity={0.8}>
                      <MaterialCommunityIcons name="plus" size={18} color="#FFF" />
                    </TouchableOpacity>
                </View>
              </View>
            </View>
          </ScaleButton>
        </Animated.View>
      ))}
    </View>
  ), []);

  const renderRestaurant = useCallback((item, index) => (
    <View key={item.id ? item.id.toString() : index.toString()} style={{ marginBottom: 25 }}>
      <ScaleButton onPress={() => navigation.navigate('RestaurantMenuScreen', { restaurantId: item.id })} style={styles.bigResCardWrapper}>
        <View style={styles.cineResCard}>
          
          <Image source={{ uri: item.image }} style={StyleSheet.absoluteFillObject} />
          
          <View style={styles.cineTopBadge}>
             {userZoneId && String(item.zone_id) !== String(userZoneId) ? (
                <Text style={styles.cineTopBadgeText}>Far Away</Text>
             ) : (
                <Text style={styles.cineTopBadgeText}>{item.time}</Text>
             )}
          </View>

          <View style={styles.cineResOverlay}>
             <View style={styles.cineResHeaderContainer}>
                <Image source={{ uri: item.logo }} style={styles.cineResLogo} />
                <View style={{ flex: 1 }}>
                   <View style={styles.cineResHeaderRow}>
                      <Text style={styles.cineResName} numberOfLines={1}>{item.name}</Text>
                      <MaterialCommunityIcons name="check-decagram" size={18} color={COLORS.primary} />
                   </View>
                   <Text style={styles.cineResSlogan} numberOfLines={1}>
                      {item.slogan ? item.slogan : (item.tags || []).join(' • ')}
                   </Text>
                </View>
             </View>
             
             <View style={styles.cineResMetaRow}>
                <View style={styles.cineMetaItem}>
                   <MaterialCommunityIcons name="star" size={14} color={COLORS.star} />
                   <Text style={styles.cineMetaText}>{item.rating}</Text>
                </View>
                <View style={styles.cineMetaDot} />
                <View style={styles.cineMetaItem}>
                   <MaterialCommunityIcons name="map-marker-outline" size={14} color={COLORS.lightGray} />
                   <Text style={styles.cineMetaText} numberOfLines={1}>{item.location}</Text>
                </View>
                <View style={styles.cineMetaDot} />
                <View style={styles.cineMetaItem}>
                   <MaterialCommunityIcons name="bike" size={14} color={COLORS.primary} />
                   <Text style={[styles.cineMetaText, { color: COLORS.primary }]}>{item.deliveryFee}</Text>
                </View>
             </View>
          </View>
          
        </View>
      </ScaleButton>
    </View>
  ), [userZoneId]);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.background} />
      
      <View style={styles.header}>
        <View style={{flex: 1}}>
          <Text style={styles.deliverLabel}>Delivering to</Text>
          <ScaleButton style={styles.locRow} onPress={() => navigation.navigate('LocationPermission')}>
              <Text style={styles.locText} numberOfLines={1}>{locationName}</Text>
              <MaterialCommunityIcons name="chevron-down" size={20} color={COLORS.primary} />
          </ScaleButton>
        </View>
        <ScaleButton style={styles.bellBtn} onPress={handleBellPress}>
           <MaterialCommunityIcons name="bell-ring-outline" size={24} color={COLORS.dark} />
           <AnimatedBellBadge count={unreadAlerts} /> 
        </ScaleButton>
      </View>

      <View style={styles.searchWrapper}>
        <View style={styles.searchBar}>
          <MaterialCommunityIcons name="magnify" size={24} color={COLORS.gray} />
          <TextInput 
            placeholder="Search local dishes, restaurants..." 
            style={styles.input} 
            placeholderTextColor={COLORS.gray} 
            value={searchQuery} 
            onChangeText={setSearchQuery} 
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
               <MaterialCommunityIcons name="close-circle" size={20} color={COLORS.gray} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ScrollView 
        contentContainerStyle={{ paddingBottom: 100 }} 
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />}
      >
        
        <ActiveOrderBanner />

        {/* 🚀 DYNAMIC PROMOTIONS */}
        <View style={{ marginBottom: 25 }}>
          {dynamicPromos.length > 0 && (
              <FlatList 
                data={dynamicPromos} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: SCREEN_PADDING }}
                renderItem={renderPromo} keyExtractor={item => item.id}
              />
          )}
        </View>

        {/* 🚀 DYNAMIC CATEGORIES */}
        <View style={{ marginBottom: 25 }}>
          <FlatList 
            data={dynamicCategories.length > 0 ? dynamicCategories : FALLBACK_CATEGORIES} 
            horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: SCREEN_PADDING }}
            renderItem={renderCategory} keyExtractor={item => item.id.toString()}
          />
        </View>

        <View style={{ marginBottom: 25 }}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Popular Near You 🔥</Text>
            <ScaleButton onPress={() => handleSeeAll('Meals')}><Text style={styles.seeAllText}>See All</Text></ScaleButton>
          </View>
          {loading && !refreshing ? <ActivityIndicator color={COLORS.primary} /> : (
            <View>
              <FlatList 
                  data={chunkMeals(filterList(popularMeals))} 
                  horizontal showsHorizontalScrollIndicator={false} 
                  contentContainerStyle={{ paddingHorizontal: SCREEN_PADDING }}
                  renderItem={renderMealColumn} 
                  keyExtractor={(_, index) => index.toString()}
                  ListEmptyComponent={<View style={{width: width - 40, alignItems: 'center', padding: 20}}><Text style={{color: COLORS.gray}}>No meals matching your criteria.</Text></View>}
              />
            </View>
          )}
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Available Restaurants 🍽️</Text></View>
          {loading && !refreshing ? (
             <ActivityIndicator color={COLORS.primary} style={{marginTop: 20}} />
          ) : (
            <View style={{ paddingHorizontal: SCREEN_PADDING }}>
              {filterList(allRestaurants).length > 0 ? (
                filterList(allRestaurants).map((item, index) => renderRestaurant(item, index))
              ) : (
                <View style={styles.emptyState}>
                    <MaterialCommunityIcons name="store-off" size={40} color={COLORS.lightGray} />
                    <Text style={{color: COLORS.gray, marginTop: 10}}>No restaurants found.</Text>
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
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: SCREEN_PADDING, paddingTop: 10, paddingBottom: 10 },
  deliverLabel: { fontSize: 12, color: COLORS.gray, fontWeight: '600', marginBottom: 2 },
  locRow: { flexDirection: 'row', alignItems: 'center' },
  locText: { fontSize: 16, fontWeight: '800', color: COLORS.dark, marginRight: 5, maxWidth: width * 0.7 },
  bellBtn: { padding: 8, backgroundColor: '#FFF', borderRadius: 12, elevation: 2, width: 44, height: 44, justifyContent: 'center', alignItems: 'center', position: 'relative' },
  bellBadge: { position: 'absolute', top: -4, right: -4, backgroundColor: COLORS.danger, width: 18, height: 18, borderRadius: 9, justifyContent: 'center', alignItems: 'center', zIndex: 10 },
  bellBadgeText: { color: '#FFF', fontSize: 10, fontWeight: 'bold' },
  searchWrapper: { paddingHorizontal: SCREEN_PADDING, marginTop: 10, marginBottom: 15 },
  searchBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', borderRadius: 14, paddingHorizontal: 15, height: 50, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 3, elevation: 3 },
  input: { flex: 1, marginLeft: 10, fontSize: 16, color: COLORS.dark },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: SCREEN_PADDING, marginBottom: 15, alignItems: 'center' },
  sectionTitle: { fontSize: 20, fontWeight: '800', color: COLORS.dark },
  seeAllText: { fontSize: 14, fontWeight: 'bold', color: COLORS.primary },
  emptyState: { padding: 40, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFF', borderRadius: 12, marginVertical: 10 },
  
  promoBanner: { width: width * 0.75, marginRight: 15, borderRadius: 20, padding: 20, flexDirection: 'row', alignItems: 'center', elevation: 4, height: 140 },
  promoTag: { backgroundColor: 'rgba(255,255,255,0.2)', alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 5, marginBottom: 5 },
  promoTagText: { color: '#FFF', fontSize: 10, fontWeight: 'bold' },
  promoTitle: { fontSize: 22, fontWeight: '900', color: '#FFF' },
  promoDesc: { color: '#EEE', marginTop: 2 },
  
  catItem: { alignItems: 'center', marginRight: 20 },
  catCircle: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFF', elevation: 2, marginBottom: 8 },
  catCircleActive: { backgroundColor: COLORS.primary },
  catText: { fontSize: 12, color: COLORS.gray, fontWeight: '600' },
  catTextActive: { color: COLORS.dark, fontWeight: 'bold' },
  
  mealCardWrapper: { width: width * 0.45 }, 
  cineMealCard: { width: '100%', height: 235, borderRadius: 18, overflow: 'hidden', backgroundColor: COLORS.lightGray, elevation: 3, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 3 },
  cineHeartIcon: { position: 'absolute', top: 10, right: 10, zIndex: 10 },
  cineMealOverlay: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: COLORS.overlay, padding: 12 },
  cineMealTitle: { fontSize: 14, fontWeight: '800', color: '#FFF', marginBottom: 2 },
  cineMealRestaurant: { fontSize: 11, color: COLORS.lightGray, fontWeight: '600', marginBottom: 8 },
  cineMealMeta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  cineMealPrice: { fontSize: 14, fontWeight: '900', color: COLORS.primary },
  cineRatingBox: { flexDirection: 'row', alignItems: 'center', marginTop: 3 },
  cineRatingText: { fontSize: 11, fontWeight: 'bold', marginLeft: 3, color: '#FFF' },
  cineAddBtn: { backgroundColor: COLORS.primary, width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },

  bigResCardWrapper: { borderRadius: 20 },
  cineResCard: { width: '100%', height: 260, borderRadius: 20, overflow: 'hidden', backgroundColor: COLORS.dark, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 5, elevation: 5 },
  cineTopBadge: { position: 'absolute', top: 15, left: 15, backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 },
  cineTopBadgeText: { color: '#FFF', fontSize: 12, fontWeight: '800', letterSpacing: 0.5 },
  cineResOverlay: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: COLORS.overlay, padding: 16 },
  
  cineResHeaderContainer: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  cineResLogo: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFF', marginRight: 12, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.3)' },
  cineResHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 },
  cineResName: { fontSize: 20, fontWeight: '900', color: '#FFF', flex: 1, marginRight: 10 },
  cineResSlogan: { color: COLORS.gray, fontSize: 13, fontWeight: '500' },
  
  cineResMetaRow: { flexDirection: 'row', alignItems: 'center' },
  cineMetaItem: { flexDirection: 'row', alignItems: 'center', maxWidth: '40%' },
  cineMetaText: { color: '#FFF', fontSize: 13, fontWeight: '700', marginLeft: 6 },
  cineMetaDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: COLORS.gray, marginHorizontal: 12 },

  section: { marginTop: 10, paddingBottom: 20 }
});