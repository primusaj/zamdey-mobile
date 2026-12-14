import React, { useContext, useState } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  Modal,
  Text,
  SafeAreaView,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '../navigation/Navigator';
import { CartContext } from '../context/CartContext';
import { AuthContext } from '../context/AuthContext';
import ScaleButton from '../components/ScaleButton';
import AppIcon from '../components/AppIcon';
import { normalizeMediaUrl } from '../api/client';

const COLORS = {
  primary: '#00B14F',
  dark: '#0A2533',
  background: '#F9FAFB',
  white: '#FFFFFF',
  gray: '#9CA3AF',
  red: '#FF4D4D',
};

export default function CartScreen() {
  const navigation = useNavigation();
  const { cartItems, updateQuantity, removeFromCart, clearCart, getTotalPrice } =
    useContext(CartContext);
  const { user } = useContext(AuthContext);

  const [showGuestModal, setShowGuestModal] = useState(false);

  const handleProceedToCheckout = () => {
    if (cartItems.length === 0) return;
    if (user) {
      navigation.navigate('Checkout');
    } else {
      setShowGuestModal(true);
    }
  };

  const restaurantName = cartItems[0]?.restaurant_name;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <AppIcon name="arrow-left" size={20} color={COLORS.dark} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Cart</Text>
        {cartItems.length > 0 ? (
          <TouchableOpacity onPress={clearCart}>
            <Text style={styles.clearText}>Clear</Text>
          </TouchableOpacity>
        ) : (
          <View style={{ width: 40 }} />
        )}
      </View>

      {cartItems.length === 0 ? (
        <View style={styles.emptyContainer}>
          <AppIcon name="cart-off" size={76} color={COLORS.gray} />
          <Text style={styles.emptyTitle}>Your cart is empty</Text>
          <Text style={styles.emptySubtitle}>
            Looks like you haven&apos;t added any delicious meals yet.
          </Text>
          <ScaleButton
            style={styles.browseBtn}
            onPress={() => navigation.navigate('MainTabs', { screen: 'HomeTab' })}
          >
            <Text style={styles.browseBtnText}>Browse Restaurants</Text>
          </ScaleButton>
        </View>
      ) : (
        <>
          {restaurantName && (
            <View style={styles.resBanner}>
              <AppIcon name="store" size={16} color={COLORS.primary} />
              <Text style={styles.resBannerText}>Ordering from {restaurantName}</Text>
            </View>
          )}

          <FlatList
            data={cartItems}
            keyExtractor={(item) => (item.menu_item_id || item.id).toString()}
            contentContainerStyle={{ padding: 20, paddingBottom: 100 }}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <View style={styles.cartItemCard}>
                <Image source={{ uri: normalizeMediaUrl(item.image || item.image_url) }} style={styles.itemImage} />
                <View style={styles.itemDetails}>
                  <Text style={styles.itemName} numberOfLines={2}>
                    {item.name}
                  </Text>
                  <Text style={styles.itemPrice}>
                    {Number(item.price).toLocaleString()} XAF
                  </Text>
                </View>

                <View style={styles.qtyContainer}>
                  <TouchableOpacity
                    onPress={() => updateQuantity(item.menu_item_id || item.id, item.quantity - 1)}
                    style={styles.qtyBtn}
                  >
                    <AppIcon name="minus" size={16} color={COLORS.dark} />
                  </TouchableOpacity>
                  <Text style={styles.qtyText}>{item.quantity}</Text>
                  <TouchableOpacity
                    onPress={() => updateQuantity(item.menu_item_id || item.id, item.quantity + 1)}
                    style={styles.qtyBtn}
                  >
                    <AppIcon name="plus" size={16} color={COLORS.dark} />
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  onPress={() => removeFromCart(item.menu_item_id || item.id)}
                  style={styles.deleteBtn}
                >
                  <AppIcon name="delete-outline" size={20} color={COLORS.red} />
                </TouchableOpacity>
              </View>
            )}
          />

          <View style={styles.bottomBar}>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Subtotal</Text>
              <Text style={styles.totalValue}>{getTotalPrice().toLocaleString()} XAF</Text>
            </View>
            <ScaleButton style={styles.checkoutBtn} onPress={handleProceedToCheckout}>
              <Text style={styles.checkoutBtnText}>Proceed to Checkout</Text>
              <AppIcon name="arrow-right" size={18} color={COLORS.white} />
            </ScaleButton>
          </View>
        </>
      )}

      <Modal visible={showGuestModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Almost there!</Text>
            <Text style={styles.modalSubtitle}>
              Create an account to track this order and save your details for next time.
            </Text>

            <TouchableOpacity
              style={styles.modalPrimaryBtn}
              onPress={async () => {
                setShowGuestModal(false);
                await AsyncStorage.setItem(
                  'post_login_redirect',
                  JSON.stringify({ screen: 'Checkout' }),
                );
                navigation.navigate('Auth');
              }}
            >
              <Text style={styles.modalPrimaryText}>Sign Up / Sign In</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalSecondaryBtn}
              onPress={() => {
                setShowGuestModal(false);
                navigation.navigate('Checkout');
              }}
            >
              <Text style={styles.modalSecondaryText}>Continue as Guest</Text>
            </TouchableOpacity>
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
  headerTitle: { fontSize: 20, fontWeight: '900', color: COLORS.dark },
  clearText: { fontSize: 13, fontWeight: '700', color: COLORS.red },
  resBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#E8F5E9',
    marginHorizontal: 20,
    marginTop: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  resBannerText: { fontSize: 13, fontWeight: '700', color: COLORS.dark },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 36 },
  emptyTitle: { fontSize: 20, fontWeight: 'bold', color: COLORS.dark, marginTop: 18, marginBottom: 8 },
  emptySubtitle: { fontSize: 14, color: COLORS.gray, textAlign: 'center', marginBottom: 26, lineHeight: 21 },
  browseBtn: { backgroundColor: COLORS.primary, paddingHorizontal: 28, paddingVertical: 14, borderRadius: 28 },
  browseBtnText: { color: COLORS.white, fontWeight: 'bold', fontSize: 15 },
  cartItemCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 12,
    marginBottom: 14,
    alignItems: 'center',
  },
  itemImage: { width: 66, height: 66, borderRadius: 12, backgroundColor: '#F1F5F9' },
  itemDetails: { flex: 1, marginLeft: 12 },
  itemName: { fontSize: 14, fontWeight: '700', color: COLORS.dark, marginBottom: 4 },
  itemPrice: { fontSize: 14, fontWeight: '900', color: COLORS.primary },
  qtyContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    borderRadius: 20,
    padding: 4,
    marginRight: 8,
  },
  qtyBtn: {
    width: 26,
    height: 26,
    backgroundColor: COLORS.white,
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
  },
  qtyText: { marginHorizontal: 10, fontSize: 14, fontWeight: 'bold', color: COLORS.dark },
  deleteBtn: { padding: 4 },
  bottomBar: {
    backgroundColor: COLORS.white,
    padding: 20,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  totalLabel: { fontSize: 15, color: COLORS.gray, fontWeight: '600' },
  totalValue: { fontSize: 21, color: COLORS.dark, fontWeight: '900' },
  checkoutBtn: {
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    height: 56,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  checkoutBtnText: { color: COLORS.white, fontSize: 17, fontWeight: 'bold' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end', alignItems: 'center' },
  modalContent: {
    backgroundColor: COLORS.white,
    padding: 28,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    width: '100%',
    maxWidth: 440,
  },
  modalTitle: { fontSize: 22, fontWeight: '900', color: COLORS.dark, marginBottom: 8 },
  modalSubtitle: { fontSize: 14, color: COLORS.gray, marginBottom: 24, lineHeight: 21 },
  modalPrimaryBtn: {
    backgroundColor: COLORS.primary,
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
    marginBottom: 12,
  },
  modalPrimaryText: { color: COLORS.white, fontSize: 16, fontWeight: 'bold' },
  modalSecondaryBtn: {
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#E5E7EB',
  },
  modalSecondaryText: { color: COLORS.dark, fontSize: 16, fontWeight: 'bold' },
});
