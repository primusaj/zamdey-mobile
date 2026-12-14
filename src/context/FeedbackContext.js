import React, { createContext, useState, useCallback, useEffect } from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { THEME, ELEVATED_SHADOW, rf, rlh } from '../constants/theme';

export const FeedbackContext = createContext(null);

export function FeedbackProvider({ children }) {
  const [dialog, setDialog] = useState(null);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  const showToast = useCallback((message, type = 'default') => {
    setToast({ message, type });
  }, []);

  const showAlert = useCallback((title, message = '', buttons) => {
    const resolvedButtons =
      Array.isArray(buttons) && buttons.length > 0
        ? buttons
        : [{ text: 'OK', style: 'default' }];
    setDialog({ title, message, buttons: resolvedButtons });
  }, []);

  const closeDialog = () => setDialog(null);

  return (
    <FeedbackContext.Provider value={{ showAlert, showToast }}>
      {children}

      {toast && (
        <View style={styles.toastWrapper} pointerEvents="none">
          <View
            style={[
              styles.toastBox,
              ELEVATED_SHADOW,
              toast.type === 'error' && styles.toastBoxError,
            ]}
          >
            <Text style={styles.toastText}>{toast.message}</Text>
          </View>
        </View>
      )}

      <Modal visible={Boolean(dialog)} transparent animationType="fade" onRequestClose={closeDialog}>
        <View style={styles.overlay}>
          <View style={[styles.card, ELEVATED_SHADOW]}>
            <Text style={styles.title}>{dialog?.title}</Text>
            {dialog?.message ? <Text style={styles.message}>{dialog.message}</Text> : null}
            <View style={styles.actions}>
              {(dialog?.buttons || []).map((btn, idx) => {
                const isDestructive = btn.style === 'destructive';
                const isCancel = btn.style === 'cancel';
                return (
                  <TouchableOpacity
                    key={idx}
                    style={[
                      styles.btn,
                      isCancel && styles.btnCancel,
                      isDestructive && styles.btnDestructive,
                    ]}
                    onPress={() => {
                      closeDialog();
                      if (typeof btn.onPress === 'function') btn.onPress();
                    }}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.btnText,
                        isCancel && styles.btnCancelText,
                        isDestructive && styles.btnDestructiveText,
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
  toastWrapper: {
    position: 'absolute',
    top: 16,
    left: 20,
    right: 20,
    alignItems: 'center',
    zIndex: 9999,
  },
  toastBox: {
    backgroundColor: THEME.colors.ink,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 14,
  },
  toastBoxError: {
    backgroundColor: THEME.colors.danger,
  },
  toastText: {
    fontFamily: THEME.font,
    color: '#FFFFFF',
    fontSize: rf(14.5),
    fontWeight: '600',
    textAlign: 'center',
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 37, 51, 0.52)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.xl,
    padding: 22,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  title: {
    fontFamily: THEME.font,
    fontSize: rf(20),
    fontWeight: '700',
    color: THEME.colors.ink,
    marginBottom: 8,
    letterSpacing: -0.3,
  },
  message: {
    fontFamily: THEME.font,
    fontSize: rf(15.5),
    color: THEME.colors.inkMuted,
    lineHeight: rlh(22),
    marginBottom: 20,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  btn: {
    minHeight: 46,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 12,
    backgroundColor: THEME.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnCancel: {
    backgroundColor: THEME.colors.canvasAlt,
  },
  btnDestructive: {
    backgroundColor: THEME.colors.danger,
  },
  btnText: {
    fontFamily: THEME.font,
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: rf(15.5),
  },
  btnCancelText: {
    color: THEME.colors.inkSecondary,
  },
  btnDestructiveText: {
    color: '#FFFFFF',
  },
});
