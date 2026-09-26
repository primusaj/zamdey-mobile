import React, { useEffect, useState, useContext } from 'react';
import { 
  View, StyleSheet, ScrollView, FlatList, Image, StatusBar, 
  TouchableOpacity, Text, ActivityIndicator, Alert 
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';

import { CartContext } from '../context/CartContext';
import { getMenu, getRestaurants } from '../api/client'; 
import ScaleButton from '../components/ScaleButton';

const COLORS = { 
  primary: '#00B14F', dark: '#0A2533', background: '#F5F7FA', card: '#FFFFFF', 
  text: '#1C1C1C', gray: '#97A1A7', star: '#FFC107', red: '#FF4D4D', green: '#4CAF50', blue: '#2196F3'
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

export default function RestaurantMenuScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { addToCart, cartItems } = useContext(CartContext);

  const { restaurantId } = route.params || {};

  const [loading, setLoading] = useState(true);
  const [restaurant, setRestaurant] = useState(null);
  const [fullMenu, setFullMenu] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [activeCat, setActiveCat] = useState('All');
  const [dynamicCategories, setDynamicCategories] = useState(['All']);

  useEffect(() => {
    loadRestaurantData();
  }, [restaurantId]);

  const loadRestaurantData = async () => {
    if (!restaurantId) {
        Alert.alert("Error", "Could not load restaurant details.");
        navigation.goBack();
        return;
    }

    try {
      setLoading(true);
      const [allRestaurants, allMenu] = await Promise.all([getRestaurants(), getMenu()]);

      // 1. EXACT MAPPING FOR RESTAURANT (Accounting for raw DB fields and formatted ones)
      const targetRes = allRestaurants.find(r => String(r.id) === String(restaurantId));
      
      if (targetRes) {
        setRestaurant({
            id: targetRes.id,
            name: targetRes.name || targetRes.restaurant_name || "Unknown Vendor",
            // 🚨 Use our robust formatter on the images!
            image: formatImageUrl(targetRes.image || targetRes.cover_image), 
            logo: formatImageUrl(targetRes.logo || targetRes.logo_url), 
            slogan: targetRes.slogan || '', 
            description: targetRes.description || '',
            location: targetRes.location || targetRes.address || 'Bamenda', 
            rating: targetRes.rating !== null ? targetRes.rating : 4.8, 
            time: targetRes.time || targetRes.prep_time || '20-40 min', 
            deliveryFee: targetRes.deliveryFee || '1000 XAF', 
            isOpen: targetRes.is_open !== false // Defaults to true unless explicitly false
        });
      } else {
        Alert.alert("Error", "Restaurant not found.");
        navigation.goBack();
        return;
      }

      // 2. EXACT MAPPING FOR MENU ITEMS
      const restaurantMenu = (allMenu || [])
        .filter(item => {
            const resId = item.restaurant_id || item.restaurantId; 
            return String(resId) === String(restaurantId);
        })
        .map(item => {
          let stockStatus = true; 
          if (item.is_available === false || item.is_available === 0) stockStatus = false;
          else if (item.isAvailable === false || item.isAvailable === 0) stockStatus = false;

          return {
            id: item.id || item.menu_item_id,
            restaurant_id: restaurantId, 
            restaurant_name: targetRes.name || targetRes.restaurant_name,
            name: item.name, 
            description: item.description || 'No description available', 
            price: item.price, 
            // 🚨 Use our robust formatter on the meal images!
            image: formatImageUrl(item.image_url || item.image), 
            category: item.category || 'General',
            rating: item.rating || 4.5,
            isAvailable: stockStatus 
          };
        });

      setFullMenu(restaurantMenu);
      setMenuItems(restaurantMenu);

      // 3. GENERATE DYNAMIC CATEGORIES based on the vendor's actual food
      const categoriesSet = new Set(restaurantMenu.map(m => m.category || 'General'));
      setDynamicCategories(['All', ...Array.from(categoriesSet)]);

    } catch (error) {
      console.error("Failed to load restaurant profile:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeCat === 'All') {
      setMenuItems(fullMenu);
    } else {
      setMenuItems(fullMenu.filter(item => (item.category || 'General') === activeCat));
    }
  }, [activeCat, fullMenu]);

  const cartTotal = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  const renderMenuItem = ({ item, index }) => (
    <Animated.View entering={FadeInDown.delay(index * 100).duration(400)}>
      <ScaleButton 
        style={[styles.menuCard, !item.isAvailable && { opacity: 0.6 }]} 
        onPress={() => item.isAvailable && navigation.navigate('MealDetails', { meal: item })}
      >
        <View style={styles.menuInfo}>
          <Text style={styles.menuTitle}>{item.name}</Text>
          <Text style={styles.menuDesc} numberOfLines={2}>{item.description}</Text>
          <Text style={styles.menuPrice}>{item.price} XAF</Text>
          
          {!item.isAvailable && (
             <View style={styles.soldOutBadge}>
               <Text style={styles.soldOutText}>SOLD OUT</Text>
             </View>
          )}
        </View>
        
        <View style={styles.menuImageContainer}>
          <Image source={{ uri: item.image }} style={styles.menuImage} />
          {item.isAvailable && (
            <TouchableOpacity style={styles.addBtn} onPress={() => addToCart(item)}>
              <MaterialCommunityIcons name="plus" size={20} color="#FFF" />
            </TouchableOpacity>
          )}
        </View>
      </ScaleButton>
    </Animated.View>
  );

  if (loading || !restaurant) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
        
        {/* HERO SECTION */}
        <View style={styles.heroContainer}>
          <Image source={{ uri: restaurant.image }} style={styles.heroImage} />
          <LinearGradient colors={['transparent', 'rgba(0,0,0,0.9)']} style={styles.gradientOverlay} />

          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <MaterialCommunityIcons name="arrow-left" size={24} color="#FFF" />
          </TouchableOpacity>

          <View style={styles.heroContent}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
               <Image source={{ uri: restaurant.logo }} style={styles.heroLogo} />
               <View style={{ flex: 1 }}>
                 <Text style={styles.resName}>{restaurant.name}</Text>
                 {restaurant.slogan ? <Text style={styles.resSlogan}>{restaurant.slogan}</Text> : null}
               </View>
            </View>
            
            <View style={styles.addressRow}>
                <MaterialCommunityIcons name="map-marker" size={14} color={COLORS.primary} />
                <Text style={styles.addressText} numberOfLines={1}> {restaurant.location}</Text>
            </View>

            <View style={styles.resMetaRow}>
               <View style={[styles.badge, { backgroundColor: restaurant.isOpen ? COLORS.green : COLORS.red }]}>
                 <Text style={styles.badgeText}>{restaurant.isOpen ? 'OPEN' : 'CLOSED'}</Text>
               </View>

               <View style={styles.badge}>
                 <MaterialCommunityIcons name="star" size={12} color={COLORS.star} />
                 <Text style={styles.badgeText}> {restaurant.rating}</Text>
               </View>
               
               <View style={styles.badge}>
                 <MaterialCommunityIcons name="clock-outline" size={12} color="#FFF" />
                 <Text style={styles.badgeText}> {restaurant.time}</Text>
               </View>
            </View>
          </View>
        </View>

        {/* RESTAURANT DESCRIPTION (IF ANY) */}
        {restaurant.description ? (
            <View style={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 5 }}>
                <Text style={{ color: COLORS.gray, fontSize: 13, lineHeight: 20 }}>{restaurant.description}</Text>
            </View>
        ) : null}

        {/* DYNAMIC CATEGORIES */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catScroll}>
          {dynamicCategories.map((cat) => (
            <TouchableOpacity 
              key={cat} 
              style={[styles.catPill, activeCat === cat && styles.catPillActive]} 
              onPress={() => setActiveCat(cat)}
            >
              <Text style={[styles.catText, activeCat === cat && styles.catTextActive]}>{cat}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* MENU */}
        <View style={styles.menuContainer}>
          <Text style={styles.sectionTitle}>Menu ({menuItems.length})</Text>
          
          {menuItems.length > 0 ? (
            <FlatList 
              data={menuItems}
              scrollEnabled={false} 
              renderItem={renderMenuItem}
              keyExtractor={(item) => item.id ? item.id.toString() : Math.random().toString()}
            />
          ) : (
            <View style={styles.emptyState}>
              <MaterialCommunityIcons name="food-off" size={40} color={COLORS.gray} />
              <Text style={{color: COLORS.gray, marginTop: 10}}>No items in this category.</Text>
            </View>
          )}
        </View>

      </ScrollView>

      {/* FLOATING CART */}
      {cartCount > 0 && (
        <View style={styles.floatingContainer}>
          <ScaleButton style={styles.viewCartBtn} onPress={() => navigation.navigate('MainTabs', { screen: 'CartTab' })}>
            <View style={styles.cartCountCircle}>
              <Text style={styles.cartCountText}>{cartCount}</Text>
            </View>
            <Text style={styles.viewCartText}>View Basket</Text>
            <Text style={styles.cartTotalText}>{cartTotal} XAF</Text>
          </ScaleButton>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.background },
  
  heroContainer: { height: 320, width: '100%', position: 'relative' },
  heroImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  gradientOverlay: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 220 },
  backBtn: { position: 'absolute', top: 50, left: 20, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center', zIndex: 10 },
  
  heroContent: { position: 'absolute', bottom: 20, left: 20, right: 20 },
  heroLogo: { width: 55, height: 55, borderRadius: 27.5, backgroundColor: '#FFF', marginRight: 15, borderWidth: 2, borderColor: 'rgba(255,255,255,0.8)' },
  resName: { fontSize: 26, fontWeight: '900', color: '#FFF', textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 3 },
  resSlogan: { fontSize: 14, color: '#E2E8F0', fontWeight: '500', marginTop: 2 },
  addressRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, marginTop: 5 },
  addressText: { color: '#F8FAFC', fontSize: 13, fontWeight: '600', marginLeft: 4 },

  resMetaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  badge: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.25)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, marginRight: 8, marginBottom: 5 },
  badgeText: { color: '#FFF', fontSize: 11, fontWeight: 'bold' },

  catScroll: { paddingHorizontal: 20, paddingBottom: 10, marginTop: 20 },
  catPill: { paddingHorizontal: 20, paddingVertical: 8, borderRadius: 20, backgroundColor: '#FFF', marginRight: 10, borderWidth: 1, borderColor: '#EEE' },
  catPillActive: { backgroundColor: COLORS.dark, borderColor: COLORS.dark },
  catText: { color: COLORS.gray, fontWeight: '600' },
  catTextActive: { color: '#FFF', fontWeight: 'bold' },

  menuContainer: { flex: 1, backgroundColor: COLORS.background, paddingHorizontal: 20, paddingTop: 15 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: COLORS.dark, marginBottom: 15 },
  
  menuCard: { flexDirection: 'row', backgroundColor: COLORS.card, borderRadius: 16, padding: 12, marginBottom: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 5, elevation: 2 },
  menuInfo: { flex: 1, justifyContent: 'center', paddingRight: 10 },
  menuTitle: { fontSize: 16, fontWeight: '800', color: COLORS.dark, marginBottom: 4 },
  menuDesc: { fontSize: 12, color: COLORS.gray, marginBottom: 8, lineHeight: 18 },
  menuPrice: { fontSize: 15, fontWeight: '900', color: COLORS.primary },
  
  soldOutBadge: { marginTop: 5, backgroundColor: '#FFEBEE', alignSelf: 'flex-start', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  soldOutText: { color: COLORS.red, fontSize: 10, fontWeight: '900' },

  menuImageContainer: { width: 95, height: 95, position: 'relative' },
  menuImage: { width: '100%', height: '100%', borderRadius: 12, resizeMode: 'cover', backgroundColor: '#EEE' },
  addBtn: { position: 'absolute', bottom: -6, right: -6, width: 32, height: 32, borderRadius: 16, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 3, elevation: 4 },

  emptyState: { alignItems: 'center', marginTop: 40 },
  
  floatingContainer: { position: 'absolute', bottom: 30, left: 20, right: 20 },
  viewCartBtn: { backgroundColor: COLORS.primary, height: 56, borderRadius: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 6 },
  cartCountCircle: { width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(0,0,0,0.15)', justifyContent: 'center', alignItems: 'center' },
  cartCountText: { color: '#FFF', fontWeight: 'bold', fontSize: 12 },
  viewCartText: { color: '#FFF', fontSize: 16, fontWeight: 'bold' },
  cartTotalText: { color: '#FFF', fontSize: 15, fontWeight: 'bold' }
});