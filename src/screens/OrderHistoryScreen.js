import React, { useState, useCallback } from 'react';
import { View, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, LogBox } from 'react-native';
import { Text, Surface } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { getOrderHistory } from '../api/client';

// 🚨 THE KILL SWITCH: This forcefully hides the red error screens so you can test your UI
LogBox.ignoreAllLogs();

const COLORS = { primary: '#00B14F', dark: '#0A2533', background: '#F5F7FA', white: '#FFFFFF', gray: '#97A1A7' };

const getStatusColor = (status) => {
    switch (status) {
        case 'DELIVERED': return { bg: '#E8F5E9', text: '#388E3C' };
        case 'CANCELLED': return { bg: '#FFEBEE', text: '#D32F2F' };
        case 'READY_FOR_PICKUP':
        case 'RIDER_ASSIGNED': return { bg: '#FFF3E0', text: '#E65100' };
        default: return { bg: '#E3F2FD', text: '#1976D2' }; 
    }
};

export default function OrderHistoryScreen() {
    const navigation = useNavigation();
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);

    useFocusEffect(
        useCallback(() => {
            let isActive = true;

            const fetchHistory = async () => {
                setLoading(true);
                try {
                    const data = await getOrderHistory();
                    if (isActive) setHistory(data || []);
                } catch (e) {
                    console.log("History screen load error:", e);
                } finally {
                    if (isActive) setLoading(false);
                }
            };

            fetchHistory();

            return () => {
                isActive = false;
            };
        }, [])
    );

    const renderOrderItem = ({ item, index }) => {
        const statusStyle = getStatusColor(item.status);
        
        // 🚨 THE FIX: Map the database fields correctly!
        const restaurantName = item.restaurant?.restaurant_name || "Unknown Restaurant";
        const formattedDate = new Date(item.created_at).toLocaleDateString();
        const itemCount = item.items?.length || 0;
        
        return (
            <Animated.View entering={FadeInDown.delay(index * 100)}>
                <Surface style={styles.card} elevation={2}>
                    <View style={styles.cardHeader}>
                        <Text style={styles.restaurantName}>{restaurantName}</Text>
                        <View style={[styles.statusBadge, { backgroundColor: statusStyle.bg }]}>
                            <Text style={[styles.statusText, { color: statusStyle.text }]}>
                                {item.status.replace(/_/g, ' ')}
                            </Text>
                        </View>
                    </View>
                    
                    <View style={styles.divider}></View>
                    
                    <View style={styles.cardBody}>
                        <View>
                            <Text style={styles.detailText}>Order #{item.ticket_number}</Text>
                            <Text style={styles.detailText}>{formattedDate} • {itemCount} Items</Text>
                        </View>
                        <Text style={styles.priceText}>{Number(item.total_amount || 0).toLocaleString()} XAF</Text>
                    </View>

                    {item.status !== 'DELIVERED' && item.status !== 'CANCELLED' && (
                        <TouchableOpacity 
                            style={styles.trackBtn}
                            onPress={() => navigation.navigate('TrackOrder', { orderId: item.id })}
                        >
                            <Text style={styles.trackBtnText}>Track Order</Text>
                            <MaterialCommunityIcons name="chevron-right" size={16} color="#FFF" />
                        </TouchableOpacity>
                    )}
                </Surface>
            </Animated.View>
        );
    };

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                    <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.dark} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Order History</Text>
                <View style={{ width: 40 }}></View>
            </View>

            {loading ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={COLORS.primary} />
                </View>
            ) : history.length === 0 ? (
                <View style={styles.center}>
                    <MaterialCommunityIcons name="receipt" size={64} color={COLORS.gray} opacity={0.5} />
                    <Text style={styles.emptyText}>No past orders found.</Text>
                </View>
            ) : (
                <FlatList
                    data={history}
                    renderItem={renderOrderItem}
                    keyExtractor={item => item.id.toString()}
                    contentContainerStyle={{ padding: 20, paddingBottom: 100 }}
                    showsVerticalScrollIndicator={false}
                />
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.background },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 15 },
    backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFF', justifyContent: 'center', alignItems: 'center', elevation: 2 },
    headerTitle: { fontSize: 20, fontWeight: '800', color: COLORS.dark },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    emptyText: { marginTop: 15, fontSize: 16, color: COLORS.gray, fontWeight: '600' },
    card: { backgroundColor: '#FFF', borderRadius: 16, padding: 16, marginBottom: 15 },
    cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    restaurantName: { fontSize: 16, fontWeight: '800', color: COLORS.dark },
    statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
    statusText: { fontSize: 10, fontWeight: '900', textTransform: 'uppercase' },
    divider: { height: 1, backgroundColor: '#F0F0F0', marginVertical: 12 },
    cardBody: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
    detailText: { fontSize: 12, color: COLORS.gray, marginBottom: 2, fontWeight: '500' },
    priceText: { fontSize: 18, fontWeight: '900', color: COLORS.dark },
    trackBtn: { backgroundColor: COLORS.primary, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', paddingVertical: 10, borderRadius: 12, marginTop: 15 },
    trackBtnText: { color: '#FFF', fontWeight: 'bold', marginRight: 5 }
});