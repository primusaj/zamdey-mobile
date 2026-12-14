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
import { THEME, TABULAR_NUMS, CARD_SHADOW, rf, rlh, IS_NATIVE_MOBILE } from '../constants/theme';
import ScreenHeader from '../components/ScreenHeader';
import ScaleButton from '../components/ScaleButton';
import AppIcon from '../components/AppIcon';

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
        return { name: 'moped', color: THEME.colors.primaryDark, bg: THEME.colors.primarySoft };
      case 'PROMO':
        return { name: 'tag', color: THEME.colors.warning, bg: THEME.colors.warningSoft };
      case 'PAYOUT_UPDATE':
        return { name: 'wallet', color: THEME.colors.info, bg: THEME.colors.infoSoft };
      default:
        return { name: 'bell-ring-outline', color: THEME.colors.ink, bg: THEME.colors.canvasAlt };
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScreenHeader
        title="Notifications"
        onBack={() => navigation.goBack()}
        rightAction={
          <TouchableOpacity
            onPress={() => markAllRead?.()}
            style={styles.readAllBtn}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Mark all notifications as read"
          >
            <AppIcon name="check-all" size={19} color={THEME.colors.primaryDark} />
          </TouchableOpacity>
        }
      />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={THEME.colors.primary} />
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadNotifications();
              }}
              colors={[THEME.colors.primary]}
            />
          }
          ListHeaderComponent={
            <View style={styles.pushCard}>
              <View style={styles.pushTopRow}>
                <View style={styles.pushIconWrap}>
                  <AppIcon
                    name="bell-ring-outline"
                    size={20}
                    color={pushEnabled ? THEME.colors.primaryDark : THEME.colors.ink}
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
                      pushEnabled && { color: THEME.colors.ink },
                    ]}
                  >
                    {pushEnabled ? 'Pause Alerts' : 'Turn On Push'}
                  </Text>
                </ScaleButton>

                <TouchableOpacity
                  style={styles.testPushBtn}
                  onPress={handleSendTest}
                  disabled={testingPush}
                  activeOpacity={0.75}
                >
                  {testingPush ? (
                    <ActivityIndicator size="small" color={THEME.colors.ink} />
                  ) : (
                    <Text style={styles.testPushText}>Test Alert</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <View style={styles.emptyIconFrame}>
                <AppIcon name="bell-sleep" size={32} color={THEME.colors.inkMuted} />
              </View>
              <Text style={styles.emptyTitle}>No Notifications</Text>
              <Text style={styles.emptySub}>
                When you place an order or receive a promo, updates will appear here.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const iconCfg = getIconConfig(item.type);
            const isUnread = !item.is_read;
            return (
              <TouchableOpacity
                style={[styles.card, isUnread && styles.unreadCard]}
                onPress={() => handleNotificationPress(item)}
                activeOpacity={0.8}
              >
                <View style={[styles.iconBox, { backgroundColor: iconCfg.bg }]}>
                  <AppIcon name={iconCfg.name} size={20} color={iconCfg.color} />
                </View>
                <View style={styles.cardBody}>
                  <View style={styles.titleRow}>
                    <Text style={[styles.title, isUnread && styles.titleUnread]} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text style={styles.timeText}>{formatDate(item.created_at)}</Text>
                  </View>
                  <Text style={styles.body}>{item.body}</Text>
                  {isUnread ? <Text style={styles.unreadLabel}>New</Text> : null}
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
  container: { flex: 1, backgroundColor: THEME.colors.canvas },
  readAllBtn: {
    width: THEME.hitTarget,
    height: THEME.hitTarget,
    borderRadius: THEME.radius.md,
    backgroundColor: THEME.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { padding: 16, paddingBottom: 40 },
  pushCard: {
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.lg,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...CARD_SHADOW,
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
    borderRadius: 12,
    backgroundColor: THEME.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pushTitle: {
    fontFamily: THEME.font,
    fontSize: rf(16.5),
    fontWeight: '800',
    color: THEME.colors.ink,
  },
  pushSub: {
    fontFamily: THEME.font,
    fontSize: rf(14),
    color: THEME.colors.inkMuted,
    marginTop: 2,
    lineHeight: rlh(20),
  },
  pushBtnRow: { flexDirection: 'row', gap: 10 },
  pushToggleBtn: {
    flex: 1,
    height: IS_NATIVE_MOBILE ? 50 : 46,
    borderRadius: THEME.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pushEnableBtn: { backgroundColor: THEME.colors.primary },
  pushPauseBtn: { backgroundColor: THEME.colors.canvasAlt },
  pushToggleText: {
    fontFamily: THEME.font,
    color: THEME.colors.white,
    fontSize: rf(15),
    fontWeight: '700',
  },
  testPushBtn: {
    paddingHorizontal: 16,
    height: IS_NATIVE_MOBILE ? 50 : 46,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.colors.surface,
  },
  testPushText: {
    fontFamily: THEME.font,
    color: THEME.colors.ink,
    fontSize: rf(15),
    fontWeight: '700',
  },
  emptyBox: { alignItems: 'center', paddingTop: 64, paddingHorizontal: 28 },
  emptyIconFrame: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...CARD_SHADOW,
  },
  emptyTitle: {
    fontFamily: THEME.font,
    fontSize: rf(19),
    fontWeight: '800',
    color: THEME.colors.ink,
    marginTop: 16,
  },
  emptySub: {
    fontFamily: THEME.font,
    fontSize: rf(15),
    color: THEME.colors.inkMuted,
    marginTop: 6,
    textAlign: 'center',
    lineHeight: rlh(22),
    maxWidth: 310,
  },
  card: {
    flexDirection: 'row',
    backgroundColor: THEME.colors.surface,
    padding: 15,
    borderRadius: THEME.radius.lg,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...CARD_SHADOW,
  },
  unreadCard: {
    borderColor: THEME.colors.primaryBorder,
    backgroundColor: '#F6FEF9',
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  cardBody: { flex: 1, minWidth: 0 },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  title: {
    fontFamily: THEME.font,
    fontSize: rf(16),
    fontWeight: '700',
    color: THEME.colors.ink,
    flex: 1,
    minWidth: 0,
  },
  titleUnread: {
    fontWeight: '800',
  },
  body: {
    fontFamily: THEME.font,
    fontSize: rf(14.5),
    color: THEME.colors.inkSecondary,
    lineHeight: rlh(21),
  },
  timeText: {
    fontFamily: THEME.font,
    fontSize: rf(13),
    color: THEME.colors.inkSubtle,
    fontWeight: '600',
    flexShrink: 0,
    ...TABULAR_NUMS,
  },
  unreadLabel: {
    fontFamily: THEME.font,
    fontSize: rf(12),
    fontWeight: '700',
    color: THEME.colors.primaryDark,
    marginTop: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
});
