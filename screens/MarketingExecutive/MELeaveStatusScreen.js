

import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '../../utils/appStorage';
import { listMyLeaves } from '../../api/leavesApi';

import { useApp } from '../../context/AppContext';

import {
  ExecutiveScreen,
  Card,
  COLORS,
} from './MECommon';

const STORAGE_KEYS = {
  EXECUTIVE_LEAVES: 'ME_EXECUTIVE_LEAVE_REQUESTS',
  MANAGER_LEAVES: 'MM_EXECUTIVE_LEAVE_REQUESTS',
  ADMIN_LEAVES: 'ADMIN_EXECUTIVE_LEAVE_REQUESTS',

  MANAGER_LEAVE_REVIEWS: 'MM_EXECUTIVE_LEAVE_REVIEWS',
  ADMIN_LEAVE_REVIEWS: 'ADMIN_EXECUTIVE_LEAVE_REVIEWS',
  EXECUTIVE_LEAVE_REVIEWS: 'ME_EXECUTIVE_LEAVE_REVIEWS',
};

const LEAVE_KEYS = [
  'ME_EXECUTIVE_LEAVE_REQUESTS',
  'MM_EXECUTIVE_LEAVE_REQUESTS',
  'ADMIN_EXECUTIVE_LEAVE_REQUESTS',
  'ME_LEAVE_REQUESTS',
  'EXECUTIVE_LEAVE_REQUESTS',
  'MARKETING_EXECUTIVE_LEAVE_REQUESTS',
  'EMPLOYEE_LEAVE_REQUESTS',
];

const REVIEW_KEYS = [
  'MM_EXECUTIVE_LEAVE_REVIEWS',
  'ADMIN_EXECUTIVE_LEAVE_REVIEWS',
  'ME_EXECUTIVE_LEAVE_REVIEWS',
  'EXECUTIVE_LEAVE_REVIEWS',
  'LEAVE_REQUEST_REVIEWS',
];

const USER_KEYS = [
  'ME_CURRENT_USER',
  'CURRENT_USER',
  'LOGGED_IN_EMPLOYEE',
  'AUTH_EMPLOYEE',
  'MM_LOGGED_EMPLOYEE',
  'STAFF_USER',
  'EMPLOYEE_PROFILE',
];

const FILTERS = ['All', 'Pending', 'Hold', 'Approved', 'Rejected'];

const UI = {
  navy: COLORS.navy || '#082B5F',
  green: COLORS.green || '#00A86B',
  white: COLORS.white || '#FFFFFF',
  muted: COLORS.muted || '#6B7890',
  text: COLORS.text || '#24314D',
  line: COLORS.line || '#E5EAF2',
  blue: COLORS.blue || '#0C65A8',
  red: COLORS.red || '#D92D20',
  orange: COLORS.orange || '#F57C00',
  purple: COLORS.purple || '#7C3AED',
  softBlue: COLORS.softBlue || '#EAF4FF',
  softGreen: COLORS.softGreen || '#EAF8F0',
  softRed: COLORS.softRed || '#FDECEC',
  softOrange: COLORS.softOrange || '#FFF4E5',
  softPurple: COLORS.softPurple || '#F3E8FF',
};

function toText(value, fallback = '') {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';

  if (typeof value === 'object') {
    return (
      value.name ||
      value.employeeName ||
      value.executiveName ||
      value.title ||
      value.label ||
      value.status ||
      value.id ||
      fallback
    );
  }

  return String(value);
}

function cleanText(value, fallback = '') {
  const text = toText(value, fallback).trim();
  return text || fallback;
}

function pad(value) {
  return String(value).padStart(2, '0');
}

function makeDateKey(dateValue = new Date()) {
  const date = dateValue instanceof Date ? dateValue : new Date(dateValue);

  if (Number.isNaN(date.getTime())) {
    const today = new Date();

    return `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(
      today.getDate()
    )}`;
  }

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}`;
}

function getTodayKey() {
  return makeDateKey(new Date());
}

function normalizeDateKey(value) {
  const text = String(value || '').trim();

  const direct = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);

  if (direct) {
    return `${direct[1]}-${pad(direct[2])}-${pad(direct[3])}`;
  }

  const slash = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);

  if (slash) {
    return `${slash[3]}-${pad(slash[2])}-${pad(slash[1])}`;
  }

  const date = new Date(value);

  if (!Number.isNaN(date.getTime())) {
    return makeDateKey(date);
  }

  return '';
}

function safeDate(value) {
  if (!value) return null;

  const normalized = normalizeDateKey(value);

  if (!normalized) return null;

  const date = new Date(normalized);

  return Number.isNaN(date.getTime()) ? null : date;
}

function safeDateTime(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
}

function formatDateLabel(value) {
  const date = safeDate(value);

  if (!date) return cleanText(value, '-');

  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateTime(value) {
  const date = safeDateTime(value);

  if (!date) return '-';

  const dateText = date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const timeText = date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return `${dateText} • ${timeText}`;
}

function calculateDays(fromDate, toDate) {
  const start = safeDate(fromDate);
  const end = safeDate(toDate);

  if (!start || !end) return 0;

  const startTime = new Date(
    start.getFullYear(),
    start.getMonth(),
    start.getDate()
  ).getTime();

  const endTime = new Date(
    end.getFullYear(),
    end.getMonth(),
    end.getDate()
  ).getTime();

  if (endTime < startTime) return 0;

  return Math.floor((endTime - startTime) / 86400000) + 1;
}

function extractArrayPayload(parsed) {
  if (Array.isArray(parsed)) return parsed;
  if (!parsed || typeof parsed !== 'object') return [];

  const possibleArrays = [
    parsed.leaves,
    parsed.leaveRequests,
    parsed.requests,
    parsed.items,
    parsed.data,
    parsed.records,
    parsed.rows,
  ].filter(Array.isArray);

  if (possibleArrays.length === 0) return [];

  return possibleArrays.sort((a, b) => b.length - a.length)[0];
}

async function readJsonArray(key) {
  try {
    const raw = await AsyncStorage.getItem(key);

    if (!raw) return [];

    const parsed = JSON.parse(raw);
    const array = extractArrayPayload(parsed);

    return Array.isArray(array) ? array : [];
  } catch (error) {
    return [];
  }
}

async function readJsonObject(key) {
  try {
    const raw = await AsyncStorage.getItem(key);

    if (!raw) return {};

    const parsed = JSON.parse(raw);

    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed
      : {};
  } catch (error) {
    return {};
  }
}

async function readCurrentUserFromStorage() {
  try {
    const entries = await AsyncStorage.multiGet(USER_KEYS);

    for (const [, raw] of entries) {
      if (!raw) continue;

      try {
        const parsed = JSON.parse(raw);

        if (parsed && typeof parsed === 'object') {
          return parsed.user || parsed.employee || parsed.profile || parsed;
        }
      } catch (error) {
        // Ignore invalid local user json.
      }
    }

    return null;
  } catch (error) {
    return null;
  }
}

async function readAllLeaveRows() {
  try {
    const allKeys = await AsyncStorage.getAllKeys();

    const dynamicKeys = allKeys.filter(key => {
      const value = String(key || '').toLowerCase();

      return (
        value.includes('leave') ||
        value.includes('attendance_request') ||
        value.includes('time_off')
      );
    });

    const finalKeys = Array.from(new Set([...LEAVE_KEYS, ...dynamicKeys]));
    const entries = await AsyncStorage.multiGet(finalKeys);
    const rows = [];

    entries.forEach(([key, raw]) => {
      if (!raw) return;

      try {
        const parsed = JSON.parse(raw);
        const array = extractArrayPayload(parsed);

        array.forEach((item, index) => {
          if (looksLikeLeave(item)) {
            rows.push({
              ...item,
              sourceKey: item.sourceKey || key,
              sourceIndex: item.sourceIndex ?? index,
            });
          }
        });
      } catch (error) {
        // Ignore corrupted local rows.
      }
    });

    return rows;
  } catch (error) {
    return [];
  }
}

async function readAllReviewMaps() {
  const maps = await Promise.all(REVIEW_KEYS.map(key => readJsonObject(key)));

  return maps.reduce(
    (acc, item) => ({
      ...acc,
      ...item,
    }),
    {}
  );
}

function looksLikeLeave(item = {}) {
  return Boolean(
    item.leaveId ||
      item.leaveKey ||
      item.leaveType ||
      item.type ||
      item.fromDate ||
      item.toDate ||
      item.startDate ||
      item.endDate ||
      item.reason
  );
}

// function normalizeStatus(status) {
//   const value = String(status || '').toLowerCase();

//   if (
//     value.includes('approved') ||
//     value.includes('accepted') ||
//     value.includes('granted') ||
//     value.includes('resolved')
//   ) {
//     return 'Approved';
//   }

//   if (
//     value.includes('rejected') ||
//     value.includes('declined') ||
//     value.includes('cancelled') ||
//     value.includes('denied')
//   ) {
//     return 'Rejected';
//   }

//   return 'Pending';
// }
function normalizeStatus(status) {
  const value = String(status || '').toLowerCase();

  if (
    value.includes('approved') ||
    value.includes('accepted') ||
    value.includes('granted') ||
    value.includes('resolved')
  ) {
    return 'Approved';
  }

  if (
    value.includes('rejected') ||
    value.includes('declined') ||
    value.includes('cancelled') ||
    value.includes('denied')
  ) {
    return 'Rejected';
  }

  if (
    value.includes('hold') ||
    value.includes('on hold') ||
    value.includes('paused')
  ) {
    return 'Hold';
  }

  return 'Pending';
}
function getEmployeeIdFromItem(item = {}) {
  return cleanText(
    item.employeeId ||
      item.executiveId ||
      item.staffId ||
      item.reportedById ||
      item.userId ||
      item.createdById,
    ''
  );
}

function getEmployeeNameFromItem(item = {}) {
  return cleanText(
    item.employeeName ||
      item.executiveName ||
      item.reportedBy ||
      item.reportedByName ||
      item.name ||
      item.userName ||
      item.createdBy,
    'Executive'
  );
}

function getLeaveId(item = {}, index = 0) {
  return cleanText(
    item.leaveId ||
      item.id ||
      item.requestId ||
      item.applicationId,
    `LEAVE-${index + 1}`
  );
}

function normalizeSendTo(value) {
  const text = cleanText(value, 'Manager').toLowerCase();

  if (text.includes('admin')) return 'Admin';
  return 'Manager';
}

function getMatchingReview(leave, rawItem, reviewMap) {
  const leaveId = leave.leaveId || leave.id;
  const employeeId = leave.employeeId || leave.executiveId;

  const candidates = [
    leave.reviewKey,
    rawItem.reviewKey,
    leave.leaveKey,
    rawItem.leaveKey,
    leaveId,
    `${leaveId}|${employeeId}`,
    `${leaveId}|${employeeId}|${leave.createdAt}`,
    `${leaveId}|${employeeId}|${leave.dateKey}`,
    `${STORAGE_KEYS.EXECUTIVE_LEAVES}|${leaveId}|${employeeId}`,
    `${STORAGE_KEYS.MANAGER_LEAVES}|${leaveId}|${employeeId}`,
    `${STORAGE_KEYS.ADMIN_LEAVES}|${leaveId}|${employeeId}`,
  ]
    .map(item => cleanText(item, ''))
    .filter(Boolean);

  for (const key of candidates) {
    if (reviewMap?.[key]) return reviewMap[key];
  }

  return null;
}

function normalizeLeave(item = {}, index = 0, reviewMap = {}) {
  const createdAt =
    item.createdAt ||
    item.requestedAt ||
    item.submittedAt ||
    item.updatedAt ||
    new Date().toISOString();

  const employeeId = cleanText(
    getEmployeeIdFromItem(item),
    ''
  );

  const employeeName = cleanText(
    getEmployeeNameFromItem(item),
    'Executive'
  );

  const leaveId = getLeaveId(item, index);

  const fromDate = normalizeDateKey(
    item.fromDate ||
      item.startDate ||
      item.leaveFrom ||
      item.date ||
      getTodayKey()
  );

  const toDate = normalizeDateKey(
    item.toDate ||
      item.endDate ||
      item.leaveTo ||
      fromDate ||
      getTodayKey()
  );

  const daysNumber = calculateDays(fromDate, toDate);
  const sendTo = normalizeSendTo(item.sendTo || item.sentTo || item.to);

  const leave = {
    ...item,
    id: cleanText(item.id || leaveId, leaveId),
    leaveId,
    leaveKey: cleanText(
      item.leaveKey,
      `${item.sourceKey || STORAGE_KEYS.EXECUTIVE_LEAVES}|${leaveId}|${employeeId}`
    ),

    executiveId: employeeId,
    employeeId,
    staffId: item.staffId || employeeId,

    executiveName: employeeName,
    employeeName,
    reportedBy: employeeName,

    executiveRole: cleanText(
      item.executiveRole ||
        item.employeeRole ||
        item.role ||
        item.designation,
      'Marketing Executive'
    ),

    phone: cleanText(item.phone || item.mobile || item.contact, ''),
    email: cleanText(item.email || item.employeeEmail, ''),

    sendTo,
    sentTo: sendTo,
    to: sendTo,

    leaveType: cleanText(
      item.leaveType ||
        item.type ||
        item.requestType,
      'Casual Leave'
    ),

    type: cleanText(
      item.type ||
        item.leaveType ||
        item.requestType,
      'Casual Leave'
    ),

    fromDate: fromDate || getTodayKey(),
    toDate: toDate || fromDate || getTodayKey(),
    days: cleanText(
      item.days,
      daysNumber > 0 ? `${daysNumber} day${daysNumber > 1 ? 's' : ''}` : '1 day'
    ),

    daysCount: daysNumber > 0 ? daysNumber : 1,

    reason: cleanText(
      item.reason ||
        item.message ||
        item.description ||
        item.note,
      'No reason provided.'
    ),

    message: cleanText(
      item.message ||
        item.reason ||
        item.description ||
        item.note,
      'No reason provided.'
    ),

    createdAt,
    requestedAt: cleanText(item.requestedAt || createdAt, createdAt),
    updatedAt: cleanText(item.updatedAt || ''),
    dateKey: cleanText(item.dateKey || normalizeDateKey(createdAt), getTodayKey()),
    status: normalizeStatus(item.status),
    managerNote: cleanText(item.managerNote || item.note || ''),
    adminNote: cleanText(item.adminNote || ''),
    response: cleanText(item.response || item.reply || ''),
    sourceKey: item.sourceKey || STORAGE_KEYS.EXECUTIVE_LEAVES,
  };

  const review = getMatchingReview(leave, item, reviewMap);

  if (review) {
    leave.status = normalizeStatus(review.status || leave.status);
    leave.managerNote = cleanText(
      review.managerNote ||
        review.note ||
        review.response ||
        review.remarks,
      leave.managerNote
    );
    leave.adminNote = cleanText(
      review.adminNote ||
        review.adminResponse,
      leave.adminNote
    );
    leave.response = cleanText(
      review.response ||
        review.managerNote ||
        review.adminNote ||
        review.note ||
        review.remarks,
      leave.response
    );
    leave.updatedAt = cleanText(
      review.updatedAt ||
        review.reviewedAt ||
        review.createdAt,
      leave.updatedAt
    );
  }

  return leave;
}

function mergeLeaves(list, reviewMap = {}) {
  const map = new Map();

  list.filter(Boolean).forEach((item, index) => {
    const normalized = normalizeLeave(item, index, reviewMap);
    const key = `${normalized.leaveId}|${normalized.employeeId}`;

    if (!map.has(key)) {
      map.set(key, normalized);
      return;
    }

    const old = map.get(key);

    map.set(key, {
      ...old,
      ...normalized,
      status:
        normalized.status !== 'Pending'
          ? normalized.status
          : old.status || normalized.status,
      response: normalized.response || old.response,
      managerNote: normalized.managerNote || old.managerNote,
      adminNote: normalized.adminNote || old.adminNote,
      updatedAt: normalized.updatedAt || old.updatedAt,
    });
  });

  return Array.from(map.values()).sort((a, b) => {
    const first = new Date(a.createdAt).getTime() || 0;
    const second = new Date(b.createdAt).getTime() || 0;

    return second - first;
  });
}

function getUserMatchKeys(currentUser = {}) {
  return {
    userId: cleanText(
      currentUser.employeeId ||
        currentUser.executiveId ||
        currentUser.staffId ||
        currentUser.id ||
        currentUser.userId ||
        currentUser.loginId,
      ''
    ),
    userEmail: cleanText(
      currentUser.email ||
        currentUser.employeeEmail,
      ''
    ).toLowerCase(),
    userName: cleanText(
      currentUser.name ||
        currentUser.employeeName ||
        currentUser.executiveName ||
        currentUser.fullName,
      ''
    ).toLowerCase(),
  };
}

function matchCurrentUser(item, currentUser) {
  if (!currentUser) return true;

  const { userId, userEmail, userName } = getUserMatchKeys(currentUser);

  if (!userId && !userEmail && !userName) return true;

  const itemEmployeeId = cleanText(
    item.employeeId ||
      item.executiveId ||
      item.staffId,
    ''
  );

  const itemEmail = cleanText(
    item.email ||
      item.employeeEmail,
    ''
  ).toLowerCase();

  const itemName = cleanText(
    item.employeeName ||
      item.executiveName ||
      item.reportedBy,
    ''
  ).toLowerCase();

  if (userId && itemEmployeeId && userId === itemEmployeeId) return true;
  if (userEmail && itemEmail && userEmail === itemEmail) return true;
  if (userName && itemName && userName === itemName) return true;

  return false;
}

function applyFilter(item, filter) {
  if (filter === 'All') return true;
  return normalizeStatus(item.status) === filter;
}

function statusColors(status) {
  const value = normalizeStatus(status);

  if (value === 'Approved') {
    return {
      bg: UI.softGreen,
      color: UI.green,
      icon: 'checkmark-circle-outline',
    };
  }

  if (value === 'Rejected') {
    return {
      bg: UI.softRed,
      color: UI.red,
      icon: 'close-circle-outline',
    };
  }

  return {
    bg: UI.softOrange,
    color: UI.orange,
    icon: 'time-outline',
  };
}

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
            route.state.routeNames.forEach(childName => names.add(childName));
          }

          if (Array.isArray(route?.state?.routes)) {
            route.state.routes.forEach(childRoute => {
              if (childRoute?.name) names.add(childRoute.name);
            });
          }
        });
      }

      nav = nav.getParent?.();
    }
  } catch (error) {
    // Ignore navigation state errors.
  }

  return Array.from(names);
}

function safeNavigate(navigation, routeCandidates, params = {}) {
  if (!navigation?.navigate || !routeCandidates) return false;

  const candidates = Array.isArray(routeCandidates)
    ? routeCandidates
    : [routeCandidates];

  const routeNames = getRouteNames(navigation);

  const targetRoute =
    routeNames.length === 0
      ? candidates[0]
      : candidates.find(route => routeNames.includes(route));

  if (!targetRoute) return false;

  try {
    navigation.navigate(targetRoute, params);
    return true;
  } catch (error) {
    return false;
  }
}

export default function MELeaveStatusScreen({ navigation }) {
  const app = useApp();

  const [storageLeaves, setStorageLeaves] = useState([]);
  const [reviewMap, setReviewMap] = useState({});
  const [currentUser, setCurrentUser] = useState(null);
  const [activeFilter, setActiveFilter] = useState('All');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const appUser = useMemo(() => {
    return (
      app?.currentUser ||
      app?.user ||
      app?.employee ||
      app?.profile ||
      app?.profiles?.employee ||
      app?.authUser ||
      null
    );
  }, [app]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setMessage('');

    try {
      const [leaveRows, reviews, backendLeavesResult, storedUser] = await Promise.all([
        readAllLeaveRows(),
        readAllReviewMaps(),
        listMyLeaves(),
        readCurrentUserFromStorage(),
      ]);

      const backendLeaves = backendLeavesResult && backendLeavesResult.ok && Array.isArray(backendLeavesResult.data)
        ? backendLeavesResult.data
        : [];

      setStorageLeaves([...backendLeaves, ...leaveRows]);
      setReviewMap(reviews);
      setCurrentUser(storedUser);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const leaves = useMemo(() => {
    const contextLeaves = [
      ...(Array.isArray(app?.leaveRequests) ? app.leaveRequests : []),
      ...(Array.isArray(app?.leaves) ? app.leaves : []),
      ...(Array.isArray(app?.executiveLeaves) ? app.executiveLeaves : []),
    ].map((item, index) => ({
      ...item,
      sourceKey: item.sourceKey || 'APP_CONTEXT_LEAVES',
      sourceIndex: item.sourceIndex ?? index,
    }));

    const userForMatch = appUser || currentUser;

    return mergeLeaves([...contextLeaves, ...storageLeaves], reviewMap).filter(
      item => matchCurrentUser(item, userForMatch)
    );
  }, [
    app?.leaveRequests,
    app?.leaves,
    app?.executiveLeaves,
    appUser,
    currentUser,
    reviewMap,
    storageLeaves,
  ]);

  const filteredLeaves = useMemo(() => {
    return leaves.filter(item => applyFilter(item, activeFilter));
  }, [activeFilter, leaves]);

  const summary = useMemo(() => {
    return leaves.reduce(
      (acc, item) => {
        const status = normalizeStatus(item.status);

        acc.total += 1;

        if (status === 'Approved') acc.approved += 1;
        else if (status === 'Rejected') acc.rejected += 1;
        else acc.pending += 1;

        return acc;
      },
      {
        total: 0,
        pending: 0,
        approved: 0,
        rejected: 0,
      }
    );
  }, [leaves]);

  function getFilterCount(filter) {
    return leaves.filter(item => applyFilter(item, filter)).length;
  }

  function goApplyLeave() {
    const opened = safeNavigate(
      navigation,
      ['MELeaveIssue', 'MELeaveIssueScreen'],
      { openSection: 'leave' }
    );

    if (!opened) {
      setMessage('MELeaveIssue route missing in App.js.');
    }
  }

  return (
    <ExecutiveScreen
      navigation={navigation}
      title="My Leave Requests"
      subtitle="Track your leave applications and approvals."
      active="Leave"
    >
      {message ? (
        <View style={localStyles.messageBox}>
          <Ionicons
            name="information-circle-outline"
            size={18}
            color={UI.green}
          />
          <Text style={localStyles.messageText}>{message}</Text>
        </View>
      ) : null}

      <Card>
        <View style={localStyles.headerRow}>
          <View style={localStyles.headerTextWrap}>
            <Text style={localStyles.sectionTitle}>Leave Approval Summary</Text>
            <Text style={localStyles.subTitle}>
              Status updates from manager or admin.
            </Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            style={localStyles.refreshButton}
            onPress={loadData}
            disabled={loading}
          >
            <Ionicons
              name={loading ? 'hourglass-outline' : 'refresh-outline'}
              size={20}
              color={UI.green}
            />
          </TouchableOpacity>
        </View>

        <View style={localStyles.summaryRow}>
          <SummaryItem
            icon="calendar-outline"
            label="Total"
            value={summary.total}
            color={UI.blue}
            bg={UI.softBlue}
          />

          <SummaryItem
            icon="time-outline"
            label="Pending"
            value={summary.pending}
            color={UI.orange}
            bg={UI.softOrange}
          />

          <SummaryItem
            icon="checkmark-circle-outline"
            label="Approved"
            value={summary.approved}
            color={UI.green}
            bg={UI.softGreen}
          />

          <SummaryItem
            icon="close-circle-outline"
            label="Rejected"
            value={summary.rejected}
            color={UI.red}
            bg={UI.softRed}
          />
        </View>
      </Card>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={localStyles.filterScroll}
      >
        {FILTERS.map(filter => {
          const active = activeFilter === filter;

          return (
            <TouchableOpacity
              key={filter}
              activeOpacity={0.85}
              style={[
                localStyles.filterChip,
                active && localStyles.filterChipActive,
              ]}
              onPress={() => setActiveFilter(filter)}
            >
              <Text
                style={[
                  localStyles.filterText,
                  active && localStyles.filterTextActive,
                ]}
              >
                {filter} ({getFilterCount(filter)})
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <Card>
        <View style={localStyles.headerRow}>
          <View style={localStyles.headerTextWrap}>
            <Text style={localStyles.sectionTitle}>Leave Requests</Text>
            <Text style={localStyles.subTitle}>
              Only your submitted leave requests are shown.
            </Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            style={localStyles.applyButton}
            onPress={goApplyLeave}
          >
            <Ionicons name="add-circle-outline" size={17} color={UI.white} />
            <Text style={localStyles.applyButtonText}>Apply</Text>
          </TouchableOpacity>
        </View>

        {filteredLeaves.length === 0 ? (
          <EmptyState
            icon="calendar-clear-outline"
            title="No leave requests found"
            text="Apply leave from Requests screen. Submitted leave requests will appear here."
            buttonLabel="Apply Leave"
            onPress={goApplyLeave}
          />
        ) : (
          filteredLeaves.map(item => (
            <LeaveCard key={item.leaveKey || item.id} item={item} />
          ))
        )}
      </Card>
    </ExecutiveScreen>
  );
}

function LeaveCard({ item }) {
  const [expanded, setExpanded] = useState(false);
  const color = statusColors(item.status);
  const requestId = item.leaveId || item.requestId || item.id || item.leaveKey || '--';
  const responseText = item.response || item.managerNote || item.adminNote;

  return (
    <TouchableOpacity activeOpacity={0.9} onPress={() => setExpanded(current => !current)} style={localStyles.leaveCard}>
      <View style={[localStyles.statusIcon, { backgroundColor: color.bg }]}>
        <Ionicons name={color.icon} size={21} color={color.color} />
      </View>

      <View style={localStyles.leaveInfo}>
        <Text style={localStyles.leaveTitle} numberOfLines={1}>
          {item.leaveType}
        </Text>

        <Text style={localStyles.leaveMeta} numberOfLines={1}>
          {formatDateLabel(item.fromDate)} to {formatDateLabel(item.toDate)} • 
          {item.days}
        </Text>

        <Text style={localStyles.leaveReason} numberOfLines={expanded ? 6 : 2}>
          {item.reason || 'No reason provided.'}
        </Text>

        <Text style={localStyles.leaveDate}>
          Applied: {formatDateTime(item.createdAt)}
        </Text>

        <Text style={localStyles.leaveTo}>
          Sent to: {item.sendTo || item.sentTo || 'Manager'}
        </Text>

        {responseText ? (
          <Text style={localStyles.managerNote} numberOfLines={expanded ? 6 : 2}>
            Response: {responseText}
          </Text>
        ) : null}

        {item.updatedAt ? (
          <Text style={localStyles.updatedText}>
            Updated: {formatDateTime(item.updatedAt)}
          </Text>
        ) : null}

        <View style={localStyles.detailToggle}>
          <Ionicons name={expanded ? 'chevron-up-outline' : 'chevron-down-outline'} size={15} color={UI.blue} />
          <Text style={localStyles.detailToggleText}>{expanded ? 'Hide Details' : 'View Details'}</Text>
        </View>

        {expanded ? (
          <View style={localStyles.detailsBox}>
            <DetailLine label="Request ID" value={requestId} />
            <DetailLine label="Approver" value={item.approverName || item.reviewedBy || item.approvedBy || '--'} />
            <DetailLine label="Status" value={normalizeStatus(item.status)} />
            <DetailLine label="Requested At" value={formatDateTime(item.requestedAt || item.createdAt)} />
            {item.reviewedAt || item.approvedAt ? <DetailLine label="Reviewed At" value={formatDateTime(item.reviewedAt || item.approvedAt)} /> : null}
            {item.reviewedByRole || item.approvedByRole ? <DetailLine label="Reviewed Role" value={item.reviewedByRole || item.approvedByRole} /> : null}
          </View>
        ) : null}
      </View>

      <StatusPill status={item.status} />
    </TouchableOpacity>
  );
}

function DetailLine({ label, value }) {
  return (
    <View style={localStyles.detailLine}>
      <Text style={localStyles.detailLineLabel}>{label}</Text>
      <Text style={localStyles.detailLineValue}>{value || '--'}</Text>
    </View>
  );
}

function StatusPill({ status }) {
  const color = statusColors(status);

  return (
    <View style={[localStyles.statusPill, { backgroundColor: color.bg }]}>
      <Text style={[localStyles.statusText, { color: color.color }]}>
        {normalizeStatus(status)}
      </Text>
    </View>
  );
}

function SummaryItem({
  icon,
  label,
  value,
  color,
  bg,
}) {
  return (
    <View style={localStyles.summaryItem}>
      <View style={[localStyles.summaryIcon, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={21} color={color} />
      </View>

      <Text style={localStyles.summaryLabel} numberOfLines={1}>
        {label}
      </Text>

      <Text style={localStyles.summaryValue}>
        {cleanText(value, '0')}
      </Text>
    </View>
  );
}

function EmptyState({
  icon,
  title,
  text,
  buttonLabel,
  onPress,
}) {
  return (
    <View style={localStyles.emptyBox}>
      <Ionicons name={icon} size={30} color={UI.muted} />

      <Text style={localStyles.emptyTitle}>{title}</Text>

      <Text style={localStyles.emptyText}>{text}</Text>

      {!!buttonLabel ? (
        <TouchableOpacity
          activeOpacity={0.85}
          style={localStyles.emptyButton}
          onPress={onPress}
        >
          <Ionicons name="add-circle-outline" size={17} color={UI.white} />
          <Text style={localStyles.emptyButtonText}>{buttonLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const localStyles = StyleSheet.create({
  messageBox: {
    borderWidth: 1,
    borderColor: '#BCEBD1',
    borderRadius: 16,
    backgroundColor: UI.softGreen,
    padding: 11,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },

  messageText: {
    flex: 1,
    color: UI.navy,
    fontSize: 12,
    fontWeight: '800',
    marginLeft: 8,
    lineHeight: 17,
  },

  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  headerTextWrap: {
    flex: 1,
    paddingRight: 10,
  },

  sectionTitle: {
    color: UI.navy,
    fontSize: 15,
    fontWeight: '900',
  },

  subTitle: {
    color: UI.muted,
    fontSize: 11,
    fontWeight: '700',
    marginTop: 3,
  },

  refreshButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: UI.softGreen,
  },

  summaryRow: {
    flexDirection: 'row',
    marginTop: 15,
  },

  summaryItem: {
    flex: 1,
    alignItems: 'center',
  },

  summaryIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 7,
  },

  summaryLabel: {
    color: UI.muted,
    fontSize: 10.5,
    fontWeight: '800',
    textAlign: 'center',
  },

  summaryValue: {
    color: UI.navy,
    fontWeight: '900',
    fontSize: 18,
    marginTop: 4,
  },

  filterScroll: {
    paddingBottom: 12,
  },

  filterChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
    marginRight: 7,
    borderWidth: 1,
    borderColor: UI.line,
  },

  filterChipActive: {
    backgroundColor: UI.green,
    borderColor: UI.green,
  },

  filterText: {
    color: UI.navy,
    fontSize: 11,
    fontWeight: '900',
  },

  filterTextActive: {
    color: UI.white,
  },

  applyButton: {
    minHeight: 34,
    borderRadius: 15,
    backgroundColor: UI.green,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },

  applyButtonText: {
    color: UI.white,
    fontSize: 11,
    fontWeight: '900',
    marginLeft: 4,
  },

  leaveCard: {
    borderWidth: 1,
    borderColor: UI.line,
    borderRadius: 18,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: UI.white,
    marginTop: 10,
  },

  statusIcon: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  leaveInfo: {
    flex: 1,
    paddingRight: 8,
  },

  leaveTitle: {
    color: UI.navy,
    fontSize: 13,
    fontWeight: '900',
  },

  leaveMeta: {
    color: UI.muted,
    fontSize: 11,
    fontWeight: '800',
    marginTop: 3,
  },

  leaveReason: {
    color: UI.text,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 17,
    marginTop: 5,
  },

  leaveDate: {
    color: UI.green,
    fontSize: 10,
    fontWeight: '900',
    marginTop: 5,
  },

  leaveTo: {
    color: UI.blue,
    fontSize: 10.5,
    fontWeight: '900',
    marginTop: 3,
  },

  managerNote: {
    color: UI.purple,
    fontSize: 11,
    fontWeight: '800',
    lineHeight: 16,
    marginTop: 5,
  },

  updatedText: {
    color: UI.orange,
    fontSize: 10,
    fontWeight: '900',
    marginTop: 4,
  },

  detailToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    marginTop: 7,
    paddingVertical: 5,
  },

  detailToggleText: {
    color: UI.blue,
    fontSize: 11.5,
    fontWeight: '900',
  },

  detailsBox: {
    backgroundColor: '#F6F8FC',
    borderWidth: 1,
    borderColor: UI.line,
    borderRadius: 12,
    padding: 10,
    marginTop: 5,
  },

  detailLine: {
    marginBottom: 7,
  },

  detailLineLabel: {
    color: UI.muted,
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },

  detailLineValue: {
    color: UI.text,
    fontSize: 12.2,
    fontWeight: '800',
    marginTop: 2,
  },
  statusPill: {
    minHeight: 27,
    borderRadius: 14,
    paddingHorizontal: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },

  statusText: {
    fontSize: 10,
    fontWeight: '900',
  },

  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
  },

  emptyTitle: {
    color: UI.navy,
    fontSize: 14,
    fontWeight: '900',
    marginTop: 8,
  },

  emptyText: {
    color: UI.muted,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },

  emptyButton: {
    minHeight: 38,
    borderRadius: 16,
    backgroundColor: UI.green,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginTop: 13,
  },

  emptyButtonText: {
    color: UI.white,
    fontSize: 12,
    fontWeight: '900',
    marginLeft: 5,
  },
});