

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '../../utils/appStorage';

import { useApp } from '../../context/AppContext';
import { listMarketingExecutives } from '../../api/marketingWorkApi';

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

const STORAGE_KEYS = {
  EXECUTIVES: 'MM_EXECUTIVES',
  PDF_WORK: 'MM_PDF_WORK_ASSIGNMENTS',
  MANAGER_UPLOADS: 'MM_DAILY_EMPLOYEE_PDF_UPLOADS',
  EXECUTIVE_SUBMISSIONS: 'ME_SUBMITTED_COMPLETED_WORKS',
};

const EMPLOYEE_STORAGE_KEYS = [
  'MM_EXECUTIVES',
  'APP_EMPLOYEES',
  'AUROV_EMPLOYEES',
  'EMPLOYEES',
  'STAFF_EMPLOYEES',
  'CREATED_EMPLOYEES',
];

const STATUS_TABS = ['All', 'Active', 'Inactive'];

function cleanText(value, fallback = '') {
  if (value === null || value === undefined) return fallback;

  if (typeof value === 'string') {
    const text = value.trim();
    return text || fallback;
  }

  if (typeof value === 'number') return String(value);
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';

  if (typeof value === 'object') {
    return cleanText(
      value.name ||
        value.employeeName ||
        value.executiveName ||
        value.fullName ||
        value.title ||
        value.label ||
        value.fileName ||
        value.employeeId ||
        value.id,
      fallback
    );
  }

  return String(value);
}

function extractArrayPayload(parsed) {
  if (Array.isArray(parsed)) return parsed;

  if (!parsed || typeof parsed !== 'object') return [];

  const possibleArrays = [
    parsed.employees,
    parsed.executives,
    parsed.items,
    parsed.data,
    parsed.records,
    parsed.assignments,
    parsed.tasks,
    parsed.submissions,
    parsed.uploads,
    parsed.dailyUploads,
    parsed.staff,
    parsed.users,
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

async function readEmployeesFromAllKeys() {
  const allRows = [];

  for (const key of EMPLOYEE_STORAGE_KEYS) {
    const rows = await readJsonArray(key);

    rows.forEach((item, index) => {
      allRows.push({
        ...item,
        sourceKey: item.sourceKey || key,
        sourceIndex: item.sourceIndex ?? index,
      });
    });
  }

  return allRows;
}

function getEmployeeId(employee, index = 0) {
  return cleanText(
    employee?.employeeId ||
      employee?.id ||
      employee?.executiveId ||
      employee?.staffId ||
      employee?.loginId ||
      employee?.username ||
      employee?.email ||
      employee?.phone,
    `EMP-${index + 1}`
  );
}

function detectMarketingExecutive(employee = {}) {
  const combined = String(
    [
      employee.role,
      employee.department,
      employee.designation,
      employee.employeeRole,
      employee.jobRole,
    ]
      .filter(Boolean)
      .join(' ')
  ).toLowerCase();

  return (
    combined.includes('marketing executive') ||
    (combined.includes('marketing') && combined.includes('executive'))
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

  const email = cleanText(employee.email || employee.employeeEmail, '').toLowerCase();
  const phone = cleanText(employee.phone || employee.mobile, '');

  const status =
    employee.active === false
      ? 'Inactive'
      : cleanText(employee.status, 'Active');

  const password = cleanText(
    employee.password ||
      employee.temporaryPassword ||
      employee.tempPassword,
    ''
  );

  return {
    ...employee,

    id,
    employeeId: id,
    executiveId: cleanText(employee.executiveId || id, id),
    staffId: cleanText(employee.staffId || id, id),
    loginId: cleanText(employee.loginId || id, id),
    username: cleanText(employee.username || id, id),

    name,
    employeeName: cleanText(employee.employeeName || name, name),
    executiveName: cleanText(employee.executiveName || name, name),
    fullName: cleanText(employee.fullName || name, name),

    email,
    employeeEmail: email,
    phone,
    mobile: cleanText(employee.mobile || phone, phone),

    role: 'Marketing Executive',
    department: 'Marketing Executive',
    designation: 'Marketing Executive',
    employeeRole: 'Marketing Executive',
    jobRole: 'Marketing Executive',
    branch: cleanText(employee.branch, 'Main Branch'),

    avatar: employee.avatar || employee.photo || employee.image || '',
    photo: employee.photo || employee.avatar || employee.image || '',

    status,
    active: status.toLowerCase() !== 'inactive',

    createdBy: cleanText(employee.createdBy, 'Marketing Manager'),
    managerRole: cleanText(employee.managerRole, 'Marketing Manager'),

    createdAt: employee.createdAt || '',
    updatedAt: employee.updatedAt || '',

    password,
    temporaryPassword: password,
  };
}

function isMarketingExecutive(employee) {
  if (!employee) return false;

  const isMarketing = detectMarketingExecutive(employee);

  const status = String(employee.status || '').toLowerCase();
  const inactive = employee.active === false || status === 'inactive';

  return isMarketing && !inactive ? true : isMarketing;
}

function mergeUniqueEmployees(rows) {
  const map = new Map();

  rows.filter(Boolean).forEach((item, index) => {
    if (!isMarketingExecutive(item)) return;

    const employee = normalizeEmployee(item, index);

    const key =
      employee.employeeId ||
      employee.id ||
      employee.email ||
      employee.phone ||
      `EMP-${index}`;

    if (!key) return;

    if (!map.has(key)) {
      map.set(key, employee);
    } else {
      const oldEmployee = map.get(key);
      const mergedPassword =
        oldEmployee.password ||
        oldEmployee.temporaryPassword ||
        employee.password ||
        employee.temporaryPassword ||
        '';

      map.set(key, {
        ...oldEmployee,
        ...employee,

        id: oldEmployee.id || employee.id,
        employeeId: oldEmployee.employeeId || employee.employeeId,
        executiveId: oldEmployee.executiveId || employee.executiveId,
        staffId: oldEmployee.staffId || employee.staffId,
        loginId: oldEmployee.loginId || employee.loginId,
        username: oldEmployee.username || employee.username,

        password: mergedPassword,
        temporaryPassword: mergedPassword,

        role: 'Marketing Executive',
        department: 'Marketing Executive',
        designation: 'Marketing Executive',
        employeeRole: 'Marketing Executive',
      });
    }
  });

  return Array.from(map.values()).sort((a, b) => {
    const first = new Date(a.createdAt || a.updatedAt || 0).getTime();
    const second = new Date(b.createdAt || b.updatedAt || 0).getTime();
    return second - first;
  });
}

async function saveEmployeeToAllStorageKeys(employee) {
  const finalEmployee = normalizeEmployee(employee);

  for (const key of EMPLOYEE_STORAGE_KEYS) {
    const oldRows = await readJsonArray(key);
    const updatedRows = mergeUniqueEmployees([finalEmployee, ...oldRows]);

    await writeJsonArray(key, updatedRows);
  }

  return finalEmployee;
}

function getAssignmentEmployeeId(item) {
  return cleanText(
    item?.employeeId ||
      item?.executiveId ||
      item?.assignedEmployeeId ||
      item?.staffId ||
      item?.assignedToId,
    ''
  );
}

function getAssignmentEmployeeName(item) {
  return cleanText(
    item?.employeeName ||
      item?.executiveName ||
      item?.assignedEmployeeName ||
      item?.assignedToName,
    ''
  );
}

function getAssignmentEmployeeEmail(item) {
  return cleanText(
    item?.email ||
      item?.employeeEmail ||
      item?.executiveEmail ||
      item?.assignedEmail,
    ''
  ).toLowerCase();
}

function getAssignmentEmployeePhone(item) {
  return cleanText(
    item?.phone ||
      item?.mobile ||
      item?.employeePhone ||
      item?.executivePhone,
    ''
  ).replace(/\D/g, '');
}

function isSameEmployee(record, employee) {
  const employeeId = employee?.employeeId || employee?.id || employee?.executiveId;
  const employeeName = employee?.name || employee?.employeeName;
  const employeeEmail = cleanText(employee?.email || employee?.employeeEmail, '').toLowerCase();
  const employeePhone = cleanText(employee?.phone || employee?.mobile, '').replace(/\D/g, '');

  const recordId = getAssignmentEmployeeId(record);
  const recordName = getAssignmentEmployeeName(record);
  const recordEmail = getAssignmentEmployeeEmail(record);
  const recordPhone = getAssignmentEmployeePhone(record);

  return (
    (!!employeeId && recordId === employeeId) ||
    (!!employeeEmail && recordEmail === employeeEmail) ||
    (!!employeePhone && recordPhone === employeePhone) ||
    (!!employeeName && recordName === employeeName)
  );
}

function isSubmittedStatus(status) {
  const value = String(status || '').toLowerCase();

  return (
    value.includes('submitted') ||
    value.includes('uploaded') ||
    value.includes('completed') ||
    value.includes('approved') ||
    value.includes('done')
  );
}

function getPerformance(employee, assignments, submissions) {
  const employeeAssignments = assignments.filter(item =>
    isSameEmployee(item, employee)
  );

  const employeeSubmissions = submissions.filter(item =>
    isSameEmployee(item, employee)
  );

  const completedAssignments = employeeAssignments.filter(item =>
    isSubmittedStatus(item.status || item.reviewStatus || item.managerStatus)
  );

  const totalTasks = employeeAssignments.length;
  const completed = Math.max(
    completedAssignments.length,
    employeeSubmissions.length
  );

  const score =
    totalTasks === 0
      ? 0
      : Math.min(100, Math.round((completed / totalTasks) * 100));

  return {
    score,
    totalTasks,
    completed,
    pending: Math.max(totalTasks - completed, 0),
  };
}

function getRouteNames(navigation) {
  const names = new Set();

  try {
    let nav = navigation;

    while (nav) {
      const state = nav.getState?.();

      if (Array.isArray(state?.routeNames)) {
        state.routeNames.forEach(name => names.add(name));
      }

      if (Array.isArray(state?.routes)) {
        state.routes.forEach(route => {
          if (route?.name) names.add(route.name);

          if (Array.isArray(route?.state?.routeNames)) {
            route.state.routeNames.forEach(name => names.add(name));
          }

          if (Array.isArray(route?.state?.routes)) {
            route.state.routes.forEach(child => {
              if (child?.name) names.add(child.name);
            });
          }
        });
      }

      nav = nav.getParent?.();
    }
  } catch (error) {
    // Navigation state not ready.
  }

  return Array.from(names);
}

function safeNavigate(navigation, routeCandidates, params = {}) {
  if (!navigation?.navigate || !routeCandidates) return false;

  const candidates = Array.isArray(routeCandidates)
    ? routeCandidates
    : [routeCandidates];

  const routeNames = getRouteNames(navigation);

  const routeName =
    routeNames.length === 0
      ? candidates[0]
      : candidates.find(name => routeNames.includes(name));

  if (!routeName) return false;

  try {
    navigation.navigate(routeName, params);
    return true;
  } catch (error) {
    return false;
  }
}

function buildEmployeeParams(employee) {
  const finalEmployee = normalizeEmployee(employee || {});

  return {
    employee: finalEmployee,
    executive: finalEmployee,
    selectedEmployee: finalEmployee,
    selectedExecutive: finalEmployee,
    employeeId: finalEmployee.employeeId,
    executiveId: finalEmployee.employeeId,
    highlightEmployeeId: finalEmployee.employeeId,
    fromExecutiveDetails: true,
  };
}

function formatDate(value) {
  const date = value ? new Date(value) : null;

  if (!date || Number.isNaN(date.getTime())) return '-';

  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function MMExecutiveListScreen({ navigation, route }) {
  const app = useApp();
  const highlightEmployeeId = route?.params?.highlightEmployeeId;
  const routeEmployee =
    route?.params?.employee ||
    route?.params?.executive ||
    route?.params?.selectedEmployee ||
    route?.params?.selectedExecutive ||
    null;

  const [backendExecutives, setBackendExecutives] = useState([]);
  const [storageExecutives, setStorageExecutives] = useState([]);
  const [storageAssignments, setStorageAssignments] = useState([]);
  const [storageSubmissions, setStorageSubmissions] = useState([]);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState('All');
  const [message, setMessage] = useState('');
  const [detailEmployee, setDetailEmployee] = useState(null);

  const loadData = useCallback(async () => {
    const [
      backendResult,
      executiveRows,
      assignmentRows,
      managerUploads,
      executiveSubmissions,
    ] = await Promise.all([
      listMarketingExecutives().catch(() => ({ ok: false, data: [] })),
      readEmployeesFromAllKeys(),
      readJsonArray(STORAGE_KEYS.PDF_WORK),
      readJsonArray(STORAGE_KEYS.MANAGER_UPLOADS),
      readJsonArray(STORAGE_KEYS.EXECUTIVE_SUBMISSIONS),
    ]);

    const remoteRows = backendResult?.ok && Array.isArray(backendResult.data)
      ? backendResult.data.map(normalizeEmployee)
      : [];
    setBackendExecutives(remoteRows);

    const fixedExecutiveRows = mergeUniqueEmployees(executiveRows);

    for (const key of EMPLOYEE_STORAGE_KEYS) {
      await writeJsonArray(key, fixedExecutiveRows);
    }

    setStorageExecutives(fixedExecutiveRows);
    setStorageAssignments(Array.isArray(assignmentRows) ? assignmentRows : []);
    setStorageSubmissions([
      ...(Array.isArray(managerUploads) ? managerUploads : []),
      ...(Array.isArray(executiveSubmissions) ? executiveSubmissions : []),
    ]);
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
      ...backendExecutives,
      ...contextEmployees,
      ...storageExecutives,
    ]).filter(detectMarketingExecutive);

    const assignments = [
      ...contextAssignments,
      ...storageAssignments,
    ];

    const submissions = [
      ...contextSubmittedWorks,
      ...contextDailyUploads,
      ...storageSubmissions,
    ];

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
    backendExecutives,
    storageExecutives,
    storageAssignments,
    storageSubmissions,
  ]);

  useEffect(() => {
    if (route?.params?.openDetails && routeEmployee) {
      setDetailEmployee(normalizeEmployee(routeEmployee));
      return;
    }

    if (route?.params?.openDetails && highlightEmployeeId && liveData.executives.length > 0) {
      const matched = liveData.executives.find(item => {
        const id = item.employeeId || item.id || item.executiveId;
        return id === highlightEmployeeId;
      });

      if (matched) {
        setDetailEmployee(matched);
      }
    }
  }, [
    highlightEmployeeId,
    liveData.executives,
    route?.params?.openDetails,
    routeEmployee,
  ]);

  const executiveRows = useMemo(() => {
    const query = search.trim().toLowerCase();

    return liveData.executives
      .map(employee => ({
        ...employee,
        performance: getPerformance(
          employee,
          liveData.assignments,
          liveData.submissions
        ),
      }))
      .filter(employee => {
        const status = String(employee.status || 'Active').toLowerCase();

        const matchTab =
          activeTab === 'All' ||
          (activeTab === 'Active' && status !== 'inactive') ||
          (activeTab === 'Inactive' && status === 'inactive');

        const matchSearch =
          !query ||
          String(employee.name).toLowerCase().includes(query) ||
          String(employee.employeeId).toLowerCase().includes(query) ||
          String(employee.email).toLowerCase().includes(query) ||
          String(employee.phone).toLowerCase().includes(query);

        return matchTab && matchSearch;
      });
  }, [activeTab, liveData, search]);

  function getTabCount(tab) {
    return liveData.executives.filter(employee => {
      const status = String(employee.status || 'Active').toLowerCase();

      if (tab === 'All') return true;
      if (tab === 'Active') return status !== 'inactive';
      if (tab === 'Inactive') return status === 'inactive';

      return true;
    }).length;
  }

  async function toggleExecutiveStatus(employee) {
    const nextStatus =
      String(employee.status || 'Active').toLowerCase() === 'inactive'
        ? 'Active'
        : 'Inactive';

    const updatedEmployee = normalizeEmployee({
      ...employee,
      status: nextStatus,
      active: nextStatus !== 'Inactive',
      updatedAt: new Date().toISOString(),
    });

    const oldRows = await readEmployeesFromAllKeys();
    const normalizedOldRows = mergeUniqueEmployees(oldRows);

    const exists = normalizedOldRows.some(item => {
      const oldId = getEmployeeId(item);
      return oldId === updatedEmployee.employeeId;
    });

    const updatedRows = exists
      ? normalizedOldRows.map(item => {
          const oldId = getEmployeeId(item);

          if (oldId !== updatedEmployee.employeeId) {
            return item;
          }

          return {
            ...item,
            ...updatedEmployee,
            password: item.password || updatedEmployee.password,
            temporaryPassword:
              item.temporaryPassword ||
              updatedEmployee.temporaryPassword ||
              item.password ||
              updatedEmployee.password,
          };
        })
      : [updatedEmployee, ...normalizedOldRows];

    for (const key of EMPLOYEE_STORAGE_KEYS) {
      await writeJsonArray(key, updatedRows);
    }

    setStorageExecutives(updatedRows);

    if (detailEmployee?.employeeId === updatedEmployee.employeeId) {
      setDetailEmployee(updatedEmployee);
    }

    if (app?.updateEmployee) {
      try {
        await app.updateEmployee(updatedEmployee.employeeId, updatedEmployee);
      } catch (error) {
        // Context update is optional; AsyncStorage is already updated.
      }
    }

    setMessage(`${updatedEmployee.name} marked as ${nextStatus}.`);

    setTimeout(() => {
      setMessage('');
    }, 1600);
  }

  function openDetails(employee) {
    setDetailEmployee(normalizeEmployee(employee));
  }

  function goToAssign(employee) {
    const finalEmployee = normalizeEmployee(employee);

    const opened = safeNavigate(
      navigation,
      [
        'MMAssignPDFWork',
        'MMAssignPDFWorkScreen',
        'MMAssignWork',
      ],
      buildEmployeeParams(finalEmployee)
    );

    if (!opened) {
      setMessage('MMAssignPDFWork route missing in App.js.');
      setTimeout(() => setMessage(''), 1600);
    }
  }

  function goToPerformance(employee) {
    const finalEmployee = normalizeEmployee(employee);

    safeNavigate(
      navigation,
      [
        'MMExecutivePerformance',
        'MMExecutivePerformanceScreen',
        'MarketingExecutivePerformance',
      ],
      buildEmployeeParams(finalEmployee)
    );
  }

  if (detailEmployee) {
    const employee = normalizeEmployee(detailEmployee);
    const performance = getPerformance(
      employee,
      liveData.assignments,
      liveData.submissions
    );

    const status = employee.status || 'Active';

    return (
      <ManagerScreen
        navigation={navigation}
        title="Executive Details"
        subtitle="Employee login credentials, profile, and assigned work actions."
        active="Team"
      >
        {!!message ? (
          <View style={localStyles.messageBox}>
            <Ionicons name="information-circle-outline" size={18} color={COLORS.green} />
            <Text style={localStyles.messageText}>{message}</Text>
          </View>
        ) : null}

        <TouchableOpacity
          activeOpacity={0.85}
          style={localStyles.backButton}
          onPress={() => setDetailEmployee(null)}
        >
          <Ionicons name="chevron-back" size={18} color={COLORS.navy} />
          <Text style={localStyles.backButtonText}>Back to Executive List</Text>
        </TouchableOpacity>

        <Card>
          <View style={localStyles.detailHeader}>
            <Avatar label={employee.avatar || employee.name} size={62} />

            <View style={localStyles.detailHeaderInfo}>
              <Text style={localStyles.detailName} numberOfLines={1}>
                {employee.name}
              </Text>

              <Text style={localStyles.detailRole} numberOfLines={1}>
                {employee.role || 'Marketing Executive'}
              </Text>

              <View style={localStyles.detailPillRow}>
                <Pill label={status} type={statusColor(status)} />
              </View>
            </View>
          </View>
        </Card>

        <Card>
          <Text style={styles.sectionTitle}>Login Credentials</Text>

          <View style={localStyles.credentialBox}>
            <CredentialLine
              icon="id-card-outline"
              label="Employee ID"
              value={employee.employeeId || employee.id}
              color={COLORS.green}
            />

            <View style={localStyles.credentialDivider} />

            <CredentialLine
              icon="lock-closed-outline"
              label="Password"
              value={employee.password || employee.temporaryPassword || 'Password not stored'}
              color={COLORS.red}
            />
          </View>

          <Text style={localStyles.credentialNote}>
            Executive can login using the above Employee ID and Password.
          </Text>
        </Card>

        <Card>
          <Text style={styles.sectionTitle}>Employee Information</Text>

          <InfoLine
            icon="person-outline"
            label="Full Name"
            value={employee.name}
            color={COLORS.blue}
          />

          <InfoLine
            icon="mail-outline"
            label="Email"
            value={employee.email || '-'}
            color={COLORS.purple}
          />

          <InfoLine
            icon="call-outline"
            label="Phone"
            value={employee.phone || '-'}
            color={COLORS.green}
          />

          <InfoLine
            icon="briefcase-outline"
            label="Role"
            value={employee.role || 'Marketing Executive'}
            color={COLORS.orange}
          />

          <InfoLine
            icon="business-outline"
            label="Department"
            value={employee.department || 'Marketing Executive'}
            color={COLORS.blue}
          />

          <InfoLine
            icon="location-outline"
            label="Branch"
            value={employee.branch || 'Main Branch'}
            color={COLORS.green}
          />

          <InfoLine
            icon="calendar-outline"
            label="Created"
            value={formatDate(employee.createdAt)}
            color={COLORS.purple}
          />
        </Card>

        <Card>
          <Text style={styles.sectionTitle}>Performance</Text>

          <View style={localStyles.performanceRow}>
            <View style={localStyles.performanceCard}>
              <Text style={localStyles.performanceValue}>
                {performance.totalTasks}
              </Text>
              <Text style={localStyles.performanceLabel}>Assigned</Text>
            </View>

            <View style={localStyles.performanceCard}>
              <Text style={localStyles.performanceValue}>
                {performance.completed}
              </Text>
              <Text style={localStyles.performanceLabel}>Completed</Text>
            </View>

            <View style={localStyles.performanceCard}>
              <Text style={localStyles.performanceValue}>
                {performance.pending}
              </Text>
              <Text style={localStyles.performanceLabel}>Pending</Text>
            </View>
          </View>

          <View style={localStyles.detailProgressRow}>
            <ProgressBar value={performance.score} color={COLORS.green} />
            <Text style={localStyles.detailScoreText}>{performance.score}%</Text>
          </View>
        </Card>

        <TouchableOpacity
          activeOpacity={0.85}
          style={[styles.primaryButton, localStyles.assignMainButton]}
          onPress={() => goToAssign(employee)}
        >
          <Ionicons name="document-text-outline" size={20} color={COLORS.white} />
          <Text style={styles.primaryButtonText}>Assign PDF Work</Text>
        </TouchableOpacity>

        <View style={localStyles.detailActionRow}>
          <TouchableOpacity
            activeOpacity={0.85}
            style={localStyles.detailOutlineButton}
            onPress={() => goToPerformance(employee)}
          >
            <Ionicons name="analytics-outline" size={18} color={COLORS.blue} />
            <Text style={localStyles.detailOutlineText}>Performance</Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            style={[
              localStyles.detailOutlineButton,
              String(status).toLowerCase() === 'inactive'
                ? localStyles.activateOutlineButton
                : localStyles.deactivateOutlineButton,
            ]}
            onPress={() => toggleExecutiveStatus(employee)}
          >
            <Ionicons
              name={
                String(status).toLowerCase() === 'inactive'
                  ? 'checkmark-circle-outline'
                  : 'close-circle-outline'
              }
              size={18}
              color={
                String(status).toLowerCase() === 'inactive'
                  ? COLORS.green
                  : COLORS.red
              }
            />

            <Text
              style={[
                localStyles.detailOutlineText,
                {
                  color:
                    String(status).toLowerCase() === 'inactive'
                      ? COLORS.green
                      : COLORS.red,
                },
              ]}
            >
              {String(status).toLowerCase() === 'inactive'
                ? 'Activate'
                : 'Disable'}
            </Text>
          </TouchableOpacity>
        </View>
      </ManagerScreen>
    );
  }

  return (
    <ManagerScreen
      navigation={navigation}
      title="Team Management"
      subtitle="Manage and monitor your marketing executives."
      active="Team"
    >
      {!!message ? (
        <View style={localStyles.messageBox}>
          <Ionicons name="information-circle-outline" size={18} color={COLORS.green} />
          <Text style={localStyles.messageText}>{message}</Text>
        </View>
      ) : null}

      <View style={localStyles.searchBox}>
        <Ionicons name="search-outline" size={19} color={COLORS.muted} />

        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search executives..."
          placeholderTextColor="#9AA6B8"
          style={localStyles.searchInput}
          autoCorrect={false}
        />

        {search ? (
          <TouchableOpacity activeOpacity={0.85} onPress={() => setSearch('')}>
            <Ionicons name="close-circle" size={20} color={COLORS.muted} />
          </TouchableOpacity>
        ) : (
          <Ionicons name="options-outline" size={20} color={COLORS.navy} />
        )}
      </View>

      <View style={localStyles.tabRow}>
        {STATUS_TABS.map(tab => {
          const active = activeTab === tab;

          return (
            <TouchableOpacity
              key={tab}
              activeOpacity={0.85}
              style={[
                localStyles.tabChip,
                active && localStyles.tabChipActive,
              ]}
              onPress={() => setActiveTab(tab)}
            >
              <Text
                style={[
                  localStyles.tabText,
                  active && localStyles.tabTextActive,
                ]}
              >
                {tab} ({getTabCount(tab)})
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Card>
        <View style={localStyles.cardHeader}>
          <Text style={styles.sectionTitle}>Executive Directory</Text>

          <TouchableOpacity
            activeOpacity={0.85}
            style={localStyles.refreshButton}
            onPress={loadData}
          >
            <Ionicons name="refresh-outline" size={19} color={COLORS.green} />
          </TouchableOpacity>
        </View>

        {executiveRows.length === 0 ? (
          <View style={localStyles.emptyBox}>
            <Ionicons name="people-outline" size={30} color={COLORS.muted} />
            <Text style={localStyles.emptyTitle}>No executives found</Text>
            <Text style={localStyles.emptyText}>
              Add marketing executives first. Created employees will appear here.
            </Text>
          </View>
        ) : (
          executiveRows.map((emp, index) => {
            const id = emp.employeeId || emp.id;
            const isHighlighted = highlightEmployeeId && highlightEmployeeId === id;
            const score = emp.performance?.score || 0;
            const totalTasks = emp.performance?.totalTasks || 0;
            const completed = emp.performance?.completed || 0;
            const status = emp.status || 'Active';

            return (
              <TouchableOpacity
                key={id}
                activeOpacity={0.85}
                style={[
                  localStyles.executiveRow,
                  index === executiveRows.length - 1 && localStyles.executiveRowLast,
                  isHighlighted && localStyles.highlightedRow,
                ]}
                onPress={() => navigation.navigate('MMExecutiveDetails', buildEmployeeParams(emp))}
              >
                <Avatar label={emp.avatar || emp.name} size={46} />

                <View style={localStyles.executiveInfo}>
                  <Text style={localStyles.executiveName} numberOfLines={1}>
                    {emp.name}
                  </Text>

                  <Text style={localStyles.executiveMeta} numberOfLines={1}>
                    {id} • {emp.role || 'Marketing Executive'}
                  </Text>

                  <Text style={localStyles.executiveContact} numberOfLines={1}>
                    {emp.email || emp.phone || 'Contact not added'}
                  </Text>

                  <Text style={localStyles.passwordHint} numberOfLines={1}>
                    Password: {emp.password || emp.temporaryPassword || 'Not stored'}
                  </Text>

                  <View style={localStyles.progressRow}>
                    <ProgressBar value={score} color={COLORS.green} />
                    <Text style={localStyles.scoreText}>{score}%</Text>
                  </View>

                  <Text style={localStyles.taskText}>
                    {completed}/{totalTasks} PDF work completed
                  </Text>
                </View>

                <View style={localStyles.rightWrap}>
                  <Pill label={status} type={statusColor(status)} />

                  <TouchableOpacity
                    activeOpacity={0.85}
                    style={localStyles.assignSmallButton}
                    onPress={() => goToAssign(emp)}
                  >
                    <Text style={localStyles.assignSmallText}>Assign</Text>
                  </TouchableOpacity>

                  <Ionicons name="chevron-forward" size={20} color={COLORS.muted} />
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </Card>

      <TouchableOpacity
        activeOpacity={0.85}
        style={[styles.primaryButton, { backgroundColor: COLORS.green }]}
        onPress={() => safeNavigate(navigation, 'MMAddExecutive')}
      >
        <Ionicons name="add-circle-outline" size={21} color={COLORS.white} />
        <Text style={styles.primaryButtonText}>Add New Executive</Text>
      </TouchableOpacity>
    </ManagerScreen>
  );
}

function CredentialLine({ icon, label, value, color }) {
  return (
    <View style={localStyles.credentialLineFull}>
      <View style={[localStyles.credentialIcon, { backgroundColor: `${color}18` }]}>
        <Ionicons name={icon} size={18} color={color} />
      </View>

      <View style={localStyles.credentialTextWrap}>
        <Text style={localStyles.credentialLabelSmall}>{label}</Text>
        <Text style={localStyles.credentialValueLarge} numberOfLines={1}>
          {value || '-'}
        </Text>
      </View>
    </View>
  );
}

function InfoLine({ icon, label, value, color }) {
  return (
    <View style={localStyles.infoLine}>
      <View style={[localStyles.infoIcon, { backgroundColor: `${color}18` }]}>
        <Ionicons name={icon} size={17} color={color} />
      </View>

      <View style={localStyles.infoTextWrap}>
        <Text style={localStyles.infoLabel}>{label}</Text>
        <Text style={localStyles.infoValue} numberOfLines={2}>
          {value || '-'}
        </Text>
      </View>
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

  backButton: {
    minHeight: 38,
    alignSelf: 'flex-start',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.white,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },

  backButtonText: {
    color: COLORS.navy,
    fontSize: 12,
    fontWeight: '900',
    marginLeft: 4,
  },

  searchBox: {
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    backgroundColor: COLORS.white,
  },

  searchInput: {
    flex: 1,
    marginLeft: 8,
    color: COLORS.navy,
    fontWeight: '700',
  },

  tabRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 12,
  },

  tabChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
    marginRight: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: COLORS.line,
  },

  tabChipActive: {
    backgroundColor: COLORS.green,
    borderColor: COLORS.green,
  },

  tabText: {
    color: COLORS.navy,
    fontWeight: '900',
    fontSize: 12,
  },

  tabTextActive: {
    color: COLORS.white,
  },

  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },

  refreshButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.softGreen,
  },

  executiveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },

  executiveRowLast: {
    borderBottomWidth: 0,
  },

  highlightedRow: {
    backgroundColor: COLORS.softGreen,
    borderRadius: 14,
    paddingHorizontal: 10,
    marginHorizontal: -10,
    borderBottomWidth: 0,
    marginBottom: 4,
  },

  executiveInfo: {
    flex: 1,
    paddingRight: 8,
  },

  executiveName: {
    color: COLORS.navy,
    fontWeight: '900',
    fontSize: 15,
  },

  executiveMeta: {
    color: COLORS.muted,
    fontWeight: '700',
    fontSize: 11,
    marginTop: 2,
  },

  executiveContact: {
    color: COLORS.blue,
    fontWeight: '800',
    fontSize: 10.5,
    marginTop: 2,
  },

  passwordHint: {
    color: COLORS.orange,
    fontWeight: '900',
    fontSize: 10.5,
    marginTop: 3,
  },

  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    width: '95%',
  },

  scoreText: {
    color: COLORS.green,
    fontWeight: '900',
    fontSize: 11,
    marginLeft: 8,
    minWidth: 34,
    textAlign: 'right',
  },

  taskText: {
    color: COLORS.muted,
    fontWeight: '700',
    fontSize: 10.5,
    marginTop: 5,
  },

  rightWrap: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },

  assignSmallButton: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginTop: 7,
    marginBottom: 7,
    borderWidth: 1,
    borderColor: COLORS.green,
    backgroundColor: COLORS.softGreen,
  },

  assignSmallText: {
    color: COLORS.green,
    fontSize: 10,
    fontWeight: '900',
  },

  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 26,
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

  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  detailHeaderInfo: {
    flex: 1,
  },

  detailName: {
    color: COLORS.navy,
    fontSize: 19,
    fontWeight: '900',
  },

  detailRole: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '800',
    marginTop: 4,
  },

  detailPillRow: {
    flexDirection: 'row',
    marginTop: 8,
  },

  credentialBox: {
    backgroundColor: COLORS.softGreen,
    borderRadius: 15,
    padding: 12,
    marginTop: 12,
  },

  credentialLineFull: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  credentialIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  credentialTextWrap: {
    flex: 1,
  },

  credentialLabelSmall: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '800',
  },

  credentialValueLarge: {
    color: COLORS.navy,
    fontSize: 15,
    fontWeight: '900',
    marginTop: 2,
  },

  credentialDivider: {
    height: 1,
    backgroundColor: '#CBEFD9',
    marginVertical: 10,
  },

  credentialNote: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 9,
    lineHeight: 18,
  },

  infoLine: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },

  infoIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  infoTextWrap: {
    flex: 1,
  },

  infoLabel: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '800',
  },

  infoValue: {
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: '900',
    marginTop: 2,
  },

  performanceRow: {
    flexDirection: 'row',
    marginTop: 12,
  },

  performanceCard: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.white,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    marginRight: 8,
  },

  performanceValue: {
    color: COLORS.navy,
    fontSize: 20,
    fontWeight: '900',
  },

  performanceLabel: {
    color: COLORS.muted,
    fontSize: 10.5,
    fontWeight: '800',
    marginTop: 3,
  },

  detailProgressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
  },

  detailScoreText: {
    color: COLORS.green,
    fontWeight: '900',
    fontSize: 13,
    marginLeft: 9,
    minWidth: 44,
    textAlign: 'right',
  },

  assignMainButton: {
    backgroundColor: COLORS.green,
    marginBottom: 12,
  },

  detailActionRow: {
    flexDirection: 'row',
    marginBottom: 14,
  },

  detailOutlineButton: {
    flex: 1,
    minHeight: 43,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.blue,
    backgroundColor: COLORS.softBlue,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginRight: 8,
  },

  activateOutlineButton: {
    borderColor: COLORS.green,
    backgroundColor: COLORS.softGreen,
  },

  deactivateOutlineButton: {
    borderColor: COLORS.red,
    backgroundColor: COLORS.softRed,
    marginRight: 0,
  },

  detailOutlineText: {
    color: COLORS.blue,
    fontSize: 12,
    fontWeight: '900',
    marginLeft: 6,
  },
});