import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import {
  listHrLeaves,
  listManagerLeaves,
  listOperationHeadLeaves,
  updateLeaveStatus,
} from '../../api/leavesApi';

const COLORS = {
  navy: '#082B5F',
  green: '#0BA16D',
  red: '#D92D20',
  orange: '#F57C00',
  blue: '#0C65A8',
  purple: '#6E45C1',
  white: '#FFFFFF',
  bg: '#F5F8FC',
  text: '#24314D',
  muted: '#6B7890',
  line: '#E5EAF2',
  softGreen: '#E7F8EE',
  softRed: '#FDECEC',
  softOrange: '#FFF4E5',
  softBlue: '#EAF4FF',
};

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

export default function LeaveReviewScreen({
  navigation,
  mode = 'manager',
  title = 'Leave Requests',
  subtitle,
}) {
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [notes, setNotes] = useState({});
  const [expandedLeaveId, setExpandedLeaveId] = useState(null);

  const isHr = mode === 'hr';
  const isOperation = mode === 'operation';

  const screenSubtitle = useMemo(() => {
    if (subtitle) return subtitle;
    if (isHr) return 'Approved leave notifications only. HR cannot approve or reject.';
    if (isOperation) return 'Approve leave requests from managers, HR, finance and department roles.';
    return 'Approve or reject leave requests from your own executives only.';
  }, [subtitle, isHr, isOperation]);

  const loadLeaves = useCallback(async () => {
    setLoading(true);
    setMessage('');
    try {
      const result = isHr
        ? await listHrLeaves()
        : isOperation
          ? await listOperationHeadLeaves()
          : await listManagerLeaves();

      if (!result.ok) {
        setMessage(result.message || 'Unable to load leave requests.');
        setLeaves([]);
        return;
      }

      setLeaves(Array.isArray(result.data) ? result.data : []);
    } finally {
      setLoading(false);
    }
  }, [isHr, isOperation]);

  useEffect(() => {
    const unsubscribe = navigation?.addListener?.('focus', loadLeaves);
    loadLeaves();
    return unsubscribe;
  }, [navigation, loadLeaves]);

  async function reviewLeave(item, nextStatus) {
    const leaveId = item.leaveId || item.id || item.requestId;
    if (!leaveId) {
      setMessage('Leave ID missing. Please refresh.');
      return;
    }

    const result = await updateLeaveStatus(leaveId, {
      status: nextStatus,
      note: notes[leaveId] || '',
    });

    if (!result.ok) {
      Alert.alert('Leave Update Failed', result.message || 'Unable to update leave status.');
      return;
    }

    setLeaves(current =>
      current.map(row => {
        const rowId = row.leaveId || row.id || row.requestId;
        return rowId === leaveId ? { ...row, ...(result.data || {}) } : row;
      })
    );
    setNotes(current => ({ ...current, [leaveId]: '' }));
    setMessage(
      nextStatus === 'Approved'
        ? 'Leave approved. HR can now view this approved leave notification.'
        : `Leave marked as ${nextStatus}.`
    );
  }

  const pendingCount = leaves.filter(item => safeText(item.status, 'Pending') === 'Pending').length;
  const approvedCount = leaves.filter(item => safeText(item.status).toLowerCase().includes('approved')).length;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity activeOpacity={0.8} onPress={() => navigation?.goBack?.()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={22} color={COLORS.navy} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{screenSubtitle}</Text>
        </View>
        <TouchableOpacity activeOpacity={0.8} onPress={loadLeaves} style={styles.refreshBtn}>
          <Ionicons name="refresh-outline" size={20} color={COLORS.blue} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {message ? (
          <View style={styles.messageBox}>
            <Ionicons name="information-circle-outline" size={18} color={COLORS.blue} />
            <Text style={styles.messageText}>{message}</Text>
          </View>
        ) : null}

        <View style={styles.statsRow}>
          <Stat label={isHr ? 'Approved' : 'Pending'} value={String(isHr ? leaves.length : pendingCount)} icon="calendar-outline" color={COLORS.green} bg={COLORS.softGreen} />
          <Stat label="Total" value={String(leaves.length)} icon="documents-outline" color={COLORS.blue} bg={COLORS.softBlue} />
          <Stat label="Approved" value={String(approvedCount)} icon="checkmark-circle-outline" color={COLORS.green} bg={COLORS.softGreen} />
        </View>

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={COLORS.navy} />
            <Text style={styles.loadingText}>Loading leave requests...</Text>
          </View>
        ) : null}

        {!loading && leaves.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="calendar-clear-outline" size={42} color={COLORS.muted} />
            <Text style={styles.emptyTitle}>No leave requests found</Text>
            <Text style={styles.emptyText}>
              {isHr
                ? 'Approved leaves will appear here after manager or Operations Head approval.'
                : 'New leave requests assigned to you will appear here.'}
            </Text>
          </View>
        ) : null}

        {leaves.map((item, index) => {
          const leaveId = item.leaveId || item.id || item.requestId || String(index);
          const status = safeText(item.status, 'Pending');
          const locked = isHr || status.toLowerCase().includes('approved') || status.toLowerCase().includes('reject');
          const expanded = expandedLeaveId === leaveId;

          return (
            <View key={leaveId} style={styles.card}>
              <View style={styles.cardTopRow}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{safeText(item.employeeName || item.requesterName || item.name, 'E').charAt(0).toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.employeeName}>{safeText(item.employeeName || item.requesterName || item.name, 'Employee')}</Text>
                  <Text style={styles.employeeMeta}>{safeText(item.employeeRole || item.requesterRole || item.role, 'Employee')} • {safeText(item.employeeId || item.executiveId || item.staffId, 'No ID')}</Text>
                </View>
                <View style={[styles.statusPill, { backgroundColor: statusColor(status) + '18' }]}>
                  <Text style={[styles.statusText, { color: statusColor(status) }]}>{status}</Text>
                </View>
              </View>

              <View style={styles.detailsGrid}>
                <Detail label="Leave Type" value={safeText(item.leaveType || item.type, 'Casual Leave')} />
                <Detail label="From" value={formatDate(item.fromDate || item.startDate)} />
                <Detail label="To" value={formatDate(item.toDate || item.endDate)} />
                <Detail label="Days" value={safeText(item.days || item.totalDays, '--')} />
              </View>

              <Text style={styles.reasonLabel}>Reason</Text>
              <Text style={styles.reasonText}>{safeText(item.reason || item.message, 'No reason provided')}</Text>

              <TouchableOpacity activeOpacity={0.85} onPress={() => setExpandedLeaveId(expanded ? null : leaveId)} style={styles.detailToggle}>
                <Ionicons name={expanded ? 'chevron-up-outline' : 'chevron-down-outline'} size={15} color={COLORS.blue} />
                <Text style={styles.detailToggleText}>{expanded ? 'Hide Details' : 'View Details'}</Text>
              </TouchableOpacity>

              {expanded ? (
                <View style={styles.detailsBox}>
                  <DetailLine label="Request ID" value={leaveId} />
                  <DetailLine label="Email" value={safeText(item.email || item.requesterEmail, '--')} />
                  <DetailLine label="Mobile" value={safeText(item.phone || item.requesterMobile, '--')} />
                  <DetailLine label="Sent To" value={safeText(item.sentTo || item.sendTo || item.to, '--')} />
                  <DetailLine label="Approver" value={safeText(item.approverName, '--')} />
                  <DetailLine label="Requested At" value={formatDate(item.requestedAt || item.createdAt)} />
                  {item.reviewedAt || item.approvedAt ? <DetailLine label="Reviewed At" value={formatDate(item.reviewedAt || item.approvedAt)} /> : null}
                </View>
              ) : null}

              {item.reviewNote || item.managerNote || item.note ? (
                <View style={styles.noteBox}>
                  <Text style={styles.noteTitle}>Reviewer Note</Text>
                  <Text style={styles.noteText}>{safeText(item.reviewNote || item.managerNote || item.note)}</Text>
                </View>
              ) : null}

              {item.approvedBy || item.reviewedBy ? (
                <Text style={styles.approvedText}>
                  Approved/Reviewed by {safeText(item.approvedBy || item.reviewedBy)} {item.approvedByRole || item.reviewedByRole ? `(${safeText(item.approvedByRole || item.reviewedByRole)})` : ''}
                </Text>
              ) : null}

              {!locked ? (
                <>
                  <TextInput
                    value={notes[leaveId] || ''}
                    onChangeText={text => setNotes(current => ({ ...current, [leaveId]: text }))}
                    placeholder="Optional review note"
                    placeholderTextColor={COLORS.muted}
                    multiline
                    style={styles.noteInput}
                  />
                  <View style={styles.actionRow}>
                    <ReviewButton label="Approve" icon="checkmark-circle-outline" color={COLORS.green} bg={COLORS.softGreen} onPress={() => reviewLeave(item, 'Approved')} />
                    <ReviewButton label="Hold" icon="time-outline" color={COLORS.orange} bg={COLORS.softOrange} onPress={() => reviewLeave(item, 'Hold')} />
                    <ReviewButton label="Reject" icon="close-circle-outline" color={COLORS.red} bg={COLORS.softRed} onPress={() => reviewLeave(item, 'Rejected')} />
                  </View>
                </>
              ) : isHr ? (
                <View style={styles.hrOnlyBox}>
                  <Ionicons name="eye-outline" size={17} color={COLORS.purple} />
                  <Text style={styles.hrOnlyText}>HR view only. Approval was completed by manager/Operations Head.</Text>
                </View>
              ) : null}
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ label, value, icon, color, bg }) {
  return (
    <View style={styles.statCard}>
      <View style={[styles.statIcon, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function Detail({ label, value }) {
  return (
    <View style={styles.detailBox}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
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

function ReviewButton({ label, icon, color, bg, onPress }) {
  return (
    <TouchableOpacity activeOpacity={0.86} onPress={onPress} style={[styles.reviewBtn, { backgroundColor: bg, borderColor: color + '55' }]}>
      <Ionicons name={icon} size={16} color={color} />
      <Text style={[styles.reviewBtnText, { color }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  refreshBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.softBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
  },
  title: { fontSize: 19, fontWeight: '900', color: COLORS.navy },
  subtitle: { fontSize: 12, fontWeight: '600', color: COLORS.muted, marginTop: 2 },
  content: { padding: 14, paddingBottom: 32 },
  messageBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.softBlue,
    borderWidth: 1,
    borderColor: '#BBDDF8',
    borderRadius: 12,
    padding: 10,
    marginBottom: 12,
  },
  messageText: { flex: 1, marginLeft: 8, color: COLORS.navy, fontSize: 12.5, fontWeight: '700' },
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 14,
    padding: 12,
    alignItems: 'center',
  },
  statIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  statValue: { color: COLORS.navy, fontSize: 18, fontWeight: '900' },
  statLabel: { color: COLORS.muted, fontSize: 11, fontWeight: '700', marginTop: 2 },
  loadingBox: { padding: 24, alignItems: 'center' },
  loadingText: { marginTop: 8, color: COLORS.muted, fontWeight: '700' },
  emptyBox: {
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 28,
  },
  emptyTitle: { fontSize: 16, fontWeight: '900', color: COLORS.navy, marginTop: 10 },
  emptyText: { fontSize: 12, fontWeight: '600', color: COLORS.muted, textAlign: 'center', marginTop: 5 },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 14,
    marginBottom: 12,
  },
  cardTopRow: { flexDirection: 'row', alignItems: 'center' },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.softBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  avatarText: { fontWeight: '900', color: COLORS.navy, fontSize: 17 },
  employeeName: { color: COLORS.navy, fontSize: 15, fontWeight: '900' },
  employeeMeta: { color: COLORS.muted, fontSize: 11.5, fontWeight: '600', marginTop: 2 },
  statusPill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
  statusText: { fontSize: 11, fontWeight: '900' },
  detailsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  detailBox: { width: '48%', backgroundColor: COLORS.bg, borderRadius: 12, padding: 10 },
  detailLabel: { color: COLORS.muted, fontSize: 10.5, fontWeight: '700' },
  detailValue: { color: COLORS.navy, fontSize: 12.5, fontWeight: '900', marginTop: 3 },
  reasonLabel: { marginTop: 12, color: COLORS.muted, fontSize: 11, fontWeight: '800' },
  reasonText: { color: COLORS.text, fontSize: 13, fontWeight: '600', marginTop: 4, lineHeight: 18 },
  noteBox: { backgroundColor: COLORS.softGreen, borderRadius: 12, padding: 10, marginTop: 10 },
  noteTitle: { color: COLORS.green, fontSize: 11, fontWeight: '900' },
  noteText: { color: COLORS.text, fontSize: 12.5, fontWeight: '600', marginTop: 3 },
  approvedText: { color: COLORS.green, fontSize: 11.5, fontWeight: '800', marginTop: 10 },
  noteInput: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.bg,
    borderRadius: 12,
    padding: 10,
    minHeight: 48,
    color: COLORS.text,
    fontWeight: '600',
  },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  reviewBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 10,
  },
  reviewBtnText: { fontSize: 11.5, fontWeight: '900', marginLeft: 4 },
  hrOnlyBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F0EAF9', borderRadius: 12, padding: 10, marginTop: 12 },
  hrOnlyText: { flex: 1, marginLeft: 7, color: COLORS.purple, fontSize: 11.5, fontWeight: '800' },
});
