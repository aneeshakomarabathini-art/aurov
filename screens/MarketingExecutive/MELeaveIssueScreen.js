

import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '../../utils/appStorage';

import { useApp } from '../../context/AppContext';

import { createIssueReport, listMyIssues } from '../../api/issuesApi';
import { applyLeaveRequest, listMyLeaves } from '../../api/leavesApi';

import {
  ExecutiveScreen,
  Card,
  COLORS,
} from './MECommon';

const STORAGE_KEYS = {
  EXECUTIVE_ISSUES: 'ME_EXECUTIVE_ISSUES',
  MANAGER_ISSUES: 'MM_EXECUTIVE_ISSUES',
  ADMIN_ISSUES: 'ADMIN_EXECUTIVE_ISSUES',
  MANAGER_ISSUE_REVIEWS: 'MM_EXECUTIVE_ISSUE_REVIEWS',
  ADMIN_ISSUE_REVIEWS: 'ADMIN_EXECUTIVE_ISSUE_REVIEWS',

  EXECUTIVE_LEAVES: 'ME_EXECUTIVE_LEAVE_REQUESTS',
  MANAGER_LEAVES: 'MM_EXECUTIVE_LEAVE_REQUESTS',
  ADMIN_LEAVES: 'ADMIN_EXECUTIVE_LEAVE_REQUESTS',
  MANAGER_LEAVE_REVIEWS: 'MM_EXECUTIVE_LEAVE_REVIEWS',
  ADMIN_LEAVE_REVIEWS: 'ADMIN_EXECUTIVE_LEAVE_REVIEWS',

  MANAGER_NOTIFICATIONS: 'MM_MANAGER_NOTIFICATIONS',
  ADMIN_NOTIFICATIONS: 'ADMIN_NOTIFICATIONS',
  EXECUTIVE_NOTIFICATIONS: 'MM_EXECUTIVE_NOTIFICATIONS',
};

const USER_KEYS = [
  'ME_CURRENT_USER',
  'CURRENT_USER',
  'LOGGED_IN_EMPLOYEE',
  'AUTH_EMPLOYEE',
  'MM_LOGGED_EMPLOYEE',
  'STAFF_USER',
  'EMPLOYEE_PROFILE',
];

const ISSUE_CATEGORIES = ['Work Issue', 'PDF Issue', 'Client Issue', 'Technical'];
const ISSUE_PRIORITIES = ['Low', 'Medium', 'High'];
const SEND_TO_OPTIONS = ['Manager', 'Operations Head'];
const LEAVE_TYPES = ['Casual Leave', 'Sick Leave', 'Emergency', 'Half Day'];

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
      value.fileName ||
      value.title ||
      value.label ||
      value.subject ||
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
    return `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
  }

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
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
  const normalized = normalizeDateKey(value);
  if (!normalized) return null;

  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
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
  const date = value ? new Date(value) : null;

  if (!date || Number.isNaN(date.getTime())) return '-';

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

function calculateLeaveDays(fromDate, toDate) {
  const from = safeDate(fromDate);
  const to = safeDate(toDate);

  if (!from || !to) return 0;

  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime();
  const end = new Date(to.getFullYear(), to.getMonth(), to.getDate()).getTime();

  if (end < start) return 0;

  return Math.floor((end - start) / (1000 * 60 * 60 * 24)) + 1;
}

function extractArrayPayload(parsed) {
  if (Array.isArray(parsed)) return parsed;
  if (!parsed || typeof parsed !== 'object') return [];

  const possibleArrays = [
    parsed.items,
    parsed.data,
    parsed.records,
    parsed.rows,
    parsed.issues,
    parsed.issueRequests,
    parsed.leaves,
    parsed.leaveRequests,
    parsed.requests,
    parsed.tickets,
    parsed.notifications,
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

async function writeJsonArray(key, array) {
  try {
    await AsyncStorage.setItem(
      key,
      JSON.stringify(Array.isArray(array) ? array : [])
    );
  } catch (error) {
    // Silent fail to keep UI stable.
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
        // Ignore invalid json.
      }
    }

    return null;
  } catch (error) {
    return null;
  }
}

function getCurrentEmployee(currentUser = {}) {
  return {
    employeeId: cleanText(
      currentUser.employeeId ||
        currentUser.executiveId ||
        currentUser.staffId ||
        currentUser.id ||
        currentUser.userId ||
        currentUser.loginId,
      ''
    ),
    employeeName: cleanText(
      currentUser.employeeName ||
        currentUser.executiveName ||
        currentUser.fullName ||
        currentUser.name,
      'Marketing Executive'
    ),
    employeeRole: cleanText(
      currentUser.role ||
        currentUser.designation,
      'Marketing Executive'
    ),
    phone: cleanText(currentUser.phone || currentUser.mobile, ''),
    email: cleanText(currentUser.email || currentUser.employeeEmail, ''),
  };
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
      currentUser.employeeName ||
        currentUser.executiveName ||
        currentUser.fullName ||
        currentUser.name,
      ''
    ).toLowerCase(),
  };
}

function matchCurrentUser(item, currentUser) {
  if (!currentUser) return true;

  const { userId, userEmail, userName } = getUserMatchKeys(currentUser);

  if (!userId && !userEmail && !userName) return true;

  const itemId = cleanText(
    item.employeeId ||
      item.executiveId ||
      item.staffId ||
      item.reportedById ||
      item.userId,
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
      item.reportedBy ||
      item.name,
    ''
  ).toLowerCase();

  if (userId && itemId && userId === itemId) return true;
  if (userEmail && itemEmail && userEmail === itemEmail) return true;
  if (userName && itemName && userName === itemName) return true;

  return false;
}

function normalizeStatus(status, type = 'issue') {
  const value = String(status || '').toLowerCase();

  if (
    value.includes('approved') ||
    value.includes('resolved') ||
    value.includes('completed') ||
    value.includes('closed') ||
    value.includes('done')
  ) {
    return type === 'leave' ? 'Approved' : 'Resolved';
  }

  if (
    value.includes('rejected') ||
    value.includes('declined') ||
    value.includes('failed')
  ) {
    return 'Rejected';
  }

  if (
    value.includes('progress') ||
    value.includes('working') ||
    value.includes('review')
  ) {
    return type === 'leave' ? 'Pending' : 'In Progress';
  }

  return type === 'leave' ? 'Pending' : 'Open';
}

function normalizePriority(priority) {
  const value = String(priority || '').toLowerCase();

  if (value.includes('high') || value.includes('urgent')) return 'High';
  if (value.includes('low')) return 'Low';

  return 'Medium';
}

function normalizeSendTo(value) {
  const text = cleanText(value, 'Manager').toLowerCase();

  if (text.includes('admin') || text.includes('operation')) return 'Operations Head';
  return 'Manager';
}

function getIssueKey(item = {}) {
  return cleanText(
    item.issueKey ||
      `${item.issueId || item.id}|${item.employeeId || item.executiveId}|${item.createdAt || item.dateKey}`,
    ''
  );
}

function getLeaveKey(item = {}) {
  return cleanText(
    item.leaveKey ||
      `${item.leaveId || item.id}|${item.employeeId || item.executiveId}|${item.createdAt || item.requestedAt}`,
    ''
  );
}

function getMatchingReview(item, reviewMap, type) {
  const id = type === 'leave'
    ? item.leaveId || item.id
    : item.issueId || item.id;

  const employeeId = item.employeeId || item.executiveId;
  const sourceKeys = type === 'leave'
    ? [
        STORAGE_KEYS.EXECUTIVE_LEAVES,
        STORAGE_KEYS.MANAGER_LEAVES,
        STORAGE_KEYS.ADMIN_LEAVES,
      ]
    : [
        STORAGE_KEYS.EXECUTIVE_ISSUES,
        STORAGE_KEYS.MANAGER_ISSUES,
        STORAGE_KEYS.ADMIN_ISSUES,
      ];

  const candidates = [
    item.reviewKey,
    item.issueKey,
    item.leaveKey,
    id,
    `${id}|${employeeId}`,
    `${id}|${employeeId}|${item.createdAt}`,
    `${id}|${employeeId}|${item.dateKey}`,
    ...sourceKeys.map(key => `${key}|${id}|${employeeId}`),
  ]
    .map(value => cleanText(value, ''))
    .filter(Boolean);

  for (const key of candidates) {
    if (reviewMap?.[key]) return reviewMap[key];
  }

  return null;
}

function normalizeIssue(item = {}, index = 0, issueReviewMap = {}) {
  const createdAt =
    item.createdAt ||
    item.reportedAt ||
    item.submittedAt ||
    item.updatedAt ||
    new Date().toISOString();

  const employeeId = cleanText(
    item.employeeId ||
      item.executiveId ||
      item.staffId ||
      item.reportedById,
    ''
  );

  const employeeName = cleanText(
    item.employeeName ||
      item.executiveName ||
      item.reportedBy ||
      item.name,
    'Executive'
  );

  const issueId = cleanText(
    item.issueId ||
      item.id ||
      item.ticketId ||
      item.requestId,
    `ISSUE-${index + 1}`
  );

  const issue = {
    ...item,
    id: cleanText(item.id || issueId, issueId),
    issueId,
    issueKey: cleanText(
      item.issueKey,
      `${item.sourceKey || STORAGE_KEYS.EXECUTIVE_ISSUES}|${issueId}|${employeeId}`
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

    sendTo: normalizeSendTo(item.sendTo || item.sentTo || item.to),
    sentTo: normalizeSendTo(item.sentTo || item.sendTo || item.to),

    title: cleanText(
      item.title ||
        item.subject ||
        item.issueTitle ||
        item.heading,
      'Reported Issue'
    ),

    subject: cleanText(
      item.subject ||
        item.title ||
        item.issueTitle ||
        item.heading,
      'Reported Issue'
    ),

    category: cleanText(
      item.category ||
        item.type ||
        item.issueType,
      'Work Issue'
    ),

    priority: normalizePriority(item.priority),

    message: cleanText(
      item.message ||
        item.description ||
        item.issue ||
        item.details ||
        item.reason,
      'No issue message provided.'
    ),

    description: cleanText(
      item.description ||
        item.message ||
        item.issue ||
        item.details ||
        item.reason,
      'No issue message provided.'
    ),

    createdAt,
    dateKey: cleanText(item.dateKey || makeDateKey(createdAt), getTodayKey()),
    status: normalizeStatus(item.status, 'issue'),
    response: cleanText(item.response || item.reply || item.managerNote || item.adminNote, ''),
    managerNote: cleanText(item.managerNote || ''),
    adminNote: cleanText(item.adminNote || ''),
    updatedAt: cleanText(item.updatedAt || ''),
    sourceKey: item.sourceKey || STORAGE_KEYS.EXECUTIVE_ISSUES,
  };

  const review = getMatchingReview(issue, issueReviewMap, 'issue');

  if (review) {
    issue.status = normalizeStatus(review.status || issue.status, 'issue');
    issue.managerNote = cleanText(
      review.managerNote ||
        review.note ||
        review.response ||
        review.remarks,
      issue.managerNote
    );
    issue.adminNote = cleanText(
      review.adminNote ||
        review.adminResponse,
      issue.adminNote
    );
    issue.response = cleanText(
      review.response ||
        review.managerNote ||
        review.adminNote ||
        review.note ||
        review.remarks,
      issue.response
    );
    issue.updatedAt = cleanText(
      review.updatedAt ||
        review.reviewedAt ||
        review.createdAt,
      issue.updatedAt
    );
  }

  if (!issue.response) {
    if (issue.status === 'Resolved') issue.response = 'Resolved by Manager or Operations Head.';
    else if (issue.status === 'In Progress') issue.response = 'Your issue is under review.';
    else if (issue.status === 'Rejected') issue.response = 'Issue was rejected or closed.';
    else issue.response = 'Waiting for manager/Operations Head response.';
  }

  return issue;
}

function normalizeLeave(item = {}, index = 0, leaveReviewMap = {}) {
  const createdAt =
    item.createdAt ||
    item.requestedAt ||
    item.submittedAt ||
    item.updatedAt ||
    new Date().toISOString();

  const employeeId = cleanText(
    item.employeeId ||
      item.executiveId ||
      item.staffId ||
      item.reportedById,
    ''
  );

  const employeeName = cleanText(
    item.employeeName ||
      item.executiveName ||
      item.reportedBy ||
      item.name,
    'Executive'
  );

  const leaveId = cleanText(
    item.leaveId ||
      item.id ||
      item.requestId,
    `LEAVE-${index + 1}`
  );

  const fromDate = normalizeDateKey(item.fromDate || item.startDate || getTodayKey());
  const toDate = normalizeDateKey(item.toDate || item.endDate || getTodayKey());
  const days = calculateLeaveDays(fromDate, toDate);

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

    sendTo: normalizeSendTo(item.sendTo || item.sentTo || item.to),
    sentTo: normalizeSendTo(item.sentTo || item.sendTo || item.to),

    leaveType: cleanText(item.leaveType || item.type, 'Casual Leave'),
    type: cleanText(item.type || item.leaveType, 'Casual Leave'),
    fromDate,
    toDate,
    days: cleanText(item.days, days > 0 ? `${days} day${days > 1 ? 's' : ''}` : ''),
    reason: cleanText(item.reason || item.message, 'No reason provided.'),
    message: cleanText(item.message || item.reason, 'No reason provided.'),

    createdAt,
    requestedAt: cleanText(item.requestedAt || createdAt, createdAt),
    dateKey: cleanText(item.dateKey || makeDateKey(createdAt), getTodayKey()),
    status: normalizeStatus(item.status, 'leave'),
    managerNote: cleanText(item.managerNote || item.note || ''),
    adminNote: cleanText(item.adminNote || ''),
    updatedAt: cleanText(item.updatedAt || ''),
    sourceKey: item.sourceKey || STORAGE_KEYS.EXECUTIVE_LEAVES,
  };

  const review = getMatchingReview(leave, leaveReviewMap, 'leave');

  if (review) {
    leave.status = normalizeStatus(review.status || leave.status, 'leave');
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
    leave.updatedAt = cleanText(
      review.updatedAt ||
        review.reviewedAt ||
        review.createdAt,
      leave.updatedAt
    );
  }

  return leave;
}

function mergeIssues(list, issueReviewMap = {}) {
  const map = new Map();

  list.filter(Boolean).forEach((item, index) => {
    const normalized = normalizeIssue(item, index, issueReviewMap);
    const key = `${normalized.issueId}|${normalized.employeeId}`;

    if (!map.has(key)) {
      map.set(key, normalized);
      return;
    }

    map.set(key, {
      ...map.get(key),
      ...normalized,
    });
  });

  return Array.from(map.values()).sort((a, b) => {
    const first = new Date(a.createdAt).getTime() || 0;
    const second = new Date(b.createdAt).getTime() || 0;
    return second - first;
  });
}

function mergeLeaves(list, leaveReviewMap = {}) {
  const map = new Map();

  list.filter(Boolean).forEach((item, index) => {
    const normalized = normalizeLeave(item, index, leaveReviewMap);
    const key = `${normalized.leaveId}|${normalized.employeeId}`;

    if (!map.has(key)) {
      map.set(key, normalized);
      return;
    }

    map.set(key, {
      ...map.get(key),
      ...normalized,
    });
  });

  return Array.from(map.values()).sort((a, b) => {
    const first = new Date(a.createdAt).getTime() || 0;
    const second = new Date(b.createdAt).getTime() || 0;
    return second - first;
  });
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

async function addNotification(key, notification) {
  const oldRows = await readJsonArray(key);
  await writeJsonArray(key, [notification, ...oldRows]);
}

export default function MELeaveIssueScreen({ navigation, route }) {
  const app = useApp();

  const initialTab =
    route?.params?.openSection === 'leave'
      ? 'Leave'
      : route?.params?.openSection === 'issue'
        ? 'Issue'
        : 'Issue';

  const [activeTab, setActiveTab] = useState(initialTab);
  const [selectedSendTo, setSelectedSendTo] = useState('Manager');

  const [issueSubject, setIssueSubject] = useState('');
  const [issueMessage, setIssueMessage] = useState('');
  const [issueCategory, setIssueCategory] = useState('Work Issue');
  const [issuePriority, setIssuePriority] = useState('Medium');

  const [leaveType, setLeaveType] = useState('Casual Leave');
  const [leaveFromDate, setLeaveFromDate] = useState(getTodayKey());
  const [leaveToDate, setLeaveToDate] = useState(getTodayKey());
  const [leaveReason, setLeaveReason] = useState('');

  const [issues, setIssues] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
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

  const currentEmployee = useMemo(
    () => getCurrentEmployee(appUser || currentUser || {}),
    [appUser, currentUser]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setMessage('');

    try {
      const [
        executiveIssues,
        managerIssues,
        adminIssues,
        managerIssueReviews,
        adminIssueReviews,
        executiveLeaves,
        managerLeaves,
        adminLeaves,
        managerLeaveReviews,
        adminLeaveReviews,
        backendIssuesResult,
        backendLeavesResult,
        storedUser,
      ] = await Promise.all([
        readJsonArray(STORAGE_KEYS.EXECUTIVE_ISSUES),
        readJsonArray(STORAGE_KEYS.MANAGER_ISSUES),
        readJsonArray(STORAGE_KEYS.ADMIN_ISSUES),
        readJsonObject(STORAGE_KEYS.MANAGER_ISSUE_REVIEWS),
        readJsonObject(STORAGE_KEYS.ADMIN_ISSUE_REVIEWS),
        readJsonArray(STORAGE_KEYS.EXECUTIVE_LEAVES),
        readJsonArray(STORAGE_KEYS.MANAGER_LEAVES),
        readJsonArray(STORAGE_KEYS.ADMIN_LEAVES),
        readJsonObject(STORAGE_KEYS.MANAGER_LEAVE_REVIEWS),
        readJsonObject(STORAGE_KEYS.ADMIN_LEAVE_REVIEWS),
        listMyIssues(),
        listMyLeaves(),
        readCurrentUserFromStorage(),
      ]);

      const issueReviewMap = {
        ...managerIssueReviews,
        ...adminIssueReviews,
      };

      const leaveReviewMap = {
        ...managerLeaveReviews,
        ...adminLeaveReviews,
      };

      const userForMatch = appUser || storedUser;

      setCurrentUser(storedUser);

      const backendIssues = backendIssuesResult && backendIssuesResult.ok && Array.isArray(backendIssuesResult.data)
        ? backendIssuesResult.data
        : [];

      setIssues(
        mergeIssues(
          [...backendIssues, ...executiveIssues, ...managerIssues, ...adminIssues],
          issueReviewMap
        ).filter(item => matchCurrentUser(item, userForMatch))
      );

      const backendLeaves = backendLeavesResult && backendLeavesResult.ok && Array.isArray(backendLeavesResult.data)
        ? backendLeavesResult.data
        : [];

      setLeaves(
        mergeLeaves(
          [...backendLeaves, ...executiveLeaves, ...managerLeaves, ...adminLeaves],
          leaveReviewMap
        ).filter(item => matchCurrentUser(item, userForMatch))
      );
    } finally {
      setLoading(false);
    }
  }, [appUser]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  function showMessage(text) {
    setMessage(text);

    setTimeout(() => {
      setMessage('');
    }, 2200);
  }

  function resetIssueForm() {
    setIssueSubject('');
    setIssueMessage('');
    setIssueCategory('Work Issue');
    setIssuePriority('Medium');
    setSelectedSendTo('Manager');
  }

  function resetLeaveForm() {
    setLeaveType('Casual Leave');
    setLeaveFromDate(getTodayKey());
    setLeaveToDate(getTodayKey());
    setLeaveReason('');
    setSelectedSendTo('Manager');
  }

  async function sendIssue() {
    const cleanSubject = issueSubject.trim();
    const cleanMessage = issueMessage.trim();

    if (!cleanSubject || !cleanMessage) {
      showMessage('Please enter issue subject and message.');
      return;
    }

    try {
      const now = new Date().toISOString();
      const id = `ISSUE-${Date.now()}`;
      const employee = currentEmployee;
      const targetKey =
        selectedSendTo === 'Operations Head'
          ? STORAGE_KEYS.ADMIN_ISSUES
          : STORAGE_KEYS.MANAGER_ISSUES;

      const issueItem = {
        id,
        issueId: id,
        issueKey: `${targetKey}|${id}|${employee.employeeId}`,
        executiveId: employee.employeeId,
        employeeId: employee.employeeId,
        staffId: employee.employeeId,
        executiveName: employee.employeeName,
        employeeName: employee.employeeName,
        executiveRole: employee.employeeRole,
        phone: employee.phone,
        email: employee.email,
        sendTo: selectedSendTo,
        sentTo: selectedSendTo,
        to: selectedSendTo,
        title: cleanSubject,
        subject: cleanSubject,
        category: issueCategory,
        type: issueCategory,
        priority: issuePriority,
        message: cleanMessage,
        description: cleanMessage,
        createdAt: now,
        dateKey: getTodayKey(),
        status: 'Open',
        attachments: [],
        source: 'executive_issue_message',
      };

      const apiResult = await createIssueReport({
        target: selectedSendTo,
        sendTo: selectedSendTo,
        category: issueCategory,
        priority: issuePriority,
        title: cleanSubject,
        subject: cleanSubject,
        message: cleanMessage,
        description: cleanMessage,
      });

      if (!apiResult.ok) {
        showMessage(apiResult.message || 'Unable to send issue to backend.');
        return;
      }

      Object.assign(issueItem, apiResult.data || {}, {
        sendTo: selectedSendTo,
        sentTo: selectedSendTo,
        to: selectedSendTo,
        status: (apiResult.data && apiResult.data.status) || 'Open',
      });

      const oldExecutiveIssues = await readJsonArray(STORAGE_KEYS.EXECUTIVE_ISSUES);
      const oldTargetIssues = await readJsonArray(targetKey);

      await Promise.all([
        writeJsonArray(STORAGE_KEYS.EXECUTIVE_ISSUES, [
          {
            ...issueItem,
            sourceKey: STORAGE_KEYS.EXECUTIVE_ISSUES,
          },
          ...oldExecutiveIssues,
        ]),
        writeJsonArray(targetKey, [
          {
            ...issueItem,
            sourceKey: targetKey,
          },
          ...oldTargetIssues,
        ]),
        addNotification(
          selectedSendTo === 'Operations Head'
            ? STORAGE_KEYS.ADMIN_NOTIFICATIONS
            : STORAGE_KEYS.MANAGER_NOTIFICATIONS,
          {
            id: `${selectedSendTo.toUpperCase()}-ISSUE-${Date.now()}`,
            title: 'New Executive Issue',
            message: `${employee.employeeName} reported: ${cleanSubject}`,
            category: 'Issue',
            relatedId: id,
            relatedType: 'EXECUTIVE_ISSUE',
            executiveId: employee.employeeId,
            employeeId: employee.employeeId,
            route:
              selectedSendTo === 'Operations Head'
                ? 'OperationsReportsCenter'
                : 'MMExecutiveIssues',
            read: false,
            icon: 'alert-circle-outline',
            createdAt: now,
          }
        ),
        addNotification(STORAGE_KEYS.EXECUTIVE_NOTIFICATIONS, {
          id: `ME-ISSUE-SENT-${Date.now()}`,
          title: 'Issue Sent',
          message: `Your issue "${cleanSubject}" was sent to ${selectedSendTo}.`,
          category: 'Issue',
          relatedId: id,
          relatedType: 'EXECUTIVE_ISSUE',
          route: 'MEIssueStatus',
          read: false,
          icon: 'paper-plane-outline',
          createdAt: now,
        }),
      ]);

      if (app?.addIssueRequest) {
        await app.addIssueRequest(issueItem);
      }

      setIssues(current =>
        mergeIssues([
          {
            ...issueItem,
            sourceKey: targetKey,
          },
          ...current,
        ])
      );

      resetIssueForm();
      showMessage('Issue sent successfully. You can track status below.');
    } catch (error) {
      showMessage('Unable to send issue. Please try again.');
    }
  }

  async function applyLeave() {
    const fromDate = normalizeDateKey(leaveFromDate);
    const toDate = normalizeDateKey(leaveToDate);
    const cleanReason = leaveReason.trim();
    const totalDays = calculateLeaveDays(fromDate, toDate);

    if (!fromDate || !toDate) {
      showMessage('Please enter valid leave dates in YYYY-MM-DD format.');
      return;
    }

    if (totalDays <= 0) {
      showMessage('To Date must be same or after From Date.');
      return;
    }

    if (!cleanReason) {
      showMessage('Please enter leave reason.');
      return;
    }

    try {
      const now = new Date().toISOString();
      const id = `LEAVE-${Date.now()}`;
      const employee = currentEmployee;
      const targetKey = STORAGE_KEYS.MANAGER_LEAVES;

      const leaveItem = {
        id,
        leaveId: id,
        leaveKey: `${targetKey}|${id}|${employee.employeeId}`,
        executiveId: employee.employeeId,
        employeeId: employee.employeeId,
        staffId: employee.employeeId,
        executiveName: employee.employeeName,
        employeeName: employee.employeeName,
        executiveRole: employee.employeeRole,
        phone: employee.phone,
        email: employee.email,
        sendTo: 'Manager',
        sentTo: 'Manager',
        to: 'Manager',
        leaveType,
        type: leaveType,
        fromDate,
        toDate,
        days: `${totalDays} day${totalDays > 1 ? 's' : ''}`,
        reason: cleanReason,
        message: cleanReason,
        createdAt: now,
        requestedAt: now,
        dateKey: getTodayKey(),
        status: 'Pending',
        source: 'executive_leave_request',
      };

      const apiResult = await applyLeaveRequest({
        leaveType,
        type: leaveType,
        fromDate,
        toDate,
        reason: cleanReason,
        message: cleanReason,
      });

      if (!apiResult.ok) {
        showMessage(apiResult.message || 'Unable to submit leave to backend.');
        return;
      }

      Object.assign(leaveItem, apiResult.data || {}, {
        sendTo: 'Manager',
        sentTo: 'Manager',
        to: 'Manager',
        status: (apiResult.data && apiResult.data.status) || 'Pending',
      });

      const oldExecutiveLeaves = await readJsonArray(STORAGE_KEYS.EXECUTIVE_LEAVES);
      const oldTargetLeaves = await readJsonArray(targetKey);

      await Promise.all([
        writeJsonArray(STORAGE_KEYS.EXECUTIVE_LEAVES, [
          {
            ...leaveItem,
            sourceKey: STORAGE_KEYS.EXECUTIVE_LEAVES,
          },
          ...oldExecutiveLeaves,
        ]),
        writeJsonArray(targetKey, [
          {
            ...leaveItem,
            sourceKey: targetKey,
          },
          ...oldTargetLeaves,
        ]),
        addNotification(
          STORAGE_KEYS.MANAGER_NOTIFICATIONS,
          {
            id: `MANAGER-LEAVE-${Date.now()}`,
            title: 'New Leave Request',
            message: `${employee.employeeName} requested ${leaveType} for ${leaveItem.days}.`,
            category: 'Leave',
            relatedId: id,
            relatedType: 'EXECUTIVE_LEAVE',
            executiveId: employee.employeeId,
            employeeId: employee.employeeId,
            route: 'MMLeaveRequests',
            read: false,
            icon: 'calendar-outline',
            createdAt: now,
          }
        ),
        addNotification(STORAGE_KEYS.EXECUTIVE_NOTIFICATIONS, {
          id: `ME-LEAVE-SENT-${Date.now()}`,
          title: 'Leave Request Sent',
          message: `Your ${leaveType} request was sent to your manager.`,
          category: 'Leave',
          relatedId: id,
          relatedType: 'EXECUTIVE_LEAVE',
          route: 'MELeaveStatus',
          read: false,
          icon: 'calendar-outline',
          createdAt: now,
        }),
      ]);

      if (app?.addLeaveRequest) {
        await app.addLeaveRequest(leaveItem);
      }

      setLeaves(current =>
        mergeLeaves([
          {
            ...leaveItem,
            sourceKey: targetKey,
          },
          ...current,
        ])
      );

      resetLeaveForm();
      showMessage('Leave request submitted to your manager. HR will be notified only after approval.');
    } catch (error) {
      showMessage('Unable to submit leave request. Please try again.');
    }
  }

  function goToStatusScreen(type, issue = null) {
    const params = issue
      ? { issue, openIssueId: issue.issueId || issue.id }
      : {};

    const opened = safeNavigate(
      navigation,
      type === 'leave'
        ? ['MELeaveStatus', 'MELeaveStatusScreen']
        : ['MEIssueStatus', 'MEIssueStatusScreen'],
      params
    );

    if (!opened) {
      showMessage(
        type === 'leave'
          ? 'MELeaveStatus route missing in App.js.'
          : 'MEIssueStatus route missing in App.js.'
      );
    }
  }

  return (
    <ExecutiveScreen
      navigation={navigation}
      title="Requests"
      subtitle="Apply leave and report issues to Manager or Operations Head."
      active="Leave"
    >
      {message ? (
        <View style={localStyles.messageBox}>
          <Ionicons name="information-circle-outline" size={18} color={UI.green} />
          <Text style={localStyles.messageText}>{message}</Text>
        </View>
      ) : null}

      <View style={localStyles.segmentWrap}>
        <Segment
          label="Leave"
          icon="calendar-outline"
          active={activeTab === 'Leave'}
          onPress={() => {
            setActiveTab('Leave');
            setMessage('');
          }}
        />

        <Segment
          label="Issue"
          icon="chatbubble-ellipses-outline"
          active={activeTab === 'Issue'}
          onPress={() => {
            setActiveTab('Issue');
            setMessage('');
          }}
        />
      </View>

      {activeTab === 'Issue' ? (
        <>
          <Card>
            <SectionHeader
              icon="chatbubble-ellipses-outline"
              iconColor={UI.purple}
              iconBg={UI.softPurple}
              title="Raise an Issue"
              subtitle="Type your issue and send it for review."
            />

            <Text style={localStyles.label}>Subject</Text>
            <TextInput
              value={issueSubject}
              onChangeText={setIssueSubject}
              placeholder="Example: PDF not opening"
              placeholderTextColor={UI.muted}
              style={localStyles.input}
            />

            <Text style={localStyles.label}>Category</Text>
            <OptionRow
              options={ISSUE_CATEGORIES}
              value={issueCategory}
              onChange={setIssueCategory}
              color={UI.purple}
              bg={UI.softPurple}
            />

            <Text style={localStyles.label}>Priority</Text>
            <OptionRow
              options={ISSUE_PRIORITIES}
              value={issuePriority}
              onChange={setIssuePriority}
              color={UI.orange}
              bg={UI.softOrange}
            />

            <Text style={localStyles.label}>Message</Text>
            <TextInput
              value={issueMessage}
              onChangeText={setIssueMessage}
              placeholder="Type your issue message here..."
              placeholderTextColor={UI.muted}
              multiline
              textAlignVertical="top"
              style={localStyles.textArea}
            />

            <Text style={localStyles.label}>Send To</Text>
            <SendToRow
              value={selectedSendTo}
              onChange={setSelectedSendTo}
            />

            <TouchableOpacity
              activeOpacity={0.88}
              style={[localStyles.primaryButton, { backgroundColor: UI.purple }]}
              onPress={sendIssue}
            >
              <Ionicons name="paper-plane-outline" size={20} color={UI.white} />
              <Text style={localStyles.primaryButtonText}>Send Issue</Text>
            </TouchableOpacity>
          </Card>

          <Card>
            <View style={localStyles.cardTitleRow}>
              <Text style={localStyles.sectionTitle}>My Sent Issues</Text>

              <View style={localStyles.headerActionRow}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  style={localStyles.refreshMini}
                  onPress={loadData}
                  disabled={loading}
                >
                  <Ionicons
                    name={loading ? 'hourglass-outline' : 'refresh-outline'}
                    size={17}
                    color={UI.green}
                  />
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.85}
                  style={localStyles.viewStatusButton}
                  onPress={() => goToStatusScreen('issue')}
                >
                  <Text style={localStyles.viewStatusText}>Status</Text>
                </TouchableOpacity>

                <View style={localStyles.countPill}>
                  <Text style={localStyles.countText}>{issues.length}</Text>
                </View>
              </View>
            </View>

            {issues.length === 0 ? (
              <EmptyState
                icon="chatbubble-ellipses-outline"
                title="No issues sent"
                text="Your sent issue messages will appear here."
              />
            ) : (
              issues.slice(0, 5).map(item => (
                <IssueCard
                  key={item.issueKey || item.id}
                  item={item}
                  onPress={() => goToStatusScreen('issue', item)}
                />
              ))
            )}
          </Card>
        </>
      ) : null}

      {activeTab === 'Leave' ? (
        <>
          <Card>
            <SectionHeader
              icon="calendar-outline"
              iconColor={UI.green}
              iconBg={UI.softGreen}
              title="Apply Leave"
              subtitle="Submit leave request and track approval."
            />

            <Text style={localStyles.label}>Leave Type</Text>
            <OptionRow
              options={LEAVE_TYPES}
              value={leaveType}
              onChange={setLeaveType}
              color={UI.green}
              bg={UI.softGreen}
            />

            <Text style={localStyles.label}>From Date</Text>
            <TextInput
              value={leaveFromDate}
              onChangeText={setLeaveFromDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={UI.muted}
              style={localStyles.input}
              autoCapitalize="none"
            />

            <Text style={localStyles.label}>To Date</Text>
            <TextInput
              value={leaveToDate}
              onChangeText={setLeaveToDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={UI.muted}
              style={localStyles.input}
              autoCapitalize="none"
            />

            <View style={localStyles.daysPreview}>
              <Ionicons name="time-outline" size={16} color={UI.green} />
              <Text style={localStyles.daysPreviewText}>
                Total Days:{' '}
                {calculateLeaveDays(
                  normalizeDateKey(leaveFromDate),
                  normalizeDateKey(leaveToDate)
                ) || 0}
              </Text>
            </View>

            <Text style={localStyles.label}>Reason</Text>
            <TextInput
              value={leaveReason}
              onChangeText={setLeaveReason}
              placeholder="Write leave reason..."
              placeholderTextColor={UI.muted}
              multiline
              textAlignVertical="top"
              style={localStyles.textArea}
            />

            <View style={localStyles.managerRouteInfo}>
              <Ionicons name="git-branch-outline" size={17} color={UI.green} />
              <Text style={localStyles.managerRouteText}>Leave requests are sent only to your manager. HR gets notified only after manager approval.</Text>
            </View>

            <TouchableOpacity
              activeOpacity={0.88}
              style={[localStyles.primaryButton, { backgroundColor: UI.green }]}
              onPress={applyLeave}
            >
              <Ionicons name="calendar-outline" size={20} color={UI.white} />
              <Text style={localStyles.primaryButtonText}>Apply Leave</Text>
            </TouchableOpacity>
          </Card>

          <Card>
            <View style={localStyles.cardTitleRow}>
              <Text style={localStyles.sectionTitle}>My Leave Requests</Text>

              <View style={localStyles.headerActionRow}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  style={localStyles.refreshMini}
                  onPress={loadData}
                  disabled={loading}
                >
                  <Ionicons
                    name={loading ? 'hourglass-outline' : 'refresh-outline'}
                    size={17}
                    color={UI.green}
                  />
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.85}
                  style={localStyles.viewStatusButton}
                  onPress={() => goToStatusScreen('leave')}
                >
                  <Text style={localStyles.viewStatusText}>Status</Text>
                </TouchableOpacity>

                <View style={localStyles.countPill}>
                  <Text style={localStyles.countText}>{leaves.length}</Text>
                </View>
              </View>
            </View>

            {leaves.length === 0 ? (
              <EmptyState
                icon="calendar-clear-outline"
                title="No leave requests"
                text="Your submitted leave requests will appear here."
              />
            ) : (
              leaves.slice(0, 5).map(item => (
                <LeaveCard key={item.leaveKey || item.id} item={item} />
              ))
            )}
          </Card>
        </>
      ) : null}
    </ExecutiveScreen>
  );
}

function Segment({
  label,
  icon,
  active,
  onPress,
}) {
  const color = label === 'Leave' ? UI.green : UI.purple;
  const bg = label === 'Leave' ? UI.softGreen : UI.softPurple;

  return (
    <TouchableOpacity
      activeOpacity={0.88}
      onPress={onPress}
      style={[
        localStyles.segment,
        active && {
          backgroundColor: bg,
          borderColor: color,
        },
      ]}
    >
      <Ionicons
        name={icon}
        size={19}
        color={active ? color : UI.muted}
      />

      <Text
        style={[
          localStyles.segmentText,
          active && { color },
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

function SectionHeader({
  icon,
  iconColor,
  iconBg,
  title,
  subtitle,
}) {
  return (
    <View style={localStyles.sectionHeader}>
      <View style={[localStyles.iconCircle, { backgroundColor: iconBg }]}>
        <Ionicons name={icon} size={24} color={iconColor} />
      </View>

      <View style={localStyles.sectionHeaderText}>
        <Text style={localStyles.sectionTitle}>{title}</Text>
        <Text style={localStyles.sectionSubtitle}>{subtitle}</Text>
      </View>
    </View>
  );
}

function OptionRow({
  options,
  value,
  onChange,
  color,
  bg,
}) {
  return (
    <View style={localStyles.optionRow}>
      {options.map(option => {
        const active = value === option;

        return (
          <TouchableOpacity
            key={option}
            activeOpacity={0.85}
            style={[
              localStyles.optionChip,
              active && {
                borderColor: color,
                backgroundColor: bg,
              },
            ]}
            onPress={() => onChange(option)}
          >
            <Text
              style={[
                localStyles.optionText,
                active && { color },
              ]}
            >
              {option}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function SendToRow({
  value,
  onChange,
}) {
  return (
    <View style={localStyles.sendToRow}>
      {SEND_TO_OPTIONS.map(option => {
        const active = value === option;
        const icon =
          option === 'Operations Head'
            ? 'shield-checkmark-outline'
            : 'person-outline';

        return (
          <TouchableOpacity
            key={option}
            activeOpacity={0.85}
            style={[
              localStyles.sendToButton,
              active && localStyles.sendToButtonActive,
            ]}
            onPress={() => onChange(option)}
          >
            <Ionicons
              name={icon}
              size={19}
              color={active ? UI.green : UI.blue}
            />

            <Text
              style={[
                localStyles.sendToText,
                active && localStyles.sendToTextActive,
              ]}
            >
              {option}
            </Text>

            <Ionicons
              name={active ? 'radio-button-on' : 'radio-button-off'}
              size={17}
              color={active ? UI.green : UI.muted}
              style={{ marginLeft: 8 }}
            />
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function StatusPill({ status }) {
  const value = cleanText(status, 'Pending');
  const lower = value.toLowerCase();

  const isApproved =
    lower.includes('approved') ||
    lower.includes('resolved') ||
    lower.includes('closed');

  const isRejected =
    lower.includes('rejected') ||
    lower.includes('declined');

  const isOpen =
    lower.includes('open') ||
    lower.includes('pending');

  const bg = isApproved
    ? UI.softGreen
    : isRejected
      ? UI.softRed
      : isOpen
        ? UI.softOrange
        : UI.softBlue;

  const color = isApproved
    ? UI.green
    : isRejected
      ? UI.red
      : isOpen
        ? UI.orange
        : UI.blue;

  return (
    <View style={[localStyles.statusPill, { backgroundColor: bg }]}>
      <Text style={[localStyles.statusText, { color }]}>
        {value}
      </Text>
    </View>
  );
}

function IssueCard({ item, onPress }) {
  return (
    <TouchableOpacity activeOpacity={0.88} style={localStyles.historyCard} onPress={onPress}>
      <View style={[localStyles.historyIcon, { backgroundColor: UI.softPurple }]}>
        <Ionicons name="chatbubble-ellipses-outline" size={22} color={UI.purple} />
      </View>

      <View style={localStyles.historyInfo}>
        <Text style={localStyles.historyTitle} numberOfLines={1}>
          {item.title}
        </Text>

        <Text style={localStyles.historyMeta} numberOfLines={1}>
          {item.category} • {item.priority} • To {item.sendTo}
        </Text>

        <Text style={localStyles.historyMessage} numberOfLines={2}>
          {item.message}
        </Text>

        <Text style={localStyles.historyDate}>
          {formatDateTime(item.createdAt)}
        </Text>

        {item.response || item.managerNote || item.adminNote || item.latestReplyMessage ? (
          <Text style={localStyles.managerNote} numberOfLines={2}>
            Response: {item.response || item.managerNote || item.adminNote || item.latestReplyMessage}
          </Text>
        ) : null}

        <View style={localStyles.openIssueRow}>
          <Ionicons name="chatbubble-ellipses-outline" size={14} color={UI.blue} />
          <Text style={localStyles.openIssueText}>Open Chat</Text>
        </View>
      </View>

      <StatusPill status={item.status} />
    </TouchableOpacity>
  );
}

function LeaveCard({ item }) {
  return (
    <View style={localStyles.historyCard}>
      <View style={[localStyles.historyIcon, { backgroundColor: UI.softGreen }]}>
        <Ionicons name="calendar-outline" size={22} color={UI.green} />
      </View>

      <View style={localStyles.historyInfo}>
        <Text style={localStyles.historyTitle} numberOfLines={1}>
          {item.leaveType}
        </Text>

        <Text style={localStyles.historyMeta} numberOfLines={1}>
          {formatDateLabel(item.fromDate)} to {formatDateLabel(item.toDate)} • To {item.sendTo}
        </Text>

        <Text style={localStyles.historyMessage} numberOfLines={2}>
          {item.reason}
        </Text>

        <Text style={localStyles.historyDate}>
          {formatDateTime(item.createdAt)}
        </Text>

        {item.managerNote || item.adminNote ? (
          <Text style={localStyles.managerNote} numberOfLines={2}>
            Response: {item.managerNote || item.adminNote}
          </Text>
        ) : null}
      </View>

      <StatusPill status={item.status} />
    </View>
  );
}

function EmptyState({
  icon,
  title,
  text,
}) {
  return (
    <View style={localStyles.emptyBox}>
      <Ionicons name={icon} size={30} color={UI.muted} />
      <Text style={localStyles.emptyTitle}>{title}</Text>
      <Text style={localStyles.emptyText}>{text}</Text>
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

  segmentWrap: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: UI.line,
    borderRadius: 20,
    padding: 4,
    marginBottom: 14,
    backgroundColor: UI.white,
  },

  segment: {
    flex: 1,
    minHeight: 48,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },

  segmentText: {
    color: UI.muted,
    fontWeight: '900',
    marginLeft: 8,
    fontSize: 13,
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },

  iconCircle: {
    width: 50,
    height: 50,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },

  sectionHeaderText: {
    flex: 1,
  },

  sectionTitle: {
    color: UI.navy,
    fontSize: 15,
    fontWeight: '900',
  },

  sectionSubtitle: {
    color: UI.muted,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 3,
    lineHeight: 17,
  },

  label: {
    color: UI.muted,
    fontWeight: '800',
    fontSize: 12,
    marginTop: 12,
    marginBottom: 7,
  },

  input: {
    height: 48,
    borderWidth: 1,
    borderColor: UI.line,
    borderRadius: 16,
    paddingHorizontal: 13,
    color: UI.navy,
    fontSize: 13,
    fontWeight: '800',
    backgroundColor: UI.white,
  },

  textArea: {
    minHeight: 110,
    borderWidth: 1,
    borderColor: UI.line,
    borderRadius: 16,
    paddingHorizontal: 13,
    paddingVertical: 11,
    color: UI.navy,
    fontSize: 13,
    fontWeight: '700',
    backgroundColor: UI.white,
  },

  optionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },

  optionChip: {
    borderWidth: 1,
    borderColor: UI.line,
    backgroundColor: UI.white,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 8,
    marginBottom: 8,
  },

  optionText: {
    color: UI.muted,
    fontSize: 12,
    fontWeight: '900',
  },

  sendToRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },

  sendToButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: UI.line,
    backgroundColor: UI.white,
    borderRadius: 16,
    minHeight: 52,
    marginRight: 8,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },

  sendToButtonActive: {
    borderColor: UI.green,
    backgroundColor: UI.softGreen,
  },

  sendToText: {
    color: UI.navy,
    fontWeight: '900',
    marginLeft: 7,
    fontSize: 13,
  },

  sendToTextActive: {
    color: UI.green,
  },

  daysPreview: {
    minHeight: 38,
    borderRadius: 14,
    backgroundColor: UI.softGreen,
    borderWidth: 1,
    borderColor: '#BCEBD1',
    paddingHorizontal: 12,
    alignItems: 'center',
    flexDirection: 'row',
    marginTop: 10,
  },

  daysPreviewText: {
    color: UI.green,
    fontSize: 12,
    fontWeight: '900',
    marginLeft: 7,
  },

  managerRouteInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: UI.softGreen,
    borderRadius: 12,
    padding: 10,
    marginTop: 12,
    marginBottom: 10,
  },
  managerRouteText: {
    flex: 1,
    marginLeft: 8,
    color: UI.green,
    fontSize: 11.5,
    fontWeight: '800',
    lineHeight: 16,
  },
  primaryButton: {
    height: 48,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginTop: 14,
  },

  primaryButtonText: {
    color: UI.white,
    fontSize: 14,
    fontWeight: '900',
    marginLeft: 8,
  },

  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  headerActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  refreshMini: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: UI.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 7,
  },

  viewStatusButton: {
    height: 30,
    borderRadius: 15,
    backgroundColor: UI.softBlue,
    borderWidth: 1,
    borderColor: '#D7EAFE',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    marginRight: 7,
  },

  viewStatusText: {
    color: UI.blue,
    fontSize: 11,
    fontWeight: '900',
  },

  countPill: {
    minWidth: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: UI.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 9,
  },

  countText: {
    color: UI.green,
    fontSize: 12,
    fontWeight: '900',
  },

  historyCard: {
    borderWidth: 1,
    borderColor: UI.line,
    borderRadius: 18,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: UI.white,
    marginTop: 10,
  },

  historyIcon: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  historyInfo: {
    flex: 1,
    paddingRight: 8,
  },

  historyTitle: {
    color: UI.navy,
    fontSize: 13,
    fontWeight: '900',
  },

  historyMeta: {
    color: UI.muted,
    fontSize: 11,
    fontWeight: '800',
    marginTop: 3,
  },

  historyMessage: {
    color: UI.text,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 17,
    marginTop: 5,
  },

  historyDate: {
    color: UI.green,
    fontSize: 10,
    fontWeight: '900',
    marginTop: 5,
  },

  openIssueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    marginTop: 8,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: UI.softBlue,
  },

  openIssueText: {
    color: UI.blue,
    fontSize: 11,
    fontWeight: '900',
  },

  managerNote: {
    color: UI.blue,
    fontSize: 11,
    fontWeight: '800',
    lineHeight: 16,
    marginTop: 5,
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
});