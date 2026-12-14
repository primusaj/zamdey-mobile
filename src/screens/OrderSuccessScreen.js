import React, { useEffect, useContext, useRef } from 'react';
import { View, Text, StyleSheet, Animated, TouchableOpacity, SafeAreaView } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useRoute, CommonActions } from '../navigation/Navigator';
import { AuthContext } from '../context/AuthContext';
import ScaleButton from '../components/ScaleButton';
import AppIcon from '../components/AppIcon';
import { THEME, TABULAR_NUMS, CARD_SHADOW } from '../constants/theme';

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

  const scaleAnim = useRef(new Animated.Value(0.75)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scaleAnim, { toValue: 1, friction: 6, useNativeDriver: false }),
      Animated.timing(opacityAnim, { toValue: 1, duration: 350, useNativeDriver: false }),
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
          <AppIcon name="check" size={38} color="#FFFFFF" />
        </Animated.View>

        <Text style={styles.title}>Order confirmed</Text>
        <Text style={styles.subtitle}>
          The kitchen has received your order. Share your 4-digit PIN when your rider arrives.
        </Text>

        <View style={[styles.summaryCard, CARD_SHADOW]}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardLabel}>Reference</Text>
            <Text style={styles.cardValue}>{orderId || 'Pending'}</Text>
          </View>
          <View style={styles.rowBetween}>
            <Text style={styles.cardLabel}>Payment</Text>
            <Text
              style={[
                styles.statusText,
                { color: isPaid ? THEME.colors.primaryDark : THEME.colors.warning },
              ]}
            >
              {paymentMethodLabel} · {isPaid ? 'Paid' : 'Cash due'}
            </Text>
          </View>
          <View style={styles.rowBetween}>
            <Text style={styles.cardLabel}>Total</Text>
            <Text style={styles.amountValue}>{Number(totalPrice).toLocaleString()} XAF</Text>
          </View>

          <View style={styles.pinBox}>
            <Text style={styles.pinLabel}>Delivery security PIN</Text>
            <Text style={styles.pinValue}>{verificationCode}</Text>
            <Text style={styles.pinHint}>
              Show this 4-digit code to confirm delivery handoff
            </Text>
          </View>
        </View>

        {!user && (
          <View style={styles.guestBox}>
            <View style={{ flex: 1, marginRight: 10 }}>
              <Text style={styles.guestTitle}>Save this order</Text>
              <Text style={styles.guestDesc}>
                Sign up to keep receipts and reorder in one tap.
              </Text>
            </View>
            <TouchableOpacity style={styles.guestBtn} onPress={handleCreateAccount}>
              <Text style={styles.guestBtnText}>Sign Up</Text>
            </TouchableOpacity>
          </View>
        )}

        <ScaleButton style={styles.trackBtn} onPress={handleTrackOrder}>
          <AppIcon name="moped" size={19} color="#FFFFFF" />
          <Text style={styles.trackBtnText}>Track Live Order</Text>
        </ScaleButton>

        <TouchableOpacity style={styles.homeBtn} onPress={handleGoHome} activeOpacity={0.75}>
          <Text style={styles.homeBtnText}>Back to Home</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.colors.canvas },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingVertical: 20,
  },
  iconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: THEME.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  title: {
    fontFamily: THEME.font,
    fontSize: 25,
    fontWeight: '800',
    color: THEME.colors.ink,
    marginBottom: 8,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontFamily: THEME.font,
    fontSize: 14,
    color: THEME.colors.inkMuted,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 22,
  },
  summaryCard: {
    width: '100%',
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.xl,
    padding: 18,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginBottom: 16,
    gap: 10,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardLabel: { fontFamily: THEME.font, fontSize: 13.5, fontWeight: '500', color: THEME.colors.inkMuted },
  cardValue: {
    fontFamily: THEME.font,
    fontSize: 13.5,
    fontWeight: '700',
    color: THEME.colors.ink,
    ...TABULAR_NUMS,
  },
  statusText: { fontFamily: THEME.font, fontSize: 13, fontWeight: '700' },
  amountValue: {
    fontFamily: THEME.font,
    fontSize: 16,
    fontWeight: '800',
    color: THEME.colors.ink,
    ...TABULAR_NUMS,
  },
  pinBox: {
    marginTop: 6,
    backgroundColor: THEME.colors.ink,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
  },
  pinLabel: {
    fontFamily: THEME.font,
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.72)',
  },
  pinValue: {
    fontFamily: THEME.font,
    fontSize: 30,
    fontWeight: '800',
    color: '#4ADE80',
    letterSpacing: 7,
    marginVertical: 6,
    ...TABULAR_NUMS,
  },
  pinHint: { fontFamily: THEME.font, fontSize: 11.5, color: 'rgba(255,255,255,0.72)', textAlign: 'center' },
  guestBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.primarySoft,
    borderWidth: 1,
    borderColor: THEME.colors.primaryBorder,
    borderRadius: THEME.radius.lg,
    padding: 14,
    marginBottom: 16,
  },
  guestTitle: { fontFamily: THEME.font, fontSize: 13.5, fontWeight: '700', color: THEME.colors.ink },
  guestDesc: { fontFamily: THEME.font, fontSize: 12, color: THEME.colors.inkSecondary, marginTop: 2 },
  guestBtn: {
    backgroundColor: THEME.colors.ink,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 10,
    justifyContent: 'center',
  },
  guestBtnText: { fontFamily: THEME.font, color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
  trackBtn: {
    width: '100%',
    backgroundColor: THEME.colors.primary,
    height: 54,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 8,
  },
  trackBtnText: { fontFamily: THEME.font, color: '#FFFFFF', fontSize: 15.5, fontWeight: '700' },
  homeBtn: { minHeight: THEME.hitTarget, justifyContent: 'center', paddingHorizontal: 16 },
  homeBtnText: { fontFamily: THEME.font, color: THEME.colors.inkMuted, fontSize: 14, fontWeight: '600' },
});
