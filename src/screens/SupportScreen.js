import React, { useState, useEffect, useContext, useCallback, useRef } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Text,
  TextInput,
  ActivityIndicator,
  Linking,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '../navigation/Navigator';
import { AuthContext } from '../context/AuthContext';
import { FeedbackContext } from '../context/FeedbackContext';
import { NotificationContext } from '../context/NotificationContext';
import {
  getSupportInfo,
  submitSupportTicket,
  getMySupportTickets,
} from '../api/client';
import { THEME, TABULAR_NUMS, CARD_SHADOW, rf, rlh, IS_NATIVE_MOBILE } from '../constants/theme';
import ScreenHeader from '../components/ScreenHeader';
import ScaleButton from '../components/ScaleButton';
import AppIcon from '../components/AppIcon';
import { KeyboardSafeView, useFormAutoScroll } from '../components/KeyboardUX';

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
    q: 'How do refunds work?',
    a: 'If a paid order is cancelled or has an issue, tap Request a Refund from your Order Tracking or Order History screen. Once approved by our support team, funds are sent back directly to your MTN Mobile Money number.',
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
    a: 'Go to Profile -> Delete My Account. Deleting your account permanently removes your profile, session tokens, order history, notifications, and support tickets.',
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
  const paramCategory = route.params?.category || null;
  const paramSubject = route.params?.subject || '';

  const [openIndex, setOpenIndex] = useState(0);
  const [supportPhone, setSupportPhone] = useState('');
  const [supportWhatsapp, setSupportWhatsapp] = useState('');
  const [tickets, setTickets] = useState([]);
  const [loadingTickets, setLoadingTickets] = useState(false);

  const [category, setCategory] = useState(
    paramCategory && COMPLAINT_CATEGORIES.includes(paramCategory)
      ? paramCategory
      : paramOrderId
        ? 'Late Delivery'
        : COMPLAINT_CATEGORIES[0],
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
  const [focusedField, setFocusedField] = useState(null);

  const nameInputRef = useRef(null);
  const phoneInputRef = useRef(null);
  const emailInputRef = useRef(null);
  const messageInputRef = useRef(null);
  const { scrollViewRef, setOffset, scrollToField } = useFormAutoScroll(18);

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
    <SafeAreaView style={styles.container} edges={[]}>
      <ScreenHeader title="Help & Complaints" onBack={() => navigation.goBack()} />

      <KeyboardSafeView>
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        >
        <View style={styles.heroCard}>
          <View style={styles.iconCircle}>
            <AppIcon name="headset" size={26} color={THEME.colors.primaryDark} />
          </View>
          <Text style={styles.heroTitle}>Need help with an order?</Text>
          <Text style={styles.heroSub}>
            Submit a complaint below or contact our support desk directly.
          </Text>

          <View style={styles.contactRow}>
            <ScaleButton style={styles.whatsappBtn} onPress={handleOpenWhatsapp}>
              <AppIcon name="whatsapp" size={18} color={THEME.colors.white} />
              <Text style={styles.contactBtnText}>WhatsApp</Text>
            </ScaleButton>
            <ScaleButton style={styles.callBtn} onPress={handleCallSupport}>
              <AppIcon name="phone" size={18} color={THEME.colors.white} />
              <Text style={styles.contactBtnText}>Call Support</Text>
            </ScaleButton>
          </View>
        </View>

        <View
          style={styles.formCard}
          onLayout={(e) => setOffset('formCard', e.nativeEvent.layout.y)}
        >
          <View style={styles.formHeaderRow}>
            <AppIcon name="alert-circle-outline" size={20} color={THEME.colors.primaryDark} />
            <Text style={styles.formTitle}>Submit a Complaint</Text>
          </View>

          {paramOrderId && (
            <View style={styles.linkedOrderRow}>
              <AppIcon name="receipt" size={15} color={THEME.colors.inkSecondary} />
              <Text style={styles.linkedOrderText}>
                Linked to Order #{paramTicket || paramOrderId}
              </Text>
            </View>
          )}

          {lastSubmittedTicket && (
            <View style={styles.confirmationBox}>
              <AppIcon name="check-circle" size={18} color={THEME.colors.primaryDark} />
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
                  style={[styles.topicBtn, active && styles.topicBtnActive]}
                  onPress={() => handleSelectCategory(cat)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.topicText, active && styles.topicTextActive]}>
                    {cat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <View onLayout={(e) => setOffset('subject', e.nativeEvent.layout.y)}>
            <Text style={styles.fieldLabel}>Subject</Text>
            <TextInput
              style={[styles.input, focusedField === 'subject' && styles.inputFocused]}
              placeholder="Brief summary of the issue"
              placeholderTextColor={THEME.colors.inkSubtle}
              value={subject}
              onChangeText={setSubject}
              returnKeyType="next"
              blurOnSubmit={false}
              onFocus={() => {
                setFocusedField('subject');
                scrollToField('subject', 'formCard');
              }}
              onBlur={() => setFocusedField(null)}
              onSubmitEditing={() => nameInputRef.current?.focus()}
            />
          </View>

          <View onLayout={(e) => setOffset('name', e.nativeEvent.layout.y)}>
            <Text style={styles.fieldLabel}>Your Name</Text>
            <TextInput
              ref={nameInputRef}
              style={[styles.input, focusedField === 'name' && styles.inputFocused]}
              placeholder="Full Name"
              placeholderTextColor={THEME.colors.inkSubtle}
              value={name}
              onChangeText={setName}
              returnKeyType="next"
              blurOnSubmit={false}
              onFocus={() => {
                setFocusedField('name');
                scrollToField('name', 'formCard');
              }}
              onBlur={() => setFocusedField(null)}
              onSubmitEditing={() => phoneInputRef.current?.focus()}
            />
          </View>

          <View
            style={styles.twoColRow}
            onLayout={(e) => setOffset('contactRow', e.nativeEvent.layout.y)}
          >
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.fieldLabel}>Phone</Text>
              <TextInput
                ref={phoneInputRef}
                style={[
                  styles.input,
                  TABULAR_NUMS,
                  focusedField === 'phone' && styles.inputFocused,
                ]}
                placeholder="670 00 00 00"
                placeholderTextColor={THEME.colors.inkSubtle}
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
                returnKeyType="next"
                blurOnSubmit={false}
                onFocus={() => {
                  setFocusedField('phone');
                  scrollToField('contactRow', 'formCard');
                }}
                onBlur={() => setFocusedField(null)}
                onSubmitEditing={() => emailInputRef.current?.focus()}
              />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.fieldLabel}>Email</Text>
              <TextInput
                ref={emailInputRef}
                style={[styles.input, focusedField === 'email' && styles.inputFocused]}
                placeholder="you@example.com"
                placeholderTextColor={THEME.colors.inkSubtle}
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
                returnKeyType="next"
                blurOnSubmit={false}
                onFocus={() => {
                  setFocusedField('email');
                  scrollToField('contactRow', 'formCard');
                }}
                onBlur={() => setFocusedField(null)}
                onSubmitEditing={() => messageInputRef.current?.focus()}
              />
            </View>
          </View>

          <View onLayout={(e) => setOffset('message', e.nativeEvent.layout.y)}>
            <Text style={styles.fieldLabel}>Describe Your Complaint</Text>
            <TextInput
              ref={messageInputRef}
              style={[
                styles.input,
                styles.textArea,
                focusedField === 'message' && styles.inputFocused,
              ]}
              placeholder="Tell us what happened (order details, payment reference, or delivery feedback)..."
              placeholderTextColor={THEME.colors.inkSubtle}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              value={message}
              onChangeText={setMessage}
              onFocus={() => {
                setFocusedField('message');
                scrollToField('message', 'formCard');
              }}
              onBlur={() => setFocusedField(null)}
            />
          </View>

          <ScaleButton
            style={[styles.submitBtn, submitting && { opacity: 0.7 }]}
            onPress={handleSubmitComplaint}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color={THEME.colors.white} />
            ) : (
              <Text style={styles.submitBtnText}>Send Complaint to Support</Text>
            )}
          </ScaleButton>
        </View>

        {(loadingTickets || tickets.length > 0) && (
          <View style={{ marginBottom: 22 }}>
            <Text style={styles.sectionTitle}>Your Submitted Complaints</Text>
            {loadingTickets ? (
              <ActivityIndicator color={THEME.colors.primary} style={{ marginVertical: 12 }} />
            ) : (
              tickets.map((t) => {
                const isResolved = String(t.status || '').toUpperCase() === 'RESOLVED';
                return (
                  <View key={t.id} style={styles.ticketCard}>
                    <View style={styles.ticketHeaderRow}>
                      <Text style={styles.ticketSubject} numberOfLines={1}>
                        {t.subject}
                      </Text>
                      <Text
                        style={[
                          styles.statusText,
                          { color: isResolved ? THEME.colors.primaryDark : THEME.colors.warning },
                        ]}
                      >
                        {t.status || 'OPEN'}
                      </Text>
                    </View>
                    <Text style={styles.ticketMeta}>
                      Ref: {t.id} · {new Date(t.created_at).toLocaleDateString()}
                    </Text>
                    <Text style={styles.ticketMessage}>{t.message}</Text>
                  </View>
                );
              })
            )}
          </View>
        )}

        <Text style={styles.sectionTitle}>Frequently Asked Questions</Text>
        {FAQS.map((item, idx) => {
          const isOpen = openIndex === idx;
          return (
            <TouchableOpacity
              key={idx}
              style={styles.faqCard}
              onPress={() => setOpenIndex(isOpen ? -1 : idx)}
              activeOpacity={0.8}
            >
              <View style={styles.faqHeader}>
                <Text style={styles.faqQ}>{item.q}</Text>
                <AppIcon
                  name={isOpen ? 'chevron-down' : 'chevron-right'}
                  size={18}
                  color={THEME.colors.inkMuted}
                />
              </View>
              {isOpen && <Text style={styles.faqA}>{item.a}</Text>}
            </TouchableOpacity>
          );
        })}
        </ScrollView>
      </KeyboardSafeView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.colors.canvas },
  scrollContent: { padding: 16, paddingBottom: 60 },
  heroCard: {
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.xl,
    padding: 20,
    alignItems: 'center',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...CARD_SHADOW,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: THEME.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  heroTitle: {
    fontFamily: THEME.font,
    fontSize: rf(20),
    fontWeight: '800',
    color: THEME.colors.ink,
    marginBottom: 6,
  },
  heroSub: {
    fontFamily: THEME.font,
    fontSize: rf(15),
    color: THEME.colors.inkMuted,
    textAlign: 'center',
    lineHeight: rlh(21),
    marginBottom: 16,
  },
  contactRow: { flexDirection: 'row', gap: 10, width: '100%' },
  whatsappBtn: {
    flex: 1,
    backgroundColor: THEME.colors.primary,
    height: IS_NATIVE_MOBILE ? 52 : 48,
    borderRadius: THEME.radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  callBtn: {
    flex: 1,
    backgroundColor: THEME.colors.ink,
    height: IS_NATIVE_MOBILE ? 52 : 48,
    borderRadius: THEME.radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  contactBtnText: {
    fontFamily: THEME.font,
    color: THEME.colors.white,
    fontWeight: '700',
    fontSize: rf(15.5),
  },
  formCard: {
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.xl,
    padding: 18,
    marginBottom: 22,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...CARD_SHADOW,
  },
  formHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  formTitle: {
    fontFamily: THEME.font,
    fontSize: rf(18.5),
    fontWeight: '800',
    color: THEME.colors.ink,
  },
  linkedOrderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: THEME.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: THEME.radius.sm,
    marginBottom: 14,
    alignSelf: 'flex-start',
  },
  linkedOrderText: {
    fontFamily: THEME.font,
    fontSize: rf(14),
    fontWeight: '700',
    color: THEME.colors.ink,
    ...TABULAR_NUMS,
  },
  confirmationBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: THEME.colors.primarySoft,
    borderRadius: THEME.radius.md,
    padding: 12,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: THEME.colors.primaryBorder,
  },
  confirmationTitle: {
    fontFamily: THEME.font,
    fontSize: rf(14.5),
    fontWeight: '800',
    color: THEME.colors.primaryDark,
    ...TABULAR_NUMS,
  },
  confirmationSub: {
    fontFamily: THEME.font,
    fontSize: rf(14),
    color: THEME.colors.inkSecondary,
    marginTop: 2,
    lineHeight: rlh(19),
  },
  fieldLabel: {
    fontFamily: THEME.font,
    fontSize: rf(13.5),
    fontWeight: '700',
    color: THEME.colors.inkSecondary,
    marginBottom: 6,
  },
  topicBtn: {
    backgroundColor: THEME.colors.canvasAlt,
    paddingHorizontal: 14,
    minHeight: IS_NATIVE_MOBILE ? 44 : 40,
    borderRadius: THEME.radius.md,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  topicBtnActive: {
    backgroundColor: THEME.colors.ink,
    borderColor: THEME.colors.ink,
  },
  topicText: {
    fontFamily: THEME.font,
    fontSize: rf(14),
    fontWeight: '600',
    color: THEME.colors.inkSecondary,
  },
  topicTextActive: {
    color: THEME.colors.white,
    fontWeight: '700',
  },
  input: {
    fontFamily: THEME.font,
    backgroundColor: THEME.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: THEME.radius.md,
    paddingHorizontal: 14,
    height: IS_NATIVE_MOBILE ? 54 : 50,
    fontSize: rf(16),
    fontWeight: '600',
    color: THEME.colors.ink,
    marginBottom: 12,
  },
  inputFocused: {
    backgroundColor: THEME.colors.surface,
    borderColor: THEME.colors.primary,
    borderWidth: 1.5,
  },
  textArea: {
    height: IS_NATIVE_MOBILE ? 116 : 108,
    paddingTop: 12,
    paddingBottom: 12,
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 10,
  },
  submitBtn: {
    backgroundColor: THEME.colors.primary,
    height: IS_NATIVE_MOBILE ? 56 : 52,
    borderRadius: THEME.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  submitBtnText: {
    fontFamily: THEME.font,
    color: THEME.colors.white,
    fontWeight: '700',
    fontSize: rf(16),
  },
  sectionTitle: {
    fontFamily: THEME.font,
    fontSize: rf(17.5),
    fontWeight: '800',
    color: THEME.colors.ink,
    marginBottom: 10,
  },
  ticketCard: {
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.lg,
    padding: 15,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...CARD_SHADOW,
  },
  ticketHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  ticketSubject: {
    fontFamily: THEME.font,
    fontSize: rf(16),
    fontWeight: '700',
    color: THEME.colors.ink,
    flex: 1,
    minWidth: 0,
  },
  statusText: {
    fontFamily: THEME.font,
    fontSize: rf(12.5),
    fontWeight: '800',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    flexShrink: 0,
  },
  ticketMeta: {
    fontFamily: THEME.font,
    fontSize: rf(13.5),
    color: THEME.colors.inkMuted,
    fontWeight: '500',
    marginTop: 4,
    marginBottom: 6,
    ...TABULAR_NUMS,
  },
  ticketMessage: {
    fontFamily: THEME.font,
    fontSize: rf(14.5),
    color: THEME.colors.inkSecondary,
    lineHeight: rlh(21),
  },
  faqCard: {
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radius.lg,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...CARD_SHADOW,
  },
  faqHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 26,
  },
  faqQ: {
    fontFamily: THEME.font,
    fontSize: rf(15.5),
    fontWeight: '700',
    color: THEME.colors.ink,
    flex: 1,
    paddingRight: 10,
  },
  faqA: {
    fontFamily: THEME.font,
    fontSize: rf(14.5),
    color: THEME.colors.inkSecondary,
    lineHeight: rlh(22),
    marginTop: 10,
  },
});
