

import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Linking,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '../../../utils/appStorage';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

import {
  ManagerScreen,
  Card,
  Avatar,
  ProgressBar,
  SectionTitle,
  COLORS,
} from './SMCommon';

const STORAGE_KEYS = {
  EXECUTIVES: 'MM_EXECUTIVES',
  PDF_WORK: 'SM_PDF_WORK_ASSIGNMENTS',
  DAILY_UPLOADS: 'MM_DAILY_EMPLOYEE_PDF_UPLOADS',
};

const EMPLOYEE_UPLOAD_KEYS = [
  'MM_DAILY_EMPLOYEE_PDF_UPLOADS',
  'MM_EXECUTIVE_DAILY_WORK_UPLOADS',
  'ME_DAILY_EMPLOYEE_PDF_UPLOADS',
  'ME_DAILY_WORK_PDF_UPLOADS',
  'EMPLOYEE_DAILY_WORK_PDFS',
  'EMPLOYEE_DAILY_PDF_UPLOADS',
  'DAILY_EMPLOYEE_PDF_UPLOADS',
  'MARKETING_EXECUTIVE_DAILY_UPLOADS',
];

const FALLBACK_EMPLOYEE = {
  id: '',
  employeeId: '',
  name: 'Employee',
  avatar: 'E',
  role: 'Sales Executive',
  status: 'Active',
};

function pad(value) {
  return String(value).padStart(2, '0');
}

function makeDateKey(dateValue = new Date()) {
  const date = dateValue instanceof Date ? dateValue : new Date(dateValue);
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

  return new Date(year, month - 1, day);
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
  if (!date) return String(dateKey || '');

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
  return new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0, 23, 59, 59, 999);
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

function getEmployeeKey(emp) {
  return (
    emp?.employeeId ||
    emp?.executiveId ||
    emp?.staffId ||
    emp?.id ||
    ''
  );
}

function normalizeExecutive(item, index) {
  const id =
    item?.employeeId ||
    item?.id ||
    item?.executiveId ||
    item?.staffId ||
    `MRK-${2045 + index}`;

  const name =
    item?.name ||
    item?.employeeName ||
    item?.fullName ||
    item?.executiveName ||
    'Unnamed Executive';

  return {
    id,
    employeeId: id,
    name,
    avatar: String(name).charAt(0).toUpperCase(),
    role: item?.role || item?.designation || 'Sales Executive',
    status: item?.status || 'Active',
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
    item?.name ||
    item?.pdfName ||
    item?.documentName ||
    item?.title ||
    uriName ||
    'daily-work.pdf'
  );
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
  ].filter(Array.isArray);

  if (possibleArrays.length === 0) return [];

  return possibleArrays.sort((a, b) => b.length - a.length)[0];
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
  const status = String(item?.status || '').toLowerCase();
  const key = String(sourceKey || '').toLowerCase();

  const isPdf =
    fileName.toLowerCase().endsWith('.pdf') ||
    mimeType.includes('pdf') ||
    String(uri).toLowerCase().includes('.pdf');

  const isDailyUploadSource =
    key.includes('daily') ||
    key.includes('upload') ||
    key.includes('employee_daily') ||
    key.includes('daily_work');

  const isEmployeeSubmission =
    status.includes('uploaded') ||
    status.includes('submitted') ||
    status.includes('completed') ||
    Boolean(item?.uploadedAt) ||
    Boolean(item?.submittedAt);

  return Boolean(uri) && isPdf && (isDailyUploadSource || isEmployeeSubmission);
}

function normalizeUploadItem(item, index, sourceKey) {
  const uri = getUploadUri(item);
  const fileName = getUploadFileName(item);

  const uploadedAt =
    item?.uploadedAt ||
    item?.submittedAt ||
    item?.createdAt ||
    item?.updatedAt ||
    item?.time ||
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

  const employeeId =
    item?.employeeId ||
    item?.executiveId ||
    item?.staffId ||
    item?.uploadedById ||
    item?.userId ||
    item?.assignedTo ||
    '';

  const employeeName =
    item?.employeeName ||
    item?.executiveName ||
    item?.uploadedBy ||
    item?.uploadedByName ||
    item?.name ||
    item?.userName ||
    'Employee';

  return {
    id:
      item?.id ||
      item?.uploadId ||
      item?.fileId ||
      `${sourceKey}-${employeeId}-${dateKey}-${index}-${fileName}`,
    employeeId,
    executiveId: employeeId,
    employeeName,
    employeeRole: item?.employeeRole || item?.role || item?.designation || 'Sales Executive',
    dateKey,
    fileName,
    fileSize: item?.fileSize || item?.size || 0,
    mimeType: item?.mimeType || item?.type || 'application/pdf',
    uri,
    originalUri: item?.originalUri || item?.originalFileUri || '',
    uploadedAt,
    status: item?.status || 'Uploaded',
    sourceKey,
  };
}

function normalizeAssignment(item, index) {
  const dateKey = normalizeDateKey(
    item?.reviewedAt ||
      item?.submittedAt ||
      item?.uploadedAt ||
      item?.completedAt ||
      item?.createdAt ||
      item?.dueDate ||
      item?.date ||
      new Date().toISOString()
  );

  const employeeId =
    item?.executiveId ||
    item?.employeeId ||
    item?.staffId ||
    item?.assignedTo ||
    `EMP-${index + 1}`;

  const employeeName =
    item?.executiveName ||
    item?.employeeName ||
    item?.assignedToName ||
    item?.name ||
    'Employee';

  return {
    id: item?.id || `ASSIGN-${index}`,
    employeeId,
    executiveId: employeeId,
    employeeName,
    dateKey,
    status: item?.status || 'Assigned',
    createdAt: item?.createdAt,
    submittedAt: item?.submittedAt,
    uploadedAt: item?.uploadedAt,
    reviewedAt: item?.reviewedAt,
    source: 'assignment',
  };
}

async function readJson(key, fallback = []) {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return fallback;

    const parsed = JSON.parse(raw);
    const array = extractArrayPayload(parsed);

    return Array.isArray(array) ? array : fallback;
  } catch (error) {
    return fallback;
  }
}

async function readEmployeeDailyUploads() {
  try {
    const allKeys = await AsyncStorage.getAllKeys();

    const dynamicKeys = allKeys.filter(key => {
      const value = String(key || '').toLowerCase();

      return (
        (value.includes('daily') || value.includes('upload')) &&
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
        // Ignore corrupted local storage entries.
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

  executives.forEach(emp => {
    const id = getEmployeeKey(emp);

    map.set(id, {
      ...emp,
      id,
      employeeId: id,
      avatar: emp.avatar || String(emp.name || 'E').charAt(0).toUpperCase(),
    });
  });

  uploads.forEach(upload => {
    const id = upload.employeeId || upload.executiveId || '';

    if (!map.has(id)) {
      map.set(id, {
        id,
        employeeId: id,
        name: upload.employeeName || 'Employee',
        avatar: String(upload.employeeName || 'E').charAt(0).toUpperCase(),
        role: upload.employeeRole || 'Sales Executive',
        status: 'Active',
      });
    }
  });

  const list = Array.from(map.values()).filter(
    item => String(item.status || '').toLowerCase() !== 'inactive'
  );

  return list.length > 0 ? list : [FALLBACK_EMPLOYEE];
}

export default function SMExecutivePerformanceScreen({ navigation, route }) {
  const [executives, setExecutives] = React.useState([]);
  const [assignments, setAssignments] = React.useState([]);
  const [dailyUploads, setDailyUploads] = React.useState([]);
  const [selectedDateKey, setSelectedDateKey] = React.useState(getTodayKey());
  const [visibleMonth, setVisibleMonth] = React.useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    const unsubscribe = navigation?.addListener?.('focus', loadData);
    loadData();

    return unsubscribe;
  }, [navigation]);

  async function loadData() {
    try {
      setLoading(true);

      const storedExecutives = await readJson(STORAGE_KEYS.EXECUTIVES, []);
      const storedAssignments = await readJson(STORAGE_KEYS.PDF_WORK, []);
      const storedDailyUploads = await readEmployeeDailyUploads();

      const normalizedExecutives = storedExecutives
        .map(normalizeExecutive)
        .filter(item => String(item.status || '').toLowerCase() !== 'inactive');

      setExecutives(normalizedExecutives);
      setAssignments(storedAssignments.map(normalizeAssignment));
      setDailyUploads(storedDailyUploads);
    } catch (error) {
      Alert.alert('Unable to load PDFs', 'Please try again.');
    } finally {
      setLoading(false);
    }
  }

  const routeEmployee =
    route?.params?.employee ||
    route?.params?.executive ||
    route?.params?.selectedEmployee ||
    route?.params?.selectedExecutive ||
    null;

  const selectedExecutiveId =
    route?.params?.executiveId ||
    route?.params?.employeeId ||
    routeEmployee?.employeeId ||
    routeEmployee?.executiveId ||
    routeEmployee?.id ||
    'All';

  const selectedExecutiveName =
    routeEmployee?.name ||
    routeEmployee?.employeeName ||
    routeEmployee?.executiveName ||
    '';

  const routeBackendAssignments = Array.isArray(route?.params?.backendAssignments)
    ? route.params.backendAssignments.map(normalizeAssignment)
    : [];

  const routeBackendUploads = Array.isArray(route?.params?.backendSubmissions)
    ? route.params.backendSubmissions.map((item, index) => normalizeUploadItem(item, index, 'BACKEND_SELECTED_SUBMISSIONS'))
    : [];

  const baseAssignments = [...assignments, ...routeBackendAssignments];
  const baseDailyUploads = [...dailyUploads, ...routeBackendUploads];

  function matchesSelectedExecutive(item) {
    if (!selectedExecutiveId || selectedExecutiveId === 'All') return true;

    return (
      item.employeeId === selectedExecutiveId ||
      item.executiveId === selectedExecutiveId ||
      item.staffId === selectedExecutiveId ||
      String(item.executiveUserId || '') === String(selectedExecutiveId) ||
      (!!selectedExecutiveName && item.employeeName === selectedExecutiveName)
    );
  }

  const scopedDailyUploads = baseDailyUploads.filter(matchesSelectedExecutive);
  const scopedAssignments = baseAssignments.filter(matchesSelectedExecutive);
  const scopedExecutives =
    !selectedExecutiveId || selectedExecutiveId === 'All'
      ? executives
      : executives.filter(emp => {
          const id = getEmployeeKey(emp);
          return (
            id === selectedExecutiveId ||
            emp.employeeId === selectedExecutiveId ||
            emp.executiveId === selectedExecutiveId ||
            String(emp.id || '') === String(selectedExecutiveId) ||
            (!!selectedExecutiveName && emp.name === selectedExecutiveName)
          );
        });

  const selectedDateUploads = scopedDailyUploads
    .filter(item => item.dateKey === selectedDateKey)
    .sort((a, b) => {
      const first = safeDate(a.uploadedAt)?.getTime() || 0;
      const second = safeDate(b.uploadedAt)?.getTime() || 0;

      return second - first;
    });

  const monthUploads = scopedDailyUploads.filter(item =>
    isDateInMonth(item.dateKey, visibleMonth)
  );

  const monthAssignments = scopedAssignments.filter(item =>
    isDateInMonth(item.dateKey, visibleMonth)
  );

  const employeesForRanking = getEmployeesFromExecutivesAndUploads(
    scopedExecutives.length > 0 ? scopedExecutives : executives,
    scopedDailyUploads
  );

  const ranking = employeesForRanking
    .map(emp => {
      const empId = getEmployeeKey(emp);

      const empUploads = monthUploads.filter(
        item =>
          item.employeeId === empId ||
          item.executiveId === empId ||
          item.employeeName === emp.name
      );

      const empAssignments = monthAssignments.filter(
        item =>
          item.employeeId === empId ||
          item.executiveId === empId ||
          item.employeeName === emp.name
      );

      const uploadedCount = empUploads.length;
      const assignedCount = empAssignments.length;

      const totalTracked =
        assignedCount > 0 ? Math.max(assignedCount, uploadedCount) : uploadedCount;

      const completedCount = empAssignments.filter(item =>
        isCompletedStatus(item.status)
      ).length;

      const pendingCount = empAssignments.filter(item =>
        isPendingStatus(item.status)
      ).length;

      const finalCompleted = Math.max(completedCount, uploadedCount);

      const score =
        totalTracked === 0
          ? 0
          : Math.min(
              100,
              Math.round((finalCompleted / totalTracked) * 100)
            );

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

  const topPerformer = ranking.find(item => item.score > 0);
  const totalWorkTracked = monthAssignments.length + monthUploads.length;

  const uploadCountByDate = scopedDailyUploads.reduce((acc, item) => {
    if (!item.dateKey) return acc;

    acc[item.dateKey] = (acc[item.dateKey] || 0) + 1;
    return acc;
  }, {});

  const calendarDays = buildCalendarDays(visibleMonth);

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
    try {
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
        Alert.alert('PDF missing', 'This PDF file path is not available.');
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
          const fallbackUri = possibleUris.find(value => value !== uri);

          if (fallbackUri) {
            uri = fallbackUri;
          } else {
            Alert.alert(
              'PDF not found',
              'This PDF was uploaded earlier, but the local file is not available on this device.'
            );
            return;
          }
        }
      }

      const shared = await openWithSharing(uri);
      if (shared) return;

      const supported = await Linking.canOpenURL(uri);

      if (supported) {
        await Linking.openURL(uri);
      } else {
        Alert.alert(
          'Cannot open PDF',
          'No supported PDF viewer found on this device.'
        );
      }
    } catch (error) {
      Alert.alert('Open failed', 'Unable to open this PDF. Please try again.');
    }
  }

  return (
    <ManagerScreen
      navigation={navigation}
      title={selectedExecutiveId === 'All' ? 'Executive Performance' : 'Selected Executive Performance'}
      subtitle={selectedExecutiveId === 'All' ? 'Employee daily PDF uploads and date-wise work reports.' : 'Only the selected executive performance and PDFs are shown.'}
      active="Reports"
    >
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

                {uploadCount > 0 && (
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
                      {uploadCount}
                    </Text>
                  </View>
                )}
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
                name="refresh-outline"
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
              key={item.id}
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
            <Ionicons name="refresh-outline" size={20} color={COLORS.green} />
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
              <View key={getEmployeeKey(emp)} style={localStyles.rankRow}>
                <Text style={localStyles.rankNo}>{index + 1}</Text>

                <Avatar label={emp.avatar} size={38} />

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