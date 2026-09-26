import React, { useState, useCallback } from 'react';
import { View, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Text, IconButton } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import Animated, { FadeInDown, Layout } from 'react-native-reanimated';

// 🚨 IMPORT THE DIRECT API FUNCTIONS WE BUILT
import { getUserNotifications, markNotificationAsRead, markAllNotificationsAsRead } from '../api/client';

const COLORS = { primary: '#00B14F', background: '#F5F7FA', dark: '#0A2533', gray: '#97A1A7', unread: '#E8F5E9' };

export default function NotificationsScreen() {
  const navigation = useNavigation();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  // Fetch the latest history straight from the DB every time the screen opens
  useFocusEffect(
    useCallback(() => {
      const fetchAlerts = async () => {
        const res = await getUserNotifications();
        if (res.success) {
          setNotifications(res.notifications);
        }
        setLoading(false);
      };
      fetchAlerts();
    }, [])
  );

  const handleMarkAllAsRead = async () => {
    // 1. Optimistic UI update
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    // 2. Tell the backend to update all records
    await markAllNotificationsAsRead();
  };

  const handlePress = async (item) => {
    // 1. Mark as read in DB if it's currently unread
    if (!item.is_read) {
      setNotifications(prev => prev.map(n => n.id === item.id ? { ...n, is_read: true } : n));
      await markNotificationAsRead(item.id);
    }

    // 2. Navigate based on the type of notification
    // e.g., if it's an order update, we can take them straight to their Order History
    if (item.type === 'ORDER_UPDATE' || item.target_id) {
        navigation.navigate('MainTabs', { screen: 'Profile' }); // You can change this to track order screen later
    }
  };

  const getIcon = (type) => {
    switch(type) {
      case 'ORDER_UPDATE': return 'receipt';
      case 'PAYOUT_UPDATE': return 'wallet';
      case 'SYSTEM_ALERT': return 'shield-alert';
      case 'PROMO': return 'tag';
      default: return 'bell';
    }
  };

  const renderItem = ({ item, index }) => (
    <Animated.View 
      entering={FadeInDown.delay(index * 50).springify()}
      layout={Layout.springify()}
    >
      <TouchableOpacity 
        onPress={() => handlePress(item)} 
        activeOpacity={0.8}
        style={[styles.item, { backgroundColor: item.is_read ? '#FFF' : COLORS.unread }]}
      >
        <View style={styles.iconCircle}>
          <MaterialCommunityIcons name={getIcon(item.type)} size={24} color={COLORS.primary} />
        </View>
        <View style={styles.content}>
          <View style={styles.row}>
            <Text style={styles.title} numberOfLines={1}>{item.title}</Text>
            <Text style={styles.time}>
               {new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </Text>
          </View>
          <Text style={styles.body} numberOfLines={2}>{item.body}</Text>
        </View>
        {!item.is_read && <View style={styles.dot} />}
      </TouchableOpacity>
    </Animated.View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <IconButton icon="arrow-left" onPress={() => navigation.goBack()} />
        <Text style={styles.headerTitle}>Notifications</Text>
        <IconButton icon="check-all" iconColor={COLORS.primary} onPress={handleMarkAllAsRead} />
      </View>

      {loading ? (
         <View style={styles.loader}>
             <ActivityIndicator size="large" color={COLORS.primary} />
         </View>
      ) : (
        <FlatList
          data={notifications}
          renderItem={renderItem}
          keyExtractor={item => item.id}
          contentContainerStyle={{ padding: 15, paddingBottom: 50 }}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.empty}>
              <MaterialCommunityIcons name="bell-sleep" size={60} color="#DDD" />
              <Text style={{color: '#AAA', marginTop: 10}}>No notifications yet</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10, paddingVertical: 5, backgroundColor: '#FFF', elevation: 2 },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: COLORS.dark },
  item: { flexDirection: 'row', alignItems: 'center', padding: 15, borderRadius: 15, marginBottom: 10, elevation: 1 },
  iconCircle: { width: 45, height: 45, borderRadius: 23, backgroundColor: '#E8F5E9', alignItems: 'center', justifyContent: 'center', marginRight: 15 },
  content: { flex: 1 },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4, alignItems: 'center' },
  title: { fontSize: 15, fontWeight: 'bold', color: COLORS.dark, flex: 1, paddingRight: 10 },
  time: { fontSize: 11, color: COLORS.gray, fontWeight: '600' },
  body: { fontSize: 13, color: '#555', lineHeight: 18 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.primary, marginLeft: 10 },
  empty: { alignItems: 'center', marginTop: 100 },
  loader: { flex: 1, justifyContent: 'center', alignItems: 'center' }
});