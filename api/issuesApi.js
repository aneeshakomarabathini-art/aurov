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

async function issueFetch(path, options) {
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

export function createIssueReport(payload) {
  return issueFetch('/api/issues', {
    method: 'POST',
    body: JSON.stringify(payload || {}),
  });
}

export function listMyIssues() {
  return issueFetch('/api/issues/my');
}

export function listManagerIssues() {
  return issueFetch('/api/issues/manager');
}

export function listOperationsHeadIssues() {
  return issueFetch('/api/issues/operations-head');
}

// Backward-compatible alias for older imports. New UI should use Operations Head wording.
export function listAdminIssues() {
  return listOperationsHeadIssues();
}

export function listHrIssues() {
  return issueFetch('/api/issues/hr');
}

export function getIssueDetails(issueId) {
  return issueFetch('/api/issues/' + encodeURIComponent(issueId));
}

export function updateIssueStatus(issueId, payload) {
  return issueFetch('/api/issues/' + encodeURIComponent(issueId) + '/status', {
    method: 'PATCH',
    body: JSON.stringify(payload || {}),
  });
}


export function listIssueReplies(issueId) {
  return issueFetch('/api/issues/' + encodeURIComponent(issueId) + '/replies');
}

export function replyToIssue(issueId, payload) {
  const body = payload || {};
  const message = body.message || body.reply || body.note || '';

  return issueFetch('/api/issues/' + encodeURIComponent(issueId) + '/replies', {
    method: 'POST',
    body: JSON.stringify({
      ...body,
      message,
      reply: body.reply || message,
      note: body.note || message,
    }),
  });
}
