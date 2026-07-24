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

async function apiFetch(path, options = {}, requiresAuth = true) {
  try {
    const token = requiresAuth ? await getToken() : null;
    if (requiresAuth && !token) {
      return {
        ok: false,
        data: null,
        message: 'Login token missing. Please login again.',
        error: 'Login token missing. Please login again.',
      };
    }

    const response = await fetch(BASE_URL + path, {
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
        ...(options.headers || {}),
      },
      body: options.body,
    });

    let json = null;
    try {
      json = await response.json();
    } catch (error) {}

    if (response.ok && json?.success !== false) {
      return {
        ok: true,
        data: json && json.data !== undefined ? json.data : json,
        message: (json && json.message) || 'Success',
      };
    }

    const msg = (json && (json.message || json.error)) || 'Request failed (' + response.status + ')';
    return { ok: false, data: null, message: msg, error: msg };
  } catch (error) {
    const msg = error?.message || 'Network error';
    return { ok: false, data: null, message: msg, error: msg };
  }
}

export function createRazorpayOrder(payload) {
  return apiFetch('/api/payments/razorpay/orders', {
    method: 'POST',
    body: JSON.stringify(payload || {}),
  });
}

export function verifyRazorpayPayment(payload) {
  return apiFetch('/api/payments/razorpay/verify', {
    method: 'POST',
    body: JSON.stringify(payload || {}),
  }, false);
}

export function getRazorpayOrderStatus(orderId) {
  return apiFetch('/api/payments/razorpay/orders/' + encodeURIComponent(orderId), {
    method: 'GET',
  });
}

export function getRazorpayConfigStatus() {
  return apiFetch('/api/payments/razorpay/config', {
    method: 'GET',
  }, false);
}
