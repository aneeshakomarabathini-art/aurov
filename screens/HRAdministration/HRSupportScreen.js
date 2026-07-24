import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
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
import HRBottomNavigation from '../../navigation/HRBottomNavigation';
import { listHrIssues } from '../../api/issuesApi';

const C = { navy: '#082B5F', teal: '#008B8B', bg: '#F5F8FC', white: '#FFFFFF', text: '#24314D', muted: '#667085', line: '#E2E8F0', green: '#15803D', greenSoft: '#EAF8EF', orange: '#D97706', orangeSoft: '#FFF4E5', red: '#D92D20', redSoft: '#FFF0EF', blueSoft: '#EAF2FF', tealSoft: '#E7F8F7' };
const FILTERS = ['All', 'Open', 'In Progress', 'Replied', 'Resolved'];

function status(value) { return String(value || 'Open').replace(/_/g, ' '); }
function isClosed(value) { const s = status(value).toLowerCase(); return s.includes('resolved') || s.includes('closed'); }
function meta(value) { const s = status(value).toLowerCase(); if (isClosed(s)) return { color: C.green, bg: C.greenSoft, icon: 'checkmark-circle-outline' }; if (s.includes('progress')) return { color: C.orange, bg: C.orangeSoft, icon: 'time-outline' }; if (s.includes('replied')) return { color: C.teal, bg: C.tealSoft, icon: 'chatbubble-ellipses-outline' }; return { color: C.navy, bg: C.blueSoft, icon: 'mail-unread-outline' }; }
function format(value) { const d = value ? new Date(value) : null; if (!d || Number.isNaN(d.getTime())) return 'Just now'; return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); }

export default function HRSupportScreen({ navigation, route }) {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');
  const openedReference = useRef('');

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    const result = await listHrIssues();
    if (result?.ok) setTickets(Array.isArray(result.data) ? result.data : []);
    else setError(result?.message || 'Unable to load HR support tickets.');
    setLoading(false);
    setRefreshing(false);
  }, []);

  useFocusEffect(useCallback(() => {
    load();
    const referenceId = route?.params?.referenceId || route?.params?.notification?.referenceId || '';
    if (referenceId && openedReference.current !== String(referenceId)) {
      openedReference.current = String(referenceId);
      setTimeout(() => navigation.navigate('HRSupportTicket', { issueId: referenceId, mode: 'hr' }), 0);
    }
    const timer = setInterval(() => load(true), 12000);
    return () => clearInterval(timer);
  }, [load, navigation, route?.params?.referenceId, route?.params?.notification?.referenceId]));

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter(item => {
      const filterOk = filter === 'All' || status(item.status).toLowerCase() === filter.toLowerCase();
      const haystack = [item.title, item.message, item.reporterName, item.reporterRole, item.employeeId, item.category, item.issueId]
        .filter(Boolean).join(' ').toLowerCase();
      return filterOk && (!q || haystack.includes(q));
    });
  }, [tickets, search, filter]);

  const open = tickets.filter(item => !isClosed(item.status)).length;
  const high = tickets.filter(item => String(item.priority || '').toLowerCase() === 'high' && !isClosed(item.status)).length;
  const unread = tickets.reduce((sum, item) => sum + Number(item.unreadCount || 0), 0);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.page}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.back} onPress={() => navigation.goBack()}><Ionicons name="arrow-back" size={22} color={C.navy} /></TouchableOpacity>
          <View style={{ flex: 1, marginLeft: 12 }}><Text style={styles.title}>HR Support Inbox</Text><Text style={styles.subtitle}>Employee requests and conversations</Text></View>
          <TouchableOpacity style={styles.refresh} onPress={() => load()}><Ionicons name="refresh" size={21} color={C.teal} /></TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} />}
        >
          <View style={styles.hero}>
            <View style={styles.heroIcon}><Ionicons name="people-circle-outline" size={34} color={C.teal} /></View>
            <View style={{ flex: 1 }}><Text style={styles.heroTitle}>Employee support desk</Text><Text style={styles.heroText}>Reply to managers and leadership, track every message, and close tickets only after the issue is resolved.</Text></View>
          </View>

          <View style={styles.statsRow}>
            <Stat label="Open" value={open} icon="folder-open-outline" />
            <Stat label="Unread" value={unread} icon="chatbubble-ellipses-outline" accent />
            <Stat label="High priority" value={high} icon="alert-circle-outline" danger />
          </View>

          <View style={styles.searchBox}><Ionicons name="search-outline" size={19} color={C.muted} /><TextInput value={search} onChangeText={setSearch} placeholder="Search employee, role or ticket" placeholderTextColor="#98A2B3" style={styles.searchInput} /></View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
            {FILTERS.map(item => <TouchableOpacity key={item} style={[styles.filter, filter === item && styles.filterActive]} onPress={() => setFilter(item)}><Text style={[styles.filterText, filter === item && styles.filterTextActive]}>{item}</Text></TouchableOpacity>)}
          </ScrollView>

          <View style={styles.sectionRow}><Text style={styles.sectionTitle}>Support tickets</Text><View style={styles.count}><Text style={styles.countText}>{rows.length}</Text></View></View>

          {loading ? <State icon="hourglass-outline" title="Loading tickets" text="Fetching the latest HR conversations..." loading />
            : error ? <TouchableOpacity onPress={() => load()}><State icon="cloud-offline-outline" title="Unable to load tickets" text={`${error}\nTap to retry`} error /></TouchableOpacity>
            : rows.length === 0 ? <State icon="file-tray-outline" title="No tickets found" text="New employee support requests will appear here." />
            : rows.map(item => <Ticket key={item.issueId || item.id} item={item} onPress={() => navigation.navigate('HRSupportTicket', { issueId: item.issueId || item.id, mode: 'hr' })} />)}
          <View style={{ height: 105 }} />
        </ScrollView>
        <HRBottomNavigation navigation={navigation} active="More" />
      </View>
    </SafeAreaView>
  );
}

function Stat({ label, value, icon, accent, danger }) {
  const color = danger ? C.red : accent ? C.teal : C.navy;
  const bg = danger ? C.redSoft : accent ? C.tealSoft : C.blueSoft;
  return <View style={styles.stat}><View style={[styles.statIcon, { backgroundColor: bg }]}><Ionicons name={icon} size={19} color={color} /></View><Text style={styles.statValue}>{value}</Text><Text style={styles.statLabel}>{label}</Text></View>;
}
function State({ icon, title, text, loading, error }) { return <View style={styles.state}>{loading ? <ActivityIndicator color={C.teal} /> : <Ionicons name={icon} size={31} color={error ? C.red : C.muted} />}<Text style={styles.stateTitle}>{title}</Text><Text style={styles.stateText}>{text}</Text></View>; }
function Ticket({ item, onPress }) {
  const m = meta(item.status); const unread = Number(item.unreadCount || 0);
  return <TouchableOpacity style={styles.ticket} activeOpacity={0.84} onPress={onPress}>
    <View style={[styles.avatar, { backgroundColor: m.bg }]}><Text style={[styles.avatarText, { color: m.color }]}>{String(item.reporterName || 'E').slice(0, 1).toUpperCase()}</Text></View>
    <View style={styles.ticketBody}>
      <View style={styles.ticketTop}><Text style={styles.ticketTitle} numberOfLines={1}>{item.title || 'Support ticket'}</Text>{unread > 0 ? <View style={styles.unread}><Text style={styles.unreadText}>{unread}</Text></View> : null}</View>
      <Text style={styles.reporter}>{item.reporterName || 'Employee'} • {item.reporterRole || 'Employee'}{item.employeeId ? ` • ${item.employeeId}` : ''}</Text>
      <Text style={styles.preview} numberOfLines={2}>{item.latestReplyMessage || item.message}</Text>
      <View style={styles.ticketFoot}><Text style={styles.meta}>{item.category || 'HR Support'} • {item.priority || 'Medium'}</Text><Text style={styles.date}>{format(item.updatedAt || item.createdAt)}</Text></View>
    </View>
    <View style={[styles.status, { backgroundColor: m.bg }]}><Ionicons name={m.icon} size={13} color={m.color} /><Text style={[styles.statusText, { color: m.color }]}>{status(item.status)}</Text></View>
  </TouchableOpacity>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg }, page: { flex: 1 }, header: { minHeight: 70, backgroundColor: C.white, borderBottomWidth: 1, borderBottomColor: C.line, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 15 }, back: { width: 42, height: 42, borderRadius: 21, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' }, refresh: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.tealSoft, alignItems: 'center', justifyContent: 'center' }, title: { color: C.navy, fontSize: 21, fontWeight: '900' }, subtitle: { color: C.muted, fontSize: 12, fontWeight: '600', marginTop: 2 }, content: { padding: 15 },
  hero: { backgroundColor: C.navy, borderRadius: 22, padding: 18, flexDirection: 'row', alignItems: 'center', marginBottom: 13 }, heroIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center', marginRight: 14 }, heroTitle: { color: C.white, fontSize: 18, fontWeight: '900' }, heroText: { color: '#D9E8FA', fontSize: 12, lineHeight: 18, marginTop: 4 }, statsRow: { flexDirection: 'row', marginBottom: 13 }, stat: { flex: 1, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 16, padding: 11, marginRight: 8 }, statIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' }, statValue: { color: C.navy, fontSize: 21, fontWeight: '900', marginTop: 7 }, statLabel: { color: C.muted, fontSize: 10.5, fontWeight: '700', marginTop: 1 },
  searchBox: { minHeight: 48, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 14, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 13 }, searchInput: { flex: 1, paddingHorizontal: 9, color: C.text, fontSize: 13.5, fontWeight: '600' }, filters: { paddingVertical: 13 }, filter: { borderWidth: 1, borderColor: C.line, borderRadius: 18, paddingHorizontal: 13, paddingVertical: 8, marginRight: 8, backgroundColor: C.white }, filterActive: { backgroundColor: C.teal, borderColor: C.teal }, filterText: { color: C.muted, fontSize: 11.5, fontWeight: '800' }, filterTextActive: { color: C.white }, sectionRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 }, sectionTitle: { color: C.navy, fontSize: 17, fontWeight: '900' }, count: { marginLeft: 8, minWidth: 25, borderRadius: 12, backgroundColor: C.tealSoft, paddingVertical: 3 }, countText: { color: C.teal, textAlign: 'center', fontSize: 11, fontWeight: '900' },
  ticket: { backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 18, padding: 12, flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10 }, avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginRight: 10 }, avatarText: { fontSize: 17, fontWeight: '900' }, ticketBody: { flex: 1 }, ticketTop: { flexDirection: 'row', alignItems: 'center' }, ticketTitle: { flex: 1, color: C.navy, fontSize: 13.5, fontWeight: '900' }, unread: { minWidth: 20, height: 20, borderRadius: 10, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center', marginLeft: 5 }, unreadText: { color: C.white, fontSize: 9.5, fontWeight: '900' }, reporter: { color: C.teal, fontSize: 10.5, fontWeight: '800', marginTop: 3 }, preview: { color: C.muted, fontSize: 11.5, lineHeight: 16, marginTop: 5 }, ticketFoot: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 7 }, meta: { color: '#7B8798', fontSize: 9.5, fontWeight: '700' }, date: { color: '#98A2B3', fontSize: 9, fontWeight: '600' }, status: { flexDirection: 'row', alignItems: 'center', borderRadius: 10, paddingHorizontal: 7, paddingVertical: 5, marginLeft: 7 }, statusText: { fontSize: 8.5, fontWeight: '900', marginLeft: 3 },
  state: { minHeight: 190, borderWidth: 1, borderColor: C.line, borderRadius: 18, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center', padding: 20 }, stateTitle: { color: C.navy, fontSize: 16, fontWeight: '900', marginTop: 8 }, stateText: { color: C.muted, textAlign: 'center', marginTop: 5, fontSize: 12, lineHeight: 18 },
});
