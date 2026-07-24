import AsyncStorage from '@react-native-async-storage/async-storage';
import { BASE_URL } from './authApi';

async function request(path, options = {}) {
  const token = await AsyncStorage.getItem('AUTH_TOKEN');
  if (!token) return { ok: false, data: null, message: 'Login token missing. Please login again.' };
  try {
    const response = await fetch(BASE_URL + path, {
      method: options.method || 'GET',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: options.body,
    });
    const json = await response.json().catch(() => null);
    if (!response.ok) return { ok: false, data: null, message: json?.message || `Request failed (${response.status})` };
    return { ok: true, data: json?.data !== undefined ? json.data : json, message: json?.message || 'Success' };
  } catch (error) {
    return { ok: false, data: null, message: error?.message || 'Network error' };
  }
}

export const getMyProfile = () => request('/api/users/me');
export const updateMyProfile = payload => request('/api/users/me', { method: 'PATCH', body: JSON.stringify(payload || {}) });
