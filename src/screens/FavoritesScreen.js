import React, { useContext } from 'react';
import { View, FlatList, StyleSheet, Image, Text, SafeAreaView } from 'react-native';
import { FavoritesContext } from '../context/FavoritesContext';
import { useNavigation } from '../navigation/Navigator';
import ScaleButton from '../components/ScaleButton';
import AnimatedHeart from '../components/AnimatedHeart';
import AppIcon from '../components/AppIcon';
import { THEME, TABULAR_NUMS, CARD_SHADOW } from '../constants/theme';
import { normalizeMediaUrl } from '../api/client';

export default function FavoritesScreen() {
  const navigation = useNavigation();
  const { favorites } = useContext(FavoritesContext);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Saved dishes</Text>
        <Text style={styles.countText}>
          {favorites.length} {favorites.length === 1 ? 'item' : 'items'}
        </Text>
      </View>

      {favorites.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View style={styles.emptyIconBox}>
            <AppIcon name="heart-outline" size={34} color={THEME.colors.inkSubtle} />
          </View>
          <Text style={styles.emptyText}>No saved dishes yet</Text>
          <Text style={styles.emptySub}>
            Tap the heart on any meal to save it here for quick reordering.
          </Text>
        </View>
      ) : (
        <FlatList
          data={favorites}
          keyExtractor={(item) => (item.menu_item_id || item.id).toString()}
          contentContainerStyle={{ padding: 20, paddingBottom: 96 }}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => {
            const media = normalizeMediaUrl(item.image || item.image_url, null);
            return (
              <ScaleButton
                activeScale={0.98}
                onPress={() => navigation.navigate('MealDetails', { meal: item })}
                style={styles.cardWrapper}
              >
                <View style={[styles.card, CARD_SHADOW]}>
                  {media ? (
                    <Image source={{ uri: media }} style={styles.image} />
                  ) : (
                    <View style={styles.imageFallback}>
                      <AppIcon name="food" size={24} color={THEME.colors.inkSubtle} />
                    </View>
                  )}
                  <View style={styles.content}>
                    <Text style={styles.name} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={styles.desc} numberOfLines={1}>
                      {item.category || 'Meal'} · ★ {item.rating || 4.5}
                    </Text>
                    <Text style={styles.price}>{Number(item.price).toLocaleString()} XAF</Text>
                  </View>
                  <AnimatedHeart item={item} size={18} />
                </View>
              </ScaleButton>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.colors.canvas },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    minHeight: 60,
    backgroundColor: THEME.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.hairline,
  },
  title: {
    fontFamily: THEME.font,
    fontSize: 20,
    fontWeight: '800',
    color: THEME.colors.ink,
    letterSpacing: -0.3,
  },
  countText: {
    fontFamily: THEME.font,
    color: THEME.colors.inkMuted,
    fontWeight: '600',
    fontSize: 13,
    ...TABULAR_NUMS,
  },
  cardWrapper: { marginBottom: 12 },
  card: {
    flexDirection: 'row',
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.lg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    padding: 12,
    alignItems: 'center',
  },
  image: {
    width: 74,
    height: 74,
    borderRadius: THEME.radius.md,
    backgroundColor: THEME.colors.surfaceSubtle,
  },
  imageFallback: {
    width: 74,
    height: 74,
    borderRadius: THEME.radius.md,
    backgroundColor: THEME.colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { flex: 1, marginLeft: 14, marginRight: 8, justifyContent: 'center' },
  name: {
    fontFamily: THEME.font,
    fontSize: 15.5,
    fontWeight: '700',
    color: THEME.colors.ink,
    marginBottom: 3,
  },
  desc: {
    fontFamily: THEME.font,
    fontSize: 12.5,
    color: THEME.colors.inkMuted,
    marginBottom: 6,
  },
  price: {
    fontFamily: THEME.font,
    fontSize: 14.5,
    fontWeight: '800',
    color: THEME.colors.primaryDark,
    ...TABULAR_NUMS,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 36,
    paddingBottom: 80,
  },
  emptyIconBox: {
    width: 68,
    height: 68,
    borderRadius: 22,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyText: {
    fontFamily: THEME.font,
    fontSize: 17,
    fontWeight: '700',
    color: THEME.colors.ink,
  },
  emptySub: {
    fontFamily: THEME.font,
    fontSize: 13.5,
    color: THEME.colors.inkMuted,
    marginTop: 6,
    textAlign: 'center',
    lineHeight: 20,
  },
});
