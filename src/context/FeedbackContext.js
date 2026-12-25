import React, { createContext, useState, useCallback, useEffect, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Easing,
  PanResponder,
  Platform,
} from 'react-native';
import AppIcon from '../components/AppIcon';
import { THEME, ELEVATED_SHADOW, rf, rlh } from '../constants/theme';

export const FeedbackContext = createContext(null);

const TOAST_META = {
  success: {
    icon: 'check-circle',
    accent: '#34D399',
    badgeBg: 'rgba(16, 185, 129, 0.22)',
  },
  error: {
    icon: 'alert-circle-outline',
    accent: '#F87171',
    badgeBg: 'rgba(239, 68, 68, 0.22)',
  },
  warning: {
    icon: 'alert',
    accent: '#FBBF24',
    badgeBg: 'rgba(245, 158, 11, 0.22)',
  },
  info: {
    icon: 'map-marker',
    accent: '#60A5FA',
    badgeBg: 'rgba(59, 130, 246, 0.22)',
  },
  default: {
    icon: 'check',
    accent: '#34D399',
    badgeBg: 'rgba(255, 255, 255, 0.14)',
  },
};

export function FeedbackProvider({ children }) {
  const [dialog, setDialog] = useState(null);
  const [toast, setToast] = useState(null);

  const translateY = useRef(new Animated.Value(-80)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.92)).current;
  const timerRef = useRef(null);
  const dismissingRef = useRef(false);

  const clearToastTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const dismissToast = useCallback(() => {
    if (dismissingRef.current) return;
    dismissingRef.current = true;
    clearToastTimer();

    Animated.parallel([
      Animated.timing(translateY, {
        toValue: -64,
        duration: 190,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 170,
        easing: Easing.in(Easing.quad),
        useNativeDriver: false,
      }),
      Animated.timing(scale, {
        toValue: 0.92,
        duration: 190,
        easing: Easing.in(Easing.quad),
        useNativeDriver: false,
      }),
    ]).start(() => {
      dismissingRef.current = false;
      setToast(null);
    });
  }, [opacity, scale, translateY]);

  const showToast = useCallback(
    (message, type = 'default', options = {}) => {
      if (!message) return;
      clearToastTimer();
      dismissingRef.current = false;

      const duration = Number(options?.duration) || (type === 'error' ? 3200 : 2400);
      const nextToast = {
        id: Date.now() + Math.random(),
        message: String(message),
        subtitle: options?.subtitle ? String(options.subtitle) : '',
        type: TOAST_META[type] ? type : 'default',
        icon: options?.icon || null,
        duration,
      };

      setToast(nextToast);
      translateY.setValue(-56);
      opacity.setValue(0);
      scale.setValue(0.9);

      Animated.parallel([
        Animated.spring(translateY, {
          toValue: 0,
          friction: 8,
          tension: 78,
          useNativeDriver: false,
        }),
        Animated.spring(scale, {
          toValue: 1,
          friction: 8,
          tension: 82,
          useNativeDriver: false,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 180,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }),
      ]).start();

      timerRef.current = setTimeout(() => {
        dismissToast();
      }, duration);
    },
    [dismissToast, opacity, scale, translateY],
  );

  useEffect(() => {
    return () => clearToastTimer();
  }, []);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_evt, g) => g.dy < -6 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderRelease: (_evt, g) => {
        if (g.dy < -14) {
          dismissToast();
        }
      },
    }),
  ).current;

  const showAlert = useCallback((title, message = '', buttons) => {
    const resolvedButtons =
      Array.isArray(buttons) && buttons.length > 0
        ? buttons
        : [{ text: 'OK', style: 'default' }];
    setDialog({ title, message, buttons: resolvedButtons });
  }, []);

  const closeDialog = () => setDialog(null);

  const meta = toast ? TOAST_META[toast.type] || TOAST_META.default : TOAST_META.default;
  const buttons = dialog?.buttons || [];
  const stackButtons = buttons.length > 2;

  return (
    <FeedbackContext.Provider value={{ showAlert, showToast, dismissToast }}>
      {children}

      {toast && (
        <View style={styles.toastAnchor} pointerEvents="box-none">
          <Animated.View
            {...panResponder.panHandlers}
            style={[
              styles.toastMotionWrap,
              {
                opacity,
                transform: [{ translateY }, { scale }],
              },
            ]}
          >
            <TouchableOpacity
              activeOpacity={0.92}
              onPress={dismissToast}
              accessibilityRole="alert"
              accessibilityLabel={toast.subtitle ? `${toast.message}. ${toast.subtitle}` : toast.message}
              style={[styles.toastCapsule, Platform.OS !== 'web' && ELEVATED_SHADOW]}
            >
              <View style={[styles.toastIconBadge, { backgroundColor: meta.badgeBg }]}>
                <AppIcon
                  name={toast.icon || meta.icon}
                  size={16}
                  color={meta.accent}
                  filled={toast.type === 'info'}
                />
              </View>

              <View style={styles.toastCopy}>
                <Text style={styles.toastTitle} numberOfLines={2}>
                  {toast.message}
                </Text>
                {toast.subtitle ? (
                  <Text style={styles.toastSubtitle} numberOfLines={1}>
                    {toast.subtitle}
                  </Text>
                ) : null}
              </View>
            </TouchableOpacity>
          </Animated.View>
        </View>
      )}

      <Modal visible={Boolean(dialog)} transparent animationType="fade" onRequestClose={closeDialog}>
        <View style={styles.overlay}>
          <View style={styles.alertCard}>
            <View style={styles.alertCopy}>
              <Text style={styles.alertTitle}>{dialog?.title}</Text>
              {dialog?.message ? <Text style={styles.alertMessage}>{dialog.message}</Text> : null}
            </View>

            <View style={[styles.alertActions, stackButtons && styles.alertActionsStacked]}>
              {buttons.map((btn, idx) => {
                const isDestructive = btn.style === 'destructive';
                const isCancel = btn.style === 'cancel';
                const showDivider = idx > 0;
                return (
                  <TouchableOpacity
                    key={idx}
                    style={[
                      styles.alertBtn,
                      stackButtons ? styles.alertBtnStacked : styles.alertBtnRow,
                      showDivider && (stackButtons ? styles.dividerTop : styles.dividerLeft),
                    ]}
                    onPress={() => {
                      closeDialog();
                      if (typeof btn.onPress === 'function') btn.onPress();
                    }}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.alertBtnText,
                        isCancel && styles.alertBtnCancelText,
                        isDestructive && styles.alertBtnDestructiveText,
                      ]}
                    >
                      {btn.text}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>
    </FeedbackContext.Provider>
  );
}

const styles = StyleSheet.create({
  toastAnchor: {
    position: 'absolute',
    top: 14,
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 9999,
  },
  toastMotionWrap: {
    maxWidth: 368,
    width: '100%',
    alignItems: 'center',
  },
  toastCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 10,
    paddingLeft: 10,
    paddingRight: 18,
    borderRadius: 999,
    backgroundColor: 'rgba(13, 25, 34, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    maxWidth: '100%',
    ...(Platform.OS === 'web'
      ? {
          backdropFilter: 'blur(24px) saturate(180%)',
          WebkitBackdropFilter: 'blur(24px) saturate(180%)',
          boxShadow: '0 14px 36px rgba(6, 18, 28, 0.28), 0 2px 6px rgba(6, 18, 28, 0.16)',
        }
      : {}),
  },
  toastIconBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toastCopy: {
    flexShrink: 1,
  },
  toastTitle: {
    fontFamily: THEME.font,
    color: '#FFFFFF',
    fontSize: rf(14),
    fontWeight: '600',
    lineHeight: rlh(18.5),
    letterSpacing: -0.1,
  },
  toastSubtitle: {
    fontFamily: THEME.font,
    color: 'rgba(226, 232, 240, 0.78)',
    fontSize: rf(12),
    fontWeight: '500',
    marginTop: 1,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(6, 18, 28, 0.42)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 28,
    ...(Platform.OS === 'web'
      ? {
          backdropFilter: 'blur(6px)',
          WebkitBackdropFilter: 'blur(6px)',
        }
      : {}),
  },
  alertCard: {
    width: '100%',
    maxWidth: 310,
    backgroundColor: Platform.OS === 'web' ? 'rgba(255, 255, 255, 0.94)' : THEME.colors.surface,
    borderRadius: 22,
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? {
          backdropFilter: 'blur(28px) saturate(180%)',
          WebkitBackdropFilter: 'blur(28px) saturate(180%)',
          boxShadow: '0 22px 54px rgba(10, 37, 51, 0.22)',
        }
      : ELEVATED_SHADOW),
  },
  alertCopy: {
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 18,
    alignItems: 'center',
  },
  alertTitle: {
    fontFamily: THEME.font,
    fontSize: rf(17.5),
    fontWeight: '700',
    color: THEME.colors.ink,
    marginBottom: 6,
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  alertMessage: {
    fontFamily: THEME.font,
    fontSize: rf(13.5),
    color: THEME.colors.inkSecondary,
    lineHeight: rlh(19.5),
    textAlign: 'center',
  },
  alertActions: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: 'rgba(10, 37, 51, 0.08)',
  },
  alertActionsStacked: {
    flexDirection: 'column',
  },
  alertBtn: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  alertBtnRow: {
    flex: 1,
  },
  alertBtnStacked: {
    width: '100%',
  },
  dividerLeft: {
    borderLeftWidth: 1,
    borderLeftColor: 'rgba(10, 37, 51, 0.08)',
  },
  dividerTop: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(10, 37, 51, 0.08)',
  },
  alertBtnText: {
    fontFamily: THEME.font,
    color: THEME.colors.primaryDark,
    fontWeight: '700',
    fontSize: rf(15.5),
  },
  alertBtnCancelText: {
    color: THEME.colors.inkSecondary,
    fontWeight: '500',
  },
  alertBtnDestructiveText: {
    color: THEME.colors.danger,
    fontWeight: '700',
  },
});
