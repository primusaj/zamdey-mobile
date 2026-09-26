import React, { useContext, useState } from 'react';
import { View, StyleSheet, FlatList, TouchableOpacity, Image, Modal } from 'react-native';
import { Text, Surface } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';

import { CartContext } from '../context/CartContext';
import { AuthContext } from '../context/AuthContext';
import ScaleButton from '../components/ScaleButton';

const COLORS = { primary: '#00B14F', dark: '#0A2533', background: '#F9FAFB', white: '#FFFFFF', gray: '#9CA3AF', red: '#FF4D4D' };

export default function CartScreen() {
    const navigation = useNavigation();
    const { cartItems, updateQuantity, removeFromCart, getTotalPrice } = useContext(CartContext);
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

    const renderCartItem = ({ item, index }) => (
        <Animated.View entering={FadeInDown.delay(index * 100)} exiting={FadeOutDown}>
            <Surface style={styles.cartItemCard} elevation={1}>
                <Image source={{ uri: item.image || 'https://via.placeholder.com/100' }} style={styles.itemImage} />
                <View style={styles.itemDetails}>
                    <Text style={styles.itemName} numberOfLines={2}>{item.name}</Text>
                    <Text style={styles.itemPrice}>{item.price} XAF</Text>
                </View>
                <View style={styles.qtyContainer}>
                    <TouchableOpacity onPress={() => updateQuantity(item.menu_item_id || item.id, item.quantity - 1)} style={styles.qtyBtn}>
                        <MaterialCommunityIcons name="minus" size={18} color={COLORS.dark} />
                    </TouchableOpacity>
                    <Text style={styles.qtyText}>{item.quantity}</Text>
                    <TouchableOpacity onPress={() => updateQuantity(item.menu_item_id || item.id, item.quantity + 1)} style={styles.qtyBtn}>
                        <MaterialCommunityIcons name="plus" size={18} color={COLORS.dark} />
                    </TouchableOpacity>
                </View>
                <TouchableOpacity onPress={() => removeFromCart(item.menu_item_id || item.id)} style={styles.deleteBtn}>
                    <MaterialCommunityIcons name="delete-outline" size={24} color={COLORS.red} />
                </TouchableOpacity>
            </Surface>
        </Animated.View>
    );

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.headerTitle}>My Cart</Text>
            </View>

            {cartItems.length === 0 ? (
                <View style={styles.emptyContainer}>
                    <MaterialCommunityIcons name="cart-off" size={80} color={COLORS.gray} opacity={0.5} />
                    <Text style={styles.emptyTitle}>Your cart is empty</Text>
                    <Text style={styles.emptySubtitle}>Looks like you haven't added any delicious meals yet.</Text>
                    
                    {/* 🚨 FIXED ROUTING HERE */}
                    <ScaleButton style={styles.browseBtn} onPress={() => navigation.navigate('MainTabs')}>
                        <Text style={styles.browseBtnText}>Browse Restaurants</Text>
                    </ScaleButton>
                </View>
            ) : (
                <>
                    <FlatList
                        data={cartItems}
                        renderItem={renderCartItem}
                        keyExtractor={(item) => (item.menu_item_id || item.id).toString()}
                        contentContainerStyle={{ padding: 20, paddingBottom: 100 }}
                        showsVerticalScrollIndicator={false}
                    />

                    <View style={styles.bottomBar}>
                        <View style={styles.totalRow}>
                            <Text style={styles.totalLabel}>Subtotal</Text>
                            <Text style={styles.totalValue}>{getTotalPrice()} XAF</Text>
                        </View>
                        <ScaleButton style={styles.checkoutBtn} onPress={handleProceedToCheckout}>
                            <Text style={styles.checkoutBtnText}>Proceed to Checkout</Text>
                            <MaterialCommunityIcons name="arrow-right" size={20} color={COLORS.white} />
                        </ScaleButton>
                    </View>
                </>
            )}

            <Modal visible={showGuestModal} transparent animationType="slide">
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>Almost there!</Text>
                        <Text style={styles.modalSubtitle}>Create an account to track this order and save your details for next time.</Text>

                        <TouchableOpacity 
                            style={styles.modalPrimaryBtn}
                            onPress={async () => {
                                setShowGuestModal(false);
                                await AsyncStorage.setItem('post_login_redirect', JSON.stringify({ screen: 'Checkout' }));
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
    header: { padding: 20, paddingTop: 10, paddingBottom: 10 },
    headerTitle: { fontSize: 24, fontWeight: '900', color: COLORS.dark },
    emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 40 },
    emptyTitle: { fontSize: 20, fontWeight: 'bold', color: COLORS.dark, marginTop: 20, marginBottom: 10 },
    emptySubtitle: { fontSize: 14, color: COLORS.gray, textAlign: 'center', marginBottom: 30, lineHeight: 22 },
    browseBtn: { backgroundColor: COLORS.primary, paddingHorizontal: 30, paddingVertical: 15, borderRadius: 30 },
    browseBtnText: { color: COLORS.white, fontWeight: 'bold', fontSize: 16 },
    cartItemCard: { flexDirection: 'row', backgroundColor: COLORS.white, borderRadius: 16, padding: 12, marginBottom: 15, alignItems: 'center' },
    itemImage: { width: 70, height: 70, borderRadius: 12 },
    itemDetails: { flex: 1, marginLeft: 15 },
    itemName: { fontSize: 15, fontWeight: '700', color: COLORS.dark, marginBottom: 5 },
    itemPrice: { fontSize: 15, fontWeight: '900', color: COLORS.primary },
    qtyContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F3F4F6', borderRadius: 20, padding: 5, marginRight: 10 },
    qtyBtn: { width: 28, height: 28, backgroundColor: COLORS.white, borderRadius: 14, justifyContent: 'center', alignItems: 'center', elevation: 1 },
    qtyText: { marginHorizontal: 12, fontSize: 16, fontWeight: 'bold', color: COLORS.dark },
    deleteBtn: { padding: 5 },
    bottomBar: { backgroundColor: COLORS.white, padding: 20, borderTopLeftRadius: 30, borderTopRightRadius: 30, elevation: 10, shadowColor: '#000', shadowOffset: { width: 0, height: -3 }, shadowOpacity: 0.1, shadowRadius: 5 },
    totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
    totalLabel: { fontSize: 16, color: COLORS.gray, fontWeight: '600' },
    totalValue: { fontSize: 22, color: COLORS.dark, fontWeight: '900' },
    checkoutBtn: { backgroundColor: COLORS.primary, flexDirection: 'row', height: 60, borderRadius: 16, justifyContent: 'center', alignItems: 'center', elevation: 2 },
    checkoutBtnText: { color: COLORS.white, fontSize: 18, fontWeight: 'bold', marginRight: 10 },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
    modalContent: { backgroundColor: COLORS.white, padding: 30, borderTopLeftRadius: 30, borderTopRightRadius: 30 },
    modalTitle: { fontSize: 24, fontWeight: '900', color: COLORS.dark, marginBottom: 10 },
    modalSubtitle: { fontSize: 15, color: COLORS.gray, marginBottom: 30, lineHeight: 22 },
    modalPrimaryBtn: { backgroundColor: COLORS.primary, padding: 18, borderRadius: 16, alignItems: 'center', marginBottom: 15 },
    modalPrimaryText: { color: COLORS.white, fontSize: 16, fontWeight: 'bold' },
    modalSecondaryBtn: { padding: 18, borderRadius: 16, alignItems: 'center', borderWidth: 2, borderColor: '#E5E7EB' },
    modalSecondaryText: { color: COLORS.dark, fontSize: 16, fontWeight: 'bold' }
});