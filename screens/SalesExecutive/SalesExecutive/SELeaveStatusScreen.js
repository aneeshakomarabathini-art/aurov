


import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '../../../utils/appStorage';
import { listMyLeaves } from '../../../api/leavesApi';

import {
  ExecutiveScreen,
  Card,
  COLORS,
} from './SECommon';

const STORAGE_KEYS = {
  EXECUTIVE_LEAVES: 'ME_EXECUTIVE_LEAVE_REQUESTS',
  MANAGER_LEAVES: 'MM_EXECUTIVE_LEAVE_REQUESTS',
  ADMIN_LEAVES: 'ADMIN_EXECUTIVE_LEAVE_REQUESTS',

  MANAGER_LEAVE_REVIEWS: 'MM_EXECUTIVE_LEAVE_REVIEWS',
  ADMIN_LEAVE_REVIEWS: 'ADMIN_EXECUTIVE_LEAVE_REVIEWS',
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

const FILTERS = ['All', 'Pending', 'Approved', 'Rejected'];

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
      value.status ||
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

  return getTodayKey();
}

function safeDate(value) {
  if (!value) return null;

  const normalized = normalizeDateKey(value);
  const date = new Date(normalized);

  return Number.isNaN(date.getTime()) ? null : date;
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
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return '-';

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

  if (!start || !end) return 1;

  const diff = Math.round((end.getTime() - start.getTime()) / 86400000) + 1;

  return diff > 0 ? diff : 1;
}

function extractArrayPayload(parsed) {
  if (Array.isArray(parsed)) return parsed;
  if (!parsed || typeof parsed !== 'object') return [];

  const possibleArrays = [
    parsed.leaves,
    parsed.requests,
    parsed.items,
    parsed.data,
    parsed.records,
    parsed.leaveRequests,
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

function getLeaveKey(item) {
  return toText(
    item.leaveKey ||
      `${item.id || item.leaveId}|${item.employeeId || item.executiveId}|${
        item.createdAt || item.requestedAt
      }`
  );
}

function normalizeStatus(status) {
  const value = String(status || '').toLowerCase();

  if (
    value.includes('approved') ||
    value.includes('accepted') ||
    value.includes('granted')
  ) {
    return 'Approved';
  }

  if (
    value.includes('rejected') ||
    value.includes('declined') ||
    value.includes('cancelled')
  ) {
    return 'Rejected';
  }

  return 'Pending';
}

function normalizeLeave(item, index, reviewMap = {}) {
  const createdAt =
    item?.createdAt ||
    item?.requestedAt ||
    item?.submittedAt ||
    item?.updatedAt ||
    new Date().toISOString();

  const employeeId = toText(
    item?.employeeId || item?.executiveId || item?.staffId || '',
    ''
  );

  const employeeName = toText(
    item?.employeeName || item?.executiveName || item?.name || 'Executive',
    'Executive'
  );

  const fromDate = normalizeDateKey(
    item?.fromDate || item?.startDate || item?.leaveFrom || getTodayKey()
  );

  const toDate = normalizeDateKey(
    item?.toDate || item?.endDate || item?.leaveTo || fromDate
  );

  const leave = {
    id: toText(item?.id || item?.leaveId || `LEAVE-${index}`),
    leaveId: toText(item?.leaveId || item?.id || `LEAVE-${index}`),
    leaveKey: '',
    executiveId: employeeId,
    employeeId,
    executiveName: employeeName,
    employeeName,
    executiveRole: toText(
      item?.executiveRole || item?.employeeRole || item?.role,
      'Marketing Executive'
    ),
    phone: toText(item?.phone || item?.mobile || ''),
    email: toText(item?.email || ''),
    sendTo: toText(item?.sendTo || item?.to || 'Manager'),
    leaveType: toText(item?.leaveType || item?.type || 'Casual Leave'),
    type: toText(item?.type || item?.leaveType || 'Casual Leave'),
    fromDate,
    toDate,
    days: toText(item?.days || calculateDays(fromDate, toDate)),
    reason: toText(item?.reason || item?.message || item?.description || ''),
    message: toText(item?.message || item?.reason || ''),
    createdAt,
    requestedAt: toText(item?.requestedAt || createdAt),
    updatedAt: toText(item?.updatedAt || ''),
    dateKey: toText(item?.dateKey || normalizeDateKey(createdAt)),
    status: normalizeStatus(item?.status),
    managerNote: toText(item?.managerNote || item?.note || ''),
    adminNote: toText(item?.adminNote || ''),
    source: toText(item?.source || 'leave_request'),
  };

  leave.leaveKey = getLeaveKey(leave);

  const review =
    reviewMap[leave.leaveKey] ||
    reviewMap[leave.leaveId] ||
    reviewMap[leave.id] ||
    null;

  if (review) {
    leave.status = normalizeStatus(review.status || leave.status);
    leave.managerNote = toText(
      review.managerNote ||
        review.note ||
        review.remarks ||
        leave.managerNote
    );
    leave.updatedAt = toText(review.updatedAt || review.reviewedAt || '');
  }

  return leave;
}

function mergeLeaves(list, reviewMap = {}) {
  const map = new Map();

  list.forEach((item, index) => {
    const normalized = normalizeLeave(item, index, reviewMap);
    const key = normalized.leaveKey || normalized.id;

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
      managerNote: normalized.managerNote || old.managerNote,
      updatedAt: normalized.updatedAt || old.updatedAt,
    });
  });

  return Array.from(map.values()).sort((a, b) => {
    const first = new Date(a.createdAt).getTime() || 0;
    const second = new Date(b.createdAt).getTime() || 0;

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
  const itemEmail = toText(item.email).toLowerCase();
  const itemName = toText(item.employeeName || item.executiveName).toLowerCase();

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

export default function SELeaveStatusScreen({ navigation }) {
  const [leaves, setLeaves] = useState([]);
  const [activeFilter, setActiveFilter] = useState('All');
  const [message, setMessage] = useState('');

  React.useEffect(() => {
    const unsubscribe = navigation?.addListener?.('focus', loadData);
    loadData();

    return unsubscribe;
  }, [navigation]);

  async function loadData() {
    setMessage('');

    const [
      executiveLeaves,
      managerLeaves,
      adminLeaves,
      managerReviewMap,
      adminReviewMap,
      backendLeavesResult,
      currentUser,
    ] = await Promise.all([
      readJsonArray(STORAGE_KEYS.EXECUTIVE_LEAVES),
      readJsonArray(STORAGE_KEYS.MANAGER_LEAVES),
      readJsonArray(STORAGE_KEYS.ADMIN_LEAVES),
      readJsonObject(STORAGE_KEYS.MANAGER_LEAVE_REVIEWS),
      readJsonObject(STORAGE_KEYS.ADMIN_LEAVE_REVIEWS),
      listMyLeaves(),
      readCurrentUser(),
    ]);

    const reviewMap = {
      ...managerReviewMap,
      ...adminReviewMap,
    };

    const backendLeaves = backendLeavesResult && backendLeavesResult.ok && Array.isArray(backendLeavesResult.data)
      ? backendLeavesResult.data
      : [];

    const merged = mergeLeaves(
      [...backendLeaves, ...executiveLeaves, ...managerLeaves, ...adminLeaves],
      reviewMap
    );

    const onlyCurrentUser = merged.filter(item =>
      matchCurrentUser(item, currentUser)
    );

    setLeaves(onlyCurrentUser);
  }

  const filteredLeaves = leaves.filter(item => applyFilter(item, activeFilter));

  const summary = leaves.reduce(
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

  function getFilterCount(filter) {
    return leaves.filter(item => applyFilter(item, filter)).length;
  }

  return (
    <ExecutiveScreen
      navigation={navigation}
      title="My Leave Requests"
      subtitle="Track your leave applications and approvals."
      active="Requests"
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
          <View>
            <Text style={localStyles.sectionTitle}>Leave Approval Summary</Text>
            <Text style={localStyles.subTitle}>
              Status updates from manager or admin.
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
        <View style={localStyles.headerRow}>
          <View>
            <Text style={localStyles.sectionTitle}>Leave Requests</Text>
            <Text style={localStyles.subTitle}>
              Only your submitted leave requests are shown.
            </Text>
          </View>
        </View>

        {filteredLeaves.length === 0 ? (
          <EmptyState
            icon="calendar-clear-outline"
            title="No leave requests found"
            text="Apply leave from Requests screen. Submitted leave requests will appear here."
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
  const responseText = item.managerNote;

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
          {item.days} day(s)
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
            Note: {responseText}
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

function SummaryItem({ icon, label, value, color, bg }) {
  return (
    <View style={localStyles.summaryItem}>
      <View style={[localStyles.summaryIcon, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={21} color={color} />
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

  headerRow: {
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
});
