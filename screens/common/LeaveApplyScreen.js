import React, { useCallback, useEffect, useState } from 'react';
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

import { applyLeaveRequest, listMyLeaves } from '../../api/leavesApi';

const COLORS = {
  navy: '#082B5F',
  green: '#0BA16D',
  red: '#D92D20',
  orange: '#F57C00',
  blue: '#0C65A8',
  white: '#FFFFFF',
  bg: '#F5F8FC',
  text: '#24314D',
  muted: '#6B7890',
  line: '#E5EAF2',
  softGreen: '#E7F8EE',
  softBlue: '#EAF4FF',
  softOrange: '#FFF4E5',
};

const LEAVE_TYPES = ['Casual Leave', 'Sick Leave', 'Emergency', 'Half Day', 'Paid Leave'];

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function safeText(value, fallback = '') {
  if (value === null || value === undefined) return fallback;
  const text = String(value).trim();
  return text || fallback;
}

function statusColor(status) {
  const value = safeText(status).toLowerCase();
  if (value.includes('approved')) return COLORS.green;
  if (value.includes('reject')) return COLORS.red;
  if (value.includes('hold')) return COLORS.orange;
  return COLORS.blue;
}

function formatDate(value) {
  const text = safeText(value);
  if (!text) return '--';
  return text.length > 10 ? text.slice(0, 10) : text;
}

export default function LeaveApplyScreen({ navigation, title = 'Apply Leave' }) {
  const [leaveType, setLeaveType] = useState('Casual Leave');
  const [fromDate, setFromDate] = useState(todayKey());
  const [toDate, setToDate] = useState(todayKey());
  const [reason, setReason] = useState('');
  const [leaves, setLeaves] = useState([]);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [expandedLeaveId, setExpandedLeaveId] = useState(null);

  const loadLeaves = useCallback(async () => {
    setLoading(true);
    const result = await listMyLeaves();
    setLoading(false);
    if (result.ok) {
      setLeaves(Array.isArray(result.data) ? result.data : []);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = navigation?.addListener?.('focus', loadLeaves);
    loadLeaves();
    return unsubscribe;
  }, [navigation, loadLeaves]);

  async function submitLeave() {
    const cleanReason = reason.trim();
    if (!fromDate.trim() || !toDate.trim() || !cleanReason) {
      setMessage('Please enter leave dates and reason.');
      return;
    }

    setSubmitting(true);
    const result = await applyLeaveRequest({ leaveType, fromDate, toDate, reason: cleanReason });
    setSubmitting(false);

    if (!result.ok) {
      Alert.alert('Leave Request Failed', result.message || 'Unable to apply leave.');
      return;
    }

    setLeaves(current => [result.data, ...current]);
    setLeaveType('Casual Leave');
    setFromDate(todayKey());
    setToDate(todayKey());
    setReason('');
    setMessage('Leave submitted successfully. It was sent to the correct approver automatically.');
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <TouchableOpacity activeOpacity={0.8} onPress={() => navigation?.goBack?.()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={22} color={COLORS.navy} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.subtitle}>Request goes to manager for executives and Operations Head for other roles.</Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {message ? (
            <View style={styles.messageBox}>
              <Ionicons name="checkmark-circle-outline" size={18} color={COLORS.green} />
              <Text style={styles.messageText}>{message}</Text>
            </View>
          ) : null}

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Leave Details</Text>
            <Text style={styles.label}>Leave Type</Text>
            <View style={styles.optionRow}>
              {LEAVE_TYPES.map(item => (
                <TouchableOpacity
                  key={item}
                  activeOpacity={0.85}
                  onPress={() => setLeaveType(item)}
                  style={[styles.optionPill, leaveType === item && styles.optionPillActive]}
                >
                  <Text style={[styles.optionText, leaveType === item && styles.optionTextActive]}>{item}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>From Date</Text>
            <TextInput value={fromDate} onChangeText={setFromDate} placeholder="YYYY-MM-DD" placeholderTextColor={COLORS.muted} style={styles.input} autoCapitalize="none" />

            <Text style={styles.label}>To Date</Text>
            <TextInput value={toDate} onChangeText={setToDate} placeholder="YYYY-MM-DD" placeholderTextColor={COLORS.muted} style={styles.input} autoCapitalize="none" />

            <Text style={styles.label}>Reason</Text>
            <TextInput value={reason} onChangeText={setReason} placeholder="Write leave reason" placeholderTextColor={COLORS.muted} multiline textAlignVertical="top" style={styles.textArea} />

            <View style={styles.routeBox}>
              <Ionicons name="git-branch-outline" size={18} color={COLORS.blue} />
              <Text style={styles.routeText}>Approver is selected automatically by backend. HR only receives approved leave notification.</Text>
            </View>

            <TouchableOpacity activeOpacity={0.88} style={[styles.primaryBtn, submitting && { opacity: 0.6 }]} onPress={submitLeave} disabled={submitting}>
              <Ionicons name={submitting ? 'hourglass-outline' : 'paper-plane-outline'} size={20} color={COLORS.white} />
              <Text style={styles.primaryText}>{submitting ? 'Submitting...' : 'Submit Leave Request'}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.card}>
            <View style={styles.cardTitleRow}>
              <Text style={styles.sectionTitle}>My Leave Requests</Text>
              <TouchableOpacity activeOpacity={0.8} onPress={loadLeaves} style={styles.refreshBtn}>
                <Ionicons name="refresh-outline" size={18} color={COLORS.blue} />
              </TouchableOpacity>
            </View>

            {loading ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator color={COLORS.navy} />
                <Text style={styles.loadingText}>Loading...</Text>
              </View>
            ) : null}

            {!loading && leaves.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="calendar-clear-outline" size={36} color={COLORS.muted} />
                <Text style={styles.emptyTitle}>No leave requests yet</Text>
              </View>
            ) : null}

            {leaves.map((item, index) => {
              const status = safeText(item.status, 'Pending');
              const leaveId = item.leaveId || item.id || item.requestId || String(index);
              const expanded = expandedLeaveId === leaveId;
              return (
                <View key={leaveId} style={styles.leaveRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.leaveTitle}>{safeText(item.leaveType || item.type, 'Leave')}</Text>
                    <Text style={styles.leaveMeta}>{safeText(item.fromDate || item.startDate)} to {safeText(item.toDate || item.endDate)} • {safeText(item.days || item.totalDays, '--')}</Text>
                    <Text style={styles.leaveReason}>{safeText(item.reason || item.message)}</Text>
                    {item.reviewNote || item.managerNote || item.note ? <Text style={styles.reviewNote}>Note: {safeText(item.reviewNote || item.managerNote || item.note)}</Text> : null}

                    <TouchableOpacity activeOpacity={0.85} onPress={() => setExpandedLeaveId(expanded ? null : leaveId)} style={styles.detailToggle}>
                      <Ionicons name={expanded ? 'chevron-up-outline' : 'chevron-down-outline'} size={15} color={COLORS.blue} />
                      <Text style={styles.detailToggleText}>{expanded ? 'Hide Details' : 'View Details'}</Text>
                    </TouchableOpacity>

                    {expanded ? (
                      <View style={styles.detailsBox}>
                        <DetailLine label="Request ID" value={leaveId} />
                        <DetailLine label="Sent To" value={safeText(item.sentTo || item.sendTo || item.to, '--')} />
                        <DetailLine label="Approver" value={safeText(item.approverName, '--')} />
                        <DetailLine label="Requested At" value={formatDate(item.requestedAt || item.createdAt)} />
                        {item.reviewedAt || item.approvedAt ? <DetailLine label="Reviewed At" value={formatDate(item.reviewedAt || item.approvedAt)} /> : null}
                        {item.reviewedBy || item.approvedBy ? <DetailLine label="Reviewed By" value={safeText(item.reviewedBy || item.approvedBy)} /> : null}
                      </View>
                    ) : null}
                  </View>
                  <View style={[styles.statusPill, { backgroundColor: statusColor(status) + '18' }]}>
                    <Text style={[styles.statusText, { color: statusColor(status) }]}>{status}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function DetailLine({ label, value }) {
  return (
    <View style={styles.detailLine}>
      <Text style={styles.detailLineLabel}>{label}</Text>
      <Text style={styles.detailLineValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: COLORS.line },
  backBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.bg, marginRight: 10 },
  title: { fontSize: 19, fontWeight: '900', color: COLORS.navy },
  subtitle: { fontSize: 12, fontWeight: '600', color: COLORS.muted, marginTop: 2 },
  content: { padding: 14, paddingBottom: 32 },
  messageBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.softGreen, borderRadius: 12, padding: 10, marginBottom: 12 },
  messageText: { flex: 1, color: COLORS.green, marginLeft: 8, fontWeight: '800', fontSize: 12.5 },
  card: { backgroundColor: COLORS.white, borderRadius: 16, borderWidth: 1, borderColor: COLORS.line, padding: 14, marginBottom: 12 },
  sectionTitle: { fontSize: 16, fontWeight: '900', color: COLORS.navy, marginBottom: 10 },
  label: { fontSize: 12, fontWeight: '800', color: COLORS.text, marginTop: 10, marginBottom: 6 },
  optionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  optionPill: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.bg },
  optionPillActive: { borderColor: COLORS.green, backgroundColor: COLORS.softGreen },
  optionText: { color: COLORS.muted, fontSize: 11.5, fontWeight: '800' },
  optionTextActive: { color: COLORS.green },
  input: { borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.bg, borderRadius: 12, padding: 12, color: COLORS.text, fontWeight: '700' },
  textArea: { borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.bg, borderRadius: 12, padding: 12, minHeight: 95, color: COLORS.text, fontWeight: '700' },
  routeBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.softBlue, borderRadius: 12, padding: 10, marginTop: 12 },
  routeText: { flex: 1, marginLeft: 8, color: COLORS.navy, fontSize: 11.8, fontWeight: '700' },
  primaryBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.green, borderRadius: 14, paddingVertical: 14, marginTop: 14 },
  primaryText: { color: COLORS.white, fontSize: 14, fontWeight: '900', marginLeft: 8 },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  refreshBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: COLORS.softBlue, alignItems: 'center', justifyContent: 'center' },
  loadingBox: { alignItems: 'center', padding: 18 },
  loadingText: { marginTop: 6, color: COLORS.muted, fontWeight: '700' },
  emptyBox: { alignItems: 'center', padding: 22 },
  emptyTitle: { marginTop: 8, color: COLORS.navy, fontSize: 14, fontWeight: '900' },
  leaveRow: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: COLORS.line, paddingTop: 12, marginTop: 12 },
  leaveTitle: { color: COLORS.navy, fontSize: 14, fontWeight: '900' },
  leaveMeta: { color: COLORS.muted, fontSize: 11.5, fontWeight: '700', marginTop: 2 },
  leaveReason: { color: COLORS.text, fontSize: 12, fontWeight: '600', marginTop: 4 },
  reviewNote: { color: COLORS.green, fontSize: 11.5, fontWeight: '800', marginTop: 4 },
  detailToggle: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, marginTop: 7, paddingVertical: 5 },
  detailToggleText: { color: COLORS.blue, fontSize: 11.5, fontWeight: '900' },
  detailsBox: { backgroundColor: COLORS.bg, borderRadius: 12, borderWidth: 1, borderColor: COLORS.line, padding: 10, marginTop: 5 },
  detailLine: { marginBottom: 7 },
  detailLineLabel: { color: COLORS.muted, fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
  detailLineValue: { color: COLORS.text, fontSize: 12.2, fontWeight: '800', marginTop: 2 },
  statusPill: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 6, marginLeft: 8 },
  statusText: { fontSize: 11, fontWeight: '900' },
});
