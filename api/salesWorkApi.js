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

function absoluteUrl(url) {
  if (!url) return '';
  if (/^https?:\/\//i.test(String(url))) return String(url);
  return String(url).startsWith('/') ? BASE_URL + String(url) : BASE_URL + '/' + String(url);
}

function parseResponseJson(response) {
  return response.json().catch(() => null);
}

async function apiFetch(path, options) {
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

    const json = await parseResponseJson(response);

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

async function multipartFetch(path, formData) {
  const token = await getStoredAuthToken();
  if (!token) {
    return {
      ok: false,
      data: null,
      message: 'Login token missing. Please login again.',
      error: 'Login token missing. Please login again.',
    };
  }

  try {
    const response = await fetch(BASE_URL + path, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + token,
      },
      body: formData,
    });

    const json = await parseResponseJson(response);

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

function appendText(formData, key, value) {
  if (value !== undefined && value !== null) {
    formData.append(key, String(value));
  }
}

function normalizePdfAsset(file, fallbackName) {
  if (!file) return null;
  return {
    uri: file.uri || file.fileUri || file.localUri,
    name: file.name || file.fileName || fallbackName || 'work.pdf',
    type: file.mimeType || file.type || 'application/pdf',
  };
}

function normalizeDownloadUrls(item) {
  if (!item || typeof item !== 'object') return item;
  const pdfUri = item.pdfUri || item.downloadUrl || item.fileUrl || item.url || '';
  const absolutePdfUrl = absoluteUrl(pdfUri);
  return {
    ...item,
    pdfUri: absolutePdfUrl,
    downloadUrl: absolutePdfUrl,
    fileUrl: absolutePdfUrl,
    uri: absoluteUrl(item.uri || item.pdfUri || item.downloadUrl || item.fileUrl || ''),
  };
}

function normalizeList(data) {
  return Array.isArray(data) ? data.map(normalizeDownloadUrls) : [];
}

export async function listSalesExecutives() {
  const result = await apiFetch('/api/sales-work/sales-executives');
  return result.ok ? { ...result, data: Array.isArray(result.data) ? result.data : [] } : result;
}


export async function getTeamExecutiveDetails(executiveId) {
  const id = encodeURIComponent(String(executiveId || '').trim());
  if (!id) {
    return { ok: false, data: null, message: 'Executive id missing.', error: 'Executive id missing.' };
  }
  return apiFetch('/api/sales-work/executives/' + id + '/details');
}

export async function getTeamExecutivePerformance(executiveId) {
  const id = encodeURIComponent(String(executiveId || '').trim());
  if (!id) {
    return { ok: false, data: null, message: 'Executive id missing.', error: 'Executive id missing.' };
  }
  const result = await apiFetch('/api/sales-work/executives/' + id + '/performance');
  if (!result.ok || !result.data) return result;
  return {
    ...result,
    data: {
      ...result.data,
      assignments: normalizeList(result.data.assignments),
      submissions: normalizeList(result.data.submissions),
    },
  };
}

export async function assignSalesPdfWork(payload = {}) {
  const formData = new FormData();
  appendText(formData, 'executiveId', payload.executiveId || payload.employeeId || '');
  appendText(formData, 'executiveEmail', payload.executiveEmail || payload.email || '');
  appendText(formData, 'executiveName', payload.executiveName || payload.employeeName || payload.name || '');
  appendText(formData, 'title', payload.title || payload.taskTitle || 'Assigned PDF Work');
  appendText(formData, 'description', payload.description || payload.notes || '');
  appendText(formData, 'priority', payload.priority || 'Medium');
  appendText(formData, 'dueDate', payload.dueDate || '');
  appendText(formData, 'workDate', payload.workDate || payload.dateKey || '');

  const pdf = normalizePdfAsset(payload.pdf || payload.file, 'assigned-work.pdf');
  if (pdf) formData.append('pdf', pdf);

  const result = await multipartFetch('/api/sales-work/assignments', formData);
  return result.ok ? { ...result, data: normalizeDownloadUrls(result.data) } : result;
}

export async function listMySalesAssignments() {
  const result = await apiFetch('/api/sales-work/assignments/my');
  return result.ok ? { ...result, data: normalizeList(result.data) } : result;
}

export async function listManagerSalesAssignments() {
  const result = await apiFetch('/api/sales-work/assignments/manager');
  return result.ok ? { ...result, data: normalizeList(result.data) } : result;
}

export async function submitSalesWork(payload = {}) {
  const formData = new FormData();
  appendText(formData, 'assignmentId', payload.assignmentId || payload.taskId || payload.id || '');
  appendText(formData, 'remarks', payload.remarks || payload.description || '');
  appendText(formData, 'workDate', payload.workDate || payload.dateKey || '');

  const pdf = normalizePdfAsset(payload.pdf || payload.file, 'completed-work.pdf');
  if (pdf) formData.append('pdf', pdf);

  const result = await multipartFetch('/api/sales-work/submissions', formData);
  return result.ok ? { ...result, data: normalizeDownloadUrls(result.data) } : result;
}

export async function listMySalesSubmissions() {
  const result = await apiFetch('/api/sales-work/submissions/my');
  return result.ok ? { ...result, data: normalizeList(result.data) } : result;
}

export async function listManagerSalesSubmissions() {
  const result = await apiFetch('/api/sales-work/submissions/manager');
  return result.ok ? { ...result, data: normalizeList(result.data) } : result;
}

export async function reviewSalesSubmission(submissionId, payload = {}) {
  return apiFetch('/api/sales-work/submissions/' + encodeURIComponent(submissionId) + '/review', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

// Generic aliases: same backend flow is role-aware for Sales, Marketing and CRM.
export const listTeamExecutives = listSalesExecutives;
export const assignTeamPdfWork = assignSalesPdfWork;
export const listMyTeamAssignments = listMySalesAssignments;
export const listManagerTeamAssignments = listManagerSalesAssignments;
export const submitTeamWork = submitSalesWork;
export const listMyTeamSubmissions = listMySalesSubmissions;
export const listManagerTeamSubmissions = listManagerSalesSubmissions;
export const reviewTeamSubmission = reviewSalesSubmission;
