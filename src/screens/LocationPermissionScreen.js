import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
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

const ONBOARDING_DONE_KEY = 'zamdey_onboarding_v1_done';
const ONBOARDING_SLIDES_KEY = 'zamdey_onboarding_v1_slides_seen';

const LocationHero = () => {
  const pulse = useRef(new Animated.Value(0)).current;
  const float = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const pLoop = Animated.loop(
      Animated.timing(pulse, { toValue: 1, duration: 2200, useNativeDriver: false }),
    );
    const fLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(float, { toValue: -5, duration: 1000, useNativeDriver: false }),
        Animated.timing(float, { toValue: 0, duration: 1000, useNativeDriver: false }),
      ]),
    );
    pLoop.start();
    fLoop.start();
    return () => {
      pLoop.stop();
      fLoop.stop();
    };
  }, [pulse, float]);

  const ringScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.55] });
  const ringOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] });

  return (
    <View style={heroStyles.wrap}>
      <Animated.View
        style={[
          heroStyles.ring,
          { transform: [{ scale: ringScale }], opacity: ringOpacity },
        ]}
      />
      <View style={heroStyles.baseCircle}>
        <Animated.View style={{ transform: [{ translateY: float }] }}>
          <AppIcon name="map-marker" size={30} color={THEME.colors.primaryDark} filled />
        </Animated.View>
      </View>
    </View>
  );
};

export default function LocationPermissionScreen() {
  const navigation = useNavigation();
  const [zones, setZones] = useState([]);
  const [zonesLoading, setZonesLoading] = useState(true);
  const [selectedZoneId, setSelectedZoneId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchZones = useCallback(async () => {
    setZonesLoading(true);
    try {
      const [data, savedRaw] = await Promise.all([
        getZones(),
        AsyncStorage.getItem('userLocation').catch(() => null),
      ]);
      const validZones = Array.isArray(data) ? data : [];
      setZones(validZones);

      let initialId = null;
      if (savedRaw) {
        try {
          const parsed = JSON.parse(savedRaw);
          if (parsed?.zone_id && validZones.some((z) => String(z.id) === String(parsed.zone_id))) {
            initialId = String(parsed.zone_id);
          }
        } catch {
          // ignore corrupt saved value
        }
      }
      if (!initialId && validZones.length > 0) {
        initialId = String(validZones[0].id);
      }
      setSelectedZoneId(initialId);
    } finally {
      setZonesLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchZones();
  }, [fetchZones]);

  const filteredZones = zones.filter((z) =>
    String(z.name || '')
      .toLowerCase()
      .includes(searchQuery.trim().toLowerCase()),
  );

  const selectedZone = zones.find((z) => String(z.id) === String(selectedZoneId)) || null;

  const handleConfirmZone = async () => {
    if (!selectedZone || saving) return;
    setSaving(true);
    try {
      await AsyncStorage.multiSet([
        [
          'userLocation',
          JSON.stringify({
            address: selectedZone.name,
            zone_id: String(selectedZone.id),
            delivery_fee: selectedZone.delivery_fee,
          }),
        ],
        ['hasOpenedApp', 'true'],
        ['hasSeenOnboarding', 'true'],
        [ONBOARDING_SLIDES_KEY, 'true'],
        [ONBOARDING_DONE_KEY, 'true'],
      ]);
      navigation.replace('MainTabs');
    } finally {
      setSaving(false);
    }
  };

  const handleSkip = async () => {
    await AsyncStorage.multiSet([
      ['hasOpenedApp', 'true'],
      ['hasSeenOnboarding', 'true'],
      [ONBOARDING_SLIDES_KEY, 'true'],
      [ONBOARDING_DONE_KEY, 'true'],
    ]);
    navigation.replace('MainTabs');
  };

  const handleBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.replace('Onboarding');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={handleBack}
          style={styles.backBtn}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <AppIcon name="arrow-left" size={20} color={THEME.colors.ink} />
        </TouchableOpacity>

        <Text style={styles.stepLabel}>Final step · Delivery zone</Text>

        <TouchableOpacity
          onPress={handleSkip}
          style={styles.skipBtn}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Skip zone setup"
        >
          <Text style={styles.skipText}>Skip</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.heroBlock}>
          <LocationHero />
          <Text style={styles.title}>Where should we deliver?</Text>
          <Text style={styles.subtitle}>
            Choose your quarter so we can show approved kitchens and exact delivery fees.
          </Text>
        </View>

        {zones.length > 3 && (
          <View style={styles.searchWrap}>
            <AppIcon name="magnify" size={19} color={THEME.colors.inkSubtle} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search quarters or neighborhoods..."
              placeholderTextColor={THEME.colors.inkSubtle}
              value={searchQuery}
              onChangeText={setSearchQuery}
              returnKeyType="search"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity
                onPress={() => setSearchQuery('')}
                style={styles.clearBtn}
                accessibilityLabel="Clear zone search"
              >
                <AppIcon name="close-circle" size={18} color={THEME.colors.inkSubtle} />
              </TouchableOpacity>
            )}
          </View>
        )}

        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>Active delivery zones</Text>
          {!zonesLoading && zones.length > 0 && (
            <Text style={styles.sectionCount}>
              {filteredZones.length} available
            </Text>
          )}
        </View>

        {zonesLoading ? (
          <View style={styles.stateBox}>
            <ActivityIndicator color={THEME.colors.primary} size="large" />
            <Text style={styles.stateText}>Loading serviced zones...</Text>
          </View>
        ) : zones.length === 0 ? (
          <View style={styles.stateBox}>
            <AppIcon name="wifi-off" size={34} color={THEME.colors.inkSubtle} />
            <Text style={styles.stateTitle}>Unable to load zones</Text>
            <Text style={styles.stateText}>
              Check your connection and retry, or skip to browse right away.
            </Text>
            <TouchableOpacity
              onPress={fetchZones}
              style={styles.retryBtn}
              activeOpacity={0.8}
            >
              <Text style={styles.retryText}>Try again</Text>
            </TouchableOpacity>
          </View>
        ) : filteredZones.length === 0 ? (
          <View style={styles.stateBox}>
            <AppIcon name="map-marker-off" size={34} color={THEME.colors.inkSubtle} />
            <Text style={styles.stateTitle}>No matching zone</Text>
            <Text style={styles.stateText}>
              Try another quarter name or clear your search filter.
            </Text>
          </View>
        ) : (
          <View style={styles.zonesList}>
            {filteredZones.map((zone) => {
              const idStr = String(zone.id);
              const isSelected = String(selectedZoneId) === idStr;
              const feeNum = Number(zone.delivery_fee || 0);
              return (
                <TouchableOpacity
                  key={idStr}
                  style={[styles.zoneCard, isSelected && styles.zoneCardSelected]}
                  onPress={() => setSelectedZoneId(idStr)}
                  activeOpacity={0.8}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: isSelected }}
                >
                  <View
                    style={[
                      styles.zoneIconCircle,
                      isSelected && styles.zoneIconCircleSelected,
                    ]}
                  >
                    <AppIcon
                      name={isSelected ? 'map-marker' : 'map-marker-outline'}
                      size={20}
                      color={isSelected ? '#FFFFFF' : THEME.colors.primaryDark}
                      filled={isSelected}
                    />
                  </View>

                  <View style={styles.zoneCopy}>
                    <Text style={styles.zoneName} numberOfLines={1}>
                      {zone.name}
                    </Text>
                    <Text style={styles.zoneMeta}>
                      Delivery · {feeNum === 0 ? 'Free' : `${feeNum.toLocaleString()} XAF`}
                    </Text>
                  </View>

                  <View style={[styles.radioOuter, isSelected && styles.radioOuterSelected]}>
                    {isSelected && <AppIcon name="check" size={14} color="#FFFFFF" />}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {zones.length > 0 && (
          <TouchableOpacity
            style={styles.directoryLink}
            onPress={() => navigation.navigate('ManualLocation')}
            activeOpacity={0.75}
          >
            <AppIcon name="magnify" size={16} color={THEME.colors.inkSecondary} />
            <Text style={styles.directoryLinkText}>Search all zones manually</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <ScaleButton
          style={[
            styles.confirmBtn,
            (!selectedZone || saving) && styles.confirmBtnDisabled,
          ]}
          onPress={handleConfirmZone}
          disabled={!selectedZone || saving}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <>
              <Text style={styles.confirmBtnText} numberOfLines={1} ellipsizeMode="tail">
                {selectedZone ? `Deliver to ${selectedZone.name}` : 'Select a zone to continue'}
              </Text>
              {selectedZone && <AppIcon name="arrow-right" size={18} color="#FFFFFF" />}
            </>
          )}
        </ScaleButton>
      </View>
    </SafeAreaView>
  );
}

const heroStyles = StyleSheet.create({
  wrap: {
    width: 84,
    height: 84,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  ring: {
    position: 'absolute',
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 1.5,
    borderColor: THEME.colors.primary,
  },
  baseCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: THEME.colors.primarySoft,
    borderWidth: 1,
    borderColor: THEME.colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.colors.surface,
  },
  topBar: {
    height: 60,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.hairline,
  },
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
  stepLabel: {
    fontFamily: THEME.font,
    fontSize: rf(13.5),
    fontWeight: '700',
    color: THEME.colors.inkMuted,
  },
  skipBtn: {
    minWidth: THEME.hitTarget,
    minHeight: THEME.hitTarget,
    alignItems: 'flex-end',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  skipText: {
    fontFamily: THEME.font,
    fontSize: rf(15),
    fontWeight: '600',
    color: THEME.colors.inkMuted,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 22,
    paddingTop: 28,
    paddingBottom: 24,
  },
  heroBlock: {
    alignItems: 'center',
    marginBottom: 26,
  },
  title: {
    fontFamily: THEME.font,
    fontSize: rf(25.5),
    fontWeight: '800',
    color: THEME.colors.ink,
    letterSpacing: -0.5,
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontFamily: THEME.font,
    fontSize: rf(15),
    fontWeight: '400',
    color: THEME.colors.inkSecondary,
    lineHeight: rlh(22),
    textAlign: 'center',
    maxWidth: 320,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.canvas,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: THEME.radius.md,
    paddingLeft: 14,
    paddingRight: 6,
    height: 48,
    marginBottom: 20,
  },
  searchInput: {
    fontFamily: THEME.font,
    flex: 1,
    marginLeft: 10,
    fontSize: rf(15),
    fontWeight: '500',
    color: THEME.colors.ink,
  },
  clearBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    fontFamily: THEME.font,
    fontSize: rf(14),
    fontWeight: '700',
    color: THEME.colors.ink,
  },
  sectionCount: {
    fontFamily: THEME.font,
    fontSize: rf(13.5),
    fontWeight: '500',
    color: THEME.colors.inkMuted,
    ...TABULAR_NUMS,
  },
  stateBox: {
    paddingVertical: 38,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.colors.canvas,
    borderRadius: THEME.radius.lg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  stateTitle: {
    fontFamily: THEME.font,
    fontSize: rf(16.5),
    fontWeight: '700',
    color: THEME.colors.ink,
    marginTop: 10,
  },
  stateText: {
    fontFamily: THEME.font,
    fontSize: rf(14),
    color: THEME.colors.inkMuted,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: rlh(20),
  },
  retryBtn: {
    marginTop: 14,
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: {
    fontFamily: THEME.font,
    fontSize: rf(14.5),
    fontWeight: '700',
    color: THEME.colors.primaryDark,
  },
  zonesList: {
    gap: 10,
  },
  zoneCard: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: IS_NATIVE_MOBILE ? 70 : 66,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: THEME.radius.lg,
    borderWidth: 1.5,
    borderColor: THEME.colors.border,
    backgroundColor: THEME.colors.surface,
  },
  zoneCardSelected: {
    borderColor: THEME.colors.primary,
    backgroundColor: THEME.colors.primarySoft,
  },
  zoneIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: THEME.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 13,
  },
  zoneIconCircleSelected: {
    backgroundColor: THEME.colors.primary,
  },
  zoneCopy: {
    flex: 1,
    minWidth: 0,
    paddingRight: 10,
  },
  zoneName: {
    fontFamily: THEME.font,
    fontSize: rf(16),
    fontWeight: '700',
    color: THEME.colors.ink,
  },
  zoneMeta: {
    fontFamily: THEME.font,
    fontSize: rf(13.5),
    fontWeight: '500',
    color: THEME.colors.inkSecondary,
    marginTop: 2,
    ...TABULAR_NUMS,
  },
  radioOuter: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.colors.surface,
  },
  radioOuterSelected: {
    borderColor: THEME.colors.primary,
    backgroundColor: THEME.colors.primary,
  },
  directoryLink: {
    marginTop: 18,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  directoryLinkText: {
    fontFamily: THEME.font,
    fontSize: rf(14.5),
    fontWeight: '600',
    color: THEME.colors.inkSecondary,
  },
  footer: {
    paddingHorizontal: 22,
    paddingTop: 14,
    paddingBottom: 22,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.hairline,
    backgroundColor: THEME.colors.surface,
  },
  confirmBtn: {
    backgroundColor: THEME.colors.primary,
    height: IS_NATIVE_MOBILE ? 56 : 54,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    gap: 8,
  },
  confirmBtnDisabled: {
    backgroundColor: '#CBD5E1',
  },
  confirmBtnText: {
    fontFamily: THEME.font,
    color: '#FFFFFF',
    fontSize: rf(16),
    fontWeight: '700',
    flexShrink: 1,
  },
});
