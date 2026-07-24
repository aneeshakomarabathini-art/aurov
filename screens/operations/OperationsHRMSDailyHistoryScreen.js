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
import { COLORS, OperationsShell, PageTitle, SHADOW } from './OperationsShared';
import { listDailyAttendanceHistory } from '../../api/attendanceApi';
import { humanizeRole, normalizedStatus } from '../../utils/hrmsData';

const FILTERS = [
  { key: 'all', label: 'All', color: COLORS.blue, background: COLORS.blueSoft },
  { key: 'present', label: 'Present', color: COLORS.green, background: COLORS.greenSoft },
  { key: 'late', label: 'Late', color: COLORS.orange, background: COLORS.orangeSoft },
  { key: 'absent', label: 'Absent', color: COLORS.red, background: COLORS.redSoft },
  { key: 'onLeave', label: 'On Leave', color: COLORS.purple, background: COLORS.purpleSoft },
];

function longDate(value) {
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  return new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }).format(date);
}

function initials(name) {
  return String(name || 'E').split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase();
}

function statusKey(value) {
  const status = normalizedStatus(value);
  if (status.includes('late')) return 'late';
  if (status.includes('present')) return 'present';
  if (status.includes('leave')) return 'onLeave';
  if (status.includes('absent') || status.includes('closed')) return 'absent';
  return 'notMarked';
}

function statusMeta(value) {
  const key = statusKey(value);
  return FILTERS.find(item => item.key === key) || { key, label: value || 'Not Marked', color: COLORS.muted, background: COLORS.track };
}

export default function OperationsHRMSDailyHistoryScreen({ navigation, route }) {
  const dateKey = route?.params?.dateKey || new Date().toISOString().slice(0, 10);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');

  const loadData = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    else setLoading(true);
    setError('');
    const result = await listDailyAttendanceHistory(dateKey);
    if (result?.ok && result?.data) setData(result.data);
    else {
      setData(null);
      setError(result?.message || 'Unable to load daily attendance history.');
    }
    setLoading(false);
    setRefreshing(false);
  }, [dateKey]);

  useFocusEffect(useCallback(() => { loadData(false); }, [loadData]));

  const rows = Array.isArray(data?.rows) ? data.rows : [];
  const counts = data?.counts || {};
  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rows.filter(row => {
      const matchStatus = filter === 'all' || statusKey(row.status) === filter;
      const matchSearch = !query || [row.employeeName, row.name, row.employeeId, row.role, row.employeeRole, row.department, row.status]
        .some(value => String(value || '').toLowerCase().includes(query));
      return matchStatus && matchSearch;
    });
  }, [filter, rows, search]);

  return (
    <OperationsShell navigation={navigation} active="Systems">
      <PageTitle title="Daily Attendance" subtitle={longDate(dateKey)} />

      <View style={styles.dateStatusCard}>
        <View style={styles.dateIcon}><Ionicons name="calendar-clear-outline" size={25} color={COLORS.teal} /></View>
        <View style={styles.dateInfo}>
          <Text style={styles.dateTitle}>{longDate(dateKey)}</Text>
          <Text style={styles.dateCaption}>{data?.weeklyOff ? 'Weekly off' : data?.dataAvailable ? 'Saved MySQL attendance record' : 'No saved attendance record'}</Text>
        </View>
        <TouchableOpacity style={styles.refreshButton} onPress={() => loadData(true)} disabled={refreshing} activeOpacity={0.8}>
          {refreshing ? <ActivityIndicator size="small" color={COLORS.teal} /> : <Ionicons name="refresh-outline" size={21} color={COLORS.teal} />}
        </TouchableOpacity>
      </View>

      {error ? (
        <View style={styles.errorCard}>
          <Ionicons name="alert-circle-outline" size={21} color={COLORS.red} />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={() => loadData(true)}><Text style={styles.retryText}>Retry</Text></TouchableOpacity>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.loadingCard}>
          <ActivityIndicator size="large" color={COLORS.teal} />
          <Text style={styles.loadingText}>Loading saved attendance...</Text>
        </View>
      ) : (
        <>
          <View style={styles.filterRow}>
            {FILTERS.map(item => {
              const active = filter === item.key;
              const count = item.key === 'all' ? counts.total : counts[item.key];
              return (
                <TouchableOpacity
                  key={item.key}
                  activeOpacity={0.82}
                  style={[styles.filterCard, active && { borderColor: item.color, backgroundColor: item.background }]}
                  onPress={() => setFilter(item.key)}
                >
                  <Text style={[styles.filterCount, { color: item.color }]}>{count || 0}</Text>
                  <Text style={[styles.filterLabel, active && { color: item.color }]}>{item.label}</Text>
                </TouchableOpacity>
              );
            })}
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
            {search ? <TouchableOpacity onPress={() => setSearch('')}><Ionicons name="close-circle" size={20} color={COLORS.muted} /></TouchableOpacity> : null}
          </View>

          <View style={styles.listHeader}>
            <Text style={styles.listTitle}>EMPLOYEE RECORDS</Text>
            <Text style={styles.resultText}>{filteredRows.length} result{filteredRows.length === 1 ? '' : 's'}</Text>
          </View>

          {data?.weeklyOff && !filteredRows.length ? (
            <View style={styles.emptyCard}>
              <Ionicons name="sunny-outline" size={37} color={COLORS.orange} />
              <Text style={styles.emptyTitle}>Weekly Off</Text>
              <Text style={styles.emptyText}>No attendance finalization is required for this day.</Text>
            </View>
          ) : filteredRows.length ? filteredRows.map(row => {
            const name = row.employeeName || row.name || 'Employee';
            const meta = statusMeta(row.status);
            return (
              <View key={String(row.attendanceId || row.id || row.employeeUserId)} style={styles.employeeCard}>
                <View style={styles.employeeTopRow}>
                  <View style={[styles.avatar, { backgroundColor: meta.background }]}><Text style={[styles.avatarText, { color: meta.color }]}>{initials(name)}</Text></View>
                  <View style={styles.employeeInfo}>
                    <Text style={styles.employeeName}>{name}</Text>
                    <Text style={styles.employeeId}>{row.employeeId || row.staffId || 'Employee ID unavailable'}</Text>
                  </View>
                  <View style={[styles.statusPill, { backgroundColor: meta.background }]}><Text style={[styles.statusText, { color: meta.color }]}>{meta.label}</Text></View>
                </View>

                <View style={styles.roleRow}>
                  <View style={styles.roleItem}><Ionicons name="briefcase-outline" size={15} color={COLORS.muted} /><Text style={styles.roleText}>{humanizeRole(row.employeeRole || row.role)}</Text></View>
                  <View style={styles.roleItem}><Ionicons name="business-outline" size={15} color={COLORS.muted} /><Text style={styles.roleText}>{row.department || 'General'}</Text></View>
                </View>

                <View style={styles.timeRow}>
                  <View style={styles.timeBox}>
                    <Text style={styles.timeLabel}>CHECK IN</Text>
                    <Text style={styles.timeValue}>{row.checkIn || row.inTime || '--'}</Text>
                  </View>
                  <View style={styles.timeDivider} />
                  <View style={styles.timeBox}>
                    <Text style={styles.timeLabel}>CHECK OUT</Text>
                    <Text style={styles.timeValue}>{row.checkOut || row.outTime || '--'}</Text>
                  </View>
                </View>

                {statusKey(row.status) === 'onLeave' && row.leaveType ? (
                  <View style={styles.leaveBox}>
                    <Ionicons name="calendar-outline" size={17} color={COLORS.purple} />
                    <View style={styles.leaveTextWrap}>
                      <Text style={styles.leaveType}>{row.leaveType}</Text>
                      <Text style={styles.leaveText}>{row.leaveFromDate} to {row.leaveToDate}{row.leaveReason ? ` • ${row.leaveReason}` : ''}</Text>
                    </View>
                  </View>
                ) : null}

                {row.remarks ? <Text style={styles.remarks}>{row.remarks}</Text> : null}
              </View>
            );
          }) : (
            <View style={styles.emptyCard}>
              <Ionicons name="folder-open-outline" size={37} color={COLORS.muted} />
              <Text style={styles.emptyTitle}>No records found</Text>
              <Text style={styles.emptyText}>{search || filter !== 'all' ? 'No employees match the selected filter.' : 'No attendance was saved for this date.'}</Text>
            </View>
          )}
        </>
      )}
    </OperationsShell>
  );
}

const styles = StyleSheet.create({
  dateStatusCard: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 18, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line, ...SHADOW },
  dateIcon: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E8F8F6' },
  dateInfo: { flex: 1, marginLeft: 12 },
  dateTitle: { color: COLORS.navy, fontSize: 14, fontWeight: '900' },
  dateCaption: { color: COLORS.text, fontSize: 11, marginTop: 3 },
  refreshButton: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E8F8F6' },
  errorCard: { flexDirection: 'row', alignItems: 'center', gap: 9, padding: 13, marginTop: 12, borderRadius: 14, backgroundColor: COLORS.redSoft },
  errorText: { flex: 1, color: COLORS.text, fontSize: 12 },
  retryText: { color: COLORS.red, fontSize: 12, fontWeight: '900' },
  loadingCard: { alignItems: 'center', padding: 36, marginTop: 16, borderRadius: 18, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line },
  loadingText: { color: COLORS.text, fontSize: 13, fontWeight: '700', marginTop: 12 },
  filterRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 },
  filterCard: { width: '19%', alignItems: 'center', paddingVertical: 11, borderRadius: 14, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line },
  filterCount: { fontSize: 18, fontWeight: '900' },
  filterLabel: { color: COLORS.text, fontSize: 9, fontWeight: '800', marginTop: 2 },
  searchBox: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 13, height: 48, marginTop: 14, borderRadius: 15, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line },
  searchInput: { flex: 1, color: COLORS.navy, fontSize: 13, marginLeft: 8, outlineStyle: 'none' },
  listHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 20, marginBottom: 10 },
  listTitle: { color: COLORS.navy, fontSize: 12, fontWeight: '900', letterSpacing: .8 },
  resultText: { color: COLORS.teal, fontSize: 11, fontWeight: '900' },
  employeeCard: { padding: 15, marginBottom: 11, borderRadius: 18, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line, ...SHADOW },
  employeeTopRow: { flexDirection: 'row', alignItems: 'center' },
  avatar: { width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 15, fontWeight: '900' },
  employeeInfo: { flex: 1, marginLeft: 11 },
  employeeName: { color: COLORS.navy, fontSize: 15, fontWeight: '900' },
  employeeId: { color: COLORS.muted, fontSize: 11, fontWeight: '700', marginTop: 3 },
  statusPill: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: 999 },
  statusText: { fontSize: 10, fontWeight: '900' },
  roleRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingVertical: 12, marginTop: 11, borderTopWidth: 1, borderBottomWidth: 1, borderColor: COLORS.line },
  roleItem: { flexDirection: 'row', alignItems: 'center', gap: 5, minWidth: '45%' },
  roleText: { color: COLORS.text, fontSize: 11, fontWeight: '700' },
  timeRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
  timeBox: { flex: 1 },
  timeDivider: { width: 1, height: 35, marginHorizontal: 14, backgroundColor: COLORS.line },
  timeLabel: { color: COLORS.muted, fontSize: 9, fontWeight: '900', letterSpacing: .8 },
  timeValue: { color: COLORS.navy, fontSize: 14, fontWeight: '900', marginTop: 4 },
  leaveBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, padding: 11, marginTop: 12, borderRadius: 12, backgroundColor: COLORS.purpleSoft },
  leaveTextWrap: { flex: 1 },
  leaveType: { color: COLORS.purple, fontSize: 12, fontWeight: '900' },
  leaveText: { color: COLORS.text, fontSize: 10, lineHeight: 15, marginTop: 2 },
  remarks: { color: COLORS.text, fontSize: 10, lineHeight: 15, marginTop: 10, fontStyle: 'italic' },
  emptyCard: { alignItems: 'center', padding: 34, borderRadius: 18, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line },
  emptyTitle: { color: COLORS.navy, fontSize: 15, fontWeight: '900', marginTop: 10 },
  emptyText: { color: COLORS.text, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 5 },
});
