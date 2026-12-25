import React, { useContext, useState } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Modal,
  Text,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '../navigation/Navigator';
import { CartContext } from '../context/CartContext';
import { AuthContext } from '../context/AuthContext';
import ScaleButton from '../components/ScaleButton';
import AppIcon from '../components/AppIcon';
import ScreenHeader from '../components/ScreenHeader';
import RemoteImage from '../components/RemoteImage';
import { THEME, TABULAR_NUMS, CARD_SHADOW, IS_NATIVE_MOBILE, rf, rlh } from '../constants/theme';
import { pickMediaUrl } from '../api/client';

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
    <SafeAreaView style={styles.container} edges={[]}>
      <ScreenHeader
        title="Your Basket"
        subtitle={restaurantName || undefined}
        onBack={() => navigation.goBack()}
        rightAction={
          cartItems.length > 0 ? (
            <TouchableOpacity
              onPress={clearCart}
              style={styles.clearBtn}
              activeOpacity={0.75}
            >
              <Text style={styles.clearText}>Clear</Text>
            </TouchableOpacity>
          ) : null
        }
      />

      {cartItems.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View style={styles.emptyIconBox}>
            <AppIcon name="cart-off" size={34} color={THEME.colors.inkSubtle} />
          </View>
          <Text style={styles.emptyTitle}>Your basket is empty</Text>
          <Text style={styles.emptySubtitle}>
            Explore approved local kitchens to add fresh dishes to your order.
          </Text>
          <ScaleButton
            style={styles.browseBtn}
            onPress={() => navigation.navigate('MainTabs', { screen: 'HomeTab' })}
          >
            <Text style={styles.browseBtnText}>Browse Kitchens</Text>
          </ScaleButton>
        </View>
      ) : (
        <>
          <FlatList
            data={cartItems}
            keyExtractor={(item) => (item.menu_item_id || item.id).toString()}
            contentContainerStyle={{ padding: 20, paddingBottom: 130 }}
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={
              restaurantName ? (
                <View style={styles.resBanner}>
                  <AppIcon name="store" size={16} color={THEME.colors.primaryDark} />
                  <Text style={styles.resBannerText} numberOfLines={1}>
                    Preparing at {restaurantName}
                  </Text>
                </View>
              ) : null
            }
            renderItem={({ item }) => {
              const media = pickMediaUrl(item, ['image', 'image_url', 'photo_url']);
              const itemId = item.menu_item_id || item.id;
              return (
                <View style={[styles.cartItemCard, CARD_SHADOW]}>
                  <RemoteImage
                    uri={media}
                    style={styles.itemImage}
                    fallbackIcon="food"
                    fallbackIconSize={22}
                  />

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
                      onPress={() => updateQuantity(itemId, item.quantity - 1)}
                      style={styles.qtyBtn}
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 4 }}
                      activeOpacity={0.75}
                    >
                      <AppIcon name="minus" size={15} color={THEME.colors.ink} />
                    </TouchableOpacity>
                    <Text style={styles.qtyText}>{item.quantity}</Text>
                    <TouchableOpacity
                      onPress={() => updateQuantity(itemId, item.quantity + 1)}
                      style={styles.qtyBtn}
                      hitSlop={{ top: 6, bottom: 6, left: 4, right: 6 }}
                      activeOpacity={0.75}
                    >
                      <AppIcon name="plus" size={15} color={THEME.colors.ink} />
                    </TouchableOpacity>
                  </View>

                  <TouchableOpacity
                    onPress={() => removeFromCart(itemId)}
                    style={styles.deleteBtn}
                    activeOpacity={0.75}
                    accessibilityLabel="Remove item"
                  >
                    <AppIcon name="delete-outline" size={19} color={THEME.colors.danger} />
                  </TouchableOpacity>
                </View>
              );
            }}
          />

          <View style={styles.bottomBar}>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Subtotal</Text>
              <Text style={styles.totalValue}>{getTotalPrice().toLocaleString()} XAF</Text>
            </View>
            <ScaleButton style={styles.checkoutBtn} onPress={handleProceedToCheckout}>
              <Text style={styles.checkoutBtnText}>Continue to Checkout</Text>
              <AppIcon name="arrow-right" size={18} color="#FFFFFF" />
            </ScaleButton>
          </View>
        </>
      )}

      <Modal visible={showGuestModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Checkout options</Text>
            <Text style={styles.modalSubtitle}>
              Sign in to save your receipts and delivery addresses, or continue directly as a guest.
            </Text>

            <ScaleButton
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
              <Text style={styles.modalPrimaryText}>Sign In or Create Account</Text>
            </ScaleButton>

            <TouchableOpacity
              style={styles.modalSecondaryBtn}
              onPress={() => {
                setShowGuestModal(false);
                navigation.navigate('Checkout');
              }}
              activeOpacity={0.8}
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
  container: { flex: 1, backgroundColor: THEME.colors.canvas },
  clearBtn: {
    minWidth: THEME.hitTarget,
    minHeight: THEME.hitTarget,
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  clearText: {
    fontFamily: THEME.font,
    fontSize: rf(15),
    fontWeight: '700',
    color: THEME.colors.danger,
  },
  resBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.colors.primarySoft,
    borderWidth: 1,
    borderColor: THEME.colors.primaryBorder,
    marginBottom: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: THEME.radius.md,
  },
  resBannerText: {
    fontFamily: THEME.font,
    fontSize: rf(15),
    fontWeight: '700',
    color: THEME.colors.primaryDark,
    flex: 1,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 36,
  },
  emptyIconBox: {
    width: 74,
    height: 74,
    borderRadius: 22,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontFamily: THEME.font,
    fontSize: rf(21),
    fontWeight: '800',
    color: THEME.colors.ink,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontFamily: THEME.font,
    fontSize: rf(15.5),
    color: THEME.colors.inkMuted,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: rlh(23),
  },
  browseBtn: {
    backgroundColor: THEME.colors.primary,
    height: IS_NATIVE_MOBILE ? 56 : 52,
    paddingHorizontal: 28,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  browseBtnText: {
    fontFamily: THEME.font,
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: rf(16),
  },
  cartItemCard: {
    flexDirection: 'row',
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.lg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    padding: 13,
    marginBottom: 12,
    alignItems: 'center',
  },
  itemImage: {
    width: 66,
    height: 66,
    borderRadius: 12,
    backgroundColor: THEME.colors.surfaceSubtle,
  },
  itemImageFallback: {
    width: 66,
    height: 66,
    borderRadius: 12,
    backgroundColor: THEME.colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemDetails: { flex: 1, minWidth: 0, marginLeft: 12, marginRight: 6 },
  itemName: {
    fontFamily: THEME.font,
    fontSize: rf(16.5),
    fontWeight: '700',
    color: THEME.colors.ink,
    marginBottom: 4,
    lineHeight: rlh(22),
  },
  itemPrice: {
    fontFamily: THEME.font,
    fontSize: rf(15.5),
    fontWeight: '800',
    color: THEME.colors.primaryDark,
    ...TABULAR_NUMS,
  },
  qtyContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    backgroundColor: THEME.colors.canvas,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: 12,
    padding: 3,
    marginRight: 4,
  },
  qtyBtn: {
    width: 32,
    height: 32,
    backgroundColor: THEME.colors.surface,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
  },
  qtyText: {
    fontFamily: THEME.font,
    marginHorizontal: 10,
    fontSize: rf(15.5),
    fontWeight: '700',
    color: THEME.colors.ink,
    ...TABULAR_NUMS,
  },
  deleteBtn: {
    width: THEME.hitTarget,
    height: THEME.hitTarget,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomBar: {
    backgroundColor: THEME.colors.surface,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 18,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.border,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  totalLabel: {
    fontFamily: THEME.font,
    fontSize: rf(16),
    color: THEME.colors.inkMuted,
    fontWeight: '600',
  },
  totalValue: {
    fontFamily: THEME.font,
    fontSize: rf(21),
    color: THEME.colors.ink,
    fontWeight: '800',
    ...TABULAR_NUMS,
  },
  checkoutBtn: {
    backgroundColor: THEME.colors.primary,
    flexDirection: 'row',
    height: IS_NATIVE_MOBILE ? 58 : 54,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  checkoutBtnText: {
    fontFamily: THEME.font,
    color: '#FFFFFF',
    fontSize: rf(16.5),
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 37, 51, 0.52)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: THEME.colors.surface,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 28,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    width: '100%',
    maxWidth: 440,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: THEME.colors.border,
    alignSelf: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontFamily: THEME.font,
    fontSize: rf(22),
    fontWeight: '800',
    color: THEME.colors.ink,
    marginBottom: 6,
  },
  modalSubtitle: {
    fontFamily: THEME.font,
    fontSize: rf(15.5),
    color: THEME.colors.inkMuted,
    marginBottom: 22,
    lineHeight: rlh(22),
  },
  modalPrimaryBtn: {
    backgroundColor: THEME.colors.primary,
    height: IS_NATIVE_MOBILE ? 56 : 52,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  modalPrimaryText: {
    fontFamily: THEME.font,
    color: '#FFFFFF',
    fontSize: rf(16),
    fontWeight: '700',
  },
  modalSecondaryBtn: {
    height: IS_NATIVE_MOBILE ? 56 : 52,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: THEME.colors.border,
    backgroundColor: THEME.colors.surface,
  },
  modalSecondaryText: {
    fontFamily: THEME.font,
    color: THEME.colors.ink,
    fontSize: rf(16),
    fontWeight: '700',
  },
});
