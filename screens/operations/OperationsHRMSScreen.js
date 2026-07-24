import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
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
  localDateKey,
  rowsFromResult,
} from '../../utils/hrmsData';

const CARD_META = {
  all: {
    label: 'Total Employees',
    description: 'Active employees across all departments',
    icon: 'people-outline',
    color: COLORS.blue,
    background: COLORS.blueSoft,
  },
  present: {
    label: 'Present Today',
    description: 'Employees checked in on time',
    icon: 'checkmark-circle-outline',
    color: COLORS.green,
    background: COLORS.greenSoft,
  },
  absent: {
    label: 'Absent Today',
    description: 'Employees absent after check-in closes',
    icon: 'close-circle-outline',
    color: COLORS.red,
    background: COLORS.redSoft,
  },
  late: {
    label: 'Late Today',
    description: 'Employees checked in after 09:30 AM',
    icon: 'time-outline',
    color: COLORS.orange,
    background: COLORS.orangeSoft,
  },
  approvedLeaves: {
    label: 'Approved Leaves',
    description: 'Employees on approved leave today',
    icon: 'calendar-outline',
    color: COLORS.purple,
    background: COLORS.purpleSoft,
  },
};

export default function OperationsHRMSScreen({ navigation }) {
  const [employees, setEmployees] = useState([]);
  const [todayAttendance, setTodayAttendance] = useState([]);
  const [approvedLeaves, setApprovedLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);

  const loadSummary = useCallback(async (manualRefresh = false) => {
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
    if (!leaveResult?.ok) messages.push(leaveResult?.message || 'Unable to load approved leaves.');

    setEmployees(rowsFromResult(employeeResult));
    setTodayAttendance(rowsFromResult(attendanceResult));
    setApprovedLeaves(rowsFromResult(leaveResult));
    setError(messages.join(' '));
    setLastUpdated(new Date());
    setLoading(false);
    setRefreshing(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      const load = async () => {
        setLoading(true);
        setError('');
        const [employeeResult, attendanceResult, leaveResult] = await Promise.all([
          listOperationHeadEmployees(),
          attendanceApi.listTodayAttendance(),
          leavesApi.listHrLeaves(),
        ]);
        if (!active) return;

        const messages = [];
        if (!employeeResult?.ok) messages.push(employeeResult?.message || 'Unable to load employees.');
        if (!attendanceResult?.ok) messages.push(attendanceResult?.message || 'Unable to load attendance.');
        if (!leaveResult?.ok) messages.push(leaveResult?.message || 'Unable to load approved leaves.');

        setEmployees(rowsFromResult(employeeResult));
        setTodayAttendance(rowsFromResult(attendanceResult));
        setApprovedLeaves(rowsFromResult(leaveResult));
        setError(messages.join(' '));
        setLastUpdated(new Date());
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
    attendance: todayAttendance,
    leaves: approvedLeaves,
    dateKey: localDateKey(),
  }), [approvedLeaves, employees, todayAttendance]);

  const openCategory = useCallback(category => {
    const meta = CARD_META[category];
    navigation?.navigate?.('OperationsHRMSDetails', {
      category,
      title: meta.label,
      dateKey: snapshot.dateKey,
    });
  }, [navigation, snapshot.dateKey]);

  const statusCards = ['present', 'absent', 'late', 'approvedLeaves'];

  return (
    <OperationsShell navigation={navigation} active="Systems">
      <View style={styles.titleRow}>
        <View style={styles.titleFlex}>
          <PageTitle
            title="HRMS Overview"
            subtitle="Live employee attendance and approved leave status."
          />
        </View>
        <TouchableOpacity
          activeOpacity={0.82}
          style={styles.refreshButton}
          onPress={() => loadSummary(true)}
          disabled={refreshing}
        >
          {refreshing ? (
            <ActivityIndicator size="small" color={COLORS.teal} />
          ) : (
            <Ionicons name="refresh-outline" size={21} color={COLORS.teal} />
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.dateCard}>
        <View style={styles.dateIconWrap}>
          <Ionicons name="calendar-clear-outline" size={22} color={COLORS.teal} />
        </View>
        <View style={styles.dateTextWrap}>
          <Text style={styles.dateLabel}>Today</Text>
          <Text style={styles.dateValue}>{formatLongDate()}</Text>
        </View>
        <View style={styles.livePill}>
          <View style={styles.liveDot} />
          <Text style={styles.liveText}>LIVE</Text>
        </View>
      </View>

      {error ? (
        <View style={styles.errorCard}>
          <Ionicons name="alert-circle-outline" size={22} color={COLORS.red} />
          <View style={styles.errorTextWrap}>
            <Text style={styles.errorTitle}>Some HRMS data could not be loaded</Text>
            <Text style={styles.errorText}>{error}</Text>
          </View>
          <TouchableOpacity activeOpacity={0.8} onPress={() => loadSummary(true)} style={styles.retryButton}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <Text style={styles.sectionLabel}>WORKFORCE SUMMARY</Text>

      <TouchableOpacity
        activeOpacity={0.86}
        style={styles.totalCard}
        onPress={() => openCategory('all')}
      >
        <View style={[styles.heroIcon, { backgroundColor: CARD_META.all.background }]}>
          <Ionicons name={CARD_META.all.icon} size={29} color={CARD_META.all.color} />
        </View>
        <View style={styles.totalTextWrap}>
          <Text style={styles.totalLabel}>{CARD_META.all.label}</Text>
          <Text style={styles.totalDescription}>{CARD_META.all.description}</Text>
          <Text style={styles.tapHint}>Tap to view employee directory</Text>
        </View>
        {loading ? (
          <ActivityIndicator size="small" color={CARD_META.all.color} />
        ) : (
          <View style={styles.totalCountWrap}>
            <Text style={styles.totalCount}>{snapshot.counts.all}</Text>
            <Ionicons name="chevron-forward" size={20} color={COLORS.muted} />
          </View>
        )}
      </TouchableOpacity>

      <View style={styles.metricGrid}>
        {statusCards.map(category => {
          const meta = CARD_META[category];
          return (
            <TouchableOpacity
              key={category}
              activeOpacity={0.86}
              style={styles.metricCard}
              onPress={() => openCategory(category)}
            >
              <View style={styles.metricTopRow}>
                <View style={[styles.metricIcon, { backgroundColor: meta.background }]}>
                  <Ionicons name={meta.icon} size={23} color={meta.color} />
                </View>
                <Ionicons name="chevron-forward" size={18} color={COLORS.muted} />
              </View>
              {loading ? (
                <ActivityIndicator size="small" color={meta.color} style={styles.metricLoader} />
              ) : (
                <Text style={[styles.metricValue, { color: meta.color }]}>{snapshot.counts[category]}</Text>
              )}
              <Text style={styles.metricLabel}>{meta.label}</Text>
              <Text style={styles.metricDescription} numberOfLines={2}>{meta.description}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.infoCard}>
        <Ionicons name="information-circle-outline" size={22} color={COLORS.blue} />
        <Text style={styles.infoText}>
          Tap any card to see the employees included in that count, with check-in, check-out, department, role, and leave details.
        </Text>
      </View>

      <Text style={styles.historySectionLabel}>ATTENDANCE HISTORY</Text>
      <TouchableOpacity
        activeOpacity={0.86}
        style={styles.historyCard}
        onPress={() => navigation?.navigate?.('OperationsHRMSMonthly')}
      >
        <View style={styles.historyIcon}>
          <Ionicons name="calendar-number-outline" size={27} color={COLORS.teal} />
        </View>
        <View style={styles.historyTextWrap}>
          <Text style={styles.historyTitle}>Monthly Attendance History</Text>
          <Text style={styles.historyText}>View saved daily attendance, monthly totals, check-in times, absences, late entries, and approved leaves.</Text>
          <Text style={styles.historyHint}>Open additional feature</Text>
        </View>
        <Ionicons name="chevron-forward" size={21} color={COLORS.muted} />
      </TouchableOpacity>

      {lastUpdated ? (
        <Text style={styles.updatedText}>
          Last updated {lastUpdated.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
        </Text>
      ) : null}
    </OperationsShell>
  );
}

const styles = StyleSheet.create({
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  titleFlex: {
    flex: 1,
  },
  refreshButton: {
    width: 44,
    height: 44,
    marginTop: 16,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E8F8F6',
    borderWidth: 1,
    borderColor: '#CBEDEA',
  },
  dateCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    marginTop: -4,
    marginBottom: 20,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    ...SHADOW,
  },
  dateIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#E8F8F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateTextWrap: {
    flex: 1,
    marginLeft: 12,
  },
  dateLabel: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  dateValue: {
    color: COLORS.navy,
    fontSize: 14,
    fontWeight: '800',
    marginTop: 3,
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.greenSoft,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.green,
  },
  liveText: {
    color: COLORS.green,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.7,
  },
  sectionLabel: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.1,
    marginBottom: 10,
  },
  totalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 17,
    borderRadius: 20,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    ...SHADOW,
  },
  heroIcon: {
    width: 58,
    height: 58,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  totalTextWrap: {
    flex: 1,
    marginLeft: 14,
  },
  totalLabel: {
    color: COLORS.navy,
    fontSize: 17,
    fontWeight: '900',
  },
  totalDescription: {
    color: COLORS.text,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 3,
  },
  tapHint: {
    color: COLORS.teal,
    fontSize: 11,
    fontWeight: '800',
    marginTop: 7,
  },
  totalCountWrap: {
    alignItems: 'center',
    marginLeft: 10,
  },
  totalCount: {
    color: COLORS.navy,
    fontSize: 34,
    lineHeight: 39,
    fontWeight: '900',
  },
  metricGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  metricCard: {
    width: '48.4%',
    minHeight: 172,
    padding: 15,
    marginBottom: 12,
    borderRadius: 18,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    ...SHADOW,
  },
  metricTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metricIcon: {
    width: 43,
    height: 43,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricValue: {
    fontSize: 29,
    lineHeight: 34,
    fontWeight: '900',
    marginTop: 12,
  },
  metricLoader: {
    alignSelf: 'flex-start',
    marginTop: 19,
    marginBottom: 8,
  },
  metricLabel: {
    color: COLORS.navy,
    fontSize: 14,
    fontWeight: '900',
    marginTop: 1,
  },
  metricDescription: {
    color: COLORS.text,
    fontSize: 11,
    lineHeight: 15,
    marginTop: 5,
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 14,
    marginTop: 4,
    borderRadius: 15,
    backgroundColor: COLORS.blueSoft,
    borderWidth: 1,
    borderColor: '#CFE3F4',
  },
  infoText: {
    flex: 1,
    color: COLORS.navy,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '600',
  },
  historySectionLabel: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.1,
    marginTop: 22,
    marginBottom: 10,
  },
  historyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 19,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: '#CBEDEA',
    ...SHADOW,
  },
  historyIcon: {
    width: 54,
    height: 54,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E8F8F6',
  },
  historyTextWrap: {
    flex: 1,
    marginLeft: 13,
  },
  historyTitle: {
    color: COLORS.navy,
    fontSize: 15,
    fontWeight: '900',
  },
  historyText: {
    color: COLORS.text,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 4,
  },
  historyHint: {
    color: COLORS.teal,
    fontSize: 10,
    fontWeight: '900',
    marginTop: 7,
  },
  updatedText: {
    color: COLORS.muted,
    fontSize: 11,
    textAlign: 'center',
    marginTop: 14,
  },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 14,
    marginBottom: 16,
    borderRadius: 14,
    backgroundColor: COLORS.redSoft,
    borderWidth: 1,
    borderColor: '#F3C6CB',
  },
  errorTextWrap: {
    flex: 1,
  },
  errorTitle: {
    color: COLORS.red,
    fontSize: 13,
    fontWeight: '900',
  },
  errorText: {
    color: COLORS.text,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 3,
  },
  retryButton: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: COLORS.white,
  },
  retryText: {
    color: COLORS.red,
    fontSize: 11,
    fontWeight: '900',
  },
});
