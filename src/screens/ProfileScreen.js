import React, { useState, useContext, useCallback } from 'react';
import { View, StyleSheet, ScrollView, Image, TouchableOpacity, TextInput, Alert, Platform, KeyboardAvoidingView, Linking, ActivityIndicator, Modal } from 'react-native';
import { Text, Surface, Divider } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useNavigation, useFocusEffect, CommonActions } from '@react-navigation/native'; 
import Animated, { Layout, ZoomIn } from 'react-native-reanimated';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { AuthContext } from '../context/AuthContext';
import { getUserProfile, updateUserProfile } from '../api/client'; 
import ScaleButton from '../components/ScaleButton';

const COLORS = { primary: '#00B14F', dark: '#0A2533', background: '#F9FAFB', white: '#FFF', gray: '#9CA3AF', red: '#FF4D4D', inputBg: '#F3F4F6' };
const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5000/api';

export default function ProfileScreen() {
  const navigation = useNavigation();
  const { user: authUser, logout } = useContext(AuthContext);
  
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(false); 
  const [fetching, setFetching] = useState(true); 

  const [user, setUser] = useState({
    name: authUser?.name || '', 
    email: authUser?.email || '',
    phone: '',
    image: null,
  });

  const [addresses, setAddresses] = useState([]); 
  const [payment, setPayment] = useState({ type: '', number: '' });

  // 🛑 Delete Account States
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');

  // 🚨 THE FIX: Re-run this check every time the user looks at the Profile Tab
  useFocusEffect(
    useCallback(() => {
        const loadData = async () => {
            if (!authUser?.id) {
                setFetching(false);
                return;
            }

            try {
                setFetching(true);
                const data = await getUserProfile(authUser.id);
                
                if (data) {
                    setUser({
                        name: data.name || authUser.name || '',
                        email: data.email || authUser.email || '',
                        phone: data.phone || '',
                        image: data.image || null,
                    });
                    
                    if (data.addresses) {
                        const addrList = typeof data.addresses === 'string' ? JSON.parse(data.addresses) : data.addresses;
                        setAddresses(Array.isArray(addrList) ? addrList : []);
                    }
                }
            } catch (e) {
                console.log("Profile Load Silent Fail");
            } finally {
                setFetching(false); 
            }
        };

        loadData();
    }, [authUser])
  );

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') return Alert.alert('Oops!', 'We need access to your photos to update your profile picture.');
    
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true, aspect: [1, 1], quality: 1,
    });

    if (!result.canceled) setUser({ ...user, image: result.assets[0].uri });
  };

  const updateAddress = (id, field, value) => {
    setAddresses(prev => prev.map(a => a.id === id ? { ...a, [field]: value } : a));
  };

  const removeAddress = (id) => {
    setAddresses(prev => prev.filter(a => a.id !== id));
  };

  const addNewAddress = () => {
    const newId = Date.now();
    setAddresses(prev => [...prev, { id: newId, label: 'New Address', address: '', icon: 'map-marker' }]);
    if (!editing) setEditing(true);
  };

  const handleSupport = (type) => {
    if (type === 'call') Linking.openURL('tel:670000000');
    if (type === 'whatsapp') Linking.openURL('whatsapp://send?phone=237670000000');
  };

  const handleSave = async () => {
    if (!user.name || !user.phone) {
        Alert.alert("Missing Details", "Please add your Name and Phone Number so we can reach you during delivery.");
        return;
    }

    try {
        setLoading(true);
        const payload = { name: user.name, email: user.email, phone: user.phone, addresses: JSON.stringify(addresses) };

        if (authUser?.id) {
            await updateUserProfile(authUser.id, payload);
            Alert.alert('Saved!', 'Your profile has been updated.');
        } else {
            Alert.alert('Saved Locally', 'Your changes have been saved to your phone.');
        }
        setEditing(false);
    } catch (error) {
        Alert.alert("Oops!", "We had a little trouble saving your profile. Please check your connection and try again.");
    } finally {
        setLoading(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { 
        text: 'Sign Out', style: 'destructive', 
        onPress: async () => {
          if (logout) await logout(); 
          navigation.dispatch(
             CommonActions.reset({
                index: 0,
                routes: [{ name: 'Auth' }], 
             })
          );
        }
      }
    ]);
  };

  // 🛑 HANDLE ACCOUNT DELETION
  const handleDeleteAccount = async () => {
    if (deleteConfirmation.toLowerCase() !== 'delete') {
        Alert.alert("Validation", "Please type 'DELETE' to confirm.");
        return;
    }

    setIsDeleting(true);
    try {
        const token = await AsyncStorage.getItem('userToken'); 
        
        const res = await fetch(`${API_URL}/customer/account`, {
            method: 'DELETE',
            headers: { 
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            }
        });

        if (res.ok) {
            setIsDeleteModalOpen(false);
            Alert.alert("Account Deleted", "Your account has been permanently deleted.");
            if (logout) await logout(); 
            navigation.dispatch(
               CommonActions.reset({
                  index: 0,
                  routes: [{ name: 'Auth' }], 
               })
            );
        } else {
            const data = await res.json();
            Alert.alert("Error", data.message || "Failed to delete account");
        }
    } catch (error) {
        Alert.alert("Network Error", "Could not connect to the server.");
    } finally {
        setIsDeleting(false);
    }
  };

  if (fetching) {
      return (
          <View style={{flex:1, justifyContent:'center', alignItems:'center', backgroundColor: COLORS.background}}>
              <ActivityIndicator size="large" color={COLORS.primary} />
          </View>
      );
  }

  // 🚨 Guest Mode UI (With perfect breadcrumb mapping)
  if (!authUser?.id) {
    return (
        <SafeAreaView style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
            <MaterialCommunityIcons name="account-circle-outline" size={80} color={COLORS.gray} opacity={0.5} />
            <Text style={{ fontSize: 24, fontWeight: 'bold', color: COLORS.dark, marginTop: 20 }}>Create an Account</Text>
            <Text style={{ fontSize: 14, color: COLORS.gray, marginTop: 10, marginBottom: 30 }}>Sign in to save addresses and track history</Text>
            
            <TouchableOpacity 
                style={{ backgroundColor: COLORS.primary, paddingHorizontal: 40, paddingVertical: 15, borderRadius: 30 }} 
                onPress={async () => {
                    await AsyncStorage.setItem('post_login_redirect', JSON.stringify({ screen: 'MainTabs', params: { screen: 'Profile' } }));
                    navigation.navigate('Auth');
                }}
            >
                <Text style={{ color: '#FFF', fontSize: 16, fontWeight: 'bold' }}>Sign In</Text>
            </TouchableOpacity>
        </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Profile</Text>
        <TouchableOpacity 
          style={[styles.editBtn, editing && styles.editBtnActive]} 
          onPress={editing ? handleSave : () => setEditing(true)}
          disabled={loading}
        >
          {loading ? (
             <ActivityIndicator color={editing ? "#FFF" : COLORS.dark} size="small" />
          ) : (
             <Text style={[styles.editBtnText, editing && { color: '#FFF' }]}>
                {editing ? 'Done' : 'Edit'}
             </Text>
          )}
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{flex: 1}}>
        <ScrollView contentContainerStyle={{ paddingBottom: 120 }} showsVerticalScrollIndicator={false}>

          <View style={styles.profileHeader}>
            <View style={styles.avatarContainer}>
              {user.image ? (
                <Image source={{ uri: user.image }} style={styles.avatar} />
              ) : (
                <View style={styles.placeholderAvatar}>
                   <MaterialCommunityIcons name="camera-plus" size={30} color="#FFF" />
                </View>
              )}
              {editing && (
                <Animated.View entering={ZoomIn} style={styles.cameraBadge}>
                  <TouchableOpacity onPress={pickImage}>
                    <MaterialCommunityIcons name="camera" size={16} color="#FFF" />
                  </TouchableOpacity>
                </Animated.View>
              )}
            </View>

            {editing ? (
              <TextInput 
                style={styles.nameInput} 
                value={user.name} 
                placeholder="Enter Your Name"
                placeholderTextColor="#CCC"
                onChangeText={(text) => setUser({ ...user, name: text })} 
                textAlign="center"
              />
            ) : (
              <View style={{alignItems: 'center'}}>
                <Text style={styles.userName}>{user.name || 'Customer'}</Text>
                {!user.name && <Text style={styles.subHint}>(Tap Edit to set name)</Text>}
              </View>
            )}
          </View>

          <Animated.View layout={Layout.springify()} style={styles.section}>
             <Text style={styles.sectionTitle}>Dashboard</Text>
             <TouchableOpacity style={styles.menuItem} onPress={() => navigation.navigate('OrderHistory')}>
                 <View style={styles.menuIconBox}><MaterialCommunityIcons name="receipt" size={22} color={COLORS.dark} /></View>
                 <Text style={styles.menuText}>Order History</Text>
                 <MaterialCommunityIcons name="chevron-right" size={24} color={COLORS.gray} />
             </TouchableOpacity>
          </Animated.View>

          <Animated.View layout={Layout.springify()} style={styles.section}>
            <Text style={styles.sectionTitle}>Personal Info</Text>
            <Surface style={styles.card} elevation={1}>
              <View style={styles.row}>
                <View style={styles.iconBox}><MaterialCommunityIcons name="email-outline" size={20} color={COLORS.primary} /></View>
                <View style={{flex: 1}}>
                  <Text style={styles.label}>Email Address</Text>
                  {editing ? (
                    <TextInput style={styles.inputField} value={user.email} placeholder="e.g. user@email.com" onChangeText={(t) => setUser({...user, email: t})} />
                  ) : (
                    <Text style={[styles.valueText, !user.email && styles.placeholderText]}>{user.email || 'No email added'}</Text>
                  )}
                </View>
              </View>
              <Divider style={styles.divider} />
              <View style={styles.row}>
                <View style={styles.iconBox}><MaterialCommunityIcons name="phone-outline" size={20} color={COLORS.primary} /></View>
                <View style={{flex: 1}}>
                  <Text style={styles.label}>Phone Number</Text>
                  {editing ? (
                    <TextInput style={styles.inputField} value={user.phone} placeholder="e.g. 670 00 00 00" onChangeText={(t) => setUser({...user, phone: t})} keyboardType="phone-pad" />
                  ) : (
                    <Text style={[styles.valueText, !user.phone && styles.placeholderText]}>{user.phone || 'No phone added'}</Text>
                  )}
                </View>
              </View>
            </Surface>
          </Animated.View>

          <Animated.View layout={Layout.springify()} style={styles.section}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>Saved Addresses</Text>
              {editing && (
                <TouchableOpacity onPress={addNewAddress}>
                  <Text style={styles.addText}>+ Add New</Text>
                </TouchableOpacity>
              )}
            </View>

            {addresses.length === 0 ? (
              <Surface style={styles.emptyCard} elevation={0}>
                 <MaterialCommunityIcons name="map-marker-off" size={30} color={COLORS.gray} />
                 <Text style={styles.emptyText}>No addresses saved yet.</Text>
                 {!editing && <Text style={styles.emptySub}>Tap 'Edit' then '+ Add New'</Text>}
              </Surface>
            ) : (
              addresses.map((addr) => (
                <Surface key={addr.id} style={styles.addressRowCard} elevation={1}>
                  <View style={styles.row}>
                      <View style={[styles.iconBox, { backgroundColor: '#F3F4F6' }]}>
                         <MaterialCommunityIcons name={addr.icon} size={20} color={COLORS.dark} />
                      </View>
                      <View style={{flex: 1}}>
                        {editing ? (
                          <>
                            <TextInput style={[styles.addrInput, { fontWeight: 'bold' }]} value={addr.label} placeholder="Label (e.g. Home)" onChangeText={(t) => updateAddress(addr.id, 'label', t)} />
                            <TextInput style={[styles.addrInput, { marginTop: 4 }]} value={addr.address} placeholder="Enter address..." onChangeText={(t) => updateAddress(addr.id, 'address', t)} />
                          </>
                        ) : (
                          <>
                            <Text style={styles.addrLabel}>{addr.label}</Text>
                            <Text style={styles.addrValue}>{addr.address || 'No location set'}</Text>
                          </>
                        )}
                      </View>
                      {editing && (
                        <TouchableOpacity onPress={() => removeAddress(addr.id)} style={{padding: 5}}>
                          <MaterialCommunityIcons name="delete" size={22} color={COLORS.red} />
                        </TouchableOpacity>
                      )}
                  </View>
                </Surface>
              ))
            )}
          </Animated.View>

          <Animated.View layout={Layout.springify()} style={styles.section}>
            <Text style={styles.sectionTitle}>Default Payment</Text>
            <Surface style={styles.card} elevation={1}>
              <View style={styles.row}>
                <View style={styles.mtnIcon}>
                  <Text style={styles.mtnText}>MTN</Text>
                </View>
                <View style={{flex: 1}}>
                  {editing ? (
                    <View>
                      <TextInput 
                        placeholder="Method Name (e.g. MoMo)"
                        style={[styles.inputField, {marginBottom: 5}]}
                        value={payment.type}
                        onChangeText={(t) => setPayment({...payment, type: t})}
                      />
                      <TextInput 
                        style={styles.inputField} 
                        value={payment.number} 
                        placeholder="Enter Number"
                        onChangeText={(t) => setPayment({...payment, number: t})} 
                        keyboardType="phone-pad"
                      />
                    </View>
                  ) : (
                    <View>
                      <Text style={[styles.valueTextBold, !payment.type && styles.placeholderText]}>
                        {payment.type || 'Add Payment Method'}
                      </Text>
                      {payment.number ? (
                         <Text style={styles.valueText}>{payment.number}</Text>
                      ) : null}
                    </View>
                  )}
                </View>
                {!editing && payment.number && <MaterialCommunityIcons name="check-circle" size={20} color={COLORS.primary} />}
              </View>
            </Surface>
          </Animated.View>

          <Animated.View layout={Layout.springify()} style={styles.section}>
            <Text style={styles.sectionTitle}>Support & Help</Text>
            <View style={styles.supportGrid}>
               <TouchableOpacity style={styles.supportCard} onPress={() => handleSupport('whatsapp')}>
                  <MaterialCommunityIcons name="whatsapp" size={28} color="#25D366" />
                  <Text style={styles.supportText}>Live Chat</Text>
               </TouchableOpacity>

               <TouchableOpacity style={styles.supportCard} onPress={() => handleSupport('call')}>
                  <MaterialCommunityIcons name="headset" size={28} color={COLORS.primary} />
                  <Text style={styles.supportText}>Call Us</Text>
               </TouchableOpacity>
            </View>
          </Animated.View>

          <View style={styles.footer}>
             <ScaleButton style={styles.logoutBtn} onPress={handleLogout}>
                <MaterialCommunityIcons name="logout" size={20} color={COLORS.red} />
                <Text style={styles.logoutText}>Log Out</Text>
             </ScaleButton>
             
             {/* 🛑 DANGER ZONE */}
             <TouchableOpacity 
                style={{ marginTop: 25, padding: 10 }}
                onPress={() => setIsDeleteModalOpen(true)}
             >
                <Text style={styles.deleteAccountText}>Delete Account</Text>
             </TouchableOpacity>

             <Text style={styles.version}>App Version 1.0.5</Text>
          </View>

        </ScrollView>
      </KeyboardAvoidingView>

      {/* 🛑 DELETE ACCOUNT MODAL */}
      <Modal visible={isDeleteModalOpen} transparent animationType="fade" onRequestClose={() => setIsDeleteModalOpen(false)}>
         <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
            <View style={styles.modalContent}>
               <View style={styles.modalIconBg}>
                  <MaterialCommunityIcons name="alert" size={32} color={COLORS.red} />
               </View>
               <Text style={styles.modalTitle}>Delete Account?</Text>
               <Text style={styles.modalMessage}>
                 This action is permanent. All personal data, saved addresses, and active carts will be wiped immediately.
               </Text>
               
               <Text style={styles.modalInputLabel}>Type "DELETE" to confirm</Text>
               <TextInput
                  style={styles.modalInput}
                  placeholder="DELETE"
                  placeholderTextColor="#CCC"
                  value={deleteConfirmation}
                  onChangeText={setDeleteConfirmation}
                  autoCapitalize="characters"
                  autoCorrect={false}
               />

               <View style={styles.modalActions}>
                  <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setIsDeleteModalOpen(false)} disabled={isDeleting}>
                     <Text style={styles.modalCancelText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity 
                     style={[styles.modalDeleteBtn, deleteConfirmation.toLowerCase() !== 'delete' && { opacity: 0.5 }]}
                     onPress={handleDeleteAccount}
                     disabled={isDeleting || deleteConfirmation.toLowerCase() !== 'delete'}
                  >
                     {isDeleting ? (
                        <ActivityIndicator size="small" color="#FFF" />
                     ) : (
                        <Text style={styles.modalDeleteText}>Wipe Data</Text>
                     )}
                  </TouchableOpacity>
               </View>
            </View>
         </KeyboardAvoidingView>
      </Modal>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 15, backgroundColor: COLORS.background },
  headerTitle: { fontSize: 24, fontWeight: '800', color: COLORS.dark },
  editBtn: { paddingVertical: 6, paddingHorizontal: 16, borderRadius: 20, backgroundColor: '#E5E7EB' },
  editBtnActive: { backgroundColor: COLORS.primary },
  editBtnText: { fontWeight: '700', color: COLORS.dark, fontSize: 14 },
  
  profileHeader: { alignItems: 'center', marginTop: 10, marginBottom: 20 },
  avatarContainer: { position: 'relative', marginBottom: 15 },
  avatar: { width: 100, height: 100, borderRadius: 50, borderWidth: 3, borderColor: '#FFF' },
  placeholderAvatar: { width: 100, height: 100, borderRadius: 50, backgroundColor: '#D1D5DB', alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#FFF' },
  cameraBadge: { position: 'absolute', bottom: 0, right: 0, backgroundColor: COLORS.primary, padding: 8, borderRadius: 20, borderWidth: 2, borderColor: '#FFF' },
  userName: { fontSize: 22, fontWeight: '800', color: COLORS.dark },
  subHint: { fontSize: 12, color: COLORS.gray, marginTop: 4 },
  nameInput: { fontSize: 22, fontWeight: '800', color: COLORS.dark, borderBottomWidth: 1, borderColor: COLORS.primary, paddingVertical: 4, minWidth: 200 },

  section: { marginTop: 25 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.gray, marginLeft: 20, marginBottom: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingRight: 20 },
  addText: { color: COLORS.primary, fontWeight: '700', fontSize: 14 },

  card: { backgroundColor: '#FFF', borderRadius: 16, marginHorizontal: 20, padding: 20 },
  row: { flexDirection: 'row', alignItems: 'center' },
  iconBox: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#F0FDF4', alignItems: 'center', justifyContent: 'center', marginRight: 15 },
  label: { fontSize: 12, color: COLORS.gray, marginBottom: 2 },
  valueText: { fontSize: 16, color: COLORS.dark, fontWeight: '600' },
  valueTextBold: { fontSize: 16, color: COLORS.dark, fontWeight: '800' },
  placeholderText: { color: '#CCC', fontStyle: 'italic' },
  inputField: { backgroundColor: COLORS.inputBg, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 16, color: COLORS.dark, marginTop: 4 },
  divider: { marginVertical: 15, backgroundColor: '#F3F4F6' },

  emptyCard: { marginHorizontal: 20, padding: 20, backgroundColor: '#FFF', borderRadius: 16, alignItems: 'center', borderStyle: 'dashed', borderWidth: 1, borderColor: '#DDD' },
  emptyText: { color: COLORS.gray, fontSize: 14, marginTop: 5 },
  emptySub: { color: COLORS.primary, fontSize: 12, fontWeight: '600', marginTop: 2 },

  addressRowCard: { backgroundColor: '#FFF', borderRadius: 16, marginHorizontal: 20, padding: 15, marginBottom: 10 },
  addrLabel: { fontWeight: '800', fontSize: 16, color: COLORS.dark },
  addrValue: { fontSize: 14, color: '#6B7280', marginTop: 2 },
  addrInput: { backgroundColor: COLORS.inputBg, borderRadius: 6, padding: 6, fontSize: 14, color: COLORS.dark },

  mtnIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#FFCC00', alignItems: 'center', justifyContent: 'center', marginRight: 15 },
  mtnText: { fontWeight: '900', fontSize: 10, color: '#000' },

  supportGrid: { flexDirection: 'row', paddingHorizontal: 20, justifyContent: 'space-between' },
  supportCard: { backgroundColor: '#FFF', width: '48%', padding: 20, borderRadius: 16, alignItems: 'center', justifyContent: 'center', elevation: 1 },
  supportText: { fontWeight: '700', color: COLORS.dark, marginTop: 10 },

  footer: { marginTop: 40, paddingBottom: 20, alignItems: 'center' },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FEF2F2', paddingVertical: 12, paddingHorizontal: 30, borderRadius: 25 },
  logoutText: { color: COLORS.red, fontWeight: '700', fontSize: 16, marginLeft: 8 },
  deleteAccountText: { color: COLORS.gray, fontWeight: '800', fontSize: 12, textTransform: 'uppercase', letterSpacing: 1 },
  version: { color: '#D1D5DB', fontSize: 12, marginTop: 20 },
  
  menuItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', marginHorizontal: 20, padding: 15, borderRadius: 16, marginBottom: 10 },
  menuIconBox: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#F0F0F0', justifyContent: 'center', alignItems: 'center', marginRight: 15 },
  menuText: { flex: 1, fontSize: 16, fontWeight: '700', color: COLORS.dark },

  // Modal Styles
  modalOverlay: { flex: 1, backgroundColor: 'rgba(10, 37, 51, 0.6)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalContent: { backgroundColor: '#FFF', borderRadius: 24, padding: 25, width: '100%', maxWidth: 350, alignItems: 'center', elevation: 10, shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.1, shadowRadius: 20 },
  modalIconBg: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#FEF2F2', alignItems: 'center', justifyContent: 'center', marginBottom: 15 },
  modalTitle: { fontSize: 20, fontWeight: '900', color: COLORS.dark, marginBottom: 10 },
  modalMessage: { fontSize: 13, color: COLORS.gray, textAlign: 'center', marginBottom: 25, lineHeight: 18 },
  modalInputLabel: { fontSize: 10, fontWeight: '800', color: COLORS.gray, textTransform: 'uppercase', letterSpacing: 1, alignSelf: 'flex-start', marginLeft: 5, marginBottom: 5 },
  modalInput: { width: '100%', backgroundColor: COLORS.inputBg, borderWidth: 2, borderColor: '#E5E7EB', borderRadius: 12, paddingVertical: 12, textAlign: 'center', fontSize: 16, fontWeight: '900', color: COLORS.dark, marginBottom: 25, letterSpacing: 2 },
  modalActions: { flexDirection: 'row', width: '100%', gap: 10 },
  modalCancelBtn: { flex: 1, paddingVertical: 14, borderRadius: 12, backgroundColor: '#F3F4F6', alignItems: 'center' },
  modalCancelText: { color: COLORS.gray, fontWeight: '800', fontSize: 14, textTransform: 'uppercase' },
  modalDeleteBtn: { flex: 1, paddingVertical: 14, borderRadius: 12, backgroundColor: COLORS.red, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 5 },
  modalDeleteText: { color: '#FFF', fontWeight: '800', fontSize: 14, textTransform: 'uppercase' },
});