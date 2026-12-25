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
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '../navigation/Navigator';
import { AuthContext } from '../context/AuthContext';
import { FeedbackContext } from '../context/FeedbackContext';
import { updateUserProfile } from '../api/client';
import { THEME, CARD_SHADOW, ELEVATED_SHADOW, rf, rlh, IS_NATIVE_MOBILE } from '../constants/theme';
import ScreenHeader from '../components/ScreenHeader';
import ScaleButton from '../components/ScaleButton';
import AppIcon from '../components/AppIcon';
import { KeyboardSafeModal, dismissKeyboard } from '../components/KeyboardUX';

export default function AddressScreen() {
  const navigation = useNavigation();
  const { user, setUser } = useContext(AuthContext);
  const feedback = useContext(FeedbackContext);

  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [focusedField, setFocusedField] = useState(null);
  const addressInputRef = useRef(null);

  useEffect(() => {
    if (Array.isArray(user?.addresses)) {
      setAddresses(user.addresses);
    } else {
      setAddresses([]);
    }
  }, [user]);

  const syncWithCloud = async (updatedList) => {
    if (!user) {
      setAddresses(updatedList);
      return;
    }
    setLoading(true);
    try {
      const response = await updateUserProfile(user.id, { addresses: updatedList });
      const updatedUser = response.user || { ...user, addresses: updatedList };
      await setUser(updatedUser);
      setAddresses(updatedList);
    } catch {
      feedback?.showAlert?.('Error', 'Could not save address changes.');
    } finally {
      setLoading(false);
    }
  };

  const handleAddAddress = () => {
    if (!newLabel.trim() || !newAddress.trim()) {
      feedback?.showAlert?.('Required', 'Please fill in both label and street address.');
      return;
    }
    const item = {
      id: `addr-${Date.now()}`,
      label: newLabel.trim(),
      address: newAddress.trim(),
      icon: 'map-marker',
    };
    syncWithCloud([...addresses, item]);
    setNewLabel('');
    setNewAddress('');
    setModalVisible(false);
    feedback?.showToast?.('Address saved');
  };

  const handleUseAddress = async (item) => {
    const existingRaw = await AsyncStorage.getItem('userLocation');
    const existing = existingRaw ? JSON.parse(existingRaw) : {};
    if (existing.zone_id) {
      await AsyncStorage.setItem(
        'userLocation',
        JSON.stringify({ ...existing, address: item.address }),
      );
      feedback?.showToast?.(`Delivering to ${item.address}`);
      navigation.goBack();
    } else {
      navigation.navigate('LocationPermission');
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <ScreenHeader title="Delivery Addresses" onBack={() => navigation.goBack()} />

      {loading && <ActivityIndicator size="small" color={THEME.colors.primary} style={{ marginTop: 12 }} />}

      <FlatList
        data={addresses}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <View style={styles.emptyIconFrame}>
              <AppIcon name="map-marker-off" size={32} color={THEME.colors.inkMuted} />
            </View>
            <Text style={styles.emptyTitle}>No saved addresses</Text>
            <Text style={styles.emptySub}>
              Save your home, hostel, or office landmark for one-tap checkout.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.card}
            onPress={() => handleUseAddress(item)}
            activeOpacity={0.8}
          >
            <View style={styles.iconBox}>
              <AppIcon name={item.icon || 'map-marker'} size={20} color={THEME.colors.primaryDark} />
            </View>
            <View style={styles.cardCopy}>
              <Text style={styles.label}>{item.label}</Text>
              <Text style={styles.address}>{item.address}</Text>
            </View>
            <TouchableOpacity
              onPress={() => syncWithCloud(addresses.filter((a) => a.id !== item.id))}
              style={styles.deleteBtn}
              accessibilityRole="button"
              accessibilityLabel={`Delete ${item.label}`}
            >
              <AppIcon name="delete-outline" size={19} color={THEME.colors.danger} />
            </TouchableOpacity>
          </TouchableOpacity>
        )}
      />

      <View style={styles.bottomBar}>
        <ScaleButton style={styles.addBtn} onPress={() => setModalVisible(true)}>
          <AppIcon name="plus" size={19} color={THEME.colors.white} />
          <Text style={styles.addBtnText}>Add New Address</Text>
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
            <Text style={styles.modalTitle}>New Delivery Address</Text>
            <Text style={styles.modalLabel}>Label</Text>
            <TextInput
              style={[styles.input, focusedField === 'label' && styles.inputFocused]}
              placeholder="e.g. Home, Hostel, Office"
              placeholderTextColor={THEME.colors.inkSubtle}
              value={newLabel}
              onChangeText={setNewLabel}
              returnKeyType="next"
              blurOnSubmit={false}
              onFocus={() => setFocusedField('label')}
              onBlur={() => setFocusedField(null)}
              onSubmitEditing={() => addressInputRef.current?.focus()}
            />
            <Text style={styles.modalLabel}>Street / Landmark</Text>
            <TextInput
              ref={addressInputRef}
              style={[
                styles.input,
                styles.textArea,
                focusedField === 'address' && styles.inputFocused,
              ]}
              placeholder="e.g. Mile 4 Nkwen, Blue Gate"
              placeholderTextColor={THEME.colors.inkSubtle}
              value={newAddress}
              onChangeText={setNewAddress}
              multiline
              textAlignVertical="top"
              onFocus={() => setFocusedField('address')}
              onBlur={() => setFocusedField(null)}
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
                  handleAddAddress();
                }}
              >
                <Text style={styles.saveBtnText}>Save Address</Text>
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
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: THEME.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  cardCopy: { flex: 1, minWidth: 0, paddingRight: 8 },
  label: {
    fontFamily: THEME.font,
    fontSize: rf(16.5),
    fontWeight: '700',
    color: THEME.colors.ink,
    marginBottom: 2,
  },
  address: {
    fontFamily: THEME.font,
    fontSize: rf(14.5),
    color: THEME.colors.inkMuted,
    lineHeight: rlh(20),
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
  modalLabel: {
    fontFamily: THEME.font,
    fontSize: rf(13.5),
    fontWeight: '700',
    color: THEME.colors.inkSecondary,
    marginBottom: 6,
  },
  input: {
    fontFamily: THEME.font,
    backgroundColor: THEME.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: THEME.radius.md,
    paddingHorizontal: 14,
    height: IS_NATIVE_MOBILE ? 54 : 50,
    marginBottom: 12,
    fontSize: rf(16),
    fontWeight: '600',
    color: THEME.colors.ink,
  },
  inputFocused: {
    backgroundColor: THEME.colors.surface,
    borderColor: THEME.colors.primary,
    borderWidth: 1.5,
  },
  textArea: {
    height: IS_NATIVE_MOBILE ? 94 : 88,
    paddingTop: 12,
    paddingBottom: 12,
  },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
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
