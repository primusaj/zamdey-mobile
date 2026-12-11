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
import ScaleButton from '../components/ScaleButton';
import GradientBox from '../components/GradientBox';
import AppIcon from '../components/AppIcon';
import { createOrder, getOrderPreview, getRestaurants } from '../api/client';
import {
  detectProvider,
  initiatePayment,
  pollPaymentStatus,
  validateCameroonPhone,
} from '../services/pawapay';

const COLORS = {
  primary: '#FFCC00',
  orange: '#FF7900',
  dark: '#0A2533',
  background: '#F5F7FA',
  white: '#FFFFFF',
  green: '#00B14F',
  gray: '#9CA3AF',
  red: '#FF4D4D',
};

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
  const [paymentMethod, setPaymentMethod] = useState('MTN_MOMO_CMR'); // 'MTN_MOMO_CMR' | 'ORANGE_MONEY_CMR' | 'CASH_ON_DELIVERY'
  const [autoDetectedProvider, setAutoDetectedProvider] = useState(true);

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
    const fetchRestaurant = async () => {
      if (!cartItems || cartItems.length === 0) return;
      const resId = cartItems[0]?.restaurant_id || cartItems[0]?.restaurantId;
      if (!resId) return;

      const allRes = await getRestaurants();
      const found = allRes.find((r) => String(r.id) === String(resId));
      if (found) {
        setRestaurantDetails({
          name: found.restaurant_name || found.name || cartItems[0]?.restaurant_name,
          location: found.location || found.address || 'Bamenda',
          phone: found.phone || null,
        });
      }
    };
    fetchRestaurant();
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
          restaurant_id: cartItems[0]?.restaurant_id,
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
  }, [deliveryMode, cartItems]);

  const handlePhoneChange = (text) => {
    setPhoneNumber(text);
    if (autoDetectedProvider && paymentMethod !== 'CASH_ON_DELIVERY') {
      const detected = detectProvider(text);
      setPaymentMethod(detected);
    }
  };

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
        provider: paymentMethod,
      });

      setPaymentStage('WAITING_PIN');
      const pollResult = await pollPaymentStatus(initResult.depositId, {
        intervalMs: 900,
        maxAttempts: 12,
      });

      if (pollResult.success) {
        setPaymentStage(null);
        await saveActiveOrder(orderRecord.orderId);
        await clearCart();
        refreshNotifications?.();
        navigation.replace('OrderSuccess', {
          orderId: orderRecord.orderId,
          verificationCode: orderRecord.verificationCode,
          totalPrice: orderRecord.totalAmount || total,
          paymentMethodLabel:
            paymentMethod === 'ORANGE_MONEY_CMR' ? 'Orange Money' : 'MTN Mobile Money',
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
        const resId = cartItems[0]?.restaurant_id || cartItems[0]?.restaurantId;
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
        await saveActiveOrder(orderRecord.orderId);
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

  return (
    <SafeAreaView style={styles.container}>
      <GradientBox colors={['#E0EAFC', '#CFDEF3']} style={styles.bgGradient}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <AppIcon name="arrow-left" size={20} color={COLORS.dark} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Checkout</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120 }}>
          {/* Delivery vs Pick Up Toggle (Both Functional!) */}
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
          <Text style={styles.sectionLabel}>Contact Info</Text>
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

          {/* Delivery or Pick Up Details */}
          {deliveryMode === 'delivery' ? (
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
          ) : (
            <>
              <Text style={styles.sectionLabel}>Pick Up Location</Text>
              <View style={styles.glassCard}>
                <Text style={styles.dynamicResName}>
                  {restaurantDetails?.name || cartItems[0]?.restaurant_name || 'Restaurant Counter'}
                </Text>
                {restaurantDetails?.location ? (
                  <Text style={styles.dynamicText}>{restaurantDetails.location}</Text>
                ) : null}
                {restaurantDetails?.phone && (
                  <TouchableOpacity
                    style={styles.callVendorBtn}
                    onPress={() => Linking.openURL(`tel:${restaurantDetails.phone}`)}
                  >
                    <AppIcon name="phone" size={15} color="#FFFFFF" />
                    <Text style={styles.callVendorText}>Call {restaurantDetails.phone}</Text>
                  </TouchableOpacity>
                )}
              </View>
            </>
          )}

          {/* Payment Method Selector */}
          <Text style={styles.sectionLabel}>Payment Method (pawaPay / Cash)</Text>
          <View style={styles.paymentSwitchRow}>
            <TouchableOpacity
              style={[
                styles.methodChip,
                paymentMethod === 'MTN_MOMO_CMR' && styles.methodChipMtn,
              ]}
              onPress={() => {
                setAutoDetectedProvider(false);
                setPaymentMethod('MTN_MOMO_CMR');
              }}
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
                paymentMethod === 'ORANGE_MONEY_CMR' && styles.methodChipOrange,
              ]}
              onPress={() => {
                setAutoDetectedProvider(false);
                setPaymentMethod('ORANGE_MONEY_CMR');
              }}
            >
              <Text
                style={[
                  styles.methodChipText,
                  paymentMethod === 'ORANGE_MONEY_CMR' && { color: '#FFFFFF' },
                ]}
              >
                Orange Money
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
                Cash
              </Text>
            </TouchableOpacity>
          </View>

          {paymentMethod !== 'CASH_ON_DELIVERY' ? (
            <GradientBox
              colors={
                paymentMethod === 'ORANGE_MONEY_CMR'
                  ? ['#FF7900', '#EA580C']
                  : ['#FFD700', '#FFB300']
              }
              style={styles.momoCard}
            >
              <View style={styles.rowBetween}>
                <View style={styles.row}>
                  <View
                    style={[
                      styles.mtnLogo,
                      paymentMethod === 'ORANGE_MONEY_CMR' && { backgroundColor: '#FFFFFF' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.mtnLogoText,
                        paymentMethod === 'ORANGE_MONEY_CMR' && { color: '#FF7900' },
                      ]}
                    >
                      {paymentMethod === 'ORANGE_MONEY_CMR' ? 'OM' : 'MTN'}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.mtnTitle,
                      paymentMethod === 'ORANGE_MONEY_CMR' && { color: '#FFFFFF' },
                    ]}
                  >
                    {paymentMethod === 'ORANGE_MONEY_CMR' ? 'Orange Money' : 'Mobile Money'}
                  </Text>
                </View>
                <AppIcon
                  name="check-circle"
                  size={22}
                  color={paymentMethod === 'ORANGE_MONEY_CMR' ? '#FFFFFF' : COLORS.dark}
                />
              </View>

              <Text
                style={[
                  styles.mtnInstruction,
                  paymentMethod === 'ORANGE_MONEY_CMR' && { color: 'rgba(255,255,255,0.9)' },
                ]}
              >
                Enter 9-digit Cameroon number *
              </Text>

              <TextInput
                style={styles.whiteInput}
                value={phoneNumber}
                onChangeText={handlePhoneChange}
                placeholder="e.g. 670 12 34 56"
                placeholderTextColor="#9CA3AF"
                keyboardType="phone-pad"
              />

              {phoneNumber.length > 0 && !phoneValidation.valid && (
                <Text style={styles.phoneErrorHint}>{phoneValidation.error}</Text>
              )}
              <Text
                style={[
                  styles.helperNote,
                  paymentMethod === 'ORANGE_MONEY_CMR' && { color: 'rgba(255,255,255,0.85)' },
                ]}
              >
                Tip: Numbers ending in 0000 simulate a declined payment so you can test retry.
              </Text>
            </GradientBox>
          ) : (
            <View style={styles.glassCard}>
              <Text style={styles.inputLabel}>Contact Phone for Rider *</Text>
              <TextInput
                style={styles.textInputBold}
                value={phoneNumber}
                onChangeText={setPhoneNumber}
                placeholder="e.g. 670 12 34 56"
                placeholderTextColor={COLORS.gray}
                keyboardType="phone-pad"
              />
              <Text style={{ fontSize: 12, color: '#64748B', marginTop: 8 }}>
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
                    : `Confirm Pay ${total.toLocaleString()} XAF`}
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
                  <Text style={styles.retryBtnText}>Retry Mobile Money</Text>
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
                    ? `Connecting to ${
                        paymentMethod === 'ORANGE_MONEY_CMR' ? 'Orange Money' : 'MTN Mobile Money'
                      }...`
                    : `Please approve the ${total.toLocaleString()} XAF prompt on ${phoneNumber}.`}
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
    backgroundColor: 'rgba(255,255,255,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: { fontSize: 20, fontWeight: '900', color: COLORS.dark },
  toggleContainer: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.6)',
    borderRadius: 28,
    padding: 5,
    marginVertical: 14,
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
  toggleText: { fontWeight: '700', color: COLORS.dark, fontSize: 13 },
  toggleTextActive: { color: COLORS.white },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.dark,
    marginBottom: 8,
    marginTop: 12,
    marginLeft: 4,
    opacity: 0.85,
  },
  glassCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    borderRadius: 20,
    padding: 16,
    marginBottom: 6,
  },
  basketItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    gap: 8,
  },
  basketQty: { fontSize: 13, fontWeight: '900', color: COLORS.green, width: 28 },
  basketName: { flex: 1, fontSize: 13, fontWeight: '700', color: COLORS.dark },
  basketPrice: { fontSize: 13, fontWeight: '800', color: COLORS.dark },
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
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  asterisk: { color: COLORS.red },
  textInputBold: {
    fontSize: 15,
    color: COLORS.dark,
    fontWeight: '700',
    backgroundColor: 'rgba(0,0,0,0.03)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  textInputNormal: {
    fontSize: 14,
    color: COLORS.dark,
    backgroundColor: 'rgba(0,0,0,0.03)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  divider: { height: 1, backgroundColor: 'rgba(0,0,0,0.06)', marginVertical: 12 },
  dynamicResName: { fontSize: 17, fontWeight: '900', color: COLORS.dark, marginBottom: 4 },
  dynamicText: { fontSize: 13, color: '#475569', marginBottom: 10 },
  callVendorBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: COLORS.green,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    gap: 6,
  },
  callVendorText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  paymentSwitchRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  methodChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.75)',
    alignItems: 'center',
  },
  methodChipMtn: { backgroundColor: '#FFCC00' },
  methodChipOrange: { backgroundColor: '#FF7900' },
  methodChipCash: { backgroundColor: COLORS.dark },
  methodChipText: { fontSize: 12, fontWeight: '800', color: COLORS.dark },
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
  mtnLogoText: { color: COLORS.primary, fontWeight: '900', fontSize: 11 },
  mtnTitle: { fontSize: 18, fontWeight: '900', color: COLORS.dark },
  mtnInstruction: {
    fontSize: 12,
    color: 'rgba(10, 37, 51, 0.85)',
    marginTop: 16,
    marginBottom: 8,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  whiteInput: {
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
    marginTop: 8,
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(10,37,51,0.7)',
  },
  summaryCard: { backgroundColor: 'rgba(255, 255, 255, 0.9)', borderRadius: 22, padding: 20 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  summaryLabel: { color: COLORS.dark, fontSize: 14, opacity: 0.75, fontWeight: '600' },
  summaryValue: { color: COLORS.dark, fontSize: 15, fontWeight: '800' },
  dashedLine: { height: 1, backgroundColor: 'rgba(0,0,0,0.08)', marginVertical: 10 },
  totalLabel: { color: COLORS.dark, fontSize: 17, fontWeight: '900' },
  totalValue: { color: COLORS.dark, fontSize: 20, fontWeight: '900' },
  fixedBottomContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: 'rgba(245, 247, 250, 0.94)',
  },
  payBtn: {
    backgroundColor: COLORS.dark,
    height: 58,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  payBtnText: { color: COLORS.white, fontSize: 17, fontWeight: '900' },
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
  modalTitle: { fontSize: 20, fontWeight: '900', color: COLORS.dark, marginBottom: 10 },
  modalText: { fontSize: 14, textAlign: 'center', color: '#555555', lineHeight: 21, marginBottom: 18 },
  retryBtn: {
    width: '100%',
    backgroundColor: COLORS.green,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    marginBottom: 10,
  },
  retryBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
  switchBtn: {
    width: '100%',
    backgroundColor: '#F1F5F9',
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
  },
  switchBtnText: { color: COLORS.dark, fontWeight: '700', fontSize: 13 },
});
