import AsyncStorage from '@react-native-async-storage/async-storage';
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
      return { ok: false, data: null, message: 'Login token missing. Please login again.', error: 'Login token missing. Please login again.' };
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

    if (response.ok) {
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

export function listVentures() {
  return apiFetch('/api/property/ventures', { method: 'GET' }, false);
}

export function getVentureDetails(ventureId) {
  return apiFetch('/api/property/ventures/' + encodeURIComponent(ventureId), { method: 'GET' }, false);
}

export function createVenture(payload) {
  return apiFetch('/api/property/ventures', { method: 'POST', body: JSON.stringify(payload || {}) });
}

export function updateVenture(ventureId, payload) {
  return apiFetch('/api/property/ventures/' + encodeURIComponent(ventureId), { method: 'PATCH', body: JSON.stringify(payload || {}) });
}

export function createUnit(ventureId, payload) {
  return apiFetch('/api/property/ventures/' + encodeURIComponent(ventureId) + '/units', { method: 'POST', body: JSON.stringify(payload || {}) });
}

export function createUnits(ventureId, payloads) {
  return apiFetch('/api/property/ventures/' + encodeURIComponent(ventureId) + '/units/bulk', {
    method: 'POST',
    body: JSON.stringify(Array.isArray(payloads) ? payloads : []),
  });
}

export function updateUnit(unitId, payload) {
  return apiFetch('/api/property/units/' + encodeURIComponent(unitId), { method: 'PATCH', body: JSON.stringify(payload || {}) });
}

export function createSiteVisit(payload) {
  return apiFetch('/api/property/site-visits', { method: 'POST', body: JSON.stringify(payload || {}) });
}

export function listAllSiteVisits() {
  return apiFetch('/api/property/site-visits/all');
}

export function listMySiteVisits() {
  return apiFetch('/api/property/site-visits/my');
}

export function updateSiteVisitFollowUp(visitId, payload) {
  return apiFetch('/api/property/site-visits/' + encodeURIComponent(visitId) + '/follow-up', { method: 'PATCH', body: JSON.stringify(payload || {}) });
}

export function reserveProperty(payload) {
  return apiFetch('/api/property/bookings/token-reserve', { method: 'POST', body: JSON.stringify(payload || {}) });
}

export function listAllBookings() {
  return apiFetch('/api/property/bookings/all');
}

export function listMyBookings() {
  return apiFetch('/api/property/bookings/my');
}

export function updateBookingFollowUp(bookingId, payload) {
  return apiFetch('/api/property/bookings/' + encodeURIComponent(bookingId) + '/follow-up', { method: 'PATCH', body: JSON.stringify(payload || {}) });
}

export function approveBooking(bookingId, payload = {}) {
  return apiFetch('/api/property/bookings/' + encodeURIComponent(bookingId) + '/approve', { method: 'PATCH', body: JSON.stringify(payload) });
}

export function rejectBooking(bookingId, payload = {}) {
  return apiFetch('/api/property/bookings/' + encodeURIComponent(bookingId) + '/reject', { method: 'PATCH', body: JSON.stringify(payload) });
}

export function markBookingFullPayment(bookingId, payload = {}) {
  return apiFetch('/api/property/bookings/' + encodeURIComponent(bookingId) + '/full-payment', { method: 'PATCH', body: JSON.stringify(payload) });
}

export function addBookingDocument(bookingId, payload = {}) {
  return apiFetch('/api/property/bookings/' + encodeURIComponent(bookingId) + '/documents', { method: 'POST', body: JSON.stringify(payload || {}) });
}

export function listBookingDocuments(bookingId) {
  return apiFetch('/api/property/bookings/' + encodeURIComponent(bookingId) + '/documents');
}

export function listAllBookingDocuments() {
  return apiFetch('/api/property/booking-documents/all');
}

export function listMyBookingDocuments() {
  return apiFetch('/api/property/booking-documents/my');
}

export function listMySavedBookingDocuments() {
  return apiFetch('/api/property/booking-documents/saved/my');
}

export function saveBookingDocument(documentId) {
  return apiFetch('/api/property/booking-documents/' + encodeURIComponent(documentId) + '/save', { method: 'POST' });
}

export function unsaveBookingDocument(documentId) {
  return apiFetch('/api/property/booking-documents/' + encodeURIComponent(documentId) + '/save', { method: 'DELETE' });
}

export function updateBookingDocumentPermission(documentId, payload = {}) {
  return apiFetch('/api/property/booking-documents/' + encodeURIComponent(documentId), { method: 'PATCH', body: JSON.stringify(payload || {}) });
}

export function deleteBookingDocument(documentId) {
  return apiFetch('/api/property/booking-documents/' + encodeURIComponent(documentId), { method: 'DELETE' });
}

export function toggleWishlist(payload) {
  return apiFetch('/api/property/wishlist/toggle', { method: 'POST', body: JSON.stringify(payload || {}) });
}

export function listMyWishlist() {
  return apiFetch('/api/property/wishlist/my');
}

export function requestDocumentAccess(payload) {
  return apiFetch('/api/property/document-requests', { method: 'POST', body: JSON.stringify(payload || {}) });
}

export function listAdminDocumentRequests() {
  return apiFetch('/api/property/document-requests/admin');
}

export function listMyDocumentRequests() {
  return apiFetch('/api/property/document-requests/my');
}

export function approveDocumentRequest(requestId, payload = {}) {
  return apiFetch('/api/property/document-requests/' + encodeURIComponent(requestId) + '/approve', { method: 'PATCH', body: JSON.stringify(payload) });
}

export function rejectDocumentRequest(requestId, payload = {}) {
  return apiFetch('/api/property/document-requests/' + encodeURIComponent(requestId) + '/reject', { method: 'PATCH', body: JSON.stringify(payload) });
}
