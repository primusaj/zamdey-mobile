import React from 'react';
import { View, StyleSheet, Linking, TouchableOpacity } from 'react-native';
import { Text, IconButton, Surface } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const COLORS = { primary: '#00B14F', background: '#F5F7FA' };

export default function SupportScreen({ navigation }) {
  const handleCall = () => Linking.openURL('tel:+237670000000');
  const handleWhatsApp = () => Linking.openURL('https://wa.me/237670000000');

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <IconButton icon="arrow-left" onPress={() => navigation.goBack()} />
        <Text style={styles.title}>Help & Support</Text>
      </View>
      <View style={styles.content}>
        <Surface style={styles.card} elevation={2}>
          <Text style={styles.sub}>Need help with an order?</Text>
          
          <TouchableOpacity style={styles.row} onPress={handleCall}>
            <View style={[styles.iconBox, {backgroundColor:'#E3F2FD'}]}>
              <MaterialCommunityIcons name="phone" size={24} color="#1976D2" />
            </View>
            <Text style={styles.link}>Call Support</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.row} onPress={handleWhatsApp}>
            <View style={[styles.iconBox, {backgroundColor:'#E8F5E9'}]}>
              <MaterialCommunityIcons name="whatsapp" size={24} color="#388E3C" />
            </View>
            <Text style={styles.link}>Chat on WhatsApp</Text>
          </TouchableOpacity>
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
  sub: { fontSize: 16, fontWeight: 'bold', marginBottom: 20 },
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  iconBox: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginRight: 15 },
  link: { fontSize: 16, fontWeight: '600' }
});