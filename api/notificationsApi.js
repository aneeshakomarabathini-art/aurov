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
    const data = json?.data !== undefined ? json.data : json;
    if (!response.ok) return { ok: false, data: null, message: json?.message || `Request failed (${response.status})` };
    return { ok: true, data, message: json?.message || 'Success' };
  } catch (error) {
    return { ok: false, data: null, message: error?.message || 'Network error' };
  }
}

export const listMyNotifications = () => request('/api/notifications/my');
export const notificationSummary = () => request('/api/notifications/summary');
export const markNotificationRead = id => request(`/api/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' });
export const markAllNotificationsRead = () => request('/api/notifications/read-all', { method: 'PATCH' });
export const deleteNotification = id => request(`/api/notifications/${encodeURIComponent(id)}`, { method: 'DELETE' });
