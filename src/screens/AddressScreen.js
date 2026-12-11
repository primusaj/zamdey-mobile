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
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '../navigation/Navigator';
import { AuthContext } from '../context/AuthContext';
import { FeedbackContext } from '../context/FeedbackContext';
import { updateUserProfile } from '../api/client';
import ScaleButton from '../components/ScaleButton';
import AppIcon from '../components/AppIcon';

const COLORS = {
  primary: '#00B14F',
  dark: '#0A2533',
  background: '#F5F7FA',
  white: '#FFFFFF',
  gray: '#9CA3AF',
  red: '#FF4D4D',
};

export default function AddressScreen() {
  const navigation = useNavigation();
  const { user, setUser } = useContext(AuthContext);
  const feedback = useContext(FeedbackContext);

  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newAddress, setNewAddress] = useState('');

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
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <AppIcon name="arrow-left" size={20} color={COLORS.dark} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Delivery Addresses</Text>
        <View style={{ width: 38 }} />
      </View>

      {loading && <ActivityIndicator size="small" color={COLORS.primary} style={{ marginTop: 10 }} />}

      <FlatList
        data={addresses}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={{ padding: 20, paddingBottom: 100 }}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <AppIcon name="map-marker-off" size={60} color={COLORS.gray} />
            <Text style={styles.emptyTitle}>No saved addresses</Text>
            <Text style={styles.emptySub}>Add your home or office for one-tap checkout.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.card} onPress={() => handleUseAddress(item)}>
            <View style={styles.iconBox}>
              <AppIcon name={item.icon || 'map-marker'} size={22} color={COLORS.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>{item.label}</Text>
              <Text style={styles.address}>{item.address}</Text>
            </View>
            <TouchableOpacity
              onPress={() => syncWithCloud(addresses.filter((a) => a.id !== item.id))}
              style={{ padding: 6 }}
            >
              <AppIcon name="delete-outline" size={20} color={COLORS.red} />
            </TouchableOpacity>
          </TouchableOpacity>
        )}
      />

      <View style={styles.bottomBar}>
        <ScaleButton style={styles.addBtn} onPress={() => setModalVisible(true)}>
          <AppIcon name="plus" size={20} color="#FFFFFF" />
          <Text style={styles.addBtnText}>Add New Address</Text>
        </ScaleButton>
      </View>

      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>New Delivery Address</Text>
            <TextInput
              style={styles.input}
              placeholder="Label (e.g. Home, Hostel, Office)"
              value={newLabel}
              onChangeText={setNewLabel}
            />
            <TextInput
              style={[styles.input, { height: 74 }]}
              placeholder="Street / Landmark (e.g. Mile 4 Nkwen, Blue Gate)"
              value={newAddress}
              onChangeText={setNewAddress}
              multiline
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleAddAddress}>
                <Text style={styles.saveBtnText}>Save Address</Text>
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
  emptyBox: { alignItems: 'center', paddingTop: 80 },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: COLORS.dark, marginTop: 12 },
  emptySub: { fontSize: 13, color: COLORS.gray, marginTop: 6 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#E8F5E9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  label: { fontSize: 16, fontWeight: '800', color: COLORS.dark, marginBottom: 3 },
  address: { fontSize: 13, color: '#64748B' },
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
  addBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: { width: '100%', maxWidth: 360, backgroundColor: '#FFFFFF', borderRadius: 22, padding: 22 },
  modalTitle: { fontSize: 18, fontWeight: '900', color: COLORS.dark, marginBottom: 14 },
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
