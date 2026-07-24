import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Linking,
  Platform,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '../../utils/appStorage';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

import { listManagerIssues, updateIssueStatus, replyToIssue, listIssueReplies } from '../../api/issuesApi';
import { issueMatchesManagerInbox } from '../../utils/issueRouting';
import IssueChatPanel from '../../components/IssueChatPanel';

import {
  ManagerScreen,
  Card,
  Avatar,
  SectionTitle,
  COLORS,
} from './TMCommon';

const STORAGE_KEYS = {
  ISSUES: 'TM_EXECUTIVE_ISSUES',
  ISSUE_REVIEWS: 'TM_EXECUTIVE_ISSUE_REVIEWS',
};

const ISSUE_KEYS = [
  'TM_EXECUTIVE_ISSUES',
  'TELECALLER_EXECUTIVE_ISSUES',
  'CRM_EXECUTIVE_ISSUES',
  'TM_REPORTED_EXECUTIVE_ISSUES',
  'EXECUTIVE_REPORTED_ISSUES',
  'EMPLOYEE_REPORTED_ISSUES',
  'DAILY_EXECUTIVE_ISSUES',
];

const FILTERS = ['All', 'Open', 'In Progress', 'Resolved'];

function pad(value) {
  return String(value).padStart(2, '0');
}

function makeDateKey(dateValue = new Date()) {
  const date = dateValue instanceof Date ? dateValue : new Date(dateValue);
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
    parsed.notifications,
  ].filter(Array.isArray);

  if (possibleArrays.length === 0) return [];

  return possibleArrays.sort((a, b) => b.length - a.length)[0];
}

function normalizeStatus(status) {
  const value = String(status || '').toLowerCase();

  if (value.includes('resolved') || value.includes('closed')) {
    return 'Resolved';
  }

  if (value.includes('repl')) {
    return 'Replied';
  }

  if (value.includes('progress') || value.includes('working')) {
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

function getIssueKey(item) {
  return [
    item?.sourceKey || STORAGE_KEYS.ISSUES,
    item?.id || item?.issueId || 'NO_ID',
    item?.executiveId || item?.employeeId || 'EMP',
    item?.createdAt || item?.dateKey || 'DATE',
  ].join('|');
}

function normalizeAttachment(item) {
  if (!item) return null;

  if (typeof item === 'string') {
    return {
      name: item.split('/').pop() || 'Attachment',
      uri: item,
    };
  }

  return {
    name:
      item.fileName ||
      item.name ||
      item.title ||
      item.documentName ||
      'Attachment',
    uri:
      item.uri ||
      item.fileUri ||
      item.url ||
      item.path ||
      item.downloadUrl ||
      '',
    mimeType: item.mimeType || item.type || '',
    size: item.size || item.fileSize || 0,
  };
}

function normalizeIssue(item, index, sourceKey) {
  const createdAt =
    item?.createdAt ||
    item?.reportedAt ||
    item?.submittedAt ||
    item?.updatedAt ||
    item?.date ||
    new Date().toISOString();

  const executiveName =
    item?.executiveName ||
    item?.employeeName ||
    item?.reportedBy ||
    item?.reportedByName ||
    item?.name ||
    item?.userName ||
    'Executive';

  const executiveId =
    item?.executiveId ||
    item?.employeeId ||
    item?.staffId ||
    item?.reportedById ||
    item?.userId ||
    `EMP-${index + 1}`;

  const attachments = [];

  if (Array.isArray(item?.attachments)) {
    item.attachments.forEach(file => {
      const normalized = normalizeAttachment(file);
      if (normalized) attachments.push(normalized);
    });
  }

  if (item?.attachment) {
    const normalized = normalizeAttachment(item.attachment);
    if (normalized) attachments.push(normalized);
  }

  if (item?.attachmentUri) {
    attachments.push({
      name: item?.attachmentName || 'Attachment',
      uri: item.attachmentUri,
    });
  }

  const normalized = {
    id:
      item?.id ||
      item?.issueId ||
      `${sourceKey}-${executiveId}-${index}-${Date.now()}`,
    issueId:
      item?.issueId ||
      item?.id ||
      `${sourceKey}-${executiveId}-${index}`,
    executiveId,
    employeeId: executiveId,
    executiveName,
    employeeName: executiveName,
    executiveRole:
      item?.executiveRole ||
      item?.employeeRole ||
      item?.role ||
      item?.designation ||
      'CRM Executive',
    phone: item?.phone || item?.mobile || item?.contact || '',
    email: item?.email || '',
    title:
      item?.title ||
      item?.issueTitle ||
      item?.subject ||
      item?.heading ||
      'Reported Issue',
    category: item?.category || item?.type || item?.issueType || 'General',
    priority: normalizePriority(item?.priority),
    status: normalizeStatus(item?.status),
    message:
      item?.message ||
      item?.description ||
      item?.issue ||
      item?.details ||
      item?.remarks ||
      item?.reason ||
      'No issue details provided.',
    dateKey: item?.dateKey || makeDateKey(createdAt),
    createdAt,
    updatedAt: item?.updatedAt || '',
    managerNote: item?.managerNote || item?.reply || item?.latestReplyMessage || '',
    latestReply: item?.latestReply || null,
    latestReplyMessage: item?.latestReplyMessage || item?.reply || item?.managerNote || '',
    latestReplyBy: item?.latestReplyBy || '',
    latestReplyRole: item?.latestReplyRole || '',
    replies: Array.isArray(item?.replies) ? item.replies : [],
    reporterName: item?.reporterName || executiveName,
    attachments,
    sourceKey,
  };

  normalized.issueKey = getIssueKey(normalized);

  return normalized;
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
      item?.subject
  );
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

      const isTelecallerKey =
        value.includes('tm_') ||
        value.includes('tele') ||
        value.includes('crm');

      return isIssueKey && isTelecallerKey;
    });

    const finalKeys = Array.from(new Set([...ISSUE_KEYS, ...dynamicKeys])).filter(
      key => !String(key || '').toUpperCase().includes('ADMIN_')
    );
    const entries = await AsyncStorage.multiGet(finalKeys);

    const merged = [];

    try {
      const apiResult = await listManagerIssues();
      if (apiResult.ok && Array.isArray(apiResult.data)) {
        return apiResult.data
          .filter(item => hasIssueText(item) && issueMatchesManagerInbox(item, 'TELE_CALLER_MANAGER'))
          .map((item, index) => normalizeIssue(item, index, 'BACKEND_MANAGER_ISSUES'));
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
          if (hasIssueText(item) && issueMatchesManagerInbox({ ...item, sourceKey: key }, 'TELE_CALLER_MANAGER')) {
            merged.push(normalizeIssue(item, index, key));
          }
        });
      } catch (error) {
        // Wrong local-storage data ignored.
      }
    });

    const uniqueMap = new Map();

    merged.forEach(item => {
      if (!uniqueMap.has(item.issueKey)) {
        uniqueMap.set(item.issueKey, item);
      }
    });

    return Array.from(uniqueMap.values()).sort((a, b) => {
      const first = safeDate(a.createdAt)?.getTime() || 0;
      const second = safeDate(b.createdAt)?.getTime() || 0;

      return second - first;
    });
  } catch (error) {
    return [];
  }
}

function applyReviewMap(issue, reviewMap) {
  const review = reviewMap[issue.issueKey];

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
  return issue.status === filter;
}

function isResolvedIssue(issue) {
  const status = String(issue?.status || '').toLowerCase();
  return status.includes('resolved') || status.includes('closed');
}

function getStatusStyle(status) {
  if (status === 'Resolved') {
    return {
      bg: COLORS.softGreen || '#EAF8F0',
      color: COLORS.green,
      icon: 'checkmark-circle',
    };
  }

  if (status === 'In Progress') {
    return {
      bg: COLORS.softBlue || '#EAF4FF',
      color: COLORS.blue || '#0C65A8',
      icon: 'sync-circle',
    };
  }

  if (status === 'Replied') {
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
  if (priority === 'High') {
    return {
      bg: COLORS.softRed || '#FDECEC',
      color: COLORS.red || '#D92D20',
    };
  }

  if (priority === 'Low') {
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

export default function TMExecutiveIssuesScreen({ navigation }) {
  const [issues, setIssues] = useState([]);
  const [reviewMap, setReviewMap] = useState({});
  const [activeFilter, setActiveFilter] = useState('All');
  const [selected, setSelected] = useState(null);
  const [screenMode, setScreenMode] = useState('list');
  const [managerNote, setManagerNote] = useState('');
  const [chatReplies, setChatReplies] = useState([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [loading, setLoading] = useState(false);

  React.useEffect(() => {
    const unsubscribe = navigation?.addListener?.('focus', loadData);
    loadData();

    return unsubscribe;
  }, [navigation]);

  async function loadData() {
    try {
      setLoading(true);

      const [storedIssues, storedReviews] = await Promise.all([
        readExecutiveIssues(),
        readReviewMap(),
      ]);

      setIssues(storedIssues);
      setReviewMap(storedReviews);

      const finalIssues = storedIssues.map(item =>
        applyReviewMap(item, storedReviews)
      );

      setSelected(current => {
        if (current) {
          const latest = finalIssues.find(
            item => item.issueKey === current.issueKey
          );

          if (latest) {
            setManagerNote(latest.managerNote || '');
            return latest;
          }
        }

        setManagerNote(finalIssues[0]?.managerNote || '');
        return finalIssues[0] || null;
      });
    } catch (error) {
      Alert.alert('Unable to load issues', 'Please try again.');
    } finally {
      setLoading(false);
    }
  }

  const finalIssues = issues.map(item => applyReviewMap(item, reviewMap));

  const filteredIssues = finalIssues.filter(item =>
    applyFilter(item, activeFilter)
  );

  function getFilterCount(filter) {
    return finalIssues.filter(item => applyFilter(item, filter)).length;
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

    try {
      const now = new Date().toISOString();

      try {
        const replyMessage = String(noteText || '').trim();
        const backendResult = replyMessage
          ? await replyToIssue(issue.issueId || issue.id, {
              message: replyMessage,
              reply: replyMessage,
              note: replyMessage,
              status: nextStatus || issue.status,
            })
          : await updateIssueStatus(issue.issueId || issue.id, {
              status: nextStatus || issue.status,
            });

        if (backendResult && backendResult.ok === false) {
          Alert.alert('Update failed', backendResult.message || 'Unable to update this issue.');
          return;
        }
      } catch (error) {
        Alert.alert('Update failed', 'Unable to connect to server. Please try again.');
        return;
      }

      const updatedReviewMap = {
        ...reviewMap,
        [issue.issueKey]: {
          status: nextStatus || issue.status,
          updatedAt: now,
          executiveId: issue.executiveId,
          executiveName: issue.executiveName,
          title: issue.title,
          managerNote: noteText || '',
        },
      };

      await AsyncStorage.setItem(
        STORAGE_KEYS.ISSUE_REVIEWS,
        JSON.stringify(updatedReviewMap)
      );

      setReviewMap(updatedReviewMap);

      const updatedIssue = {
        ...issue,
        status: nextStatus || issue.status,
        updatedAt: now,
        managerNote: noteText || '',
      };

      setSelected(updatedIssue);
      setManagerNote('');
      await refreshIssueReplies(updatedIssue);
    } catch (error) {
      Alert.alert('Update failed', 'Unable to update this issue.');
    }
  }

  async function openAttachment(file) {
    try {
      const uri =
        file?.uri ||
        file?.fileUri ||
        file?.url ||
        file?.path ||
        file?.downloadUrl ||
        '';

      if (!uri) {
        Alert.alert('Attachment missing', 'Attachment path is not available.');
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
        const fileInfo = await FileSystem.getInfoAsync(uri);

        if (!fileInfo.exists) {
          Alert.alert(
            'File not found',
            'This attachment is not available on this device.'
          );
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

      const supported = await Linking.canOpenURL(uri);

      if (supported) {
        await Linking.openURL(uri);
      } else {
        Alert.alert('Cannot open file', 'No supported app found.');
      }
    } catch (error) {
      Alert.alert('Open failed', 'Unable to open this attachment.');
    }
  }

  function callExecutive() {
    if (!selected?.phone) {
      Alert.alert('Phone missing', 'Executive phone number is not available.');
      return;
    }

    Linking.openURL(`tel:${selected.phone}`);
  }

  function mailExecutive() {
    if (!selected?.email) {
      Alert.alert('Email missing', 'Executive email is not available.');
      return;
    }

    const subject = encodeURIComponent(`Issue Update: ${selected.title}`);
    Linking.openURL(`mailto:${selected.email}?subject=${subject}`);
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
                value={
                  selected.updatedAt ? formatDateTime(selected.updatedAt) : '-'
                }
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
                  style={localStyles.contactButton}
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
            <Ionicons name="refresh-outline" size={20} color={COLORS.green} />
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
  const color = getStatusStyle(status);

  return (
    <View style={[localStyles.statusPill, { backgroundColor: color.bg }]}>
      <Ionicons name={color.icon} size={12} color={color.color} />
      <Text style={[localStyles.statusText, { color: color.color }]}>
        {status}
      </Text>
    </View>
  );
}

function PriorityPill({ priority }) {
  const color = getPriorityStyle(priority);

  return (
    <View style={[localStyles.priorityPill, { backgroundColor: color.bg }]}>
      <Text style={[localStyles.priorityText, { color: color.color }]}>
        {priority || 'Medium'}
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

const localStyles = StyleSheet.create({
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