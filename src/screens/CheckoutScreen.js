import React, { useContext, useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  ActivityIndicator,
  Text,
  Linking,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useRoute, useFocusEffect } from '../navigation/Navigator';
import { CartContext, resolveRestaurantId } from '../context/CartContext';
import { AuthContext } from '../context/AuthContext';
import { FeedbackContext } from '../context/FeedbackContext';
import { NotificationContext } from '../context/NotificationContext';
import ScaleButton from '../components/ScaleButton';
import AppIcon from '../components/AppIcon';
import RemoteImage from '../components/RemoteImage';
import ScreenHeader from '../components/ScreenHeader';
import {
  KeyboardSafeView,
  useFormAutoScroll,
  useKeyboardStatus,
  dismissKeyboard,
} from '../components/KeyboardUX';
import { THEME, TABULAR_NUMS, CARD_SHADOW, IS_NATIVE_MOBILE, rf, rlh } from '../constants/theme';
import {
  createOrder,
  getOrderPreview,
  getRestaurants,
  getZones,
  pickMediaUrl,
  trackOrderStatus,
} from '../api/client';
import {
  initiatePayment,
  getPaymentStatus,
  pollPaymentStatus,
  validateCameroonPhone,
} from '../services/pawapay';
import {
  NEXT_STEPS,
  PAID_NEXT_STEPS,
  normalizeNextStep,
} from '../utils/paymentStatus';

const resolveOrderIdFromRecord = (rec) =>
  String(rec?.orderId || rec?.order_id || rec?.id || rec?.order?.id || '').trim();

const extractRestaurantPhone = (res, fallbackItem) =>
  res?.phone ||
  res?.restaurant_phone ||
  res?.contact_phone ||
  res?.phone_number ||
  res?.whatsapp ||
  fallbackItem?.restaurant_phone ||
  null;

export default function CheckoutScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const feedback = useContext(FeedbackContext);
  const { user } = useContext(AuthContext);
  const { getTotalPrice, clearCart, cartItems, saveActiveOrder } = useContext(CartContext);
  const { refreshNotifications } = useContext(NotificationContext) || {};

  const [loading, setLoading] = useState(false);
  const [paymentStage, setPaymentStage] = useState(null);
  const [paymentError, setPaymentError] = useState('');
  const [deliveryMode, setDeliveryMode] = useState('delivery');
  const paymentMethod = 'MTN_MOMO_CMR';

  const [deliveryFee, setDeliveryFee] = useState(0);
  const [selectedZone, setSelectedZone] = useState(null);
  const [isCalculating, setIsCalculating] = useState(false);

  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');

  const [restaurantDetails, setRestaurantDetails] = useState(null);
  const [pendingOrder, setPendingOrder] = useState(null);
  const [activeDepositId, setActiveDepositId] = useState(null);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [paymentNote, setPaymentNote] = useState('');
  const [focusedField, setFocusedField] = useState(null);
  const idempotencyKeyRef = useRef(`idem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  const isMountedRef = useRef(true);
  const stopPollingRef = useRef(false);
  const lastCartSignatureRef = useRef('');

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      stopPollingRef.current = true;
    };
  }, []);

  const addressInputRef = useRef(null);
  const descriptionInputRef = useRef(null);
  const phoneInputRef = useRef(null);

  const { keyboardVisible } = useKeyboardStatus();
  const hideStickyFooter = keyboardVisible && Platform.OS !== 'web';
  const { scrollViewRef, setOffset, scrollToField } = useFormAutoScroll(18);

  useEffect(() => {
    const initUserData = async () => {
      if (route.params?.address) {
        setAddress(route.params.address);
      } else {
        const savedLoc = await AsyncStorage.getItem('userLocation');
        if (savedLoc) {
          const parsed = JSON.parse(savedLoc);
          if (parsed.address) setAddress(parsed.address);
        }
      }

      if (user) {
        if (user.name || user.full_name) setName(user.name || user.full_name);
        if (user.phone) setPhoneNumber(user.phone);
      } else {
        const savedUser = await AsyncStorage.getItem('user');
        if (savedUser) {
          const parsed = JSON.parse(savedUser);
          if (parsed.full_name || parsed.name) setName(parsed.full_name || parsed.name);
          if (parsed.phone) setPhoneNumber(parsed.phone);
        }
      }
    };
    initUserData();
  }, [route.params, user]);

  useEffect(() => {
    let active = true;
    const fetchRestaurant = async () => {
      if (!cartItems || cartItems.length === 0) {
        if (active) setRestaurantDetails(null);
        return;
      }

      const firstItem = cartItems[0];
      const resId = firstItem?.restaurant_id || firstItem?.restaurantId || firstItem?.restaurant?.id;
      const resNameFallback = String(firstItem?.restaurant_name || '').trim();

      const allRes = await getRestaurants();
      const found =
        (resId && allRes.find((r) => String(r.id) === String(resId))) ||
        (resNameFallback &&
          allRes.find(
            (r) =>
              String(r.name || r.restaurant_name || '').trim().toLowerCase() ===
              resNameFallback.toLowerCase(),
          )) ||
        null;

      if (!active) return;

      if (found) {
        setRestaurantDetails({
          id: found.id,
          name: found.restaurant_name || found.name || resNameFallback || 'Kitchen',
          location: found.location || found.address || firstItem?.restaurant_location || 'Bamenda',
          phone: extractRestaurantPhone(found, firstItem),
          logo: pickMediaUrl(found, ['logo_url', 'logo', 'cover_image', 'image']),
        });
      } else {
        setRestaurantDetails({
          id: resId || null,
          name: resNameFallback || 'Kitchen',
          location: firstItem?.restaurant_location || 'Bamenda',
          phone: firstItem?.restaurant_phone || null,
          logo: pickMediaUrl(firstItem, ['logo_url', 'logo', 'image', 'image_url']),
        });
      }
    };
    fetchRestaurant();
    return () => {
      active = false;
    };
  }, [cartItems]);

  const refreshDeliveryFee = useCallback(async () => {
    if (deliveryMode === 'pickup') {
      setDeliveryFee(0);
      return;
    }
    if (!cartItems || cartItems.length === 0) return;

    setIsCalculating(true);
    try {
      const [activeZones, savedLocRaw] = await Promise.all([
        getZones(),
        AsyncStorage.getItem('userLocation').catch(() => null),
      ]);

      let savedZoneId = null;
      if (savedLocRaw) {
        try {
          savedZoneId = JSON.parse(savedLocRaw)?.zone_id || null;
        } catch {
          savedZoneId = null;
        }
      }

      const matchedZone =
        (Array.isArray(activeZones) &&
          savedZoneId &&
          activeZones.find((z) => String(z.id) === String(savedZoneId))) ||
        (Array.isArray(activeZones) && activeZones.length > 0 ? activeZones[0] : null);

      if (matchedZone) {
        setSelectedZone(matchedZone);
        if (String(savedZoneId || '') !== String(matchedZone.id)) {
          await AsyncStorage.setItem(
            'userLocation',
            JSON.stringify({
              address: matchedZone.name,
              zone_id: String(matchedZone.id),
              delivery_fee: matchedZone.delivery_fee,
            }),
          ).catch(() => {});
        }
      }

      const preview = await getOrderPreview({
        restaurant_id:
          resolveRestaurantId(cartItems[0]) || cartItems[0]?.restaurant_id || restaurantDetails?.id,
        user_zone_id: matchedZone ? String(matchedZone.id) : undefined,
        delivery_mode: deliveryMode,
        items: cartItems.map((i) => ({
          menu_item_id: i.menu_item_id || i.id,
          price: i.price,
          quantity: i.quantity,
        })),
      });

      if (preview && preview.delivery_fee !== undefined && Number.isFinite(Number(preview.delivery_fee))) {
        setDeliveryFee(Number(preview.delivery_fee));
      } else if (matchedZone && Number.isFinite(Number(matchedZone.delivery_fee))) {
        setDeliveryFee(Number(matchedZone.delivery_fee));
      }
    } finally {
      setIsCalculating(false);
    }
  }, [deliveryMode, cartItems, restaurantDetails?.id]);

  useEffect(() => {
    refreshDeliveryFee();
  }, [refreshDeliveryFee]);

  useFocusEffect(
    useCallback(() => {
      refreshDeliveryFee();
    }, [refreshDeliveryFee]),
  );

  const subtotal = getTotalPrice();
  const total = subtotal + deliveryFee;

  // Reset pending order draft if cart contents or fulfillment mode change before payment starts
  useEffect(() => {
    const signature = `${deliveryMode}|${total}|${cartItems
      .map((i) => `${i.menu_item_id || i.id}:${i.quantity}`)
      .join(',')}`;
    if (lastCartSignatureRef.current && lastCartSignatureRef.current !== signature) {
      if (pendingOrder && !activeDepositId && !paymentStage) {
        setPendingOrder(null);
        idempotencyKeyRef.current = `idem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      }
    }
    lastCartSignatureRef.current = signature;
  }, [deliveryMode, total, cartItems, pendingOrder, activeDepositId, paymentStage]);

  const savedMomoNumbers = Array.isArray(user?.payment_methods)
    ? user.payment_methods.filter((m) => m && m.phone && String(m.provider || 'MTN').toUpperCase() !== 'ORANGE')
    : [];

  const phoneValidation = validateCameroonPhone(phoneNumber);

  const finalizePaidOrder = async (
    orderRecord,
    nextStep = NEXT_STEPS.WAIT_FOR_KITCHEN,
    prepTime = null,
  ) => {
    const resolvedOrderId = resolveOrderIdFromRecord(orderRecord);
    const tracked = resolvedOrderId
      ? await trackOrderStatus(resolvedOrderId).catch(() => null)
      : null;
    const trackedOrder = tracked?.order
      ? {
          ...tracked.order,
          next_step: tracked.next_step || tracked.order.next_step || nextStep,
          prep_time: tracked.prep_time ?? tracked.order.prep_time ?? prepTime ?? null,
        }
      : {
          id: resolvedOrderId,
          ticket: orderRecord?.ticket || orderRecord?.order?.ticket || null,
          total_amount: orderRecord?.totalAmount || orderRecord?.total_amount || total,
          payment_method: paymentMethod,
          payment_status: 'PAID',
          next_step: nextStep,
          prep_time: prepTime,
          delivery_mode: deliveryMode,
          restaurant: {
            name: restaurantDetails?.name || cartItems[0]?.restaurant_name || 'Kitchen',
          },
          items: cartItems.map((i) => ({
            name: i.name,
            quantity: i.quantity,
            price: i.price,
          })),
        };
    const resolvedStep =
      normalizeNextStep(tracked?.next_step || tracked?.order?.next_step || nextStep) ||
      NEXT_STEPS.WAIT_FOR_KITCHEN;
    const ticket = trackedOrder?.ticket || orderRecord?.ticket || orderRecord?.order?.ticket;
    if (!isMountedRef.current) return;
    setPaymentStage(null);
    setPaymentError('');
    setPaymentNote('');
    await saveActiveOrder(resolvedOrderId, {
      ticket,
      restaurantName: restaurantDetails?.name || cartItems[0]?.restaurant_name,
      totalAmount: orderRecord?.totalAmount || orderRecord?.total_amount || total,
    });
    await clearCart();
    refreshNotifications?.();
    navigation.replace('TrackOrder', {
      orderId: resolvedOrderId,
      initialNextStep: resolvedStep,
      initialOrder: trackedOrder,
    });
  };

  const pollDeposit = async (depositIdToPoll, orderRecord) => {
    const resolvedOrderId = resolveOrderIdFromRecord(orderRecord);
    setActiveDepositId(String(depositIdToPoll));
    setPaymentError('');
    setPaymentStage('CONFIRM_MOMO_PIN');
    setPaymentNote('Check your phone and enter your Mobile Money PIN');

    const pollResult = await pollPaymentStatus(depositIdToPoll, {
      orderId: resolvedOrderId,
      intervalMs: 3500,
      maxAttempts: 30,
      shouldStop: () => stopPollingRef.current || !isMountedRef.current,
      onStatus: (res) => {
        if (!isMountedRef.current) return;
        const step = normalizeNextStep(res?.next_step);
        if (step === NEXT_STEPS.CONFIRM_MOMO_PIN || !step) {
          setPaymentNote('Check your phone and enter your Mobile Money PIN');
        }
      },
    });

    if (!isMountedRef.current) return;

    const resultStep = normalizeNextStep(pollResult.next_step);
    if (pollResult.success || (resultStep && PAID_NEXT_STEPS.has(resultStep))) {
      await finalizePaidOrder(
        orderRecord,
        resultStep && PAID_NEXT_STEPS.has(resultStep) ? resultStep : NEXT_STEPS.WAIT_FOR_KITCHEN,
        pollResult.prep_time ?? null,
      );
      return;
    }

    if (pollResult.status === 'TIMEOUT' || pollResult.status === 'CANCELLED_BY_CLIENT') {
      setPaymentError(
        pollResult.error ||
          'Check your phone and enter your Mobile Money PIN. Tap "Check Payment Status" once approved.',
      );
      setPaymentStage('TIMEOUT');
      return;
    }

    setActiveDepositId(null);
    setPaymentError(
      pollResult.failure_message ||
        pollResult.error ||
        'Mobile Money payment failed. Tap Retry Payment to try again.',
    );
    setPaymentStage('RETRY_PAYMENT');
  };

  const verifyExistingDeposit = async (depositIdToCheck, orderRecord) => {
    const resolvedOrderId = resolveOrderIdFromRecord(orderRecord);
    if (!depositIdToCheck || !resolvedOrderId) return;
    setCheckingStatus(true);
    setPaymentError('');
    try {
      const result = await getPaymentStatus(depositIdToCheck, resolvedOrderId);
      if (!isMountedRef.current) return;
      const step = normalizeNextStep(result.next_step);

      if (
        (step && PAID_NEXT_STEPS.has(step)) ||
        (!step && (result.status === 'COMPLETED' || result.status === 'PAID'))
      ) {
        await finalizePaidOrder(
          orderRecord,
          step && PAID_NEXT_STEPS.has(step) ? step : NEXT_STEPS.WAIT_FOR_KITCHEN,
          result.prep_time ?? null,
        );
        return;
      }

      if (
        step === NEXT_STEPS.RETRY_PAYMENT ||
        (!step && (result.status === 'FAILED' || result.status === 'REJECTED' || result.status === 'CANCELLED'))
      ) {
        setActiveDepositId(null);
        setPaymentError(
          result.failure_message || result.failureReason || 'Payment was declined or cancelled.',
        );
        setPaymentStage('RETRY_PAYMENT');
        return;
      }

      setPaymentNote('Check your phone and enter your Mobile Money PIN');
      setPaymentError(
        'Still waiting for MTN MoMo confirmation. Check your phone and enter your Mobile Money PIN, then tap Check Payment Status again.',
      );
      setPaymentStage('TIMEOUT');
    } catch (err) {
      if (!isMountedRef.current) return;
      setPaymentError(err.message || 'Could not reach the payment server to check status.');
      setPaymentStage('TIMEOUT');
    } finally {
      if (isMountedRef.current) setCheckingStatus(false);
    }
  };

  const runMobileMoneyPayment = async (orderRecord) => {
    const resolvedOrderId = resolveOrderIdFromRecord(orderRecord);
    if (!resolvedOrderId) {
      setPaymentError('Order ID is missing. Please try again.');
      setPaymentStage('RETRY_PAYMENT');
      return;
    }
    stopPollingRef.current = false;
    setPaymentError('');
    setPaymentNote('Sending MTN Mobile Money prompt...');
    setPaymentStage('INITIATING');
    try {
      const initResult = await initiatePayment({
        phone: phoneNumber,
        amount: orderRecord.totalAmount || orderRecord.total_amount || total,
        orderId: resolvedOrderId,
      });
      if (!isMountedRef.current) return;

      const step = normalizeNextStep(initResult.next_step);

      // 409 alreadyPaid OR paid next_step → go straight to tracking (WAIT_FOR_KITCHEN)
      if (initResult.alreadyPaid || (step && PAID_NEXT_STEPS.has(step))) {
        await finalizePaidOrder(
          orderRecord,
          step && PAID_NEXT_STEPS.has(step) ? step : NEXT_STEPS.WAIT_FOR_KITCHEN,
          initResult.prep_time ?? null,
        );
        return;
      }

      // RETRY_PAYMENT → show API failure_message + Retry Payment button (keep same order_id)
      if (step === NEXT_STEPS.RETRY_PAYMENT || initResult.success === false) {
        if (initResult.inFlight && initResult.depositId) {
          await pollDeposit(initResult.depositId, orderRecord);
          return;
        }
        setActiveDepositId(null);
        setPaymentError(
          initResult.failure_message ||
            initResult.error ||
            'Could not initiate Mobile Money payment.',
        );
        setPaymentStage('RETRY_PAYMENT');
        return;
      }

      // 409 inFlight OR CONFIRM_MOMO_PIN → resume polling returned depositId
      if (initResult.depositId) {
        await pollDeposit(initResult.depositId, orderRecord);
        return;
      }

      setPaymentError('Check your phone and enter your Mobile Money PIN');
      setPaymentStage('TIMEOUT');
    } catch (err) {
      if (!isMountedRef.current) return;
      setPaymentError(err.message || 'Payment initiation failed. Please check your number.');
      setPaymentStage('RETRY_PAYMENT');
    }
  };

  const handlePlaceOrder = async () => {
    if (!name.trim()) {
      feedback?.showAlert?.('Missing Info', 'Please enter your full name.');
      return;
    }
    if (deliveryMode === 'delivery' && !address.trim()) {
      feedback?.showAlert?.('Missing Info', 'Please enter your delivery address.');
      return;
    }
    if (!phoneValidation.valid) {
      feedback?.showAlert?.('Invalid Mobile Number', phoneValidation.error);
      return;
    }
    if (cartItems.length === 0) return;

    const vendorIds = new Set(
      cartItems.map((item) => resolveRestaurantId(item)).filter(Boolean),
    );
    if (vendorIds.size !== 1) {
      feedback?.showAlert?.(
        'Single Kitchen Required',
        'Orders can only include dishes from one kitchen at a time. Please check your basket.',
      );
      return;
    }

    setLoading(true);
    try {
      let orderRecord = pendingOrder;
      if (!orderRecord) {
        const resId = Array.from(vendorIds)[0] || restaurantDetails?.id;
        const payload = {
          restaurant_id: resId,
          user_zone_id: selectedZone ? String(selectedZone.id) : undefined,
          items: cartItems.map((item) => ({
            menu_item_id: item.menu_item_id || item.id,
            name: item.name,
            quantity: item.quantity,
            price: item.price,
          })),
          customer_phone: phoneNumber.trim(),
          customer_name: name.trim(),
          delivery_mode: deliveryMode,
          delivery_address:
            deliveryMode === 'pickup'
              ? 'PICKUP'
              : `${address.trim()}${description.trim() ? ` (${description.trim()})` : ''}`,
          payment_method: paymentMethod,
          idempotency_key: idempotencyKeyRef.current,
        };

        orderRecord = await createOrder(payload);
        setPendingOrder(orderRecord);
      }

      setLoading(false);

      const createStep = normalizeNextStep(
        orderRecord?.next_step || orderRecord?.order?.next_step,
      );
      const existingDepositId =
        orderRecord?.depositId ||
        orderRecord?.deposit_id ||
        orderRecord?.order?.deposit_id ||
        activeDepositId;

      if (createStep && PAID_NEXT_STEPS.has(createStep)) {
        await finalizePaidOrder(
          orderRecord,
          createStep,
          orderRecord?.prep_time ?? orderRecord?.order?.prep_time ?? null,
        );
        return;
      }

      if (createStep === NEXT_STEPS.CONFIRM_MOMO_PIN && existingDepositId) {
        stopPollingRef.current = false;
        await pollDeposit(existingDepositId, orderRecord);
        return;
      }

      if (createStep === NEXT_STEPS.RETRY_PAYMENT) {
        setPaymentError(
          orderRecord?.failure_message ||
            orderRecord?.order?.failure_message ||
            'Payment failed. Tap Retry Payment to try again.',
        );
        setPaymentStage('RETRY_PAYMENT');
        return;
      }

      await runMobileMoneyPayment(orderRecord);
    } catch (err) {
      setLoading(false);
      feedback?.showAlert?.('Order Error', err.message || 'Could not place order.');
    }
  };

  const displayRestaurantName =
    restaurantDetails?.name || cartItems[0]?.restaurant_name || 'Restaurant';
  const displayRestaurantLocation =
    restaurantDetails?.location || cartItems[0]?.restaurant_location || 'Bamenda';
  const displayRestaurantPhone = restaurantDetails?.phone || cartItems[0]?.restaurant_phone || null;
  const totalItemsCount = cartItems.reduce((s, i) => s + Number(i.quantity || 1), 0);

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <ScreenHeader
        title="Checkout"
        subtitle={displayRestaurantName}
        onBack={() => navigation.goBack()}
      />

      <KeyboardSafeView>
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        >
          {/* Fulfillment Mode Segmented Toggle */}
        <View style={styles.segmentedTrack}>
          <TouchableOpacity
            style={[styles.segmentBtn, deliveryMode === 'delivery' && styles.segmentBtnActive]}
            onPress={() => setDeliveryMode('delivery')}
            activeOpacity={0.8}
          >
            <AppIcon
              name="moped"
              size={17}
              color={deliveryMode === 'delivery' ? THEME.colors.ink : THEME.colors.inkMuted}
            />
            <Text
              style={[styles.segmentText, deliveryMode === 'delivery' && styles.segmentTextActive]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              Delivery
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.segmentBtn, deliveryMode === 'pickup' && styles.segmentBtnActive]}
            onPress={() => setDeliveryMode('pickup')}
            activeOpacity={0.8}
          >
            <AppIcon
              name="walk"
              size={17}
              color={deliveryMode === 'pickup' ? THEME.colors.ink : THEME.colors.inkMuted}
            />
            <Text
              style={[styles.segmentText, deliveryMode === 'pickup' && styles.segmentTextActive]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              Pick Up (Free)
            </Text>
          </TouchableOpacity>
        </View>

        {/* Preparing Kitchen & Actual Kitchen Phone */}
        <Text style={styles.sectionLabel}>
          {deliveryMode === 'pickup' ? 'Pick up kitchen' : 'Preparing kitchen'}
        </Text>
        <View style={[styles.card, CARD_SHADOW]}>
          <View style={styles.restaurantTopRow}>
            <RemoteImage
              uri={restaurantDetails?.logo}
              style={styles.restaurantIconBox}
              fallbackIcon="store"
              fallbackIconSize={20}
              fallbackIconColor={THEME.colors.primaryDark}
              fallbackBgColor={THEME.colors.primarySoft}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.dynamicResName} numberOfLines={1}>
                {displayRestaurantName}
              </Text>
              <Text style={styles.dynamicText} numberOfLines={1}>
                {displayRestaurantLocation}
              </Text>
            </View>
          </View>

          {displayRestaurantPhone ? (
            <View style={styles.restaurantPhoneBar}>
              <View style={{ flex: 1 }}>
                <Text style={styles.phoneCaption}>Kitchen phone</Text>
                <Text style={styles.restaurantPhoneValue}>{displayRestaurantPhone}</Text>
              </View>
              <TouchableOpacity
                style={styles.callVendorBtn}
                onPress={() => Linking.openURL(`tel:${displayRestaurantPhone}`).catch(() => {})}
                activeOpacity={0.82}
              >
                <AppIcon name="phone" size={14} color="#FFFFFF" />
                <Text style={styles.callVendorText}>Call</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {deliveryMode === 'pickup' ? (
            <Text style={styles.pickupHint}>
              Collect directly from {displayRestaurantName} with your order PIN.
            </Text>
          ) : null}
        </View>

        {/* Contact & Delivery Details */}
        <Text style={styles.sectionLabel}>
          {deliveryMode === 'delivery' ? 'Contact & delivery details' : 'Your contact details'}
        </Text>
        <View
          style={[styles.card, CARD_SHADOW]}
          onLayout={(e) => setOffset('contactCard', e.nativeEvent.layout.y)}
        >
          <View onLayout={(e) => setOffset('name', e.nativeEvent.layout.y)}>
            <Text style={styles.inputLabel}>
              Full name <Text style={styles.asterisk}>*</Text>
            </Text>
            <TextInput
              style={[styles.inputField, focusedField === 'name' && styles.inputFieldFocused]}
              value={name}
              onChangeText={setName}
              placeholder="e.g. Amina Ndi"
              placeholderTextColor={THEME.colors.inkSubtle}
              returnKeyType="next"
              blurOnSubmit={false}
              onFocus={() => {
                setFocusedField('name');
                scrollToField('name', 'contactCard');
              }}
              onBlur={() => setFocusedField(null)}
              onSubmitEditing={() => {
                if (deliveryMode === 'delivery') {
                  addressInputRef.current?.focus();
                } else {
                  phoneInputRef.current?.focus();
                }
              }}
            />
          </View>

          {deliveryMode === 'delivery' && (
            <>
              <View style={styles.fieldDivider} />
              <View onLayout={(e) => setOffset('address', e.nativeEvent.layout.y)}>
                <Text style={styles.inputLabel}>
                  Delivery address <Text style={styles.asterisk}>*</Text>
                </Text>
                <TextInput
                  ref={addressInputRef}
                  style={[styles.inputField, focusedField === 'address' && styles.inputFieldFocused]}
                  value={address}
                  onChangeText={setAddress}
                  placeholder="Commercial Avenue, Bamenda"
                  placeholderTextColor={THEME.colors.inkSubtle}
                  returnKeyType="next"
                  blurOnSubmit={false}
                  onFocus={() => {
                    setFocusedField('address');
                    scrollToField('address', 'contactCard');
                  }}
                  onBlur={() => setFocusedField(null)}
                  onSubmitEditing={() => descriptionInputRef.current?.focus()}
                />
              </View>

              <View style={styles.fieldDivider} />
              <View onLayout={(e) => setOffset('description', e.nativeEvent.layout.y)}>
                <Text style={styles.inputLabel}>Landmark or gate note (optional)</Text>
                <TextInput
                  ref={descriptionInputRef}
                  style={[
                    styles.inputField,
                    focusedField === 'description' && styles.inputFieldFocused,
                  ]}
                  value={description}
                  onChangeText={setDescription}
                  placeholder="e.g. Blue gate opposite pharmacy"
                  placeholderTextColor={THEME.colors.inkSubtle}
                  returnKeyType="next"
                  blurOnSubmit={false}
                  onFocus={() => {
                    setFocusedField('description');
                    scrollToField('description', 'contactCard');
                  }}
                  onBlur={() => setFocusedField(null)}
                  onSubmitEditing={() => phoneInputRef.current?.focus()}
                />
              </View>
            </>
          )}
        </View>

        {/* Payment Method (MTN Mobile Money Only) */}
        <Text style={styles.sectionLabel}>Payment method</Text>
        <View
          style={[styles.card, CARD_SHADOW]}
          onLayout={(e) => setOffset('paymentCard', e.nativeEvent.layout.y)}
        >
          <View style={styles.mtnHeaderRow}>
            <View style={styles.mtnLogo}>
              <Text style={styles.mtnLogoText}>MTN</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.mtnTitle}>MTN Mobile Money</Text>
              <Text style={styles.mtnSub}>Instant USSD prompt approval</Text>
            </View>
            <AppIcon name="check-circle" size={20} color={THEME.colors.primary} />
          </View>

          <View onLayout={(e) => setOffset('phone', e.nativeEvent.layout.y)}>
            <Text style={styles.inputLabel}>
              9-digit MTN MoMo number <Text style={styles.asterisk}>*</Text>
            </Text>
            <View
              style={[
                styles.phoneInputShell,
                focusedField === 'phone' && styles.inputFieldFocused,
              ]}
            >
              <View style={styles.prefixTag}>
                <Text style={styles.prefixText}>+237</Text>
              </View>
              <TextInput
                ref={phoneInputRef}
                style={styles.phoneInput}
                value={phoneNumber}
                onChangeText={setPhoneNumber}
                placeholder="670 12 34 56"
                placeholderTextColor={THEME.colors.inkSubtle}
                keyboardType="phone-pad"
                returnKeyType="done"
                onFocus={() => {
                  setFocusedField('phone');
                  scrollToField('phone', 'paymentCard');
                }}
                onBlur={() => setFocusedField(null)}
                onSubmitEditing={dismissKeyboard}
              />
            </View>
          </View>

          {savedMomoNumbers.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginTop: 10 }}
              contentContainerStyle={{ gap: 8 }}
            >
              {savedMomoNumbers.map((m) => {
                const selected = String(phoneNumber || '').replace(/\D/g, '') === String(m.phone || '').replace(/\D/g, '');
                return (
                  <TouchableOpacity
                    key={m.id}
                    style={[styles.savedNumChip, selected && styles.savedNumChipActive]}
                    onPress={() => setPhoneNumber(m.phone)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.savedNumText, selected && styles.savedNumTextActive]}>
                      {m.label || 'MTN'} · {m.phone}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          {phoneNumber.length > 0 && !phoneValidation.valid && (
            <Text style={styles.phoneErrorHint}>{phoneValidation.error}</Text>
          )}
        </View>

        {/* Basket & Order Summary */}
        <Text style={styles.sectionLabel}>
          Order summary · {totalItemsCount} {totalItemsCount === 1 ? 'item' : 'items'}
        </Text>
        <View style={[styles.card, CARD_SHADOW]}>
          {cartItems.map((item) => (
            <View key={item.menu_item_id || item.id} style={styles.basketItemRow}>
              <Text style={styles.basketQty}>{item.quantity}x</Text>
              <Text style={styles.basketName} numberOfLines={1}>
                {item.name}
              </Text>
              <Text style={styles.basketPrice}>
                {(item.price * item.quantity).toLocaleString()} XAF
              </Text>
            </View>
          ))}

          <View style={styles.summaryDivider} />

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Subtotal</Text>
            <Text style={styles.summaryValue}>{subtotal.toLocaleString()} XAF</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Delivery fee</Text>
            {isCalculating ? (
              <ActivityIndicator size="small" color={THEME.colors.primary} />
            ) : (
              <Text
                style={[
                  styles.summaryValue,
                  deliveryFee === 0 && { color: THEME.colors.primaryDark },
                ]}
              >
                {deliveryFee === 0 ? 'Free' : `${deliveryFee.toLocaleString()} XAF`}
              </Text>
            )}
          </View>

          <View style={styles.summaryDivider} />

          <View style={[styles.summaryRow, { marginBottom: 0 }]}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalValue}>{total.toLocaleString()} XAF</Text>
          </View>
        </View>
        </ScrollView>

        {!hideStickyFooter && (
          <View style={styles.fixedBottomContainer}>
            <ScaleButton
              onPress={handlePlaceOrder}
              style={styles.payBtn}
              disabled={loading || isCalculating}
            >
              {loading ? (
                <Text style={styles.payBtnText}>Creating Order...</Text>
              ) : (
                <View style={styles.payRow}>
                  <Text style={styles.payBtnText}>
                    Pay {total.toLocaleString()} XAF
                  </Text>
                  <AppIcon name="lock" size={16} color="#FFFFFF" />
                </View>
              )}
            </ScaleButton>
          </View>
        )}
      </KeyboardSafeView>

      <Modal visible={Boolean(paymentStage)} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {paymentStage === 'TIMEOUT' ? (
              <>
                <View style={styles.warnIconBg}>
                  <AppIcon name="clock-outline" size={28} color={THEME.colors.warning} />
                </View>
                <Text style={styles.modalTitle}>Check your phone</Text>
                <Text style={styles.modalText}>
                  {paymentError || 'Check your phone and enter your Mobile Money PIN'}
                </Text>
                <ScaleButton
                  style={styles.retryBtn}
                  disabled={checkingStatus}
                  onPress={() =>
                    pendingOrder && activeDepositId
                      ? verifyExistingDeposit(activeDepositId, pendingOrder)
                      : pendingOrder && runMobileMoneyPayment(pendingOrder)
                  }
                >
                  <Text style={styles.retryBtnText}>
                    {checkingStatus ? 'Checking...' : 'Check Payment Status'}
                  </Text>
                </ScaleButton>
                <TouchableOpacity
                  style={styles.editNumBtn}
                  onPress={() => setPaymentStage(null)}
                >
                  <Text style={styles.editNumText}>Close for now</Text>
                </TouchableOpacity>
              </>
            ) : paymentStage === 'RETRY_PAYMENT' ? (
              <>
                <View style={styles.failIconBg}>
                  <AppIcon name="alert" size={28} color={THEME.colors.danger} />
                </View>
                <Text style={styles.modalTitle}>Payment not completed</Text>
                <Text style={styles.modalText}>
                  {paymentError || 'Mobile Money payment failed. Please try again.'}
                </Text>
                <ScaleButton
                  style={styles.retryBtn}
                  onPress={() => pendingOrder && runMobileMoneyPayment(pendingOrder)}
                >
                  <Text style={styles.retryBtnText}>Retry Payment</Text>
                </ScaleButton>
                <TouchableOpacity
                  style={styles.editNumBtn}
                  onPress={() => setPaymentStage(null)}
                >
                  <Text style={styles.editNumText}>Edit phone number</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <ActivityIndicator
                  size="large"
                  color={THEME.colors.primary}
                  style={{ marginBottom: 18 }}
                />
                <Text style={styles.modalTitle}>
                  {paymentStage === 'INITIATING'
                    ? 'Sending MoMo prompt...'
                    : 'Confirm Mobile Money PIN'}
                </Text>
                <Text style={styles.modalText}>
                  {paymentNote ||
                    (paymentStage === 'INITIATING'
                      ? 'Connecting to MTN Mobile Money...'
                      : 'Check your phone and enter your Mobile Money PIN')}
                </Text>
                {paymentStage === 'CONFIRM_MOMO_PIN' && (
                  <TouchableOpacity
                    style={styles.editNumBtn}
                    onPress={() => {
                      stopPollingRef.current = true;
                    }}
                  >
                    <Text style={styles.editNumText}>Pause waiting</Text>
                  </TouchableOpacity>
                )}
              </>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.colors.canvas },
  scrollContent: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 28 },
  segmentedTrack: {
    flexDirection: 'row',
    backgroundColor: THEME.colors.canvasAlt,
    borderRadius: THEME.radius.md,
    padding: 4,
    marginBottom: 14,
  },
  segmentBtn: {
    flex: 1,
    minHeight: IS_NATIVE_MOBILE ? 48 : THEME.hitTarget,
    paddingHorizontal: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
    gap: 6,
  },
  segmentBtnActive: {
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  segmentText: {
    fontFamily: THEME.font,
    fontWeight: '600',
    color: THEME.colors.inkMuted,
    fontSize: rf(14.5),
    flexShrink: 1,
  },
  segmentTextActive: { color: THEME.colors.ink, fontWeight: '700' },
  sectionLabel: {
    fontFamily: THEME.font,
    fontSize: rf(15.5),
    fontWeight: '700',
    color: THEME.colors.ink,
    marginBottom: 8,
    marginTop: 6,
    marginLeft: 2,
    ...TABULAR_NUMS,
  },
  card: {
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.lg,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  restaurantTopRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  restaurantIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: THEME.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  dynamicResName: {
    fontFamily: THEME.font,
    fontSize: rf(17.5),
    fontWeight: '700',
    color: THEME.colors.ink,
    marginBottom: 2,
  },
  dynamicText: {
    fontFamily: THEME.font,
    fontSize: rf(14),
    color: THEME.colors.inkMuted,
    fontWeight: '500',
  },
  restaurantPhoneBar: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.hairline,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  phoneCaption: {
    fontFamily: THEME.font,
    fontSize: rf(13),
    fontWeight: '600',
    color: THEME.colors.inkMuted,
  },
  restaurantPhoneValue: {
    fontFamily: THEME.font,
    fontSize: rf(16),
    fontWeight: '700',
    color: THEME.colors.ink,
    marginTop: 2,
    ...TABULAR_NUMS,
  },
  callVendorBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.primary,
    minHeight: 42,
    paddingHorizontal: 15,
    borderRadius: 11,
    gap: 6,
  },
  callVendorText: { fontFamily: THEME.font, color: '#FFFFFF', fontWeight: '700', fontSize: rf(14.5) },
  pickupHint: {
    fontFamily: THEME.font,
    marginTop: 10,
    fontSize: rf(14),
    color: THEME.colors.inkMuted,
    fontWeight: '500',
    lineHeight: rlh(20),
  },
  inputLabel: {
    fontFamily: THEME.font,
    fontSize: rf(14),
    fontWeight: '600',
    color: THEME.colors.inkSecondary,
    marginBottom: 7,
  },
  asterisk: { color: THEME.colors.danger },
  inputField: {
    fontFamily: THEME.font,
    fontSize: rf(16),
    color: THEME.colors.ink,
    fontWeight: '600',
    backgroundColor: THEME.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: IS_NATIVE_MOBILE ? 54 : 50,
  },
  inputFieldFocused: {
    backgroundColor: THEME.colors.surface,
    borderColor: THEME.colors.primary,
    borderWidth: 1.5,
  },
  fieldDivider: { height: 12 },
  mtnBadgeMini: {
    backgroundColor: THEME.colors.mtnYellow,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  mtnBadgeMiniText: { fontFamily: THEME.font, fontSize: rf(11), fontWeight: '800', color: '#000000' },
  mtnHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.hairline,
  },
  mtnLogo: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: THEME.colors.mtnYellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mtnLogoText: { fontFamily: THEME.font, color: '#000000', fontWeight: '800', fontSize: rf(12) },
  mtnTitle: { fontFamily: THEME.font, fontSize: rf(17), fontWeight: '700', color: THEME.colors.ink },
  mtnSub: { fontFamily: THEME.font, fontSize: rf(13.5), color: THEME.colors.inkMuted, marginTop: 1 },
  phoneInputShell: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: 12,
    height: IS_NATIVE_MOBILE ? 56 : 52,
    paddingHorizontal: 12,
    gap: 10,
  },
  prefixTag: {
    paddingRight: 10,
    borderRightWidth: 1,
    borderRightColor: THEME.colors.border,
  },
  prefixText: {
    fontFamily: THEME.font,
    fontSize: rf(15.5),
    fontWeight: '700',
    color: THEME.colors.ink,
    ...TABULAR_NUMS,
  },
  phoneInput: {
    fontFamily: THEME.font,
    flex: 1,
    fontSize: rf(16.5),
    fontWeight: '700',
    color: THEME.colors.ink,
    ...TABULAR_NUMS,
  },
  phoneErrorHint: {
    fontFamily: THEME.font,
    marginTop: 8,
    fontSize: rf(13.5),
    fontWeight: '600',
    color: THEME.colors.danger,
  },
  cashHelperNote: {
    fontFamily: THEME.font,
    fontSize: rf(14),
    color: THEME.colors.inkMuted,
    marginTop: 8,
    fontWeight: '500',
    ...TABULAR_NUMS,
  },
  basketItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    gap: 8,
  },
  basketQty: {
    fontFamily: THEME.font,
    fontSize: rf(14.5),
    fontWeight: '700',
    color: THEME.colors.primaryDark,
    minWidth: 32,
    ...TABULAR_NUMS,
  },
  basketName: {
    fontFamily: THEME.font,
    flex: 1,
    minWidth: 0,
    fontSize: rf(15),
    fontWeight: '600',
    color: THEME.colors.ink,
  },
  basketPrice: {
    fontFamily: THEME.font,
    fontSize: rf(15),
    fontWeight: '700',
    color: THEME.colors.ink,
    flexShrink: 0,
    ...TABULAR_NUMS,
  },
  summaryDivider: {
    height: 1,
    backgroundColor: THEME.colors.hairline,
    marginVertical: 11,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  summaryLabel: { fontFamily: THEME.font, color: THEME.colors.inkMuted, fontSize: rf(15.5), fontWeight: '500' },
  summaryValue: {
    fontFamily: THEME.font,
    color: THEME.colors.ink,
    fontSize: rf(16),
    fontWeight: '700',
    ...TABULAR_NUMS,
  },
  totalLabel: { fontFamily: THEME.font, color: THEME.colors.ink, fontSize: rf(18), fontWeight: '800' },
  totalValue: {
    fontFamily: THEME.font,
    color: THEME.colors.ink,
    fontSize: rf(20.5),
    fontWeight: '800',
    ...TABULAR_NUMS,
  },
  fixedBottomContainer: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: THEME.colors.surface,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.border,
  },
  payBtn: {
    backgroundColor: THEME.colors.primary,
    height: IS_NATIVE_MOBILE ? 58 : 54,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  payRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  payBtnText: {
    fontFamily: THEME.font,
    color: '#FFFFFF',
    fontSize: rf(16.5),
    fontWeight: '700',
    ...TABULAR_NUMS,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 37, 51, 0.54)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalContent: {
    backgroundColor: THEME.colors.surface,
    width: '100%',
    maxWidth: 340,
    padding: 26,
    borderRadius: 24,
    alignItems: 'center',
  },
  failIconBg: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: THEME.colors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  warnIconBg: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFF7ED',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  savedNumChip: {
    backgroundColor: THEME.colors.canvasAlt,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
  },
  savedNumChipActive: {
    backgroundColor: THEME.colors.primarySoft,
    borderColor: THEME.colors.primary,
  },
  savedNumText: {
    fontFamily: THEME.font,
    fontSize: rf(12.5),
    fontWeight: '600',
    color: THEME.colors.inkSecondary,
    ...TABULAR_NUMS,
  },
  savedNumTextActive: {
    color: THEME.colors.primaryDark,
    fontWeight: '700',
  },
  modalTitle: {
    fontFamily: THEME.font,
    fontSize: rf(21),
    fontWeight: '800',
    color: THEME.colors.ink,
    marginBottom: 8,
    textAlign: 'center',
  },
  modalText: {
    fontFamily: THEME.font,
    fontSize: rf(15.5),
    textAlign: 'center',
    color: THEME.colors.inkSecondary,
    lineHeight: rlh(22),
    marginBottom: 18,
  },
  retryBtn: {
    width: '100%',
    backgroundColor: THEME.colors.primary,
    height: IS_NATIVE_MOBILE ? 54 : 50,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  retryBtnText: { fontFamily: THEME.font, color: '#FFFFFF', fontWeight: '700', fontSize: rf(16) },
  switchBtn: {
    width: '100%',
    backgroundColor: THEME.colors.canvas,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    height: IS_NATIVE_MOBILE ? 54 : 50,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchBtnText: { fontFamily: THEME.font, color: THEME.colors.ink, fontWeight: '700', fontSize: rf(15) },
  editNumBtn: { minHeight: 44, justifyContent: 'center', marginTop: 8 },
  editNumText: { fontFamily: THEME.font, color: THEME.colors.inkMuted, fontWeight: '600', fontSize: rf(15) },
});
