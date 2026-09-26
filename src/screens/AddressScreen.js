import React, { useState, useEffect } from 'react';
import { View, StyleSheet, TextInput, Alert } from 'react-native';
import { Text, Button, IconButton } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';

const COLORS = { primary: '#00B14F', background: '#FFF' };

export default function AddressScreen({ navigation }) {
  const [address, setAddress] = useState('');

  useEffect(() => {
    AsyncStorage.getItem('userLocation').then(loc => {
      if (loc) setAddress(JSON.parse(loc).address);
    });
  }, []);

  const handleSave = async () => {
    await AsyncStorage.setItem('userLocation', JSON.stringify({ address }));
    Alert.alert("Saved", "Default address updated.");
    navigation.goBack();
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <IconButton icon="arrow-left" onPress={() => navigation.goBack()} />
        <Text style={styles.title}>Saved Address</Text>
      </View>
      <View style={styles.content}>
        <Text style={styles.label}>Default Delivery Location</Text>
        <TextInput 
          style={styles.input} 
          value={address} 
          onChangeText={setAddress} 
          placeholder="Enter address..." 
        />
        <Button mode="contained" buttonColor={COLORS.primary} style={styles.btn} onPress={handleSave}>
          Update Address
        </Button>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', alignItems: 'center', padding: 10 },
  title: { fontSize: 20, fontWeight: 'bold', marginLeft: 10 },
  content: { padding: 20 },
  label: { color: '#888', marginBottom: 10, fontWeight: 'bold' },
  input: { backgroundColor: '#F5F7FA', padding: 15, borderRadius: 10, fontSize: 16, marginBottom: 20 },
  btn: { borderRadius: 10, paddingVertical: 5 }
});