import React, { useContext, useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Text,
  Modal,
  TextInput,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '../navigation/Navigator';
import { AuthContext } from '../context/AuthContext';
import { CartContext } from '../context/CartContext';
import { FavoritesContext } from '../context/FavoritesContext';
import { FeedbackContext } from '../context/FeedbackContext';
import { updateUserProfile } from '../api/client';
import { THEME, TABULAR_NUMS, CARD_SHADOW, ELEVATED_SHADOW, rf, rlh, IS_NATIVE_MOBILE } from '../constants/theme';
import ScaleButton from '../components/ScaleButton';
import AppIcon from '../components/AppIcon';
import ZamdeyLogo from '../components/ZamdeyLogo';
import { KeyboardSafeModal, dismissKeyboard } from '../components/KeyboardUX';

const MenuOption = ({ icon, title, subtitle, onPress, color = THEME.colors.ink, bgColor = THEME.colors.canvas, isLast }) => (
  <TouchableOpacity
    style={[styles.menuOption, isLast && { borderBottomWidth: 0 }]}
    onPress={onPress}
    activeOpacity={0.75}
  >
    <View style={[styles.menuIconBox, { backgroundColor: bgColor }]}>
      <AppIcon name={icon} size={19} color={color} />
    </View>
    <View style={styles.menuCopy}>
      <Text style={styles.menuTitle}>{title}</Text>
      {subtitle ? <Text style={styles.menuSub}>{subtitle}</Text> : null}
    </View>
    <AppIcon name="chevron-right" size={18} color={THEME.colors.inkSubtle} />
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
  const [focusedField, setFocusedField] = useState(null);

  const editEmailRef = useRef(null);
  const editPhoneRef = useRef(null);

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
      feedback?.showToast?.('Profile updated');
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
      <SafeAreaView style={styles.container} edges={[]}>
        <View style={styles.guestContainer}>
          <View style={styles.guestLogoFrame}>
            <ZamdeyLogo variant="full-light" width={82} />
          </View>
          <Text style={styles.guestTitle}>Join Zamdey Food</Text>
          <Text style={styles.guestSub}>
            Sign in to save your delivery addresses, view order history, and manage Mobile Money numbers.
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
            <AppIcon name="arrow-right" size={18} color={THEME.colors.white} />
          </ScaleButton>

          <TouchableOpacity
            style={styles.guestTrackBtn}
            onPress={() => navigation.navigate('OrderHistory')}
            activeOpacity={0.8}
          >
            <AppIcon name="moped" size={18} color={THEME.colors.ink} />
            <Text style={styles.guestTrackText}>Track My Orders</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.guestSupportBtn}
            onPress={() => navigation.navigate('Support')}
            activeOpacity={0.75}
          >
            <Text style={styles.guestSupportText}>Need Help? Contact Support</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const displayName = user.name || user.full_name || 'Zamdey Member';
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={styles.pageTitleRow}>
          <Text style={styles.pageTitle}>Profile</Text>
        </View>

        <View style={styles.headerCard}>
          <View style={styles.avatarContainer}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>
          <View style={styles.userInfo}>
            <Text style={styles.userName} numberOfLines={1}>
              {displayName}
            </Text>
            <Text style={styles.userEmail} numberOfLines={1}>
              {user.email}
            </Text>
            {user.phone ? <Text style={styles.userPhone}>{user.phone}</Text> : null}
          </View>
          <TouchableOpacity
            style={styles.editIconBtn}
            onPress={() => setEditModalVisible(true)}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Edit profile"
          >
            <AppIcon name="pencil-outline" size={18} color={THEME.colors.ink} />
          </TouchableOpacity>
        </View>

        <View style={styles.sectionBox}>
          <Text style={styles.sectionHeader}>My Account</Text>
          <View style={styles.menuCard}>
            <MenuOption
              icon="receipt"
              title="Order History"
              subtitle="Past deliveries and live tracking"
              onPress={() => navigation.navigate('OrderHistory')}
              color={THEME.colors.info}
              bgColor={THEME.colors.infoSoft}
            />
            <MenuOption
              icon="map-marker-outline"
              title="Delivery Addresses"
              subtitle="Saved landmarks and drop-off points"
              onPress={() => navigation.navigate('Address')}
              color={THEME.colors.primaryDark}
              bgColor={THEME.colors.primarySoft}
            />
            <MenuOption
              icon="credit-card-outline"
              title="Mobile Money & Payment"
              subtitle="Saved MTN MoMo numbers"
              onPress={() => navigation.navigate('PaymentMethods')}
              color={THEME.colors.warning}
              bgColor={THEME.colors.warningSoft}
            />
            <MenuOption
              icon="account-outline"
              title="Edit Personal Info"
              subtitle="Name, email, and contact phone"
              onPress={() => setEditModalVisible(true)}
              color={THEME.colors.ink}
              bgColor={THEME.colors.canvasAlt}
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
              subtitle="Push alerts and order updates"
              onPress={() => navigation.navigate('Notifications')}
              color={THEME.colors.primaryDark}
              bgColor={THEME.colors.primarySoft}
            />
            <MenuOption
              icon="headset"
              title="Help & Support"
              subtitle="Complaints, WhatsApp, and FAQs"
              onPress={() => navigation.navigate('Support')}
              color={THEME.colors.ink}
              bgColor={THEME.colors.canvasAlt}
            />
            <MenuOption
              icon="shield-check"
              title="Privacy Policy"
              subtitle="How Zamdey handles your data"
              onPress={() =>
                Linking.openURL('https://www.zamdey.com/privacy-policy').catch(() =>
                  feedback?.showToast?.('Could not open Privacy Policy.', 'error'),
                )
              }
              color={THEME.colors.primaryDark}
              bgColor={THEME.colors.primarySoft}
            />
            <MenuOption
              icon="info"
              title="Terms of Service"
              subtitle="Zamdey usage terms and conditions"
              onPress={() =>
                Linking.openURL('https://zamdey.com/terms').catch(() =>
                  feedback?.showToast?.('Could not open Terms of Service.', 'error'),
                )
              }
              color={THEME.colors.ink}
              bgColor={THEME.colors.canvasAlt}
              isLast
            />
          </View>
        </View>

        <View style={styles.sectionBox}>
          <TouchableOpacity
            style={styles.logoutBtn}
            activeOpacity={0.8}
            onPress={() =>
              feedback?.showAlert?.('Log Out', 'Are you sure you want to log out?', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Log Out', style: 'destructive', onPress: handleLogout },
              ])
            }
          >
            <AppIcon name="logout" size={18} color={THEME.colors.ink} />
            <Text style={styles.logoutText}>Log Out</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.deleteAccountBtn}
            activeOpacity={0.75}
            onPress={() => {
              setDeleteConfirmText('');
              setDeleteModalVisible(true);
            }}
          >
            <AppIcon name="delete-outline" size={17} color={THEME.colors.danger} />
            <Text style={styles.deleteAccountText}>Delete My Account</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <Modal
        visible={editModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setEditModalVisible(false)}
      >
        <KeyboardSafeModal>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Edit Profile</Text>
            <Text style={styles.modalLabel}>Full Name</Text>
            <TextInput
              style={[styles.input, focusedField === 'editName' && styles.inputFocused]}
              placeholder="Full Name"
              placeholderTextColor={THEME.colors.inkSubtle}
              value={editName}
              onChangeText={setEditName}
              returnKeyType="next"
              blurOnSubmit={false}
              onFocus={() => setFocusedField('editName')}
              onBlur={() => setFocusedField(null)}
              onSubmitEditing={() => editEmailRef.current?.focus()}
            />
            <Text style={styles.modalLabel}>Email Address</Text>
            <TextInput
              ref={editEmailRef}
              style={[styles.input, focusedField === 'editEmail' && styles.inputFocused]}
              placeholder="Email Address"
              placeholderTextColor={THEME.colors.inkSubtle}
              value={editEmail}
              onChangeText={setEditEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              returnKeyType="next"
              blurOnSubmit={false}
              onFocus={() => setFocusedField('editEmail')}
              onBlur={() => setFocusedField(null)}
              onSubmitEditing={() => editPhoneRef.current?.focus()}
            />
            <Text style={styles.modalLabel}>Phone Number</Text>
            <TextInput
              ref={editPhoneRef}
              style={[
                styles.input,
                TABULAR_NUMS,
                focusedField === 'editPhone' && styles.inputFocused,
              ]}
              placeholder="Phone Number (e.g. 670 12 34 56)"
              placeholderTextColor={THEME.colors.inkSubtle}
              value={editPhone}
              onChangeText={setEditPhone}
              keyboardType="phone-pad"
              returnKeyType="done"
              onFocus={() => setFocusedField('editPhone')}
              onBlur={() => setFocusedField(null)}
              onSubmitEditing={dismissKeyboard}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => {
                  dismissKeyboard();
                  setEditModalVisible(false);
                }}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.saveBtn}
                onPress={() => {
                  dismissKeyboard();
                  handleSaveProfile();
                }}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color={THEME.colors.white} size="small" />
                ) : (
                  <Text style={styles.saveBtnText}>Save</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardSafeModal>
      </Modal>

      <Modal
        visible={deleteModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDeleteModalVisible(false)}
      >
        <KeyboardSafeModal>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Delete Account?</Text>
            <Text style={styles.deleteSub}>
              Type DELETE below to permanently remove your account, saved addresses, payment numbers, and order history.
            </Text>
            <TextInput
              style={[
                styles.input,
                styles.deleteConfirmInput,
                focusedField === 'deleteConfirm' && styles.inputFocused,
              ]}
              placeholder="Type DELETE"
              placeholderTextColor={THEME.colors.inkSubtle}
              value={deleteConfirmText}
              onChangeText={setDeleteConfirmText}
              autoCapitalize="characters"
              returnKeyType="done"
              onFocus={() => setFocusedField('deleteConfirm')}
              onBlur={() => setFocusedField(null)}
              onSubmitEditing={dismissKeyboard}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => {
                  dismissKeyboard();
                  setDeleteModalVisible(false);
                }}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, { backgroundColor: THEME.colors.danger }]}
                onPress={() => {
                  dismissKeyboard();
                  handleConfirmDeleteAccount();
                }}
                disabled={deleting}
              >
                {deleting ? (
                  <ActivityIndicator color={THEME.colors.white} size="small" />
                ) : (
                  <Text style={styles.saveBtnText}>Delete</Text>
                )}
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
  scrollContent: { paddingBottom: 110 },
  pageTitleRow: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 10,
  },
  pageTitle: {
    fontFamily: THEME.font,
    fontSize: rf(26),
    fontWeight: '800',
    color: THEME.colors.ink,
    letterSpacing: -0.5,
  },
  guestContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 28,
  },
  guestLogoFrame: {
    width: 112,
    height: 112,
    borderRadius: 28,
    backgroundColor: THEME.colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0, 177, 79, 0.3)',
  },
  guestTitle: {
    fontFamily: THEME.font,
    fontSize: rf(25),
    fontWeight: '800',
    color: THEME.colors.ink,
    marginTop: 20,
    marginBottom: 8,
    letterSpacing: -0.4,
  },
  guestSub: {
    fontFamily: THEME.font,
    fontSize: rf(15.5),
    color: THEME.colors.inkMuted,
    textAlign: 'center',
    lineHeight: rlh(23),
    marginBottom: 28,
    maxWidth: 340,
  },
  loginBtn: {
    width: '100%',
    maxWidth: 340,
    height: IS_NATIVE_MOBILE ? 58 : 54,
    backgroundColor: THEME.colors.primary,
    borderRadius: THEME.radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 12,
  },
  loginBtnText: {
    fontFamily: THEME.font,
    color: THEME.colors.white,
    fontSize: rf(16),
    fontWeight: '700',
  },
  guestTrackBtn: {
    width: '100%',
    maxWidth: 340,
    height: IS_NATIVE_MOBILE ? 54 : 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: THEME.radius.md,
    marginBottom: 12,
    ...CARD_SHADOW,
  },
  guestTrackText: {
    fontFamily: THEME.font,
    color: THEME.colors.ink,
    fontWeight: '700',
    fontSize: rf(15.5),
  },
  guestSupportBtn: {
    minHeight: THEME.hitTarget,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  guestSupportText: {
    fontFamily: THEME.font,
    color: THEME.colors.inkMuted,
    fontWeight: '600',
    fontSize: rf(15),
  },
  headerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.surface,
    padding: 16,
    marginHorizontal: 16,
    marginTop: 4,
    borderRadius: THEME.radius.lg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...CARD_SHADOW,
  },
  avatarContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: THEME.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: THEME.font,
    fontSize: rf(23),
    fontWeight: '800',
    color: THEME.colors.white,
  },
  userInfo: { flex: 1, minWidth: 0, marginLeft: 14, marginRight: 8 },
  userName: {
    fontFamily: THEME.font,
    fontSize: rf(19),
    fontWeight: '800',
    color: THEME.colors.ink,
    letterSpacing: -0.3,
  },
  userEmail: {
    fontFamily: THEME.font,
    fontSize: rf(14.5),
    color: THEME.colors.inkMuted,
    marginTop: 2,
  },
  userPhone: {
    fontFamily: THEME.font,
    fontSize: rf(14),
    color: THEME.colors.primaryDark,
    fontWeight: '700',
    marginTop: 2,
    ...TABULAR_NUMS,
  },
  editIconBtn: {
    width: THEME.hitTarget,
    height: THEME.hitTarget,
    borderRadius: THEME.radius.md,
    backgroundColor: THEME.colors.canvas,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionBox: { marginTop: 20, paddingHorizontal: 16 },
  sectionHeader: {
    fontFamily: THEME.font,
    fontSize: rf(13),
    fontWeight: '700',
    color: THEME.colors.inkMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 8,
    marginLeft: 4,
  },
  menuCard: {
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.lg,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...CARD_SHADOW,
  },
  menuOption: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: IS_NATIVE_MOBILE ? 66 : 62,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.hairline,
  },
  menuIconBox: {
    width: 40,
    height: 40,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  menuCopy: { flex: 1, minWidth: 0, paddingRight: 8 },
  menuTitle: {
    fontFamily: THEME.font,
    fontSize: rf(16),
    fontWeight: '700',
    color: THEME.colors.ink,
  },
  menuSub: {
    fontFamily: THEME.font,
    fontSize: rf(13.5),
    fontWeight: '500',
    color: THEME.colors.inkMuted,
    marginTop: 2,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    height: IS_NATIVE_MOBILE ? 54 : 50,
    gap: 8,
    marginBottom: 10,
    ...CARD_SHADOW,
  },
  logoutText: {
    fontFamily: THEME.font,
    fontSize: rf(16),
    fontWeight: '700',
    color: THEME.colors.ink,
  },
  deleteAccountBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: THEME.hitTarget,
    gap: 6,
  },
  deleteAccountText: {
    fontFamily: THEME.font,
    fontSize: rf(14.5),
    fontWeight: '600',
    color: THEME.colors.danger,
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
  deleteSub: {
    fontFamily: THEME.font,
    fontSize: rf(15),
    color: THEME.colors.inkMuted,
    marginBottom: 14,
    lineHeight: rlh(21),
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
  deleteConfirmInput: {
    textAlign: 'center',
    fontWeight: '800',
    letterSpacing: 1,
  },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 6 },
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
