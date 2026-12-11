import React, { useState, useEffect, useCallback, useContext } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Text,
  ActivityIndicator,
  RefreshControl,
  SafeAreaView,
} from 'react-native';
import { useNavigation } from '../navigation/Navigator';
import { getOrderHistory, getMenu } from '../api/client';
import { CartContext } from '../context/CartContext';
import ScaleButton from '../components/ScaleButton';
import AppIcon from '../components/AppIcon';

const COLORS = {
  primary: '#00B14F',
  dark: '#0A2533',
  background: '#F5F7FA',
  white: '#FFFFFF',
  gray: '#9CA3AF',
  orange: '#FF9800',
  red: '#FF4D4D',
};

export default function OrderHistoryScreen() {
  const navigation = useNavigation();
  const { addToCart } = useContext(CartContext);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadHistory = useCallback(async () => {
    try {
      const data = await getOrderHistory();
      setOrders(data);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleReorder = async (order) => {
    const allMenu = await getMenu();
    for (const item of order.items || []) {
      const found = allMenu.find((m) => String(m.id) === String(item.menu_item_id));
      if (found) {
        addToCart({
          ...found,
          menu_item_id: found.id,
          image: found.image_url,
          quantity: item.quantity || 1,
        });
      }
    }
    navigation.navigate('Cart');
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <AppIcon name="arrow-left" size={20} color={COLORS.dark} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Order History</Text>
        <View style={{ width: 38 }} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={{ padding: 20, paddingBottom: 60 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadHistory();
              }}
              colors={[COLORS.primary]}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <AppIcon name="receipt" size={60} color={COLORS.gray} />
              <Text style={styles.emptyTitle}>No past orders yet</Text>
              <Text style={styles.emptySub}>Your completed and active orders will appear here.</Text>
            </View>
          }
          renderItem={({ item }) => {
            const isDelivered = item.status === 'DELIVERED';
            return (
              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.resName}>{item.restaurant?.name || 'Zamdey Vendor'}</Text>
                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: isDelivered ? '#DCFCE7' : '#FEF3C7' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        { color: isDelivered ? '#166534' : '#92400E' },
                      ]}
                    >
                      {item.statusLabel || item.status}
                    </Text>
                  </View>
                </View>

                <Text style={styles.metaText}>
                  Order #{item.ticket || item.id} •{' '}
                  {new Date(item.created_at).toLocaleDateString()} •{' '}
                  {item.payment_status === 'PAID' ? 'Paid' : 'Cash Due'}
                </Text>

                <View style={styles.itemsList}>
                  {(item.items || []).map((it, idx) => (
                    <Text key={idx} style={styles.itemLine}>
                      {it.quantity}x {it.name}
                    </Text>
                  ))}
                </View>

                <View style={styles.cardFooter}>
                  <Text style={styles.totalText}>
                    {Number(item.total_amount || 0).toLocaleString()} XAF
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TouchableOpacity
                      style={styles.helpSmallBtn}
                      onPress={() =>
                        navigation.navigate('Support', {
                          orderId: item.id,
                          ticket: item.ticket,
                        })
                      }
                    >
                      <Text style={styles.helpSmallText}>Report</Text>
                    </TouchableOpacity>
                    {!isDelivered && (
                      <TouchableOpacity
                        style={styles.trackSmallBtn}
                        onPress={() => navigation.navigate('TrackOrder', { orderId: item.id })}
                      >
                        <Text style={styles.trackSmallText}>Track</Text>
                      </TouchableOpacity>
                    )}
                    <ScaleButton style={styles.reorderBtn} onPress={() => handleReorder(item)}>
                      <Text style={styles.reorderText}>Reorder</Text>
                    </ScaleButton>
                  </View>
                </View>
              </View>
            );
          }}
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
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 19, fontWeight: '900', color: COLORS.dark },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyBox: { alignItems: 'center', paddingTop: 80 },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: COLORS.dark, marginTop: 14 },
  emptySub: { fontSize: 13, color: COLORS.gray, marginTop: 6, textAlign: 'center' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 16, marginBottom: 14 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  resName: { fontSize: 16, fontWeight: '800', color: COLORS.dark },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  statusText: { fontSize: 11, fontWeight: '800' },
  metaText: { fontSize: 12, color: '#64748B', marginTop: 4, marginBottom: 10 },
  itemsList: { backgroundColor: '#F8FAFC', borderRadius: 10, padding: 10, marginBottom: 12 },
  itemLine: { fontSize: 13, color: COLORS.dark, fontWeight: '600', marginBottom: 2 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  totalText: { fontSize: 16, fontWeight: '900', color: COLORS.dark },
  helpSmallBtn: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  helpSmallText: { color: COLORS.dark, fontWeight: '800', fontSize: 12 },
  trackSmallBtn: {
    backgroundColor: '#0A2533',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  trackSmallText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
  reorderBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  reorderText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
});
