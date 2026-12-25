import React, { useState, useEffect, useCallback, useContext } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Image,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '../navigation/Navigator';
import { FeedbackContext } from '../context/FeedbackContext';
import { getZones } from '../api/client';
import AppIcon from '../components/AppIcon';
import ScreenHeader from '../components/ScreenHeader';
import GradientBox from '../components/GradientBox';
import { KeyboardSafeView, dismissKeyboard } from '../components/KeyboardUX';
import { THEME, TABULAR_NUMS, rf, rlh, IS_NATIVE_MOBILE } from '../constants/theme';
import streetHeroImg from '../assets/images/manual_zones_street_1798187809739.jpg';

const toImageSource = (asset) => (typeof asset === 'string' ? { uri: asset } : asset);

export default function ManualLocationScreen() {
  const navigation = useNavigation();
  const feedback = useContext(FeedbackContext);
  const [searchText, setSearchText] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [zones, setZones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [imgError, setImgError] = useState(false);

  const loadZones = useCallback(async (showFeedback = false) => {
    setLoading(true);
    try {
      const data = await getZones();
      const list = Array.isArray(data) ? data : [];
      setZones(list);
      if (showFeedback) {
        feedback?.showToast?.('Zones refreshed', 'success', {
          subtitle: `${list.length} active quarters ready`,
          duration: 1900,
        });
      }
    } finally {
      setLoading(false);
    }
  }, [feedback]);

  useEffect(() => {
    loadZones(false);
  }, [loadZones]);

  const handleSave = async (zone) => {
    if (!zone || !zone.id || !zone.name) return;
    const locObj = {
      address: zone.name,
      zone_id: String(zone.id),
      delivery_fee: zone.delivery_fee,
    };
    await AsyncStorage.multiSet([
      ['userLocation', JSON.stringify(locObj)],
      ['hasOpenedApp', 'true'],
      ['hasSeenOnboarding', 'true'],
      ['zamdey_onboarding_v1_slides_seen', 'true'],
      ['zamdey_onboarding_v1_done', 'true'],
    ]);
    feedback?.showToast?.(`Delivering to ${zone.name}`, 'success');
    navigation.replace('MainTabs');
  };

  const filtered = zones.filter((z) =>
    (z.name || '').toLowerCase().includes(searchText.trim().toLowerCase()),
  );

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <ScreenHeader
        title="Delivery Zones"
        onBack={() => navigation.goBack()}
        rightAction={
          <TouchableOpacity
            onPress={() => loadZones(true)}
            style={styles.refreshBtn}
            activeOpacity={0.75}
            accessibilityLabel="Refresh zones"
          >
            <AppIcon name="refresh" size={18} color={THEME.colors.ink} />
          </TouchableOpacity>
        }
      />

      <KeyboardSafeView>
        <View style={styles.content}>
          <View style={styles.bannerCard}>
            <View style={styles.bannerFallback}>
              <AppIcon name="moped" size={32} color="rgba(255,255,255,0.4)" />
            </View>
            {!imgError && (
              <Image
                source={toImageSource(streetHeroImg)}
                style={styles.bannerImg}
                resizeMode="cover"
                accessibilityLabel="Sunlit neighborhood cafe corner with a green delivery scooter parked outside"
                onError={() => setImgError(true)}
              />
            )}
            <GradientBox
              colors={['rgba(6, 20, 30, 0)', 'rgba(6, 20, 30, 0.18)', 'rgba(6, 20, 30, 0.78)']}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={styles.bannerScrim}
              pointerEvents="none"
            />
            <View style={styles.bannerCopy}>
              <Text style={styles.bannerKicker}>Serviced quarters</Text>
              <Text style={styles.bannerTitle}>Choose your exact neighborhood</Text>
            </View>
          </View>

          <View style={[styles.inputBox, searchFocused && styles.inputBoxFocused]}>
            <AppIcon
              name="magnify"
              size={18}
              color={searchFocused ? THEME.colors.primaryDark : THEME.colors.inkSubtle}
            />
            <TextInput
              style={styles.input}
              placeholder="Search quarters and streets"
              placeholderTextColor={THEME.colors.inkSubtle}
              value={searchText}
              onChangeText={setSearchText}
              returnKeyType="search"
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              onSubmitEditing={dismissKeyboard}
            />
            {searchText.length > 0 && (
              <TouchableOpacity
                onPress={() => setSearchText('')}
                style={styles.clearBtn}
                accessibilityLabel="Clear search"
              >
                <AppIcon name="close-circle" size={18} color={THEME.colors.inkSubtle} />
              </TouchableOpacity>
            )}
          </View>

          <Text style={styles.sectionTitle}>
            Active zones · {filtered.length}
          </Text>

          {loading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="small" color={THEME.colors.primary} />
              <Text style={styles.statusText}>Loading delivery zones...</Text>
            </View>
          ) : (
            <FlatList
              data={filtered}
              keyExtractor={(item) => item.id.toString()}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
              contentContainerStyle={styles.listContent}
              ListEmptyComponent={
                <View style={styles.centerBox}>
                  <AppIcon name="map-marker-off" size={38} color={THEME.colors.inkSubtle} />
                  <Text style={styles.emptyTitle}>No matching zones</Text>
                  <Text style={styles.statusText}>
                    Try another neighborhood name or refresh the list.
                  </Text>
                </View>
              }
              renderItem={({ item, index }) => {
                const isFirst = index === 0;
                const isLast = index === filtered.length - 1;
                const feeNum = Number(item.delivery_fee || 0);
                return (
                  <TouchableOpacity
                    style={[
                      styles.zoneRow,
                      isFirst && styles.zoneRowFirst,
                      isLast && styles.zoneRowLast,
                      !isFirst && styles.zoneRowDivider,
                    ]}
                    onPress={() => handleSave(item)}
                    activeOpacity={0.72}
                  >
                    <View style={styles.iconBox}>
                      <AppIcon name="map-marker" size={18} color={THEME.colors.primaryDark} />
                    </View>
                    <View style={styles.rowCopy}>
                      <Text style={styles.cityText} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <Text style={styles.feeText}>
                        {feeNum === 0 ? 'Free delivery' : `${feeNum.toLocaleString()} XAF delivery`}
                      </Text>
                    </View>
                    <AppIcon name="chevron-right" size={18} color={THEME.colors.inkSubtle} />
                  </TouchableOpacity>
                );
              }}
            />
          )}
        </View>
      </KeyboardSafeView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F2F4F7' },
  refreshBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F2F4F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { paddingHorizontal: 18, paddingTop: 16, flex: 1 },
  bannerCard: {
    height: 152,
    borderRadius: 20,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#0E2E3A',
    justifyContent: 'flex-end',
    marginBottom: 16,
  },
  bannerFallback: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerImg: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  bannerScrim: {
    ...StyleSheet.absoluteFillObject,
  },
  bannerCopy: {
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  bannerKicker: {
    fontFamily: THEME.font,
    fontSize: rf(12),
    fontWeight: '600',
    color: 'rgba(209, 250, 229, 0.94)',
    marginBottom: 2,
  },
  bannerTitle: {
    fontFamily: THEME.font,
    fontSize: rf(19),
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.35,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(10, 37, 51, 0.06)',
    paddingLeft: 14,
    paddingRight: 6,
    height: IS_NATIVE_MOBILE ? 52 : 46,
    borderRadius: 14,
    marginBottom: 16,
  },
  inputBoxFocused: {
    borderColor: THEME.colors.primary,
  },
  input: {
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
  sectionTitle: {
    fontFamily: THEME.font,
    fontSize: rf(13.5),
    fontWeight: '700',
    color: THEME.colors.inkSecondary,
    paddingHorizontal: 4,
    marginBottom: 10,
    ...TABULAR_NUMS,
  },
  listContent: {
    paddingBottom: 32,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 44,
    paddingHorizontal: 20,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
  },
  emptyTitle: {
    fontFamily: THEME.font,
    fontSize: rf(17),
    fontWeight: '700',
    color: THEME.colors.ink,
    marginTop: 10,
  },
  statusText: {
    fontFamily: THEME.font,
    fontSize: rf(14),
    color: THEME.colors.inkMuted,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: rlh(20),
  },
  zoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    minHeight: IS_NATIVE_MOBILE ? 66 : 62,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  zoneRowFirst: {
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
  },
  zoneRowLast: {
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
  },
  zoneRowDivider: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(10, 37, 51, 0.06)',
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: THEME.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 13,
  },
  rowCopy: {
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },
  cityText: {
    fontFamily: THEME.font,
    fontSize: rf(15.5),
    fontWeight: '700',
    color: THEME.colors.ink,
    letterSpacing: -0.2,
  },
  feeText: {
    fontFamily: THEME.font,
    fontSize: rf(13),
    color: THEME.colors.inkMuted,
    marginTop: 2,
    ...TABULAR_NUMS,
  },
});
