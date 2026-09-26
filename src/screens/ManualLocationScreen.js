import React, { useState } from 'react';
import { View, StyleSheet, TextInput, TouchableOpacity, FlatList } from 'react-native';
import { Text, IconButton } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';

const COLORS = { primary: '#00B14F', dark: '#0A2533', background: '#F5F7FA', card: '#FFF' };

// 🎯 FOCUSED LOCATIONS (Bamenda & Bambilli)
const POPULAR_AREAS = [
  'Commercial Avenue, Bamenda',
  'Bambilli (Student Area)',
  'Nkwen (Foncha Street)',
  'Up Station, Bamenda',
  'Mendankwe',
  'Old Town, Bamenda',
  'Mile 3 Nkwen',
  'Mile 4 Nkwen',
  'Food Market, Bamenda',
  'City Chemist Roundabout'
];

export default function ManualLocationScreen({ navigation }) {
  const [address, setAddress] = useState('');

  const handleSave = async (selectedAddress) => {
    const addr = selectedAddress || address;
    if (!addr) return;
    await AsyncStorage.setItem('userLocation', JSON.stringify({ address: addr }));
    navigation.replace('MainTabs');
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* HEADER */}
      <View style={styles.header}>
        <IconButton icon="arrow-left" size={24} onPress={() => navigation.goBack()} />
        <Text style={styles.headerTitle}>Select Area</Text>
      </View>

      <View style={styles.content}>
        <View style={styles.inputBox}>
          <MaterialCommunityIcons name="magnify" size={24} color="#888" />
          <TextInput 
            style={styles.input} 
            placeholder="Search neighborhood (e.g. Bambilli)..." 
            value={address} 
            onChangeText={setAddress} 
            autoFocus
            onSubmitEditing={() => handleSave(address)}
          />
        </View>

        <Text style={styles.sectionTitle}>Serviced Areas</Text>
        <FlatList
          data={POPULAR_AREAS.filter(area => area.toLowerCase().includes(address.toLowerCase()))}
          keyExtractor={item => item}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.cityRow} onPress={() => handleSave(item)}>
              <View style={styles.iconBox}>
                <MaterialCommunityIcons name="map-marker-outline" size={20} color={COLORS.dark} />
              </View>
              <Text style={styles.cityText}>{item}</Text>
              <MaterialCommunityIcons name="chevron-right" size={20} color="#CCC" />
            </TouchableOpacity>
          )}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', alignItems: 'center', padding: 10, backgroundColor: COLORS.card },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.dark },
  
  content: { padding: 20, flex: 1 },
  inputBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.card, padding: 15, borderRadius: 12, marginBottom: 30, elevation: 2 },
  input: { flex: 1, marginLeft: 10, fontSize: 16, color: COLORS.dark },

  sectionTitle: { fontSize: 14, fontWeight: 'bold', color: '#888', marginBottom: 15, textTransform: 'uppercase' },
  cityRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.card, padding: 15, borderRadius: 12, marginBottom: 10 },
  iconBox: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#F0F0F0', alignItems: 'center', justifyContent: 'center', marginRight: 15 },
  cityText: { flex: 1, fontSize: 16, fontWeight: '600', color: COLORS.dark }
});