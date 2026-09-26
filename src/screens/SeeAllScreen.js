import React, { useState, useContext, useLayoutEffect } from 'react';
import { View, StyleSheet, FlatList, Image, TouchableOpacity, TextInput, Dimensions } from 'react-native';
import { Text, Surface, IconButton } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import Animated, { FadeInDown, Layout } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

// Contexts
import { CartContext } from '../context/CartContext';
import { FavoritesContext } from '../context/FavoritesContext';

// Components
import ScaleButton from '../components/ScaleButton';
import AnimatedHeart from '../components/AnimatedHeart';

const { width } = Dimensions.get('window');
const COLORS = { primary: '#00B14F', dark: '#0A2533', background: '#F5F7FA', white: '#FFF', gray: '#9CA3AF', red: '#FF4D4D', star: '#FFC107' };

export default function SeeAllScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  
  // 1. GET PARAMS
  const { title = 'Items', data = [], type = 'Meals' } = route.params || {};
  const isRestaurantMode = type === 'Restaurants';

  const { addToCart } = useContext(CartContext);
  const [searchQuery, setSearchQuery] = useState('');

  // Hide default header
  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation]);

  // 2. FILTER LOGIC
  const filteredData = data.filter(item => 
    item.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    (item.tags && item.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase()))) ||
    (item.category && item.category.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const handleAddToCart = (item) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    addToCart({ ...item, menu_item_id: item.menu_item_id || item.id });
  };

  // 3. RENDER ITEM LOGIC
  const renderItem = ({ item, index }) => {
    
    // --- 🏨 MODE 1: RESTAURANT CARD (Navigates to Menu) ---
    if (isRestaurantMode) {
      return (
        <Animated.View entering={FadeInDown.delay(index * 50).springify()} layout={Layout.springify()} style={{ marginBottom: 15 }}>
          <ScaleButton 
            onPress={() => navigation.navigate('Menu', { 
              restaurantId: item.id, 
              restaurantName: item.name,
              image: item.image,
              rating: item.rating,
              deliveryFee: item.deliveryFee,
              time: item.time
            })}
          >
            <Surface style={styles.restCard} elevation={2}>
              {/* Image Left */}
              <Image source={{ uri: item.image }} style={styles.restImage} />
              
              {/* Info Right */}
              <View style={styles.restContent}>
                <View style={styles.rowBetween}>
                   <Text style={styles.restName}>{item.name}</Text>
                   <View style={styles.ratingBox}>
                      <Text style={styles.ratingText}>{item.rating}</Text>
                      <MaterialCommunityIcons name="star" size={12} color={COLORS.star} />
                   </View>
                </View>

                <Text style={styles.tags}>{item.tags?.join(' • ')}</Text>

                <View style={styles.metaRow}>
                   <View style={styles.metaItem}>
                      <MaterialCommunityIcons name="clock-outline" size={14} color={COLORS.gray} />
                      <Text style={styles.metaText}>{item.time}</Text>
                   </View>
                   <View style={styles.metaItem}>
                      <MaterialCommunityIcons name="bike" size={14} color={COLORS.primary} />
                      <Text style={[styles.metaText, {color: COLORS.primary}]}>{item.deliveryFee}</Text>
                   </View>
                </View>
              </View>
            </Surface>
          </ScaleButton>
        </Animated.View>
      );
    }

    // --- 🍔 MODE 2: MEAL CARD (Navigates to MealDetails) ---
    return (
      <Animated.View entering={FadeInDown.delay(index * 50).springify()} layout={Layout.springify()} style={{ marginBottom: 15 }}>
        <ScaleButton 
          onPress={() => navigation.navigate('MealDetails', { meal: item })}
        >
          <Surface style={styles.mealCard} elevation={2}>
             <View style={styles.mealImageContainer}>
               <Image source={{ uri: item.image }} style={styles.mealImage} />
               <View style={styles.heartContainer}>
                 <AnimatedHeart item={item} />
               </View>
             </View>

             <View style={styles.mealContent}>
                <Text style={styles.mealName} numberOfLines={1}>{item.name}</Text>
                <Text style={styles.mealDesc} numberOfLines={1}>{item.description || item.category}</Text>
                
                <View style={styles.rowBetween}>
                  <Text style={styles.mealPrice}>{item.price} XAF</Text>
                  
                  <TouchableOpacity 
                    style={styles.addBtn} 
                    onPress={() => handleAddToCart(item)}
                    activeOpacity={0.8}
                  >
                     <MaterialCommunityIcons name="plus" size={20} color="#FFF" />
                  </TouchableOpacity>
                </View>
             </View>
          </Surface>
        </ScaleButton>
      </Animated.View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
           <ScaleButton onPress={() => navigation.goBack()} style={styles.backBtn}>
              <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.dark} />
           </ScaleButton>
           <Text style={styles.headerTitle}>{title}</Text>
           <View style={{width: 40}} /> 
        </View>

        {/* Search Bar */}
        <Surface style={styles.searchBar} elevation={1}>
           <MaterialCommunityIcons name="magnify" size={24} color={COLORS.gray} />
           <TextInput 
             style={styles.input}
             placeholder={`Search ${title.toLowerCase()}...`}
             placeholderTextColor={COLORS.gray}
             value={searchQuery}
             onChangeText={setSearchQuery}
           />
           {searchQuery.length > 0 && (
             <TouchableOpacity onPress={() => setSearchQuery('')}>
               <MaterialCommunityIcons name="close-circle" size={20} color={COLORS.gray} />
             </TouchableOpacity>
           )}
        </Surface>
      </View>

      {/* List Content */}
      <FlatList
        data={filteredData}
        renderItem={renderItem}
        keyExtractor={item => (item.id || item.menu_item_id).toString()}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyState}>
             <MaterialCommunityIcons name="food-off" size={60} color="#E0E0E0" />
             <Text style={styles.emptyText}>No items found</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  
  // Header
  header: { backgroundColor: '#FFF', paddingBottom: 15, borderBottomLeftRadius: 25, borderBottomRightRadius: 25, elevation: 4, zIndex: 10 },
  headerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 10 },
  headerTitle: { fontSize: 20, fontWeight: '800', color: COLORS.dark },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center' },

  searchBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F9FAFB', marginHorizontal: 20, marginTop: 15, borderRadius: 12, height: 50, paddingHorizontal: 15 },
  input: { flex: 1, marginLeft: 10, fontSize: 16, color: COLORS.dark, height: '100%' },

  list: { padding: 20, paddingBottom: 100 },

  // --- RESTAURANT CARD (Horizontal) ---
  restCard: { flexDirection: 'row', borderRadius: 16, backgroundColor: '#FFF', overflow: 'hidden', height: 110 },
  restImage: { width: 110, height: '100%', resizeMode: 'cover' },
  restContent: { flex: 1, padding: 12, justifyContent: 'center' },
  restName: { fontSize: 16, fontWeight: '800', color: COLORS.dark },
  
  ratingBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF8E1', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  ratingText: { fontWeight: 'bold', fontSize: 12, marginRight: 2, color: COLORS.dark },
  
  tags: { fontSize: 12, color: COLORS.gray, marginVertical: 6 },
  
  metaRow: { flexDirection: 'row', alignItems: 'center' },
  metaItem: { flexDirection: 'row', alignItems: 'center', marginRight: 15 },
  metaText: { fontSize: 12, fontWeight: '600', color: COLORS.gray, marginLeft: 4 },

  // --- MEAL CARD (Vertical / Detailed) ---
  mealCard: { borderRadius: 20, backgroundColor: '#FFF', overflow: 'hidden' },
  mealImageContainer: { height: 180, width: '100%', position: 'relative' },
  mealImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  heartContainer: { position: 'absolute', top: 10, right: 10, backgroundColor: '#FFF', borderRadius: 20, padding: 6, elevation: 2 },
  
  mealContent: { padding: 15 },
  mealName: { fontSize: 18, fontWeight: '800', color: COLORS.dark },
  mealDesc: { fontSize: 13, color: COLORS.gray, marginTop: 2, marginBottom: 10 },
  
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  mealPrice: { fontSize: 18, fontWeight: '900', color: COLORS.primary },
  
  addBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.dark, alignItems: 'center', justifyContent: 'center', elevation: 3 },

  // Empty State
  emptyState: { alignItems: 'center', marginTop: 100 },
  emptyText: { color: COLORS.gray, fontSize: 16, fontWeight: '600', marginTop: 10 },
});