import React, { useContext } from 'react';
import { View, FlatList, StyleSheet, Image, TouchableOpacity, StatusBar } from 'react-native';
import { Text, Surface, IconButton } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { FavoritesContext } from '../context/FavoritesContext';
import { useNavigation } from '@react-navigation/native';

// Import our new components
import ScaleButton from '../components/ScaleButton';
import AnimatedHeart from '../components/AnimatedHeart';

const COLORS = { primary: '#00B14F', dark: '#0A2533', background: '#F5F7FA', gray: '#97A1A7' };

export default function FavoritesScreen() {
  const navigation = useNavigation();
  const { favorites } = useContext(FavoritesContext); // ✅ Get live favorites

  const renderItem = ({ item }) => (
    <ScaleButton 
      activeScale={0.98}
      onPress={() => navigation.navigate('MealDetails', { meal: item })}
      style={styles.cardWrapper}
    >
      <Surface style={styles.card} elevation={2}>
        <Image source={{ uri: item.image }} style={styles.image} />
        <View style={styles.content}>
          <Text style={styles.name} numberOfLines={1}>{item.name}</Text>
          <Text style={styles.desc} numberOfLines={1}>{item.category} • {item.rating} ⭐</Text>
          <Text style={styles.price}>{item.price} XAF</Text>
        </View>
        
        {/* ✅ This Heart handles the "Unlike" / Remove logic automatically */}
        <View style={styles.actionBtn}>
          <AnimatedHeart item={item} size={26} />
        </View>
      </Surface>
    </ScaleButton>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.background} />
      
      <View style={styles.header}>
        <Text style={styles.title}>My Favorites</Text>
        <View style={styles.countBadge}>
          <Text style={styles.countText}>{favorites.length} Items</Text>
        </View>
      </View>

      {favorites.length === 0 ? (
        <View style={styles.emptyContainer}>
           <MaterialCommunityIcons name="heart-broken" size={80} color="#DDD" />
           <Text style={styles.emptyText}>No favorites yet.</Text>
           <Text style={styles.emptySub}>Like food to see it here!</Text>
        </View>
      ) : (
        <FlatList
          data={favorites}
          renderItem={renderItem}
          keyExtractor={(item) => item.menu_item_id.toString()}
          contentContainerStyle={{ padding: 20, paddingBottom: 100 }}
          showsVerticalScrollIndicator={false}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 15, backgroundColor: '#FFF' },
  title: { fontSize: 24, fontWeight: 'bold', color: COLORS.dark },
  countBadge: { backgroundColor: '#E8F5E9', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20 },
  countText: { color: COLORS.primary, fontWeight: 'bold', fontSize: 12 },
  
  cardWrapper: { marginBottom: 15 },
  card: { flexDirection: 'row', backgroundColor: '#FFF', borderRadius: 16, padding: 10, alignItems: 'center' },
  image: { width: 80, height: 80, borderRadius: 12, backgroundColor: '#EEE' },
  content: { flex: 1, marginLeft: 15, justifyContent: 'center' },
  name: { fontSize: 16, fontWeight: 'bold', color: COLORS.dark, marginBottom: 4 },
  desc: { fontSize: 13, color: COLORS.gray, marginBottom: 6 },
  price: { fontSize: 16, fontWeight: 'bold', color: COLORS.primary },
  
  actionBtn: { padding: 10 },

  emptyContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 100 },
  emptyText: { fontSize: 18, fontWeight: 'bold', color: COLORS.gray, marginTop: 15 },
  emptySub: { fontSize: 14, color: '#CCC', marginTop: 5 },
});