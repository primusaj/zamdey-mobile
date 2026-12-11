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
import { NotificationContext } from '../context/NotificationContext';
import ScaleButton from '../components/ScaleButton';
import AppIcon from '../components/AppIcon';

const COLORS = {
  primary: '#00B14F',
  primarySoft: '#ECFDF5',
  primaryDark: '#047857',
  dark: '#0A2533',
  background: '#F5F7FA',
  white: '#FFFFFF',
  muted: '#64748B',
  gray: '#94A3B8',
  border: '#E2E8F0',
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
  const notifCtx = useContext(NotificationContext) || {};
  const {
    notifications = [],
    pushEnabled = false,
    pushPermission = 'default',
    refreshNotifications,
    enablePushNotifications,
    disablePushNotifications,
    sendTestPush,
    markAsRead,
    markAllRead,
  } = notifCtx;

  const [loading, setLoading] = useState(notifications.length === 0);
  const [refreshing, setRefreshing] = useState(false);
  const [testingPush, setTestingPush] = useState(false);

  const loadNotifications = useCallback(async () => {
    try {
      if (refreshNotifications) {
        await refreshNotifications();
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [refreshNotifications]);

  useFocusEffect(
    useCallback(() => {
      loadNotifications();
    }, [loadNotifications]),
  );

  const handleNotificationPress = async (item) => {
    if (!item.is_read && markAsRead) {
      await markAsRead(item.id);
    }
    if ((item.type === 'ORDER_UPDATE' || item.type === 'PAYOUT_UPDATE') && item.target_id) {
      navigation.navigate('TrackOrder', { orderId: item.target_id });
    } else if (item.target_id && String(item.target_id).startsWith('TKT-')) {
      navigation.navigate('Support');
    } else if (item.type === 'PROMO') {
      navigation.navigate('MainTabs', { screen: 'HomeTab' });
    }
  };

  const handleTogglePush = async () => {
    if (pushEnabled) {
      await disablePushNotifications?.();
    } else {
      await enablePushNotifications?.();
    }
  };

  const handleSendTest = async () => {
    if (testingPush) return;
    setTestingPush(true);
    try {
      if (!pushEnabled) {
        await enablePushNotifications?.();
      }
      await sendTestPush?.();
    } finally {
      setTestingPush(false);
    }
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
        <TouchableOpacity
          onPress={() => markAllRead?.()}
          style={styles.readAllBtn}
        >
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
          ListHeaderComponent={
            <View style={styles.pushCard}>
              <View style={styles.pushTopRow}>
                <View style={styles.pushIconWrap}>
                  <AppIcon
                    name="bell-ring-outline"
                    size={20}
                    color={pushEnabled ? COLORS.primaryDark : COLORS.dark}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.pushTitle}>
                    {pushEnabled ? 'Push Notifications Active' : 'Enable Push Notifications'}
                  </Text>
                  <Text style={styles.pushSub}>
                    {pushPermission === 'denied'
                      ? 'Notifications are blocked in your browser settings.'
                      : pushEnabled
                        ? 'Instant alerts enabled for orders, payments & support.'
                        : 'Get real-time alerts when your food status or payment updates.'}
                  </Text>
                </View>
              </View>

              <View style={styles.pushBtnRow}>
                <ScaleButton
                  style={[
                    styles.pushToggleBtn,
                    pushEnabled ? styles.pushPauseBtn : styles.pushEnableBtn,
                  ]}
                  onPress={handleTogglePush}
                >
                  <Text
                    style={[
                      styles.pushToggleText,
                      pushEnabled && { color: COLORS.dark },
                    ]}
                  >
                    {pushEnabled ? 'Pause Alerts' : 'Turn On Push'}
                  </Text>
                </ScaleButton>

                <TouchableOpacity
                  style={styles.testPushBtn}
                  onPress={handleSendTest}
                  disabled={testingPush}
                >
                  {testingPush ? (
                    <ActivityIndicator size="small" color={COLORS.dark} />
                  ) : (
                    <Text style={styles.testPushText}>Test Alert</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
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
                onPress={() => handleNotificationPress(item)}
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
  readAllBtn: { padding: 8 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  pushCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  pushTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  pushIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pushTitle: { fontSize: 15, fontWeight: '900', color: COLORS.dark },
  pushSub: { fontSize: 12, color: COLORS.muted, marginTop: 2, lineHeight: 17 },
  pushBtnRow: { flexDirection: 'row', gap: 10 },
  pushToggleBtn: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pushEnableBtn: { backgroundColor: COLORS.primary },
  pushPauseBtn: { backgroundColor: '#F1F5F9' },
  pushToggleText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  testPushBtn: {
    paddingHorizontal: 16,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  testPushText: { color: COLORS.dark, fontSize: 13, fontWeight: '800' },
  emptyBox: { alignItems: 'center', paddingTop: 72, paddingHorizontal: 28 },
  emptyTitle: { fontSize: 19, fontWeight: '800', color: COLORS.dark, marginTop: 14 },
  emptySub: { fontSize: 13, color: COLORS.gray, marginTop: 6, textAlign: 'center', lineHeight: 20 },
  card: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    padding: 15,
    borderRadius: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  unreadCard: { borderColor: '#A7F3D0', backgroundColor: '#F6FEF9' },
  iconBox: {
    width: 46,
    height: 46,
    borderRadius: 16,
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
