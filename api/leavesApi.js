import AsyncStorage from '@react-native-async-storage/async-storage';
import { BASE_URL } from './authApi';

const STORAGE_AUTH_TOKEN = 'AUTH_TOKEN';

async function getStoredAuthToken() {
  try {
    return await AsyncStorage.getItem(STORAGE_AUTH_TOKEN);
  } catch (e) {
    return null;
  }
}

async function leaveFetch(path, options) {
  const token = await getStoredAuthToken();
  if (!token) {
    return {
      ok: false,
      data: null,
      message: 'Login token missing. Please login again.',
      error: 'Login token missing. Please login again.',
    };
  }

  const opts = options || {};

  try {
    const response = await fetch(BASE_URL + path, {
      method: opts.method || 'GET',
      headers: Object.assign(
        {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + token,
        },
        opts.headers || {}
      ),
      body: opts.body,
    });

    let json = null;
    try {
      json = await response.json();
    } catch (e) {
      // ignore empty body
    }

    if (response.ok) {
      return {
        ok: true,
        data: json && json.data !== undefined ? json.data : json,
        message: json && json.message ? json.message : 'Success',
      };
    }

    const msg =
      (json && (json.message || json.error)) ||
      (json && Array.isArray(json.errors) && json.errors.join(', ')) ||
      'Request failed (' + response.status + ')';

    return { ok: false, data: null, message: msg, error: msg };
  } catch (error) {
    const msg =
      error && error.message
        ? error.message
        : 'Cannot reach server. Please make sure backend is running.';
    return { ok: false, data: null, message: msg, error: msg };
  }
}

export function applyLeaveRequest(payload) {
  const body = payload || {};
  return leaveFetch('/api/leaves/apply', {
    method: 'POST',
    body: JSON.stringify({
      ...body,
      leaveType: body.leaveType || body.type || 'Casual Leave',
      type: body.type || body.leaveType || 'Casual Leave',
      fromDate: body.fromDate || body.startDate,
      startDate: body.startDate || body.fromDate,
      toDate: body.toDate || body.endDate,
      endDate: body.endDate || body.toDate,
      reason: body.reason || body.message || '',
      message: body.message || body.reason || '',
    }),
  });
}

export function listMyLeaves() {
  return leaveFetch('/api/leaves/my');
}

export function listManagerLeaves() {
  return leaveFetch('/api/leaves/manager');
}

export function listOperationHeadLeaves() {
  return leaveFetch('/api/leaves/operation-head');
}

// Alias used by Admin/Operations approval section.
export function listAdminLeaveApprovals() {
  return leaveFetch('/api/leaves/admin');
}

export function listHrLeaves() {
  return leaveFetch('/api/leaves/hr');
}

export function updateLeaveStatus(leaveId, payload) {
  const body = payload || {};
  return leaveFetch('/api/leaves/' + encodeURIComponent(leaveId) + '/status', {
    method: 'PATCH',
    body: JSON.stringify({
      ...body,
      status: body.status,
      note: body.note || body.reply || body.managerNote || '',
      reply: body.reply || body.note || body.managerNote || '',
      managerNote: body.managerNote || body.note || body.reply || '',
    }),
  });
}
