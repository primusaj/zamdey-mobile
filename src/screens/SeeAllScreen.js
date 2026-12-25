import React, { useState, useContext } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Text,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '../navigation/Navigator';
import { CartContext } from '../context/CartContext';
import ScaleButton from '../components/ScaleButton';
import AnimatedHeart from '../components/AnimatedHeart';
import AppIcon from '../components/AppIcon';
import ScreenHeader from '../components/ScreenHeader';
import RemoteImage from '../components/RemoteImage';
import { KeyboardSafeView, dismissKeyboard } from '../components/KeyboardUX';
import { THEME, TABULAR_NUMS, CARD_SHADOW, rf, IS_NATIVE_MOBILE } from '../constants/theme';
import { pickMediaUrl } from '../api/client';
import { mixMealsAcrossVendors } from '../utils/mealMix';

export default function SeeAllScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { title = 'Items', data = [], type = 'Meals' } = route.params || {};
  const isRestaurantMode = type === 'Restaurants';

  const { addToCart } = useContext(CartContext);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const filteredRaw = data.filter(
    (item) =>
      (item.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.restaurant_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.tags && item.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()))) ||
      (item.category && item.category.toLowerCase().includes(searchQuery.toLowerCase())),
  );
  const filteredData = isRestaurantMode ? filteredRaw : mixMealsAcrossVendors(filteredRaw);

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <ScreenHeader
        title={title}
        subtitle={`${filteredData.length} available`}
        onBack={() => navigation.goBack()}
      />

      <KeyboardSafeView>
        <View style={styles.searchWrap}>
          <View style={[styles.searchBar, searchFocused && styles.searchBarFocused]}>
            <AppIcon
              name="magnify"
              size={19}
              color={searchFocused ? THEME.colors.primary : THEME.colors.inkSubtle}
            />
            <TextInput
              style={styles.input}
              placeholder={`Search ${title.toLowerCase()}...`}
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

        <FlatList
          data={filteredData}
          keyExtractor={(item) => (item.id || item.menu_item_id).toString()}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <AppIcon name="food-off" size={48} color={THEME.colors.inkSubtle} />
            <Text style={styles.emptyText}>No matching items found</Text>
          </View>
        }
        renderItem={({ item }) => {
          const media = pickMediaUrl(item, ['cover_image', 'image', 'image_url', 'banner_url', 'photo_url', 'logo_url', 'logo']);
          const logoFallback = pickMediaUrl(item, ['logo_url', 'logo']);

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
                <View style={styles.restImageWrap}>
                  <RemoteImage
                    uri={media}
                    fallbackUri={logoFallback}
                    style={styles.restImage}
                    fallbackIcon="store"
                    fallbackIconSize={28}
                  />
                </View>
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
                <RemoteImage
                  uri={media}
                  style={styles.mealImage}
                  resizeMode="cover"
                  fallbackIcon="food"
                  fallbackIconSize={28}
                />
                <View style={styles.heartContainer}>
                  <AnimatedHeart item={item} size={15} />
                </View>
              </View>
              <View style={styles.mealContent}>
                <View>
                  <Text style={styles.mealName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.mealDesc} numberOfLines={1}>
                    {item.restaurant_name ? `${item.restaurant_name} · ` : ''}
                    {item.category || 'Dish'} · ★ {item.rating || 4.5}
                  </Text>
                  {item.description ? (
                    <Text style={styles.mealSnippet} numberOfLines={1}>
                      {item.description}
                    </Text>
                  ) : null}
                </View>
                <View style={styles.rowBetween}>
                  <Text style={styles.mealPrice} numberOfLines={1}>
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
      </KeyboardSafeView>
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
    height: IS_NATIVE_MOBILE ? 52 : 48,
    paddingLeft: 14,
    paddingRight: 6,
  },
  searchBarFocused: {
    backgroundColor: THEME.colors.surface,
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
  list: { padding: 20, paddingBottom: 70 },
  restCard: {
    flexDirection: 'row',
    borderRadius: THEME.radius.lg,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    overflow: 'hidden',
    minHeight: IS_NATIVE_MOBILE ? 116 : 108,
    marginBottom: 14,
  },
  restImageWrap: {
    width: 108,
    minHeight: IS_NATIVE_MOBILE ? 116 : 108,
    alignSelf: 'stretch',
    overflow: 'hidden',
    backgroundColor: THEME.colors.surfaceSubtle,
    flexShrink: 0,
  },
  restImage: { width: '100%', height: '100%' },
  restImageFallback: {
    width: 108,
    backgroundColor: THEME.colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restContent: { flex: 1, minWidth: 0, padding: 14, justifyContent: 'center' },
  restName: {
    fontFamily: THEME.font,
    fontSize: rf(18),
    fontWeight: '700',
    color: THEME.colors.ink,
    flex: 1,
    marginRight: 8,
  },
  tags: {
    fontFamily: THEME.font,
    fontSize: rf(14),
    color: THEME.colors.inkMuted,
    marginTop: 3,
    marginBottom: 8,
  },
  metaText: {
    fontFamily: THEME.font,
    fontSize: rf(13.5),
    fontWeight: '600',
    color: THEME.colors.primaryDark,
    ...TABULAR_NUMS,
  },
  mealCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: THEME.radius.lg,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    padding: 12,
    gap: 13,
    marginBottom: 12,
  },
  mealImageContainer: {
    width: 108,
    height: 108,
    borderRadius: THEME.radius.md,
    overflow: 'hidden',
    position: 'relative',
    flexShrink: 0,
    backgroundColor: THEME.colors.surfaceSubtle,
  },
  mealImage: { width: '100%', height: '100%' },
  mealImageFallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  heartContainer: { position: 'absolute', top: 6, right: 6 },
  mealContent: {
    flex: 1,
    minWidth: 0,
    minHeight: 108,
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  mealName: {
    fontFamily: THEME.font,
    fontSize: rf(16.5),
    fontWeight: '700',
    color: THEME.colors.ink,
    textTransform: 'capitalize',
  },
  mealDesc: {
    fontFamily: THEME.font,
    fontSize: rf(13),
    color: THEME.colors.inkMuted,
    marginTop: 2,
    ...TABULAR_NUMS,
  },
  mealSnippet: {
    fontFamily: THEME.font,
    fontSize: rf(13),
    color: THEME.colors.inkSecondary,
    marginTop: 4,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  mealPrice: {
    fontFamily: THEME.font,
    flex: 1,
    minWidth: 0,
    marginRight: 8,
    fontSize: rf(16),
    fontWeight: '800',
    color: THEME.colors.primaryDark,
    ...TABULAR_NUMS,
  },
  addBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: THEME.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  emptyState: { alignItems: 'center', marginTop: 80 },
  emptyText: {
    fontFamily: THEME.font,
    color: THEME.colors.inkMuted,
    fontSize: rf(16),
    fontWeight: '600',
    marginTop: 12,
  },
});
