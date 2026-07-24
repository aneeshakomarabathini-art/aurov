


import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Modal,
  TextInput,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import AsyncStorage from '../../utils/appStorage';
import { assignMarketingPdfWork, listManagerMarketingAssignments, listMarketingExecutives } from '../../api/marketingWorkApi';


import {
  ManagerScreen,
  Card,
  Pill,
  COLORS,
  styles,
} from './MMCommon';

const STORAGE_KEYS = {
  EXECUTIVES: 'MM_EXECUTIVES',
  PDF_WORK: 'MM_PDF_WORK_ASSIGNMENTS',
  NOTIFICATIONS: 'MM_EXECUTIVE_NOTIFICATIONS',
};

const FALLBACK_EXECUTIVES = [];

const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];

function normalizeExecutive(item, index) {
  return {
    id:
      item?.id ||
      item?.employeeId ||
      item?.executiveId ||
      item?.staffId ||
      `MRK-${2045 + index}`,
    name:
      item?.name ||
      item?.employeeName ||
      item?.fullName ||
      item?.executiveName ||
      'Unnamed Executive',
    role: item?.role || item?.designation || 'Marketing Executive',
    status: item?.status || 'Active',
    phone: item?.phone || item?.mobile || '',
    email: item?.email || '',
  };
}

async function readJson(key, fallback = []) {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch (error) {
    return fallback;
  }
}

async function writeJson(key, value) {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

function cleanKey(value) {
  return String(value || '').trim().toLowerCase();
}

function getAssignmentKey(item = {}) {
  const directId = cleanKey(item.assignmentId || item.taskId || item.workId || item.reportId || item.id);
  if (directId) return `id:${directId}`;

  const person = cleanKey(item.executiveId || item.employeeId || item.executiveEmail || item.email || item.executiveName || item.employeeName);
  const title = cleanKey(item.taskTitle || item.title || item.name);
  const file = cleanKey(
    item.fileName ||
      item.pdfName ||
      item.pdf?.name ||
      item.pdf ||
      item.name ||
      item.downloadUrl ||
      item.pdfUri ||
      item.uri
  );
  const created = cleanKey(item.createdAt || item.assignedAt || item.workDate || item.dueDate);

  return `cmp:${person}:${title}:${file}:${created}`;
}

function getPdfName(item = {}) {
  return (
    item.pdfName ||
    item.fileName ||
    item.originalFileName ||
    item.pdf?.name ||
    (typeof item.pdf === 'string' ? item.pdf : '') ||
    item.name ||
    'PDF file'
  );
}

function mergeAssignments(rows = []) {
  const map = new Map();

  rows.forEach(item => {
    if (!item) return;
    const key = getAssignmentKey(item);
    const previous = map.get(key) || {};
    map.set(key, { ...previous, ...item });
  });

  return Array.from(map.values()).sort((a, b) => {
    const bTime = new Date(b.createdAt || b.assignedAt || 0).getTime() || 0;
    const aTime = new Date(a.createdAt || a.assignedAt || 0).getTime() || 0;
    return bTime - aTime;
  });
}

export default function MMAssignPDFWorkScreen({ navigation }) {
  const [executives, setExecutives] = React.useState([]);
  const [selectedExecutive, setSelectedExecutive] = React.useState(null);
  const [dropdownVisible, setDropdownVisible] = React.useState(false);

  const [taskTitle, setTaskTitle] = React.useState('Campaign Analysis');
  const [priority, setPriority] = React.useState('High');
  const [dueDate, setDueDate] = React.useState('Today');
  const [notes, setNotes] = React.useState(
    'Review campaign spend and send summary before end of day.'
  );

  const [pdfFile, setPdfFile] = React.useState(null);
  const [recentAssignments, setRecentAssignments] = React.useState([]);
  const [successMessage, setSuccessMessage] = React.useState('');

  React.useEffect(() => {
    const unsubscribe = navigation?.addListener?.('focus', loadData);
    loadData();

    return unsubscribe;
  }, [navigation]);

  async function loadData() {
    const [storedExecutives, backendExecutives, backendAssignments] = await Promise.all([
      readJson(STORAGE_KEYS.EXECUTIVES, []),
      listMarketingExecutives(),
      listManagerMarketingAssignments(),
    ]);

    const backendExecutiveList = backendExecutives.ok && Array.isArray(backendExecutives.data)
      ? backendExecutives.data.map(normalizeExecutive)
      : [];

    const localExecutiveList = storedExecutives.length > 0
      ? storedExecutives.map(normalizeExecutive)
      : [];

    const uniqueExecutiveMap = new Map();
    [...backendExecutiveList, ...localExecutiveList, ...FALLBACK_EXECUTIVES.map(normalizeExecutive)].forEach(item => {
      const key = item.email || item.id;
      if (key && !uniqueExecutiveMap.has(key)) uniqueExecutiveMap.set(key, item);
    });

    const activeExecutives = Array.from(uniqueExecutiveMap.values()).filter(
      item => String(item.status).toLowerCase() !== 'inactive'
    );

    const localAssignments = await readJson(STORAGE_KEYS.PDF_WORK, []);
    const backendAssignmentList = backendAssignments.ok && Array.isArray(backendAssignments.data)
      ? backendAssignments.data
      : [];

    const assignments = mergeAssignments([
      ...backendAssignmentList,
      ...localAssignments,
    ]);

    if (assignments.length !== localAssignments.length) {
      await writeJson(STORAGE_KEYS.PDF_WORK, assignments);
    }

    setExecutives(activeExecutives);
    setRecentAssignments(assignments);

    if (!selectedExecutive && activeExecutives.length > 0) {
      setSelectedExecutive(activeExecutives[0]);
    }
  }

  async function pickPdfFile() {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (result.canceled) return;

      const asset = result.assets?.[0];

      if (!asset) return;

      setPdfFile({
        name: asset.name || 'selected-file.pdf',
        size: asset.size || 0,
        uri: asset.uri,
        mimeType: asset.mimeType || 'application/pdf',
      });

      setSuccessMessage('');
    } catch (error) {
      setSuccessMessage('PDF upload failed. Please try again.');
    }
  }

  function formatFileSize(size) {
    if (!size) return 'PDF selected';
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  }

  async function sendPdfWork() {
    if (!selectedExecutive) {
      setSuccessMessage('Please select executive.');
      return;
    }

    if (!taskTitle.trim()) {
      setSuccessMessage('Please enter task title.');
      return;
    }

    if (!pdfFile) {
      setSuccessMessage('Please upload PDF file.');
      return;
    }

    const apiResult = await assignMarketingPdfWork({
      executiveId: selectedExecutive.id,
      executiveEmail: selectedExecutive.email,
      executiveName: selectedExecutive.name,
      title: taskTitle.trim(),
      description: notes.trim(),
      priority,
      dueDate,
      workDate: new Date().toISOString().slice(0, 10),
      pdf: pdfFile,
    });

    if (!apiResult.ok) {
      setSuccessMessage(apiResult.message || 'Unable to send PDF work to backend.');
      return;
    }

    const backendAssignment = apiResult.data || {};
    const assignmentId = backendAssignment.assignmentId || backendAssignment.id || `PDF-${Date.now()}`;

    const assignment = {
      ...backendAssignment,
      id: assignmentId,
      assignmentId,
      taskId: backendAssignment.taskId || assignmentId,
      executiveId: backendAssignment.executiveId || selectedExecutive.id,
      employeeId: backendAssignment.employeeId || selectedExecutive.id,
      executiveName: backendAssignment.executiveName || selectedExecutive.name,
      employeeName: backendAssignment.employeeName || selectedExecutive.name,
      executiveRole: selectedExecutive.role,
      taskTitle: backendAssignment.taskTitle || taskTitle.trim(),
      title: backendAssignment.title || taskTitle.trim(),
      priority: backendAssignment.priority || priority,
      dueDate: backendAssignment.dueDate || dueDate,
      notes: backendAssignment.notes || notes.trim(),
      description: backendAssignment.description || notes.trim(),
      pdf: backendAssignment.pdf || backendAssignment.fileName || pdfFile.name,
      pdfUri: backendAssignment.pdfUri || backendAssignment.downloadUrl || pdfFile.uri,
      size: backendAssignment.size || pdfFile.size || 0,
      status: backendAssignment.status || 'Assigned',
      createdAt: backendAssignment.createdAt || new Date().toISOString(),
      submittedAt: null,
      reviewedAt: null,
    };

    const oldAssignments = await readJson(STORAGE_KEYS.PDF_WORK, []);
    const updatedAssignments = mergeAssignments([assignment, ...oldAssignments]);
    await writeJson(STORAGE_KEYS.PDF_WORK, updatedAssignments);

    const oldNotifications = await readJson(STORAGE_KEYS.NOTIFICATIONS, []);
    const notification = {
      id: `NOTI-${Date.now()}`,
      executiveId: selectedExecutive.id,
      title: 'New PDF Work Assigned',
      message: `${taskTitle.trim()} assigned by Marketing Manager.`,
      pdfName: pdfFile.name,
      read: false,
      createdAt: new Date().toISOString(),
      route: 'SETaskDetails',
      workId: assignmentId,
    };

    await writeJson(STORAGE_KEYS.NOTIFICATIONS, [notification, ...oldNotifications]);

    setRecentAssignments(updatedAssignments);
    setSuccessMessage(`PDF work sent to ${selectedExecutive.name}. Marketing Executive can open this PDF now.`);

    setPdfFile(null);
    setTaskTitle('Campaign Analysis');
    setPriority('High');
    setDueDate('Today');
    setNotes('Review campaign spend and send summary before end of day.');
  }

  return (
    <ManagerScreen
      navigation={navigation}
      title="Assign PDF Work"
      subtitle="Send a work PDF to an executive and track the assignment."
      active="Work"
    >
      <ScrollView showsVerticalScrollIndicator={false}>
        <Card>
          <Text style={styles.sectionTitle}>Assign To Executive</Text>

          <TouchableOpacity
            activeOpacity={0.85}
            style={localStyles.dropdownBox}
            onPress={() => setDropdownVisible(true)}
          >
            <View style={[styles.smallIcon, { backgroundColor: COLORS.softGreen }]}>
              <Ionicons name="person-outline" size={18} color={COLORS.green} />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={localStyles.dropdownLabel}>Select Executive</Text>
              <Text style={localStyles.dropdownValue}>
                {selectedExecutive
                  ? `${selectedExecutive.name} (${selectedExecutive.id})`
                  : 'Choose Executive'}
              </Text>
            </View>

            <Ionicons name="chevron-down" size={20} color={COLORS.navy} />
          </TouchableOpacity>

          <View style={localStyles.inputGroup}>
            <Text style={localStyles.inputLabel}>Task Title</Text>
            <TextInput
              value={taskTitle}
              onChangeText={setTaskTitle}
              placeholder="Enter task title"
              placeholderTextColor={COLORS.muted}
              style={localStyles.input}
            />
          </View>

          <Text style={localStyles.inputLabel}>Priority</Text>
          <View style={localStyles.priorityRow}>
            {PRIORITIES.map(item => {
              const active = priority === item;

              return (
                <TouchableOpacity
                  key={item}
                  activeOpacity={0.85}
                  style={[
                    localStyles.priorityChip,
                    active && {
                      backgroundColor:
                        item === 'High' || item === 'Urgent'
                          ? COLORS.red
                          : item === 'Medium'
                            ? COLORS.orange
                            : COLORS.green,
                      borderColor:
                        item === 'High' || item === 'Urgent'
                          ? COLORS.red
                          : item === 'Medium'
                            ? COLORS.orange
                            : COLORS.green,
                    },
                  ]}
                  onPress={() => setPriority(item)}
                >
                  <Text
                    style={[
                      localStyles.priorityChipText,
                      active && { color: COLORS.white },
                    ]}
                  >
                    {item}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={localStyles.inputGroup}>
            <Text style={localStyles.inputLabel}>Due Date</Text>
            <TextInput
              value={dueDate}
              onChangeText={setDueDate}
              placeholder="Due date"
              placeholderTextColor={COLORS.muted}
              style={localStyles.input}
            />
          </View>
        </Card>

        <Card>
          <Text style={styles.sectionTitle}>Attach PDF</Text>

          {!pdfFile ? (
            <TouchableOpacity
              activeOpacity={0.85}
              style={localStyles.uploadBox}
              onPress={pickPdfFile}
            >
              <View style={localStyles.uploadIcon}>
                <Ionicons name="cloud-upload-outline" size={28} color={COLORS.blue} />
              </View>

              <Text style={localStyles.uploadTitle}>Upload PDF File</Text>
              <Text style={localStyles.uploadSub}>Tap here to select PDF document</Text>
            </TouchableOpacity>
          ) : (
            <View style={localStyles.pdfBox}>
              <View style={[styles.smallIcon, { backgroundColor: COLORS.softRed }]}>
                <Ionicons name="document-text" size={18} color={COLORS.red} />
              </View>

              <View style={{ flex: 1 }}>
                <Text style={localStyles.pdfName} numberOfLines={1}>
                  {pdfFile.name}
                </Text>
                <Text style={localStyles.pdfSize}>{formatFileSize(pdfFile.size)}</Text>
              </View>

              <TouchableOpacity activeOpacity={0.85} onPress={() => setPdfFile(null)}>
                <Ionicons name="close-circle-outline" size={25} color={COLORS.red} />
              </TouchableOpacity>
            </View>
          )}
        </Card>

        <Card>
          <Text style={styles.sectionTitle}>Notes Optional</Text>

          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder="Add notes for executive"
            placeholderTextColor={COLORS.muted}
            multiline
            textAlignVertical="top"
            style={localStyles.notesInput}
          />
        </Card>

        {successMessage ? (
          <View
            style={[
              localStyles.messageBox,
              {
                backgroundColor: successMessage.includes('sent')
                  ? COLORS.softGreen
                  : COLORS.softOrange,
                borderColor: successMessage.includes('sent')
                  ? COLORS.green
                  : COLORS.orange,
              },
            ]}
          >
            <Ionicons
              name={successMessage.includes('sent') ? 'checkmark-circle' : 'alert-circle'}
              size={18}
              color={successMessage.includes('sent') ? COLORS.green : COLORS.orange}
            />
            <Text style={localStyles.messageText}>{successMessage}</Text>
          </View>
        ) : null}

        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.primaryButton}
          onPress={sendPdfWork}
        >
          <Ionicons name="paper-plane-outline" size={20} color={COLORS.white} />
          <Text style={styles.primaryButtonText}>Send PDF Work</Text>
        </TouchableOpacity>

        <Card>
          <Text style={styles.sectionTitle}>Recent Assignments</Text>

          {recentAssignments.length === 0 ? (
            <Text style={localStyles.emptyText}>No PDF work assigned yet.</Text>
          ) : (
            recentAssignments.slice(0, 6).map((item, index) => (
              <RecentItem
                key={getAssignmentKey(item) || index}
                name={item.executiveName}
                task={item.taskTitle}
                priority={item.priority}
                status={item.status}
                pdfName={getPdfName(item)}
                isLast={index === recentAssignments.slice(0, 6).length - 1}
              />
            ))
          )}
        </Card>
      </ScrollView>

      <Modal
        visible={dropdownVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDropdownVisible(false)}
      >
        <TouchableOpacity
          activeOpacity={1}
          style={localStyles.modalOverlay}
          onPress={() => setDropdownVisible(false)}
        >
          <TouchableOpacity activeOpacity={1} style={localStyles.modalCard}>
            <View style={localStyles.modalHeader}>
              <Text style={localStyles.modalTitle}>Select Executive</Text>

              <TouchableOpacity onPress={() => setDropdownVisible(false)}>
                <Ionicons name="close" size={22} color={COLORS.navy} />
              </TouchableOpacity>
            </View>

            {executives.length === 0 ? (
              <View style={localStyles.emptyExecutiveBox}>
                <Ionicons name="people-outline" size={32} color={COLORS.muted} />
                <Text style={localStyles.emptyText}>
                  No executives found. Add employee first.
                </Text>
              </View>
            ) : (
              executives.map(item => (
                <TouchableOpacity
                  key={item.id}
                  activeOpacity={0.85}
                  style={[
                    localStyles.executiveItem,
                    selectedExecutive?.id === item.id && localStyles.executiveItemActive,
                  ]}
                  onPress={() => {
                    setSelectedExecutive(item);
                    setDropdownVisible(false);
                  }}
                >
                  <View style={localStyles.avatarCircle}>
                    <Text style={localStyles.avatarText}>
                      {String(item.name).charAt(0).toUpperCase()}
                    </Text>
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={localStyles.executiveName}>{item.name}</Text>
                    <Text style={localStyles.executiveMeta}>
                      {item.id} • {item.role}
                    </Text>
                  </View>

                  {selectedExecutive?.id === item.id ? (
                    <Ionicons name="checkmark-circle" size={22} color={COLORS.green} />
                  ) : (
                    <Ionicons name="chevron-forward" size={18} color={COLORS.muted} />
                  )}
                </TouchableOpacity>
              ))
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </ManagerScreen>
  );
}

function RecentItem({ name, task, priority, status, pdfName, isLast }) {
  return (
    <View
      style={[
        localStyles.recentItem,
        !isLast && {
          borderBottomWidth: 1,
          borderBottomColor: COLORS.line,
        },
      ]}
    >
      <View style={[styles.smallIcon, { backgroundColor: COLORS.softRed }]}>
        <Ionicons name="document-text" size={17} color={COLORS.red} />
      </View>

      <View style={{ flex: 1 }}>
        <Text style={localStyles.recentName}>{name}</Text>
        <Text style={localStyles.recentTask}>{task}</Text>
        {pdfName ? (
          <Text style={localStyles.recentPdf} numberOfLines={1}>
            {pdfName}
          </Text>
        ) : null}
      </View>

      <View style={localStyles.pillWrap}>
        <Pill label={priority || 'Medium'} type={priority === 'High' ? 'red' : 'orange'} />
        <Pill label={status || 'Open'} type="green" />
      </View>
    </View>
  );
}

const localStyles = StyleSheet.create({
  dropdownBox: {
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 15,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    backgroundColor: COLORS.white,
  },

  dropdownLabel: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 2,
  },

  dropdownValue: {
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: '900',
  },

  inputGroup: {
    marginTop: 14,
  },

  inputLabel: {
    color: COLORS.navy,
    fontSize: 12,
    fontWeight: '900',
    marginBottom: 8,
  },

  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 14,
    paddingHorizontal: 12,
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: '800',
    backgroundColor: COLORS.white,
  },

  priorityRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 4,
  },

  priorityChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.line,
    marginRight: 8,
    marginBottom: 8,
    backgroundColor: COLORS.white,
  },

  priorityChipText: {
    color: COLORS.navy,
    fontSize: 12,
    fontWeight: '900',
  },

  uploadBox: {
    minHeight: 132,
    borderWidth: 1.5,
    borderColor: COLORS.line,
    borderStyle: 'dashed',
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
    backgroundColor: '#FBFDFF',
  },

  uploadIcon: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.softBlue,
    marginBottom: 9,
  },

  uploadTitle: {
    color: COLORS.navy,
    fontSize: 14,
    fontWeight: '900',
  },

  uploadSub: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '700',
    marginTop: 4,
    textAlign: 'center',
  },

  pdfBox: {
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 14,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },

  pdfName: {
    color: COLORS.navy,
    fontWeight: '900',
    fontSize: 13,
  },

  pdfSize: {
    color: COLORS.muted,
    fontWeight: '700',
    marginTop: 2,
    fontSize: 11,
  },

  notesInput: {
    minHeight: 92,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 14,
    padding: 12,
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 20,
    backgroundColor: COLORS.white,
  },

  messageBox: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 11,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },

  messageText: {
    flex: 1,
    color: COLORS.navy,
    fontSize: 12,
    fontWeight: '800',
    marginLeft: 8,
    lineHeight: 18,
  },

  recentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
  },

  recentName: {
    color: COLORS.navy,
    fontWeight: '900',
    fontSize: 13,
  },

  recentTask: {
    color: COLORS.muted,
    fontWeight: '700',
    fontSize: 12,
    marginTop: 2,
  },

  recentPdf: {
    color: COLORS.blue,
    fontWeight: '800',
    fontSize: 11,
    marginTop: 2,
  },

  pillWrap: {
    alignItems: 'flex-end',
    gap: 5,
  },

  emptyText: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
    paddingVertical: 14,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(8, 43, 95, 0.28)',
    justifyContent: 'flex-end',
  },

  modalCard: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 28,
    maxHeight: '75%',
  },

  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },

  modalTitle: {
    flex: 1,
    color: COLORS.navy,
    fontSize: 16,
    fontWeight: '900',
  },

  executiveItem: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 16,
    padding: 11,
    marginBottom: 10,
    backgroundColor: COLORS.white,
  },

  executiveItemActive: {
    borderColor: COLORS.green,
    backgroundColor: COLORS.softGreen,
  },

  avatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.softBlue,
    marginRight: 10,
  },

  avatarText: {
    color: COLORS.navy,
    fontSize: 15,
    fontWeight: '900',
  },

  executiveName: {
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: '900',
  },

  executiveMeta: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },

  emptyExecutiveBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 28,
  },
});