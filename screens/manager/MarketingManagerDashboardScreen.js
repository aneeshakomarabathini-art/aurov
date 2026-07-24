

import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
  Image,
  StyleSheet,
  StatusBar,
  RefreshControl,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '../../utils/appStorage';

import { useApp } from '../../context/AppContext';
import MarketingManagerBottomNavigation from '../../navigation/MarketingManagerBottomNavigation';
import { listMarketingExecutives, listManagerMarketingSubmissions } from '../../api/marketingWorkApi';
import { listManagerIssues } from '../../api/issuesApi';

const LOGO = require('../../assets/images/homelogo.png');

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
  EXECUTIVES: 'MM_EXECUTIVES',
  PDF_WORK: 'MM_PDF_WORK_ASSIGNMENTS',
  MANAGER_UPLOADS: 'MM_DAILY_EMPLOYEE_PDF_UPLOADS',
  EXECUTIVE_SUBMISSIONS: 'ME_SUBMITTED_COMPLETED_WORKS',
  EXECUTIVE_NOTIFICATIONS: 'MM_EXECUTIVE_NOTIFICATIONS',
  MANAGER_NOTIFICATIONS: 'MM_MANAGER_NOTIFICATIONS',

  LEAVES_1: 'MM_LEAVE_REQUESTS',
  LEAVES_2: 'MM_EXECUTIVE_LEAVES',
  LEAVES_3: 'ME_LEAVE_REQUESTS',
  LEAVES_4: 'MM_EXECUTIVE_LEAVE_REQUESTS',
  LEAVES_5: 'ME_EXECUTIVE_LEAVE_REQUESTS',

  ISSUES_1: 'MM_EXECUTIVE_ISSUES',
  ISSUES_2: 'ME_EXECUTIVE_ISSUES',
  // Admin-targeted issues are handled only in Operations Reports, not manager dashboards.
  ISSUES_3: null,
};

const BOOKING_KEYS = [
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
  'MMBookingScreen',
  'MMBookingsScreen',
  'MMBooking',
  'MMBookings',
  'MarketingManagerBookings',
];

const VISIT_ROUTE_CANDIDATES = [
  'MMVisitScreen',
  'MMVisitsScreen',
  'MMVisit',
  'MMVisits',
  'MarketingManagerVisits',
];

const ACTIONS = [
  {
    label: 'Add\nEmployee',
    icon: 'person-add-outline',
    route: 'MMAddExecutive',
    bg: COLORS.softGreen,
    color: COLORS.green,
  },
  {
    label: 'Assign PDF\nWork',
    icon: 'document-text-outline',
    route: 'MMAssignPDFWork',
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
    route: 'MMExecutiveIssues',
    bg: COLORS.softRed,
    color: COLORS.red,
  },
  {
    label: 'Monthly\nReport',
    icon: 'bar-chart-outline',
    route: 'MMMonthlyReportToAdmin',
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
    // Navigation state may not be ready.
  }

  return Array.from(names);
}

function safeNavigate(navigation, routeCandidates, params = {}) {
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
    navigation.navigate(targetRoute, params);
  } catch (error) {
    // Prevent navigator warning/crash.
  }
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

function extractArrayPayload(parsed) {
  if (Array.isArray(parsed)) return parsed;

  if (!parsed || typeof parsed !== 'object') return [];

  const possibleArrays = [
    parsed.items,
    parsed.data,
    parsed.records,
    parsed.employees,
    parsed.executives,
    parsed.bookings,
    parsed.visits,
    parsed.siteVisits,
    parsed.requests,
    parsed.tasks,
    parsed.assignments,
    parsed.notifications,
    parsed.uploads,
    parsed.dailyUploads,
    parsed.submissions,
    parsed.leaves,
    parsed.leaveRequests,
    parsed.issues,
    parsed.tickets,
  ].filter(Array.isArray);

  if (possibleArrays.length > 0) {
    return possibleArrays.sort((a, b) => b.length - a.length)[0];
  }

  return [];
}

async function readJsonArray(key) {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    return extractArrayPayload(parsed);
  } catch (error) {
    return [];
  }
}

async function readManyJson(keys) {
  const rows = [];

  for (const key of keys) {
    const data = await readJsonArray(key);

    rows.push(
      ...data.map((item, index) => ({
        ...item,
        sourceKey: key,
        sourceIndex: index,
      }))
    );
  }

  return rows;
}

function getUniqueKey(item, fallbackPrefix = 'ROW') {
  return toText(
    item?.employeeId ||
      item?.executiveId ||
      item?.id ||
      item?.taskId ||
      item?.assignmentId ||
      item?.submissionId ||
      item?.uploadId ||
      item?.bookingId ||
      item?.visitId ||
      item?.siteVisitId ||
      item?.requestId ||
      item?.issueId ||
      item?.leaveId ||
      `${item?.sourceKey || fallbackPrefix}-${item?.sourceIndex || ''}`,
    `${fallbackPrefix}-${Math.random().toString(36).slice(2)}`
  );
}

function mergeUnique(list, fallbackPrefix = 'ROW') {
  const map = new Map();

  list.filter(Boolean).forEach((item, index) => {
    const key = getUniqueKey(
      {
        ...item,
        sourceIndex: item?.sourceIndex ?? index,
      },
      fallbackPrefix
    );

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
  if (!value) return null;

  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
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

function isPendingReviewStatus(item) {
  const status = String(item?.status || '').toLowerCase();
  const reviewStatus = String(item?.reviewStatus || '').toLowerCase();

  // Exclude already-reviewed / approved / changes-requested states
  if (
    reviewStatus === 'reviewed' ||
    reviewStatus === 'approved' ||
    reviewStatus.includes('approved') ||
    reviewStatus.includes('changes requested')
  ) return false;

  return (
    status === 'submitted' ||
    status === 'uploaded' ||
    status.includes('pending review') ||
    (reviewStatus.includes('pending') && !reviewStatus.includes('approved')) ||
    (reviewStatus.includes('review') && reviewStatus !== 'reviewed')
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
    value.includes('pending') ||
    value.includes('progress')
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
    value.includes('completed') ||
    value.includes('verified')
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
    item?.dueDate ||
    item?.due ||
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
    item?.siteVisitDate ||
    item?.date ||
    item?.createdAt ||
    item?.bookedAt ||
    item?.updatedAt ||
    null
  );
}

function getBookingTitle(item, index) {
  const unit =
    item?.unitNumber ||
    item?.unitNo ||
    item?.plotNumber ||
    item?.flatNumber ||
    item?.villaNumber ||
    item?.unitName;

  const venture =
    item?.ventureName ||
    item?.projectName ||
    item?.plotName ||
    item?.project ||
    item?.title;

  if (venture && unit) return `${venture} • ${unit}`;
  if (venture) return venture;
  if (unit) return unit;

  return `Booking ${index + 1}`;
}

function getVisitTitle(item, index) {
  const unit =
    item?.unitNumber ||
    item?.unitNo ||
    item?.plotNumber ||
    item?.flatNumber ||
    item?.villaNumber ||
    item?.unitName;

  const venture =
    item?.ventureName ||
    item?.projectName ||
    item?.siteName ||
    item?.project ||
    item?.title;

  if (venture && unit) return `${venture} • ${unit}`;
  if (venture) return venture;
  if (unit) return unit;

  return `Site Visit ${index + 1}`;
}

function getCustomerName(item) {
  return (
    item?.customerName ||
    item?.name ||
    item?.userName ||
    item?.clientName ||
    item?.customer ||
    'Customer'
  );
}

function normalizeExecutive(item, index = 0) {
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
    `EMP-${index + 1}`;

  const role = item?.role || item?.designation || item?.department || 'Marketing Executive';

  return {
    ...item,
    id,
    employeeId: id,
    executiveId: item?.executiveId || id,
    name,
    employeeName: item?.employeeName || name,
    email: item?.email || '',
    phone: item?.phone || item?.mobile || '',
    role,
    department: item?.department || 'Marketing',
    designation: item?.designation || role,
    status: item?.active === false ? 'Inactive' : item?.status || 'Active',
    avatar:
      item?.avatar ||
      item?.photo ||
      item?.image ||
      item?.profileImage ||
      null,
  };
}

function isMarketingExecutive(employee) {
  const role = String(employee?.role || '').toLowerCase();
  const department = String(employee?.department || '').toLowerCase();
  const designation = String(employee?.designation || '').toLowerCase();

  if (String(employee?.status || '').toLowerCase() === 'inactive') return false;

  return (
    role.includes('marketing executive') ||
    designation.includes('marketing executive') ||
    (department.includes('marketing') && role.includes('executive')) ||
    (department.includes('marketing') && designation.includes('executive'))
  );
}

function getEmployeeScore(employee, assignments, submissions) {
  const employeeId = employee?.employeeId || employee?.id || employee?.executiveId;
  const employeeName = employee?.name || employee?.employeeName;

  const empAssignments = assignments.filter(item => {
    const targetId =
      item?.employeeId ||
      item?.assignedEmployeeId ||
      item?.executiveId ||
      item?.assignedToId;

    const targetName =
      item?.employeeName ||
      item?.assignedEmployeeName ||
      item?.executiveName ||
      item?.assignedToName;

    return targetId === employeeId || targetName === employeeName;
  });

  const empSubmissions = submissions.filter(item => {
    const targetId =
      item?.employeeId ||
      item?.executiveId ||
      item?.staffId ||
      item?.assignedEmployeeId;

    const targetName =
      item?.employeeName ||
      item?.executiveName ||
      item?.name ||
      item?.assignedEmployeeName;

    return targetId === employeeId || targetName === employeeName;
  });

  const total = Math.max(empAssignments.length, empSubmissions.length);

  if (total === 0) return 0;

  const submitted = empSubmissions.length;
  const completedAssignments = empAssignments.filter(item =>
    isSubmittedStatus(item?.status)
  ).length;

  return Math.min(
    100,
    Math.round(((submitted + completedAssignments) / (total * 2 || 1)) * 100)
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

export default function MarketingManagerDashboardScreen({ navigation }) {
  const app = useApp();

  const [storageRows, setStorageRows] = useState({
    executives: [],
    assignments: [],
    submissions: [],
    notifications: [],
    leaves: [],
    issues: [],
    bookings: [],
    visits: [],
  });

  const [refreshing, setRefreshing] = useState(false);

  const loadDashboardData = useCallback(async () => {
    setRefreshing(true);

    try {
      const remoteExecutives = await listMarketingExecutives().catch(() => null);
      const executiveRows = remoteExecutives?.ok && Array.isArray(remoteExecutives.data)
        ? remoteExecutives.data
        : await readJsonArray(STORAGE_KEYS.EXECUTIVES);
      const workRows = await readJsonArray(STORAGE_KEYS.PDF_WORK);

      // Fetch real submission counts from backend (role-isolated by managerId)
      let submissionRows = [];
      try {
        const backendSubmissions = await listManagerMarketingSubmissions();
        if (backendSubmissions.ok && Array.isArray(backendSubmissions.data) && backendSubmissions.data.length > 0) {
          submissionRows = backendSubmissions.data;
        } else {
          const managerUploads = await readJsonArray(STORAGE_KEYS.MANAGER_UPLOADS);
          const executiveSubmissions = await readJsonArray(STORAGE_KEYS.EXECUTIVE_SUBMISSIONS);
          submissionRows = [...managerUploads, ...executiveSubmissions];
        }
      } catch (_e) {
        const managerUploads = await readJsonArray(STORAGE_KEYS.MANAGER_UPLOADS);
        const executiveSubmissions = await readJsonArray(STORAGE_KEYS.EXECUTIVE_SUBMISSIONS);
        submissionRows = [...managerUploads, ...executiveSubmissions];
      }

      const executiveNotifications = await readJsonArray(
        STORAGE_KEYS.EXECUTIVE_NOTIFICATIONS
      );

      const managerNotifications = await readJsonArray(
        STORAGE_KEYS.MANAGER_NOTIFICATIONS
      );

      const leaveRows1 = await readJsonArray(STORAGE_KEYS.LEAVES_1);
      const leaveRows2 = await readJsonArray(STORAGE_KEYS.LEAVES_2);
      const leaveRows3 = await readJsonArray(STORAGE_KEYS.LEAVES_3);
      const leaveRows4 = await readJsonArray(STORAGE_KEYS.LEAVES_4);
      const leaveRows5 = await readJsonArray(STORAGE_KEYS.LEAVES_5);

      // Fetch real issue count from backend; fall back to AsyncStorage
      let issueRows = [];
      try {
        const backendIssues = await listManagerIssues();
        if (backendIssues.ok && Array.isArray(backendIssues.data) && backendIssues.data.length > 0) {
          issueRows = backendIssues.data;
        } else {
          const issueRows1 = await readJsonArray(STORAGE_KEYS.ISSUES_1);
          const issueRows2 = await readJsonArray(STORAGE_KEYS.ISSUES_2);
          const issueRows3 = STORAGE_KEYS.ISSUES_3 ? await readJsonArray(STORAGE_KEYS.ISSUES_3) : [];
          issueRows = [...issueRows1, ...issueRows2, ...issueRows3];
        }
      } catch (_e) {
        const issueRows1 = await readJsonArray(STORAGE_KEYS.ISSUES_1);
        const issueRows2 = await readJsonArray(STORAGE_KEYS.ISSUES_2);
        const issueRows3 = STORAGE_KEYS.ISSUES_3 ? await readJsonArray(STORAGE_KEYS.ISSUES_3) : [];
        issueRows = [...issueRows1, ...issueRows2, ...issueRows3];
      }

      const bookingRows = await readManyJson(BOOKING_KEYS);
      const visitRows = await readManyJson(VISIT_KEYS);

      setStorageRows({
        executives: executiveRows,
        assignments: workRows,
        submissions: submissionRows,
        notifications: [...executiveNotifications, ...managerNotifications],
        leaves: [
          ...leaveRows1,
          ...leaveRows2,
          ...leaveRows3,
          ...leaveRows4,
          ...leaveRows5,
        ],
        issues: issueRows,
        bookings: bookingRows,
        visits: visitRows,
      });
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDashboardData();
    }, [loadDashboardData])
  );

  const live = useMemo(() => {
    const contextEmployees = Array.isArray(app?.employees) ? app.employees : [];
    const contextAssignments = Array.isArray(app?.workAssignments)
      ? app.workAssignments
      : [];
    const contextSubmissions = Array.isArray(app?.submittedWorks)
      ? app.submittedWorks
      : [];
    const contextDailyUploads = Array.isArray(app?.dailyUploads)
      ? app.dailyUploads
      : [];
    const contextNotifications = Array.isArray(app?.notifications)
      ? app.notifications
      : [];
    const contextLeaves = Array.isArray(app?.leaveRequests)
      ? app.leaveRequests
      : [];
    const contextIssues = Array.isArray(app?.issueRequests)
      ? app.issueRequests
      : [];
    const contextBookings = Array.isArray(app?.bookings) ? app.bookings : [];
    const contextVisits = Array.isArray(app?.siteVisits) ? app.siteVisits : [];

    const executives = mergeUnique(
      [...contextEmployees, ...storageRows.executives].map(normalizeExecutive),
      'EMP'
    ).filter(isMarketingExecutive);

    const assignments = mergeUnique(
      [...contextAssignments, ...storageRows.assignments],
      'TASK'
    );

    const submissions = mergeUnique(
      [
        ...contextSubmissions,
        ...contextDailyUploads,
        ...storageRows.submissions,
      ],
      'SUBMISSION'
    );

    const notifications = mergeUnique(contextNotifications, 'NOTIFICATION');

    const leaves = mergeUnique([...contextLeaves, ...storageRows.leaves], 'LEAVE');

    const issues = mergeUnique([...contextIssues, ...storageRows.issues], 'ISSUE');

    const bookings = mergeUnique(
      [...contextBookings, ...storageRows.bookings],
      'BOOKING'
    );

    const visits = mergeUnique(
      [...contextVisits, ...storageRows.visits],
      'VISIT'
    );

    return {
      executives,
      assignments,
      submissions,
      notifications,
      leaves,
      issues,
      bookings,
      visits,
    };
  }, [app, storageRows]);

  const totalExecutives = live.executives.length;

  const assignedToday = live.assignments.filter(item =>
    isToday(getTaskDate(item))
  ).length;

  const workSubmitted = live.submissions.length;

  const pendingReview = live.submissions.filter(item =>
    isPendingReviewStatus(item)
  ).length;

  const openLeaves = live.leaves.filter(item =>
    isOpenLeaveStatus(item?.status)
  ).length;

  const openIssues = live.issues.filter(item =>
    isOpenIssueStatus(item?.status)
  ).length;

  const unreadNotifications = live.notifications.filter(
    item => item?.read !== true
  ).length;

  const totalBookings = live.bookings.length;

  const todayBookings = live.bookings.filter(item =>
    isToday(getBookingDate(item))
  ).length;

  const pendingBookings = live.bookings.filter(item =>
    isPendingBookingStatus(item?.status || item?.bookingStatus)
  ).length;

  const confirmedBookings = live.bookings.filter(item =>
    isConfirmedBookingStatus(item?.status || item?.bookingStatus)
  ).length;

  const totalVisits = live.visits.length;

  const todayVisits = live.visits.filter(item =>
    isToday(getVisitDate(item))
  ).length;

  const pendingVisits = live.visits.filter(item =>
    isPendingVisitStatus(item?.status)
  ).length;

  const completedVisits = live.visits.filter(item =>
    isCompletedVisitStatus(item?.status)
  ).length;

  const latestBookings = [...live.bookings]
    .sort((a, b) => {
      const first = safeDate(getBookingDate(a))?.getTime() || 0;
      const second = safeDate(getBookingDate(b))?.getTime() || 0;
      return second - first;
    })
    .slice(0, 3);

  const latestVisits = [...live.visits]
    .sort((a, b) => {
      const first = safeDate(getVisitDate(a))?.getTime() || 0;
      const second = safeDate(getVisitDate(b))?.getTime() || 0;
      return second - first;
    })
    .slice(0, 3);

  const teamSnapshot = live.executives
    .map(item => ({
      ...item,
      score: getEmployeeScore(item, live.assignments, live.submissions),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);

  const metrics = [
    {
      label: 'Executives',
      value: String(totalExecutives),
      sub: 'Total Team',
      icon: 'people-outline',
      bg: COLORS.softBlue,
      color: COLORS.blue,
      route: 'MMExecutiveList',
    },
    {
      label: 'Bookings',
      value: String(totalBookings),
      sub: `${todayBookings} today • ${pendingBookings} pending`,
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
      icon: 'clipboard-outline',
      bg: COLORS.softBlue,
      color: COLORS.blue,
      route: 'MMAssignPDFWork',
    },
    {
      label: 'Pending Review',
      value: String(pendingReview),
      sub: 'Submissions',
      icon: 'time-outline',
      bg: COLORS.softGreen,
      color: COLORS.green,
      route: 'MMSubmittedWorkReview',
    },
    {
      label: 'Open Issues',
      value: String(openIssues),
      sub: 'Executive',
      icon: 'alert-circle-outline',
      bg: COLORS.softRed,
      color: COLORS.red,
      route: 'MMExecutiveIssues',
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
      value: String(live.assignments.length),
      sub: 'Tap to assign or review tasks',
      icon: 'document-text-outline',
      color: COLORS.blue,
      bg: COLORS.softBlue,
      route: 'MMAssignPDFWork',
    },
    {
      label: 'Work Submitted',
      value: String(workSubmitted),
      sub: `${pendingReview} waiting for review`,
      icon: 'checkmark-circle-outline',
      color: COLORS.green,
      bg: COLORS.softGreen,
      route: 'MMSubmittedWorkReview',
    },
    {
      label: 'Leave Requests',
      value: String(openLeaves),
      sub: 'Open leave approvals',
      icon: 'calendar-clear-outline',
      color: COLORS.orange,
      bg: COLORS.softOrange,
      route: 'MMLeaveRequests',
    },
    {
      label: 'Executive Issues',
      value: String(openIssues),
      sub: 'Open issues reported by team',
      icon: 'alert-circle-outline',
      color: COLORS.red,
      bg: COLORS.softRed,
      route: 'MMExecutiveIssues',
    },
  ];

  function handleBack() {
    if (navigation?.canGoBack?.()) {
      navigation.goBack();
      return;
    }

    navigation?.navigate?.('Login');
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.bg} />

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
            onPress={handleBack}
          >
            <Ionicons name="arrow-back" size={18} color={COLORS.navy} />
          </TouchableOpacity>

          <View style={styles.brandWrap}>
            <Image source={LOGO} style={styles.logo} resizeMode="contain" />
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.bellBtn}
            onPress={() =>
              safeNavigate(navigation, 'MarketingManagerNotifications')
            }
          >
            <Ionicons
              name="notifications-outline"
              size={21}
              color={COLORS.navy}
            />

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
              <Text style={styles.managerAvatarText}>M</Text>
            </View>

            <View style={styles.heroTextWrap}>
              <Text style={styles.heroHello}>Hello, Marketing Manager</Text>
              <Text style={styles.heroSub}>
                Track real bookings, site visits, team work and executive requests.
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
              key={item.label}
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
              key={item.label}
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

              <View style={styles.workflowTextWrap}>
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
            onPress={() => safeNavigate(navigation, 'MMExecutiveList')}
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
              Add employee first. Then this dashboard will show actual team and
              performance counts.
            </Text>
          </View>
        ) : (
          <View style={styles.teamRowWrap}>
            {teamSnapshot.map(member => (
              <TouchableOpacity
                key={member.employeeId || member.id}
                activeOpacity={0.85}
                style={styles.memberCard}
                onPress={() =>
                  safeNavigate(navigation, 'MMExecutivePerformance', {
                    executiveId: member.employeeId || member.id,
                  })
                }
              >
                {isImageUri(member.avatar) ? (
                  <Image
                    source={{ uri: member.avatar || 'https://placehold.co/160x160/EAF8F7/082B5F/png?text=AR'  }}
                    style={styles.memberAvatar}
                  />
                ) : (
                  <View style={styles.memberAvatarFallback}>
                    <Text style={styles.memberAvatarText}>
                      {String(member.name || 'E').charAt(0).toUpperCase()}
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

      <MarketingManagerBottomNavigation navigation={navigation} active="Home" />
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

              <View style={styles.latestTextWrap}>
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

  heroTextWrap: {
    flex: 1,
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

  latestTextWrap: {
    flex: 1,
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

  workflowTextWrap: {
    flex: 1,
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
    flexWrap: 'wrap',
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
    marginBottom: 10,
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