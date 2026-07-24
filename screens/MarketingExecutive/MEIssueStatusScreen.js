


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

import { useApp } from '../../context/AppContext';

import { listMyIssues, listIssueReplies, replyToIssue } from '../../api/issuesApi';
import IssueChatPanel from '../../components/IssueChatPanel';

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
};

const ISSUE_KEYS = [
  'ME_EXECUTIVE_ISSUES',
  'MM_EXECUTIVE_ISSUES',
  'ADMIN_EXECUTIVE_ISSUES',
  'MARKETING_EXECUTIVE_ISSUES',
  'EXECUTIVE_REPORTED_ISSUES',
  'EMPLOYEE_REPORTED_ISSUES',
  'MM_REPORTED_EXECUTIVE_ISSUES',
  'DAILY_EXECUTIVE_ISSUES',
];

const REVIEW_KEYS = [
  'MM_EXECUTIVE_ISSUE_REVIEWS',
  'ADMIN_EXECUTIVE_ISSUE_REVIEWS',
  'EXECUTIVE_ISSUE_REVIEWS',
  'ME_ISSUE_REVIEWS',
];

const USER_KEYS = [
  'AUTH_USER',
  'LOGGED_IN_USER',
  'ME_CURRENT_USER',
  'CURRENT_USER',
  'LOGGED_IN_EMPLOYEE',
  'AUTH_EMPLOYEE',
  'MM_LOGGED_EMPLOYEE',
  'STAFF_USER',
  'EMPLOYEE_PROFILE',
];

const FILTERS = ['All', 'Manager', 'Operations Head', 'Open', 'Resolved'];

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
      value.subject ||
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

function safeDate(value) {
  if (!value) return null;

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDateTime(value) {
  const date = safeDate(value);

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

function extractArrayPayload(parsed) {
  if (Array.isArray(parsed)) return parsed;

  if (!parsed || typeof parsed !== 'object') return [];

  const possibleArrays = [
    parsed.issues,
    parsed.issueRequests,
    parsed.requests,
    parsed.tickets,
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
        // Ignore invalid user json.
      }
    }

    return null;
  } catch (error) {
    return null;
  }
}

async function readAllIssueRows() {
  try {
    const allKeys = await AsyncStorage.getAllKeys();

    const dynamicKeys = allKeys.filter(key => {
      const value = String(key || '').toLowerCase();

      return (
        value.includes('issue') ||
        value.includes('complaint') ||
        value.includes('problem') ||
        value.includes('ticket')
      );
    });

    const finalKeys = Array.from(new Set([...ISSUE_KEYS, ...dynamicKeys]));
    const entries = await AsyncStorage.multiGet(finalKeys);
    const rows = [];

    entries.forEach(([key, raw]) => {
      if (!raw) return;

      try {
        const parsed = JSON.parse(raw);
        const array = extractArrayPayload(parsed);

        array.forEach((item, index) => {
          if (looksLikeIssue(item)) {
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

function normalizeStatus(status) {
  const value = String(status || '').toLowerCase();

  if (
    value.includes('resolved') ||
    value.includes('closed') ||
    value.includes('approved') ||
    value.includes('completed') ||
    value.includes('done')
  ) {
    return 'Resolved';
  }

  if (value.includes('repl')) {
    return 'Replied';
  }

  if (
    value.includes('progress') ||
    value.includes('working') ||
    value.includes('review') ||
    value.includes('process')
  ) {
    return 'In Progress';
  }

  if (
    value.includes('rejected') ||
    value.includes('declined') ||
    value.includes('failed')
  ) {
    return 'Rejected';
  }

  return 'Open';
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

function looksLikeIssue(item) {
  return Boolean(
    item?.issueId ||
      item?.ticketId ||
      item?.title ||
      item?.subject ||
      item?.message ||
      item?.description ||
      item?.issue ||
      item?.details ||
      item?.reason
  );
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

function getIssueId(item = {}, index = 0) {
  return cleanText(
    item.issueId ||
      item.id ||
      item.ticketId ||
      item.requestId ||
      item.reportId,
    `ISSUE-${index + 1}`
  );
}

function getIssueIdentity(item = {}, index = 0) {
  const issueId = getIssueId(item, index);
  const employeeId = getEmployeeIdFromItem(item);
  const createdAt =
    item.createdAt ||
    item.reportedAt ||
    item.submittedAt ||
    item.date ||
    item.dateKey ||
    '';

  return `${issueId}|${employeeId}|${createdAt}`;
}

function buildIssueKeyCandidates(issue, rawItem = {}) {
  const issueId = issue.issueId || issue.id;
  const employeeId = issue.employeeId || issue.executiveId;
  const sourceKey = issue.sourceKey || rawItem.sourceKey || STORAGE_KEYS.EXECUTIVE_ISSUES;

  return [
    issue.issueKey,
    rawItem.issueKey,
    rawItem.reviewKey,
    `${sourceKey}|${issueId}|${employeeId}`,
    `${STORAGE_KEYS.EXECUTIVE_ISSUES}|${issueId}|${employeeId}`,
    `${STORAGE_KEYS.MANAGER_ISSUES}|${issueId}|${employeeId}`,
    `${STORAGE_KEYS.ADMIN_ISSUES}|${issueId}|${employeeId}`,
    `${issueId}|${employeeId}|${issue.createdAt}`,
    `${issueId}|${employeeId}|${issue.dateKey}`,
    `${issueId}|${employeeId}`,
    issueId,
    issue.id,
  ]
    .map(item => cleanText(item, ''))
    .filter(Boolean);
}

function getMatchingReview(issue, rawItem, reviewMap) {
  const candidates = buildIssueKeyCandidates(issue, rawItem);

  for (const key of candidates) {
    if (reviewMap?.[key]) {
      return reviewMap[key];
    }
  }

  return null;
}

function getDefaultResponse(status) {
  const finalStatus = normalizeStatus(status);

  if (finalStatus === 'Resolved') return 'Resolved by Manager or Operations Head.';
  if (finalStatus === 'In Progress') return 'Your issue is under review.';
  if (finalStatus === 'Rejected') return 'Issue was rejected or closed.';

  return 'Waiting for manager/Operations Head response.';
}

function normalizeIssue(item = {}, index = 0, reviewMap = {}) {
  const createdAt =
    item.createdAt ||
    item.reportedAt ||
    item.submittedAt ||
    item.updatedAt ||
    item.date ||
    new Date().toISOString();

  const employeeId = cleanText(
    getEmployeeIdFromItem(item),
    ''
  );

  const employeeName = cleanText(
    getEmployeeNameFromItem(item),
    'Executive'
  );

  const issueId = getIssueId(item, index);
  const sendTo = normalizeSendTo(item.sendTo || item.sentTo || item.to);

  const issue = {
    ...item,
    id: cleanText(item.id || issueId, issueId),
    issueId,
    issueKey: cleanText(
      item.issueKey ||
        `${item.sourceKey || STORAGE_KEYS.EXECUTIVE_ISSUES}|${issueId}|${employeeId}`,
      `${STORAGE_KEYS.EXECUTIVE_ISSUES}|${issueId}|${employeeId}`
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
    updatedAt: cleanText(item.updatedAt || ''),
    dateKey: cleanText(item.dateKey || makeDateKey(createdAt), getTodayKey()),

    status: normalizeStatus(item.status),
    managerNote: cleanText(item.latestReplyMessage || item.reply || item.managerNote || ''),
    adminNote: cleanText(item.adminNote || ''),
    response: cleanText(
      item.response ||
        item.latestReplyMessage ||
        item.reply ||
        item.managerNote ||
        item.adminNote,
      ''
    ),

    sourceKey: item.sourceKey || STORAGE_KEYS.EXECUTIVE_ISSUES,
    sourceIndex: item.sourceIndex ?? index,
  };

  const review = getMatchingReview(issue, item, reviewMap);

  if (review) {
    issue.status = normalizeStatus(review.status || issue.status);
    issue.managerNote = cleanText(
      review.managerNote ||
        review.note ||
        review.response ||
        review.remarks ||
        issue.managerNote,
      issue.managerNote
    );
    issue.adminNote = cleanText(
      review.adminNote ||
        review.adminResponse ||
        issue.adminNote,
      issue.adminNote
    );
    issue.response = cleanText(
      review.response ||
        review.managerNote ||
        review.adminNote ||
        review.note ||
        review.remarks ||
        issue.response,
      ''
    );
    issue.updatedAt = cleanText(
      review.updatedAt ||
        review.reviewedAt ||
        review.createdAt ||
        issue.updatedAt,
      issue.updatedAt
    );
  }

  if (!issue.response) {
    issue.response = getDefaultResponse(issue.status);
  }

  return issue;
}

function mergeIssues(list, reviewMap = {}) {
  const map = new Map();

  list.filter(Boolean).forEach((item, index) => {
    const normalized = normalizeIssue(item, index, reviewMap);
    const key = getIssueIdentity(normalized, index);

    if (!map.has(key)) {
      map.set(key, normalized);
      return;
    }

    const old = map.get(key);

    map.set(key, {
      ...old,
      ...normalized,
      status:
        normalized.status !== 'Open'
          ? normalized.status
          : old.status || normalized.status,
      response: normalized.response || old.response,
      managerNote: normalized.managerNote || old.managerNote,
      adminNote: normalized.adminNote || old.adminNote,
      updatedAt: normalized.updatedAt || old.updatedAt,
    });
  });

  return Array.from(map.values()).sort((a, b) => {
    const first = safeDate(a.createdAt)?.getTime() || 0;
    const second = safeDate(b.createdAt)?.getTime() || 0;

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
        currentUser.userId,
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
        currentUser.executiveName,
      ''
    ).toLowerCase(),
  };
}

function matchCurrentUser(item, currentUser) {
  if (!currentUser) return true;

  const { userId, userEmail, userName } = getUserMatchKeys(currentUser);

  if (!userId && !userEmail && !userName) return true;

  const itemEmployeeId = cleanText(item.employeeId || item.executiveId || item.staffId, '');
  const itemEmail = cleanText(item.email || item.employeeEmail, '').toLowerCase();
  const itemName = cleanText(item.employeeName || item.executiveName || item.reportedBy, '').toLowerCase();

  if (userId && itemEmployeeId && userId === itemEmployeeId) return true;
  if (userEmail && itemEmail && userEmail === itemEmail) return true;
  if (userName && itemName && userName === itemName) return true;

  return false;
}

function applyFilter(item, filter) {
  const sendTo = String(item.sendTo || item.sentTo || '').toLowerCase();
  const status = normalizeStatus(item.status);

  if (filter === 'All') return true;
  if (filter === 'Manager') return sendTo.includes('manager');
  if (filter === 'Operations Head') return sendTo.includes('admin') || sendTo.includes('operation');
  if (filter === 'Open') return status === 'Open' || status === 'In Progress';
  if (filter === 'Resolved') return status === 'Resolved';

  return true;
}

function isResolvedIssue(issue) {
  const status = String(issue?.status || '').toLowerCase();
  return status.includes('resolved') || status.includes('closed');
}

function statusColors(status) {
  const value = normalizeStatus(status);

  if (value === 'Resolved') {
    return {
      bg: UI.softGreen,
      color: UI.green,
      icon: 'checkmark-circle-outline',
    };
  }

  if (value === 'In Progress') {
    return {
      bg: UI.softBlue,
      color: UI.blue,
      icon: 'sync-circle-outline',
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
    icon: 'alert-circle-outline',
  };
}

function priorityColors(priority) {
  const value = normalizePriority(priority);

  if (value === 'High') {
    return {
      bg: UI.softRed,
      color: UI.red,
    };
  }

  if (value === 'Low') {
    return {
      bg: UI.softGreen,
      color: UI.green,
    };
  }

  return {
    bg: UI.softBlue,
    color: UI.blue,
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

  const target =
    routeNames.length === 0
      ? candidates[0]
      : candidates.find(route => routeNames.includes(route));

  if (!target) return false;

  try {
    navigation.navigate(target, params);
    return true;
  } catch (error) {
    return false;
  }
}

export default function MEIssueStatusScreen({ navigation, route }) {
  const app = useApp();

  const [storageIssues, setStorageIssues] = useState([]);
  const [reviewMap, setReviewMap] = useState({});
  const [currentUser, setCurrentUser] = useState(null);
  const [activeFilter, setActiveFilter] = useState('All');
  const [message, setMessage] = useState('');
  const [selectedIssue, setSelectedIssue] = useState(null);
  const [chatReplies, setChatReplies] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [openedRouteIssueId, setOpenedRouteIssueId] = useState('');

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
      const [apiMyIssues, issueRows, reviews, storedUser] = await Promise.all([
        listMyIssues(),
        readAllIssueRows(),
        readAllReviewMaps(),
        readCurrentUserFromStorage(),
      ]);

      const backendRows = apiMyIssues.ok && Array.isArray(apiMyIssues.data)
        ? apiMyIssues.data.map((item, index) => ({
            ...item,
            sourceKey: item.sourceKey || 'BACKEND_MY_ISSUES',
            sourceIndex: item.sourceIndex ?? index,
          }))
        : [];

      setStorageIssues([...backendRows, ...issueRows]);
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

  const issues = useMemo(() => {
    const contextIssues = [
      ...(Array.isArray(app?.issueRequests) ? app.issueRequests : []),
      ...(Array.isArray(app?.issues) ? app.issues : []),
      ...(Array.isArray(app?.executiveIssues) ? app.executiveIssues : []),
    ].map((item, index) => ({
      ...item,
      sourceKey: item.sourceKey || 'APP_CONTEXT_ISSUES',
      sourceIndex: item.sourceIndex ?? index,
    }));

    const userForMatch = appUser || currentUser;

    return mergeIssues([...contextIssues, ...storageIssues], reviewMap).filter(
      item => matchCurrentUser(item, userForMatch)
    );
  }, [
    app?.issueRequests,
    app?.issues,
    app?.executiveIssues,
    appUser,
    currentUser,
    reviewMap,
    storageIssues,
  ]);

  const filteredIssues = useMemo(() => {
    return issues.filter(item => applyFilter(item, activeFilter));
  }, [activeFilter, issues]);

  const routeIssue = route?.params?.issue || null;
  const routeIssueId = String(route?.params?.openIssueId || routeIssue?.issueId || routeIssue?.id || '').trim();

  React.useEffect(() => {
    if (!routeIssueId || openedRouteIssueId === routeIssueId || issues.length === 0) {
      return;
    }

    const routedIssue = issues.find(item =>
      String(item.issueId || '').trim() === routeIssueId ||
      String(item.id || '').trim() === routeIssueId ||
      String(item.issueKey || '').trim() === routeIssueId
    ) || routeIssue;

    if (routedIssue) {
      setOpenedRouteIssueId(routeIssueId);
      openIssueChat(routedIssue);
    }
  }, [routeIssueId, openedRouteIssueId, issues]);

  const summary = useMemo(() => {
    return issues.reduce(
      (acc, item) => {
        const status = normalizeStatus(item.status);
        const sendTo = String(item.sendTo || item.sentTo || '').toLowerCase();

        acc.total += 1;

        if (sendTo.includes('admin') || sendTo.includes('operation')) {
          acc.admin += 1;
        } else {
          acc.manager += 1;
        }

        if (status === 'Resolved') {
          acc.resolved += 1;
        } else {
          acc.open += 1;
        }

        return acc;
      },
      {
        total: 0,
        manager: 0,
        admin: 0,
        open: 0,
        resolved: 0,
      }
    );
  }, [issues]);

  function getFilterCount(filter) {
    return issues.filter(item => applyFilter(item, filter)).length;
  }

  async function refreshIssueReplies(issue) {
    if (!issue) {
      setChatReplies([]);
      return;
    }

    setChatReplies(Array.isArray(issue.replies) ? issue.replies : []);

    try {
      const result = await listIssueReplies(issue.issueId || issue.id);
      if (result.ok && Array.isArray(result.data)) {
        setChatReplies(result.data);
      }
    } catch (error) {
      // Local tickets may not have backend reply history.
    }
  }

  async function openIssueChat(issue) {
    setSelectedIssue(issue);
    setChatInput('');
    await refreshIssueReplies(issue);

    if (isResolvedIssue(issue)) {
      setMessage('This issue is resolved. You can view history, but chat is closed.');
    } else {
      setMessage('');
    }
  }

  async function sendIssueReply() {
    if (!selectedIssue) return;

    if (isResolvedIssue(selectedIssue)) {
      setMessage('This issue is resolved. Chat is closed.');
      return;
    }

    const cleanMessage = chatInput.trim();
    if (!cleanMessage) {
      setMessage('Please type a message before sending.');
      return;
    }

    setChatLoading(true);
    const result = await replyToIssue(selectedIssue.issueId || selectedIssue.id, {
      message: cleanMessage,
      reply: cleanMessage,
      note: cleanMessage,
      status: 'Open',
    });
    setChatLoading(false);

    if (!result.ok) {
      setMessage(result.message || 'Unable to send reply.');
      return;
    }

    setChatInput('');
    setMessage('Reply sent successfully.');
    await refreshIssueReplies(selectedIssue);
    await loadData();
  }

  function goRaiseIssue() {
    const opened = safeNavigate(navigation, [
      'MELeaveIssue',
      'MELeaveIssueScreen',
      'MERaiseIssue',
      'MERaiseIssueScreen',
    ]);

    if (!opened) {
      setMessage('Raise Issue screen route not found. Add MELeaveIssue route in App.js.');
    }
  }

  return (
    <ExecutiveScreen
      navigation={navigation}
      title="My Issues"
      subtitle="Track your issue messages and resolution status."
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
            <Text style={localStyles.sectionTitle}>Issue Summary</Text>
            <Text style={localStyles.subTitle}>
              Status updates from Manager or Operations Head.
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
            icon="chatbubble-ellipses-outline"
            label="Total"
            value={summary.total}
            color={UI.purple}
            bg={UI.softPurple}
          />

          <SummaryItem
            icon="person-outline"
            label="Manager"
            value={summary.manager}
            color={UI.blue}
            bg={UI.softBlue}
          />

          <SummaryItem
            icon="shield-checkmark-outline"
            label="Operations Head"
            value={summary.admin}
            color={UI.orange}
            bg={UI.softOrange}
          />

          <SummaryItem
            icon="checkmark-circle-outline"
            label="Resolved"
            value={summary.resolved}
            color={UI.green}
            bg={UI.softGreen}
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

      {selectedIssue ? (
        <IssueChatPanel
          issue={selectedIssue}
          replies={chatReplies}
          replyText={chatInput}
          onChangeReplyText={setChatInput}
          onSendReply={sendIssueReply}
          onClose={() => {
            setSelectedIssue(null);
            setChatReplies([]);
            setChatInput('');
          }}
          colors={UI}
          title="Issue Chat"
          inputPlaceholder="Type message to continue this issue chat..."
          sendLabel="Send Message"
          loading={chatLoading}
        />
      ) : null}

      <Card>
        <View style={localStyles.headerRow}>
          <View style={localStyles.headerTextWrap}>
            <Text style={localStyles.sectionTitle}>Issue History</Text>
            <Text style={localStyles.subTitle}>
              Only your submitted issues are shown here.
            </Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            style={localStyles.raiseButton}
            onPress={goRaiseIssue}
          >
            <Ionicons name="add-circle-outline" size={17} color={UI.white} />
            <Text style={localStyles.raiseButtonText}>Raise</Text>
          </TouchableOpacity>
        </View>

        {filteredIssues.length === 0 ? (
          <EmptyState
            icon="chatbubble-ellipses-outline"
            title="No issues found"
            text="Raise an issue from Requests screen. Sent issues will appear here."
            buttonLabel="Raise Issue"
            onPress={goRaiseIssue}
          />
        ) : (
          filteredIssues.map(issue => (
            <IssueCard key={issue.issueKey || issue.id} issue={issue} onOpen={() => openIssueChat(issue)} />
          ))
        )}
      </Card>
    </ExecutiveScreen>
  );
}

function IssueCard({ issue, onOpen }) {
  const statusColor = statusColors(issue.status);
  const priorityColor = priorityColors(issue.priority);

  return (
    <TouchableOpacity activeOpacity={0.88} style={localStyles.issueCard} onPress={onOpen}>
      <View style={localStyles.issueTopRow}>
        <View style={[localStyles.statusIcon, { backgroundColor: statusColor.bg }]}>
          <Ionicons
            name={statusColor.icon}
            size={21}
            color={statusColor.color}
          />
        </View>

        <View style={localStyles.issueInfo}>
          <Text style={localStyles.issueTitle} numberOfLines={1}>
            {issue.title}
          </Text>

          <Text style={localStyles.issueMeta} numberOfLines={1}>
            {issue.category} • Sent to {issue.sendTo || issue.sentTo}
          </Text>

          <Text style={localStyles.issueDate}>
            Sent: {formatDateTime(issue.createdAt)}
          </Text>
        </View>

        <StatusPill status={issue.status} />
      </View>

      <View style={localStyles.issueBody}>
        <Text style={localStyles.blockLabel}>Message</Text>
        <Text style={localStyles.issueMessage}>
          {issue.message || 'No issue message available.'}
        </Text>
      </View>

      <View style={localStyles.responseBox}>
        <View style={localStyles.responseHeader}>
          <Text style={localStyles.blockLabel}>Latest Response</Text>
          <PriorityPill priority={issue.priority} color={priorityColor} />
        </View>

        <Text style={localStyles.responseText}>
          {issue.response ||
            issue.managerNote ||
            issue.adminNote ||
            'Waiting for response.'}
        </Text>

        {issue.updatedAt ? (
          <Text style={localStyles.updatedText}>
            Updated: {formatDateTime(issue.updatedAt)}
          </Text>
        ) : null}
      </View>
      <View style={localStyles.openChatRow}>
        <Ionicons name="chatbubble-ellipses-outline" size={15} color={UI.blue} />
        <Text style={localStyles.openChatText}>Open Chat</Text>
      </View>
    </TouchableOpacity>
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

function PriorityPill({ priority, color }) {
  return (
    <View style={[localStyles.priorityPill, { backgroundColor: color.bg }]}>
      <Text style={[localStyles.priorityText, { color: color.color }]}>
        {normalizePriority(priority)}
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
  openChatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: UI.softBlue,
  },
  openChatText: {
    color: UI.blue,
    fontSize: 12,
    fontWeight: '900',
  },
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

  raiseButton: {
    minHeight: 34,
    borderRadius: 15,
    backgroundColor: UI.green,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },

  raiseButtonText: {
    color: UI.white,
    fontSize: 11,
    fontWeight: '900',
    marginLeft: 4,
  },

  issueCard: {
    borderWidth: 1,
    borderColor: UI.line,
    borderRadius: 18,
    padding: 12,
    backgroundColor: UI.white,
    marginTop: 10,
  },

  issueTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },

  statusIcon: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  issueInfo: {
    flex: 1,
    paddingRight: 8,
  },

  issueTitle: {
    color: UI.navy,
    fontSize: 13,
    fontWeight: '900',
  },

  issueMeta: {
    color: UI.muted,
    fontSize: 11,
    fontWeight: '800',
    marginTop: 3,
  },

  issueDate: {
    color: UI.green,
    fontSize: 10,
    fontWeight: '900',
    marginTop: 5,
  },

  issueBody: {
    marginTop: 12,
    borderRadius: 14,
    padding: 11,
    backgroundColor: '#F8FAFC',
  },

  blockLabel: {
    color: UI.muted,
    fontWeight: '900',
    fontSize: 11,
    marginBottom: 4,
  },

  issueMessage: {
    color: UI.text,
    fontWeight: '700',
    fontSize: 12,
    lineHeight: 18,
  },

  responseBox: {
    marginTop: 10,
    backgroundColor: UI.softBlue,
    borderRadius: 14,
    padding: 11,
    borderWidth: 1,
    borderColor: '#D7EAFE',
  },

  responseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  responseText: {
    color: UI.text,
    fontWeight: '700',
    marginTop: 4,
    lineHeight: 19,
    fontSize: 12,
  },

  updatedText: {
    color: UI.blue,
    fontSize: 10,
    fontWeight: '900',
    marginTop: 6,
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

  priorityPill: {
    minHeight: 24,
    borderRadius: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },

  priorityText: {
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