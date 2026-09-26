import React, { useContext, useState, useLayoutEffect, useEffect, useRef } from 'react';
import { 
  View, StyleSheet, ScrollView, TouchableOpacity, KeyboardAvoidingView, 
  Platform, TextInput, Alert, Modal, ActivityIndicator, Keyboard, Linking
} from 'react-native';
import { Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Animated, { FadeInDown, useSharedValue, useAnimatedStyle, withRepeat, withTiming, withSequence, Layout } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';

import { CartContext } from '../context/CartContext';
import ScaleButton from '../components/ScaleButton';
import { createOrder, getOrderPreview, getRestaurants } from '../api/client';

const COLORS = { 
  primary: '#FFCC00', 
  dark: '#0A2533', 
  background: '#F5F7FA', 
  white: '#FFFFFF', 
  green: '#00B14F',
  gray: '#9CA3AF',
  glassText: '#1C1C1C',
  inputBg: 'rgba(0,0,0,0.03)'
};

const BreathingView = ({ children, style }) => {
  const scale = useSharedValue(1);
  useEffect(() => {
    scale.value = withRepeat(withSequence(withTiming(1.02, { duration: 1500 }), withTiming(1, { duration: 1500 })), -1, true);
  }, []);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>;
};

export default function CheckoutScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  
  const { getTotalPrice, clearCart, cartItems, saveActiveOrder } = useContext(CartContext);
  
  const scrollViewRef = useRef(null); 
  
  const [loading, setLoading] = useState(false);
  const [waitingForPayment, setWaitingForPayment] = useState(false);
  const [deliveryMode, setDeliveryMode] = useState('delivery');
  const [deliveryFee, setDeliveryFee] = useState(1000); 
  const [isCalculating, setIsCalculating] = useState(false);
  
  const [isKeyboardVisible, setKeyboardVisible] = useState(false);

  const [name, setName] = useState(''); 
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  
  const [restaurantDetails, setRestaurantDetails] = useState(null);
  const [isFetchingRes, setIsFetchingRes] = useState(true);

  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation]);

  useEffect(() => {
    const keyboardDidShowListener = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      () => { setKeyboardVisible(true); }
    );
    const keyboardDidHideListener = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => { setKeyboardVisible(false); }
    );

    return () => {
      keyboardDidHideListener.remove();
      keyboardDidShowListener.remove();
    };
  }, []);

  useEffect(() => {
    const initUserData = async () => {
      if (route.params?.address) {
        setAddress(route.params.address);
      } else {
        try {
          const savedLoc = await AsyncStorage.getItem('userLocation');
          if (savedLoc) {
            const { address: savedAddress } = JSON.parse(savedLoc);
            setAddress(savedAddress || '');
          }
        } catch (error) { console.log('Error loading address:', error); }
      }

      try {
        const savedUser = await AsyncStorage.getItem('user');
        if (savedUser) {
            const parsed = JSON.parse(savedUser);
            if(parsed.full_name) setName(parsed.full_name);
            if(parsed.phone) setPhoneNumber(parsed.phone);
        }
      } catch(e) {}
    };
    initUserData();
  }, [route.params]);

  useEffect(() => {
    const fetchDynamicRestaurant = async () => {
      if (!cartItems || cartItems.length === 0) {
          setIsFetchingRes(false);
          return;
      }

      const resId = cartItems[0]?.restaurantId || cartItems[0]?.restaurant_id;
      if (!resId) {
          setIsFetchingRes(false);
          return;
      }

      try {
          const allRes = await getRestaurants();
          const found = allRes.find(r => String(r.id) === String(resId) || String(r._id) === String(resId));
          
          if (found) {
              setRestaurantDetails({
                  name: found.restaurant_name || found.name || cartItems[0]?.restaurant_name || 'Restaurant Vendor',
                  location: found.address || found.location || 'Address not provided by vendor',
                  phone: found.phone || found.phone_number || (found.user && found.user.phone) || null
              });
          } else {
              setRestaurantDetails({
                  name: cartItems[0]?.restaurant_name || 'Plata HQ Kitchen',
                  location: 'Address not found',
                  phone: null
              });
          }
      } catch (e) {
          console.log("Could not fetch restaurant details", e);
          setRestaurantDetails({
              name: cartItems[0]?.restaurant_name || 'Restaurant Vendor',
              location: 'Location details unavailable',
              phone: null
          });
      } finally {
          setIsFetchingRes(false);
      }
    };
    fetchDynamicRestaurant();
  }, [cartItems]);

  useEffect(() => { calculateDynamicFee(); }, [deliveryMode, cartItems]);

  const calculateDynamicFee = async () => {
    if (deliveryMode === 'pickup') { setDeliveryFee(0); return; }
    if (cartItems.length === 0) return;

    setIsCalculating(true);
    try {
        const restaurantId = cartItems[0]?.restaurantId || cartItems[0]?.restaurant_id;
        if (restaurantId) {
            const preview = await getOrderPreview({
                restaurant_id: restaurantId,
                items: cartItems.map(i => ({ price: i.price, quantity: i.quantity }))
            });
            if (preview && preview.delivery_fee !== undefined) {
                setDeliveryFee(preview.delivery_fee);
            }
        }
    } catch (e) {
        console.log("Pricing UI Error:", e);
    } finally {
        setIsCalculating(false);
    }
  };

  const subtotal = getTotalPrice();
  const total = subtotal + deliveryFee;

  const scrollToInput = () => {
    setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 300); 
  };

  const handleCallVendor = async () => {
    const phone = restaurantDetails?.phone;
    
    if (!phone) {
       Alert.alert("Notice", "The vendor has not provided a phone number to the system yet.");
       return;
    }

    const cleanNumber = phone.replace(/[^0-9+]/g, '');
    const url = `tel:${cleanNumber}`;

    try {
       const supported = await Linking.canOpenURL(url);
       if (supported) {
           await Linking.openURL(url);
       } else {
           Alert.alert("Error", "Your device does not support making calls directly from the app.");
       }
    } catch (err) {
       Alert.alert("Error", "Failed to open the phone dialer.");
    }
  };

  const handlePlaceOrder = async () => {
    if (!name.trim()) { Alert.alert('Missing Info', 'Please enter your name.'); return; }
    if (!phoneNumber) { Alert.alert('Missing Info', 'Enter MTN number.'); return; }
    if (deliveryMode === 'delivery' && !address) { Alert.alert('Missing Info', 'Enter delivery address.'); return; }
    if (cartItems.length === 0) return;

    Keyboard.dismiss();
    setLoading(true);

    const restaurantId = cartItems[0]?.restaurantId || cartItems[0]?.restaurant_id;
    const orderItems = cartItems.map(item => ({
        menu_item_id: item.menu_item_id || item.id,
        quantity: item.quantity,
        price: item.price
    }));

    const payload = {
        restaurant_id: restaurantId,
        items: orderItems,
        customer_phone: phoneNumber,
        customer_name: name, 
        delivery_address: deliveryMode === 'pickup' ? 'PICKUP' : `${address} ${description ? `(${description})` : ''}`,
        total_amount: total
    };

    try {
        const result = await createOrder(payload);
        setLoading(false);

        if (result && result.success) {
            setWaitingForPayment(true);
            
            const newOrderId = result.orderId || result.data?.orderId;
            if (newOrderId && saveActiveOrder) {
                 await saveActiveOrder(newOrderId);
            }

            setTimeout(() => {
                setWaitingForPayment(false);
                clearCart();
                navigation.replace('OrderSuccess', { 
                    orderId: newOrderId, 
                    verificationCode: result.verificationCode || '1234',
                    totalPrice: total 
                });
            }, 3000); 
        } else {
            Alert.alert("Order Failed", result?.error || "Connection error. Please try again.");
        }
    } catch (err) {
        setLoading(false);
        Alert.alert("Network Error", "Could not reach the server.");
    }
  };

  return (
    <View style={styles.container}>
      <LinearGradient colors={['#E0EAFC', '#CFDEF3']} style={StyleSheet.absoluteFillObject} />
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
              <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.dark} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Checkout</Text>
          <View style={{width: 40}} /> 
        </View>

        <KeyboardAvoidingView 
          style={{ flex: 1 }} 
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
        >
          <View style={{ flex: 1 }}>
              
              <ScrollView 
                  ref={scrollViewRef} 
                  contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 150 }} 
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  onContentSizeChange={() => {
                      if(isKeyboardVisible) scrollViewRef.current?.scrollToEnd({ animated: true });
                  }}
              >
                  <View style={styles.toggleContainer}>
                      <TouchableOpacity style={[styles.toggleBtn, deliveryMode === 'delivery' && styles.toggleBtnActive]} onPress={() => setDeliveryMode('delivery')} activeOpacity={0.8}>
                        <MaterialCommunityIcons name="moped" size={20} color={deliveryMode === 'delivery' ? COLORS.white : COLORS.gray} />
                        <Text style={[styles.toggleText, deliveryMode === 'delivery' && styles.toggleTextActive]}>Delivery</Text>
                      </TouchableOpacity>

                      {/* 🚨 THE FIX: Disabled Pick Up button with SOON badge */}
                      <TouchableOpacity 
                          style={[styles.toggleBtn, { opacity: 0.6, position: 'relative' }]} 
                          disabled={true} 
                          activeOpacity={1}
                      >
                        <MaterialCommunityIcons name="walk" size={20} color={COLORS.gray} />
                        <Text style={[styles.toggleText, { color: COLORS.gray }]}>Pick Up</Text>
                        
                        <View style={styles.comingSoonBadge}>
                            <Text style={styles.comingSoonText}>SOON</Text>
                        </View>
                      </TouchableOpacity>
                  </View>
                  
                  <Animated.View entering={FadeInDown.duration(400)} layout={Layout.springify()}>
                      <Text style={styles.sectionLabel}>Contact Info</Text>
                      <View style={styles.glassCard}>
                          <View style={styles.rowStart}>
                              <View style={[styles.iconBox, {backgroundColor: 'rgba(0, 177, 79, 0.1)'}]}>
                                  <MaterialCommunityIcons name="account" size={22} color={COLORS.green} />
                              </View>
                              <View style={{flex: 1}}>
                                <Text style={styles.inputLabel}>Your Name <Text style={styles.asterisk}>*</Text></Text>
                                <View style={styles.inputWrapper}>
                                  <TextInput 
                                      style={styles.textInputBold} 
                                      value={name} 
                                      onChangeText={setName} 
                                      placeholder="e.g. John Doe" 
                                      placeholderTextColor={COLORS.gray} 
                                  />
                                  <MaterialCommunityIcons name="pencil-outline" size={16} color={COLORS.gray} />
                                </View>
                              </View>
                          </View>
                      </View>
                  </Animated.View>

                  {deliveryMode === 'delivery' ? (
                      <Animated.View entering={FadeInDown.duration(400)} layout={Layout.springify()}>
                      <Text style={styles.sectionLabel}>Delivery Details</Text>
                      <View style={styles.glassCard}>
                          <View style={styles.rowStart}>
                              <View style={[styles.iconBox, {backgroundColor: 'rgba(10, 37, 51, 0.1)'}]}><MaterialCommunityIcons name="map-marker" size={22} color={COLORS.dark} /></View>
                              <View style={{flex: 1}}>
                                <Text style={styles.inputLabel}>Address / Location <Text style={styles.asterisk}>*</Text></Text>
                                <View style={styles.inputWrapper}>
                                  <TextInput 
                                    style={styles.textInputBold} 
                                    value={address} 
                                    onChangeText={setAddress} 
                                    placeholder="Up Station, Bamenda" 
                                    placeholderTextColor={COLORS.gray} 
                                    multiline 
                                  />
                                  <MaterialCommunityIcons name="pencil-outline" size={16} color={COLORS.gray} />
                                </View>

                                <View style={styles.divider} />

                                <Text style={styles.inputLabel}>Description / Landmark (Optional)</Text>
                                <View style={styles.inputWrapper}>
                                  <TextInput 
                                      style={styles.textInputNormal} 
                                      value={description} 
                                      onChangeText={setDescription} 
                                      placeholder="e.g. Blue gate opposite pharmacy" 
                                      placeholderTextColor={COLORS.gray}
                                      onFocus={scrollToInput} 
                                  />
                                  <MaterialCommunityIcons name="pencil-outline" size={16} color={COLORS.gray} />
                                </View>
                              </View>
                          </View>
                      </View>
                      </Animated.View>
                  ) : (
                      <Animated.View entering={FadeInDown.duration(400)} layout={Layout.springify()}>
                      <Text style={styles.sectionLabel}>Pick Up Location</Text>
                      <View style={styles.glassCard}>
                          <View style={styles.rowStart}>
                              <View style={[styles.iconBox, { backgroundColor: 'rgba(255, 204, 0, 0.2)' }]}><MaterialCommunityIcons name="store" size={22} color={COLORS.primary} /></View>
                              <View style={{flex: 1, paddingLeft: 5}}>
                                <Text style={styles.inputLabel}>Restaurant Details</Text>
                                
                                {isFetchingRes ? (
                                    <ActivityIndicator size="small" color={COLORS.dark} style={{alignSelf: 'flex-start', marginTop: 10}} />
                                ) : (
                                    <>
                                        <Text style={styles.dynamicResName}>
                                          {restaurantDetails?.name || 'Loading Vendor...'}
                                        </Text>
                                        
                                        <View style={styles.dynamicRow}>
                                          <MaterialCommunityIcons name="map-marker-outline" size={16} color={COLORS.gray} />
                                          <Text style={styles.dynamicText}>
                                            {restaurantDetails?.location || 'Location details unavailable'}
                                          </Text>
                                        </View>
                                        
                                        <TouchableOpacity style={styles.callBtnWrapper} onPress={handleCallVendor} activeOpacity={0.8}>
                                          <LinearGradient colors={['#00B14F', '#009640']} style={styles.phonePill}>
                                            <MaterialCommunityIcons name="phone" size={16} color={COLORS.white} />
                                            <Text style={styles.phonePillText}>
                                                {restaurantDetails?.phone ? `Call ${restaurantDetails.phone}` : 'Call Vendor'}
                                            </Text>
                                          </LinearGradient>
                                        </TouchableOpacity>
                                    </>
                                )}
                              </View>
                          </View>
                      </View>
                      </Animated.View>
                  )}

                  <Animated.View entering={FadeInDown.delay(100).duration(500)} layout={Layout.springify()}>
                      <Text style={styles.sectionLabel}>Payment Method</Text>
                      <LinearGradient colors={['#FFD700', '#FFB300']} style={styles.mtnCard}>
                        <View style={styles.rowBetween}>
                            <View style={styles.row}>
                                <View style={styles.mtnLogo}><Text style={styles.mtnLogoText}>MTN</Text></View>
                                <Text style={styles.mtnTitle}>Mobile Money</Text>
                            </View>
                            <MaterialCommunityIcons name="check-circle" size={24} color={COLORS.dark} />
                        </View>
                        <Text style={styles.mtnInstruction}>Enter your MoMo number <Text style={{color: '#FF0000'}}>*</Text></Text>
                        <View style={styles.whiteInputContainer}>
                            <TextInput 
                                style={styles.whiteInput} 
                                value={phoneNumber} 
                                onChangeText={setPhoneNumber} 
                                placeholder="e.g. 670 12 34 56" 
                                placeholderTextColor="#999" 
                                keyboardType="phone-pad" 
                                textAlign="center" 
                                onFocus={scrollToInput} 
                            />
                        </View>
                      </LinearGradient>
                  </Animated.View>

                  <Animated.View entering={FadeInDown.delay(300).duration(500)} layout={Layout.springify()}>
                      <Text style={styles.sectionLabel}>Order Summary</Text>
                      <View style={styles.summaryCard}>
                          <View style={styles.summaryRow}><Text style={styles.summaryLabel}>Subtotal</Text><Text style={styles.summaryValue}>{subtotal} XAF</Text></View>
                          <View style={styles.summaryRow}>
                              <Text style={styles.summaryLabel}>Delivery Fee</Text>
                              {isCalculating ? (
                                  <ActivityIndicator size="small" color={COLORS.dark} />
                              ) : (
                                  <Text style={[styles.summaryValue, deliveryFee === 0 && { color: COLORS.green }]}>
                                      {deliveryFee === 0 ? 'FREE' : `${deliveryFee} XAF`}
                                  </Text>
                              )}
                          </View>
                          <View style={styles.dashedLine} />
                          <View style={styles.summaryRow}><Text style={styles.totalLabel}>Total to Pay</Text><Text style={styles.totalValue}>{total} XAF</Text></View>
                      </View>
                  </Animated.View>
              </ScrollView>

              <View style={styles.fixedBottomContainer}>
                  <BreathingView style={{width: '100%'}}>
                      <ScaleButton onPress={handlePlaceOrder} style={styles.payBtn} disabled={loading || isCalculating}>
                          {loading ? <Text style={styles.payBtnText}>Processing...</Text> : <View style={styles.row}><Text style={styles.payBtnText}>Confirm Pay {total} XAF</Text><MaterialCommunityIcons name="lock" size={18} color={COLORS.white} style={{marginLeft: 8}} /></View>}
                      </ScaleButton>
                  </BreathingView>
              </View>

          </View>
        </KeyboardAvoidingView>

        {isKeyboardVisible && (
          <TouchableOpacity 
              style={styles.keyboardDismissBtn} 
              onPress={() => Keyboard.dismiss()}
              activeOpacity={0.8}
          >
              <MaterialCommunityIcons name="close" size={30} color="#FFF" />
          </TouchableOpacity>
        )}

        <Modal visible={waitingForPayment} transparent animationType="fade">
          <View style={styles.modalOverlay}>
              <View style={styles.modalContent}>
                  <ActivityIndicator size="large" color={COLORS.primary} style={{ marginBottom: 20 }} />
                  <Text style={styles.modalTitle}>Confirm Payment</Text>
                  <Text style={styles.modalText}>Please check your phone. We sent a prompt to {phoneNumber}.</Text>
              </View>
          </View>
        </Modal>

      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 10, paddingBottom: 15 },
  backBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.7)', justifyContent: 'center', alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 6 },
  headerTitle: { fontSize: 22, fontWeight: '900', color: COLORS.dark },
  
  toggleContainer: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.5)', borderRadius: 30, padding: 6, marginVertical: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.8)' },
  toggleBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 25 },
  toggleBtnActive: { backgroundColor: COLORS.dark, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 5, elevation: 4 },
  toggleText: { marginLeft: 8, fontWeight: '700', color: COLORS.dark },
  toggleTextActive: { color: COLORS.white, fontWeight: 'bold' },
  
  // 🚨 THE FIX: Styles for the new SOON badge
  comingSoonBadge: { position: 'absolute', top: 4, right: 15, backgroundColor: COLORS.primary, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 2 },
  comingSoonText: { fontSize: 8, fontWeight: '900', color: COLORS.dark },

  sectionLabel: { fontSize: 15, fontWeight: '800', color: COLORS.dark, marginBottom: 12, marginTop: 15, marginLeft: 6, opacity: 0.8 },
  
  glassCard: { backgroundColor: 'rgba(255, 255, 255, 0.75)', borderRadius: 24, padding: 20, marginBottom: 10, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.9)', overflow: 'hidden' },
  rowStart: { flexDirection: 'row', alignItems: 'flex-start' },
  iconBox: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginRight: 15, marginTop: 2 },
  
  inputLabel: { fontSize: 11, fontWeight: '800', color: COLORS.gray, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 },
  asterisk: { color: '#FF4D4D', fontSize: 12 },
  inputWrapper: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.inputBg, borderRadius: 12, paddingHorizontal: 12, paddingVertical: Platform.OS === 'ios' ? 12 : 8, borderWidth: 1, borderColor: 'rgba(0,0,0,0.05)' },
  textInputBold: { flex: 1, fontSize: 16, color: COLORS.glassText, fontWeight: '800' }, 
  textInputNormal: { flex: 1, fontSize: 15, color: COLORS.glassText, fontWeight: '500' },
  divider: { height: 1, backgroundColor: 'rgba(0,0,0,0.05)', marginVertical: 15 },
  
  dynamicResName: { fontSize: 18, color: COLORS.dark, fontWeight: '900', marginBottom: 6 },
  dynamicRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  dynamicText: { fontSize: 14, color: COLORS.glassText, fontWeight: '500', marginLeft: 6, flex: 1 },
  callBtnWrapper: { marginTop: 12, alignSelf: 'flex-start' },
  phonePill: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, shadowColor: COLORS.green, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 5, elevation: 4 },
  phonePillText: { color: COLORS.white, fontWeight: '800', fontSize: 14, marginLeft: 8 },

  mtnCard: { borderRadius: 24, padding: 24, marginBottom: 10, shadowColor: '#FFCC00', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.4, shadowRadius: 10, elevation: 8 },
  mtnLogo: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  mtnLogoText: { color: COLORS.primary, fontWeight: '900', fontSize: 11 },
  mtnTitle: { fontSize: 19, fontWeight: '900', color: COLORS.dark },
  mtnInstruction: { fontSize: 13, color: 'rgba(10, 37, 51, 0.8)', marginTop: 20, marginBottom: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  whiteInputContainer: { backgroundColor: '#FFF', borderRadius: 16, height: 56, justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  whiteInput: { fontSize: 20, fontWeight: '800', color: COLORS.dark, textAlign: 'center', height: '100%', letterSpacing: 1 },
  
  summaryCard: { backgroundColor: 'rgba(255, 255, 255, 0.85)', borderRadius: 24, padding: 24, borderWidth: 1, borderColor: '#FFF' },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  summaryLabel: { color: COLORS.dark, fontSize: 16, fontWeight: '500', opacity: 0.7 },
  summaryValue: { color: COLORS.dark, fontSize: 16, fontWeight: '800' },
  dashedLine: { height: 1, borderWidth: 1, borderColor: 'rgba(0,0,0,0.1)', borderStyle: 'dashed', borderRadius: 1, marginVertical: 15 },
  totalLabel: { color: COLORS.dark, fontSize: 19, fontWeight: '900' },
  totalValue: { color: COLORS.dark, fontSize: 22, fontWeight: '900' },
  
  fixedBottomContainer: { 
    paddingHorizontal: 20,
    paddingTop: 15,
    paddingBottom: Platform.OS === 'ios' ? 20 : 25,
    backgroundColor: 'rgba(245, 247, 250, 0.9)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.5)',
    width: '100%'
  },
  
  payBtn: { backgroundColor: COLORS.dark, height: 65, borderRadius: 20, justifyContent: 'center', alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.2, shadowRadius: 10, elevation: 8 },
  payBtnText: { color: COLORS.white, fontSize: 18, fontWeight: '900', letterSpacing: 0.5 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  row: { flexDirection: 'row', alignItems: 'center' },
  
  keyboardDismissBtn: {
    position: 'absolute',
    right: 20,
    bottom: Platform.OS === 'ios' ? 330 : 310, 
    width: 50,
    height: 50,
    borderRadius: 25, 
    backgroundColor: COLORS.dark,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    zIndex: 9999
  },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalContent: { backgroundColor: 'rgba(255,255,255,0.95)', width: '85%', padding: 35, borderRadius: 30, alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.2, shadowRadius: 20, elevation: 15 },
  modalTitle: { fontSize: 22, fontWeight: '900', color: COLORS.dark, marginBottom: 12 },
  modalText: { fontSize: 16, textAlign: 'center', color: '#555', marginBottom: 5, lineHeight: 24, fontWeight: '500' }
});