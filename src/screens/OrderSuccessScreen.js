import React, { useEffect, useContext } from 'react';
import { View, StyleSheet, BackHandler, Alert, Image } from 'react-native';
import { Text, Button, Surface } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useRoute, CommonActions } from '@react-navigation/native';
import Animated, { ZoomIn, FadeInUp } from 'react-native-reanimated';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { AuthContext } from '../context/AuthContext';
import ScaleButton from '../components/ScaleButton';

const COLORS = { primary: '#00B14F', dark: '#0A2533', background: '#FFF', gray: '#888', lightGreen: '#F0FDF4' };

export default function OrderSuccessScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  
  const { user } = useContext(AuthContext);
  const { orderId, verificationCode } = route.params || {};

  useEffect(() => {
    const backAction = () => {
      handleGoHome();
      return true;
    };
    const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);
    return () => backHandler.remove();
  }, []);

  const handleGoHome = () => {
    navigation.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [{ name: 'MainTabs' }],
      })
    );
  };

  const handleTrackOrder = () => {
    if (!orderId) return Alert.alert("Error", "Order ID missing.");
    navigation.dispatch(
      CommonActions.reset({
        index: 1,
        routes: [
          { name: 'MainTabs' }, 
          { name: 'TrackOrder', params: { orderId } } 
        ],
      })
    );
  };

  const handleCreateAccount = async () => {
    // 🚨 FIXED: Write breadcrumb to storage so AuthScreen knows where to return
    await AsyncStorage.setItem('post_login_redirect', JSON.stringify({ screen: 'MainTabs' }));
    
    // 🚨 FIXED: Route to the unified Auth screen
    navigation.navigate('Auth');
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        
        <Animated.View entering={ZoomIn.springify()}>
          <MaterialCommunityIcons name="check-circle" size={80} color={COLORS.primary} />
        </Animated.View>
        
        <Text style={styles.title}>Order Placed!</Text>
        <Text style={styles.sub}>The kitchen has received your ticket.</Text>

        {verificationCode && (
            <Animated.View entering={FadeInUp.delay(200)} style={styles.codeBox}>
                <Text style={styles.codeLabel}>VERIFICATION CODE</Text>
                <Text style={styles.codeValue}>{verificationCode}</Text>
                <Text style={styles.idLabel}>Order #{String(orderId).slice(-6).toUpperCase()}</Text>
                <Text style={styles.note}>Show this code to your rider.</Text>
            </Animated.View>
        )}

        {!user?.id ? (
          <Animated.View entering={FadeInUp.delay(400)} style={{ width: '100%' }}>
            <Surface style={styles.guestCard}>
              <View style={styles.guestIcon}>
                 <MaterialCommunityIcons name="shield-account" size={24} color={COLORS.primary} />
              </View>
              <View style={{flex: 1}}>
                <Text style={styles.guestTitle}>Don't lose your order!</Text>
                <Text style={styles.guestSub}>Create an account to track this order in real-time.</Text>
              </View>
            </Surface>

            <ScaleButton style={styles.createAccountBtn} onPress={handleCreateAccount}>
              <Text style={styles.btnText}>Create Account</Text>
            </ScaleButton>

            <Button mode="text" onPress={handleTrackOrder} textColor={COLORS.gray}>
              Skip & Track Order
            </Button>
          </Animated.View>

        ) : (
          <Animated.View entering={FadeInUp.delay(400)} style={{ width: '100%' }}>
            <ScaleButton style={styles.trackBtn} onPress={handleTrackOrder}>
              <Text style={styles.btnText}>Track Order</Text>
            </ScaleButton>

            <Button mode="text" onPress={handleGoHome} textColor={COLORS.dark} style={{ marginTop: 15 }}>
              Back to Home
            </Button>
          </Animated.View>
        )}

      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background, justifyContent: 'center', alignItems: 'center' },
  content: { width: '85%', alignItems: 'center' },
  title: { fontSize: 26, fontWeight: 'bold', color: COLORS.dark, marginTop: 15 },
  sub: { textAlign: 'center', color: COLORS.gray, marginTop: 5, marginBottom: 25, fontSize: 16 },
  codeBox: { backgroundColor: '#F5F9F6', width: '100%', padding: 20, borderRadius: 16, alignItems: 'center', marginBottom: 30, borderWidth: 1, borderColor: '#E0E0E0' },
  codeLabel: { fontSize: 12, fontWeight: '700', color: COLORS.gray, letterSpacing: 1, marginBottom: 5 },
  codeValue: { fontSize: 32, fontWeight: '900', color: COLORS.primary, letterSpacing: 3 },
  idLabel: { fontSize: 14, color: COLORS.dark, fontWeight: '600', marginTop: 5 },
  note: { fontSize: 12, color: COLORS.gray, marginTop: 10, fontStyle: 'italic' },
  guestCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.lightGreen, padding: 15, borderRadius: 16, marginBottom: 15, elevation: 1 },
  guestIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center', marginRight: 15 },
  guestTitle: { fontSize: 15, fontWeight: '700', color: COLORS.dark },
  guestSub: { fontSize: 12, color: COLORS.gray, marginTop: 2, lineHeight: 16 },
  createAccountBtn: { backgroundColor: COLORS.dark, paddingVertical: 15, borderRadius: 30, width: '100%', alignItems: 'center', marginBottom: 10, elevation: 3 },
  trackBtn: { backgroundColor: COLORS.primary, paddingVertical: 15, borderRadius: 30, width: '100%', alignItems: 'center', elevation: 3 },
  btnText: { color: '#FFF', fontSize: 16, fontWeight: 'bold' }
});