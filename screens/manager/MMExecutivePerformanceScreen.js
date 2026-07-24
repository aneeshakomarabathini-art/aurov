

import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Linking,
  Platform,
  ScrollView,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '../../utils/appStorage';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

import { useApp } from '../../context/AppContext';

import {
  ManagerScreen,
  Card,
  Avatar,
  ProgressBar,
  SectionTitle,
  COLORS,
} from './MMCommon';

const STORAGE_KEYS = {
  EXECUTIVES: 'MM_EXECUTIVES',
  PDF_WORK: 'MM_PDF_WORK_ASSIGNMENTS',
  DAILY_UPLOADS: 'MM_DAILY_EMPLOYEE_PDF_UPLOADS',
  EXECUTIVE_SUBMISSIONS: 'ME_SUBMITTED_COMPLETED_WORKS',
};

const EMPLOYEE_UPLOAD_KEYS = [
  'MM_DAILY_EMPLOYEE_PDF_UPLOADS',
  'MM_EXECUTIVE_DAILY_WORK_UPLOADS',
  'ME_DAILY_EMPLOYEE_PDF_UPLOADS',
  'ME_DAILY_WORK_PDF_UPLOADS',
  'ME_SUBMITTED_COMPLETED_WORKS',
  'EMPLOYEE_DAILY_WORK_PDFS',
  'EMPLOYEE_DAILY_PDF_UPLOADS',
  'DAILY_EMPLOYEE_PDF_UPLOADS',
  'MARKETING_EXECUTIVE_DAILY_UPLOADS',
];

function cleanText(value, fallback = '') {
  if (value === null || value === undefined) return fallback;
  const text = String(value).trim();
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

function getTodayKey() {
  return makeDateKey(new Date());
}

function dateFromKey(dateKey) {
  const text = String(dateKey || '').trim();
  const match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);

  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (!year || !month || !day) return null;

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

  const slashMatch = String(value)
    .trim()
    .match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);

  if (slashMatch) {
    const day = Number(slashMatch[1]);
    const month = Number(slashMatch[2]);
    const year = Number(slashMatch[3]);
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
  if (!date) return String(dateKey || '-');

  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatMonthLabel(date) {
  return date.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

function formatTime(value) {
  const date = safeDate(value);
  if (!date) return '-';

  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatFileSize(size) {
  const value = Number(size || 0);

  if (!value) return 'PDF';
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${Math.round(value / 1024)} KB`;

  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDateTime(value) {
  const date = safeDate(value);
  if (!date) return '-';

  return `${formatDateLabel(makeDateKey(date))} • ${formatTime(date)}`;
}

function getMonthStart(monthDate) {
  return new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
}

function getMonthEnd(monthDate) {
  return new Date(
    monthDate.getFullYear(),
    monthDate.getMonth() + 1,
    0,
    23,
    59,
    59,
    999
  );
}

function isDateInMonth(value, monthDate) {
  const date = safeDate(value);
  if (!date) return false;

  const start = getMonthStart(monthDate);
  const end = getMonthEnd(monthDate);

  return date >= start && date <= end;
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
    parsed.uploads,
    parsed.dailyUploads,
    parsed.pdfs,
    parsed.files,
    parsed.items,
    parsed.data,
    parsed.records,
    parsed.documents,
    parsed.submissions,
    parsed.assignments,
    parsed.tasks,
    parsed.employees,
    parsed.executives,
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

function getEmployeeKey(emp = {}, index = 0) {
  return cleanText(
    emp.employeeId ||
      emp.executiveId ||
      emp.staffId ||
      emp.id ||
      emp.loginId ||
      emp.email,
    `EMP-${index + 1}`
  );
}

function normalizeExecutive(item = {}, index = 0) {
  const id = getEmployeeKey(item, index);

  const name = cleanText(
    item.name ||
      item.employeeName ||
      item.fullName ||
      item.executiveName,
    'Unnamed Executive'
  );

  const role = cleanText(
    item.role || item.designation,
    'Marketing Executive'
  );

  const department = cleanText(item.department, 'Marketing');

  const status =
    item.active === false
      ? 'Inactive'
      : cleanText(item.status, 'Active');

  return {
    ...item,
    id,
    employeeId: id,
    executiveId: cleanText(item.executiveId || id, id),
    staffId: cleanText(item.staffId || id, id),
    name,
    employeeName: cleanText(item.employeeName || name, name),
    executiveName: cleanText(item.executiveName || name, name),
    avatar: item.avatar || item.photo || String(name).charAt(0).toUpperCase(),
    role,
    department,
    designation: cleanText(item.designation || role, 'Marketing Executive'),
    phone: cleanText(item.phone || item.mobile, ''),
    email: cleanText(item.email, ''),
    status,
    active: status.toLowerCase() !== 'inactive',
  };
}

function isMarketingExecutive(employee) {
  const status = String(employee?.status || '').toLowerCase();
  const role = String(employee?.role || '').toLowerCase();
  const department = String(employee?.department || '').toLowerCase();
  const designation = String(employee?.designation || '').toLowerCase();

  if (status === 'inactive' || employee?.active === false) return false;

  return (
    role.includes('marketing executive') ||
    designation.includes('marketing executive') ||
    (department.includes('marketing') && role.includes('executive')) ||
    (department.includes('marketing') && designation.includes('executive'))
  );
}

function mergeUniqueEmployees(rows) {
  const map = new Map();

  rows.filter(Boolean).forEach((item, index) => {
    const employee = normalizeExecutive(item, index);
    const key = employee.employeeId || employee.email || employee.phone;

    if (!key) return;

    if (!map.has(key)) {
      map.set(key, employee);
    } else {
      map.set(key, {
        ...map.get(key),
        ...employee,
      });
    }
  });

  return Array.from(map.values()).filter(isMarketingExecutive);
}

function getUploadUri(item = {}) {
  const pdf = item.pdf || item.file || item.document || {};

  return (
    item.uri ||
    item.fileUri ||
    item.pdfUri ||
    item.localUri ||
    item.documentUri ||
    item.storedUri ||
    item.downloadUrl ||
    item.fileUrl ||
    item.url ||
    item.path ||
    pdf.uri ||
    pdf.fileUri ||
    pdf.pdfUri ||
    ''
  );
}

function getUploadFileName(item = {}) {
  const uri = getUploadUri(item);
  const uriName = uri ? String(uri).split('/').pop() : '';
  const pdf = item.pdf || item.file || item.document || {};

  return (
    item.fileName ||
    item.name ||
    item.pdfName ||
    item.documentName ||
    item.title ||
    pdf.name ||
    pdf.fileName ||
    uriName ||
    'daily-work.pdf'
  );
}

function isCompletedStatus(status) {
  const value = String(status || '').toLowerCase();

  return (
    value.includes('submitted') ||
    value.includes('approved') ||
    value.includes('completed') ||
    value.includes('done') ||
    value.includes('uploaded')
  );
}

function isPendingStatus(status) {
  const value = String(status || '').toLowerCase();

  return (
    value.includes('assigned') ||
    value.includes('pending') ||
    value.includes('open') ||
    value.includes('review')
  );
}

function looksLikeDailyPdfUpload(item, sourceKey) {
  const uri = getUploadUri(item);
  const fileName = getUploadFileName(item);
  const mimeType = String(item?.mimeType || item?.type || '').toLowerCase();
  const status = String(item?.status || item?.reviewStatus || '').toLowerCase();
  const key = String(sourceKey || '').toLowerCase();

  const isPdf =
    fileName.toLowerCase().endsWith('.pdf') ||
    mimeType.includes('pdf') ||
    String(uri).toLowerCase().includes('.pdf');

  const isDailyUploadSource =
    key.includes('daily') ||
    key.includes('upload') ||
    key.includes('submission') ||
    key.includes('submitted') ||
    key.includes('employee_daily') ||
    key.includes('daily_work');

  const isEmployeeSubmission =
    status.includes('uploaded') ||
    status.includes('submitted') ||
    status.includes('completed') ||
    Boolean(item?.uploadedAt) ||
    Boolean(item?.submittedAt) ||
    Boolean(item?.fileUri) ||
    Boolean(item?.pdfUri);

  return Boolean(uri) && isPdf && (isDailyUploadSource || isEmployeeSubmission);
}

function normalizeUploadItem(item = {}, index = 0, sourceKey = STORAGE_KEYS.DAILY_UPLOADS) {
  const uri = getUploadUri(item);
  const fileName = getUploadFileName(item);

  const uploadedAt =
    item.uploadedAt ||
    item.submittedAt ||
    item.createdAt ||
    item.updatedAt ||
    item.time ||
    new Date().toISOString();

  const dateKey = normalizeDateKey(
    item.dateKey ||
      item.workDate ||
      item.selectedDate ||
      item.date ||
      item.uploadDate ||
      item.submittedDate ||
      uploadedAt
  );

  const employeeId = cleanText(
    item.employeeId ||
      item.executiveId ||
      item.staffId ||
      item.uploadedById ||
      item.userId ||
      item.assignedTo ||
      item.assignedEmployeeId,
    'EMP'
  );

  const employeeName = cleanText(
    item.employeeName ||
      item.executiveName ||
      item.uploadedBy ||
      item.uploadedByName ||
      item.name ||
      item.userName ||
      item.assignedEmployeeName,
    'Employee'
  );

  return {
    ...item,
    id: cleanText(
      item.id || item.uploadId || item.fileId || item.submissionId,
      `${sourceKey}-${employeeId}-${dateKey}-${index}-${fileName}`
    ),
    uploadId: item.uploadId || item.submissionId || `${sourceKey}-${index}`,
    employeeId,
    executiveId: employeeId,
    staffId: item.staffId || employeeId,
    employeeName,
    executiveName: employeeName,
    employeeRole: cleanText(
      item.employeeRole || item.role || item.designation,
      'Marketing Executive'
    ),
    dateKey,
    fileName,
    fileSize: item.fileSize || item.size || item.pdfSize || 0,
    mimeType: item.mimeType || item.type || 'application/pdf',
    uri,
    fileUri: item.fileUri || uri,
    pdfUri: item.pdfUri || uri,
    originalUri: item.originalUri || item.originalFileUri || '',
    uploadedAt,
    status: cleanText(item.status || item.reviewStatus, 'Uploaded'),
    sourceKey,
    taskId: item.taskId || item.workId || item.assignmentId || '',
    taskTitle: item.taskTitle || item.title || 'Daily PDF Work',
  };
}

function normalizeAssignment(item = {}, index = 0) {
  const dateKey = normalizeDateKey(
    item.reviewedAt ||
      item.submittedAt ||
      item.uploadedAt ||
      item.completedAt ||
      item.createdAt ||
      item.assignedAt ||
      item.dueDate ||
      item.date ||
      new Date().toISOString()
  );

  const employeeId = cleanText(
    item.executiveId ||
      item.employeeId ||
      item.staffId ||
      item.assignedTo ||
      item.assignedEmployeeId,
    `EMP-${index + 1}`
  );

  const employeeName = cleanText(
    item.executiveName ||
      item.employeeName ||
      item.assignedToName ||
      item.assignedEmployeeName ||
      item.name,
    'Employee'
  );

  return {
    ...item,
    id: cleanText(item.id || item.taskId || item.assignmentId, `ASSIGN-${index}`),
    taskId: item.taskId || item.id || `ASSIGN-${index}`,
    employeeId,
    executiveId: employeeId,
    employeeName,
    executiveName: employeeName,
    dateKey,
    status: item.status || 'Assigned',
    createdAt: item.createdAt || item.assignedAt || '',
    submittedAt: item.submittedAt || '',
    uploadedAt: item.uploadedAt || '',
    reviewedAt: item.reviewedAt || '',
    taskTitle: item.taskTitle || item.title || 'PDF Work',
    source: 'assignment',
  };
}

async function readEmployeeDailyUploads() {
  try {
    const allKeys = await AsyncStorage.getAllKeys();

    const dynamicKeys = allKeys.filter(key => {
      const value = String(key || '').toLowerCase();

      return (
        (value.includes('daily') ||
          value.includes('upload') ||
          value.includes('submitted') ||
          value.includes('submission')) &&
        (value.includes('pdf') || value.includes('work'))
      );
    });

    const finalKeys = Array.from(
      new Set([...EMPLOYEE_UPLOAD_KEYS, ...dynamicKeys])
    );

    const entries = await AsyncStorage.multiGet(finalKeys);

    const merged = [];

    entries.forEach(([key, raw]) => {
      if (!raw) return;

      try {
        const parsed = JSON.parse(raw);
        const array = extractArrayPayload(parsed);

        array.forEach((item, index) => {
          if (looksLikeDailyPdfUpload(item, key)) {
            merged.push(normalizeUploadItem(item, index, key));
          }
        });
      } catch (error) {
        // Ignore corrupted entries.
      }
    });

    const uniqueMap = new Map();

    merged.forEach(item => {
      const uniqueKey = `${item.id}-${item.employeeId}-${item.dateKey}-${item.uri}`;

      if (!uniqueMap.has(uniqueKey)) {
        uniqueMap.set(uniqueKey, item);
      }
    });

    return Array.from(uniqueMap.values()).sort((a, b) => {
      const first = safeDate(a.uploadedAt)?.getTime() || 0;
      const second = safeDate(b.uploadedAt)?.getTime() || 0;

      return second - first;
    });
  } catch (error) {
    return [];
  }
}

function getEmployeesFromExecutivesAndUploads(executives, uploads) {
  const map = new Map();

  executives.forEach((emp, index) => {
    const id = getEmployeeKey(emp, index);

    map.set(id, {
      ...emp,
      id,
      employeeId: id,
      avatar: emp.avatar || String(emp.name || 'E').charAt(0).toUpperCase(),
    });
  });

  uploads.forEach(upload => {
    const id = upload.employeeId || upload.executiveId || 'EMP';

    if (!map.has(id)) {
      map.set(id, {
        id,
        employeeId: id,
        name: upload.employeeName || 'Employee',
        avatar: String(upload.employeeName || 'E').charAt(0).toUpperCase(),
        role: upload.employeeRole || 'Marketing Executive',
        status: 'Active',
      });
    }
  });

  return Array.from(map.values()).filter(
    item => String(item.status || '').toLowerCase() !== 'inactive'
  );
}

function isSameEmployee(record, employee) {
  const employeeId = employee?.employeeId || employee?.id || employee?.executiveId;
  const employeeName = employee?.name || employee?.employeeName || employee?.executiveName;

  return (
    (!!employeeId &&
      (record.employeeId === employeeId ||
        record.executiveId === employeeId ||
        record.staffId === employeeId)) ||
    (!!employeeName &&
      (record.employeeName === employeeName ||
        record.executiveName === employeeName))
  );
}

async function openUrl(uri, setMessage) {
  try {
    const supported = await Linking.canOpenURL(uri);

    if (!supported) {
      setMessage('Unable to open this PDF.');
      return false;
    }

    await Linking.openURL(uri);
    return true;
  } catch (error) {
    setMessage('Unable to open this PDF.');
    return false;
  }
}

export default function MMExecutivePerformanceScreen({ navigation, route }) {
  const app = useApp();
  const routeExecutiveId = route?.params?.executiveId || route?.params?.employeeId || '';
  const routeBackendAssignments = Array.isArray(route?.params?.backendAssignments)
    ? route.params.backendAssignments.map(normalizeAssignment)
    : [];
  const routeBackendUploads = Array.isArray(route?.params?.backendSubmissions)
    ? route.params.backendSubmissions.map((item, index) => normalizeUploadItem(item, index, 'BACKEND_SELECTED_SUBMISSIONS'))
    : [];

  const [storageExecutives, setStorageExecutives] = useState([]);
  const [storageAssignments, setStorageAssignments] = useState([]);
  const [storageDailyUploads, setStorageDailyUploads] = useState([]);
  const [selectedDateKey, setSelectedDateKey] = useState(getTodayKey());
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedEmployeeId, setSelectedEmployeeId] = useState(routeExecutiveId || 'All');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setMessage('');

    try {
      const [
        storedExecutives,
        storedAssignments,
        storedDailyUploads,
        storedSubmissions,
      ] = await Promise.all([
        readJsonArray(STORAGE_KEYS.EXECUTIVES),
        readJsonArray(STORAGE_KEYS.PDF_WORK),
        readEmployeeDailyUploads(),
        readJsonArray(STORAGE_KEYS.EXECUTIVE_SUBMISSIONS),
      ]);

      setStorageExecutives(storedExecutives);
      setStorageAssignments(storedAssignments);
      setStorageDailyUploads([
        ...storedDailyUploads,
        ...storedSubmissions
          .filter(item =>
            looksLikeDailyPdfUpload(item, STORAGE_KEYS.EXECUTIVE_SUBMISSIONS)
          )
          .map((item, index) =>
            normalizeUploadItem(
              item,
              index,
              STORAGE_KEYS.EXECUTIVE_SUBMISSIONS
            )
          ),
      ]);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const liveData = useMemo(() => {
    const contextEmployees = Array.isArray(app?.employees) ? app.employees : [];
    const contextAssignments = Array.isArray(app?.workAssignments)
      ? app.workAssignments
      : [];
    const contextSubmittedWorks = Array.isArray(app?.submittedWorks)
      ? app.submittedWorks
      : [];
    const contextDailyUploads = Array.isArray(app?.dailyUploads)
      ? app.dailyUploads
      : [];

    const executives = mergeUniqueEmployees([
      ...contextEmployees,
      ...storageExecutives,
    ]);

    const assignments = [
      ...contextAssignments,
      ...storageAssignments,
    ].map(normalizeAssignment).concat(routeBackendAssignments);

    const contextUploads = [
      ...contextSubmittedWorks,
      ...contextDailyUploads,
    ]
      .filter(item => looksLikeDailyPdfUpload(item, 'CONTEXT_UPLOADS'))
      .map((item, index) => normalizeUploadItem(item, index, 'CONTEXT_UPLOADS'));

    const uploads = [
      ...contextUploads,
      ...storageDailyUploads,
      ...routeBackendUploads,
    ];

    const uniqueUploads = Array.from(
      new Map(
        uploads.map(item => [
          `${item.id}-${item.employeeId}-${item.dateKey}-${item.uri}`,
          item,
        ])
      ).values()
    ).sort((a, b) => {
      const first = safeDate(a.uploadedAt)?.getTime() || 0;
      const second = safeDate(b.uploadedAt)?.getTime() || 0;
      return second - first;
    });

    return {
      executives,
      assignments,
      uploads: uniqueUploads,
    };
  }, [
    app?.employees,
    app?.workAssignments,
    app?.submittedWorks,
    app?.dailyUploads,
    storageExecutives,
    storageAssignments,
    storageDailyUploads,
    route?.params?.backendAssignments,
    route?.params?.backendSubmissions,
  ]);

  const employeesForRanking = useMemo(() => {
    return getEmployeesFromExecutivesAndUploads(
      liveData.executives,
      liveData.uploads
    );
  }, [liveData.executives, liveData.uploads]);

  const selectedEmployee = useMemo(() => {
    if (selectedEmployeeId === 'All') return null;

    return employeesForRanking.find(
      emp =>
        emp.employeeId === selectedEmployeeId ||
        emp.id === selectedEmployeeId ||
        emp.executiveId === selectedEmployeeId
    );
  }, [employeesForRanking, selectedEmployeeId]);

  const monthUploads = useMemo(() => {
    return liveData.uploads.filter(item => {
      const matchMonth = isDateInMonth(item.dateKey, visibleMonth);
      const matchEmployee =
        selectedEmployeeId === 'All' ||
        item.employeeId === selectedEmployeeId ||
        item.executiveId === selectedEmployeeId ||
        item.employeeName === selectedEmployee?.name;

      return matchMonth && matchEmployee;
    });
  }, [liveData.uploads, selectedEmployee, selectedEmployeeId, visibleMonth]);

  const monthAssignments = useMemo(() => {
    return liveData.assignments.filter(item => {
      const matchMonth = isDateInMonth(item.dateKey, visibleMonth);
      const matchEmployee =
        selectedEmployeeId === 'All' ||
        item.employeeId === selectedEmployeeId ||
        item.executiveId === selectedEmployeeId ||
        item.employeeName === selectedEmployee?.name;

      return matchMonth && matchEmployee;
    });
  }, [liveData.assignments, selectedEmployee, selectedEmployeeId, visibleMonth]);

  const selectedDateUploads = useMemo(() => {
    return liveData.uploads
      .filter(item => {
        const matchDate = item.dateKey === selectedDateKey;
        const matchEmployee =
          selectedEmployeeId === 'All' ||
          item.employeeId === selectedEmployeeId ||
          item.executiveId === selectedEmployeeId ||
          item.employeeName === selectedEmployee?.name;

        return matchDate && matchEmployee;
      })
      .sort((a, b) => {
        const first = safeDate(a.uploadedAt)?.getTime() || 0;
        const second = safeDate(b.uploadedAt)?.getTime() || 0;

        return second - first;
      });
  }, [liveData.uploads, selectedDateKey, selectedEmployee, selectedEmployeeId]);

  const ranking = useMemo(() => {
    return employeesForRanking
      .map(emp => {
        const empUploads = liveData.uploads.filter(item => isSameEmployee(item, emp));
        const empAssignments = liveData.assignments.filter(item =>
          isSameEmployee(item, emp)
        );

        const monthEmpUploads = empUploads.filter(item =>
          isDateInMonth(item.dateKey, visibleMonth)
        );

        const monthEmpAssignments = empAssignments.filter(item =>
          isDateInMonth(item.dateKey, visibleMonth)
        );

        const uploadedCount = monthEmpUploads.length;
        const assignedCount = monthEmpAssignments.length;

        const totalTracked =
          assignedCount > 0 ? Math.max(assignedCount, uploadedCount) : uploadedCount;

        const completedCount = monthEmpAssignments.filter(item =>
          isCompletedStatus(item.status)
        ).length;

        const pendingCount = monthEmpAssignments.filter(item =>
          isPendingStatus(item.status)
        ).length;

        const finalCompleted = Math.max(completedCount, uploadedCount);

        const score =
          totalTracked === 0
            ? 0
            : Math.min(100, Math.round((finalCompleted / totalTracked) * 100));

        return {
          ...emp,
          assigned: totalTracked,
          completed: finalCompleted,
          pending: pendingCount,
          uploads: uploadedCount,
          score,
        };
      })
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return b.uploads - a.uploads;
      });
  }, [employeesForRanking, liveData.assignments, liveData.uploads, visibleMonth]);

  const topPerformer = ranking.find(item => item.score > 0);
  const totalWorkTracked = monthAssignments.length + monthUploads.length;

  const uploadCountByDate = useMemo(() => {
    return liveData.uploads.reduce((acc, item) => {
      if (!item.dateKey) return acc;

      const matchEmployee =
        selectedEmployeeId === 'All' ||
        item.employeeId === selectedEmployeeId ||
        item.executiveId === selectedEmployeeId ||
        item.employeeName === selectedEmployee?.name;

      if (!matchEmployee) return acc;

      acc[item.dateKey] = (acc[item.dateKey] || 0) + 1;
      return acc;
    }, {});
  }, [liveData.uploads, selectedEmployee, selectedEmployeeId]);

  const calendarDays = useMemo(
    () => buildCalendarDays(visibleMonth),
    [visibleMonth]
  );

  function changeMonth(step) {
    setVisibleMonth(current => {
      const nextMonth = new Date(
        current.getFullYear(),
        current.getMonth() + step,
        1
      );

      setSelectedDateKey(makeDateKey(nextMonth));
      return nextMonth;
    });
  }

  function goToday() {
    const now = new Date();

    setSelectedDateKey(makeDateKey(now));
    setVisibleMonth(new Date(now.getFullYear(), now.getMonth(), 1));
  }

  async function openWithSharing(uri) {
    const canShare = await Sharing.isAvailableAsync();

    if (canShare) {
      await Sharing.shareAsync(uri, {
        mimeType: 'application/pdf',
        dialogTitle: 'Open PDF',
        UTI: 'com.adobe.pdf',
      });
      return true;
    }

    return false;
  }

  async function handleOpenPdf(item) {
    setMessage('');

    const possibleUris = [
      item?.uri,
      item?.originalUri,
      item?.fileUri,
      item?.pdfUri,
      item?.downloadUrl,
      item?.fileUrl,
      item?.url,
    ].filter(Boolean);

    if (possibleUris.length === 0) {
      setMessage('PDF file path is not available.');
      return;
    }

    try {
      let uri = possibleUris[0];

      if (Platform.OS === 'web') {
        await openUrl(uri, setMessage);
        return;
      }

      const isRemote = /^https?:\/\//i.test(uri);

      if (isRemote) {
        await openUrl(uri, setMessage);
        return;
      }

      if (String(uri).startsWith('file://')) {
        const fileInfo = await FileSystem.getInfoAsync(uri);

        if (!fileInfo.exists) {
          const fallbackUri = possibleUris.find(value => value !== uri);

          if (fallbackUri) {
            uri = fallbackUri;
          } else {
            setMessage(
              'This PDF was uploaded earlier, but the local file is not available on this device.'
            );
            return;
          }
        }
      }

      const shared = await openWithSharing(uri);
      if (shared) return;

      await openUrl(uri, setMessage);
    } catch (error) {
      setMessage('Unable to open this PDF.');
    }
  }

  return (
    <ManagerScreen
      navigation={navigation}
      title="Executive Performance"
      subtitle="Date-wise PDF uploads, completed work and monthly ranking."
      active="Reports"
    >
      {!!message ? (
        <View style={localStyles.messageBox}>
          <Ionicons name="information-circle-outline" size={18} color={COLORS.green} />
          <Text style={localStyles.messageText}>{message}</Text>
        </View>
      ) : null}

      <Card>
        <SectionTitle title="Employee Filter" />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={localStyles.employeeFilterScroll}
        >
          <TouchableOpacity
            activeOpacity={0.85}
            style={[
              localStyles.employeeChip,
              selectedEmployeeId === 'All' && localStyles.employeeChipActive,
            ]}
            onPress={() => setSelectedEmployeeId('All')}
          >
            <Ionicons
              name="people-outline"
              size={16}
              color={selectedEmployeeId === 'All' ? COLORS.white : COLORS.green}
            />
            <Text
              style={[
                localStyles.employeeChipText,
                selectedEmployeeId === 'All' && localStyles.employeeChipTextActive,
              ]}
            >
              All Employees
            </Text>
          </TouchableOpacity>

          {employeesForRanking.map(emp => {
            const active =
              selectedEmployeeId === emp.employeeId ||
              selectedEmployeeId === emp.id ||
              selectedEmployeeId === emp.executiveId;

            return (
              <TouchableOpacity
                key={emp.employeeId || emp.id}
                activeOpacity={0.85}
                style={[
                  localStyles.employeeChip,
                  active && localStyles.employeeChipActive,
                ]}
                onPress={() => setSelectedEmployeeId(emp.employeeId || emp.id)}
              >
                <Text
                  style={[
                    localStyles.employeeChipText,
                    active && localStyles.employeeChipTextActive,
                  ]}
                >
                  {emp.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {employeesForRanking.length === 0 ? (
          <Text style={localStyles.helperText}>
            No marketing executives found yet. Add executives and assign PDF work.
          </Text>
        ) : null}
      </Card>

      <Card>
        <View style={localStyles.calendarHeader}>
          <TouchableOpacity
            activeOpacity={0.85}
            style={localStyles.monthButton}
            onPress={() => changeMonth(-1)}
          >
            <Ionicons name="chevron-back" size={18} color={COLORS.navy} />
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
            <Ionicons name="chevron-forward" size={18} color={COLORS.navy} />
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
              return <View key={`empty-${index}`} style={localStyles.dateCell} />;
            }

            const selected = selectedDateKey === item.key;
            const today = getTodayKey() === item.key;
            const uploadCount = uploadCountByDate[item.key] || 0;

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

                {uploadCount > 0 ? (
                  <View
                    style={[
                      localStyles.uploadDot,
                      selected && localStyles.uploadDotSelected,
                    ]}
                  >
                    <Text
                      style={[
                        localStyles.uploadDotText,
                        selected && localStyles.uploadDotTextSelected,
                      ]}
                    >
                      {uploadCount > 9 ? '9+' : uploadCount}
                    </Text>
                  </View>
                ) : null}
              </TouchableOpacity>
            );
          })}
        </View>
      </Card>

      <Card>
        <View style={localStyles.cardTitleRow}>
          <SectionTitle title={`PDFs on ${formatDateLabel(selectedDateKey)}`} />

          <View style={localStyles.titleRightWrap}>
            <TouchableOpacity
              activeOpacity={0.85}
              style={localStyles.refreshButton}
              onPress={loadData}
              disabled={loading}
            >
              <Ionicons
                name={loading ? 'hourglass-outline' : 'refresh-outline'}
                size={18}
                color={COLORS.green}
              />
            </TouchableOpacity>

            <View style={localStyles.countPill}>
              <Text style={localStyles.countPillText}>
                {selectedDateUploads.length}
              </Text>
            </View>
          </View>
        </View>

        {selectedDateUploads.length === 0 ? (
          <EmptyState
            icon="document-text-outline"
            title="No PDFs on this date"
            text="Employee uploaded PDFs will appear here. Select previous dates to view old daily work PDFs."
          />
        ) : (
          selectedDateUploads.map(item => (
            <TouchableOpacity
              key={`${item.id}-${item.uri}`}
              activeOpacity={0.88}
              style={localStyles.pdfCard}
              onPress={() => handleOpenPdf(item)}
            >
              <View style={localStyles.pdfIconBox}>
                <Ionicons
                  name="document-text"
                  size={26}
                  color={COLORS.green}
                />
              </View>

              <View style={localStyles.pdfInfo}>
                <Text style={localStyles.pdfName} numberOfLines={2}>
                  {item.fileName}
                </Text>

                <Text style={localStyles.pdfMeta} numberOfLines={1}>
                  {item.employeeName} • {formatFileSize(item.fileSize)}
                </Text>

                <Text style={localStyles.pdfDate} numberOfLines={1}>
                  Uploaded: {formatDateTime(item.uploadedAt)}
                </Text>

                <View style={localStyles.pdfFooter}>
                  <View style={localStyles.statusPill}>
                    <Ionicons
                      name="checkmark-circle"
                      size={13}
                      color={COLORS.green}
                    />
                    <Text style={localStyles.statusPillText}>
                      {item.status || 'Uploaded'}
                    </Text>
                  </View>

                  <TouchableOpacity
                    activeOpacity={0.85}
                    style={localStyles.openButton}
                    onPress={() => handleOpenPdf(item)}
                  >
                    <Ionicons
                      name="open-outline"
                      size={15}
                      color={COLORS.white}
                    />
                    <Text style={localStyles.openButtonText}>Open PDF</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableOpacity>
          ))
        )}
      </Card>

      <Card>
        <View style={localStyles.cardTitleRow}>
          <SectionTitle title="Month Performance Ranking" />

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

        {ranking.length === 0 ? (
          <EmptyState
            icon="people-outline"
            title="No employees found"
            text="After employees upload daily work PDFs, performance ranking will appear here."
          />
        ) : (
          ranking.map((emp, index) => {
            const colors = [
              COLORS.green,
              COLORS.purple,
              COLORS.blue,
              COLORS.orange,
            ];

            return (
              <View key={getEmployeeKey(emp, index)} style={localStyles.rankRow}>
                <Text style={localStyles.rankNo}>{index + 1}</Text>

                <Avatar label={emp.avatar || emp.name} size={38} />

                <View style={localStyles.empInfo}>
                  <Text style={localStyles.empName} numberOfLines={1}>
                    {emp.name}
                  </Text>

                  <Text style={localStyles.empMeta} numberOfLines={1}>
                    {emp.completed}/{emp.assigned} completed
                  </Text>
                </View>

                <View style={localStyles.progressWrap}>
                  <ProgressBar
                    value={emp.score}
                    color={colors[index] || COLORS.green}
                  />
                </View>

                <Text style={localStyles.scoreText}>{emp.score}%</Text>
              </View>
            );
          })
        )}
      </Card>

      <Card>
        <SectionTitle title="Month Summary" />

        <View style={localStyles.summaryRow}>
          <View style={localStyles.trophyIcon}>
            <Ionicons name="trophy" size={25} color={COLORS.green} />
          </View>

          <View style={localStyles.summaryInfo}>
            <Text style={localStyles.summaryText}>
              Top performer this month:{' '}
              <Text style={localStyles.summaryHighlight}>
                {topPerformer?.name || 'Not available'}
              </Text>
            </Text>

            <Text style={localStyles.summarySubText}>
              Total work tracked: {totalWorkTracked} • PDF uploads:{' '}
              {monthUploads.length}
            </Text>
          </View>
        </View>
      </Card>
    </ManagerScreen>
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

const localStyles = StyleSheet.create({
  messageBox: {
    borderWidth: 1,
    borderColor: '#BCEBD1',
    backgroundColor: COLORS.softGreen || '#EAF8F0',
    borderRadius: 14,
    padding: 11,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },

  messageText: {
    flex: 1,
    color: COLORS.navy,
    fontWeight: '800',
    fontSize: 12,
    marginLeft: 8,
    lineHeight: 17,
  },

  employeeFilterScroll: {
    paddingTop: 4,
    paddingBottom: 2,
  },

  employeeChip: {
    minHeight: 36,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },

  employeeChipActive: {
    backgroundColor: COLORS.green,
    borderColor: COLORS.green,
  },

  employeeChipText: {
    color: COLORS.navy,
    fontSize: 12,
    fontWeight: '900',
    marginLeft: 5,
  },

  employeeChipTextActive: {
    color: COLORS.white,
  },

  helperText: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 18,
    marginTop: 10,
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
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.white,
  },

  monthCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },

  monthTitle: {
    color: COLORS.navy,
    fontSize: 16,
    fontWeight: '900',
  },

  todayText: {
    color: COLORS.green,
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
    color: COLORS.muted,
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
    backgroundColor: COLORS.green,
  },

  dateCellToday: {
    borderWidth: 1,
    borderColor: COLORS.green,
    backgroundColor: COLORS.softGreen || '#EAF8F0',
  },

  dateText: {
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: '900',
  },

  dateTextSelected: {
    color: COLORS.white,
  },

  uploadDot: {
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 4,
    backgroundColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 3,
  },

  uploadDotSelected: {
    backgroundColor: COLORS.white,
  },

  uploadDotText: {
    color: COLORS.white,
    fontSize: 9,
    fontWeight: '900',
  },

  uploadDotTextSelected: {
    color: COLORS.green,
  },

  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  titleRightWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  refreshButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },

  countPill: {
    minWidth: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.softGreen || '#EAF8F0',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },

  countPillText: {
    color: COLORS.green,
    fontSize: 12,
    fontWeight: '900',
  },

  pdfCard: {
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 18,
    padding: 12,
    flexDirection: 'row',
    marginBottom: 10,
    backgroundColor: COLORS.white,
  },

  pdfIconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: COLORS.softGreen || '#EAF8F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  pdfInfo: {
    flex: 1,
  },

  pdfName: {
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: '900',
    lineHeight: 18,
  },

  pdfMeta: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '800',
    marginTop: 4,
  },

  pdfDate: {
    color: COLORS.green,
    fontSize: 11,
    fontWeight: '900',
    marginTop: 3,
  },

  pdfFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },

  statusPill: {
    minHeight: 28,
    borderRadius: 14,
    backgroundColor: COLORS.softGreen || '#EAF8F0',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
  },

  statusPillText: {
    color: COLORS.green,
    fontSize: 11,
    fontWeight: '900',
    marginLeft: 4,
  },

  openButton: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: COLORS.green,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  openButtonText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '900',
    marginLeft: 5,
  },

  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },

  rankNo: {
    color: COLORS.navy,
    fontWeight: '900',
    width: 20,
  },

  empInfo: {
    width: 95,
    marginLeft: 8,
  },

  empName: {
    color: COLORS.navy,
    fontWeight: '900',
    fontSize: 13,
  },

  empMeta: {
    color: COLORS.muted,
    fontWeight: '700',
    fontSize: 10,
    marginTop: 2,
  },

  progressWrap: {
    flex: 1,
  },

  scoreText: {
    color: COLORS.navy,
    fontWeight: '900',
    width: 48,
    textAlign: 'right',
  },

  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  trophyIcon: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: COLORS.softGreen || '#EAF8F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },

  summaryInfo: {
    flex: 1,
  },

  summaryText: {
    color: COLORS.muted,
    fontWeight: '700',
    fontSize: 14,
    lineHeight: 20,
  },

  summaryHighlight: {
    color: COLORS.green,
    fontWeight: '900',
  },

  summarySubText: {
    color: COLORS.navy,
    fontWeight: '800',
    fontSize: 12,
    marginTop: 4,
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