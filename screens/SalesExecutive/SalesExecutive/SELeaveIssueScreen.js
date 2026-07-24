import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '../../../utils/appStorage';

import { createIssueReport, listMyIssues } from '../../../api/issuesApi';
import { applyLeaveRequest, listMyLeaves } from '../../../api/leavesApi';

import {
  ExecutiveScreen,
  Card,
  COLORS,
} from './SECommon';

const STORAGE_KEYS = {
  EXECUTIVE_ISSUES: 'SE_EXECUTIVE_ISSUES',
  MANAGER_ISSUES: 'SM_EXECUTIVE_ISSUES',
  ADMIN_ISSUES: 'ADMIN_EXECUTIVE_ISSUES',
  ISSUE_REVIEWS: 'SM_EXECUTIVE_ISSUE_REVIEWS',

  EXECUTIVE_LEAVES: 'ME_EXECUTIVE_LEAVE_REQUESTS',
  MANAGER_LEAVES: 'MM_EXECUTIVE_LEAVE_REQUESTS',
  ADMIN_LEAVES: 'ADMIN_EXECUTIVE_LEAVE_REQUESTS',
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
  softBlue: COLORS.softBlue || '#EAF4FF',
  softGreen: COLORS.softGreen || '#EAF8F0',
  softRed: COLORS.softRed || '#FDECEC',
  softOrange: COLORS.softOrange || '#FFF4E5',
  softPurple: COLORS.softPurple || '#F3E8FF',
};

const ISSUE_CATEGORIES = ['Work Issue', 'PDF Issue', 'Client Issue', 'Technical'];
const ISSUE_PRIORITIES = ['Low', 'Medium', 'High'];
const SEND_TO_OPTIONS = ['Manager', 'Operations Head'];
const LEAVE_TYPES = ['Casual Leave', 'Sick Leave', 'Emergency', 'Half Day'];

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
      value.subject ||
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

function extractArrayPayload(parsed) {
  if (Array.isArray(parsed)) return parsed;
  if (!parsed || typeof parsed !== 'object') return [];

  const possibleArrays = [
    parsed.items,
    parsed.data,
    parsed.records,
    parsed.issues,
    parsed.leaves,
    parsed.requests,
    parsed.tickets,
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

async function getCurrentEmployee() {
  const currentUser = await readCurrentUser();

  return {
    employeeId: toText(
      currentUser?.employeeId ||
        currentUser?.executiveId ||
        currentUser?.staffId ||
        currentUser?.id ||
        currentUser?.userId ||
        '',
      ''
    ),
    employeeName: toText(
      currentUser?.employeeName ||
        currentUser?.executiveName ||
        currentUser?.name ||
        'Marketing Executive',
      'Marketing Executive'
    ),
    employeeRole: toText(
      currentUser?.role ||
        currentUser?.designation ||
        'Marketing Executive',
      'Marketing Executive'
    ),
    phone: toText(currentUser?.phone || currentUser?.mobile || ''),
    email: toText(currentUser?.email || ''),
  };
}

function normalizeSendTo(value) {
  const text = String(value || 'Manager').trim().toLowerCase();
  if (text.includes('admin') || text.includes('operation')) return 'Operations Head';
  return 'Manager';
}

function getIssueKey(item) {
  return toText(
    item.issueKey ||
      `${item.id || item.issueId}|${item.employeeId || item.executiveId}|${item.createdAt}`
  );
}

function getLeaveKey(item) {
  return toText(
    item.leaveKey ||
      `${item.id || item.leaveId}|${item.employeeId || item.executiveId}|${item.createdAt || item.requestedAt}`
  );
}

function normalizeIssue(item, index, issueReviewMap = {}) {
  const createdAt =
    item?.createdAt ||
    item?.reportedAt ||
    item?.submittedAt ||
    new Date().toISOString();

  const employeeId = toText(item?.employeeId || item?.executiveId || '');
  const employeeName = toText(item?.employeeName || item?.executiveName || 'Executive');

  const issue = {
    id: toText(item?.id || item?.issueId || `ISSUE-${index}`),
    issueId: toText(item?.issueId || item?.id || `ISSUE-${index}`),
    issueKey: '',
    executiveId: employeeId,
    employeeId,
    executiveName: employeeName,
    employeeName,
    executiveRole: toText(item?.executiveRole || item?.employeeRole || 'Marketing Executive'),
    phone: toText(item?.phone || ''),
    email: toText(item?.email || ''),
    sendTo: normalizeSendTo(item?.sendTo || item?.sentTo || item?.to),
    title: toText(item?.title || item?.subject || 'Reported Issue'),
    subject: toText(item?.subject || item?.title || 'Reported Issue'),
    category: toText(item?.category || item?.type || 'Work Issue'),
    priority: toText(item?.priority || 'Medium'),
    message: toText(item?.message || item?.description || ''),
    description: toText(item?.description || item?.message || ''),
    createdAt,
    dateKey: toText(item?.dateKey || getTodayKey()),
    status: toText(item?.status || 'Open'),
  };

  issue.issueKey = getIssueKey(issue);

  const review = issueReviewMap[issue.issueKey] || issueReviewMap[getIssueKey(item)] || null;

  if (review) {
    issue.status = toText(review.status || issue.status);
    issue.managerNote = toText(review.managerNote || review.note || '');
    issue.updatedAt = toText(review.updatedAt || '');
  }

  return issue;
}

function normalizeLeave(item, index) {
  const createdAt =
    item?.createdAt ||
    item?.requestedAt ||
    item?.submittedAt ||
    new Date().toISOString();

  const employeeId = toText(item?.employeeId || item?.executiveId || '');
  const employeeName = toText(item?.employeeName || item?.executiveName || 'Executive');

  const leave = {
    id: toText(item?.id || item?.leaveId || `LEAVE-${index}`),
    leaveId: toText(item?.leaveId || item?.id || `LEAVE-${index}`),
    leaveKey: '',
    executiveId: employeeId,
    employeeId,
    executiveName: employeeName,
    employeeName,
    executiveRole: toText(item?.executiveRole || item?.employeeRole || 'Marketing Executive'),
    phone: toText(item?.phone || ''),
    email: toText(item?.email || ''),
    sendTo: normalizeSendTo(item?.sendTo || item?.sentTo || item?.to),
    leaveType: toText(item?.leaveType || item?.type || 'Casual Leave'),
    type: toText(item?.type || item?.leaveType || 'Casual Leave'),
    fromDate: normalizeDateKey(item?.fromDate || item?.startDate || getTodayKey()),
    toDate: normalizeDateKey(item?.toDate || item?.endDate || getTodayKey()),
    days: toText(item?.days || ''),
    reason: toText(item?.reason || item?.message || ''),
    message: toText(item?.message || item?.reason || ''),
    createdAt,
    requestedAt: toText(item?.requestedAt || createdAt),
    dateKey: toText(item?.dateKey || getTodayKey()),
    status: toText(item?.status || 'Pending'),
    managerNote: toText(item?.managerNote || item?.note || ''),
  };

  leave.leaveKey = getLeaveKey(leave);

  return leave;
}

function mergeIssues(list, issueReviewMap = {}) {
  const map = new Map();

  list.forEach((item, index) => {
    const normalized = normalizeIssue(item, index, issueReviewMap);
    const key = normalized.issueKey || normalized.id;

    if (!map.has(key)) {
      map.set(key, normalized);
    } else {
      map.set(key, {
        ...map.get(key),
        ...normalized,
      });
    }
  });

  return Array.from(map.values()).sort((a, b) => {
    const first = new Date(a.createdAt).getTime() || 0;
    const second = new Date(b.createdAt).getTime() || 0;
    return second - first;
  });
}

function mergeLeaves(list) {
  const map = new Map();

  list.forEach((item, index) => {
    const normalized = normalizeLeave(item, index);
    const key = normalized.leaveKey || normalized.id;

    if (!map.has(key)) {
      map.set(key, normalized);
    } else {
      map.set(key, {
        ...map.get(key),
        ...normalized,
      });
    }
  });

  return Array.from(map.values()).sort((a, b) => {
    const first = new Date(a.createdAt).getTime() || 0;
    const second = new Date(b.createdAt).getTime() || 0;
    return second - first;
  });
}

export default function SELeaveIssueScreen({ navigation, route }) {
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
  const [message, setMessage] = useState('');

  React.useEffect(() => {
    const unsubscribe = navigation?.addListener?.('focus', loadData);
    loadData();

    return unsubscribe;
  }, [navigation]);

  async function loadData() {
    setMessage('');

    const [executiveIssues, managerIssues, adminIssues, issueReviewMap, backendIssuesResult] =
      await Promise.all([
        readJsonArray(STORAGE_KEYS.EXECUTIVE_ISSUES),
        readJsonArray(STORAGE_KEYS.MANAGER_ISSUES),
        readJsonArray(STORAGE_KEYS.ADMIN_ISSUES),
        readJsonObject(STORAGE_KEYS.ISSUE_REVIEWS),
        listMyIssues(),
      ]);

    const [executiveLeaves, managerLeaves, adminLeaves, backendLeavesResult] = await Promise.all([
      readJsonArray(STORAGE_KEYS.EXECUTIVE_LEAVES),
      readJsonArray(STORAGE_KEYS.MANAGER_LEAVES),
      readJsonArray(STORAGE_KEYS.ADMIN_LEAVES),
      listMyLeaves(),
    ]);

    const backendLeaves = backendLeavesResult && backendLeavesResult.ok && Array.isArray(backendLeavesResult.data)
      ? backendLeavesResult.data
      : [];

    const backendIssues = backendIssuesResult && backendIssuesResult.ok && Array.isArray(backendIssuesResult.data)
      ? backendIssuesResult.data
      : [];

    setIssues(mergeIssues([...backendIssues, ...executiveIssues, ...managerIssues, ...adminIssues], issueReviewMap));
    setLeaves(mergeLeaves([...backendLeaves, ...executiveLeaves, ...managerLeaves, ...adminLeaves]));
  }

  async function sendIssue() {
    const cleanSubject = issueSubject.trim();
    const cleanMessage = issueMessage.trim();

    if (!cleanSubject || !cleanMessage) {
      setMessage('Please enter issue subject and message.');
      return;
    }

    try {
      const employee = await getCurrentEmployee();
      const now = new Date().toISOString();
      const id = `ISSUE-${Date.now()}`;

      const issueItem = {
        id,
        issueId: id,
        issueKey: `${id}|${employee.employeeId}|${now}`,
        executiveId: employee.employeeId,
        employeeId: employee.employeeId,
        executiveName: employee.employeeName,
        employeeName: employee.employeeName,
        executiveRole: employee.employeeRole,
        phone: employee.phone,
        email: employee.email,
        sendTo: selectedSendTo,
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
        setMessage(apiResult.message || 'Unable to send issue to backend.');
        return;
      }

      Object.assign(issueItem, apiResult.data || {}, {
        sendTo: selectedSendTo,
        to: selectedSendTo,
        status: (apiResult.data && apiResult.data.status) || 'Open',
      });

      const oldExecutiveIssues = await readJsonArray(STORAGE_KEYS.EXECUTIVE_ISSUES);
      const targetKey =
        selectedSendTo === 'Operations Head'
          ? STORAGE_KEYS.ADMIN_ISSUES
          : STORAGE_KEYS.MANAGER_ISSUES;

      const oldTargetIssues = await readJsonArray(targetKey);

      const updatedExecutiveIssues = [issueItem, ...oldExecutiveIssues];
      const updatedTargetIssues = [issueItem, ...oldTargetIssues];

      await Promise.all([
        writeJsonArray(STORAGE_KEYS.EXECUTIVE_ISSUES, updatedExecutiveIssues),
        writeJsonArray(targetKey, updatedTargetIssues),
      ]);

      setIssues(mergeIssues([issueItem, ...issues]));
      setIssueSubject('');
      setIssueMessage('');
      setIssueCategory('Work Issue');
      setIssuePriority('Medium');
      setSelectedSendTo('Manager');
      setMessage('Issue sent successfully. You can track status below.');
    } catch (error) {
      setMessage('Unable to send issue. Please try again.');
    }
  }

  async function applyLeave() {
    const cleanReason = leaveReason.trim();

    if (!leaveFromDate.trim() || !leaveToDate.trim() || !cleanReason) {
      setMessage('Please enter leave dates and reason.');
      return;
    }

    try {
      const employee = await getCurrentEmployee();
      const now = new Date().toISOString();
      const id = `LEAVE-${Date.now()}`;

      const leaveItem = {
        id,
        leaveId: id,
        leaveKey: `${id}|${employee.employeeId}|${now}`,
        executiveId: employee.employeeId,
        employeeId: employee.employeeId,
        executiveName: employee.employeeName,
        employeeName: employee.employeeName,
        executiveRole: employee.employeeRole,
        phone: employee.phone,
        email: employee.email,
        sendTo: 'Manager',
        to: 'Manager',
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

      const apiResult = await applyLeaveRequest({
        leaveType,
        type: leaveType,
        fromDate: leaveItem.fromDate,
        toDate: leaveItem.toDate,
        reason: cleanReason,
        message: cleanReason,
      });

      if (!apiResult.ok) {
        setMessage(apiResult.message || 'Unable to submit leave to backend.');
        return;
      }

      Object.assign(leaveItem, apiResult.data || {}, {
        sendTo: 'Manager',
        to: 'Manager',
        status: (apiResult.data && apiResult.data.status) || 'Pending',
      });

      const oldExecutiveLeaves = await readJsonArray(STORAGE_KEYS.EXECUTIVE_LEAVES);
      const targetKey = STORAGE_KEYS.MANAGER_LEAVES;

      const oldTargetLeaves = await readJsonArray(targetKey);

      const updatedExecutiveLeaves = [leaveItem, ...oldExecutiveLeaves];
      const updatedTargetLeaves = [leaveItem, ...oldTargetLeaves];

      await Promise.all([
        writeJsonArray(STORAGE_KEYS.EXECUTIVE_LEAVES, updatedExecutiveLeaves),
        writeJsonArray(targetKey, updatedTargetLeaves),
      ]);

      setLeaves(mergeLeaves([leaveItem, ...leaves]));
      setLeaveType('Casual Leave');
      setLeaveFromDate(getTodayKey());
      setLeaveToDate(getTodayKey());
      setLeaveReason('');
      setSelectedSendTo('Manager');
      setMessage('Leave request submitted to your manager. HR will be notified only after approval.');
    } catch (error) {
      setMessage('Unable to submit leave request. Please try again.');
    }
  }

  return (
    <ExecutiveScreen
      navigation={navigation}
      title="Requests"
      subtitle="Apply leave and report issues to Manager or Operations Head."
      active="Requests"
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
              <View style={localStyles.countPill}>
                <Text style={localStyles.countText}>{issues.length}</Text>
              </View>
            </View>

            {issues.length === 0 ? (
              <EmptyState
                icon="chatbubble-ellipses-outline"
                title="No issues sent"
                text="Your sent issue messages will appear here."
              />
            ) : (
              issues.map(item => (
                <IssueCard
                  key={item.issueKey || item.id}
                  item={item}
                  onPress={() => navigation?.navigate?.('SEIssueStatus', { issue: item, openIssueId: item.issueId || item.id })}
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
              <View style={localStyles.countPill}>
                <Text style={localStyles.countText}>{leaves.length}</Text>
              </View>
            </View>

            {leaves.length === 0 ? (
              <EmptyState
                icon="calendar-clear-outline"
                title="No leave requests"
                text="Your submitted leave requests will appear here."
              />
            ) : (
              leaves.map(item => (
                <LeaveCard key={item.leaveKey || item.id} item={item} />
              ))
            )}
          </Card>
        </>
      ) : null}
    </ExecutiveScreen>
  );
}

function Segment({ label, icon, active, onPress }) {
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

function SectionHeader({ icon, iconColor, iconBg, title, subtitle }) {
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

function OptionRow({ options, value, onChange, color, bg }) {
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

function SendToRow({ value, onChange }) {
  return (
    <View style={localStyles.sendToRow}>
      {SEND_TO_OPTIONS.map(option => {
        const active = value === option;
        const icon = option === 'Operations Head' ? 'shield-checkmark-outline' : 'person-outline';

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
  const value = toText(status, 'Pending');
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

        {item.managerNote ? (
          <Text style={localStyles.managerNote} numberOfLines={2}>
            Manager Note: {item.managerNote}
          </Text>
        ) : null}
      </View>

      <StatusPill status={item.status} />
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
    textAlignVertical: 'top',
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
