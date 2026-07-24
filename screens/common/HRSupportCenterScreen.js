import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { createIssueReport, listMyIssues } from '../../api/issuesApi';

const COLORS = {
  navy: '#082B5F',
  teal: '#008B8B',
  tealSoft: '#E7F8F7',
  blueSoft: '#EAF2FF',
  bg: '#F5F8FC',
  white: '#FFFFFF',
  text: '#24314D',
  muted: '#667085',
  line: '#E2E8F0',
  green: '#15803D',
  greenSoft: '#EAF8EF',
  orange: '#D97706',
  orangeSoft: '#FFF4E5',
  red: '#D92D20',
  redSoft: '#FFF0EF',
};

const CATEGORIES = ['HR Query', 'Attendance', 'Leave', 'Payroll', 'Workplace', 'Account Access', 'Other'];
const PRIORITIES = ['Low', 'Medium', 'High'];
const FILTERS = ['All', 'Open', 'In Progress', 'Replied', 'Resolved'];

function normalizeStatus(value) {
  return String(value || 'Open').replace(/_/g, ' ').trim();
}

function statusMeta(value) {
  const status = normalizeStatus(value).toLowerCase();
  if (status.includes('resolved') || status.includes('closed')) return { color: COLORS.green, bg: COLORS.greenSoft, icon: 'checkmark-circle-outline' };
  if (status.includes('progress')) return { color: COLORS.orange, bg: COLORS.orangeSoft, icon: 'time-outline' };
  if (status.includes('replied')) return { color: COLORS.teal, bg: COLORS.tealSoft, icon: 'chatbubble-ellipses-outline' };
  return { color: COLORS.navy, bg: COLORS.blueSoft, icon: 'mail-unread-outline' };
}

function formatDate(value) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return 'Just now';
  return date.toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

export default function HRSupportCenterScreen({ navigation, route, roleLabel = 'Employee' }) {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [category, setCategory] = useState('HR Query');
  const [priority, setPriority] = useState('Medium');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const openedReference = useRef('');

  const loadTickets = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    const result = await listMyIssues();
    if (result?.ok) {
      const rows = Array.isArray(result.data) ? result.data : [];
      setTickets(rows.filter(item => String(item?.target || '').toUpperCase() === 'HR'));
    } else {
      setError(result?.message || 'Unable to load support tickets.');
    }
    setLoading(false);
    setRefreshing(false);
  }, []);

  useFocusEffect(useCallback(() => {
    loadTickets();
    const referenceId = route?.params?.referenceId || route?.params?.notification?.referenceId || '';
    if (referenceId && openedReference.current !== String(referenceId)) {
      openedReference.current = String(referenceId);
      setTimeout(() => navigation.navigate('HRSupportTicket', { issueId: referenceId, mode: 'reporter', roleLabel }), 0);
    }
    const timer = setInterval(() => loadTickets(true), 15000);
    return () => clearInterval(timer);
  }, [loadTickets, navigation, roleLabel, route?.params?.referenceId, route?.params?.notification?.referenceId]));

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return tickets.filter(ticket => {
      const status = normalizeStatus(ticket.status);
      const statusMatch = filter === 'All' || status.toLowerCase() === filter.toLowerCase();
      const text = [ticket.title, ticket.message, ticket.category, ticket.issueId, ticket.status]
        .filter(Boolean).join(' ').toLowerCase();
      return statusMatch && (!query || text.includes(query));
    });
  }, [tickets, filter, search]);

  const openCount = tickets.filter(item => !['resolved', 'closed'].includes(normalizeStatus(item.status).toLowerCase())).length;
  const unreadCount = tickets.reduce((sum, item) => sum + Number(item.unreadCount || 0), 0);

  const submitTicket = async () => {
    if (!subject.trim() || !message.trim()) {
      Alert.alert('Required', 'Enter a subject and explain your request.');
      return;
    }
    setSubmitting(true);
    const result = await createIssueReport({
      target: 'HR',
      sendTo: 'HR',
      category,
      priority,
      title: subject.trim(),
      subject: subject.trim(),
      message: message.trim(),
      description: message.trim(),
    });
    setSubmitting(false);
    if (!result?.ok) {
      Alert.alert('Unable to submit', result?.message || 'The backend did not save this request.');
      return;
    }
    setShowCreate(false);
    setCategory('HR Query');
    setPriority('Medium');
    setSubject('');
    setMessage('');
    await loadTickets(true);
    Alert.alert('Ticket created', 'Your request was sent to HR. You can continue the conversation from this screen.');
  };

  const openTicket = ticket => navigation.navigate('HRSupportTicket', {
    issueId: ticket.issueId || ticket.id,
    mode: 'reporter',
    roleLabel,
  });

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.page}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.iconButton} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={22} color={COLORS.navy} />
          </TouchableOpacity>
          <View style={styles.headerText}>
            <Text style={styles.title}>HR Support</Text>
            <Text style={styles.subtitle}>{roleLabel} support desk</Text>
          </View>
          <TouchableOpacity style={styles.createHeaderButton} onPress={() => setShowCreate(true)}>
            <Ionicons name="add" size={22} color={COLORS.white} />
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadTickets(true); }} />}
        >
          <View style={styles.hero}>
            <View style={styles.heroIcon}><Ionicons name="headset" size={30} color={COLORS.teal} /></View>
            <View style={styles.heroText}>
              <Text style={styles.heroTitle}>Talk directly with HR</Text>
              <Text style={styles.heroCopy}>Create a ticket, receive replies, and keep the complete conversation in one secure thread.</Text>
            </View>
          </View>

          <View style={styles.summaryRow}>
            <SummaryCard label="Open tickets" value={openCount} icon="folder-open-outline" />
            <SummaryCard label="Unread replies" value={unreadCount} icon="chatbubble-ellipses-outline" accent />
          </View>

          <View style={styles.searchBox}>
            <Ionicons name="search-outline" size={19} color={COLORS.muted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search tickets"
              placeholderTextColor="#98A2B3"
              style={styles.searchInput}
            />
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
            {FILTERS.map(item => (
              <TouchableOpacity key={item} style={[styles.filterChip, filter === item && styles.filterChipActive]} onPress={() => setFilter(item)}>
                <Text style={[styles.filterText, filter === item && styles.filterTextActive]}>{item}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>My tickets</Text>
            <Text style={styles.sectionCount}>{filtered.length}</Text>
          </View>

          {loading ? (
            <View style={styles.stateCard}><ActivityIndicator color={COLORS.teal} /><Text style={styles.stateText}>Loading support tickets...</Text></View>
          ) : error ? (
            <TouchableOpacity style={styles.stateCard} onPress={() => loadTickets()}>
              <Ionicons name="cloud-offline-outline" size={28} color={COLORS.red} />
              <Text style={styles.stateTitle}>Unable to load tickets</Text>
              <Text style={styles.stateText}>{error}</Text>
              <Text style={styles.retryText}>Tap to retry</Text>
            </TouchableOpacity>
          ) : filtered.length === 0 ? (
            <View style={styles.stateCard}>
              <Ionicons name="file-tray-outline" size={30} color={COLORS.muted} />
              <Text style={styles.stateTitle}>No tickets found</Text>
              <Text style={styles.stateText}>Create a support ticket whenever you need help from HR.</Text>
              <TouchableOpacity style={styles.emptyButton} onPress={() => setShowCreate(true)}><Text style={styles.emptyButtonText}>Create ticket</Text></TouchableOpacity>
            </View>
          ) : filtered.map(ticket => <TicketCard key={ticket.issueId || ticket.id} ticket={ticket} onPress={() => openTicket(ticket)} />)}

          <View style={{ height: 30 }} />
        </ScrollView>
      </View>

      <Modal visible={showCreate} transparent animationType="slide" onRequestClose={() => !submitting && setShowCreate(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <View><Text style={styles.modalTitle}>New HR support ticket</Text><Text style={styles.modalSub}>HR will receive this request immediately.</Text></View>
              <TouchableOpacity style={styles.closeButton} disabled={submitting} onPress={() => setShowCreate(false)}><Ionicons name="close" size={22} color={COLORS.navy} /></TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <Text style={styles.label}>Category</Text>
              <View style={styles.wrapRow}>{CATEGORIES.map(item => <Choice key={item} label={item} active={category === item} onPress={() => setCategory(item)} />)}</View>
              <Text style={styles.label}>Priority</Text>
              <View style={styles.priorityRow}>{PRIORITIES.map(item => <Choice key={item} label={item} active={priority === item} onPress={() => setPriority(item)} flex />)}</View>
              <Text style={styles.label}>Subject</Text>
              <TextInput value={subject} onChangeText={setSubject} maxLength={180} placeholder="Briefly describe the issue" placeholderTextColor="#98A2B3" style={styles.input} />
              <Text style={styles.label}>Message</Text>
              <TextInput value={message} onChangeText={setMessage} maxLength={5000} multiline textAlignVertical="top" placeholder="Include the details HR needs to help you" placeholderTextColor="#98A2B3" style={[styles.input, styles.messageInput]} />
              <TouchableOpacity style={[styles.submitButton, submitting && { opacity: 0.65 }]} disabled={submitting} onPress={submitTicket}>
                {submitting ? <ActivityIndicator color={COLORS.white} /> : <Ionicons name="send-outline" size={19} color={COLORS.white} />}
                <Text style={styles.submitText}>{submitting ? 'Sending...' : 'Send to HR'}</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function SummaryCard({ label, value, icon, accent }) {
  return <View style={[styles.summaryCard, accent && { backgroundColor: COLORS.tealSoft, borderColor: '#B9E7E4' }]}>
    <View style={[styles.summaryIcon, accent && { backgroundColor: COLORS.white }]}><Ionicons name={icon} size={20} color={accent ? COLORS.teal : COLORS.navy} /></View>
    <Text style={styles.summaryValue}>{value}</Text><Text style={styles.summaryLabel}>{label}</Text>
  </View>;
}

function Choice({ label, active, onPress, flex }) {
  return <TouchableOpacity style={[styles.choice, flex && { flex: 1 }, active && styles.choiceActive]} onPress={onPress}>
    <Text style={[styles.choiceText, active && styles.choiceTextActive]}>{label}</Text>
  </TouchableOpacity>;
}

function TicketCard({ ticket, onPress }) {
  const meta = statusMeta(ticket.status);
  const unread = Number(ticket.unreadCount || 0);
  return <TouchableOpacity style={styles.ticketCard} activeOpacity={0.84} onPress={onPress}>
    <View style={[styles.ticketIcon, { backgroundColor: meta.bg }]}><Ionicons name={meta.icon} size={22} color={meta.color} /></View>
    <View style={styles.ticketBody}>
      <View style={styles.ticketTop}><Text style={styles.ticketTitle} numberOfLines={1}>{ticket.title || 'Support ticket'}</Text>{unread > 0 ? <View style={styles.unreadBadge}><Text style={styles.unreadText}>{unread}</Text></View> : null}</View>
      <Text style={styles.ticketMessage} numberOfLines={2}>{ticket.latestReplyMessage || ticket.message || 'No details available.'}</Text>
      <View style={styles.ticketMetaRow}><Text style={styles.ticketMeta}>{ticket.category || 'HR Support'} • {ticket.priority || 'Medium'}</Text><Text style={styles.ticketDate}>{formatDate(ticket.updatedAt || ticket.createdAt)}</Text></View>
    </View>
    <View style={[styles.statusPill, { backgroundColor: meta.bg }]}><Text style={[styles.statusText, { color: meta.color }]}>{normalizeStatus(ticket.status)}</Text></View>
  </TouchableOpacity>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg }, page: { flex: 1 },
  header: { minHeight: 70, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white, borderBottomWidth: 1, borderBottomColor: COLORS.line },
  iconButton: { width: 42, height: 42, borderRadius: 21, borderWidth: 1, borderColor: COLORS.line, alignItems: 'center', justifyContent: 'center' },
  headerText: { flex: 1, marginLeft: 12 }, title: { color: COLORS.navy, fontSize: 22, fontWeight: '900' }, subtitle: { color: COLORS.muted, fontSize: 12.5, fontWeight: '600', marginTop: 2 },
  createHeaderButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: COLORS.teal, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16 }, hero: { backgroundColor: COLORS.navy, borderRadius: 22, padding: 18, flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  heroIcon: { width: 58, height: 58, borderRadius: 29, backgroundColor: COLORS.white, alignItems: 'center', justifyContent: 'center', marginRight: 14 }, heroText: { flex: 1 }, heroTitle: { color: COLORS.white, fontSize: 18, fontWeight: '900' }, heroCopy: { color: '#D9E8FA', marginTop: 5, fontSize: 12.5, fontWeight: '600', lineHeight: 18 },
  summaryRow: { flexDirection: 'row', marginBottom: 14 }, summaryCard: { flex: 1, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line, borderRadius: 18, padding: 14, marginRight: 10 }, summaryIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: COLORS.blueSoft, alignItems: 'center', justifyContent: 'center' }, summaryValue: { color: COLORS.navy, fontSize: 24, fontWeight: '900', marginTop: 10 }, summaryLabel: { color: COLORS.muted, fontSize: 11.5, fontWeight: '700', marginTop: 2 },
  searchBox: { minHeight: 48, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line, borderRadius: 14, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 13 }, searchInput: { flex: 1, color: COLORS.text, paddingHorizontal: 10, fontSize: 14, fontWeight: '600' },
  filters: { paddingVertical: 13 }, filterChip: { borderWidth: 1, borderColor: COLORS.line, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, marginRight: 8, backgroundColor: COLORS.white }, filterChipActive: { backgroundColor: COLORS.teal, borderColor: COLORS.teal }, filterText: { color: COLORS.muted, fontSize: 12, fontWeight: '800' }, filterTextActive: { color: COLORS.white },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 }, sectionTitle: { color: COLORS.navy, fontSize: 17, fontWeight: '900' }, sectionCount: { marginLeft: 8, color: COLORS.teal, backgroundColor: COLORS.tealSoft, minWidth: 25, textAlign: 'center', borderRadius: 12, paddingVertical: 3, fontWeight: '900', fontSize: 11 },
  ticketCard: { backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line, borderRadius: 18, padding: 13, flexDirection: 'row', alignItems: 'center', marginBottom: 10 }, ticketIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginRight: 11 }, ticketBody: { flex: 1 }, ticketTop: { flexDirection: 'row', alignItems: 'center' }, ticketTitle: { flex: 1, color: COLORS.navy, fontSize: 14, fontWeight: '900' }, unreadBadge: { minWidth: 20, height: 20, borderRadius: 10, backgroundColor: COLORS.red, alignItems: 'center', justifyContent: 'center', marginLeft: 6 }, unreadText: { color: COLORS.white, fontSize: 10, fontWeight: '900' }, ticketMessage: { color: COLORS.muted, fontSize: 12, lineHeight: 17, marginTop: 4 }, ticketMetaRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 7 }, ticketMeta: { color: '#7B8798', fontSize: 10.5, fontWeight: '700' }, ticketDate: { color: '#98A2B3', fontSize: 9.5, fontWeight: '600' }, statusPill: { paddingHorizontal: 8, paddingVertical: 5, borderRadius: 10, marginLeft: 7 }, statusText: { fontSize: 9.5, fontWeight: '900' },
  stateCard: { minHeight: 190, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line, borderRadius: 18, alignItems: 'center', justifyContent: 'center', padding: 22 }, stateTitle: { color: COLORS.navy, fontWeight: '900', fontSize: 16, marginTop: 8 }, stateText: { color: COLORS.muted, textAlign: 'center', fontSize: 12.5, lineHeight: 18, marginTop: 6 }, retryText: { color: COLORS.teal, fontWeight: '900', marginTop: 10 }, emptyButton: { marginTop: 13, backgroundColor: COLORS.teal, borderRadius: 12, paddingHorizontal: 18, paddingVertical: 10 }, emptyButtonText: { color: COLORS.white, fontWeight: '900' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(8,43,95,0.40)', justifyContent: 'flex-end' }, modalSheet: { maxHeight: '92%', backgroundColor: COLORS.white, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 18, paddingBottom: Platform.OS === 'ios' ? 30 : 20 }, modalHandle: { width: 44, height: 5, borderRadius: 3, backgroundColor: '#D0D5DD', alignSelf: 'center', marginTop: 10, marginBottom: 13 }, modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }, modalTitle: { color: COLORS.navy, fontSize: 20, fontWeight: '900' }, modalSub: { color: COLORS.muted, fontSize: 11.5, marginTop: 3 }, closeButton: { width: 38, height: 38, borderRadius: 19, backgroundColor: COLORS.bg, alignItems: 'center', justifyContent: 'center' },
  label: { color: COLORS.navy, fontSize: 13, fontWeight: '900', marginBottom: 8, marginTop: 4 }, wrapRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 12 }, priorityRow: { flexDirection: 'row', marginBottom: 14 }, choice: { borderWidth: 1, borderColor: COLORS.line, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, marginRight: 8, marginBottom: 8, alignItems: 'center' }, choiceActive: { backgroundColor: COLORS.tealSoft, borderColor: COLORS.teal }, choiceText: { color: COLORS.muted, fontSize: 11.5, fontWeight: '800' }, choiceTextActive: { color: COLORS.teal },
  input: { minHeight: 49, borderWidth: 1, borderColor: COLORS.line, borderRadius: 13, paddingHorizontal: 13, color: COLORS.text, fontSize: 14, marginBottom: 15, backgroundColor: '#FCFEFF' }, messageInput: { minHeight: 120, paddingTop: 12 }, submitButton: { minHeight: 52, borderRadius: 14, backgroundColor: COLORS.teal, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }, submitText: { color: COLORS.white, fontWeight: '900', fontSize: 14, marginLeft: 8 },
});
