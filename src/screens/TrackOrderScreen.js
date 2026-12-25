import React, { useState, useEffect, useContext, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
  Modal,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, CommonActions } from '../navigation/Navigator';
import { trackOrderStatus } from '../api/client';
import {
  initiatePayment,
  getPaymentStatus,
  requestOrderRefund,
  validateCameroonPhone,
} from '../services/pawapay';
import { CartContext } from '../context/CartContext';
import { FeedbackContext } from '../context/FeedbackContext';
import { NotificationContext } from '../context/NotificationContext';
import ScaleButton from '../components/ScaleButton';
import AppIcon from '../components/AppIcon';
import { THEME, TABULAR_NUMS, CARD_SHADOW, rf, rlh, IS_NATIVE_MOBILE } from '../constants/theme';
import {
  NEXT_STEPS,
  PAID_NEXT_STEPS,
  RIDER_NEXT_STEPS,
  getPaymentStatusMeta,
  getPaymentMethodLabel,
  normalizeNextStep,
  resolveOrderNextStep,
  isOrderPaidByNextStep,
  formatPrepTime,
  getNextStepProgressIndex,
  getNextStepCopy,
} from '../utils/paymentStatus';

const DELIVERY_STEPS = [
  { step: 1, title: 'Payment received', desc: 'Waiting for the kitchen to confirm', icon: 'receipt' },
  { step: 2, title: 'Kitchen preparing', desc: 'Kitchen is preparing your order', icon: 'chef-hat' },
  { step: 3, title: 'Food ready', desc: 'Food ready — finding a rider', icon: 'radar' },
  { step: 4, title: 'Rider to kitchen', desc: 'Rider heading to pick up your meal', icon: 'account-tie' },
  { step: 5, title: 'Rider on the way', desc: 'Your rider is on the way to you', icon: 'moped' },
  { step: 6, title: 'Delivered', desc: 'Order complete — enjoy your meal', icon: 'check-circle' },
];

const PICKUP_STEPS = [
  { step: 1, title: 'Payment received', desc: 'Waiting for the kitchen to confirm', icon: 'receipt' },
  { step: 2, title: 'Kitchen preparing', desc: 'Kitchen is preparing your order', icon: 'chef-hat' },
  { step: 3, title: 'Ready for pick up', desc: 'Head to the kitchen counter', icon: 'store' },
  { step: 6, title: 'Picked up', desc: 'Order completed', icon: 'check-circle' },
];

export default function TrackOrderScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { orderId: paramOrderId, initialNextStep = null, initialOrder = null } = route.params || {};
  const { activeOrderId, clearActiveOrder } = useContext(CartContext);
  const feedback = useContext(FeedbackContext);
  const { refreshNotifications } = useContext(NotificationContext) || {};
  const lastStepRef = useRef(null);

  const effectiveOrderId = paramOrderId || activeOrderId;

  const [order, setOrder] = useState(initialOrder || null);
  const [apiNextStep, setApiNextStep] = useState(normalizeNextStep(initialNextStep));
  const [apiFailureMessage, setApiFailureMessage] = useState(
    initialOrder?.failure_message || null,
  );
  const [apiPrepTime, setApiPrepTime] = useState(initialOrder?.prep_time ?? null);
  const [activeDepositId, setActiveDepositId] = useState(
    initialOrder?.deposit_id || initialOrder?.depositId || null,
  );
  const [momoPhone, setMomoPhone] = useState(initialOrder?.customer_phone || '');
  const [initiatingPay, setInitiatingPay] = useState(false);
  const [checkingPayment, setCheckingPayment] = useState(false);
  const [loading, setLoading] = useState(!initialOrder);
  const [refreshing, setRefreshing] = useState(false);
  const [refundModalOpen, setRefundModalOpen] = useState(false);
  const [refundReason, setRefundReason] = useState('');
  const [submittingRefund, setSubmittingRefund] = useState(false);

  const applyTrackResponse = (data) => {
    const incomingOrder = data?.order || null;
    if (!incomingOrder && !data?.next_step) return;
    const resolvedStep = resolveOrderNextStep(incomingOrder, data?.next_step);
    if (lastStepRef.current !== null && resolvedStep !== lastStepRef.current) {
      refreshNotifications?.();
    }
    lastStepRef.current = resolvedStep;
    if (incomingOrder) {
      setOrder(incomingOrder);
      setMomoPhone((prev) => prev || incomingOrder.customer_phone || '');
      const depId = incomingOrder.deposit_id || incomingOrder.depositId || data?.depositId || data?.deposit_id;
      if (depId) setActiveDepositId(String(depId));
    }
    setApiNextStep(resolvedStep);
    const nextFailure = data?.failure_message ?? incomingOrder?.failure_message ?? null;
    if (nextFailure) setApiFailureMessage(nextFailure);
    else if (PAID_NEXT_STEPS.has(resolvedStep)) setApiFailureMessage(null);
    const nextPrep = data?.prep_time ?? incomingOrder?.prep_time ?? null;
    if (nextPrep !== null && nextPrep !== undefined) setApiPrepTime(nextPrep);
    if (resolvedStep === NEXT_STEPS.DELIVERED || resolvedStep === NEXT_STEPS.CANCELLED) {
      clearActiveOrder();
    }
  };

  useEffect(() => {
    if (!effectiveOrderId) {
      setLoading(false);
      return undefined;
    }

    let isMounted = true;
    const fetchStatus = async () => {
      const data = await trackOrderStatus(effectiveOrderId);
      if (isMounted && data) {
        applyTrackResponse(data);
      }
      if (isMounted) setLoading(false);
    };

    fetchStatus();
    const interval = setInterval(fetchStatus, 5000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveOrderId]);

  const currentNextStep = resolveOrderNextStep(order, apiNextStep);

  // Poll GET /api/payments/status/:depositId every 3.5 seconds while waiting for MoMo PIN
  useEffect(() => {
    if (currentNextStep !== NEXT_STEPS.CONFIRM_MOMO_PIN || !activeDepositId || !effectiveOrderId) {
      return undefined;
    }
    let isMounted = true;
    const checkPayment = async () => {
      try {
        const res = await getPaymentStatus(activeDepositId, effectiveOrderId);
        if (!isMounted || !res) return;
        const step = normalizeNextStep(res.next_step);
        if (step && PAID_NEXT_STEPS.has(step)) {
          setApiNextStep(step);
          if (res.prep_time !== null && res.prep_time !== undefined) setApiPrepTime(res.prep_time);
          setApiFailureMessage(null);
          const refreshed = await trackOrderStatus(effectiveOrderId);
          if (isMounted && refreshed) applyTrackResponse(refreshed);
          return;
        }
        if (step === NEXT_STEPS.RETRY_PAYMENT || res.status === 'FAILED' || res.status === 'REJECTED') {
          setActiveDepositId(null);
          setApiNextStep(NEXT_STEPS.RETRY_PAYMENT);
          setApiFailureMessage(
            res.failure_message || res.failureReason || 'Payment was declined or cancelled.',
          );
          return;
        }
        if (!step && (res.status === 'COMPLETED' || res.status === 'PAID')) {
          const refreshed = await trackOrderStatus(effectiveOrderId);
          if (isMounted && refreshed) applyTrackResponse(refreshed);
        }
      } catch {
        // Keep polling on transient errors; order track interval also runs
      }
    };

    checkPayment();
    const interval = setInterval(checkPayment, 3500);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentNextStep, activeDepositId, effectiveOrderId]);

  const handleRefresh = async () => {
    if (!effectiveOrderId || refreshing) return;
    setRefreshing(true);
    try {
      if (currentNextStep === NEXT_STEPS.CONFIRM_MOMO_PIN && activeDepositId) {
        await handleCheckPaymentStatus();
      }
      const res = await trackOrderStatus(effectiveOrderId);
      if (res) {
        applyTrackResponse(res);
      }
    } finally {
      setRefreshing(false);
    }
  };

  const handleCheckPaymentStatus = async () => {
    if (!effectiveOrderId || checkingPayment) return;
    setCheckingPayment(true);
    try {
      if (activeDepositId) {
        const res = await getPaymentStatus(activeDepositId, effectiveOrderId);
        const step = normalizeNextStep(res.next_step);
        if (step && PAID_NEXT_STEPS.has(step)) {
          setApiNextStep(step);
          if (res.prep_time !== null && res.prep_time !== undefined) setApiPrepTime(res.prep_time);
          setApiFailureMessage(null);
        } else if (step === NEXT_STEPS.RETRY_PAYMENT || res.status === 'FAILED' || res.status === 'REJECTED') {
          setActiveDepositId(null);
          setApiNextStep(NEXT_STEPS.RETRY_PAYMENT);
          setApiFailureMessage(
            res.failure_message || res.failureReason || 'Payment was declined or cancelled.',
          );
        }
      }
      const refreshed = await trackOrderStatus(effectiveOrderId);
      if (refreshed) applyTrackResponse(refreshed);
    } catch (err) {
      feedback?.showToast?.(err.message || 'Could not verify payment status yet.', 'error');
    } finally {
      setCheckingPayment(false);
    }
  };

  const handlePayOrRetry = async () => {
    if (!order?.id && !effectiveOrderId) return;
    const phoneToUse = momoPhone || order?.customer_phone || '';
    const check = validateCameroonPhone(phoneToUse);
    if (!check.valid) {
      feedback?.showAlert?.('Invalid Mobile Number', check.error);
      return;
    }

    setInitiatingPay(true);
    setApiFailureMessage(null);
    try {
      const targetOrderId = order?.id || effectiveOrderId;
      const res = await initiatePayment({
        phone: phoneToUse,
        amount: Number(order?.total_amount ?? order?.total ?? 0),
        orderId: targetOrderId,
      });

      const step = normalizeNextStep(res.next_step);
      if (res.alreadyPaid || (step && PAID_NEXT_STEPS.has(step))) {
        setApiNextStep(step && PAID_NEXT_STEPS.has(step) ? step : NEXT_STEPS.WAIT_FOR_KITCHEN);
        if (res.prep_time !== null && res.prep_time !== undefined) setApiPrepTime(res.prep_time);
        const refreshed = await trackOrderStatus(targetOrderId);
        if (refreshed) applyTrackResponse(refreshed);
        return;
      }

      if (res.inFlight && res.depositId) {
        setActiveDepositId(String(res.depositId));
        setApiNextStep(NEXT_STEPS.CONFIRM_MOMO_PIN);
        return;
      }

      if (step === NEXT_STEPS.RETRY_PAYMENT || res.success === false) {
        setActiveDepositId(null);
        setApiNextStep(NEXT_STEPS.RETRY_PAYMENT);
        setApiFailureMessage(
          res.failure_message || res.error || 'Mobile Money payment failed. Please try again.',
        );
        return;
      }

      if (res.depositId) {
        setActiveDepositId(String(res.depositId));
        setApiNextStep(NEXT_STEPS.CONFIRM_MOMO_PIN);
      }
    } catch (err) {
      setApiNextStep(NEXT_STEPS.RETRY_PAYMENT);
      setApiFailureMessage(err.message || 'Could not initiate Mobile Money payment.');
    } finally {
      setInitiatingPay(false);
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

  const handleSubmitRefund = async () => {
    const cleanReason = refundReason.trim();
    if (cleanReason.length < 5) {
      feedback?.showToast?.('Please enter a brief reason (at least 5 characters).', 'error');
      return;
    }
    setSubmittingRefund(true);
    try {
      await requestOrderRefund({
        orderId: order.id,
        ticket: order.ticket || order.ticket_number,
        amount: order.total_amount ?? order.total,
        depositId: order.deposit_id || order.depositId || null,
        reason: cleanReason,
        name: order.customer_name,
        phone: order.customer_phone,
      });
      setRefundModalOpen(false);
      setRefundReason('');
      setOrder((prev) => (prev ? { ...prev, refund_status: 'REFUND_REQUESTED' } : prev));
      refreshNotifications?.();
      feedback?.showToast?.('Refund request submitted for review.', 'success');
    } catch (err) {
      feedback?.showAlert?.('Refund Request Failed', err.message || 'Could not submit refund request.');
    } finally {
      setSubmittingRefund(false);
    }
  };

  if (loading && !order) {
    return (
      <SafeAreaView style={styles.loadingContainer} edges={[]}>
        <ActivityIndicator size="large" color={THEME.colors.primary} />
        <Text style={styles.loadingText}>Loading live order status...</Text>
      </SafeAreaView>
    );
  }

  if (!order) {
    return (
      <SafeAreaView style={styles.loadingContainer} edges={[]}>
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
  const progressStep = getNextStepProgressIndex(currentNextStep);
  const isCancelled = currentNextStep === NEXT_STEPS.CANCELLED;
  const isDelivered = currentNextStep === NEXT_STEPS.DELIVERED;
  const isPaid = isOrderPaidByNextStep(currentNextStep, order);
  const isAwaitingPayment =
    currentNextStep === NEXT_STEPS.PAY_ORDER ||
    currentNextStep === NEXT_STEPS.CONFIRM_MOMO_PIN ||
    currentNextStep === NEXT_STEPS.RETRY_PAYMENT;
  const prepTimeValue = apiPrepTime ?? order.prep_time ?? null;
  const prepLabel = formatPrepTime(prepTimeValue);
  const failureMessageValue = apiFailureMessage || order.failure_message || null;
  const stepCopy = getNextStepCopy(currentNextStep, {
    prepTime: prepTimeValue,
    isPickup,
    failureMessage: failureMessageValue,
  });
  const isRiderStage = RIDER_NEXT_STEPS.has(currentNextStep);
  const hasDeliveryOtp = Boolean(order.delivery_otp);
  const showOtp = !isCancelled && isPaid && isRiderStage && hasDeliveryOtp;
  const payMeta = getPaymentStatusMeta(order);
  const methodLabel = getPaymentMethodLabel(order.payment_method, order.payment_status);
  const refundAmt = Number(order.refund_amount || 0);

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <View
        style={[
          styles.heroHeader,
          isDelivered && styles.heroHeaderDelivered,
          isCancelled && styles.heroHeaderCancelled,
        ]}
      >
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
            <AppIcon name={stepCopy.icon} size={28} color="#FFFFFF" />
          </View>
          <Text style={styles.heroStatusTitle}>{stepCopy.title}</Text>
          <Text style={styles.heroSubtitle}>{stepCopy.message}</Text>
          {prepLabel &&
            (currentNextStep === NEXT_STEPS.WAIT_FOR_KITCHEN ||
              currentNextStep === NEXT_STEPS.KITCHEN_PREPARING) && (
              <Text style={styles.heroSubtitle}>
                {order.restaurant?.name ? `${order.restaurant.name} · ` : ''}Estimated prep: {prepLabel}
              </Text>
            )}

          {!isDelivered && !isCancelled && (
            <TouchableOpacity
              style={styles.refreshBtn}
              onPress={handleRefresh}
              disabled={refreshing || checkingPayment}
              activeOpacity={0.8}
            >
              <AppIcon name="refresh" size={14} color="#FFFFFF" />
              <Text style={styles.refreshText}>
                {refreshing || checkingPayment ? 'Updating...' : 'Refresh status'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
        {(payMeta.isRefunded || payMeta.isRefundPending || isCancelled) && (
          <View
            style={[
              styles.refundBanner,
              {
                backgroundColor: payMeta.bg,
                borderColor: payMeta.color,
              },
            ]}
          >
            <AppIcon
              name={payMeta.isRefunded ? 'check-circle' : payMeta.isRefundPending ? 'clock-outline' : 'alert-circle-outline'}
              size={20}
              color={payMeta.color}
            />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.refundBannerTitle, { color: payMeta.color }]}>
                {payMeta.isRefunded
                  ? `${payMeta.label}${refundAmt > 0 ? ` · ${refundAmt.toLocaleString()} XAF` : ''}`
                  : payMeta.isRefundPending
                    ? 'Refund under review'
                    : 'Order cancelled'}
              </Text>
              <Text style={styles.refundBannerSub}>
                {payMeta.isRefunded
                  ? 'Funds have been returned to your MTN Mobile Money account.'
                  : payMeta.isRefundPending
                    ? 'Our support team is processing your refund back to MTN Mobile Money.'
                    : payMeta.canRefund
                      ? 'You paid for this order. Request a refund below and our team will process it to your MoMo number.'
                      : 'No delivery charge is active for this cancelled order.'}
              </Text>
            </View>
          </View>
        )}

        {/* Unpaid Payment States (PAY_ORDER, CONFIRM_MOMO_PIN, RETRY_PAYMENT) */}
        {!isCancelled && currentNextStep === NEXT_STEPS.CONFIRM_MOMO_PIN && (
          <View style={[styles.card, CARD_SHADOW]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 }}>
              <ActivityIndicator size="small" color={THEME.colors.primary} />
              <Text style={[styles.sectionTitle, { marginBottom: 0 }]}>Waiting for PIN</Text>
            </View>
            <Text style={styles.stepDesc}>
              Check your phone and enter your Mobile Money PIN
            </Text>
            <TouchableOpacity
              style={[styles.requestRefundBtn, { marginTop: 14, marginBottom: 0 }]}
              onPress={handleCheckPaymentStatus}
              disabled={checkingPayment}
              activeOpacity={0.82}
            >
              <AppIcon name="refresh" size={16} color={THEME.colors.ink} />
              <Text style={styles.requestRefundText}>
                {checkingPayment ? 'Checking...' : 'Check Payment Status'}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {!isCancelled &&
          (currentNextStep === NEXT_STEPS.PAY_ORDER ||
            currentNextStep === NEXT_STEPS.RETRY_PAYMENT) && (
            <View style={[styles.card, CARD_SHADOW]}>
              <Text style={styles.sectionTitle}>
                {currentNextStep === NEXT_STEPS.RETRY_PAYMENT
                  ? 'Payment failed'
                  : 'Complete payment'}
              </Text>
              <Text
                style={[
                  styles.stepDesc,
                  currentNextStep === NEXT_STEPS.RETRY_PAYMENT && {
                    color: THEME.colors.danger,
                    fontWeight: '600',
                  },
                ]}
              >
                {currentNextStep === NEXT_STEPS.RETRY_PAYMENT
                  ? failureMessageValue || 'Mobile Money payment failed. Tap Retry Payment to try again.'
                  : 'Enter your 9-digit MTN MoMo number to pay for this order.'}
              </Text>
              <TextInput
                style={[styles.modalInput, { minHeight: IS_NATIVE_MOBILE ? 52 : 48, marginTop: 12 }]}
                placeholder="e.g. 670 12 34 56"
                placeholderTextColor={THEME.colors.inkSubtle}
                keyboardType="phone-pad"
                value={momoPhone}
                onChangeText={setMomoPhone}
              />
              <ScaleButton
                style={styles.doneBtn}
                disabled={initiatingPay}
                onPress={handlePayOrRetry}
              >
                <Text style={styles.doneBtnText}>
                  {initiatingPay
                    ? 'Sending MoMo prompt...'
                    : currentNextStep === NEXT_STEPS.RETRY_PAYMENT
                      ? 'Retry Payment'
                      : 'Pay with MTN MoMo'}
                </Text>
              </ScaleButton>
            </View>
          )}

        {/* Delivery OTP only once paid and in rider stages (with API-provided delivery_otp) */}
        {showOtp && (
          <View style={[styles.pinCard, styles.pinCardActive]}>
            <View style={styles.pinHeader}>
              <AppIcon name="lock" size={16} color="#4ADE80" />
              <Text style={[styles.pinTitle, { color: '#4ADE80' }]}>
                Delivery security PIN
              </Text>
            </View>
            <Text style={[styles.pinCode, { color: '#4ADE80' }]}>
              {order.delivery_otp}
            </Text>
            <Text style={styles.pinDesc}>
              Share this 4-digit code with your rider to confirm delivery.
            </Text>
          </View>
        )}

        {/* Rider Details on RIDER_TO_KITCHEN / RIDER_ON_THE_WAY */}
        {!isPickup && isPaid && isRiderStage && order.rider && (
          <View style={[styles.riderCard, CARD_SHADOW]}>
            <View style={styles.riderAvatar}>
              <AppIcon name="account-tie" size={22} color={THEME.colors.ink} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.riderName}>{order.rider.name}</Text>
              <Text style={styles.riderPlate}>{order.rider.plate}</Text>
            </View>
            {order.rider.phone ? (
              <TouchableOpacity
                style={[styles.contactIconBtn, { backgroundColor: THEME.colors.primarySoft }]}
                onPress={() => Linking.openURL(`tel:${order.rider.phone}`).catch(() => {})}
              >
                <AppIcon name="phone" size={18} color={THEME.colors.primaryDark} />
              </TouchableOpacity>
            ) : null}
            {order.rider.whatsapp ? (
              <TouchableOpacity
                style={[styles.contactIconBtn, { backgroundColor: THEME.colors.infoSoft, marginLeft: 8 }]}
                onPress={() => Linking.openURL(order.rider.whatsapp).catch(() => {})}
              >
                <AppIcon name="whatsapp" size={18} color={THEME.colors.info} />
              </TouchableOpacity>
            ) : null}
          </View>
        )}

        {!isCancelled && !isAwaitingPayment && (
          <View style={[styles.card, CARD_SHADOW]}>
            <Text style={styles.sectionTitle}>Live progress</Text>
            {steps.map((s, idx) => {
              const reached = progressStep >= s.step;
              const isCurrent =
                progressStep === s.step ||
                (isPickup &&
                  idx < steps.length - 1 &&
                  progressStep > s.step &&
                  progressStep < steps[idx + 1].step);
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
        )}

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
              Total ({methodLabel} · {isPaid ? 'Paid' : payMeta.shortLabel})
            </Text>
            <Text style={styles.receiptTotalValue}>
              {Number(order.total_amount ?? order.total ?? 0).toLocaleString()} XAF
            </Text>
          </View>
        </View>

        {isPaid && payMeta.canRefund && !payMeta.isRefundPending && (
          <TouchableOpacity
            style={styles.requestRefundBtn}
            onPress={() => setRefundModalOpen(true)}
            activeOpacity={0.82}
          >
            <AppIcon name="cash-refund" size={18} color={THEME.colors.ink} />
            <Text style={styles.requestRefundText}>Request a Refund</Text>
          </TouchableOpacity>
        )}

        {(isDelivered || isCancelled) && (
          <ScaleButton style={styles.doneBtn} onPress={handleDone}>
            <Text style={styles.doneBtnText}>
              {isCancelled ? 'Back to Home' : 'Order Complete · Back Home'}
            </Text>
          </ScaleButton>
        )}
      </ScrollView>

      <Modal
        visible={refundModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setRefundModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Request a refund</Text>
            <Text style={styles.modalSub}>
              Tell us what went wrong with Order #{order.ticket || order.id} (
              {Number(order.total_amount ?? order.total ?? 0).toLocaleString()} XAF). Approved refunds
              are sent back to your MTN Mobile Money number.
            </Text>
            <TextInput
              style={styles.modalInput}
              placeholder="e.g. Order was cancelled, missing item, or wrong meal..."
              placeholderTextColor={THEME.colors.inkSubtle}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              value={refundReason}
              onChangeText={setRefundReason}
            />
            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setRefundModalOpen(false)}
                disabled={submittingRefund}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSubmitBtn, submittingRefund && { opacity: 0.6 }]}
                onPress={handleSubmitRefund}
                disabled={submittingRefund}
              >
                <Text style={styles.modalSubmitText}>
                  {submittingRefund ? 'Sending...' : 'Submit Request'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  heroHeaderCancelled: {
    backgroundColor: '#7F1D1D',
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
  refundBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderWidth: 1,
    borderRadius: THEME.radius.lg,
    padding: 14,
    marginBottom: 14,
  },
  refundBannerTitle: { fontFamily: THEME.font, fontSize: rf(15), fontWeight: '800' },
  refundBannerSub: {
    fontFamily: THEME.font,
    fontSize: rf(13.5),
    color: THEME.colors.inkSecondary,
    lineHeight: rlh(19),
    marginTop: 2,
  },
  requestRefundBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: IS_NATIVE_MOBILE ? 52 : 48,
    borderRadius: 14,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginBottom: 10,
  },
  requestRefundText: { fontFamily: THEME.font, fontSize: rf(15), fontWeight: '700', color: THEME.colors.ink },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 37, 51, 0.54)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 22,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: THEME.colors.surface,
    borderRadius: 22,
    padding: 22,
  },
  modalTitle: { fontFamily: THEME.font, fontSize: rf(20), fontWeight: '800', color: THEME.colors.ink },
  modalSub: {
    fontFamily: THEME.font,
    fontSize: rf(14),
    color: THEME.colors.inkMuted,
    lineHeight: rlh(20),
    marginTop: 6,
    marginBottom: 14,
  },
  modalInput: {
    fontFamily: THEME.font,
    backgroundColor: THEME.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 92,
    fontSize: rf(15),
    color: THEME.colors.ink,
    marginBottom: 14,
  },
  modalBtnRow: { flexDirection: 'row', gap: 10 },
  modalCancelBtn: {
    flex: 1,
    height: IS_NATIVE_MOBILE ? 50 : 46,
    borderRadius: 12,
    backgroundColor: THEME.colors.canvasAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: { fontFamily: THEME.font, fontSize: rf(15), fontWeight: '700', color: THEME.colors.inkSecondary },
  modalSubmitBtn: {
    flex: 1,
    height: IS_NATIVE_MOBILE ? 50 : 46,
    borderRadius: 12,
    backgroundColor: THEME.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSubmitText: { fontFamily: THEME.font, fontSize: rf(15), fontWeight: '700', color: '#FFFFFF' },
});
