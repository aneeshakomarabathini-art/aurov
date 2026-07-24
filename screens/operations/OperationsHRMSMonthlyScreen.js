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
import { COLORS, OperationsShell, PageTitle, SHADOW } from './OperationsShared';
import { listMonthlyAttendance } from '../../api/attendanceApi';

const STATUS_META = {
  present: { label: 'Present', color: COLORS.green, background: COLORS.greenSoft, icon: 'checkmark-circle-outline' },
  late: { label: 'Late', color: COLORS.orange, background: COLORS.orangeSoft, icon: 'time-outline' },
  absent: { label: 'Absent', color: COLORS.red, background: COLORS.redSoft, icon: 'close-circle-outline' },
  onLeave: { label: 'Leave', color: COLORS.purple, background: COLORS.purpleSoft, icon: 'calendar-outline' },
};

function monthStart(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function monthLabel(date) {
  return new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(date);
}

function dateLabel(value) {
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  return new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: '2-digit', month: 'short' }).format(date);
}

function resultData(result) {
  return result?.ok && result?.data && typeof result.data === 'object' ? result.data : null;
}

export default function OperationsHRMSMonthlyScreen({ navigation }) {
  const [selectedMonth, setSelectedMonth] = useState(monthStart());
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const isCurrentMonth = useMemo(() => {
    const now = new Date();
    return selectedMonth.getFullYear() === now.getFullYear() && selectedMonth.getMonth() === now.getMonth();
  }, [selectedMonth]);

  const loadMonth = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    else setLoading(true);
    setError('');
    const result = await listMonthlyAttendance(selectedMonth.getFullYear(), selectedMonth.getMonth() + 1);
    const data = resultData(result);
    if (data) setReport(data);
    else {
      setReport(null);
      setError(result?.message || 'Unable to load monthly attendance history.');
    }
    setLoading(false);
    setRefreshing(false);
  }, [selectedMonth]);

  useFocusEffect(
    useCallback(() => {
      loadMonth(false);
    }, [loadMonth])
  );

  const moveMonth = useCallback(offset => {
    setSelectedMonth(current => new Date(current.getFullYear(), current.getMonth() + offset, 1));
  }, []);

  const summary = report?.summary || {};
  const days = Array.isArray(report?.days) ? report.days : [];

  return (
    <OperationsShell navigation={navigation} active="Systems">
      <PageTitle
        title="Monthly Attendance"
        subtitle="Saved day-by-day attendance history. This is an additional HRMS feature."
      />

      <View style={styles.monthSelector}>
        <TouchableOpacity style={styles.monthArrow} activeOpacity={0.8} onPress={() => moveMonth(-1)}>
          <Ionicons name="chevron-back" size={22} color={COLORS.teal} />
        </TouchableOpacity>
        <View style={styles.monthTitleWrap}>
          <Text style={styles.monthCaption}>SELECTED MONTH</Text>
          <Text style={styles.monthTitle}>{monthLabel(selectedMonth)}</Text>
        </View>
        <TouchableOpacity
          style={[styles.monthArrow, isCurrentMonth && styles.monthArrowDisabled]}
          activeOpacity={0.8}
          disabled={isCurrentMonth}
          onPress={() => moveMonth(1)}
        >
          <Ionicons name="chevron-forward" size={22} color={isCurrentMonth ? COLORS.muted : COLORS.teal} />
        </TouchableOpacity>
      </View>

      {error ? (
        <View style={styles.errorCard}>
          <Ionicons name="alert-circle-outline" size={21} color={COLORS.red} />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={() => loadMonth(true)} activeOpacity={0.8}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.loadingCard}>
          <ActivityIndicator size="large" color={COLORS.teal} />
          <Text style={styles.loadingText}>Loading monthly attendance...</Text>
        </View>
      ) : (
        <>
          <View style={styles.heroCard}>
            <View style={styles.heroTopRow}>
              <View>
                <Text style={styles.heroLabel}>ATTENDANCE RATE</Text>
                <Text style={styles.heroValue}>{Number(summary.attendanceRate || 0).toFixed(1)}%</Text>
              </View>
              <TouchableOpacity
                style={styles.refreshButton}
                activeOpacity={0.8}
                onPress={() => loadMonth(true)}
                disabled={refreshing}
              >
                {refreshing ? <ActivityIndicator size="small" color={COLORS.teal} /> : <Ionicons name="refresh-outline" size={21} color={COLORS.teal} />}
              </TouchableOpacity>
            </View>
            <View style={styles.heroFooter}>
              <Text style={styles.heroFooterText}>{summary.daysWithRecords || 0} days saved</Text>
              <View style={styles.heroDivider} />
              <Text style={styles.heroFooterText}>{summary.workingDays || 0} working days</Text>
            </View>
          </View>

          <View style={styles.summaryGrid}>
            {Object.entries(STATUS_META).map(([key, meta]) => (
              <View key={key} style={styles.summaryCard}>
                <View style={[styles.summaryIcon, { backgroundColor: meta.background }]}>
                  <Ionicons name={meta.icon} size={21} color={meta.color} />
                </View>
                <Text style={[styles.summaryValue, { color: meta.color }]}>{summary[key] || 0}</Text>
                <Text style={styles.summaryLabel}>{meta.label}</Text>
              </View>
            ))}
          </View>

          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>DAILY HISTORY</Text>
              <Text style={styles.sectionSubtitle}>Tap a date to view employee check-in details</Text>
            </View>
            <Text style={styles.dayCount}>{days.length} days</Text>
          </View>

          {days.length ? days.map(day => {
            const counts = day.counts || {};
            const unavailable = !day.dataAvailable && !day.weeklyOff;
            return (
              <TouchableOpacity
                key={day.dateKey}
                activeOpacity={0.84}
                style={styles.dayCard}
                onPress={() => navigation?.navigate?.('OperationsHRMSDailyHistory', { dateKey: day.dateKey })}
              >
                <View style={[styles.dateBadge, day.weeklyOff && styles.weeklyOffBadge]}>
                  <Text style={[styles.dateBadgeDay, day.weeklyOff && styles.weeklyOffText]}>{String(day.dateKey).slice(-2)}</Text>
                  <Text style={[styles.dateBadgeMonth, day.weeklyOff && styles.weeklyOffText]}>{dateLabel(day.dateKey).split(' ')[0]}</Text>
                </View>
                <View style={styles.dayMain}>
                  <View style={styles.dayTitleRow}>
                    <Text style={styles.dayTitle}>{dateLabel(day.dateKey)}</Text>
                    {day.weeklyOff ? (
                      <View style={styles.offPill}><Text style={styles.offText}>Weekly Off</Text></View>
                    ) : unavailable ? (
                      <View style={styles.noDataPill}><Text style={styles.noDataText}>No saved data</Text></View>
                    ) : (
                      <View style={styles.savedPill}><View style={styles.savedDot} /><Text style={styles.savedText}>Saved</Text></View>
                    )}
                  </View>
                  {!day.weeklyOff ? (
                    <View style={styles.countRow}>
                      <Text style={[styles.countText, { color: COLORS.green }]}>P {counts.present || 0}</Text>
                      <Text style={[styles.countText, { color: COLORS.orange }]}>L {counts.late || 0}</Text>
                      <Text style={[styles.countText, { color: COLORS.red }]}>A {counts.absent || 0}</Text>
                      <Text style={[styles.countText, { color: COLORS.purple }]}>Leave {counts.onLeave || 0}</Text>
                    </View>
                  ) : (
                    <Text style={styles.weeklyOffCaption}>No attendance finalization on Sunday</Text>
                  )}
                </View>
                <Ionicons name="chevron-forward" size={20} color={COLORS.muted} />
              </TouchableOpacity>
            );
          }) : (
            <View style={styles.emptyCard}>
              <Ionicons name="calendar-outline" size={34} color={COLORS.muted} />
              <Text style={styles.emptyTitle}>No monthly records</Text>
              <Text style={styles.emptyText}>Attendance history will appear here as daily records are saved.</Text>
            </View>
          )}

          <View style={styles.infoCard}>
            <Ionicons name="server-outline" size={21} color={COLORS.blue} />
            <Text style={styles.infoText}>
              Daily check-ins, late entries, approved leaves, and finalized absences are stored in MySQL. Existing HRMS cards and today workflow remain unchanged.
            </Text>
          </View>
        </>
      )}
    </OperationsShell>
  );
}

const styles = StyleSheet.create({
  monthSelector: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 18, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line, ...SHADOW },
  monthArrow: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E8F8F6' },
  monthArrowDisabled: { backgroundColor: COLORS.track },
  monthTitleWrap: { flex: 1, alignItems: 'center' },
  monthCaption: { color: COLORS.muted, fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  monthTitle: { color: COLORS.navy, fontSize: 18, fontWeight: '900', marginTop: 3 },
  errorCard: { flexDirection: 'row', alignItems: 'center', gap: 9, padding: 13, marginTop: 14, borderRadius: 14, backgroundColor: COLORS.redSoft, borderWidth: 1, borderColor: '#F3C6CB' },
  errorText: { flex: 1, color: COLORS.text, fontSize: 12, lineHeight: 17 },
  retryText: { color: COLORS.red, fontSize: 12, fontWeight: '900' },
  loadingCard: { alignItems: 'center', padding: 36, marginTop: 16, borderRadius: 18, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line },
  loadingText: { color: COLORS.text, fontSize: 13, fontWeight: '700', marginTop: 12 },
  heroCard: { marginTop: 16, padding: 18, borderRadius: 21, backgroundColor: COLORS.navy, ...SHADOW },
  heroTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroLabel: { color: '#AFC2E8', fontSize: 10, fontWeight: '900', letterSpacing: 1.1 },
  heroValue: { color: COLORS.white, fontSize: 36, lineHeight: 42, fontWeight: '900', marginTop: 4 },
  refreshButton: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.white },
  heroFooter: { flexDirection: 'row', alignItems: 'center', marginTop: 14 },
  heroFooterText: { color: '#D7E2F7', fontSize: 12, fontWeight: '700' },
  heroDivider: { width: 1, height: 14, marginHorizontal: 12, backgroundColor: '#46608E' },
  summaryGrid: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 },
  summaryCard: { width: '23.3%', alignItems: 'center', paddingVertical: 13, borderRadius: 16, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line },
  summaryIcon: { width: 35, height: 35, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  summaryValue: { fontSize: 21, fontWeight: '900', marginTop: 7 },
  summaryLabel: { color: COLORS.text, fontSize: 10, fontWeight: '800', marginTop: 2 },
  sectionHeader: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 24, marginBottom: 10 },
  sectionTitle: { color: COLORS.navy, fontSize: 13, fontWeight: '900', letterSpacing: .8 },
  sectionSubtitle: { color: COLORS.muted, fontSize: 11, marginTop: 3 },
  dayCount: { color: COLORS.teal, fontSize: 11, fontWeight: '900' },
  dayCard: { flexDirection: 'row', alignItems: 'center', padding: 13, marginBottom: 10, borderRadius: 17, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line, ...SHADOW },
  dateBadge: { width: 50, height: 54, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E8F8F6' },
  weeklyOffBadge: { backgroundColor: COLORS.track },
  dateBadgeDay: { color: COLORS.teal, fontSize: 20, lineHeight: 22, fontWeight: '900' },
  dateBadgeMonth: { color: COLORS.teal, fontSize: 9, fontWeight: '900', textTransform: 'uppercase' },
  weeklyOffText: { color: COLORS.muted },
  dayMain: { flex: 1, marginLeft: 12 },
  dayTitleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 7 },
  dayTitle: { color: COLORS.navy, fontSize: 14, fontWeight: '900' },
  savedPill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 999, backgroundColor: COLORS.greenSoft },
  savedDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: COLORS.green },
  savedText: { color: COLORS.green, fontSize: 9, fontWeight: '900' },
  noDataPill: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 999, backgroundColor: COLORS.orangeSoft },
  noDataText: { color: COLORS.orange, fontSize: 9, fontWeight: '900' },
  offPill: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 999, backgroundColor: COLORS.track },
  offText: { color: COLORS.muted, fontSize: 9, fontWeight: '900' },
  countRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 8 },
  countText: { fontSize: 11, fontWeight: '900' },
  weeklyOffCaption: { color: COLORS.muted, fontSize: 11, marginTop: 7 },
  emptyCard: { alignItems: 'center', padding: 32, borderRadius: 18, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line },
  emptyTitle: { color: COLORS.navy, fontSize: 15, fontWeight: '900', marginTop: 10 },
  emptyText: { color: COLORS.text, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 5 },
  infoCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 14, marginTop: 8, borderRadius: 15, backgroundColor: COLORS.blueSoft, borderWidth: 1, borderColor: '#CFE3F4' },
  infoText: { flex: 1, color: COLORS.navy, fontSize: 12, lineHeight: 18, fontWeight: '600' },
});
