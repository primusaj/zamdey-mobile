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
import ScreenHeader from '../components/ScreenHeader';
import { THEME, TABULAR_NUMS, CARD_SHADOW } from '../constants/theme';
import { normalizeMediaUrl } from '../api/client';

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
      <ScreenHeader
        title={title}
        subtitle={`${filteredData.length} available`}
        onBack={() => navigation.goBack()}
      />

      <View style={styles.searchWrap}>
        <View style={styles.searchBar}>
          <AppIcon name="magnify" size={19} color={THEME.colors.inkSubtle} />
          <TextInput
            style={styles.input}
            placeholder={`Search ${title.toLowerCase()}...`}
            placeholderTextColor={THEME.colors.inkSubtle}
            value={searchQuery}
            onChangeText={setSearchQuery}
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

      <FlatList
        data={filteredData}
        keyExtractor={(item) => (item.id || item.menu_item_id).toString()}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <AppIcon name="food-off" size={48} color={THEME.colors.inkSubtle} />
            <Text style={styles.emptyText}>No matching items found</Text>
          </View>
        }
        renderItem={({ item }) => {
          const media = normalizeMediaUrl(item.image || item.image_url, null);

          if (isRestaurantMode) {
            return (
              <ScaleButton
                style={[styles.restCard, CARD_SHADOW]}
                onPress={() =>
                  navigation.navigate('RestaurantMenuScreen', {
                    restaurantId: item.id,
                    restaurantName: item.name,
                  })
                }
              >
                {media ? (
                  <Image source={{ uri: media }} style={styles.restImage} />
                ) : (
                  <View style={styles.restImageFallback}>
                    <AppIcon name="store" size={26} color={THEME.colors.inkSubtle} />
                  </View>
                )}
                <View style={styles.restContent}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.restName} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <AppIcon name="chevron-right" size={18} color={THEME.colors.inkSubtle} />
                  </View>
                  <Text style={styles.tags} numberOfLines={1}>
                    {item.slogan || (item.tags || []).join(' · ') || 'Local kitchen'}
                  </Text>
                  <Text style={styles.metaText} numberOfLines={1}>
                    ★ {item.rating} · {item.time} · {item.deliveryFee}
                  </Text>
                </View>
              </ScaleButton>
            );
          }

          return (
            <ScaleButton
              style={[styles.mealCard, CARD_SHADOW]}
              onPress={() => navigation.navigate('MealDetails', { meal: item })}
            >
              <View style={styles.mealImageContainer}>
                {media ? (
                  <Image source={{ uri: media }} style={styles.mealImage} />
                ) : (
                  <View style={styles.mealImageFallback}>
                    <AppIcon name="food" size={32} color={THEME.colors.inkSubtle} />
                  </View>
                )}
                <View style={styles.heartContainer}>
                  <AnimatedHeart item={item} size={18} />
                </View>
              </View>
              <View style={styles.mealContent}>
                <Text style={styles.mealName} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={styles.mealDesc} numberOfLines={1}>
                  {item.restaurant_name ? `${item.restaurant_name} · ` : ''}
                  {item.category || 'Dish'} · ★ {item.rating || 4.5}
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
                    activeOpacity={0.82}
                  >
                    <AppIcon name="plus" size={18} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>
              </View>
            </ScaleButton>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.colors.canvas },
  searchWrap: {
    backgroundColor: THEME.colors.surface,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.hairline,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.canvas,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: THEME.radius.md,
    height: 46,
    paddingLeft: 14,
    paddingRight: 6,
  },
  input: {
    fontFamily: THEME.font,
    flex: 1,
    marginLeft: 10,
    fontSize: 14.5,
    fontWeight: '500',
    color: THEME.colors.ink,
  },
  clearBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { padding: 20, paddingBottom: 70 },
  restCard: {
    flexDirection: 'row',
    borderRadius: THEME.radius.lg,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    overflow: 'hidden',
    minHeight: 104,
    marginBottom: 14,
  },
  restImage: { width: 104, height: '100%', resizeMode: 'cover' },
  restImageFallback: {
    width: 104,
    backgroundColor: THEME.colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restContent: { flex: 1, padding: 14, justifyContent: 'center' },
  restName: {
    fontFamily: THEME.font,
    fontSize: 16,
    fontWeight: '700',
    color: THEME.colors.ink,
    flex: 1,
    marginRight: 8,
  },
  tags: {
    fontFamily: THEME.font,
    fontSize: 12.5,
    color: THEME.colors.inkMuted,
    marginTop: 3,
    marginBottom: 8,
  },
  metaText: {
    fontFamily: THEME.font,
    fontSize: 12,
    fontWeight: '600',
    color: THEME.colors.primaryDark,
    ...TABULAR_NUMS,
  },
  mealCard: {
    borderRadius: THEME.radius.lg,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    overflow: 'hidden',
    marginBottom: 16,
  },
  mealImageContainer: {
    height: 166,
    width: '100%',
    position: 'relative',
    backgroundColor: THEME.colors.surfaceSubtle,
  },
  mealImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  mealImageFallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  heartContainer: { position: 'absolute', top: 10, right: 10 },
  mealContent: { padding: 14 },
  mealName: {
    fontFamily: THEME.font,
    fontSize: 16.5,
    fontWeight: '700',
    color: THEME.colors.ink,
  },
  mealDesc: {
    fontFamily: THEME.font,
    fontSize: 12.5,
    color: THEME.colors.inkMuted,
    marginTop: 3,
    marginBottom: 10,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  mealPrice: {
    fontFamily: THEME.font,
    fontSize: 16,
    fontWeight: '800',
    color: THEME.colors.primaryDark,
    ...TABULAR_NUMS,
  },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: THEME.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyState: { alignItems: 'center', marginTop: 80 },
  emptyText: {
    fontFamily: THEME.font,
    color: THEME.colors.inkMuted,
    fontSize: 15,
    fontWeight: '600',
    marginTop: 12,
  },
});
