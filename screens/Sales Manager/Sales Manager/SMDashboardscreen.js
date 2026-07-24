

import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
  RefreshControl,
  Image,
  StyleSheet,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '../../../utils/appStorage';
import { listAllBookings, listAllSiteVisits } from '../../../api/realEstateApi';
import { listSalesExecutives, listManagerSalesSubmissions } from '../../../api/salesWorkApi';
import { listManagerIssues } from '../../../api/issuesApi';
import { useApp } from '../../../context/AppContext';

import SMBottomNavigation from '../../../navigation/Smbottomnavigation';

const LOGO = require('../../../assets/images/homelogo.png');

const COLORS = {
  navy: '#082B5F',
  deepNavy: '#061F46',
  blue: '#1E7BFF',
  green: '#00A86B',
  purple: '#8B5CF6',
  orange: '#F59E0B',
  red: '#EF4444',
  bg: '#F5F8FC',
  white: '#FFFFFF',
  line: '#E5EAF2',
  muted: '#6B7890',
  text: '#1E2A44',
  softBlue: '#EAF2FF',
  softGreen: '#EAFBF3',
  softPurple: '#F2ECFF',
  softOrange: '#FFF5E6',
  softRed: '#FFECEC',
};

const STORAGE_KEYS = {
  EXECUTIVES: 'SM_EXECUTIVES',
  PDF_WORK: 'SM_PDF_WORK_ASSIGNMENTS',
  NOTIFICATIONS: 'MM_EXECUTIVE_NOTIFICATIONS',

  LEAVES_1: 'MM_LEAVE_REQUESTS',
  LEAVES_2: 'MM_EXECUTIVE_LEAVES',
  LEAVES_3: 'ME_LEAVE_REQUESTS',
  LEAVES_4: 'MM_EXECUTIVE_LEAVE_REQUESTS',
  LEAVES_5: 'ME_EXECUTIVE_LEAVE_REQUESTS',

  ISSUES_1: 'SM_EXECUTIVE_ISSUES',
  ISSUES_2: 'SE_EXECUTIVE_ISSUES',
  // Admin-targeted issues are handled only in Operations Reports, not manager dashboards.
  ISSUES_3: null,
};

const BOOKING_KEYS = [
  'SM_BOOKINGS',
  'SM_BOOKING_REQUESTS',
  'MM_BOOKINGS',
  'MM_BOOKING_REQUESTS',
  'MARKETING_MANAGER_BOOKINGS',
  'CUSTOMER_BOOKINGS',
  'CUSTOMER_BOOKING_REQUESTS',
  'ALL_BOOKINGS',
  'BOOKINGS',
  'AUROV_BOOKINGS',
];

const VISIT_KEYS = [
  'SM_SITE_VISITS',
  'SM_VISITS',
  'SM_VISIT_REQUESTS',
  'MM_SITE_VISITS',
  'MM_VISITS',
  'MM_VISIT_REQUESTS',
  'MARKETING_MANAGER_VISITS',
  'CUSTOMER_SITE_VISITS',
  'SITE_VISIT_REQUESTS',
  'SITE_VISITS',
  'BOOK_SITE_VISITS',
  'AUROV_SITE_VISITS',
];

const BOOKING_ROUTE_CANDIDATES = [
  'SMBookingScreen',
  'SMBooking',
];

const VISIT_ROUTE_CANDIDATES = [
  'SMVisit',
  'SMVisitScreen',
  'SMVisits',
];

const ACTIONS = [
  {
    label: 'Add\nEmployee',
    icon: 'person-add',
    route: 'SMAddExecutive',
    bg: COLORS.softGreen,
    color: COLORS.green,
  },
  {
    label: 'Assign PDF\nWork',
    icon: 'document-attach',
    route: 'SMAssignPDFWork',
    bg: COLORS.softBlue,
    color: COLORS.blue,
  },
  {
    label: 'Bookings',
    icon: 'business-outline',
    route: BOOKING_ROUTE_CANDIDATES,
    bg: COLORS.softPurple,
    color: COLORS.purple,
  },
  {
    label: 'Site\nVisits',
    icon: 'calendar-outline',
    route: VISIT_ROUTE_CANDIDATES,
    bg: COLORS.softOrange,
    color: COLORS.orange,
  },
  {
    label: 'Executive\nIssues',
    icon: 'alert-circle-outline',
    route: 'SMExecutiveIssues',
    bg: COLORS.softRed,
    color: COLORS.red,
  },
  {
    label: 'Monthly\nReport',
    icon: 'bar-chart-outline',
    route: 'SMMonthlyReportToAdmin',
    bg: COLORS.softOrange,
    color: COLORS.orange,
  },
];

function getRouteNames(navigation) {
  const names = new Set();

  try {
    let nav = navigation;

    while (nav) {
      const state = nav.getState?.();

      if (Array.isArray(state?.routeNames)) {
        state.routeNames.forEach(name => names.add(name));
      }

      if (Array.isArray(state?.routes)) {
        state.routes.forEach(route => {
          if (route?.name) names.add(route.name);

          if (Array.isArray(route?.state?.routeNames)) {
            route.state.routeNames.forEach(name => names.add(name));
          }

          if (Array.isArray(route?.state?.routes)) {
            route.state.routes.forEach(child => {
              if (child?.name) names.add(child.name);
            });
          }
        });
      }

      nav = nav.getParent?.();
    }
  } catch (error) {
    // Navigation state not ready.
  }

  return Array.from(names);
}

function safeNavigate(navigation, routeCandidates, params) {
  if (!navigation?.navigate || !routeCandidates) return;

  const candidates = Array.isArray(routeCandidates)
    ? routeCandidates
    : [routeCandidates];

  const routeNames = getRouteNames(navigation);

  const targetRoute =
    routeNames.length === 0
      ? candidates[0]
      : candidates.find(route => routeNames.includes(route));

  if (!targetRoute) return;

  try {
    navigation.navigate(targetRoute, params || {});
  } catch (error) {
    // Prevent navigator warning crash.
  }
}

async function readJson(key, fallback = []) {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return fallback;

    const parsed = JSON.parse(raw);

    if (Array.isArray(parsed)) return parsed;

    if (parsed && typeof parsed === 'object') {
      const possibleArrays = [
        parsed.items,
        parsed.data,
        parsed.records,
        parsed.bookings,
        parsed.visits,
        parsed.requests,
        parsed.tasks,
        parsed.assignments,
        parsed.notifications,
      ].filter(Array.isArray);

      if (possibleArrays.length > 0) {
        return possibleArrays.sort((a, b) => b.length - a.length)[0];
      }
    }

    return fallback;
  } catch (error) {
    return fallback;
  }
}

async function readManyJson(keys) {
  const result = [];

  for (const key of keys) {
    const rows = await readJson(key, []);
    result.push(
      ...rows.map((item, index) => ({
        ...item,
        sourceKey: key,
        sourceIndex: index,
      }))
    );
  }

  return result;
}

function toText(value, fallback = '') {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';

  if (typeof value === 'object') {
    return (
      value.name ||
      value.title ||
      value.label ||
      value.status ||
      value.id ||
      fallback
    );
  }

  return String(value);
}

function normalizeExecutive(item, index) {
  const name =
    item?.name ||
    item?.employeeName ||
    item?.fullName ||
    item?.executiveName ||
    `Executive ${index + 1}`;

  const id =
    item?.employeeId ||
    item?.id ||
    item?.executiveId ||
    item?.staffId ||
    `MRK-${2045 + index}`;

  return {
    id,
    employeeId: id,
    name,
    email: item?.email || '',
    phone: item?.phone || item?.mobile || '',
    role: item?.role || item?.designation || 'Sales Executive',
    status: item?.status || 'Active',
    avatar:
      item?.avatar ||
      item?.photo ||
      item?.image ||
      item?.profileImage ||
      null,
  };
}

function mergeUnique(list) {
  const map = new Map();

  list.forEach((item, index) => {
    const key =
      item?.id ||
      item?.bookingId ||
      item?.visitId ||
      item?.requestId ||
      item?.leadId ||
      `${item?.sourceKey || 'SRC'}-${item?.sourceIndex || index}`;

    if (!map.has(key)) {
      map.set(key, item);
    } else {
      map.set(key, {
        ...map.get(key),
        ...item,
      });
    }
  });

  return Array.from(map.values());
}

function safeDate(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
}

function isToday(value) {
  const date = safeDate(value);
  if (!date) return false;

  const now = new Date();

  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  );
}

function formatDate(value) {
  const date = safeDate(value);
  if (!date) return '-';

  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function isSubmittedStatus(status) {
  const value = String(status || '').toLowerCase();

  return (
    value.includes('submitted') ||
    value.includes('upload') ||
    value.includes('completed') ||
    value.includes('done') ||
    value.includes('approved')
  );
}

function isPendingReviewStatus(status) {
  const value = String(status || '').toLowerCase();
  // Only match genuinely pending states. Exclude 'reviewed', 'approved', 'changes requested'.
  return (
    value === 'pending review' ||
    value === 'uploaded' ||
    value === 'submitted' ||
    (value.includes('pending') && !value.includes('approved') && !value.includes('reviewed')) ||
    (value.includes('review') && value !== 'reviewed' && !value.includes('approved'))
  );
}

function isAssignedStatus(status) {
  const value = String(status || '').toLowerCase();

  return (
    value.includes('assigned') ||
    value.includes('open') ||
    value.includes('pending')
  );
}

function isOpenLeaveStatus(status) {
  const value = String(status || '').toLowerCase();

  return (
    !value ||
    value.includes('open') ||
    value.includes('pending') ||
    value.includes('requested') ||
    value.includes('applied')
  );
}

function isOpenIssueStatus(status) {
  const value = String(status || '').toLowerCase();

  return (
    !value ||
    value.includes('open') ||
    value.includes('sent') ||
    value.includes('manager') ||
    value.includes('escalated') ||
    value.includes('pending')
  );
}

function isPendingBookingStatus(status) {
  const value = String(status || '').toLowerCase();

  return (
    !value ||
    value.includes('pending') ||
    value.includes('review') ||
    value.includes('requested') ||
    value.includes('new') ||
    value.includes('hold')
  );
}

function isConfirmedBookingStatus(status) {
  const value = String(status || '').toLowerCase();

  return (
    value.includes('confirmed') ||
    value.includes('approved') ||
    value.includes('booked') ||
    value.includes('completed')
  );
}

function isPendingVisitStatus(status) {
  const value = String(status || '').toLowerCase();

  return (
    !value ||
    value.includes('pending') ||
    value.includes('requested') ||
    value.includes('scheduled') ||
    value.includes('open')
  );
}

function isCompletedVisitStatus(status) {
  const value = String(status || '').toLowerCase();

  return (
    value.includes('completed') ||
    value.includes('done') ||
    value.includes('visited') ||
    value.includes('closed')
  );
}

function getTaskDate(item) {
  return (
    item?.createdAt ||
    item?.assignedAt ||
    item?.date ||
    item?.updatedAt ||
    null
  );
}

function getBookingDate(item) {
  return (
    item?.createdAt ||
    item?.bookingDate ||
    item?.bookedAt ||
    item?.date ||
    item?.updatedAt ||
    item?.reservedAt ||
    null
  );
}

function getVisitDate(item) {
  return (
    item?.visitDate ||
    item?.scheduledDate ||
    item?.date ||
    item?.createdAt ||
    item?.bookedAt ||
    item?.updatedAt ||
    null
  );
}

function getBookingTitle(item, index) {
  return (
    item?.ventureName ||
    item?.projectName ||
    item?.plotName ||
    item?.unitName ||
    item?.unitNumber ||
    item?.title ||
    `Booking ${index + 1}`
  );
}

function getVisitTitle(item, index) {
  return (
    item?.ventureName ||
    item?.projectName ||
    item?.siteName ||
    item?.unitName ||
    item?.title ||
    `Site Visit ${index + 1}`
  );
}

function getCustomerName(item) {
  return (
    item?.customerName ||
    item?.name ||
    item?.userName ||
    item?.clientName ||
    'Customer'
  );
}

function getEmployeeScore(employee, assignments) {
  const empWorks = assignments.filter(
    item =>
      item.executiveId === employee.id ||
      item.executiveId === employee.employeeId ||
      item.employeeId === employee.id ||
      item.executiveName === employee.name ||
      item.employeeName === employee.name
  );

  if (empWorks.length === 0) return 0;

  const completed = empWorks.filter(item => isSubmittedStatus(item.status)).length;
  const pending = empWorks.filter(item => isAssignedStatus(item.status)).length;

  return Math.min(
    100,
    Math.round(
      (completed / empWorks.length) * 80 +
        ((empWorks.length - pending) / empWorks.length) * 20
    )
  );
}

function isImageUri(value) {
  const uri = String(value || '');

  return (
    uri.startsWith('http') ||
    uri.startsWith('file:') ||
    uri.startsWith('content:') ||
    uri.startsWith('data:image')
  );
}

export default function SMDashboardScreen({ navigation }) {
  const [executives, setExecutives] =  React.useState([]);
  const [assignments, setAssignments] = React.useState([]);
  const [submissions, setSubmissions] = React.useState([]);
  const [leaves, setLeaves] = React.useState([]);
  const [issues, setIssues] = React.useState([]);
  const [bookings, setBookings] = React.useState([]);
  const [visits, setVisits] = React.useState([]);
  const [refreshKey, setRefreshKey] = React.useState(0);
  const app = useApp();

  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadDashboardData();
    }, [])
  );

  async function loadDashboardData() {
    setRefreshing(true);
    try {
    const executiveRows = await readJson(STORAGE_KEYS.EXECUTIVES, []);
    const workRows = await readJson(STORAGE_KEYS.PDF_WORK, []);
    const leaveRows1 = await readJson(STORAGE_KEYS.LEAVES_1, []);
    const leaveRows2 = await readJson(STORAGE_KEYS.LEAVES_2, []);
    const leaveRows3 = await readJson(STORAGE_KEYS.LEAVES_3, []);
    const leaveRows4 = await readJson(STORAGE_KEYS.LEAVES_4, []);
    const leaveRows5 = await readJson(STORAGE_KEYS.LEAVES_5, []);

    // Fetch real submission counts from backend (role-isolated by managerId)
    let submissionRows = [];
    try {
      const backendSubmissions = await listManagerSalesSubmissions();
      if (backendSubmissions.ok && Array.isArray(backendSubmissions.data) && backendSubmissions.data.length > 0) {
        submissionRows = backendSubmissions.data;
      }
    } catch (_e) {
      // fallback: leave submissionRows as []
    }

    // Fetch real issue count from backend; fall back to AsyncStorage
    let issueRows = [];
    try {
      const backendIssues = await listManagerIssues();
      if (backendIssues.ok && Array.isArray(backendIssues.data) && backendIssues.data.length > 0) {
        issueRows = backendIssues.data;
      } else {
        const r1 = await readJson(STORAGE_KEYS.ISSUES_1, []);
        const r2 = await readJson(STORAGE_KEYS.ISSUES_2, []);
        const r3 = STORAGE_KEYS.ISSUES_3 ? await readJson(STORAGE_KEYS.ISSUES_3, []) : [];
        issueRows = [...r1, ...r2, ...r3];
      }
    } catch (_e) {
      const r1 = await readJson(STORAGE_KEYS.ISSUES_1, []);
      const r2 = await readJson(STORAGE_KEYS.ISSUES_2, []);
      const r3 = STORAGE_KEYS.ISSUES_3 ? await readJson(STORAGE_KEYS.ISSUES_3, []) : [];
      issueRows = [...r1, ...r2, ...r3];
    }

    const remoteExecutives = await listSalesExecutives().catch(() => null);
    const remoteBookings = await listAllBookings().catch(() => null);
    const remoteVisits = await listAllSiteVisits().catch(() => null);

    const backendExecutiveRows = remoteExecutives?.ok && Array.isArray(remoteExecutives.data) ? remoteExecutives.data : [];
    const backendBookingRows = remoteBookings?.ok && Array.isArray(remoteBookings.data) ? remoteBookings.data : [];
    const backendVisitRows = remoteVisits?.ok && Array.isArray(remoteVisits.data) ? remoteVisits.data : [];

    if (backendBookingRows.length) {
      await AsyncStorage.setItem('AUROV_BOOKINGS', JSON.stringify(backendBookingRows));
    }

    if (backendVisitRows.length) {
      await AsyncStorage.setItem('AUROV_SITE_VISITS', JSON.stringify(backendVisitRows));
    }

    const bookingRows = [...backendBookingRows, ...(await readManyJson(BOOKING_KEYS))];
    const visitRows = [...backendVisitRows, ...(await readManyJson(VISIT_KEYS))];

    const normalizedExecutives = (backendExecutiveRows.length ? backendExecutiveRows : executiveRows)
      .map(normalizeExecutive)
      .filter(item => String(item.status).toLowerCase() !== 'inactive');

    setExecutives(normalizedExecutives);
    setAssignments(workRows);
    setSubmissions(submissionRows);
    setLeaves([...leaveRows1, ...leaveRows2, ...leaveRows3, ...leaveRows4, ...leaveRows5]);
    setIssues(issueRows);
    setBookings(mergeUnique(bookingRows));
    setVisits(mergeUnique(visitRows));
    setRefreshKey(prev => prev + 1);
    } finally {
      setRefreshing(false);
    }
  }

  const totalExecutives = executives.length;
  const assignedToday = assignments.filter(item => isToday(getTaskDate(item))).length;
  // Count from actual submissions (backend data), not from assignments
  const workSubmitted = submissions.length;
  const pendingReview = submissions.filter(item => isPendingReviewStatus(item.reviewStatus || item.status)).length;
  const openLeaves = leaves.filter(item => isOpenLeaveStatus(item.status)).length;
  const openIssues = issues.filter(item => isOpenIssueStatus(item.status)).length;
  const unreadNotifications = (app.getNotifications?.() || []).filter(item => item.read !== true).length;

  const totalBookings = bookings.length;
  const todayBookings = bookings.filter(item => isToday(getBookingDate(item))).length;
  const pendingBookings = bookings.filter(item => isPendingBookingStatus(item.status)).length;
  const confirmedBookings = bookings.filter(item => isConfirmedBookingStatus(item.status)).length;

  const totalVisits = visits.length;
  const todayVisits = visits.filter(item => isToday(getVisitDate(item))).length;
  const pendingVisits = visits.filter(item => isPendingVisitStatus(item.status)).length;
  const completedVisits = visits.filter(item => isCompletedVisitStatus(item.status)).length;

  const latestBookings = [...bookings]
    .sort((a, b) => {
      const first = safeDate(getBookingDate(a))?.getTime() || 0;
      const second = safeDate(getBookingDate(b))?.getTime() || 0;
      return second - first;
    })
    .slice(0, 3);

  const latestVisits = [...visits]
    .sort((a, b) => {
      const first = safeDate(getVisitDate(a))?.getTime() || 0;
      const second = safeDate(getVisitDate(b))?.getTime() || 0;
      return second - first;
    })
    .slice(0, 3);

  const metrics = [
    {
      label: 'Executives',
      value: String(totalExecutives),
      sub: 'Total Team',
      icon: 'people',
      bg: COLORS.softBlue,
      color: COLORS.blue,
      route: 'SMExecutiveList',
    },
    {
      label: 'Bookings',
      value: String(totalBookings),
      sub: `${pendingBookings} pending`,
      icon: 'business-outline',
      bg: COLORS.softPurple,
      color: COLORS.purple,
      route: BOOKING_ROUTE_CANDIDATES,
    },
    {
      label: 'Site Visits',
      value: String(totalVisits),
      sub: `${todayVisits} today`,
      icon: 'calendar-outline',
      bg: COLORS.softOrange,
      color: COLORS.orange,
      route: VISIT_ROUTE_CANDIDATES,
    },
    {
      label: 'Assigned Today',
      value: String(assignedToday),
      sub: 'PDF Tasks',
      icon: 'clipboard',
      bg: COLORS.softBlue,
      color: COLORS.blue,
      route: 'SMAssignPDFWork',
    },
    {
      label: 'Pending Review',
      value: String(pendingReview),
      sub: 'Submissions',
      icon: 'time',
      bg: COLORS.softGreen,
      color: COLORS.green,
      route: 'SMSubmittedWorkReview',
    },
    {
      label: 'Open Issues',
      value: String(openIssues),
      sub: 'Executive',
      icon: 'alert-circle-outline',
      bg: COLORS.softRed,
      color: COLORS.red,
      route: 'SMExecutiveIssues',
    },
  ];

  const workflow = [
    {
      label: 'Bookings Received',
      value: String(totalBookings),
      sub: `${pendingBookings} pending • ${confirmedBookings} confirmed`,
      icon: 'business-outline',
      color: COLORS.purple,
      bg: COLORS.softPurple,
      route: BOOKING_ROUTE_CANDIDATES,
    },
    {
      label: 'Site Visit Requests',
      value: String(totalVisits),
      sub: `${todayVisits} today • ${pendingVisits} pending`,
      icon: 'calendar-outline',
      color: COLORS.orange,
      bg: COLORS.softOrange,
      route: VISIT_ROUTE_CANDIDATES,
    },
    {
      label: 'PDF Work Assigned',
      value: String(assignments.length),
      sub: 'Tap to assign or review tasks',
      icon: 'document-text-outline',
      color: COLORS.blue,
      bg: COLORS.softBlue,
      route: 'SMAssignPDFWork',
    },
    {
      label: 'Work Submitted',
      value: String(workSubmitted),
      sub: `${pendingReview} waiting for review`,
      icon: 'checkmark-circle-outline',
      color: COLORS.green,
      bg: COLORS.softGreen,
      route: 'SMSubmittedWorkReview',
    },
    {
      label: 'Leave Requests',
      value: String(openLeaves),
      sub: 'Open leave approvals',
      icon: 'umbrella-outline',
      color: COLORS.orange,
      bg: COLORS.softOrange,
      route: 'SMLeaveRequests',
    },
    {
      label: 'Executive Issues',
      value: String(openIssues),
      sub: 'Open issues reported by team',
      icon: 'alert-circle-outline',
      color: COLORS.red,
      bg: COLORS.softRed,
      route: 'SMExecutiveIssues',
    },
  ];

  const teamSnapshot = executives
    .map(item => ({
      ...item,
      score: getEmployeeScore(item, assignments),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollBody}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={loadDashboardData} />
        }
      >
        <View style={styles.header}>
          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.backBtn}
            onPress={() => navigation?.goBack?.()}
          >
            <Ionicons name="arrow-back" size={18} color={COLORS.navy} />
          </TouchableOpacity>

          <View style={styles.brandWrap}>
            <Image source={LOGO} style={styles.logo} resizeMode="contain" />
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.bellBtn}
            onPress={() => safeNavigate(navigation, 'SMNotifications')}
          >
            <Ionicons name="notifications-outline" size={21} color={COLORS.navy} />

            {unreadNotifications > 0 ? (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeText}>
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </Text>
              </View>
            ) : null}
          </TouchableOpacity>
        </View>

        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={styles.managerAvatar}>
              <Text style={styles.managerAvatarText}>S</Text>
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.heroHello}>Hello, Sales Manager</Text>
              <Text style={styles.heroSub}>
                Track bookings, site visits, team work and executive requests.
              </Text>
            </View>

            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.refreshBtn}
              onPress={loadDashboardData}
            >
              <Ionicons name="refresh-outline" size={18} color={COLORS.white} />
            </TouchableOpacity>
          </View>

          <View style={styles.heroStatsRow}>
            <HeroMiniStat label="Bookings" value={String(totalBookings)} />
            <HeroDivider />
            <HeroMiniStat label="Visits" value={String(totalVisits)} />
          </View>
        </View>

        <View style={styles.metricGrid}>
          {metrics.map(item => (
            <TouchableOpacity
              key={`${item.label}-${refreshKey}`}
              activeOpacity={0.88}
              style={styles.metricCard}
              onPress={() => safeNavigate(navigation, item.route)}
            >
              <View style={[styles.metricIcon, { backgroundColor: item.bg }]}>
                <Ionicons name={item.icon} size={19} color={item.color} />
              </View>

              <View style={styles.metricInfo}>
                <Text style={styles.metricLabel} numberOfLines={1}>
                  {item.label}
                </Text>

                <Text style={styles.metricValue}>{item.value}</Text>
                <Text style={styles.metricSub} numberOfLines={1}>
                  {item.sub}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Bookings & Visits</Text>
          <Text style={styles.sectionHint}>Customer activity</Text>
        </View>

        <View style={styles.bookingVisitGrid}>
          <BookingVisitCard
            title="Bookings"
            value={String(totalBookings)}
            subtitle={`${pendingBookings} pending • ${confirmedBookings} confirmed`}
            icon="business-outline"
            color={COLORS.purple}
            bg={COLORS.softPurple}
            buttonLabel="Open Bookings"
            onPress={() => safeNavigate(navigation, BOOKING_ROUTE_CANDIDATES)}
          />

          <BookingVisitCard
            title="Site Visits"
            value={String(totalVisits)}
            subtitle={`${todayVisits} today • ${completedVisits} completed`}
            icon="calendar-outline"
            color={COLORS.orange}
            bg={COLORS.softOrange}
            buttonLabel="Open Visits"
            onPress={() => safeNavigate(navigation, VISIT_ROUTE_CANDIDATES)}
          />
        </View>

        <View style={styles.latestGrid}>
          <LatestActivityCard
            title="Recent Bookings"
            emptyText="No bookings received yet."
            items={latestBookings}
            type="booking"
            onViewAll={() => safeNavigate(navigation, BOOKING_ROUTE_CANDIDATES)}
          />

          <LatestActivityCard
            title="Recent Visits"
            emptyText="No site visit requests yet."
            items={latestVisits}
            type="visit"
            onViewAll={() => safeNavigate(navigation, VISIT_ROUTE_CANDIDATES)}
          />
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Today's Workflow</Text>
          <Text style={styles.sectionHint}>Live tracking</Text>
        </View>

        <View style={styles.workflowBox}>
          {workflow.map((item, index) => (
            <TouchableOpacity
              key={`${item.label}-${refreshKey}`}
              activeOpacity={0.85}
              style={[
                styles.workflowRow,
                index !== workflow.length - 1 && styles.workflowBorder,
              ]}
              onPress={() => safeNavigate(navigation, item.route)}
            >
              <View style={[styles.workflowIcon, { backgroundColor: item.bg }]}>
                <Ionicons name={item.icon} size={16} color={item.color} />
              </View>

              <View style={{ flex: 1 }}>
                <Text style={styles.workflowLabel}>{item.label}</Text>
                <Text style={styles.workflowSub}>{item.sub}</Text>
              </View>

              <Text style={styles.workflowValue}>{item.value}</Text>
              <Ionicons name="chevron-forward" size={16} color={COLORS.muted} />
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <Text style={styles.sectionHint}>Manager tools</Text>
        </View>

        <View style={styles.quickGrid}>
          {ACTIONS.map(item => (
            <TouchableOpacity
              key={item.label}
              activeOpacity={0.88}
              style={styles.quickAction}
              onPress={() => safeNavigate(navigation, item.route)}
            >
              <View style={[styles.quickIcon, { backgroundColor: item.bg }]}>
                <Ionicons name={item.icon} size={18} color={item.color} />
              </View>

              <Text style={styles.quickLabel}>{item.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Team Snapshot</Text>

          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.viewAllBtn}
            onPress={() => safeNavigate(navigation, 'SMExecutiveList')}
          >
            <Text style={styles.viewAllText}>View All</Text>
            <Ionicons name="chevron-forward" size={12} color={COLORS.blue} />
          </TouchableOpacity>
        </View>

        {teamSnapshot.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="people-outline" size={28} color={COLORS.muted} />
            <Text style={styles.emptyTitle}>No executives created yet</Text>
            <Text style={styles.emptyText}>
              Add employee first. Then this dashboard will show actual team and performance counts.
            </Text>
          </View>
        ) : (
          <View style={styles.teamRowWrap}>
            {teamSnapshot.map(member => (
              <TouchableOpacity
                key={member.id}
                activeOpacity={0.85}
                style={styles.memberCard}
                onPress={() => safeNavigate(navigation, 'SMExecutivePerformance')}
              >
                {isImageUri(member.avatar) ? (
                  <Image source={{ uri: member.avatar || 'https://placehold.co/160x160/EAF8F7/082B5F/png?text=AR'  }} style={styles.memberAvatar} />
                ) : (
                  <View style={styles.memberAvatarFallback}>
                    <Text style={styles.memberAvatarText}>
                      {String(member.name).charAt(0).toUpperCase()}
                    </Text>
                  </View>
                )}

                <Text style={styles.memberName} numberOfLines={1}>
                  {member.name}
                </Text>

                <View style={styles.scorePill}>
                  <Text style={styles.memberScore}>{member.score}%</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>

      <SMBottomNavigation navigation={navigation} active="Home" />
    </SafeAreaView>
  );
}

function HeroMiniStat({ label, value }) {
  return (
    <View style={styles.heroMiniStat}>
      <Text style={styles.heroMiniValue}>{value}</Text>
      <Text style={styles.heroMiniLabel}>{label}</Text>
    </View>
  );
}

function HeroDivider() {
  return <View style={styles.heroDivider} />;
}

function BookingVisitCard({
  title,
  value,
  subtitle,
  icon,
  color,
  bg,
  buttonLabel,
  onPress,
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.88}
      style={styles.bookingVisitCard}
      onPress={onPress}
    >
      <View style={styles.bookingVisitTop}>
        <View style={[styles.bookingVisitIcon, { backgroundColor: bg }]}>
          <Ionicons name={icon} size={22} color={color} />
        </View>

        <Ionicons name="chevron-forward" size={18} color={COLORS.muted} />
      </View>

      <Text style={styles.bookingVisitValue}>{value}</Text>
      <Text style={styles.bookingVisitTitle}>{title}</Text>
      <Text style={styles.bookingVisitSub}>{subtitle}</Text>

      <View style={[styles.bookingVisitBtn, { backgroundColor: bg }]}>
        <Text style={[styles.bookingVisitBtnText, { color }]}>
          {buttonLabel}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

function LatestActivityCard({ title, emptyText, items, type, onViewAll }) {
  const isBooking = type === 'booking';

  return (
    <View style={styles.latestCard}>
      <View style={styles.latestHeader}>
        <Text style={styles.latestTitle}>{title}</Text>

        <TouchableOpacity activeOpacity={0.85} onPress={onViewAll}>
          <Text style={styles.latestViewAll}>View</Text>
        </TouchableOpacity>
      </View>

      {items.length === 0 ? (
        <View style={styles.latestEmpty}>
          <Ionicons
            name={isBooking ? 'business-outline' : 'calendar-outline'}
            size={22}
            color={COLORS.muted}
          />
          <Text style={styles.latestEmptyText}>{emptyText}</Text>
        </View>
      ) : (
        items.map((item, index) => {
          const titleText = isBooking
            ? getBookingTitle(item, index)
            : getVisitTitle(item, index);

          const dateValue = isBooking ? getBookingDate(item) : getVisitDate(item);
          const icon = isBooking ? 'business-outline' : 'calendar-outline';
          const iconColor = isBooking ? COLORS.purple : COLORS.orange;
          const iconBg = isBooking ? COLORS.softPurple : COLORS.softOrange;

          return (
            <View
              key={`${titleText}-${index}`}
              style={[
                styles.latestRow,
                index !== items.length - 1 && styles.latestBorder,
              ]}
            >
              <View style={[styles.latestIcon, { backgroundColor: iconBg }]}>
                <Ionicons name={icon} size={16} color={iconColor} />
              </View>

              <View style={{ flex: 1 }}>
                <Text style={styles.latestItemTitle} numberOfLines={1}>
                  {titleText}
                </Text>
                <Text style={styles.latestItemMeta} numberOfLines={1}>
                  {getCustomerName(item)} • {formatDate(dateValue)}
                </Text>
              </View>
            </View>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },

  scrollBody: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 96,
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },

  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.white,
    marginRight: 8,
    borderWidth: 1,
    borderColor: COLORS.line,
  },

  brandWrap: {
    flex: 1,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },

  logo: {
    width: 145,
    height: 31,
  },

  bellBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
  },

  bellBadge: {
    position: 'absolute',
    right: 2,
    top: 1,
    minWidth: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: COLORS.red,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: COLORS.white,
    paddingHorizontal: 3,
  },

  bellBadgeText: {
    color: COLORS.white,
    fontSize: 8.5,
    fontWeight: '900',
  },

  heroCard: {
    backgroundColor: COLORS.deepNavy,
    borderRadius: 24,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#0F172A',
    shadowOpacity: 0.16,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 5,
  },

  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  managerAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
  },

  managerAvatarText: {
    color: COLORS.white,
    fontSize: 22,
    fontWeight: '900',
  },

  heroHello: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: '900',
  },

  heroSub: {
    color: '#D8E6FF',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 4,
    lineHeight: 17,
  },

  refreshBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.green,
  },

  heroStatsRow: {
    marginTop: 16,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.10)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },

  heroMiniStat: {
    flex: 1,
    alignItems: 'center',
  },

  heroMiniValue: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: '900',
  },

  heroMiniLabel: {
    color: '#D8E6FF',
    fontSize: 10.5,
    fontWeight: '800',
    marginTop: 2,
  },

  heroDivider: {
    width: 1,
    height: 34,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },

  metricGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 8,
  },

  metricCard: {
    width: '48.5%',
    minHeight: 96,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 18,
    backgroundColor: COLORS.white,
    paddingHorizontal: 11,
    paddingVertical: 12,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#0F172A',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },

  metricIcon: {
    width: 42,
    height: 42,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  metricInfo: {
    flex: 1,
  },

  metricLabel: {
    color: COLORS.navy,
    fontSize: 11,
    fontWeight: '900',
  },

  metricValue: {
    color: COLORS.navy,
    fontSize: 24,
    fontWeight: '900',
    marginTop: 2,
  },

  metricSub: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: '700',
    marginTop: 1,
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },

  sectionTitle: {
    color: COLORS.navy,
    fontSize: 15,
    fontWeight: '900',
  },

  sectionHint: {
    color: COLORS.muted,
    fontSize: 10.5,
    fontWeight: '800',
  },

  bookingVisitGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },

  bookingVisitCard: {
    width: '48.5%',
    borderRadius: 22,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 14,
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 3,
  },

  bookingVisitTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  bookingVisitIcon: {
    width: 46,
    height: 46,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },

  bookingVisitValue: {
    color: COLORS.navy,
    fontSize: 30,
    fontWeight: '900',
    marginTop: 12,
  },

  bookingVisitTitle: {
    color: COLORS.navy,
    fontSize: 14,
    fontWeight: '900',
    marginTop: 2,
  },

  bookingVisitSub: {
    color: COLORS.muted,
    fontSize: 10.5,
    fontWeight: '700',
    marginTop: 4,
    lineHeight: 15,
  },

  bookingVisitBtn: {
    minHeight: 30,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    paddingHorizontal: 8,
  },

  bookingVisitBtnText: {
    fontSize: 10.5,
    fontWeight: '900',
  },

  latestGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },

  latestCard: {
    width: '48.5%',
    borderRadius: 18,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 12,
  },

  latestHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },

  latestTitle: {
    color: COLORS.navy,
    fontSize: 12.5,
    fontWeight: '900',
  },

  latestViewAll: {
    color: COLORS.blue,
    fontSize: 10.5,
    fontWeight: '900',
  },

  latestEmpty: {
    minHeight: 72,
    alignItems: 'center',
    justifyContent: 'center',
  },

  latestEmptyText: {
    color: COLORS.muted,
    fontSize: 10.5,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 5,
    lineHeight: 15,
  },

  latestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },

  latestBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },

  latestIcon: {
    width: 30,
    height: 30,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },

  latestItemTitle: {
    color: COLORS.navy,
    fontSize: 11.5,
    fontWeight: '900',
  },

  latestItemMeta: {
    color: COLORS.muted,
    fontSize: 9.5,
    fontWeight: '700',
    marginTop: 2,
  },

  workflowBox: {
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 18,
    backgroundColor: COLORS.white,
    overflow: 'hidden',
    marginBottom: 16,
    shadowColor: '#0F172A',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },

  workflowRow: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
  },

  workflowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },

  workflowIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  workflowLabel: {
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: '900',
  },

  workflowSub: {
    color: COLORS.muted,
    fontSize: 10.5,
    fontWeight: '700',
    marginTop: 2,
  },

  workflowValue: {
    color: COLORS.navy,
    fontSize: 17,
    fontWeight: '900',
    marginRight: 8,
  },

  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 8,
  },

  quickAction: {
    width: '31.5%',
    minHeight: 94,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    paddingVertical: 12,
    marginBottom: 10,
    shadowColor: '#0F172A',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },

  quickIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },

  quickLabel: {
    color: COLORS.navy,
    fontSize: 10.8,
    lineHeight: 14,
    fontWeight: '900',
    textAlign: 'center',
  },

  viewAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.softBlue,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 12,
  },

  viewAllText: {
    color: COLORS.blue,
    fontSize: 10.5,
    fontWeight: '900',
    marginRight: 2,
  },

  teamRowWrap: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },

  memberCard: {
    width: '23%',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 16,
    paddingVertical: 11,
    paddingHorizontal: 4,
  },

  memberAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    marginBottom: 7,
    backgroundColor: COLORS.softBlue,
  },

  memberAvatarFallback: {
    width: 42,
    height: 42,
    borderRadius: 21,
    marginBottom: 7,
    backgroundColor: COLORS.softBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },

  memberAvatarText: {
    color: COLORS.navy,
    fontSize: 16,
    fontWeight: '900',
  },

  memberName: {
    color: COLORS.navy,
    fontSize: 10.5,
    fontWeight: '900',
    textAlign: 'center',
    maxWidth: 70,
  },

  scorePill: {
    marginTop: 5,
    backgroundColor: COLORS.softGreen,
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },

  memberScore: {
    color: COLORS.green,
    fontSize: 10,
    fontWeight: '900',
    textAlign: 'center',
  },

  emptyBox: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 18,
    padding: 18,
    alignItems: 'center',
    marginBottom: 20,
  },

  emptyTitle: {
    color: COLORS.navy,
    fontSize: 14,
    fontWeight: '900',
    marginTop: 8,
  },

  emptyText: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
});
