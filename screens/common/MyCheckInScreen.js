import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Alert,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import AccountingFinanceBottomNavigation from '../../navigation/AccountingFinanceBottomNavigation';

import * as attendanceApi from '../../api/attendanceApi';
import {
  EMPLOYEE_PROFILE_KEYS,
  getDisplayName,
  getRoleLabel,
  normalizeProfile,
  readStoredAuthProfile,
} from '../../utils/authProfile';

const COLORS = {
  navy: '#082B5F',
  text: '#172B4D',
  muted: '#6B7890',
  green: '#00A86B',
  blue: '#0B7BEF',
  orange: '#F59E0B',
  red: '#EF4444',
  bg: '#F7FAFC',
  white: '#FFFFFF',
  line: '#E5EAF2',
  softGreen: '#E8F8F0',
  softBlue: '#EAF4FF',
  softOrange: '#FFF4DE',
  softRed: '#FFECEE',
};

function todayKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}


function normalizeAttendance(row = {}) {
  return {
    ...row,
    id: row.id || row.attendanceId || `${row.employeeUserId || 'me'}-${row.dateKey || row.date || todayKey()}`,
    dateKey: String(row.dateKey || row.date || row.attendanceDate || '').slice(0, 10),
    status: row.status || 'Not Marked',
    checkIn: row.checkIn || row.inTime || '--',
    checkOut: row.checkOut || row.outTime || '--',
  };
}

function isManagingDirector(profile) {
  const safeProfile = profile || {};
  const text = String(safeProfile.role || safeProfile.designation || safeProfile.title || '').toUpperCase();
  return text.includes('MANAGING_DIRECTOR') || text.includes('MANAGING DIRECTOR') || text === 'MD';
}

function getStatusTone(status = '') {
  const text = String(status).toLowerCase();
  if (text.includes('present')) return ['Present', COLORS.green, COLORS.softGreen, 'checkmark-circle-outline'];
  if (text.includes('late')) return ['Late', COLORS.orange, COLORS.softOrange, 'time-outline'];
  if (text.includes('absent')) return ['Absent', COLORS.red, COLORS.softRed, 'close-circle-outline'];
  if (text.includes('closed')) return ['Check-in Closed', COLORS.red, COLORS.softRed, 'lock-closed-outline'];
  return ['Not Marked', COLORS.blue, COLORS.softBlue, 'radio-button-off-outline'];
}

export default function MyCheckInScreen({ navigation, route }) {
  const routeProfile = route?.params?.user || route?.params?.profile || null;
  const [profile, setProfile] = useState(() => normalizeProfile(routeProfile || {}));
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const storedProfile = await readStoredAuthProfile(EMPLOYEE_PROFILE_KEYS);
    setProfile(normalizeProfile(storedProfile || routeProfile || {}));

    const result = await attendanceApi.listMyAttendance().catch(error => ({ ok: false, message: error?.message }));
    if (result?.ok) {
      setRecords(Array.isArray(result.data) ? result.data.map(normalizeAttendance) : []);
    }
    setLoading(false);
  }, [routeProfile]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const todayRecord = useMemo(() => {
    const today = todayKey();
    return records.find(item => String(item.dateKey || '').slice(0, 10) === today) || null;
  }, [records]);

  const safeProfile = profile || {};
  const [statusLabel, statusColor, statusBg, statusIcon] = getStatusTone(todayRecord?.status);
  const alreadyCheckedIn = !!todayRecord?.checkIn && todayRecord.checkIn !== '--';
  // The backend is the single source of truth for the 09:30/09:45 attendance window.
  const canCheckIn = !isManagingDirector(profile) && !alreadyCheckedIn && !saving;
  const canCheckOut = !isManagingDirector(profile) && alreadyCheckedIn && (!todayRecord?.checkOut || todayRecord.checkOut === '--') && !saving;
  const employeeName = getDisplayName(safeProfile, 'Employee');
  const employeeRole = getRoleLabel(safeProfile.role || safeProfile.designation, 'Employee');
  const financePortal = route?.params?.portal === 'finance' || /ACCOUNT|FINANCE/i.test(String(safeProfile.role || safeProfile.designation || ''));

  const showMessage = (title, message) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}\n${message || ''}`.trim());
      return;
    }
    Alert.alert(title, message);
  };

  const doCheckIn = async () => {
    if (!canCheckIn) return;
    setSaving(true);
    const result = await attendanceApi.selfCheckIn().catch(error => ({ ok: false, message: error?.message }));
    setSaving(false);
    if (!result?.ok) {
      showMessage('Check-in not saved', result?.message || result?.error || 'Please contact HR.');
      await load();
      return;
    }
    showMessage('Check-in saved', 'Your attendance is saved and now visible to HR.');
    await load();
  };

  const doCheckOut = async () => {
    if (!canCheckOut) return;
    setSaving(true);
    const result = await attendanceApi.selfCheckOut().catch(error => ({ ok: false, message: error?.message }));
    setSaving(false);
    if (!result?.ok) {
      showMessage('Check-out not saved', result?.message || result?.error || 'Please try again.');
      await load();
      return;
    }
    showMessage('Check-out saved', 'Your out time is saved and visible to HR.');
    await load();
  };

  const handleBack = () => {
    if (navigation?.canGoBack?.()) {
      navigation.goBack();
      return;
    }
    navigation?.navigate?.('Login');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={handleBack} activeOpacity={0.8}>
          <Ionicons name="arrow-back" size={20} color={COLORS.navy} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Check-In</Text>
        {financePortal ? (
          <TouchableOpacity style={styles.headerBell} activeOpacity={0.8} onPress={() => navigation?.navigate?.('Notifications')}>
            <Ionicons name="notifications-outline" size={21} color={COLORS.navy} />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 38 }} />
        )}
      </View>

      <ScrollView contentContainerStyle={[styles.body, financePortal && styles.bodyWithFinanceNav]} showsVerticalScrollIndicator={false}>
        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{employeeName.slice(0, 1).toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{employeeName}</Text>
            <Text style={styles.role}>{employeeRole}</Text>
          </View>
        </View>

        <View style={styles.ruleCard}>
          <Ionicons name="information-circle-outline" size={20} color={COLORS.blue} />
          <Text style={styles.ruleText}>
            Check-in before 09:30 AM is marked Present, 09:31 to 09:45 AM is marked Late, and after 09:45 AM the backend locks employee check-in so HR must mark it manually.
          </Text>
        </View>

        {isManagingDirector(profile) ? (
          <View style={styles.closedCard}>
            <Ionicons name="lock-closed-outline" size={24} color={COLORS.red} />
            <Text style={styles.closedTitle}>MD check-in not required</Text>
            <Text style={styles.closedText}>Attendance check-in is enabled only for employees except Managing Director.</Text>
          </View>
        ) : (
          <View style={styles.todayCard}>
            <View style={styles.todayTop}>
              <View>
                <Text style={styles.cardTitle}>Today’s Attendance</Text>
                <Text style={styles.dateText}>{todayKey()}</Text>
              </View>
              <View style={[styles.statusPill, { backgroundColor: statusBg }]}> 
                <Ionicons name={statusIcon} size={15} color={statusColor} />
                <Text style={[styles.statusText, { color: statusColor }]}>{statusLabel}</Text>
              </View>
            </View>

            {loading ? (
              <ActivityIndicator color={COLORS.green} style={{ marginVertical: 18 }} />
            ) : (
              <View style={styles.timeRow}>
                <View style={styles.timeBox}>
                  <Text style={styles.timeLabel}>Check-in</Text>
                  <Text style={styles.timeValue}>{todayRecord?.checkIn || '--'}</Text>
                </View>
                <View style={styles.timeBox}>
                  <Text style={styles.timeLabel}>Check-out</Text>
                  <Text style={styles.timeValue}>{todayRecord?.checkOut || '--'}</Text>
                </View>
              </View>
            )}

            <TouchableOpacity
              activeOpacity={canCheckIn ? 0.85 : 1}
              style={[styles.primaryBtn, !canCheckIn && styles.disabledBtn]}
              onPress={doCheckIn}
            >
              <Ionicons name="log-in-outline" size={19} color={COLORS.white} />
              <Text style={styles.primaryText}>
                {alreadyCheckedIn ? 'Already Checked In' : saving ? 'Saving...' : 'Check In Now'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={canCheckOut ? 0.85 : 1}
              style={[styles.secondaryBtn, !canCheckOut && styles.secondaryDisabled]}
              onPress={doCheckOut}
            >
              <Ionicons name="log-out-outline" size={18} color={canCheckOut ? COLORS.green : COLORS.muted} />
              <Text style={[styles.secondaryText, !canCheckOut && { color: COLORS.muted }]}>Check Out</Text>
            </TouchableOpacity>

            <Text style={styles.hrNote}>After saving, HR Attendance and Operation Head HRMS will reflect this record from the database.</Text>
          </View>
        )}

        <Text style={styles.sectionTitle}>My Recent Attendance</Text>
        <View style={styles.historyCard}>
          {records.length === 0 ? (
            <Text style={styles.emptyText}>{loading ? 'Loading attendance...' : 'No attendance history yet.'}</Text>
          ) : (
            records.slice(0, 10).map(item => {
              const [, color, bg, icon] = getStatusTone(item.status);
              return (
                <View key={item.id} style={styles.historyRow}>
                  <View style={[styles.historyIcon, { backgroundColor: bg }]}> 
                    <Ionicons name={icon} size={17} color={color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.historyDate}>{item.dateKey || '--'}</Text>
                    <Text style={styles.historyMeta}>In: {item.checkIn || '--'} • Out: {item.checkOut || '--'}</Text>
                  </View>
                  <Text style={[styles.historyStatus, { color }]}>{item.status}</Text>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
      {financePortal ? (
        <AccountingFinanceBottomNavigation navigation={navigation} active="Check In" />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    height: 58,
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'android' ? 8 : 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  backBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  headerBell: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { color: COLORS.navy, fontSize: 18, fontWeight: '900' },
  body: { padding: 16, paddingBottom: 34 },
  bodyWithFinanceNav: { paddingBottom: 112 },
  profileCard: {
    backgroundColor: COLORS.white,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: COLORS.softGreen, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  avatarText: { color: COLORS.green, fontSize: 20, fontWeight: '900' },
  name: { color: COLORS.navy, fontSize: 17, fontWeight: '900' },
  role: { marginTop: 3, color: COLORS.muted, fontSize: 12, fontWeight: '700' },
  ruleCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    backgroundColor: COLORS.softBlue,
    borderRadius: 16,
    padding: 13,
    marginBottom: 12,
  },
  ruleText: { flex: 1, color: COLORS.text, fontSize: 12, fontWeight: '700', lineHeight: 18 },
  todayCard: { backgroundColor: COLORS.white, borderRadius: 20, padding: 16, borderWidth: 1, borderColor: COLORS.line, marginBottom: 18 },
  todayTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  cardTitle: { color: COLORS.navy, fontSize: 16, fontWeight: '900' },
  dateText: { marginTop: 4, color: COLORS.muted, fontSize: 12, fontWeight: '700' },
  statusPill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 999 },
  statusText: { fontSize: 11, fontWeight: '900' },
  timeRow: { flexDirection: 'row', gap: 10, marginTop: 16, marginBottom: 14 },
  timeBox: { flex: 1, backgroundColor: '#F8FAFC', borderRadius: 14, padding: 13, borderWidth: 1, borderColor: COLORS.line },
  timeLabel: { color: COLORS.muted, fontSize: 11, fontWeight: '800' },
  timeValue: { marginTop: 6, color: COLORS.navy, fontSize: 19, fontWeight: '900' },
  primaryBtn: { minHeight: 48, borderRadius: 14, backgroundColor: COLORS.green, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  disabledBtn: { backgroundColor: '#9CA3AF' },
  primaryText: { color: COLORS.white, fontSize: 14, fontWeight: '900' },
  secondaryBtn: { minHeight: 46, borderRadius: 14, borderWidth: 1.5, borderColor: COLORS.green, marginTop: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  secondaryDisabled: { borderColor: COLORS.line, backgroundColor: '#F8FAFC' },
  secondaryText: { color: COLORS.green, fontSize: 14, fontWeight: '900' },
  hrNote: { marginTop: 12, color: COLORS.muted, fontSize: 11.5, lineHeight: 17, fontWeight: '700' },
  closedCard: { backgroundColor: COLORS.white, borderRadius: 20, padding: 20, borderWidth: 1, borderColor: COLORS.line, alignItems: 'center', marginBottom: 18 },
  closedTitle: { marginTop: 8, color: COLORS.navy, fontSize: 16, fontWeight: '900' },
  closedText: { marginTop: 6, color: COLORS.muted, fontSize: 12, textAlign: 'center', lineHeight: 18, fontWeight: '700' },
  sectionTitle: { color: COLORS.navy, fontSize: 15, fontWeight: '900', marginBottom: 8 },
  historyCard: { backgroundColor: COLORS.white, borderRadius: 18, borderWidth: 1, borderColor: COLORS.line, overflow: 'hidden' },
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 13, borderBottomWidth: 1, borderBottomColor: '#EEF2F7' },
  historyIcon: { width: 34, height: 34, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  historyDate: { color: COLORS.navy, fontSize: 13, fontWeight: '900' },
  historyMeta: { marginTop: 2, color: COLORS.muted, fontSize: 11, fontWeight: '700' },
  historyStatus: { fontSize: 11, fontWeight: '900' },
  emptyText: { color: COLORS.muted, fontSize: 13, fontWeight: '800', padding: 16, textAlign: 'center' },
});
