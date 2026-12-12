import React, { useContext, useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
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
import { CartContext } from '../context/CartContext';
import { FavoritesContext } from '../context/FavoritesContext';
import { FeedbackContext } from '../context/FeedbackContext';
import { updateUserProfile } from '../api/client';
import ScaleButton from '../components/ScaleButton';
import AppIcon from '../components/AppIcon';
import ZamdeyLogo from '../components/ZamdeyLogo';

const COLORS = {
  primary: '#00B14F',
  dark: '#0A2533',
  background: '#F8F9FA',
  white: '#FFFFFF',
  gray: '#9CA3AF',
  red: '#FF4D4D',
};

const MenuOption = ({ icon, title, onPress, color = COLORS.dark, isLast }) => (
  <TouchableOpacity style={[styles.menuOption, isLast && { borderBottomWidth: 0 }]} onPress={onPress}>
    <View style={[styles.menuIconBox, { backgroundColor: `${color}15` }]}>
      <AppIcon name={icon} size={20} color={color} />
    </View>
    <Text style={styles.menuTitle}>{title}</Text>
    <AppIcon name="chevron-right" size={18} color={COLORS.gray} />
  </TouchableOpacity>
);

export default function ProfileScreen() {
  const navigation = useNavigation();
  const { user, logout, deleteAccount, setUser } = useContext(AuthContext);
  const { clearCart, clearActiveOrder } = useContext(CartContext);
  const { clearFavorites } = useContext(FavoritesContext);
  const feedback = useContext(FeedbackContext);

  const [editModalVisible, setEditModalVisible] = useState(false);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);

  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (user) {
      setEditName(user.name || user.full_name || '');
      setEditEmail(user.email || '');
      setEditPhone(user.phone || '');
    }
  }, [user]);

  const handleSaveProfile = async () => {
    if (!editName.trim() || !editEmail.trim()) {
      feedback?.showAlert?.('Error', 'Name and email are required.');
      return;
    }
    setSaving(true);
    try {
      const response = await updateUserProfile(user.id, {
        name: editName.trim(),
        full_name: editName.trim(),
        email: editEmail.trim(),
        phone: editPhone.trim(),
      });
      const updatedUser = response.user || {
        ...user,
        name: editName.trim(),
        full_name: editName.trim(),
        email: editEmail.trim(),
        phone: editPhone.trim(),
      };
      await setUser(updatedUser);
      setEditModalVisible(false);
      feedback?.showToast?.('Profile updated!');
    } catch (error) {
      feedback?.showAlert?.('Update Error', error.message || 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDeleteAccount = async () => {
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') {
      feedback?.showAlert?.('Verification Required', 'Please type DELETE to confirm.');
      return;
    }
    setDeleting(true);
    try {
      await deleteAccount();
      await clearCart();
      await clearActiveOrder();
      await clearFavorites();
      setDeleteModalVisible(false);
      feedback?.showToast?.('Account and user data permanently deleted');
    } catch (error) {
      feedback?.showAlert?.('Deletion Failed', error.message || 'Could not delete account.');
    } finally {
      setDeleting(false);
    }
  };

  const handleLogout = async () => {
    await clearActiveOrder();
    await clearFavorites();
    await logout();
    feedback?.showToast?.('Logged out');
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.guestContainer}>
          <View style={styles.guestLogoFrame}>
            <ZamdeyLogo variant="full-light" width={88} />
          </View>
          <Text style={styles.guestTitle}>Join Zamdey Food</Text>
          <Text style={styles.guestSub}>
            Sign in to save your addresses, view order history, and manage Mobile Money numbers.
          </Text>
          <ScaleButton
            style={styles.loginBtn}
            onPress={async () => {
              await AsyncStorage.setItem(
                'post_login_redirect',
                JSON.stringify({ screen: 'MainTabs', params: { screen: 'Profile' } }),
              );
              navigation.navigate('Auth');
            }}
          >
            <Text style={styles.loginBtnText}>Sign In / Create Account</Text>
          </ScaleButton>

          <TouchableOpacity
            style={styles.guestTrackBtn}
            onPress={() => navigation.navigate('OrderHistory')}
          >
            <AppIcon name="moped" size={17} color={COLORS.dark} />
            <Text style={styles.guestTrackText}>Track My Orders</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.guestSupportBtn}
            onPress={() => navigation.navigate('Support')}
          >
            <Text style={styles.guestSupportText}>Need Help? Contact Support</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
        <View style={styles.headerCard}>
          <View style={styles.avatarContainer}>
            <Text style={styles.avatarText}>
              {user.name ? user.name.charAt(0).toUpperCase() : 'Z'}
            </Text>
          </View>
          <View style={styles.userInfo}>
            <Text style={styles.userName}>{user.name || user.full_name}</Text>
            <Text style={styles.userEmail}>{user.email}</Text>
            {user.phone ? <Text style={styles.userPhone}>{user.phone}</Text> : null}
          </View>
          <TouchableOpacity style={styles.editIconBtn} onPress={() => setEditModalVisible(true)}>
            <AppIcon name="pencil-outline" size={19} color={COLORS.dark} />
          </TouchableOpacity>
        </View>

        <View style={styles.sectionBox}>
          <Text style={styles.sectionHeader}>My Account</Text>
          <View style={styles.menuCard}>
            <MenuOption
              icon="receipt"
              title="Order History"
              onPress={() => navigation.navigate('OrderHistory')}
              color="#3B82F6"
            />
            <MenuOption
              icon="map-marker-outline"
              title="Delivery Addresses"
              onPress={() => navigation.navigate('Address')}
              color="#EF4444"
            />
            <MenuOption
              icon="credit-card-outline"
              title="Mobile Money & Payment"
              onPress={() => navigation.navigate('PaymentMethods')}
              color="#F59E0B"
            />
            <MenuOption
              icon="account-outline"
              title="Edit Personal Info"
              onPress={() => setEditModalVisible(true)}
              color="#10B981"
              isLast
            />
          </View>
        </View>

        <View style={styles.sectionBox}>
          <Text style={styles.sectionHeader}>Support & Preferences</Text>
          <View style={styles.menuCard}>
            <MenuOption
              icon="bell-ring-outline"
              title="Notifications"
              onPress={() => navigation.navigate('Notifications')}
              color="#8B5CF6"
            />
            <MenuOption
              icon="headset"
              title="Help & Support"
              onPress={() => navigation.navigate('Support')}
              color="#14B8A6"
              isLast
            />
          </View>
        </View>

        <View style={styles.sectionBox}>
          <TouchableOpacity
            style={styles.logoutBtn}
            onPress={() =>
              feedback?.showAlert?.('Log Out', 'Are you sure you want to log out?', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Log Out', style: 'destructive', onPress: handleLogout },
              ])
            }
          >
            <AppIcon name="logout" size={19} color={COLORS.dark} />
            <Text style={styles.logoutText}>Log Out</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.deleteAccountBtn}
            onPress={() => {
              setDeleteConfirmText('');
              setDeleteModalVisible(true);
            }}
          >
            <AppIcon name="delete-outline" size={18} color={COLORS.red} />
            <Text style={styles.deleteAccountText}>Delete My Account</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <Modal visible={editModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Edit Profile</Text>
            <TextInput
              style={styles.input}
              placeholder="Full Name"
              value={editName}
              onChangeText={setEditName}
            />
            <TextInput
              style={styles.input}
              placeholder="Email Address"
              value={editEmail}
              onChangeText={setEditEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <TextInput
              style={styles.input}
              placeholder="Phone Number (e.g. 670 12 34 56)"
              value={editPhone}
              onChangeText={setEditPhone}
              keyboardType="phone-pad"
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setEditModalVisible(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSaveProfile} disabled={saving}>
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.saveBtnText}>Save</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={deleteModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Delete Account?</Text>
            <Text style={styles.deleteSub}>
              Type DELETE below to permanently remove your account, saved addresses, payment numbers, and order history.
            </Text>
            <TextInput
              style={[styles.input, { textAlign: 'center', fontWeight: '800' }]}
              placeholder="Type DELETE"
              value={deleteConfirmText}
              onChangeText={setDeleteConfirmText}
              autoCapitalize="characters"
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setDeleteModalVisible(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, { backgroundColor: COLORS.red }]}
                onPress={handleConfirmDeleteAccount}
                disabled={deleting}
              >
                {deleting ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.saveBtnText}>Delete</Text>
                )}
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
  guestContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  guestLogoFrame: {
    width: 124,
    height: 124,
    borderRadius: 34,
    backgroundColor: COLORS.dark,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(0, 209, 79, 0.32)',
  },
  guestTitle: { fontSize: 24, fontWeight: '900', color: COLORS.dark, marginTop: 18, marginBottom: 8 },
  guestSub: { fontSize: 14, color: COLORS.gray, textAlign: 'center', lineHeight: 21, marginBottom: 28 },
  loginBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 32,
    paddingVertical: 15,
    borderRadius: 28,
    marginBottom: 12,
  },
  loginBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  guestTrackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 16,
    marginBottom: 12,
  },
  guestTrackText: { color: COLORS.dark, fontWeight: '800', fontSize: 14 },
  guestSupportBtn: { paddingVertical: 8 },
  guestSupportText: { color: '#64748B', fontWeight: '700', fontSize: 13 },
  headerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 20,
    marginHorizontal: 20,
    marginTop: 16,
    borderRadius: 20,
  },
  avatarContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 24, fontWeight: '900', color: '#FFFFFF' },
  userInfo: { flex: 1, marginLeft: 14 },
  userName: { fontSize: 18, fontWeight: '900', color: COLORS.dark },
  userEmail: { fontSize: 13, color: COLORS.gray, marginTop: 2 },
  userPhone: { fontSize: 12, color: COLORS.primary, fontWeight: '700', marginTop: 2 },
  editIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionBox: { marginTop: 20, paddingHorizontal: 20 },
  sectionHeader: { fontSize: 13, fontWeight: '800', color: '#64748B', marginBottom: 8, marginLeft: 4 },
  menuCard: { backgroundColor: '#FFFFFF', borderRadius: 20, paddingHorizontal: 14 },
  menuOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  menuIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  menuTitle: { flex: 1, fontSize: 15, fontWeight: '700', color: COLORS.dark },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 14,
    gap: 8,
    marginBottom: 12,
  },
  logoutText: { fontSize: 15, fontWeight: '800', color: COLORS.dark },
  deleteAccountBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    gap: 6,
  },
  deleteAccountText: { fontSize: 13, fontWeight: '700', color: COLORS.red },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 22,
  },
  modalTitle: { fontSize: 19, fontWeight: '900', color: COLORS.dark, marginBottom: 12 },
  deleteSub: { fontSize: 13, color: '#64748B', marginBottom: 14, lineHeight: 19 },
  input: {
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
    fontSize: 15,
    color: COLORS.dark,
  },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  cancelBtn: { flex: 1, backgroundColor: '#F1F5F9', paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  cancelBtnText: { fontWeight: '700', color: '#475569' },
  saveBtn: { flex: 1, backgroundColor: COLORS.primary, paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  saveBtnText: { fontWeight: '800', color: '#FFFFFF' },
});
