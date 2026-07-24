import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
} from 'react';
import AsyncStorage from '../utils/appStorage';
import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as realEstateApi from '../api/realEstateApi';
import { BASE_URL, listOperationHeadEmployees, createOperationHeadEmployee, updateOperationHeadEmployee } from '../api/authApi';
import * as leavesApi from '../api/leavesApi';
import * as issuesApi from '../api/issuesApi';
import * as salesWorkApi from '../api/salesWorkApi';
import * as notificationsApi from '../api/notificationsApi';
import * as paymentsApi from '../api/paymentsApi';

const AppContext = createContext(null);

const APP_STATE_KEY = 'AUROV_APP_CONTEXT_STATE_V4';
const LEGACY_CLEANUP_MARKER = 'AUROV_LEGACY_FRONTEND_DATA_CLEANED_V3';
const ENABLE_LOCAL_DEMO_LOGIN = String(process.env.EXPO_PUBLIC_ENABLE_DEMO_LOGIN ?? 'false').trim().toLowerCase() === 'true';

const BRIDGE_KEYS = {
  customers: ['AUROV_CUSTOMERS', 'CUSTOMERS', 'CUSTOMER_PROFILES'],
  managers: ['AUROV_MANAGERS', 'MANAGERS', 'ROLE_MANAGERS'],
  messages: ['AUROV_MESSAGES', 'MESSAGES', 'CUSTOMER_MESSAGES', 'OPERATIONS_MESSAGES'],
  employees: [
    'AUROV_EMPLOYEES',
    'EMPLOYEES',
    'ADMIN_EMPLOYEES',
    'HR_EMPLOYEES',
    'OPERATION_EMPLOYEES',
    'MM_EXECUTIVES',
    'SM_EXECUTIVES',
    'TM_EXECUTIVES',
  ],
  ventures: [
    'AUROV_VENTURES',
    'OPERATION_VENTURES',
    'CUSTOMER_VENTURES',
    'VENTURES',
  ],
  units: ['AUROV_UNITS', 'OPERATION_UNITS', 'CUSTOMER_UNITS', 'UNITS'],
  bookings: [
    'AUROV_BOOKINGS',
    'BOOKINGS',
    'ALL_BOOKINGS',
    'CUSTOMER_BOOKINGS',
    'CUSTOMER_BOOKING_REQUESTS',
    'MM_BOOKINGS',
    'MM_BOOKING_REQUESTS',
    'MARKETING_MANAGER_BOOKINGS',
    'OPERATIONS_BOOKINGS',
    'OH_BOOKING_REQUESTS',
  ],
  visits: [
    'AUROV_SITE_VISITS',
    'SITE_VISITS',
    'SITE_VISIT_REQUESTS',
    'BOOK_SITE_VISITS',
    'CUSTOMER_SITE_VISITS',
    'MM_SITE_VISITS',
    'MM_VISITS',
    'MM_VISIT_REQUESTS',
    'MARKETING_MANAGER_VISITS',
    'OPERATIONS_SITE_VISITS',
    'OH_SITE_VISIT_REQUESTS',
  ],
  payments: ['AUROV_PAYMENTS', 'PAYMENTS', 'CUSTOMER_PAYMENTS', 'FINANCE_PAYMENTS'],
  assignments: [
    'MM_PDF_WORK_ASSIGNMENTS',
    'SM_PDF_WORK_ASSIGNMENTS',
    'TM_PDF_WORK_ASSIGNMENTS',
    'ME_PDF_WORK_ASSIGNMENTS',
    'SE_PDF_WORK_ASSIGNMENTS',
    'TE_PDF_WORK_ASSIGNMENTS',
  ],
  submissions: [
    'ME_SUBMITTED_COMPLETED_WORKS',
    'SE_SUBMITTED_COMPLETED_WORKS',
    'TE_SUBMITTED_COMPLETED_WORKS',
    'MM_DAILY_EMPLOYEE_PDF_UPLOADS',
    'SM_DAILY_EMPLOYEE_PDF_UPLOADS',
    'TM_DAILY_EMPLOYEE_PDF_UPLOADS',
  ],
  reports: [
    'OPERATIONS_ALL_REPORTS',
    'ADMIN_MONTHLY_REPORTS',
    'ADMIN_MARKETING_MONTHLY_REPORTS',
    'MM_MONTHLY_REPORTS_TO_ADMIN',
    'SM_MONTHLY_REPORTS_TO_ADMIN',
    'TM_MONTHLY_REPORTS_TO_ADMIN',
  ],
  salesReports: [
    'SALES_MANAGER_UPLOADED_REPORTS',
    'SM_UPLOADED_REPORTS',
    'AUR_OV_SALES_MANAGER_REPORTS',
    'AUR_OV_SALES_PDF_REPORTS',
  ],
  marketingReports: [
    'MARKETING_MANAGER_UPLOADED_REPORTS',
    'MM_UPLOADED_REPORTS',
    'AUR_OV_MARKETING_MANAGER_REPORTS',
    'AUR_OV_MARKETING_PDF_REPORTS',
  ],
  crmReports: [
    'TELECALLER_MANAGER_UPLOADED_REPORTS',
    'TCM_UPLOADED_REPORTS',
    'AUR_OV_TCM_PDF_REPORTS',
    'AUR_OV_TELECALLER_MANAGER_REPORTS',
  ],
  attendance: ['AUROV_ATTENDANCE', 'HR_ATTENDANCE', 'HRMS_ATTENDANCE', 'EMPLOYEE_ATTENDANCE'],
  payroll: ['AUROV_PAYROLL', 'HR_PAYROLL', 'FINANCE_PAYROLL', 'EMPLOYEE_PAYROLL'],
  financeReports: ['AUROV_FINANCE_REPORTS', 'FINANCE_REPORTS', 'OPERATIONS_FINANCE_REPORTS'],
  leaves: [
    'ME_EXECUTIVE_LEAVE_REQUESTS',
    'SE_EXECUTIVE_LEAVE_REQUESTS',
    'TE_EXECUTIVE_LEAVE_REQUESTS',
    'MM_EXECUTIVE_LEAVE_REQUESTS',
    'SM_EXECUTIVE_LEAVE_REQUESTS',
    'TM_EXECUTIVE_LEAVE_REQUESTS',
    'ADMIN_EXECUTIVE_LEAVE_REQUESTS',
    'OPERATIONS_LEAVE_REQUESTS',
  ],
  issues: [
    'ME_EXECUTIVE_ISSUES',
    'SE_EXECUTIVE_ISSUES',
    'TE_EXECUTIVE_ISSUES',
    'MM_EXECUTIVE_ISSUES',
    'SM_EXECUTIVE_ISSUES',
    'TM_EXECUTIVE_ISSUES',
    'ADMIN_EXECUTIVE_ISSUES',
    'OPERATIONS_ISSUES',
    'OH_ISSUES',
  ],
  notifications: [
    'AUROV_NOTIFICATIONS',
    'OPERATIONS_NOTIFICATIONS',
    'OH_NOTIFICATIONS',
    'ADMIN_NOTIFICATIONS',
    'MM_MANAGER_NOTIFICATIONS',
    'SM_MANAGER_NOTIFICATIONS',
    'TM_MANAGER_NOTIFICATIONS',
    'MM_EXECUTIVE_NOTIFICATIONS',
    'SM_EXECUTIVE_NOTIFICATIONS',
    'TM_EXECUTIVE_NOTIFICATIONS',
    'CUSTOMER_NOTIFICATIONS',
  ],
  supportTickets: ['AUROV_SUPPORT_TICKETS', 'MM_SUPPORT_REQUESTS', 'CUSTOMER_SUPPORT_TICKETS'],
  documents: ['AUROV_BOOKING_DOCUMENTS', 'BOOKING_DOCUMENTS'],
  savedDocuments: ['AUROV_SAVED_DOCUMENTS', 'SAVED_DOCUMENTS'],
  wishlist: ['AUROV_WISHLIST', 'CUSTOMER_WISHLIST'],
  currentUser: [
    'ME_CURRENT_USER',
    'CURRENT_USER',
    'LOGGED_IN_EMPLOYEE',
    'AUTH_EMPLOYEE',
    'MM_LOGGED_EMPLOYEE',
    'STAFF_USER',
    'EMPLOYEE_PROFILE',
    'AUTH_USER',
    'STAFF_AUTH',
    'EMPLOYEE_AUTH',
  ],
};


const COLLECTION_BRIDGE_KEY_NAMES = [
  'customers',
  'managers',
  'messages',
  'employees',
  'ventures',
  'units',
  'bookings',
  'visits',
  'payments',
  'assignments',
  'submissions',
  'reports',
  'salesReports',
  'marketingReports',
  'crmReports',
  'attendance',
  'payroll',
  'financeReports',
  'leaves',
  'issues',
  'notifications',
  'supportTickets',
  'documents',
  'savedDocuments',
  'wishlist',
];

const LEGACY_ROLE_DEMO_KEYS = [
  'MM_MANAGER_PROFILE', 'SM_MANAGER_PROFILE', 'TM_MANAGER_PROFILE',
  'MM_ACCOUNT_SETTINGS', 'MM_CAMPAIGNS', 'ME_CAMPAIGNS', 'MARKETING_CAMPAIGNS', 'CAMPAIGNS',
  'MM_LEADS', 'ME_LEADS', 'MARKETING_LEADS', 'CRM_LEADS', 'LEADS',
  'ME_ASSIGNED_TASKS', 'SE_ASSIGNED_TASKS', 'TE_ASSIGNED_TASKS', 'ASSIGNED_PDF_WORK',
  'EXECUTIVE_ASSIGNED_TASKS', 'DAILY_ASSIGNED_PDF_TASKS',
  'ME_DAILY_WORK_PDF_UPLOADS', 'ME_DAILY_EMPLOYEE_PDF_UPLOADS',
  'MARKETING_EXECUTIVE_DAILY_UPLOADS', 'EMPLOYEE_DAILY_PDF_UPLOADS',
  'EMPLOYEE_DAILY_WORK_PDFS', 'DAILY_EMPLOYEE_PDF_UPLOADS',
  'ME_ASSIGNED_TASK_LOCAL_STATUS', 'SE_ASSIGNED_TASK_LOCAL_STATUS', 'TE_ASSIGNED_TASK_LOCAL_STATUS',
  'MARKETING_MANAGER_UPLOADED_REPORTS', 'SALES_MANAGER_UPLOADED_REPORTS',
  'TELECALLER_MANAGER_UPLOADED_REPORTS', 'MM_UPLOADED_REPORTS', 'SM_UPLOADED_REPORTS',
  'TCM_UPLOADED_REPORTS', 'MM_EXECUTIVE_DAILY_WORK_UPLOADS',
  'MM_SUBMITTED_WORK_REVIEWS', 'SM_SUBMITTED_WORK_REVIEWS', 'TM_SUBMITTED_WORK_REVIEWS',
  'APP_CONTEXT_ISSUES', 'APP_CONTEXT_LEAVES', 'CONTEXT_UPLOADS', 'BACKEND_SELECTED_SUBMISSIONS',
];

const LEGACY_FRONTEND_DATA_KEYS = Array.from(
  new Set([
    APP_STATE_KEY,
    ...COLLECTION_BRIDGE_KEY_NAMES.flatMap(key => BRIDGE_KEYS[key] || []),
    ...LEGACY_ROLE_DEMO_KEYS,
  ])
);

const AUTH_USER_KEYS = [
  'AUTH_USER',
  'CURRENT_USER',
  'LOGGED_IN_USER',
  'AUTH_EMPLOYEE',
  'AUTH_CUSTOMER',
  'EMPLOYEE_PROFILE',
  'CUSTOMER_PROFILE',
  'STAFF_USER',
  'STAFF_AUTH',
  'EMPLOYEE_AUTH',
];

const EMPTY_STATE = {
  hydrated: false,
  auth: { role: null, user: null, isLoggedIn: false },
  profiles: {
    admin: emptyProfile('Admin'),
    customer: emptyProfile('Customer'),
    employee: emptyProfile('Employee'),
    marketingManager: emptyProfile('Marketing Manager'),
    operationsHead: emptyProfile('Operations Head'),
  },
  ventures: [],
  allUnits: [],
  customers: [],
  employees: [],
  managers: [],
  unitAssignments: [],
  bookings: [],
  siteVisits: [],
  payments: [],
  workAssignments: [],
  submittedWorks: [],
  dailyUploads: [],
  reports: [],
  attendanceRecords: [],
  payrollRecords: [],
  financeReports: [],
  documents: [],
  documentRequests: [],
  savedDocuments: [],
  wishlist: [],
  notifications: [],
  leaveRequests: [],
  issueRequests: [],
  supportTickets: [],
  messages: [],
  campaigns: [],
  leads: [],
  settings: {},
};

function emptyProfile(role) {
  return {
    id: '',
    employeeId: '',
    name: '',
    phone: '',
    mobile: '',
    email: '',
    role,
    department: '',
    designation: '',
    branch: '',
    avatar: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
  };
}

function nowISO() {
  return new Date().toISOString();
}

function todayKey() {
  return nowISO().slice(0, 10);
}

function makeId(prefix) {
  const random = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}-${Date.now()}-${random}`;
}

function makeEmployeeId(role = 'EMP') {
  const code = cleanText(role, 'EMP')
    .replace(/[^A-Za-z]/g, '')
    .slice(0, 3)
    .toUpperCase() || 'EMP';
  return `${code}-${Date.now().toString().slice(-6)}`;
}

function makeEmployeePassword(phone = '') {
  const last4 = String(phone || '').replace(/\D/g, '').slice(-4);
  return `${last4 || Math.floor(1000 + Math.random() * 9000)}`;
}

function cleanText(value, fallback = '') {
  if (value === undefined || value === null) return fallback;
  const text = String(value).trim();
  return text || fallback;
}

function normalizeSearchText(value = '') {
  return cleanText(value).toLowerCase().replace(/\s+/g, ' ');
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function asObject(value) {
  return isPlainObject(value) ? value : {};
}

function compactArray(value) {
  return Array.isArray(value) ? value.filter(Boolean) : [];
}

function toArray(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value.filter(Boolean);
  return [value].filter(Boolean);
}

function safeParse(raw, fallback) {
  try {
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch (error) {
    return fallback;
  }
}

function extractArrayPayload(parsed) {
  if (Array.isArray(parsed)) return parsed;
  if (!parsed || typeof parsed !== 'object') return [];

  const possibleArrays = [
    parsed.items,
    parsed.data,
    parsed.records,
    parsed.rows,
    parsed.employees,
    parsed.executives,
    parsed.staff,
    parsed.users,
    parsed.ventures,
    parsed.projects,
    parsed.units,
    parsed.bookings,
    parsed.visits,
    parsed.siteVisits,
    parsed.requests,
    parsed.payments,
    parsed.assignments,
    parsed.tasks,
    parsed.work,
    parsed.uploads,
    parsed.dailyUploads,
    parsed.submissions,
    parsed.reports,
    parsed.attendance,
    parsed.attendanceRecords,
    parsed.payroll,
    parsed.payrollRecords,
    parsed.financeReports,
    parsed.documents,
    parsed.savedDocuments,
    parsed.notifications,
    parsed.leaves,
    parsed.leaveRequests,
    parsed.issues,
    parsed.issueRequests,
    parsed.tickets,
    parsed.supportTickets,
    parsed.wishlist,
  ].filter(Array.isArray);

  if (!possibleArrays.length) return [];
  return possibleArrays.sort((a, b) => b.length - a.length)[0];
}

async function readJsonArray(key) {
  const raw = await AsyncStorage.getItem(key);
  const parsed = safeParse(raw, []);
  const rows = extractArrayPayload(parsed);
  return Array.isArray(rows) ? rows : [];
}

async function readManyArrays(keys = []) {
  const uniqueKeys = Array.from(new Set(keys));
  const entries = await AsyncStorage.multiGet(uniqueKeys);
  const rows = [];

  entries.forEach(([key, raw]) => {
    const parsed = safeParse(raw, []);
    const array = extractArrayPayload(parsed);
    array.forEach((item, index) => rows.push({ ...item, sourceKey: key, sourceIndex: index }));
  });

  return rows;
}

async function writeJsonArray(key, rows) {
  await AsyncStorage.setItem(key, JSON.stringify(Array.isArray(rows) ? rows : []));
}

async function writeManyArrays(keys = [], rows = []) {
  const entries = Array.from(new Set(keys)).map(key => [key, JSON.stringify(rows)]);
  if (entries.length) await AsyncStorage.multiSet(entries);
}

async function upsertBridgeRows(keys, row, getKey) {
  const uniqueKeys = Array.from(new Set(keys));
  await Promise.all(
    uniqueKeys.map(async key => {
      const oldRows = await readJsonArray(key);
      const rowKey = getKey(row);
      const nextRows = [row, ...oldRows.filter(item => getKey(item) !== rowKey)];
      await writeJsonArray(key, nextRows);
    })
  );
}

async function updateBridgeRows(keys, matcher, updater) {
  const uniqueKeys = Array.from(new Set(keys));
  await Promise.all(
    uniqueKeys.map(async key => {
      const oldRows = await readJsonArray(key);
      await writeJsonArray(key, oldRows.map(item => (matcher(item) ? updater(item) : item)));
    })
  );
}

function upsert(list, row, getKey) {
  const key = getKey(row);
  return [row, ...toArray(list).filter(item => getKey(item) !== key)];
}

function updateRows(list, matcher, updater) {
  return toArray(list).map(item => (matcher(item) ? updater(item) : item));
}

function mergeUnique(rows, getKey) {
  const map = new Map();
  toArray(rows).forEach(row => {
    const key = getKey(row);
    if (!map.has(key)) map.set(key, row);
  });

  return Array.from(map.values()).sort((a, b) => {
    const aTime = new Date(a.updatedAt || a.createdAt || a.uploadedAt || a.submittedAt || 0).getTime();
    const bTime = new Date(b.updatedAt || b.createdAt || b.uploadedAt || b.submittedAt || 0).getTime();
    return bTime - aTime;
  });
}

function detectRole(employee = {}) {
  const text = normalizeSearchText(
    [employee.role, employee.department, employee.designation, employee.employeeRole, employee.jobRole, employee.type]
      .filter(Boolean)
      .join(' ')
  );

  if (text.includes('managing director') || text === 'md') return 'Managing Director';
  if (text.includes('operations head') || text.includes('operation head') || text.includes('operational head')) return 'Operations Head';
  if (text.includes('accounts') || text.includes('finance')) return 'Accounts & Finance';
  if (text.includes('hr') || text.includes('human resource') || text.includes('administration')) return 'HR & Administration';
  if (text.includes('marketing manager') || (text.includes('marketing') && text.includes('manager'))) return 'Marketing Manager';
  if (text.includes('marketing executive') || (text.includes('marketing') && text.includes('executive'))) return 'Marketing Executive';
  if (text.includes('sales manager') || (text.includes('sales') && text.includes('manager'))) return 'Sales Manager';
  if (text.includes('sales executive') || (text.includes('sales') && text.includes('executive'))) return 'Sales Executive';
  if (text.includes('crm manager') || text.includes('telecaller manager') || text.includes('tele caller manager') || (text.includes('crm') && text.includes('manager')) || (text.includes('tele') && text.includes('manager'))) return 'CRM Manager';
  if (text.includes('crm executive') || text.includes('telecaller executive') || text.includes('tele caller executive') || text.includes('telecaller') || text.includes('tele caller') || (text.includes('crm') && text.includes('executive'))) return 'CRM Executive';

  return cleanText(employee.role || employee.designation || employee.department, 'Employee');
}

function getDepartmentFromRole(role = '') {
  const text = normalizeSearchText(role);
  if (text.includes('sales')) return 'Sales';
  if (text.includes('crm') || text.includes('tele')) return 'CRM';
  if (text.includes('marketing')) return 'Marketing';
  if (text.includes('hr') || text.includes('administration')) return 'HR & Administration';
  if (text.includes('accounts') || text.includes('finance')) return 'Accounts & Finance';
  if (text.includes('operations')) return 'Operations';
  if (text.includes('department')) return 'Department Management';
  return cleanText(role, 'General');
}

function normalizeEmployee(employee = {}) {
  employee = asObject(employee);
  const role = detectRole(employee);
  const id = cleanText(
    employee.employeeId || employee.id || employee.executiveId || employee.staffId || employee.loginId,
    makeEmployeeId(role)
  );
  const phone = cleanText(employee.phone || employee.mobile, '');
  const name = cleanText(employee.name || employee.employeeName || employee.fullName || employee.executiveName, role);
  const password = cleanText(employee.password || employee.employeePassword || employee.pin, makeEmployeePassword(phone));

  return {
    ...employee,
    id,
    employeeId: cleanText(employee.employeeId || employee.id || employee.executiveId || employee.staffId, id),
    executiveId: cleanText(employee.executiveId || employee.employeeId || employee.id, id),
    staffId: cleanText(employee.staffId || employee.employeeId || employee.id, id),
    loginId: cleanText(employee.loginId || employee.employeeId || employee.id, id),
    password,
    employeePassword: password,
    pin: password,
    name,
    employeeName: cleanText(employee.employeeName || employee.name || employee.fullName || employee.executiveName, name),
    executiveName: cleanText(employee.executiveName || employee.employeeName || employee.name, name),
    phone,
    mobile: cleanText(employee.mobile || employee.phone, phone),
    email: cleanText(employee.email, ''),
    role,
    department: cleanText(employee.department, getDepartmentFromRole(role)),
    designation: cleanText(employee.designation || role, role),
    branch: cleanText(employee.branch, 'Hyderabad'),
    status: employee.active === false ? 'Inactive' : cleanText(employee.status, 'Active'),
    active: employee.active !== false && normalizeSearchText(employee.status || 'Active') !== 'inactive',
    permissions: employee.permissions || employee.accessPermissions || {},
    accessPermissions: employee.accessPermissions || employee.permissions || {},
    avatar: employee.avatar || employee.photo || '',
    photo: employee.photo || employee.avatar || '',
    documents: toArray(employee.documents),
    createdAt: employee.createdAt || nowISO(),
    updatedAt: nowISO(),
  };
}

function getEmployeeKey(employee = {}) {
  return cleanText(employee.employeeId || employee.id || employee.executiveId || employee.staffId || employee.email || employee.phone, makeId('EMP'));
}

function loginValues(employee = {}) {
  return [employee.loginId, employee.employeeId, employee.id, employee.executiveId, employee.staffId, employee.email, employee.phone, employee.mobile]
    .filter(Boolean)
    .map(normalizeSearchText);
}

function normalizePriority(priority) {
  const value = normalizeSearchText(priority);
  if (value.includes('urgent')) return 'Urgent';
  if (value.includes('high')) return 'High';
  if (value.includes('low')) return 'Low';
  return 'Medium';
}

function normalizeVenture(venture = {}) {
  venture = asObject(venture);
  const id = cleanText(venture.id || venture.ventureId || venture.projectId, makeId('VENTURE'));
  const title = cleanText(venture.title || venture.name || venture.ventureName || venture.projectName, 'New Venture');
  const units = toArray(venture.units).map(unit => normalizeUnit({ ...unit, ventureId: id, ventureName: title }));

  return {
    ...venture,
    id,
    ventureId: cleanText(venture.ventureId || id, id),
    projectId: cleanText(venture.projectId || id, id),
    title,
    name: cleanText(venture.name || title, title),
    ventureName: cleanText(venture.ventureName || title, title),
    projectName: cleanText(venture.projectName || title, title),
    location: cleanText(venture.location || venture.address, ''),
    status: cleanText(venture.status, 'Active'),
    active: venture.active !== false && normalizeSearchText(venture.status || 'Active') !== 'inactive',
    images: toArray(venture.images || venture.galleryImages),
    galleryImages: toArray(venture.galleryImages || venture.images),
    layoutImage: venture.layoutImage || venture.layoutUri || venture.masterLayout || '',
    units,
    createdAt: venture.createdAt || nowISO(),
    updatedAt: nowISO(),
  };
}

function getVentureKey(venture = {}) {
  return cleanText(venture.id || venture.ventureId || venture.projectId, makeId('VENTURE'));
}

function normalizeUnit(unit = {}) {
  unit = asObject(unit);
  const id = cleanText(unit.id || unit.unitId || unit.plotId || unit.flatId || unit.villaId, makeId('UNIT'));
  const unitNumber = cleanText(unit.unitNumber || unit.unitNo || unit.plotNumber || unit.flatNumber || unit.villaNumber || unit.number, id);

  return {
    ...unit,
    id,
    unitId: cleanText(unit.unitId || id, id),
    plotId: cleanText(unit.plotId || id, id),
    flatId: cleanText(unit.flatId || id, id),
    villaId: cleanText(unit.villaId || id, id),
    ventureId: cleanText(unit.ventureId || unit.projectId, ''),
    projectId: cleanText(unit.projectId || unit.ventureId, ''),
    ventureName: cleanText(unit.ventureName || unit.projectName, ''),
    unitNumber,
    unitNo: cleanText(unit.unitNo || unitNumber, unitNumber),
    number: cleanText(unit.number || unitNumber, unitNumber),
    unitType: cleanText(unit.unitType || unit.type || unit.category, 'Plot'),
    type: cleanText(unit.type || unit.unitType || unit.category, 'Plot'),
    area: cleanText(unit.area || unit.size, ''),
    facing: cleanText(unit.facing, ''),
    price: unit.price || unit.totalPropertyValue || unit.amount || 0,
    totalPropertyValue: unit.totalPropertyValue || unit.price || unit.amount || 0,
    status: cleanText(unit.status, 'Available'),
    images: toArray(unit.images),
    x: Number(unit.x ?? unit.box?.x ?? 0),
    y: Number(unit.y ?? unit.box?.y ?? 0),
    w: Number(unit.w ?? unit.width ?? unit.box?.w ?? 10),
    h: Number(unit.h ?? unit.height ?? unit.box?.h ?? 10),
    createdAt: unit.createdAt || nowISO(),
    updatedAt: nowISO(),
  };
}

function getUnitKey(unit = {}) {
  return cleanText(unit.id || unit.unitId || unit.plotId || unit.flatId || unit.villaId, makeId('UNIT'));
}

function normalizeBooking(booking = {}) {
  booking = asObject(booking);
  const id = cleanText(booking.id || booking.bookingId || booking.requestId || booking.reservationId, makeId('BOOKING'));
  const customer = booking.customer || {};
  const bookingAmountText = cleanText(booking.bookingAmount || booking.manualAmount || booking.amount || booking.paidAmount || booking.payableAmount, '');
  const bookingAmountNumber = Number(String(bookingAmountText).replace(/,/g, '').replace(/[^\d.]/g, '')) || 0;

  return {
    ...booking,
    id,
    bookingId: cleanText(booking.bookingId || id, id),
    requestId: cleanText(booking.requestId || id, id),
    reservationId: cleanText(booking.reservationId || id, id),
    customerId: cleanText(booking.customerId || booking.userId || customer.id, 'CUSTOMER-LOCAL'),
    customerName: cleanText(booking.customerName || booking.name || customer.name, 'Customer'),
    phone: cleanText(booking.phone || booking.mobile || booking.customerPhone || customer.phone || customer.mobile, ''),
    mobile: cleanText(booking.mobile || booking.phone || booking.customerPhone || customer.phone || customer.mobile, ''),
    email: cleanText(booking.email || booking.customerEmail || customer.email, ''),
    ventureId: cleanText(booking.ventureId || booking.projectId, ''),
    projectId: cleanText(booking.projectId || booking.ventureId, ''),
    ventureName: cleanText(booking.ventureName || booking.projectName || booking.project, ''),
    projectName: cleanText(booking.projectName || booking.ventureName || booking.project, ''),
    unitId: cleanText(booking.unitId || booking.plotId || booking.flatId || booking.villaId, ''),
    unitNumber: cleanText(booking.unitNumber || booking.unitNo || booking.plotNumber || booking.flatNumber || booking.villaNumber, ''),
    unitName: cleanText(booking.unitName || booking.unitTitle || booking.unitNumber, ''),
    status: cleanText(booking.status || booking.bookingStatus, 'PENDING_OH_REVIEW'),
    bookingStatus: cleanText(booking.bookingStatus || booking.status, 'PENDING_OH_REVIEW'),
    paymentStatus: cleanText(booking.paymentStatus, 'NOT_STARTED'),
    paymentMode: cleanText(booking.paymentMode || booking.mode || booking.paymentMethod, ''),
    mode: cleanText(booking.mode || booking.paymentMode || booking.paymentMethod, ''),
    paymentMethod: cleanText(booking.paymentMethod || booking.paymentMode || booking.mode, ''),
    transactionId: cleanText(booking.transactionId || booking.referenceNumber || booking.ref, ''),
    referenceNumber: cleanText(booking.referenceNumber || booking.transactionId || booking.ref, ''),
    remarks: cleanText(booking.remarks || booking.notes || booking.description, ''),
    notes: cleanText(booking.notes || booking.remarks || booking.description, ''),
    stage: cleanText(booking.stage || booking.bookingStage, 'Operations Head Review'),
    bookingStage: cleanText(booking.bookingStage || booking.stage, 'Operations Head Review'),
    bookingAmount: bookingAmountText,
    manualAmount: bookingAmountText,
    amount: bookingAmountText,
    payableAmount: bookingAmountNumber,
    tenPercentAmount: bookingAmountNumber || Number(booking.tenPercentAmount || booking.advanceAmount || 0),
    paidAmount: Number(booking.paidAmount || booking.amountPaid || bookingAmountNumber || 0),
    totalPropertyValue: Number(booking.totalPropertyValue || booking.totalAmount || booking.price || 0),
    dateTime: booking.dateTime || booking.createdAt || booking.bookingDate || nowISO(),
    source: cleanText(booking.source, 'customer'),
    createdAt: booking.createdAt || booking.bookingDate || nowISO(),
    bookingDate: booking.bookingDate || booking.createdAt || nowISO(),
    updatedAt: nowISO(),
  };
}

function getBookingKey(booking = {}) {
  return cleanText(booking.id || booking.bookingId || booking.requestId || booking.reservationId, makeId('BOOKING'));
}

function normalizeSiteVisit(visit = {}) {
  visit = asObject(visit);
  const id = cleanText(visit.id || visit.visitId || visit.siteVisitId || visit.requestId, makeId('VISIT'));
  const customer = visit.customer || {};

  return {
    ...visit,
    id,
    visitId: cleanText(visit.visitId || visit.siteVisitId || id, id),
    siteVisitId: cleanText(visit.siteVisitId || visit.visitId || id, id),
    requestId: cleanText(visit.requestId || id, id),
    customerId: cleanText(visit.customerId || visit.userId || customer.id, 'CUSTOMER-LOCAL'),
    customerName: cleanText(visit.customerName || visit.name || customer.name, 'Customer'),
    phone: cleanText(visit.phone || visit.mobile || visit.customerPhone || customer.phone || customer.mobile, ''),
    mobile: cleanText(visit.mobile || visit.phone || visit.customerPhone || customer.phone || customer.mobile, ''),
    email: cleanText(visit.email || visit.customerEmail || customer.email, ''),
    ventureId: cleanText(visit.ventureId || visit.projectId, ''),
    projectId: cleanText(visit.projectId || visit.ventureId, ''),
    ventureName: cleanText(visit.ventureName || visit.projectName || visit.project, ''),
    projectName: cleanText(visit.projectName || visit.ventureName || visit.project, ''),
    unitId: cleanText(visit.unitId, ''),
    unitNumber: cleanText(visit.unitNumber || visit.unitNo, ''),
    visitDate: cleanText(visit.visitDate || visit.scheduledDate || visit.date, todayKey()),
    scheduledDate: cleanText(visit.scheduledDate || visit.visitDate || visit.date, todayKey()),
    date: cleanText(visit.date || visit.visitDate || visit.scheduledDate, todayKey()),
    slot: cleanText(visit.slot || visit.timeSlot || visit.time, ''),
    timeSlot: cleanText(visit.timeSlot || visit.slot || visit.time, ''),
    status: cleanText(visit.status || visit.visitStatus, 'REQUESTED'),
    visitStatus: cleanText(visit.visitStatus || visit.status, 'REQUESTED'),
    source: cleanText(visit.source, 'customer'),
    createdAt: visit.createdAt || nowISO(),
    updatedAt: nowISO(),
  };
}

function getVisitKey(visit = {}) {
  return cleanText(visit.id || visit.visitId || visit.siteVisitId || visit.requestId, makeId('VISIT'));
}

function normalizePayment(payment = {}) {
  payment = asObject(payment);
  const id = cleanText(payment.id || payment.paymentId || payment.transactionId, makeId('PAY'));
  return {
    ...payment,
    id,
    paymentId: cleanText(payment.paymentId || id, id),
    bookingId: cleanText(payment.bookingId || payment.reservationId || payment.requestId, ''),
    customerId: cleanText(payment.customerId || payment.userId || payment.customer?.id, ''),
    customerName: cleanText(payment.customerName || payment.customer?.name || payment.name, 'Customer'),
    amount: Number(payment.amount || payment.paidAmount || payment.bookingAmount || 0),
    paidAmount: Number(payment.paidAmount || payment.amount || payment.bookingAmount || 0),
    mode: cleanText(payment.mode || payment.paymentMode || payment.paymentMethod, 'Manual'),
    paymentMode: cleanText(payment.paymentMode || payment.mode || payment.paymentMethod, 'Manual'),
    paymentMethod: cleanText(payment.paymentMethod || payment.paymentMode || payment.mode, 'Manual'),
    transactionId: cleanText(payment.transactionId || payment.referenceNumber || payment.ref, ''),
    referenceNumber: cleanText(payment.referenceNumber || payment.transactionId || payment.ref, ''),
    status: cleanText(payment.status || payment.paymentStatus, 'Pending'),
    paymentStatus: cleanText(payment.paymentStatus || payment.status, 'Pending'),
    paymentDate: payment.paymentDate || payment.createdAt || nowISO(),
    createdAt: payment.createdAt || payment.paymentDate || nowISO(),
    updatedAt: nowISO(),
  };
}

function getPaymentKey(payment = {}) {
  return cleanText(payment.id || payment.paymentId || payment.transactionId, makeId('PAY'));
}

function normalizeWorkAssignment(work = {}, employee = {}) {
  work = asObject(work);
  employee = asObject(employee);
  const id = cleanText(work.id || work.taskId || work.assignmentId || work.workId, makeId('TASK'));
  const employeeId = cleanText(work.assignedEmployeeId || work.employeeId || work.executiveId || work.assignedToId || employee.employeeId || employee.id, '');
  const employeeName = cleanText(work.assignedEmployeeName || work.employeeName || work.executiveName || work.assignedToName || employee.name || employee.employeeName, 'Employee');
  const title = cleanText(work.title || work.taskTitle || work.workTitle || work.name, 'Assigned PDF Work');
  const pdf = work.pdf && typeof work.pdf === 'object' ? work.pdf : null;
  const pdfUri = cleanText(work.pdfUri || work.fileUri || work.uri || work.assignedPdfUri || pdf?.uri || pdf?.fileUri || pdf?.url, '');
  const pdfName = cleanText(work.pdfName || work.fileName || work.documentName || work.pdfFileName || pdf?.name || pdf?.fileName || (typeof work.pdf === 'string' ? work.pdf : ''), pdfUri ? pdfUri.split('/').pop() : 'assigned-work.pdf');

  return {
    ...work,
    id,
    taskId: cleanText(work.taskId || id, id),
    assignmentId: cleanText(work.assignmentId || id, id),
    workId: cleanText(work.workId || id, id),
    title,
    taskTitle: cleanText(work.taskTitle || title, title),
    workTitle: cleanText(work.workTitle || title, title),
    description: cleanText(work.description || work.details || work.notes || work.remarks, ''),
    details: cleanText(work.details || work.description || work.notes || work.remarks, ''),
    category: cleanText(work.category, 'PDF Work'),
    priority: normalizePriority(work.priority),
    status: cleanText(work.status, 'Open'),
    reviewStatus: cleanText(work.reviewStatus, 'Pending'),
    assignedEmployeeId: employeeId,
    employeeId,
    executiveId: cleanText(work.executiveId || employeeId, employeeId),
    assignedEmployeeName: employeeName,
    employeeName,
    executiveName: cleanText(work.executiveName || employeeName, employeeName),
    employeeRole: cleanText(work.employeeRole || employee.role || work.role, 'Employee'),
    assignedBy: cleanText(work.assignedBy || work.managerName || work.createdBy, 'Manager'),
    managerRole: cleanText(work.managerRole || work.department, ''),
    due: cleanText(work.due || work.dueDate, ''),
    dueDate: cleanText(work.dueDate || work.due, ''),
    pdf: pdfName,
    pdfName,
    fileName: pdfName,
    pdfUri,
    fileUri: cleanText(work.fileUri || pdfUri, pdfUri),
    uri: cleanText(work.uri || pdfUri, pdfUri),
    size: work.size || work.fileSize || pdf?.size || 0,
    mimeType: cleanText(work.mimeType || pdf?.mimeType, 'application/pdf'),
    createdAt: work.createdAt || work.assignedAt || nowISO(),
    assignedAt: work.assignedAt || work.createdAt || nowISO(),
    updatedAt: nowISO(),
  };
}

function getWorkKey(work = {}) {
  return cleanText(work.id || work.taskId || work.assignmentId || work.workId, makeId('TASK'));
}

function normalizeSubmission(upload = {}) {
  upload = asObject(upload);
  const id = cleanText(upload.id || upload.uploadId || upload.submissionId || upload.fileId, makeId('SUB'));
  const submittedAt = upload.submittedAt || upload.uploadedAt || upload.createdAt || nowISO();
  const uri = cleanText(upload.uri || upload.fileUri || upload.pdfUri || upload.localUri || upload.documentUri || upload.path || upload.url, '');
  const fileName = cleanText(upload.fileName || upload.submittedFile || upload.name || upload.pdfName, uri ? uri.split('/').pop() : 'completed-work.pdf');

  return {
    ...upload,
    id,
    uploadId: cleanText(upload.uploadId || id, id),
    submissionId: cleanText(upload.submissionId || id, id),
    taskId: cleanText(upload.taskId || upload.assignmentId || upload.taskKey, ''),
    taskKey: cleanText(upload.taskKey || upload.taskId || upload.assignmentId, ''),
    employeeId: cleanText(upload.employeeId || upload.executiveId || upload.staffId, ''),
    executiveId: cleanText(upload.executiveId || upload.employeeId || upload.staffId, ''),
    employeeName: cleanText(upload.employeeName || upload.executiveName || upload.name, 'Employee'),
    executiveName: cleanText(upload.executiveName || upload.employeeName || upload.name, 'Employee'),
    employeeRole: cleanText(upload.employeeRole || upload.role, 'Employee'),
    title: cleanText(upload.title || upload.taskTitle || upload.workTitle, 'Completed Work'),
    remarks: cleanText(upload.remarks || upload.description || upload.notes, ''),
    fileName,
    submittedFile: cleanText(upload.submittedFile || fileName, fileName),
    fileSize: upload.fileSize || upload.size || 0,
    size: upload.size || upload.fileSize || 0,
    mimeType: cleanText(upload.mimeType || upload.type, 'application/pdf'),
    uri,
    fileUri: cleanText(upload.fileUri || uri, uri),
    pdfUri: cleanText(upload.pdfUri || uri, uri),
    dateKey: cleanText(upload.dateKey || upload.workDate || upload.selectedDate || submittedAt.slice(0, 10), submittedAt.slice(0, 10)),
    status: cleanText(upload.status, 'Uploaded'),
    reviewStatus: cleanText(upload.reviewStatus, 'Pending Review'),
    uploadedAt: upload.uploadedAt || submittedAt,
    submittedAt,
    createdAt: upload.createdAt || submittedAt,
    updatedAt: nowISO(),
  };
}

function getSubmissionKey(upload = {}) {
  return cleanText(upload.id || upload.submissionId || upload.uploadId || `${upload.taskId || ''}-${upload.employeeId || ''}-${upload.uri || ''}`, makeId('SUB'));
}

function normalizeLeaveRequest(leave = {}) {
  leave = asObject(leave);
  const id = cleanText(leave.id || leave.leaveId, makeId('LEAVE'));
  const fromDate = cleanText(leave.fromDate || leave.startDate || leave.date || leave.leaveFrom, todayKey());
  const toDate = cleanText(leave.toDate || leave.endDate || leave.leaveTo || fromDate, fromDate);
  return {
    ...leave,
    id,
    leaveId: cleanText(leave.leaveId || id, id),
    employeeId: cleanText(leave.employeeId || leave.executiveId || leave.staffId, ''),
    executiveId: cleanText(leave.executiveId || leave.employeeId || leave.staffId, ''),
    employeeName: cleanText(leave.employeeName || leave.executiveName || leave.name, 'Employee'),
    executiveName: cleanText(leave.executiveName || leave.employeeName || leave.name, 'Employee'),
    employeeRole: cleanText(leave.employeeRole || leave.role, 'Employee'),
    type: cleanText(leave.type || leave.leaveType, 'Casual Leave'),
    leaveType: cleanText(leave.leaveType || leave.type, 'Casual Leave'),
    reason: cleanText(leave.reason || leave.message || leave.description, ''),
    fromDate,
    toDate,
    dateKey: fromDate,
    period: cleanText(leave.period, `${fromDate} - ${toDate}`),
    days: cleanText(leave.days, ''),
    status: cleanText(leave.status, 'Pending'),
    managerRemarks: cleanText(leave.managerRemarks || leave.reviewRemarks, ''),
    createdAt: leave.createdAt || leave.requestedAt || nowISO(),
    requestedAt: leave.requestedAt || leave.createdAt || nowISO(),
    updatedAt: nowISO(),
  };
}

function getLeaveKey(leave = {}) {
  return cleanText(leave.id || leave.leaveId || `${leave.employeeId || ''}-${leave.createdAt || ''}`, makeId('LEAVE'));
}

function normalizeIssueRequest(issue = {}) {
  issue = asObject(issue);
  const id = cleanText(issue.id || issue.issueId, makeId('ISSUE'));
  const title = cleanText(issue.title || issue.subject || issue.issueTitle, 'Reported Issue');
  const message = cleanText(issue.message || issue.description || issue.details, '');
  return {
    ...issue,
    id,
    issueId: cleanText(issue.issueId || id, id),
    employeeId: cleanText(issue.employeeId || issue.executiveId || issue.staffId || issue.reportedById, ''),
    executiveId: cleanText(issue.executiveId || issue.employeeId || issue.staffId || issue.reportedById, ''),
    employeeName: cleanText(issue.employeeName || issue.executiveName || issue.reportedBy || issue.name, 'Employee'),
    executiveName: cleanText(issue.executiveName || issue.employeeName || issue.reportedBy || issue.name, 'Employee'),
    employeeRole: cleanText(issue.employeeRole || issue.role, 'Employee'),
    title,
    subject: cleanText(issue.subject || title, title),
    category: cleanText(issue.category || issue.type, 'Work Issue'),
    type: cleanText(issue.type || issue.category, 'Work Issue'),
    priority: normalizePriority(issue.priority),
    message,
    description: cleanText(issue.description || message, message),
    sendTo: cleanText(issue.sendTo || issue.sentTo, 'Operations Head'),
    sentTo: cleanText(issue.sentTo || issue.sendTo, 'Operations Head'),
    status: cleanText(issue.status, 'Open'),
    response: cleanText(issue.response || issue.managerResponse || issue.adminResponse || issue.ohResponse, ''),
    attachments: toArray(issue.attachments),
    createdAt: issue.createdAt || issue.reportedAt || nowISO(),
    reportedAt: issue.reportedAt || issue.createdAt || nowISO(),
    updatedAt: nowISO(),
  };
}

function getIssueKey(issue = {}) {
  return cleanText(issue.id || issue.issueId || `${issue.employeeId || ''}-${issue.createdAt || ''}`, makeId('ISSUE'));
}

function normalizeNotification(item = {}) {
  item = asObject(item);
  const id = cleanText(item.id || item.notificationId, makeId('NOTIF'));
  const recipientRole = cleanText(
    item.recipientRole || item.role || item.targetRole || item.toRole,
    ''
  );
  const recipientUserId = cleanText(
    item.recipientUserId || item.userId || item.employeeId || item.customerId,
    ''
  );
  const referenceType = cleanText(item.referenceType || item.relatedType, '');
  const referenceId = cleanText(item.referenceId || item.relatedId, '');
  return {
    ...item,
    id,
    notificationId: cleanText(item.notificationId || id, id),
    recipientRole,
    role: recipientRole,
    targetRole: recipientRole,
    recipientUserId,
    userId: recipientUserId,
    title: cleanText(item.title, 'Notification'),
    message: cleanText(item.message || item.body || item.description, ''),
    category: cleanText(item.category || item.type, 'General'),
    type: cleanText(item.type || item.category, 'INFO'),
    referenceType,
    relatedType: referenceType,
    referenceId,
    relatedId: referenceId,
    route: cleanText(item.route, ''),
    icon: cleanText(item.icon, 'notifications-outline'),
    read: item.read === true,
    createdAt: item.createdAt || nowISO(),
  };
}

function getNotificationKey(item = {}) {
  return cleanText(item.id || item.notificationId, makeId('NOTIF'));
}

function normalizeReport(report = {}) {
  report = asObject(report);
  const id = cleanText(report.id || report.reportId || report.reportKey, makeId('REPORT'));
  const createdAt = report.createdAt || report.sentAt || report.uploadedAt || nowISO();
  const uri = cleanText(report.uri || report.fileUri || report.pdfUri || report.url || report.documentUri, '');
  const department = cleanText(report.department || report.system || report.reportSystem || report.sourceDepartment || report.sentBy, 'General');
  const systemText = normalizeSearchText(department);
  const system = systemText.includes('sales')
    ? 'sales'
    : systemText.includes('marketing')
      ? 'marketing'
      : systemText.includes('crm') || systemText.includes('tele')
        ? 'crm'
        : systemText.includes('hr')
          ? 'hrms'
          : systemText.includes('finance') || systemText.includes('account')
            ? 'finance'
            : cleanText(report.system, 'general').toLowerCase();

  return {
    ...report,
    id,
    reportId: cleanText(report.reportId || id, id),
    reportKey: cleanText(report.reportKey || id, id),
    system,
    department,
    title: cleanText(report.title || report.name || `${department} Report`, `${department} Report`),
    date: cleanText(report.date || report.reportDate || report.dateKey || createdAt.slice(0, 10), createdAt.slice(0, 10)),
    dateKey: cleanText(report.dateKey || report.reportDate || report.date || createdAt.slice(0, 10), createdAt.slice(0, 10)),
    reportDate: cleanText(report.reportDate || report.date || report.dateKey || createdAt.slice(0, 10), createdAt.slice(0, 10)),
    periodType: cleanText(report.periodType || report.period || report.type, 'monthly').toLowerCase(),
    uri,
    fileUri: cleanText(report.fileUri || uri, uri),
    pdfUri: cleanText(report.pdfUri || uri, uri),
    fileName: cleanText(report.fileName || report.name || report.pdfName, uri ? uri.split('/').pop() : 'report.pdf'),
    uploadedBy: cleanText(report.uploadedBy || report.sentBy || report.managerName, 'Manager'),
    sentBy: cleanText(report.sentBy || report.uploadedBy || report.managerName, 'Manager'),
    sentTo: cleanText(report.sentTo, 'Operations Head'),
    status: cleanText(report.status, 'Sent'),
    createdAt,
    sentAt: report.sentAt || createdAt,
    uploadedAt: report.uploadedAt || createdAt,
    updatedAt: nowISO(),
  };
}

function getReportKey(report = {}) {
  return cleanText(report.id || report.reportId || report.reportKey || `${report.system || ''}-${report.dateKey || report.date || ''}-${report.uri || report.fileName || ''}`, makeId('REPORT'));
}

function normalizeAttendance(row = {}) {
  row = asObject(row);
  const id = cleanText(row.id || row.attendanceId, makeId('ATT'));
  const dateKey = cleanText(row.dateKey || row.date || todayKey(), todayKey());
  return {
    ...row,
    id,
    attendanceId: cleanText(row.attendanceId || id, id),
    employeeId: cleanText(row.employeeId || row.staffId || row.executiveId, ''),
    employeeName: cleanText(row.employeeName || row.name || row.executiveName, 'Employee'),
    role: cleanText(row.role || row.employeeRole, 'Employee'),
    department: cleanText(row.department, getDepartmentFromRole(row.role || row.employeeRole)),
    date: dateKey,
    dateKey,
    status: cleanText(row.status, 'Present'),
    checkIn: cleanText(row.checkIn || row.inTime, ''),
    checkOut: cleanText(row.checkOut || row.outTime, ''),
    createdAt: row.createdAt || nowISO(),
    updatedAt: nowISO(),
  };
}

function getAttendanceKey(row = {}) {
  return cleanText(row.id || row.attendanceId || `${row.employeeId || ''}-${row.dateKey || row.date || ''}`, makeId('ATT'));
}

function normalizePayroll(row = {}) {
  row = asObject(row);
  const id = cleanText(row.id || row.payrollId, makeId('PAYROLL'));
  return {
    ...row,
    id,
    payrollId: cleanText(row.payrollId || id, id),
    employeeId: cleanText(row.employeeId || row.staffId || row.executiveId, ''),
    employeeName: cleanText(row.employeeName || row.name || row.executiveName, 'Employee'),
    role: cleanText(row.role || row.employeeRole, 'Employee'),
    department: cleanText(row.department, getDepartmentFromRole(row.role || row.employeeRole)),
    monthKey: cleanText(row.monthKey || row.month || todayKey().slice(0, 7), todayKey().slice(0, 7)),
    salary: Number(row.salary || row.amount || row.netPay || 0),
    amount: Number(row.amount || row.salary || row.netPay || 0),
    status: cleanText(row.status, 'Pending'),
    createdAt: row.createdAt || nowISO(),
    updatedAt: nowISO(),
  };
}

function getPayrollKey(row = {}) {
  return cleanText(row.id || row.payrollId || `${row.employeeId || ''}-${row.monthKey || row.month || ''}`, makeId('PAYROLL'));
}

function normalizeSupportTicket(ticket = {}) {
  ticket = asObject(ticket);
  const id = cleanText(ticket.id || ticket.ticketId, makeId('SUP'));
  return {
    ...ticket,
    id,
    ticketId: cleanText(ticket.ticketId || id, id),
    customerId: cleanText(ticket.customerId || ticket.userId, ''),
    customerName: cleanText(ticket.customerName || ticket.name, 'Customer'),
    subject: cleanText(ticket.subject || ticket.title, 'Support Request'),
    title: cleanText(ticket.title || ticket.subject, 'Support Request'),
    message: cleanText(ticket.message || ticket.description, ''),
    status: cleanText(ticket.status, 'Open'),
    createdAt: ticket.createdAt || nowISO(),
    updatedAt: nowISO(),
  };
}

function getSupportKey(ticket = {}) {
  return cleanText(ticket.id || ticket.ticketId, makeId('SUP'));
}

function reducer(state, action) {
  switch (action.type) {
    case 'HYDRATE':
      return { ...state, ...action.payload, hydrated: true };
    case 'SET_AUTH':
      return { ...state, auth: action.payload, notifications: [] };
    case 'SET_PROFILE':
      return {
        ...state,
        profiles: {
          ...state.profiles,
          [action.payload.profileKey]: {
            ...(state.profiles[action.payload.profileKey] || {}),
            ...action.payload.profile,
            updatedAt: nowISO(),
          },
        },
      };
    case 'SET_COLLECTION':
      return { ...state, [action.payload.key]: action.payload.rows };
    case 'RESET_APP':
      return { ...EMPTY_STATE, hydrated: true };
    default:
      return state;
  }
}

async function clearLegacyFrontendData() {
  try {
    const alreadyCleaned = await AsyncStorage.getItem(LEGACY_CLEANUP_MARKER);
    if (alreadyCleaned === '1') return;
    await AsyncStorage.multiRemove(LEGACY_FRONTEND_DATA_KEYS);
    await AsyncStorage.setItem(LEGACY_CLEANUP_MARKER, '1');
  } catch (error) {
    // Storage cleanup is best-effort only and must never erase data on every app start.
  }
}

async function readStoredAuthUser() {
  try {
    const rows = await AsyncStorage.multiGet(AUTH_USER_KEYS);
    for (const [, raw] of rows) {
      const parsed = safeParse(raw, null);
      if (!parsed) continue;
      const user = parsed.user || parsed.employee || parsed.customer || parsed.profile || parsed;
      if (user && typeof user === 'object' && (user.email || user.id || user.employeeId || user.mobile || user.phone)) {
        return user;
      }
    }
  } catch (error) {}
  return null;
}

function resultRows(result) {
  if (!result || result.ok === false) return [];
  return extractArrayPayload(result.data !== undefined ? result.data : result);
}

function resolveBackendResourceUrl(value) {
  const uri = cleanText(value, '');
  if (!uri) return '';
  if (/^(https?:|file:|content:|data:|blob:|ph:)/i.test(uri)) return uri;
  if (uri.startsWith('/')) return `${BASE_URL}${uri}`;
  return uri;
}

function normalizeBackendDocument(document = {}) {
  const source = asObject(document);
  const rawUrl = source.url || source.fileUrl || source.documentUrl || source.uri || '';
  const url = resolveBackendResourceUrl(rawUrl);
  const rawPreview = source.previewImage || source.image || source.imageUrl || rawUrl;
  const previewImage = resolveBackendResourceUrl(rawPreview);
  return {
    ...source,
    id: source.id || source.documentId || makeId('DOC'),
    documentId: source.documentId || source.id || '',
    url,
    fileUrl: url,
    documentUrl: url,
    uri: url,
    previewImage,
    image: previewImage,
  };
}

function inferDocumentContentType(document = {}) {
  const explicit = cleanText(document.contentType || document.mimeType, '');
  if (explicit) return explicit;
  const name = cleanText(document.fileName || document.name || document.title || document.uri, '').toLowerCase();
  if (name.endsWith('.pdf')) return 'application/pdf';
  if (name.endsWith('.png')) return 'image/png';
  if (name.endsWith('.webp')) return 'image/webp';
  if (name.endsWith('.gif')) return 'image/gif';
  if (name.endsWith('.jpg') || name.endsWith('.jpeg')) return 'image/jpeg';
  return 'application/octet-stream';
}

async function localUriToBase64(uri) {
  const value = cleanText(uri, '');
  if (!value) return '';
  if (value.startsWith('data:')) {
    const comma = value.indexOf(',');
    return comma >= 0 ? value.slice(comma + 1) : value;
  }
  if (Platform.OS === 'web') {
    const response = await fetch(value);
    if (!response.ok) throw new Error('Unable to read the selected document.');
    const blob = await response.blob();
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Unable to read the selected document.'));
      reader.onload = () => {
        const result = String(reader.result || '');
        const comma = result.indexOf(',');
        resolve(comma >= 0 ? result.slice(comma + 1) : result);
      };
      reader.readAsDataURL(blob);
    });
  }
  return FileSystem.readAsStringAsync(value, {
    encoding: FileSystem.EncodingType?.Base64 || 'base64',
  });
}

async function prepareBookingDocumentPayload(document = {}) {
  const payload = { ...document };
  const uri = cleanText(
    document.uri || document.fileUri || document.url || document.fileUrl || document.documentUrl,
    ''
  );
  const isLocal = /^(file:|content:|blob:|ph:)/i.test(uri);
  if (isLocal) {
    payload.fileData = await localUriToBase64(uri);
    payload.contentType = inferDocumentContentType(document);
    payload.fileName = cleanText(document.fileName || document.name || document.title, `booking-document-${Date.now()}`);
  }
  return payload;
}

async function loadBackendCollections() {
  const [
    venturesResult,
    employeesResult,
    allBookingsResult,
    myBookingsResult,
    allSiteVisitsResult,
    mySiteVisitsResult,
    wishlistResult,
    adminDocumentRequestsResult,
    myDocumentRequestsResult,
    allBookingDocumentsResult,
    myBookingDocumentsResult,
    mySavedBookingDocumentsResult,
    myLeavesResult,
    managerLeavesResult,
    operationLeavesResult,
    adminLeavesResult,
    hrLeavesResult,
    myIssuesResult,
    managerIssuesResult,
    adminIssuesResult,
    salesExecutivesResult,
    myAssignmentsResult,
    managerAssignmentsResult,
    mySubmissionsResult,
    managerSubmissionsResult,
    paymentsResult,
    notificationsResult,
  ] = await Promise.all([
    realEstateApi.listVentures().catch(() => null),
    listOperationHeadEmployees().catch(() => null),
    realEstateApi.listAllBookings().catch(() => null),
    realEstateApi.listMyBookings().catch(() => null),
    realEstateApi.listAllSiteVisits().catch(() => null),
    realEstateApi.listMySiteVisits().catch(() => null),
    realEstateApi.listMyWishlist().catch(() => null),
    realEstateApi.listAdminDocumentRequests().catch(() => null),
    realEstateApi.listMyDocumentRequests().catch(() => null),
    realEstateApi.listAllBookingDocuments().catch(() => null),
    realEstateApi.listMyBookingDocuments().catch(() => null),
    realEstateApi.listMySavedBookingDocuments().catch(() => null),
    leavesApi.listMyLeaves().catch(() => null),
    leavesApi.listManagerLeaves().catch(() => null),
    leavesApi.listOperationHeadLeaves().catch(() => null),
    leavesApi.listAdminLeaveApprovals().catch(() => null),
    leavesApi.listHrLeaves().catch(() => null),
    issuesApi.listMyIssues().catch(() => null),
    issuesApi.listManagerIssues().catch(() => null),
    issuesApi.listAdminIssues().catch(() => null),
    salesWorkApi.listSalesExecutives().catch(() => null),
    salesWorkApi.listMySalesAssignments().catch(() => null),
    salesWorkApi.listManagerSalesAssignments().catch(() => null),
    salesWorkApi.listMySalesSubmissions().catch(() => null),
    salesWorkApi.listManagerSalesSubmissions().catch(() => null),
    paymentsApi.listPayments().catch(() => null),
    notificationsApi.listMyNotifications().catch(() => null),
  ]);

  const ventures = resultRows(venturesResult).map(normalizeVenture);
  const unitsFromVentures = ventures.flatMap(venture =>
    toArray(venture.units).map(unit => normalizeUnit({ ...unit, ventureId: venture.id, ventureName: venture.title }))
  );

  const bookings = mergeUnique(
    [...resultRows(allBookingsResult), ...resultRows(myBookingsResult)].map(normalizeBooking),
    getBookingKey
  );

  const siteVisits = mergeUnique(
    [...resultRows(allSiteVisitsResult), ...resultRows(mySiteVisitsResult)].map(normalizeSiteVisit),
    getVisitKey
  );

  const leaveRequests = mergeUnique(
    [
      ...resultRows(myLeavesResult),
      ...resultRows(managerLeavesResult),
      ...resultRows(operationLeavesResult),
      ...resultRows(adminLeavesResult),
      ...resultRows(hrLeavesResult),
    ].map(normalizeLeaveRequest),
    getLeaveKey
  );

  const issueRequests = mergeUnique(
    [...resultRows(myIssuesResult), ...resultRows(managerIssuesResult), ...resultRows(adminIssuesResult)].map(normalizeIssueRequest),
    getIssueKey
  );

  const employees = mergeUnique(
    [...resultRows(employeesResult), ...resultRows(salesExecutivesResult)].map(normalizeEmployee),
    getEmployeeKey
  );

  const workAssignments = mergeUnique(
    [...resultRows(myAssignmentsResult), ...resultRows(managerAssignmentsResult)].map(normalizeWorkAssignment),
    getWorkKey
  );

  const submittedWorks = mergeUnique(
    [...resultRows(mySubmissionsResult), ...resultRows(managerSubmissionsResult)].map(normalizeSubmission),
    getSubmissionKey
  );

  const documentRequests = mergeUnique(
    [...resultRows(adminDocumentRequestsResult), ...resultRows(myDocumentRequestsResult)],
    item => cleanText(item.requestId || item.id, makeId('DOCREQ'))
  );

  const documents = mergeUnique(
    [...resultRows(allBookingDocumentsResult), ...resultRows(myBookingDocumentsResult)].map(normalizeBackendDocument),
    item => cleanText(item.documentId || item.id, makeId('DOC'))
  );

  const savedDocuments = mergeUnique(
    resultRows(mySavedBookingDocumentsResult).map(normalizeBackendDocument),
    item => cleanText(item.documentId || item.id, makeId('SAVED_DOC'))
  );

  const payments = mergeUnique(
    resultRows(paymentsResult).map(normalizePayment),
    getPaymentKey
  );

  const notifications = mergeUnique(
    resultRows(notificationsResult).map(normalizeNotification),
    getNotificationKey
  );

  return {
    ventures,
    allUnits: mergeUnique(unitsFromVentures, getUnitKey),
    employees,
    bookings,
    siteVisits,
    payments,
    notifications,
    wishlist: resultRows(wishlistResult),
    documents,
    savedDocuments,
    documentRequests,
    leaveRequests,
    issueRequests,
    workAssignments,
    submittedWorks,
    dailyUploads: submittedWorks,
  };
}

async function buildHydratedState() {
  await clearLegacyFrontendData();
  const storedUser = await readStoredAuthUser();

  return {
    ...EMPTY_STATE,
    auth: storedUser
      ? { role: storedUser.role || null, user: storedUser, isLoggedIn: true }
      : EMPTY_STATE.auth,
    hydrated: true,
  };
}

function reportBridgeKeys(report = {}) {
  const normalized = normalizeReport(report);
  if (normalized.system === 'sales') return [...BRIDGE_KEYS.reports, ...BRIDGE_KEYS.salesReports];
  if (normalized.system === 'marketing') return [...BRIDGE_KEYS.reports, ...BRIDGE_KEYS.marketingReports];
  if (normalized.system === 'crm') return [...BRIDGE_KEYS.reports, ...BRIDGE_KEYS.crmReports];
  if (normalized.system === 'finance') return [...BRIDGE_KEYS.reports, ...BRIDGE_KEYS.financeReports];
  return BRIDGE_KEYS.reports;
}

function normalizeRoleKey(value = '') {
  let role = cleanText(value, '')
    .toUpperCase()
    .replace(/&/g, ' AND ')
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');

  const aliases = {
    OPERATIONS_HEAD: 'OPERATION_HEAD',
    OPERATIONAL_HEAD: 'OPERATION_HEAD',
    OH: 'OPERATION_HEAD',
    CRM_EXECUTIVE: 'TELE_CALLER',
    TELECALLER: 'TELE_CALLER',
    CRM_MANAGER: 'TELE_CALLER_MANAGER',
    TELECALLER_MANAGER: 'TELE_CALLER_MANAGER',
    HR: 'HR_ADMINISTRATION',
    HR_ADMIN: 'HR_ADMINISTRATION',
    HR_MANAGER: 'HR_ADMINISTRATION',
    HR_AND_ADMINISTRATION: 'HR_ADMINISTRATION',
    ACCOUNT_AND_FINANCE: 'ACCOUNTS_FINANCE',
    ACCOUNTS_AND_FINANCE: 'ACCOUNTS_FINANCE',
    ACCOUNT_FINANCE: 'ACCOUNTS_FINANCE',
    FINANCE: 'ACCOUNTS_FINANCE',
    MD: 'MANAGING_DIRECTOR',
  };

  return aliases[role] || role;
}

function notificationUserId(user = {}) {
  return cleanText(
    user?.id || user?.userId || user?.accountId || user?.customerUserId || user?.employeeUserId,
    ''
  );
}

function isNotificationForRole(notification = {}, role = '', userId = '') {
  const targetRole = normalizeRoleKey(
    notification.recipientRole || notification.role || notification.targetRole || notification.toRole
  );
  const currentRole = normalizeRoleKey(role);
  const targetUserId = cleanText(
    notification.recipientUserId || notification.userId || notification.employeeId || notification.customerId,
    ''
  );
  const currentUserId = cleanText(userId, '');

  // Unscoped legacy notifications are intentionally hidden. They are the main
  // source of notifications leaking between accounts and roles on one device.
  if (!targetRole && !targetUserId) return false;
  if (targetRole && (!currentRole || targetRole !== currentRole)) return false;
  if (targetUserId && (!currentUserId || targetUserId !== currentUserId)) return false;
  return true;
}

export function AppProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, EMPTY_STATE);

  useEffect(() => {
    let mounted = true;
    buildHydratedState()
      .then(nextState => {
        if (mounted) dispatch({ type: 'HYDRATE', payload: nextState });
      })
      .catch(() => {
        if (mounted) dispatch({ type: 'HYDRATE', payload: { hydrated: true } });
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!state.hydrated) return undefined;
    let mounted = true;
    loadBackendCollections()
      .then(collections => {
        if (!mounted || !collections) return;
        Object.entries(collections).forEach(([key, rows]) => {
          dispatch({ type: 'SET_COLLECTION', payload: { key, rows: Array.isArray(rows) ? rows : [] } });
        });
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [state.hydrated, state.auth?.isLoggedIn, state.auth?.user?.id, state.auth?.user?.email]);

  useEffect(() => {
    if (!state.hydrated || !state.auth?.isLoggedIn || !state.auth?.user) return;
    AsyncStorage.setItem('AUTH_USER', JSON.stringify(state.auth.user)).catch(() => {});
  }, [state.hydrated, state.auth]);

  useEffect(() => {
    if (!state.hydrated || !state.auth?.isLoggedIn) return;
    clearLegacyFrontendData();
  }, [state.hydrated, state.auth?.isLoggedIn, state.auth?.user?.id, state.auth?.user?.email]);


  useEffect(() => {
    if (!state.hydrated) return;
    // Notifications are server-owned. Remove old role-specific device caches
    // whenever the signed-in identity changes so another role can never inherit them.
    AsyncStorage.multiRemove(BRIDGE_KEYS.notifications).catch(() => {});
  }, [
    state.hydrated,
    state.auth?.isLoggedIn,
    state.auth?.user?.id,
    state.auth?.user?.email,
    state.auth?.user?.role,
    state.auth?.role,
  ]);

  useEffect(() => {
    if (!state.hydrated || !state.auth?.isLoggedIn) return undefined;
    let active = true;

    const refreshNotifications = async () => {
      const result = await notificationsApi.listMyNotifications().catch(() => null);
      if (!active || !result?.ok) return;
      const currentRole = state.auth?.user?.role || state.auth?.role || '';
      const currentUserId = notificationUserId(state.auth?.user || {});
      const rows = resultRows(result)
        .map(normalizeNotification)
        .filter(item => isNotificationForRole(item, currentRole, currentUserId));
      dispatch({ type: 'SET_COLLECTION', payload: { key: 'notifications', rows } });
    };

    refreshNotifications();
    const interval = setInterval(refreshNotifications, 15000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [
    state.hydrated,
    state.auth?.isLoggedIn,
    state.auth?.user?.id,
    state.auth?.user?.email,
    state.auth?.user?.role,
    state.auth?.role,
  ]);

  const value = useMemo(() => {
    const unitsFromVentures = state.ventures.flatMap(venture =>
      toArray(venture.units).map(unit => normalizeUnit({ ...unit, ventureId: venture.id, ventureName: venture.title }))
    );
    const allUnits = mergeUnique([...state.allUnits.map(normalizeUnit), ...unitsFromVentures], getUnitKey);
    const activeVentures = state.ventures.filter(item => item.active !== false && normalizeSearchText(item.status) !== 'inactive');

    const dashboardCounts = {
      ventures: activeVentures.length,
      employees: state.employees.length,
      activeEmployees: state.employees.filter(item => item.active !== false).length,
      bookings: state.bookings.length,
      pendingBookings: state.bookings.filter(item => normalizeSearchText(item.status).includes('pending') || normalizeSearchText(item.stage).includes('review')).length,
      siteVisits: state.siteVisits.length,
      pendingSiteVisits: state.siteVisits.filter(item => normalizeSearchText(item.status).includes('request') || normalizeSearchText(item.status).includes('pending')).length,
      issues: state.issueRequests.length,
      openIssues: state.issueRequests.filter(item => normalizeSearchText(item.status) !== 'closed' && normalizeSearchText(item.status) !== 'resolved').length,
      reports: state.reports.length,
      unreadNotifications: state.notifications.filter(item => !item.read).length,
    };

    const setCollection = (key, rows) => {
      dispatch({ type: 'SET_COLLECTION', payload: { key, rows } });
    };

    const addNotificationToState = async notificationInput => {
      const notification = normalizeNotification(notificationInput);
      const currentRole = state.auth?.user?.role || state.auth?.role || '';
      const currentUserId = notificationUserId(state.auth?.user || {});

      // Legacy frontend actions may still call this helper. Only show a local
      // notification when it is explicitly addressed to the currently signed-in
      // user/role, and never persist it across logins.
      if (isNotificationForRole(notification, currentRole, currentUserId)) {
        setCollection('notifications', upsert(state.notifications, notification, getNotificationKey));
      }
      return notification;
    };

    const persistUser = async (user, role) => {
      const finalUser = role === 'employee' ? normalizeEmployee(user) : user;
      const payload = JSON.stringify({ user: finalUser, employee: finalUser, profile: finalUser, role, isLoggedIn: true, loginAt: nowISO() });
      await AsyncStorage.multiSet([
        ...BRIDGE_KEYS.currentUser.map(key => [key, payload]),
        ['CURRENT_ROLE', role],
        ['LOGIN_ROLE', role],
      ]);
      return finalUser;
    };

    const api = {
      ...state,
      dispatch,
      currentUser: state.auth?.user || null,
      currentRole: state.auth?.role || null,
      isLoggedIn: !!state.auth?.isLoggedIn,
      allUnits,
      units: allUnits,
      activeVentures,
      customerVentures: activeVentures,
      dashboardCounts,
      operationsCounts: dashboardCounts,
      attendance: state.attendanceRecords,
      payrolls: state.payrollRecords,
      siteVisitRequests: state.siteVisits,
      visitRequests: state.siteVisits,
      visits: state.siteVisits,
      pdfAssignments: state.workAssignments,
      assignedTasks: state.workAssignments,
      executiveLeaves: state.leaveRequests,
      leaves: state.leaveRequests,
      executiveIssues: state.issueRequests,
      issues: state.issueRequests,
      customers: state.customers || [],
      managers: state.managers || [],
      messages: state.messages || [],

      async refreshFromBackend() {
        const collections = await loadBackendCollections();
        Object.entries(collections).forEach(([key, rows]) => {
          dispatch({ type: 'SET_COLLECTION', payload: { key, rows: Array.isArray(rows) ? rows : [] } });
        });
        return { success: true, ...collections };
      },

      setAuth(userOrAuth, role) {
        const user = userOrAuth?.user || userOrAuth || null;
        const finalRole = role || userOrAuth?.role || user?.role || null;
        const auth = { role: finalRole, user, isLoggedIn: !!user };
        dispatch({ type: 'SET_AUTH', payload: auth });
        return auth;
      },

      async login(loginId, password, role) {
        const first = normalizeSearchText(loginId);
        if (ENABLE_LOCAL_DEMO_LOGIN && ['customer', 'admin', 'employee', 'staff'].includes(first) && password && typeof password === 'object') {
          const portalRole = first === 'staff' ? 'employee' : first;
          const user = portalRole === 'employee' ? normalizeEmployee(password) : password;
          // Local test sessions must never reuse a JWT from a previously logged-in role.
          await AsyncStorage.removeItem('AUTH_TOKEN').catch(() => {});
          dispatch({ type: 'SET_AUTH', payload: { role: portalRole, user, isLoggedIn: true } });
          await persistUser(user, portalRole);
          return { success: true, user, employee: user, role: user.role || portalRole, department: user.department };
        }

        return api.loginEmployee({ loginId, employeeId: loginId, email: loginId, phone: loginId, mobile: loginId, password, role });
      },

      async loginEmployee(credentials = {}) {
        if (!ENABLE_LOCAL_DEMO_LOGIN) return { success: false, error: 'Demo login is disabled in this build. Please use backend login.' };
        const loginId = normalizeSearchText(credentials.loginId || credentials.employeeId || credentials.id || credentials.email || credentials.phone || credentials.mobile);
        const enteredPassword = cleanText(credentials.password);
        const storedEmployees = await readManyArrays(BRIDGE_KEYS.employees);
        const allEmployees = mergeUnique([...state.employees, ...storedEmployees].map(normalizeEmployee), getEmployeeKey);

        const employee = allEmployees.find(item => {
          const normalized = normalizeEmployee(item);
          const passwordOk = cleanText(normalized.password) === enteredPassword || cleanText(normalized.employeePassword) === enteredPassword || cleanText(normalized.pin) === enteredPassword;
          const active = normalized.active !== false && normalizeSearchText(normalized.status) !== 'inactive';
          return active && loginValues(normalized).includes(loginId) && passwordOk;
        });

        if (!employee) return { success: false, error: 'Invalid Employee ID or password' };

        const user = normalizeEmployee(employee);
        // Prevent backend requests from using another role's previous JWT during local testing.
        await AsyncStorage.removeItem('AUTH_TOKEN').catch(() => {});
        dispatch({ type: 'SET_AUTH', payload: { role: 'employee', user, isLoggedIn: true } });
        await persistUser(user, 'employee');
        return { success: true, user, employee: user, role: user.role, department: user.department };
      },

      async employeeLogin(credentials = {}) {
        return api.loginEmployee(credentials);
      },

      async authenticateEmployee(credentials = {}) {
        return api.loginEmployee(credentials);
      },

      async loginWithCredentials(credentials = {}) {
        return api.loginEmployee(credentials);
      },

      async getEmployeeByLogin(credentials = {}) {
        if (!ENABLE_LOCAL_DEMO_LOGIN) return null;
        const loginId = normalizeSearchText(credentials.loginId || credentials.employeeId || credentials.id || credentials.email || credentials.phone || credentials.mobile);
        const password = cleanText(credentials.password);
        const storedEmployees = await readManyArrays(BRIDGE_KEYS.employees);
        return mergeUnique([...state.employees, ...storedEmployees].map(normalizeEmployee), getEmployeeKey).find(item => loginValues(item).includes(loginId) && cleanText(item.password) === password) || null;
      },

      logout() {
        dispatch({ type: 'SET_AUTH', payload: EMPTY_STATE.auth });
        AsyncStorage.multiRemove([...BRIDGE_KEYS.currentUser, ...BRIDGE_KEYS.notifications, 'AUTH_TOKEN', 'CURRENT_ROLE', 'LOGIN_ROLE', 'ME_AUTH_TOKEN']).catch(() => {});
      },

      signOut() {
        api.logout();
      },

      setProfile(profileKey, profile) {
        dispatch({ type: 'SET_PROFILE', payload: { profileKey, profile } });
        return profile;
      },

      async createEmployee(employeeInput = {}) {
        const result = await createOperationHeadEmployee({
          name: employeeInput.name || employeeInput.fullName,
          fullName: employeeInput.fullName || employeeInput.name,
          mobileNumber: employeeInput.mobileNumber || employeeInput.mobile || employeeInput.phone,
          email: employeeInput.email,
          role: employeeInput.role,
          department: employeeInput.department,
          designation: employeeInput.designation,
          branch: employeeInput.branch,
        });
        if (!result?.ok || !result.data) throw new Error(result?.message || 'Unable to create employee in the backend.');
        const source = result.data.user || result.data.employee || result.data;
        const employee = normalizeEmployee(source);
        setCollection('employees', upsert(state.employees, employee, getEmployeeKey));
        return { success: true, employee, user: employee, credentials: result.data.credentials || { employeeId: employee.employeeId } };
      },

      async addEmployee(employeeInput = {}) {
        return api.createEmployee(employeeInput);
      },

      async updateEmployee(employeeId, updates = {}) {
        const existing = state.employees.find(item => getEmployeeKey(item) === employeeId || item.id === employeeId || item.employeeId === employeeId) || {};
        const backendId = existing.employeeId || existing.id || employeeId;
        const result = await updateOperationHeadEmployee(backendId, updates || {});
        if (!result?.ok || !result.data) throw new Error(result?.message || 'Unable to update employee in the backend.');
        const source = result.data.user || result.data.employee || result.data;
        const employee = normalizeEmployee(source);
        setCollection('employees', upsert(state.employees, employee, getEmployeeKey));
        return { success: true, employee };
      },

      async toggleEmployeeActive(employeeId) {
        const employee = state.employees.find(item => getEmployeeKey(item) === employeeId || item.id === employeeId || item.employeeId === employeeId);
        if (!employee) return { success: false, error: 'Employee not found.' };
        return api.updateEmployee(employeeId, { active: employee.active === false, status: employee.active === false ? 'ACTIVE' : 'INACTIVE' });
      },

      async deleteEmployee(employeeId) {
        const result = await api.updateEmployee(employeeId, { active: false, status: 'INACTIVE' });
        return { ...result, deleted: !!result?.success };
      },

      getEmployeeById(employeeId) {
        return state.employees.find(item => item.id === employeeId || item.employeeId === employeeId || item.executiveId === employeeId) || null;
      },

      getVentureById(ventureId) {
        return state.ventures.find(item => item.id === ventureId || item.ventureId === ventureId || item.projectId === ventureId) || null;
      },

      getUnitById(unitId) {
        return allUnits.find(item => item.id === unitId || item.unitId === unitId || item.plotId === unitId || item.flatId === unitId || item.villaId === unitId) || null;
      },

      getUnitsByVenture(ventureId) {
        return allUnits.filter(item => item.ventureId === ventureId || item.projectId === ventureId);
      },

      async createVenture(ventureInput = {}) {
        const remote = await realEstateApi.createVenture(ventureInput);
        if (!remote?.ok || !remote.data) {
          throw new Error(remote?.message || 'Unable to save venture in the backend.');
        }
        const venture = normalizeVenture(remote.data);
        const rows = upsert(state.ventures, venture, getVentureKey);
        const unitRows = mergeUnique([...allUnits, ...venture.units], getUnitKey);
        setCollection('ventures', rows);
        setCollection('allUnits', unitRows);
        await Promise.all([
          upsertBridgeRows(BRIDGE_KEYS.ventures, venture, getVentureKey),
          writeManyArrays(BRIDGE_KEYS.units, unitRows),
          addNotificationToState({
            role: 'customer',
            title: 'New Venture Added',
            message: `${venture.title} is now available for booking and site visits.`,
            category: 'Venture',
            relatedType: 'venture',
            relatedId: venture.id,
            route: 'ExploreVentures',
            icon: 'business-outline',
            read: false,
          }),
        ]);
        return { success: true, venture };
      },

      async addVenture(ventureInput = {}) {
        return api.createVenture(ventureInput);
      },

      async updateVenture(ventureId, updates = {}) {
        const remote = await realEstateApi.updateVenture(ventureId, updates);
        if (!remote?.ok || !remote.data) {
          throw new Error(remote?.message || 'Unable to update venture in the backend.');
        }
        const remoteVenture = normalizeVenture(remote.data);
        const rows = state.ventures.map(item =>
          getVentureKey(item) === ventureId || item.id === ventureId
            ? remoteVenture
            : item
        );
        setCollection('ventures', rows);
        await writeManyArrays(BRIDGE_KEYS.ventures, rows);
        return { success: true, venture: remoteVenture };
      },

      async deleteVenture(ventureId) {
        const rows = state.ventures.filter(item => item.id !== ventureId && item.ventureId !== ventureId);
        const unitRows = allUnits.filter(item => item.ventureId !== ventureId && item.projectId !== ventureId);
        setCollection('ventures', rows);
        setCollection('allUnits', unitRows);
        await Promise.all([writeManyArrays(BRIDGE_KEYS.ventures, rows), writeManyArrays(BRIDGE_KEYS.units, unitRows)]);
        return { success: true };
      },

      async createUnit(ventureId, unitInput = {}) {
        const remote = await realEstateApi.createUnit(ventureId, unitInput);
        if (!remote?.ok || !remote.data) {
          throw new Error(remote?.message || 'Unable to save unit in the backend.');
        }
        const unit = normalizeUnit(remote.data);
        const unitRows = upsert(allUnits, unit, getUnitKey);
        const ventureRows = state.ventures.map(item => {
          if (item.id !== ventureId && item.ventureId !== ventureId) return item;
          return normalizeVenture({ ...item, units: upsert(toArray(item.units), unit, getUnitKey) });
        });
        setCollection('allUnits', unitRows);
        setCollection('ventures', ventureRows);
        await Promise.all([writeManyArrays(BRIDGE_KEYS.units, unitRows), writeManyArrays(BRIDGE_KEYS.ventures, ventureRows)]);
        return { success: true, unit };
      },

      async createUnits(ventureId, unitInputs = []) {
        const inputs = toArray(unitInputs);
        if (!inputs.length) return { success: false, units: [], error: 'No units to create' };

        const remote = await realEstateApi.createUnits(ventureId, inputs);
        if (!remote?.ok || !Array.isArray(remote.data)) {
          throw new Error(remote?.message || 'Unable to save units in the backend.');
        }

        const createdUnits = remote.data.map(normalizeUnit);
        const unitRows = mergeUnique([...allUnits, ...createdUnits], getUnitKey);
        const ventureRows = state.ventures.map(item => {
          if (item.id !== ventureId && item.ventureId !== ventureId && item.projectId !== ventureId) return item;
          return normalizeVenture({
            ...item,
            units: mergeUnique([...toArray(item.units), ...createdUnits], getUnitKey),
          });
        });

        setCollection('allUnits', unitRows);
        setCollection('ventures', ventureRows);
        await Promise.all([
          writeManyArrays(BRIDGE_KEYS.units, unitRows),
          writeManyArrays(BRIDGE_KEYS.ventures, ventureRows),
        ]);

        return { success: true, units: createdUnits };
      },

      async addUnits(ventureId, unitInputs = []) {
        return api.createUnits(ventureId, unitInputs);
      },

      async createBulkUnits(ventureId, unitInputs = []) {
        return api.createUnits(ventureId, unitInputs);
      },

      async addUnit(ventureId, unitInput = {}) {
        return api.createUnit(ventureId, unitInput);
      },

      async updateUnit(unitId, updates = {}) {
        const remote = await realEstateApi.updateUnit(unitId, updates);
        if (!remote?.ok || !remote.data) {
          throw new Error(remote?.message || 'Unable to update unit in the backend.');
        }
        const remoteUnit = normalizeUnit(remote.data);
        const finalUpdates = remoteUnit;
        const unitRows = allUnits.map(item => (getUnitKey(item) === unitId || item.id === unitId ? normalizeUnit({ ...item, ...finalUpdates, id: item.id || unitId }) : item));
        const ventureRows = state.ventures.map(venture => normalizeVenture({
          ...venture,
          units: toArray(venture.units).map(unit => (getUnitKey(unit) === unitId || unit.id === unitId ? normalizeUnit({ ...unit, ...finalUpdates, id: unit.id || unitId }) : unit)),
        }));
        setCollection('allUnits', unitRows);
        setCollection('ventures', ventureRows);
        await Promise.all([writeManyArrays(BRIDGE_KEYS.units, unitRows), writeManyArrays(BRIDGE_KEYS.ventures, ventureRows)]);
        return { success: true, unit: remoteUnit };
      },

      async deleteUnit(unitId) {
        const unitRows = allUnits.filter(item => getUnitKey(item) !== unitId && item.id !== unitId && item.unitId !== unitId);
        const ventureRows = state.ventures.map(venture => normalizeVenture({
          ...venture,
          units: toArray(venture.units).filter(unit => getUnitKey(unit) !== unitId && unit.id !== unitId && unit.unitId !== unitId),
        }));
        setCollection('allUnits', unitRows);
        setCollection('ventures', ventureRows);
        await Promise.all([writeManyArrays(BRIDGE_KEYS.units, unitRows), writeManyArrays(BRIDGE_KEYS.ventures, ventureRows)]);
        return { success: true };
      },

      async setVentureLayoutImage(ventureId, layoutImage) {
        return api.updateVenture(ventureId, { layoutImage, layoutUri: layoutImage, masterLayout: layoutImage });
      },

      async addVentureImages(ventureId, images = []) {
        const venture = api.getVentureById(ventureId);
        const nextImages = [...toArray(venture?.images), ...toArray(images)];
        return api.updateVenture(ventureId, { images: nextImages, galleryImages: nextImages });
      },

      async removeVentureImage(ventureId, imageUri) {
        const venture = api.getVentureById(ventureId);
        const nextImages = toArray(venture?.images).filter(item => item !== imageUri);
        return api.updateVenture(ventureId, { images: nextImages, galleryImages: nextImages });
      },

      async createBooking(bookingInput = {}) {
        const remote = await realEstateApi.reserveProperty(bookingInput);
        if (!remote?.ok || !remote.data) {
          return { success: false, message: remote?.message || 'Unable to save booking in the backend.' };
        }
        const booking = normalizeBooking(remote.data);
        const rows = upsert(state.bookings, booking, getBookingKey);
        setCollection('bookings', rows);
        await upsertBridgeRows(BRIDGE_KEYS.bookings, booking, getBookingKey);
        await addNotificationToState({
          role: 'Operations Head',
          title: 'New Booking Request',
          message: `${booking.customerName} requested booking for ${booking.ventureName || 'venture'} ${booking.unitNumber ? `- ${booking.unitNumber}` : ''}.`,
          category: 'Booking',
          relatedType: 'booking',
          relatedId: booking.id,
          route: 'OperationAllBooking',
          icon: 'calendar-outline',
          read: false,
        });
        return { success: true, booking };
      },

      async requestReservation(bookingInput = {}) {
        return api.createBooking({ ...bookingInput, status: bookingInput.status || 'PENDING_OH_REVIEW', stage: bookingInput.stage || 'Operations Head Review', bookingStatus: bookingInput.bookingStatus || 'PENDING_OH_REVIEW' });
      },

      async updateBooking(bookingId, updates = {}) {
        const rows = updateRows(state.bookings, item => getBookingKey(item) === bookingId || item.id === bookingId || item.bookingId === bookingId, item => normalizeBooking({ ...item, ...updates }));
        setCollection('bookings', rows);
        await updateBridgeRows(BRIDGE_KEYS.bookings, item => getBookingKey(item) === bookingId || item.id === bookingId || item.bookingId === bookingId, item => normalizeBooking({ ...item, ...updates }));
        return { success: true, booking: rows.find(item => getBookingKey(item) === bookingId || item.id === bookingId || item.bookingId === bookingId) };
      },

      async updateBookingStatus(bookingId, status, remarks = '') {
        const lowered = normalizeSearchText(status);
        let remote;
        if (lowered.includes('approve') || lowered.includes('book') || lowered.includes('confirm')) {
          remote = await realEstateApi.approveBooking(bookingId, { remarks, notes: remarks });
        } else if (lowered.includes('reject') || lowered.includes('decline')) {
          remote = await realEstateApi.rejectBooking(bookingId, { remarks, notes: remarks });
        } else {
          remote = await realEstateApi.updateBookingFollowUp(bookingId, { status, followUpStatus: status, remarks, notes: remarks });
        }
        if (!remote?.ok) throw new Error(remote?.message || 'Unable to update booking status in the backend.');
        const remoteBooking = normalizeBooking(remote.data || { status, bookingStatus: status, stage: status, remarks });
        const result = await api.updateBooking(bookingId, remoteBooking);
        const booking = result.booking || state.bookings.find(item => getBookingKey(item) === bookingId || item.id === bookingId || item.bookingId === bookingId);
        if (booking?.customerId) {
          await addNotificationToState({
            role: 'customer',
            userId: booking.customerId,
            customerId: booking.customerId,
            title: 'Booking Status Updated',
            message: `Your booking ${booking.bookingId || booking.id} is ${status}.`,
            category: 'Booking',
            relatedType: 'booking',
            relatedId: booking.id || bookingId,
            route: 'MyBookings',
            read: false,
          });
        }
        return result;
      },

      async deleteBooking(bookingId) {
        const rows = state.bookings.filter(item => getBookingKey(item) !== bookingId && item.id !== bookingId && item.bookingId !== bookingId);
        setCollection('bookings', rows);
        await writeManyArrays(BRIDGE_KEYS.bookings, rows);
        return { success: true };
      },

      async approveReservation(bookingId, remarks = '') {
        const remote = await realEstateApi.approveBooking(bookingId, { remarks, notes: remarks });
        if (!remote?.ok) throw new Error(remote?.message || 'Unable to approve booking in the backend.');
        return api.updateBooking(bookingId, normalizeBooking(remote.data || {}));
      },

      async rejectReservation(bookingId, remarks = '') {
        const remote = await realEstateApi.rejectBooking(bookingId, { remarks, notes: remarks });
        if (!remote?.ok) throw new Error(remote?.message || 'Unable to reject booking in the backend.');
        return api.updateBooking(bookingId, normalizeBooking(remote.data || {}));
      },

      async markBookingFullPayment(bookingId, payload = {}) {
        const remote = await realEstateApi.markBookingFullPayment(bookingId, payload);
        if (!remote?.ok || !remote.data) {
          throw new Error(remote?.message || 'Unable to save full-payment status in the backend.');
        }
        return api.updateBooking(bookingId, normalizeBooking(remote.data));
      },

      async assignBookingToEmployee(bookingId, employeeId) {
        return api.updateBooking(bookingId, { assignedEmployeeId: employeeId, status: 'Assigned', bookingStatus: 'Assigned' });
      },

      async updateBookingStatusByEmployee(bookingId, status, notes = '') {
        return api.updateBooking(bookingId, { status, bookingStatus: status, employeeNotes: notes });
      },

      getBookingsByCustomer(customerId) {
        return state.bookings.filter(item => !customerId || item.customerId === customerId || item.phone === customerId || item.email === customerId);
      },

      async createSiteVisit(visitInput = {}) {
        const remote = await realEstateApi.createSiteVisit(visitInput);
        if (!remote?.ok || !remote.data) {
          return { success: false, message: remote?.message || 'Unable to save site visit in the backend.' };
        }
        const visit = normalizeSiteVisit(remote.data);
        const rows = upsert(state.siteVisits, visit, getVisitKey);
        setCollection('siteVisits', rows);
        await upsertBridgeRows(BRIDGE_KEYS.visits, visit, getVisitKey);
        await addNotificationToState({
          role: 'Operations Head',
          title: 'New Site Visit Request',
          message: `${visit.customerName} requested site visit for ${visit.ventureName || 'venture'} on ${visit.visitDate}.`,
          category: 'Site Visit',
          relatedType: 'siteVisit',
          relatedId: visit.id,
          route: 'OperationSiteVisitRequests',
          icon: 'location-outline',
          read: false,
        });
        return { success: true, visit };
      },

      async requestSiteVisit(visitInput = {}) {
        return api.createSiteVisit(visitInput);
      },

      async updateSiteVisit(visitId, updates = {}) {
        const rows = updateRows(state.siteVisits, item => getVisitKey(item) === visitId || item.id === visitId || item.visitId === visitId, item => normalizeSiteVisit({ ...item, ...updates }));
        setCollection('siteVisits', rows);
        await updateBridgeRows(BRIDGE_KEYS.visits, item => getVisitKey(item) === visitId || item.id === visitId || item.visitId === visitId, item => normalizeSiteVisit({ ...item, ...updates }));
        return { success: true, visit: rows.find(item => getVisitKey(item) === visitId || item.id === visitId || item.visitId === visitId) };
      },

      async updateVisit(visitId, updates = {}) {
        return api.updateSiteVisit(visitId, updates);
      },

      async updateVisitRequest(visitId, updates = {}) {
        return api.updateSiteVisit(visitId, updates);
      },

      async updateVisitStatus(visitId, status, notes = '') {
        return api.updateSiteVisit(visitId, { status, visitStatus: status, notes });
      },

      async updateSiteVisitStatus(visitId, status, remarks = '') {
        const remote = await realEstateApi.updateSiteVisitFollowUp(visitId, {
          status,
          visitStatus: status,
          followUpStatus: status,
          remarks,
          notes: remarks,
        });
        if (!remote?.ok || !remote.data) {
          throw new Error(remote?.message || 'Unable to update site visit in the backend.');
        }
        const visit = normalizeSiteVisit(remote.data);
        const rows = upsert(state.siteVisits, visit, getVisitKey);
        setCollection('siteVisits', rows);
        await upsertBridgeRows(BRIDGE_KEYS.visits, visit, getVisitKey);
        return { success: true, visit };
      },

      async deleteSiteVisit(visitId) {
        const rows = state.siteVisits.filter(item => getVisitKey(item) !== visitId && item.id !== visitId && item.visitId !== visitId);
        setCollection('siteVisits', rows);
        await writeManyArrays(BRIDGE_KEYS.visits, rows);
        return { success: true };
      },

      async assignVisitToEmployee(visitId, employeeId) {
        return api.updateSiteVisit(visitId, { assignedEmployeeId: employeeId, status: 'Assigned', visitStatus: 'Assigned' });
      },

      async addPayment(paymentInput = {}) {
        const payment = normalizePayment(paymentInput);
        const rows = upsert(state.payments, payment, getPaymentKey);
        setCollection('payments', rows);
        await upsertBridgeRows(BRIDGE_KEYS.payments, payment, getPaymentKey);
        await addNotificationToState({
          role: 'Operations Head',
          title: 'Payment Submitted',
          message: `Payment ₹${payment.amount} submitted for booking ${payment.bookingId}.`,
          category: 'Payment',
          relatedType: 'payment',
          relatedId: payment.id,
          route: 'OperationsFinanceMonitor',
          icon: 'wallet-outline',
          read: false,
        });
        return { success: true, payment };
      },

      async updatePaymentStatus(paymentId, status, remarks = '') {
        let updatedPayment = null;
        const rows = updateRows(state.payments, item => getPaymentKey(item) === paymentId || item.id === paymentId || item.paymentId === paymentId || item.bookingId === paymentId, item => {
          updatedPayment = normalizePayment({ ...item, status, paymentStatus: status, remarks, updatedAt: nowISO() });
          return updatedPayment;
        });
        setCollection('payments', rows);
        await updateBridgeRows(BRIDGE_KEYS.payments, item => getPaymentKey(item) === paymentId || item.id === paymentId || item.paymentId === paymentId || item.bookingId === paymentId, item => normalizePayment({ ...item, status, paymentStatus: status, remarks, updatedAt: nowISO() }));
        const payment = updatedPayment || rows.find(item => getPaymentKey(item) === paymentId || item.id === paymentId || item.paymentId === paymentId || item.bookingId === paymentId);
        if (payment?.bookingId) {
          await api.updateBooking(payment.bookingId, { paymentStatus: status, status: status === 'Verified' ? 'Confirmed' : status === 'Rejected' ? 'Payment Rejected' : 'Payment Pending', paidAmount: payment.amount });
        }
        await addNotificationToState({
          role: 'customer',
          userId: payment?.customerId || '',
          customerId: payment?.customerId || '',
          title: 'Payment Status Updated',
          message: `Your payment is ${status}.`,
          category: 'Payment',
          relatedType: 'payment',
          relatedId: payment?.id || paymentId,
          route: 'MyBookings',
          read: false,
        });
        return { success: true, payment };
      },

      async deletePayment(paymentId) {
        const rows = state.payments.filter(item => getPaymentKey(item) !== paymentId && item.id !== paymentId && item.paymentId !== paymentId);
        setCollection('payments', rows);
        await writeManyArrays(BRIDGE_KEYS.payments, rows);
        return { success: true };
      },

      async verifyPayment(bookingId, payment = {}) {
        await api.updateBooking(bookingId, {
          paymentStatus: payment.approved === false ? 'Rejected' : 'Verified',
          status: payment.approved === false ? 'Payment Rejected' : 'Confirmed',
          bookingStatus: payment.approved === false ? 'Payment Rejected' : 'Confirmed',
          paidAmount: payment.amount || payment.paidAmount || 0,
          paymentVerifiedAt: nowISO(),
        });
        return { success: true };
      },

      async rejectPayment(paymentId, remarks = '') {
        return api.updatePaymentStatus(paymentId, 'Rejected', remarks);
      },

      async createWorkAssignment(workInput = {}) {
        const employee = api.getEmployeeById(workInput.employeeId || workInput.assignedEmployeeId || workInput.executiveId) || {};
        const work = normalizeWorkAssignment(workInput, employee);
        const rows = upsert(state.workAssignments, work, getWorkKey);
        setCollection('workAssignments', rows);
        await upsertBridgeRows(BRIDGE_KEYS.assignments, work, getWorkKey);
        await addNotificationToState({
          role: 'employee',
          userId: work.employeeId,
          employeeId: work.employeeId,
          title: 'PDF Work Assigned',
          message: `${work.title} assigned by ${work.assignedBy}`,
          category: 'PDF Work',
          relatedType: 'work',
          relatedId: work.id,
          route: 'MEAssignedTasks',
          icon: 'document-text-outline',
          read: false,
        });
        return { success: true, work, assignment: work, task: work };
      },

      async assignPdfWork(workInput = {}) {
        return api.createWorkAssignment(workInput);
      },

      async assignWork(workInput = {}) {
        return api.createWorkAssignment(workInput);
      },

      async updateWorkAssignment(workId, updates = {}) {
        const rows = updateRows(state.workAssignments, item => getWorkKey(item) === workId, item => normalizeWorkAssignment({ ...item, ...updates }));
        setCollection('workAssignments', rows);
        await updateBridgeRows(BRIDGE_KEYS.assignments, item => getWorkKey(item) === workId, item => normalizeWorkAssignment({ ...item, ...updates }));
        return { success: true };
      },

      async submitCompletedWork(submissionInput = {}) {
        const submission = normalizeSubmission(submissionInput);
        const rows = upsert(state.submittedWorks, submission, getSubmissionKey);
        const dailyRows = upsert(state.dailyUploads, submission, getSubmissionKey);
        setCollection('submittedWorks', rows);
        setCollection('dailyUploads', dailyRows);
        await upsertBridgeRows(BRIDGE_KEYS.submissions, submission, getSubmissionKey);
        if (submission.taskId || submission.taskKey) {
          await api.updateWorkAssignment(submission.taskId || submission.taskKey, { status: 'Completed', reviewStatus: 'Pending Review', submittedAt: submission.submittedAt, submittedFile: submission.fileName, submittedUri: submission.uri, remarks: submission.remarks });
        }
        await addNotificationToState({
          role: 'manager',
          title: 'Work Submitted',
          message: `${submission.employeeName} submitted ${submission.title}`,
          category: 'PDF Work',
          relatedType: 'submission',
          relatedId: submission.id,
          route: 'MMSubmittedWorkReview',
          icon: 'checkmark-circle-outline',
          read: false,
        });
        return { success: true, submission, upload: submission };
      },

      async submitWork(submissionInput = {}) {
        return api.submitCompletedWork(submissionInput);
      },

      async uploadDailyWorkPdf(submissionInput = {}) {
        return api.submitCompletedWork(submissionInput);
      },

      async addSubmittedWork(submissionInput = {}) {
        return api.submitCompletedWork(submissionInput);
      },

      async updateSubmittedWorkReview(submissionId, updates = {}) {
        const rows = updateRows(state.submittedWorks, item => getSubmissionKey(item) === submissionId || item.id === submissionId, item => normalizeSubmission({ ...item, ...updates }));
        setCollection('submittedWorks', rows);
        setCollection('dailyUploads', updateRows(state.dailyUploads, item => getSubmissionKey(item) === submissionId || item.id === submissionId, item => normalizeSubmission({ ...item, ...updates })));
        await updateBridgeRows(BRIDGE_KEYS.submissions, item => getSubmissionKey(item) === submissionId || item.id === submissionId, item => normalizeSubmission({ ...item, ...updates }));
        return { success: true };
      },

      async createLeaveRequest(leaveInput = {}) {
        const leave = normalizeLeaveRequest(leaveInput);
        const rows = upsert(state.leaveRequests, leave, getLeaveKey);
        setCollection('leaveRequests', rows);
        await upsertBridgeRows(BRIDGE_KEYS.leaves, leave, getLeaveKey);
        await addNotificationToState({
          role: 'Operations Head',
          title: 'Leave Request',
          message: `${leave.employeeName} requested ${leave.leaveType}.`,
          category: 'Leave',
          relatedType: 'leave',
          relatedId: leave.id,
          route: 'OperationsHRMS',
          icon: 'calendar-outline',
          read: false,
        });
        return { success: true, leave };
      },

      async submitLeaveRequest(leaveInput = {}) {
        return api.createLeaveRequest(leaveInput);
      },

      async requestLeave(leaveInput = {}) {
        return api.createLeaveRequest(leaveInput);
      },

      async applyLeave(leaveInput = {}) {
        return api.createLeaveRequest(leaveInput);
      },

      async addLeaveRequest(leaveInput = {}) {
        return api.createLeaveRequest(leaveInput);
      },

      async updateLeaveStatus(leaveId, status, remarks = '') {
        const updates = { status, managerRemarks: remarks, reviewedAt: nowISO() };
        const rows = updateRows(state.leaveRequests, item => getLeaveKey(item) === leaveId || item.id === leaveId, item => normalizeLeaveRequest({ ...item, ...updates }));
        setCollection('leaveRequests', rows);
        await updateBridgeRows(BRIDGE_KEYS.leaves, item => getLeaveKey(item) === leaveId || item.id === leaveId, item => normalizeLeaveRequest({ ...item, ...updates }));
        return { success: true };
      },

      async createIssueRequest(issueInput = {}) {
        const issue = normalizeIssueRequest({ ...issueInput, sendTo: issueInput.sendTo || 'Operations Head', sentTo: issueInput.sentTo || 'Operations Head' });
        const rows = upsert(state.issueRequests, issue, getIssueKey);
        setCollection('issueRequests', rows);
        await upsertBridgeRows(BRIDGE_KEYS.issues, issue, getIssueKey);
        await addNotificationToState({
          role: 'Operations Head',
          title: 'New Issue Reported',
          message: `${issue.employeeName}: ${issue.title}`,
          category: 'Issue',
          relatedType: 'issue',
          relatedId: issue.id,
          route: 'OperationsReportsCenter',
          icon: 'alert-circle-outline',
          read: false,
        });
        return { success: true, issue };
      },

      async raiseIssue(issueInput = {}) {
        return api.createIssueRequest(issueInput);
      },

      async submitIssue(issueInput = {}) {
        return api.createIssueRequest(issueInput);
      },

      async addIssueRequest(issueInput = {}) {
        return api.createIssueRequest(issueInput);
      },

      async updateIssueStatus(issueId, status, response = '') {
        const updates = { status, response, reviewedAt: nowISO() };
        const rows = updateRows(state.issueRequests, item => getIssueKey(item) === issueId || item.id === issueId, item => normalizeIssueRequest({ ...item, ...updates }));
        setCollection('issueRequests', rows);
        await updateBridgeRows(BRIDGE_KEYS.issues, item => getIssueKey(item) === issueId || item.id === issueId, item => normalizeIssueRequest({ ...item, ...updates }));
        return { success: true };
      },

      async replyIssue(issueId, reply = '', status = 'Replied') {
        return api.updateIssueRequest(issueId, { reply, response: reply, status, reviewedAt: nowISO() });
      },

      async deleteIssue(issueId) {
        const rows = state.issueRequests.filter(item => getIssueKey(item) !== issueId && item.id !== issueId && item.issueId !== issueId);
        setCollection('issueRequests', rows);
        await writeManyArrays(BRIDGE_KEYS.issues, rows);
        return { success: true };
      },

      async updateIssueRequest(issueId, updates = {}) {
        const rows = updateRows(state.issueRequests, item => getIssueKey(item) === issueId || item.id === issueId, item => normalizeIssueRequest({ ...item, ...updates }));
        setCollection('issueRequests', rows);
        await updateBridgeRows(BRIDGE_KEYS.issues, item => getIssueKey(item) === issueId || item.id === issueId, item => normalizeIssueRequest({ ...item, ...updates }));
        return { success: true };
      },

      async addNotification(notificationInput = {}) {
        return addNotificationToState(notificationInput);
      },

      getNotifications(roleOrOptions = '', userId = '') {
        const options = roleOrOptions && typeof roleOrOptions === 'object' ? roleOrOptions : null;
        const role = options?.role || roleOrOptions || state.auth?.user?.role || state.auth?.role || '';
        const resolvedUserId = options?.userId || options?.id || userId || notificationUserId(state.auth?.user || {});
        return state.notifications.filter(item => isNotificationForRole(item, role, resolvedUserId));
      },

      async markNotificationRead(notificationId) {
        const result = await notificationsApi.markNotificationRead(notificationId);
        if (!result?.ok) return { success: false, message: result?.message || 'Unable to update notification.' };
        const rows = state.notifications.map(item => (getNotificationKey(item) === notificationId || item.id === notificationId ? { ...item, read: true, readAt: result.data?.readAt } : item));
        setCollection('notifications', rows);
        return { success: true };
      },

      async markAllNotificationsRead() {
        const result = await notificationsApi.markAllNotificationsRead();
        if (!result?.ok) return { success: false, message: result?.message || 'Unable to update notifications.' };
        const rows = state.notifications.map(item => ({ ...item, read: true }));
        setCollection('notifications', rows);
        return { success: true };
      },

      async deleteNotification(notificationId) {
        const result = await notificationsApi.deleteNotification(notificationId);
        if (!result?.ok) return { success: false, message: result?.message || 'Unable to remove notification.' };
        const rows = state.notifications.filter(item => getNotificationKey(item) !== notificationId && item.id !== notificationId);
        setCollection('notifications', rows);
        return { success: true, data: result.data };
      },

      async addReport(reportInput = {}) {
        const report = normalizeReport(reportInput);
        const rows = upsert(state.reports, report, getReportKey);
        setCollection('reports', rows);
        await upsertBridgeRows(reportBridgeKeys(report), report, getReportKey);
        await addNotificationToState({
          role: 'Operations Head',
          title: `${report.department} Report Received`,
          message: `${report.title} received for ${report.dateKey}.`,
          category: 'Report',
          relatedType: 'report',
          relatedId: report.id,
          route: report.system === 'sales' ? 'OperationsSales' : report.system === 'marketing' ? 'OperationsMarketing' : report.system === 'crm' ? 'OperationsCRM' : 'OperationsReportsCenter',
          icon: 'document-text-outline',
          read: false,
        });
        return { success: true, report };
      },

      async sendReportToAdmin(reportInput = {}) {
        return api.addReport({ ...reportInput, sentTo: 'Operations Head' });
      },

      async sendMonthlyReportsToAdmin(reportsInput = []) {
        const reports = toArray(reportsInput).map(report => normalizeReport({ ...report, sentTo: 'Operations Head' }));
        for (const report of reports) {
          await api.addReport(report);
        }
        return { success: true, reports };
      },

      async addAdminReports(reportsInput = []) {
        return api.sendMonthlyReportsToAdmin(reportsInput);
      },

      async getReportsByDate(dateKey = todayKey(), system = '') {
        return state.reports.filter(report => {
          const item = normalizeReport(report);
          return item.dateKey === dateKey && (!system || item.system === system || normalizeSearchText(item.department).includes(normalizeSearchText(system)));
        });
      },

      getReportsBySystem(system = '') {
        return state.reports.filter(report => {
          const item = normalizeReport(report);
          return !system || item.system === normalizeSearchText(system) || normalizeSearchText(item.department).includes(normalizeSearchText(system));
        });
      },

      async addAttendanceRecord(rowInput = {}) {
        const row = normalizeAttendance(rowInput);
        const rows = upsert(state.attendanceRecords, row, getAttendanceKey);
        setCollection('attendanceRecords', rows);
        await upsertBridgeRows(BRIDGE_KEYS.attendance, row, getAttendanceKey);
        return { success: true, attendance: row };
      },

      async addPayrollRecord(rowInput = {}) {
        const row = normalizePayroll(rowInput);
        const rows = upsert(state.payrollRecords, row, getPayrollKey);
        setCollection('payrollRecords', rows);
        await upsertBridgeRows(BRIDGE_KEYS.payroll, row, getPayrollKey);
        return { success: true, payroll: row };
      },

      async addFinanceReport(reportInput = {}) {
        const report = normalizeReport({ ...reportInput, system: 'finance', department: 'Finance' });
        const rows = upsert(state.financeReports, report, getReportKey);
        setCollection('financeReports', rows);
        await upsertBridgeRows(BRIDGE_KEYS.financeReports, report, getReportKey);
        return api.addReport(report);
      },

      async createSupportTicket(ticketInput = {}) {
        const ticket = normalizeSupportTicket(ticketInput);
        const rows = upsert(state.supportTickets, ticket, getSupportKey);
        setCollection('supportTickets', rows);
        await upsertBridgeRows(BRIDGE_KEYS.supportTickets, ticket, getSupportKey);
        await addNotificationToState({
          role: 'Operations Head',
          title: 'Support Ticket',
          message: `${ticket.customerName}: ${ticket.subject}`,
          category: 'Support',
          relatedType: 'support',
          relatedId: ticket.id,
          route: 'OperationsReportsCenter',
          icon: 'headset-outline',
          read: false,
        });
        const issue = normalizeIssueRequest({
          id: ticket.id,
          issueId: ticket.id,
          senderId: ticket.customerId,
          senderName: ticket.customerName,
          senderRole: 'Customer',
          department: 'Customer',
          title: ticket.subject,
          message: ticket.description,
          priority: ticket.priority,
          status: ticket.status || 'Open',
          createdAt: ticket.createdAt,
          reply: ticket.reply || '',
          source: 'customer_message',
        });
        setCollection('issueRequests', upsert(state.issueRequests, issue, getIssueKey));
        await upsertBridgeRows(BRIDGE_KEYS.issues, issue, getIssueKey);
        return { success: true, ticket, issue };
      },

      async addSupportTicket(ticketInput = {}) {
        return api.createSupportTicket(ticketInput);
      },

      async sendMessageToAdmin(ticketInput = {}) {
        return api.createSupportTicket(ticketInput);
      },

      async requestBookingDocuments(bookingId, notes = '') {
        const booking = state.bookings.find(item => getBookingKey(item) === bookingId || item.id === bookingId || item.bookingId === bookingId) || {};
        const result = await realEstateApi.requestDocumentAccess({
          bookingId,
          notes: notes || 'Customer requested booking documents.',
          accessType: 'View Only',
        });

        if (!result.ok) throw new Error(result.message || 'Unable to request documents.');

        const request = result.data || {};
        setCollection('documentRequests', upsert(state.documentRequests || [], request, item => cleanText(item.requestId || item.id, makeId('DOCREQ'))));

        await addNotificationToState({
          role: 'Operations Head',
          title: 'Customer Requested Documents',
          message: `${booking.customerName || booking.name || 'Customer'} requested booking documents for ${booking.ventureName || 'selected venture'}.`,
          category: 'Document',
          relatedType: 'document_request',
          relatedId: request.requestId || request.id || bookingId,
          route: 'OperationsApprovals',
          icon: 'documents-outline',
          read: false,
        });
        return result;
      },

      // Directly add a document request to local state (used for download permission requests)
      addDocumentRequest(requestData = {}) {
        const request = {
          ...requestData,
          id: requestData.id || requestData.requestId || makeId('DOCREQ'),
          requestId: requestData.requestId || requestData.id || makeId('DOCREQ'),
          createdAt: requestData.createdAt || nowISO(),
          updatedAt: nowISO(),
        };
        const rows = upsert(
          state.documentRequests || [],
          request,
          item => cleanText(item.requestId || item.id, makeId('DOCREQ'))
        );
        setCollection('documentRequests', rows);
        return { success: true, request };
      },

      // Request download permission for a specific document
      async requestBookingDocumentDownload(bookingId, downloadRequest = {}) {
        const booking = state.bookings.find(item => getBookingKey(item) === bookingId || item.id === bookingId || item.bookingId === bookingId) || {};
        const result = await realEstateApi.requestDocumentAccess({
          ...downloadRequest,
          bookingId,
          documentId: downloadRequest.documentId || downloadRequest.id,
          requestType: 'DOWNLOAD',
          accessType: 'Download Allowed',
          notes: downloadRequest.notes || `Customer requested download permission for ${downloadRequest.documentTitle || downloadRequest.title || 'a booking document'}.`,
        });
        if (!result?.ok) throw new Error(result?.message || 'Unable to save download request in the backend.');
        const request = result.data || {};
        const rows = upsert(
          state.documentRequests || [],
          request,
          item => cleanText(item.requestId || item.id, makeId('DOWNREQ'))
        );
        setCollection('documentRequests', rows);
        await addNotificationToState({
          role: 'Operations Head',
          title: 'Download Permission Request',
          message: `${booking.customerName || downloadRequest.customerName || 'Customer'} requests download permission for "${downloadRequest.documentTitle || downloadRequest.title || 'document'}" (Booking: ${bookingId}).`,
          category: 'Document',
          relatedType: 'download_request',
          relatedId: request.requestId || request.id,
          route: 'OperationsApprovals',
          icon: 'cloud-download-outline',
          read: false,
        });
        return { success: true, request };
      },

      async addBookingDocument(bookingId, document = {}) {
        const payload = await prepareBookingDocumentPayload(document);
        const uploadResult = await realEstateApi.addBookingDocument(bookingId, payload);
        if (!uploadResult.ok) throw new Error(uploadResult.message || 'Unable to upload booking document.');

        const remoteDoc = normalizeBackendDocument(uploadResult.data || {});
        const docId = remoteDoc.id || remoteDoc.documentId || document.id || document.documentId || makeId('DOC');
        const doc = normalizeBackendDocument({
          ...document,
          ...remoteDoc,
          id: docId,
          documentId: remoteDoc.documentId || remoteDoc.id || document.documentId || document.id || docId,
          bookingId: cleanText(bookingId || remoteDoc.bookingId || document.bookingId, ''),
          customerId: cleanText(remoteDoc.customerId || document.customerId || document.userId, ''),
          title: cleanText(remoteDoc.title || document.title || document.name, 'Booking Document'),
          name: cleanText(remoteDoc.name || document.name || document.title, 'Booking Document'),
          uri: cleanText(remoteDoc.uri || remoteDoc.url || remoteDoc.fileUrl || remoteDoc.documentUrl || document.uri || document.url || document.file || document.fileUri || document.documentUrl, ''),
          permission: cleanText(remoteDoc.permission || document.permission || document.access || document.downloadPermission, 'View Only'),
          canDownload: remoteDoc.canDownload === true || document.canDownload === true || normalizeSearchText(remoteDoc.permission || document.permission || document.access).includes('download'),
          uploadedBy: cleanText(remoteDoc.uploadedBy || document.uploadedBy, 'Operations Head'),
          createdAt: remoteDoc.createdAt || document.createdAt || document.uploadedAt || nowISO(),
          uploadedAt: remoteDoc.uploadedAt || document.uploadedAt || document.createdAt || nowISO(),
          updatedAt: remoteDoc.updatedAt || nowISO(),
        });
        const rows = upsert(state.documents, doc, item => cleanText(item.id || item.documentId, makeId('DOC')));
        setCollection('documents', rows);
        await upsertBridgeRows(BRIDGE_KEYS.documents, doc, item => cleanText(item.id || item.documentId, makeId('DOC')));
        return { success: true, document: doc };
      },

      async uploadBookingDocument(bookingId, document = {}) {
        return api.addBookingDocument(bookingId, document);
      },

      async updateBookingDocumentPermission(documentId, permission = 'View Only', updates = {}) {
        const remote = await realEstateApi.updateBookingDocumentPermission(documentId, { permission, ...updates });
        if (!remote?.ok || !remote.data) {
          throw new Error(remote?.message || 'Unable to update document permission in the backend.');
        }
        const remoteDoc = normalizeBackendDocument(remote.data);
        const rows = updateRows(state.documents, item => cleanText(item.id || item.documentId) === documentId, item => ({
          ...item,
          ...remoteDoc,
          ...updates,
          permission: remoteDoc.permission || permission,
          canDownload: remoteDoc.canDownload === true || normalizeSearchText(remoteDoc.permission || permission).includes('download'),
          updatedAt: remoteDoc.updatedAt || nowISO(),
        }));
        setCollection('documents', rows);
        await updateBridgeRows(BRIDGE_KEYS.documents, item => cleanText(item.id || item.documentId) === documentId, item => ({
          ...item,
          ...remoteDoc,
          ...updates,
          permission: remoteDoc.permission || permission,
          canDownload: remoteDoc.canDownload === true || normalizeSearchText(remoteDoc.permission || permission).includes('download'),
          updatedAt: remoteDoc.updatedAt || nowISO(),
        }));
        return { success: true, document: rows.find(item => item.id === documentId || item.documentId === documentId) };
      },

      async deleteBookingDocument(documentId) {
        const remote = await realEstateApi.deleteBookingDocument(documentId);
        if (!remote?.ok) throw new Error(remote?.message || 'Unable to delete booking document from the backend.');
        const rows = state.documents.filter(item => item.id !== documentId && item.documentId !== documentId);
        setCollection('documents', rows);
        await writeManyArrays(BRIDGE_KEYS.documents, rows);
        return { success: true };
      },

      getDocumentsByBooking(bookingId) {
        return state.documents.filter(item => item.bookingId === bookingId);
      },

      async saveDocument(documentOrId = {}, customerId = '') {
        const document = typeof documentOrId === 'string'
          ? (state.documents.find(item => item.id === documentOrId || item.documentId === documentOrId) || { id: documentOrId, documentId: documentOrId })
          : documentOrId;
        const documentId = cleanText(document.documentId || document.id, '');
        if (!documentId) throw new Error('Document ID is missing.');
        const remote = await realEstateApi.saveBookingDocument(documentId);
        if (!remote?.ok) throw new Error(remote?.message || 'Unable to save document in the backend.');
        const doc = normalizeBackendDocument({
          ...document,
          ...(remote.data || {}),
          customerId: cleanText(customerId || remote.data?.customerId || document.customerId, state.auth?.user?.id || ''),
          savedAt: remote.data?.savedAt || nowISO(),
        });
        const rows = upsert(state.savedDocuments, doc, item => cleanText(item.documentId || item.id, makeId('SAVED_DOC')));
        setCollection('savedDocuments', rows);
        return { success: true, document: doc };
      },

      async unsaveDocument(documentId, customerId = '') {
        const remote = await realEstateApi.unsaveBookingDocument(documentId);
        if (!remote?.ok) throw new Error(remote?.message || 'Unable to remove saved document from the backend.');
        const rows = state.savedDocuments.filter(item => {
          const sameDoc = item.id === documentId || item.documentId === documentId;
          const sameCustomer = !customerId || cleanText(item.customerId, '') === cleanText(customerId, '');
          return !(sameDoc && sameCustomer);
        });
        setCollection('savedDocuments', rows);
        return { success: true };
      },

      getSavedDocumentsByCustomer(customerId = '') {
        return state.savedDocuments.filter(item =>
          !customerId || cleanText(item.customerId, '') === cleanText(customerId, '')
        );
      },

      addWishlist(item = {}) {
        const row = { ...item, id: item.id || item.unitId || makeId('WISH'), customerId: item.customerId || state.auth?.user?.id || '', createdAt: item.createdAt || nowISO() };
        const rows = upsert(state.wishlist, row, item => cleanText(item.id || item.unitId, makeId('WISH')));
        setCollection('wishlist', rows);
        upsertBridgeRows(BRIDGE_KEYS.wishlist, row, item => cleanText(item.id || item.unitId, makeId('WISH'))).catch(() => {});
        return { success: true, item: row };
      },

      removeWishlist(id) {
        const rows = state.wishlist.filter(item => item.id !== id && item.unitId !== id);
        setCollection('wishlist', rows);
        writeManyArrays(BRIDGE_KEYS.wishlist, rows).catch(() => {});
        return { success: true };
      },

      async toggleWishlist(item = {}) {
        const remote = await realEstateApi.toggleWishlist(item);
        if (!remote?.ok) throw new Error(remote?.message || 'Unable to update wishlist in the backend.');
        const response = remote.data || {};
        const id = item.unitId || item.id || response.unitId || response.id;
        if (response.removed === true) {
          const rows = state.wishlist.filter(row => row.id !== id && row.unitId !== id && row.wishlistId !== response.wishlistId);
          setCollection('wishlist', rows);
          return { success: true, removed: true };
        }
        const row = { ...item, ...response, id: response.id || response.wishlistId || id };
        const rows = upsert(state.wishlist, row, entry => cleanText(entry.wishlistId || entry.id || entry.unitId, makeId('WISH')));
        setCollection('wishlist', rows);
        return { success: true, item: row, removed: false };
      },

      getWishlistByCustomer(customerId = '') {
        return state.wishlist.filter(item => !customerId || item.customerId === customerId);
      },

      clearAllLocalData() {
        dispatch({ type: 'RESET_APP' });
        AsyncStorage.removeItem(APP_STATE_KEY).catch(() => {});
      },
    };

    return api;
  }, [state]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used inside AppProvider');
  return context;
}

export default AppContext;
