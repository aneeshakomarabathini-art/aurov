import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import HRBottomNavigation from '../../navigation/HRBottomNavigation';
import * as attendanceApi from '../../api/attendanceApi';

const LOGO = require('../../assets/images/homelogo.png');
const COLORS = {
  bg: '#F7FBFC', white: '#FFFFFF', navy: '#082B5F', teal: '#008B8B', tealSoft: '#E7F8F7',
  green: '#2F8A19', greenSoft: '#EAF8E4', orange: '#F57C00', orangeSoft: '#FFF0DF',
  red: '#D92D20', redSoft: '#FFE7E5', purple: '#7A4CC2', purpleSoft: '#F1EAFE',
  text: '#24314D', muted: '#667085', line: '#E2E8F0', blue: '#0C65A8', blueSoft: '#E9F4FF',
};
const SHADOW = { shadowColor: '#0B1F3D', shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 3 };
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

const currentMonth = () => {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
};

const previousMonth = ({ year, month }) => month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
const nextMonth = ({ year, month }) => month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };
const isCurrentOrFuture = value => {
  const current = currentMonth();
  return value.year > current.year || (value.year === current.year && value.month >= current.month);
};
const count = (day, key) => Number(day?.counts?.[key] || 0);
const dayLabel = value => {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? String(value || '') : new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: '2-digit', month: 'short' }).format(date);
};

export default function HRMonthlyAttendanceScreen({ navigation }) {
  const [selected, setSelected] = useState(currentMonth());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (manual = false, target = selected) => {
    if (manual) setRefreshing(true); else setLoading(true);
    setError('');
    const result = await attendanceApi.listMonthlyAttendance(target.year, target.month);
    if (result?.ok) setData(result.data || null);
    else {
      setData(null);
      setError(result?.message || 'Unable to load monthly attendance history.');
    }
    setLoading(false);
    setRefreshing(false);
  }, [selected]);

  useFocusEffect(useCallback(() => { load(false, selected); }, [selected.year, selected.month]));

  const summary = data?.summary || {};
  const days = Array.isArray(data?.days) ? data.days : [];
  const cards = useMemo(() => [
    { label: 'Working Days', value: summary.workingDays || 0, color: COLORS.blue, bg: COLORS.blueSoft, icon: 'calendar-outline' },
    { label: 'Present', value: summary.present || 0, color: COLORS.green, bg: COLORS.greenSoft, icon: 'checkmark-circle-outline' },
    { label: 'Late', value: summary.late || 0, color: COLORS.orange, bg: COLORS.orangeSoft, icon: 'time-outline' },
    { label: 'Absent', value: summary.absent || 0, color: COLORS.red, bg: COLORS.redSoft, icon: 'close-circle-outline' },
    { label: 'On Leave', value: summary.onLeave || 0, color: COLORS.purple, bg: COLORS.purpleSoft, icon: 'calendar-number-outline' },
    { label: 'Attendance', value: `${Number(summary.attendanceRate || 0).toFixed(1)}%`, color: COLORS.teal, bg: COLORS.tealSoft, icon: 'analytics-outline' },
  ], [summary]);

  const changeMonth = direction => {
    const target = direction === 'previous' ? previousMonth(selected) : nextMonth(selected);
    if (direction === 'next' && isCurrentOrFuture(selected)) return;
    setSelected(target);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.page}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <TouchableOpacity style={styles.headerButton} onPress={() => navigation?.goBack?.()}><Ionicons name="chevron-back" size={22} color={COLORS.navy} /></TouchableOpacity>
            <Image source={LOGO} style={styles.logo} resizeMode="contain" />
            <TouchableOpacity style={styles.headerButton} onPress={() => load(true, selected)} disabled={refreshing}>{refreshing ? <ActivityIndicator size="small" color={COLORS.teal} /> : <Ionicons name="refresh-outline" size={21} color={COLORS.teal} />}</TouchableOpacity>
          </View>

          <Text style={styles.title}>Monthly Attendance History</Text>
          <Text style={styles.subtitle}>Saved daily attendance from MySQL. Tap a date to view employee-level records.</Text>

          <View style={styles.monthPicker}>
            <TouchableOpacity style={styles.monthArrow} onPress={() => changeMonth('previous')}><Ionicons name="chevron-back" size={22} color={COLORS.navy} /></TouchableOpacity>
            <View style={styles.monthTextWrap}><Text style={styles.monthTitle}>{MONTHS[selected.month - 1]} {selected.year}</Text><Text style={styles.monthCaption}>Daily finalized attendance</Text></View>
            <TouchableOpacity style={[styles.monthArrow, isCurrentOrFuture(selected) && styles.monthArrowDisabled]} disabled={isCurrentOrFuture(selected)} onPress={() => changeMonth('next')}><Ionicons name="chevron-forward" size={22} color={isCurrentOrFuture(selected) ? COLORS.line : COLORS.navy} /></TouchableOpacity>
          </View>

          {error ? <View style={styles.errorCard}><Ionicons name="alert-circle-outline" size={21} color={COLORS.red} /><Text style={styles.errorText}>{error}</Text><TouchableOpacity onPress={() => load(true, selected)}><Text style={styles.retryText}>Retry</Text></TouchableOpacity></View> : null}

          {loading ? (
            <View style={styles.loadingCard}><ActivityIndicator size="large" color={COLORS.teal} /><Text style={styles.loadingText}>Loading monthly history...</Text></View>
          ) : (
            <>
              <View style={styles.summaryGrid}>{cards.map(item => <View key={item.label} style={styles.summaryCard}><View style={[styles.summaryIcon, { backgroundColor: item.bg }]}><Ionicons name={item.icon} size={20} color={item.color} /></View><Text style={[styles.summaryValue, { color: item.color }]}>{item.value}</Text><Text style={styles.summaryLabel}>{item.label}</Text></View>)}</View>

              <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>DAILY RECORDS</Text><Text style={styles.daysText}>{days.length} days</Text></View>

              {days.length ? days.map(day => {
                const noData = !day.dataAvailable && !day.weeklyOff;
                return (
                  <TouchableOpacity key={day.dateKey || day.date} activeOpacity={0.86} style={[styles.dayCard, day.weeklyOff && styles.weeklyOffCard]} onPress={() => navigation?.navigate?.('HRDailyAttendanceHistory', { dateKey: day.dateKey || day.date })}>
                    <View style={[styles.dayDate, { backgroundColor: day.weeklyOff ? '#F2F4F7' : COLORS.tealSoft }]}><Ionicons name={day.weeklyOff ? 'bed-outline' : 'calendar-clear-outline'} size={21} color={day.weeklyOff ? COLORS.muted : COLORS.teal} /></View>
                    <View style={styles.dayMain}>
                      <Text style={styles.dayTitle}>{dayLabel(day.dateKey || day.date)}</Text>
                      <Text style={styles.dayCaption}>{day.weeklyOff ? 'Weekly Off' : noData ? 'No saved activity' : day.finalized ? 'Finalized attendance' : 'Attendance in progress'}</Text>
                      {!day.weeklyOff ? <View style={styles.countRow}><Text style={[styles.countText, { color: COLORS.green }]}>P {count(day, 'present')}</Text><Text style={[styles.countText, { color: COLORS.orange }]}>L {count(day, 'late')}</Text><Text style={[styles.countText, { color: COLORS.red }]}>A {count(day, 'absent')}</Text><Text style={[styles.countText, { color: COLORS.purple }]}>LV {count(day, 'onLeave')}</Text></View> : null}
                    </View>
                    <Ionicons name="chevron-forward" size={20} color={COLORS.muted} />
                  </TouchableOpacity>
                );
              }) : <View style={styles.emptyCard}><Ionicons name="calendar-outline" size={34} color={COLORS.muted} /><Text style={styles.emptyTitle}>No monthly records</Text><Text style={styles.emptyText}>Attendance history will appear after the backend saves daily attendance.</Text></View>}
            </>
          )}
          <View style={{ height: 94 }} />
        </ScrollView>
        <HRBottomNavigation navigation={navigation} active="Attendance" />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg }, page: { flex: 1, backgroundColor: COLORS.bg }, content: { paddingHorizontal: 15, paddingTop: Platform.OS === 'android' ? 10 : 5 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 }, headerButton: { width: 40, height: 40, borderRadius: 14, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line, alignItems: 'center', justifyContent: 'center', ...SHADOW }, logo: { flex: 1, height: 42, marginHorizontal: 10 },
  title: { color: COLORS.navy, fontSize: 21, fontWeight: '900' }, subtitle: { color: COLORS.text, fontSize: 12, lineHeight: 18, marginTop: 4 },
  monthPicker: { flexDirection: 'row', alignItems: 'center', padding: 13, marginTop: 15, borderRadius: 18, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line, ...SHADOW }, monthArrow: { width: 40, height: 40, borderRadius: 13, backgroundColor: COLORS.tealSoft, alignItems: 'center', justifyContent: 'center' }, monthArrowDisabled: { backgroundColor: '#F8FAFC' }, monthTextWrap: { flex: 1, alignItems: 'center' }, monthTitle: { color: COLORS.navy, fontSize: 16, fontWeight: '900' }, monthCaption: { color: COLORS.muted, fontSize: 10.5, marginTop: 3 },
  errorCard: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, marginTop: 12, borderRadius: 14, backgroundColor: COLORS.redSoft }, errorText: { flex: 1, color: COLORS.text, fontSize: 11 }, retryText: { color: COLORS.red, fontWeight: '900' },
  loadingCard: { alignItems: 'center', padding: 36, marginTop: 15, borderRadius: 18, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line }, loadingText: { marginTop: 10, color: COLORS.text, fontWeight: '700' },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: 14 }, summaryCard: { width: '31.8%', minHeight: 102, padding: 11, marginBottom: 9, borderRadius: 16, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line, ...SHADOW }, summaryIcon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' }, summaryValue: { fontSize: 21, fontWeight: '900', marginTop: 8 }, summaryLabel: { color: COLORS.muted, fontSize: 9.5, fontWeight: '800', marginTop: 2 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 15, marginBottom: 10 }, sectionTitle: { color: COLORS.navy, fontSize: 12, fontWeight: '900', letterSpacing: .8 }, daysText: { color: COLORS.teal, fontSize: 11, fontWeight: '900' },
  dayCard: { flexDirection: 'row', alignItems: 'center', padding: 13, marginBottom: 9, borderRadius: 17, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line, ...SHADOW }, weeklyOffCard: { backgroundColor: '#FCFCFD' }, dayDate: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }, dayMain: { flex: 1, marginLeft: 11 }, dayTitle: { color: COLORS.navy, fontSize: 13, fontWeight: '900' }, dayCaption: { color: COLORS.muted, fontSize: 10, marginTop: 2 }, countRow: { flexDirection: 'row', gap: 10, marginTop: 7 }, countText: { fontSize: 10, fontWeight: '900' },
  emptyCard: { alignItems: 'center', padding: 34, borderRadius: 18, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line }, emptyTitle: { color: COLORS.navy, fontSize: 15, fontWeight: '900', marginTop: 10 }, emptyText: { color: COLORS.text, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 5 },
});
