import React, { useEffect, useContext, useRef } from 'react';
import { View, Text, StyleSheet, Animated, TouchableOpacity, SafeAreaView } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useRoute, CommonActions } from '../navigation/Navigator';
import { AuthContext } from '../context/AuthContext';
import ScaleButton from '../components/ScaleButton';
import AppIcon from '../components/AppIcon';

const COLORS = {
  primary: '#00B14F',
  dark: '#0A2533',
  background: '#FFFFFF',
  gray: '#9CA3AF',
  lightBg: '#F8FAFC',
};

export default function OrderSuccessScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { user } = useContext(AuthContext);

  const {
    orderId = '',
    verificationCode = '1234',
    totalPrice = 0,
    paymentMethodLabel = 'MTN Mobile Money',
    paymentStatus = 'PAID',
  } = route.params || {};

  const scaleAnim = useRef(new Animated.Value(0.6)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scaleAnim, { toValue: 1, friction: 6, useNativeDriver: false }),
      Animated.timing(opacityAnim, { toValue: 1, duration: 400, useNativeDriver: false }),
    ]).start();
  }, [scaleAnim, opacityAnim]);

  const handleGoHome = () => {
    navigation.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [{ name: 'MainTabs', params: { screen: 'HomeTab' } }],
      }),
    );
  };

  const handleTrackOrder = () => {
    if (orderId) {
      navigation.replace('TrackOrder', { orderId });
    } else {
      handleGoHome();
    }
  };

  const handleCreateAccount = async () => {
    await AsyncStorage.setItem(
      'post_login_redirect',
      JSON.stringify({
        screen: 'OrderSuccess',
        params: { orderId, verificationCode, totalPrice, paymentMethodLabel, paymentStatus },
      }),
    );
    navigation.navigate('Auth');
  };

  const isPaid = paymentStatus === 'PAID';

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <Animated.View
          style={[
            styles.iconCircle,
            { transform: [{ scale: scaleAnim }], opacity: opacityAnim },
          ]}
        >
          <AppIcon name="check" size={44} color="#FFFFFF" />
        </Animated.View>

        <Text style={styles.title}>Order Confirmed!</Text>
        <Text style={styles.subtitle}>
          Your meal is being prepared fresh. Follow live updates or share the PIN when your rider arrives.
        </Text>

        <View style={styles.summaryCard}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardLabel}>Order Reference</Text>
            <Text style={styles.cardValue}>{orderId || 'Pending'}</Text>
          </View>
          <View style={styles.rowBetween}>
            <Text style={styles.cardLabel}>Payment</Text>
            <View style={[styles.badge, isPaid ? styles.badgePaid : styles.badgeCash]}>
              <Text style={[styles.badgeText, isPaid ? styles.badgePaidText : styles.badgeCashText]}>
                {paymentMethodLabel} • {isPaid ? 'PAID' : 'CASH DUE'}
              </Text>
            </View>
          </View>
          <View style={styles.rowBetween}>
            <Text style={styles.cardLabel}>Amount</Text>
            <Text style={styles.amountValue}>{Number(totalPrice).toLocaleString()} XAF</Text>
          </View>

          <View style={styles.pinBox}>
            <Text style={styles.pinLabel}>DELIVERY SECURITY PIN</Text>
            <Text style={styles.pinValue}>{verificationCode}</Text>
            <Text style={styles.pinHint}>
              Show this 4-digit code to your rider upon delivery
            </Text>
          </View>
        </View>

        {!user && (
          <View style={styles.guestBox}>
            <View style={{ flex: 1, marginRight: 10 }}>
              <Text style={styles.guestTitle}>Save this order to an account</Text>
              <Text style={styles.guestDesc}>View receipts, reorder faster, and earn perks.</Text>
            </View>
            <TouchableOpacity style={styles.guestBtn} onPress={handleCreateAccount}>
              <Text style={styles.guestBtnText}>Sign Up</Text>
            </TouchableOpacity>
          </View>
        )}

        <ScaleButton style={styles.trackBtn} onPress={handleTrackOrder}>
          <AppIcon name="moped" size={20} color="#FFFFFF" />
          <Text style={styles.trackBtnText}>Track Live Order</Text>
        </ScaleButton>

        <TouchableOpacity style={styles.homeBtn} onPress={handleGoHome}>
          <Text style={styles.homeBtnText}>Back to Home</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 20,
  },
  iconCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  title: { fontSize: 26, fontWeight: '900', color: COLORS.dark, marginBottom: 8 },
  subtitle: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 22,
  },
  summaryCard: {
    width: '100%',
    backgroundColor: COLORS.lightBg,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 18,
    gap: 10,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardLabel: { fontSize: 13, fontWeight: '600', color: '#64748B' },
  cardValue: { fontSize: 13, fontWeight: '800', color: COLORS.dark },
  amountValue: { fontSize: 16, fontWeight: '900', color: COLORS.dark },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  badgePaid: { backgroundColor: '#DCFCE7' },
  badgeCash: { backgroundColor: '#FEF3C7' },
  badgeText: { fontSize: 11, fontWeight: '800' },
  badgePaidText: { color: '#166534' },
  badgeCashText: { color: '#92400E' },
  pinBox: {
    marginTop: 8,
    backgroundColor: COLORS.dark,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
  },
  pinLabel: { fontSize: 10, fontWeight: '800', color: '#94A3B8', letterSpacing: 1.4 },
  pinValue: {
    fontSize: 32,
    fontWeight: '900',
    color: '#22C55E',
    letterSpacing: 8,
    marginVertical: 6,
  },
  pinHint: { fontSize: 11, color: '#CBD5E1', textAlign: 'center' },
  guestBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderRadius: 16,
    padding: 14,
    marginBottom: 18,
  },
  guestTitle: { fontSize: 13, fontWeight: '800', color: COLORS.dark },
  guestDesc: { fontSize: 11, color: '#475569', marginTop: 2 },
  guestBtn: {
    backgroundColor: COLORS.dark,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  guestBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  trackBtn: {
    width: '100%',
    backgroundColor: COLORS.primary,
    height: 54,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 12,
  },
  trackBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  homeBtn: { paddingVertical: 10 },
  homeBtnText: { color: '#64748B', fontSize: 14, fontWeight: '700' },
});
