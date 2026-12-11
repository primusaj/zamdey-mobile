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
import { JAKARTA_FONT } from '../constants/typography';
import ScaleButton from '../components/ScaleButton';
import AppIcon from '../components/AppIcon';

const COLORS = {
  primary: '#00B14F',
  primaryDark: '#047857',
  primarySoft: '#ECFDF5',
  dark: '#0A2533',
  background: '#F5F7FA',
  card: '#FFFFFF',
  muted: '#64748B',
  gray: '#94A3B8',
  border: '#E2E8F0',
  inputBg: '#F8FAFC',
  danger: '#DC2626',
};

export default function AuthScreen() {
  const navigation = useNavigation();
  const { login, register } = useContext(AuthContext);
  const feedback = useContext(FeedbackContext);

  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [focusedField, setFocusedField] = useState(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState('');

  const switchMode = (nextIsLogin) => {
    setIsLogin(nextIsLogin);
    setFormError('');
  };

  const handleSubmit = async () => {
    setFormError('');
    const cleanEmail = email.trim();
    if (!isLogin && name.trim().length < 2) {
      setFormError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFormError('Please enter a valid email address.');
      return;
    }
    if (!isLogin && phone.trim()) {
      const check = validateCameroonPhone(phone.trim());
      if (!check.valid) {
        setFormError(check.error);
        return;
      }
    }
    if (!password || password.length < 6) {
      setFormError('Password must be at least 6 characters.');
      return;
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
      const msg = err.message || 'Please check your credentials and try again.';
      setFormError(msg);
      feedback?.showToast?.(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.topNav}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <AppIcon name="arrow-left" size={20} color={COLORS.dark} />
          </TouchableOpacity>
          <View style={styles.brandRow}>
            <View style={styles.brandMark}>
              <AppIcon name="silverware-fork-knife" size={16} color="#FFFFFF" />
            </View>
            <Text style={styles.brandText}>Zamdey</Text>
          </View>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.heroBlock}>
          <Text style={styles.heroTitle}>
            {isLogin ? 'Welcome back' : 'Create your account'}
          </Text>
          <Text style={styles.heroSub}>
            {isLogin
              ? 'Sign in to access saved delivery zones, MTN MoMo numbers, and live orders.'
              : 'Set up your profile once for faster checkouts and real-time order updates.'}
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.segmentedWrap}>
            <TouchableOpacity
              style={[styles.segmentBtn, isLogin && styles.segmentBtnActive]}
              onPress={() => switchMode(true)}
              activeOpacity={0.85}
            >
              <Text style={[styles.segmentText, isLogin && styles.segmentTextActive]}>
                Sign In
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.segmentBtn, !isLogin && styles.segmentBtnActive]}
              onPress={() => switchMode(false)}
              activeOpacity={0.85}
            >
              <Text style={[styles.segmentText, !isLogin && styles.segmentTextActive]}>
                Create Account
              </Text>
            </TouchableOpacity>
          </View>

          {formError ? (
            <View style={styles.errorBanner}>
              <AppIcon name="alert-circle-outline" size={16} color={COLORS.danger} />
              <Text style={styles.errorBannerText}>{formError}</Text>
            </View>
          ) : null}

          {!isLogin && (
            <View style={styles.fieldBlock}>
              <Text style={styles.fieldLabel}>Full Name</Text>
              <View
                style={[
                  styles.inputShell,
                  focusedField === 'name' && styles.inputShellFocused,
                ]}
              >
                <AppIcon
                  name="account-outline"
                  size={18}
                  color={focusedField === 'name' ? COLORS.primary : COLORS.gray}
                />
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Amina Ndi"
                  placeholderTextColor={COLORS.gray}
                  value={name}
                  onChangeText={setName}
                  onFocus={() => setFocusedField('name')}
                  onBlur={() => setFocusedField(null)}
                />
              </View>
            </View>
          )}

          <View style={styles.fieldBlock}>
            <Text style={styles.fieldLabel}>Email Address</Text>
            <View
              style={[
                styles.inputShell,
                focusedField === 'email' && styles.inputShellFocused,
              ]}
            >
              <AppIcon
                name="email-outline"
                size={18}
                color={focusedField === 'email' ? COLORS.primary : COLORS.gray}
              />
              <TextInput
                style={styles.input}
                placeholder="you@example.com"
                placeholderTextColor={COLORS.gray}
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
                onFocus={() => setFocusedField('email')}
                onBlur={() => setFocusedField(null)}
              />
            </View>
          </View>

          {!isLogin && (
            <View style={styles.fieldBlock}>
              <Text style={styles.fieldLabel}>MTN MoMo / Phone Number</Text>
              <View
                style={[
                  styles.inputShell,
                  focusedField === 'phone' && styles.inputShellFocused,
                ]}
              >
                <View style={styles.prefixTag}>
                  <Text style={styles.prefixText}>+237</Text>
                </View>
                <TextInput
                  style={styles.input}
                  placeholder="670 12 34 56"
                  placeholderTextColor={COLORS.gray}
                  keyboardType="phone-pad"
                  value={phone}
                  onChangeText={setPhone}
                  onFocus={() => setFocusedField('phone')}
                  onBlur={() => setFocusedField(null)}
                />
              </View>
              <Text style={styles.fieldHint}>
                Optional — saves your 9-digit number for faster checkout.
              </Text>
            </View>
          )}

          <View style={styles.fieldBlock}>
            <Text style={styles.fieldLabel}>Password</Text>
            <View
              style={[
                styles.inputShell,
                focusedField === 'password' && styles.inputShellFocused,
              ]}
            >
              <AppIcon
                name="lock-outline"
                size={18}
                color={focusedField === 'password' ? COLORS.primary : COLORS.gray}
              />
              <TextInput
                style={styles.input}
                placeholder={isLogin ? 'Enter your password' : 'Minimum 6 characters'}
                placeholderTextColor={COLORS.gray}
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
                onFocus={() => setFocusedField('password')}
                onBlur={() => setFocusedField(null)}
              />
              <TouchableOpacity
                onPress={() => setShowPassword((v) => !v)}
                style={styles.eyeBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <AppIcon
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={18}
                  color={COLORS.muted}
                />
              </TouchableOpacity>
            </View>
          </View>

          <ScaleButton
            style={[styles.submitBtn, loading && { opacity: 0.75 }]}
            onPress={handleSubmit}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <View style={styles.submitRow}>
                <Text style={styles.submitBtnText}>
                  {isLogin ? 'Sign In' : 'Create Account'}
                </Text>
                <AppIcon name="arrow-right" size={18} color="#FFFFFF" />
              </View>
            )}
          </ScaleButton>
        </View>

        <View style={styles.footerSwitchRow}>
          <Text style={styles.footerSwitchLabel}>
            {isLogin ? "Don't have an account?" : 'Already have an account?'}
          </Text>
          <TouchableOpacity onPress={() => switchMode(!isLogin)}>
            <Text style={styles.footerSwitchAction}>
              {isLogin ? 'Create one' : 'Sign in'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 36,
  },
  topNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 22,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandMark: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: {
    fontFamily: JAKARTA_FONT,
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.dark,
    letterSpacing: -0.3,
  },
  heroBlock: {
    marginBottom: 20,
    paddingHorizontal: 2,
  },
  heroTitle: {
    fontFamily: JAKARTA_FONT,
    fontSize: 27,
    fontWeight: '800',
    color: COLORS.dark,
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  heroSub: {
    fontFamily: JAKARTA_FONT,
    fontSize: 14,
    color: COLORS.muted,
    lineHeight: 20,
    fontWeight: '500',
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  segmentedWrap: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    padding: 4,
    marginBottom: 20,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  segmentText: {
    fontFamily: JAKARTA_FONT,
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.muted,
  },
  segmentTextActive: {
    color: COLORS.dark,
    fontWeight: '800',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 16,
  },
  errorBannerText: {
    fontFamily: JAKARTA_FONT,
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.danger,
    lineHeight: 17,
  },
  fieldBlock: {
    marginBottom: 16,
  },
  fieldLabel: {
    fontFamily: JAKARTA_FONT,
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.dark,
    marginBottom: 7,
    marginLeft: 2,
  },
  inputShell: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.inputBg,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 52,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    gap: 10,
  },
  inputShellFocused: {
    backgroundColor: '#FFFFFF',
    borderColor: COLORS.primary,
  },
  prefixTag: {
    paddingRight: 10,
    borderRightWidth: 1,
    borderRightColor: COLORS.border,
  },
  prefixText: {
    fontFamily: JAKARTA_FONT,
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.dark,
  },
  input: {
    fontFamily: JAKARTA_FONT,
    flex: 1,
    fontSize: 14.5,
    fontWeight: '600',
    color: COLORS.dark,
  },
  eyeBtn: {
    padding: 4,
  },
  fieldHint: {
    fontFamily: JAKARTA_FONT,
    fontSize: 11.5,
    color: COLORS.muted,
    marginTop: 6,
    marginLeft: 2,
  },
  submitBtn: {
    backgroundColor: COLORS.primary,
    height: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  submitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  submitBtnText: {
    fontFamily: JAKARTA_FONT,
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '800',
  },
  footerSwitchRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: 22,
  },
  footerSwitchLabel: {
    fontFamily: JAKARTA_FONT,
    fontSize: 13.5,
    color: COLORS.muted,
    fontWeight: '500',
  },
  footerSwitchAction: {
    fontFamily: JAKARTA_FONT,
    fontSize: 13.5,
    color: COLORS.primaryDark,
    fontWeight: '800',
  },
});
