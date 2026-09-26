import React, { useEffect, useState, useContext } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, Linking, ActivityIndicator, Dimensions, Platform } from 'react-native';
import { Text, Surface } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRoute, useNavigation } from '@react-navigation/native';
import Animated, { FadeInDown, FadeInUp, useSharedValue, useAnimatedStyle, withRepeat, withTiming } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';

import { CartContext } from '../context/CartContext';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://172.20.10.4:5000/api';
const { width } = Dimensions.get('window');

const COLORS = { 
    primary: '#00B14F', 
    dark: '#0A2533', 
    background: '#F8FAFC', 
    white: '#FFFFFF', 
    gray: '#94A3B8', 
    slate: '#cbd5e1',
    whatsapp: '#25D366'
};

// 🎨 DYNAMIC STATUS CONFIGURATION
const getStatusConfig = (step) => {
    switch(step) {
        case 1: return { colors: ['#3B82F6', '#2563EB'], icon: 'clipboard-check-outline', sub: 'Awaiting vendor confirmation' };
        case 2: return { colors: ['#F97316', '#EA580C'], icon: 'fire', sub: 'Kitchen is busy preparing' };
        case 3: return { colors: ['#E11D48', '#BE123C'], icon: 'radar', sub: 'Broadcasting to nearby agents' };
        case 4: return { colors: ['#8B5CF6', '#7C3AED'], icon: 'moped', sub: 'Agent is heading to the vendor' };
        case 5: return { colors: ['#10B981', '#059669'], icon: 'map-marker-path', sub: 'Agent is on the way to you!' };
        case 6: return { colors: ['#0F172A', '#1E293B'], icon: 'check-decagram', sub: 'Order successfully delivered' };
        default: return { colors: ['#64748B', '#475569'], icon: 'close-circle', sub: 'Order was cancelled' };
    }
};

export default function TrackOrderScreen() {
    const route = useRoute();
    const navigation = useNavigation();
    const { orderId } = route.params || {};
    const { clearActiveOrder } = useContext(CartContext);

    const [orderData, setOrderData] = useState(null);
    const [loading, setLoading] = useState(true);

    // 🔴 PULSE ANIMATION FOR ACTIVE STEP
    const pulse = useSharedValue(1);
    useEffect(() => {
        pulse.value = withRepeat(withTiming(1.4, { duration: 1000 }), -1, true);
    }, []);

    const pulseStyle = useAnimatedStyle(() => ({
        transform: [{ scale: pulse.value }],
        opacity: 2 - pulse.value,
    }));

    // 🔄 5-SECOND AGGRESSIVE POLLING
    useEffect(() => {
        if (!orderId) return;

        const fetchStatus = async () => {
            try {
                const response = await fetch(`${API_URL}/orders/${orderId}/track`);
                const data = await response.json();
                if (data.success) {
                    setOrderData(data.order);
                    if (data.order.status === 'DELIVERED') {
                        clearActiveOrder();
                    }
                }
            } catch (error) {
                console.error("Error fetching order status:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchStatus();
        const interval = setInterval(fetchStatus, 5000); 
        return () => clearInterval(interval);
    }, [orderId]);

    if (loading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator size="large" color={COLORS.primary} />
                <Text style={{ marginTop: 15, color: COLORS.gray, fontWeight: '800', letterSpacing: 1 }}>SYNCING WITH FLEETPULSE...</Text>
            </View>
        );
    }

    if (!orderData) {
        return (
            <View style={styles.center}>
                <MaterialCommunityIcons name="alert-circle-outline" size={60} color={COLORS.gray} />
                <Text style={{ marginTop: 10, color: COLORS.gray, fontWeight: '700' }}>Order not found.</Text>
            </View>
        );
    }

    const { currentStep, statusLabel, delivery_otp, rider, status, items, restaurant, delivery_address } = orderData;
    const config = getStatusConfig(currentStep);
    
    // 🔒 PRIVACY & LOGIC GATES
    const isRiderSecured = status === 'ACCEPTED' || status === 'PICKED_UP' || status === 'ON_THE_WAY' || status === 'DELIVERED';
    const isContactLocked = status === 'ACCEPTED' || status === 'PICKED_UP'; 
    const isOutForDelivery = status === 'ON_THE_WAY';

    // 🚨 CHECK IF IT'S A PICKUP ORDER
    const isPickupOrder = delivery_address === 'PICKUP';

    const handleCallRestaurant = () => {
        if (restaurant && restaurant.phone) {
            const cleanNumber = restaurant.phone.replace(/[^0-9+]/g, '');
            Linking.openURL(`tel:${cleanNumber}`);
        } else {
            alert("The vendor has not provided a phone number.");
        }
    };

    // ==========================================
    // 🚶‍♂️ PICKUP MODE UI
    // ==========================================
    if (isPickupOrder) {
        return (
            <View style={styles.container}>
                <LinearGradient colors={['#FACC15', '#F59E0B']} style={styles.heroGradient}>
                    <SafeAreaView edges={['top']} style={styles.heroSafeArea}>
                        <View style={styles.header}>
                            <TouchableOpacity onPress={() => navigation.navigate('MainTabs')} style={styles.backBtn}>
                                <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.white} />
                            </TouchableOpacity>
                            <Text style={styles.ticketText}>PICKUP ORDER</Text>
                            <View style={{ width: 40 }} />
                        </View>

                        <Animated.View entering={FadeInDown.duration(500)} style={styles.heroContent}>
                            <MaterialCommunityIcons name="store-clock-outline" size={48} color={COLORS.white} style={{ marginBottom: 10 }} />
                            <Text style={styles.statusLabel}>{statusLabel}</Text>
                            <Text style={styles.statusSub}>Head to the restaurant to collect your food</Text>
                        </Animated.View>
                    </SafeAreaView>
                </LinearGradient>

                <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} bounces={false}>
                    
                    {/* 🎫 PICKUP TICKET VAULT */}
                    <View style={styles.otpWrapper}>
                        <Animated.View entering={FadeInUp.delay(200).springify()}>
                            <LinearGradient colors={['#0F172A', '#1E293B']} style={[styles.otpCardActive, { paddingVertical: 40 }]}>
                                <Text style={styles.otpLabelActive}>YOUR ORDER TICKET</Text>
                                <Text style={styles.pickupTicketNeon}>#{orderData.ticket}</Text>
                                <Text style={styles.otpHintActive}>Show this ticket code to the vendor when you arrive at the restaurant.</Text>
                            </LinearGradient>
                        </Animated.View>
                    </View>

                    {/* 🏢 RESTAURANT INFO */}
                    <Animated.View entering={FadeInUp.delay(300).springify()} style={styles.section}>
                        <Text style={styles.sectionTitle}>Pickup Location</Text>
                        <Surface style={styles.riderCard} elevation={3}>
                            <View style={styles.riderHeader}>
                                <View style={[styles.riderAvatar, { backgroundColor: '#FFFBEB' }]}>
                                    <MaterialCommunityIcons name="store" size={32} color="#F59E0B" />
                                </View>
                                <View style={{ flex: 1, marginLeft: 15 }}>
                                    <Text style={styles.riderName}>{restaurant.name}</Text>
                                    <View style={[styles.riderPlatePill, { backgroundColor: '#FEF3C7' }]}>
                                        <Text style={[styles.riderPlateText, { color: '#B45309' }]}>VENDOR LOCATION</Text>
                                    </View>
                                </View>
                            </View>

                            <View style={styles.riderActions}>
                                <TouchableOpacity 
                                    style={styles.actionBtn} 
                                    onPress={handleCallRestaurant}
                                    activeOpacity={0.7}
                                >
                                    <MaterialCommunityIcons name="phone" size={20} color={COLORS.dark} />
                                    <Text style={styles.actionText}>Call Restaurant</Text>
                                </TouchableOpacity>
                            </View>
                        </Surface>
                    </Animated.View>
                </ScrollView>
            </View>
        );
    }

    // ==========================================
    // 🛵 DELIVERY MODE UI (The original design)
    // ==========================================
    return (
        <View style={styles.container}>
            {/* 🎨 DYNAMIC HERO GRADIENT */}
            <LinearGradient colors={config.colors} style={styles.heroGradient}>
                <SafeAreaView edges={['top']} style={styles.heroSafeArea}>
                    <View style={styles.header}>
                        <TouchableOpacity onPress={() => navigation.navigate('MainTabs')} style={styles.backBtn}>
                            <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.white} />
                        </TouchableOpacity>
                        <Text style={styles.ticketText}>TICKET #{orderData.ticket}</Text>
                        <View style={{ width: 40 }} />
                    </View>

                    <Animated.View entering={FadeInDown.duration(500)} style={styles.heroContent}>
                        <MaterialCommunityIcons name={config.icon} size={48} color={COLORS.white} style={{ marginBottom: 10 }} />
                        <Text style={styles.statusLabel}>{statusLabel}</Text>
                        <Text style={styles.statusSub}>{config.sub}</Text>
                    </Animated.View>
                </SafeAreaView>
            </LinearGradient>

            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} bounces={false}>
                
                {/* 🚨 THE ESCROW VAULT (NEON PIN CARD) */}
                <View style={styles.otpWrapper}>
                    {isOutForDelivery ? (
                        <Animated.View entering={FadeInUp.delay(200).springify()}>
                            <LinearGradient colors={['#0F172A', '#1E293B']} style={styles.otpCardActive}>
                                <View style={styles.otpHeaderRow}>
                                    <MaterialCommunityIcons name="shield-check" size={18} color="#10B981" />
                                    <Text style={styles.otpLabelActive}>SECURE DELIVERY PIN</Text>
                                </View>
                                <Text style={styles.otpTextNeon}>{delivery_otp || "----"}</Text>
                                <Text style={styles.otpHintActive}>Provide this code to your rider upon arrival to securely release their payment.</Text>
                            </LinearGradient>
                        </Animated.View>
                    ) : (currentStep > 0 && currentStep < 6) ? (
                        <Animated.View entering={FadeInUp.delay(200).springify()} style={styles.otpLockedCard}>
                            <View style={styles.lockIconBox}>
                                <MaterialCommunityIcons name="lock" size={24} color={COLORS.gray} />
                            </View>
                            <View style={{ flex: 1, marginLeft: 15 }}>
                                <Text style={styles.otpLockedLabel}>Delivery PIN Locked</Text>
                                <Text style={styles.otpLockedHint}>Your secure PIN will be revealed here once the rider picks up your order.</Text>
                            </View>
                        </Animated.View>
                    ) : null}
                </View>

                {/* 🛵 RIDER DOSSIER */}
                {isRiderSecured && rider && (
                    <Animated.View entering={FadeInUp.delay(300).springify()} style={styles.section}>
                        <Text style={styles.sectionTitle}>Assigned Logistics Agent</Text>
                        <Surface style={styles.riderCard} elevation={3}>
                            <View style={styles.riderHeader}>
                                <View style={styles.riderAvatar}>
                                    <MaterialCommunityIcons name="account-tie" size={32} color={config.colors[0]} />
                                </View>
                                <View style={{ flex: 1, marginLeft: 15 }}>
                                    <Text style={styles.riderName}>{rider.name}</Text>
                                    <View style={styles.riderPlatePill}>
                                        <Text style={styles.riderPlateText}>{rider.plate || 'DELIVERY AGENT'}</Text>
                                    </View>
                                </View>
                            </View>

                            <View style={styles.riderActions}>
                                <TouchableOpacity 
                                    style={[styles.actionBtn, isContactLocked && styles.actionBtnDisabled]} 
                                    onPress={() => !isContactLocked && Linking.openURL(`tel:${rider.phone}`)}
                                    activeOpacity={isContactLocked ? 1 : 0.7}
                                >
                                    <MaterialCommunityIcons name="phone" size={20} color={isContactLocked ? COLORS.gray : COLORS.dark} />
                                    <Text style={[styles.actionText, isContactLocked && { color: COLORS.gray }]}>Voice Call</Text>
                                </TouchableOpacity>
                                
                                <TouchableOpacity 
                                    style={[styles.actionBtn, { borderLeftWidth: 1, borderColor: '#F1F5F9' }, isContactLocked && styles.actionBtnDisabled]} 
                                    onPress={() => !isContactLocked && Linking.openURL(rider.whatsapp)}
                                    activeOpacity={isContactLocked ? 1 : 0.7}
                                >
                                    <MaterialCommunityIcons name="whatsapp" size={20} color={isContactLocked ? COLORS.gray : COLORS.whatsapp} />
                                    <Text style={[styles.actionText, { color: isContactLocked ? COLORS.gray : COLORS.whatsapp }]}>WhatsApp</Text>
                                </TouchableOpacity>
                            </View>
                        </Surface>
                    </Animated.View>
                )}

                {/* 🚀 THE TIMELINE */}
                <Animated.View entering={FadeInUp.delay(400).springify()} style={styles.section}>
                    <Text style={styles.sectionTitle}>Mission Progress</Text>
                    <Surface style={styles.timelineCard} elevation={2}>
                        {[
                            { step: 1, title: 'Order Authorized', desc: restaurant.name },
                            { step: 2, title: 'Kitchen Active', desc: 'Preparing your meal' },
                            { step: 3, title: 'Locating Agent', desc: 'Pinging nearby riders' },
                            { step: 4, title: 'Rider on the way', desc: 'Heading to the restaurant' },
                            { step: 5, title: 'Out for Delivery', desc: 'Heading to your location' },
                            { step: 6, title: 'Mission Complete', desc: 'Order delivered successfully' }
                        ].map((item, index) => {
                            const isPast = currentStep > item.step;
                            const isCurrent = currentStep === item.step;
                            const isFuture = currentStep < item.step;
                            
                            return (
                                <View key={item.step} style={styles.timelineItem}>
                                    <View style={styles.timelineGraphic}>
                                        {/* Connecting Line */}
                                        {index !== 5 && (
                                            <View style={[styles.timelineLine, isPast || isCurrent ? { backgroundColor: config.colors[0] } : null]} />
                                        )}
                                        
                                        {/* The Node */}
                                        <View style={styles.nodeContainer}>
                                            {isCurrent && (
                                                <Animated.View style={[styles.pulseNode, { backgroundColor: config.colors[0] }, pulseStyle]} />
                                            )}
                                            <View style={[
                                                styles.node, 
                                                isPast ? { backgroundColor: config.colors[0], borderColor: config.colors[0] } : null,
                                                isCurrent ? { backgroundColor: COLORS.white, borderColor: config.colors[0], borderWidth: 4 } : null,
                                                isFuture ? { backgroundColor: COLORS.white, borderColor: '#E2E8F0', borderWidth: 2 } : null
                                            ]}>
                                                {isPast && <MaterialCommunityIcons name="check" size={12} color={COLORS.white} />}
                                                {isCurrent && <View style={[styles.innerDot, { backgroundColor: config.colors[0] }]} />}
                                            </View>
                                        </View>
                                    </View>
                                    
                                    <View style={[styles.timelineTextContainer, isFuture && { opacity: 0.4 }]}>
                                        <Text style={[styles.timelineTitle, (isCurrent || isPast) && { color: COLORS.dark }]}>
                                            {item.title}
                                        </Text>
                                        <Text style={styles.timelineDesc}>{item.desc}</Text>
                                    </View>
                                </View>
                            );
                        })}
                    </Surface>
                </Animated.View>

            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.background },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.background },
    
    // HERO
    heroGradient: { width: '100%', paddingBottom: 40, borderBottomLeftRadius: 40, borderBottomRightRadius: 40, elevation: 10, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 10 },
    heroSafeArea: { width: '100%' },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 10 },
    backBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' },
    ticketText: { fontSize: 12, fontWeight: '900', color: COLORS.white, letterSpacing: 2, opacity: 0.9 },
    heroContent: { paddingHorizontal: 30, paddingTop: 30 },
    statusLabel: { fontSize: 32, fontWeight: '900', color: COLORS.white, letterSpacing: -0.5, lineHeight: 38 },
    statusSub: { fontSize: 14, color: COLORS.white, opacity: 0.8, fontWeight: '600', marginTop: 5 },
    
    scrollContent: { padding: 20, paddingBottom: 100 },
    section: { marginTop: 25 },
    sectionTitle: { fontSize: 14, fontWeight: '900', color: COLORS.dark, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12, paddingLeft: 5 },

    // NEON OTP (DELIVERY)
    otpWrapper: { marginTop: -40, zIndex: 10 },
    otpCardActive: { padding: 30, borderRadius: 32, alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.3, shadowRadius: 15, elevation: 10, borderWidth: 1, borderColor: '#334155' },
    otpHeaderRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 15 },
    otpLabelActive: { fontSize: 11, fontWeight: '900', color: '#10B981', letterSpacing: 2, marginLeft: 8 },
    otpTextNeon: { fontSize: 52, fontWeight: '900', color: '#34D399', letterSpacing: 12, textShadowColor: 'rgba(16, 185, 129, 0.5)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 20, marginBottom: 15, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
    otpHintActive: { fontSize: 12, color: '#94A3B8', fontWeight: '500', textAlign: 'center', lineHeight: 18 },
    
    // TICKET NEON (PICKUP)
    pickupTicketNeon: { fontSize: 64, fontWeight: '900', color: '#FCD34D', letterSpacing: 2, textShadowColor: 'rgba(245, 158, 11, 0.5)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 20, marginBottom: 15, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },

    // LOCKED OTP
    otpLockedCard: { backgroundColor: COLORS.white, padding: 25, borderRadius: 32, flexDirection: 'row', alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.05, shadowRadius: 10, elevation: 5 },
    lockIconBox: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#F1F5F9', justifyContent: 'center', alignItems: 'center' },
    otpLockedLabel: { fontSize: 16, fontWeight: '900', color: COLORS.dark },
    otpLockedHint: { fontSize: 12, color: COLORS.gray, fontWeight: '500', marginTop: 4, lineHeight: 18 },

    // DOSSIER CARD (RIDER OR RESTAURANT)
    riderCard: { backgroundColor: COLORS.white, borderRadius: 24, overflow: 'hidden' },
    riderHeader: { flexDirection: 'row', padding: 20, alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#F8FAFC' },
    riderAvatar: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#F1F5F9', justifyContent: 'center', alignItems: 'center' },
    riderName: { fontSize: 20, fontWeight: '900', color: COLORS.dark },
    riderPlatePill: { backgroundColor: '#F1F5F9', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, alignSelf: 'flex-start', marginTop: 6 },
    riderPlateText: { fontSize: 10, fontWeight: '900', color: COLORS.gray, letterSpacing: 1 },
    riderActions: { flexDirection: 'row', backgroundColor: COLORS.white },
    actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 18 },
    actionBtnDisabled: { backgroundColor: '#F8FAFC' },
    actionText: { fontSize: 14, fontWeight: '800', color: COLORS.dark, marginLeft: 8 },

    // TIMELINE
    timelineCard: { backgroundColor: COLORS.white, borderRadius: 24, padding: 25 },
    timelineItem: { flexDirection: 'row', minHeight: 70 },
    timelineGraphic: { width: 40, alignItems: 'center' },
    timelineLine: { position: 'absolute', top: 30, bottom: -10, width: 3, backgroundColor: '#F1F5F9', borderRadius: 2 },
    nodeContainer: { position: 'relative', width: 24, height: 24, justifyContent: 'center', alignItems: 'center', marginTop: 5 },
    pulseNode: { position: 'absolute', width: 24, height: 24, borderRadius: 12, opacity: 0.3 },
    node: { width: 20, height: 20, borderRadius: 10, justifyContent: 'center', alignItems: 'center', zIndex: 2 },
    innerDot: { width: 8, height: 8, borderRadius: 4 },
    timelineTextContainer: { flex: 1, marginLeft: 15, paddingBottom: 30 },
    timelineTitle: { fontSize: 16, color: COLORS.gray, fontWeight: '800' },
    timelineDesc: { fontSize: 12, color: COLORS.gray, fontWeight: '500', marginTop: 2 }
});