import React, { useState, useContext, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  SafeAreaView,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, CommonActions } from '../navigation/Navigator';
import { AuthContext } from '../context/AuthContext';
import { FeedbackContext } from '../context/FeedbackContext';
import { linkAllGuestOrdersToUser } from '../api/client';
import { validateCameroonPhone } from '../services/pawapay';
import { THEME, TABULAR_NUMS, CARD_SHADOW, rf, rlh, IS_NATIVE_MOBILE } from '../constants/theme';
import ScaleButton from '../components/ScaleButton';
import AppIcon from '../components/AppIcon';
import { ZamdeyBadge } from '../components/ZamdeyLogo';
import { KeyboardSafeView, useFormAutoScroll, dismissKeyboard } from '../components/KeyboardUX';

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

  const emailInputRef = useRef(null);
  const phoneInputRef = useRef(null);
  const passwordInputRef = useRef(null);
  const { scrollViewRef, setOffset, scrollToField } = useFormAutoScroll(18);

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

      const userId = authData?.user?.id || authData?.id;
      if (userId) {
        await linkAllGuestOrdersToUser(userId);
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
      <KeyboardSafeView>
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        >
        <View style={styles.topNav}>
          <TouchableOpacity
            onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.replace('MainTabs'))}
            style={styles.backBtn}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <AppIcon name="arrow-left" size={20} color={THEME.colors.ink} />
          </TouchableOpacity>

          <View style={styles.brandRow}>
            <ZamdeyBadge size={32} />
            <Text style={styles.brandText}>Zamdey</Text>
          </View>

          <View style={styles.navSpacer} />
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

        <View
          style={styles.card}
          onLayout={(e) => setOffset('card', e.nativeEvent.layout.y)}
        >
          <View style={styles.segmentedWrap}>
            <TouchableOpacity
              style={[styles.segmentBtn, isLogin && styles.segmentBtnActive]}
              onPress={() => switchMode(true)}
              activeOpacity={0.85}
            >
              <Text
                style={[styles.segmentText, isLogin && styles.segmentTextActive]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
              >
                Sign In
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.segmentBtn, !isLogin && styles.segmentBtnActive]}
              onPress={() => switchMode(false)}
              activeOpacity={0.85}
            >
              <Text
                style={[styles.segmentText, !isLogin && styles.segmentTextActive]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
              >
                Create Account
              </Text>
            </TouchableOpacity>
          </View>

          {formError ? (
            <View style={styles.errorBanner}>
              <AppIcon name="alert-circle-outline" size={16} color={THEME.colors.danger} />
              <Text style={styles.errorBannerText}>{formError}</Text>
            </View>
          ) : null}

          {!isLogin && (
            <View
              style={styles.fieldBlock}
              onLayout={(e) => setOffset('name', e.nativeEvent.layout.y)}
            >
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
                  color={focusedField === 'name' ? THEME.colors.primary : THEME.colors.inkSubtle}
                />
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Amina Ndi"
                  placeholderTextColor={THEME.colors.inkSubtle}
                  value={name}
                  onChangeText={setName}
                  returnKeyType="next"
                  blurOnSubmit={false}
                  onFocus={() => {
                    setFocusedField('name');
                    scrollToField('name', 'card');
                  }}
                  onBlur={() => setFocusedField(null)}
                  onSubmitEditing={() => emailInputRef.current?.focus()}
                />
              </View>
            </View>
          )}

          <View
            style={styles.fieldBlock}
            onLayout={(e) => setOffset('email', e.nativeEvent.layout.y)}
          >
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
                color={focusedField === 'email' ? THEME.colors.primary : THEME.colors.inkSubtle}
              />
              <TextInput
                ref={emailInputRef}
                style={styles.input}
                placeholder="you@example.com"
                placeholderTextColor={THEME.colors.inkSubtle}
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
                returnKeyType="next"
                blurOnSubmit={false}
                onFocus={() => {
                  setFocusedField('email');
                  scrollToField('email', 'card');
                }}
                onBlur={() => setFocusedField(null)}
                onSubmitEditing={() => {
                  if (!isLogin) {
                    phoneInputRef.current?.focus();
                  } else {
                    passwordInputRef.current?.focus();
                  }
                }}
              />
            </View>
          </View>

          {!isLogin && (
            <View
              style={styles.fieldBlock}
              onLayout={(e) => setOffset('phone', e.nativeEvent.layout.y)}
            >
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
                  ref={phoneInputRef}
                  style={[styles.input, TABULAR_NUMS]}
                  placeholder="670 12 34 56"
                  placeholderTextColor={THEME.colors.inkSubtle}
                  keyboardType="phone-pad"
                  value={phone}
                  onChangeText={setPhone}
                  returnKeyType="next"
                  blurOnSubmit={false}
                  onFocus={() => {
                    setFocusedField('phone');
                    scrollToField('phone', 'card');
                  }}
                  onBlur={() => setFocusedField(null)}
                  onSubmitEditing={() => passwordInputRef.current?.focus()}
                />
              </View>
              <Text style={styles.fieldHint}>
                Optional — saves your 9-digit number for faster checkout.
              </Text>
            </View>
          )}

          <View
            style={styles.fieldBlock}
            onLayout={(e) => setOffset('password', e.nativeEvent.layout.y)}
          >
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
                color={focusedField === 'password' ? THEME.colors.primary : THEME.colors.inkSubtle}
              />
              <TextInput
                ref={passwordInputRef}
                style={styles.input}
                placeholder={isLogin ? 'Enter your password' : 'Minimum 6 characters'}
                placeholderTextColor={THEME.colors.inkSubtle}
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
                returnKeyType="done"
                onFocus={() => {
                  setFocusedField('password');
                  scrollToField('password', 'card');
                }}
                onBlur={() => setFocusedField(null)}
                onSubmitEditing={() => {
                  dismissKeyboard();
                  handleSubmit();
                }}
              />
              <TouchableOpacity
                onPress={() => setShowPassword((v) => !v)}
                style={styles.eyeBtn}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
              >
                <AppIcon
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={18}
                  color={THEME.colors.inkMuted}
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
              <ActivityIndicator color={THEME.colors.white} />
            ) : (
              <View style={styles.submitRow}>
                <Text style={styles.submitBtnText}>
                  {isLogin ? 'Sign In' : 'Create Account'}
                </Text>
                <AppIcon name="arrow-right" size={18} color={THEME.colors.white} />
              </View>
            )}
          </ScaleButton>
        </View>

        <View style={styles.footerSwitchRow}>
          <Text style={styles.footerSwitchLabel}>
            {isLogin ? "Don't have an account?" : 'Already have an account?'}
          </Text>
          <TouchableOpacity
            onPress={() => switchMode(!isLogin)}
            style={styles.footerSwitchBtn}
          >
            <Text style={styles.footerSwitchAction}>
              {isLogin ? 'Create one' : 'Sign in'}
            </Text>
          </TouchableOpacity>
        </View>
        </ScrollView>
      </KeyboardSafeView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.colors.canvas },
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
    width: THEME.hitTarget,
    height: THEME.hitTarget,
    borderRadius: THEME.radius.md,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navSpacer: {
    width: THEME.hitTarget,
    height: THEME.hitTarget,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandText: {
    fontFamily: THEME.font,
    fontSize: rf(20),
    fontWeight: '800',
    color: THEME.colors.ink,
    letterSpacing: -0.4,
  },
  heroBlock: {
    marginBottom: 20,
    paddingHorizontal: 2,
  },
  heroTitle: {
    fontFamily: THEME.font,
    fontSize: rf(28),
    fontWeight: '800',
    color: THEME.colors.ink,
    letterSpacing: -0.6,
    marginBottom: 6,
  },
  heroSub: {
    fontFamily: THEME.font,
    fontSize: rf(15.5),
    color: THEME.colors.inkMuted,
    lineHeight: rlh(22),
    fontWeight: '500',
  },
  card: {
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.xl,
    padding: 20,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...CARD_SHADOW,
  },
  segmentedWrap: {
    flexDirection: 'row',
    backgroundColor: THEME.colors.canvasAlt,
    borderRadius: THEME.radius.md,
    padding: 4,
    marginBottom: 20,
  },
  segmentBtn: {
    flex: 1,
    minWidth: 0,
    minHeight: IS_NATIVE_MOBILE ? 48 : 44,
    paddingHorizontal: 8,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...CARD_SHADOW,
  },
  segmentText: {
    fontFamily: THEME.font,
    fontSize: rf(15),
    fontWeight: '600',
    color: THEME.colors.inkMuted,
  },
  segmentTextActive: {
    color: THEME.colors.ink,
    fontWeight: '700',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.colors.dangerSoft,
    borderWidth: 1,
    borderColor: THEME.colors.dangerBorder,
    borderRadius: THEME.radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 16,
  },
  errorBannerText: {
    fontFamily: THEME.font,
    flex: 1,
    fontSize: rf(14),
    fontWeight: '600',
    color: THEME.colors.danger,
    lineHeight: rlh(19),
  },
  fieldBlock: {
    marginBottom: 16,
  },
  fieldLabel: {
    fontFamily: THEME.font,
    fontSize: rf(14),
    fontWeight: '700',
    color: THEME.colors.ink,
    marginBottom: 7,
    marginLeft: 2,
  },
  inputShell: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.surfaceSubtle,
    borderRadius: THEME.radius.md,
    paddingLeft: 14,
    paddingRight: 6,
    height: IS_NATIVE_MOBILE ? 56 : 54,
    borderWidth: 1.5,
    borderColor: THEME.colors.border,
    gap: 10,
  },
  inputShellFocused: {
    backgroundColor: THEME.colors.surface,
    borderColor: THEME.colors.primary,
  },
  prefixTag: {
    paddingRight: 10,
    borderRightWidth: 1,
    borderRightColor: THEME.colors.border,
  },
  prefixText: {
    fontFamily: THEME.font,
    fontSize: rf(15),
    fontWeight: '700',
    color: THEME.colors.ink,
    ...TABULAR_NUMS,
  },
  input: {
    fontFamily: THEME.font,
    flex: 1,
    fontSize: rf(16),
    fontWeight: '600',
    color: THEME.colors.ink,
  },
  eyeBtn: {
    width: THEME.hitTarget,
    height: THEME.hitTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldHint: {
    fontFamily: THEME.font,
    fontSize: rf(13),
    color: THEME.colors.inkMuted,
    marginTop: 6,
    marginLeft: 2,
  },
  submitBtn: {
    backgroundColor: THEME.colors.primary,
    height: IS_NATIVE_MOBILE ? 58 : 54,
    borderRadius: THEME.radius.md,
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
    fontFamily: THEME.font,
    color: THEME.colors.white,
    fontSize: rf(16.5),
    fontWeight: '700',
  },
  footerSwitchRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
    marginTop: 20,
  },
  footerSwitchLabel: {
    fontFamily: THEME.font,
    fontSize: rf(15),
    color: THEME.colors.inkMuted,
    fontWeight: '500',
  },
  footerSwitchBtn: {
    minHeight: THEME.hitTarget,
    paddingHorizontal: 6,
    justifyContent: 'center',
  },
  footerSwitchAction: {
    fontFamily: THEME.font,
    fontSize: rf(15),
    color: THEME.colors.primaryDark,
    fontWeight: '700',
  },
});
