import React, { useState, useEffect, useContext, useCallback } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Text,
  TextInput,
  ActivityIndicator,
  Linking,
  SafeAreaView,
} from 'react-native';
import { useNavigation, useRoute } from '../navigation/Navigator';
import { AuthContext } from '../context/AuthContext';
import { FeedbackContext } from '../context/FeedbackContext';
import { NotificationContext } from '../context/NotificationContext';
import {
  getSupportInfo,
  submitSupportTicket,
  getMySupportTickets,
} from '../api/client';
import ScaleButton from '../components/ScaleButton';
import AppIcon from '../components/AppIcon';

const COLORS = {
  primary: '#00B14F',
  dark: '#0A2533',
  background: '#F5F7FA',
  white: '#FFFFFF',
  gray: '#9CA3AF',
  border: '#E2E8F0',
  amber: '#D97706',
};

const COMPLAINT_CATEGORIES = [
  'Missing Item',
  'Late Delivery',
  'Payment Issue',
  'Vendor Issue',
  'Account / Data',
  'Other',
];

const FAQS = [
  {
    q: 'How does Mobile Money payment work?',
    a: 'Enter your 9-digit MTN MoMo number at checkout. Approve the confirmation prompt on your phone, and your order is confirmed automatically.',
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
    q: 'How do I delete my account and data?',
    a: 'Go to Profile -> Delete Account. Deleting your account permanently removes your profile, session tokens, order history, notifications, and support tickets.',
  },
];

export default function SupportScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { user } = useContext(AuthContext);
  const feedback = useContext(FeedbackContext);
  const { refreshNotifications } = useContext(NotificationContext) || {};

  const paramOrderId = route.params?.orderId || null;
  const paramTicket = route.params?.ticket || null;
  const paramSubject = route.params?.subject || '';

  const [openIndex, setOpenIndex] = useState(0);
  const [supportPhone, setSupportPhone] = useState('');
  const [supportWhatsapp, setSupportWhatsapp] = useState('');
  const [tickets, setTickets] = useState([]);
  const [loadingTickets, setLoadingTickets] = useState(false);

  const [category, setCategory] = useState(
    paramOrderId ? 'Late Delivery' : COMPLAINT_CATEGORIES[0],
  );
  const [subject, setSubject] = useState(
    paramSubject ||
      (paramTicket
        ? `Issue with Order #${paramTicket}`
        : paramOrderId
          ? `Issue with Order ${paramOrderId}`
          : ''),
  );
  const [name, setName] = useState(user?.full_name || user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [email, setEmail] = useState(user?.email || '');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [lastSubmittedTicket, setLastSubmittedTicket] = useState(null);

  useEffect(() => {
    if (user) {
      setName((prev) => prev || user.full_name || user.name || '');
      setPhone((prev) => prev || user.phone || '');
      setEmail((prev) => prev || user.email || '');
    }
  }, [user]);

  const loadSupportData = useCallback(async () => {
    const info = await getSupportInfo();
    if (info.support_phone) setSupportPhone(info.support_phone);
    if (info.support_whatsapp) setSupportWhatsapp(info.support_whatsapp);

    if (user) {
      setLoadingTickets(true);
      try {
        const myTickets = await getMySupportTickets();
        setTickets(myTickets);
      } finally {
        setLoadingTickets(false);
      }
    } else {
      setTickets([]);
    }
  }, [user]);

  useEffect(() => {
    loadSupportData();
  }, [loadSupportData]);

  const handleOpenWhatsapp = () => {
    const digits = String(supportWhatsapp || supportPhone || '').replace(/\D/g, '');
    if (!digits) {
      feedback?.showToast?.('WhatsApp contact is currently unavailable.', 'error');
      return;
    }
    Linking.openURL(`https://wa.me/${digits}`).catch(() => {
      feedback?.showToast?.('Could not open WhatsApp on this device.', 'error');
    });
  };

  const handleCallSupport = () => {
    const tel = String(supportPhone || '').trim();
    if (!tel) {
      feedback?.showToast?.('Support phone number is currently unavailable.', 'error');
      return;
    }
    Linking.openURL(`tel:${tel}`).catch(() => {
      feedback?.showToast?.('Could not open phone dialer on this device.', 'error');
    });
  };

  const handleSelectCategory = (cat) => {
    setCategory(cat);
    if (!subject.trim() || COMPLAINT_CATEGORIES.includes(subject.trim())) {
      setSubject(paramTicket ? `${cat} (Order #${paramTicket})` : cat);
    }
  };

  const handleSubmitComplaint = async () => {
    const finalSubject = (subject.trim() || category).trim();
    const cleanMsg = message.trim();
    const cleanName = name.trim();
    const cleanPhone = phone.trim();
    const cleanEmail = email.trim();

    if (!cleanName) {
      feedback?.showToast?.('Please enter your name so support knows who to contact.', 'error');
      return;
    }
    if (!cleanPhone && !cleanEmail) {
      feedback?.showToast?.('Please provide a phone number or email address.', 'error');
      return;
    }
    if (!cleanMsg || cleanMsg.length < 5) {
      feedback?.showToast?.('Please describe your complaint (at least 5 characters).', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitSupportTicket({
        category,
        subject: finalSubject,
        message: cleanMsg,
        name: cleanName,
        phone: cleanPhone,
        email: cleanEmail,
        order_id: paramOrderId,
        ticket: paramTicket,
      });

      const createdTicket = res?.ticket || {
        id: `TKT-${Date.now().toString(36).toUpperCase()}`,
        category,
        subject: finalSubject,
        message: cleanMsg,
        status: 'OPEN',
        created_at: new Date().toISOString(),
      };

      setLastSubmittedTicket(createdTicket);
      setTickets((prev) => [createdTicket, ...prev.filter((t) => t.id !== createdTicket.id)]);
      setMessage('');
      refreshNotifications?.();
      feedback?.showToast?.('Complaint submitted to Zamdey Support.', 'success');
    } catch (error) {
      feedback?.showAlert?.('Submission Failed', error.message || 'Unable to submit complaint.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <AppIcon name="arrow-left" size={20} color={COLORS.dark} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Help & Complaints</Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
        {/* Live Support Contact Card */}
        <View style={styles.heroCard}>
          <View style={styles.iconCircle}>
            <AppIcon name="headset" size={32} color={COLORS.primary} />
          </View>
          <Text style={styles.heroTitle}>Need help with an order?</Text>
          <Text style={styles.heroSub}>
            Submit a complaint below or reach our support desk directly.
          </Text>

          <View style={styles.contactRow}>
            <ScaleButton style={styles.whatsappBtn} onPress={handleOpenWhatsapp}>
              <AppIcon name="whatsapp" size={18} color="#FFFFFF" />
              <Text style={styles.contactBtnText}>WhatsApp</Text>
            </ScaleButton>
            <ScaleButton style={styles.callBtn} onPress={handleCallSupport}>
              <AppIcon name="phone" size={18} color="#FFFFFF" />
              <Text style={styles.contactBtnText}>Call Support</Text>
            </ScaleButton>
          </View>
        </View>

        {/* Submit a Complaint Form */}
        <View style={styles.formCard}>
          <View style={styles.formHeaderRow}>
            <AppIcon name="alert-circle-outline" size={20} color={COLORS.primary} />
            <Text style={styles.formTitle}>Submit a Complaint</Text>
          </View>

          {paramOrderId && (
            <View style={styles.linkedOrderBadge}>
              <AppIcon name="receipt" size={14} color={COLORS.dark} />
              <Text style={styles.linkedOrderText}>
                Linked to Order #{paramTicket || paramOrderId}
              </Text>
            </View>
          )}

          {lastSubmittedTicket && (
            <View style={styles.confirmationBox}>
              <AppIcon name="check-circle" size={18} color={COLORS.primary} />
              <View style={{ flex: 1 }}>
                <Text style={styles.confirmationTitle}>
                  Complaint Recorded ({lastSubmittedTicket.id})
                </Text>
                <Text style={styles.confirmationSub}>
                  Our support team received "{lastSubmittedTicket.subject}" and will follow up shortly.
                </Text>
              </View>
            </View>
          )}

          <Text style={styles.fieldLabel}>Complaint Topic</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginBottom: 14 }}
            contentContainerStyle={{ gap: 8 }}
          >
            {COMPLAINT_CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  style={[styles.categoryChip, active && styles.categoryChipActive]}
                  onPress={() => handleSelectCategory(cat)}
                >
                  <Text style={[styles.categoryText, active && styles.categoryTextActive]}>
                    {cat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <Text style={styles.fieldLabel}>Subject</Text>
          <TextInput
            style={styles.input}
            placeholder="Brief summary of the issue"
            placeholderTextColor={COLORS.gray}
            value={subject}
            onChangeText={setSubject}
          />

          <Text style={styles.fieldLabel}>Your Name</Text>
          <TextInput
            style={styles.input}
            placeholder="Full Name"
            placeholderTextColor={COLORS.gray}
            value={name}
            onChangeText={setName}
          />

          <View style={styles.twoColRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.fieldLabel}>Phone</Text>
              <TextInput
                style={styles.input}
                placeholder="670 00 00 00"
                placeholderTextColor={COLORS.gray}
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.fieldLabel}>Email</Text>
              <TextInput
                style={styles.input}
                placeholder="you@example.com"
                placeholderTextColor={COLORS.gray}
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
              />
            </View>
          </View>

          <Text style={styles.fieldLabel}>Describe Your Complaint</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Tell us what happened (order details, payment reference, or delivery feedback)..."
            placeholderTextColor={COLORS.gray}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            value={message}
            onChangeText={setMessage}
          />

          <ScaleButton
            style={[styles.submitBtn, submitting && { opacity: 0.7 }]}
            onPress={handleSubmitComplaint}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.submitBtnText}>Send Complaint to Support</Text>
            )}
          </ScaleButton>
        </View>

        {/* Submitted Complaints History */}
        {(loadingTickets || tickets.length > 0) && (
          <View style={{ marginBottom: 24 }}>
            <Text style={styles.sectionTitle}>Your Submitted Complaints</Text>
            {loadingTickets ? (
              <ActivityIndicator color={COLORS.primary} style={{ marginVertical: 12 }} />
            ) : (
              tickets.map((t) => {
                const isResolved = String(t.status || '').toUpperCase() === 'RESOLVED';
                return (
                  <View key={t.id} style={styles.ticketCard}>
                    <View style={styles.ticketHeaderRow}>
                      <Text style={styles.ticketSubject} numberOfLines={1}>
                        {t.subject}
                      </Text>
                      <View
                        style={[
                          styles.statusBadge,
                          { backgroundColor: isResolved ? '#DCFCE7' : '#FEF3C7' },
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusBadgeText,
                            { color: isResolved ? '#166534' : '#92400E' },
                          ]}
                        >
                          {t.status || 'OPEN'}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.ticketMeta}>
                      Ref: {t.id} • {new Date(t.created_at).toLocaleDateString()}
                    </Text>
                    <Text style={styles.ticketMessage}>{t.message}</Text>
                  </View>
                );
              })
            )}
          </View>
        )}

        {/* FAQs */}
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
                <AppIcon
                  name={isOpen ? 'chevron-down' : 'chevron-right'}
                  size={18}
                  color={COLORS.gray}
                />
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
    marginBottom: 18,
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
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 20,
    marginBottom: 22,
  },
  formHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  formTitle: { fontSize: 17, fontWeight: '900', color: COLORS.dark },
  linkedOrderBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    marginBottom: 12,
  },
  linkedOrderText: { fontSize: 12, fontWeight: '800', color: COLORS.dark },
  confirmationBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#ECFDF5',
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  confirmationTitle: { fontSize: 13, fontWeight: '900', color: '#065F46' },
  confirmationSub: { fontSize: 12, color: '#047857', marginTop: 2, lineHeight: 17 },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#475569',
    marginBottom: 6,
  },
  categoryChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  categoryChipActive: {
    backgroundColor: COLORS.dark,
  },
  categoryText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  categoryTextActive: { color: '#FFFFFF' },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.dark,
    marginBottom: 12,
  },
  textArea: {
    minHeight: 96,
    paddingTop: 12,
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 10,
  },
  submitBtn: {
    backgroundColor: COLORS.primary,
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  submitBtnText: { color: '#FFFFFF', fontWeight: '900', fontSize: 14 },
  sectionTitle: { fontSize: 16, fontWeight: '900', color: COLORS.dark, marginBottom: 12 },
  ticketCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 15,
    marginBottom: 10,
  },
  ticketHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  ticketSubject: { fontSize: 14, fontWeight: '800', color: COLORS.dark, flex: 1 },
  statusBadge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8 },
  statusBadgeText: { fontSize: 10, fontWeight: '800' },
  ticketMeta: { fontSize: 11, color: '#64748B', fontWeight: '600', marginTop: 4, marginBottom: 6 },
  ticketMessage: { fontSize: 13, color: '#475569', lineHeight: 19 },
  faqCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, marginBottom: 10 },
  faqHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  faqQ: { fontSize: 14, fontWeight: '800', color: COLORS.dark, flex: 1, paddingRight: 10 },
  faqA: { fontSize: 13, color: '#475569', lineHeight: 20, marginTop: 10 },
});
