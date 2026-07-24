
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  ActivityIndicator,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Image,
  StatusBar,
  Dimensions,
  Platform,
  TextInput,
  KeyboardAvoidingView,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import CustomerBottomNavigation from '../../navigation/CustomerBottomNavigation';
import { useApp } from '../../context/AppContext';
import { createIssueReport, listMyIssues, listIssueReplies, replyToIssue } from '../../api/issuesApi';
import IssueChatPanel from '../../components/IssueChatPanel';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const isTinyPhone = SCREEN_WIDTH <= 340;
const isSmallPhone = SCREEN_WIDTH <= 375;

const H_PAD = isTinyPhone ? 12 : isSmallPhone ? 14 : 18;

const COLORS = {
  primary: '#062D67',
  teal: '#008D95',
  blue: '#0C65A8',
  green: '#149846',
  orange: '#EF8A14',
  red: '#E92014',
  text: '#0A2A5E',
  muted: '#5D6B86',
  lightMuted: '#8792A8',
  border: '#E7ECF3',
  white: '#FFFFFF',
  bg: '#F8FBFF',
  softTeal: '#EAF9F8',
  softGreen: '#E9F8ED',
  softRed: '#FFF1F1',
  softBlue: '#EEF6FF',
  softOrange: '#FFF4DE',
  softPurple: '#F4ECFF',
  purple: '#6941C6',
};

const LOGO = require('../../assets/images/homelogo.png');

const DEFAULT_PROFILE_IMAGE = '';
const SUPPORT_PHONE = String(process.env.EXPO_PUBLIC_SUPPORT_PHONE || '').trim();
const SUPPORT_EMAIL = String(process.env.EXPO_PUBLIC_SUPPORT_EMAIL || '').trim();

const SUPPORT_OPTIONS = [
  {
    id: 'admin-message',
    title: 'Message Operations',
    subtitle: 'Send problem directly to Operations Head',
    icon: 'shield-checkmark-outline',
    route: 'CustomerMessageAdminScreen',
  },
  {
    id: 'call',
    title: 'Call Support',
    subtitle: 'Talk to our support executive',
    icon: 'call-outline',
    route: 'CustomerCallSupportScreen',
  },
  {
    id: 'email',
    title: 'Email Support',
    subtitle: 'Send an email to our support team',
    icon: 'mail-outline',
    route: 'CustomerEmailSupportScreen',
  },
];

const FAQS = [
  {
    id: 'faq-1',
    question: 'How to send a problem to Operations Head?',
    answer:
      'Open Support, tap Message Operations, select issue type, enter subject and message, then submit. Operations Head will receive it directly.',
  },
  {
    id: 'faq-2',
    question: 'How to view saved documents?',
    answer:
      'Open Profile, tap Saved Documents, and you can view your saved booking documents. You can also save documents from the booking document screen.',
  },
  {
    id: 'faq-3',
    question: 'How to check booking status?',
    answer:
      'Open My Bookings from the bottom navigation or profile screen. Tap your booking card to view booking status, payment details, visit details, and documents.',
  },
  {
    id: 'faq-4',
    question: 'How to reschedule a site visit?',
    answer:
      'Open your booking details and check the site visit section. You can also use Message Operations, Call Support, or Email Support to request a new visit time.',
  },
];

const ISSUE_CATEGORIES = [
  'Booking Issue',
  'Payment Issue',
  'Document Issue',
  'Site Visit Issue',
  'Unit / Plot Issue',
  'Other Problem',
];

const PRIORITIES = ['Normal', 'Important', 'Urgent'];

function clean(value, fallback = '') {
  if (value === undefined || value === null) return fallback;
  return String(value).trim() || fallback;
}

function getCustomerProfile(app) {
  const user = app?.auth?.user || {};
  const profile = app?.profiles?.customer || {};

  return {
    id: user.id || profile.id || profile.phone || user.phone || 'CUSTOMER-LOCAL',
    name: user.name || profile.name || 'Customer',
    phone: user.phone || user.mobile || profile.phone || profile.mobile || '',
    email: user.email || profile.email || '',
    avatar:
      user.avatar ||
      user.profileImage ||
      profile.avatar ||
      profile.profileImage ||
      DEFAULT_PROFILE_IMAGE,
  };
}

function getBookingOptions(app, customerId) {
  const bookingsFromGetter = app.getBookingsByCustomer?.(customerId);
  const source = Array.isArray(bookingsFromGetter) ? bookingsFromGetter : app.bookings || [];

  return source
    .filter(booking => customerId === 'CUSTOMER-LOCAL' || !booking.customerId || booking.customerId === customerId)
    .slice(0, 8)
    .map(booking => ({
      id: booking.id,
      label: `${booking.ventureName || booking.projectName || 'Booking'} - ${booking.unitNumber || booking.unitNo || booking.selectedUnitNo || '-'}`,
      raw: booking,
    }));
}

function openPhone(phone) {
  Linking.openURL(`tel:${phone}`).catch(() => {});
}

function openEmail(email, subject = 'Support Request', body = '') {
  const encodedSubject = encodeURIComponent(subject);
  const encodedBody = encodeURIComponent(body);
  Linking.openURL(`mailto:${email}?subject=${encodedSubject}&body=${encodedBody}`).catch(() => {});
}

function formatTicketDate(value) {
  const date = value ? new Date(value) : null;

  if (!date || Number.isNaN(date.getTime())) {
    return 'Just now';
  }

  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function isResolvedTicket(ticket = {}) {
  const status = String(ticket.status || '').toLowerCase();
  return status.includes('resolved') || status.includes('closed');
}

function normalizeSupportTicket(issue = {}, index = 0) {
  const id = clean(issue.issueId || issue.id || issue.ticketId, `ISSUE-${index + 1}`);
  const replies = Array.isArray(issue.replies) ? issue.replies : [];
  const latestReply = issue.latestReply || replies[replies.length - 1] || null;

  return {
    ...issue,
    id,
    issueId: id,
    title: clean(issue.title || issue.subject || issue.issueTitle, 'Support Ticket'),
    message: clean(issue.message || issue.description || issue.details, ''),
    status: clean(issue.status || issue.adminStatus, 'Open'),
    priority: clean(issue.priority, 'Normal'),
    category: clean(issue.category || issue.type, 'General'),
    reply: clean(issue.reply || issue.managerNote || issue.latestReplyMessage, ''),
    latestReply,
    replies,
    reporterName: issue.reporterName || issue.customerName || issue.senderName || '',
    latestReplyMessage: issue.latestReplyMessage || issue.reply || '',
    latestReplyBy: issue.latestReplyBy || '',
    latestReplyRole: issue.latestReplyRole || '',
    createdAt: issue.createdAt || issue.reportedAt || new Date().toISOString(),
    updatedAt: issue.updatedAt || issue.createdAt || new Date().toISOString(),
  };
}

function getRouteNames(navigation) {
  const names = [];

  try {
    const state = navigation?.getState?.();
    if (Array.isArray(state?.routeNames)) names.push(...state.routeNames);

    const parent = navigation?.getParent?.();
    const parentState = parent?.getState?.();
    if (Array.isArray(parentState?.routeNames)) names.push(...parentState.routeNames);

    const grandParent = parent?.getParent?.();
    const grandParentState = grandParent?.getState?.();
    if (Array.isArray(grandParentState?.routeNames)) names.push(...grandParentState.routeNames);
  } catch (error) {
    return [];
  }

  return [...new Set(names)];
}

function safeNavigate(navigation, routeName, params = {}) {
  const availableRoutes = getRouteNames(navigation);

  if (availableRoutes.length > 0 && !availableRoutes.includes(routeName)) {
    return false;
  }

  navigation?.navigate?.(routeName, params);
  return true;
}

function navigateBack(navigation, fallback = 'SupportScreen') {
  if (navigation?.canGoBack?.()) {
    navigation.goBack();
    return;
  }

  safeNavigate(navigation, fallback);
}

function buildAdminMessagePayload({
  app,
  category,
  priority,
  title,
  description,
  selectedBooking,
  source = 'CUSTOMER_ADMIN_MESSAGE',
}) {
  const customer = getCustomerProfile(app);
  const ticketId = `ADM-MSG-${Date.now().toString().slice(-8)}`;

  return {
    id: ticketId,
    ticketId,
    source,
    category,
    priority,
    subject: clean(title),
    title: clean(title),
    message: clean(description),
    description: clean(description),
    status: 'OPEN',
    adminStatus: 'UNREAD',
    customerId: customer.id,
    customerName: customer.name,
    customerPhone: customer.phone,
    customerEmail: customer.email,
    bookingId: selectedBooking?.id || '',
    bookingTitle: selectedBooking?.label || '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}



export default function SupportScreen({ navigation }) {
  const app = useApp();
  const customer = getCustomerProfile(app);

  const [toast, setToast] = useState('');

  const showToast = text => {
    setToast(text);
    setTimeout(() => setToast(''), 1700);
  };

  const goBack = () => {
    if (navigation?.canGoBack?.()) {
      navigation.goBack();
      return;
    }

    const opened = safeNavigate(navigation, 'CustomerProfile');

    if (!opened) {
      safeNavigate(navigation, 'CustomerHome');
    }
  };

  const goToScreen = (routeName, params = {}) => {
    const opened = safeNavigate(navigation, routeName, params);

    if (!opened) {
      showToast(`${routeName} not added in navigator`);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

      <View style={styles.screen}>
        <View pointerEvents="none" style={styles.topWatermark} />

        <SupportHeader
          profileImage={customer.avatar}
          navigation={navigation}
          onBack={goBack}
          onNotification={() => goToScreen('CustomerNotificationScreen')}
        />

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <Text style={styles.pageTitle}>Support</Text>
          <Text style={styles.pageSubtitle}>Send problems to Operations Head or contact support</Text>

          <TouchableOpacity
            activeOpacity={0.9}
            style={styles.adminDirectCard}
            onPress={() => goToScreen('CustomerMessageAdminScreen')}
          >
            <View style={styles.adminIconCircle}>
              <Ionicons name="shield-checkmark-outline" size={36} color={COLORS.teal} />
            </View>

            <View style={styles.adminDirectTextBox}>
              <Text style={styles.adminDirectTitle}>Send Problem to Operations Head</Text>
              <Text style={styles.adminDirectText}>
                Booking, payment, documents, site visit or any issue can be sent directly to Operations Head.
              </Text>

              <View style={styles.adminDirectButton}>
                <Text style={styles.adminDirectButtonText}>Message Operations</Text>
                <Ionicons name="arrow-forward" size={16} color={COLORS.white} />
              </View>
            </View>
          </TouchableOpacity>

          <Text style={styles.sectionTitle}>Support Options</Text>

          <View style={styles.listCard}>
            {SUPPORT_OPTIONS.map((item, index) => (
              <OptionRow
                key={item.id}
                item={item}
                isLast={index === SUPPORT_OPTIONS.length - 1}
                onPress={() => goToScreen(item.route)}
              />
            ))}
          </View>

          <Text style={styles.sectionTitle}>FAQ</Text>

          <View style={styles.listCard}>
            {FAQS.map((faq, index) => (
              <FAQRow
                key={faq.id}
                faq={faq}
                isLast={index === FAQS.length - 1}
                onPress={() => goToScreen('CustomerFAQDetailScreen', { faq })}
              />
            ))}
          </View>
        </ScrollView>

        <CustomerBottomNavigation navigation={navigation} activeTab="Profile" />

        {toast ? (
          <View style={styles.toast}>
            <Text style={styles.toastText}>{toast}</Text>
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

export function CustomerMessageAdminScreen({ navigation }) {
  const app = useApp();
  const customer = getCustomerProfile(app);

  const bookingOptions = useMemo(
    () => getBookingOptions(app, customer.id),
    [app.bookings, customer.id]
  );

  const [category, setCategory] = useState('Booking Issue');
  const [priority, setPriority] = useState('Normal');
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [submittedTicket, setSubmittedTicket] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [ticketsLoading, setTicketsLoading] = useState(true);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [ticketReplies, setTicketReplies] = useState([]);
  const [replyText, setReplyText] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [toast, setToast] = useState('');

  const showToast = text => {
    setToast(clean(text, 'Something went wrong'));
    setTimeout(() => setToast(''), 2200);
  };

  const loadTickets = useCallback(async () => {
    setTicketsLoading(true);
    const result = await listMyIssues();
    if (result?.ok) {
      const rows = (Array.isArray(result.data) ? result.data : [])
        .map(normalizeSupportTicket)
        .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime());
      setTickets(rows);
      setSelectedTicket(current => {
        if (!current) return current;
        return rows.find(row => row.issueId === current.issueId) || current;
      });
    } else {
      showToast(result?.message || 'Unable to load saved messages');
    }
    setTicketsLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadTickets();
    }, [loadTickets])
  );

  const openTicketChat = async ticket => {
    const normalized = normalizeSupportTicket(ticket);
    setSelectedTicket(normalized);
    setReplyText('');
    setChatLoading(true);

    const result = await listIssueReplies(normalized.issueId);
    if (result?.ok) {
      setTicketReplies(Array.isArray(result.data) ? result.data : []);
    } else {
      setTicketReplies(Array.isArray(normalized.replies) ? normalized.replies : []);
      showToast(result?.message || 'Unable to load chat replies');
    }
    setChatLoading(false);
  };

  const closeTicketChat = () => {
    setSelectedTicket(null);
    setTicketReplies([]);
    setReplyText('');
  };

  const sendTicketReply = async () => {
    const message = clean(replyText, '');
    if (!message) {
      showToast('Please type a reply');
      return;
    }
    if (!selectedTicket?.issueId) {
      showToast('Ticket ID is missing');
      return;
    }

    setChatLoading(true);
    const result = await replyToIssue(selectedTicket.issueId, { message });
    if (!result?.ok) {
      setChatLoading(false);
      showToast(result?.message || 'Unable to send reply');
      return;
    }

    setReplyText('');
    const [replyResult] = await Promise.all([
      listIssueReplies(selectedTicket.issueId),
      loadTickets(),
    ]);
    if (replyResult?.ok) {
      setTicketReplies(Array.isArray(replyResult.data) ? replyResult.data : []);
    }
    setSelectedTicket(current => normalizeSupportTicket({ ...current, ...(result.data || {}) }));
    setChatLoading(false);
    showToast('Reply sent to Operations Head');
  };

  const submitToAdmin = async () => {
    const cleanTitle = clean(title, '');
    const cleanDescription = clean(description, '');

    if (!cleanTitle) {
      showToast('Please enter problem title');
      return;
    }
    if (!cleanDescription) {
      showToast('Please describe your problem');
      return;
    }

    const payload = buildAdminMessagePayload({
      app,
      category,
      priority,
      title: cleanTitle,
      description: cleanDescription,
      selectedBooking,
      source: 'CUSTOMER_DIRECT_ADMIN_MESSAGE',
    });

    const apiResult = await createIssueReport({
      target: 'Admin',
      sendTo: 'Admin',
      category,
      priority,
      title: cleanTitle,
      subject: cleanTitle,
      message: cleanDescription,
      description: cleanDescription,
      bookingId: selectedBooking?.id || '',
      bookingTitle: selectedBooking?.label || '',
    });

    if (!apiResult?.ok) {
      showToast(apiResult?.message || 'Unable to send issue to backend');
      return;
    }

    const savedPayload = normalizeSupportTicket({
      ...payload,
      ...(apiResult.data || {}),
      sendTo: 'Admin',
      to: 'Admin',
    });

    setSubmittedTicket(savedPayload);
    setTickets(current => [savedPayload, ...current.filter(row => row.issueId !== savedPayload.issueId)]);
    setTitle('');
    setDescription('');
    showToast('Message saved and sent to Operations Head');
  };

  const createAnother = () => {
    setSubmittedTicket(null);
    setCategory('Booking Issue');
    setPriority('Normal');
    setSelectedBooking(null);
    setTitle('');
    setDescription('');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.screen}>
          <View pointerEvents="none" style={styles.topWatermark} />

          <SupportHeader
            profileImage={customer.avatar}
            navigation={navigation}
            onBack={() => navigateBack(navigation, 'SupportScreen')}
          />

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollContent}
          >
            <Text style={styles.pageTitleSmall}>Message Operations</Text>
            <Text style={styles.pageSubtitle}>
              Every message is saved as a support ticket. Reopen it anytime and continue the same chat with Operations Head.
            </Text>

            {selectedTicket ? (
              <IssueChatPanel
                issue={selectedTicket}
                replies={ticketReplies}
                replyText={replyText}
                onChangeReplyText={setReplyText}
                onSendReply={sendTicketReply}
                onClose={closeTicketChat}
                loading={chatLoading}
                title="Customer & Operations Chat"
                inputPlaceholder="Reply to Operations Head..."
                sendLabel="Send Reply"
                colors={{
                  navy: COLORS.primary,
                  text: COLORS.text,
                  muted: COLORS.muted,
                  line: COLORS.border,
                  white: COLORS.white,
                  green: COLORS.green,
                  blue: COLORS.blue,
                  orange: COLORS.orange,
                  softBlue: COLORS.softBlue,
                  softGreen: COLORS.softGreen,
                  softOrange: COLORS.softOrange,
                }}
              />
            ) : (
              <>
                {submittedTicket ? (
                  <View style={styles.successCard}>
                    <View style={styles.successIconCircle}>
                      <Ionicons name="checkmark-circle" size={48} color={COLORS.green} />
                    </View>

                    <Text style={styles.successTitle}>Message Saved & Sent</Text>
                    <Text style={styles.successText}>
                      Ticket {submittedTicket.issueId} is saved in My Messages. You can reopen this chat anytime.
                    </Text>

                    <View style={styles.ticketInfoCard}>
                      <InfoLine label="Issue Type" value={submittedTicket.category} />
                      <InfoLine label="Priority" value={submittedTicket.priority} />
                      <InfoLine label="Status" value={submittedTicket.status} />
                      <InfoLine label="Customer" value={submittedTicket.customerName || customer.name} />
                    </View>

                    <TouchableOpacity
                      activeOpacity={0.85}
                      style={styles.primaryButton}
                      onPress={() => openTicketChat(submittedTicket)}
                    >
                      <Ionicons name="chatbubbles-outline" size={19} color={COLORS.white} />
                      <Text style={styles.primaryButtonText}>Open This Chat</Text>
                    </TouchableOpacity>

                    <TouchableOpacity activeOpacity={0.85} style={styles.secondaryButton} onPress={createAnother}>
                      <Ionicons name="add-circle-outline" size={19} color={COLORS.teal} />
                      <Text style={styles.secondaryButtonText}>Send Another Message</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <>
                    <View style={styles.adminNoticeCard}>
                      <View style={styles.adminNoticeIcon}>
                        <Ionicons name="megaphone-outline" size={26} color={COLORS.teal} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.adminNoticeTitle}>Direct Operations Message</Text>
                        <Text style={styles.adminNoticeText}>
                          Use this for booking approval, payment, documents, site visit, unit details, or any customer issue.
                        </Text>
                      </View>
                    </View>

                    <View style={styles.formCard}>
                      <Text style={styles.formLabelOnly}>Issue Category</Text>
                      <View style={styles.categoryRow}>
                        {ISSUE_CATEGORIES.map(item => {
                          const selected = category === item;
                          return (
                            <TouchableOpacity
                              key={item}
                              activeOpacity={0.82}
                              style={[styles.categoryChip, selected && styles.categoryChipActive]}
                              onPress={() => setCategory(item)}
                            >
                              <Text style={[styles.categoryChipText, selected && styles.categoryChipTextActive]}>{item}</Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>

                      <Text style={styles.formLabelOnly}>Priority</Text>
                      <View style={styles.priorityRow}>
                        {PRIORITIES.map(item => {
                          const selected = priority === item;
                          const urgent = item === 'Urgent';
                          return (
                            <TouchableOpacity
                              key={item}
                              activeOpacity={0.82}
                              style={[
                                styles.priorityChip,
                                selected && styles.priorityChipActive,
                                selected && urgent && styles.priorityChipUrgent,
                              ]}
                              onPress={() => setPriority(item)}
                            >
                              <Ionicons
                                name={urgent ? 'alert-circle-outline' : 'flag-outline'}
                                size={14}
                                color={selected ? COLORS.white : urgent ? COLORS.red : COLORS.teal}
                              />
                              <Text style={[styles.priorityChipText, selected && styles.priorityChipTextActive]}>{item}</Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>

                      {bookingOptions.length ? (
                        <>
                          <Text style={styles.formLabelOnly}>Related Booking Optional</Text>
                          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.bookingChipScroll}>
                            <TouchableOpacity
                              activeOpacity={0.82}
                              style={[styles.bookingChip, !selectedBooking && styles.bookingChipActive]}
                              onPress={() => setSelectedBooking(null)}
                            >
                              <Text style={[styles.bookingChipText, !selectedBooking && styles.bookingChipTextActive]}>No Booking</Text>
                            </TouchableOpacity>
                            {bookingOptions.map(item => {
                              const selected = selectedBooking?.id === item.id;
                              return (
                                <TouchableOpacity
                                  key={item.id}
                                  activeOpacity={0.82}
                                  style={[styles.bookingChip, selected && styles.bookingChipActive]}
                                  onPress={() => setSelectedBooking(item)}
                                >
                                  <Text style={[styles.bookingChipText, selected && styles.bookingChipTextActive]}>{item.label}</Text>
                                </TouchableOpacity>
                              );
                            })}
                          </ScrollView>
                        </>
                      ) : null}

                      <FormInput
                        label="Problem Title"
                        icon="document-text-outline"
                        value={title}
                        onChangeText={setTitle}
                        placeholder="Example: Payment approval not updated"
                      />
                      <FormInput
                        label="Message to Operations"
                        icon="chatbox-ellipses-outline"
                        value={description}
                        onChangeText={setDescription}
                        placeholder="Explain the problem clearly..."
                        multiline
                        isLast
                      />
                    </View>

                    <TouchableOpacity activeOpacity={0.88} style={styles.primaryButton} onPress={submitToAdmin}>
                      <Ionicons name="send-outline" size={19} color={COLORS.white} />
                      <Text style={styles.primaryButtonText}>Save & Send to Operations</Text>
                    </TouchableOpacity>
                  </>
                )}

                <View style={styles.ticketHistorySection}>
                  <View style={styles.ticketReplyHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.sectionTitle}>My Messages</Text>
                      <Text style={styles.ticketReplyMeta}>Saved support tickets and complete chat history</Text>
                    </View>
                    <TouchableOpacity activeOpacity={0.8} style={styles.contactActionButton} onPress={loadTickets}>
                      <Ionicons name="refresh-outline" size={19} color={COLORS.teal} />
                    </TouchableOpacity>
                  </View>

                  {ticketsLoading ? (
                    <View style={styles.ticketReplyCard}>
                      <ActivityIndicator color={COLORS.teal} />
                      <Text style={[styles.waitingReplyText, { textAlign: 'center' }]}>Loading saved messages...</Text>
                    </View>
                  ) : tickets.length ? (
                    tickets.map(ticket => (
                      <TouchableOpacity
                        key={ticket.issueId}
                        activeOpacity={0.86}
                        style={styles.ticketReplyCard}
                        onPress={() => openTicketChat(ticket)}
                      >
                        <View style={styles.ticketReplyHeader}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.ticketReplyTitle} numberOfLines={1}>{ticket.title}</Text>
                            <Text style={styles.ticketReplyMeta} numberOfLines={1}>
                              {ticket.issueId} • {formatTicketDate(ticket.updatedAt || ticket.createdAt)}
                            </Text>
                          </View>
                          <View style={styles.ticketStatusPill}>
                            <Text style={styles.ticketStatusText}>{ticket.status}</Text>
                          </View>
                        </View>
                        <Text style={styles.ticketReplyMessage} numberOfLines={2}>{ticket.message}</Text>
                        {ticket.latestReplyMessage || ticket.reply ? (
                          <View style={styles.adminReplyBox}>
                            <Text style={styles.adminReplyLabel}>Latest Reply</Text>
                            <Text style={styles.adminReplyText} numberOfLines={2}>{ticket.latestReplyMessage || ticket.reply}</Text>
                          </View>
                        ) : (
                          <Text style={styles.waitingReplyText}>Waiting for Operations Head reply</Text>
                        )}
                        <View style={styles.openTicketChatRow}>
                          <Ionicons name="chatbubbles-outline" size={15} color={COLORS.blue} />
                          <Text style={styles.openTicketChatText}>View full chat</Text>
                        </View>
                      </TouchableOpacity>
                    ))
                  ) : (
                    <View style={styles.ticketReplyCard}>
                      <Text style={styles.ticketReplyTitle}>No saved messages yet</Text>
                      <Text style={styles.waitingReplyText}>Send your first message and it will appear here.</Text>
                    </View>
                  )}
                </View>
              </>
            )}
          </ScrollView>

          <CustomerBottomNavigation navigation={navigation} activeTab="Profile" />

          {toast ? (
            <View style={styles.toast}>
              <Text style={styles.toastText}>{toast}</Text>
            </View>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function CustomerCallSupportScreen({ navigation }) {
  const app = useApp();
  const customer = getCustomerProfile(app);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

      <View style={styles.screen}>
        <View pointerEvents="none" style={styles.topWatermark} />

        <SupportHeader
          profileImage={customer.avatar}
          navigation={navigation}
          onBack={() => navigateBack(navigation, 'SupportScreen')}
        />

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <Text style={styles.pageTitleSmall}>Call Support</Text>
          <Text style={styles.pageSubtitle}>Talk directly with our support team.</Text>

          <View style={styles.callHeroCard}>
            <View style={styles.callIconCircle}>
              <Ionicons name="call" size={38} color={COLORS.teal} />
            </View>

            <Text style={styles.callTitle}>Need quick help?</Text>
            <Text style={styles.callText}>
              Our team is available Monday to Saturday, 9:00 AM to 7:00 PM.
            </Text>

            <TouchableOpacity
              activeOpacity={0.85}
              style={[styles.primaryButton, !SUPPORT_PHONE && { opacity: 0.55 }]}
              disabled={!SUPPORT_PHONE}
              onPress={() => SUPPORT_PHONE && openPhone(SUPPORT_PHONE)}
            >
              <Ionicons name="call-outline" size={19} color={COLORS.white} />
              <Text style={styles.primaryButtonText}>{SUPPORT_PHONE ? 'Call Main Support' : 'Support phone not configured'}</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.adminNoticeCard}
            onPress={() => safeNavigate(navigation, 'CustomerMessageAdminScreen')}
          >
            <View style={styles.adminNoticeIcon}>
              <Ionicons name="shield-checkmark-outline" size={26} color={COLORS.teal} />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.adminNoticeTitle}>Need admin action?</Text>
              <Text style={styles.adminNoticeText}>
                Send your problem directly to admin from here.
              </Text>
            </View>

            <Ionicons name="chevron-forward" size={22} color={COLORS.teal} />
          </TouchableOpacity>


        </ScrollView>

        <CustomerBottomNavigation navigation={navigation} activeTab="Profile" />
      </View>
    </SafeAreaView>
  );
}

export function CustomerEmailSupportScreen({ navigation }) {
  const app = useApp();
  const customer = getCustomerProfile(app);

  const [subject, setSubject] = useState('Support Request');
  const [message, setMessage] = useState('');
  const [toast, setToast] = useState('');

  const showToast = text => {
    setToast(text);
    setTimeout(() => setToast(''), 1700);
  };

  const sendEmail = () => {
    if (!SUPPORT_EMAIL) {
      showToast('Support email is not configured');
      return;
    }
    if (!subject.trim() || !message.trim()) {
      showToast('Please enter subject and message');
      return;
    }

    openEmail(SUPPORT_EMAIL, subject, message);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.screen}>
          <View pointerEvents="none" style={styles.topWatermark} />

          <SupportHeader
            profileImage={customer.avatar}
            navigation={navigation}
            onBack={() => navigateBack(navigation, 'SupportScreen')}
          />

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            <Text style={styles.pageTitleSmall}>Email Support</Text>
            <Text style={styles.pageSubtitle}>Send your query and our team will reply soon.</Text>

            <View style={styles.formCard}>
              <FormInput
                label="Subject"
                icon="mail-outline"
                value={subject}
                onChangeText={setSubject}
                placeholder="Enter subject"
              />

              <FormInput
                label="Message"
                icon="document-text-outline"
                value={message}
                onChangeText={setMessage}
                placeholder="Describe your issue"
                multiline
                isLast
              />
            </View>

            <TouchableOpacity activeOpacity={0.85} style={styles.primaryButton} onPress={sendEmail}>
              <Ionicons name="send-outline" size={19} color={COLORS.white} />
              <Text style={styles.primaryButtonText}>Send Email</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.secondaryButton}
              onPress={() => safeNavigate(navigation, 'CustomerMessageAdminScreen')}
            >
              <Ionicons name="shield-checkmark-outline" size={18} color={COLORS.teal} />
              <Text style={styles.secondaryButtonText}>Send to Operations Instead</Text>
            </TouchableOpacity>

            <View style={styles.noteCard}>
              <Ionicons name="information-circle-outline" size={22} color={COLORS.teal} />
              <Text style={styles.noteText}>
                {SUPPORT_EMAIL ? `You can also email us directly at ${SUPPORT_EMAIL}.` : 'Configure a real support email in the app environment before release.'}
              </Text>
            </View>
          </ScrollView>

          <CustomerBottomNavigation navigation={navigation} activeTab="Profile" />

          {toast ? (
            <View style={styles.toast}>
              <Text style={styles.toastText}>{toast}</Text>
            </View>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function CustomerFAQDetailScreen({ navigation, route }) {
  const app = useApp();
  const customer = getCustomerProfile(app);
  const faq = route?.params?.faq || FAQS[0];

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

      <View style={styles.screen}>
        <View pointerEvents="none" style={styles.topWatermark} />

        <SupportHeader
          profileImage={customer.avatar}
          navigation={navigation}
          onBack={() => navigateBack(navigation, 'SupportScreen')}
        />

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <Text style={styles.pageTitleSmall}>FAQ Details</Text>
          <Text style={styles.pageSubtitle}>Frequently asked support question.</Text>

          <View style={styles.faqDetailCard}>
            <View style={styles.faqDetailIcon}>
              <Ionicons name="help" size={34} color={COLORS.teal} />
            </View>

            <Text style={styles.faqDetailQuestion}>{faq.question}</Text>
            <Text style={styles.faqDetailAnswer}>{faq.answer}</Text>
          </View>

          <Text style={styles.sectionTitle}>Need More Help?</Text>

          <View style={styles.listCard}>
            <OptionRow
              item={{
                title: 'Message Operations',
                subtitle: 'Send problem directly to Operations Head',
                icon: 'shield-checkmark-outline',
              }}
              onPress={() => safeNavigate(navigation, 'CustomerMessageAdminScreen')}
            />

            <OptionRow
              item={{
                title: 'Call Support',
                subtitle: 'Talk to our support executive',
                icon: 'call-outline',
              }}
              onPress={() => safeNavigate(navigation, 'CustomerCallSupportScreen')}
            />

            <OptionRow
              item={{
                title: 'Email Support',
                subtitle: 'Send an email to our support team',
                icon: 'mail-outline',
              }}
              isLast
              onPress={() => safeNavigate(navigation, 'CustomerEmailSupportScreen')}
            />
          </View>
        </ScrollView>

        <CustomerBottomNavigation navigation={navigation} activeTab="Profile" />
      </View>
    </SafeAreaView>
  );
}

export const CustomerSupportScreen = SupportScreen;

function SupportHeader({ navigation, onBack, onNotification, profileImage }) {
  return (
    <View style={styles.header}>
      <TouchableOpacity activeOpacity={0.75} onPress={onBack} style={styles.backButton}>
        <Ionicons name="arrow-back" size={isTinyPhone ? 22 : 25} color={COLORS.teal} />
      </TouchableOpacity>

      <Image source={LOGO} style={styles.logo} resizeMode="contain" />

      <TouchableOpacity
        activeOpacity={0.82}
        style={styles.notificationButton}
        onPress={() => {
          if (onNotification) {
            onNotification();
          } else {
            safeNavigate(navigation, 'CustomerNotificationScreen');
          }
        }}
      >
        <Ionicons name="notifications-outline" size={isTinyPhone ? 19 : 21} color={COLORS.primary} />
        <View style={styles.notificationDot} />
      </TouchableOpacity>

      {profileImage || DEFAULT_PROFILE_IMAGE ? (
        <Image source={{ uri: profileImage || DEFAULT_PROFILE_IMAGE }} style={styles.headerAvatar} />
      ) : (
        <View style={[styles.headerAvatar, styles.headerAvatarFallback]}>
          <Ionicons name="person-outline" size={18} color={COLORS.teal} />
        </View>
      )}
    </View>
  );
}

function OptionRow({ item, isLast, onPress }) {
  return (
    <TouchableOpacity activeOpacity={0.8} onPress={onPress}>
      <View style={[styles.optionRow, !isLast && styles.optionBorder]}>
        <View style={styles.optionIconCircle}>
          <Ionicons name={item.icon} size={isTinyPhone ? 21 : 24} color={COLORS.teal} />
        </View>

        <View style={styles.optionTextBox}>
          <Text style={styles.optionTitle} numberOfLines={1}>
            {item.title}
          </Text>
          <Text style={styles.optionSubtitle} numberOfLines={1}>
            {item.subtitle}
          </Text>
        </View>

        <Ionicons name="chevron-forward" size={23} color="#7D879A" />
      </View>
    </TouchableOpacity>
  );
}

function FAQRow({ faq, isLast, onPress }) {
  return (
    <TouchableOpacity activeOpacity={0.8} onPress={onPress}>
      <View style={[styles.faqRow, !isLast && styles.faqBorder]}>
        <View style={styles.faqIconCircle}>
          <Ionicons name="help" size={19} color={COLORS.teal} />
        </View>

        <Text style={styles.faqText} numberOfLines={1}>
          {faq.question}
        </Text>

        <Ionicons name="chevron-forward" size={23} color="#7D879A" />
      </View>
    </TouchableOpacity>
  );
}

function MessageBubble({ message }) {
  const isUser = message.sender === 'user';

  return (
    <View style={[styles.messageWrap, isUser && styles.messageWrapUser]}>
      <View style={[styles.messageBubble, isUser ? styles.userBubble : styles.agentBubble]}>
        <Text style={[styles.messageText, isUser && styles.userMessageText]}>
          {message.text}
        </Text>
      </View>
    </View>
  );
}

function InfoLine({ label, value }) {
  return (
    <View style={styles.infoLine}>
      <Text style={styles.infoLineLabel}>{label}</Text>
      <Text style={styles.infoLineValue} numberOfLines={1}>
        {value || '-'}
      </Text>
    </View>
  );
}

function FormInput({
  label,
  icon,
  value,
  onChangeText,
  placeholder,
  multiline = false,
  isLast = false,
}) {
  return (
    <View style={[styles.formInputRow, isLast && styles.formInputLast]}>
      <View style={styles.inputLabelRow}>
        <Ionicons name={icon} size={18} color={COLORS.teal} />
        <Text style={styles.inputLabel}>{label}</Text>
      </View>

      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#9AA5B8"
        multiline={multiline}
        style={[styles.formInput, multiline && styles.formTextArea]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.white,
  },

  keyboardView: {
    flex: 1,
  },

  screen: {
    flex: 1,
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
    backgroundColor: COLORS.bg,
    overflow: 'hidden',
  },

  topWatermark: {
    position: 'absolute',
    top: 0,
    right: -42,
    width: isTinyPhone ? 150 : 205,
    height: isTinyPhone ? 110 : 145,
    backgroundColor: '#E4F9FC',
    borderBottomLeftRadius: 170,
    opacity: 0.88,
  },

  header: {
    height: isTinyPhone ? 66 : 76,
    paddingTop: Platform.OS === 'android' ? 6 : 0,
    paddingHorizontal: H_PAD,
    flexDirection: 'row',
    alignItems: 'center',
  },

  backButton: {
    width: isTinyPhone ? 34 : 40,
    height: isTinyPhone ? 34 : 40,
    borderRadius: 20,
    backgroundColor: COLORS.softTeal,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: isTinyPhone ? 5 : 7,
  },

  logo: {
    flex: 1,
    height: isTinyPhone ? 40 : 48,
    maxWidth: isTinyPhone ? 178 : 238,
  },

  notificationButton: {
    width: isTinyPhone ? 34 : 40,
    height: isTinyPhone ? 34 : 40,
    borderRadius: 20,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: isTinyPhone ? 5 : 7,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },

  notificationDot: {
    position: 'absolute',
    top: 6,
    right: 7,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.red,
    borderWidth: 1,
    borderColor: COLORS.white,
  },

  headerAvatar: {
    width: isTinyPhone ? 36 : 42,
    height: isTinyPhone ? 36 : 42,
    borderRadius: isTinyPhone ? 18 : 21,
    borderWidth: 2,
    borderColor: COLORS.white,
    marginLeft: isTinyPhone ? 5 : 8,
    backgroundColor: COLORS.softTeal,
  },
  headerAvatarFallback: { alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.softTeal },

  scrollContent: {
    paddingHorizontal: H_PAD,
    paddingBottom: Platform.OS === 'ios' ? 120 : 108,
  },

  chatScrollContent: {
    paddingHorizontal: H_PAD,
    paddingBottom: Platform.OS === 'ios' ? 92 : 86,
  },

  pageTitle: {
    fontSize: isTinyPhone ? 29 : isSmallPhone ? 34 : 39,
    color: COLORS.primary,
    fontWeight: '900',
    letterSpacing: -0.5,
  },

  pageTitleSmall: {
    fontSize: isTinyPhone ? 25 : isSmallPhone ? 28 : 31,
    color: COLORS.primary,
    fontWeight: '900',
    letterSpacing: -0.35,
  },

  pageSubtitle: {
    marginTop: 5,
    color: COLORS.muted,
    fontSize: isTinyPhone ? 12.5 : isSmallPhone ? 14 : 15,
    lineHeight: isTinyPhone ? 18 : 21,
    fontWeight: '600',
    marginBottom: isTinyPhone ? 16 : 21,
  },

  adminDirectCard: {
    minHeight: 150,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: '#BFEDEA',
    backgroundColor: COLORS.white,
    paddingHorizontal: isTinyPhone ? 12 : 15,
    paddingVertical: isTinyPhone ? 13 : 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 13,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },

  adminIconCircle: {
    width: isTinyPhone ? 72 : 84,
    height: isTinyPhone ? 72 : 84,
    borderRadius: isTinyPhone ? 36 : 42,
    backgroundColor: COLORS.softTeal,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 13,
  },

  adminDirectTextBox: {
    flex: 1,
    minWidth: 0,
  },

  adminDirectTitle: {
    color: COLORS.primary,
    fontSize: isTinyPhone ? 17 : 20,
    fontWeight: '900',
  },

  adminDirectText: {
    color: COLORS.muted,
    fontSize: isTinyPhone ? 11.5 : 13,
    lineHeight: isTinyPhone ? 17 : 20,
    fontWeight: '600',
    marginTop: 5,
  },

  adminDirectButton: {
    alignSelf: 'flex-start',
    marginTop: 11,
    minHeight: 36,
    borderRadius: 12,
    backgroundColor: COLORS.teal,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },

  adminDirectButtonText: {
    color: COLORS.white,
    fontSize: isTinyPhone ? 11.5 : 12.8,
    fontWeight: '900',
    marginRight: 6,
  },

  aiCard: {
    minHeight: isTinyPhone ? 138 : isSmallPhone ? 154 : 174,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    paddingHorizontal: isTinyPhone ? 10 : 14,
    paddingVertical: isTinyPhone ? 11 : 15,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 13,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },

  robotCircle: {
    width: isTinyPhone ? 86 : isSmallPhone ? 100 : 118,
    height: isTinyPhone ? 86 : isSmallPhone ? 100 : 118,
    borderRadius: isTinyPhone ? 43 : isSmallPhone ? 50 : 59,
    backgroundColor: COLORS.softTeal,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: isTinyPhone ? 10 : 15,
  },

  sparkleIcon: {
    position: 'absolute',
    top: 9,
    right: 12,
  },

  robotFace: {
    width: isTinyPhone ? 62 : isSmallPhone ? 72 : 84,
    height: isTinyPhone ? 62 : isSmallPhone ? 72 : 84,
    borderRadius: isTinyPhone ? 31 : isSmallPhone ? 36 : 42,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },

  aiTextBox: {
    flex: 1,
    minWidth: 0,
  },

  aiTitle: {
    color: COLORS.primary,
    fontSize: isTinyPhone ? 17 : isSmallPhone ? 20 : 23,
    fontWeight: '900',
    marginBottom: 6,
  },

  aiText: {
    color: COLORS.muted,
    fontSize: isTinyPhone ? 11.5 : isSmallPhone ? 12.8 : 14,
    lineHeight: isTinyPhone ? 17 : 21,
    fontWeight: '600',
  },

  aiButton: {
    marginTop: isTinyPhone ? 10 : 13,
    height: isTinyPhone ? 38 : 46,
    borderRadius: 12,
    backgroundColor: COLORS.teal,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  aiButtonText: {
    marginLeft: 7,
    color: COLORS.white,
    fontSize: isTinyPhone ? 12.5 : 15,
    fontWeight: '900',
  },

  sectionTitle: {
    marginTop: isTinyPhone ? 20 : 27,
    marginBottom: 9,
    color: COLORS.primary,
    fontSize: isTinyPhone ? 20 : isSmallPhone ? 23 : 27,
    fontWeight: '900',
    letterSpacing: -0.3,
  },

  sectionTitleNoMargin: {
    color: COLORS.primary,
    fontSize: isTinyPhone ? 19 : isSmallPhone ? 22 : 25,
    fontWeight: '900',
    letterSpacing: -0.2,
  },

  sectionHeaderRow: {
    marginTop: isTinyPhone ? 20 : 27,
    marginBottom: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  viewAllRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  viewAllText: {
    color: COLORS.teal,
    fontSize: isTinyPhone ? 11.5 : 13.5,
    fontWeight: '900',
  },

  listCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    paddingHorizontal: isTinyPhone ? 10 : 13,
    shadowColor: '#000',
    shadowOpacity: 0.07,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 3,
  },

  optionRow: {
    minHeight: isTinyPhone ? 66 : isSmallPhone ? 76 : 84,
    flexDirection: 'row',
    alignItems: 'center',
  },

  optionBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2F7',
  },

  optionIconCircle: {
    width: isTinyPhone ? 42 : isSmallPhone ? 50 : 56,
    height: isTinyPhone ? 42 : isSmallPhone ? 50 : 56,
    borderRadius: isTinyPhone ? 21 : isSmallPhone ? 25 : 28,
    backgroundColor: COLORS.softTeal,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: isTinyPhone ? 10 : 14,
  },

  optionTextBox: {
    flex: 1,
    minWidth: 0,
  },

  optionTitle: {
    color: COLORS.primary,
    fontSize: isTinyPhone ? 14 : isSmallPhone ? 16 : 18,
    fontWeight: '900',
  },

  optionSubtitle: {
    marginTop: 3,
    color: COLORS.muted,
    fontSize: isTinyPhone ? 11.2 : isSmallPhone ? 12.5 : 14,
    fontWeight: '600',
  },

  teamCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.07,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 3,
  },

  teamRow: {
    minHeight: isTinyPhone ? 76 : 88,
    paddingHorizontal: isTinyPhone ? 10 : 13,
    flexDirection: 'row',
    alignItems: 'center',
  },

  teamBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2F7',
  },

  teamAvatar: {
    width: isTinyPhone ? 46 : 56,
    height: isTinyPhone ? 46 : 56,
    borderRadius: isTinyPhone ? 23 : 28,
    backgroundColor: '#EEF2F7',
    marginRight: isTinyPhone ? 9 : 12,
  },

  teamInfo: {
    flex: 1,
    minWidth: 0,
  },

  teamName: {
    color: COLORS.primary,
    fontSize: isTinyPhone ? 13.5 : isSmallPhone ? 15.5 : 17,
    fontWeight: '900',
  },

  teamRole: {
    marginTop: 3,
    color: COLORS.muted,
    fontSize: isTinyPhone ? 10.8 : isSmallPhone ? 12 : 13,
    fontWeight: '600',
  },

  statusPill: {
    marginTop: 5,
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.softGreen,
  },

  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginRight: 5,
    backgroundColor: COLORS.green,
  },

  statusText: {
    fontSize: isTinyPhone ? 9.8 : 11.5,
    fontWeight: '900',
    color: COLORS.green,
  },

  teamActionButton: {
    width: isTinyPhone ? 34 : 40,
    height: isTinyPhone ? 34 : 40,
    borderRadius: isTinyPhone ? 17 : 20,
    backgroundColor: COLORS.softTeal,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: isTinyPhone ? 5 : 7,
  },

  faqRow: {
    minHeight: isTinyPhone ? 58 : 68,
    flexDirection: 'row',
    alignItems: 'center',
  },

  faqBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2F7',
  },

  faqIconCircle: {
    width: isTinyPhone ? 35 : 40,
    height: isTinyPhone ? 35 : 40,
    borderRadius: isTinyPhone ? 17.5 : 20,
    backgroundColor: COLORS.softTeal,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },

  faqText: {
    flex: 1,
    color: COLORS.text,
    fontSize: isTinyPhone ? 12.5 : isSmallPhone ? 14 : 15,
    fontWeight: '700',
  },

  adminNoticeCard: {
    borderRadius: 17,
    borderWidth: 1,
    borderColor: '#BFEDEA',
    backgroundColor: '#F2FFFE',
    padding: isTinyPhone ? 11 : 13,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 13,
  },

  adminNoticeIcon: {
    width: isTinyPhone ? 42 : 50,
    height: isTinyPhone ? 42 : 50,
    borderRadius: isTinyPhone ? 21 : 25,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },

  adminNoticeTitle: {
    color: COLORS.primary,
    fontSize: isTinyPhone ? 14 : 16,
    fontWeight: '900',
  },

  adminNoticeText: {
    marginTop: 3,
    color: COLORS.muted,
    fontSize: isTinyPhone ? 11.2 : 12.5,
    lineHeight: isTinyPhone ? 16 : 18,
    fontWeight: '600',
  },

  formCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    paddingHorizontal: isTinyPhone ? 10 : 13,
    paddingVertical: 10,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },

  formLabelOnly: {
    color: COLORS.primary,
    fontSize: isTinyPhone ? 13 : 14.5,
    fontWeight: '900',
    marginTop: 4,
  },

  categoryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 9,
    marginBottom: 7,
  },

  categoryChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#F8FBFF',
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginRight: 7,
    marginBottom: 7,
  },

  categoryChipActive: {
    backgroundColor: COLORS.teal,
    borderColor: COLORS.teal,
  },

  categoryChipText: {
    color: COLORS.muted,
    fontSize: isTinyPhone ? 10.5 : 11.8,
    fontWeight: '800',
  },

  categoryChipTextActive: {
    color: COLORS.white,
  },

  priorityRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 9,
    marginBottom: 7,
  },

  priorityChip: {
    minHeight: 36,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#F8FBFF',
    paddingHorizontal: 11,
    paddingVertical: 8,
    marginRight: 7,
    marginBottom: 7,
    flexDirection: 'row',
    alignItems: 'center',
  },

  priorityChipActive: {
    backgroundColor: COLORS.teal,
    borderColor: COLORS.teal,
  },

  priorityChipUrgent: {
    backgroundColor: COLORS.red,
    borderColor: COLORS.red,
  },

  priorityChipText: {
    marginLeft: 5,
    color: COLORS.muted,
    fontSize: isTinyPhone ? 10.5 : 11.8,
    fontWeight: '800',
  },

  priorityChipTextActive: {
    color: COLORS.white,
  },

  bookingChipScroll: {
    paddingTop: 9,
    paddingBottom: 9,
  },

  bookingChip: {
    maxWidth: 190,
    minHeight: 38,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#F8FBFF',
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginRight: 8,
  },

  bookingChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },

  bookingChipText: {
    color: COLORS.muted,
    fontSize: isTinyPhone ? 10.5 : 11.8,
    fontWeight: '800',
  },

  bookingChipTextActive: {
    color: COLORS.white,
  },

  formInputRow: {
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2F7',
    paddingVertical: 11,
  },

  formInputLast: {
    borderBottomWidth: 0,
  },

  inputLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },

  inputLabel: {
    color: COLORS.primary,
    fontSize: isTinyPhone ? 12 : 13.5,
    fontWeight: '900',
    marginLeft: 6,
  },

  formInput: {
    minHeight: isTinyPhone ? 40 : 45,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#F8FBFF',
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 10 : 7,
    color: COLORS.text,
    fontSize: isTinyPhone ? 12.5 : 14.2,
    fontWeight: '700',
  },

  formTextArea: {
    minHeight: isTinyPhone ? 104 : 120,
    paddingTop: 11,
    textAlignVertical: 'top',
  },

  customerInfoCard: {
    marginTop: 13,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#CFE1FF',
    backgroundColor: '#F3F8FF',
    padding: isTinyPhone ? 11 : 13,
  },

  customerInfoTitle: {
    color: COLORS.primary,
    fontSize: isTinyPhone ? 13 : 14.5,
    fontWeight: '900',
    marginBottom: 6,
  },

  infoLine: {
    minHeight: 34,
    borderTopWidth: 1,
    borderTopColor: 'rgba(6,45,103,0.08)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  infoLineLabel: {
    color: COLORS.muted,
    fontSize: isTinyPhone ? 11.2 : 12.5,
    fontWeight: '800',
  },

  infoLineValue: {
    maxWidth: '60%',
    color: COLORS.primary,
    fontSize: isTinyPhone ? 11.5 : 13,
    fontWeight: '900',
    textAlign: 'right',
  },

  ticketInfoCard: {
    width: '100%',
    marginTop: 14,
    borderRadius: 15,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: '#BFE8C9',
    paddingHorizontal: 12,
  },

  primaryButton: {
    marginTop: 16,
    minHeight: isTinyPhone ? 46 : 52,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  primaryButtonText: {
    color: COLORS.white,
    fontSize: isTinyPhone ? 12.8 : 14.8,
    fontWeight: '900',
    marginLeft: 8,
  },

  secondaryButton: {
    marginTop: 12,
    minHeight: isTinyPhone ? 44 : 48,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.teal,
    backgroundColor: COLORS.white,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  secondaryButtonText: {
    color: COLORS.teal,
    fontSize: isTinyPhone ? 12.8 : 14.2,
    fontWeight: '900',
    marginLeft: 8,
  },

  successCard: {
    borderRadius: 21,
    borderWidth: 1,
    borderColor: '#BFE8C9',
    backgroundColor: '#F4FFF7',
    paddingHorizontal: isTinyPhone ? 14 : 20,
    paddingVertical: isTinyPhone ? 22 : 28,
    alignItems: 'center',
  },

  successIconCircle: {
    width: isTinyPhone ? 70 : 86,
    height: isTinyPhone ? 70 : 86,
    borderRadius: isTinyPhone ? 35 : 43,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 13,
  },

  successTitle: {
    color: COLORS.green,
    fontSize: isTinyPhone ? 18 : 23,
    fontWeight: '900',
    textAlign: 'center',
  },

  successText: {
    color: COLORS.text,
    fontSize: isTinyPhone ? 12.2 : 14,
    lineHeight: isTinyPhone ? 18 : 21,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 8,
  },

  chatHeroCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    padding: isTinyPhone ? 10 : 13,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },

  chatRobotCircle: {
    width: isTinyPhone ? 54 : 68,
    height: isTinyPhone ? 54 : 68,
    borderRadius: isTinyPhone ? 27 : 34,
    backgroundColor: COLORS.softTeal,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },

  chatHeroTextBox: {
    flex: 1,
    minWidth: 0,
  },

  chatHeroTitle: {
    color: COLORS.primary,
    fontSize: isTinyPhone ? 16 : 20,
    fontWeight: '900',
  },

  chatHeroSubtitle: {
    color: COLORS.muted,
    fontSize: isTinyPhone ? 11.5 : 13,
    lineHeight: isTinyPhone ? 17 : 20,
    fontWeight: '600',
    marginTop: 4,
  },

  adminMiniButton: {
    alignSelf: 'flex-start',
    marginBottom: 10,
    minHeight: 38,
    borderRadius: 999,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 13,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
  },

  adminMiniButtonText: {
    marginLeft: 6,
    color: COLORS.white,
    fontSize: isTinyPhone ? 11.5 : 12.8,
    fontWeight: '900',
  },

  quickQuestionWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 8,
  },

  quickQuestionChip: {
    borderRadius: 999,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: isTinyPhone ? 9 : 11,
    paddingVertical: isTinyPhone ? 7 : 8,
    marginRight: 7,
    marginBottom: 7,
  },

  quickQuestionText: {
    color: COLORS.teal,
    fontSize: isTinyPhone ? 10.8 : 12.5,
    fontWeight: '800',
  },

  messageWrap: {
    alignSelf: 'flex-start',
    maxWidth: '86%',
    marginBottom: 10,
  },

  messageWrapUser: {
    alignSelf: 'flex-end',
  },

  messageBubble: {
    borderRadius: 17,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },

  agentBubble: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  userBubble: {
    backgroundColor: COLORS.teal,
  },

  messageText: {
    color: COLORS.text,
    fontSize: isTinyPhone ? 12 : 13.8,
    lineHeight: isTinyPhone ? 17 : 20,
    fontWeight: '600',
  },

  userMessageText: {
    color: COLORS.white,
  },

  chatInputBar: {
    position: 'absolute',
    left: H_PAD,
    right: H_PAD,
    bottom: Platform.OS === 'ios' ? 14 : 10,
    height: isTinyPhone ? 50 : 56,
    borderRadius: 18,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 13,
    paddingRight: 7,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 11,
    shadowOffset: { width: 0, height: 5 },
    elevation: 5,
  },

  chatInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: isTinyPhone ? 12.8 : 14.2,
    fontWeight: '600',
  },

  sendButton: {
    width: isTinyPhone ? 38 : 44,
    height: isTinyPhone ? 38 : 44,
    borderRadius: isTinyPhone ? 19 : 22,
    backgroundColor: COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },

  agentCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    padding: isTinyPhone ? 10 : 13,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 13,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },

  agentAvatar: {
    width: isTinyPhone ? 52 : 62,
    height: isTinyPhone ? 52 : 62,
    borderRadius: isTinyPhone ? 26 : 31,
    marginRight: 11,
  },

  agentInfo: {
    flex: 1,
    minWidth: 0,
  },

  agentName: {
    color: COLORS.primary,
    fontSize: isTinyPhone ? 14.5 : 17.5,
    fontWeight: '900',
  },

  agentRole: {
    color: COLORS.muted,
    fontSize: isTinyPhone ? 11 : 13,
    fontWeight: '600',
    marginTop: 3,
  },

  onlinePill: {
    marginTop: 6,
    alignSelf: 'flex-start',
    borderRadius: 999,
    backgroundColor: COLORS.softGreen,
    paddingHorizontal: 9,
    paddingVertical: 5,
    flexDirection: 'row',
    alignItems: 'center',
  },

  onlineDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.green,
    marginRight: 5,
  },

  onlineText: {
    color: COLORS.green,
    fontSize: isTinyPhone ? 10.5 : 11.5,
    fontWeight: '900',
  },

  agentCallButton: {
    width: isTinyPhone ? 39 : 44,
    height: isTinyPhone ? 39 : 44,
    borderRadius: isTinyPhone ? 19.5 : 22,
    backgroundColor: COLORS.softTeal,
    alignItems: 'center',
    justifyContent: 'center',
  },

  callHeroCard: {
    borderRadius: 21,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    paddingHorizontal: isTinyPhone ? 14 : 20,
    paddingVertical: isTinyPhone ? 20 : 26,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.07,
    shadowRadius: 11,
    shadowOffset: { width: 0, height: 5 },
    elevation: 3,
  },

  callIconCircle: {
    width: isTinyPhone ? 70 : 86,
    height: isTinyPhone ? 70 : 86,
    borderRadius: isTinyPhone ? 35 : 43,
    backgroundColor: COLORS.softTeal,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 13,
  },

  callTitle: {
    color: COLORS.primary,
    fontSize: isTinyPhone ? 18 : 22,
    fontWeight: '900',
    textAlign: 'center',
  },

  callText: {
    color: COLORS.muted,
    fontSize: isTinyPhone ? 12.2 : 14,
    lineHeight: isTinyPhone ? 18 : 21,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 14,
  },

  contactCard: {
    borderRadius: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    padding: isTinyPhone ? 10 : 13,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 11,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },

  contactAvatar: {
    width: isTinyPhone ? 46 : 56,
    height: isTinyPhone ? 46 : 56,
    borderRadius: isTinyPhone ? 23 : 28,
    marginRight: 10,
  },

  contactInfo: {
    flex: 1,
    minWidth: 0,
  },

  contactName: {
    color: COLORS.primary,
    fontSize: isTinyPhone ? 13.5 : 16,
    fontWeight: '900',
  },

  contactRole: {
    color: COLORS.muted,
    fontSize: isTinyPhone ? 10.5 : 12.5,
    fontWeight: '700',
    marginTop: 3,
  },

  contactTime: {
    color: COLORS.lightMuted,
    fontSize: isTinyPhone ? 9.8 : 11.5,
    fontWeight: '700',
    marginTop: 4,
  },

  contactActionButton: {
    width: isTinyPhone ? 34 : 39,
    height: isTinyPhone ? 34 : 39,
    borderRadius: isTinyPhone ? 17 : 19.5,
    backgroundColor: COLORS.softTeal,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },

  noteCard: {
    marginTop: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#CDEEEB',
    backgroundColor: '#F2FFFE',
    padding: isTinyPhone ? 11 : 13,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },

  noteText: {
    flex: 1,
    color: COLORS.text,
    fontSize: isTinyPhone ? 11.8 : 13.2,
    lineHeight: isTinyPhone ? 17 : 20,
    fontWeight: '600',
    marginLeft: 9,
  },

  faqDetailCard: {
    borderRadius: 21,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    paddingHorizontal: isTinyPhone ? 14 : 20,
    paddingVertical: isTinyPhone ? 20 : 26,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.07,
    shadowRadius: 11,
    shadowOffset: { width: 0, height: 5 },
    elevation: 3,
  },

  faqDetailIcon: {
    width: isTinyPhone ? 64 : 78,
    height: isTinyPhone ? 64 : 78,
    borderRadius: isTinyPhone ? 32 : 39,
    backgroundColor: COLORS.softTeal,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },

  faqDetailQuestion: {
    color: COLORS.primary,
    fontSize: isTinyPhone ? 17 : 21,
    lineHeight: isTinyPhone ? 22 : 27,
    fontWeight: '900',
    textAlign: 'center',
  },

  faqDetailAnswer: {
    color: COLORS.muted,
    fontSize: isTinyPhone ? 12.2 : 14.2,
    lineHeight: isTinyPhone ? 19 : 22,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 12,
  },

  ticketHistorySection: {
    marginTop: 18,
    marginBottom: 8,
  },

  openTicketChatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#EAF4FF',
  },
  openTicketChatText: {
    color: '#0C65A8',
    fontSize: 12,
    fontWeight: '900',
  },
  ticketReplyCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    padding: isTinyPhone ? 11 : 13,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },

  ticketReplyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },

  ticketReplyTitle: {
    color: COLORS.primary,
    fontSize: isTinyPhone ? 13.2 : 15,
    fontWeight: '900',
  },

  ticketReplyMeta: {
    color: COLORS.muted,
    fontSize: isTinyPhone ? 10.4 : 11.6,
    fontWeight: '700',
    marginTop: 3,
  },

  ticketStatusPill: {
    borderRadius: 999,
    backgroundColor: COLORS.softBlue,
    paddingHorizontal: 9,
    paddingVertical: 5,
    marginLeft: 8,
  },

  ticketStatusText: {
    color: COLORS.primary,
    fontSize: isTinyPhone ? 10 : 11,
    fontWeight: '900',
  },

  ticketReplyMessage: {
    color: COLORS.text,
    fontSize: isTinyPhone ? 11.7 : 12.8,
    lineHeight: isTinyPhone ? 17 : 19,
    fontWeight: '600',
  },

  adminReplyBox: {
    marginTop: 10,
    borderRadius: 13,
    backgroundColor: COLORS.softTeal,
    padding: 11,
  },

  adminReplyLabel: {
    color: COLORS.teal,
    fontSize: isTinyPhone ? 10.8 : 12,
    fontWeight: '900',
    marginBottom: 4,
  },

  adminReplyText: {
    color: COLORS.text,
    fontSize: isTinyPhone ? 11.7 : 13,
    lineHeight: isTinyPhone ? 17 : 19,
    fontWeight: '700',
  },

  waitingReplyText: {
    marginTop: 9,
    color: COLORS.lightMuted,
    fontSize: isTinyPhone ? 11.2 : 12.3,
    fontWeight: '700',
  },

  toast: {
    position: 'absolute',
    left: 18,
    right: 18,
    bottom: 92,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 50,
  },

  toastText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '800',
  },
});