import React, { useState, useEffect, useCallback, useContext } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Text,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  SafeAreaView,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '../navigation/Navigator';
import { getOrderHistory, getMenu, lookupOrderByReference, saveGuestOrderRecord } from '../api/client';
import { CartContext } from '../context/CartContext';
import { AuthContext } from '../context/AuthContext';
import { FeedbackContext } from '../context/FeedbackContext';
import { JAKARTA_FONT } from '../constants/typography';
import ScaleButton from '../components/ScaleButton';
import AppIcon from '../components/AppIcon';

const COLORS = {
  primary: '#00B14F',
  dark: '#0A2533',
  background: '#F5F7FA',
  white: '#FFFFFF',
  gray: '#9CA3AF',
  muted: '#64748B',
  border: '#E2E8F0',
  red: '#FF4D4D',
};

export default function OrderHistoryScreen() {
  const navigation = useNavigation();
  const { addToCart } = useContext(CartContext);
  const { user } = useContext(AuthContext);
  const feedback = useContext(FeedbackContext);

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lookupRef, setLookupRef] = useState('');
  const [lookingUp, setLookingUp] = useState(false);

  const loadHistory = useCallback(async () => {
    try {
      const data = await getOrderHistory();
      setOrders(Array.isArray(data) ? data : []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleLookup = async () => {
    const clean = lookupRef.trim();
    if (!clean || lookingUp) return;
    setLookingUp(true);
    try {
      const res = await lookupOrderByReference(clean);
      if (res?.order?.id) {
        await saveGuestOrderRecord(res.order.id, {
          ticket: res.order.ticket || res.order.ticket_number,
          restaurantName: res.order.restaurant?.name || res.order.restaurant?.restaurant_name,
          totalAmount: res.order.total_amount ?? res.order.total ?? 0,
        });
        setLookupRef('');
        navigation.navigate('TrackOrder', { orderId: res.order.id });
        loadHistory();
      } else {
        feedback?.showToast?.('No order found with that reference or ticket #.', 'error');
      }
    } finally {
      setLookingUp(false);
    }
  };

  const handleReorder = async (order) => {
    const allMenu = await getMenu();
    let added = 0;
    for (const item of order.items || []) {
      const found = allMenu.find((m) => String(m.id) === String(item.menu_item_id));
      if (found) {
        addToCart({
          ...found,
          menu_item_id: found.id,
          image: found.image_url,
          quantity: item.quantity || 1,
        });
        added += 1;
      }
    }
    if (added > 0) {
      navigation.navigate('Cart');
    } else if (order.restaurant_id) {
      navigation.navigate('RestaurantMenuScreen', { restaurantId: order.restaurant_id });
    } else {
      feedback?.showToast?.('Browse kitchens to start a fresh order.');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <AppIcon name="arrow-left" size={20} color={COLORS.dark} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{user ? 'Order History' : 'Track & My Orders'}</Text>
        <View style={{ width: 38 }} />
      </View>

      <View style={styles.lookupSection}>
        <View style={styles.lookupBar}>
          <AppIcon name="magnify" size={18} color={COLORS.muted} />
          <TextInput
            style={styles.lookupInput}
            placeholder="Track by Order ID or Ticket # (e.g. 4821)"
            placeholderTextColor={COLORS.gray}
            value={lookupRef}
            onChangeText={setLookupRef}
            onSubmitEditing={handleLookup}
            returnKeyType="search"
          />
          <TouchableOpacity
            style={[styles.lookupBtn, (!lookupRef.trim() || lookingUp) && { opacity: 0.5 }]}
            onPress={handleLookup}
            disabled={!lookupRef.trim() || lookingUp}
          >
            {lookingUp ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.lookupBtnText}>Track</Text>
            )}
          </TouchableOpacity>
        </View>

        {!user && (
          <View style={styles.guestNotice}>
            <Text style={styles.guestNoticeText}>
              Unregistered orders placed on this device appear automatically below.{' '}
            </Text>
            <TouchableOpacity
              onPress={async () => {
                await AsyncStorage.setItem(
                  'post_login_redirect',
                  JSON.stringify({ screen: 'OrderHistory' }),
                );
                navigation.navigate('Auth');
              }}
            >
              <Text style={styles.guestSyncLink}>Sign in to sync</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 6, paddingBottom: 60 }}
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
              <AppIcon name="receipt" size={58} color={COLORS.gray} />
              <Text style={styles.emptyTitle}>No orders found yet</Text>
              <Text style={styles.emptySub}>
                {user
                  ? 'Your completed and active orders will appear here.'
                  : 'Place an order or enter an order ticket number above to track delivery live.'}
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const isDelivered = item.status === 'DELIVERED';
            const isCancelled = item.status === 'CANCELLED';
            const resName =
              item.restaurant?.name || item.restaurant?.restaurant_name || 'Zamdey Vendor';
            const totalAmt = Number(item.total_amount ?? item.total ?? 0);
            const rawDate = item.created_at || item.date;
            const dateLabel = rawDate
              ? (() => {
                  const d = new Date(rawDate);
                  return Number.isNaN(d.getTime()) ? String(rawDate) : d.toLocaleDateString();
                })()
              : 'Recent';
            const paymentLabel =
              item.payment_status === 'PAID' || item.payment_status === 'IN_ESCROW'
                ? 'Paid'
                : item.payment_status === 'FAILED'
                  ? 'Payment Failed'
                  : 'Cash Due';

            return (
              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.resName} numberOfLines={1}>
                    {resName}
                  </Text>
                  <View
                    style={[
                      styles.statusBadge,
                      {
                        backgroundColor: isDelivered
                          ? '#DCFCE7'
                          : isCancelled
                            ? '#FEE2E2'
                            : '#FEF3C7',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        {
                          color: isDelivered ? '#166534' : isCancelled ? '#991B1B' : '#92400E',
                        },
                      ]}
                    >
                      {item.statusLabel || item.status}
                    </Text>
                  </View>
                </View>

                <Text style={styles.metaText}>
                  Order #{item.ticket || item.ticket_number || item.id} • {dateLabel} •{' '}
                  {paymentLabel}
                </Text>

                <View style={styles.itemsList}>
                  {(item.items || []).map((it, idx) => {
                    const lineText =
                      typeof it === 'string'
                        ? it
                        : `${it.quantity || 1}x ${it.name || it.menu_item?.name || 'Meal'}`;
                    return (
                      <Text key={idx} style={styles.itemLine}>
                        {lineText}
                      </Text>
                    );
                  })}
                </View>

                <View style={styles.cardFooter}>
                  <Text style={styles.totalText}>{totalAmt.toLocaleString()} XAF</Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TouchableOpacity
                      style={styles.helpSmallBtn}
                      onPress={() =>
                        navigation.navigate('Support', {
                          orderId: item.id,
                          ticket: item.ticket || item.ticket_number,
                        })
                      }
                    >
                      <Text style={styles.helpSmallText}>Report</Text>
                    </TouchableOpacity>
                    {!isDelivered && !isCancelled && (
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
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 14,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontFamily: JAKARTA_FONT, fontSize: 18, fontWeight: '800', color: COLORS.dark },
  lookupSection: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 8 },
  lookupBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingLeft: 12,
    paddingRight: 6,
    height: 48,
    gap: 8,
  },
  lookupInput: {
    fontFamily: JAKARTA_FONT,
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.dark,
  },
  lookupBtn: {
    backgroundColor: COLORS.dark,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  lookupBtnText: { fontFamily: JAKARTA_FONT, color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  guestNotice: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginTop: 10,
    backgroundColor: '#ECFDF5',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  guestNoticeText: { fontFamily: JAKARTA_FONT, fontSize: 12, color: '#334155', fontWeight: '500' },
  guestSyncLink: { fontFamily: JAKARTA_FONT, fontSize: 12, color: '#047857', fontWeight: '800' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyBox: { alignItems: 'center', paddingTop: 72, paddingHorizontal: 24 },
  emptyTitle: { fontFamily: JAKARTA_FONT, fontSize: 18, fontWeight: '800', color: COLORS.dark, marginTop: 14 },
  emptySub: { fontFamily: JAKARTA_FONT, fontSize: 13, color: COLORS.muted, marginTop: 6, textAlign: 'center', lineHeight: 19 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#EEF2F6',
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  resName: { fontFamily: JAKARTA_FONT, fontSize: 16, fontWeight: '800', color: COLORS.dark, flex: 1 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  statusText: { fontFamily: JAKARTA_FONT, fontSize: 11, fontWeight: '800' },
  metaText: { fontFamily: JAKARTA_FONT, fontSize: 12, color: COLORS.muted, marginTop: 4, marginBottom: 10 },
  itemsList: { backgroundColor: '#F8FAFC', borderRadius: 10, padding: 10, marginBottom: 12 },
  itemLine: { fontFamily: JAKARTA_FONT, fontSize: 13, color: COLORS.dark, fontWeight: '600', marginBottom: 2 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  totalText: { fontFamily: JAKARTA_FONT, fontSize: 16, fontWeight: '800', color: COLORS.dark },
  helpSmallBtn: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  helpSmallText: { fontFamily: JAKARTA_FONT, color: COLORS.dark, fontWeight: '700', fontSize: 12 },
  trackSmallBtn: {
    backgroundColor: '#0A2533',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  trackSmallText: { fontFamily: JAKARTA_FONT, color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
  reorderBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  reorderText: { fontFamily: JAKARTA_FONT, color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
});
