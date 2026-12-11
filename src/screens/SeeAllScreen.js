import React, { useState, useContext } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  Image,
  TouchableOpacity,
  TextInput,
  Text,
  SafeAreaView,
} from 'react-native';
import { useNavigation, useRoute } from '../navigation/Navigator';
import { CartContext } from '../context/CartContext';
import ScaleButton from '../components/ScaleButton';
import AnimatedHeart from '../components/AnimatedHeart';
import AppIcon from '../components/AppIcon';

const COLORS = {
  primary: '#00B14F',
  dark: '#0A2533',
  background: '#F5F7FA',
  white: '#FFFFFF',
  gray: '#9CA3AF',
  star: '#FFC107',
};

export default function SeeAllScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { title = 'Items', data = [], type = 'Meals' } = route.params || {};
  const isRestaurantMode = type === 'Restaurants';

  const { addToCart } = useContext(CartContext);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredData = data.filter(
    (item) =>
      (item.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.tags && item.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()))) ||
      (item.category && item.category.toLowerCase().includes(searchQuery.toLowerCase())),
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <ScaleButton onPress={() => navigation.goBack()} style={styles.backBtn}>
            <AppIcon name="arrow-left" size={20} color={COLORS.dark} />
          </ScaleButton>
          <Text style={styles.headerTitle}>{title}</Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.searchBar}>
          <AppIcon name="magnify" size={20} color={COLORS.gray} />
          <TextInput
            style={styles.input}
            placeholder={`Search ${title.toLowerCase()}...`}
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

      <FlatList
        data={filteredData}
        keyExtractor={(item) => (item.id || item.menu_item_id).toString()}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <AppIcon name="food-off" size={56} color="#E0E0E0" />
            <Text style={styles.emptyText}>No items found</Text>
          </View>
        }
        renderItem={({ item }) => {
          if (isRestaurantMode) {
            return (
              <View style={{ marginBottom: 14 }}>
                <ScaleButton
                  onPress={() =>
                    navigation.navigate('RestaurantMenuScreen', {
                      restaurantId: item.id,
                      restaurantName: item.name,
                    })
                  }
                >
                  <View style={styles.restCard}>
                    <Image source={{ uri: item.image }} style={styles.restImage} />
                    <View style={styles.restContent}>
                      <View style={styles.rowBetween}>
                        <Text style={styles.restName} numberOfLines={1}>
                          {item.name}
                        </Text>
                        <View style={styles.ratingBox}>
                          <Text style={styles.ratingText}>{item.rating}</Text>
                          <AppIcon name="star" size={12} color={COLORS.star} filled />
                        </View>
                      </View>
                      <Text style={styles.tags} numberOfLines={1}>
                        {(item.tags || []).join(' • ')}
                      </Text>
                      <View style={styles.metaRow}>
                        <View style={styles.metaItem}>
                          <AppIcon name="clock-outline" size={14} color={COLORS.gray} />
                          <Text style={styles.metaText}>{item.time}</Text>
                        </View>
                        <View style={styles.metaItem}>
                          <AppIcon name="bike" size={14} color={COLORS.primary} />
                          <Text style={[styles.metaText, { color: COLORS.primary }]}>
                            {item.deliveryFee}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </View>
                </ScaleButton>
              </View>
            );
          }

          return (
            <View style={{ marginBottom: 14 }}>
              <ScaleButton onPress={() => navigation.navigate('MealDetails', { meal: item })}>
                <View style={styles.mealCard}>
                  <View style={styles.mealImageContainer}>
                    <Image source={{ uri: item.image }} style={styles.mealImage} />
                    <View style={styles.heartContainer}>
                      <AnimatedHeart item={item} />
                    </View>
                  </View>
                  <View style={styles.mealContent}>
                    <Text style={styles.mealName} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={styles.mealDesc} numberOfLines={1}>
                      {item.description || item.category}
                    </Text>
                    <View style={styles.rowBetween}>
                      <Text style={styles.mealPrice}>
                        {Number(item.price).toLocaleString()} XAF
                      </Text>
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
                    </View>
                  </View>
                </View>
              </ScaleButton>
            </View>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    backgroundColor: '#FFFFFF',
    paddingBottom: 15,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  headerTitle: { fontSize: 19, fontWeight: '800', color: COLORS.dark },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    marginHorizontal: 20,
    marginTop: 14,
    borderRadius: 12,
    height: 46,
    paddingHorizontal: 14,
  },
  input: { flex: 1, marginLeft: 10, fontSize: 15, color: COLORS.dark },
  list: { padding: 20, paddingBottom: 80 },
  restCard: { flexDirection: 'row', borderRadius: 16, backgroundColor: '#FFFFFF', overflow: 'hidden', height: 108 },
  restImage: { width: 108, height: '100%', resizeMode: 'cover' },
  restContent: { flex: 1, padding: 12, justifyContent: 'center' },
  restName: { fontSize: 16, fontWeight: '800', color: COLORS.dark, flex: 1, marginRight: 8 },
  ratingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF8E1',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  ratingText: { fontWeight: 'bold', fontSize: 12, marginRight: 3, color: COLORS.dark },
  tags: { fontSize: 12, color: COLORS.gray, marginVertical: 6 },
  metaRow: { flexDirection: 'row', alignItems: 'center' },
  metaItem: { flexDirection: 'row', alignItems: 'center', marginRight: 14 },
  metaText: { fontSize: 12, fontWeight: '600', color: COLORS.gray, marginLeft: 4 },
  mealCard: { borderRadius: 18, backgroundColor: '#FFFFFF', overflow: 'hidden' },
  mealImageContainer: { height: 170, width: '100%', position: 'relative' },
  mealImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  heartContainer: { position: 'absolute', top: 10, right: 10 },
  mealContent: { padding: 14 },
  mealName: { fontSize: 17, fontWeight: '800', color: COLORS.dark },
  mealDesc: { fontSize: 12, color: COLORS.gray, marginTop: 2, marginBottom: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  mealPrice: { fontSize: 17, fontWeight: '900', color: COLORS.primary },
  addBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.dark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyState: { alignItems: 'center', marginTop: 80 },
  emptyText: { color: COLORS.gray, fontSize: 16, fontWeight: '600', marginTop: 10 },
});
