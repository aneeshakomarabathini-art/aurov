import AsyncStorage from '@react-native-async-storage/async-storage';
import { getMyProfile, updateMyProfile } from '../api/profileApi';
import {
  CUSTOMER_PROFILE_KEYS,
  EMPLOYEE_PROFILE_KEYS,
  normalizeProfile,
  normalizeRole,
  saveStoredAuthProfile,
} from './authProfile';

function profileKeysForRole(role = '') {
  return normalizeRole(role) === 'CUSTOMER' ? CUSTOMER_PROFILE_KEYS : EMPLOYEE_PROFILE_KEYS;
}

function profileKeyForRole(role = '') {
  const normalizedRole = normalizeRole(role);
  if (normalizedRole === 'CUSTOMER') return 'customer';
  if (normalizedRole === 'MARKETING_MANAGER') return 'marketingManager';
  if (['OPERATION_HEAD', 'OPERATIONS_HEAD', 'MANAGING_DIRECTOR', 'ADMIN'].includes(normalizedRole)) return 'operationsHead';
  return 'employee';
}

function extractProfile(data) {
  if (!data) return null;
  return data.user || data.profile || data.employee || data.customer || data;
}

const PROFILE_COMPARE_FIELDS = [
  'id', 'employeeId', 'customerId', 'name', 'fullName', 'email', 'phone', 'mobile',
  'role', 'department', 'designation', 'branch', 'location', 'avatar', 'profileImage',
  'alternatePhone', 'dateOfBirth', 'gender', 'occupation', 'address', 'city', 'state',
  'pincode', 'idProof', 'emergencyContact', 'status', 'active',
];

function profileSignature(profile = {}) {
  const normalized = normalizeProfile(profile || {});
  return JSON.stringify(PROFILE_COMPARE_FIELDS.reduce((result, field) => {
    result[field] = normalized[field] ?? '';
    return result;
  }, {}));
}

async function persistProfile(profile, app, token) {
  const normalized = normalizeProfile(profile || {});
  if (token) await AsyncStorage.setItem('AUTH_TOKEN', String(token));
  await saveStoredAuthProfile(normalized, profileKeysForRole(normalized.role));

  const currentAuthUser = app?.auth?.user || app?.currentUser || {};
  if (app?.setAuth && profileSignature(currentAuthUser) !== profileSignature(normalized)) {
    app.setAuth(normalized, normalized.role);
  }

  const profileKey = profileKeyForRole(normalized.role);
  const currentRoleProfile = app?.profiles?.[profileKey] || {};
  if (app?.setProfile && profileSignature(currentRoleProfile) !== profileSignature(normalized)) {
    app.setProfile(profileKey, normalized);
  }

  return normalized;
}

export async function fetchBackendProfile(app) {
  const result = await getMyProfile();
  if (!result?.ok || !result.data) {
    return { ok: false, data: null, message: result?.message || 'Unable to load profile.' };
  }
  const normalized = await persistProfile(extractProfile(result.data), app);
  return { ok: true, data: normalized, message: result.message || 'Profile loaded.' };
}

export async function saveBackendProfile(payload, app) {
  const result = await updateMyProfile(payload || {});
  if (!result?.ok || !result.data) {
    return { ok: false, data: null, message: result?.message || 'Unable to save profile.' };
  }
  const token = result.data?.token || result.token;
  const normalized = await persistProfile(extractProfile(result.data), app, token);
  return { ok: true, data: normalized, message: result.message || 'Profile saved.' };
}
