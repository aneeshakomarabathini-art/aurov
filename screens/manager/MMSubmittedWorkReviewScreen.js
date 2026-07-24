

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Linking,
  Platform,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '../../utils/appStorage';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { listManagerMarketingSubmissions, reviewMarketingSubmission } from '../../api/marketingWorkApi';
import { openAuthenticatedPdf } from '../../utils/openAuthenticatedPdf';

import {
  ManagerScreen,
  Card,
  Avatar,
  SectionTitle,
  COLORS,
} from './MMCommon';

const STORAGE_KEYS = {
  EXECUTIVES: 'MM_EXECUTIVES',
  PDF_WORK: 'MM_PDF_WORK_ASSIGNMENTS',
  DAILY_UPLOADS: 'MM_DAILY_EMPLOYEE_PDF_UPLOADS',
  REVIEWS: 'MM_SUBMITTED_WORK_REVIEWS',
};

// Only MM-specific and ME-specific keys — never cross-role keys.
// Backend is the primary source and is already isolated by managerId.
const EMPLOYEE_UPLOAD_KEYS = [
  'MM_DAILY_EMPLOYEE_PDF_UPLOADS',
  'MM_EXECUTIVE_DAILY_WORK_UPLOADS',
  'ME_SUBMITTED_COMPLETED_WORKS',
  'ME_DAILY_EMPLOYEE_PDF_UPLOADS',
  'ME_DAILY_WORK_PDF_UPLOADS',
];

const FILTERS = ['All', 'Pending', 'Reviewed', 'Approved', 'Changes'];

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

function formatDateTime(value) {
  const date = safeDate(value);
  if (!date) return '-';

  return `${formatDateLabel(makeDateKey(date))} • ${formatTime(date)}`;
}

function formatFileSize(size) {
  const value = Number(size || 0);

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
    parsed.assignments,
    parsed.submissions,
  ].filter(Array.isArray);

  if (possibleArrays.length === 0) return [];

  return possibleArrays.sort((a, b) => b.length - a.length)[0];
}

function getReviewKey(item) {
  return [
    item?.sourceKey || 'SOURCE',
    item?.id || 'NO_ID',
    item?.employeeId || item?.executiveId || 'EMP',
    item?.dateKey || 'DATE',
    item?.uri || item?.fileName || 'PDF',
  ].join('|');
}

function getBaseReviewStatus(status) {
  const value = String(status || '').toLowerCase();

  if (value.includes('approved')) return 'Approved';
  if (value.includes('changes')) return 'Changes Requested';
  if (value.includes('reviewed')) return 'Reviewed';

  return 'Pending Review';
}

function isPendingReview(status) {
  const value = String(status || '').toLowerCase();
  return (
    value.includes('pending') ||
    value.includes('uploaded') ||
    value.includes('submitted') ||
    value.includes('review')
  );
}

function isReviewed(status) {
  const value = String(status || '').toLowerCase();

  return (
    value.includes('approved') ||
    value.includes('changes') ||
    value === 'reviewed'
  );
}

function applyFilter(item, filter) {
  const status = String(item.reviewStatus || '').toLowerCase();

  if (filter === 'All') return true;
  if (filter === 'Pending') return isPendingReview(status) && !isReviewed(status);
  if (filter === 'Reviewed') return isReviewed(status);
  if (filter === 'Approved') return status.includes('approved');
  if (filter === 'Changes') return status.includes('changes');

  return true;
}

function statusStyle(status) {
  const value = String(status || '').toLowerCase();

  if (value.includes('approved')) {
    return {
      bg: COLORS.softGreen || '#EAF8F0',
      color: COLORS.green,
      icon: 'checkmark-circle',
    };
  }

  if (value.includes('changes')) {
    return {
      bg: COLORS.softRed || '#FDECEC',
      color: COLORS.red || '#D92D20',
      icon: 'chatbubble-ellipses',
    };
  }

  if (value.includes('reviewed')) {
    return {
      bg: COLORS.softBlue || '#EAF4FF',
      color: COLORS.blue || '#0C65A8',
      icon: 'eye',
    };
  }

  return {
    bg: COLORS.softOrange || '#FFF4E5',
    color: COLORS.orange || '#F57C00',
    icon: 'time',
  };
}

function looksLikePdfSubmission(item, sourceKey) {
  const uri = getUploadUri(item);
  const fileName = getUploadFileName(item);
  const mimeType = String(item?.mimeType || item?.type || '').toLowerCase();
  const key = String(sourceKey || '').toLowerCase();
  const status = String(item?.status || '').toLowerCase();

  const isPdf =
    fileName.toLowerCase().endsWith('.pdf') ||
    mimeType.includes('pdf') ||
    String(uri).toLowerCase().includes('.pdf');

  const isUploadKey =
    key.includes('daily') ||
    key.includes('upload') ||
    key.includes('work') ||
    key.includes('pdf');

  const isSubmission =
    Boolean(item?.uploadedAt) ||
    Boolean(item?.submittedAt) ||
    status.includes('uploaded') ||
    status.includes('submitted') ||
    status.includes('completed') ||
    Boolean(item?.submittedFile);

  return isPdf && isSubmission && (isUploadKey || Boolean(uri));
}

function normalizeUploadSubmission(item, index, sourceKey) {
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

  const normalized = {
    id:
      item?.id ||
      item?.submissionId ||
      item?.uploadId ||
      item?.fileId ||
      `${sourceKey}-${employeeId}-${dateKey}-${index}-${fileName}`,
    submissionId: item?.submissionId || item?.id || item?.uploadId || '',
    assignmentId: item?.assignmentId || item?.taskId || '',
    employeeId,
    executiveId: employeeId,
    employeeName,
    employeeRole:
      item?.employeeRole ||
      item?.role ||
      item?.designation ||
      'Marketing Executive',
    title:
      item?.title ||
      item?.workTitle ||
      item?.taskTitle ||
      item?.description ||
      'Daily Work PDF',
    dateKey,
    fileName,
    fileSize: item?.fileSize || item?.size || 0,
    mimeType: item?.mimeType || item?.type || 'application/pdf',
    uri,
    originalUri: item?.originalUri || item?.originalFileUri || '',
    uploadedAt,
    reviewStatus: getBaseReviewStatus(item?.reviewStatus || item?.managerStatus || item?.status),
    reviewedAt: item?.reviewedAt || '',
    sourceKey,
  };

  normalized.reviewKey = getReviewKey(normalized);
  return normalized;
}

function normalizeAssignmentSubmission(item, index) {
  const uri = getUploadUri(item);
  const fileName = getUploadFileName(item);

  const submittedAt =
    item?.submittedAt ||
    item?.uploadedAt ||
    item?.completedAt ||
    item?.createdAt ||
    new Date().toISOString();

  const dateKey = normalizeDateKey(
    item?.dateKey ||
      item?.workDate ||
      item?.submittedDate ||
      item?.uploadDate ||
      item?.date ||
      submittedAt
  );

  const employeeId =
    item?.executiveId ||
    item?.employeeId ||
    item?.staffId ||
    item?.assignedTo ||
    `EMP-${index + 1}`;

  const employeeName =
    item?.executive ||
    item?.executiveName ||
    item?.employeeName ||
    item?.assignedToName ||
    item?.name ||
    'Employee';

  const normalized = {
    id: item?.id || `ASSIGN-SUBMISSION-${index}`,
    submissionId: item?.submissionId || item?.id || item?.uploadId || '',
    assignmentId: item?.assignmentId || item?.taskId || '',
    employeeId,
    executiveId: employeeId,
    employeeName,
    employeeRole:
      item?.employeeRole ||
      item?.role ||
      item?.designation ||
      'Marketing Executive',
    title: item?.title || item?.taskTitle || 'Submitted Work',
    dateKey,
    fileName,
    fileSize: item?.fileSize || item?.size || item?.sizeText || 0,
    mimeType: item?.mimeType || 'application/pdf',
    uri,
    originalUri: item?.originalUri || '',
    uploadedAt: submittedAt,
    reviewStatus: getBaseReviewStatus(item?.reviewStatus || item?.managerStatus || item?.status),
    reviewedAt: item?.reviewedAt || '',
    sourceKey: STORAGE_KEYS.PDF_WORK,
  };

  normalized.reviewKey = getReviewKey(normalized);
  return normalized;
}

async function readJsonArray(key, fallback = []) {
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

async function readReviewMap() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.REVIEWS);
    if (!raw) return {};

    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed
      : {};
  } catch (error) {
    return {};
  }
}

async function readEmployeeSubmissions() {
  try {
    // Use only role-specific keys — no global scan to avoid cross-role leakage.
    const entries = await AsyncStorage.multiGet(EMPLOYEE_UPLOAD_KEYS);
    const merged = [];

    entries.forEach(([key, raw]) => {
      if (!raw) return;

      try {
        const parsed = JSON.parse(raw);
        const array = extractArrayPayload(parsed);

        array.forEach((item, index) => {
          if (looksLikePdfSubmission(item, key)) {
            merged.push(normalizeUploadSubmission(item, index, key));
          }
        });
      } catch (error) {
        // Ignore wrong local-storage data.
      }
    });

    const assignmentRows = await readJsonArray(STORAGE_KEYS.PDF_WORK, []);
    assignmentRows.forEach((item, index) => {
      if (looksLikePdfSubmission(item, STORAGE_KEYS.PDF_WORK)) {
        merged.push(normalizeAssignmentSubmission(item, index));
      }
    });

    const uniqueMap = new Map();

    merged.forEach(item => {
      const key = item.reviewKey;

      if (!uniqueMap.has(key)) {
        uniqueMap.set(key, item);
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

export default function MMSubmittedWorkReviewScreen({ navigation }) {
  const [activeFilter, setActiveFilter] = useState('All');
  const [selectedDateKey, setSelectedDateKey] = useState(getTodayKey());
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [submissions, setSubmissions] = useState([]);
  const [reviewMap, setReviewMap] = useState({});
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  React.useEffect(() => {
    const list = getFilteredSubmissions();

    setSelected(current => {
      if (current && list.some(item => item.reviewKey === current.reviewKey)) {
        return list.find(item => item.reviewKey === current.reviewKey);
      }

      return list[0] || null;
    });
  }, [submissions, reviewMap, selectedDateKey, activeFilter]);

  async function loadData() {
    try {
      setLoading(true);

      const [storedSubmissions, storedReviews, backendResult] = await Promise.all([
        readEmployeeSubmissions(),
        readReviewMap(),
        listManagerMarketingSubmissions(),
      ]);

      const backendSubmissions = backendResult.ok && Array.isArray(backendResult.data)
        ? backendResult.data.map((item, index) => normalizeUploadSubmission(item, index, 'BACKEND_MARKETING_SUBMISSIONS'))
        : [];

      const uniqueMap = new Map();
      [...backendSubmissions, ...storedSubmissions].forEach(item => {
        const key = item.reviewKey || item.submissionId || item.id;
        if (key && !uniqueMap.has(key)) uniqueMap.set(key, item);
      });

      setSubmissions(Array.from(uniqueMap.values()));
      setReviewMap(storedReviews);
    } catch (error) {
      Alert.alert('Unable to load work', 'Please try again.');
    } finally {
      setLoading(false);
    }
  }

  function getReviewedSubmissions() {
    return submissions.map(item => {
      const review = reviewMap[item.reviewKey];

      if (!review) return item;

      return {
        ...item,
        reviewStatus: review.status || item.reviewStatus,
        reviewedAt: review.reviewedAt || item.reviewedAt,
      };
    });
  }

  const reviewedSubmissions = getReviewedSubmissions();

  const selectedDateSubmissions = reviewedSubmissions.filter(
    item => item.dateKey === selectedDateKey
  );

  function getFilteredSubmissions() {
    return selectedDateSubmissions.filter(item =>
      applyFilter(item, activeFilter)
    );
  }

  const filteredSubmissions = getFilteredSubmissions();

  const calendarDays = buildCalendarDays(visibleMonth);

  const uploadCountByDate = reviewedSubmissions.reduce((acc, item) => {
    if (!item.dateKey) return acc;

    acc[item.dateKey] = (acc[item.dateKey] || 0) + 1;
    return acc;
  }, {});

  function getFilterCount(filter) {
    return selectedDateSubmissions.filter(item => applyFilter(item, filter)).length;
  }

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
        Alert.alert(
          'PDF missing',
          'This submitted work has no PDF file path. Ask employee to upload again.'
        );
        return;
      }

      const uri = possibleUris[0];

      // Backend returns relative paths like /api/sales-work/submissions/.../pdf
      // or full https:// URLs — use openAuthenticatedPdf for both cases
      const isBackendUri = uri.startsWith('/api/') || /^https?:\/\//i.test(uri);
      if (isBackendUri) {
        await openAuthenticatedPdf(item);
        return;
      }

      // Local file:// path
      if (String(uri).startsWith('file://')) {
        const fileInfo = await FileSystem.getInfoAsync(uri);

        if (!fileInfo.exists) {
          Alert.alert(
            'PDF not found',
            'This PDF was submitted earlier, but the local file is not available on this device.'
          );
          return;
        }
      }

      const canShare = await Sharing.isAvailableAsync();

      if (canShare) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: 'Open Submitted Work PDF',
          UTI: 'com.adobe.pdf',
        });
        return;
      }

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

  async function updateReviewStatus(item, nextStatus) {
    if (!item) return;

    try {
      const key = item.reviewKey;
      const now = new Date().toISOString();

      const submissionId = item.submissionId || item.id;
      if (submissionId) {
        const apiResult = await reviewMarketingSubmission(submissionId, {
          status: nextStatus,
          note: nextStatus,
        });
        if (!apiResult.ok) {
          Alert.alert('Review failed', apiResult.message || 'Unable to update review in backend.');
          return;
        }
      }

      const updatedReviewMap = {
        ...reviewMap,
        [key]: {
          status: nextStatus,
          reviewedAt: now,
          employeeId: item.employeeId,
          employeeName: item.employeeName,
          fileName: item.fileName,
          dateKey: item.dateKey,
        },
      };

      await AsyncStorage.setItem(
        STORAGE_KEYS.REVIEWS,
        JSON.stringify(updatedReviewMap)
      );

      setReviewMap(updatedReviewMap);

      setSelected(current =>
        current?.reviewKey === key
          ? {
              ...current,
              reviewStatus: nextStatus,
              reviewedAt: now,
            }
          : current
      );
    } catch (error) {
      Alert.alert('Review failed', 'Unable to update this work status.');
    }
  }

  return (
    <ManagerScreen
      navigation={navigation}
      title="Submitted Work Review"
      subtitle="Open employee submitted PDFs and verify completed work."
      active="Work"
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

            const selectedDay = selectedDateKey === item.key;
            const today = getTodayKey() === item.key;
            const count = uploadCountByDate[item.key] || 0;

            return (
              <TouchableOpacity
                key={item.key}
                activeOpacity={0.85}
                style={[
                  localStyles.dateCell,
                  selectedDay && localStyles.dateCellSelected,
                  today && !selectedDay && localStyles.dateCellToday,
                ]}
                onPress={() => setSelectedDateKey(item.key)}
              >
                <Text
                  style={[
                    localStyles.dateText,
                    selectedDay && localStyles.dateTextSelected,
                  ]}
                >
                  {item.day}
                </Text>

                {count > 0 && (
                  <View
                    style={[
                      localStyles.dateCountDot,
                      selectedDay && localStyles.dateCountDotSelected,
                    ]}
                  >
                    <Text
                      style={[
                        localStyles.dateCountText,
                        selectedDay && localStyles.dateCountTextSelected,
                      ]}
                    >
                      {count}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </Card>

      <View style={localStyles.filterRow}>
        {FILTERS.map(filter => {
          const active = activeFilter === filter;
          const count = getFilterCount(filter);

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
                {filter} ({count})
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Card>
        <View style={localStyles.cardTitleRow}>
          <SectionTitle title={`Work on ${formatDateLabel(selectedDateKey)}`} />

          <TouchableOpacity
            activeOpacity={0.85}
            style={localStyles.refreshButton}
            onPress={loadData}
            disabled={loading}
          >
            <Ionicons name="refresh-outline" size={20} color={COLORS.green} />
          </TouchableOpacity>
        </View>

        {filteredSubmissions.length === 0 ? (
          <EmptyState
            icon="document-text-outline"
            title="No submitted work"
            text="Employee submitted PDF work will appear here date-wise. Click past dates also to view old work."
          />
        ) : (
          filteredSubmissions.map(item => {
            const active = selected?.reviewKey === item.reviewKey;

            return (
              <TouchableOpacity
                key={item.reviewKey}
                activeOpacity={0.88}
                onPress={() => setSelected(item)}
                style={[
                  localStyles.submissionCard,
                  active && localStyles.submissionCardActive,
                ]}
              >
                <Avatar
                  label={String(item.employeeName || 'E').charAt(0).toUpperCase()}
                  size={38}
                />

                <View style={localStyles.submissionInfo}>
                  <Text style={localStyles.employeeName} numberOfLines={1}>
                    {item.employeeName}
                  </Text>

                  <Text style={localStyles.workTitle} numberOfLines={1}>
                    {item.title}
                  </Text>

                  <Text style={localStyles.workMeta} numberOfLines={1}>
                    {item.fileName} • {formatFileSize(item.fileSize)}
                  </Text>

                  <Text style={localStyles.workDate} numberOfLines={1}>
                    Submitted: {formatDateTime(item.uploadedAt)}
                  </Text>
                </View>

                <StatusPill status={item.reviewStatus} />
              </TouchableOpacity>
            );
          })
        )}
      </Card>

      <Card>
        <SectionTitle title="Selected Submission" />

        {!selected ? (
          <EmptyState
            icon="reader-outline"
            title="No work selected"
            text="Select a submitted PDF from the list to open, approve, or request changes."
          />
        ) : (
          <>
            <View style={localStyles.selectedWrap}>
              <TouchableOpacity
                activeOpacity={0.9}
                style={localStyles.pdfPreview}
                onPress={() => handleOpenPdf(selected)}
              >
                <Ionicons
                  name="document-text"
                  size={46}
                  color={COLORS.blue || '#0C65A8'}
                />
                <Text style={localStyles.pdfPreviewText}>PDF</Text>
              </TouchableOpacity>

              <View style={localStyles.selectedInfo}>
                <Text style={localStyles.selectedFileName} numberOfLines={2}>
                  {selected.fileName}
                </Text>

                <InfoLine
                  icon="person-outline"
                  label="Submitted by"
                  value={selected.employeeName}
                />

                <InfoLine
                  icon="calendar-outline"
                  label="Work Date"
                  value={formatDateLabel(selected.dateKey)}
                />

                <InfoLine
                  icon="time-outline"
                  label="Submitted"
                  value={formatDateTime(selected.uploadedAt)}
                />

                <InfoLine
                  icon="shield-checkmark-outline"
                  label="Status"
                  value={selected.reviewStatus}
                />

                {selected.reviewedAt ? (
                  <InfoLine
                    icon="checkmark-done-outline"
                    label="Reviewed"
                    value={formatDateTime(selected.reviewedAt)}
                  />
                ) : null}
              </View>
            </View>
          </>
        )}
      </Card>

      {selected ? (
        <View style={localStyles.actionRow}>
          <TouchableOpacity
            activeOpacity={0.88}
            style={[localStyles.actionButton, localStyles.openAction]}
            onPress={() => handleOpenPdf(selected)}
          >
            <Ionicons
              name="document-text-outline"
              size={18}
              color={COLORS.blue || '#0C65A8'}
            />
            <Text style={[localStyles.actionText, { color: COLORS.blue || '#0C65A8' }]}>
              Open PDF
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.88}
            style={[localStyles.actionButton, localStyles.approveAction]}
            onPress={() => updateReviewStatus(selected, 'Approved')}
          >
            <Ionicons
              name="checkmark-circle-outline"
              size={18}
              color={COLORS.green}
            />
            <Text style={[localStyles.actionText, { color: COLORS.green }]}>
              Approve
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.88}
            style={[localStyles.actionButton, localStyles.changesAction]}
            onPress={() => updateReviewStatus(selected, 'Changes Requested')}
          >
            <Ionicons
              name="chatbubble-ellipses-outline"
              size={18}
              color={COLORS.red || '#D92D20'}
            />
            <Text style={[localStyles.actionText, { color: COLORS.red || '#D92D20' }]}>
              Changes
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </ManagerScreen>
  );
}

function StatusPill({ status }) {
  const color = statusStyle(status);

  return (
    <View style={[localStyles.statusPill, { backgroundColor: color.bg }]}>
      <Ionicons name={color.icon} size={13} color={color.color} />
      <Text style={[localStyles.statusText, { color: color.color }]}>
        {status}
      </Text>
    </View>
  );
}

function InfoLine({ icon, label, value }) {
  return (
    <View style={localStyles.infoLine}>
      <Ionicons name={icon} size={16} color={COLORS.muted} />

      <Text style={localStyles.infoLabel}>{label}</Text>

      <Text style={localStyles.infoValue} numberOfLines={2}>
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

  dateCountDot: {
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 4,
    backgroundColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 3,
  },

  dateCountDotSelected: {
    backgroundColor: COLORS.white,
  },

  dateCountText: {
    color: COLORS.white,
    fontSize: 9,
    fontWeight: '900',
  },

  dateCountTextSelected: {
    color: COLORS.green,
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

  submissionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
    marginBottom: 10,
    backgroundColor: COLORS.white,
  },

  submissionCardActive: {
    borderWidth: 1.5,
    borderColor: COLORS.blue || '#0C65A8',
    backgroundColor: COLORS.softBlue || '#EAF4FF',
  },

  submissionInfo: {
    flex: 1,
    marginLeft: 10,
    paddingRight: 8,
  },

  employeeName: {
    color: COLORS.navy,
    fontWeight: '900',
    fontSize: 13,
  },

  workTitle: {
    color: COLORS.text,
    fontWeight: '800',
    fontSize: 12,
    marginTop: 2,
  },

  workMeta: {
    color: COLORS.muted,
    fontWeight: '700',
    fontSize: 11,
    marginTop: 3,
  },

  workDate: {
    color: COLORS.green,
    fontWeight: '800',
    fontSize: 10,
    marginTop: 3,
  },

  statusPill: {
    minHeight: 28,
    borderRadius: 14,
    paddingHorizontal: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    maxWidth: 104,
  },

  statusText: {
    fontSize: 10,
    fontWeight: '900',
    marginLeft: 4,
  },

  selectedWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },

  pdfPreview: {
    width: 96,
    height: 112,
    borderRadius: 18,
    backgroundColor: COLORS.softBlue || '#EAF4FF',
    borderWidth: 1,
    borderColor: '#CDE6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },

  pdfPreviewText: {
    color: COLORS.blue || '#0C65A8',
    fontWeight: '900',
    marginTop: 2,
  },

  selectedInfo: {
    flex: 1,
  },

  selectedFileName: {
    color: COLORS.navy,
    fontWeight: '900',
    fontSize: 15,
    lineHeight: 20,
  },

  infoLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 9,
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

  openAction: {
    borderColor: COLORS.blue || '#0C65A8',
    backgroundColor: COLORS.softBlue || '#EAF4FF',
  },

  approveAction: {
    borderColor: COLORS.green,
    backgroundColor: COLORS.softGreen || '#EAF8F0',
  },

  changesAction: {
    marginRight: 0,
    borderColor: COLORS.red || '#D92D20',
    backgroundColor: COLORS.softRed || '#FDECEC',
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