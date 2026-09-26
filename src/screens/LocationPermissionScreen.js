import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Dimensions, FlatList, Modal, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Text, Button } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withRepeat, 
  withTiming, 
  withDelay, 
  Easing, 
  withSequence 
} from 'react-native-reanimated';
import { getZones } from '../api/client'; 

const { width, height } = Dimensions.get('window');
const COLORS = { primary: '#00B14F', dark: '#0A2533', background: '#FFF', gray: '#64748B', lightGray: '#F1F5F9', accent: '#D1FAE5' };

// 🎨 COMPONENT: LIVE ANIMATED ILLUSTRATION
const LiveLocationIllustration = () => {
  // Animation Values
  const pulse1 = useSharedValue(0.8);
  const pulse2 = useSharedValue(0.8);
  const pinY = useSharedValue(0);

  useEffect(() => {
    // 1. Radar Pulse Animations
    pulse1.value = withRepeat(
      withTiming(1.8, { duration: 2000, easing: Easing.out(Easing.ease) }),
      -1, 
      false
    );
    
    pulse2.value = withDelay(
      600, 
      withRepeat(
        withTiming(1.8, { duration: 2000, easing: Easing.out(Easing.ease) }),
        -1, 
        false
      )
    );

    // 2. Bouncing Pin Animation
    pinY.value = withRepeat(
      withSequence(
        withTiming(-15, { duration: 1000, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: 1000, easing: Easing.inOut(Easing.quad) })
      ),
      -1,
      true
    );
  }, []);

  // Styles
  const rPulse1 = useAnimatedStyle(() => ({
    transform: [{ scale: pulse1.value }],
    opacity: 1.8 - pulse1.value, // Fade out as it expands
  }));

  const rPulse2 = useAnimatedStyle(() => ({
    transform: [{ scale: pulse2.value }],
    opacity: 1.8 - pulse2.value,
  }));

  const rPin = useAnimatedStyle(() => ({
    transform: [{ translateY: pinY.value }]
  }));

  return (
    <View style={illStyles.container}>
      {/* Expanding Radar Rings */}
      <Animated.View style={[illStyles.ring, rPulse1]} />
      <Animated.View style={[illStyles.ring, rPulse2]} />
      
      {/* Center Base */}
      <View style={illStyles.baseCircle}>
        <MaterialCommunityIcons name="map" size={32} color={COLORS.primary} style={{ opacity: 0.3 }} />
      </View>

      {/* Floating Pin */}
      <Animated.View style={[illStyles.pinContainer, rPin]}>
        <View style={illStyles.pinHead}>
          <MaterialCommunityIcons name="silverware-fork-knife" size={24} color="#FFF" />
        </View>
        <View style={illStyles.pinPoint} />
      </Animated.View>
      
      {/* Shadow under Pin */}
      <View style={illStyles.shadow} />
    </View>
  );
};

// ---------------------------------------------------------
// MAIN SCREEN LOGIC
// ---------------------------------------------------------
export default function LocationPermissionScreen({ navigation }) {
  const [loading, setLoading] = useState(false);
  const [zones, setZones] = useState([]);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    fetchZones();
  }, []);

  const fetchZones = async () => {
    try {
      const data = await getZones();
      const activeZones = data.filter(z => z.is_active !== false); 
      setZones(activeZones);
    } catch (e) {
      console.log("Failed to load zones", e);
    }
  };

  const handleSelectZone = async (zone) => {
    setShowModal(false);
    setLoading(true);

    const locationData = { 
      address: zone.name, 
      zone_id: zone.id,
      lat: 0, 
      lng: 0 
    };
    
    await AsyncStorage.setItem('userLocation', JSON.stringify(locationData));
    
    setTimeout(() => {
        setLoading(false);
        navigation.replace('MainTabs');
    }, 800);
  };

  const renderZoneItem = ({ item }) => (
    <TouchableOpacity style={styles.zoneItem} onPress={() => handleSelectZone(item)}>
        <View style={styles.zoneIcon}>
            <MaterialCommunityIcons name="map-marker" size={20} color={COLORS.primary} />
        </View>
        <Text style={styles.zoneName}>{item.name}</Text>
        <MaterialCommunityIcons name="chevron-right" size={20} color={COLORS.gray} />
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        
        {/* 🎬 LIVE ILLUSTRATION */}
        <View style={styles.illustrationWrapper}>
            <LiveLocationIllustration />
        </View>

        <View style={styles.textBlock}>
          <Text style={styles.title}>Hungry? Let's find food! 🍔</Text>
          <Text style={styles.subText}>
            To show you the tasty menus available in <Text style={{fontWeight:'bold', color: COLORS.dark}}>Your Quarter</Text>, we just need to know your neighborhood.
          </Text>
        </View>

        <View style={styles.btnContainer}>
          <Button 
            mode="contained" 
            buttonColor={COLORS.primary} 
            style={styles.mainBtn} 
            contentStyle={{height: 56}}
            labelStyle={{fontSize: 17, fontWeight: '800'}}
            icon="map-marker-radius"
            onPress={() => setShowModal(true)}
          >
            Select My Zone
          </Button>
          
          {loading && (
            <View style={{marginTop: 20, alignItems: 'center'}}>
                 <ActivityIndicator color={COLORS.primary} />
                 <Text style={{color: COLORS.gray, fontSize: 12, marginTop: 5}}>Setting up your kitchen...</Text>
            </View>
          )}
        </View>
      </View>

      {/* 🏙️ ZONE SELECTION MODAL */}
      <Modal visible={showModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
                <View style={styles.modalHeader}>
                    <Text style={styles.modalTitle}>Pick your Neighborhood 🏡</Text>
                    <TouchableOpacity onPress={() => setShowModal(false)}>
                        <MaterialCommunityIcons name="close" size={24} color={COLORS.dark} />
                    </TouchableOpacity>
                </View>
                
                {zones.length === 0 ? (
                    <View style={{padding: 40, alignItems: 'center'}}>
                        <MaterialCommunityIcons name="wifi-off" size={40} color={COLORS.gray} style={{marginBottom: 10}} />
                        <Text style={{color: COLORS.gray, textAlign: 'center'}}>We couldn't load the zones.{'\n'}Please check your internet.</Text>
                        <Button onPress={fetchZones} style={{marginTop: 10}} textColor={COLORS.primary}>Try Again</Button>
                    </View>
                ) : (
                    <FlatList 
                        data={zones}
                        keyExtractor={item => item.id.toString()}
                        renderItem={renderZoneItem}
                        contentContainerStyle={{paddingBottom: 20}}
                    />
                )}
            </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}

// ---------------------------------------------------------
// STYLES
// ---------------------------------------------------------

const illStyles = StyleSheet.create({
  container: { width: 200, height: 200, alignItems: 'center', justifyContent: 'center' },
  baseCircle: { width: 80, height: 80, borderRadius: 40, backgroundColor: COLORS.accent, alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  ring: { position: 'absolute', width: 80, height: 80, borderRadius: 40, borderWidth: 1, borderColor: COLORS.primary, zIndex: 1 },
  
  pinContainer: { position: 'absolute', alignItems: 'center', zIndex: 10, bottom: 90 }, // Shifted up
  pinHead: { width: 50, height: 50, borderRadius: 25, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#FFF', elevation: 5 },
  pinPoint: { width: 0, height: 0, borderLeftWidth: 10, borderRightWidth: 10, borderTopWidth: 14, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: COLORS.primary, marginTop: -2 },
  
  shadow: { width: 20, height: 6, borderRadius: 3, backgroundColor: 'rgba(0,0,0,0.1)', position: 'absolute', bottom: 85 }
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { flex: 1, padding: 30, alignItems: 'center', justifyContent: 'center' },
  
  illustrationWrapper: { marginBottom: 40, alignItems: 'center', justifyContent: 'center' },
  
  textBlock: { alignItems: 'center', marginBottom: 50 },
  title: { fontSize: 28, fontWeight: '900', color: COLORS.dark, marginBottom: 12, textAlign: 'center', letterSpacing: 0.5 },
  subText: { fontSize: 16, color: COLORS.gray, textAlign: 'center', lineHeight: 24, paddingHorizontal: 5 },

  btnContainer: { width: '100%' },
  mainBtn: { borderRadius: 16, marginBottom: 15, elevation: 6, shadowColor: COLORS.primary, shadowOpacity: 0.4, shadowRadius: 10 },
  
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#FFF', borderTopLeftRadius: 25, borderTopRightRadius: 25, height: height * 0.65, padding: 25 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, borderBottomWidth: 1, borderBottomColor: COLORS.lightGray, paddingBottom: 15 },
  modalTitle: { fontSize: 20, fontWeight: '800', color: COLORS.dark },
  
  zoneItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  zoneIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#F0FDF4', alignItems: 'center', justifyContent: 'center', marginRight: 15 },
  zoneName: { fontSize: 16, fontWeight: '600', color: COLORS.dark, flex: 1 },
});