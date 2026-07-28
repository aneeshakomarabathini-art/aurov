import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

/**
 * authApi.js
 * -------------------------------------------------
 * Centralised auth API layer for Aurov Reality.
 * Change BASE_URL to match your backend host:
 *   - Android emulator  → http://10.0.2.2:8083
 *   - iOS simulator     → http://localhost:8083
 *   - Real device (USB) → http://<your-PC-IP>:8083
 * -------------------------------------------------
 */

// ── Set this to match how you're running the app ──────────────────────────────
// Android Emulator  → http://10.0.2.2:8083
// iOS Simulator     → http://localhost:8083
// Real Device (WiFi)→ http://<YOUR-PC-LAN-IP>:8083  e.g. http://192.168.1.5:8083
// ─────────────────────────────────────────────────────────────────────────────
const webHost = typeof window !== 'undefined' && window.location?.hostname
  ? window.location.hostname
  : 'localhost';
const DEFAULT_BASE_URL = Platform.select({
  android: 'http://13.202.19.200:8083',
  ios: 'http://localhost:8083',
  web: `http://${webHost}:8083`,
  default: 'http://localhost:8083',
});
export const BASE_URL = (process.env.EXPO_PUBLIC_API_BASE_URL || DEFAULT_BASE_URL).replace(/\/$/, '');

const STORAGE_AUTH_TOKEN = 'AUTH_TOKEN';

async function getStoredAuthToken() {
  try {
    return await AsyncStorage.getItem(STORAGE_AUTH_TOKEN);
  } catch (e) {
    return null;
  }
}

/** Generic fetch wrapper that always returns { ok, data, message, error } */
async function apiFetch(path, options) {
  var opts = options || {};
  try {
    var url = BASE_URL + path;
    var extraHeaders = Object.assign({}, opts.headers || {});
    if (opts.authToken) extraHeaders.Authorization = 'Bearer ' + opts.authToken;
    var response = await fetch(url, {
      headers: Object.assign({ 'Content-Type': 'application/json' }, extraHeaders),
      method: opts.method || 'GET',
      body: opts.body,
    });

    var json = null;
    try {
      json = await response.json();
    } catch (e) {
      // no JSON body — ignore
    }

    if (response.ok) {
      var data = (json && json.data !== undefined) ? json.data : json;
      var okMsg = (json && json.message) ? json.message : 'Success';
      return { ok: true, data: data, message: okMsg };
    }

    // Server returned an error (4xx / 5xx)
    var errMsg;
    if (json && json.message) {
      errMsg = json.message;
    } else if (json && json.error) {
      errMsg = json.error;
    } else if (json && Array.isArray(json.errors) && json.errors.length > 0) {
      errMsg = json.errors.join(', ');
    } else {
      errMsg = 'Request failed (' + response.status + ')';
    }

    return { ok: false, data: null, message: errMsg, error: errMsg };
  } catch (networkError) {
    var errMessage = (networkError && networkError.message) ? networkError.message : '';
    var isNetworkDown =
      errMessage.indexOf('Network request failed') !== -1 ||
      errMessage.indexOf('fetch') !== -1;
    var msg = isNetworkDown
      ? 'Cannot reach server. Please make sure the backend is running and the device is on the same network.'
      : errMessage || 'Network error';
    return { ok: false, data: null, message: msg, error: msg };
  }
}

// ─── Customer Auth ────────────────────────────────────────────────────────────

/**
 * Register a new customer.
 * @param {{ name, mobileNumber, email, password, confirmPassword }} payload
 */
export function registerCustomer(payload) {
  return apiFetch('/api/auth/customer/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/**
 * Verify customer email OTP.
 * @param {{ email, otp }} payload
 */
export function verifyCustomerEmail(payload) {
  return apiFetch('/api/auth/customer/verify-email', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/**
 * Resend OTP to customer email.
 * @param {{ email }} payload
 */
export function resendCustomerOtp(payload) {
  return apiFetch('/api/auth/customer/resend-otp', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// ─── Shared Auth ─────────────────────────────────────────────────────────────

/**
 * Login (all roles — customer, employee, operation head).
 * @param {{ email, password }} payload
 * Returns: { token, tokenType, user: { id, name, email, role, status, ... } }
 */
export function loginUser(payload) {
  return apiFetch('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/**
 * Send forgot-password OTP to email.
 * @param {{ email }} payload
 */
export function sendForgotPasswordOtp(payload) {
  return apiFetch('/api/auth/forgot-password/send-otp', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/**
 * Reset password using OTP.
 * @param {{ email, otp, newPassword, confirmPassword }} payload
 */
export function resetPassword(payload) {
  return apiFetch('/api/auth/forgot-password/reset', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/**
 * Change password (requires current password — used when already logged in).
 * @param {{ email, currentPassword, newPassword, confirmPassword }} payload
 */
export async function changePassword(payload, authToken = '') {
  const token = authToken || await getStoredAuthToken();
  if (!token) {
    return {
      ok: false,
      data: null,
      message: 'Login token missing. Please login again.',
      error: 'Login token missing. Please login again.',
    };
  }

  return apiFetch('/api/auth/change-password', {
    authToken: token,
    method: 'POST',
    body: JSON.stringify(payload || {}),
  });
}


// ─── Employee Creation APIs ────────────────────────────────────────────────

/**
 * Create a new employee from Operations Head / Manager portals.
 * Backend generates a temporary password and sends login credentials to email.
 * @param {{ name, mobileNumber, email, role }} payload
 */
export async function createOperationHeadEmployee(payload) {
  const token = await getStoredAuthToken();
  if (!token) {
    return {
      ok: false,
      data: null,
      message: 'Login token missing. Please login again.',
      error: 'Login token missing. Please login again.',
    };
  }

  return apiFetch('/api/operation-head/employees', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token },
    body: JSON.stringify(payload),
  });
}

/** Fetch employees created by Operations Head. */
export async function listOperationHeadEmployees() {
  const token = await getStoredAuthToken();
  if (!token) {
    return {
      ok: false,
      data: null,
      message: 'Login token missing. Please login again.',
      error: 'Login token missing. Please login again.',
    };
  }

  return apiFetch('/api/operation-head/employees', {
    method: 'GET',
    headers: { Authorization: 'Bearer ' + token },
  });
}
/** Update an existing employee record. HR uses this for edit/deactivate only. */
export async function updateOperationHeadEmployee(employeeId, payload) {
  const token = await getStoredAuthToken();
  if (!token) {
    return {
      ok: false,
      data: null,
      message: 'Login token missing. Please login again.',
      error: 'Login token missing. Please login again.',
    };
  }

  return apiFetch('/api/operation-head/employees/' + encodeURIComponent(String(employeeId || '')), {
    method: 'PATCH',
    headers: { Authorization: 'Bearer ' + token },
    body: JSON.stringify(payload || {}),
  });
}

