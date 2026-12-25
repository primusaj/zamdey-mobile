import React, { useState, useContext, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Text,
  Modal,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '../navigation/Navigator';
import { AuthContext } from '../context/AuthContext';
import { FeedbackContext } from '../context/FeedbackContext';
import { updateUserProfile } from '../api/client';
import { validateCameroonPhone } from '../services/pawapay';
import { THEME, TABULAR_NUMS, CARD_SHADOW, ELEVATED_SHADOW, rf, rlh, IS_NATIVE_MOBILE } from '../constants/theme';
import ScreenHeader from '../components/ScreenHeader';
import ScaleButton from '../components/ScaleButton';
import AppIcon from '../components/AppIcon';
import { KeyboardSafeModal, dismissKeyboard } from '../components/KeyboardUX';

export default function PaymentMethodsScreen() {
  const navigation = useNavigation();
  const { user, setUser } = useContext(AuthContext);
  const feedback = useContext(FeedbackContext);

  const [methods, setMethods] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);

  const [phone, setPhone] = useState('');
  const [label, setLabel] = useState('');
  const [focusedField, setFocusedField] = useState(null);
  const labelInputRef = useRef(null);

  useEffect(() => {
    if (user?.payment_methods) {
      setMethods(
        user.payment_methods.filter(
          (m) => String(m?.provider || 'MTN').toUpperCase() !== 'ORANGE',
        ),
      );
    }
  }, [user]);

  const syncWithCloud = async (updatedList) => {
    if (!user) {
      setMethods(updatedList);
      return;
    }
    setLoading(true);
    try {
      const response = await updateUserProfile(user.id, { payment_methods: updatedList });
      const updatedUser = response.user || { ...user, payment_methods: updatedList };
      await setUser(updatedUser);
      setMethods(updatedList);
    } catch {
      feedback?.showAlert?.('Error', 'Could not save payment method.');
    } finally {
      setLoading(false);
    }
  };

  const handleAddMethod = () => {
    const check = validateCameroonPhone(phone);
    if (!check.valid) {
      feedback?.showAlert?.('Invalid Number', check.error);
      return;
    }
    const newMethod = {
      id: `pm-${Date.now()}`,
      label: label.trim() || 'MTN Mobile Money',
      provider: 'MTN',
      phone: phone.trim(),
      is_default: methods.length === 0,
    };
    syncWithCloud([...methods, newMethod]);
    setPhone('');
    setLabel('');
    setModalVisible(false);
    feedback?.showToast?.('MTN MoMo number saved');
  };

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <ScreenHeader title="Mobile Money" onBack={() => navigation.goBack()} />

      {loading && <ActivityIndicator size="small" color={THEME.colors.primary} style={{ marginTop: 12 }} />}

      <FlatList
        data={methods}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <View style={styles.emptyIconFrame}>
              <AppIcon name="wallet" size={32} color={THEME.colors.inkMuted} />
            </View>
            <Text style={styles.emptyTitle}>No saved MTN MoMo numbers</Text>
            <Text style={styles.emptySub}>
              Save your 9-digit MTN Mobile Money number for faster checkout.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.badgeBox}>
              <Text style={styles.badgeText}>MTN</Text>
            </View>
            <View style={styles.cardCopy}>
              <Text style={styles.label}>{item.label}</Text>
              <Text style={styles.phone}>{item.phone}</Text>
            </View>
            <TouchableOpacity
              onPress={() => syncWithCloud(methods.filter((m) => m.id !== item.id))}
              style={styles.deleteBtn}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${item.label}`}
            >
              <AppIcon name="delete-outline" size={19} color={THEME.colors.danger} />
            </TouchableOpacity>
          </View>
        )}
      />

      <View style={styles.bottomBar}>
        <ScaleButton style={styles.addBtn} onPress={() => setModalVisible(true)}>
          <AppIcon name="plus" size={19} color={THEME.colors.white} />
          <Text style={styles.addBtnText}>Add MTN MoMo Number</Text>
        </ScaleButton>
      </View>

      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardSafeModal>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Add MTN MoMo Number</Text>

            <View style={styles.providerRow}>
              <View style={styles.providerBadge}>
                <Text style={styles.providerBadgeText}>MTN</Text>
              </View>
              <Text style={styles.providerTitle}>MTN Mobile Money (Cameroon)</Text>
            </View>

            <Text style={styles.modalLabel}>Phone Number</Text>
            <View
              style={[
                styles.phoneShell,
                focusedField === 'phone' && styles.inputFocused,
              ]}
            >
              <View style={styles.prefixTag}>
                <Text style={styles.prefixText}>+237</Text>
              </View>
              <TextInput
                style={styles.phoneInput}
                placeholder="670 12 34 56"
                placeholderTextColor={THEME.colors.inkSubtle}
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                returnKeyType="next"
                blurOnSubmit={false}
                onFocus={() => setFocusedField('phone')}
                onBlur={() => setFocusedField(null)}
                onSubmitEditing={() => labelInputRef.current?.focus()}
              />
            </View>

            <Text style={styles.modalLabel}>Label (Optional)</Text>
            <TextInput
              ref={labelInputRef}
              style={[styles.input, focusedField === 'label' && styles.inputFocused]}
              placeholder="e.g. Personal MoMo"
              placeholderTextColor={THEME.colors.inkSubtle}
              value={label}
              onChangeText={setLabel}
              returnKeyType="done"
              onFocus={() => setFocusedField('label')}
              onBlur={() => setFocusedField(null)}
              onSubmitEditing={() => {
                dismissKeyboard();
                handleAddMethod();
              }}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => {
                  dismissKeyboard();
                  setModalVisible(false);
                }}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.saveBtn}
                onPress={() => {
                  dismissKeyboard();
                  handleAddMethod();
                }}
              >
                <Text style={styles.saveBtnText}>Save Number</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardSafeModal>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.colors.canvas },
  listContent: { padding: 16, paddingBottom: 110 },
  emptyBox: { alignItems: 'center', paddingTop: 72, paddingHorizontal: 24 },
  emptyIconFrame: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...CARD_SHADOW,
  },
  emptyTitle: {
    fontFamily: THEME.font,
    fontSize: rf(19),
    fontWeight: '800',
    color: THEME.colors.ink,
    marginTop: 16,
  },
  emptySub: {
    fontFamily: THEME.font,
    fontSize: rf(15),
    color: THEME.colors.inkMuted,
    marginTop: 6,
    textAlign: 'center',
    lineHeight: rlh(22),
    maxWidth: 310,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.surface,
    padding: 15,
    borderRadius: THEME.radius.lg,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...CARD_SHADOW,
  },
  badgeBox: {
    width: IS_NATIVE_MOBILE ? 50 : 46,
    height: IS_NATIVE_MOBILE ? 50 : 46,
    borderRadius: 12,
    backgroundColor: THEME.colors.mtnYellow,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  badgeText: {
    fontFamily: THEME.font,
    fontSize: rf(13),
    fontWeight: '800',
    color: THEME.colors.ink,
  },
  cardCopy: { flex: 1, minWidth: 0, paddingRight: 8 },
  label: {
    fontFamily: THEME.font,
    fontSize: rf(16.5),
    fontWeight: '700',
    color: THEME.colors.ink,
    marginBottom: 2,
  },
  phone: {
    fontFamily: THEME.font,
    fontSize: rf(15),
    color: THEME.colors.inkMuted,
    fontWeight: '600',
    ...TABULAR_NUMS,
  },
  deleteBtn: {
    width: THEME.hitTarget,
    height: THEME.hitTarget,
    borderRadius: THEME.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: THEME.colors.surface,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.hairline,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  addBtn: {
    backgroundColor: THEME.colors.primary,
    height: IS_NATIVE_MOBILE ? 58 : 54,
    borderRadius: THEME.radius.md,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  addBtnText: {
    fontFamily: THEME.font,
    color: THEME.colors.white,
    fontSize: rf(16.5),
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 37, 51, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.xl,
    padding: 22,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...ELEVATED_SHADOW,
  },
  modalTitle: {
    fontFamily: THEME.font,
    fontSize: rf(20),
    fontWeight: '800',
    color: THEME.colors.ink,
    marginBottom: 14,
  },
  providerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: THEME.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    padding: 10,
    borderRadius: THEME.radius.md,
    marginBottom: 14,
  },
  providerBadge: {
    backgroundColor: THEME.colors.mtnYellow,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  providerBadgeText: {
    fontFamily: THEME.font,
    fontWeight: '800',
    fontSize: rf(12.5),
    color: THEME.colors.ink,
  },
  providerTitle: {
    fontFamily: THEME.font,
    flex: 1,
    minWidth: 0,
    fontWeight: '700',
    fontSize: rf(15),
    color: THEME.colors.ink,
  },
  modalLabel: {
    fontFamily: THEME.font,
    fontSize: rf(13.5),
    fontWeight: '700',
    color: THEME.colors.inkSecondary,
    marginBottom: 6,
  },
  phoneShell: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: THEME.radius.md,
    paddingHorizontal: 14,
    height: IS_NATIVE_MOBILE ? 54 : 50,
    marginBottom: 12,
    gap: 10,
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
  phoneInput: {
    fontFamily: THEME.font,
    flex: 1,
    fontSize: rf(16),
    fontWeight: '600',
    color: THEME.colors.ink,
    ...TABULAR_NUMS,
  },
  input: {
    fontFamily: THEME.font,
    backgroundColor: THEME.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: THEME.radius.md,
    paddingHorizontal: 14,
    height: IS_NATIVE_MOBILE ? 54 : 50,
    marginBottom: 14,
    fontSize: rf(16),
    fontWeight: '600',
    color: THEME.colors.ink,
  },
  inputFocused: {
    backgroundColor: THEME.colors.surface,
    borderColor: THEME.colors.primary,
    borderWidth: 1.5,
  },
  modalActions: { flexDirection: 'row', gap: 10 },
  cancelBtn: {
    flex: 1,
    height: IS_NATIVE_MOBILE ? 50 : 46,
    backgroundColor: THEME.colors.canvasAlt,
    borderRadius: THEME.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontFamily: THEME.font,
    fontWeight: '700',
    color: THEME.colors.inkSecondary,
    fontSize: rf(15.5),
  },
  saveBtn: {
    flex: 1,
    height: IS_NATIVE_MOBILE ? 50 : 46,
    backgroundColor: THEME.colors.primary,
    borderRadius: THEME.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontFamily: THEME.font,
    fontWeight: '700',
    color: THEME.colors.white,
    fontSize: rf(15.5),
  },
});
