

import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Linking,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '../../utils/appStorage';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

import { createIssueReport } from '../../api/issuesApi';
import { listMyMarketingAssignments, listMyMarketingSubmissions, submitMarketingWork } from '../../api/marketingWorkApi';

import {
  ExecutiveScreen,
  Card,
  COLORS,
  assignedTasksSeed,
} from './MECommon';

const STORAGE_KEYS = {
  MANAGER_DAILY_UPLOADS: 'SM_DAILY_EMPLOYEE_PDF_UPLOADS',
  EXECUTIVE_SUBMISSIONS: 'ME_SUBMITTED_COMPLETED_WORKS',
  ASSIGNMENTS: 'SM_PDF_WORK_ASSIGNMENTS',
  LOCAL_STATUS: 'ME_ASSIGNED_TASK_LOCAL_STATUS',

  MANAGER_ISSUES: 'SM_EXECUTIVE_ISSUES',
  EXECUTIVE_ISSUES: 'ME_EXECUTIVE_ISSUES',

  MANAGER_LEAVES: 'SM_EXECUTIVE_LEAVE_REQUESTS',
  EXECUTIVE_LEAVES: 'ME_EXECUTIVE_LEAVE_REQUESTS',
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
  bg: '#F6F9FC',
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
    return `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
  }

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function getTodayKey() {
  return makeDateKey(new Date());
}

function dateFromKey(value) {
  const text = String(value || '').trim();
  const match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);

  if (!match) return null;

  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

function safeDate(value) {
  if (!value) return null;

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value;
  }

  const keyDate = dateFromKey(value);
  if (keyDate) return keyDate;

  const slashDate = String(value).trim().match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);

  if (slashDate) {
    const parsed = new Date(
      Number(slashDate[3]),
      Number(slashDate[2]) - 1,
      Number(slashDate[1])
    );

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

function formatDateLabel(value) {
  const date = safeDate(value);
  if (!date) return toText(value, '-');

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
  const value =
    typeof size === 'object' && size !== null
      ? Number(size.size || size.fileSize || 0)
      : Number(size || 0);

  if (!value) return 'PDF';
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${Math.round(value / 1024)} KB`;

  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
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

function sanitizeFileName(name) {
  return String(name || 'completed-work.pdf')
    .replace(/[^\w.\-]+/g, '_')
    .replace(/_+/g, '_');
}

function extractArrayPayload(parsed) {
  if (Array.isArray(parsed)) return parsed;
  if (!parsed || typeof parsed !== 'object') return [];

  const possibleArrays = [
    parsed.uploads,
    parsed.dailyUploads,
    parsed.submissions,
    parsed.pdfs,
    parsed.files,
    parsed.items,
    parsed.data,
    parsed.records,
    parsed.documents,
    parsed.issues,
    parsed.leaves,
    parsed.requests,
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
  await AsyncStorage.setItem(key, JSON.stringify(Array.isArray(array) ? array : []));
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
        // ignore invalid json
      }
    }

    return null;
  } catch (error) {
    return null;
  }
}

async function getCurrentEmployee(task) {
  const currentUser = await readCurrentUser();

  return {
    employeeId: toText(
      task?.employeeId ||
        currentUser?.employeeId ||
        currentUser?.executiveId ||
        currentUser?.staffId ||
        currentUser?.id ||
        '',
      ''
    ),
    employeeName: toText(
      task?.employeeName ||
        currentUser?.employeeName ||
        currentUser?.executiveName ||
        currentUser?.name ||
        'Employee',
      'Employee'
    ),
    employeeRole: toText(
      currentUser?.role || currentUser?.designation || task?.employeeRole,
      'Marketing Executive'
    ),
    phone: toText(currentUser?.phone || currentUser?.mobile || ''),
    email: toText(currentUser?.email || ''),
  };
}

async function copyPdfToPermanentStorage(uri, fileName) {
  try {
    if (Platform.OS === 'web') return uri;
    if (!FileSystem.documentDirectory) return uri;

    const folder = `${FileSystem.documentDirectory}completed_work_pdfs/`;
    const folderInfo = await FileSystem.getInfoAsync(folder);

    if (!folderInfo.exists) {
      await FileSystem.makeDirectoryAsync(folder, { intermediates: true });
    }

    const finalName = `${Date.now()}_${sanitizeFileName(fileName)}`;
    const destination = `${folder}${finalName}`;

    await FileSystem.copyAsync({
      from: uri,
      to: destination,
    });

    return destination;
  } catch (error) {
    return uri;
  }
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

function normalizePriority(priority) {
  const value = String(priority || '').toLowerCase();

  if (value.includes('high') || value.includes('urgent')) return 'High';
  if (value.includes('low')) return 'Low';

  return 'Medium';
}

function normalizeTask(item = {}) {
  const routeTask = item && typeof item === 'object' ? item : {};

  const assignedAt =
    routeTask.assignedAt ||
    routeTask.createdAt ||
    routeTask.date ||
    routeTask.assignedDate ||
    routeTask.workDate ||
    routeTask.dueDate ||
    new Date().toISOString();

  const dateKey = normalizeDateKey(
    routeTask.dateKey ||
      routeTask.workDate ||
      routeTask.assignedDate ||
      routeTask.dueDate ||
      routeTask.date ||
      assignedAt
  );

  const employeeId =
    routeTask.employeeId ||
    routeTask.executiveId ||
    routeTask.staffId ||
    routeTask.assignedToId ||
    routeTask.userId ||
    '';

  const employeeName =
    routeTask.employeeName ||
    routeTask.executiveName ||
    routeTask.assignedToName ||
    routeTask.assignedTo ||
    routeTask.name ||
    'Executive';

  const id = toText(
    routeTask.id ||
      routeTask.taskId ||
      routeTask.assignmentId ||
      `TASK-${Date.now()}`
  );

  return {
    id,
    assignmentId: toText(routeTask.assignmentId || routeTask.id || routeTask.taskId || id),
    taskId: toText(routeTask.taskId || routeTask.assignmentId || routeTask.id || id),
    taskKey: toText(routeTask.taskKey || `${id}|${employeeId}|${dateKey}`),
    employeeId: toText(employeeId),
    executiveId: toText(employeeId),
    employeeName: toText(employeeName, 'Executive'),
    executiveName: toText(employeeName, 'Executive'),
    title: toText(
      routeTask.title ||
        routeTask.taskTitle ||
        routeTask.workTitle ||
        routeTask.subject,
      'Assigned PDF Work'
    ),
    description: toText(
      routeTask.description ||
        routeTask.details ||
        routeTask.instructions ||
        routeTask.message ||
        routeTask.remarks,
      'Open the assigned PDF and complete the given work.'
    ),
    priority: normalizePriority(routeTask.priority),
    status: toText(routeTask.status, 'Open'),
    pdf: getTaskPdfName(routeTask),
    pdfUri: getTaskPdfUri(routeTask),
    size:
      routeTask.size ||
      routeTask.fileSize ||
      routeTask.pdf?.size ||
      routeTask.pdf?.fileSize ||
      0,
    mimeType: toText(
      routeTask.mimeType || routeTask.type || routeTask.pdf?.mimeType,
      'application/pdf'
    ),
    assignedBy: toText(
      routeTask.assignedBy ||
        routeTask.managerName ||
        routeTask.createdBy ||
        'Marketing Manager',
      'Marketing Manager'
    ),
    dateKey,
    assignedAt,
    dueDate: routeTask.dueDate || '',
  };
}

function getUploadUri(item) {
  return (
    item?.uri ||
    item?.fileUri ||
    item?.pdfUri ||
    item?.localUri ||
    item?.documentUri ||
    item?.storedUri ||
    item?.downloadUrl ||
    item?.fileUrl ||
    item?.url ||
    item?.path ||
    ''
  );
}

function getUploadFileName(item) {
  const uri = getUploadUri(item);
  const uriName = uri ? String(uri).split('/').pop() : '';

  return (
    item?.fileName ||
    item?.submittedFile ||
    item?.name ||
    item?.pdfName ||
    item?.documentName ||
    item?.title ||
    uriName ||
    'completed-work.pdf'
  );
}

function normalizeSubmission(item, index) {
  const uploadedAt =
    item?.uploadedAt ||
    item?.submittedAt ||
    item?.createdAt ||
    item?.updatedAt ||
    new Date().toISOString();

  const dateKey = normalizeDateKey(
    item?.dateKey ||
      item?.workDate ||
      item?.selectedDate ||
      item?.date ||
      item?.uploadDate ||
      item?.submittedDate ||
      uploadedAt
  );

  return {
    id: toText(item?.id || item?.uploadId || item?.fileId || `SUB-${index}`),
    taskId: toText(item?.taskId || item?.assignmentId || ''),
    taskKey: toText(item?.taskKey || ''),
    employeeId: toText(item?.employeeId || item?.executiveId || ''),
    employeeName: toText(item?.employeeName || item?.executiveName || 'Employee'),
    employeeRole: toText(item?.employeeRole || item?.role || 'Marketing Executive'),
    title: toText(item?.title || item?.taskTitle || 'Completed Work'),
    remarks: toText(item?.remarks || item?.description || ''),
    dateKey,
    fileName: getUploadFileName(item),
    fileSize: item?.fileSize || item?.size || 0,
    mimeType: toText(item?.mimeType || item?.type, 'application/pdf'),
    uri: getUploadUri(item),
    originalUri: item?.originalUri || '',
    uploadedAt,
    submittedAt: item?.submittedAt || uploadedAt,
    status: toText(item?.status, 'Uploaded'),
    assignedPdf: item?.assignedPdf || item?.assignedPdfName || '',
    assignedPdfUri: item?.assignedPdfUri || '',
  };
}

function mergeUniqueUploads(list) {
  const map = new Map();

  list.forEach((item, index) => {
    const normalized = normalizeSubmission(item, index);
    const key = `${normalized.id}|${normalized.taskKey}|${normalized.dateKey}|${normalized.uri}`;

    if (!map.has(key)) {
      map.set(key, normalized);
    }
  });

  return Array.from(map.values()).sort((a, b) => {
    const first = safeDate(a.uploadedAt)?.getTime() || 0;
    const second = safeDate(b.uploadedAt)?.getTime() || 0;

    return second - first;
  });
}

export default function MESubmitCompletedWorkScreen({ navigation, route }) {
  const routeTask =
    route?.params?.task ||
    assignedTasksSeed.find(item => item.id === route?.params?.taskId) ||
    assignedTasksSeed[0] ||
    {};

  const [screenMode, setScreenMode] = useState('home');
  const [task, setTask] = useState(() => normalizeTask(routeTask));

  const [selectedPdf, setSelectedPdf] = useState(null);
  const [remarks, setRemarks] = useState('');
  const [submissions, setSubmissions] = useState([]);

  const [selectedDateKey, setSelectedDateKey] = useState(getTodayKey());
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [showCalendar, setShowCalendar] = useState(false);

  const [issueSubject, setIssueSubject] = useState('');
  const [issueCategory, setIssueCategory] = useState('Work Issue');
  const [issuePriority, setIssuePriority] = useState('Medium');
  const [issueMessage, setIssueMessage] = useState('');
  const [issues, setIssues] = useState([]);

  const [leaveType, setLeaveType] = useState('Casual Leave');
  const [leaveFromDate, setLeaveFromDate] = useState(getTodayKey());
  const [leaveToDate, setLeaveToDate] = useState(getTodayKey());
  const [leaveReason, setLeaveReason] = useState('');
  const [leaves, setLeaves] = useState([]);

  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');

  React.useEffect(() => {
    const unsubscribe = navigation?.addListener?.('focus', loadData);
    loadData();

    return unsubscribe;
  }, [navigation]);

  async function loadData() {
    setMessage('');

    const [
      localSubmissions,
      managerUploads,
      savedIssues,
      savedLeaves,
      backendAssignments,
      backendSubmissions,
    ] = await Promise.all([
      readJsonArray(STORAGE_KEYS.EXECUTIVE_SUBMISSIONS),
      readJsonArray(STORAGE_KEYS.MANAGER_DAILY_UPLOADS),
      readJsonArray(STORAGE_KEYS.EXECUTIVE_ISSUES),
      readJsonArray(STORAGE_KEYS.EXECUTIVE_LEAVES),
      listMyMarketingAssignments(),
      listMyMarketingSubmissions(),
    ]);

    const backendAssignmentList = backendAssignments.ok && Array.isArray(backendAssignments.data)
      ? backendAssignments.data.map(item => normalizeTask(item))
      : [];

    const routeSelectedTask = normalizeTask(
      route?.params?.task ||
        backendAssignmentList.find(item =>
          item.assignmentId === route?.params?.assignmentId ||
          item.taskId === route?.params?.taskId ||
          item.id === route?.params?.taskId
        ) ||
        backendAssignmentList[0] ||
        task ||
        {}
    );

    setTask(routeSelectedTask);

    const backendSubmissionList = backendSubmissions.ok && Array.isArray(backendSubmissions.data)
      ? backendSubmissions.data
      : [];

    const allSubmissions = mergeUniqueUploads([
      ...backendSubmissionList,
      ...localSubmissions,
      ...managerUploads,
    ]);

    const taskSubmissions = allSubmissions.filter(item => {
      const sameTask =
        (item.taskKey && item.taskKey === routeSelectedTask.taskKey) ||
        (item.taskId && item.taskId === routeSelectedTask.taskId) ||
        (item.assignmentId && item.assignmentId === routeSelectedTask.assignmentId) ||
        (item.title && item.title === routeSelectedTask.title);

      const sameEmployee =
        !routeSelectedTask.employeeId ||
        !item.employeeId ||
        routeSelectedTask.employeeId === item.employeeId;

      return sameTask && sameEmployee;
    });

    setSubmissions(taskSubmissions.length > 0 ? taskSubmissions : allSubmissions);
    setIssues(savedIssues);
    setLeaves(savedLeaves);
  }

  const selectedDateSubmissions = submissions.filter(
    item => item.dateKey === selectedDateKey
  );

  const countByDate = submissions.reduce((acc, item) => {
    if (!item.dateKey) return acc;
    acc[item.dateKey] = (acc[item.dateKey] || 0) + 1;
    return acc;
  }, {});

  const calendarDays = buildCalendarDays(visibleMonth);

  function changeMonth(step) {
    setVisibleMonth(current => {
      const next = new Date(current.getFullYear(), current.getMonth() + step, 1);
      setSelectedDateKey(makeDateKey(next));
      return next;
    });
  }

  function goToday() {
    const now = new Date();
    setSelectedDateKey(makeDateKey(now));
    setVisibleMonth(new Date(now.getFullYear(), now.getMonth(), 1));
  }

  async function openPdfByUri(uri, fallbackMessage) {
    try {
      setMessage('');
      const finalUri = toText(uri);

      if (!finalUri) {
        setMessage(fallbackMessage || 'PDF path not available.');
        return;
      }

      if (Platform.OS === 'web') {
        await Linking.openURL(finalUri);
        return;
      }

      const isRemote = /^https?:\/\//i.test(finalUri);

      if (isRemote) {
        await Linking.openURL(finalUri);
        return;
      }

      if (String(finalUri).startsWith('file://')) {
        const fileInfo = await FileSystem.getInfoAsync(finalUri);

        if (!fileInfo.exists) {
          setMessage('This PDF is not available on this device.');
          return;
        }
      }

      const canShare = await Sharing.isAvailableAsync();

      if (canShare) {
        await Sharing.shareAsync(finalUri, {
          mimeType: 'application/pdf',
          dialogTitle: 'Open PDF',
          UTI: 'com.adobe.pdf',
        });
        return;
      }

      const supported = await Linking.canOpenURL(finalUri);

      if (supported) {
        await Linking.openURL(finalUri);
      } else {
        setMessage('No supported PDF viewer found on this device.');
      }
    } catch (error) {
      setMessage('Unable to open this PDF. Please try again.');
    }
  }

  function openAssignedPdf() {
    openPdfByUri(task.pdfUri, 'Assigned PDF path not available.');
  }

  async function pickCompletedPdf() {
    try {
      setMessage('');

      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
        multiple: false,
      });

      const cancelled =
        result?.canceled === true ||
        result?.cancelled === true ||
        result?.type === 'cancel';

      if (cancelled) return;

      const asset =
        Array.isArray(result?.assets) && result.assets.length > 0
          ? result.assets[0]
          : result;

      if (!asset?.uri) {
        setMessage('Please select a valid PDF file.');
        return;
      }

      const fileName = asset.name || `completed-work-${selectedDateKey}.pdf`;

      const isPdf =
        String(fileName).toLowerCase().endsWith('.pdf') ||
        String(asset.mimeType || '').toLowerCase().includes('pdf');

      if (!isPdf) {
        setMessage('Only PDF file is allowed.');
        return;
      }

      setSelectedPdf({
        name: fileName,
        fileName,
        uri: asset.uri,
        size: asset.size || 0,
        mimeType: asset.mimeType || 'application/pdf',
      });

      setMessage('Completed work PDF selected. Tap Submit Work to send manager.');
    } catch (error) {
      setMessage('Unable to select PDF. Please try again.');
    }
  }

  async function updateTaskCompletedStatus(uploadItem) {
    try {
      const statusMap = await readJsonObject(STORAGE_KEYS.LOCAL_STATUS);

      const updatedStatusMap = {
        ...statusMap,
        [task.taskKey]: {
          status: 'Completed',
          completedAt: uploadItem.uploadedAt,
          submittedPdfUri: uploadItem.uri,
          submittedPdfName: uploadItem.fileName,
        },
      };

      await AsyncStorage.setItem(
        STORAGE_KEYS.LOCAL_STATUS,
        JSON.stringify(updatedStatusMap)
      );

      const assignments = await readJsonArray(STORAGE_KEYS.ASSIGNMENTS);

      const updatedAssignments = assignments.map(item => {
        const itemTask = normalizeTask(item);

        const matched =
          itemTask.taskKey === task.taskKey ||
          itemTask.taskId === task.taskId ||
          itemTask.id === task.id;

        if (!matched) return item;

        return {
          ...item,
          status: 'Completed',
          submittedAt: uploadItem.uploadedAt,
          completedAt: uploadItem.uploadedAt,
          submittedFile: uploadItem.fileName,
          submittedFileName: uploadItem.fileName,
          submittedFileUri: uploadItem.uri,
          completedPdf: uploadItem.fileName,
          completedPdfUri: uploadItem.uri,
          remarks: uploadItem.remarks,
        };
      });

      await writeJsonArray(STORAGE_KEYS.ASSIGNMENTS, updatedAssignments);
    } catch (error) {
      // Submission is already stored.
    }
  }

  async function submitWork() {
    if (!selectedPdf?.uri) {
      setMessage('Please upload completed work PDF before submitting.');
      return;
    }

    try {
      setUploading(true);
      setMessage('');

      const employee = await getCurrentEmployee(task);
      const assignmentId = task.assignmentId || task.taskId || task.id;
      const apiResult = await submitMarketingWork({
        assignmentId,
        remarks: remarks || 'Completed work submitted.',
        workDate: selectedDateKey || task.dateKey,
        pdf: selectedPdf,
      });

      if (!apiResult.ok) {
        setMessage(apiResult.message || 'Unable to submit work to backend.');
        return;
      }

      const storedUri = await copyPdfToPermanentStorage(selectedPdf.uri, selectedPdf.fileName);
      const now = new Date().toISOString();
      const backendData = apiResult.data || {};

      const uploadItem = {
        id: backendData.id || backendData.submissionId || `SUBMIT-PDF-${Date.now()}`,
        uploadId: backendData.uploadId || backendData.submissionId || `SUBMIT-PDF-${Date.now()}`,
        submissionId: backendData.submissionId || backendData.id,
        taskId: backendData.taskId || task.taskId,
        taskKey: backendData.taskKey || task.taskKey,
        assignmentId: backendData.assignmentId || assignmentId,
        executiveId: backendData.executiveId || employee.employeeId,
        employeeId: backendData.employeeId || employee.employeeId,
        executiveName: backendData.executiveName || employee.employeeName,
        employeeName: backendData.employeeName || employee.employeeName,
        employeeRole: backendData.employeeRole || employee.employeeRole,
        title: backendData.title || task.title,
        taskTitle: backendData.taskTitle || task.title,
        description: backendData.remarks || remarks || 'Completed work submitted.',
        remarks: backendData.remarks || remarks || 'Completed work submitted.',
        dateKey: backendData.dateKey || selectedDateKey,
        workDate: backendData.workDate || selectedDateKey,
        fileName: backendData.fileName || selectedPdf.fileName,
        submittedFile: backendData.submittedFile || selectedPdf.fileName,
        fileSize: backendData.fileSize || selectedPdf.size || 0,
        size: backendData.size || selectedPdf.size || 0,
        mimeType: backendData.mimeType || selectedPdf.mimeType || 'application/pdf',
        uri: backendData.uri || backendData.pdfUri || storedUri,
        pdfUri: backendData.pdfUri || backendData.uri || storedUri,
        originalUri: selectedPdf.uri,
        assignedPdf: backendData.assignedPdf || task.pdf,
        assignedPdfUri: task.pdfUri,
        assignedBy: backendData.assignedBy || task.assignedBy,
        uploadedAt: backendData.uploadedAt || now,
        submittedAt: backendData.submittedAt || now,
        status: backendData.status || 'Uploaded',
        reviewStatus: backendData.reviewStatus || 'Pending Review',
        source: 'completed_work_submission',
      };

      const [oldExecutiveSubmissions, oldManagerUploads] = await Promise.all([
        readJsonArray(STORAGE_KEYS.EXECUTIVE_SUBMISSIONS),
        readJsonArray(STORAGE_KEYS.MANAGER_DAILY_UPLOADS),
      ]);

      const updatedExecutiveSubmissions = mergeUniqueUploads([
        uploadItem,
        ...oldExecutiveSubmissions,
      ]);

      const updatedManagerUploads = mergeUniqueUploads([
        uploadItem,
        ...oldManagerUploads,
      ]);

      await Promise.all([
        writeJsonArray(STORAGE_KEYS.EXECUTIVE_SUBMISSIONS, updatedExecutiveSubmissions),
        writeJsonArray(STORAGE_KEYS.MANAGER_DAILY_UPLOADS, updatedManagerUploads),
        updateTaskCompletedStatus(uploadItem),
      ]);

      setSubmissions(mergeUniqueUploads([uploadItem, ...submissions, ...updatedManagerUploads]));
      setSelectedPdf(null);
      setRemarks('');
      setMessage('Work submitted successfully. Manager can view this PDF now.');
    } catch (error) {
      setMessage('Unable to submit work. Please try again.');
    } finally {
      setUploading(false);
    }
  }

  async function sendIssue() {
    const cleanMessage = issueMessage.trim();
    const cleanSubject = issueSubject.trim();

    if (!cleanSubject || !cleanMessage) {
      setMessage('Please enter issue subject and message before sending.');
      return;
    }

    try {
      const employee = await getCurrentEmployee(task);
      const now = new Date().toISOString();

      const issueItem = {
        id: `ISSUE-${Date.now()}`,
        issueId: `ISSUE-${Date.now()}`,
        executiveId: employee.employeeId,
        employeeId: employee.employeeId,
        executiveName: employee.employeeName,
        employeeName: employee.employeeName,
        executiveRole: employee.employeeRole,
        phone: employee.phone,
        email: employee.email,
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
        sendTo: 'Manager',
        to: 'Manager',
      };

      const apiResult = await createIssueReport({
        target: 'Manager',
        sendTo: 'Manager',
        category: issueCategory,
        priority: issuePriority,
        title: cleanSubject,
        subject: cleanSubject,
        message: cleanMessage,
        description: cleanMessage,
      });

      if (!apiResult.ok) {
        setMessage(apiResult.message || 'Unable to send issue to backend.');
        return;
      }

      Object.assign(issueItem, apiResult.data || {}, {
        sendTo: 'Manager',
        to: 'Manager',
        status: (apiResult.data && apiResult.data.status) || 'Open',
      });

      const [oldExecutiveIssues, oldManagerIssues] = await Promise.all([
        readJsonArray(STORAGE_KEYS.EXECUTIVE_ISSUES),
        readJsonArray(STORAGE_KEYS.MANAGER_ISSUES),
      ]);

      const updatedExecutiveIssues = [issueItem, ...oldExecutiveIssues];
      const updatedManagerIssues = [issueItem, ...oldManagerIssues];

      await Promise.all([
        writeJsonArray(STORAGE_KEYS.EXECUTIVE_ISSUES, updatedExecutiveIssues),
        writeJsonArray(STORAGE_KEYS.MANAGER_ISSUES, updatedManagerIssues),
      ]);

      setIssues(updatedExecutiveIssues);
      setIssueSubject('');
      setIssueMessage('');
      setIssueCategory('Work Issue');
      setIssuePriority('Medium');
      setMessage('Issue sent successfully. Manager can read this message now.');
    } catch (error) {
      setMessage('Unable to send issue. Please try again.');
    }
  }

  async function submitLeaveRequest() {
    const cleanReason = leaveReason.trim();

    if (!leaveFromDate.trim() || !leaveToDate.trim() || !cleanReason) {
      setMessage('Please enter leave dates and reason before submitting.');
      return;
    }

    try {
      const employee = await getCurrentEmployee(task);
      const now = new Date().toISOString();

      const leaveItem = {
        id: `LEAVE-${Date.now()}`,
        leaveId: `LEAVE-${Date.now()}`,
        executiveId: employee.employeeId,
        employeeId: employee.employeeId,
        executiveName: employee.employeeName,
        employeeName: employee.employeeName,
        executiveRole: employee.employeeRole,
        phone: employee.phone,
        email: employee.email,
        leaveType,
        type: leaveType,
        fromDate: normalizeDateKey(leaveFromDate),
        toDate: normalizeDateKey(leaveToDate),
        reason: cleanReason,
        message: cleanReason,
        createdAt: now,
        requestedAt: now,
        dateKey: getTodayKey(),
        status: 'Pending',
        source: 'executive_leave_request',
      };

      const [oldExecutiveLeaves, oldManagerLeaves] = await Promise.all([
        readJsonArray(STORAGE_KEYS.EXECUTIVE_LEAVES),
        readJsonArray(STORAGE_KEYS.MANAGER_LEAVES),
      ]);

      const updatedExecutiveLeaves = [leaveItem, ...oldExecutiveLeaves];
      const updatedManagerLeaves = [leaveItem, ...oldManagerLeaves];

      await Promise.all([
        writeJsonArray(STORAGE_KEYS.EXECUTIVE_LEAVES, updatedExecutiveLeaves),
        writeJsonArray(STORAGE_KEYS.MANAGER_LEAVES, updatedManagerLeaves),
      ]);

      setLeaves(updatedExecutiveLeaves);
      setLeaveType('Casual Leave');
      setLeaveFromDate(getTodayKey());
      setLeaveToDate(getTodayKey());
      setLeaveReason('');
      setMessage('Leave request submitted successfully. Manager can review it now.');
    } catch (error) {
      setMessage('Unable to submit leave request. Please try again.');
    }
  }

  return (
    <ExecutiveScreen
      navigation={navigation}
      title={
        screenMode === 'home'
          ? 'Submit Completed Work'
          : screenMode === 'leave'
            ? 'Leave Request'
            : 'Report Issue'
      }
      subtitle={
        screenMode === 'home'
          ? 'Upload completed work, apply leave, or report an issue.'
          : screenMode === 'leave'
            ? 'Send leave request to manager.'
            : 'Send issue message to manager.'
      }
      active="Submit"
    >
      {screenMode !== 'home' ? (
        <TouchableOpacity
          activeOpacity={0.85}
          style={localStyles.backButton}
          onPress={() => {
            setScreenMode('home');
            setMessage('');
          }}
        >
          <Ionicons name="chevron-back" size={18} color={UI.navy} />
          <Text style={localStyles.backText}>Back</Text>
        </TouchableOpacity>
      ) : null}

      {message ? (
        <View style={localStyles.messageBox}>
          <Ionicons name="information-circle-outline" size={18} color={UI.green} />
          <Text style={localStyles.messageText}>{message}</Text>
        </View>
      ) : null}

      {screenMode === 'home' ? (
        <>
          <Card>
            <Text style={localStyles.sectionTitle}>Today Work Center</Text>
            <Text style={localStyles.subTitle}>
              Complete your assigned work and update your manager.
            </Text>

            <View style={localStyles.actionGrid}>
              <ActionTile
                icon="cloud-upload-outline"
                title="Submit Work"
                text="Upload completed PDF"
                color={UI.green}
                bg={UI.softGreen}
                active
                onPress={() => setScreenMode('home')}
              />

              <ActionTile
                icon="calendar-outline"
                title="Leave"
                text="Request leave"
                color={UI.blue}
                bg={UI.softBlue}
                onPress={() => {
                  setScreenMode('leave');
                  setMessage('');
                }}
              />

              <ActionTile
                icon="chatbubble-ellipses-outline"
                title="Issue"
                text="Send message"
                color={UI.orange}
                bg={UI.softOrange}
                onPress={() => {
                  navigation.navigate('MELeaveIssue', { openSection: 'issue' });
                }}
              />
            </View>
          </Card>

          <Card>
            <Text style={localStyles.sectionTitle}>Task Summary</Text>

            <View style={localStyles.summaryGrid}>
              <MiniInfo icon="document-text-outline" label="Task" value={task.title} color={UI.blue} />
              <MiniInfo icon="person-outline" label="Assigned by" value={task.assignedBy} color={UI.purple} />
              <MiniInfo icon="calendar-outline" label="Work Date" value={formatDateLabel(task.dateKey)} color={UI.green} />
              <MiniInfo icon="trending-up-outline" label="Priority" value={task.priority} color={UI.red} />
            </View>
          </Card>

          <Card>
            <Text style={localStyles.sectionTitle}>Assigned PDF</Text>

            <TouchableOpacity activeOpacity={0.88} style={localStyles.fileCard} onPress={openAssignedPdf}>
              <View style={localStyles.assignedFileIcon}>
                <Ionicons name="document-text" size={28} color={UI.blue} />
              </View>

              <View style={localStyles.fileInfo}>
                <Text style={localStyles.fileName} numberOfLines={2}>{task.pdf}</Text>
                <Text style={localStyles.fileMeta} numberOfLines={1}>
                  {formatFileSize(task.size)} • Tap to open assigned PDF
                </Text>
              </View>

              <Ionicons name="open-outline" size={20} color={UI.muted} />
            </TouchableOpacity>
          </Card>

          <Card>
            <Text style={localStyles.sectionTitle}>Completed Work Submission</Text>

            <TouchableOpacity
              activeOpacity={0.88}
              style={[localStyles.fileCard, selectedPdf && localStyles.selectedFileCard]}
              onPress={pickCompletedPdf}
            >
              <View style={localStyles.completedFileIcon}>
                <Ionicons
                  name={selectedPdf ? 'checkmark-circle' : 'cloud-upload-outline'}
                  size={28}
                  color={UI.green}
                />
              </View>

              <View style={localStyles.fileInfo}>
                <Text style={localStyles.fileName} numberOfLines={2}>
                  {selectedPdf?.fileName || 'Upload completed work PDF'}
                </Text>

                <Text style={localStyles.fileMeta} numberOfLines={1}>
                  {selectedPdf
                    ? `${formatFileSize(selectedPdf.size)} • Tap to change PDF`
                    : 'Select daily completed work PDF'}
                </Text>
              </View>

              <Ionicons name="chevron-forward" size={20} color={UI.muted} />
            </TouchableOpacity>

            <Text style={localStyles.label}>Remarks</Text>

            <TextInput
              value={remarks}
              onChangeText={setRemarks}
              placeholder="Write remarks about completed work..."
              placeholderTextColor={UI.muted}
              multiline
              style={localStyles.remarksInput}
            />

            <TouchableOpacity
              activeOpacity={0.88}
              style={[localStyles.submitButton, uploading && localStyles.disabledButton]}
              onPress={submitWork}
              disabled={uploading}
            >
              <Ionicons
                name={uploading ? 'hourglass-outline' : 'paper-plane-outline'}
                size={20}
                color={UI.white}
              />

              <Text style={localStyles.submitButtonText}>
                {uploading ? 'Submitting...' : 'Submit Work'}
              </Text>
            </TouchableOpacity>
          </Card>

          <Card>
            <View style={localStyles.cardTitleRow}>
              <View>
                <Text style={localStyles.sectionTitle}>Submitted Work History</Text>
                <Text style={localStyles.subTitle}>Past submitted PDFs are stored date-wise.</Text>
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
              </TouchableOpacity>
            </View>

            {showCalendar ? (
              <CalendarBlock
                visibleMonth={visibleMonth}
                selectedDateKey={selectedDateKey}
                calendarDays={calendarDays}
                countByDate={countByDate}
                onPrev={() => changeMonth(-1)}
                onNext={() => changeMonth(1)}
                onToday={goToday}
                onDatePress={setSelectedDateKey}
              />
            ) : null}

            <View style={localStyles.historyHeader}>
              <Text style={localStyles.historyTitle}>
                PDFs on {formatDateLabel(selectedDateKey)}
              </Text>

              <View style={localStyles.countPill}>
                <Text style={localStyles.countPillText}>{selectedDateSubmissions.length}</Text>
              </View>
            </View>

            {selectedDateSubmissions.length === 0 ? (
              <EmptyState
                icon="document-text-outline"
                title="No PDFs on this date"
                text="Submitted work PDFs will appear here after upload."
              />
            ) : (
              selectedDateSubmissions.map(item => (
                <TouchableOpacity
                  key={`${item.id}-${item.uri}`}
                  activeOpacity={0.88}
                  style={localStyles.submissionCard}
                  onPress={() => openPdfByUri(item.uri, 'Submitted PDF path not available.')}
                >
                  <View style={localStyles.submissionIcon}>
                    <Ionicons name="document-text" size={24} color={UI.green} />
                  </View>

                  <View style={localStyles.fileInfo}>
                    <Text style={localStyles.fileName} numberOfLines={2}>{item.fileName}</Text>
                    <Text style={localStyles.fileMeta} numberOfLines={1}>
                      {formatFileSize(item.fileSize)} • {formatDateTime(item.uploadedAt)}
                    </Text>

                    {item.remarks ? (
                      <Text style={localStyles.remarksPreview} numberOfLines={2}>
                        {item.remarks}
                      </Text>
                    ) : null}
                  </View>

                  <Ionicons name="open-outline" size={19} color={UI.muted} />
                </TouchableOpacity>
              ))
            )}
          </Card>
        </>
      ) : null}

      {screenMode === 'leave' ? (
        <>
          <Card>
            <View style={localStyles.pageHero}>
              <View style={[localStyles.pageHeroIcon, { backgroundColor: UI.softBlue }]}>
                <Ionicons name="calendar-outline" size={28} color={UI.blue} />
              </View>

              <View style={localStyles.pageHeroInfo}>
                <Text style={localStyles.pageHeroTitle}>Apply Leave</Text>
                <Text style={localStyles.pageHeroText}>
                  Send your leave request directly to manager for approval.
                </Text>
              </View>
            </View>
          </Card>

          <Card>
            <Text style={localStyles.sectionTitle}>Leave Details</Text>

            <Text style={localStyles.label}>Leave Type</Text>
            <OptionRow
              options={['Casual Leave', 'Sick Leave', 'Emergency', 'Half Day']}
              value={leaveType}
              onChange={setLeaveType}
            />

            <Text style={localStyles.label}>From Date</Text>
            <TextInput
              value={leaveFromDate}
              onChangeText={setLeaveFromDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={UI.muted}
              style={localStyles.input}
            />

            <Text style={localStyles.label}>To Date</Text>
            <TextInput
              value={leaveToDate}
              onChangeText={setLeaveToDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={UI.muted}
              style={localStyles.input}
            />

            <Text style={localStyles.label}>Reason</Text>
            <TextInput
              value={leaveReason}
              onChangeText={setLeaveReason}
              placeholder="Write leave reason..."
              placeholderTextColor={UI.muted}
              multiline
              style={localStyles.remarksInput}
            />

            <TouchableOpacity
              activeOpacity={0.88}
              style={localStyles.submitButton}
              onPress={submitLeaveRequest}
            >
              <Ionicons name="send-outline" size={20} color={UI.white} />
              <Text style={localStyles.submitButtonText}>Submit Leave Request</Text>
            </TouchableOpacity>
          </Card>

          <Card>
            <Text style={localStyles.sectionTitle}>My Leave Requests</Text>

            {leaves.length === 0 ? (
              <EmptyState
                icon="calendar-clear-outline"
                title="No leave requests"
                text="Submitted leave requests will appear here."
              />
            ) : (
              leaves.slice(0, 8).map(item => (
                <View key={item.id} style={localStyles.historyCard}>
                  <View style={[localStyles.historyIcon, { backgroundColor: UI.softBlue }]}>
                    <Ionicons name="calendar-outline" size={22} color={UI.blue} />
                  </View>

                  <View style={localStyles.fileInfo}>
                    <Text style={localStyles.fileName}>{item.leaveType || item.type}</Text>
                    <Text style={localStyles.fileMeta}>
                      {formatDateLabel(item.fromDate)} to {formatDateLabel(item.toDate)}
                    </Text>
                    <Text style={localStyles.remarksPreview} numberOfLines={2}>
                      {item.reason}
                    </Text>
                  </View>

                  <StatusPill status={item.status || 'Pending'} />
                </View>
              ))
            )}
          </Card>
        </>
      ) : null}

      {screenMode === 'issue' ? (
        <>
          <Card>
            <View style={localStyles.pageHero}>
              <View style={[localStyles.pageHeroIcon, { backgroundColor: UI.softOrange }]}>
                <Ionicons name="chatbubble-ellipses-outline" size={28} color={UI.orange} />
              </View>

              <View style={localStyles.pageHeroInfo}>
                <Text style={localStyles.pageHeroTitle}>Report Issue</Text>
                <Text style={localStyles.pageHeroText}>
                  Type your issue message and send it to manager.
                </Text>
              </View>
            </View>
          </Card>

          <Card>
            <Text style={localStyles.sectionTitle}>Issue Message</Text>

            <Text style={localStyles.label}>Subject</Text>
            <TextInput
              value={issueSubject}
              onChangeText={setIssueSubject}
              placeholder="Example: PDF not opening / work clarification"
              placeholderTextColor={UI.muted}
              style={localStyles.input}
            />

            <Text style={localStyles.label}>Category</Text>
            <OptionRow
              options={['Work Issue', 'PDF Issue', 'Client Issue', 'Technical']}
              value={issueCategory}
              onChange={setIssueCategory}
            />

            <Text style={localStyles.label}>Priority</Text>
            <OptionRow
              options={['Low', 'Medium', 'High']}
              value={issuePriority}
              onChange={setIssuePriority}
            />

            <Text style={localStyles.label}>Message</Text>
            <TextInput
              value={issueMessage}
              onChangeText={setIssueMessage}
              placeholder="Type your issue message here..."
              placeholderTextColor={UI.muted}
              multiline
              style={[localStyles.remarksInput, { minHeight: 120 }]}
            />

            <TouchableOpacity
              activeOpacity={0.88}
              style={localStyles.submitButton}
              onPress={sendIssue}
            >
              <Ionicons name="paper-plane-outline" size={20} color={UI.white} />
              <Text style={localStyles.submitButtonText}>Send Issue</Text>
            </TouchableOpacity>
          </Card>

          <Card>
            <Text style={localStyles.sectionTitle}>My Sent Issues</Text>

            {issues.length === 0 ? (
              <EmptyState
                icon="chatbubble-ellipses-outline"
                title="No issues sent"
                text="Your sent issue messages will appear here."
              />
            ) : (
              issues.slice(0, 8).map(item => (
                <View key={item.id} style={localStyles.historyCard}>
                  <View style={[localStyles.historyIcon, { backgroundColor: UI.softOrange }]}>
                    <Ionicons name="chatbubble-ellipses-outline" size={22} color={UI.orange} />
                  </View>

                  <View style={localStyles.fileInfo}>
                    <Text style={localStyles.fileName}>{item.title || item.subject}</Text>
                    <Text style={localStyles.fileMeta}>
                      {item.category} • {formatDateTime(item.createdAt)}
                    </Text>
                    <Text style={localStyles.remarksPreview} numberOfLines={2}>
                      {item.message}
                    </Text>
                  </View>

                  <StatusPill status={item.status || 'Open'} />
                </View>
              ))
            )}
          </Card>
        </>
      ) : null}

      <View style={localStyles.footerNote}>
        <Ionicons name="checkmark-circle" size={34} color={UI.green} />

        <View style={localStyles.footerInfo}>
          <Text style={localStyles.footerTitle}>End-of-day update required.</Text>

          <Text style={localStyles.footerText}>
            Submit work PDF daily. Leave requests and issue messages are stored for manager review.
          </Text>
        </View>
      </View>
    </ExecutiveScreen>
  );
}

function ActionTile({ icon, title, text, color, bg, onPress, active }) {
  return (
    <TouchableOpacity
      activeOpacity={0.88}
      style={[localStyles.actionTile, active && { borderColor: color }]}
      onPress={onPress}
    >
      <View style={[localStyles.actionIcon, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={22} color={color} />
      </View>

      <Text style={localStyles.actionTitle}>{title}</Text>
      <Text style={localStyles.actionTextSmall}>{text}</Text>
    </TouchableOpacity>
  );
}

function MiniInfo({ icon, label, value, color }) {
  return (
    <View style={localStyles.miniInfo}>
      <View style={[localStyles.iconCircle, { backgroundColor: `${color}18` }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>

      <Text style={localStyles.miniLabel} numberOfLines={1}>{label}</Text>
      <Text style={[localStyles.miniValue, { color }]} numberOfLines={2}>
        {toText(value, '-')}
      </Text>
    </View>
  );
}

function CalendarBlock({
  visibleMonth,
  selectedDateKey,
  calendarDays,
  countByDate,
  onPrev,
  onNext,
  onToday,
  onDatePress,
}) {
  return (
    <View style={localStyles.calendarWrap}>
      <View style={localStyles.calendarHeader}>
        <TouchableOpacity activeOpacity={0.85} style={localStyles.monthButton} onPress={onPrev}>
          <Ionicons name="chevron-back" size={18} color={UI.navy} />
        </TouchableOpacity>

        <View style={localStyles.monthCenter}>
          <Text style={localStyles.monthTitle}>{formatMonthLabel(visibleMonth)}</Text>

          <TouchableOpacity activeOpacity={0.85} onPress={onToday}>
            <Text style={localStyles.todayText}>Go to today</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity activeOpacity={0.85} style={localStyles.monthButton} onPress={onNext}>
          <Ionicons name="chevron-forward" size={18} color={UI.navy} />
        </TouchableOpacity>
      </View>

      <View style={localStyles.weekRow}>
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
          <Text key={day} style={localStyles.weekText}>{day}</Text>
        ))}
      </View>

      <View style={localStyles.daysWrap}>
        {calendarDays.map((item, index) => {
          if (!item) {
            return <View key={`empty-${index}`} style={localStyles.dateCell} />;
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
              onPress={() => onDatePress(item.key)}
            >
              <Text style={[localStyles.dateText, selected && localStyles.dateTextSelected]}>
                {item.day}
              </Text>

              {count > 0 ? (
                <View style={[localStyles.dateCountDot, selected && localStyles.dateCountDotSelected]}>
                  <Text style={[localStyles.dateCountText, selected && localStyles.dateCountTextSelected]}>
                    {count}
                  </Text>
                </View>
              ) : null}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

function OptionRow({ options, value, onChange }) {
  return (
    <View style={localStyles.optionRow}>
      {options.map(item => {
        const active = value === item;

        return (
          <TouchableOpacity
            key={item}
            activeOpacity={0.85}
            style={[localStyles.optionChip, active && localStyles.optionChipActive]}
            onPress={() => onChange(item)}
          >
            <Text style={[localStyles.optionText, active && localStyles.optionTextActive]}>
              {item}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function StatusPill({ status }) {
  const value = toText(status, 'Pending');
  const isGood = value === 'Approved' || value === 'Resolved';
  const isOpen = value === 'Open';
  const bg = isGood ? UI.softGreen : isOpen ? UI.softOrange : UI.softBlue;
  const color = isGood ? UI.green : isOpen ? UI.orange : UI.blue;

  return (
    <View style={[localStyles.statusPill, { backgroundColor: bg }]}>
      <Text style={[localStyles.statusText, { color }]}>{value}</Text>
    </View>
  );
}

function EmptyState({ icon, title, text }) {
  return (
    <View style={localStyles.emptyBox}>
      <Ionicons name={icon} size={30} color={UI.muted} />
      <Text style={localStyles.emptyTitle}>{title}</Text>
      <Text style={localStyles.emptyText}>{text}</Text>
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

  actionGrid: {
    flexDirection: 'row',
    marginTop: 14,
  },

  actionTile: {
    flex: 1,
    minHeight: 112,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: UI.line,
    backgroundColor: UI.white,
    padding: 10,
    marginRight: 8,
  },

  actionIcon: {
    width: 40,
    height: 40,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 9,
  },

  actionTitle: {
    color: UI.navy,
    fontSize: 12,
    fontWeight: '900',
  },

  actionTextSmall: {
    color: UI.muted,
    fontSize: 10,
    fontWeight: '700',
    marginTop: 3,
    lineHeight: 14,
  },

  summaryGrid: {
    flexDirection: 'row',
    marginTop: 12,
  },

  miniInfo: {
    flex: 1,
    alignItems: 'center',
    borderRightWidth: 1,
    borderRightColor: UI.line,
    paddingHorizontal: 5,
  },

  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },

  miniLabel: {
    color: UI.muted,
    fontWeight: '800',
    fontSize: 10,
    textAlign: 'center',
  },

  miniValue: {
    fontWeight: '900',
    fontSize: 11,
    marginTop: 5,
    textAlign: 'center',
    lineHeight: 15,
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

  fileCard: {
    borderWidth: 1,
    borderColor: UI.line,
    borderRadius: 18,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    backgroundColor: UI.white,
  },

  selectedFileCard: {
    borderColor: UI.green,
    backgroundColor: UI.softGreen,
  },

  assignedFileIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: UI.softBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  completedFileIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: UI.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  fileInfo: {
    flex: 1,
  },

  fileName: {
    color: UI.navy,
    fontSize: 13,
    fontWeight: '900',
    lineHeight: 18,
  },

  fileMeta: {
    color: UI.muted,
    fontSize: 11,
    fontWeight: '700',
    marginTop: 4,
  },

  label: {
    color: UI.muted,
    fontWeight: '800',
    fontSize: 12,
    marginTop: 14,
    marginBottom: 6,
  },

  input: {
    height: 46,
    borderWidth: 1,
    borderColor: UI.line,
    borderRadius: 16,
    paddingHorizontal: 12,
    color: UI.navy,
    fontSize: 13,
    fontWeight: '800',
    backgroundColor: UI.white,
  },

  remarksInput: {
    minHeight: 92,
    borderWidth: 1,
    borderColor: UI.line,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: UI.navy,
    fontSize: 13,
    fontWeight: '700',
    textAlignVertical: 'top',
    backgroundColor: UI.white,
  },

  submitButton: {
    height: 48,
    borderRadius: 18,
    backgroundColor: UI.green,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginTop: 14,
  },

  disabledButton: {
    opacity: 0.65,
  },

  submitButtonText: {
    color: UI.white,
    fontSize: 14,
    fontWeight: '900',
    marginLeft: 8,
  },

  cardTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  calendarButton: {
    width: 42,
    height: 42,
    borderRadius: 16,
    backgroundColor: UI.green,
    alignItems: 'center',
    justifyContent: 'center',
  },

  calendarWrap: {
    marginTop: 14,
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
    backgroundColor: UI.white,
    alignItems: 'center',
    justifyContent: 'center',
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
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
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

  historyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 8,
  },

  historyTitle: {
    color: UI.navy,
    fontSize: 13,
    fontWeight: '900',
  },

  countPill: {
    minWidth: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: UI.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },

  countPillText: {
    color: UI.green,
    fontSize: 12,
    fontWeight: '900',
  },

  submissionCard: {
    borderWidth: 1,
    borderColor: UI.line,
    borderRadius: 18,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: UI.white,
    marginBottom: 10,
  },

  submissionIcon: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: UI.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  remarksPreview: {
    color: UI.text,
    fontSize: 11,
    fontWeight: '700',
    marginTop: 5,
    lineHeight: 16,
  },

  pageHero: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  pageHeroIcon: {
    width: 58,
    height: 58,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },

  pageHeroInfo: {
    flex: 1,
  },

  pageHeroTitle: {
    color: UI.navy,
    fontSize: 16,
    fontWeight: '900',
  },

  pageHeroText: {
    color: UI.muted,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 4,
    lineHeight: 18,
  },

  optionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 2,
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

  optionChipActive: {
    borderColor: UI.green,
    backgroundColor: UI.softGreen,
  },

  optionText: {
    color: UI.muted,
    fontSize: 12,
    fontWeight: '900',
  },

  optionTextActive: {
    color: UI.green,
  },

  historyCard: {
    borderWidth: 1,
    borderColor: UI.line,
    borderRadius: 18,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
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

  statusPill: {
    minHeight: 26,
    borderRadius: 13,
    paddingHorizontal: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },

  statusText: {
    fontSize: 10,
    fontWeight: '900',
  },

  footerNote: {
    backgroundColor: UI.softGreen,
    borderColor: '#BCEBD1',
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },

  footerInfo: {
    marginLeft: 10,
    flex: 1,
  },

  footerTitle: {
    color: UI.green,
    fontWeight: '900',
  },

  footerText: {
    color: UI.muted,
    fontWeight: '700',
    marginTop: 3,
    lineHeight: 18,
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
