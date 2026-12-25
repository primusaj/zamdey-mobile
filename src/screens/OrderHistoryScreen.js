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
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '../navigation/Navigator';
import { getOrderHistory, getMenu, lookupOrderByReference, saveGuestOrderRecord } from '../api/client';
import { CartContext } from '../context/CartContext';
import { AuthContext } from '../context/AuthContext';
import { FeedbackContext } from '../context/FeedbackContext';
import ScaleButton from '../components/ScaleButton';
import AppIcon from '../components/AppIcon';
import ScreenHeader from '../components/ScreenHeader';
import { KeyboardSafeView, dismissKeyboard } from '../components/KeyboardUX';
import { THEME, TABULAR_NUMS, CARD_SHADOW, rf, rlh, IS_NATIVE_MOBILE } from '../constants/theme';
import { getPaymentStatusMeta } from '../utils/paymentStatus';

export default function OrderHistoryScreen() {
  const navigation = useNavigation();
  const { replaceCartWithItems } = useContext(CartContext);
  const { user } = useContext(AuthContext);
  const feedback = useContext(FeedbackContext);

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lookupRef, setLookupRef] = useState('');
  const [lookupFocused, setLookupFocused] = useState(false);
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
    const orderResId = order.restaurant_id ?? order.restaurant?.id ?? null;
    const orderResName =
      order.restaurant?.restaurant_name ||
      order.restaurant?.name ||
      'Zamdey Vendor';

    const reorderItems = [];
    for (const item of order.items || []) {
      const found = (allMenu || []).find(
        (m) => String(m.id) === String(item.menu_item_id || item.id),
      );
      if (found) {
        reorderItems.push({
          ...found,
          menu_item_id: found.id,
          restaurant_id: found.restaurant_id ?? found.restaurantId ?? orderResId,
          restaurant_name: found.restaurant_name || orderResName,
          image: found.image_url || found.image,
          quantity: Math.max(1, Number(item.quantity || 1)),
        });
      }
    }

    if (reorderItems.length > 0) {
      replaceCartWithItems(reorderItems, {
        onSuccess: () => navigation.navigate('Cart'),
      });
    } else if (orderResId) {
      feedback?.showToast?.('Previous dishes unavailable — opening kitchen menu.');
      navigation.navigate('RestaurantMenuScreen', {
        restaurantId: orderResId,
        restaurantName: orderResName,
      });
    } else {
      feedback?.showToast?.('Browse kitchens to start a fresh order.');
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <ScreenHeader
        title={user ? 'Order History' : 'Track & My Orders'}
        onBack={() => navigation.goBack()}
      />

      <KeyboardSafeView>
        <View style={styles.lookupSection}>
          <View style={[styles.lookupBar, lookupFocused && styles.lookupBarFocused]}>
            <AppIcon
              name="magnify"
              size={18}
              color={lookupFocused ? THEME.colors.primary : THEME.colors.inkSubtle}
            />
            <TextInput
              style={styles.lookupInput}
              placeholder="Track by Order ID or Ticket # (e.g. 4821)"
              placeholderTextColor={THEME.colors.inkSubtle}
              value={lookupRef}
              onChangeText={setLookupRef}
              onFocus={() => setLookupFocused(true)}
              onBlur={() => setLookupFocused(false)}
              onSubmitEditing={() => {
                dismissKeyboard();
                handleLookup();
              }}
              returnKeyType="search"
            />
            <TouchableOpacity
              style={[styles.lookupBtn, (!lookupRef.trim() || lookingUp) && { opacity: 0.45 }]}
              onPress={() => {
                dismissKeyboard();
                handleLookup();
              }}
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
                Orders placed on this device appear below.{' '}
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
            <ActivityIndicator size="large" color={THEME.colors.primary} />
          </View>
        ) : (
          <FlatList
            data={orders}
            keyExtractor={(item) => item.id.toString()}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 6, paddingBottom: 60 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadHistory();
              }}
              colors={[THEME.colors.primary]}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <AppIcon name="receipt" size={48} color={THEME.colors.inkSubtle} />
              <Text style={styles.emptyTitle}>No orders found yet</Text>
              <Text style={styles.emptySub}>
                {user
                  ? 'Your active and past orders will appear here.'
                  : 'Place an order or enter an order reference above to track delivery live.'}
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
            const payMeta = getPaymentStatusMeta(item);
            const refundAmt = Number(item.refund_amount || 0);
            const paymentLabel =
              refundAmt > 0 && payMeta.isRefunded
                ? `${payMeta.label} (${refundAmt.toLocaleString()} XAF)`
                : payMeta.label;
            const showRefundBtn = payMeta.canRefund && !payMeta.isRefundPending;

            const statusColor = isDelivered
              ? THEME.colors.primaryDark
              : isCancelled
                ? THEME.colors.danger
                : THEME.colors.warning;

            return (
              <View style={[styles.card, CARD_SHADOW]}>
                <View style={styles.rowBetween}>
                  <Text style={styles.resName} numberOfLines={1}>
                    {resName}
                  </Text>
                  <Text style={[styles.statusText, { color: statusColor }]}>
                    {item.statusLabel || item.status}
                  </Text>
                </View>

                <Text style={styles.metaText}>
                  #{item.ticket || item.ticket_number || item.id} · {dateLabel} ·{' '}
                  <Text style={{ color: payMeta.color, fontWeight: '700' }}>{paymentLabel}</Text>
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
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {showRefundBtn ? (
                      <TouchableOpacity
                        style={styles.helpSmallBtn}
                        onPress={() =>
                          navigation.navigate('Support', {
                            orderId: item.id,
                            ticket: item.ticket || item.ticket_number,
                            category: 'Payment Issue',
                            subject: `Refund Request · Order #${item.ticket || item.ticket_number || item.id}`,
                          })
                        }
                      >
                        <Text style={styles.helpSmallText}>Refund</Text>
                      </TouchableOpacity>
                    ) : (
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
                    )}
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
      </KeyboardSafeView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.colors.canvas },
  lookupSection: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 8 },
  lookupBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    paddingLeft: 14,
    paddingRight: 5,
    height: IS_NATIVE_MOBILE ? 56 : 52,
    gap: 8,
  },
  lookupBarFocused: {
    borderColor: THEME.colors.primary,
    borderWidth: 1.5,
  },
  lookupInput: {
    fontFamily: THEME.font,
    flex: 1,
    fontSize: rf(15.5),
    fontWeight: '500',
    color: THEME.colors.ink,
  },
  lookupBtn: {
    backgroundColor: THEME.colors.ink,
    minHeight: IS_NATIVE_MOBILE ? 44 : 40,
    paddingHorizontal: 15,
    borderRadius: 10,
    justifyContent: 'center',
  },
  lookupBtnText: { fontFamily: THEME.font, color: '#FFFFFF', fontSize: rf(14), fontWeight: '700' },
  guestNotice: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginTop: 10,
    backgroundColor: THEME.colors.primarySoft,
    borderWidth: 1,
    borderColor: THEME.colors.primaryBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  guestNoticeText: { fontFamily: THEME.font, fontSize: rf(14), color: THEME.colors.inkSecondary, fontWeight: '500' },
  guestSyncLink: { fontFamily: THEME.font, fontSize: rf(14), color: THEME.colors.primaryDark, fontWeight: '700' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyBox: { alignItems: 'center', paddingTop: 72, paddingHorizontal: 24 },
  emptyTitle: { fontFamily: THEME.font, fontSize: rf(19), fontWeight: '700', color: THEME.colors.ink, marginTop: 14 },
  emptySub: {
    fontFamily: THEME.font,
    fontSize: rf(15),
    color: THEME.colors.inkMuted,
    marginTop: 6,
    textAlign: 'center',
    lineHeight: rlh(22),
  },
  card: {
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.lg,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  resName: { fontFamily: THEME.font, fontSize: rf(18), fontWeight: '700', color: THEME.colors.ink, flex: 1, minWidth: 0 },
  statusText: { fontFamily: THEME.font, fontSize: rf(13.5), fontWeight: '700', flexShrink: 0 },
  metaText: {
    fontFamily: THEME.font,
    fontSize: rf(14),
    color: THEME.colors.inkMuted,
    marginTop: 4,
    marginBottom: 10,
    ...TABULAR_NUMS,
  },
  itemsList: {
    paddingVertical: 10,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: THEME.colors.hairline,
    marginBottom: 12,
  },
  itemLine: { fontFamily: THEME.font, fontSize: rf(15), color: THEME.colors.inkSecondary, fontWeight: '500', marginBottom: 3 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 },
  totalText: {
    fontFamily: THEME.font,
    fontSize: rf(18),
    fontWeight: '800',
    color: THEME.colors.ink,
    ...TABULAR_NUMS,
  },
  helpSmallBtn: {
    backgroundColor: THEME.colors.canvas,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    minHeight: IS_NATIVE_MOBILE ? 44 : 40,
    paddingHorizontal: 13,
    borderRadius: 10,
    justifyContent: 'center',
  },
  helpSmallText: { fontFamily: THEME.font, color: THEME.colors.ink, fontWeight: '600', fontSize: rf(14) },
  trackSmallBtn: {
    backgroundColor: THEME.colors.ink,
    minHeight: IS_NATIVE_MOBILE ? 44 : 40,
    paddingHorizontal: 15,
    borderRadius: 10,
    justifyContent: 'center',
  },
  trackSmallText: { fontFamily: THEME.font, color: '#FFFFFF', fontWeight: '700', fontSize: rf(14) },
  reorderBtn: {
    backgroundColor: THEME.colors.primary,
    minHeight: IS_NATIVE_MOBILE ? 44 : 40,
    paddingHorizontal: 15,
    borderRadius: 10,
    justifyContent: 'center',
  },
  reorderText: { fontFamily: THEME.font, color: '#FFFFFF', fontWeight: '700', fontSize: rf(14) },
});
