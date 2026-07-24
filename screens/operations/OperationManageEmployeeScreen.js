

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Image,
  TextInput,
  Platform,
  ActivityIndicator,
  useWindowDimensions,
  Linking,
  BackHandler,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import OperationsBottomNavigation from '../../navigation/OperationsBottomNavigation';
import { useApp } from '../../context/AppContext';
import { createOperationHeadEmployee, listOperationHeadEmployees } from '../../api/authApi';

const LOGO = require('../../assets/images/homelogo.png');

const COLORS = {
  navy: '#082B5F',
  navyDark: '#061B3E',
  text: '#24314D',
  muted: '#667085',
  teal: '#008B8B',
  tealDark: '#006E70',
  tealSoft: '#E7F8F7',
  white: '#FFFFFF',
  bg: '#FBFEFF',
  line: '#E2E8F0',
  green: '#2F8A19',
  greenSoft: '#EAF8E4',
  orange: '#F57C00',
  orangeSoft: '#FFF0DF',
  blue: '#0C65A8',
  blueSoft: '#E9F4FF',
  red: '#D92D20',
  redSoft: '#FFE7E5',
  purple: '#6941C6',
  purpleSoft: '#F1EAFE',
  greySoft: '#F2F4F7',
};

const SHADOW = {
  shadowColor: '#0B1F3D',
  shadowOpacity: 0.06,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 5 },
  elevation: 3,
};

const DEFAULT_AVATAR =
  'https://placehold.co/160x160/EAF8F7/082B5F/png?text=AR';

const ROLE_OPTIONS = [
  'Sales Manager',
  'CRM Manager',
  'Marketing Manager',
  'HR & Administration',
  'Accounts & Finance',
  'Operations Head',
  'Managing Director',
];

const BACKEND_ROLE_TO_DISPLAY = {
  SALES_EXECUTIVE: 'Sales Executive',
  SALES_MANAGER: 'Sales Manager',
  TELE_CALLER: 'CRM Executive',
  TELE_CALLER_MANAGER: 'CRM Manager',
  MARKETING_EXECUTIVE: 'Marketing Executive',
  MARKETING_MANAGER: 'Marketing Manager',
  HR_ADMINISTRATION: 'HR & Administration',
  ACCOUNTS_FINANCE: 'Accounts & Finance',
  OPERATION_HEAD: 'Operations Head',
  MANAGING_DIRECTOR: 'Managing Director',
};

function normalizeRoleName(value = '') {
  const raw = String(value || '').trim();
  if (ROLE_OPTIONS.includes(raw)) return raw;

  const normalized = raw
    .toUpperCase()
    .replace(/&/g, ' AND ')
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');

  return BACKEND_ROLE_TO_DISPLAY[normalized] || 'Sales Manager';
}

const ACCESS_LEVELS = [
  { key: 'no', label: 'No', color: COLORS.red, bg: COLORS.redSoft },
  { key: 'view', label: 'View', color: COLORS.blue, bg: COLORS.blueSoft },
  { key: 'limited', label: 'Limited', color: COLORS.orange, bg: COLORS.orangeSoft },
  { key: 'assigned', label: 'Assigned', color: COLORS.purple, bg: COLORS.purpleSoft },
  { key: 'full', label: 'Full', color: COLORS.green, bg: COLORS.greenSoft },
];

const ACCESS_ITEMS = [
  {
    key: 'dashboard',
    title: 'Dashboard',
    subtitle: 'Employee home dashboard access',
    icon: 'grid-outline',
  },
  {
    key: 'salesData',
    title: 'Sales Data',
    subtitle: 'Leads, customers and sales records',
    icon: 'trending-up-outline',
  },
  {
    key: 'crmData',
    title: 'CRM Data',
    subtitle: 'Customer follow-ups and CRM activities',
    icon: 'people-outline',
  },
  {
    key: 'marketingData',
    title: 'Marketing Data',
    subtitle: 'Campaigns and marketing reports',
    icon: 'megaphone-outline',
  },
  {
    key: 'hrData',
    title: 'HR Data',
    subtitle: 'Attendance, leave and HR details',
    icon: 'id-card-outline',
  },
  {
    key: 'accountsData',
    title: 'Accounts Data',
    subtitle: 'Payments and finance records',
    icon: 'cash-outline',
  },
  {
    key: 'operationsData',
    title: 'Operations Data',
    subtitle: 'Operational activities and coordination',
    icon: 'settings-outline',
  },
  {
    key: 'managementReports',
    title: 'Management Reports',
    subtitle: 'Reports and business performance',
    icon: 'bar-chart-outline',
  },
  {
    key: 'payments',
    title: 'Payment Verification',
    subtitle: 'Customer payment verification access',
    icon: 'card-outline',
  },
  {
    key: 'documents',
    title: 'Documents',
    subtitle: 'Booking documents and files',
    icon: 'document-text-outline',
  },
  {
    key: 'supportTickets',
    title: 'Support Tickets',
    subtitle: 'Customer problems and messages',
    icon: 'chatbubbles-outline',
  },
  {
    key: 'employeeManagement',
    title: 'Employee Management',
    subtitle: 'Create and edit employee profiles',
    icon: 'person-add-outline',
  },
];

const ROLE_PERMISSION_PRESETS = {
  'Sales Executive': {
    dashboard: 'view',
    salesData: 'assigned',
    crmData: 'assigned',
    marketingData: 'view',
    hrData: 'no',
    accountsData: 'limited',
    operationsData: 'no',
    managementReports: 'limited',
    payments: 'limited',
    documents: 'view',
    supportTickets: 'limited',
    employeeManagement: 'no',
  },
  'Sales Manager': {
    dashboard: 'full',
    salesData: 'full',
    crmData: 'full',
    marketingData: 'view',
    hrData: 'no',
    accountsData: 'limited',
    operationsData: 'view',
    managementReports: 'view',
    payments: 'limited',
    documents: 'view',
    supportTickets: 'view',
    employeeManagement: 'limited',
  },
  'CRM Executive': {
    dashboard: 'view',
    salesData: 'assigned',
    crmData: 'full',
    marketingData: 'view',
    hrData: 'no',
    accountsData: 'limited',
    operationsData: 'no',
    managementReports: 'limited',
    payments: 'limited',
    documents: 'view',
    supportTickets: 'full',
    employeeManagement: 'no',
  },
  'CRM Manager': {
    dashboard: 'full',
    salesData: 'full',
    crmData: 'full',
    marketingData: 'full',
    hrData: 'no',
    accountsData: 'limited',
    operationsData: 'view',
    managementReports: 'view',
    payments: 'limited',
    documents: 'view',
    supportTickets: 'full',
    employeeManagement: 'limited',
  },
  'Marketing Executive': {
    dashboard: 'view',
    salesData: 'view',
    crmData: 'view',
    marketingData: 'full',
    hrData: 'no',
    accountsData: 'limited',
    operationsData: 'no',
    managementReports: 'limited',
    payments: 'no',
    documents: 'view',
    supportTickets: 'limited',
    employeeManagement: 'no',
  },
  'Marketing Manager': {
    dashboard: 'full',
    salesData: 'view',
    crmData: 'view',
    marketingData: 'full',
    hrData: 'no',
    accountsData: 'view',
    operationsData: 'view',
    managementReports: 'view',
    payments: 'no',
    documents: 'view',
    supportTickets: 'view',
    employeeManagement: 'limited',
  },
  'HR & Administration': {
    dashboard: 'full',
    salesData: 'no',
    crmData: 'no',
    marketingData: 'no',
    hrData: 'full',
    accountsData: 'limited',
    operationsData: 'view',
    managementReports: 'limited',
    payments: 'no',
    documents: 'full',
    supportTickets: 'view',
    employeeManagement: 'full',
  },
  'Accounts & Finance': {
    dashboard: 'full',
    salesData: 'view',
    crmData: 'view',
    marketingData: 'view',
    hrData: 'view',
    accountsData: 'full',
    operationsData: 'view',
    managementReports: 'full',
    payments: 'full',
    documents: 'full',
    supportTickets: 'limited',
    employeeManagement: 'no',
  },
  'Operations Head': {
    dashboard: 'full',
    salesData: 'full',
    crmData: 'full',
    marketingData: 'full',
    hrData: 'full',
    accountsData: 'full',
    operationsData: 'full',
    managementReports: 'full',
    payments: 'full',
    documents: 'full',
    supportTickets: 'full',
    employeeManagement: 'full',
  },
  'Managing Director': {
    dashboard: 'full',
    salesData: 'full',
    crmData: 'full',
    marketingData: 'full',
    hrData: 'full',
    accountsData: 'full',
    operationsData: 'full',
    managementReports: 'full',
    payments: 'full',
    documents: 'full',
    supportTickets: 'full',
    employeeManagement: 'full',
  },
};

function generateEmployeeId() {
  return `EMP-${Date.now().toString().slice(-8)}`;
}

function generatePassword() {
  const number = Math.floor(1000 + Math.random() * 9000);
  return `EMP@${number}`;
}

function getImageSource(image) {
  if (!image) return { uri: DEFAULT_AVATAR };
  if (typeof image === 'string') return { uri: image.trim() || DEFAULT_AVATAR };
  if (image && typeof image === 'object' && 'uri' in image && !String(image.uri || '').trim()) return { uri: DEFAULT_AVATAR };
  return image;
}

function normalizePhone(value) {
  return String(value || '').replace(/[^\d+]/g, '');
}

function callPhone(phone) {
  const cleaned = normalizePhone(phone);
  if (!cleaned) return;
  Linking.openURL(`tel:${cleaned}`).catch(() => {});
}

function getRoleDepartment(role = '') {
  role = normalizeRoleName(role);
  if (role.includes('Sales')) return 'Sales';
  if (role.includes('CRM')) return 'CRM';
  if (role.includes('Marketing')) return 'Marketing';
  if (role.includes('HR')) return 'HR & Administration';
  if (role.includes('Accounts')) return 'Accounts & Finance';
  if (role.includes('Operations')) return 'Operations';
  if (role.includes('Managing Director')) return 'Management';
  return 'General';
}

function getDefaultPermissions(role = 'Sales Executive') {
  const preset = ROLE_PERMISSION_PRESETS[role] || ROLE_PERMISSION_PRESETS['Sales Executive'];
  const permissions = {};

  ACCESS_ITEMS.forEach(item => {
    permissions[item.key] = preset[item.key] || 'no';
  });

  return permissions;
}

function getAccessLevel(value) {
  return ACCESS_LEVELS.find(item => item.key === value) || ACCESS_LEVELS[0];
}

function isEmployeeActive(employee = {}) {
  const value = String(
    employee.status !== undefined ? employee.status : employee.active
  ).toLowerCase();

  if (value === 'false') return false;
  if (value.includes('inactive')) return false;
  if (value.includes('disabled')) return false;

  return true;
}

function getEmployeeUniqueKey(employee = {}) {
  const values = [
    employee.employeeId,
    employee.staffId,
    employee.executiveId,
    employee.email,
    employee.phone,
    employee.mobile,
    employee.mobileNumber,
    employee.id,
  ];

  const value = values.find(item => String(item || '').trim());
  return String(value || generateEmployeeId()).trim().toLowerCase();
}

function normalizeEmployee(employee = {}) {
  const role = normalizeRoleName(employee.role || employee.roleLabel || employee.designation);

  // Prefer business employeeId over DB id. Backend list returns both `id` and
  // `employeeId`; using different fields in app/local lists caused duplicates.
  const id = String(employee.employeeId || employee.staffId || employee.executiveId || employee.id || generateEmployeeId()).trim();
  const dbId = employee.dbId || employee.userId || employee.databaseId || employee.id || '';
  const permissions =
    employee.permissions ||
    employee.accessPermissions ||
    getDefaultPermissions(role);

  return {
    ...employee,
    id,
    dbId,
    userId: employee.userId || dbId,
    employeeId: employee.employeeId || id,
    loginId: employee.loginId || employee.email || id,
    name:
      employee.name ||
      employee.employeeName ||
      employee.fullName ||
      'Unnamed Employee',
    employeeName:
      employee.employeeName ||
      employee.name ||
      employee.fullName ||
      'Unnamed Employee',
    phone: employee.phone || employee.mobile || employee.mobileNumber || employee.contact || '',
    mobile: employee.mobile || employee.phone || employee.mobileNumber || employee.contact || '',
    email: employee.email || '',
    role,
    designation: role,
    department: employee.department || getRoleDepartment(role),
    branch: employee.branch || 'Hyderabad',
    avatar:
      employee.avatar ||
      employee.photo ||
      employee.image ||
      employee.profileImage ||
      DEFAULT_AVATAR,
    active: isEmployeeActive(employee),
    status: isEmployeeActive(employee) ? 'Active' : 'Inactive',
    password: employee.password || employee.employeePassword || employee.pin || '',
    employeePassword: employee.employeePassword || employee.password || employee.pin || '',
    permissions,
    accessPermissions: permissions,
    createdAt: employee.createdAt || new Date().toISOString(),
    updatedAt: employee.updatedAt || new Date().toISOString(),
  };
}

function emptyEmployeeForm() {
  const role = 'Sales Executive';

  return {
    id: '',
    name: '',
    phone: '',
    email: '',
    role,
    branch: 'Hyderabad',
    department: getRoleDepartment(role),
    password: generatePassword(),
    avatar: '',
    permissions: getDefaultPermissions(role),
  };
}

function formatDate(value) {
  if (!value) return 'Date pending';

  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) return String(value);

  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getAllRouteNames(navigation) {
  const names = [];

  try {
    const currentState = navigation?.getState?.();
    if (Array.isArray(currentState?.routeNames)) {
      names.push(...currentState.routeNames);
    }

    const parent = navigation?.getParent?.();
    const parentState = parent?.getState?.();
    if (Array.isArray(parentState?.routeNames)) {
      names.push(...parentState.routeNames);
    }

    const grandParent = parent?.getParent?.();
    const grandParentState = grandParent?.getState?.();
    if (Array.isArray(grandParentState?.routeNames)) {
      names.push(...grandParentState.routeNames);
    }
  } catch (error) {
    return [];
  }

  return [...new Set(names)];
}

function getNavigationForRoute(navigation, routeName) {
  try {
    const currentState = navigation?.getState?.();
    if (currentState?.routeNames?.includes(routeName)) return navigation;

    const parent = navigation?.getParent?.();
    const parentState = parent?.getState?.();
    if (parentState?.routeNames?.includes(routeName)) return parent;

    const grandParent = parent?.getParent?.();
    const grandParentState = grandParent?.getState?.();
    if (grandParentState?.routeNames?.includes(routeName)) return grandParent;
  } catch (error) {
    return navigation;
  }

  return navigation;
}

function safeNavigate(navigation, routeOptions, params = {}) {
  if (!navigation) return;

  const routeList = Array.isArray(routeOptions) ? routeOptions : [routeOptions];
  const allRoutes = getAllRouteNames(navigation);

  if (!allRoutes.length) {
    navigation?.navigate?.(routeList[0], params);
    return;
  }

  const routeName = routeList.find(item => allRoutes.includes(item));

  if (!routeName) {
    console.log('Route not found:', routeList);
    return;
  }

  const targetNavigation = getNavigationForRoute(navigation, routeName);
  targetNavigation?.navigate?.(routeName, params);
}

export default function OperationManageEmployeeScreen({ navigation }) {
  const app = useApp();
  const { width, height } = useWindowDimensions();

  const [screen, setScreen] = useState('employees');
  const [localEmployees, setLocalEmployees] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState(null);
  const [editingEmployeeId, setEditingEmployeeId] = useState(null);
  const [employeeForm, setEmployeeForm] = useState(emptyEmployeeForm());
  const [createdCredentials, setCreatedCredentials] = useState(null);
  const [accessDraft, setAccessDraft] = useState(null);
  const [message, setMessage] = useState('');
  const [formError, setFormError] = useState('');
  const [savingEmployee, setSavingEmployee] = useState(false);
  const [loadingEmployees, setLoadingEmployees] = useState(false);
  const [employeeLoadError, setEmployeeLoadError] = useState('');

  const employees = useMemo(() => {
    const merged = new Map();

    [...(app.employees || []), ...localEmployees]
      .map(normalizeEmployee)
      .forEach(employee => {
        const key = getEmployeeUniqueKey(employee);
        const existing = merged.get(key) || {};
        merged.set(key, { ...existing, ...employee });
      });

    return Array.from(merged.values()).sort((a, b) => {
      const aTime = new Date(a.updatedAt || a.createdAt || 0).getTime();
      const bTime = new Date(b.updatedAt || b.createdAt || 0).getTime();
      return bTime - aTime;
    });
  }, [app.employees, localEmployees]);

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();

    if (!q) return employees;

    return employees.filter(
      item =>
        item.name.toLowerCase().includes(q) ||
        item.role.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.phone.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q) ||
        item.department.toLowerCase().includes(q)
    );
  }, [employees, search]);

  const selectedEmployee = useMemo(
    () => employees.find(item => item.id === selectedEmployeeId) || null,
    [employees, selectedEmployeeId]
  );

  const stats = useMemo(() => {
    const active = employees.filter(item => item.active).length;
    const departments = new Set(employees.map(item => item.department)).size;
    const fullAccess = employees.filter(item =>
      Object.values(item.permissions || {}).some(value => value === 'full')
    ).length;

    return {
      total: employees.length,
      active,
      roles: ROLE_OPTIONS.length,
      departments,
      fullAccess,
    };
  }, [employees]);

  useFocusEffect(
    useCallback(() => {
      let mounted = true;
      setLoadingEmployees(true);
      setEmployeeLoadError('');

      listOperationHeadEmployees()
        .then(result => {
          if (!mounted) return;
          if (result?.ok && Array.isArray(result.data)) {
            setLocalEmployees(result.data.map(normalizeEmployee));
            return;
          }
          setEmployeeLoadError(result?.message || 'Employee data could not be loaded from backend.');
        })
        .catch(error => {
          if (!mounted) return;
          setEmployeeLoadError(error?.message || 'Employee data could not be loaded from backend.');
        })
        .finally(() => {
          if (mounted) setLoadingEmployees(false);
        });

      return () => {
        mounted = false;
      };
    }, [])
  );

  const goBackToPreviousPage = useCallback(() => {
    setFormError('');
    setMessage('');

    if (navigation?.canGoBack?.()) {
      navigation.goBack();
      return;
    }

    safeNavigate(navigation, ['OperationsDashboard', 'OperationHeadDashboard']);
  }, [navigation]);

  const handleBackPress = useCallback(() => {
    setFormError('');
    setMessage('');

    if (screen === 'employees') {
      goBackToPreviousPage();
      return true;
    }

    if (screen === 'editAccess') {
      setScreen('employeeDetails');
      return true;
    }

    if (screen === 'addEmployee') {
      if (editingEmployeeId && selectedEmployeeId) {
        setScreen('employeeDetails');
        return true;
      }

      setEditingEmployeeId(null);
      setSelectedEmployeeId(null);
      setScreen('employees');
      return true;
    }

    if (screen === 'employeeSuccess') {
      setScreen('employees');
      return true;
    }

    if (screen === 'employeeDetails') {
      setScreen('employees');
      return true;
    }

    setScreen('employees');
    return true;
  }, [editingEmployeeId, goBackToPreviousPage, screen, selectedEmployeeId]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      handleBackPress
    );

    return () => subscription.remove();
  }, [handleBackPress]);

  const showMessage = value => {
    setMessage(value);
    setTimeout(() => setMessage(''), 2200);
  };

  const updateEmployeeInStore = async (employeeId, payload) => {
    if (!app?.updateEmployee) {
      throw new Error('Employee backend update is unavailable.');
    }
    const result = await app.updateEmployee(employeeId, payload);
    if (result?.success === false) {
      throw new Error(result?.error || 'Employee update failed.');
    }
    await app?.refreshFromBackend?.();
    return result;
  };

  const addCreatedEmployeeToView = async payload => {
    setLocalEmployees(prev => [payload, ...prev.filter(item => item.id !== payload.id && item.employeeId !== payload.employeeId)]);
    await app?.refreshFromBackend?.();
  };

  const pickEmployeePhoto = async () => {
    setFormError('');

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      setFormError('Please allow gallery permission to upload employee photo.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: false,
      quality: 0.85,
    });

    if (result.canceled) return;

    const uri = result.assets?.[0]?.uri;

    if (uri) {
      setEmployeeForm(prev => ({ ...prev, avatar: uri }));
    }
  };

  const openAddEmployee = () => {
    const id = generateEmployeeId();
    const password = generatePassword();
    const role = 'Sales Executive';

    setEditingEmployeeId(null);
    setSelectedEmployeeId(null);
    setEmployeeForm({
      ...emptyEmployeeForm(),
      id,
      password,
      role,
      department: getRoleDepartment(role),
      permissions: getDefaultPermissions(role),
    });
    setCreatedCredentials(null);
    setFormError('');
    setMessage('');
    setScreen('addEmployee');
  };

  const openEditEmployee = employee => {
    const normalized = normalizeEmployee(employee);

    setEditingEmployeeId(normalized.id);
    setSelectedEmployeeId(normalized.id);
    setEmployeeForm({
      id: normalized.id,
      name: normalized.name,
      phone: normalized.phone,
      email: normalized.email,
      role: normalized.role,
      branch: normalized.branch || 'Hyderabad',
      department: normalized.department || getRoleDepartment(normalized.role),
      password:
        normalized.password ||
        normalized.employeePassword ||
        generatePassword(),
      avatar: normalized.avatar || '',
      permissions:
        normalized.permissions ||
        getDefaultPermissions(normalized.role),
    });
    setCreatedCredentials(null);
    setFormError('');
    setMessage('');
    setScreen('addEmployee');
  };

  const openEmployeeDetails = employee => {
    setSelectedEmployeeId(employee.id);
    setMessage('');
    setFormError('');
    setScreen('employeeDetails');
  };

  const openEditAccess = employee => {
    const normalized = normalizeEmployee(employee);

    setSelectedEmployeeId(normalized.id);
    setAccessDraft({
      id: normalized.id,
      role: normalized.role,
      department: normalized.department || getRoleDepartment(normalized.role),
      permissions:
        normalized.permissions ||
        getDefaultPermissions(normalized.role),
    });
    setMessage('');
    setFormError('');
    setScreen('editAccess');
  };

  const validateEmployeeForm = () => {
    if (!employeeForm.name.trim()) {
      setFormError('Please enter employee name.');
      return false;
    }

    if (!employeeForm.phone.trim()) {
      setFormError('Please enter employee phone number.');
      return false;
    }

    if (employeeForm.phone.replace(/\D/g, '').length < 10) {
      setFormError('Please enter a valid phone number.');
      return false;
    }

    if (!employeeForm.email.trim()) {
      setFormError('Please enter employee email address. Credentials will be sent to this email.');
      return false;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(employeeForm.email.trim())) {
      setFormError('Please enter a valid employee email address.');
      return false;
    }

    if (!ROLE_OPTIONS.includes(employeeForm.role)) {
      setFormError('Please select a valid role.');
      return false;
    }

    setFormError('');
    return true;
  };

  const saveEmployee = async () => {
    if (!validateEmployeeForm() || savingEmployee) return;

    const id = editingEmployeeId || employeeForm.id || generateEmployeeId();
    const password = employeeForm.password || generatePassword();
    const role = employeeForm.role;
    const permissions = employeeForm.permissions || getDefaultPermissions(role);
    const previousEmployee =
      employees.find(item => item.id === editingEmployeeId) || {};

    const payload = {
      ...previousEmployee,
      id,
      employeeId: id,
      loginId: id,
      name: employeeForm.name.trim(),
      employeeName: employeeForm.name.trim(),
      phone: employeeForm.phone.trim(),
      mobile: employeeForm.phone.trim(),
      email: employeeForm.email.trim(),
      role,
      designation: role,
      department: employeeForm.department.trim() || getRoleDepartment(role),
      branch: employeeForm.branch.trim() || 'Hyderabad',
      active:
        previousEmployee.active !== undefined
          ? previousEmployee.active
          : true,
      status: previousEmployee.active === false ? 'Inactive' : 'Active',
      avatar: employeeForm.avatar || DEFAULT_AVATAR,
      photo: employeeForm.avatar || DEFAULT_AVATAR,
      password,
      employeePassword: password,
      pin: password,
      permissions,
      accessPermissions: permissions,
      createdAt: previousEmployee.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setSavingEmployee(true);

    if (editingEmployeeId) {
      try {
        const result = await updateEmployeeInStore(editingEmployeeId, payload);
        const saved = result?.employee || payload;
        setSelectedEmployeeId(saved.employeeId || saved.id || id);
        showMessage(`${saved.name || payload.name} updated successfully.`);
        setScreen('employeeDetails');
      } catch (error) {
        setFormError(error?.message || 'Employee update failed. Please try again.');
      } finally {
        setSavingEmployee(false);
      }
      return;
    }

    try {
      const result = await createOperationHeadEmployee({
        employeeId: payload.employeeId,
        name: payload.name,
        mobileNumber: payload.phone.replace(/\D/g, '').slice(-10),
        email: payload.email.toLowerCase(),
        role: payload.role,
        department: payload.department,
        designation: payload.designation || payload.role,
        branch: payload.branch,
        avatarUrl: payload.avatar,
      });

      if (!result.ok) {
        setFormError(result.message || 'Employee was not created. Please try again.');
        return;
      }

      const backendEmployee = result.data?.employee || {};
      const backendEmployeeId = backendEmployee.employeeId || payload.employeeId || id;
      const serverEmployee = normalizeEmployee({
        ...payload,
        ...backendEmployee,
        id: backendEmployeeId,
        employeeId: backendEmployeeId,
        dbId: backendEmployee.id || backendEmployee.userId || '',
        loginId: result.data?.loginEmail || backendEmployee.email || payload.email.toLowerCase(),
        email: result.data?.loginEmail || backendEmployee.email || payload.email.toLowerCase(),
        password: '',
        employeePassword: '',
        pin: '',
      });

      await addCreatedEmployeeToView(serverEmployee);

      setSelectedEmployeeId(serverEmployee.id);
      setCreatedCredentials({
        id: serverEmployee.employeeId || serverEmployee.id,
        loginEmail: serverEmployee.email,
        name: serverEmployee.name,
        role: serverEmployee.role,
        phone: serverEmployee.phone,
        avatar: serverEmployee.avatar,
      });
      setScreen('employeeSuccess');
    } finally {
      setSavingEmployee(false);
    }
  };

  const saveAccess = async () => {
    if (!selectedEmployee || !accessDraft) {
      setFormError('Please select employee first.');
      return;
    }

    const payload = {
      role: accessDraft.role,
      designation: accessDraft.role,
      department: accessDraft.department || getRoleDepartment(accessDraft.role),
      permissions: accessDraft.permissions,
      accessPermissions: accessDraft.permissions,
      updatedAt: new Date().toISOString(),
    };

    try {
      await updateEmployeeInStore(selectedEmployee.id, payload);
      showMessage(`${selectedEmployee.name} access updated successfully.`);
      setScreen('employeeDetails');
    } catch (error) {
      setFormError(error?.message || 'Unable to update employee access.');
    }
  };

  const toggleEmployeeStatus = async employee => {
    const nextActive = !employee.active;

    try {
      if (app?.toggleEmployeeActive) {
        const result = await app.toggleEmployeeActive(employee.id);
        if (result?.success === false) throw new Error(result?.error || 'Status update failed.');
      } else {
        await updateEmployeeInStore(employee.id, {
          active: nextActive,
          status: nextActive ? 'ACTIVE' : 'INACTIVE',
          updatedAt: new Date().toISOString(),
        });
      }
      await app?.refreshFromBackend?.();
      showMessage(`${employee.name} marked as ${nextActive ? 'Active' : 'Inactive'}.`);
    } catch (error) {
      showMessage(error?.message || 'Unable to change employee status.');
    }
  };

  const updateFormRole = role => {
    setEmployeeForm(prev => ({
      ...prev,
      role,
      department: getRoleDepartment(role),
      permissions: getDefaultPermissions(role),
    }));
  };

  const updateAccessRole = role => {
    setAccessDraft(prev => ({
      ...prev,
      role,
      department: getRoleDepartment(role),
      permissions: getDefaultPermissions(role),
    }));
  };

  const updateAccessLevel = (key, level) => {
    setAccessDraft(prev => ({
      ...prev,
      permissions: {
        ...(prev?.permissions || {}),
        [key]: level,
      },
    }));
  };

  const renderHeader = ({
    title,
    subtitle,
    showBack = false,
    onBack,
    showAddButton = !showBack,
  }) => (
    <>
      <View style={styles.header}>
        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.logoSide}
          onPress={showBack ? onBack : undefined}
        >
          {showBack ? (
            <Ionicons name="arrow-back" size={22} color={COLORS.navy} />
          ) : null}

          <Image source={LOGO} style={styles.logoImage} resizeMode="contain" />
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.avatarWrap}
          onPress={() =>
            safeNavigate(navigation, ['OperationsProfile', 'OperationHeadProfile'])
          }
        >
          <Ionicons name="person" size={22} color={COLORS.teal} />
        </TouchableOpacity>
      </View>

      <View style={styles.titleRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>

        {showAddButton ? (
          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.addTopBtn}
            onPress={openAddEmployee}
          >
            <Ionicons name="add-circle-outline" size={17} color={COLORS.white} />
            <Text style={styles.addTopText}>Add</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </>
  );

  const renderEmployeesHome = () => (
    <>
      {renderHeader({
        title: 'Operations Employees',
        subtitle: 'Create employees with fixed roles and control access permissions.',
        showBack: true,
        showAddButton: true,
        onBack: handleBackPress,
      })}

      {message ? <NoticeBox message={message} /> : null}

      <View style={styles.searchBox}>
        <Ionicons name="search-outline" size={22} color={COLORS.text} />

        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search employee, role or department"
          placeholderTextColor={COLORS.muted}
          style={styles.searchInput}
        />

        {search.length > 0 ? (
          <TouchableOpacity activeOpacity={0.85} onPress={() => setSearch('')}>
            <Ionicons name="close-circle" size={20} color={COLORS.muted} />
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={styles.statsRow}>
        <StatCard
          icon="people-outline"
          label="Employees"
          value={stats.total}
          color={COLORS.teal}
          bg={COLORS.tealSoft}
        />

        <StatCard
          icon="checkmark-circle-outline"
          label="Active"
          value={stats.active}
          color={COLORS.green}
          bg={COLORS.greenSoft}
        />

        <StatCard
          icon="ribbon-outline"
          label="Roles"
          value={stats.roles}
          color={COLORS.purple}
          bg={COLORS.purpleSoft}
        />

        <StatCard
          icon="business-outline"
          label="Depts"
          value={stats.departments}
          color={COLORS.orange}
          bg={COLORS.orangeSoft}
        />
      </View>

      <View style={styles.roleInfoCard}>
        <View style={styles.roleInfoIcon}>
          <Ionicons name="shield-checkmark-outline" size={24} color={COLORS.teal} />
        </View>

        <View style={{ flex: 1 }}>
          <Text style={styles.roleInfoTitle}>Only role-based employees</Text>
          <Text style={styles.roleInfoText}>
            Operations Head can create employees and edit access. Work assignment is removed from this screen.
          </Text>
        </View>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Created Employees</Text>
        <Text style={styles.sectionSubtitle}>
          Credentials are emailed to each employee after creation.
        </Text>
      </View>

      {employeeLoadError ? <ErrorBox message={employeeLoadError} /> : null}
      {loadingEmployees ? (
        <View style={styles.loadingEmployeesBox}>
          <ActivityIndicator size="small" color={COLORS.teal} />
          <Text style={styles.loadingEmployeesText}>Loading employees from backend...</Text>
        </View>
      ) : null}

      {filteredEmployees.length ? (
        filteredEmployees.map(item => (
          <EmployeeCard
            key={item.id}
            employee={item}
            onOpen={() => openEmployeeDetails(item)}
            onEdit={() => openEditEmployee(item)}
            onAccess={() => openEditAccess(item)}
            onCall={() => callPhone(item.phone)}
          />
        ))
      ) : (
        <EmptyState
          icon="people-outline"
          title="No employees found"
          text="Create your first role employee to give login and access permissions."
          actionText="Add Employee"
          onAction={openAddEmployee}
        />
      )}
    </>
  );

  const renderAddEmployee = () => {
    const isEdit = !!editingEmployeeId;

    return (
      <>
        {renderHeader({
          title: isEdit ? 'Edit Employee' : 'Add Role Employee',
          subtitle: isEdit
            ? 'Update employee profile, role and login credentials.'
            : 'Create employee, choose role and generate login credentials.',
          showBack: true,
          showAddButton: false,
          onBack: handleBackPress,
        })}

        {formError ? <ErrorBox message={formError} /> : null}

        <View style={styles.formCard}>
          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.photoUpload}
            onPress={pickEmployeePhoto}
          >
            <Image
              source={getImageSource(employeeForm.avatar)}
              style={styles.photoAvatar}
            />

            <View style={{ flex: 1 }}>
              <Text style={styles.photoText}>
                {employeeForm.avatar ? 'Change Employee Photo' : 'Upload Employee Photo'}
              </Text>
              <Text style={styles.photoSub}>
                Photo will be visible in employee profile.
              </Text>
            </View>

            <Ionicons name="camera-outline" size={22} color={COLORS.teal} />
          </TouchableOpacity>

          <InputField
            label="Employee Name *"
            value={employeeForm.name}
            onChangeText={value =>
              setEmployeeForm(prev => ({ ...prev, name: value }))
            }
            placeholder="Enter employee name"
            icon="person-outline"
          />

          <InputField
            label="Phone Number *"
            value={employeeForm.phone}
            onChangeText={value =>
              setEmployeeForm(prev => ({ ...prev, phone: value }))
            }
            placeholder="Enter mobile number"
            keyboardType="phone-pad"
            icon="call-outline"
          />

          <InputField
            label="Email"
            value={employeeForm.email}
            onChangeText={value =>
              setEmployeeForm(prev => ({ ...prev, email: value }))
            }
            placeholder="Enter email address"
            keyboardType="email-address"
            icon="mail-outline"
          />

          <InputField
            label="Branch"
            value={employeeForm.branch}
            onChangeText={value =>
              setEmployeeForm(prev => ({ ...prev, branch: value }))
            }
            placeholder="Enter branch"
            icon="location-outline"
          />

          <Text style={styles.inputLabel}>Employee Role *</Text>

          <View style={styles.roleWrap}>
            {ROLE_OPTIONS.map(role => (
              <TouchableOpacity
                key={role}
                activeOpacity={0.85}
                style={[
                  styles.roleChip,
                  employeeForm.role === role && styles.roleChipActive,
                ]}
                onPress={() => updateFormRole(role)}
              >
                <Text
                  style={[
                    styles.roleText,
                    employeeForm.role === role && styles.roleTextActive,
                  ]}
                >
                  {role}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.departmentBox}>
            <Ionicons name="business-outline" size={18} color={COLORS.teal} />
            <View style={{ flex: 1 }}>
              <Text style={styles.departmentLabel}>Department</Text>
              <Text style={styles.departmentValue}>
                {employeeForm.department || getRoleDepartment(employeeForm.role)}
              </Text>
            </View>
          </View>

          <PermissionPreview
            permissions={employeeForm.permissions}
            title="Default Access For This Role"
          />

          <View style={styles.credentialPreview}>
            <Text style={styles.credentialPreviewTitle}>Login Credentials</Text>

            <View style={styles.credentialRow}>
              <Text style={styles.credentialLabel}>Login Email</Text>
              <Text style={styles.credentialValue}>
                {employeeForm.email || 'Employee email'}
              </Text>
            </View>

            <View style={styles.credentialRow}>
              <Text style={styles.credentialLabel}>Temporary Password</Text>
              <Text style={styles.credentialValue}>Sent by email</Text>
            </View>

            <Text style={styles.loginNoteText}>
              Backend will generate a temporary password and email it to the employee after creation.
            </Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.88}
            style={[styles.primaryBtn, savingEmployee && { opacity: 0.75 }]}
            onPress={saveEmployee}
            disabled={savingEmployee}
          >
            {savingEmployee ? (
              <ActivityIndicator size="small" color={COLORS.white} />
            ) : (
              <Ionicons name="save-outline" size={18} color={COLORS.white} />
            )}
            <Text style={styles.primaryText}>
              {savingEmployee
                ? 'Creating Employee...'
                : isEdit
                  ? 'Update Employee'
                  : 'Create Employee & Email Credentials'}
            </Text>
          </TouchableOpacity>
        </View>
      </>
    );
  };

  const renderEmployeeSuccess = () => {
    const item = createdCredentials;

    return (
      <>
        {renderHeader({
          title: 'Employee Created',
          subtitle: 'Login credentials were sent to the employee email address.',
          showBack: true,
          showAddButton: false,
          onBack: handleBackPress,
        })}

        <View style={styles.successBigCard}>
          <Ionicons name="checkmark-circle" size={64} color={COLORS.green} />

          <Text style={styles.successTitle}>Employee Added Successfully</Text>
          <Text style={styles.successSubtitle}>
            The employee can login after receiving the email credentials.
          </Text>

          <Image source={getImageSource(item?.avatar)} style={styles.successAvatar} />

          <Text style={styles.successName}>{item?.name || 'Employee'}</Text>
          <Text style={styles.successRole}>{item?.role || 'Employee'}</Text>

          <View style={styles.credentialsBox}>
            <View style={styles.credentialsLine}>
              <Text style={styles.credentialsLabel}>Login Email</Text>
              <Text style={styles.credentialsValue}>{item?.loginEmail}</Text>
            </View>

            <View style={styles.credentialsLine}>
              <Text style={styles.credentialsLabel}>Password</Text>
              <Text style={styles.credentialsValue}>Sent to email</Text>
            </View>
          </View>

          <View style={styles.loginNoteBox}>
            <Ionicons name="information-circle-outline" size={18} color={COLORS.blue} />
            <Text style={styles.loginNoteText}>
              Do not share passwords manually. The backend has sent a temporary password to the employee email.
            </Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.88}
            style={styles.primaryBtn}
            onPress={() => setScreen('employees')}
          >
            <Ionicons name="people-outline" size={18} color={COLORS.white} />
            <Text style={styles.primaryText}>Back to Employees</Text>
          </TouchableOpacity>
        </View>
      </>
    );
  };

  const renderEmployeeDetails = () => {
    const employee = selectedEmployee;

    if (!employee) {
      return (
        <>
          {renderHeader({
            title: 'Employee Details',
            subtitle: 'Employee not found.',
            showBack: true,
            showAddButton: false,
            onBack: handleBackPress,
          })}

          <EmptyState
            icon="person-outline"
            title="Employee Not Found"
            text="Please go back and select another employee."
          />
        </>
      );
    }

    return (
      <>
        {renderHeader({
          title: 'Employee Details',
          subtitle: 'View role, credentials and access permissions.',
          showBack: true,
          showAddButton: false,
          onBack: handleBackPress,
        })}

        {message ? <NoticeBox message={message} /> : null}

        <View style={styles.detailsHero}>
          <Image source={getImageSource(employee.avatar)} style={styles.detailsAvatar} />

          <Text style={styles.detailsName}>{employee.name}</Text>
          <Text style={styles.detailsRole}>{employee.role}</Text>
          <Text style={styles.detailsDepartment}>{employee.department}</Text>

          <View style={[styles.activePill, !employee.active && styles.inactivePill]}>
            <Text style={[styles.activeText, !employee.active && styles.inactiveText]}>
              {employee.active ? 'Active' : 'Inactive'}
            </Text>
          </View>
        </View>

        <View style={styles.detailsCard}>
          <Text style={styles.detailsSectionTitle}>Login Credentials</Text>

          <View style={styles.credentialsBox}>
            <View style={styles.credentialsLine}>
              <Text style={styles.credentialsLabel}>Login Email</Text>
              <Text style={styles.credentialsValue}>{employee.email || 'Not added'}</Text>
            </View>

            <View style={styles.credentialsLine}>
              <Text style={styles.credentialsLabel}>Password</Text>
              <Text style={styles.credentialsValue}>Sent to email</Text>
            </View>
          </View>

          <Text style={styles.detailsSectionTitle}>Profile Information</Text>

          <InfoRow label="Phone" value={employee.phone || 'Not added'} />
          <InfoRow label="Email" value={employee.email || 'Not added'} />
          <InfoRow label="Role" value={employee.role} />
          <InfoRow
            label="Department"
            value={employee.department || getRoleDepartment(employee.role)}
          />
          <InfoRow label="Branch" value={employee.branch || 'Hyderabad'} />
          <InfoRow label="Created On" value={formatDate(employee.createdAt)} />

          <View style={styles.actionRowBig}>
            <TouchableOpacity
              activeOpacity={0.88}
              style={styles.actionOutlineBtn}
              onPress={() => openEditEmployee(employee)}
            >
              <Ionicons name="create-outline" size={17} color={COLORS.teal} />
              <Text style={styles.actionOutlineText}>Edit</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.88}
              style={styles.actionOutlineBtn}
              onPress={() => openEditAccess(employee)}
            >
              <Ionicons name="shield-checkmark-outline" size={17} color={COLORS.purple} />
              <Text style={[styles.actionOutlineText, { color: COLORS.purple }]}>
                Access
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.88}
              style={styles.actionOutlineBtn}
              onPress={() => toggleEmployeeStatus(employee)}
            >
              <Ionicons
                name={employee.active ? 'pause-circle-outline' : 'checkmark-circle-outline'}
                size={17}
                color={employee.active ? COLORS.orange : COLORS.green}
              />
              <Text
                style={[
                  styles.actionOutlineText,
                  { color: employee.active ? COLORS.orange : COLORS.green },
                ]}
              >
                {employee.active ? 'Inactive' : 'Active'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.detailsCard}>
          <Text style={styles.detailsSectionTitle}>Access Permissions</Text>
          <PermissionList permissions={employee.permissions || {}} />
        </View>
      </>
    );
  };

  const renderEditAccess = () => {
    const employee = selectedEmployee;

    if (!employee || !accessDraft) {
      return (
        <>
          {renderHeader({
            title: 'Edit Access',
            subtitle: 'Employee not selected.',
            showBack: true,
            showAddButton: false,
            onBack: handleBackPress,
          })}

          <EmptyState
            icon="shield-outline"
            title="No employee selected"
            text="Please select an employee first."
          />
        </>
      );
    }

    return (
      <>
        {renderHeader({
          title: 'Edit Access',
          subtitle: 'Operations Head can allow or remove screen/data access for this employee.',
          showBack: true,
          showAddButton: false,
          onBack: handleBackPress,
        })}

        {formError ? <ErrorBox message={formError} /> : null}

        <View style={styles.accessHero}>
          <Image source={getImageSource(employee.avatar)} style={styles.accessAvatar} />

          <View style={{ flex: 1 }}>
            <Text style={styles.accessName}>{employee.name}</Text>
            <Text style={styles.accessId}>ID: {employee.id}</Text>
            <Text style={styles.accessRoleText}>{accessDraft.role}</Text>
          </View>
        </View>

        <View style={styles.detailsCard}>
          <Text style={styles.detailsSectionTitle}>Change Role</Text>
          <Text style={styles.detailsSubText}>
            Changing role will reset default access for that role.
          </Text>

          <View style={styles.roleWrap}>
            {ROLE_OPTIONS.map(role => (
              <TouchableOpacity
                key={role}
                activeOpacity={0.85}
                style={[
                  styles.roleChip,
                  accessDraft.role === role && styles.roleChipActive,
                ]}
                onPress={() => updateAccessRole(role)}
              >
                <Text
                  style={[
                    styles.roleText,
                    accessDraft.role === role && styles.roleTextActive,
                  ]}
                >
                  {role}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.departmentBox}>
            <Ionicons name="business-outline" size={18} color={COLORS.teal} />
            <View style={{ flex: 1 }}>
              <Text style={styles.departmentLabel}>Department</Text>
              <Text style={styles.departmentValue}>
                {accessDraft.department || getRoleDepartment(accessDraft.role)}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.detailsCard}>
          <Text style={styles.detailsSectionTitle}>Access Control</Text>
          <Text style={styles.detailsSubText}>
            Choose No, View, Limited, Assigned or Full access for each module.
          </Text>

          {ACCESS_ITEMS.map(item => (
            <AccessEditRow
              key={item.key}
              item={item}
              value={accessDraft.permissions?.[item.key] || 'no'}
              onChange={level => updateAccessLevel(item.key, level)}
            />
          ))}

          <TouchableOpacity
            activeOpacity={0.88}
            style={styles.primaryBtn}
            onPress={saveAccess}
          >
            <Ionicons name="save-outline" size={18} color={COLORS.white} />
            <Text style={styles.primaryText}>Save Access</Text>
          </TouchableOpacity>
        </View>
      </>
    );
  };

  const renderBody = () => {
    if (screen === 'addEmployee') return renderAddEmployee();
    if (screen === 'employeeSuccess') return renderEmployeeSuccess();
    if (screen === 'employeeDetails') return renderEmployeeDetails();
    if (screen === 'editAccess') return renderEditAccess();

    return renderEmployeesHome();
  };

  return (
    <SafeAreaView
      style={[
        styles.safe,
        Platform.OS === 'web' ? { width, height, overflow: 'hidden' } : null,
      ]}
    >
      <View style={styles.page}>
        <View style={styles.bgBlobOne} />
        <View style={styles.bgBlobTwo} />

        <ScrollView
          style={styles.scroll}
          showsVerticalScrollIndicator={false}
          bounces={false}
          contentContainerStyle={styles.scrollContent}
        >
          {renderBody()}
          <View style={{ height: 110 }} />
        </ScrollView>

        <OperationsBottomNavigation
          navigation={navigation}
          active="Employees"
          activeTab="Employees"
        />
      </View>
    </SafeAreaView>
  );
}

function NoticeBox({ message }) {
  return (
    <View style={styles.noticeBox}>
      <Ionicons name="checkmark-circle-outline" size={18} color={COLORS.green} />
      <Text style={styles.noticeText}>{message}</Text>
    </View>
  );
}

function ErrorBox({ message }) {
  return (
    <View style={styles.errorBox}>
      <Ionicons name="alert-circle-outline" size={18} color={COLORS.red} />
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}

function StatCard({ icon, label, value, color, bg }) {
  return (
    <View style={styles.statCard}>
      <View style={[styles.statIcon, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={21} color={color} />
      </View>

      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
    </View>
  );
}

function EmployeeCard({ employee, onOpen, onEdit, onAccess, onCall }) {
  return (
    <TouchableOpacity activeOpacity={0.9} style={styles.employeeCard} onPress={onOpen}>
      <Image source={getImageSource(employee.avatar)} style={styles.empAvatar} />

      <View style={styles.empContent}>
        <View style={styles.empTopRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.empName} numberOfLines={1}>
              {employee.name}
            </Text>
            <Text style={styles.empRole} numberOfLines={1}>
              {employee.role}
            </Text>
            <Text style={styles.empId}>ID: {employee.id}</Text>
          </View>

          <View style={[styles.activePill, !employee.active && styles.inactivePill]}>
            <Text style={[styles.activeText, !employee.active && styles.inactiveText]}>
              {employee.active ? 'Active' : 'Inactive'}
            </Text>
          </View>
        </View>

        <View style={styles.empMetaRow}>
          <MetaItem icon="business-outline" text={employee.department} />
          <MetaItem icon="location-outline" text={employee.branch || 'Hyderabad'} />
        </View>

        <AccessMiniSummary permissions={employee.permissions || {}} />

        <View style={styles.cardActions}>
          <TouchableOpacity activeOpacity={0.85} style={styles.miniBtn} onPress={onEdit}>
            <Ionicons name="create-outline" size={15} color={COLORS.teal} />
            <Text style={styles.miniBtnText}>Edit</Text>
          </TouchableOpacity>

          <TouchableOpacity activeOpacity={0.85} style={styles.miniBtnPrimary} onPress={onAccess}>
            <Ionicons name="shield-checkmark-outline" size={15} color={COLORS.white} />
            <Text style={styles.miniBtnTextWhite}>Access</Text>
          </TouchableOpacity>

          <TouchableOpacity activeOpacity={0.85} style={styles.miniBtn} onPress={onCall}>
            <Ionicons name="call-outline" size={15} color={COLORS.teal} />
            <Text style={styles.miniBtnText}>Call</Text>
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );
}

function AccessMiniSummary({ permissions }) {
  const fullCount = Object.values(permissions).filter(value => value === 'full').length;
  const limitedCount = Object.values(permissions).filter(value => value === 'limited').length;
  const assignedCount = Object.values(permissions).filter(value => value === 'assigned').length;
  const noCount = Object.values(permissions).filter(value => value === 'no').length;

  return (
    <View style={styles.accessMiniRow}>
      <AccessCount label="Full" value={fullCount} color={COLORS.green} bg={COLORS.greenSoft} />
      <AccessCount label="Limited" value={limitedCount} color={COLORS.orange} bg={COLORS.orangeSoft} />
      <AccessCount label="Assigned" value={assignedCount} color={COLORS.purple} bg={COLORS.purpleSoft} />
      <AccessCount label="No" value={noCount} color={COLORS.red} bg={COLORS.redSoft} />
    </View>
  );
}

function AccessCount({ label, value, color, bg }) {
  return (
    <View style={[styles.accessCount, { backgroundColor: bg }]}>
      <Text style={[styles.accessCountValue, { color }]}>{value}</Text>
      <Text style={[styles.accessCountLabel, { color }]}>{label}</Text>
    </View>
  );
}

function MetaItem({ icon, text }) {
  return (
    <View style={styles.metaBox}>
      <Ionicons name={icon} size={15} color={COLORS.teal} />
      <Text style={styles.metaText} numberOfLines={1}>
        {text}
      </Text>
    </View>
  );
}

function InputField({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  icon,
}) {
  return (
    <View style={styles.inputWrap}>
      <Text style={styles.inputLabel}>{label}</Text>

      <View style={styles.inputRow}>
        <Ionicons name={icon} size={18} color={COLORS.teal} />

        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={COLORS.muted}
          keyboardType={keyboardType || 'default'}
          autoCapitalize={keyboardType === 'email-address' ? 'none' : 'sentences'}
          style={styles.input}
        />
      </View>
    </View>
  );
}

function InfoRow({ label, value }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue} numberOfLines={2}>
        {String(value ?? '-')}
      </Text>
    </View>
  );
}

function PermissionPreview({ permissions, title }) {
  return (
    <View style={styles.permissionPreview}>
      <Text style={styles.permissionPreviewTitle}>{title}</Text>

      <View style={styles.permissionPreviewGrid}>
        {ACCESS_ITEMS.slice(0, 8).map(item => {
          const level = getAccessLevel(permissions?.[item.key] || 'no');

          return (
            <View key={item.key} style={styles.permissionChip}>
              <Text style={styles.permissionChipTitle} numberOfLines={1}>
                {item.title}
              </Text>

              <View style={[styles.permissionLevelPill, { backgroundColor: level.bg }]}>
                <Text style={[styles.permissionLevelText, { color: level.color }]}>
                  {level.label}
                </Text>
              </View>
            </View>
          );
        })}
      </View>

      <Text style={styles.permissionPreviewNote}>
        Operations Head can change these later from employee Access option.
      </Text>
    </View>
  );
}

function PermissionList({ permissions }) {
  return (
    <View>
      {ACCESS_ITEMS.map(item => {
        const level = getAccessLevel(permissions?.[item.key] || 'no');

        return (
          <View key={item.key} style={styles.permissionRow}>
            <View style={styles.permissionIcon}>
              <Ionicons name={item.icon} size={18} color={COLORS.teal} />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.permissionTitle}>{item.title}</Text>
              <Text style={styles.permissionSubtitle}>{item.subtitle}</Text>
            </View>

            <View style={[styles.permissionPill, { backgroundColor: level.bg }]}>
              <Text style={[styles.permissionPillText, { color: level.color }]}>
                {level.label}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

function AccessEditRow({ item, value, onChange }) {
  const selected = getAccessLevel(value);

  return (
    <View style={styles.accessEditRow}>
      <View style={styles.accessEditHeader}>
        <View style={styles.permissionIcon}>
          <Ionicons name={item.icon} size={18} color={COLORS.teal} />
        </View>

        <View style={{ flex: 1 }}>
          <Text style={styles.permissionTitle}>{item.title}</Text>
          <Text style={styles.permissionSubtitle}>{item.subtitle}</Text>
        </View>

        <View style={[styles.permissionPill, { backgroundColor: selected.bg }]}>
          <Text style={[styles.permissionPillText, { color: selected.color }]}>
            {selected.label}
          </Text>
        </View>
      </View>

      <View style={styles.levelRow}>
        {ACCESS_LEVELS.map(level => {
          const active = value === level.key;

          return (
            <TouchableOpacity
              key={level.key}
              activeOpacity={0.85}
              style={[
                styles.levelBtn,
                active && {
                  backgroundColor: level.bg,
                  borderColor: level.color,
                },
              ]}
              onPress={() => onChange(level.key)}
            >
              <Text
                style={[
                  styles.levelBtnText,
                  active && {
                    color: level.color,
                    fontWeight: '900',
                  },
                ]}
              >
                {level.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

function EmptyState({ icon, title, text, actionText, onAction }) {
  return (
    <View style={styles.emptyBox}>
      <Ionicons name={icon} size={36} color={COLORS.muted} />
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyText}>{text}</Text>

      {actionText ? (
        <TouchableOpacity
          activeOpacity={0.88}
          style={styles.emptyActionBtn}
          onPress={onAction}
        >
          <Text style={styles.emptyActionText}>{actionText}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },

  page: {
    flex: 1,
    backgroundColor: COLORS.bg,
    overflow: 'hidden',
  },

  scroll: {
    flex: 1,
  },

  scrollContent: {
    paddingHorizontal: 13,
    paddingTop: Platform.OS === 'android' ? 14 : 8,
  },

  bgBlobOne: {
    position: 'absolute',
    top: -25,
    right: -45,
    width: 195,
    height: 155,
    borderBottomLeftRadius: 125,
    backgroundColor: '#DDF5F6',
    opacity: 0.65,
  },

  bgBlobTwo: {
    position: 'absolute',
    top: 70,
    right: 45,
    width: 100,
    height: 82,
    borderRadius: 60,
    backgroundColor: '#EEF9F0',
    opacity: 0.5,
  },

  header: {
    marginTop: 6,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  logoSide: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },

  logoImage: {
    width: 184,
    height: 48,
    marginLeft: 4,
  },

  avatarWrap: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: COLORS.white,
    borderWidth: 1.5,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOW,
  },

  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  title: {
    color: COLORS.navy,
    fontSize: 26,
    lineHeight: 33,
    fontWeight: '900',
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
  },

  subtitle: {
    marginTop: 5,
    color: COLORS.text,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '500',
  },

  addTopBtn: {
    minHeight: 39,
    borderRadius: 12,
    backgroundColor: COLORS.teal,
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 10,
  },

  addTopText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '900',
    marginLeft: 5,
  },

  noticeBox: {
    marginTop: 14,
    borderRadius: 13,
    backgroundColor: COLORS.greenSoft,
    borderWidth: 1,
    borderColor: '#BFE8C7',
    paddingHorizontal: 11,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },

  noticeText: {
    flex: 1,
    marginLeft: 7,
    color: COLORS.green,
    fontSize: 12.2,
    fontWeight: '900',
  },

  errorBox: {
    marginTop: 14,
    borderRadius: 13,
    backgroundColor: COLORS.redSoft,
    borderWidth: 1,
    borderColor: '#F4B6B4',
    paddingHorizontal: 11,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },

  errorText: {
    flex: 1,
    marginLeft: 7,
    color: COLORS.red,
    fontSize: 12.2,
    fontWeight: '900',
  },

  searchBox: {
    marginTop: 22,
    height: 55,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    ...SHADOW,
  },

  searchInput: {
    flex: 1,
    marginLeft: 9,
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '600',
  },

  statsRow: {
    marginTop: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },

  statCard: {
    width: '23.5%',
    height: 108,
    borderRadius: 15,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    ...SHADOW,
  },

  statIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 7,
  },

  statLabel: {
    color: COLORS.navyDark,
    fontSize: 9.6,
    fontWeight: '900',
    textAlign: 'center',
  },

  statValue: {
    marginTop: 5,
    fontSize: 21,
    fontWeight: '900',
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
  },

  roleInfoCard: {
    marginTop: 18,
    borderRadius: 18,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    ...SHADOW,
  },

  roleInfoIcon: {
    width: 50,
    height: 50,
    borderRadius: 18,
    backgroundColor: COLORS.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },

  roleInfoTitle: {
    color: COLORS.navy,
    fontSize: 14.5,
    fontWeight: '900',
  },

  roleInfoText: {
    marginTop: 4,
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '700',
  },

  sectionHeader: {
    marginTop: 24,
    marginBottom: 11,
  },

  sectionTitle: {
    color: COLORS.navy,
    fontSize: 21,
    fontWeight: '900',
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
  },

  sectionSubtitle: {
    marginTop: 3,
    color: COLORS.muted,
    fontSize: 12.2,
    fontWeight: '700',
  },

  loadingEmployeesBox: {
    marginBottom: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.white,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },

  loadingEmployeesText: {
    marginLeft: 10,
    color: COLORS.muted,
    fontSize: 13,
    fontWeight: '700',
  },

  employeeCard: {
    marginBottom: 13,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 12,
    flexDirection: 'row',
    ...SHADOW,
  },

  empAvatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    marginRight: 12,
    backgroundColor: COLORS.line,
  },

  empContent: {
    flex: 1,
  },

  empTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },

  empName: {
    color: COLORS.navy,
    fontSize: 15.5,
    fontWeight: '900',
  },

  empRole: {
    marginTop: 3,
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: '600',
  },

  empId: {
    marginTop: 3,
    color: COLORS.muted,
    fontSize: 11.5,
    fontWeight: '700',
  },

  activePill: {
    minHeight: 25,
    borderRadius: 13,
    paddingHorizontal: 10,
    backgroundColor: COLORS.greenSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },

  inactivePill: {
    backgroundColor: COLORS.redSoft,
  },

  activeText: {
    color: COLORS.green,
    fontSize: 10,
    fontWeight: '900',
  },

  inactiveText: {
    color: COLORS.red,
  },

  empMetaRow: {
    marginTop: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },

  metaBox: {
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 12,
    marginBottom: 5,
  },

  metaText: {
    marginLeft: 5,
    color: COLORS.text,
    fontSize: 11.5,
    fontWeight: '700',
  },

  accessMiniRow: {
    marginTop: 9,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },

  accessCount: {
    minWidth: 58,
    minHeight: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
    marginBottom: 5,
    paddingHorizontal: 6,
  },

  accessCountValue: {
    fontSize: 13,
    fontWeight: '900',
  },

  accessCountLabel: {
    marginTop: 1,
    fontSize: 8.5,
    fontWeight: '900',
  },

  cardActions: {
    marginTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },

  miniBtn: {
    width: '31%',
    height: 35,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.teal,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  miniBtnPrimary: {
    width: '31%',
    height: 35,
    borderRadius: 10,
    backgroundColor: COLORS.teal,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  miniBtnText: {
    marginLeft: 4,
    color: COLORS.teal,
    fontSize: 10.5,
    fontWeight: '900',
  },

  miniBtnTextWhite: {
    marginLeft: 4,
    color: COLORS.white,
    fontSize: 10.5,
    fontWeight: '900',
  },

  formCard: {
    marginTop: 18,
    borderRadius: 18,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 14,
    ...SHADOW,
  },

  photoUpload: {
    minHeight: 86,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: '#F8FAFC',
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },

  photoAvatar: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: COLORS.line,
    marginRight: 12,
  },

  photoText: {
    color: COLORS.navy,
    fontSize: 14,
    fontWeight: '900',
  },

  photoSub: {
    marginTop: 4,
    color: COLORS.muted,
    fontSize: 11.5,
    fontWeight: '700',
  },

  inputWrap: {
    marginTop: 14,
  },

  inputLabel: {
    color: COLORS.navyDark,
    fontSize: 12.5,
    fontWeight: '900',
    marginBottom: 7,
    marginTop: 12,
  },

  inputRow: {
    minHeight: 50,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
  },

  input: {
    flex: 1,
    marginLeft: 9,
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: '700',
  },

  roleWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },

  roleChip: {
    minHeight: 36,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.white,
    paddingHorizontal: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    marginBottom: 8,
  },

  roleChipActive: {
    borderColor: COLORS.teal,
    backgroundColor: COLORS.tealSoft,
  },

  roleText: {
    color: COLORS.text,
    fontSize: 11.5,
    fontWeight: '800',
  },

  roleTextActive: {
    color: COLORS.teal,
    fontWeight: '900',
  },

  departmentBox: {
    marginTop: 12,
    minHeight: 55,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
  },

  departmentLabel: {
    marginLeft: 9,
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '800',
  },

  departmentValue: {
    marginLeft: 9,
    marginTop: 2,
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: '900',
  },

  credentialPreview: {
    marginTop: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: '#F8FAFC',
    padding: 13,
  },

  credentialPreviewTitle: {
    color: COLORS.navy,
    fontSize: 14,
    fontWeight: '900',
    marginBottom: 8,
  },

  credentialRow: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  credentialLabel: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '800',
  },

  credentialValue: {
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: '900',
  },

  regenerateBtn: {
    marginTop: 10,
    minHeight: 36,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },

  regenerateText: {
    marginLeft: 6,
    color: COLORS.teal,
    fontSize: 12,
    fontWeight: '900',
  },

  primaryBtn: {
    marginTop: 18,
    minHeight: 50,
    borderRadius: 13,
    backgroundColor: COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    ...SHADOW,
  },

  primaryText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '900',
    marginLeft: 7,
  },

  successBigCard: {
    marginTop: 22,
    borderRadius: 22,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 18,
    alignItems: 'center',
    ...SHADOW,
  },

  successTitle: {
    marginTop: 12,
    color: COLORS.navy,
    fontSize: 20,
    fontWeight: '900',
    textAlign: 'center',
  },

  successSubtitle: {
    marginTop: 6,
    color: COLORS.muted,
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '700',
    textAlign: 'center',
  },

  successAvatar: {
    marginTop: 16,
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: COLORS.line,
  },

  successName: {
    marginTop: 10,
    color: COLORS.navy,
    fontSize: 18,
    fontWeight: '900',
  },

  successRole: {
    marginTop: 3,
    color: COLORS.teal,
    fontSize: 13,
    fontWeight: '900',
  },

  credentialsBox: {
    marginTop: 13,
    width: '100%',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: '#F8FAFC',
    padding: 13,
  },

  credentialsLine: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  credentialsLabel: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '800',
  },

  credentialsValue: {
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: '900',
  },

  loginNoteBox: {
    marginTop: 14,
    borderRadius: 13,
    backgroundColor: COLORS.blueSoft,
    borderWidth: 1,
    borderColor: '#C7D9FB',
    padding: 11,
    flexDirection: 'row',
    alignItems: 'center',
  },

  loginNoteText: {
    flex: 1,
    marginLeft: 7,
    color: COLORS.blue,
    fontSize: 11.8,
    lineHeight: 17,
    fontWeight: '800',
  },

  detailsHero: {
    marginTop: 18,
    borderRadius: 22,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
    padding: 18,
    ...SHADOW,
  },

  detailsAvatar: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: COLORS.line,
  },

  detailsName: {
    marginTop: 11,
    color: COLORS.navy,
    fontSize: 21,
    fontWeight: '900',
    textAlign: 'center',
  },

  detailsRole: {
    marginTop: 4,
    color: COLORS.teal,
    fontSize: 14,
    fontWeight: '900',
    textAlign: 'center',
  },

  detailsDepartment: {
    marginTop: 3,
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
  },

  detailsCard: {
    marginTop: 16,
    borderRadius: 18,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 14,
    ...SHADOW,
  },

  detailsSectionTitle: {
    color: COLORS.navy,
    fontSize: 16,
    fontWeight: '900',
    marginBottom: 10,
  },

  detailsSubText: {
    marginTop: -4,
    marginBottom: 10,
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '700',
  },

  infoRow: {
    minHeight: 42,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  infoLabel: {
    color: COLORS.muted,
    fontSize: 12.5,
    fontWeight: '800',
  },

  infoValue: {
    maxWidth: '58%',
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: '900',
    textAlign: 'right',
  },

  actionRowBig: {
    marginTop: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },

  actionOutlineBtn: {
    width: '31%',
    minHeight: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: '#F8FAFC',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  actionOutlineText: {
    marginLeft: 5,
    color: COLORS.teal,
    fontSize: 11.5,
    fontWeight: '900',
  },

  accessHero: {
    marginTop: 18,
    borderRadius: 18,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    ...SHADOW,
  },

  accessAvatar: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: COLORS.line,
    marginRight: 12,
  },

  accessName: {
    color: COLORS.navy,
    fontSize: 16,
    fontWeight: '900',
  },

  accessId: {
    marginTop: 4,
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '800',
  },

  accessRoleText: {
    marginTop: 4,
    color: COLORS.teal,
    fontSize: 12,
    fontWeight: '900',
  },

  permissionPreview: {
    marginTop: 16,
    borderRadius: 16,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 12,
  },

  permissionPreviewTitle: {
    color: COLORS.navy,
    fontSize: 14,
    fontWeight: '900',
    marginBottom: 10,
  },

  permissionPreviewGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },

  permissionChip: {
    width: '48.5%',
    minHeight: 58,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.white,
    padding: 9,
    marginBottom: 8,
  },

  permissionChipTitle: {
    color: COLORS.text,
    fontSize: 11.2,
    fontWeight: '800',
  },

  permissionLevelPill: {
    marginTop: 7,
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },

  permissionLevelText: {
    fontSize: 10,
    fontWeight: '900',
  },

  permissionPreviewNote: {
    marginTop: 6,
    color: COLORS.muted,
    fontSize: 11.4,
    lineHeight: 16,
    fontWeight: '700',
  },

  permissionRow: {
    minHeight: 62,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },

  permissionIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: COLORS.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  permissionTitle: {
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: '900',
  },

  permissionSubtitle: {
    marginTop: 3,
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '700',
  },

  permissionPill: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 5,
    marginLeft: 8,
  },

  permissionPillText: {
    fontSize: 10,
    fontWeight: '900',
  },

  accessEditRow: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
    paddingVertical: 12,
  },

  accessEditHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  levelRow: {
    marginTop: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },

  levelBtn: {
    minHeight: 34,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 7,
    marginBottom: 7,
    backgroundColor: COLORS.white,
  },

  levelBtnText: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: '800',
  },

  emptyBox: {
    minHeight: 170,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
    marginTop: 20,
    ...SHADOW,
  },

  emptyTitle: {
    marginTop: 10,
    color: COLORS.navy,
    fontSize: 16,
    fontWeight: '900',
  },

  emptyText: {
    marginTop: 6,
    color: COLORS.muted,
    fontSize: 12.5,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 18,
  },

  emptyActionBtn: {
    marginTop: 13,
    minHeight: 40,
    borderRadius: 12,
    backgroundColor: COLORS.teal,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },

  emptyActionText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '900',
  },
});