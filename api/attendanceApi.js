import AsyncStorage from '../utils/appStorage';
import { BASE_URL } from './authApi';

const STORAGE_AUTH_TOKEN = 'AUTH_TOKEN';

async function getToken() {
  try {
    return await AsyncStorage.getItem(STORAGE_AUTH_TOKEN);
  } catch (error) {
    return null;
  }
}

async function apiFetch(path, options = {}) {
  try {
    const token = await getToken();
    if (!token) {
      return { ok: false, data: null, message: 'Login token missing. Please login again.', error: 'Login token missing. Please login again.' };
    }

    const response = await fetch(BASE_URL + path, {
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + token,
        ...(options.headers || {}),
      },
      body: options.body,
    });

    let json = null;
    try { json = await response.json(); } catch (error) {}

    if (response.ok) {
      return { ok: true, data: json?.data !== undefined ? json.data : json, message: json?.message || 'Success' };
    }
    const msg = json?.message || json?.error || `Request failed (${response.status})`;
    return { ok: false, data: null, message: msg, error: msg };
  } catch (error) {
    const msg = error?.message || 'Network error';
    return { ok: false, data: null, message: msg, error: msg };
  }
}

export function listAttendance(dateKey) {
  const qs = dateKey ? '?date=' + encodeURIComponent(dateKey) : '';
  return apiFetch('/api/hr/attendance' + qs);
}

export function listTodayAttendance() {
  return apiFetch('/api/hr/attendance/today');
}


export function listMonthlyAttendance(year, month) {
  const qs = `?year=${encodeURIComponent(year)}&month=${encodeURIComponent(month)}`;
  return apiFetch('/api/hr/attendance/monthly' + qs);
}

export function listDailyAttendanceHistory(dateKey) {
  const qs = '?date=' + encodeURIComponent(dateKey);
  return apiFetch('/api/hr/attendance/history/day' + qs);
}

export function listMyAttendance() {
  return apiFetch('/api/hr/attendance/my');
}

export function selfCheckIn() {
  return apiFetch('/api/hr/attendance/check-in', { method: 'POST' });
}

export function selfCheckOut() {
  return apiFetch('/api/hr/attendance/check-out', { method: 'POST' });
}

export function markManualAttendance(payload) {
  return apiFetch('/api/hr/attendance/manual', { method: 'PATCH', body: JSON.stringify(payload || {}) });
}
