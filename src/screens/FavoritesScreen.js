import React, { useContext } from 'react';
import { View, FlatList, StyleSheet, Image, Text, SafeAreaView } from 'react-native';
import { FavoritesContext } from '../context/FavoritesContext';
import { useNavigation } from '../navigation/Navigator';
import ScaleButton from '../components/ScaleButton';
import AnimatedHeart from '../components/AnimatedHeart';
import AppIcon from '../components/AppIcon';
import { normalizeMediaUrl } from '../api/client';

const COLORS = { primary: '#00B14F', dark: '#0A2533', background: '#F5F7FA', gray: '#97A1A7' };

export default function FavoritesScreen() {
  const navigation = useNavigation();
  const { favorites } = useContext(FavoritesContext);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>My Favorites</Text>
        <View style={styles.countBadge}>
          <Text style={styles.countText}>{favorites.length} Items</Text>
        </View>
      </View>

      {favorites.length === 0 ? (
        <View style={styles.emptyContainer}>
          <AppIcon name="heart-broken" size={72} color="#D1D5DB" />
          <Text style={styles.emptyText}>No favorites yet.</Text>
          <Text style={styles.emptySub}>Like food to see it here!</Text>
        </View>
      ) : (
        <FlatList
          data={favorites}
          keyExtractor={(item) => (item.menu_item_id || item.id).toString()}
          contentContainerStyle={{ padding: 20, paddingBottom: 100 }}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <ScaleButton
              activeScale={0.98}
              onPress={() => navigation.navigate('MealDetails', { meal: item })}
              style={styles.cardWrapper}
            >
              <View style={styles.card}>
                <Image source={{ uri: normalizeMediaUrl(item.image || item.image_url) }} style={styles.image} />
                <View style={styles.content}>
                  <Text style={styles.name} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.desc} numberOfLines={1}>
                    {item.category} • {item.rating} ★
                  </Text>
                  <Text style={styles.price}>{Number(item.price).toLocaleString()} XAF</Text>
                </View>
                <View style={styles.actionBtn}>
                  <AnimatedHeart item={item} size={22} />
                </View>
              </View>
            </ScaleButton>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: '#FFFFFF',
  },
  title: { fontSize: 22, fontWeight: '900', color: COLORS.dark },
  countBadge: {
    backgroundColor: '#E8F5E9',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
  },
  countText: { color: COLORS.primary, fontWeight: 'bold', fontSize: 12 },
  cardWrapper: { marginBottom: 14 },
  card: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 10,
    alignItems: 'center',
  },
  image: { width: 78, height: 78, borderRadius: 12, backgroundColor: '#EEEEEE' },
  content: { flex: 1, marginLeft: 14, justifyContent: 'center' },
  name: { fontSize: 16, fontWeight: '800', color: COLORS.dark, marginBottom: 4 },
  desc: { fontSize: 13, color: COLORS.gray, marginBottom: 6 },
  price: { fontSize: 15, fontWeight: '800', color: COLORS.primary },
  actionBtn: { padding: 8 },
  emptyContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 100 },
  emptyText: { fontSize: 18, fontWeight: 'bold', color: COLORS.gray, marginTop: 14 },
  emptySub: { fontSize: 14, color: '#9CA3AF', marginTop: 4 },
});
