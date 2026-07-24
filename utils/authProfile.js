import AsyncStorage from '@react-native-async-storage/async-storage';

export const AUTH_TOKEN_KEY = 'AUTH_TOKEN';
export const AUTH_USER_KEY = 'AUTH_USER';

export const AUTH_PROFILE_KEYS = [
  'AUTH_USER',
  'CURRENT_USER',
  'LOGGED_IN_USER',
  'LOGGED_IN_EMPLOYEE',
  'AUTH_EMPLOYEE',
  'EMPLOYEE_PROFILE',
  'STAFF_USER',
  'STAFF_AUTH',
  'EMPLOYEE_AUTH',
  'CURRENT_CUSTOMER',
  'AUTH_CUSTOMER',
  'CUSTOMER_PROFILE',
];

export const EMPLOYEE_PROFILE_KEYS = [
  'LOGGED_IN_EMPLOYEE',
  'AUTH_EMPLOYEE',
  'EMPLOYEE_PROFILE',
  'STAFF_USER',
  'STAFF_AUTH',
  'EMPLOYEE_AUTH',
  'CURRENT_USER',
  'AUTH_USER',
];

export const CUSTOMER_PROFILE_KEYS = [
  'CURRENT_CUSTOMER',
  'AUTH_CUSTOMER',
  'CUSTOMER_PROFILE',
  'CURRENT_USER',
  'AUTH_USER',
];

export const LOGOUT_KEYS = [
  'AUTH_TOKEN',
  'AUTH_USER',
  'CURRENT_USER',
  'LOGGED_IN_USER',
  'LOGGED_IN_EMPLOYEE',
  'AUTH_EMPLOYEE',
  'EMPLOYEE_PROFILE',
  'STAFF_USER',
  'STAFF_AUTH',
  'EMPLOYEE_AUTH',
  'CURRENT_CUSTOMER',
  'AUTH_CUSTOMER',
  'CUSTOMER_PROFILE',
  'CURRENT_ROLE',
  'LOGIN_ROLE',
];

const ROLE_LABELS = {
  CUSTOMER: 'Customer',
  OPERATION_HEAD: 'Operations Head',
  OPERATIONS_HEAD: 'Operations Head',
  ADMIN: 'Admin',
  SALES_EXECUTIVE: 'Sales Executive',
  SALES_MANAGER: 'Sales Manager',
  TELE_CALLER: 'Tele Caller',
  TELECALLER: 'Tele Caller',
  TELE_CALLER_EXECUTIVE: 'Tele Caller',
  TELE_CALLER_MANAGER: 'Tele Caller Manager',
  CRM_EXECUTIVE: 'Tele Caller',
  CRM_MANAGER: 'Tele Caller Manager',
  MARKETING_EXECUTIVE: 'Marketing Executive',
  MARKETING_MANAGER: 'Marketing Manager',
  HR_ADMINISTRATION: 'HR & Administration',
  HR_ADMIN: 'HR & Administration',
  ACCOUNTS_FINANCE: 'Accounts & Finance',
  ACCOUNT_FINANCE: 'Accounts & Finance',
  ACCOUNTING_FINANCE: 'Accounts & Finance',
  MANAGING_DIRECTOR: 'Managing Director',
};

export const DEFAULT_PROFILE_AVATAR = '';

export function cleanText(value, fallback = '') {
  const text = String(value ?? '').trim();
  return text || fallback;
}

export function normalizeRole(role) {
  return cleanText(role)
    .toUpperCase()
    .replace(/&/g, ' AND ')
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
}

export function getRoleLabel(role, fallback = 'Employee') {
  const normalized = normalizeRole(role);
  if (!normalized) return fallback;
  return ROLE_LABELS[normalized] || normalized.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
}

function safeParse(raw) {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed) return null;
    return parsed.user || parsed.employee || parsed.profile || parsed.customer || parsed;
  } catch (error) {
    return null;
  }
}

export async function readStoredAuthProfile(keys = AUTH_PROFILE_KEYS) {
  try {
    const rows = await AsyncStorage.multiGet(keys);
    for (const [, raw] of rows) {
      const parsed = safeParse(raw);
      if (parsed && Object.keys(parsed).length > 0) return normalizeProfile(parsed);
    }
  } catch (error) {
    // ignore storage read errors
  }
  return null;
}

export async function saveStoredAuthProfile(profile = {}, keys) {
  const normalized = normalizeProfile(profile);
  const role = normalizeRole(normalized.role);
  const targetKeys = keys || (role === 'CUSTOMER' ? CUSTOMER_PROFILE_KEYS : EMPLOYEE_PROFILE_KEYS);
  const rows = targetKeys.map(key => [key, JSON.stringify(normalized)]);
  await AsyncStorage.multiSet(rows);
  if (role) {
    await AsyncStorage.multiSet([
      ['CURRENT_ROLE', role.toLowerCase()],
      ['LOGIN_ROLE', role.toLowerCase()],
    ]);
  }
  return normalized;
}

export async function clearStoredAuthProfile() {
  try {
    await AsyncStorage.multiRemove(LOGOUT_KEYS);
  } catch (error) {
    // ignore logout storage errors
  }
}

export function normalizeProfile(profile = {}, defaults = {}) {
  const source = profile || {};
  const fullName = cleanText(
    source.name || source.fullName || source.employeeName || source.executiveName || source.customerName || defaults.name,
    ''
  );
  const phone = cleanText(
    source.phone || source.mobile || source.mobileNumber || source.contact || source.contactNumber || defaults.phone,
    ''
  );
  const email = cleanText(source.email || source.employeeEmail || source.customerEmail || defaults.email, '');
  const role = cleanText(source.role || source.designation || defaults.role, '');
  const employeeId = cleanText(
    source.employeeId || source.executiveId || source.staffId || source.loginId || source.employeeCode || source.id || defaults.employeeId,
    ''
  );
  const customerId = cleanText(source.customerId || source.userId || source.id || defaults.customerId, '');
  const avatar = source.avatar || source.photo || source.image || source.profileImage || defaults.avatar || DEFAULT_PROFILE_AVATAR;

  return {
    ...defaults,
    ...source,
    id: cleanText(source.id || defaults.id || employeeId || customerId, ''),
    name: fullName,
    fullName,
    employeeName: fullName,
    phone,
    mobile: phone,
    mobileNumber: phone,
    email,
    role,
    roleLabel: source.roleLabel || getRoleLabel(role, defaults.roleLabel || 'Employee'),
    designation: cleanText(source.designation || defaults.designation || getRoleLabel(role, ''), ''),
    department: cleanText(source.department || defaults.department || departmentFromRole(role), ''),
    employeeId,
    customerId,
    avatar,
    profileImage: avatar,
    status: cleanText(source.status || defaults.status, 'Active'),
  };
}

export function departmentFromRole(role) {
  const label = getRoleLabel(role, '');
  const lower = label.toLowerCase();
  if (lower.includes('sales')) return 'Sales';
  if (lower.includes('tele')) return 'Tele Calling';
  if (lower.includes('crm')) return 'Tele Calling';
  if (lower.includes('marketing')) return 'Marketing';
  if (lower.includes('hr')) return 'HR & Administration';
  if (lower.includes('account') || lower.includes('finance')) return 'Accounts & Finance';
  if (lower.includes('department')) return 'Management';
  if (lower.includes('operation')) return 'Operations';
  if (lower.includes('director')) return 'Management';
  if (lower.includes('customer')) return 'Customer';
  return '';
}

export function displayValue(value, fallback = 'Not added') {
  return cleanText(value, fallback);
}

export function getInitials(nameOrProfile, fallback = 'U') {
  const name = typeof nameOrProfile === 'string' ? nameOrProfile : getDisplayName(nameOrProfile, fallback);
  const parts = cleanText(name, fallback).split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fallback.slice(0, 2).toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function getDisplayName(profile = {}, fallback = 'User') {
  return cleanText(profile?.name || profile?.fullName || profile?.employeeName || profile?.customerName, fallback);
}

export function getDisplayPhone(profile = {}, fallback = 'Not added') {
  return cleanText(profile?.phone || profile?.mobile || profile?.mobileNumber || profile?.contact || profile?.contactNumber, fallback);
}

export function getDisplayEmail(profile = {}, fallback = 'Not added') {
  return cleanText(profile?.email || profile?.employeeEmail || profile?.customerEmail, fallback);
}

export function getDisplayEmployeeId(profile = {}, fallback = 'Not added') {
  return cleanText(profile?.employeeId || profile?.staffId || profile?.executiveId || profile?.loginId || profile?.id, fallback);
}

export function getDisplayCustomerId(profile = {}, fallback = 'Not added') {
  const id = cleanText(profile?.customerId || profile?.userId || profile?.id, '');
  if (!id) return fallback;
  return String(id).startsWith('CUS-') ? String(id) : `CUS-${id}`;
}

export function getStatusLabel(profile = {}, fallback = 'Active') {
  if (profile?.active === false) return 'Inactive';
  const status = cleanText(profile?.status, fallback);
  return status.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
}
