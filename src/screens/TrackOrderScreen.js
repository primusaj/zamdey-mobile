import React, { useState, useEffect, useContext, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
  SafeAreaView,
} from 'react-native';
import { useNavigation, useRoute, CommonActions } from '../navigation/Navigator';
import { trackOrderStatus, advanceOrderStep } from '../api/client';
import { CartContext } from '../context/CartContext';
import { FeedbackContext } from '../context/FeedbackContext';
import { NotificationContext } from '../context/NotificationContext';
import ScaleButton from '../components/ScaleButton';
import AppIcon from '../components/AppIcon';
import { THEME, TABULAR_NUMS, CARD_SHADOW, rf, IS_NATIVE_MOBILE } from '../constants/theme';

const DELIVERY_STEPS = [
  { step: 1, title: 'Order received', desc: 'Waiting for kitchen confirmation', icon: 'receipt' },
  { step: 2, title: 'Kitchen preparing', desc: 'Your meal is being cooked fresh', icon: 'chef-hat' },
  { step: 3, title: 'Locating rider', desc: 'Matching with nearest available rider', icon: 'radar' },
  { step: 4, title: 'Rider assigned', desc: 'Rider heading to kitchen pickup', icon: 'account-tie' },
  { step: 5, title: 'Out for delivery', desc: 'Meal is on the way to you', icon: 'moped' },
  { step: 6, title: 'Order delivered', desc: 'Enjoy your meal', icon: 'check-circle' },
];

const PICKUP_STEPS = [
  { step: 1, title: 'Order received', desc: 'Kitchen received your pickup order', icon: 'receipt' },
  { step: 2, title: 'Kitchen preparing', desc: 'Your meal is being prepared fresh', icon: 'chef-hat' },
  { step: 5, title: 'Ready for pick up', desc: 'Head to the kitchen counter', icon: 'store' },
  { step: 6, title: 'Picked up', desc: 'Order completed', icon: 'check-circle' },
];

export default function TrackOrderScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { orderId: paramOrderId } = route.params || {};
  const { activeOrderId, clearActiveOrder } = useContext(CartContext);
  const feedback = useContext(FeedbackContext);
  const { refreshNotifications } = useContext(NotificationContext) || {};
  const lastStepRef = useRef(null);

  const effectiveOrderId = paramOrderId || activeOrderId;

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [advancing, setAdvancing] = useState(false);

  useEffect(() => {
    if (!effectiveOrderId) {
      setLoading(false);
      return undefined;
    }

    let isMounted = true;
    const fetchStatus = async () => {
      const data = await trackOrderStatus(effectiveOrderId);
      if (isMounted && data?.order) {
        const nextStep = data.order.currentStep;
        if (lastStepRef.current !== null && nextStep !== lastStepRef.current) {
          refreshNotifications?.();
        }
        lastStepRef.current = nextStep;
        setOrder(data.order);
        if (data.order.status === 'DELIVERED') {
          clearActiveOrder();
        }
      }
      if (isMounted) setLoading(false);
    };

    fetchStatus();
    const interval = setInterval(fetchStatus, 5000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [effectiveOrderId, clearActiveOrder, refreshNotifications]);

  const isLocalSandboxOrder = String(effectiveOrderId || '').startsWith('ORD-');

  const handleAdvanceDemo = async () => {
    if (!effectiveOrderId || advancing) return;
    setAdvancing(true);
    try {
      const res = isLocalSandboxOrder
        ? await advanceOrderStep(effectiveOrderId)
        : await trackOrderStatus(effectiveOrderId);
      if (res?.order) {
        lastStepRef.current = res.order.currentStep;
        setOrder(res.order);
        refreshNotifications?.();
        if (res.order.status === 'DELIVERED') {
          clearActiveOrder();
        }
      }
    } finally {
      setAdvancing(false);
    }
  };

  const handleDone = () => {
    clearActiveOrder();
    navigation.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [{ name: 'MainTabs', params: { screen: 'HomeTab' } }],
      }),
    );
  };

  if (loading && !order) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={THEME.colors.primary} />
        <Text style={styles.loadingText}>Loading live order status...</Text>
      </SafeAreaView>
    );
  }

  if (!order) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <AppIcon name="moped" size={50} color={THEME.colors.inkSubtle} />
        <Text style={styles.emptyTitle}>No active order found</Text>
        <ScaleButton style={[styles.doneBtn, { marginTop: 20, width: 220 }]} onPress={handleDone}>
          <Text style={styles.doneBtnText}>Back to Home</Text>
        </ScaleButton>
      </SafeAreaView>
    );
  }

  const isPickup = order.delivery_mode === 'pickup' || order.delivery_address === 'PICKUP';
  const steps = isPickup ? PICKUP_STEPS : DELIVERY_STEPS;
  const currentStep = order.currentStep || 1;
  const isDelivered = order.status === 'DELIVERED' || currentStep >= 6;
  const showPin = currentStep >= 5;

  return (
    <SafeAreaView style={styles.container}>
      <View style={[styles.heroHeader, isDelivered && styles.heroHeaderDelivered]}>
        <View style={styles.topBar}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.topActionBtn}
            activeOpacity={0.8}
          >
            <AppIcon name="arrow-left" size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.ticketText}>Order #{order.ticket || order.id}</Text>
          <TouchableOpacity
            onPress={() =>
              feedback?.showAlert?.(
                'Need assistance?',
                'Submit a complaint or reach support if anything looks delayed.',
                [
                  { text: 'Close', style: 'cancel' },
                  {
                    text: 'Get Help',
                    onPress: () =>
                      navigation.navigate('Support', {
                        orderId: order.id,
                        ticket: order.ticket,
                      }),
                  },
                ],
              )
            }
            style={styles.topActionBtn}
            activeOpacity={0.8}
          >
            <AppIcon name="headset" size={19} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        <View style={styles.heroStatusBox}>
          <View style={styles.heroIconWrap}>
            <AppIcon
              name={isDelivered ? 'check-circle' : isPickup ? 'store' : 'moped'}
              size={28}
              color="#FFFFFF"
            />
          </View>
          <Text style={styles.heroStatusTitle}>
            {isPickup && currentStep === 5 ? 'Ready for pick up' : order.statusLabel || 'Preparing'}
          </Text>
          <Text style={styles.heroSubtitle}>
            {order.restaurant?.name} · {order.payment_status === 'PAID' ? 'Paid' : 'Cash due'}
          </Text>

          {!isDelivered && (
            <TouchableOpacity
              style={styles.refreshBtn}
              onPress={handleAdvanceDemo}
              disabled={advancing}
              activeOpacity={0.8}
            >
              <AppIcon name="refresh" size={14} color="#FFFFFF" />
              <Text style={styles.refreshText}>
                {advancing
                  ? 'Updating...'
                  : isLocalSandboxOrder
                    ? 'Simulate next stage'
                    : 'Refresh status'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
        <View style={[styles.pinCard, showPin ? styles.pinCardActive : styles.pinCardLocked]}>
          <View style={styles.pinHeader}>
            <AppIcon
              name={showPin ? 'lock' : 'shield-check'}
              size={16}
              color={showPin ? '#4ADE80' : '#94A3B8'}
            />
            <Text style={[styles.pinTitle, showPin && { color: '#4ADE80' }]}>
              {showPin ? 'Delivery PIN unlocked' : 'Delivery security PIN'}
            </Text>
          </View>
          <Text style={[styles.pinCode, showPin && { color: '#4ADE80' }]}>
            {showPin ? order.delivery_otp : '• • • •'}
          </Text>
          <Text style={styles.pinDesc}>
            {showPin
              ? 'Read this 4-digit code to confirm delivery handoff.'
              : 'PIN reveals automatically when your order is ready.'}
          </Text>
        </View>

        {!isPickup && currentStep >= 4 && order.rider && (
          <View style={[styles.riderCard, CARD_SHADOW]}>
            <View style={styles.riderAvatar}>
              <AppIcon name="account-tie" size={22} color={THEME.colors.ink} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.riderName}>{order.rider.name}</Text>
              <Text style={styles.riderPlate}>{order.rider.plate}</Text>
            </View>
            <TouchableOpacity
              style={[styles.contactIconBtn, { backgroundColor: THEME.colors.primarySoft }]}
              onPress={() => Linking.openURL(`tel:${order.rider.phone}`).catch(() => {})}
            >
              <AppIcon name="phone" size={18} color={THEME.colors.primaryDark} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.contactIconBtn, { backgroundColor: THEME.colors.infoSoft, marginLeft: 8 }]}
              onPress={() => Linking.openURL(order.rider.whatsapp).catch(() => {})}
            >
              <AppIcon name="whatsapp" size={18} color={THEME.colors.info} />
            </TouchableOpacity>
          </View>
        )}

        <View style={[styles.card, CARD_SHADOW]}>
          <Text style={styles.sectionTitle}>Live progress</Text>
          {steps.map((s, idx) => {
            const reached = currentStep >= s.step;
            const isCurrent =
              currentStep === s.step ||
              (isPickup &&
                idx < steps.length - 1 &&
                currentStep > s.step &&
                currentStep < steps[idx + 1].step);
            return (
              <View key={s.step} style={styles.stepRow}>
                <View style={styles.stepLeftCol}>
                  <View
                    style={[
                      styles.stepDot,
                      reached && styles.stepDotDone,
                      isCurrent && styles.stepDotCurrent,
                    ]}
                  >
                    <AppIcon
                      name={reached ? s.icon : 'clock-outline'}
                      size={14}
                      color={reached ? '#FFFFFF' : THEME.colors.inkSubtle}
                    />
                  </View>
                  {idx < steps.length - 1 && (
                    <View style={[styles.stepLine, reached && styles.stepLineDone]} />
                  )}
                </View>

                <View style={styles.stepRightCol}>
                  <Text style={[styles.stepTitle, reached && { color: THEME.colors.ink }]}>
                    {s.title}
                  </Text>
                  <Text style={styles.stepDesc}>{s.desc}</Text>
                </View>
              </View>
            );
          })}
        </View>

        <View style={[styles.card, CARD_SHADOW]}>
          <Text style={styles.sectionTitle}>Order summary</Text>
          {(order.items || []).map((it, i) => {
            const isString = typeof it === 'string';
            const qty = isString ? 1 : Number(it.quantity || 1);
            const label = isString ? it : `${qty}x ${it.name || it.menu_item?.name || 'Meal'}`;
            const unitPrice =
              !isString && it.price !== null && it.price !== undefined ? Number(it.price) : null;
            return (
              <View key={i} style={styles.receiptRow}>
                <Text style={styles.receiptItem}>{label}</Text>
                {unitPrice !== null && Number.isFinite(unitPrice) ? (
                  <Text style={styles.receiptPrice}>
                    {(unitPrice * qty).toLocaleString()} XAF
                  </Text>
                ) : null}
              </View>
            );
          })}
          <View style={styles.receiptDivider} />
          <View style={[styles.receiptRow, { marginBottom: 0 }]}>
            <Text style={styles.receiptTotalLabel}>
              Total ({order.payment_method || (order.payment_status === 'CASH_DUE' ? 'Cash' : 'MTN MoMo')})
            </Text>
            <Text style={styles.receiptTotalValue}>
              {Number(order.total_amount ?? order.total ?? 0).toLocaleString()} XAF
            </Text>
          </View>
        </View>

        {isDelivered && (
          <ScaleButton style={styles.doneBtn} onPress={handleDone}>
            <Text style={styles.doneBtnText}>Order Complete · Back Home</Text>
          </ScaleButton>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.colors.canvas },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: THEME.colors.canvas,
    padding: 24,
  },
  loadingText: { fontFamily: THEME.font, fontSize: rf(15.5), marginTop: 14, color: THEME.colors.inkMuted, fontWeight: '600' },
  emptyTitle: { fontFamily: THEME.font, fontSize: rf(20), fontWeight: '700', color: THEME.colors.ink, marginTop: 14 },
  heroHeader: {
    backgroundColor: THEME.colors.ink,
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 22,
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
  },
  heroHeaderDelivered: {
    backgroundColor: THEME.colors.primaryDark,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  topActionBtn: {
    width: THEME.hitTarget,
    height: THEME.hitTarget,
    borderRadius: THEME.radius.md,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ticketText: {
    fontFamily: THEME.font,
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: rf(15.5),
    ...TABULAR_NUMS,
  },
  heroStatusBox: { alignItems: 'center' },
  heroIconWrap: {
    width: 58,
    height: 58,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  heroStatusTitle: {
    fontFamily: THEME.font,
    fontSize: rf(23),
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  heroSubtitle: {
    fontFamily: THEME.font,
    fontSize: rf(14.5),
    color: 'rgba(255,255,255,0.84)',
    marginTop: 4,
    fontWeight: '500',
    textAlign: 'center',
  },
  refreshBtn: {
    marginTop: 12,
    minHeight: IS_NATIVE_MOBILE ? 44 : 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 15,
    borderRadius: 11,
  },
  refreshText: { fontFamily: THEME.font, color: '#FFFFFF', fontSize: rf(14), fontWeight: '700' },
  scrollBody: { padding: 20, paddingBottom: 56 },
  pinCard: { borderRadius: THEME.radius.lg, padding: 18, alignItems: 'center', marginBottom: 14 },
  pinCardLocked: { backgroundColor: THEME.colors.ink },
  pinCardActive: { backgroundColor: '#064E3B' },
  pinHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pinTitle: { fontFamily: THEME.font, color: '#94A3B8', fontSize: rf(13.5), fontWeight: '700' },
  pinCode: {
    fontFamily: THEME.font,
    fontSize: rf(32),
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 7,
    marginVertical: 6,
    ...TABULAR_NUMS,
  },
  pinDesc: { fontFamily: THEME.font, color: 'rgba(255,255,255,0.78)', fontSize: rf(13.5), textAlign: 'center' },
  riderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: THEME.radius.lg,
    padding: 14,
    marginBottom: 14,
  },
  riderAvatar: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: THEME.colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  riderName: { fontFamily: THEME.font, fontSize: rf(17), fontWeight: '700', color: THEME.colors.ink },
  riderPlate: { fontFamily: THEME.font, fontSize: rf(14), color: THEME.colors.inkMuted, fontWeight: '500', marginTop: 1 },
  contactIconBtn: {
    width: THEME.hitTarget,
    height: THEME.hitTarget,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: THEME.radius.lg,
    padding: 18,
    marginBottom: 14,
  },
  sectionTitle: {
    fontFamily: THEME.font,
    fontSize: rf(18),
    fontWeight: '700',
    color: THEME.colors.ink,
    marginBottom: 14,
  },
  stepRow: { flexDirection: 'row', minHeight: IS_NATIVE_MOBILE ? 58 : 54 },
  stepLeftCol: { alignItems: 'center', width: 32, marginRight: 12 },
  stepDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: THEME.colors.canvasAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotDone: { backgroundColor: THEME.colors.primaryDark },
  stepDotCurrent: { backgroundColor: THEME.colors.primary },
  stepLine: { width: 2, flex: 1, backgroundColor: THEME.colors.border, marginVertical: 4 },
  stepLineDone: { backgroundColor: THEME.colors.primary },
  stepRightCol: { flex: 1, minWidth: 0, paddingBottom: 14 },
  stepTitle: { fontFamily: THEME.font, fontSize: rf(15.5), fontWeight: '700', color: THEME.colors.inkMuted },
  stepDesc: { fontFamily: THEME.font, fontSize: rf(14), color: THEME.colors.inkMuted, marginTop: 2 },
  receiptRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 },
  receiptItem: { flex: 1, minWidth: 0, marginRight: 10, fontFamily: THEME.font, fontSize: rf(15), fontWeight: '500', color: THEME.colors.ink },
  receiptPrice: {
    fontFamily: THEME.font,
    fontSize: rf(15),
    fontWeight: '700',
    color: THEME.colors.ink,
    flexShrink: 0,
    ...TABULAR_NUMS,
  },
  receiptDivider: { height: 1, backgroundColor: THEME.colors.hairline, marginVertical: 10 },
  receiptTotalLabel: { flex: 1, minWidth: 0, marginRight: 10, fontFamily: THEME.font, fontSize: rf(16), fontWeight: '700', color: THEME.colors.ink },
  receiptTotalValue: {
    fontFamily: THEME.font,
    fontSize: rf(18),
    fontWeight: '800',
    color: THEME.colors.primaryDark,
    flexShrink: 0,
    ...TABULAR_NUMS,
  },
  doneBtn: {
    backgroundColor: THEME.colors.primary,
    height: IS_NATIVE_MOBILE ? 58 : 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  doneBtnText: { fontFamily: THEME.font, color: '#FFFFFF', fontWeight: '700', fontSize: rf(16) },
});
