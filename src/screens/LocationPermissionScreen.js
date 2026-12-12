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

const COLORS = {
  primary: '#00B14F',
  dark: '#0A2533',
  background: '#FFFFFF',
  gray: '#64748B',
  lightGray: '#F1F5F9',
  accent: '#D1FAE5',
};

const LiveLocationIllustration = () => {
  const pulse = useRef(new Animated.Value(0)).current;
  const bounce = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const pLoop = Animated.loop(
      Animated.timing(pulse, { toValue: 1, duration: 2000, useNativeDriver: false }),
    );
    const bLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(bounce, { toValue: -10, duration: 900, useNativeDriver: false }),
        Animated.timing(bounce, { toValue: 0, duration: 900, useNativeDriver: false }),
      ]),
    );
    pLoop.start();
    bLoop.start();
    return () => {
      pLoop.stop();
      bLoop.stop();
    };
  }, [pulse, bounce]);

  const ringScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.9] });
  const ringOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.8, 0] });

  return (
    <View style={illStyles.container}>
      <Animated.View
        style={[
          illStyles.ring,
          { transform: [{ scale: ringScale }], opacity: ringOpacity },
        ]}
      />
      <View style={illStyles.baseCircle}>
        <AppIcon name="map" size={30} color={COLORS.primary} />
      </View>
      <Animated.View style={[illStyles.pinContainer, { transform: [{ translateY: bounce }] }]}>
        <View style={illStyles.pinHead}>
          <AppIcon name="silverware-fork-knife" size={22} color="#FFFFFF" />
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
        JSON.stringify({ address: zone.name, zone_id: String(zone.id), delivery_fee: zone.delivery_fee }),
      ],
      ['hasOpenedApp', 'true'],
      ['hasSeenOnboarding', 'true'],
    ]);
    setTimeout(() => {
      setLoading(false);
      navigation.replace('MainTabs');
    }, 300);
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
        <TouchableOpacity onPress={handleBackToPortal} style={styles.backBtn}>
          <AppIcon name="arrow-left" size={20} color={COLORS.dark} />
        </TouchableOpacity>
      </View>

      <View style={styles.content}>
        <View style={styles.illustrationWrapper}>
          <LiveLocationIllustration />
        </View>

        <View style={styles.textBlock}>
          <Text style={styles.title}>Select Your Delivery Zone</Text>
          <Text style={styles.subText}>
            Pick an active quarter configured in our delivery network to browse approved local kitchens.
          </Text>
        </View>

        <View style={styles.btnContainer}>
          <TouchableOpacity
            style={styles.mainBtn}
            onPress={() => {
              fetchZones();
              setShowModal(true);
            }}
            activeOpacity={0.85}
          >
            <AppIcon name="map-marker-radius" size={20} color="#FFFFFF" />
            <Text style={styles.mainBtnText}>
              {zones.length > 0 ? `Choose From ${zones.length} Active Zones` : 'Select My Zone'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => navigation.navigate('ManualLocation')}
          >
            <Text style={styles.secondaryBtnText}>Search Zones Manually</Text>
          </TouchableOpacity>

          {loading && (
            <View style={{ marginTop: 18, alignItems: 'center' }}>
              <ActivityIndicator color={COLORS.primary} />
              <Text style={{ color: COLORS.gray, fontSize: 12, marginTop: 6 }}>
                Loading approved kitchens...
              </Text>
            </View>
          )}
        </View>
      </View>

      <Modal visible={showModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Active Delivery Zones</Text>
              <TouchableOpacity onPress={() => setShowModal(false)}>
                <AppIcon name="close" size={24} color={COLORS.dark} />
              </TouchableOpacity>
            </View>

            {zonesLoading ? (
              <View style={{ padding: 36, alignItems: 'center' }}>
                <ActivityIndicator color={COLORS.primary} size="large" />
              </View>
            ) : zones.length === 0 ? (
              <View style={{ padding: 36, alignItems: 'center' }}>
                <AppIcon name="wifi-off" size={40} color={COLORS.gray} />
                <Text style={{ color: COLORS.gray, textAlign: 'center', marginTop: 10 }}>
                  No active zones returned from the backend right now.
                </Text>
                <TouchableOpacity onPress={fetchZones} style={{ marginTop: 14 }}>
                  <Text style={{ color: COLORS.primary, fontWeight: '800' }}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <FlatList
                data={zones}
                keyExtractor={(item) => item.id.toString()}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.zoneItem}
                    onPress={() => handleSelectZone(item)}
                  >
                    <View style={styles.zoneIcon}>
                      <AppIcon name="map-marker" size={20} color={COLORS.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.zoneName}>{item.name}</Text>
                      <Text style={styles.zoneFee}>
                        Delivery: {Number(item.delivery_fee || 0).toLocaleString()} XAF
                      </Text>
                    </View>
                    <AppIcon name="chevron-right" size={20} color={COLORS.gray} />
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
  container: { width: 180, height: 180, alignItems: 'center', justifyContent: 'center' },
  baseCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  pinContainer: { position: 'absolute', top: 20, alignItems: 'center' },
  pinHead: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  topRow: { paddingHorizontal: 20, paddingTop: 14 },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.lightGray,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { flex: 1, padding: 28, alignItems: 'center', justifyContent: 'center' },
  illustrationWrapper: { marginBottom: 24 },
  textBlock: { alignItems: 'center', marginBottom: 36 },
  title: {
    fontSize: 26,
    fontWeight: '900',
    color: COLORS.dark,
    marginBottom: 10,
    textAlign: 'center',
  },
  subText: { fontSize: 15, color: COLORS.gray, textAlign: 'center', lineHeight: 22 },
  btnContainer: { width: '100%' },
  mainBtn: {
    backgroundColor: COLORS.primary,
    height: 54,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 12,
  },
  mainBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  secondaryBtn: { paddingVertical: 12, alignItems: 'center' },
  secondaryBtnText: { color: COLORS.dark, fontSize: 14, fontWeight: '700' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    width: '100%',
    maxWidth: 440,
    maxHeight: '72%',
    padding: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.lightGray,
    paddingBottom: 14,
  },
  modalTitle: { fontSize: 19, fontWeight: '800', color: COLORS.dark },
  zoneItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  zoneIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F0FDF4',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  zoneName: { fontSize: 15, fontWeight: '700', color: COLORS.dark },
  zoneFee: { fontSize: 12, color: COLORS.gray, marginTop: 2 },
});
