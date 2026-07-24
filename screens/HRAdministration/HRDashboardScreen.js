import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Image,
  SafeAreaView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import HRBottomNavigation from '../../navigation/HRBottomNavigation';
import { useApp } from '../../context/AppContext';
import { buildHrmsSnapshot, localDateKey } from '../../utils/hrmsData';
import { listTodayAttendance } from '../../api/attendanceApi';
import { listHrLeaves } from '../../api/leavesApi';
import { listOperationHeadEmployees } from '../../api/authApi';

const LOGO = require('../../assets/images/homelogo.png');

const COLORS = {
  navy: '#082B5F',
  teal: '#008B8B',
  tealSoft: '#E7F8F7',
  green: '#2F8A19',
  greenSoft: '#EAF8E4',
  orange: '#F57C00',
  orangeSoft: '#FFF0DF',
  blue: '#0C65A8',
  blueSoft: '#E9F4FF',
  red: '#D92D20',
  redSoft: '#FFE7E5',
  purple: '#7A4CC2',
  purpleSoft: '#F1EAFE',
  text: '#24314D',
  muted: '#667085',
  line: '#E2E8F0',
  white: '#FFFFFF',
  bg: '#FBFEFF',
};

const CARD_SHADOW = {
  shadowColor: '#0B1F3D',
  shadowOpacity: 0.06,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 5 },
  elevation: 3,
};

const SUMMARY_CARDS = [
  {
    id: '1',
    title: 'Total Employees',
    value: '0',
    sub: 'Backend data',
    icon: 'people-outline',
    color: COLORS.teal,
    bg: COLORS.tealSoft,
    route: 'HRAttendanceCategory',
    category: 'all',
  },
  {
    id: '2',
    title: 'Today Present',
    value: '0',
    sub: 'Backend data',
    icon: 'checkmark-circle-outline',
    color: COLORS.green,
    bg: COLORS.greenSoft,
    route: 'HRAttendanceCategory',
    category: 'present',
  },
  {
    id: '3',
    title: 'Absent Today',
    value: '0',
    sub: 'Backend data',
    icon: 'close-circle-outline',
    color: COLORS.red,
    bg: COLORS.redSoft,
    route: 'HRAttendanceCategory',
    category: 'absent',
  },
  {
    id: '4',
    title: 'Late Check-ins',
    value: '0',
    sub: 'Backend data',
    icon: 'time-outline',
    color: COLORS.orange,
    bg: COLORS.orangeSoft,
    route: 'HRAttendanceCategory',
    category: 'late',
  },
  {
    id: '5',
    title: 'Approved Leaves',
    value: '0',
    sub: 'Backend data',
    icon: 'calendar-outline',
    color: COLORS.blue,
    bg: COLORS.blueSoft,
    route: 'HRAttendanceCategory',
    category: 'approvedLeaves',
  },
  {
    id: '6',
    title: 'Manual Attendance',
    value: 'Edit',
    sub: 'Absent corrections',
    icon: 'checkbox-outline',
    color: COLORS.purple,
    bg: COLORS.purpleSoft,
    route: 'HRAttendanceCategory',
    category: 'manual',
  },
];

const QUICK_ACTIONS = [
  {
    id: '1',
    title: 'Mark\nAttendance',
    icon: 'checkbox-outline',
    route: 'HRAttendanceCategory',
    params: { category: 'manual' },
  },
  {
    id: 'checkin',
    title: 'My\nCheck-In',
    icon: 'finger-print-outline',
    route: 'MyCheckIn',
  },
  {
    id: '2',
    title: 'View\nEmployees',
    icon: 'people-outline',
    route: 'HREmployees',
  },
  {
    id: '3',
    title: 'View\nLeaves',
    icon: 'calendar-outline',
    route: 'HRLeaveRequests',
  },
  {
    id: 'support',
    title: 'HR\nSupport',
    icon: 'headset-outline',
    route: 'HRSupport',
  },
];

const todayKey = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const isManagingDirector = employee => {
  const text = String(employee?.role || employee?.designation || '').toUpperCase();
  return text.includes('MANAGING_DIRECTOR') || text.includes('MANAGING DIRECTOR') || text === 'MD';
};

const isActiveEmployee = employee => {
  const status = String(employee?.status || 'Active').toLowerCase();
  return employee?.active !== false && status !== 'inactive' && !isManagingDirector(employee);
};

const statusHas = (item, word) => String(item?.status || '').toLowerCase().includes(word);

const RECENT_ACTIVITY = [];

export default function HRDashboardScreen({ navigation }) {
  const { width, height } = useWindowDimensions();
  const isSmallMobile = width <= 390;
  const app = useApp();
  const unreadNotifications = (app.notifications || []).filter(item => !item.read).length;

  const [refreshing, setRefreshing] = useState(false);
  // Live backend counts fetched directly — AppContext doesn't load attendance
  const [liveData, setLiveData] = useState({
    totalEmployees: null,
    presentToday: null,
    absentToday: null,
    lateToday: null,
    approvedLeaves: null,
  });

  // Stable refresh — empty deps so it never re-creates and never re-triggers useFocusEffect.
  // HR fetches attendance/leaves/employees directly, so app.refreshFromBackend() is NOT
  // called here to avoid the infinite loop: refreshFromBackend → app changes → handleRefresh
  // recreates → useFocusEffect fires again → repeat.
  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const [attendanceResult, leavesResult, employeesResult] = await Promise.all([
        listTodayAttendance().catch(() => null),
        listHrLeaves().catch(() => null),
        listOperationHeadEmployees().catch(() => null),
      ]);

      const today = localDateKey();
      const attendanceRows = Array.isArray(attendanceResult?.data) ? attendanceResult.data : [];
      const leavesRows = Array.isArray(leavesResult?.data) ? leavesResult.data : [];
      const employeeRows = Array.isArray(employeesResult?.data) ? employeesResult.data : [];

      const snapshot = buildHrmsSnapshot({
        employees: employeeRows,
        attendance: attendanceRows,
        leaves: leavesRows,
        dateKey: today,
      });

      setLiveData({
        totalEmployees: snapshot.counts.all,
        presentToday: snapshot.counts.present,
        absentToday: snapshot.counts.absent,
        lateToday: snapshot.counts.late,
        approvedLeaves: snapshot.counts.approvedLeaves,
      });
    } catch (_e) {
      // silently ignore network errors
    } finally {
      setRefreshing(false);
    }
  }, []); // intentionally empty — no deps that would recreate this function

  // Only fires once per screen focus event, not on every render.
  useFocusEffect(
    useCallback(() => {
      handleRefresh();
    }, []) // empty deps — handleRefresh is stable
  );

  const hrData = useMemo(() => {
    const employees = Array.isArray(app?.employees) ? app.employees : [];
    const attendance = Array.isArray(app?.attendanceRecords)
      ? app.attendanceRecords
      : Array.isArray(app?.attendance)
        ? app.attendance
        : [];
    const leaves = Array.isArray(app?.leaveRequests)
      ? app.leaveRequests
      : Array.isArray(app?.leaves)
        ? app.leaves
        : [];
    const today = localDateKey();
    const todayRows = attendance.filter(item => String(item?.dateKey || item?.date || item?.attendanceDate || '').slice(0, 10) === today);
    const snapshot = buildHrmsSnapshot({ employees, attendance: todayRows, leaves, dateKey: today });

    return {
      totalEmployees: snapshot.counts.all,
      presentToday: snapshot.counts.present,
      absentToday: snapshot.counts.absent,
      lateToday: snapshot.counts.late,
      approvedLeaves: snapshot.counts.approvedLeaves,
      recentActivity: todayRows.slice(0, 5),
    };
  }, [app?.employees, app?.attendanceRecords, app?.attendance, app?.leaveRequests, app?.leaves]);

  const summaryCards = useMemo(() => SUMMARY_CARDS.map(card => {
    // Prefer live backend data; fall back to AppContext-computed values
    const values = {
      '1': liveData.totalEmployees ?? hrData.totalEmployees,
      '2': liveData.presentToday ?? hrData.presentToday,
      '3': liveData.absentToday ?? hrData.absentToday,
      '4': liveData.lateToday ?? hrData.lateToday,
      '5': liveData.approvedLeaves ?? hrData.approvedLeaves,
    };

    if (Object.prototype.hasOwnProperty.call(values, card.id)) {
      return { ...card, value: String(values[card.id] ?? 0), sub: 'Live database' };
    }

    return card;
  }), [hrData, liveData]);

  const recentActivity = useMemo(() => {
    if (hrData.recentActivity.length) {
      return hrData.recentActivity.map((item, index) => ({
        id: item.id || item.attendanceId || `${item.employeeId || index}`,
        title: item.name || item.employeeName || 'Employee',
        desc: `${item.department || item.role || 'Employee'} • ${item.status || 'Not Marked'}`,
        time: item.checkIn || item.inTime || '--',
        icon: statusHas(item, 'present') ? 'checkmark-circle-outline' : statusHas(item, 'late') ? 'time-outline' : statusHas(item, 'absent') ? 'close-circle-outline' : 'alert-circle-outline',
      }));
    }
    return RECENT_ACTIVITY;
  }, [hrData.recentActivity]);

  const goTo = (route, params) => {
    navigation?.navigate?.(route, params);
  };

  return (
    <SafeAreaView
      style={[
        styles.safe,
        Platform.OS === 'web' ? { width, height, overflow: 'hidden' } : null,
      ]}
    >
      <View style={styles.page}>
        <View style={styles.bgBlobOne} />

        <ScrollView
          style={styles.scroll}
          showsVerticalScrollIndicator={false}
          bounces={false}
          overScrollMode="never"
          contentContainerStyle={[
            styles.scrollContent,
            isSmallMobile && styles.scrollContentMobile,
          ]}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={COLORS.teal} colors={[COLORS.teal]} />
          }
        >
          <View style={styles.header}>
            <Image source={LOGO} style={styles.logoImage} resizeMode="contain" />

            <View style={styles.headerRight}>
              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.iconButton}
                onPress={handleRefresh}
                disabled={refreshing}
              >
                <Ionicons
                  name={refreshing ? 'hourglass-outline' : 'refresh-outline'}
                  size={19}
                  color={COLORS.teal}
                />
              </TouchableOpacity>

              <TouchableOpacity activeOpacity={0.85} style={styles.iconButton} onPress={() => navigation?.navigate?.('Notifications')}>
                <Ionicons name="notifications-outline" size={21} color={COLORS.navy} />
                {unreadNotifications > 0 ? (
                  <View style={styles.notificationBadge}>
                    <Text style={styles.notificationBadgeText}>{unreadNotifications > 9 ? '9+' : unreadNotifications}</Text>
                  </View>
                ) : null}
              </TouchableOpacity>
            </View>
          </View>

          <Text style={styles.title}>HR Dashboard</Text>
          <Text style={styles.subtitle}>
            Manage employees, attendance, leave requests and daily HR activity.
          </Text>

          <View style={styles.summaryGrid}>
            {summaryCards.map(item => (
              <SummaryCard
                key={item.id}
                item={item}
                onPress={() => goTo(item.route, item.category ? { category: item.category } : undefined)}
              />
            ))}
          </View>

          <Text style={styles.sectionTitle}>Attendance History</Text>

          <TouchableOpacity
            activeOpacity={0.86}
            style={styles.historyCard}
            onPress={() => goTo('HRMonthlyAttendance')}
          >
            <View style={styles.historyIcon}>
              <Ionicons name="calendar-number-outline" size={24} color={COLORS.teal} />
            </View>
            <View style={styles.historyInfo}>
              <Text style={styles.historyTitle}>Monthly Attendance History</Text>
              <Text style={styles.historyText}>Open saved daily attendance, employee check-in details, late entries, absences and approved leaves.</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={COLORS.muted} />
          </TouchableOpacity>

          <Text style={styles.sectionTitle}>Quick Actions</Text>

          <View style={styles.quickActionsCard}>
            {QUICK_ACTIONS.map(item => (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.85}
                style={styles.quickActionItem}
                onPress={() => goTo(item.route, item.params)}
              >
                <View style={styles.quickIconBox}>
                  <Ionicons name={item.icon} size={19} color={COLORS.teal} />
                </View>

                <Text style={styles.quickText}>{item.title}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.sectionTitle}>Recent HR Activity</Text>

          <View style={styles.activityCard}>
            {recentActivity.length === 0 ? (
              <View style={styles.emptyActivity}>
                <Ionicons name="information-circle-outline" size={22} color={COLORS.muted} />
                <Text style={styles.emptyText}>No recent HR activity from backend yet.</Text>
              </View>
            ) : (
              recentActivity.map((item, index) => (
                <TouchableOpacity
                  key={item.id || index}
                  activeOpacity={0.82}
                  style={[
                    styles.activityRow,
                    index < recentActivity.length - 1 && styles.activityBorder,
                  ]}
                  onPress={() => goTo('HRAttendance')}
                >
                  <View style={styles.activityIconBox}>
                    <Ionicons name={item.icon || 'time-outline'} size={17} color={COLORS.teal} />
                  </View>

                  <View style={styles.activityInfo}>
                    <Text style={styles.activityTitle}>{item.title}</Text>
                    <Text style={styles.activityDesc}>{item.desc}</Text>
                  </View>
                  <Text style={styles.activityTime}>{item.time}</Text>
                </TouchableOpacity>
              ))
            )}
          </View>

          <View style={styles.restrictedCard}>
            <Ionicons name="lock-closed-outline" size={18} color={COLORS.red} />

            <Text style={styles.restrictedText}>
              HR role has no access to customer databases, sales pipelines,
              campaign leads or company financial reports.
            </Text>
          </View>

          <View style={{ height: 100 }} />
        </ScrollView>

        <HRBottomNavigation navigation={navigation} active="Dashboard" />
      </View>
    </SafeAreaView>
  );
}

function SummaryCard({ item, onPress }) {
  return (
    <TouchableOpacity activeOpacity={0.9} style={styles.summaryCard} onPress={onPress}>
      <View style={styles.summaryTop}>
        <View style={[styles.summaryIconBox, { backgroundColor: item.bg }]}>
          <Ionicons name={item.icon} size={18} color={item.color} />
        </View>
      </View>

      <Text style={styles.summaryTitle}>{item.title}</Text>
      <Text style={styles.summaryValue}>{item.value}</Text>
      <Text style={styles.summarySub}>{item.sub}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },

  page: {
    flex: 1,
    backgroundColor: COLORS.bg,
    overflow: 'hidden',
  },

  scroll: {
    flex: 1,
  },

  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: Platform.OS === 'android' ? 14 : 8,
  },

  scrollContentMobile: {
    paddingHorizontal: 12,
  },

  bgBlobOne: {
    position: 'absolute',
    top: -42,
    right: -54,
    width: 178,
    height: 155,
    borderBottomLeftRadius: 135,
    backgroundColor: '#DDF5F6',
    opacity: 0.7,
  },

  header: {
    marginTop: 4,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  logoImage: {
    width: 166,
    height: 42,
  },

  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.line,
    ...CARD_SHADOW,
  },

  title: {
    color: COLORS.navy,
    fontSize: 20,
    fontWeight: '900',
  },

  subtitle: {
    marginTop: 5,
    color: COLORS.text,
    fontSize: 12.4,
    lineHeight: 18,
    fontWeight: '700',
  },

  summaryGrid: {
    marginTop: 16,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },

  summaryCard: {
    width: '31.6%',
    minHeight: 94,
    backgroundColor: COLORS.white,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 10,
    marginBottom: 10,
    ...CARD_SHADOW,
  },

  summaryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },

  summaryIconBox: {
    width: 29,
    height: 29,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },

  summaryTitle: {
    marginTop: 8,
    color: COLORS.navy,
    fontSize: 9.3,
    lineHeight: 12,
    fontWeight: '900',
  },

  summaryValue: {
    marginTop: 5,
    color: COLORS.navy,
    fontSize: 19,
    fontWeight: '900',
  },

  summarySub: {
    marginTop: 3,
    color: COLORS.muted,
    fontSize: 8.8,
    fontWeight: '800',
  },

  payrollCard: {
    marginTop: 4,
    backgroundColor: COLORS.white,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 13,
    ...CARD_SHADOW,
  },

  payrollTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  payrollTitle: {
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: '900',
  },

  payrollLabel: {
    marginTop: 7,
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: '800',
  },

  pendingPill: {
    minHeight: 24,
    borderRadius: 12,
    paddingHorizontal: 10,
    backgroundColor: COLORS.orangeSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },

  pendingText: {
    color: COLORS.orange,
    fontSize: 10,
    fontWeight: '900',
  },

  payrollBottom: {
    marginTop: 7,
    flexDirection: 'row',
    alignItems: 'center',
  },

  payrollNote: {
    flex: 1,
    color: COLORS.text,
    fontSize: 10.5,
    lineHeight: 15,
    fontWeight: '700',
    paddingRight: 8,
  },

  sectionTitle: {
    marginTop: 17,
    marginBottom: 10,
    color: COLORS.navy,
    fontSize: 14.5,
    fontWeight: '900',
  },

  quickActionsCard: {
    backgroundColor: COLORS.white,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingVertical: 12,
    paddingHorizontal: 6,
    flexDirection: 'row',
    justifyContent: 'space-between',
    ...CARD_SHADOW,
  },

  quickActionItem: {
    width: '20%',
    alignItems: 'center',
  },

  quickIconBox: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: COLORS.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },

  quickText: {
    marginTop: 6,
    color: COLORS.navy,
    fontSize: 8.7,
    lineHeight: 12,
    fontWeight: '900',
    textAlign: 'center',
  },

  activityCard: {
    backgroundColor: COLORS.white,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: 11,
    ...CARD_SHADOW,
  },

  activityRow: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
  },

  activityBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },

  activityIconBox: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: COLORS.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  activityInfo: {
    flex: 1,
  },

  activityTitle: {
    color: COLORS.navy,
    fontSize: 12.3,
    fontWeight: '900',
  },

  activityDesc: {
    marginTop: 3,
    color: COLORS.muted,
    fontSize: 10.5,
    fontWeight: '700',
  },

  activityTime: {
    color: COLORS.muted,
    fontSize: 10.3,
    fontWeight: '700',
  },

  emptyActivity: {
    paddingVertical: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },

  emptyText: {
    marginTop: 8,
    color: COLORS.muted,
    fontSize: 11.5,
    fontWeight: '700',
    textAlign: 'center',
  },

  restrictedCard: {
    marginTop: 14,
    backgroundColor: COLORS.white,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'flex-start',
    ...CARD_SHADOW,
  },

  restrictedText: {
    flex: 1,
    marginLeft: 9,
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '700',
  },

  historyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 13,
    ...CARD_SHADOW,
  },
  historyIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: COLORS.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyInfo: {
    flex: 1,
    marginLeft: 11,
    marginRight: 8,
  },
  historyTitle: {
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: '900',
  },
  historyText: {
    color: COLORS.muted,
    fontSize: 10.5,
    lineHeight: 15,
    marginTop: 3,
    fontWeight: '700',
  },

  notificationBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: COLORS.red,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notificationBadgeText: { color: COLORS.white, fontSize: 10, fontWeight: '800' },
});
