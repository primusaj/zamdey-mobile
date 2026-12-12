import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  SafeAreaView,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '../navigation/Navigator';
import { getZones } from '../api/client';
import AppIcon from '../components/AppIcon';

const COLORS = { primary: '#00B14F', dark: '#0A2533', background: '#F5F7FA', card: '#FFFFFF', gray: '#9CA3AF' };

export default function ManualLocationScreen() {
  const navigation = useNavigation();
  const [searchText, setSearchText] = useState('');
  const [zones, setZones] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadZones = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getZones();
      setZones(Array.isArray(data) ? data : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadZones();
  }, [loadZones]);

  const handleSave = async (zone) => {
    if (!zone || !zone.id || !zone.name) return;
    const locObj = {
      address: zone.name,
      zone_id: String(zone.id),
      delivery_fee: zone.delivery_fee,
    };
    await AsyncStorage.multiSet([
      ['userLocation', JSON.stringify(locObj)],
      ['hasOpenedApp', 'true'],
      ['hasSeenOnboarding', 'true'],
    ]);
    navigation.replace('MainTabs');
  };

  const filtered = zones.filter((z) =>
    (z.name || '').toLowerCase().includes(searchText.toLowerCase()),
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <AppIcon name="arrow-left" size={22} color={COLORS.dark} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Delivery Zones</Text>
        <TouchableOpacity onPress={loadZones} style={styles.backBtn}>
          <AppIcon name="refresh" size={18} color={COLORS.dark} />
        </TouchableOpacity>
      </View>

      <View style={styles.content}>
        <View style={styles.inputBox}>
          <AppIcon name="magnify" size={20} color="#888888" />
          <TextInput
            style={styles.input}
            placeholder="Search active zones..."
            placeholderTextColor="#9CA3AF"
            value={searchText}
            onChangeText={setSearchText}
          />
          {searchText.length > 0 && (
            <TouchableOpacity onPress={() => setSearchText('')}>
              <AppIcon name="close-circle" size={18} color="#9CA3AF" />
            </TouchableOpacity>
          )}
        </View>

        <Text style={styles.sectionTitle}>Active Serviced Zones ({filtered.length})</Text>

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.statusText}>Loading zones from backend...</Text>
          </View>
        ) : (
          <FlatList
            data={filtered}
            keyExtractor={(item) => item.id.toString()}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.centerBox}>
                <AppIcon name="map-marker-off" size={44} color={COLORS.gray} />
                <Text style={styles.emptyTitle}>No matching active zones</Text>
                <Text style={styles.statusText}>
                  Only zones configured in the admin dashboard are available for delivery.
                </Text>
              </View>
            }
            renderItem={({ item }) => (
              <TouchableOpacity style={styles.cityRow} onPress={() => handleSave(item)}>
                <View style={styles.iconBox}>
                  <AppIcon name="map-marker-outline" size={20} color={COLORS.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cityText}>{item.name}</Text>
                  <Text style={styles.feeText}>
                    Delivery Fee: {Number(item.delivery_fee || 0).toLocaleString()} XAF
                  </Text>
                </View>
                <AppIcon name="chevron-right" size={20} color="#CCCCCC" />
              </TouchableOpacity>
            )}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.card,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '800', color: COLORS.dark },
  content: { padding: 20, flex: 1 },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    paddingHorizontal: 14,
    height: 50,
    borderRadius: 12,
    marginBottom: 20,
  },
  input: { flex: 1, marginLeft: 10, fontSize: 15, color: COLORS.dark },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#888888',
    marginBottom: 14,
    textTransform: 'uppercase',
  },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 50, paddingHorizontal: 20 },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: COLORS.dark, marginTop: 12 },
  statusText: { fontSize: 13, color: COLORS.gray, textAlign: 'center', marginTop: 8, lineHeight: 19 },
  cityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F0FDF4',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  cityText: { fontSize: 15, fontWeight: '700', color: COLORS.dark },
  feeText: { fontSize: 12, color: '#64748B', marginTop: 2 },
});
