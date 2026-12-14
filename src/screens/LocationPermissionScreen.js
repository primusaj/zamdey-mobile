import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Modal,
  TouchableOpacity,
  ActivityIndicator,
  SafeAreaView,
  Animated,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '../navigation/Navigator';
import { getZones } from '../api/client';
import AppIcon from '../components/AppIcon';
import ScaleButton from '../components/ScaleButton';
import { THEME, TABULAR_NUMS, rf, rlh, IS_NATIVE_MOBILE } from '../constants/theme';

const LiveLocationIllustration = () => {
  const pulse = useRef(new Animated.Value(0)).current;
  const bounce = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const pLoop = Animated.loop(
      Animated.timing(pulse, { toValue: 1, duration: 2200, useNativeDriver: false }),
    );
    const bLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(bounce, { toValue: -8, duration: 950, useNativeDriver: false }),
        Animated.timing(bounce, { toValue: 0, duration: 950, useNativeDriver: false }),
      ]),
    );
    pLoop.start();
    bLoop.start();
    return () => {
      pLoop.stop();
      bLoop.stop();
    };
  }, [pulse, bounce]);

  const ringScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.8] });
  const ringOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.65, 0] });

  return (
    <View style={illStyles.container}>
      <Animated.View
        style={[
          illStyles.ring,
          { transform: [{ scale: ringScale }], opacity: ringOpacity },
        ]}
      />
      <View style={illStyles.baseCircle}>
        <AppIcon name="map" size={28} color={THEME.colors.primaryDark} />
      </View>
      <Animated.View style={[illStyles.pinContainer, { transform: [{ translateY: bounce }] }]}>
        <View style={illStyles.pinHead}>
          <AppIcon name="silverware-fork-knife" size={20} color="#FFFFFF" />
        </View>
      </Animated.View>
    </View>
  );
};

export default function LocationPermissionScreen() {
  const navigation = useNavigation();
  const [loading, setLoading] = useState(false);
  const [zonesLoading, setZonesLoading] = useState(true);
  const [zones, setZones] = useState([]);
  const [showModal, setShowModal] = useState(false);

  const fetchZones = useCallback(async () => {
    setZonesLoading(true);
    try {
      const data = await getZones();
      setZones(Array.isArray(data) ? data : []);
    } finally {
      setZonesLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchZones();
  }, [fetchZones]);

  const handleSelectZone = async (zone) => {
    setShowModal(false);
    setLoading(true);
    await AsyncStorage.multiSet([
      [
        'userLocation',
        JSON.stringify({
          address: zone.name,
          zone_id: String(zone.id),
          delivery_fee: zone.delivery_fee,
        }),
      ],
      ['hasOpenedApp', 'true'],
      ['hasSeenOnboarding', 'true'],
    ]);
    setTimeout(() => {
      setLoading(false);
      navigation.replace('MainTabs');
    }, 260);
  };

  const handleBackToPortal = async () => {
    await AsyncStorage.multiSet([
      ['hasOpenedApp', 'true'],
      ['hasSeenOnboarding', 'true'],
    ]);
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.replace('MainTabs');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.topRow}>
        <TouchableOpacity
          onPress={handleBackToPortal}
          style={styles.backBtn}
          activeOpacity={0.75}
        >
          <AppIcon name="arrow-left" size={20} color={THEME.colors.ink} />
        </TouchableOpacity>
      </View>

      <View style={styles.content}>
        <View style={styles.illustrationWrapper}>
          <LiveLocationIllustration />
        </View>

        <View style={styles.textBlock}>
          <Text style={styles.title}>Select your delivery zone</Text>
          <Text style={styles.subText}>
            Choose your quarter so we can show approved kitchens and exact delivery fees near you.
          </Text>
        </View>

        <View style={styles.btnContainer}>
          <ScaleButton
            style={styles.mainBtn}
            onPress={() => {
              fetchZones();
              setShowModal(true);
            }}
          >
            <AppIcon name="map-marker-radius" size={19} color="#FFFFFF" />
            <Text style={styles.mainBtnText}>
              {zones.length > 0 ? `Choose from ${zones.length} active zones` : 'Select my zone'}
            </Text>
          </ScaleButton>

          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => navigation.navigate('ManualLocation')}
            activeOpacity={0.75}
          >
            <Text style={styles.secondaryBtnText}>Search zones manually</Text>
          </TouchableOpacity>

          {loading && (
            <View style={{ marginTop: 16, alignItems: 'center' }}>
              <ActivityIndicator color={THEME.colors.primary} />
              <Text style={styles.loadingHint}>Updating delivery zone...</Text>
            </View>
          )}
        </View>
      </View>

      <Modal visible={showModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Active delivery zones</Text>
              <TouchableOpacity
                onPress={() => setShowModal(false)}
                style={styles.modalCloseBtn}
                activeOpacity={0.75}
              >
                <AppIcon name="close" size={20} color={THEME.colors.ink} />
              </TouchableOpacity>
            </View>

            {zonesLoading ? (
              <View style={{ padding: 40, alignItems: 'center' }}>
                <ActivityIndicator color={THEME.colors.primary} size="large" />
              </View>
            ) : zones.length === 0 ? (
              <View style={{ padding: 36, alignItems: 'center' }}>
                <AppIcon name="wifi-off" size={38} color={THEME.colors.inkSubtle} />
                <Text style={styles.emptyModalText}>
                  No active zones returned right now.
                </Text>
                <TouchableOpacity onPress={fetchZones} style={styles.retryBtn}>
                  <Text style={styles.retryText}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <FlatList
                data={zones}
                keyExtractor={(item) => item.id.toString()}
                showsVerticalScrollIndicator={false}
                renderItem={({ item, index }) => (
                  <TouchableOpacity
                    style={[
                      styles.zoneItem,
                      index === zones.length - 1 && { borderBottomWidth: 0 },
                    ]}
                    onPress={() => handleSelectZone(item)}
                    activeOpacity={0.75}
                  >
                    <View style={styles.zoneIcon}>
                      <AppIcon name="map-marker" size={19} color={THEME.colors.primaryDark} />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.zoneName}>{item.name}</Text>
                      <Text style={styles.zoneFee}>
                        Delivery ·{' '}
                        {Number(item.delivery_fee || 0) === 0
                          ? 'Free'
                          : `${Number(item.delivery_fee || 0).toLocaleString()} XAF`}
                      </Text>
                    </View>
                    <AppIcon name="chevron-right" size={18} color={THEME.colors.inkSubtle} />
                  </TouchableOpacity>
                )}
              />
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const illStyles = StyleSheet.create({
  container: { width: 170, height: 170, alignItems: 'center', justifyContent: 'center' },
  baseCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: THEME.colors.primarySoft,
    borderWidth: 1,
    borderColor: THEME.colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 1.5,
    borderColor: THEME.colors.primary,
  },
  pinContainer: { position: 'absolute', top: 18, alignItems: 'center' },
  pinHead: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: THEME.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.colors.surface },
  topRow: { paddingHorizontal: 16, paddingTop: 12 },
  backBtn: {
    width: THEME.hitTarget,
    height: THEME.hitTarget,
    borderRadius: THEME.radius.md,
    backgroundColor: THEME.colors.canvas,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { flex: 1, paddingHorizontal: 28, alignItems: 'center', justifyContent: 'center' },
  illustrationWrapper: { marginBottom: 20 },
  textBlock: { alignItems: 'center', marginBottom: 32 },
  title: {
    fontFamily: THEME.font,
    fontSize: rf(27),
    fontWeight: '800',
    color: THEME.colors.ink,
    marginBottom: 10,
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  subText: {
    fontFamily: THEME.font,
    fontSize: rf(16),
    color: THEME.colors.inkMuted,
    textAlign: 'center',
    lineHeight: rlh(23),
  },
  btnContainer: { width: '100%' },
  mainBtn: {
    backgroundColor: THEME.colors.primary,
    height: IS_NATIVE_MOBILE ? 58 : 54,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 10,
  },
  mainBtnText: {
    fontFamily: THEME.font,
    color: '#FFFFFF',
    fontSize: rf(16.5),
    fontWeight: '700',
  },
  secondaryBtn: {
    minHeight: THEME.hitTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontFamily: THEME.font,
    color: THEME.colors.ink,
    fontSize: rf(15.5),
    fontWeight: '700',
  },
  loadingHint: {
    fontFamily: THEME.font,
    color: THEME.colors.inkMuted,
    fontSize: rf(14),
    marginTop: 6,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 37, 51, 0.52)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: THEME.colors.surface,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    width: '100%',
    maxWidth: 440,
    maxHeight: '72%',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: THEME.colors.border,
    alignSelf: 'center',
    marginBottom: 14,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.hairline,
    paddingBottom: 12,
  },
  modalTitle: {
    fontFamily: THEME.font,
    fontSize: rf(20),
    fontWeight: '800',
    color: THEME.colors.ink,
  },
  modalCloseBtn: {
    width: THEME.hitTarget,
    height: THEME.hitTarget,
    borderRadius: THEME.radius.md,
    backgroundColor: THEME.colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyModalText: {
    fontFamily: THEME.font,
    color: THEME.colors.inkMuted,
    textAlign: 'center',
    marginTop: 10,
    fontSize: rf(15.5),
  },
  retryBtn: {
    minHeight: IS_NATIVE_MOBILE ? 48 : 44,
    justifyContent: 'center',
    paddingHorizontal: 16,
    marginTop: 8,
  },
  retryText: {
    fontFamily: THEME.font,
    color: THEME.colors.primaryDark,
    fontWeight: '700',
    fontSize: rf(15.5),
  },
  zoneItem: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: IS_NATIVE_MOBILE ? 68 : 64,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.hairline,
  },
  zoneIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: THEME.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  zoneName: {
    fontFamily: THEME.font,
    fontSize: rf(16.5),
    fontWeight: '700',
    color: THEME.colors.ink,
  },
  zoneFee: {
    fontFamily: THEME.font,
    fontSize: rf(14),
    color: THEME.colors.inkMuted,
    marginTop: 2,
    ...TABULAR_NUMS,
  },
});
