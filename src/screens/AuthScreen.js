import React, { useState, useContext } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  SafeAreaView,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, CommonActions } from '../navigation/Navigator';
import { AuthContext } from '../context/AuthContext';
import { FeedbackContext } from '../context/FeedbackContext';
import { linkOrderToUser } from '../api/client';
import { validateCameroonPhone } from '../services/pawapay';
import ScaleButton from '../components/ScaleButton';
import GradientBox from '../components/GradientBox';
import AppIcon from '../components/AppIcon';

const COLORS = {
  primary: '#00B14F',
  dark: '#0A2533',
  background: '#FFFFFF',
  gray: '#9CA3AF',
  lightBg: '#F8FAFC',
};

export default function AuthScreen() {
  const navigation = useNavigation();
  const { login, register } = useContext(AuthContext);
  const feedback = useContext(FeedbackContext);

  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async () => {
    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      feedback?.showAlert?.('Invalid Email', 'Please enter a valid email address.');
      return;
    }
    if (!password || password.length < 6) {
      feedback?.showAlert?.('Password Required', 'Password must be at least 6 characters.');
      return;
    }
    if (!isLogin) {
      if (name.trim().length < 2) {
        feedback?.showAlert?.('Missing Info', 'Please enter your full name.');
        return;
      }
      if (phone.trim()) {
        const check = validateCameroonPhone(phone.trim());
        if (!check.valid) {
          feedback?.showAlert?.('Invalid Phone', check.error);
          return;
        }
      }
    }

    setLoading(true);
    try {
      let authData;
      if (isLogin) {
        authData = await login(cleanEmail, password);
      } else {
        authData = await register(name.trim(), cleanEmail, phone.trim(), password);
      }

      const activeOrderId = await AsyncStorage.getItem('activeOrderId');
      const userId = authData?.user?.id || authData?.id;
      if (activeOrderId && userId) {
        await linkOrderToUser(activeOrderId, userId);
      }

      const pendingRedirect = await AsyncStorage.getItem('post_login_redirect');
      if (pendingRedirect) {
        await AsyncStorage.removeItem('post_login_redirect');
        const target = JSON.parse(pendingRedirect);
        navigation.dispatch(
          CommonActions.reset({
            index: 1,
            routes: [
              { name: 'MainTabs', params: { screen: 'HomeTab' } },
              { name: target.screen, params: target.params || {} },
            ],
          }),
        );
      } else {
        navigation.dispatch(
          CommonActions.reset({
            index: 0,
            routes: [{ name: 'MainTabs', params: { screen: 'HomeTab' } }],
          }),
        );
      }
    } catch (err) {
      feedback?.showAlert?.('Authentication Failed', err.message || 'Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>
        <GradientBox colors={['#0A2533', '#133C55']} style={styles.headerBg}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <AppIcon name="arrow-left" size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{isLogin ? 'Welcome Back' : 'Create Account'}</Text>
          <Text style={styles.headerSub}>
            {isLogin
              ? 'Sign in to access your saved addresses & order history'
              : 'Create your Zamdey account for fast Cameroon delivery'}
          </Text>
        </GradientBox>

        <View style={styles.formContainer}>
          <View style={styles.switchRow}>
            <TouchableOpacity
              style={[styles.switchTab, isLogin && styles.switchTabActive]}
              onPress={() => setIsLogin(true)}
            >
              <Text style={[styles.switchTabText, isLogin && styles.switchTabTextActive]}>Sign In</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.switchTab, !isLogin && styles.switchTabActive]}
              onPress={() => setIsLogin(false)}
            >
              <Text style={[styles.switchTabText, !isLogin && styles.switchTabTextActive]}>Sign Up</Text>
            </TouchableOpacity>
          </View>

          {!isLogin && (
            <View style={styles.inputGroup}>
              <AppIcon name="account-outline" size={20} color={COLORS.gray} />
              <TextInput
                style={styles.input}
                placeholder="Full Name"
                placeholderTextColor={COLORS.gray}
                value={name}
                onChangeText={setName}
              />
            </View>
          )}

          <View style={styles.inputGroup}>
            <AppIcon name="email-outline" size={20} color={COLORS.gray} />
            <TextInput
              style={styles.input}
              placeholder="Email Address"
              placeholderTextColor={COLORS.gray}
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />
          </View>

          {!isLogin && (
            <View style={styles.inputGroup}>
              <AppIcon name="phone-outline" size={20} color={COLORS.gray} />
              <TextInput
                style={styles.input}
                placeholder="Mobile Number (e.g. 670 12 34 56)"
                placeholderTextColor={COLORS.gray}
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
              />
            </View>
          )}

          <View style={styles.inputGroup}>
            <AppIcon name="lock-outline" size={20} color={COLORS.gray} />
            <TextInput
              style={styles.input}
              placeholder="Password (min. 6 characters)"
              placeholderTextColor={COLORS.gray}
              secureTextEntry={!showPassword}
              value={password}
              onChangeText={setPassword}
            />
            <TouchableOpacity onPress={() => setShowPassword((v) => !v)}>
              <AppIcon
                name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                size={20}
                color={COLORS.gray}
              />
            </TouchableOpacity>
          </View>

          <ScaleButton style={styles.submitBtn} onPress={handleSubmit} disabled={loading}>
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.submitBtnText}>{isLogin ? 'Sign In' : 'Create Account'}</Text>
            )}
          </ScaleButton>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  headerBg: { paddingHorizontal: 24, paddingTop: 18, paddingBottom: 32, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  headerTitle: { fontSize: 28, fontWeight: '900', color: '#FFFFFF', marginBottom: 6 },
  headerSub: { fontSize: 13, color: '#CBD5E1', lineHeight: 19 },
  formContainer: { padding: 24, flex: 1 },
  switchRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    padding: 4,
    marginBottom: 22,
  },
  switchTab: { flex: 1, paddingVertical: 11, borderRadius: 10, alignItems: 'center' },
  switchTabActive: { backgroundColor: '#FFFFFF' },
  switchTabText: { fontSize: 14, fontWeight: '700', color: '#64748B' },
  switchTabTextActive: { color: COLORS.dark, fontWeight: '800' },
  inputGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.lightBg,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 54,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  input: { flex: 1, marginLeft: 10, fontSize: 15, color: COLORS.dark },
  submitBtn: {
    backgroundColor: COLORS.primary,
    height: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  submitBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
});
