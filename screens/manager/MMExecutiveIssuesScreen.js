
import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Linking,
  Alert,
  Platform,
  TextInput,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '../../utils/appStorage';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

import { useApp } from '../../context/AppContext';

import { listManagerIssues, updateIssueStatus, replyToIssue, listIssueReplies } from '../../api/issuesApi';
import { issueMatchesManagerInbox } from '../../utils/issueRouting';
import IssueChatPanel from '../../components/IssueChatPanel';

import {
  ManagerScreen,
  Card,
  Avatar,
  SectionTitle,
  COLORS,
} from './MMCommon';

const STORAGE_KEYS = {
  ISSUES: 'MM_EXECUTIVE_ISSUES',
  ADMIN_ISSUES: 'ADMIN_EXECUTIVE_ISSUES',
  ISSUE_REVIEWS: 'MM_EXECUTIVE_ISSUE_REVIEWS',
  MANAGER_NOTIFICATIONS: 'MM_MANAGER_NOTIFICATIONS',
};

const ISSUE_KEYS = [
  'MM_EXECUTIVE_ISSUES',
  'ME_EXECUTIVE_ISSUES',
  'ADMIN_EXECUTIVE_ISSUES',
  'MARKETING_EXECUTIVE_ISSUES',
  'MM_REPORTED_EXECUTIVE_ISSUES',
  'EXECUTIVE_REPORTED_ISSUES',
  'EMPLOYEE_REPORTED_ISSUES',
  'DAILY_EXECUTIVE_ISSUES',
];

const FILTERS = ['All', 'Open', 'In Progress', 'Resolved'];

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
    const now = new Date();
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  }

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function safeDate(value) {
  if (!value) return null;

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDateLabel(value) {
  const date = safeDate(value);

  if (!date) return '-';

  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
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
    parsed.reports,
    parsed.items,
    parsed.data,
    parsed.records,
    parsed.tickets,
    parsed.requests,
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
    const rows = extractArrayPayload(parsed);

    return Array.isArray(rows) ? rows : [];
  } catch (error) {
    return [];
  }
}

async function writeJsonArray(key, rows) {
  try {
    await AsyncStorage.setItem(
      key,
      JSON.stringify(Array.isArray(rows) ? rows : [])
    );
  } catch (error) {
    // Silent fail to avoid UI crash.
  }
}

async function readReviewMap() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.ISSUE_REVIEWS);

    if (!raw) return {};

    const parsed = JSON.parse(raw);

    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed
      : {};
  } catch (error) {
    return {};
  }
}

async function writeReviewMap(map) {
  try {
    await AsyncStorage.setItem(
      STORAGE_KEYS.ISSUE_REVIEWS,
      JSON.stringify(map || {})
    );
  } catch (error) {
    // Silent fail.
  }
}

function normalizeStatus(status) {
  const value = String(status || '').toLowerCase();

  if (value.includes('resolved') || value.includes('closed') || value.includes('done')) {
    return 'Resolved';
  }

  if (value.includes('repl')) {
    return 'Replied';
  }

  if (
    value.includes('progress') ||
    value.includes('working') ||
    value.includes('process')
  ) {
    return 'In Progress';
  }

  return 'Open';
}

function normalizePriority(priority) {
  const value = String(priority || '').toLowerCase();

  if (value.includes('high') || value.includes('urgent')) return 'High';
  if (value.includes('low')) return 'Low';

  return 'Medium';
}

function normalizeAttachment(item) {
  if (!item) return null;

  if (typeof item === 'string') {
    return {
      name: item.split('/').pop() || 'Attachment',
      uri: item,
      mimeType: '',
      size: 0,
    };
  }

  const uri =
    item.uri ||
    item.fileUri ||
    item.url ||
    item.path ||
    item.downloadUrl ||
    item.attachmentUri ||
    '';

  if (!uri && !item.name && !item.fileName) return null;

  return {
    name:
      item.fileName ||
      item.name ||
      item.title ||
      item.documentName ||
      item.attachmentName ||
      'Attachment',
    uri,
    mimeType: item.mimeType || item.type || '',
    size: item.size || item.fileSize || 0,
  };
}

function getIssueBaseId(item = {}, index = 0, sourceKey = STORAGE_KEYS.ISSUES) {
  return cleanText(
    item.issueId ||
      item.id ||
      item.ticketId ||
      item.requestId ||
      item.reportId ||
      '',
    `${sourceKey}-${item.employeeId || item.executiveId || item.staffId || 'EMP'}-${item.createdAt || item.date || index}`
  );
}

function getIssueKey(item = {}, index = 0, sourceKey = STORAGE_KEYS.ISSUES) {
  const baseId = getIssueBaseId(item, index, sourceKey);
  const executiveId =
    item.executiveId ||
    item.employeeId ||
    item.staffId ||
    item.reportedById ||
    item.userId ||
    'EMP';

  return `${sourceKey}|${baseId}|${executiveId}`;
}

function hasIssueText(item) {
  return Boolean(
    item?.message ||
      item?.description ||
      item?.issue ||
      item?.details ||
      item?.remarks ||
      item?.reason ||
      item?.title ||
      item?.subject ||
      item?.issueTitle
  );
}

function normalizeIssue(item = {}, index = 0, sourceKey = STORAGE_KEYS.ISSUES) {
  const createdAt =
    item.createdAt ||
    item.reportedAt ||
    item.submittedAt ||
    item.updatedAt ||
    item.date ||
    new Date().toISOString();

  const executiveName = cleanText(
    item.executiveName ||
      item.employeeName ||
      item.reportedBy ||
      item.reportedByName ||
      item.name ||
      item.userName,
    'Executive'
  );

  const executiveId = cleanText(
    item.executiveId ||
      item.employeeId ||
      item.staffId ||
      item.reportedById ||
      item.userId,
    `EMP-${index + 1}`
  );

  const issueId = getIssueBaseId(
    {
      ...item,
      executiveId,
      employeeId: executiveId,
      createdAt,
    },
    index,
    sourceKey
  );

  const attachments = [];

  if (Array.isArray(item.attachments)) {
    item.attachments.forEach(file => {
      const normalized = normalizeAttachment(file);
      if (normalized) attachments.push(normalized);
    });
  }

  if (item.attachment) {
    const normalized = normalizeAttachment(item.attachment);
    if (normalized) attachments.push(normalized);
  }

  if (item.attachmentUri || item.fileUri || item.documentUri) {
    const normalized = normalizeAttachment({
      name: item.attachmentName || item.fileName || item.documentName || 'Attachment',
      uri: item.attachmentUri || item.fileUri || item.documentUri,
      mimeType: item.mimeType,
      size: item.fileSize || item.size,
    });

    if (normalized) attachments.push(normalized);
  }

  const normalized = {
    ...item,
    id: issueId,
    issueId,
    executiveId,
    employeeId: executiveId,
    staffId: item.staffId || executiveId,
    executiveName,
    employeeName: executiveName,
    executiveRole: cleanText(
      item.executiveRole ||
        item.employeeRole ||
        item.role ||
        item.designation,
      'Marketing Executive'
    ),
    phone: cleanText(item.phone || item.mobile || item.contact, ''),
    email: cleanText(item.email, ''),
    title: cleanText(
      item.title ||
        item.issueTitle ||
        item.subject ||
        item.heading,
      'Reported Issue'
    ),
    category: cleanText(item.category || item.type || item.issueType, 'General'),
    priority: normalizePriority(item.priority),
    status: normalizeStatus(item.status),
    message: cleanText(
      item.message ||
        item.description ||
        item.issue ||
        item.details ||
        item.remarks ||
        item.reason,
      'No issue details provided.'
    ),
    dateKey: item.dateKey || makeDateKey(createdAt),
    createdAt,
    updatedAt: item.updatedAt || '',
    managerNote: item.managerNote || item.reply || item.latestReplyMessage || '',
    latestReply: item.latestReply || null,
    latestReplyMessage: item.latestReplyMessage || item.reply || item.managerNote || '',
    latestReplyBy: item.latestReplyBy || '',
    latestReplyRole: item.latestReplyRole || '',
    replies: Array.isArray(item.replies) ? item.replies : [],
    reporterName: item.reporterName || executiveName,
    attachments,
    sourceKey,
    sourceIndex: item.sourceIndex ?? index,
  };

  normalized.issueKey = getIssueKey(normalized, index, sourceKey);

  return normalized;
}

function mergeUniqueIssues(rows) {
  const map = new Map();

  rows.filter(Boolean).forEach((item, index) => {
    const normalized = normalizeIssue(
      item,
      item.sourceIndex ?? index,
      item.sourceKey || STORAGE_KEYS.ISSUES
    );

    if (!map.has(normalized.issueKey)) {
      map.set(normalized.issueKey, normalized);
    } else {
      map.set(normalized.issueKey, {
        ...map.get(normalized.issueKey),
        ...normalized,
      });
    }
  });

  return Array.from(map.values()).sort((a, b) => {
    const first = safeDate(a.createdAt)?.getTime() || 0;
    const second = safeDate(b.createdAt)?.getTime() || 0;

    return second - first;
  });
}

async function readExecutiveIssues() {
  try {
    const allKeys = await AsyncStorage.getAllKeys();

    const dynamicKeys = allKeys.filter(key => {
      const value = String(key || '').toLowerCase();

      const isIssueKey =
        value.includes('issue') ||
        value.includes('reported') ||
        value.includes('complaint') ||
        value.includes('problem');

      const isMarketingKey =
        value.includes('mm_') ||
        value.includes('marketing');

      return isIssueKey && isMarketingKey;
    });

    const finalKeys = Array.from(new Set([...ISSUE_KEYS, ...dynamicKeys])).filter(
      key => !String(key || '').toUpperCase().includes('ADMIN_')
    );
    const entries = await AsyncStorage.multiGet(finalKeys);

    const rows = [];

    try {
      const apiResult = await listManagerIssues();
      if (apiResult.ok && Array.isArray(apiResult.data)) {
        return mergeUniqueIssues(
          apiResult.data
            .filter(item => hasIssueText(item) && issueMatchesManagerInbox(item, 'MARKETING_MANAGER'))
            .map((item, index) => ({
              ...item,
              sourceKey: 'BACKEND_MANAGER_ISSUES',
              sourceIndex: index,
            }))
        );
      }
    } catch (error) {
      // If backend is unreachable, use strictly filtered local fallback only.
    }

    entries.forEach(([key, raw]) => {
      if (!raw) return;

      try {
        const parsed = JSON.parse(raw);
        const array = extractArrayPayload(parsed);

        array.forEach((item, index) => {
          if (hasIssueText(item) && issueMatchesManagerInbox({ ...item, sourceKey: key }, 'MARKETING_MANAGER')) {
            rows.push({
              ...item,
              sourceKey: key,
              sourceIndex: index,
            });
          }
        });
      } catch (error) {
        // Ignore non-issue storage rows.
      }
    });

    return mergeUniqueIssues(rows);
  } catch (error) {
    return [];
  }
}

function applyReviewMap(issue, reviewMap) {
  const review = reviewMap?.[issue.issueKey];

  if (!review) return issue;

  return {
    ...issue,
    status: normalizeStatus(review.status || issue.status),
    managerNote: review.managerNote || issue.managerNote || '',
    updatedAt: review.updatedAt || issue.updatedAt || '',
  };
}

function applyFilter(issue, filter) {
  if (filter === 'All') return true;
  return normalizeStatus(issue.status) === filter;
}

function isResolvedIssue(issue) {
  const status = String(issue?.status || '').toLowerCase();
  return status.includes('resolved') || status.includes('closed');
}

function getStatusStyle(status) {
  const finalStatus = normalizeStatus(status);

  if (finalStatus === 'Resolved') {
    return {
      bg: COLORS.softGreen || '#EAF8F0',
      color: COLORS.green,
      icon: 'checkmark-circle',
    };
  }

  if (finalStatus === 'In Progress') {
    return {
      bg: COLORS.softBlue || '#EAF4FF',
      color: COLORS.blue || '#0C65A8',
      icon: 'sync-circle',
    };
  }

  if (finalStatus === 'Replied') {
    return {
      bg: COLORS.softBlue || '#EAF4FF',
      color: COLORS.blue || '#0C65A8',
      icon: 'chatbox-ellipses',
    };
  }

  return {
    bg: COLORS.softOrange || '#FFF4E5',
    color: COLORS.orange || '#F57C00',
    icon: 'alert-circle',
  };
}

function getPriorityStyle(priority) {
  const finalPriority = normalizePriority(priority);

  if (finalPriority === 'High') {
    return {
      bg: COLORS.softRed || '#FDECEC',
      color: COLORS.red || '#D92D20',
    };
  }

  if (finalPriority === 'Low') {
    return {
      bg: COLORS.softGreen || '#EAF8F0',
      color: COLORS.green,
    };
  }

  return {
    bg: COLORS.softOrange || '#FFF4E5',
    color: COLORS.orange || '#F57C00',
  };
}

function getFileSize(size) {
  const value = Number(size || 0);

  if (!value) return 'File';
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${Math.round(value / 1024)} KB`;

  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

async function updateIssueInStorage(updatedIssue) {
  const finalIssue = {
    ...updatedIssue,
    status: normalizeStatus(updatedIssue.status),
    updatedAt: updatedIssue.updatedAt || new Date().toISOString(),
  };

  for (const key of ISSUE_KEYS) {
    const rows = await readJsonArray(key);

    if (!rows.length) continue;

    let found = false;

    const updatedRows = rows.map((item, index) => {
      const normalized = normalizeIssue(
        {
          ...item,
          sourceKey: key,
          sourceIndex: index,
        },
        index,
        key
      );

      if (normalized.issueKey !== finalIssue.issueKey) return item;

      found = true;

      return {
        ...item,
        ...finalIssue,
        id: finalIssue.id,
        issueId: finalIssue.issueId,
        status: finalIssue.status,
        managerNote: finalIssue.managerNote || '',
        updatedAt: finalIssue.updatedAt,
      };
    });

    if (found) {
      await writeJsonArray(key, updatedRows);
    }
  }

  const managerRows = await readJsonArray(STORAGE_KEYS.ISSUES);

  const existsInManager = managerRows.some((item, index) => {
    const normalized = normalizeIssue(
      {
        ...item,
        sourceKey: STORAGE_KEYS.ISSUES,
        sourceIndex: index,
      },
      index,
      STORAGE_KEYS.ISSUES
    );

    return normalized.issueKey === finalIssue.issueKey;
  });

  if (!existsInManager) {
    await writeJsonArray(STORAGE_KEYS.ISSUES, [
      {
        ...finalIssue,
        sourceKey: STORAGE_KEYS.ISSUES,
        sourceIndex: 0,
      },
      ...managerRows,
    ]);
  }
}

async function addManagerNotification(issue, status) {
  try {
    const key = STORAGE_KEYS.MANAGER_NOTIFICATIONS;
    const oldRows = await readJsonArray(key);

    const notification = {
      id: `MM-ISSUE-${issue.issueId}-${Date.now()}`,
      title: `Issue ${status}`,
      message: `${issue.executiveName} issue "${issue.title}" marked as ${status}.`,
      icon:
        status === 'Resolved'
          ? 'checkmark-circle-outline'
          : status === 'In Progress'
            ? 'sync-circle-outline'
            : 'alert-circle-outline',
      category: 'Issue',
      relatedId: issue.issueId,
      relatedType: 'ISSUE',
      route: 'MMExecutiveIssues',
      read: false,
      createdAt: new Date().toISOString(),
    };

    await writeJsonArray(key, [notification, ...oldRows]);
  } catch (error) {
    // Silent fail.
  }
}

async function openUrl(url, setToast) {
  try {
    const supported = await Linking.canOpenURL(url);

    if (!supported) {
      setToast('Unable to open this option.');
      return;
    }

    await Linking.openURL(url);
  } catch (error) {
    setToast('Unable to open this option.');
  }
}

export default function MMExecutiveIssuesScreen({ navigation }) {
  const app = useApp();

  const [storageIssues, setStorageIssues] = useState([]);
  const [reviewMap, setReviewMap] = useState({});
  const [activeFilter, setActiveFilter] = useState('All');
  const [selected, setSelected] = useState(null);
  const [screenMode, setScreenMode] = useState('list');
  const [managerNote, setManagerNote] = useState('');
  const [chatReplies, setChatReplies] = useState([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setToast('');

    try {
      const [storedIssues, storedReviews] = await Promise.all([
        readExecutiveIssues(),
        readReviewMap(),
      ]);

      setStorageIssues(storedIssues);
      setReviewMap(storedReviews);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const finalIssues = useMemo(() => {
    // Manager issue chat must be scoped to the logged-in manager profile.
    // Backend already returns only issues assigned to this manager. Avoid merging
    // global AppContext issues here because they can belong to another role/person.
    const merged = mergeUniqueIssues(
      storageIssues.filter(item => issueMatchesManagerInbox(item, 'MARKETING_MANAGER'))
    );

    return merged.map(item => applyReviewMap(item, reviewMap));
  }, [reviewMap, storageIssues]);

  React.useEffect(() => {
    if (finalIssues.length === 0) {
      setSelected(null);
      setManagerNote('');
      return;
    }

    setSelected(current => {
      if (current) {
        const latest = finalIssues.find(item => item.issueKey === current.issueKey);

        if (latest) {
          setManagerNote(latest.managerNote || '');
          return latest;
        }
      }

      setManagerNote(finalIssues[0]?.managerNote || '');
      return finalIssues[0];
    });
  }, [finalIssues]);

  const filteredIssues = useMemo(() => {
    return finalIssues.filter(item => applyFilter(item, activeFilter));
  }, [activeFilter, finalIssues]);

  function getFilterCount(filter) {
    return finalIssues.filter(item => applyFilter(item, filter)).length;
  }

  function showToast(text) {
    setToast(text);

    setTimeout(() => {
      setToast('');
    }, 1800);
  }

  async function refreshIssueReplies(issue) {
    if (!issue) {
      setChatReplies([]);
      return;
    }

    const fallbackReplies = Array.isArray(issue.replies) ? issue.replies : [];
    setChatReplies(fallbackReplies);

    try {
      const result = await listIssueReplies(issue.issueId || issue.id);
      if (result.ok && Array.isArray(result.data)) {
        setChatReplies(result.data);
      }
    } catch (error) {
      // Local issues may not have backend reply history.
    }
  }

  async function openIssue(issue) {
    setSelected(issue);
    setManagerNote('');
    setScreenMode('details');
    await refreshIssueReplies(issue);
  }

  function goBackToList() {
    setScreenMode('list');
  }

  async function saveIssueReview(issue, nextStatus, noteText = managerNote) {
    if (!issue) return;

    if (isResolvedIssue(issue)) {
      Alert.alert('Issue resolved', 'This issue is already resolved. Chat is closed and cannot be reopened.');
      return;
    }

    const status = normalizeStatus(nextStatus || issue.status);
    const now = new Date().toISOString();

    const updatedIssue = {
      ...issue,
      status,
      managerNote: noteText || '',
      updatedAt: now,
    };

    try {
      const replyMessage = String(noteText || '').trim();
      const backendResult = replyMessage
        ? await replyToIssue(issue.issueId || issue.id, {
            message: replyMessage,
            reply: replyMessage,
            note: replyMessage,
            status,
          })
        : await updateIssueStatus(issue.issueId || issue.id, { status });

      if (backendResult && backendResult.ok === false) {
        showToast(backendResult.message || 'Unable to update this issue.');
        return;
      }
    } catch (error) {
      showToast('Unable to connect to server. Please try again.');
      return;
    }

    const updatedReviewMap = {
      ...reviewMap,
      [issue.issueKey]: {
        status,
        updatedAt: now,
        executiveId: issue.executiveId,
        executiveName: issue.executiveName,
        title: issue.title,
        managerNote: noteText || '',
      },
    };

    await writeReviewMap(updatedReviewMap);
    await updateIssueInStorage(updatedIssue);
    await addManagerNotification(updatedIssue, status);

    if (app?.updateIssueRequest) {
      await app.updateIssueRequest(issue.issueId, updatedIssue);
    }

    if (app?.addNotification) {
      await app.addNotification({
        id: `MM-ISSUE-${issue.issueId}-${Date.now()}`,
        title: `Issue ${status}`,
        message: `${issue.executiveName} issue marked as ${status}.`,
        category: 'Issue',
        relatedId: issue.issueId,
        relatedType: 'ISSUE',
        route: 'MMExecutiveIssues',
        read: false,
        icon:
          status === 'Resolved'
            ? 'checkmark-circle-outline'
            : status === 'In Progress'
              ? 'sync-circle-outline'
              : 'alert-circle-outline',
        createdAt: now,
      });
    }

    setReviewMap(updatedReviewMap);
    setSelected(updatedIssue);
    setManagerNote('');
    await refreshIssueReplies(updatedIssue);
    setToast(`Issue marked as ${status}.`);
  }

  async function openAttachment(file) {
    const uri =
      file?.uri ||
      file?.fileUri ||
      file?.url ||
      file?.path ||
      file?.downloadUrl ||
      '';

    if (!uri) {
      showToast('Attachment path is not available.');
      return;
    }

    try {
      if (Platform.OS === 'web') {
        await openUrl(uri, setToast);
        return;
      }

      const isRemote = /^https?:\/\//i.test(uri);

      if (isRemote) {
        await openUrl(uri, setToast);
        return;
      }

      if (String(uri).startsWith('file://')) {
        const fileInfo = await FileSystem.getInfoAsync(uri);

        if (!fileInfo.exists) {
          showToast('This attachment is not available on this device.');
          return;
        }
      }

      const canShare = await Sharing.isAvailableAsync();

      if (canShare) {
        await Sharing.shareAsync(uri, {
          dialogTitle: 'Open Issue Attachment',
        });
        return;
      }

      await openUrl(uri, setToast);
    } catch (error) {
      showToast('Unable to open this attachment.');
    }
  }

  function callExecutive() {
    const phone = cleanText(selected?.phone, '');

    if (!phone) {
      showToast('Executive phone number is not available.');
      return;
    }

    openUrl(`tel:${phone}`, setToast);
  }

  function mailExecutive() {
    const email = cleanText(selected?.email, '');

    if (!email) {
      showToast('Executive email is not available.');
      return;
    }

    const subject = encodeURIComponent(`Issue Update: ${selected.title}`);
    openUrl(`mailto:${email}?subject=${subject}`, setToast);
  }

  if (screenMode === 'details') {
    return (
      <ManagerScreen
        navigation={navigation}
        title="Issue Details"
        subtitle="Read full issue details reported by executive."
        active="Work"
      >
        <TouchableOpacity
          activeOpacity={0.85}
          style={localStyles.backButton}
          onPress={goBackToList}
        >
          <Ionicons name="chevron-back" size={18} color={COLORS.navy} />
          <Text style={localStyles.backText}>Back to Issues</Text>
        </TouchableOpacity>

        {!!toast ? (
          <ToastMessage message={toast} />
        ) : null}

        {!selected ? (
          <Card>
            <EmptyState
              icon="alert-circle-outline"
              title="Issue not found"
              text="Please open an issue from executive issues list."
            />
          </Card>
        ) : (
          <>
            <Card>
              <View style={localStyles.headerRow}>
                <Avatar
                  label={String(selected.executiveName || 'E')
                    .charAt(0)
                    .toUpperCase()}
                  size={56}
                />

                <View style={localStyles.headerInfo}>
                  <Text style={localStyles.name} numberOfLines={1}>
                    {selected.executiveName}
                  </Text>

                  <Text style={localStyles.role} numberOfLines={1}>
                    {selected.executiveRole} • {selected.executiveId}
                  </Text>

                  <View style={localStyles.pillRow}>
                    <StatusPill status={selected.status} />
                    <PriorityPill priority={selected.priority} />
                  </View>
                </View>
              </View>
            </Card>

            <Card>
              <SectionTitle title="Issue Report" />

              <View style={localStyles.issueBox}>
                <Text style={localStyles.issueBoxTitle}>
                  {selected.title}
                </Text>

                <Text style={localStyles.issueBoxMessage}>
                  {selected.message || 'No issue details provided.'}
                </Text>
              </View>

              <InfoLine
                icon="apps-outline"
                label="Category"
                value={selected.category}
              />

              <InfoLine
                icon="alert-outline"
                label="Priority"
                value={selected.priority}
              />

              <InfoLine
                icon="time-outline"
                label="Reported"
                value={formatDateTime(selected.createdAt)}
              />

              <InfoLine
                icon="calendar-outline"
                label="Date"
                value={selected.dateKey || formatDateLabel(selected.createdAt)}
              />

              <InfoLine
                icon="sync-outline"
                label="Last Update"
                value={selected.updatedAt ? formatDateTime(selected.updatedAt) : '-'}
              />
            </Card>

            <IssueChatPanel
              issue={selected}
              replies={chatReplies}
              replyText={managerNote}
              onChangeReplyText={setManagerNote}
              onSendReply={() => saveIssueReview(selected, 'Replied', managerNote)}
              onResolve={() => saveIssueReview(selected, 'Resolved', managerNote)}
              colors={COLORS}
              title="Issue Chat"
              inputPlaceholder="Type reply and continue chat with this executive..."
              sendLabel="Send Reply"
              resolveLabel="Resolve"
              allowResolve={!isResolvedIssue(selected)}
              loading={chatLoading}
            />

            <Card>
              <SectionTitle title="Contact Executive" />

              <View style={localStyles.contactRow}>
                <TouchableOpacity
                  activeOpacity={0.88}
                  style={localStyles.contactButton}
                  onPress={callExecutive}
                >
                  <Ionicons name="call-outline" size={18} color={COLORS.green} />
                  <Text style={localStyles.contactText}>Call</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.88}
                  style={[localStyles.contactButton, localStyles.contactButtonLast]}
                  onPress={mailExecutive}
                >
                  <Ionicons name="mail-outline" size={18} color={COLORS.green} />
                  <Text style={localStyles.contactText}>Email</Text>
                </TouchableOpacity>
              </View>

              <InfoLine
                icon="call-outline"
                label="Phone"
                value={selected.phone || '-'}
              />

              <InfoLine
                icon="mail-outline"
                label="Email"
                value={selected.email || '-'}
              />
            </Card>

            <Card>
              <SectionTitle title="Attachments" />

              {Array.isArray(selected.attachments) &&
              selected.attachments.length > 0 ? (
                selected.attachments.map((file, index) => {
                  const name = file?.name || `Attachment ${index + 1}`;

                  return (
                    <TouchableOpacity
                      key={`${name}-${index}`}
                      activeOpacity={0.88}
                      style={localStyles.attachmentCard}
                      onPress={() => openAttachment(file)}
                    >
                      <View style={localStyles.attachmentIcon}>
                        <Ionicons
                          name="attach-outline"
                          size={22}
                          color={COLORS.green}
                        />
                      </View>

                      <View style={localStyles.attachmentInfo}>
                        <Text
                          style={localStyles.attachmentName}
                          numberOfLines={1}
                        >
                          {name}
                        </Text>

                        <Text
                          style={localStyles.attachmentMeta}
                          numberOfLines={1}
                        >
                          {getFileSize(file?.size)} • Tap to open
                        </Text>
                      </View>

                      <Ionicons
                        name="open-outline"
                        size={18}
                        color={COLORS.muted}
                      />
                    </TouchableOpacity>
                  );
                })
              ) : (
                <EmptyState
                  icon="attach-outline"
                  title="No attachments"
                  text="Executive did not attach any file for this issue."
                />
              )}
            </Card>

            {!isResolvedIssue(selected) ? (
            <View style={localStyles.actionRow}>
              <TouchableOpacity
                activeOpacity={0.88}
                style={[localStyles.actionButton, localStyles.progressAction]}
                onPress={() =>
                  saveIssueReview(selected, 'In Progress', managerNote)
                }
              >
                <Ionicons
                  name="sync-circle-outline"
                  size={18}
                  color={COLORS.blue || '#0C65A8'}
                />
                <Text
                  style={[
                    localStyles.actionText,
                    { color: COLORS.blue || '#0C65A8' },
                  ]}
                >
                  Progress
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.88}
                style={[localStyles.actionButton, localStyles.resolveAction]}
                onPress={() =>
                  saveIssueReview(selected, 'Resolved', managerNote)
                }
              >
                <Ionicons
                  name="checkmark-circle-outline"
                  size={18}
                  color={COLORS.green}
                />
                <Text style={[localStyles.actionText, { color: COLORS.green }]}>
                  Resolve
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.88}
                style={[localStyles.actionButton, localStyles.openAction]}
                onPress={() => saveIssueReview(selected, 'Open', managerNote)}
              >
                <Ionicons
                  name="alert-circle-outline"
                  size={18}
                  color={COLORS.orange || '#F57C00'}
                />
                <Text
                  style={[
                    localStyles.actionText,
                    { color: COLORS.orange || '#F57C00' },
                  ]}
                >
                  Reopen
                </Text>
              </TouchableOpacity>
            </View>
            ) : null}
          </>
        )}
      </ManagerScreen>
    );
  }

  return (
    <ManagerScreen
      navigation={navigation}
      title="Executive Issues"
      subtitle="Read issues reported by executives, reply, and update status."
      active="Work"
    >
      {!!toast ? (
        <ToastMessage message={toast} />
      ) : null}

      <View style={localStyles.filterRow}>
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
      </View>

      <Card>
        <View style={localStyles.cardTitleRow}>
          <SectionTitle title="Reported Issues" />

          <TouchableOpacity
            activeOpacity={0.85}
            style={localStyles.refreshButton}
            onPress={loadData}
            disabled={loading}
          >
            <Ionicons
              name={loading ? 'hourglass-outline' : 'refresh-outline'}
              size={20}
              color={COLORS.green}
            />
          </TouchableOpacity>
        </View>

        {filteredIssues.length === 0 ? (
          <EmptyState
            icon="alert-circle-outline"
            title="No issues found"
            text="When executives report any issue, it will appear here."
          />
        ) : (
          filteredIssues.map(issue => {
            const active = selected?.issueKey === issue.issueKey;

            return (
              <TouchableOpacity
                key={issue.issueKey}
                activeOpacity={0.88}
                style={[
                  localStyles.issueCard,
                  active && localStyles.issueCardActive,
                ]}
                onPress={() => openIssue(issue)}
              >
                <Avatar
                  label={String(issue.executiveName || 'E')
                    .charAt(0)
                    .toUpperCase()}
                  size={40}
                />

                <View style={localStyles.issueInfo}>
                  <Text style={localStyles.executiveName} numberOfLines={1}>
                    {issue.executiveName}
                  </Text>

                  <Text style={localStyles.issueTitle} numberOfLines={1}>
                    {issue.title}
                  </Text>

                  <Text style={localStyles.issueMessage} numberOfLines={2}>
                    {issue.message}
                  </Text>

                  <Text style={localStyles.issueTime} numberOfLines={1}>
                    {issue.category} • {formatDateTime(issue.createdAt)}
                  </Text>
                </View>

                <View style={localStyles.rightWrap}>
                  <StatusPill status={issue.status} />
                  <PriorityPill priority={issue.priority} />
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </Card>

      <Card>
        <SectionTitle title="Selected Issue Preview" />

        {!selected ? (
          <EmptyState
            icon="reader-outline"
            title="No issue selected"
            text="Click any executive issue to view full details."
          />
        ) : (
          <>
            <View style={localStyles.detailHeader}>
              <Avatar
                label={String(selected.executiveName || 'E')
                  .charAt(0)
                  .toUpperCase()}
                size={52}
              />

              <View style={localStyles.detailHeaderInfo}>
                <Text style={localStyles.detailName} numberOfLines={1}>
                  {selected.executiveName}
                </Text>

                <Text style={localStyles.detailRole} numberOfLines={1}>
                  {selected.executiveRole} • {selected.executiveId}
                </Text>

                <View style={localStyles.detailPills}>
                  <StatusPill status={selected.status} />
                  <PriorityPill priority={selected.priority} />
                </View>
              </View>
            </View>

            <View style={localStyles.issueBox}>
              <Text style={localStyles.issueBoxTitle}>{selected.title}</Text>

              <Text style={localStyles.issueBoxMessage}>
                {selected.message}
              </Text>
            </View>

            <InfoLine
              icon="apps-outline"
              label="Category"
              value={selected.category}
            />

            <InfoLine
              icon="time-outline"
              label="Reported"
              value={formatDateTime(selected.createdAt)}
            />

            <InfoLine
              icon="sync-outline"
              label="Last Update"
              value={selected.updatedAt ? formatDateTime(selected.updatedAt) : '-'}
            />

            <TouchableOpacity
              activeOpacity={0.88}
              style={localStyles.fullDetailsButton}
              onPress={() => openIssue(selected)}
            >
              <Ionicons name="open-outline" size={18} color={COLORS.white} />
              <Text style={localStyles.fullDetailsText}>Open Full Details</Text>
            </TouchableOpacity>

            <IssueChatPanel
                issue={selected}
                replies={chatReplies}
                replyText={managerNote}
                onChangeReplyText={setManagerNote}
                onSendReply={() => saveIssueReview(selected, 'Replied', managerNote)}
                onResolve={() => saveIssueReview(selected, 'Resolved', managerNote)}
                colors={COLORS}
                title="Quick Chat"
                inputPlaceholder="Type reply here and send to this executive..."
                sendLabel="Send Reply"
                resolveLabel="Resolve"
                allowResolve={!isResolvedIssue(selected)}
                loading={chatLoading}
              />
          </>
        )}
      </Card>

      {selected && !isResolvedIssue(selected) ? (
        <View style={localStyles.actionRow}>
          <TouchableOpacity
            activeOpacity={0.88}
            style={[localStyles.actionButton, localStyles.progressAction]}
            onPress={() => saveIssueReview(selected, 'In Progress')}
          >
            <Ionicons
              name="sync-circle-outline"
              size={18}
              color={COLORS.blue || '#0C65A8'}
            />
            <Text
              style={[
                localStyles.actionText,
                { color: COLORS.blue || '#0C65A8' },
              ]}
            >
              Progress
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.88}
            style={[localStyles.actionButton, localStyles.resolveAction]}
            onPress={() => saveIssueReview(selected, 'Resolved')}
          >
            <Ionicons
              name="checkmark-circle-outline"
              size={18}
              color={COLORS.green}
            />
            <Text style={[localStyles.actionText, { color: COLORS.green }]}>
              Resolve
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.88}
            style={[localStyles.actionButton, localStyles.openAction]}
            onPress={() => saveIssueReview(selected, 'Open')}
          >
            <Ionicons
              name="alert-circle-outline"
              size={18}
              color={COLORS.orange || '#F57C00'}
            />
            <Text
              style={[
                localStyles.actionText,
                { color: COLORS.orange || '#F57C00' },
              ]}
            >
              Reopen
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </ManagerScreen>
  );
}

function StatusPill({ status }) {
  const finalStatus = normalizeStatus(status);
  const color = getStatusStyle(finalStatus);

  return (
    <View style={[localStyles.statusPill, { backgroundColor: color.bg }]}>
      <Ionicons name={color.icon} size={12} color={color.color} />
      <Text style={[localStyles.statusText, { color: color.color }]}>
        {finalStatus}
      </Text>
    </View>
  );
}

function PriorityPill({ priority }) {
  const finalPriority = normalizePriority(priority);
  const color = getPriorityStyle(finalPriority);

  return (
    <View style={[localStyles.priorityPill, { backgroundColor: color.bg }]}>
      <Text style={[localStyles.priorityText, { color: color.color }]}>
        {finalPriority}
      </Text>
    </View>
  );
}

function InfoLine({ icon, label, value }) {
  return (
    <View style={localStyles.infoLine}>
      <Ionicons name={icon} size={16} color={COLORS.muted} />
      <Text style={localStyles.infoLabel}>{label}</Text>
      <Text style={localStyles.infoValue} numberOfLines={3}>
        {value || '-'}
      </Text>
    </View>
  );
}

function EmptyState({ icon, title, text }) {
  return (
    <View style={localStyles.emptyBox}>
      <Ionicons name={icon} size={30} color={COLORS.muted} />
      <Text style={localStyles.emptyTitle}>{title}</Text>
      <Text style={localStyles.emptyText}>{text}</Text>
    </View>
  );
}

function ToastMessage({ message }) {
  return (
    <View style={localStyles.toastBox}>
      <Ionicons name="information-circle-outline" size={18} color={COLORS.green} />
      <Text style={localStyles.toastText}>{message}</Text>
    </View>
  );
}

const localStyles = StyleSheet.create({
  toastBox: {
    borderWidth: 1,
    borderColor: '#BCEBD1',
    backgroundColor: COLORS.softGreen || '#EAF8F0',
    borderRadius: 14,
    padding: 11,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },

  toastText: {
    flex: 1,
    color: COLORS.navy,
    fontWeight: '800',
    fontSize: 12,
    marginLeft: 8,
    lineHeight: 17,
  },

  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    minHeight: 38,
    borderRadius: 18,
    paddingHorizontal: 12,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    marginBottom: 12,
  },

  backText: {
    color: COLORS.navy,
    fontWeight: '900',
    fontSize: 12,
    marginLeft: 4,
  },

  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 12,
  },

  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
    marginRight: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: COLORS.line,
  },

  filterChipActive: {
    backgroundColor: COLORS.green,
    borderColor: COLORS.green,
  },

  filterText: {
    color: COLORS.navy,
    fontWeight: '900',
    fontSize: 12,
  },

  filterTextActive: {
    color: COLORS.white,
  },

  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  refreshButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },

  issueCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
    marginBottom: 10,
    backgroundColor: COLORS.white,
  },

  issueCardActive: {
    borderWidth: 1.5,
    borderColor: COLORS.blue || '#0C65A8',
    backgroundColor: COLORS.softBlue || '#EAF4FF',
  },

  issueInfo: {
    flex: 1,
    marginLeft: 10,
    paddingRight: 8,
  },

  executiveName: {
    color: COLORS.navy,
    fontWeight: '900',
    fontSize: 13,
  },

  issueTitle: {
    color: COLORS.text || COLORS.navy,
    fontWeight: '900',
    fontSize: 12,
    marginTop: 2,
  },

  issueMessage: {
    color: COLORS.muted,
    fontWeight: '700',
    fontSize: 11,
    lineHeight: 16,
    marginTop: 3,
  },

  issueTime: {
    color: COLORS.green,
    fontWeight: '800',
    fontSize: 10,
    marginTop: 3,
  },

  rightWrap: {
    alignItems: 'flex-end',
  },

  statusPill: {
    minHeight: 26,
    borderRadius: 13,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    maxWidth: 120,
  },

  statusText: {
    fontSize: 10,
    fontWeight: '900',
    marginLeft: 4,
  },

  priorityPill: {
    minHeight: 23,
    borderRadius: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 5,
    marginLeft: 7,
  },

  priorityText: {
    fontSize: 10,
    fontWeight: '900',
  },

  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },

  detailHeaderInfo: {
    flex: 1,
    marginLeft: 12,
  },

  detailName: {
    color: COLORS.navy,
    fontWeight: '900',
    fontSize: 15,
  },

  detailRole: {
    color: COLORS.muted,
    fontWeight: '800',
    fontSize: 12,
    marginTop: 3,
  },

  detailPills: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },

  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  headerInfo: {
    flex: 1,
    marginLeft: 12,
  },

  name: {
    color: COLORS.navy,
    fontSize: 16,
    fontWeight: '900',
  },

  role: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '800',
    marginTop: 3,
  },

  pillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 9,
  },

  issueBox: {
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 18,
    padding: 13,
    backgroundColor: COLORS.white,
    marginTop: 12,
  },

  issueBoxTitle: {
    color: COLORS.navy,
    fontWeight: '900',
    fontSize: 15,
    lineHeight: 20,
  },

  issueBoxMessage: {
    color: COLORS.muted,
    fontWeight: '700',
    fontSize: 13,
    lineHeight: 20,
    marginTop: 9,
  },

  infoLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 12,
  },

  infoLabel: {
    color: COLORS.muted,
    fontWeight: '700',
    marginLeft: 7,
    width: 92,
    fontSize: 12,
  },

  infoValue: {
    color: COLORS.navy,
    fontWeight: '900',
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },

  quickReplyBox: {
    marginTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#EEF2F7',
    paddingTop: 14,
  },

  noteInput: {
    minHeight: 96,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: '700',
    textAlignVertical: 'top',
    backgroundColor: COLORS.white,
    marginTop: 8,
  },

  saveNoteButton: {
    height: 42,
    borderRadius: 16,
    backgroundColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginTop: 12,
  },

  saveNoteText: {
    color: COLORS.white,
    fontWeight: '900',
    fontSize: 13,
    marginLeft: 7,
  },

  contactRow: {
    flexDirection: 'row',
    marginTop: 6,
    marginBottom: 6,
  },

  contactButton: {
    flex: 1,
    height: 42,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.green,
    backgroundColor: COLORS.softGreen || '#EAF8F0',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginRight: 8,
  },

  contactButtonLast: {
    marginRight: 0,
  },

  contactText: {
    color: COLORS.green,
    fontSize: 13,
    fontWeight: '900',
    marginLeft: 6,
  },

  attachmentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 16,
    padding: 11,
    backgroundColor: COLORS.white,
    marginTop: 9,
  },

  attachmentIcon: {
    width: 42,
    height: 42,
    borderRadius: 15,
    backgroundColor: COLORS.softGreen || '#EAF8F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  attachmentInfo: {
    flex: 1,
  },

  attachmentName: {
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: '900',
  },

  attachmentMeta: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '700',
    marginTop: 3,
  },

  fullDetailsButton: {
    height: 44,
    borderRadius: 16,
    backgroundColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginTop: 16,
  },

  fullDetailsText: {
    color: COLORS.white,
    fontWeight: '900',
    fontSize: 13,
    marginLeft: 7,
  },

  actionRow: {
    flexDirection: 'row',
    marginBottom: 14,
  },

  actionButton: {
    flex: 1,
    minHeight: 42,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    flexDirection: 'row',
    backgroundColor: COLORS.white,
  },

  progressAction: {
    borderColor: COLORS.blue || '#0C65A8',
    backgroundColor: COLORS.softBlue || '#EAF4FF',
  },

  resolveAction: {
    borderColor: COLORS.green,
    backgroundColor: COLORS.softGreen || '#EAF8F0',
  },

  openAction: {
    marginRight: 0,
    borderColor: COLORS.orange || '#F57C00',
    backgroundColor: COLORS.softOrange || '#FFF4E5',
  },

  actionText: {
    fontSize: 12,
    fontWeight: '900',
    marginLeft: 5,
  },

  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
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