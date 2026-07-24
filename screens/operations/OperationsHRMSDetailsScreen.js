import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import {
  COLORS,
  OperationsShell,
  PageTitle,
  SHADOW,
} from './OperationsShared';
import * as attendanceApi from '../../api/attendanceApi';
import * as leavesApi from '../../api/leavesApi';
import { listOperationHeadEmployees } from '../../api/authApi';
import {
  buildHrmsSnapshot,
  formatLongDate,
  humanizeRole,
  localDateKey,
  normalizedStatus,
  rowsFromResult,
} from '../../utils/hrmsData';

const CATEGORY_META = {
  all: {
    title: 'Total Employees',
    subtitle: 'Active employee directory with today\'s attendance status.',
    icon: 'people-outline',
    color: COLORS.blue,
    background: COLORS.blueSoft,
    empty: 'No active employees were found.',
  },
  present: {
    title: 'Present Today',
    subtitle: 'Employees who checked in on or before 09:30 AM.',
    icon: 'checkmark-circle-outline',
    color: COLORS.green,
    background: COLORS.greenSoft,
    empty: 'No employees are marked present today.',
  },
  absent: {
    title: 'Absent Today',
    subtitle: 'Employees absent after the daily check-in window closed.',
    icon: 'close-circle-outline',
    color: COLORS.red,
    background: COLORS.redSoft,
    empty: 'No employees are marked absent today.',
  },
  late: {
    title: 'Late Today',
    subtitle: 'Employees who checked in between 09:31 AM and 09:45 AM.',
    icon: 'time-outline',
    color: COLORS.orange,
    background: COLORS.orangeSoft,
    empty: 'No employees checked in late today.',
  },
  approvedLeaves: {
    title: 'Approved Leaves',
    subtitle: 'Employees whose approved leave includes today.',
    icon: 'calendar-outline',
    color: COLORS.purple,
    background: COLORS.purpleSoft,
    empty: 'No employees are on approved leave today.',
  },
};

function cleanText(value, fallback = '--') {
  const text = String(value ?? '').trim();
  return text || fallback;
}

function initials(name) {
  return String(name || 'Employee')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part.charAt(0).toUpperCase())
    .join('') || 'E';
}

function displayStatus(item, category) {
  if (category === 'approvedLeaves') return 'Approved Leave';
  const status = cleanText(item.status, 'Not Marked');
  if (item.onApprovedLeave && (normalizedStatus(status).includes('closed') || normalizedStatus(status).includes('absent') || normalizedStatus(status).includes('not marked'))) {
    return 'Approved Leave';
  }
  return status === 'Check-in Closed' ? 'Absent' : status;
}

function statusTheme(status) {
  const value = normalizedStatus(status);
  if (value.includes('approved leave')) return { color: COLORS.purple, background: COLORS.purpleSoft };
  if (value.includes('late')) return { color: COLORS.orange, background: COLORS.orangeSoft };
  if (value.includes('present')) return { color: COLORS.green, background: COLORS.greenSoft };
  if (value.includes('absent') || value.includes('closed')) return { color: COLORS.red, background: COLORS.redSoft };
  return { color: COLORS.blue, background: COLORS.blueSoft };
}

function attendanceCard(item, category, meta) {
  const name = cleanText(item.employeeName || item.name, 'Employee');
  const role = humanizeRole(item.employeeRole || item.role || item.designation);
  const department = cleanText(item.department, role);
  const status = displayStatus(item, category);
  const theme = statusTheme(status);
  const checkIn = cleanText(item.checkIn || item.inTime);
  const checkOut = cleanText(item.checkOut || item.outTime);

  return (
    <View key={String(item.employeeUserId || item.employeeId || item.id || name)} style={styles.employeeCard}>
      <View style={styles.employeeTopRow}>
        <View style={[styles.avatar, { backgroundColor: meta.background }]}>
          <Text style={[styles.avatarText, { color: meta.color }]}>{initials(name)}</Text>
        </View>
        <View style={styles.employeeIdentity}>
          <Text style={styles.employeeName}>{name}</Text>
          <Text style={styles.employeeId}>{cleanText(item.employeeId || item.staffId, 'Employee ID unavailable')}</Text>
        </View>
        <View style={[styles.statusPill, { backgroundColor: theme.background }]}>
          <Text style={[styles.statusText, { color: theme.color }]}>{status}</Text>
        </View>
      </View>

      <View style={styles.roleRow}>
        <View style={styles.roleItem}>
          <Ionicons name="briefcase-outline" size={15} color={COLORS.muted} />
          <Text style={styles.roleText} numberOfLines={1}>{role}</Text>
        </View>
        <View style={styles.roleDivider} />
        <View style={styles.roleItem}>
          <Ionicons name="business-outline" size={15} color={COLORS.muted} />
          <Text style={styles.roleText} numberOfLines={1}>{department}</Text>
        </View>
      </View>

      {category === 'all' && (item.phone || item.email) ? (
        <View style={styles.contactRow}>
          {item.phone ? (
            <View style={styles.contactItem}>
              <Ionicons name="call-outline" size={15} color={COLORS.teal} />
              <Text style={styles.contactText} numberOfLines={1}>{item.phone}</Text>
            </View>
          ) : null}
          {item.email ? (
            <View style={styles.contactItem}>
              <Ionicons name="mail-outline" size={15} color={COLORS.blue} />
              <Text style={styles.contactText} numberOfLines={1}>{item.email}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={styles.timeGrid}>
        <View style={styles.timeBox}>
          <Text style={styles.timeLabel}>CHECK IN</Text>
          <View style={styles.timeValueRow}>
            <Ionicons name="log-in-outline" size={17} color={COLORS.green} />
            <Text style={styles.timeValue}>{checkIn}</Text>
          </View>
        </View>
        <View style={styles.timeBox}>
          <Text style={styles.timeLabel}>CHECK OUT</Text>
          <View style={styles.timeValueRow}>
            <Ionicons name="log-out-outline" size={17} color={COLORS.blue} />
            <Text style={styles.timeValue}>{checkOut}</Text>
          </View>
        </View>
      </View>

      {item.remarks ? (
        <View style={styles.noteRow}>
          <Ionicons name="information-circle-outline" size={16} color={COLORS.text} />
          <Text style={styles.noteText}>{item.remarks}</Text>
        </View>
      ) : null}
    </View>
  );
}

function leaveCard(item, meta) {
  const name = cleanText(item.employeeName || item.requesterName || item.name, 'Employee');
  const role = humanizeRole(item.employeeRole || item.requesterRole || item.role || item.designation);
  const department = cleanText(item.department, role);
  const fromDate = cleanText(item.fromDate || item.startDate);
  const toDate = cleanText(item.toDate || item.endDate);

  return (
    <View key={String(item.leaveId || item.id || item.employeeUserId || name)} style={styles.employeeCard}>
      <View style={styles.employeeTopRow}>
        <View style={[styles.avatar, { backgroundColor: meta.background }]}>
          <Text style={[styles.avatarText, { color: meta.color }]}>{initials(name)}</Text>
        </View>
        <View style={styles.employeeIdentity}>
          <Text style={styles.employeeName}>{name}</Text>
          <Text style={styles.employeeId}>{cleanText(item.employeeId || item.staffId, 'Employee ID unavailable')}</Text>
        </View>
        <View style={[styles.statusPill, { backgroundColor: COLORS.purpleSoft }]}>
          <Text style={[styles.statusText, { color: COLORS.purple }]}>Approved</Text>
        </View>
      </View>

      <View style={styles.roleRow}>
        <View style={styles.roleItem}>
          <Ionicons name="briefcase-outline" size={15} color={COLORS.muted} />
          <Text style={styles.roleText} numberOfLines={1}>{role}</Text>
        </View>
        <View style={styles.roleDivider} />
        <View style={styles.roleItem}>
          <Ionicons name="business-outline" size={15} color={COLORS.muted} />
          <Text style={styles.roleText} numberOfLines={1}>{department}</Text>
        </View>
      </View>

      <View style={styles.leaveTypeRow}>
        <View style={styles.leaveIconWrap}>
          <Ionicons name="calendar-outline" size={19} color={COLORS.purple} />
        </View>
        <View style={styles.leaveTypeTextWrap}>
          <Text style={styles.leaveType}>{cleanText(item.leaveType || item.type, 'Approved Leave')}</Text>
          <Text style={styles.leavePeriod}>{fromDate} to {toDate}</Text>
        </View>
        <Text style={styles.leaveDays}>{cleanText(item.days || (item.totalDays ? `${item.totalDays} days` : ''), '')}</Text>
      </View>

      {item.reason ? (
        <View style={styles.leaveDetailRow}>
          <Text style={styles.leaveDetailLabel}>Reason</Text>
          <Text style={styles.leaveDetailValue}>{item.reason}</Text>
        </View>
      ) : null}
      {item.approvedBy ? (
        <View style={styles.leaveDetailRow}>
          <Text style={styles.leaveDetailLabel}>Approved by</Text>
          <Text style={styles.leaveDetailValue}>{item.approvedBy}</Text>
        </View>
      ) : null}
    </View>
  );
}

export default function OperationsHRMSDetailsScreen({ navigation, route }) {
  const category = CATEGORY_META[route?.params?.category] ? route.params.category : 'all';
  const meta = CATEGORY_META[category];
  const [employees, setEmployees] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const loadData = useCallback(async (manualRefresh = false) => {
    if (manualRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');

    const [employeeResult, attendanceResult, leaveResult] = await Promise.all([
      listOperationHeadEmployees(),
      attendanceApi.listTodayAttendance(),
      leavesApi.listHrLeaves(),
    ]);

    const messages = [];
    if (!employeeResult?.ok) messages.push(employeeResult?.message || 'Unable to load employees.');
    if (!attendanceResult?.ok) messages.push(attendanceResult?.message || 'Unable to load attendance.');
    if (!leaveResult?.ok) messages.push(leaveResult?.message || 'Unable to load leave details.');

    setEmployees(rowsFromResult(employeeResult));
    setAttendance(rowsFromResult(attendanceResult));
    setLeaves(rowsFromResult(leaveResult));
    setError(messages.join(' '));
    setLoading(false);
    setRefreshing(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const load = async () => {
        setLoading(true);
        const [employeeResult, attendanceResult, leaveResult] = await Promise.all([
          listOperationHeadEmployees(),
          attendanceApi.listTodayAttendance(),
          leavesApi.listHrLeaves(),
        ]);
        if (!active) return;

        const messages = [];
        if (!employeeResult?.ok) messages.push(employeeResult?.message || 'Unable to load employees.');
        if (!attendanceResult?.ok) messages.push(attendanceResult?.message || 'Unable to load attendance.');
        if (!leaveResult?.ok) messages.push(leaveResult?.message || 'Unable to load leave details.');

        setEmployees(rowsFromResult(employeeResult));
        setAttendance(rowsFromResult(attendanceResult));
        setLeaves(rowsFromResult(leaveResult));
        setError(messages.join(' '));
        setLoading(false);
      };
      load();
      return () => {
        active = false;
      };
    }, [])
  );

  const snapshot = useMemo(() => buildHrmsSnapshot({
    employees,
    attendance,
    leaves,
    dateKey: localDateKey(),
  }), [attendance, employees, leaves]);

  const rows = snapshot[category] || [];
  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return rows;
    return rows.filter(item => [
      item.employeeName,
      item.requesterName,
      item.name,
      item.employeeId,
      item.staffId,
      item.role,
      item.employeeRole,
      item.department,
      item.leaveType,
      item.type,
      item.status,
    ].some(value => String(value || '').toLowerCase().includes(query)));
  }, [rows, search]);

  return (
    <OperationsShell navigation={navigation} active="Systems">
      <PageTitle title={meta.title} subtitle={meta.subtitle} />

      <View style={[styles.summaryCard, { borderColor: meta.background }]}>
        <View style={[styles.summaryIcon, { backgroundColor: meta.background }]}>
          <Ionicons name={meta.icon} size={27} color={meta.color} />
        </View>
        <View style={styles.summaryTextWrap}>
          <Text style={styles.summaryDate}>{formatLongDate()}</Text>
          <Text style={styles.summaryCaption}>Backend attendance and leave records</Text>
        </View>
        {loading ? (
          <ActivityIndicator size="small" color={meta.color} />
        ) : (
          <Text style={[styles.summaryCount, { color: meta.color }]}>{rows.length}</Text>
        )}
      </View>

      <View style={styles.controlsRow}>
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={20} color={COLORS.muted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search employee, ID, role or department"
            placeholderTextColor={COLORS.muted}
            style={styles.searchInput}
          />
          {search ? (
            <TouchableOpacity onPress={() => setSearch('')} activeOpacity={0.8}>
              <Ionicons name="close-circle" size={20} color={COLORS.muted} />
            </TouchableOpacity>
          ) : null}
        </View>
        <TouchableOpacity
          activeOpacity={0.82}
          style={styles.refreshButton}
          onPress={() => loadData(true)}
          disabled={refreshing}
        >
          {refreshing ? (
            <ActivityIndicator size="small" color={COLORS.teal} />
          ) : (
            <Ionicons name="refresh-outline" size={21} color={COLORS.teal} />
          )}
        </TouchableOpacity>
      </View>

      {error ? (
        <View style={styles.errorCard}>
          <Ionicons name="alert-circle-outline" size={21} color={COLORS.red} />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={() => loadData(true)} activeOpacity={0.8}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <View style={styles.listHeader}>
        <Text style={styles.listTitle}>EMPLOYEE DETAILS</Text>
        <Text style={styles.resultText}>{filteredRows.length} result{filteredRows.length === 1 ? '' : 's'}</Text>
      </View>

      {loading ? (
        <View style={styles.loadingCard}>
          <ActivityIndicator size="large" color={meta.color} />
          <Text style={styles.loadingText}>Loading live HRMS records...</Text>
        </View>
      ) : filteredRows.length ? (
        filteredRows.map(item => category === 'approvedLeaves'
          ? leaveCard(item, meta)
          : attendanceCard(item, category, meta))
      ) : (
        <View style={styles.emptyCard}>
          <View style={[styles.emptyIcon, { backgroundColor: meta.background }]}>
            <Ionicons name={meta.icon} size={34} color={meta.color} />
          </View>
          <Text style={styles.emptyTitle}>No records found</Text>
          <Text style={styles.emptyText}>{search ? 'No employees match your search.' : meta.empty}</Text>
        </View>
      )}
    </OperationsShell>
  );
}

const styles = StyleSheet.create({
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    marginTop: -3,
    marginBottom: 14,
    borderRadius: 18,
    backgroundColor: COLORS.white,
    borderWidth: 1.5,
    ...SHADOW,
  },
  summaryIcon: {
    width: 52,
    height: 52,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryTextWrap: {
    flex: 1,
    marginLeft: 13,
  },
  summaryDate: {
    color: COLORS.navy,
    fontSize: 14,
    fontWeight: '900',
  },
  summaryCaption: {
    color: COLORS.text,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 3,
  },
  summaryCount: {
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '900',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  searchBox: {
    flex: 1,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 13,
    borderRadius: 15,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  searchInput: {
    flex: 1,
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: '600',
  },
  refreshButton: {
    width: 48,
    height: 48,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E8F8F6',
    borderWidth: 1,
    borderColor: '#CBEDEA',
  },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    padding: 12,
    marginBottom: 14,
    borderRadius: 13,
    backgroundColor: COLORS.redSoft,
    borderWidth: 1,
    borderColor: '#F3C6CB',
  },
  errorText: {
    flex: 1,
    color: COLORS.red,
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '700',
  },
  retryText: {
    color: COLORS.red,
    fontSize: 11,
    fontWeight: '900',
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  listTitle: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  resultText: {
    color: COLORS.teal,
    fontSize: 11,
    fontWeight: '800',
  },
  employeeCard: {
    padding: 15,
    marginBottom: 12,
    borderRadius: 18,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    ...SHADOW,
  },
  employeeTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '900',
  },
  employeeIdentity: {
    flex: 1,
    marginLeft: 11,
  },
  employeeName: {
    color: COLORS.navy,
    fontSize: 15,
    fontWeight: '900',
  },
  employeeId: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '700',
    marginTop: 3,
  },
  statusPill: {
    maxWidth: 105,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 999,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '900',
    textAlign: 'center',
  },
  roleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
  },
  roleItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  roleDivider: {
    width: 1,
    height: 20,
    marginHorizontal: 9,
    backgroundColor: COLORS.line,
  },
  roleText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 11,
    fontWeight: '700',
  },
  contactRow: {
    flexDirection: 'row',
    gap: 9,
    marginTop: 11,
  },
  contactItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 11,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#EEF1F5',
  },
  contactText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 10,
    fontWeight: '700',
  },
  timeGrid: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  timeBox: {
    flex: 1,
    padding: 11,
    borderRadius: 13,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#EEF1F5',
  },
  timeLabel: {
    color: COLORS.muted,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  timeValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  timeValue: {
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: '900',
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    padding: 10,
    marginTop: 10,
    borderRadius: 11,
    backgroundColor: '#F8FAFC',
  },
  noteText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 10,
    lineHeight: 15,
  },
  leaveTypeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    marginTop: 13,
    borderRadius: 14,
    backgroundColor: COLORS.purpleSoft,
  },
  leaveIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.white,
  },
  leaveTypeTextWrap: {
    flex: 1,
    marginLeft: 10,
  },
  leaveType: {
    color: COLORS.purple,
    fontSize: 13,
    fontWeight: '900',
  },
  leavePeriod: {
    color: COLORS.text,
    fontSize: 10,
    fontWeight: '700',
    marginTop: 3,
  },
  leaveDays: {
    color: COLORS.purple,
    fontSize: 10,
    fontWeight: '900',
  },
  leaveDetailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingTop: 10,
  },
  leaveDetailLabel: {
    width: 82,
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: '800',
  },
  leaveDetailValue: {
    flex: 1,
    color: COLORS.navy,
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '700',
  },
  loadingCard: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    borderRadius: 18,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  loadingText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 12,
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: 42,
    paddingHorizontal: 22,
    borderRadius: 18,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  emptyIcon: {
    width: 68,
    height: 68,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    color: COLORS.navy,
    fontSize: 16,
    fontWeight: '900',
    marginTop: 15,
  },
  emptyText: {
    color: COLORS.text,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 6,
  },
});
