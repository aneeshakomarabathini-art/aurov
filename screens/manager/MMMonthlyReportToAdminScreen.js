

import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '../../utils/appStorage';
import * as DocumentPicker from 'expo-document-picker';
import ApprovedCompletedWorksCard from '../../components/ApprovedCompletedWorksCard';

import { useApp } from '../../context/AppContext';

import {
  ManagerScreen,
  Card,
  Avatar,
  Pill,
  ProgressBar,
  COLORS,
  styles,
  statusColor,
} from './MMCommon';

import {
  REPORT_PERIODS,
  getReportPeriodLabel,
  loadManagerPdfReports,
  openManagerPdfReport,
  saveSelectedManagerPdfReport,
} from '../../utils/managerPdfReports';

const STORAGE_KEYS = {
  EXECUTIVES: 'MM_EXECUTIVES',
  PDF_WORK: 'MM_PDF_WORK_ASSIGNMENTS',
  MANAGER_UPLOADS: 'MM_DAILY_EMPLOYEE_PDF_UPLOADS',
  EXECUTIVE_SUBMISSIONS: 'ME_SUBMITTED_COMPLETED_WORKS',
  ADMIN_REPORTS: 'ADMIN_MARKETING_MONTHLY_REPORTS',
  MANAGER_REPORTS: 'MM_MONTHLY_REPORTS_TO_ADMIN',
  ADMIN_NOTIFICATIONS: 'ADMIN_NOTIFICATIONS',
  MANAGER_NOTIFICATIONS: 'MM_MANAGER_NOTIFICATIONS',
};

function cleanText(value, fallback = '') {
  if (value === null || value === undefined) return fallback;
  const text = String(value).trim();
  return text || fallback;
}

function extractArrayPayload(parsed) {
  if (Array.isArray(parsed)) return parsed;

  if (!parsed || typeof parsed !== 'object') return [];

  const possibleArrays = [
    parsed.items,
    parsed.data,
    parsed.records,
    parsed.employees,
    parsed.executives,
    parsed.assignments,
    parsed.tasks,
    parsed.uploads,
    parsed.submissions,
    parsed.dailyUploads,
    parsed.reports,
    parsed.notifications,
  ].filter(Array.isArray);

  if (possibleArrays.length === 0) return [];

  return possibleArrays.sort((a, b) => b.length - a.length)[0];
}

async function readJsonArray(key) {
  try {
    const raw = await AsyncStorage.getItem(key);

    if (!raw) return [];

    const parsed = JSON.parse(raw);
    const rows = extractArrayPayload(parsed);

    return Array.isArray(rows) ? rows : [];
  } catch (error) {
    return [];
  }
}

async function writeJsonArray(key, rows) {
  try {
    await AsyncStorage.setItem(
      key,
      JSON.stringify(Array.isArray(rows) ? rows : [])
    );
  } catch (error) {
    // Silent fail to avoid UI crash.
  }
}

function getEmployeeId(employee, index = 0) {
  return cleanText(
    employee?.employeeId ||
      employee?.id ||
      employee?.executiveId ||
      employee?.staffId ||
      employee?.loginId ||
      employee?.email,
    `EMP-${index + 1}`
  );
}

function normalizeEmployee(employee = {}, index = 0) {
  const id = getEmployeeId(employee, index);

  const name = cleanText(
    employee.name ||
      employee.employeeName ||
      employee.fullName ||
      employee.executiveName,
    'Unnamed Executive'
  );

  const role = cleanText(
    employee.role || employee.designation,
    'Marketing Executive'
  );

  const department = cleanText(employee.department, 'Marketing');

  const status =
    employee.active === false
      ? 'Inactive'
      : cleanText(employee.status, 'Active');

  return {
    ...employee,
    id,
    employeeId: id,
    executiveId: cleanText(employee.executiveId || id, id),
    staffId: cleanText(employee.staffId || id, id),
    loginId: cleanText(employee.loginId || id, id),

    name,
    employeeName: cleanText(employee.employeeName || name, name),
    executiveName: cleanText(employee.executiveName || name, name),

    email: cleanText(employee.email, ''),
    phone: cleanText(employee.phone || employee.mobile, ''),
    mobile: cleanText(employee.mobile || employee.phone, ''),

    role,
    department,
    designation: cleanText(employee.designation || role, 'Marketing Executive'),
    status,
    active: status.toLowerCase() !== 'inactive',

    avatar: employee.avatar || employee.photo || employee.image || '',
    createdAt: employee.createdAt || '',
    updatedAt: employee.updatedAt || '',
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
    const employee = normalizeEmployee(item, index);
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

function safeDate(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
}

function getMonthKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function getMonthLabel(date = new Date()) {
  return date.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

function isInCurrentMonth(value) {
  const date = safeDate(value);

  if (!date) return false;

  const now = new Date();

  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth()
  );
}

function getTaskDate(item) {
  return (
    item?.createdAt ||
    item?.assignedAt ||
    item?.submittedAt ||
    item?.uploadedAt ||
    item?.reviewedAt ||
    item?.dueDate ||
    item?.date ||
    null
  );
}

function getEmployeeIdFromWork(item) {
  return cleanText(
    item?.employeeId ||
      item?.executiveId ||
      item?.staffId ||
      item?.assignedEmployeeId ||
      item?.assignedToId ||
      item?.uploadedById,
    ''
  );
}

function getEmployeeNameFromWork(item) {
  return cleanText(
    item?.employeeName ||
      item?.executiveName ||
      item?.assignedEmployeeName ||
      item?.assignedToName ||
      item?.uploadedBy ||
      item?.uploadedByName ||
      item?.name,
    ''
  );
}

function isSameEmployee(record, employee) {
  const employeeId = employee?.employeeId || employee?.id || employee?.executiveId;
  const employeeName = employee?.name || employee?.employeeName || employee?.executiveName;

  const recordId = getEmployeeIdFromWork(record);
  const recordName = getEmployeeNameFromWork(record);

  return (
    (!!employeeId && recordId === employeeId) ||
    (!!employeeName && recordName === employeeName)
  );
}

function isCompletedStatus(status) {
  const value = String(status || '').toLowerCase();

  return (
    value.includes('submitted') ||
    value.includes('uploaded') ||
    value.includes('completed') ||
    value.includes('approved') ||
    value.includes('done')
  );
}

function getWorkKey(item, index = 0) {
  return cleanText(
    item?.id ||
      item?.taskId ||
      item?.assignmentId ||
      item?.workId ||
      item?.submissionId ||
      item?.uploadId,
    `WORK-${index}`
  );
}

function mergeUniqueWork(rows) {
  const map = new Map();

  rows.filter(Boolean).forEach((item, index) => {
    const key = getWorkKey(item, index);

    if (!map.has(key)) {
      map.set(key, item);
    } else {
      map.set(key, {
        ...map.get(key),
        ...item,
      });
    }
  });

  return Array.from(map.values());
}

function getReportKey(employeeId, monthKey) {
  return `${monthKey}-${employeeId}`;
}

function reportAlreadySent(savedReports, employeeId, monthKey) {
  const key = getReportKey(employeeId, monthKey);

  return savedReports.some(item => {
    const savedKey =
      item.reportKey ||
      getReportKey(item.employeeId || item.executiveId || item.id, item.monthKey);

    return savedKey === key;
  });
}

function getReportStatus(row) {
  if (row.sent) return 'Sent';
  if (row.tasks === 0 && row.submissions === 0) return 'No Work';
  return 'Ready';
}

function getReportStatusType(status) {
  if (status === 'Sent') return 'blue';
  if (status === 'Ready') return 'green';
  if (status === 'No Work') return 'gray';

  return statusColor(status);
}

function safeNavigate(navigation, routeName, params = {}) {
  if (!navigation?.navigate || !routeName) return;

  try {
    navigation.navigate(routeName, params);
  } catch (error) {
    // Avoid navigation crash.
  }
}

function getPickedPdfAsset(result) {
  if (!result || result.canceled) return null;
  if (Array.isArray(result.assets) && result.assets.length > 0) return result.assets[0];
  return result;
}

function trimReportFileName(value) {
  const text = String(value || '').trim();
  if (!text) return 'No PDF selected';
  return text.length > 34 ? `${text.slice(0, 16)}...${text.slice(-14)}` : text;
}

export default function MMMonthlyReportToAdminScreen({ navigation }) {
  const app = useApp();

  const [storageExecutives, setStorageExecutives] = useState([]);
  const [storageAssignments, setStorageAssignments] = useState([]);
  const [storageSubmissions, setStorageSubmissions] = useState([]);
  const [savedReports, setSavedReports] = useState([]);
  const [pdfReports, setPdfReports] = useState([]);
  const [reportPeriodType, setReportPeriodType] = useState('monthly');
  const [selectedReportPdf, setSelectedReportPdf] = useState(null);
  const [sending, setSending] = useState(false);
  const [sendingPdfReport, setSendingPdfReport] = useState(false);
  const [message, setMessage] = useState('');

  const monthDate = new Date();
  const monthKey = getMonthKey(monthDate);
  const monthLabel = getMonthLabel(monthDate);

  const loadData = useCallback(async () => {
    const [
      executiveRows,
      assignmentRows,
      managerUploads,
      executiveSubmissions,
      reports,
      managerPdfReports,
    ] = await Promise.all([
      readJsonArray(STORAGE_KEYS.EXECUTIVES),
      readJsonArray(STORAGE_KEYS.PDF_WORK),
      readJsonArray(STORAGE_KEYS.MANAGER_UPLOADS),
      readJsonArray(STORAGE_KEYS.EXECUTIVE_SUBMISSIONS),
      readJsonArray(STORAGE_KEYS.MANAGER_REPORTS),
      loadManagerPdfReports('MARKETING'),
    ]);

    setStorageExecutives(executiveRows);
    setStorageAssignments(assignmentRows);
    setStorageSubmissions([...managerUploads, ...executiveSubmissions]);
    setSavedReports(reports);
    setPdfReports(managerPdfReports);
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
    const contextSubmissions = Array.isArray(app?.submittedWorks)
      ? app.submittedWorks
      : [];
    const contextDailyUploads = Array.isArray(app?.dailyUploads)
      ? app.dailyUploads
      : [];

    const executives = mergeUniqueEmployees([
      ...contextEmployees,
      ...storageExecutives,
    ]);

    const assignments = mergeUniqueWork([
      ...contextAssignments,
      ...storageAssignments,
    ]);

    const submissions = mergeUniqueWork([
      ...contextSubmissions,
      ...contextDailyUploads,
      ...storageSubmissions,
    ]);

    return {
      executives,
      assignments,
      submissions,
    };
  }, [
    app?.employees,
    app?.workAssignments,
    app?.submittedWorks,
    app?.dailyUploads,
    storageExecutives,
    storageAssignments,
    storageSubmissions,
  ]);

  const reportRows = useMemo(() => {
    return liveData.executives
      .map(employee => {
        const monthAssignments = liveData.assignments.filter(
          item => isSameEmployee(item, employee) && isInCurrentMonth(getTaskDate(item))
        );

        const monthSubmissions = liveData.submissions.filter(
          item => isSameEmployee(item, employee) && isInCurrentMonth(getTaskDate(item))
        );

        const completedAssignments = monthAssignments.filter(item =>
          isCompletedStatus(item.status || item.reviewStatus)
        );

        const tasks = monthAssignments.length;
        const submissions = monthSubmissions.length;
        const completed = Math.max(completedAssignments.length, submissions);

        const score =
          tasks === 0
            ? submissions > 0
              ? 100
              : 0
            : Math.min(100, Math.round((completed / tasks) * 100));

        const sent = reportAlreadySent(
          savedReports,
          employee.employeeId,
          monthKey
        );

        return {
          employee,
          employeeId: employee.employeeId,
          name: employee.name,
          avatar: employee.avatar || employee.name,
          tasks,
          submissions,
          completed,
          score,
          sent,
          status: getReportStatus({
            tasks,
            submissions,
            sent,
          }),
        };
      })
      .sort((a, b) => b.score - a.score);
  }, [liveData, monthKey, savedReports]);

  const readyRows = reportRows.filter(item => item.status === 'Ready');
  const sentRows = reportRows.filter(item => item.status === 'Sent');

  const summary = useMemo(() => {
    const totalTasks = reportRows.reduce((sum, item) => sum + item.tasks, 0);
    const totalCompleted = reportRows.reduce((sum, item) => sum + item.completed, 0);
    const avgScore =
      reportRows.length === 0
        ? 0
        : Math.round(
            reportRows.reduce((sum, item) => sum + item.score, 0) /
              reportRows.length
          );

    return {
      totalExecutives: reportRows.length,
      totalTasks,
      totalCompleted,
      avgScore,
      ready: readyRows.length,
      sent: sentRows.length,
    };
  }, [readyRows.length, reportRows, sentRows.length]);

  function showMessage(text) {
    setMessage(text);

    setTimeout(() => {
      setMessage('');
    }, 1800);
  }

  async function saveReportsToStorage(newReports) {
    const oldManagerReports = await readJsonArray(STORAGE_KEYS.MANAGER_REPORTS);
    const oldAdminReports = await readJsonArray(STORAGE_KEYS.ADMIN_REPORTS);

    const mergedManagerReports = [
      ...newReports,
      ...oldManagerReports.filter(oldItem => {
        const oldKey =
          oldItem.reportKey ||
          getReportKey(oldItem.employeeId || oldItem.executiveId, oldItem.monthKey);

        return !newReports.some(item => item.reportKey === oldKey);
      }),
    ];

    const mergedAdminReports = [
      ...newReports,
      ...oldAdminReports.filter(oldItem => {
        const oldKey =
          oldItem.reportKey ||
          getReportKey(oldItem.employeeId || oldItem.executiveId, oldItem.monthKey);

        return !newReports.some(item => item.reportKey === oldKey);
      }),
    ];

    await writeJsonArray(STORAGE_KEYS.MANAGER_REPORTS, mergedManagerReports);
    await writeJsonArray(STORAGE_KEYS.ADMIN_REPORTS, mergedAdminReports);

    setSavedReports(mergedManagerReports);
  }

  async function addReportNotifications(newReports) {
    const oldAdminNotifications = await readJsonArray(STORAGE_KEYS.ADMIN_NOTIFICATIONS);
    const oldManagerNotifications = await readJsonArray(STORAGE_KEYS.MANAGER_NOTIFICATIONS);

    const createdAt = new Date().toISOString();

    const adminNotification = {
      id: `ADMIN-MM-REPORT-${Date.now()}`,
      title: 'Marketing Monthly Report Received',
      message: `${newReports.length} executive monthly performance reports received for ${monthLabel}.`,
      category: 'Monthly Report',
      relatedType: 'MARKETING_MONTHLY_REPORT',
      relatedId: monthKey,
      route: 'AdminMarketingMonthlyReports',
      read: false,
      icon: 'document-text-outline',
      createdAt,
    };

    const managerNotification = {
      id: `MM-REPORT-${Date.now()}`,
      title: 'Monthly Report Sent',
      message: `${newReports.length} executive reports sent to Admin for ${monthLabel}.`,
      category: 'Monthly Report',
      relatedType: 'MARKETING_MONTHLY_REPORT',
      relatedId: monthKey,
      route: 'MMMonthlyReportToAdmin',
      read: false,
      icon: 'paper-plane-outline',
      createdAt,
    };

    await writeJsonArray(STORAGE_KEYS.ADMIN_NOTIFICATIONS, [
      adminNotification,
      ...oldAdminNotifications,
    ]);

    await writeJsonArray(STORAGE_KEYS.MANAGER_NOTIFICATIONS, [
      managerNotification,
      ...oldManagerNotifications,
    ]);

    if (app?.addNotification) {
      await app.addNotification(managerNotification);
    }
  }

  async function pickReportPdf() {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
        multiple: false,
      });

      const asset = getPickedPdfAsset(result);
      if (!asset) return;

      setSelectedReportPdf(asset);
      showMessage(`${asset.name || 'PDF'} selected.`);
    } catch (error) {
      showMessage('Unable to select PDF. Please try again.');
    }
  }

  async function openSentPdfReport(item) {
    try {
      await openManagerPdfReport(item);
    } catch (error) {
      showMessage(error?.message || 'Unable to open this PDF. Please select and send it again.');
    }
  }

  async function sendSelectedPdfReport() {
    if (!selectedReportPdf) {
      showMessage('Please select a PDF before sending.');
      return;
    }

    setSendingPdfReport(true);

    try {
      const report = await saveSelectedManagerPdfReport({
        departmentType: 'MARKETING',
        periodType: reportPeriodType,
        file: selectedReportPdf,
        managerName: 'Marketing Manager',
      });

      setSelectedReportPdf(null);
      setPdfReports(await loadManagerPdfReports('MARKETING'));
      showMessage(`${getReportPeriodLabel(report.periodType)} PDF report sent to Operation Head.`);
    } catch (error) {
      showMessage('Unable to send PDF report right now.');
    } finally {
      setSendingPdfReport(false);
    }
  }

  async function sendReportsToAdmin() {
    if (reportRows.length === 0) {
      showMessage('No executives found to create monthly report.');
      return;
    }

    const rowsToSend = reportRows.filter(item => item.status !== 'Sent');

    if (rowsToSend.length === 0) {
      showMessage('All monthly reports are already sent.');
      return;
    }

    setSending(true);

    try {
      const createdAt = new Date().toISOString();

      const newReports = rowsToSend.map(item => ({
        id: `MMR-${monthKey}-${item.employeeId}`,
        reportKey: getReportKey(item.employeeId, monthKey),
        monthKey,
        monthLabel,
        employeeId: item.employeeId,
        executiveId: item.employeeId,
        employeeName: item.name,
        executiveName: item.name,
        role: item.employee.role || 'Marketing Executive',
        department: item.employee.department || 'Marketing',
        tasks: item.tasks,
        submissions: item.submissions,
        completed: item.completed,
        avgScore: item.score,
        score: item.score,
        status: 'Sent',
        sentTo: 'Admin',
        sentBy: 'Marketing Manager',
        sentAt: createdAt,
        createdAt,
      }));

      await saveReportsToStorage(newReports);
      await addReportNotifications(newReports);

      if (app?.sendMonthlyReportsToAdmin) {
        await app.sendMonthlyReportsToAdmin(newReports);
      } else if (app?.addAdminReports) {
        await app.addAdminReports(newReports);
      }

      showMessage(`${newReports.length} monthly reports sent to Admin.`);
    } catch (error) {
      showMessage('Unable to send report right now.');
    } finally {
      setSending(false);
    }
  }

  return (
    <ManagerScreen
      navigation={navigation}
      title="Monthly Report to Admin"
      subtitle={`Send each executive's real monthly performance report for ${monthLabel}.`}
      active="Reports"
    >
      {!!message ? (
        <View style={localStyles.messageBox}>
          <Ionicons name="information-circle-outline" size={18} color={COLORS.green} />
          <Text style={localStyles.messageText}>{message}</Text>
        </View>
      ) : null}

      <Card>
        <Text style={styles.sectionTitle}>Send PDF Report</Text>
        <Text style={localStyles.uploadHelpText}>
          Select a PDF and send it as a daily, weekly, or monthly Marketing Manager report. Operation Head and MD can view it in Marketing System.
        </Text>

        <View style={localStyles.uploadPeriodRow}>
          {REPORT_PERIODS.map(item => (
            <TouchableOpacity
              key={item.key}
              activeOpacity={0.85}
              style={[
                localStyles.uploadPeriodBtn,
                reportPeriodType === item.key && localStyles.uploadPeriodBtnActive,
              ]}
              onPress={() => setReportPeriodType(item.key)}
            >
              <Text
                style={[
                  localStyles.uploadPeriodText,
                  reportPeriodType === item.key && localStyles.uploadPeriodTextActive,
                ]}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
          activeOpacity={0.85}
          style={localStyles.pdfPicker}
          onPress={pickReportPdf}
        >
          <View style={localStyles.pdfIconSmall}>
            <Ionicons name="document-text-outline" size={24} color={COLORS.red} />
            <Text style={localStyles.pdfMiniText}>PDF</Text>
          </View>

          <View style={localStyles.pdfPickerInfo}>
            <Text style={localStyles.pdfPickerTitle}>
              {trimReportFileName(selectedReportPdf?.name)}
            </Text>
            <Text style={localStyles.pdfPickerSub}>
              {selectedReportPdf ? 'Tap to change selected PDF' : 'Tap here to choose PDF'}
            </Text>
          </View>

          <Ionicons name="cloud-upload-outline" size={23} color={COLORS.blue} />
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          style={[
            styles.primaryButton,
            localStyles.sendButton,
            (!selectedReportPdf || sendingPdfReport) && localStyles.disabledButton,
          ]}
          onPress={sendSelectedPdfReport}
          disabled={!selectedReportPdf || sendingPdfReport}
        >
          <Ionicons
            name={sendingPdfReport ? 'hourglass-outline' : 'paper-plane-outline'}
            size={20}
            color={COLORS.white}
          />
          <Text style={styles.primaryButtonText}>
            {sendingPdfReport ? 'Sending...' : `Send ${getReportPeriodLabel(reportPeriodType)} PDF`}
          </Text>
        </TouchableOpacity>
      </Card>

      {pdfReports.length > 0 ? (
        <Card>
          <Text style={styles.sectionTitle}>Sent PDF Reports</Text>
          {pdfReports.slice(0, 5).map((item, index) => (
            <View
              key={item.id || `${item.fileName}-${index}`}
              style={[
                localStyles.sentPdfRow,
                index !== pdfReports.slice(0, 5).length - 1 && localStyles.sentPdfDivider,
              ]}
            >
              <View style={localStyles.pdfIconTiny}>
                <Ionicons name="document-text-outline" size={19} color={COLORS.red} />
              </View>
              <View style={localStyles.sentPdfInfo}>
                <Text style={localStyles.sentPdfTitle} numberOfLines={1}>
                  {item.fileName || item.title}
                </Text>
                <Text style={localStyles.sentPdfMeta} numberOfLines={1}>
                  {item.date} • {item.size || 'PDF file'}
                </Text>
              </View>
              <View style={localStyles.sentPdfActions}>
                <Pill
                  label={getReportPeriodLabel(item.periodType)}
                  type={item.periodType === 'daily' ? 'blue' : item.periodType === 'weekly' ? 'orange' : 'green'}
                />
                <TouchableOpacity
                  activeOpacity={0.8}
                  style={localStyles.openPdfBtn}
                  onPress={() => openSentPdfReport(item)}
                >
                  <Ionicons name="open-outline" size={15} color={COLORS.blue} />
                  <Text style={localStyles.openPdfText}>Open</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </Card>
      ) : null}

      <ApprovedCompletedWorksCard
        colors={COLORS}
        departmentLabel="Marketing"
      />

      <View style={localStyles.summaryGrid}>
        <SummaryBox
          icon="people-outline"
          label="Executives"
          value={summary.totalExecutives}
          color={COLORS.blue}
          bg={COLORS.softBlue}
        />

        <SummaryBox
          icon="document-text-outline"
          label="Tasks"
          value={summary.totalTasks}
          color={COLORS.purple}
          bg={COLORS.softPurple}
        />

        <SummaryBox
          icon="checkmark-circle-outline"
          label="Completed"
          value={summary.totalCompleted}
          color={COLORS.green}
          bg={COLORS.softGreen}
        />

        <SummaryBox
          icon="bar-chart-outline"
          label="Avg"
          value={`${summary.avgScore}%`}
          color={COLORS.orange}
          bg={COLORS.softOrange}
        />
      </View>

      <Card>
        <View style={localStyles.cardTitleRow}>
          <Text style={styles.sectionTitle}>Executive Reports</Text>

          <TouchableOpacity
            activeOpacity={0.85}
            style={localStyles.refreshBtn}
            onPress={loadData}
          >
            <Ionicons name="refresh-outline" size={18} color={COLORS.green} />
          </TouchableOpacity>
        </View>

        <View style={localStyles.tableHeader}>
          <Text style={[localStyles.tableHeadText, { flex: 1.6 }]}>Executive</Text>
          <Text style={[localStyles.tableHeadText, { flex: 0.8, textAlign: 'center' }]}>Tasks</Text>
          <Text style={[localStyles.tableHeadText, { flex: 0.9, textAlign: 'center' }]}>Score</Text>
          <Text style={[localStyles.tableHeadText, { flex: 1.1, textAlign: 'center' }]}>Status</Text>
        </View>

        {reportRows.length === 0 ? (
          <View style={localStyles.emptyBox}>
            <Ionicons name="document-text-outline" size={30} color={COLORS.muted} />
            <Text style={localStyles.emptyTitle}>No reports available</Text>
            <Text style={localStyles.emptyText}>
              Add marketing executives and assign PDF work to generate monthly reports.
            </Text>
          </View>
        ) : (
          reportRows.map((item, index) => (
            <TouchableOpacity
              key={item.employeeId}
              activeOpacity={0.85}
              style={[
                localStyles.reportRow,
                index === reportRows.length - 1 && localStyles.reportRowLast,
              ]}
              onPress={() =>
                safeNavigate(navigation, 'MMExecutivePerformance', {
                  executiveId: item.employeeId,
                })
              }
            >
              <View style={localStyles.executiveCol}>
                <Avatar label={item.avatar || item.name} size={38} />

                <View style={localStyles.executiveInfo}>
                  <Text style={localStyles.executiveName} numberOfLines={1}>
                    {item.name}
                  </Text>

                  <Text style={localStyles.executiveMeta} numberOfLines={1}>
                    {item.completed}/{item.tasks} completed
                  </Text>

                  <View style={localStyles.progressWrap}>
                    <ProgressBar value={item.score} color={COLORS.green} />
                  </View>
                </View>
              </View>

              <Text style={localStyles.tasksText}>{item.tasks}</Text>

              <Text style={localStyles.scoreText}>{item.score}%</Text>

              <View style={localStyles.statusWrap}>
                <Pill
                  label={item.status}
                  type={getReportStatusType(item.status)}
                />
              </View>
            </TouchableOpacity>
          ))
        )}
      </Card>

      <Card>
        <View style={localStyles.adminCardRow}>
          <View style={localStyles.adminTextWrap}>
            <Text style={styles.sectionTitle}>Admin Submission</Text>

            <Text style={localStyles.adminText}>
              {summary.ready > 0
                ? `${summary.ready} reports are ready to send to Admin.`
                : summary.sent > 0
                  ? 'All current monthly reports are already sent to Admin.'
                  : 'Create work assignments and submissions to prepare reports.'}
            </Text>

            <View style={localStyles.adminStatsRow}>
              <SmallInfo label="Ready" value={summary.ready} color={COLORS.green} />
              <SmallInfo label="Sent" value={summary.sent} color={COLORS.blue} />
            </View>

            <TouchableOpacity
              activeOpacity={0.85}
              style={[
                styles.primaryButton,
                localStyles.sendButton,
                sending && localStyles.disabledButton,
              ]}
              onPress={sendReportsToAdmin}
              disabled={sending}
            >
              <Ionicons
                name={sending ? 'hourglass-outline' : 'paper-plane-outline'}
                size={20}
                color={COLORS.white}
              />
              <Text style={styles.primaryButtonText}>
                {sending ? 'Sending...' : 'Send Report'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={localStyles.reportIconBox}>
            <Ionicons
              name="document-text-outline"
              size={44}
              color={COLORS.purple}
            />

            <View style={localStyles.uploadBadge}>
              <Ionicons name="arrow-up" size={24} color={COLORS.white} />
            </View>
          </View>
        </View>
      </Card>

      {summary.sent > 0 ? (
        <View style={localStyles.successCard}>
          <Ionicons
            name="checkmark-circle-outline"
            size={24}
            color={COLORS.green}
          />

          <View style={localStyles.successTextWrap}>
            <Text style={localStyles.successTitle}>
              {summary.sent} monthly reports sent successfully.
            </Text>

            <Text style={localStyles.successSub}>
              Admin can review these reports from Admin monthly reports storage.
            </Text>
          </View>
        </View>
      ) : null}
    </ManagerScreen>
  );
}

function SummaryBox({ icon, label, value, color, bg }) {
  return (
    <View style={localStyles.summaryBox}>
      <View style={[localStyles.summaryIcon, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>

      <Text style={localStyles.summaryValue}>{value}</Text>
      <Text style={localStyles.summaryLabel}>{label}</Text>
    </View>
  );
}

function SmallInfo({ label, value, color }) {
  return (
    <View style={localStyles.smallInfo}>
      <Text style={localStyles.smallLabel}>{label}</Text>
      <Text style={[localStyles.smallValue, { color }]}>{value}</Text>
    </View>
  );
}

const localStyles = StyleSheet.create({
  messageBox: {
    borderWidth: 1,
    borderColor: '#BCEBD1',
    backgroundColor: COLORS.softGreen,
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

  uploadHelpText: {
    color: COLORS.muted,
    fontWeight: '700',
    fontSize: 12.5,
    lineHeight: 20,
    marginTop: 4,
  },

  uploadPeriodRow: {
    flexDirection: 'row',
    marginTop: 14,
  },

  uploadPeriodBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    marginRight: 8,
  },

  uploadPeriodBtnActive: {
    backgroundColor: COLORS.softGreen,
    borderColor: COLORS.green,
  },

  uploadPeriodText: {
    color: COLORS.muted,
    fontWeight: '900',
    fontSize: 12,
  },

  uploadPeriodTextActive: {
    color: COLORS.green,
  },

  pdfPicker: {
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 18,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    backgroundColor: '#F8FAFC',
  },

  pdfIconSmall: {
    width: 48,
    height: 54,
    borderRadius: 14,
    backgroundColor: COLORS.softRed,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },

  pdfMiniText: {
    color: COLORS.red,
    fontSize: 9,
    fontWeight: '900',
    marginTop: 1,
  },

  pdfPickerInfo: {
    flex: 1,
  },

  pdfPickerTitle: {
    color: COLORS.navy,
    fontWeight: '900',
    fontSize: 14,
  },

  pdfPickerSub: {
    color: COLORS.muted,
    fontWeight: '700',
    fontSize: 12,
    marginTop: 4,
  },

  sentPdfRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },

  sentPdfDivider: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },

  pdfIconTiny: {
    width: 36,
    height: 36,
    borderRadius: 13,
    backgroundColor: COLORS.softRed,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  sentPdfInfo: {
    flex: 1,
    paddingRight: 8,
  },

  sentPdfTitle: {
    color: COLORS.navy,
    fontWeight: '900',
    fontSize: 12.5,
  },

  sentPdfMeta: {
    color: COLORS.muted,
    fontWeight: '700',
    fontSize: 11,
    marginTop: 2,
  },
  sentPdfActions: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    marginLeft: 6,
  },

  openPdfBtn: {
    marginTop: 6,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: COLORS.softBlue,
    flexDirection: 'row',
    alignItems: 'center',
  },

  openPdfText: {
    color: COLORS.blue,
    fontWeight: '900',
    fontSize: 11,
    marginLeft: 3,
  },


  summaryGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 14,
  },

  summaryBox: {
    width: '23.5%',
    minHeight: 96,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },

  summaryIcon: {
    width: 38,
    height: 38,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 7,
  },

  summaryValue: {
    color: COLORS.navy,
    fontSize: 18,
    fontWeight: '900',
  },

  summaryLabel: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: '800',
    marginTop: 2,
    textAlign: 'center',
  },

  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },

  refreshBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },

  tableHeader: {
    flexDirection: 'row',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },

  tableHeadText: {
    color: COLORS.muted,
    fontWeight: '900',
    fontSize: 11,
  },

  reportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },

  reportRowLast: {
    borderBottomWidth: 0,
  },

  executiveCol: {
    flex: 1.6,
    flexDirection: 'row',
    alignItems: 'center',
  },

  executiveInfo: {
    flex: 1,
    paddingRight: 6,
  },

  executiveName: {
    color: COLORS.navy,
    fontWeight: '900',
    fontSize: 12.5,
  },

  executiveMeta: {
    color: COLORS.muted,
    fontWeight: '700',
    fontSize: 10,
    marginTop: 2,
  },

  progressWrap: {
    marginTop: 6,
    width: '88%',
  },

  tasksText: {
    flex: 0.8,
    textAlign: 'center',
    color: COLORS.navy,
    fontWeight: '900',
    fontSize: 16,
  },

  scoreText: {
    flex: 0.9,
    textAlign: 'center',
    color: COLORS.navy,
    fontWeight: '900',
    fontSize: 15,
  },

  statusWrap: {
    flex: 1.1,
    alignItems: 'center',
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

  adminCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  adminTextWrap: {
    flex: 1,
  },

  adminText: {
    color: COLORS.muted,
    fontWeight: '700',
    lineHeight: 20,
    fontSize: 12.5,
  },

  adminStatsRow: {
    flexDirection: 'row',
    marginTop: 12,
  },

  smallInfo: {
    minWidth: 72,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginRight: 8,
    backgroundColor: '#F8FAFC',
  },

  smallLabel: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: '800',
  },

  smallValue: {
    fontSize: 17,
    fontWeight: '900',
    marginTop: 2,
  },

  sendButton: {
    marginTop: 14,
    width: 190,
    backgroundColor: COLORS.green,
    marginBottom: 0,
  },

  disabledButton: {
    opacity: 0.65,
  },

  reportIconBox: {
    width: 96,
    height: 112,
    borderRadius: 18,
    backgroundColor: COLORS.softPurple,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },

  uploadBadge: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
  },

  successCard: {
    backgroundColor: COLORS.softGreen,
    borderColor: '#BCEBD1',
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },

  successTextWrap: {
    flex: 1,
    marginLeft: 10,
  },

  successTitle: {
    color: COLORS.green,
    fontWeight: '900',
  },

  successSub: {
    color: COLORS.muted,
    fontWeight: '700',
    marginTop: 3,
    lineHeight: 18,
    fontSize: 12,
  },
});