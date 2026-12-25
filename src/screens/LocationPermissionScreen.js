import React, { useState, useEffect, useCallback, useContext } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Image,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '../navigation/Navigator';
import { FeedbackContext } from '../context/FeedbackContext';
import { getZones } from '../api/client';
import AppIcon from '../components/AppIcon';
import ScaleButton from '../components/ScaleButton';
import { THEME, TABULAR_NUMS, rf, rlh, IS_NATIVE_MOBILE } from '../constants/theme';
import locationHeroImg from '../assets/images/location_bamenda_aerial_1798187809325.jpg';

const ONBOARDING_DONE_KEY = 'zamdey_onboarding_v1_done';
const ONBOARDING_SLIDES_KEY = 'zamdey_onboarding_v1_slides_seen';

const toImageSource = (asset) => (typeof asset === 'string' ? { uri: asset } : asset);

export default function LocationPermissionScreen() {
  const navigation = useNavigation();
  const feedback = useContext(FeedbackContext);
  const [zones, setZones] = useState([]);
  const [zonesLoading, setZonesLoading] = useState(true);
  const [selectedZoneId, setSelectedZoneId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [saving, setSaving] = useState(false);
  const [imgError, setImgError] = useState(false);

  const fetchZones = useCallback(async (notify = false) => {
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
      if (notify) {
        feedback?.showToast?.(
          validZones.length > 0 ? `${validZones.length} zones loaded` : 'No zones available yet',
          validZones.length > 0 ? 'success' : 'warning',
        );
      }
    } finally {
      setZonesLoading(false);
    }
  }, [feedback]);

  useEffect(() => {
    fetchZones(false);
  }, [fetchZones]);

  const filteredZones = zones.filter((z) =>
    String(z.name || '')
      .toLowerCase()
      .includes(searchQuery.trim().toLowerCase()),
  );

  const selectedZone = zones.find((z) => String(z.id) === String(selectedZoneId)) || null;

  const handleSelectZone = (zone) => {
    const idStr = String(zone.id);
    if (String(selectedZoneId) === idStr) return;
    setSelectedZoneId(idStr);
    const feeNum = Number(zone.delivery_fee || 0);
    feedback?.showToast?.(zone.name, 'info', {
      subtitle: feeNum === 0 ? 'Free delivery in this zone' : `Delivery fee · ${feeNum.toLocaleString()} XAF`,
      duration: 1800,
    });
  };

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
      feedback?.showToast?.(`Delivering to ${selectedZone.name}`, 'success');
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
    feedback?.showToast?.('Zone setup skipped', 'info', {
      subtitle: 'Pick your quarter anytime from Home',
    });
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
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.heroBanner}>
          <View style={styles.heroFallback}>
            <AppIcon name="map-marker" size={44} color="rgba(236, 253, 245, 0.35)" />
          </View>
          {!imgError && (
            <Image
              source={toImageSource(locationHeroImg)}
              style={styles.heroImg}
              resizeMode="cover"
              accessibilityLabel="Golden-hour view of a lush highland neighborhood in Cameroon"
              onError={() => setImgError(true)}
            />
          )}
          <View style={styles.topScrim} pointerEvents="none" />
          <View style={styles.bottomScrim} pointerEvents="none" />

          <View style={styles.topBar}>
            <TouchableOpacity
              onPress={handleBack}
              style={styles.glassCircleBtn}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Back"
            >
              <AppIcon name="chevron-left" size={22} color="#FFFFFF" />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleSkip}
              style={styles.glassSkipBtn}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Skip zone setup"
            >
              <Text style={styles.glassSkipText}>Skip</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.heroCopy}>
            <Text style={styles.heroKicker}>Final step · Bamenda & Bambilli</Text>
            <Text style={styles.heroTitle}>Where should we deliver?</Text>
            <Text style={styles.heroSubtitle}>
              Pick your quarter for approved kitchens and accurate fees.
            </Text>
          </View>
        </View>

        <View style={styles.bodySheet}>
          {zones.length > 2 && (
            <View style={[styles.searchWrap, searchFocused && styles.searchWrapFocused]}>
              <AppIcon
                name="magnify"
                size={18}
                color={searchFocused ? THEME.colors.primaryDark : THEME.colors.inkSubtle}
              />
              <TextInput
                style={styles.searchInput}
                placeholder="Search quarters or streets"
                placeholderTextColor={THEME.colors.inkSubtle}
                value={searchQuery}
                onChangeText={setSearchQuery}
                returnKeyType="search"
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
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
              <Text style={styles.sectionCount}>{filteredZones.length} available</Text>
            )}
          </View>

          {zonesLoading ? (
            <View style={styles.stateCard}>
              <ActivityIndicator color={THEME.colors.primary} size="small" />
              <Text style={styles.stateText}>Loading active delivery zones...</Text>
            </View>
          ) : zones.length === 0 ? (
            <View style={styles.stateCard}>
              <AppIcon name="wifi-off" size={30} color={THEME.colors.inkSubtle} />
              <Text style={styles.stateTitle}>Zones unavailable</Text>
              <Text style={styles.stateText}>
                Check your connection and retry, or skip to explore now.
              </Text>
              <TouchableOpacity
                onPress={() => fetchZones(true)}
                style={styles.retryBtn}
                activeOpacity={0.8}
              >
                <Text style={styles.retryText}>Try again</Text>
              </TouchableOpacity>
            </View>
          ) : filteredZones.length === 0 ? (
            <View style={styles.stateCard}>
              <AppIcon name="map-marker-off" size={30} color={THEME.colors.inkSubtle} />
              <Text style={styles.stateTitle}>No matching quarter</Text>
              <Text style={styles.stateText}>
                Try another neighborhood name or clear your search.
              </Text>
            </View>
          ) : (
            <View style={styles.groupedList}>
              {filteredZones.map((zone, idx) => {
                const idStr = String(zone.id);
                const isSelected = String(selectedZoneId) === idStr;
                const feeNum = Number(zone.delivery_fee || 0);
                return (
                  <TouchableOpacity
                    key={idStr}
                    style={[styles.zoneRow, idx > 0 && styles.rowDivider]}
                    onPress={() => handleSelectZone(zone)}
                    activeOpacity={0.7}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: isSelected }}
                  >
                    <View
                      style={[
                        styles.zoneIcon,
                        isSelected && styles.zoneIconSelected,
                      ]}
                    >
                      <AppIcon
                        name="map-marker"
                        size={18}
                        color={isSelected ? '#FFFFFF' : THEME.colors.primaryDark}
                        filled={isSelected}
                      />
                    </View>

                    <View style={styles.zoneCopy}>
                      <Text style={styles.zoneName} numberOfLines={1}>
                        {zone.name}
                      </Text>
                      <Text style={styles.zoneMeta}>
                        {feeNum === 0 ? 'Free delivery' : `${feeNum.toLocaleString()} XAF delivery`}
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
              activeOpacity={0.7}
            >
              <AppIcon name="map" size={16} color={THEME.colors.inkSecondary} />
              <Text style={styles.directoryLinkText}>Browse full zone directory</Text>
              <AppIcon name="chevron-right" size={16} color={THEME.colors.inkSubtle} />
            </TouchableOpacity>
          )}
        </View>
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F2F4F7',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 28,
  },
  heroBanner: {
    height: 286,
    position: 'relative',
    backgroundColor: '#0B2836',
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  heroFallback: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroImg: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  topScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 92,
    ...(Platform.OS === 'web'
      ? {
          backgroundImage:
            'linear-gradient(180deg, rgba(6, 20, 30, 0.56) 0%, rgba(6, 20, 30, 0) 100%)',
        }
      : { backgroundColor: 'rgba(6, 20, 30, 0.24)' }),
  },
  bottomScrim: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 176,
    ...(Platform.OS === 'web'
      ? {
          backgroundImage:
            'linear-gradient(0deg, rgba(6, 20, 30, 0.86) 0%, rgba(6, 20, 30, 0.42) 55%, rgba(6, 20, 30, 0) 100%)',
        }
      : { backgroundColor: 'rgba(6, 20, 30, 0.5)' }),
  },
  topBar: {
    marginTop: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 4,
  },
  glassCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(7, 24, 34, 0.44)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    ...(Platform.OS === 'web'
      ? {
          backdropFilter: 'blur(18px) saturate(160%)',
          WebkitBackdropFilter: 'blur(18px) saturate(160%)',
        }
      : {}),
  },
  glassSkipBtn: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(7, 24, 34, 0.44)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    ...(Platform.OS === 'web'
      ? {
          backdropFilter: 'blur(18px) saturate(160%)',
          WebkitBackdropFilter: 'blur(18px) saturate(160%)',
        }
      : {}),
  },
  glassSkipText: {
    fontFamily: THEME.font,
    fontSize: rf(14),
    fontWeight: '600',
    color: '#FFFFFF',
  },
  heroCopy: {
    paddingHorizontal: 22,
    paddingBottom: 38,
    zIndex: 3,
  },
  heroKicker: {
    fontFamily: THEME.font,
    fontSize: rf(12.5),
    fontWeight: '600',
    color: 'rgba(209, 250, 229, 0.94)',
    letterSpacing: 0.2,
    marginBottom: 6,
  },
  heroTitle: {
    fontFamily: THEME.font,
    fontSize: rf(27),
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.6,
    lineHeight: rlh(33),
    marginBottom: 5,
  },
  heroSubtitle: {
    fontFamily: THEME.font,
    fontSize: rf(14.5),
    fontWeight: '500',
    color: 'rgba(241, 245, 249, 0.88)',
    lineHeight: rlh(20.5),
  },
  bodySheet: {
    backgroundColor: '#F2F4F7',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    marginTop: -22,
    paddingHorizontal: 18,
    paddingTop: 20,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingLeft: 14,
    paddingRight: 6,
    height: 46,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(10, 37, 51, 0.06)',
  },
  searchWrapFocused: {
    borderColor: THEME.colors.primary,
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
    paddingHorizontal: 4,
    marginBottom: 10,
  },
  sectionTitle: {
    fontFamily: THEME.font,
    fontSize: rf(13.5),
    fontWeight: '700',
    color: THEME.colors.inkSecondary,
  },
  sectionCount: {
    fontFamily: THEME.font,
    fontSize: rf(13),
    fontWeight: '500',
    color: THEME.colors.inkMuted,
    ...TABULAR_NUMS,
  },
  groupedList: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? {
          boxShadow: '0 1px 3px rgba(10, 37, 51, 0.05)',
        }
      : {}),
  },
  zoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: IS_NATIVE_MOBILE ? 68 : 64,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
  },
  rowDivider: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(10, 37, 51, 0.06)',
  },
  zoneIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: THEME.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 13,
  },
  zoneIconSelected: {
    backgroundColor: THEME.colors.primary,
  },
  zoneCopy: {
    flex: 1,
    minWidth: 0,
    paddingRight: 10,
  },
  zoneName: {
    fontFamily: THEME.font,
    fontSize: rf(15.5),
    fontWeight: '700',
    color: THEME.colors.ink,
    letterSpacing: -0.2,
  },
  zoneMeta: {
    fontFamily: THEME.font,
    fontSize: rf(13),
    fontWeight: '500',
    color: THEME.colors.inkMuted,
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
    backgroundColor: '#FFFFFF',
  },
  radioOuterSelected: {
    borderColor: THEME.colors.primary,
    backgroundColor: THEME.colors.primary,
  },
  stateCard: {
    paddingVertical: 34,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
  },
  stateTitle: {
    fontFamily: THEME.font,
    fontSize: rf(16),
    fontWeight: '700',
    color: THEME.colors.ink,
    marginTop: 10,
  },
  stateText: {
    fontFamily: THEME.font,
    fontSize: rf(13.5),
    color: THEME.colors.inkMuted,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: rlh(19.5),
  },
  retryBtn: {
    marginTop: 14,
    minHeight: 42,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: THEME.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: {
    fontFamily: THEME.font,
    fontSize: rf(14),
    fontWeight: '700',
    color: THEME.colors.primaryDark,
  },
  directoryLink: {
    marginTop: 16,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  directoryLinkText: {
    fontFamily: THEME.font,
    fontSize: rf(14),
    fontWeight: '600',
    color: THEME.colors.inkSecondary,
  },
  footer: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 20,
    backgroundColor: Platform.OS === 'web' ? 'rgba(242, 244, 247, 0.88)' : '#F2F4F7',
    borderTopWidth: 1,
    borderTopColor: 'rgba(10, 37, 51, 0.06)',
    ...(Platform.OS === 'web'
      ? {
          backdropFilter: 'blur(20px) saturate(160%)',
          WebkitBackdropFilter: 'blur(20px) saturate(160%)',
        }
      : {}),
  },
  confirmBtn: {
    backgroundColor: THEME.colors.ink,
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
    fontSize: rf(15.5),
    fontWeight: '700',
    letterSpacing: -0.2,
    flexShrink: 1,
  },
});
