import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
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
import { useFocusEffect } from '@react-navigation/native';
import HRBottomNavigation from '../../navigation/HRBottomNavigation';
import * as attendanceApi from '../../api/attendanceApi';
import * as leavesApi from '../../api/leavesApi';
import { listOperationHeadEmployees } from '../../api/authApi';
import {
  buildHrmsSnapshot,
  formatLongDate,
  humanizeRole,
  localDateKey,
  rowsFromResult,
} from '../../utils/hrmsData';

const LOGO = require('../../assets/images/homelogo.png');

const COLORS = {
  bg: '#F7FBFC',
  white: '#FFFFFF',
  navy: '#082B5F',
  teal: '#008B8B',
  tealSoft: '#E7F8F7',
  green: '#2F8A19',
  greenSoft: '#EAF8E4',
  orange: '#F57C00',
  orangeSoft: '#FFF0DF',
  red: '#D92D20',
  redSoft: '#FFE7E5',
  purple: '#7A4CC2',
  purpleSoft: '#F1EAFE',
  blue: '#0C65A8',
  blueSoft: '#E9F4FF',
  text: '#24314D',
  muted: '#667085',
  line: '#E2E8F0',
};

const SHADOW = {
  shadowColor: '#0B1F3D',
  shadowOpacity: 0.06,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 5 },
  elevation: 3,
};

const CATEGORY_META = {
  all: {
    title: 'Total Employees',
    subtitle: 'Active employee directory with today’s attendance status.',
    icon: 'people-outline',
    color: COLORS.blue,
    background: COLORS.blueSoft,
    empty: 'No active employees were found.',
  },
  present: {
    title: 'Present Today',
    subtitle: 'Employees who checked in on time today.',
    icon: 'checkmark-circle-outline',
    color: COLORS.green,
    background: COLORS.greenSoft,
    empty: 'No employees are marked present today.',
  },
  absent: {
    title: 'Absent Today',
    subtitle: 'Employees absent after the check-in window closed.',
    icon: 'close-circle-outline',
    color: COLORS.red,
    background: COLORS.redSoft,
    empty: 'No employees are marked absent today.',
  },
  late: {
    title: 'Late Check-ins',
    subtitle: 'Employees who checked in after the regular time.',
    icon: 'time-outline',
    color: COLORS.orange,
    background: COLORS.orangeSoft,
    empty: 'No late check-ins were recorded today.',
  },
  approvedLeaves: {
    title: 'Approved Leaves',
    subtitle: 'Employees whose approved leave covers today.',
    icon: 'calendar-outline',
    color: COLORS.purple,
    background: COLORS.purpleSoft,
    empty: 'No approved leaves apply today.',
  },
  manual: {
    title: 'Manual Attendance',
    subtitle: 'Correct absent employees and save the final status to MySQL.',
    icon: 'create-outline',
    color: COLORS.teal,
    background: COLORS.tealSoft,
    empty: 'No absent employees require manual correction.',
  },
};

const initials = value => String(value || 'Employee')
  .split(/\s+/)
  .filter(Boolean)
  .slice(0, 2)
  .map(part => part.charAt(0).toUpperCase())
  .join('');

const clean = (value, fallback = '--') => {
  const text = String(value ?? '').trim();
  return text && text.toLowerCase() !== 'null' ? text : fallback;
};

const statusMeta = value => {
  const status = String(value || '').toLowerCase();
  if (status.includes('late')) return { label: 'Late', color: COLORS.orange, bg: COLORS.orangeSoft };
  if (status.includes('present')) return { label: 'Present', color: COLORS.green, bg: COLORS.greenSoft };
  if (status.includes('leave')) return { label: 'On Leave', color: COLORS.purple, bg: COLORS.purpleSoft };
  if (status.includes('absent') || status.includes('closed')) return { label: 'Absent', color: COLORS.red, bg: COLORS.redSoft };
  return { label: clean(value, 'Not Marked'), color: COLORS.muted, bg: '#F2F4F7' };
};

export default function HRAttendanceCategoryScreen({ navigation, route }) {
  const category = CATEGORY_META[route?.params?.category] ? route.params.category : 'all';
  const meta = CATEGORY_META[category];
  const [employees, setEmployees] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [editEmployee, setEditEmployee] = useState(null);
  const [editStatus, setEditStatus] = useState('Late');
  const [checkIn, setCheckIn] = useState('09:45 AM');
  const [checkOut, setCheckOut] = useState('06:30 PM');
  const [remarks, setRemarks] = useState('Corrected by HR after attendance verification');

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
    if (!leaveResult?.ok) messages.push(leaveResult?.message || 'Unable to load leave records.');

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
      const run = async () => {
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
        if (!leaveResult?.ok) messages.push(leaveResult?.message || 'Unable to load leave records.');

        setEmployees(rowsFromResult(employeeResult));
        setAttendance(rowsFromResult(attendanceResult));
        setLeaves(rowsFromResult(leaveResult));
        setError(messages.join(' '));
        setLoading(false);
      };
      run();
      return () => { active = false; };
    }, [])
  );

  const snapshot = useMemo(() => buildHrmsSnapshot({
    employees,
    attendance,
    leaves,
    dateKey: localDateKey(),
  }), [attendance, employees, leaves]);

  const sourceRows = category === 'manual'
    ? snapshot.absent
    : (snapshot[category] || []);

  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return sourceRows;
    return sourceRows.filter(item => [
      item.employeeName,
      item.name,
      item.employeeId,
      item.staffId,
      item.role,
      item.employeeRole,
      item.department,
      item.leaveType,
      item.status,
    ].some(value => String(value || '').toLowerCase().includes(query)));
  }, [search, sourceRows]);

  const openEditor = employee => {
    setEditEmployee(employee);
    setEditStatus('Late');
    setCheckIn(employee?.checkIn && employee.checkIn !== '--' ? employee.checkIn : '09:45 AM');
    setCheckOut(employee?.checkOut && employee.checkOut !== '--' ? employee.checkOut : '06:30 PM');
    setRemarks('Corrected by HR after attendance verification');
  };

  const saveAttendance = async () => {
    if (!editEmployee || saving) return;
    setSaving(true);
    const noTimes = editStatus === 'Absent' || editStatus === 'On Leave';
    const result = await attendanceApi.markManualAttendance({
      employeeUserId: editEmployee.employeeUserId || editEmployee.userId || editEmployee.id,
      employeeId: editEmployee.employeeId || editEmployee.staffId,
      date: localDateKey(),
      status: editStatus,
      checkIn: noTimes ? '--' : checkIn,
      checkOut: noTimes ? '--' : checkOut,
      remarks: remarks.trim() || 'Attendance corrected by HR',
    });
    setSaving(false);

    if (!result?.ok) {
      Alert.alert('Attendance not updated', result?.message || 'Please try again.');
      return;
    }

    setEditEmployee(null);
    Alert.alert(
      'Attendance Updated',
      `${clean(editEmployee.employeeName || editEmployee.name, 'Employee')} is now marked ${editStatus}. The change is reflected in today’s cards and monthly history.`
    );
    await loadData(true);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.page}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <TouchableOpacity style={styles.headerButton} onPress={() => navigation?.goBack?.()}>
              <Ionicons name="chevron-back" size={22} color={COLORS.navy} />
            </TouchableOpacity>
            <Image source={LOGO} style={styles.logo} resizeMode="contain" />
            <TouchableOpacity style={styles.headerButton} onPress={() => loadData(true)} disabled={refreshing}>
              {refreshing ? <ActivityIndicator size="small" color={COLORS.teal} /> : <Ionicons name="refresh-outline" size={21} color={COLORS.teal} />}
            </TouchableOpacity>
          </View>

          <Text style={styles.title}>{meta.title}</Text>
          <Text style={styles.subtitle}>{meta.subtitle}</Text>

          <View style={[styles.summaryCard, { borderColor: meta.background }]}>
            <View style={[styles.summaryIcon, { backgroundColor: meta.background }]}>
              <Ionicons name={meta.icon} size={27} color={meta.color} />
            </View>
            <View style={styles.summaryText}>
              <Text style={styles.summaryDate}>{formatLongDate()}</Text>
              <Text style={styles.summaryCaption}>Live backend attendance and leave records</Text>
            </View>
            {loading ? <ActivityIndicator size="small" color={meta.color} /> : <Text style={[styles.summaryCount, { color: meta.color }]}>{sourceRows.length}</Text>}
          </View>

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
              <TouchableOpacity onPress={() => setSearch('')}>
                <Ionicons name="close-circle" size={20} color={COLORS.muted} />
              </TouchableOpacity>
            ) : null}
          </View>

          {category === 'manual' ? (
            <View style={styles.manualInfo}>
              <Ionicons name="information-circle-outline" size={21} color={COLORS.teal} />
              <Text style={styles.manualInfoText}>Only absent employees appear here. After HR changes an employee to Late or Present, the employee immediately moves to the matching card and is saved in monthly history.</Text>
            </View>
          ) : null}

          {error ? (
            <View style={styles.errorCard}>
              <Ionicons name="alert-circle-outline" size={21} color={COLORS.red} />
              <Text style={styles.errorText}>{error}</Text>
              <TouchableOpacity onPress={() => loadData(true)}><Text style={styles.retryText}>Retry</Text></TouchableOpacity>
            </View>
          ) : null}

          <View style={styles.listHeader}>
            <Text style={styles.listTitle}>EMPLOYEE DETAILS</Text>
            <Text style={styles.resultText}>{rows.length} result{rows.length === 1 ? '' : 's'}</Text>
          </View>

          {loading ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator size="large" color={meta.color} />
              <Text style={styles.loadingText}>Loading attendance records...</Text>
            </View>
          ) : rows.length ? rows.map(item => {
            const name = clean(item.employeeName || item.requesterName || item.name, 'Employee');
            const itemStatus = category === 'approvedLeaves' ? { label: 'Approved', color: COLORS.purple, bg: COLORS.purpleSoft } : statusMeta(item.status);
            return (
              <View key={String(item.leaveId || item.attendanceId || item.employeeUserId || item.employeeId || item.id)} style={styles.employeeCard}>
                <View style={styles.employeeTop}>
                  <View style={[styles.avatar, { backgroundColor: itemStatus.bg }]}>
                    <Text style={[styles.avatarText, { color: itemStatus.color }]}>{initials(name)}</Text>
                  </View>
                  <View style={styles.employeeIdentity}>
                    <Text style={styles.employeeName}>{name}</Text>
                    <Text style={styles.employeeId}>{clean(item.employeeId || item.staffId, 'Employee ID unavailable')}</Text>
                  </View>
                  <View style={[styles.statusPill, { backgroundColor: itemStatus.bg }]}>
                    <Text style={[styles.statusText, { color: itemStatus.color }]}>{itemStatus.label}</Text>
                  </View>
                </View>

                <View style={styles.metaRow}>
                  <View style={styles.metaItem}><Ionicons name="briefcase-outline" size={15} color={COLORS.muted} /><Text style={styles.metaText}>{humanizeRole(item.role || item.employeeRole)}</Text></View>
                  <View style={styles.metaItem}><Ionicons name="business-outline" size={15} color={COLORS.muted} /><Text style={styles.metaText}>{clean(item.department, 'General')}</Text></View>
                </View>

                {category === 'approvedLeaves' ? (
                  <View style={styles.leaveBox}>
                    <Text style={styles.leaveType}>{clean(item.leaveType || item.type, 'Approved Leave')}</Text>
                    <Text style={styles.leaveText}>{clean(item.fromDate || item.startDate)} to {clean(item.toDate || item.endDate)}</Text>
                    {item.reason ? <Text style={styles.leaveReason}>{item.reason}</Text> : null}
                    {item.approvedBy ? <Text style={styles.leaveReason}>Approved by: {item.approvedBy}</Text> : null}
                  </View>
                ) : (
                  <View style={styles.timeRow}>
                    <View style={styles.timeBox}><Text style={styles.timeLabel}>CHECK-IN</Text><Text style={styles.timeValue}>{clean(item.checkIn || item.inTime)}</Text></View>
                    <View style={styles.timeDivider} />
                    <View style={styles.timeBox}><Text style={styles.timeLabel}>CHECK-OUT</Text><Text style={styles.timeValue}>{clean(item.checkOut || item.outTime)}</Text></View>
                  </View>
                )}

                {item.remarks ? <Text style={styles.remarks}>{item.remarks}</Text> : null}

                {category === 'manual' ? (
                  <TouchableOpacity style={styles.editButton} activeOpacity={0.85} onPress={() => openEditor(item)}>
                    <Ionicons name="create-outline" size={18} color={COLORS.white} />
                    <Text style={styles.editButtonText}>Edit Attendance</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            );
          }) : (
            <View style={styles.emptyCard}>
              <View style={[styles.emptyIcon, { backgroundColor: meta.background }]}><Ionicons name={meta.icon} size={34} color={meta.color} /></View>
              <Text style={styles.emptyTitle}>No records found</Text>
              <Text style={styles.emptyText}>{search ? 'No employees match your search.' : meta.empty}</Text>
            </View>
          )}

          <View style={{ height: 94 }} />
        </ScrollView>

        <HRBottomNavigation navigation={navigation} active="Attendance" />

        <Modal visible={Boolean(editEmployee)} transparent animationType="slide" onRequestClose={() => setEditEmployee(null)}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalTitle}>Edit Attendance</Text>
                  <Text style={styles.modalSubtitle}>{clean(editEmployee?.employeeName || editEmployee?.name, 'Employee')} • {localDateKey()}</Text>
                </View>
                <TouchableOpacity style={styles.modalClose} onPress={() => setEditEmployee(null)}><Ionicons name="close" size={21} color={COLORS.navy} /></TouchableOpacity>
              </View>

              <Text style={styles.inputLabel}>Final Status</Text>
              <View style={styles.statusOptions}>
                {['Present', 'Late', 'Absent', 'On Leave'].map(value => (
                  <TouchableOpacity key={value} style={[styles.statusOption, editStatus === value && styles.statusOptionActive]} onPress={() => {
                    setEditStatus(value);
                    if (value === 'Late' && (!checkIn || checkIn === '--')) setCheckIn('09:45 AM');
                    if (value === 'Present' && (!checkIn || checkIn === '--')) setCheckIn('09:30 AM');
                  }}>
                    <Text style={[styles.statusOptionText, editStatus === value && styles.statusOptionTextActive]}>{value}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {editStatus !== 'Absent' && editStatus !== 'On Leave' ? (
                <View style={styles.inputRow}>
                  <View style={styles.inputHalf}><Text style={styles.inputLabel}>Check-in</Text><TextInput value={checkIn} onChangeText={setCheckIn} style={styles.input} placeholder="09:45 AM" /></View>
                  <View style={styles.inputHalf}><Text style={styles.inputLabel}>Check-out</Text><TextInput value={checkOut} onChangeText={setCheckOut} style={styles.input} placeholder="06:30 PM" /></View>
                </View>
              ) : null}

              <Text style={styles.inputLabel}>HR Remarks</Text>
              <TextInput value={remarks} onChangeText={setRemarks} style={[styles.input, styles.remarksInput]} multiline placeholder="Reason for attendance correction" />

              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.cancelButton} onPress={() => setEditEmployee(null)}><Text style={styles.cancelText}>Cancel</Text></TouchableOpacity>
                <TouchableOpacity style={styles.saveButton} onPress={saveAttendance} disabled={saving}>
                  {saving ? <ActivityIndicator size="small" color={COLORS.white} /> : <Text style={styles.saveText}>Save to MySQL</Text>}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  page: { flex: 1, backgroundColor: COLORS.bg },
  content: { paddingHorizontal: 15, paddingTop: Platform.OS === 'android' ? 10 : 5 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  headerButton: { width: 40, height: 40, borderRadius: 14, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line, alignItems: 'center', justifyContent: 'center', ...SHADOW },
  logo: { flex: 1, height: 42, marginHorizontal: 10 },
  title: { color: COLORS.navy, fontSize: 21, fontWeight: '900' },
  subtitle: { color: COLORS.text, fontSize: 12, lineHeight: 18, marginTop: 4 },
  summaryCard: { flexDirection: 'row', alignItems: 'center', padding: 14, marginTop: 15, borderRadius: 18, backgroundColor: COLORS.white, borderWidth: 1.5, ...SHADOW },
  summaryIcon: { width: 52, height: 52, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  summaryText: { flex: 1, marginLeft: 12 },
  summaryDate: { color: COLORS.navy, fontSize: 14, fontWeight: '900' },
  summaryCaption: { color: COLORS.muted, fontSize: 10.5, marginTop: 3 },
  summaryCount: { fontSize: 34, fontWeight: '900' },
  searchBox: { height: 48, flexDirection: 'row', alignItems: 'center', marginTop: 14, paddingHorizontal: 13, borderRadius: 15, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line },
  searchInput: { flex: 1, marginLeft: 8, color: COLORS.navy, fontSize: 13, outlineStyle: 'none' },
  manualInfo: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, padding: 12, marginTop: 12, borderRadius: 14, backgroundColor: COLORS.tealSoft },
  manualInfoText: { flex: 1, color: COLORS.text, fontSize: 11, lineHeight: 17 },
  errorCard: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, marginTop: 12, borderRadius: 14, backgroundColor: COLORS.redSoft },
  errorText: { flex: 1, color: COLORS.text, fontSize: 11 },
  retryText: { color: COLORS.red, fontWeight: '900' },
  listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 20, marginBottom: 10 },
  listTitle: { color: COLORS.navy, fontSize: 12, fontWeight: '900', letterSpacing: .8 },
  resultText: { color: COLORS.teal, fontSize: 11, fontWeight: '900' },
  loadingCard: { alignItems: 'center', padding: 35, borderRadius: 18, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line },
  loadingText: { color: COLORS.text, marginTop: 10, fontWeight: '700' },
  employeeCard: { padding: 15, marginBottom: 11, borderRadius: 18, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line, ...SHADOW },
  employeeTop: { flexDirection: 'row', alignItems: 'center' },
  avatar: { width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 15, fontWeight: '900' },
  employeeIdentity: { flex: 1, marginLeft: 11 },
  employeeName: { color: COLORS.navy, fontSize: 15, fontWeight: '900' },
  employeeId: { color: COLORS.muted, fontSize: 11, marginTop: 3 },
  statusPill: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: 999 },
  statusText: { fontSize: 10, fontWeight: '900' },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingVertical: 12, marginTop: 11, borderTopWidth: 1, borderBottomWidth: 1, borderColor: COLORS.line },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5, minWidth: '45%', flex: 1 },
  metaText: { color: COLORS.text, fontSize: 11, fontWeight: '700', flexShrink: 1 },
  timeRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
  timeBox: { flex: 1 },
  timeDivider: { width: 1, height: 36, marginHorizontal: 14, backgroundColor: COLORS.line },
  timeLabel: { color: COLORS.muted, fontSize: 9, fontWeight: '900', letterSpacing: .8 },
  timeValue: { color: COLORS.navy, fontSize: 14, fontWeight: '900', marginTop: 4 },
  leaveBox: { padding: 11, marginTop: 12, borderRadius: 12, backgroundColor: COLORS.purpleSoft },
  leaveType: { color: COLORS.purple, fontSize: 12, fontWeight: '900' },
  leaveText: { color: COLORS.text, fontSize: 10.5, marginTop: 3 },
  leaveReason: { color: COLORS.text, fontSize: 10.5, lineHeight: 15, marginTop: 5 },
  remarks: { color: COLORS.text, fontSize: 10, lineHeight: 15, marginTop: 10, fontStyle: 'italic' },
  editButton: { height: 42, marginTop: 13, borderRadius: 12, backgroundColor: COLORS.teal, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  editButtonText: { color: COLORS.white, fontSize: 12, fontWeight: '900' },
  emptyCard: { alignItems: 'center', padding: 34, borderRadius: 18, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line },
  emptyIcon: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { color: COLORS.navy, fontSize: 15, fontWeight: '900', marginTop: 10 },
  emptyText: { color: COLORS.text, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 5 },
  modalOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(5, 20, 40, 0.48)' },
  modalCard: { backgroundColor: COLORS.white, borderTopLeftRadius: 25, borderTopRightRadius: 25, padding: 18, paddingBottom: Platform.OS === 'ios' ? 30 : 20 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  modalTitle: { color: COLORS.navy, fontSize: 19, fontWeight: '900' },
  modalSubtitle: { color: COLORS.muted, fontSize: 11, marginTop: 3 },
  modalClose: { width: 38, height: 38, borderRadius: 13, backgroundColor: '#F2F4F7', alignItems: 'center', justifyContent: 'center' },
  inputLabel: { color: COLORS.navy, fontSize: 11, fontWeight: '900', marginBottom: 7, marginTop: 8 },
  statusOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statusOption: { paddingHorizontal: 13, paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.white },
  statusOptionActive: { backgroundColor: COLORS.teal, borderColor: COLORS.teal },
  statusOptionText: { color: COLORS.navy, fontSize: 11, fontWeight: '800' },
  statusOptionTextActive: { color: COLORS.white },
  inputRow: { flexDirection: 'row', gap: 10 },
  inputHalf: { flex: 1 },
  input: { minHeight: 44, borderWidth: 1, borderColor: COLORS.line, borderRadius: 12, paddingHorizontal: 12, color: COLORS.navy, fontSize: 12, backgroundColor: '#FCFEFF', outlineStyle: 'none' },
  remarksInput: { minHeight: 80, paddingTop: 11, textAlignVertical: 'top' },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 18 },
  cancelButton: { flex: 1, height: 46, borderRadius: 13, borderWidth: 1, borderColor: COLORS.line, alignItems: 'center', justifyContent: 'center' },
  cancelText: { color: COLORS.navy, fontSize: 12, fontWeight: '900' },
  saveButton: { flex: 1.4, height: 46, borderRadius: 13, backgroundColor: COLORS.teal, alignItems: 'center', justifyContent: 'center' },
  saveText: { color: COLORS.white, fontSize: 12, fontWeight: '900' },
});
