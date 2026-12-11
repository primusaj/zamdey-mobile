import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Text,
  Linking,
  SafeAreaView,
} from 'react-native';
import { useNavigation } from '../navigation/Navigator';
import ScaleButton from '../components/ScaleButton';
import AppIcon from '../components/AppIcon';

const COLORS = {
  primary: '#00B14F',
  dark: '#0A2533',
  background: '#F5F7FA',
  white: '#FFFFFF',
  gray: '#9CA3AF',
};

const FAQS = [
  {
    q: 'How does Mobile Money payment work?',
    a: 'Enter your 9-digit MTN MoMo or Orange Money number at checkout. Approve the confirmation prompt on your phone, and your order is confirmed automatically.',
  },
  {
    q: 'What is the Delivery PIN used for?',
    a: 'Once your rider arrives, share the 4-digit PIN displayed in your Order Tracking screen to securely verify delivery handoff.',
  },
  {
    q: 'Can I order from multiple restaurants at once?',
    a: 'Each basket holds items from one restaurant so your food arrives together fresh and hot.',
  },
  {
    q: 'Which areas in Bamenda are covered?',
    a: 'We deliver across Commercial Avenue, Bambilli, Nkwen, Up Station, Mile 3, Mile 4, Mendankwe, and City Chemist.',
  },
];

export default function SupportScreen() {
  const navigation = useNavigation();
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <AppIcon name="arrow-left" size={20} color={COLORS.dark} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Help & Support</Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
        <View style={styles.heroCard}>
          <View style={styles.iconCircle}>
            <AppIcon name="headset" size={32} color={COLORS.primary} />
          </View>
          <Text style={styles.heroTitle}>Need help with an order?</Text>
          <Text style={styles.heroSub}>Our Bamenda support team responds within minutes.</Text>

          <View style={styles.contactRow}>
            <ScaleButton
              style={styles.whatsappBtn}
              onPress={() => Linking.openURL('https://wa.me/237670112233')}
            >
              <AppIcon name="whatsapp" size={18} color="#FFFFFF" />
              <Text style={styles.contactBtnText}>WhatsApp</Text>
            </ScaleButton>
            <ScaleButton
              style={styles.callBtn}
              onPress={() => Linking.openURL('tel:+237670112233')}
            >
              <AppIcon name="phone" size={18} color="#FFFFFF" />
              <Text style={styles.contactBtnText}>Call Support</Text>
            </ScaleButton>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Frequently Asked Questions</Text>
        {FAQS.map((item, idx) => {
          const isOpen = openIndex === idx;
          return (
            <TouchableOpacity
              key={idx}
              style={styles.faqCard}
              onPress={() => setOpenIndex(isOpen ? -1 : idx)}
            >
              <View style={styles.faqHeader}>
                <Text style={styles.faqQ}>{item.q}</Text>
                <AppIcon name={isOpen ? 'chevron-down' : 'chevron-right'} size={18} color={COLORS.gray} />
              </View>
              {isOpen && <Text style={styles.faqA}>{item.a}</Text>}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 19, fontWeight: '900', color: COLORS.dark },
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 22,
    alignItems: 'center',
    marginBottom: 24,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#E8F5E9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  heroTitle: { fontSize: 19, fontWeight: '900', color: COLORS.dark, marginBottom: 6 },
  heroSub: { fontSize: 13, color: '#64748B', textAlign: 'center', marginBottom: 18 },
  contactRow: { flexDirection: 'row', gap: 10, width: '100%' },
  whatsappBtn: {
    flex: 1,
    backgroundColor: COLORS.primary,
    paddingVertical: 13,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  callBtn: {
    flex: 1,
    backgroundColor: COLORS.dark,
    paddingVertical: 13,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  contactBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
  sectionTitle: { fontSize: 16, fontWeight: '900', color: COLORS.dark, marginBottom: 12 },
  faqCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, marginBottom: 10 },
  faqHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  faqQ: { fontSize: 14, fontWeight: '800', color: COLORS.dark, flex: 1, paddingRight: 10 },
  faqA: { fontSize: 13, color: '#475569', lineHeight: 20, marginTop: 10 },
});
