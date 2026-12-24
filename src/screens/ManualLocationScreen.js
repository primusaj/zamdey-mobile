import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  SafeAreaView,
  Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '../navigation/Navigator';
import { getZones } from '../api/client';
import AppIcon from '../components/AppIcon';
import ScreenHeader from '../components/ScreenHeader';
import { KeyboardSafeView, dismissKeyboard } from '../components/KeyboardUX';
import { THEME, TABULAR_NUMS, CARD_SHADOW, rf, rlh, IS_NATIVE_MOBILE } from '../constants/theme';

export default function ManualLocationScreen() {
  const navigation = useNavigation();
  const [searchText, setSearchText] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [zones, setZones] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadZones = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getZones();
      setZones(Array.isArray(data) ? data : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadZones();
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
    navigation.replace('MainTabs');
  };

  const filtered = zones.filter((z) =>
    (z.name || '').toLowerCase().includes(searchText.toLowerCase()),
  );

  return (
    <SafeAreaView style={styles.container}>
      <ScreenHeader
        title="Delivery Zones"
        onBack={() => navigation.goBack()}
        rightAction={
          <TouchableOpacity
            onPress={loadZones}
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
          <View style={[styles.inputBox, searchFocused && styles.inputBoxFocused]}>
            <AppIcon
              name="magnify"
              size={19}
              color={searchFocused ? THEME.colors.primary : THEME.colors.inkSubtle}
            />
            <TextInput
              style={styles.input}
              placeholder="Search quarters and zones..."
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
            Active serviced zones · {filtered.length}
          </Text>

          {loading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={THEME.colors.primary} />
              <Text style={styles.statusText}>Loading delivery zones...</Text>
            </View>
          ) : (
            <FlatList
              data={filtered}
              keyExtractor={(item) => item.id.toString()}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
              contentContainerStyle={{ paddingBottom: 32 }}
            ListEmptyComponent={
              <View style={styles.centerBox}>
                <AppIcon name="map-marker-off" size={42} color={THEME.colors.inkSubtle} />
                <Text style={styles.emptyTitle}>No matching zones</Text>
                <Text style={styles.statusText}>
                  Try another neighborhood name or refresh the list.
                </Text>
              </View>
            }
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[styles.cityRow, CARD_SHADOW]}
                onPress={() => handleSave(item)}
                activeOpacity={0.78}
              >
                <View style={styles.iconBox}>
                  <AppIcon name="map-marker-outline" size={19} color={THEME.colors.primaryDark} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.cityText}>{item.name}</Text>
                  <Text style={styles.feeText}>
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
      </KeyboardSafeView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.colors.canvas },
  refreshBtn: {
    width: THEME.hitTarget,
    height: THEME.hitTarget,
    borderRadius: THEME.radius.md,
    backgroundColor: THEME.colors.canvas,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { padding: 20, flex: 1 },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    paddingLeft: 14,
    paddingRight: 6,
    height: IS_NATIVE_MOBILE ? 54 : 50,
    borderRadius: THEME.radius.md,
    marginBottom: 18,
  },
  inputBoxFocused: {
    borderColor: THEME.colors.primary,
    borderWidth: 1.5,
  },
  input: {
    fontFamily: THEME.font,
    flex: 1,
    marginLeft: 10,
    fontSize: rf(16),
    fontWeight: '500',
    color: THEME.colors.ink,
  },
  clearBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontFamily: THEME.font,
    fontSize: rf(14.5),
    fontWeight: '700',
    color: THEME.colors.inkMuted,
    marginBottom: 12,
    ...TABULAR_NUMS,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 50,
    paddingHorizontal: 20,
  },
  emptyTitle: {
    fontFamily: THEME.font,
    fontSize: rf(18),
    fontWeight: '700',
    color: THEME.colors.ink,
    marginTop: 12,
  },
  statusText: {
    fontFamily: THEME.font,
    fontSize: rf(15),
    color: THEME.colors.inkMuted,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: rlh(22),
  },
  cityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    minHeight: IS_NATIVE_MOBILE ? 68 : 64,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: THEME.radius.lg,
    marginBottom: 10,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 11,
    backgroundColor: THEME.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  cityText: {
    fontFamily: THEME.font,
    fontSize: rf(16.5),
    fontWeight: '700',
    color: THEME.colors.ink,
  },
  feeText: {
    fontFamily: THEME.font,
    fontSize: rf(14),
    color: THEME.colors.inkMuted,
    marginTop: 2,
    ...TABULAR_NUMS,
  },
});
