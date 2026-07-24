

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
import { listMyMarketingSubmissions } from '../../api/marketingWorkApi';

import {
  ExecutiveScreen,
  Card,
  COLORS,
} from './MECommon';

const STORAGE_KEYS = {
  EXECUTIVE_SUBMISSIONS: 'ME_SUBMITTED_COMPLETED_WORKS',
  MANAGER_DAILY_UPLOADS: 'SM_DAILY_EMPLOYEE_PDF_UPLOADS',
  REVIEWS: 'SM_SUBMITTED_WORK_REVIEWS',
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

const FILTERS = ['All', 'Sent', 'Pending', 'Approved', 'Changes'];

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

  const date = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3])
  );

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
    'submitted-work.pdf'
  );
}

function getReviewKey(item) {
  return [
    item?.sourceKey || STORAGE_KEYS.MANAGER_DAILY_UPLOADS,
    item?.id || item?.uploadId || 'NO_ID',
    item?.employeeId || item?.executiveId || 'EMP',
    item?.dateKey || 'DATE',
    item?.uri || item?.fileName || 'PDF',
  ].join('|');
}

function normalizeStatus(status, reviewStatus) {
  const value = String(reviewStatus || status || '').toLowerCase();

  if (value.includes('changes')) return 'Needs Changes';
  if (value.includes('approved')) return 'Approved';
  if (value.includes('reviewed')) return 'Reviewed';
  if (value.includes('pending')) return 'Pending';
  if (value.includes('uploaded') || value.includes('submitted') || value.includes('sent')) {
    return 'Sent';
  }

  return 'Sent';
}

function normalizeSubmission(item, index, sourceKey) {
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

  const normalized = {
    id: toText(item?.id || item?.submissionId || item?.uploadId || item?.fileId || `SUB-${index}`),
    uploadId: toText(item?.uploadId || item?.submissionId || item?.id || `SUB-${index}`),
    submissionId: toText(item?.submissionId || item?.id || item?.uploadId || ''),
    taskId: toText(item?.taskId || item?.assignmentId || ''),
    taskKey: toText(item?.taskKey || ''),
    assignmentId: toText(item?.assignmentId || ''),
    employeeId: toText(item?.employeeId || item?.executiveId || ''),
    executiveId: toText(item?.executiveId || item?.employeeId || ''),
    employeeName: toText(item?.employeeName || item?.executiveName || 'Employee'),
    executiveName: toText(item?.executiveName || item?.employeeName || 'Employee'),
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
    status: normalizeStatus(item?.status, item?.reviewStatus),
    reviewStatus: toText(item?.reviewStatus || ''),
    assignedPdf: item?.assignedPdf || item?.assignedPdfName || '',
    assignedPdfUri: item?.assignedPdfUri || '',
    sourceKey,
  };

  normalized.reviewKey = getReviewKey(normalized);

  return normalized;
}

function mergeUniqueSubmissions(list, reviewMap = {}) {
  const map = new Map();

  list.forEach((item, index) => {
    const normalized = normalizeSubmission(
      item,
      index,
      item?.sourceKey || STORAGE_KEYS.MANAGER_DAILY_UPLOADS
    );

    if (!normalized.uri && !normalized.fileName) return;

    const possibleReviewKeys = [
      normalized.reviewKey,
      getReviewKey({
        ...normalized,
        sourceKey: STORAGE_KEYS.MANAGER_DAILY_UPLOADS,
      }),
      getReviewKey({
        ...normalized,
        sourceKey: STORAGE_KEYS.EXECUTIVE_SUBMISSIONS,
      }),
    ];

    const review = possibleReviewKeys
      .map(key => reviewMap[key])
      .find(Boolean);

    if (review) {
      normalized.status = normalizeStatus(review.status || normalized.status);
      normalized.reviewStatus = toText(review.status || normalized.reviewStatus);
      normalized.reviewedAt = toText(review.reviewedAt || '');
      normalized.managerNote = toText(review.managerNote || review.note || '');
    }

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

function matchCurrentUser(item, currentUser) {
  if (!currentUser) return true;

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

  const itemEmployeeId = toText(item.employeeId || item.executiveId);
  const itemEmail = toText(item.email || item.employeeEmail).toLowerCase();
  const itemName = toText(item.employeeName || item.executiveName).toLowerCase();

  if (userId && itemEmployeeId && userId === itemEmployeeId) return true;
  if (userEmail && itemEmail && userEmail === itemEmail) return true;
  if (userName && itemName && userName === itemName) return true;

  return false;
}

function statusColors(status) {
  const value = String(status || '').toLowerCase();

  if (value.includes('approved') || value.includes('reviewed')) {
    return {
      bg: UI.softGreen,
      color: UI.green,
      icon: 'checkmark-circle-outline',
    };
  }

  if (value.includes('changes')) {
    return {
      bg: UI.softRed,
      color: UI.red,
      icon: 'chatbubble-ellipses-outline',
    };
  }

  if (value.includes('pending')) {
    return {
      bg: UI.softOrange,
      color: UI.orange,
      icon: 'time-outline',
    };
  }

  return {
    bg: UI.softBlue,
    color: UI.blue,
    icon: 'cloud-upload-outline',
  };
}

function applyFilter(item, filter) {
  const status = String(item.status || '').toLowerCase();

  if (filter === 'All') return true;
  if (filter === 'Sent') return status.includes('sent');
  if (filter === 'Pending') return status.includes('pending');
  if (filter === 'Approved') {
    return status.includes('approved') || status.includes('reviewed');
  }
  if (filter === 'Changes') return status.includes('changes');

  return true;
}

export default function MESubmissionHistoryScreen({ navigation }) {
  const [submissions, setSubmissions] = useState([]);
  const [activeFilter, setActiveFilter] = useState('All');
  const [selectedDateKey, setSelectedDateKey] = useState(getTodayKey());
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [showCalendar, setShowCalendar] = useState(false);
  const [message, setMessage] = useState('');

  React.useEffect(() => {
    const unsubscribe = navigation?.addListener?.('focus', loadData);
    loadData();

    return unsubscribe;
  }, [navigation]);

  async function loadData() {
    setMessage('');

    const [executiveSubmissions, managerUploads, reviewMap, currentUser, backendResult] =
      await Promise.all([
        readJsonArray(STORAGE_KEYS.EXECUTIVE_SUBMISSIONS),
        readJsonArray(STORAGE_KEYS.MANAGER_DAILY_UPLOADS),
        readJsonObject(STORAGE_KEYS.REVIEWS),
        readCurrentUser(),
        listMyMarketingSubmissions(),
      ]);

    const backendSubmissions = backendResult.ok && Array.isArray(backendResult.data)
      ? backendResult.data
      : [];

    const merged = mergeUniqueSubmissions(
      [
        ...backendSubmissions.map(item => ({
          ...item,
          sourceKey: 'BACKEND_SALES_SUBMISSIONS',
        })),
        ...executiveSubmissions.map(item => ({
          ...item,
          sourceKey: STORAGE_KEYS.EXECUTIVE_SUBMISSIONS,
        })),
        ...managerUploads.map(item => ({
          ...item,
          sourceKey: STORAGE_KEYS.MANAGER_DAILY_UPLOADS,
        })),
      ],
      reviewMap
    );

    const onlyCurrentUser = merged.filter(item => matchCurrentUser(item, currentUser));

    setSubmissions(onlyCurrentUser);
  }

  const selectedDateSubmissions = submissions.filter(
    item => item.dateKey === selectedDateKey
  );

  const filteredSubmissions = selectedDateSubmissions.filter(item =>
    applyFilter(item, activeFilter)
  );

  const countByDate = submissions.reduce((acc, item) => {
    if (!item.dateKey) return acc;

    acc[item.dateKey] = (acc[item.dateKey] || 0) + 1;
    return acc;
  }, {});

  const calendarDays = buildCalendarDays(visibleMonth);

  const summary = submissions.reduce(
    (acc, item) => {
      const status = String(item.status || '').toLowerCase();

      acc.total += 1;

      if (status.includes('approved') || status.includes('reviewed')) {
        acc.approved += 1;
      } else if (status.includes('changes')) {
        acc.changes += 1;
      } else if (status.includes('pending')) {
        acc.pending += 1;
      } else {
        acc.sent += 1;
      }

      return acc;
    },
    {
      total: 0,
      sent: 0,
      pending: 0,
      approved: 0,
      changes: 0,
    }
  );

  function getFilterCount(filter) {
    return selectedDateSubmissions.filter(item => applyFilter(item, filter)).length;
  }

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

  async function openPdf(item) {
    try {
      setMessage('');

      const uri = toText(item?.uri || item?.pdfUri || item?.fileUri || item?.url);

      if (!uri) {
        setMessage('Submitted PDF path is not available.');
        return;
      }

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
        const info = await FileSystem.getInfoAsync(uri);

        if (!info.exists) {
          setMessage('This submitted PDF is not available on this device.');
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
        setMessage('No supported PDF viewer found on this device.');
      }
    } catch (error) {
      setMessage('Unable to open submitted PDF.');
    }
  }

  return (
    <ExecutiveScreen
      navigation={navigation}
      title="My Submissions"
      subtitle="Track submitted work PDFs and manager review status."
      active="Submit"
    >
      {message ? (
        <View style={localStyles.messageBox}>
          <Ionicons name="information-circle-outline" size={18} color={UI.green} />
          <Text style={localStyles.messageText}>{message}</Text>
        </View>
      ) : null}

      <Card>
        <View style={localStyles.topHeader}>
          <View>
            <Text style={localStyles.sectionTitle}>Submission Calendar</Text>
            <Text style={localStyles.subTitle}>
              View today and past submitted work PDFs.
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
          </TouchableOpacity>
        </View>

        {showCalendar ? (
          <View style={localStyles.calendarWrap}>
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
          </View>
        ) : null}
      </Card>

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
        <View style={localStyles.topHeader}>
          <View>
            <Text style={localStyles.sectionTitle}>
              Submitted PDFs - {formatDateLabel(selectedDateKey)}
            </Text>
            <Text style={localStyles.subTitle}>
              Only submitted work is shown here.
            </Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            style={localStyles.refreshButton}
            onPress={loadData}
          >
            <Ionicons name="refresh-outline" size={20} color={UI.green} />
          </TouchableOpacity>
        </View>

        {filteredSubmissions.length === 0 ? (
          <EmptyState
            icon="cloud-upload-outline"
            title="No submissions found"
            text="Submitted work PDFs will appear here after you submit completed work."
          />
        ) : (
          filteredSubmissions.map(item => {
            const color = statusColors(item.status);

            return (
              <TouchableOpacity
                key={`${item.id}-${item.uri}`}
                activeOpacity={0.88}
                style={localStyles.submissionCard}
                onPress={() => openPdf(item)}
              >
                <View style={[localStyles.statusIcon, { backgroundColor: color.bg }]}>
                  <Ionicons name={color.icon} size={20} color={color.color} />
                </View>

                <View style={localStyles.submissionInfo}>
                  <Text style={localStyles.submissionTitle} numberOfLines={1}>
                    {item.title}
                  </Text>

                  <Text style={localStyles.submissionMeta} numberOfLines={1}>
                    {item.fileName} • {formatFileSize(item.fileSize)}
                  </Text>

                  <Text style={localStyles.submissionDate} numberOfLines={1}>
                    Submitted: {formatDateTime(item.uploadedAt)}
                  </Text>

                  {item.remarks ? (
                    <Text style={localStyles.remarksText} numberOfLines={2}>
                      {item.remarks}
                    </Text>
                  ) : null}

                  {item.managerNote ? (
                    <Text style={localStyles.managerNote} numberOfLines={2}>
                      Manager Note: {item.managerNote}
                    </Text>
                  ) : null}
                </View>

                <View style={localStyles.rightBox}>
                  <StatusPill status={item.status} />
                  <Ionicons
                    name="open-outline"
                    size={18}
                    color={UI.muted}
                    style={{ marginTop: 8 }}
                  />
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </Card>

      <Card>
        <Text style={localStyles.sectionTitle}>Work History Summary</Text>

        <View style={localStyles.summaryRow}>
          <SummaryItem
            icon="cloud-upload-outline"
            label="Submitted"
            value={summary.total}
            color={UI.green}
            bg={UI.softGreen}
          />

          <SummaryItem
            icon="checkmark-circle-outline"
            label="Approved"
            value={summary.approved}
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
            icon="chatbubble-ellipses-outline"
            label="Changes"
            value={summary.changes}
            color={UI.red}
            bg={UI.softRed}
          />
        </View>
      </Card>
    </ExecutiveScreen>
  );
}

function StatusPill({ status }) {
  const color = statusColors(status);

  return (
    <View style={[localStyles.statusPill, { backgroundColor: color.bg }]}>
      <Text style={[localStyles.statusText, { color: color.color }]}>
        {toText(status, 'Sent')}
      </Text>
    </View>
  );
}

function SummaryItem({ icon, label, value, color, bg }) {
  return (
    <View style={localStyles.summaryItem}>
      <View style={[localStyles.summaryIcon, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={22} color={color} />
      </View>

      <Text style={localStyles.summaryLabel} numberOfLines={1}>
        {label}
      </Text>

      <Text style={localStyles.summaryValue}>
        {toText(value, '0')}
      </Text>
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

  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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

  calendarButton: {
    width: 42,
    height: 42,
    borderRadius: 16,
    backgroundColor: UI.green,
    alignItems: 'center',
    justifyContent: 'center',
  },

  refreshButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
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

  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 12,
  },

  filterChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
    marginRight: 7,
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
    fontSize: 11,
    fontWeight: '900',
  },

  filterTextActive: {
    color: UI.white,
  },

  submissionCard: {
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

  submissionInfo: {
    flex: 1,
    paddingRight: 8,
  },

  submissionTitle: {
    color: UI.navy,
    fontSize: 13,
    fontWeight: '900',
  },

  submissionMeta: {
    color: UI.muted,
    fontSize: 11,
    fontWeight: '800',
    marginTop: 3,
  },

  submissionDate: {
    color: UI.green,
    fontSize: 10,
    fontWeight: '900',
    marginTop: 4,
  },

  remarksText: {
    color: UI.text,
    fontSize: 11,
    fontWeight: '700',
    lineHeight: 16,
    marginTop: 5,
  },

  managerNote: {
    color: UI.blue,
    fontSize: 11,
    fontWeight: '800',
    lineHeight: 16,
    marginTop: 5,
  },

  rightBox: {
    alignItems: 'flex-end',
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

  summaryRow: {
    flexDirection: 'row',
    marginTop: 14,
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
