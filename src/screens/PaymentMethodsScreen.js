import React, { useState, useEffect } from 'react';
import { View, StyleSheet, TextInput } from 'react-native';
import { Text, Button, IconButton, Surface } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const COLORS = { primary: '#00B14F', background: '#F5F7FA' };

export default function PaymentMethodsScreen({ navigation }) {
  const [momo, setMomo] = useState('');

  useEffect(() => {
    AsyncStorage.getItem('userProfile').then(p => {
      if (p) setMomo(JSON.parse(p).phone || '');
    });
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <IconButton icon="arrow-left" onPress={() => navigation.goBack()} />
        <Text style={styles.title}>Payment Methods</Text>
      </View>
      
      <View style={styles.content}>
        <Surface style={styles.card} elevation={2}>
          <View style={{flexDirection:'row', alignItems:'center', marginBottom: 15}}>
             <MaterialCommunityIcons name="cellphone" size={24} color={COLORS.primary} />
             <Text style={{fontWeight:'bold', fontSize: 16, marginLeft: 10}}>Mobile Money</Text>
          </View>
          <Text style={{color:'#888', marginBottom: 5}}>Linked Number (MTN/Orange)</Text>
          <TextInput 
            style={styles.input} 
            value={momo} 
            editable={false} 
            placeholder="No number linked"
          />
          <Text style={{fontSize: 12, color: '#AAA', marginTop: 5}}>
            To change this, edit your Phone Number in the Profile settings.
          </Text>
        </Surface>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', alignItems: 'center', padding: 10, backgroundColor: '#FFF' },
  title: { fontSize: 20, fontWeight: 'bold', marginLeft: 10 },
  content: { padding: 20 },
  card: { backgroundColor: '#FFF', padding: 20, borderRadius: 12 },
  input: { backgroundColor: '#F0F0F0', padding: 12, borderRadius: 8, color: '#333', fontWeight: 'bold' }
});