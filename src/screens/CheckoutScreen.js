import React, { useContext, useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  ActivityIndicator,
  Text,
  SafeAreaView,
  Linking,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useRoute } from '../navigation/Navigator';
import { CartContext } from '../context/CartContext';
import { AuthContext } from '../context/AuthContext';
import { FeedbackContext } from '../context/FeedbackContext';
import { NotificationContext } from '../context/NotificationContext';
import { JAKARTA_FONT } from '../constants/typography';
import ScaleButton from '../components/ScaleButton';
import GradientBox from '../components/GradientBox';
import AppIcon from '../components/AppIcon';
import { createOrder, getOrderPreview, getRestaurants, trackOrderStatus } from '../api/client';
import {
  initiatePayment,
  pollPaymentStatus,
  validateCameroonPhone,
} from '../services/pawapay';

const COLORS = {
  primary: '#FFCC00',
  dark: '#0A2533',
  background: '#F5F7FA',
  white: '#FFFFFF',
  green: '#00B14F',
  greenSoft: '#ECFDF5',
  gray: '#9CA3AF',
  muted: '#64748B',
  border: '#E2E8F0',
  red: '#FF4D4D',
};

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
  const [paymentStage, setPaymentStage] = useState(null); // null | 'INITIATING' | 'WAITING_PIN' | 'FAILED'
  const [paymentError, setPaymentError] = useState('');
  const [deliveryMode, setDeliveryMode] = useState('delivery'); // 'delivery' | 'pickup'
  const [paymentMethod, setPaymentMethod] = useState('MTN_MOMO_CMR'); // 'MTN_MOMO_CMR' | 'CASH_ON_DELIVERY'

  const [deliveryFee, setDeliveryFee] = useState(1000);
  const [isCalculating, setIsCalculating] = useState(false);

  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');

  const [restaurantDetails, setRestaurantDetails] = useState(null);
  const [pendingOrder, setPendingOrder] = useState(null);
  const idempotencyKeyRef = useRef(`idem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);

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
        });
      } else {
        setRestaurantDetails({
          id: resId || null,
          name: resNameFallback || 'Kitchen',
          location: firstItem?.restaurant_location || 'Bamenda',
          phone: firstItem?.restaurant_phone || null,
        });
      }
    };
    fetchRestaurant();
    return () => {
      active = false;
    };
  }, [cartItems]);

  useEffect(() => {
    const calculateFee = async () => {
      if (deliveryMode === 'pickup') {
        setDeliveryFee(0);
        return;
      }
      if (cartItems.length === 0) return;
      setIsCalculating(true);
      try {
        const preview = await getOrderPreview({
          restaurant_id: cartItems[0]?.restaurant_id || restaurantDetails?.id,
          delivery_mode: deliveryMode,
          items: cartItems.map((i) => ({ price: i.price, quantity: i.quantity })),
        });
        if (preview && preview.delivery_fee !== undefined) {
          setDeliveryFee(preview.delivery_fee);
        }
      } finally {
        setIsCalculating(false);
      }
    };
    calculateFee();
  }, [deliveryMode, cartItems, restaurantDetails?.id]);

  const subtotal = getTotalPrice();
  const total = subtotal + deliveryFee;

  const phoneValidation = validateCameroonPhone(phoneNumber);

  const runMobileMoneyPayment = async (orderRecord) => {
    setPaymentError('');
    setPaymentStage('INITIATING');
    try {
      const initResult = await initiatePayment({
        phone: phoneNumber,
        amount: orderRecord.totalAmount || total,
        orderId: orderRecord.orderId,
        provider: 'MTN_MOMO_CMR',
      });

      setPaymentStage('WAITING_PIN');
      const pollResult = await pollPaymentStatus(initResult.depositId, {
        orderId: orderRecord.orderId,
        intervalMs: 900,
        maxAttempts: 12,
      });

      if (pollResult.success) {
        const tracked = await trackOrderStatus(orderRecord.orderId).catch(() => null);
        const verificationCode = tracked?.order?.delivery_otp || orderRecord.verificationCode;
        const ticket = tracked?.order?.ticket || orderRecord.ticket || orderRecord.order?.ticket;
        setPaymentStage(null);
        await saveActiveOrder(orderRecord.orderId, {
          ticket,
          restaurantName: restaurantDetails?.name || cartItems[0]?.restaurant_name,
          totalAmount: orderRecord.totalAmount || total,
        });
        await clearCart();
        refreshNotifications?.();
        navigation.replace('OrderSuccess', {
          orderId: orderRecord.orderId,
          verificationCode,
          totalPrice: orderRecord.totalAmount || total,
          paymentMethodLabel: 'MTN Mobile Money',
          paymentStatus: 'PAID',
        });
      } else {
        setPaymentError(pollResult.error || 'Payment could not be completed.');
        setPaymentStage('FAILED');
      }
    } catch (err) {
      setPaymentError(err.message || 'Payment initiation failed. Please check your number.');
      setPaymentStage('FAILED');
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
    if (paymentMethod !== 'CASH_ON_DELIVERY' && !phoneValidation.valid) {
      feedback?.showAlert?.('Invalid Mobile Number', phoneValidation.error);
      return;
    }
    if (paymentMethod === 'CASH_ON_DELIVERY' && !phoneNumber.trim()) {
      feedback?.showAlert?.('Missing Contact Phone', 'Enter a phone number so the rider can reach you.');
      return;
    }
    if (cartItems.length === 0) return;

    setLoading(true);
    try {
      let orderRecord = pendingOrder;
      if (!orderRecord) {
        const resId =
          cartItems[0]?.restaurant_id || cartItems[0]?.restaurantId || restaurantDetails?.id;
        const payload = {
          restaurant_id: resId,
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

      if (paymentMethod === 'CASH_ON_DELIVERY') {
        await saveActiveOrder(orderRecord.orderId, {
          ticket: orderRecord.ticket || orderRecord.order?.ticket,
          restaurantName: restaurantDetails?.name || cartItems[0]?.restaurant_name,
          totalAmount: orderRecord.totalAmount || total,
        });
        await clearCart();
        refreshNotifications?.();
        navigation.replace('OrderSuccess', {
          orderId: orderRecord.orderId,
          verificationCode: orderRecord.verificationCode,
          totalPrice: orderRecord.totalAmount || total,
          paymentMethodLabel: 'Cash on Delivery',
          paymentStatus: 'CASH_DUE',
        });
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

  return (
    <SafeAreaView style={styles.container}>
      <GradientBox colors={['#F1F5F9', '#E2E8F0']} style={styles.bgGradient}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <AppIcon name="arrow-left" size={20} color={COLORS.dark} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Checkout</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120 }}>
          {/* Delivery vs Pick Up Toggle */}
          <View style={styles.toggleContainer}>
            <TouchableOpacity
              style={[styles.toggleBtn, deliveryMode === 'delivery' && styles.toggleBtnActive]}
              onPress={() => setDeliveryMode('delivery')}
            >
              <AppIcon
                name="moped"
                size={18}
                color={deliveryMode === 'delivery' ? COLORS.white : COLORS.dark}
              />
              <Text
                style={[styles.toggleText, deliveryMode === 'delivery' && styles.toggleTextActive]}
              >
                Delivery
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.toggleBtn, deliveryMode === 'pickup' && styles.toggleBtnActive]}
              onPress={() => setDeliveryMode('pickup')}
            >
              <AppIcon
                name="walk"
                size={18}
                color={deliveryMode === 'pickup' ? COLORS.white : COLORS.dark}
              />
              <Text
                style={[styles.toggleText, deliveryMode === 'pickup' && styles.toggleTextActive]}
              >
                Pick Up (Free)
              </Text>
            </TouchableOpacity>
          </View>

          {/* Actual Restaurant & Direct Kitchen Number */}
          <Text style={styles.sectionLabel}>
            {deliveryMode === 'pickup' ? 'Pick Up Restaurant' : 'Preparing Restaurant'}
          </Text>
          <View style={styles.restaurantCard}>
            <View style={styles.restaurantTopRow}>
              <View style={styles.restaurantIconBox}>
                <AppIcon name="store" size={20} color={COLORS.green} />
              </View>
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
                  <Text style={styles.restaurantPhoneLabel}>Restaurant Number</Text>
                  <Text style={styles.restaurantPhoneValue}>{displayRestaurantPhone}</Text>
                </View>
                <TouchableOpacity
                  style={styles.callVendorBtn}
                  onPress={() => Linking.openURL(`tel:${displayRestaurantPhone}`).catch(() => {})}
                  activeOpacity={0.85}
                >
                  <AppIcon name="phone" size={14} color="#FFFFFF" />
                  <Text style={styles.callVendorText}>Call</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            {deliveryMode === 'pickup' ? (
              <Text style={styles.pickupHint}>
                Collect directly from {displayRestaurantName} counter with your order PIN.
              </Text>
            ) : null}
          </View>

          {/* Basket Preview */}
          <Text style={styles.sectionLabel}>
            Basket ({cartItems.reduce((s, i) => s + i.quantity, 0)} items)
          </Text>
          <View style={styles.glassCard}>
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
          </View>

          {/* Contact Info */}
          <Text style={styles.sectionLabel}>Your Contact Info</Text>
          <View style={styles.glassCard}>
            <View style={styles.rowStart}>
              <View style={[styles.iconBox, { backgroundColor: 'rgba(0, 177, 79, 0.12)' }]}>
                <AppIcon name="account" size={20} color={COLORS.green} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>
                  Your Name <Text style={styles.asterisk}>*</Text>
                </Text>
                <TextInput
                  style={styles.textInputBold}
                  value={name}
                  onChangeText={setName}
                  placeholder="e.g. John Doe"
                  placeholderTextColor={COLORS.gray}
                />
              </View>
            </View>
          </View>

          {/* Delivery Details (Only in Delivery Mode) */}
          {deliveryMode === 'delivery' && (
            <>
              <Text style={styles.sectionLabel}>Delivery Details</Text>
              <View style={styles.glassCard}>
                <View style={styles.rowStart}>
                  <View style={[styles.iconBox, { backgroundColor: 'rgba(10, 37, 51, 0.1)' }]}>
                    <AppIcon name="map-marker" size={20} color={COLORS.dark} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.inputLabel}>
                      Address / Location <Text style={styles.asterisk}>*</Text>
                    </Text>
                    <TextInput
                      style={styles.textInputBold}
                      value={address}
                      onChangeText={setAddress}
                      placeholder="Commercial Avenue, Bamenda"
                      placeholderTextColor={COLORS.gray}
                    />
                    <View style={styles.divider} />
                    <Text style={styles.inputLabel}>Landmark (Optional)</Text>
                    <TextInput
                      style={styles.textInputNormal}
                      value={description}
                      onChangeText={setDescription}
                      placeholder="e.g. Blue gate opposite pharmacy"
                      placeholderTextColor={COLORS.gray}
                    />
                  </View>
                </View>
              </View>
            </>
          )}

          {/* Payment Method Selector (MTN MoMo & Cash only) */}
          <Text style={styles.sectionLabel}>Payment Method</Text>
          <View style={styles.paymentSwitchRow}>
            <TouchableOpacity
              style={[
                styles.methodChip,
                paymentMethod === 'MTN_MOMO_CMR' && styles.methodChipMtn,
              ]}
              onPress={() => setPaymentMethod('MTN_MOMO_CMR')}
            >
              <Text
                style={[
                  styles.methodChipText,
                  paymentMethod === 'MTN_MOMO_CMR' && { color: COLORS.dark },
                ]}
              >
                MTN MoMo
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.methodChip,
                paymentMethod === 'CASH_ON_DELIVERY' && styles.methodChipCash,
              ]}
              onPress={() => setPaymentMethod('CASH_ON_DELIVERY')}
            >
              <Text
                style={[
                  styles.methodChipText,
                  paymentMethod === 'CASH_ON_DELIVERY' && { color: '#FFFFFF' },
                ]}
              >
                Cash on Delivery
              </Text>
            </TouchableOpacity>
          </View>

          {paymentMethod !== 'CASH_ON_DELIVERY' ? (
            <GradientBox colors={['#FFD700', '#FFB300']} style={styles.momoCard}>
              <View style={styles.rowBetween}>
                <View style={styles.row}>
                  <View style={styles.mtnLogo}>
                    <Text style={styles.mtnLogoText}>MTN</Text>
                  </View>
                  <Text style={styles.mtnTitle}>MTN Mobile Money</Text>
                </View>
                <AppIcon name="check-circle" size={22} color={COLORS.dark} />
              </View>

              <Text style={styles.mtnInstruction}>Enter your 9-digit MTN MoMo number *</Text>

              <TextInput
                style={styles.whiteInput}
                value={phoneNumber}
                onChangeText={setPhoneNumber}
                placeholder="e.g. 670 12 34 56"
                placeholderTextColor="#9CA3AF"
                keyboardType="phone-pad"
              />

              {phoneNumber.length > 0 && !phoneValidation.valid && (
                <Text style={styles.phoneErrorHint}>{phoneValidation.error}</Text>
              )}
              <Text style={styles.helperNote}>
                Tip: Numbers ending in 0000 simulate a declined payment so you can test retry.
              </Text>
            </GradientBox>
          ) : (
            <View style={styles.glassCard}>
              <Text style={styles.inputLabel}>Your Contact Phone for Rider *</Text>
              <TextInput
                style={styles.textInputBold}
                value={phoneNumber}
                onChangeText={setPhoneNumber}
                placeholder="e.g. 670 12 34 56"
                placeholderTextColor={COLORS.gray}
                keyboardType="phone-pad"
              />
              <Text style={styles.cashHelperNote}>
                Pay in cash ({total.toLocaleString()} XAF) when your meal arrives.
              </Text>
            </View>
          )}

          {/* Order Summary */}
          <Text style={styles.sectionLabel}>Order Summary</Text>
          <View style={styles.summaryCard}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Subtotal</Text>
              <Text style={styles.summaryValue}>{subtotal.toLocaleString()} XAF</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Delivery Fee</Text>
              {isCalculating ? (
                <ActivityIndicator size="small" color={COLORS.dark} />
              ) : (
                <Text
                  style={[styles.summaryValue, deliveryFee === 0 && { color: COLORS.green }]}
                >
                  {deliveryFee === 0 ? 'FREE' : `${deliveryFee.toLocaleString()} XAF`}
                </Text>
              )}
            </View>
            <View style={styles.dashedLine} />
            <View style={styles.summaryRow}>
              <Text style={styles.totalLabel}>Total to Pay</Text>
              <Text style={styles.totalValue}>{total.toLocaleString()} XAF</Text>
            </View>
          </View>
        </ScrollView>

        <View style={styles.fixedBottomContainer}>
          <ScaleButton
            onPress={handlePlaceOrder}
            style={styles.payBtn}
            disabled={loading || isCalculating}
          >
            {loading ? (
              <Text style={styles.payBtnText}>Creating Order...</Text>
            ) : (
              <View style={styles.row}>
                <Text style={styles.payBtnText}>
                  {paymentMethod === 'CASH_ON_DELIVERY'
                    ? `Place Order (${total.toLocaleString()} XAF)`
                    : `Pay ${total.toLocaleString()} XAF with MTN MoMo`}
                </Text>
                <AppIcon name="lock" size={17} color="#FFFFFF" style={{ marginLeft: 8 }} />
              </View>
            )}
          </ScaleButton>
        </View>
      </GradientBox>

      {/* Live Payment Modal (Initiating / Waiting for PIN / Failed Retry) */}
      <Modal visible={Boolean(paymentStage)} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {paymentStage === 'FAILED' ? (
              <>
                <View style={styles.failIconBg}>
                  <AppIcon name="alert" size={32} color={COLORS.red} />
                </View>
                <Text style={styles.modalTitle}>Payment Failed</Text>
                <Text style={styles.modalText}>{paymentError}</Text>
                <TouchableOpacity
                  style={styles.retryBtn}
                  onPress={() => pendingOrder && runMobileMoneyPayment(pendingOrder)}
                >
                  <Text style={styles.retryBtnText}>Retry MTN MoMo</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.switchBtn}
                  onPress={() => {
                    setPaymentStage(null);
                    setPaymentMethod('CASH_ON_DELIVERY');
                  }}
                >
                  <Text style={styles.switchBtnText}>Switch to Cash on Delivery</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{ marginTop: 12 }}
                  onPress={() => setPaymentStage(null)}
                >
                  <Text style={{ color: COLORS.gray, fontWeight: '700', fontSize: 13 }}>
                    Edit Number
                  </Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <ActivityIndicator size="large" color={COLORS.primary} style={{ marginBottom: 18 }} />
                <Text style={styles.modalTitle}>
                  {paymentStage === 'INITIATING' ? 'Sending Prompt...' : 'Confirm Payment'}
                </Text>
                <Text style={styles.modalText}>
                  {paymentStage === 'INITIATING'
                    ? 'Connecting to MTN Mobile Money...'
                    : `Please approve the ${total.toLocaleString()} XAF MTN MoMo prompt on ${phoneNumber}.`}
                </Text>
              </>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  bgGradient: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 10,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontFamily: JAKARTA_FONT,
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.dark,
  },
  toggleContainer: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    padding: 5,
    marginVertical: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  toggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: 24,
    gap: 8,
  },
  toggleBtnActive: { backgroundColor: COLORS.dark },
  toggleText: { fontFamily: JAKARTA_FONT, fontWeight: '700', color: COLORS.dark, fontSize: 13 },
  toggleTextActive: { color: COLORS.white },
  sectionLabel: {
    fontFamily: JAKARTA_FONT,
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.dark,
    marginBottom: 8,
    marginTop: 12,
    marginLeft: 4,
    opacity: 0.85,
  },
  restaurantCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  restaurantTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  restaurantIconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: COLORS.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restaurantPhoneBar: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  restaurantPhoneLabel: {
    fontFamily: JAKARTA_FONT,
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.muted,
    textTransform: 'uppercase',
  },
  restaurantPhoneValue: {
    fontFamily: JAKARTA_FONT,
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.dark,
    marginTop: 2,
  },
  pickupHint: {
    fontFamily: JAKARTA_FONT,
    marginTop: 10,
    fontSize: 12,
    color: COLORS.muted,
    fontWeight: '600',
  },
  glassCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  basketItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    gap: 8,
  },
  basketQty: { fontFamily: JAKARTA_FONT, fontSize: 13, fontWeight: '800', color: COLORS.green, width: 28 },
  basketName: { fontFamily: JAKARTA_FONT, flex: 1, fontSize: 13, fontWeight: '700', color: COLORS.dark },
  basketPrice: { fontFamily: JAKARTA_FONT, fontSize: 13, fontWeight: '800', color: COLORS.dark },
  rowStart: { flexDirection: 'row', alignItems: 'flex-start' },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  inputLabel: {
    fontFamily: JAKARTA_FONT,
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.muted,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  asterisk: { color: COLORS.red },
  textInputBold: {
    fontFamily: JAKARTA_FONT,
    fontSize: 15,
    color: COLORS.dark,
    fontWeight: '700',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  textInputNormal: {
    fontFamily: JAKARTA_FONT,
    fontSize: 14,
    color: COLORS.dark,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  divider: { height: 1, backgroundColor: '#F1F5F9', marginVertical: 12 },
  dynamicResName: { fontFamily: JAKARTA_FONT, fontSize: 16, fontWeight: '800', color: COLORS.dark, marginBottom: 2 },
  dynamicText: { fontFamily: JAKARTA_FONT, fontSize: 12.5, color: COLORS.muted, fontWeight: '500' },
  callVendorBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.green,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    gap: 6,
  },
  callVendorText: { fontFamily: JAKARTA_FONT, color: '#FFFFFF', fontWeight: '800', fontSize: 12.5 },
  paymentSwitchRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  methodChip: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  methodChipMtn: { backgroundColor: '#FFCC00', borderColor: '#EAB308' },
  methodChipCash: { backgroundColor: COLORS.dark, borderColor: COLORS.dark },
  methodChipText: { fontFamily: JAKARTA_FONT, fontSize: 13, fontWeight: '800', color: COLORS.dark },
  momoCard: { borderRadius: 22, padding: 20, marginBottom: 6 },
  mtnLogo: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  mtnLogoText: { fontFamily: JAKARTA_FONT, color: COLORS.primary, fontWeight: '800', fontSize: 11 },
  mtnTitle: { fontFamily: JAKARTA_FONT, fontSize: 18, fontWeight: '800', color: COLORS.dark },
  mtnInstruction: {
    fontFamily: JAKARTA_FONT,
    fontSize: 12,
    color: 'rgba(10, 37, 51, 0.85)',
    marginTop: 16,
    marginBottom: 8,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  whiteInput: {
    fontFamily: JAKARTA_FONT,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    height: 50,
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.dark,
    textAlign: 'center',
    paddingHorizontal: 12,
  },
  phoneErrorHint: {
    fontFamily: JAKARTA_FONT,
    marginTop: 8,
    fontSize: 11,
    fontWeight: '700',
    color: '#991B1B',
    backgroundColor: 'rgba(255,255,255,0.85)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  helperNote: {
    fontFamily: JAKARTA_FONT,
    marginTop: 8,
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(10,37,51,0.75)',
  },
  cashHelperNote: {
    fontFamily: JAKARTA_FONT,
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 8,
    fontWeight: '500',
  },
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  summaryLabel: { fontFamily: JAKARTA_FONT, color: COLORS.muted, fontSize: 14, fontWeight: '600' },
  summaryValue: { fontFamily: JAKARTA_FONT, color: COLORS.dark, fontSize: 15, fontWeight: '800' },
  dashedLine: { height: 1, backgroundColor: '#F1F5F9', marginVertical: 10 },
  totalLabel: { fontFamily: JAKARTA_FONT, color: COLORS.dark, fontSize: 17, fontWeight: '800' },
  totalValue: { fontFamily: JAKARTA_FONT, color: COLORS.dark, fontSize: 20, fontWeight: '800' },
  fixedBottomContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: 'rgba(245, 247, 250, 0.96)',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  payBtn: {
    backgroundColor: COLORS.dark,
    height: 58,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  payBtnText: { fontFamily: JAKARTA_FONT, color: COLORS.white, fontSize: 16, fontWeight: '800' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  row: { flexDirection: 'row', alignItems: 'center' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    width: '100%',
    maxWidth: 340,
    padding: 28,
    borderRadius: 26,
    alignItems: 'center',
  },
  failIconBg: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  modalTitle: { fontFamily: JAKARTA_FONT, fontSize: 20, fontWeight: '800', color: COLORS.dark, marginBottom: 10 },
  modalText: { fontFamily: JAKARTA_FONT, fontSize: 14, textAlign: 'center', color: '#555555', lineHeight: 21, marginBottom: 18 },
  retryBtn: {
    width: '100%',
    backgroundColor: COLORS.green,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    marginBottom: 10,
  },
  retryBtnText: { fontFamily: JAKARTA_FONT, color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
  switchBtn: {
    width: '100%',
    backgroundColor: '#F1F5F9',
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
  },
  switchBtnText: { fontFamily: JAKARTA_FONT, color: COLORS.dark, fontWeight: '700', fontSize: 13 },
});
