

import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Linking,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '../../utils/appStorage';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

import { listMyMarketingAssignments } from '../../api/marketingWorkApi';

import {
  ExecutiveScreen,
  Card,
  COLORS,
  assignedTasksSeed,
} from './MECommon';

const STORAGE_KEYS = {
  ASSIGNMENTS: 'SM_PDF_WORK_ASSIGNMENTS',
  LOCAL_STATUS: 'ME_ASSIGNED_TASK_LOCAL_STATUS',
};

const ASSIGNMENT_KEYS = [
  'SM_PDF_WORK_ASSIGNMENTS',
  'MM_PDF_WORK_ASSIGNMENTS',
  'ME_ASSIGNED_TASKS',
  'ME_ASSIGNED_TASKS',
  'ME_PDF_WORK_ASSIGNMENTS',
  'ME_PDF_WORK_ASSIGNMENTS',
  'EXECUTIVE_ASSIGNED_TASKS',
  'SALES_EXECUTIVE_ASSIGNED_TASKS',
  'MARKETING_EXECUTIVE_ASSIGNED_TASKS',
  'DAILY_ASSIGNED_PDF_TASKS',
  'ASSIGNED_PDF_WORK',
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

const SUBMIT_WORK_ROUTES = [
  'MESubmitCompletedWork',
  'MESubmitCompletedWorkScreen',
  'SESubmitWork',
  'SESubmitTaskWork',
  'SECompletedWorkSubmit',
];

const FILTERS = ['All', 'Open', 'Completed'];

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
  softBlue: COLORS.softBlue || '#EAF4FF',
  softGreen: COLORS.softGreen || '#EAF8F0',
  softRed: COLORS.softRed || '#FDECEC',
  softOrange: COLORS.softOrange || '#FFF4E5',
};

function toText(value, fallback = '') {
  if (value === null || value === undefined) return fallback;

  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';

  if (typeof value === 'object') {
    return (
      value.name ||
      value.fileName ||
      value.title ||
      value.label ||
      value.uri?.split?.('/')?.pop?.() ||
      fallback
    );
  }

  return String(value);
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

function dateFromKey(value) {
  const text = String(value || '').trim();
  const match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);

  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const date = new Date(year, month - 1, day);
  return Number.isNaN(date.getTime()) ? null : date;
}

function safeDate(value) {
  if (!value) return null;

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value;
  }

  const keyDate = dateFromKey(value);
  if (keyDate) return keyDate;

  const slashDate = String(value)
    .trim()
    .match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);

  if (slashDate) {
    const day = Number(slashDate[1]);
    const month = Number(slashDate[2]);
    const year = Number(slashDate[3]);
    const parsed = new Date(year, month - 1, day);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function normalizeDateKey(value) {
  const keyDate = dateFromKey(value);
  if (keyDate) return makeDateKey(keyDate);

  const parsed = safeDate(value);
  if (parsed) return makeDateKey(parsed);

  return getTodayKey();
}

function formatDateLabel(dateKey) {
  const date = safeDate(dateKey);
  if (!date) return toText(dateKey, '-');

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

function formatMonthLabel(date) {
  return date.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

function formatFileSize(size) {
  const finalSize =
    typeof size === 'object' && size !== null
      ? Number(size.size || size.fileSize || 0)
      : Number(size || 0);

  if (!finalSize) return 'PDF';
  if (finalSize < 1024) return `${finalSize} B`;
  if (finalSize < 1024 * 1024) return `${Math.round(finalSize / 1024)} KB`;

  return `${(finalSize / (1024 * 1024)).toFixed(1)} MB`;
}

function buildCalendarDays(monthDate) {
  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();

  const firstDay = new Date(year, month, 1);
  const totalDays = new Date(year, month + 1, 0).getDate();
  const emptyCount = firstDay.getDay();

  const days = [];

  for (let index = 0; index < emptyCount; index += 1) {
    days.push(null);
  }

  for (let day = 1; day <= totalDays; day += 1) {
    const date = new Date(year, month, day);

    days.push({
      day,
      date,
      key: makeDateKey(date),
    });
  }

  while (days.length % 7 !== 0) {
    days.push(null);
  }

  return days;
}

function extractArrayPayload(parsed) {
  if (Array.isArray(parsed)) return parsed;

  if (!parsed || typeof parsed !== 'object') return [];

  const possibleArrays = [
    parsed.assignments,
    parsed.tasks,
    parsed.items,
    parsed.data,
    parsed.records,
    parsed.pdfTasks,
    parsed.work,
  ].filter(Array.isArray);

  if (possibleArrays.length === 0) return [];

  return possibleArrays.sort((a, b) => b.length - a.length)[0];
}

function getTaskPdfUri(item) {
  if (item?.pdf && typeof item.pdf === 'object') {
    return (
      item.pdf.uri ||
      item.pdf.fileUri ||
      item.pdf.url ||
      item.pdf.path ||
      item.pdf.downloadUrl ||
      ''
    );
  }

  return (
    item?.pdfUri ||
    item?.fileUri ||
    item?.uri ||
    item?.assignedPdfUri ||
    item?.managerPdfUri ||
    item?.documentUri ||
    item?.storedUri ||
    item?.downloadUrl ||
    item?.fileUrl ||
    item?.url ||
    item?.path ||
    ''
  );
}

function getTaskPdfName(item) {
  if (item?.pdf && typeof item.pdf === 'object') {
    return toText(
      item.pdf.name ||
        item.pdf.fileName ||
        item.pdf.documentName ||
        item.pdf.uri,
      'assigned-work.pdf'
    );
  }

  const uri = getTaskPdfUri(item);
  const uriName = uri ? String(uri).split('/').pop() : '';

  return toText(
    item?.pdf ||
      item?.pdfName ||
      item?.fileName ||
      item?.documentName ||
      item?.name ||
      item?.assignedFileName ||
      uriName,
    'assigned-work.pdf'
  );
}

function normalizeStatus(status) {
  const value = String(status || '').toLowerCase();

  if (
    value.includes('completed') ||
    value.includes('submitted') ||
    value.includes('uploaded') ||
    value.includes('done') ||
    value.includes('approved')
  ) {
    return 'Completed';
  }

  return 'Open';
}

function normalizePriority(priority) {
  const value = String(priority || '').toLowerCase();

  if (value.includes('high') || value.includes('urgent')) return 'High';
  if (value.includes('low')) return 'Low';

  return 'Medium';
}

function getTaskKey(task) {
  return [
    task?.sourceKey || STORAGE_KEYS.ASSIGNMENTS,
    task?.id || task?.taskId || 'NO_ID',
    task?.employeeId || task?.executiveId || task?.assignedTo || 'EMP',
    task?.dateKey || 'DATE',
  ].join('|');
}

function normalizeTask(item, index, sourceKey) {
  const assignedAt =
    item?.assignedAt ||
    item?.createdAt ||
    item?.date ||
    item?.assignedDate ||
    item?.workDate ||
    item?.dueDate ||
    new Date().toISOString();

  const rawEmployeeId =
    item?.employeeId ||
    item?.executiveId ||
    item?.staffId ||
    item?.assignedToId ||
    item?.userId ||
    '';

  const rawEmployeeName =
    item?.employeeName ||
    item?.executiveName ||
    item?.assignedToName ||
    item?.assignedTo ||
    item?.name ||
    'Executive';

  const title =
    item?.title ||
    item?.taskTitle ||
    item?.workTitle ||
    item?.subject ||
    'Assigned PDF Work';

  const description =
    item?.description ||
    item?.details ||
    item?.instructions ||
    item?.message ||
    item?.remarks ||
    'Open the assigned PDF and complete the given work.';

  const dateKey = normalizeDateKey(
    item?.dateKey ||
      item?.workDate ||
      item?.assignedDate ||
      item?.dueDate ||
      item?.date ||
      assignedAt
  );

  const normalized = {
    id: toText(item?.id || item?.taskId || `${sourceKey}-${index}-${dateKey}`),
    taskId: toText(
      item?.taskId || item?.id || `${sourceKey}-${index}-${dateKey}`
    ),
    employeeId: toText(rawEmployeeId),
    executiveId: toText(rawEmployeeId),
    employeeName: toText(rawEmployeeName, 'Executive'),
    executiveName: toText(rawEmployeeName, 'Executive'),
    title: toText(title, 'Assigned PDF Work'),
    description: toText(
      description,
      'Open the assigned PDF and complete the given work.'
    ),
    priority: normalizePriority(item?.priority),
    status: normalizeStatus(item?.status),
    pdf: toText(getTaskPdfName(item), 'assigned-work.pdf'),
    pdfUri: toText(getTaskPdfUri(item)),
    size:
      item?.size ||
      item?.fileSize ||
      item?.pdf?.size ||
      item?.pdf?.fileSize ||
      0,
    mimeType: toText(
      item?.mimeType || item?.type || item?.pdf?.mimeType,
      'application/pdf'
    ),
    assignedBy: toText(
      item?.assignedBy ||
        item?.managerName ||
        item?.createdBy ||
        'Marketing Manager',
      'Marketing Manager'
    ),
    dateKey,
    assignedAt,
    dueDate: item?.dueDate || '',
    completedAt: item?.completedAt || '',
    sourceKey,
    hasExplicitAssignee: Boolean(
      item?.employeeId ||
        item?.executiveId ||
        item?.staffId ||
        item?.assignedToId ||
        item?.assignedTo ||
        item?.employeeName ||
        item?.executiveName ||
        item?.assignedToName ||
        item?.email ||
        item?.employeeEmail
    ),
  };

  normalized.taskKey = getTaskKey(normalized);
  return normalized;
}

function taskHasPdfOrWork(item) {
  const pdfName = getTaskPdfName(item);
  const pdfUri = getTaskPdfUri(item);

  return Boolean(
    item?.title ||
      item?.taskTitle ||
      item?.workTitle ||
      item?.description ||
      item?.details ||
      pdfUri ||
      String(pdfName).toLowerCase().includes('.pdf')
  );
}

function matchCurrentUser(task, currentUser) {
  if (!currentUser) return true;
  if (!task.hasExplicitAssignee) return true;

  const userId = toText(
    currentUser.employeeId ||
      currentUser.executiveId ||
      currentUser.staffId ||
      currentUser.id ||
      currentUser.userId
  );

  const userEmail = toText(currentUser.email).toLowerCase();

  const userName = toText(
    currentUser.name ||
      currentUser.employeeName ||
      currentUser.executiveName
  ).toLowerCase();

  if (!userId && !userEmail && !userName) return true;

  const taskEmployeeId = toText(
    task.employeeId ||
      task.executiveId ||
      task.assignedToId ||
      task.assignedTo
  );

  const taskEmail = toText(task.email || task.employeeEmail).toLowerCase();

  const taskName = toText(
    task.employeeName ||
      task.executiveName ||
      task.assignedToName ||
      task.assignedTo
  ).toLowerCase();

  if (userId && taskEmployeeId && userId === taskEmployeeId) return true;
  if (userEmail && taskEmail && userEmail === taskEmail) return true;
  if (userName && taskName && userName === taskName) return true;

  return false;
}

async function readCurrentUser() {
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
        // ignore invalid user json
      }
    }

    return null;
  } catch (error) {
    return null;
  }
}

async function readLocalStatusMap() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.LOCAL_STATUS);
    if (!raw) return {};

    const parsed = JSON.parse(raw);

    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed
      : {};
  } catch (error) {
    return {};
  }
}

async function readAssignedTasks() {
  try {
    const allKeys = await AsyncStorage.getAllKeys();

    const dynamicKeys = allKeys.filter(key => {
      const value = String(key || '').toLowerCase();

      return (
        (value.includes('assign') ||
          value.includes('task') ||
          value.includes('work')) &&
        (value.includes('pdf') ||
          value.includes('task') ||
          value.includes('work'))
      );
    });

    const finalKeys = Array.from(new Set([...ASSIGNMENT_KEYS, ...dynamicKeys]));
    const entries = await AsyncStorage.multiGet(finalKeys);
    const currentUser = await readCurrentUser();

    const merged = [];

    entries.forEach(([key, raw]) => {
      if (!raw) return;

      try {
        const parsed = JSON.parse(raw);
        const array = extractArrayPayload(parsed);

        array.forEach((item, index) => {
          if (taskHasPdfOrWork(item)) {
            const normalized = normalizeTask(item, index, key);

            if (matchCurrentUser(normalized, currentUser)) {
              merged.push(normalized);
            }
          }
        });
      } catch (error) {
        // ignore invalid task json
      }
    });

    const finalList = merged;

    const uniqueMap = new Map();

    finalList.forEach(task => {
      if (!uniqueMap.has(task.taskKey)) {
        uniqueMap.set(task.taskKey, task);
      }
    });

    return Array.from(uniqueMap.values()).sort((a, b) => {
      const first = safeDate(a.assignedAt)?.getTime() || 0;
      const second = safeDate(b.assignedAt)?.getTime() || 0;

      return second - first;
    });
  } catch (error) {
    return [];
  }
}

function statusColors(status) {
  const label = toText(status, 'Open');

  if (label === 'Completed') {
    return {
      bg: UI.softGreen,
      color: UI.green,
      icon: 'checkmark-circle',
    };
  }

  return {
    bg: UI.softOrange,
    color: UI.orange,
    icon: 'time',
  };
}

function priorityColors(priority) {
  const label = toText(priority, 'Medium');

  if (label === 'High') {
    return {
      bg: UI.softRed,
      color: UI.red,
      icon: 'alert-circle',
    };
  }

  if (label === 'Low') {
    return {
      bg: UI.softGreen,
      color: UI.green,
      icon: 'arrow-down-circle',
    };
  }

  return {
    bg: UI.softBlue,
    color: UI.blue,
    icon: 'flag',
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
        });
      }

      nav = nav.getParent?.();
    }
  } catch (error) {
    // ignore navigation state errors
  }

  return Array.from(names);
}

function findSubmitRoute(navigation) {
  const routeNames = getRouteNames(navigation);

  const matchedRoute = SUBMIT_WORK_ROUTES.find(routeName =>
    routeNames.includes(routeName)
  );

  return matchedRoute || 'MESubmitCompletedWork';
}

export default function MEAssignedTasksScreen({ navigation, route }) {
  const [tasks, setTasks] = useState([]);
  const [localStatusMap, setLocalStatusMap] = useState({});
  const [selectedDateKey, setSelectedDateKey] = useState(getTodayKey());
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [showCalendar, setShowCalendar] = useState(false);
  const [activeFilter, setActiveFilter] = useState('All');
  const [selectedTask, setSelectedTask] = useState(null);
  const [screenMode, setScreenMode] = useState('list');
  const [message, setMessage] = useState('');

  React.useEffect(() => {
    const unsubscribe = navigation?.addListener?.('focus', loadData);
    loadData();

    return unsubscribe;
  }, [navigation, route?.params?.openTaskId, route?.params?.taskId, route?.params?.assignmentId, route?.params?.showCalendar]);

  const finalTasks = tasks.map(task => {
    const local = localStatusMap[task.taskKey];

    if (!local) return task;

    return {
      ...task,
      status: normalizeStatus(local.status || task.status),
      completedAt: local.completedAt || task.completedAt || '',
    };
  });

  const selectedDateTasks = finalTasks.filter(
    task => task.dateKey === selectedDateKey
  );

  function applyFilter(task, filter) {
    if (filter === 'All') return true;
    return task.status === filter;
  }

  const filteredTasks = selectedDateTasks.filter(task =>
    applyFilter(task, activeFilter)
  );

  React.useEffect(() => {
    setSelectedTask(current => {
      if (current && filteredTasks.some(item => item.taskKey === current.taskKey)) {
        return filteredTasks.find(item => item.taskKey === current.taskKey);
      }

      return filteredTasks[0] || null;
    });
  }, [tasks, localStatusMap, selectedDateKey, activeFilter]);

  async function loadData() {
    setMessage('');

    const [storedTasks, storedStatusMap, backendResult] = await Promise.all([
      readAssignedTasks(),
      readLocalStatusMap(),
      listMyMarketingAssignments(),
    ]);

    const backendTasks = backendResult.ok && Array.isArray(backendResult.data)
      ? backendResult.data.map((item, index) => normalizeTask(item, index, 'BACKEND_SALES_ASSIGNMENTS'))
      : [];

    const uniqueMap = new Map();
    [...backendTasks, ...storedTasks].forEach(item => {
      if (!uniqueMap.has(item.taskKey)) uniqueMap.set(item.taskKey, item);
    });

    const finalTasks = Array.from(uniqueMap.values());
    setTasks(finalTasks);
    setLocalStatusMap(storedStatusMap);

    const openTaskId = route?.params?.openTaskId || route?.params?.taskId || route?.params?.assignmentId;
    if (openTaskId) {
      const matched = finalTasks.find(item =>
        item.id === openTaskId || item.taskId === openTaskId || item.assignmentId === openTaskId
      ) || (route?.params?.task ? normalizeTask(route.params.task, 0, 'ROUTE_TASK') : null);
      if (matched) {
        setSelectedDateKey(matched.dateKey || getTodayKey());
        setSelectedTask(matched);
        setScreenMode('details');
      }
    }

    if (route?.params?.showCalendar) {
      setShowCalendar(true);
    }
  }

  const countByDate = finalTasks.reduce((acc, task) => {
    if (!task.dateKey) return acc;

    acc[task.dateKey] = (acc[task.dateKey] || 0) + 1;
    return acc;
  }, {});

  function getFilterCount(filter) {
    return selectedDateTasks.filter(task => applyFilter(task, filter)).length;
  }

  function changeMonth(step) {
    setVisibleMonth(current => {
      const next = new Date(
        current.getFullYear(),
        current.getMonth() + step,
        1
      );

      setSelectedDateKey(makeDateKey(next));
      return next;
    });
  }

  function goToday() {
    const now = new Date();

    setSelectedDateKey(makeDateKey(now));
    setVisibleMonth(new Date(now.getFullYear(), now.getMonth(), 1));
  }

  function openTaskDetails(task) {
    setSelectedTask(task);
    setScreenMode('details');
    setMessage('');
  }

  function openSubmitCompletedWork(task) {
    if (!task) return;

    setSelectedTask(task);
    setMessage('');

    const routeName = findSubmitRoute(navigation);

    const params = {
      task,
      taskId: task.taskId,
      taskKey: task.taskKey,
      assignmentId: task.id,
      employeeId: task.employeeId,
      employeeName: task.employeeName,
      title: task.title,
      description: task.description,
      pdf: task.pdf,
      pdfUri: task.pdfUri,
      size: task.size,
      dateKey: task.dateKey,
      assignedAt: task.assignedAt,
      assignedBy: task.assignedBy,
      returnTo: 'MEAssignedTasks',
    };

    try {
      navigation.navigate(routeName, params);
    } catch (error) {
      setMessage(
        'Submit Work screen route missing. Add MESubmitCompletedWork route in App.js.'
      );
    }
  }

  async function openPdf(task) {
    try {
      setMessage('');

      const possibleUris = [
        task?.pdfUri,
        task?.uri,
        task?.fileUri,
        task?.downloadUrl,
        task?.fileUrl,
        task?.url,
        task?.path,
      ]
        .map(item => toText(item))
        .filter(Boolean);

      if (possibleUris.length === 0) {
        setMessage('PDF path not available for this assigned work.');
        return;
      }

      let uri = possibleUris[0];

      if (Platform.OS === 'web') {
        await Linking.openURL(uri);
        return;
      }

      const isRemote = /^https?:\/\//i.test(uri);

      if (isRemote) {
        await Linking.openURL(uri);
        return;
      }

      if (String(uri).startsWith('file://')) {
        const fileInfo = await FileSystem.getInfoAsync(uri);

        if (!fileInfo.exists) {
          const fallback = possibleUris.find(value => value !== uri);

          if (fallback) {
            uri = fallback;
          } else {
            setMessage('This PDF is not available on this device.');
            return;
          }
        }
      }

      const canShare = await Sharing.isAvailableAsync();

      if (canShare) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: 'Open Assigned Work PDF',
          UTI: 'com.adobe.pdf',
        });
        return;
      }

      const supported = await Linking.canOpenURL(uri);

      if (supported) {
        await Linking.openURL(uri);
      } else {
        setMessage('No supported PDF viewer found on this device.');
      }
    } catch (error) {
      setMessage('Unable to open this PDF. Please try again.');
    }
  }

  const calendarDays = buildCalendarDays(visibleMonth);

  if (screenMode === 'details') {
    return (
      <ExecutiveScreen
        navigation={navigation}
        title="Assigned Work Details"
        subtitle="Open PDF and submit completed work."
        active="Tasks"
      >
        <TouchableOpacity
          activeOpacity={0.85}
          style={localStyles.backButton}
          onPress={() => {
            setScreenMode('list');
            setMessage('');
          }}
        >
          <Ionicons name="chevron-back" size={18} color={UI.navy} />
          <Text style={localStyles.backText}>Back to Tasks</Text>
        </TouchableOpacity>

        {!selectedTask ? (
          <Card>
            <EmptyState
              icon="document-text-outline"
              title="Task not found"
              text="Please select one assigned work from the tasks list."
            />
          </Card>
        ) : (
          <>
            <Card>
              <View style={localStyles.detailHeader}>
                <View style={localStyles.largePdfIcon}>
                  <Ionicons name="document-text" size={28} color={UI.red} />
                </View>

                <View style={localStyles.detailHeaderInfo}>
                  <Text style={localStyles.detailTitle} numberOfLines={2}>
                    {toText(selectedTask.title, 'Assigned PDF Work')}
                  </Text>

                  <Text style={localStyles.detailSub} numberOfLines={1}>
                    Assigned by{' '}
                    {toText(selectedTask.assignedBy, 'Marketing Manager')}
                  </Text>

                  <View style={localStyles.pillRow}>
                    <SmallPill label={selectedTask.priority} type="priority" />
                    <SmallPill label={selectedTask.status} type="status" />
                  </View>
                </View>
              </View>
            </Card>

            {message ? (
              <View style={localStyles.messageBox}>
                <Ionicons
                  name="information-circle-outline"
                  size={17}
                  color={UI.green}
                />
                <Text style={localStyles.messageText}>{toText(message)}</Text>
              </View>
            ) : null}

            <Card>
              <Text style={localStyles.sectionTitle}>PDF Work</Text>

              <TouchableOpacity
                activeOpacity={0.88}
                style={localStyles.pdfPreviewCard}
                onPress={() => openPdf(selectedTask)}
              >
                <View style={localStyles.pdfPreviewIcon}>
                  <Ionicons name="document-text" size={42} color={UI.red} />
                  <Text style={localStyles.pdfPreviewLabel}>PDF</Text>
                </View>

                <View style={localStyles.pdfPreviewInfo}>
                  <Text style={localStyles.pdfName} numberOfLines={2}>
                    {toText(selectedTask.pdf, 'assigned-work.pdf')}
                  </Text>

                  <Text style={localStyles.pdfMeta} numberOfLines={1}>
                    {formatFileSize(selectedTask.size)} • Tap to open real PDF
                  </Text>
                </View>

                <Ionicons name="open-outline" size={20} color={UI.muted} />
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.88}
                style={localStyles.primaryButton}
                onPress={() => openPdf(selectedTask)}
              >
                <Ionicons name="open-outline" size={18} color={UI.white} />
                <Text style={localStyles.primaryButtonText}>
                  Open Assigned PDF
                </Text>
              </TouchableOpacity>
            </Card>

            <Card>
              <Text style={localStyles.sectionTitle}>Task Information</Text>

              <InfoLine
                icon="calendar-outline"
                label="Work Date"
                value={formatDateLabel(selectedTask.dateKey)}
              />

              <InfoLine
                icon="time-outline"
                label="Assigned"
                value={formatDateTime(selectedTask.assignedAt)}
              />

              <InfoLine
                icon="flag-outline"
                label="Priority"
                value={selectedTask.priority}
              />

              <InfoLine
                icon="checkmark-circle-outline"
                label="Status"
                value={selectedTask.status}
              />

              {selectedTask.dueDate ? (
                <InfoLine
                  icon="alarm-outline"
                  label="Due Date"
                  value={formatDateTime(selectedTask.dueDate)}
                />
              ) : null}

              {selectedTask.completedAt ? (
                <InfoLine
                  icon="checkmark-done-outline"
                  label="Completed"
                  value={formatDateTime(selectedTask.completedAt)}
                />
              ) : null}
            </Card>

            <Card>
              <Text style={localStyles.sectionTitle}>Instructions</Text>
              <Text style={localStyles.descriptionText}>
                {toText(
                  selectedTask.description,
                  'Open the assigned PDF and complete the given work.'
                )}
              </Text>
            </Card>

            <View style={localStyles.actionRow}>
              <TouchableOpacity
                activeOpacity={0.88}
                style={[localStyles.actionButton, localStyles.openButton]}
                onPress={() => openPdf(selectedTask)}
              >
                <Ionicons
                  name="document-text-outline"
                  size={18}
                  color={UI.blue}
                />
                <Text style={[localStyles.actionText, { color: UI.blue }]}>
                  Open PDF
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.88}
                style={[localStyles.actionButton, localStyles.completeButton]}
                onPress={() => openSubmitCompletedWork(selectedTask)}
              >
                <Ionicons
                  name="cloud-upload-outline"
                  size={18}
                  color={UI.green}
                />
                <Text style={[localStyles.actionText, { color: UI.green }]}>
                  Completed
                </Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </ExecutiveScreen>
    );
  }

  return (
    <ExecutiveScreen
      navigation={navigation}
      title="My Assigned Tasks"
      subtitle="Date-wise PDF tasks assigned by manager."
      active="Tasks"
    >
      <Card>
        <View style={localStyles.topRow}>
          <View>
            <Text style={localStyles.todayTitle}>
              {selectedDateKey === getTodayKey()
                ? "Today's Assigned Work"
                : `Work on ${formatDateLabel(selectedDateKey)}`}
            </Text>

            <Text style={localStyles.todaySub}>
              {selectedDateTasks.length} task(s) found
            </Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.88}
            style={localStyles.calendarButton}
            onPress={() => setShowCalendar(value => !value)}
          >
            <Ionicons
              name={showCalendar ? 'calendar' : 'calendar-outline'}
              size={18}
              color={UI.white}
            />
            <Text style={localStyles.calendarButtonText}>
              {showCalendar ? 'Hide' : 'Calendar'}
            </Text>
          </TouchableOpacity>
        </View>
      </Card>

      {showCalendar ? (
        <Card>
          <View style={localStyles.calendarHeader}>
            <TouchableOpacity
              activeOpacity={0.85}
              style={localStyles.monthButton}
              onPress={() => changeMonth(-1)}
            >
              <Ionicons name="chevron-back" size={18} color={UI.navy} />
            </TouchableOpacity>

            <View style={localStyles.monthCenter}>
              <Text style={localStyles.monthTitle}>
                {formatMonthLabel(visibleMonth)}
              </Text>

              <TouchableOpacity activeOpacity={0.85} onPress={goToday}>
                <Text style={localStyles.todayText}>Go to today</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              activeOpacity={0.85}
              style={localStyles.monthButton}
              onPress={() => changeMonth(1)}
            >
              <Ionicons name="chevron-forward" size={18} color={UI.navy} />
            </TouchableOpacity>
          </View>

          <View style={localStyles.weekRow}>
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
              <Text key={day} style={localStyles.weekText}>
                {day}
              </Text>
            ))}
          </View>

          <View style={localStyles.daysWrap}>
            {calendarDays.map((item, index) => {
              if (!item) {
                return (
                  <View key={`empty-${index}`} style={localStyles.dateCell} />
                );
              }

              const selected = selectedDateKey === item.key;
              const today = getTodayKey() === item.key;
              const count = countByDate[item.key] || 0;

              return (
                <TouchableOpacity
                  key={item.key}
                  activeOpacity={0.85}
                  style={[
                    localStyles.dateCell,
                    selected && localStyles.dateCellSelected,
                    today && !selected && localStyles.dateCellToday,
                  ]}
                  onPress={() => setSelectedDateKey(item.key)}
                >
                  <Text
                    style={[
                      localStyles.dateText,
                      selected && localStyles.dateTextSelected,
                    ]}
                  >
                    {item.day}
                  </Text>

                  {count > 0 ? (
                    <View
                      style={[
                        localStyles.dateCountDot,
                        selected && localStyles.dateCountDotSelected,
                      ]}
                    >
                      <Text
                        style={[
                          localStyles.dateCountText,
                          selected && localStyles.dateCountTextSelected,
                        ]}
                      >
                        {count}
                      </Text>
                    </View>
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </View>
        </Card>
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

      {message ? (
        <View style={localStyles.messageBox}>
          <Ionicons
            name="information-circle-outline"
            size={17}
            color={UI.green}
          />
          <Text style={localStyles.messageText}>{toText(message)}</Text>
        </View>
      ) : null}

      <Card>
        <View style={localStyles.cardTitleRow}>
          <Text style={localStyles.sectionTitle}>
            Assigned Work - {formatDateLabel(selectedDateKey)}
          </Text>

          <TouchableOpacity
            activeOpacity={0.85}
            style={localStyles.refreshButton}
            onPress={loadData}
          >
            <Ionicons name="refresh-outline" size={20} color={UI.green} />
          </TouchableOpacity>
        </View>

        {filteredTasks.length === 0 ? (
          <EmptyState
            icon="document-text-outline"
            title="No assigned work"
            text="Manager assigned PDF work will appear here date-wise. Use calendar to view past assigned work."
          />
        ) : (
          filteredTasks.map(task => (
            <TouchableOpacity
              key={task.taskKey}
              activeOpacity={0.88}
              onPress={() => openTaskDetails(task)}
              style={localStyles.taskCard}
            >
              <View style={localStyles.taskIcon}>
                <Ionicons name="document-text" size={18} color={UI.red} />
              </View>

              <View style={localStyles.taskInfo}>
                <Text style={localStyles.taskTitle} numberOfLines={1}>
                  {toText(task.title, 'Assigned PDF Work')}
                </Text>

                <Text style={localStyles.taskPdf} numberOfLines={1}>
                  {toText(task.pdf, 'assigned-work.pdf')} •{' '}
                  {formatFileSize(task.size)}
                </Text>

                <Text style={localStyles.taskDate} numberOfLines={1}>
                  Assigned: {formatDateTime(task.assignedAt)}
                </Text>

                <View style={localStyles.pillRow}>
                  <SmallPill label={task.priority} type="priority" />
                  <SmallPill label={task.status} type="status" />
                </View>
              </View>

              <TouchableOpacity
                activeOpacity={0.85}
                style={localStyles.openSmallButton}
                onPress={() => openTaskDetails(task)}
              >
                <Text style={localStyles.openSmallButtonText}>Open</Text>
              </TouchableOpacity>
            </TouchableOpacity>
          ))
        )}
      </Card>
    </ExecutiveScreen>
  );
}

function SmallPill({ label, type }) {
  const safeLabel = toText(label, type === 'priority' ? 'Medium' : 'Open');
  const color =
    type === 'priority' ? priorityColors(safeLabel) : statusColors(safeLabel);

  return (
    <View style={[localStyles.smallPill, { backgroundColor: color.bg }]}>
      <Ionicons name={color.icon} size={12} color={color.color} />
      <Text style={[localStyles.smallPillText, { color: color.color }]}>
        {safeLabel}
      </Text>
    </View>
  );
}

function InfoLine({ icon, label, value }) {
  return (
    <View style={localStyles.infoLine}>
      <Ionicons name={icon} size={16} color={UI.muted} />
      <Text style={localStyles.infoLabel}>{toText(label)}</Text>
      <Text style={localStyles.infoValue} numberOfLines={2}>
        {toText(value, '-')}
      </Text>
    </View>
  );
}

function EmptyState({ icon, title, text }) {
  return (
    <View style={localStyles.emptyBox}>
      <Ionicons name={icon} size={30} color={UI.muted} />
      <Text style={localStyles.emptyTitle}>{toText(title)}</Text>
      <Text style={localStyles.emptyText}>{toText(text)}</Text>
    </View>
  );
}

const localStyles = StyleSheet.create({
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    minHeight: 38,
    borderRadius: 18,
    paddingHorizontal: 12,
    backgroundColor: UI.white,
    borderWidth: 1,
    borderColor: UI.line,
    marginBottom: 12,
  },

  backText: {
    color: UI.navy,
    fontWeight: '900',
    fontSize: 12,
    marginLeft: 4,
  },

  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  todayTitle: {
    color: UI.navy,
    fontSize: 15,
    fontWeight: '900',
  },

  todaySub: {
    color: UI.muted,
    fontSize: 12,
    fontWeight: '800',
    marginTop: 3,
  },

  calendarButton: {
    height: 40,
    borderRadius: 16,
    backgroundColor: UI.green,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  calendarButtonText: {
    color: UI.white,
    fontSize: 12,
    fontWeight: '900',
    marginLeft: 6,
  },

  calendarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },

  monthButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: UI.line,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: UI.white,
  },

  monthCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },

  monthTitle: {
    color: UI.navy,
    fontSize: 16,
    fontWeight: '900',
  },

  todayText: {
    color: UI.green,
    fontSize: 11,
    fontWeight: '900',
    marginTop: 3,
  },

  weekRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },

  weekText: {
    width: `${100 / 7}%`,
    textAlign: 'center',
    color: UI.muted,
    fontSize: 11,
    fontWeight: '900',
  },

  daysWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },

  dateCell: {
    width: `${100 / 7}%`,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    marginVertical: 2,
  },

  dateCellSelected: {
    backgroundColor: UI.green,
  },

  dateCellToday: {
    borderWidth: 1,
    borderColor: UI.green,
    backgroundColor: UI.softGreen,
  },

  dateText: {
    color: UI.navy,
    fontSize: 13,
    fontWeight: '900',
  },

  dateTextSelected: {
    color: UI.white,
  },

  dateCountDot: {
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 4,
    backgroundColor: UI.green,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 3,
  },

  dateCountDotSelected: {
    backgroundColor: UI.white,
  },

  dateCountText: {
    color: UI.white,
    fontSize: 9,
    fontWeight: '900',
  },

  dateCountTextSelected: {
    color: UI.green,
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
    borderColor: UI.line,
  },

  filterChipActive: {
    backgroundColor: UI.green,
    borderColor: UI.green,
  },

  filterText: {
    color: UI.navy,
    fontWeight: '900',
    fontSize: 12,
  },

  filterTextActive: {
    color: UI.white,
  },

  messageBox: {
    borderWidth: 1,
    borderColor: UI.line,
    borderRadius: 16,
    backgroundColor: UI.softGreen,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },

  messageText: {
    flex: 1,
    color: UI.navy,
    fontSize: 12,
    fontWeight: '800',
    marginLeft: 7,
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

  sectionTitle: {
    color: UI.navy,
    fontSize: 15,
    fontWeight: '900',
  },

  taskCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: UI.line,
  },

  taskIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: UI.softRed,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  taskInfo: {
    flex: 1,
    paddingRight: 8,
  },

  taskTitle: {
    color: UI.navy,
    fontWeight: '900',
    fontSize: 15,
  },

  taskPdf: {
    color: UI.muted,
    fontWeight: '700',
    marginTop: 3,
    fontSize: 12,
  },

  taskDate: {
    color: UI.green,
    fontWeight: '800',
    marginTop: 3,
    fontSize: 11,
  },

  pillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: 7,
  },

  smallPill: {
    minHeight: 24,
    borderRadius: 12,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 7,
    marginBottom: 4,
  },

  smallPillText: {
    fontSize: 10,
    fontWeight: '900',
    marginLeft: 4,
  },

  openSmallButton: {
    borderWidth: 1,
    borderColor: UI.blue,
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },

  openSmallButtonText: {
    color: UI.blue,
    fontWeight: '900',
    fontSize: 12,
  },

  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  largePdfIcon: {
    width: 58,
    height: 58,
    borderRadius: 20,
    backgroundColor: UI.softRed,
    alignItems: 'center',
    justifyContent: 'center',
  },

  detailHeaderInfo: {
    flex: 1,
    marginLeft: 12,
  },

  detailTitle: {
    color: UI.navy,
    fontSize: 16,
    fontWeight: '900',
    lineHeight: 21,
  },

  detailSub: {
    color: UI.muted,
    fontSize: 12,
    fontWeight: '800',
    marginTop: 3,
  },

  pdfPreviewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: UI.line,
    borderRadius: 18,
    padding: 12,
    backgroundColor: UI.white,
    marginTop: 12,
  },

  pdfPreviewIcon: {
    width: 72,
    height: 86,
    borderRadius: 18,
    backgroundColor: UI.softRed,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },

  pdfPreviewLabel: {
    color: UI.red,
    fontSize: 12,
    fontWeight: '900',
    marginTop: 3,
  },

  pdfPreviewInfo: {
    flex: 1,
  },

  pdfName: {
    color: UI.navy,
    fontSize: 14,
    fontWeight: '900',
    lineHeight: 19,
  },

  pdfMeta: {
    color: UI.muted,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 4,
  },

  primaryButton: {
    height: 44,
    borderRadius: 16,
    backgroundColor: UI.green,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginTop: 14,
  },

  primaryButtonText: {
    color: UI.white,
    fontWeight: '900',
    fontSize: 13,
    marginLeft: 7,
  },

  infoLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 12,
  },

  infoLabel: {
    color: UI.muted,
    fontWeight: '700',
    marginLeft: 7,
    width: 92,
    fontSize: 12,
  },

  infoValue: {
    color: UI.navy,
    fontWeight: '900',
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },

  descriptionText: {
    color: UI.muted,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 20,
    marginTop: 8,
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
    backgroundColor: UI.white,
  },

  openButton: {
    borderColor: UI.blue,
    backgroundColor: UI.softBlue,
  },

  completeButton: {
    borderColor: UI.green,
    backgroundColor: UI.softGreen,
    marginRight: 0,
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
