import React, { useState, useContext, useEffect } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Text,
  Modal,
  TextInput,
  ActivityIndicator,
  SafeAreaView,
} from 'react-native';
import { useNavigation } from '../navigation/Navigator';
import { AuthContext } from '../context/AuthContext';
import { FeedbackContext } from '../context/FeedbackContext';
import { updateUserProfile } from '../api/client';
import { validateCameroonPhone, detectProvider } from '../services/pawapay';
import ScaleButton from '../components/ScaleButton';
import AppIcon from '../components/AppIcon';

const COLORS = {
  primary: '#00B14F',
  dark: '#0A2533',
  background: '#F5F7FA',
  white: '#FFFFFF',
  gray: '#9CA3AF',
  mtn: '#FFCC00',
  orange: '#FF7900',
  red: '#FF4D4D',
};

export default function PaymentMethodsScreen() {
  const navigation = useNavigation();
  const { user, setUser } = useContext(AuthContext);
  const feedback = useContext(FeedbackContext);

  const [methods, setMethods] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);

  const [provider, setProvider] = useState('MTN');
  const [phone, setPhone] = useState('');
  const [label, setLabel] = useState('');

  useEffect(() => {
    if (user?.payment_methods) {
      setMethods(user.payment_methods);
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

  const handlePhoneInput = (val) => {
    setPhone(val);
    const detected = detectProvider(val);
    setProvider(detected === 'ORANGE_MONEY_CMR' ? 'ORANGE' : 'MTN');
  };

  const handleAddMethod = () => {
    const check = validateCameroonPhone(phone);
    if (!check.valid) {
      feedback?.showAlert?.('Invalid Number', check.error);
      return;
    }
    const newMethod = {
      id: `pm-${Date.now()}`,
      label: label.trim() || (provider === 'MTN' ? 'MTN Mobile Money' : 'Orange Money'),
      provider,
      phone: phone.trim(),
      is_default: methods.length === 0,
    };
    syncWithCloud([...methods, newMethod]);
    setPhone('');
    setLabel('');
    setModalVisible(false);
    feedback?.showToast?.('Payment number saved');
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <AppIcon name="arrow-left" size={20} color={COLORS.dark} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Mobile Money</Text>
        <View style={{ width: 38 }} />
      </View>

      {loading && <ActivityIndicator size="small" color={COLORS.primary} style={{ marginTop: 10 }} />}

      <FlatList
        data={methods}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={{ padding: 20, paddingBottom: 100 }}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <AppIcon name="wallet" size={60} color={COLORS.gray} />
            <Text style={styles.emptyTitle}>No saved payment numbers</Text>
            <Text style={styles.emptySub}>
              Save your MTN MoMo or Orange Money number for instant checkout.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View
              style={[
                styles.badgeBox,
                { backgroundColor: item.provider === 'MTN' ? COLORS.mtn : COLORS.orange },
              ]}
            >
              <Text
                style={[
                  styles.badgeText,
                  { color: item.provider === 'MTN' ? '#000000' : '#FFFFFF' },
                ]}
              >
                {item.provider === 'MTN' ? 'MTN' : 'OM'}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>{item.label}</Text>
              <Text style={styles.phone}>{item.phone}</Text>
            </View>
            <TouchableOpacity
              onPress={() => syncWithCloud(methods.filter((m) => m.id !== item.id))}
              style={{ padding: 6 }}
            >
              <AppIcon name="delete-outline" size={20} color={COLORS.red} />
            </TouchableOpacity>
          </View>
        )}
      />

      <View style={styles.bottomBar}>
        <ScaleButton style={styles.addBtn} onPress={() => setModalVisible(true)}>
          <AppIcon name="plus" size={20} color="#FFFFFF" />
          <Text style={styles.addBtnText}>Add Mobile Money Number</Text>
        </ScaleButton>
      </View>

      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Add Mobile Money</Text>
            <View style={styles.providerRow}>
              <TouchableOpacity
                style={[styles.providerChip, provider === 'MTN' && { backgroundColor: COLORS.mtn }]}
                onPress={() => setProvider('MTN')}
              >
                <Text style={styles.providerText}>MTN MoMo</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.providerChip,
                  provider === 'ORANGE' && { backgroundColor: COLORS.orange },
                ]}
                onPress={() => setProvider('ORANGE')}
              >
                <Text style={[styles.providerText, provider === 'ORANGE' && { color: '#FFFFFF' }]}>
                  Orange Money
                </Text>
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.input}
              placeholder="9-digit Cameroon number (e.g. 670 12 34 56)"
              value={phone}
              onChangeText={handlePhoneInput}
              keyboardType="phone-pad"
            />
            <TextInput
              style={styles.input}
              placeholder="Label (Optional, e.g. Personal MoMo)"
              value={label}
              onChangeText={setLabel}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleAddMethod}>
                <Text style={styles.saveBtnText}>Save Number</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 19, fontWeight: '900', color: COLORS.dark },
  emptyBox: { alignItems: 'center', paddingTop: 80, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: COLORS.dark, marginTop: 12 },
  emptySub: { fontSize: 13, color: COLORS.gray, marginTop: 6, textAlign: 'center' },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
  },
  badgeBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  badgeText: { fontSize: 12, fontWeight: '900' },
  label: { fontSize: 15, fontWeight: '800', color: COLORS.dark, marginBottom: 2 },
  phone: { fontSize: 14, color: '#64748B', fontWeight: '600' },
  bottomBar: { position: 'absolute', bottom: 24, left: 20, right: 20 },
  addBtn: {
    backgroundColor: COLORS.primary,
    height: 54,
    borderRadius: 27,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  addBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: { width: '100%', maxWidth: 360, backgroundColor: '#FFFFFF', borderRadius: 22, padding: 22 },
  modalTitle: { fontSize: 18, fontWeight: '900', color: COLORS.dark, marginBottom: 14 },
  providerRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  providerChip: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  providerText: { fontWeight: '800', fontSize: 13, color: COLORS.dark },
  input: {
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
    fontSize: 14,
  },
  modalActions: { flexDirection: 'row', gap: 10 },
  cancelBtn: { flex: 1, backgroundColor: '#F1F5F9', paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  cancelBtnText: { fontWeight: '700', color: '#475569' },
  saveBtn: { flex: 1, backgroundColor: COLORS.primary, paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  saveBtnText: { fontWeight: '800', color: '#FFFFFF' },
});
