import React, { useState, useContext, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Image,
  Animated,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, CommonActions } from '../navigation/Navigator';
import { AuthContext } from '../context/AuthContext';
import { FeedbackContext } from '../context/FeedbackContext';
import { linkAllGuestOrdersToUser } from '../api/client';
import { validateCameroonPhone } from '../services/pawapay';
import { THEME, TABULAR_NUMS, rf, rlh, IS_NATIVE_MOBILE } from '../constants/theme';
import ScaleButton from '../components/ScaleButton';
import AppIcon from '../components/AppIcon';
import { ZamdeyBadge } from '../components/ZamdeyLogo';
import { KeyboardSafeView, useFormAutoScroll, dismissKeyboard } from '../components/KeyboardUX';
import authHeroImg from '../assets/images/auth_kitchen_welcome_1798187809658.jpg';

const toImageSource = (asset) => (typeof asset === 'string' ? { uri: asset } : asset);

export default function AuthScreen() {
  const navigation = useNavigation();
  const { login, register } = useContext(AuthContext);
  const feedback = useContext(FeedbackContext);

  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [imgError, setImgError] = useState(false);
  const [segmentWidth, setSegmentWidth] = useState(0);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState('');

  const thumbAnim = useRef(new Animated.Value(0)).current;
  const emailInputRef = useRef(null);
  const phoneInputRef = useRef(null);
  const passwordInputRef = useRef(null);
  const { scrollViewRef, setOffset, scrollToField } = useFormAutoScroll(18);

  const switchMode = (nextIsLogin) => {
    if (nextIsLogin === isLogin) return;
    setIsLogin(nextIsLogin);
    setFormError('');
    Animated.spring(thumbAnim, {
      toValue: nextIsLogin ? 0 : 1,
      friction: 9,
      tension: 82,
      useNativeDriver: false,
    }).start();
  };

  const handleSubmit = async () => {
    setFormError('');
    const cleanEmail = email.trim();
    if (!isLogin && name.trim().length < 2) {
      const msg = 'Please enter your full name (at least 2 characters).';
      setFormError(msg);
      feedback?.showToast?.(msg, 'error');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      const msg = 'Please enter a valid email address.';
      setFormError(msg);
      feedback?.showToast?.(msg, 'error');
      return;
    }
    if (!isLogin && phone.trim()) {
      const check = validateCameroonPhone(phone.trim());
      if (!check.valid) {
        setFormError(check.error);
        feedback?.showToast?.(check.error, 'error');
        return;
      }
    }
    if (!password || password.length < 6) {
      const msg = 'Password must be at least 6 characters.';
      setFormError(msg);
      feedback?.showToast?.(msg, 'error');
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

      const displayName =
        authData?.user?.full_name || authData?.user?.name || name.trim().split(' ')[0] || '';
      feedback?.showToast?.(
        isLogin
          ? displayName
            ? `Welcome back, ${displayName.split(' ')[0]}`
            : 'Signed in successfully'
          : 'Account created',
        'success',
        {
          subtitle: isLogin ? 'Your saved zones and orders are ready' : 'Enjoy faster checkout on Zamdey',
        },
      );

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

  const thumbWidth = segmentWidth > 8 ? (segmentWidth - 8) / 2 : 0;
  const thumbTranslateX = thumbAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, thumbWidth],
  });

  return (
    <View style={styles.container}>
      <KeyboardSafeView>
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        >
          <View style={styles.heroWrap}>
            <View style={styles.heroFallback}>
              <AppIcon name="silverware-fork-knife" size={44} color="rgba(255,255,255,0.35)" />
            </View>
            {!imgError && (
              <Image
                source={toImageSource(authHeroImg)}
                style={styles.heroImg}
                resizeMode="cover"
                accessibilityLabel="Herb-grilled chicken, caramelized plantains, greens, and chilled hibiscus drink on stone table"
                onError={() => setImgError(true)}
              />
            )}
            <View style={styles.topScrim} pointerEvents="none" />
            <View style={styles.bottomScrim} pointerEvents="none" />

            <View style={styles.topNav}>
              <TouchableOpacity
                onPress={() =>
                  navigation.canGoBack() ? navigation.goBack() : navigation.replace('MainTabs')
                }
                style={styles.glassBackBtn}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel="Go back"
              >
                <AppIcon name="chevron-left" size={22} color="#FFFFFF" />
              </TouchableOpacity>

              <View style={styles.brandGlass}>
                <ZamdeyBadge size={24} />
                <Text style={styles.brandText}>Zamdey</Text>
              </View>

              <View style={styles.navSpacer} />
            </View>

            <View style={styles.heroCopy}>
              <Text style={styles.heroTitle}>
                {isLogin ? 'Welcome back' : 'Create your account'}
              </Text>
              <Text style={styles.heroSub}>
                {isLogin
                  ? 'Access saved delivery zones, MoMo numbers, and live orders.'
                  : 'Set up once for quicker checkout and real-time updates.'}
              </Text>
            </View>
          </View>

          <View
            style={styles.sheet}
            onLayout={(e) => setOffset('card', e.nativeEvent.layout.y)}
          >
            <View
              style={styles.segmentedWrap}
              onLayout={(e) => setSegmentWidth(e.nativeEvent.layout.width)}
            >
              {thumbWidth > 0 && (
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.segmentThumb,
                    {
                      width: thumbWidth,
                      transform: [{ translateX: thumbTranslateX }],
                    },
                  ]}
                />
              )}

              <TouchableOpacity
                style={styles.segmentBtn}
                onPress={() => switchMode(true)}
                activeOpacity={0.8}
              >
                <Text
                  style={[styles.segmentText, isLogin && styles.segmentTextActive]}
                  numberOfLines={1}
                >
                  Sign In
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.segmentBtn}
                onPress={() => switchMode(false)}
                activeOpacity={0.8}
              >
                <Text
                  style={[styles.segmentText, !isLogin && styles.segmentTextActive]}
                  numberOfLines={1}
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

            <View style={styles.fieldsCard}>
              {!isLogin && (
                <View
                  style={[styles.inputRow, styles.rowBorderBottom]}
                  onLayout={(e) => setOffset('name', e.nativeEvent.layout.y)}
                >
                  <AppIcon
                    name="account-outline"
                    size={19}
                    color={focusedField === 'name' ? THEME.colors.primaryDark : THEME.colors.inkSubtle}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Full name"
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
              )}

              <View
                style={[styles.inputRow, styles.rowBorderBottom]}
                onLayout={(e) => setOffset('email', e.nativeEvent.layout.y)}
              >
                <AppIcon
                  name="email-outline"
                  size={19}
                  color={focusedField === 'email' ? THEME.colors.primaryDark : THEME.colors.inkSubtle}
                />
                <TextInput
                  ref={emailInputRef}
                  style={styles.input}
                  placeholder="Email address"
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

              {!isLogin && (
                <View
                  style={[styles.inputRow, styles.rowBorderBottom]}
                  onLayout={(e) => setOffset('phone', e.nativeEvent.layout.y)}
                >
                  <View style={styles.prefixTag}>
                    <Text style={styles.prefixText}>+237</Text>
                  </View>
                  <TextInput
                    ref={phoneInputRef}
                    style={[styles.input, TABULAR_NUMS]}
                    placeholder="MTN MoMo (optional)"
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
              )}

              <View
                style={styles.inputRow}
                onLayout={(e) => setOffset('password', e.nativeEvent.layout.y)}
              >
                <AppIcon
                  name="lock-outline"
                  size={19}
                  color={
                    focusedField === 'password' ? THEME.colors.primaryDark : THEME.colors.inkSubtle
                  }
                />
                <TextInput
                  ref={passwordInputRef}
                  style={styles.input}
                  placeholder={isLogin ? 'Password' : 'Password (min 6 characters)'}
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
                    size={19}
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

            <View style={styles.footerSwitchRow}>
              <Text style={styles.footerSwitchLabel}>
                {isLogin ? "New to Zamdey?" : 'Already have an account?'}
              </Text>
              <TouchableOpacity
                onPress={() => switchMode(!isLogin)}
                style={styles.footerSwitchBtn}
              >
                <Text style={styles.footerSwitchAction}>
                  {isLogin ? 'Create account' : 'Sign in'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardSafeView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F2F4F7' },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 32,
  },
  heroWrap: {
    height: 258,
    position: 'relative',
    backgroundColor: '#0B2836',
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  heroFallback: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroImg: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  topScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 88,
    ...(Platform.OS === 'web'
      ? {
          backgroundImage:
            'linear-gradient(180deg, rgba(6, 20, 30, 0.56) 0%, rgba(6, 20, 30, 0) 100%)',
        }
      : { backgroundColor: 'rgba(6, 20, 30, 0.24)' }),
  },
  bottomScrim: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 164,
    ...(Platform.OS === 'web'
      ? {
          backgroundImage:
            'linear-gradient(0deg, rgba(6, 20, 30, 0.86) 0%, rgba(6, 20, 30, 0.42) 55%, rgba(6, 20, 30, 0) 100%)',
        }
      : { backgroundColor: 'rgba(6, 20, 30, 0.48)' }),
  },
  topNav: {
    marginTop: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 4,
  },
  glassBackBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(7, 24, 34, 0.44)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web'
      ? {
          backdropFilter: 'blur(18px) saturate(160%)',
          WebkitBackdropFilter: 'blur(18px) saturate(160%)',
        }
      : {}),
  },
  navSpacer: {
    width: 40,
    height: 40,
  },
  brandGlass: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    paddingLeft: 8,
    paddingRight: 14,
    borderRadius: 20,
    backgroundColor: 'rgba(7, 24, 34, 0.44)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    ...(Platform.OS === 'web'
      ? {
          backdropFilter: 'blur(18px) saturate(160%)',
          WebkitBackdropFilter: 'blur(18px) saturate(160%)',
        }
      : {}),
  },
  brandText: {
    fontFamily: THEME.font,
    fontSize: rf(15.5),
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  heroCopy: {
    paddingHorizontal: 22,
    paddingBottom: 38,
    zIndex: 3,
  },
  heroTitle: {
    fontFamily: THEME.font,
    fontSize: rf(27),
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.6,
    marginBottom: 4,
  },
  heroSub: {
    fontFamily: THEME.font,
    fontSize: rf(14.5),
    color: 'rgba(241, 245, 249, 0.88)',
    lineHeight: rlh(20.5),
    fontWeight: '500',
  },
  sheet: {
    flex: 1,
    backgroundColor: '#F2F4F7',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    marginTop: -22,
    paddingHorizontal: 20,
    paddingTop: 22,
  },
  segmentedWrap: {
    position: 'relative',
    flexDirection: 'row',
    backgroundColor: '#E3E8EE',
    borderRadius: 12,
    padding: 4,
    marginBottom: 18,
  },
  segmentThumb: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
    ...(Platform.OS === 'web'
      ? {
          boxShadow: '0 2px 6px rgba(10, 37, 51, 0.1)',
        }
      : {}),
  },
  segmentBtn: {
    flex: 1,
    minHeight: IS_NATIVE_MOBILE ? 42 : 38,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  segmentText: {
    fontFamily: THEME.font,
    fontSize: rf(14.5),
    fontWeight: '600',
    color: THEME.colors.inkSecondary,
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
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
    marginBottom: 14,
  },
  errorBannerText: {
    fontFamily: THEME.font,
    flex: 1,
    fontSize: rf(13.5),
    fontWeight: '600',
    color: THEME.colors.danger,
    lineHeight: rlh(18.5),
  },
  fieldsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    overflow: 'hidden',
    marginBottom: 18,
    ...(Platform.OS === 'web'
      ? {
          boxShadow: '0 1px 3px rgba(10, 37, 51, 0.05)',
        }
      : {}),
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
    paddingRight: 8,
    height: IS_NATIVE_MOBILE ? 58 : 54,
    gap: 12,
  },
  rowBorderBottom: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(10, 37, 51, 0.07)',
  },
  prefixTag: {
    paddingRight: 10,
    borderRightWidth: 1,
    borderRightColor: 'rgba(10, 37, 51, 0.1)',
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
    fontSize: rf(15.5),
    fontWeight: '500',
    color: THEME.colors.ink,
  },
  eyeBtn: {
    width: THEME.hitTarget,
    height: THEME.hitTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtn: {
    backgroundColor: THEME.colors.ink,
    height: IS_NATIVE_MOBILE ? 56 : 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  submitBtnText: {
    fontFamily: THEME.font,
    color: THEME.colors.white,
    fontSize: rf(16),
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  footerSwitchRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
    marginTop: 18,
  },
  footerSwitchLabel: {
    fontFamily: THEME.font,
    fontSize: rf(14.5),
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
    fontSize: rf(14.5),
    color: THEME.colors.primaryDark,
    fontWeight: '700',
  },
});
