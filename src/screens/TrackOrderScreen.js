import React, { useState, useEffect, useContext, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
  Animated,
  SafeAreaView,
} from 'react-native';
import { useNavigation, useRoute, CommonActions } from '../navigation/Navigator';
import { trackOrderStatus, advanceOrderStep } from '../api/client';
import { CartContext } from '../context/CartContext';
import { FeedbackContext } from '../context/FeedbackContext';
import { NotificationContext } from '../context/NotificationContext';
import ScaleButton from '../components/ScaleButton';
import GradientBox from '../components/GradientBox';
import AppIcon from '../components/AppIcon';

const COLORS = {
  primary: '#00B14F',
  dark: '#0A2533',
  background: '#F5F7FA',
  white: '#FFFFFF',
  gray: '#9CA3AF',
  orange: '#FF7900',
  neonGreen: '#00FF66',
};

const DELIVERY_STEPS = [
  { step: 1, title: 'Order Received', desc: 'Waiting for restaurant confirmation', icon: 'receipt' },
  { step: 2, title: 'Kitchen Preparing', desc: 'Your meal is being cooked fresh', icon: 'chef-hat' },
  { step: 3, title: 'Locating Rider', desc: 'Connecting with nearest available rider', icon: 'radar' },
  { step: 4, title: 'Rider Assigned', desc: 'Rider heading to pickup location', icon: 'account-tie' },
  { step: 5, title: 'Out for Delivery', desc: 'Food is on the way to your doorstep', icon: 'moped' },
  { step: 6, title: 'Order Delivered', desc: 'Enjoy your meal!', icon: 'check-circle' },
];

const PICKUP_STEPS = [
  { step: 1, title: 'Order Received', desc: 'Restaurant received your pickup order', icon: 'receipt' },
  { step: 2, title: 'Kitchen Preparing', desc: 'Your meal is being prepared fresh', icon: 'chef-hat' },
  { step: 5, title: 'Ready for Pick Up', desc: 'Head to the restaurant counter', icon: 'store' },
  { step: 6, title: 'Picked Up', desc: 'Order completed. Enjoy your meal!', icon: 'check-circle' },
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

  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.08, duration: 900, useNativeDriver: false }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 900, useNativeDriver: false }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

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
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading live order status...</Text>
      </View>
    );
  }

  if (!order) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <AppIcon name="moped" size={56} color={COLORS.gray} />
        <Text style={{ fontSize: 18, fontWeight: '800', color: COLORS.dark, marginTop: 14 }}>
          No active order found
        </Text>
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

  const getHeroGradient = () => {
    if (isDelivered) return ['#00B14F', '#008A3E'];
    if (currentStep === 5) return ['#FF7900', '#E55A00'];
    if (currentStep >= 3) return ['#0F172A', '#1E293B'];
    return ['#0A2533', '#12384D'];
  };

  return (
    <SafeAreaView style={styles.container}>
      <GradientBox colors={getHeroGradient()} style={styles.heroHeader}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <AppIcon name="arrow-left" size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={styles.ticketBadge}>
            <Text style={styles.ticketText}>ORDER #{order.ticket || order.id}</Text>
          </View>
          <TouchableOpacity
            onPress={() =>
              feedback?.showAlert?.('Need Assistance?', 'Submit a complaint or contact support if anything looks delayed.', [
                { text: 'Close', style: 'cancel' },
                {
                  text: 'Report / Support',
                  onPress: () =>
                    navigation.navigate('Support', {
                      orderId: order.id,
                      ticket: order.ticket,
                    }),
                },
              ])
            }
            style={styles.helpBtn}
          >
            <AppIcon name="headset" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        <View style={styles.heroStatusBox}>
          <Animated.View style={[styles.heroIconWrap, { transform: [{ scale: pulseAnim }] }]}>
            <AppIcon
              name={isDelivered ? 'check-circle' : isPickup ? 'store' : 'moped'}
              size={34}
              color="#FFFFFF"
            />
          </Animated.View>
          <Text style={styles.heroStatusTitle}>
            {isPickup && currentStep === 5 ? 'Ready for Pick Up' : order.statusLabel || 'Preparing'}
          </Text>
          <Text style={styles.heroSubtitle}>
            {order.restaurant?.name} • {order.payment_status === 'PAID' ? 'Paid' : 'Cash Due'}
          </Text>

          {!isDelivered && (
            <TouchableOpacity style={styles.demoAdvanceBtn} onPress={handleAdvanceDemo} disabled={advancing}>
              <Text style={styles.demoAdvanceText}>
                {advancing
                  ? 'Updating...'
                  : isLocalSandboxOrder
                    ? 'Simulate Next Stage →'
                    : 'Refresh Live Status'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </GradientBox>

      <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
        {/* Security PIN Card */}
        <View style={[styles.pinCard, showPin ? styles.pinCardActive : styles.pinCardLocked]}>
          <View style={styles.pinHeader}>
            <AppIcon name={showPin ? 'lock' : 'shield-check'} size={18} color={showPin ? COLORS.neonGreen : '#94A3B8'} />
            <Text style={[styles.pinTitle, showPin && { color: COLORS.neonGreen }]}>
              {showPin ? 'DELIVERY PIN UNLOCKED' : 'DELIVERY SECURITY PIN'}
            </Text>
          </View>
          <Text style={[styles.pinCode, showPin && { color: COLORS.neonGreen }]}>
            {showPin ? order.delivery_otp : '• • • •'}
          </Text>
          <Text style={styles.pinDesc}>
            {showPin
              ? 'Read this 4-digit code to confirm handoff.'
              : 'PIN reveals automatically when your order is ready for handoff.'}
          </Text>
        </View>

        {/* Rider Info */}
        {!isPickup && currentStep >= 4 && order.rider && (
          <View style={styles.riderCard}>
            <View style={styles.riderAvatar}>
              <AppIcon name="account-tie" size={26} color={COLORS.dark} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.riderName}>{order.rider.name}</Text>
              <Text style={styles.riderPlate}>{order.rider.plate}</Text>
            </View>
            <TouchableOpacity
              style={[styles.contactIconBtn, { backgroundColor: '#DCFCE7' }]}
              onPress={() => Linking.openURL(`tel:${order.rider.phone}`).catch(() => {})}
            >
              <AppIcon name="phone" size={18} color={COLORS.primary} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.contactIconBtn, { backgroundColor: '#E0F2FE', marginLeft: 8 }]}
              onPress={() => Linking.openURL(order.rider.whatsapp).catch(() => {})}
            >
              <AppIcon name="whatsapp" size={18} color="#0284C7" />
            </TouchableOpacity>
          </View>
        )}

        {/* Timeline */}
        <View style={styles.timelineCard}>
          <Text style={styles.sectionTitle}>Live Progress</Text>
          {steps.map((s, idx) => {
            const reached = currentStep >= s.step;
            const isCurrent =
              currentStep === s.step ||
              (isPickup && idx < steps.length - 1 && currentStep > s.step && currentStep < steps[idx + 1].step);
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
                      size={15}
                      color={reached ? '#FFFFFF' : COLORS.gray}
                    />
                  </View>
                  {idx < steps.length - 1 && (
                    <View style={[styles.stepLine, reached && styles.stepLineDone]} />
                  )}
                </View>

                <View style={styles.stepRightCol}>
                  <Text style={[styles.stepTitle, reached && { color: COLORS.dark }]}>{s.title}</Text>
                  <Text style={styles.stepDesc}>{s.desc}</Text>
                </View>
              </View>
            );
          })}
        </View>

        {/* Receipt Summary */}
        <View style={styles.receiptCard}>
          <Text style={styles.sectionTitle}>Order Summary</Text>
          {(order.items || []).map((it, i) => {
            const isString = typeof it === 'string';
            const qty = isString ? 1 : Number(it.quantity || 1);
            const label = isString ? it : `${qty}x ${it.name || it.menu_item?.name || 'Meal'}`;
            const unitPrice = !isString && it.price !== null && it.price !== undefined ? Number(it.price) : null;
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
          <View style={styles.receiptRow}>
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
            <Text style={styles.doneBtnText}>Order Complete • Back Home</Text>
          </ScaleButton>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.background, padding: 24 },
  loadingText: { marginTop: 14, color: COLORS.gray, fontWeight: '600' },
  heroHeader: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 24, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ticketBadge: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14,
  },
  ticketText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
  helpBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroStatusBox: { alignItems: 'center' },
  heroIconWrap: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  heroStatusTitle: { fontSize: 22, fontWeight: '900', color: '#FFFFFF' },
  heroSubtitle: { fontSize: 13, color: 'rgba(255,255,255,0.85)', marginTop: 4, fontWeight: '600' },
  demoAdvanceBtn: {
    marginTop: 12,
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 14,
  },
  demoAdvanceText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  scrollBody: { padding: 20, paddingBottom: 60 },
  pinCard: { borderRadius: 20, padding: 18, alignItems: 'center', marginBottom: 16 },
  pinCardLocked: { backgroundColor: '#0A2533' },
  pinCardActive: { backgroundColor: '#064E3B' },
  pinHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pinTitle: { color: '#94A3B8', fontSize: 11, fontWeight: '800', letterSpacing: 1.1 },
  pinCode: { fontSize: 30, fontWeight: '900', color: '#FFFFFF', letterSpacing: 6, marginVertical: 6 },
  pinDesc: { color: '#CBD5E1', fontSize: 12, textAlign: 'center' },
  riderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    marginBottom: 16,
  },
  riderAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  riderName: { fontSize: 16, fontWeight: '800', color: COLORS.dark },
  riderPlate: { fontSize: 12, color: COLORS.gray, fontWeight: '600', marginTop: 2 },
  contactIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 18, marginBottom: 16 },
  sectionTitle: { fontSize: 16, fontWeight: '900', color: COLORS.dark, marginBottom: 14 },
  stepRow: { flexDirection: 'row', minHeight: 54 },
  stepLeftCol: { alignItems: 'center', width: 36, marginRight: 12 },
  stepDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotDone: { backgroundColor: COLORS.primary },
  stepDotCurrent: { backgroundColor: COLORS.orange },
  stepLine: { width: 2, flex: 1, backgroundColor: '#E2E8F0', marginVertical: 4 },
  stepLineDone: { backgroundColor: COLORS.primary },
  stepRightCol: { flex: 1, paddingBottom: 14 },
  stepTitle: { fontSize: 14, fontWeight: '800', color: COLORS.gray },
  stepDesc: { fontSize: 12, color: '#64748B', marginTop: 2 },
  receiptCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 18, marginBottom: 20 },
  receiptRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  receiptItem: { fontSize: 13, fontWeight: '600', color: COLORS.dark },
  receiptPrice: { fontSize: 13, fontWeight: '700', color: COLORS.dark },
  receiptDivider: { height: 1, backgroundColor: '#E2E8F0', marginVertical: 10 },
  receiptTotalLabel: { fontSize: 14, fontWeight: '800', color: COLORS.dark },
  receiptTotalValue: { fontSize: 16, fontWeight: '900', color: COLORS.primary },
  doneBtn: {
    backgroundColor: COLORS.dark,
    height: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
});
