import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AppIcon from './AppIcon';
import { THEME } from '../constants/theme';

export function dismissKeyboard() {
  Keyboard.dismiss();
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const active = document.activeElement;
    if (active && typeof active.blur === 'function') {
      active.blur();
    }
  }
}

export function useKeyboardStatus() {
  const [status, setStatus] = useState({ keyboardVisible: false, keyboardHeight: 0 });

  useEffect(() => {
    if (Platform.OS === 'web') {
      return undefined;
    }

    const handleShow = (e) => {
      const height = e?.endCoordinates?.height || 0;
      setStatus({ keyboardVisible: true, keyboardHeight: height });
    };

    const handleHide = () => {
      setStatus({ keyboardVisible: false, keyboardHeight: 0 });
    };

    const subs =
      Platform.OS === 'ios'
        ? [
            Keyboard.addListener('keyboardWillShow', handleShow),
            Keyboard.addListener('keyboardDidShow', handleShow),
            Keyboard.addListener('keyboardWillHide', handleHide),
            Keyboard.addListener('keyboardDidHide', handleHide),
          ]
        : [
            Keyboard.addListener('keyboardDidShow', handleShow),
            Keyboard.addListener('keyboardDidHide', handleHide),
          ];

    return () => {
      subs.forEach((sub) => sub?.remove?.());
    };
  }, []);

  return status;
}

export function KeyboardDismissBar({ onDismiss }) {
  return (
    <View style={styles.dismissBar}>
      <TouchableOpacity
        style={styles.dismissBtn}
        onPress={onDismiss || dismissKeyboard}
        activeOpacity={0.75}
        hitSlop={{ top: 8, bottom: 8, left: 14, right: 12 }}
        accessibilityRole="button"
        accessibilityLabel="Close keyboard"
      >
        <AppIcon name="close" size={18} color={THEME.colors.ink} />
      </TouchableOpacity>
    </View>
  );
}

export function KeyboardSafeView({
  children,
  style,
  showDismissBar = true,
  extraOffset = 0,
}) {
  const insets = useSafeAreaInsets();
  const { keyboardVisible } = useKeyboardStatus();
  const showBar = showDismissBar && keyboardVisible && Platform.OS !== 'web';

  return (
    <KeyboardAvoidingView
      style={[styles.flex, style]}
      behavior={Platform.OS === 'web' ? undefined : 'padding'}
      enabled={Platform.OS !== 'web'}
      keyboardVerticalOffset={Platform.OS === 'web' ? 0 : (insets?.top || 0) + extraOffset}
    >
      <View style={styles.flex}>{children}</View>
      {showBar ? <KeyboardDismissBar /> : null}
    </KeyboardAvoidingView>
  );
}

export function KeyboardSafeModal({
  children,
  onBackdropPress,
  overlayStyle,
  contentContainerStyle,
  showDismissBar = true,
}) {
  const { keyboardVisible } = useKeyboardStatus();
  const showBar = showDismissBar && keyboardVisible && Platform.OS !== 'web';

  return (
    <KeyboardAvoidingView
      style={[styles.modalOverlay, overlayStyle]}
      behavior={Platform.OS === 'web' ? undefined : 'padding'}
      enabled={Platform.OS !== 'web'}
      keyboardVerticalOffset={0}
    >
      <ScrollView
        style={styles.flexFull}
        contentContainerStyle={[styles.modalScrollContent, contentContainerStyle]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => {
            dismissKeyboard();
            onBackdropPress?.();
          }}
        />
        {children}
      </ScrollView>
      {showBar ? <KeyboardDismissBar /> : null}
    </KeyboardAvoidingView>
  );
}

export function useFormAutoScroll(extraTopPadding = 20) {
  const scrollViewRef = useRef(null);
  const offsetsRef = useRef({});
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const setOffset = useCallback((key, y) => {
    offsetsRef.current[key] = Number(y) || 0;
  }, []);

  const scrollToOffset = useCallback(
    (y) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      const delay = Platform.OS === 'ios' ? 90 : Platform.OS === 'android' ? 160 : 40;
      timerRef.current = setTimeout(() => {
        scrollViewRef.current?.scrollTo?.({
          y: Math.max(0, Number(y || 0) - extraTopPadding),
          animated: true,
        });
      }, delay);
    },
    [extraTopPadding],
  );

  const scrollToField = useCallback(
    (key, parentKey) => {
      const base = parentKey ? offsetsRef.current[parentKey] || 0 : 0;
      const local = offsetsRef.current[key] || 0;
      scrollToOffset(base + local);
    },
    [scrollToOffset],
  );

  return {
    scrollViewRef,
    setOffset,
    scrollToOffset,
    scrollToField,
  };
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  flexFull: {
    flex: 1,
    width: '100%',
  },
  dismissBar: {
    width: '100%',
    height: 44,
    backgroundColor: THEME.colors.surfaceSubtle,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: 12,
  },
  dismissBtn: {
    width: 34,
    height: 34,
    borderRadius: THEME.radius.sm,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 37, 51, 0.48)',
    justifyContent: 'flex-end',
  },
  modalScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
});
