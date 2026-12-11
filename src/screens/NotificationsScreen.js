import React, { useState, useContext, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  SafeAreaView,
} from 'react-native';
import { useNavigation, useFocusEffect } from '../navigation/Navigator';
import {
  getUserNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} from '../api/client';
import { NotificationContext } from '../context/NotificationContext';
import AppIcon from '../components/AppIcon';

const COLORS = {
  primary: '#00B14F',
  dark: '#0A2533',
  background: '#F5F7FA',
  white: '#FFFFFF',
  gray: '#9CA3AF',
  orange: '#FF9800',
  blue: '#3B82F6',
};

const formatDate = (dateStr) => {
  if (!dateStr) return 'Just now';
  const date = new Date(dateStr);
  const diffMins = Math.floor((Date.now() - date.getTime()) / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h ago`;
  return date.toLocaleDateString();
};

export default function NotificationsScreen() {
  const navigation = useNavigation();
  const { setUnreadCount, refreshUnreadCount } = useContext(NotificationContext) || {};
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await getUserNotifications();
      if (res && res.success) {
        setNotifications(res.notifications || []);
        if (setUnreadCount) setUnreadCount(res.unreadCount || 0);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [setUnreadCount]);

  useFocusEffect(
    useCallback(() => {
      loadNotifications();
    }, [loadNotifications]),
  );

  const handleMarkAsRead = async (item) => {
    if (!item.is_read) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n)),
      );
      await markNotificationAsRead(item.id);
      if (refreshUnreadCount) refreshUnreadCount();
    }
    if (item.target_id && item.type === 'ORDER_UPDATE') {
      navigation.navigate('TrackOrder', { orderId: item.target_id });
    }
  };

  const handleMarkAll = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await markAllNotificationsAsRead();
    if (setUnreadCount) setUnreadCount(0);
  };

  const getIconConfig = (type) => {
    switch (type) {
      case 'ORDER_UPDATE':
        return { name: 'moped', color: COLORS.primary, bg: '#E8F5E9' };
      case 'PROMO':
        return { name: 'tag', color: COLORS.orange, bg: '#FFF3E0' };
      case 'PAYOUT_UPDATE':
        return { name: 'wallet', color: COLORS.blue, bg: '#E3F2FD' };
      default:
        return { name: 'bell-ring-outline', color: COLORS.dark, bg: '#F1F5F9' };
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <AppIcon name="arrow-left" size={20} color={COLORS.dark} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Notifications</Text>
        <TouchableOpacity onPress={handleMarkAll} style={styles.readAllBtn}>
          <AppIcon name="check-all" size={20} color={COLORS.primary} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadNotifications();
              }}
              colors={[COLORS.primary]}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <AppIcon name="bell-sleep" size={64} color={COLORS.gray} />
              <Text style={styles.emptyTitle}>No Notifications</Text>
              <Text style={styles.emptySub}>
                When you place an order or get a promo, it will show up here.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const iconCfg = getIconConfig(item.type);
            return (
              <TouchableOpacity
                style={[styles.card, !item.is_read && styles.unreadCard]}
                onPress={() => handleMarkAsRead(item)}
              >
                <View style={[styles.iconBox, { backgroundColor: iconCfg.bg }]}>
                  <AppIcon name={iconCfg.name} size={22} color={iconCfg.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.titleRow}>
                    <Text style={styles.title} numberOfLines={1}>
                      {item.title}
                    </Text>
                    {!item.is_read && <View style={styles.unreadDot} />}
                  </View>
                  <Text style={styles.body}>{item.body}</Text>
                  <Text style={styles.timeText}>{formatDate(item.created_at)}</Text>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}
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
  headerTitle: { fontSize: 19, fontWeight: '900', color: COLORS.dark },
  readAllBtn: { padding: 6 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyBox: { alignItems: 'center', paddingTop: 90, paddingHorizontal: 28 },
  emptyTitle: { fontSize: 19, fontWeight: '800', color: COLORS.dark, marginTop: 14 },
  emptySub: { fontSize: 13, color: COLORS.gray, marginTop: 6, textAlign: 'center', lineHeight: 20 },
  card: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    padding: 15,
    borderRadius: 16,
    marginBottom: 10,
  },
  unreadCard: { borderLeftWidth: 4, borderLeftColor: COLORS.primary, backgroundColor: '#F8FFF9' },
  iconBox: {
    width: 46,
    height: 46,
    borderRadius: 23,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  title: { fontSize: 15, fontWeight: '800', color: COLORS.dark, flex: 1 },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.primary, marginLeft: 8 },
  body: { fontSize: 13, color: '#4B5563', lineHeight: 19, marginBottom: 6 },
  timeText: { fontSize: 11, color: COLORS.gray, fontWeight: '600' },
});
