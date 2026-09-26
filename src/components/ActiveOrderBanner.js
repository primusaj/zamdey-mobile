import React, { useContext, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withTiming, withSequence } from 'react-native-reanimated';
import { CartContext } from '../context/CartContext';

export default function ActiveOrderBanner() {
    const navigation = useNavigation();
    const { activeOrderId } = useContext(CartContext);
    
    const scale = useSharedValue(1);
    
    useEffect(() => {
        if (activeOrderId) {
            scale.value = withRepeat(
                withSequence(withTiming(1.2, { duration: 800 }), withTiming(1, { duration: 800 })),
                -1, true
            );
        }
    }, [activeOrderId]);

    const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

    if (!activeOrderId) return null;

    return (
        <TouchableOpacity 
            style={styles.bannerContainer}
            activeOpacity={0.9}
            onPress={() => navigation.navigate('TrackOrder', { orderId: activeOrderId })}
        >
            <View style={styles.content}>
                <Animated.View style={[styles.iconRing, animatedStyle]}>
                    <MaterialCommunityIcons name="moped" size={20} color="#FFF" />
                </Animated.View>
                
                <View style={styles.textContainer}>
                    <Text style={styles.title}>Active Delivery in Progress</Text>
                    <Text style={styles.subtitle}>Tap here to track your order in real-time</Text>
                </View>

                <MaterialCommunityIcons name="chevron-right" size={24} color="#00B14F" />
            </View>
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    bannerContainer: {
        backgroundColor: '#E8F5E9',
        marginHorizontal: 20,
        marginTop: 10,
        marginBottom: 10,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: '#C8E6C9',
        elevation: 2,
        shadowColor: '#00B14F',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
    },
    content: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
    },
    iconRing: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: '#00B14F',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
    },
    textContainer: { flex: 1 },
    title: { fontSize: 14, fontWeight: '800', color: '#0A2533', marginBottom: 2 },
    subtitle: { fontSize: 11, fontWeight: '600', color: '#00B14F' }
});