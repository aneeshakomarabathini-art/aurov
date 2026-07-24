import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getIssueDetails, listIssueReplies, replyToIssue, updateIssueStatus } from '../../api/issuesApi';

const C = { navy: '#082B5F', teal: '#008B8B', bg: '#F5F8FC', white: '#FFFFFF', text: '#24314D', muted: '#667085', line: '#E2E8F0', green: '#15803D', greenSoft: '#EAF8EF', orange: '#D97706', orangeSoft: '#FFF4E5', red: '#D92D20', tealSoft: '#E7F8F7', blueSoft: '#EAF2FF' };

function formatDate(value) {
  const d = value ? new Date(value) : null;
  if (!d || Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}
function terminal(status) { const s = String(status || '').toLowerCase(); return s.includes('resolved') || s.includes('closed'); }
function statusStyle(value) { const s = String(value || '').toLowerCase(); if (terminal(s)) return { color: C.green, bg: C.greenSoft }; if (s.includes('progress')) return { color: C.orange, bg: C.orangeSoft }; if (s.includes('replied')) return { color: C.teal, bg: C.tealSoft }; return { color: C.navy, bg: C.blueSoft }; }

export default function HRSupportTicketScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const issueId = route?.params?.issueId;
  const mode = route?.params?.mode === 'hr' ? 'hr' : 'reporter';
  const [ticket, setTicket] = useState(null);
  const [replies, setReplies] = useState([]);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const scrollRef = useRef(null);

  const load = useCallback(async (silent = false) => {
    if (!issueId) { setError('Ticket ID is missing.'); setLoading(false); return; }
    if (!silent) setLoading(true);
    const [detail, replyRows] = await Promise.all([getIssueDetails(issueId), listIssueReplies(issueId)]);
    if (detail?.ok) setTicket(detail.data || null); else setError(detail?.message || 'Unable to load ticket.');
    if (replyRows?.ok) setReplies(Array.isArray(replyRows.data) ? replyRows.data : []);
    setLoading(false);
  }, [issueId]);

  useEffect(() => {
    load();
    const timer = setInterval(() => load(true), 10000);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    const timer = setTimeout(() => scrollRef.current?.scrollToEnd?.({ animated: true }), 180);
    return () => clearTimeout(timer);
  }, [replies.length, ticket?.status]);

  const messages = useMemo(() => {
    if (!ticket) return [];
    return [{ id: 'original', senderName: ticket.reporterName, senderRole: ticket.reporterRole, message: ticket.message, createdAt: ticket.createdAt, original: true }, ...replies];
  }, [ticket, replies]);

  const send = async () => {
    const clean = message.trim();
    if (!clean) return;
    setSending(true);
    const result = await replyToIssue(issueId, { message: clean, status: mode === 'hr' ? 'Replied' : 'Open' });
    setSending(false);
    if (!result?.ok) { Alert.alert('Unable to send', result?.message || 'Reply was not saved.'); return; }
    setMessage('');
    await load(true);
  };

  const setStatus = async status => {
    const result = await updateIssueStatus(issueId, { status });
    if (!result?.ok) { Alert.alert('Unable to update', result?.message || 'Status was not saved.'); return; }
    await load(true);
  };

  if (loading) return <SafeAreaView style={styles.safe}><View style={styles.center}><ActivityIndicator color={C.teal} /><Text style={styles.centerText}>Loading conversation...</Text></View></SafeAreaView>;
  if (error || !ticket) return <SafeAreaView style={styles.safe}><View style={styles.center}><Ionicons name="alert-circle-outline" size={32} color={C.red} /><Text style={styles.errorTitle}>Unable to open ticket</Text><Text style={styles.centerText}>{error}</Text><TouchableOpacity style={styles.retry} onPress={() => load()}><Text style={styles.retryText}>Retry</Text></TouchableOpacity></View></SafeAreaView>;

  const closed = terminal(ticket.status);
  const meta = statusStyle(ticket.status);

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.page}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : Math.max(insets.top, 12)}
      >
        <View style={styles.header}>
          <TouchableOpacity style={styles.back} onPress={() => navigation.goBack()}><Ionicons name="arrow-back" size={22} color={C.navy} /></TouchableOpacity>
          <View style={styles.headerInfo}><Text style={styles.headerTitle} numberOfLines={1}>{ticket.title}</Text><Text style={styles.headerSub}>{ticket.issueId} • {ticket.reporterName}</Text></View>
          <View style={[styles.statusPill, { backgroundColor: meta.bg }]}><Text style={[styles.statusText, { color: meta.color }]}>{ticket.status}</Text></View>
        </View>

        {mode === 'hr' ? <View style={styles.hrBar}>
          <View style={{ flex: 1 }}><Text style={styles.hrBarTitle}>{ticket.reporterRole}</Text><Text style={styles.hrBarSub}>{ticket.category} • {ticket.priority} priority</Text></View>
          {!closed ? <View style={styles.actionRow}>
            <TouchableOpacity style={styles.actionButton} onPress={() => setStatus('In Progress')}><Text style={styles.actionText}>In progress</Text></TouchableOpacity>
            <TouchableOpacity style={[styles.actionButton, styles.resolveButton]} onPress={() => setStatus('Resolved')}><Text style={[styles.actionText, { color: C.green }]}>Resolve</Text></TouchableOpacity>
          </View> : null}
        </View> : null}

        <ScrollView ref={scrollRef} style={styles.chat} contentContainerStyle={styles.chatContent} keyboardShouldPersistTaps="handled">
          <View style={styles.dateDivider}><View style={styles.dividerLine} /><Text style={styles.dividerText}>Conversation</Text><View style={styles.dividerLine} /></View>
          {messages.map(item => {
            const senderIsHr = String(item.senderRole || '').toLowerCase().includes('hr');
            const mine = mode === 'hr' ? senderIsHr : !senderIsHr;
            return <View key={item.id || item.replyId || `${item.createdAt}-${item.message}`} style={[styles.messageRow, mine && styles.messageRowMine]}>
              {!mine ? <View style={styles.avatar}><Text style={styles.avatarText}>{String(item.senderName || 'U').slice(0, 1).toUpperCase()}</Text></View> : null}
              <View style={[styles.bubble, mine ? styles.mineBubble : styles.otherBubble]}>
                <View style={styles.senderRow}><Text style={[styles.sender, mine && { color: '#D9F7F4' }]}>{mine ? 'You' : item.senderName || item.senderRole || 'User'}</Text>{item.original ? <Text style={[styles.originalTag, mine && { color: '#D9F7F4' }]}>Original request</Text> : null}</View>
                <Text style={[styles.messageText, mine && { color: C.white }]}>{item.message}</Text>
                <Text style={[styles.timeText, mine && { color: '#D9F7F4' }]}>{formatDate(item.createdAt)}</Text>
              </View>
            </View>;
          })}
          {closed ? <View style={styles.closedCard}><Ionicons name="checkmark-circle" size={24} color={C.green} /><View style={{ flex: 1, marginLeft: 10 }}><Text style={styles.closedTitle}>Ticket {ticket.status}</Text><Text style={styles.closedText}>This conversation is complete. Create a new ticket for another issue.</Text></View></View> : null}
        </ScrollView>

        {!closed ? <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
          <TextInput value={message} onChangeText={setMessage} multiline maxLength={5000} placeholder={mode === 'hr' ? 'Reply as HR...' : 'Reply to HR...'} placeholderTextColor="#98A2B3" style={styles.composerInput} />
          <TouchableOpacity style={[styles.sendButton, (!message.trim() || sending) && { opacity: 0.5 }]} disabled={!message.trim() || sending} onPress={send}>{sending ? <ActivityIndicator color={C.white} /> : <Ionicons name="send" size={20} color={C.white} />}</TouchableOpacity>
        </View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg }, page: { flex: 1 }, center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }, centerText: { color: C.muted, textAlign: 'center', marginTop: 8, lineHeight: 19 }, errorTitle: { color: C.navy, fontWeight: '900', fontSize: 18, marginTop: 8 }, retry: { marginTop: 14, backgroundColor: C.teal, borderRadius: 12, paddingHorizontal: 20, paddingVertical: 10 }, retryText: { color: C.white, fontWeight: '900' },
  header: { minHeight: 70, backgroundColor: C.white, borderBottomWidth: 1, borderBottomColor: C.line, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14 }, back: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' }, headerInfo: { flex: 1, marginHorizontal: 11 }, headerTitle: { color: C.navy, fontSize: 16, fontWeight: '900' }, headerSub: { color: C.muted, fontSize: 10.5, fontWeight: '600', marginTop: 3 }, statusPill: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: 12 }, statusText: { fontSize: 9.5, fontWeight: '900' },
  hrBar: { backgroundColor: C.white, borderBottomWidth: 1, borderBottomColor: C.line, paddingHorizontal: 15, paddingVertical: 10, flexDirection: 'row', alignItems: 'center' }, hrBarTitle: { color: C.navy, fontSize: 12.5, fontWeight: '900' }, hrBarSub: { color: C.muted, fontSize: 10.5, marginTop: 2 }, actionRow: { flexDirection: 'row' }, actionButton: { borderWidth: 1, borderColor: C.orange, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 7, marginLeft: 7, backgroundColor: C.orangeSoft }, resolveButton: { borderColor: C.green, backgroundColor: C.greenSoft }, actionText: { color: C.orange, fontSize: 10, fontWeight: '900' },
  chat: { flex: 1 }, chatContent: { padding: 14, paddingBottom: 24 }, dateDivider: { flexDirection: 'row', alignItems: 'center', marginVertical: 8 }, dividerLine: { flex: 1, height: 1, backgroundColor: C.line }, dividerText: { color: C.muted, fontSize: 10.5, fontWeight: '800', marginHorizontal: 10 }, messageRow: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: 12, paddingRight: 42 }, messageRowMine: { justifyContent: 'flex-end', paddingRight: 0, paddingLeft: 42 }, avatar: { width: 30, height: 30, borderRadius: 15, backgroundColor: C.blueSoft, alignItems: 'center', justifyContent: 'center', marginRight: 7 }, avatarText: { color: C.navy, fontWeight: '900', fontSize: 12 }, bubble: { maxWidth: '88%', borderRadius: 17, paddingHorizontal: 13, paddingVertical: 10 }, mineBubble: { backgroundColor: C.teal, borderBottomRightRadius: 5 }, otherBubble: { backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderBottomLeftRadius: 5 }, senderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 }, sender: { color: C.navy, fontSize: 10.5, fontWeight: '900' }, originalTag: { color: C.muted, fontSize: 8.5, fontWeight: '800', marginLeft: 12 }, messageText: { color: C.text, fontSize: 13.5, lineHeight: 20 }, timeText: { color: C.muted, fontSize: 8.5, fontWeight: '600', alignSelf: 'flex-end', marginTop: 5 },
  closedCard: { backgroundColor: C.greenSoft, borderWidth: 1, borderColor: '#BFE3CA', borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', marginTop: 12 }, closedTitle: { color: C.green, fontWeight: '900', fontSize: 13 }, closedText: { color: '#4B6E55', fontSize: 11, lineHeight: 16, marginTop: 3 },
  composer: { backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.line, padding: 10, flexDirection: 'row', alignItems: 'flex-end' }, composerInput: { flex: 1, minHeight: 46, maxHeight: 110, backgroundColor: C.bg, borderWidth: 1, borderColor: C.line, borderRadius: 16, paddingHorizontal: 13, paddingVertical: 11, color: C.text, fontSize: 13.5 }, sendButton: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.teal, alignItems: 'center', justifyContent: 'center', marginLeft: 9 },
});
