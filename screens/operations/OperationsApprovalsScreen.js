import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  StyleSheet,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../../context/AppContext';
import { listAdminLeaveApprovals, updateLeaveStatus } from '../../api/leavesApi';
import { listAdminDocumentRequests, approveDocumentRequest, rejectDocumentRequest } from '../../api/realEstateApi';
import { OperationsShell, PageTitle, SectionTitle, COLORS, SHADOW } from './OperationsShared';

function clean(value, fallback = '') {
  const text = String(value ?? '').trim();
  return text || fallback;
}

function epoch(value) {
  if (value === undefined || value === null || value === '') return 0;
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value < 100000000000 ? value * 1000 : value;
  }
  const parsed = new Date(value).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
}

function timestampFromId(value) {
  const match = String(value || '').match(/(?:^|\D)(\d{10,13})(?:\D|$)/);
  if (!match) return 0;
  const numeric = Number(match[1]);
  return Number.isFinite(numeric) ? (numeric < 100000000000 ? numeric * 1000 : numeric) : 0;
}

function approvalRequestTime(row = {}) {
  const candidates = [
    row.requestedAt,
    row.createdAt,
    row.submittedAt,
    row.requestDate,
    row.appliedAt,
    row.updatedAt,
  ];

  for (const value of candidates) {
    const time = epoch(value);
    if (time) return time;
  }

  return timestampFromId(row.requestId || row.leaveId || row.id || row.documentId);
}

function formatDate(value) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return clean(value, 'Recently');

  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function isPending(status = '') {
  const text = String(status || '').toLowerCase();
  return !text.includes('approved') && !text.includes('allowed') && !text.includes('rejected');
}

function isFinalLeave(status = '') {
  const text = String(status || '').toLowerCase();
  return text.includes('approved') || text.includes('reject');
}

function statusMeta(status = '') {
  const text = String(status || '').toLowerCase();

  if (text.includes('reject')) {
    return { label: 'Rejected', color: COLORS.red, bg: COLORS.redSoft, icon: 'close-circle-outline' };
  }

  if (text.includes('download')) {
    return { label: 'Download Allowed', color: COLORS.green, bg: COLORS.greenSoft, icon: 'cloud-download-outline' };
  }

  if (text.includes('view') || text.includes('approved') || text.includes('allowed')) {
    return { label: text.includes('approved') ? 'Approved' : 'View Approved', color: COLORS.blue, bg: COLORS.blueSoft, icon: 'eye-outline' };
  }

  if (text.includes('hold')) {
    return { label: 'Hold', color: COLORS.orange, bg: COLORS.orangeSoft, icon: 'time-outline' };
  }

  return { label: 'Pending', color: COLORS.orange, bg: COLORS.orangeSoft, icon: 'time-outline' };
}

function accessMeta(request = {}) {
  const statusText = String(
    request.status || request.requestStatus || request.approvalStatus || request.permissionStatus || ''
  ).toLowerCase();
  const permissionText = String(
    request.permission || request.accessPermission || request.accessType || request.access || ''
  ).toLowerCase();

  if (statusText.includes('reject')) {
    return { label: 'No Access', color: COLORS.red, bg: COLORS.redSoft, icon: 'ban-outline' };
  }

  if (statusText.includes('download') || permissionText.includes('download')) {
    return { label: 'View + Download', color: COLORS.green, bg: COLORS.greenSoft, icon: 'cloud-download-outline' };
  }

  if (statusText.includes('view') || statusText.includes('approved') || permissionText.includes('view')) {
    return { label: 'View Only', color: COLORS.blue, bg: COLORS.blueSoft, icon: 'eye-outline' };
  }

  return { label: 'Waiting Approval', color: COLORS.orange, bg: COLORS.orangeSoft, icon: 'time-outline' };
}

function bookingLabel(booking = {}) {
  return clean(
    booking.projectName ||
      booking.ventureName ||
      booking.projectTitle ||
      booking.bookingTitle ||
      booking.title,
    'Booking'
  );
}

function normalizeDocumentRequest(item = {}, source = 'document', index = 0, bookings = []) {
  const bookingId = clean(item.bookingId || item.booking?.id || item.booking?.bookingId, '');
  const booking =
    item.booking ||
    bookings.find(row => clean(row.id || row.bookingId) === bookingId) ||
    {};

  const documentId = clean(
    item.documentId || item.id || item.savedKey || item.fileId,
    `${source}-${index}`
  );

  const status = clean(
    item.requestStatus || item.viewStatus || item.approvalStatus || item.permissionStatus || item.status,
    source === 'saved' ? 'Pending' : clean(item.permission || item.accessPermission, 'Pending')
  );

  // requestType distinguishes 'download' requests from 'view' requests on the same document
  const requestType = clean(item.requestType || item.accessType, 'view').toLowerCase().includes('download') ? 'download' : 'view';

  return {
    ...item,
    requestId: clean(item.requestId || item.savedKey || `${source}-${documentId}`),
    documentId,
    bookingId,
    customerId: clean(item.customerId || item.userId || item.booking?.customerId, ''),
    customerName: clean(
      item.customerName || item.requestedBy || item.userName || item.booking?.customerName,
      'Customer'
    ),
    documentTitle: clean(item.documentTitle || item.title || item.name || item.documentName || item.fileName, 'Booking Document'),
    bookingTitle: bookingLabel(booking),
    permission: clean(item.permission || item.accessPermission || item.access, 'View Only'),
    requestType,
    status,
    requestedAt: item.requestedAt || item.savedAt || item.createdAt || item.submittedAt || item.requestDate || item.updatedAt || '',
    source,
  };
}

function getDocumentRequestKey(row = {}, index = 0) {
  // Include requestType in key so a 'download' request on the same document
  // does NOT get deduped/merged with an existing 'view' approval.
  const requestType = String(row.requestType || 'view').toLowerCase().includes('download') ? 'download' : 'view';
  const logical = [row.customerId, row.bookingId, row.documentId, requestType]
    .map(item => clean(item, ''))
    .filter(Boolean)
    .join('|');

  return logical || clean(row.requestId || row.savedKey || row.id || row.documentId, `document-request-${index}`);
}

function documentDecisionRank(row = {}) {
  const status = String(
    row.status || row.requestStatus || row.approvalStatus || row.permissionStatus || ''
  ).toUpperCase();

  if (status.includes('REJECT')) return 30;
  if (status.includes('DOWNLOAD_ALLOWED') || status.includes('APPROVED') || status.includes('ALLOWED')) return 30;
  if (status.includes('PENDING') || status.includes('REQUEST')) return 10;
  return 0;
}

function uniqueByRequest(rows = []) {
  const map = new Map();

  rows.filter(Boolean).forEach((row, index) => {
    const key = getDocumentRequestKey(row, index);
    if (!key) return;

    if (!map.has(key)) {
      map.set(key, row);
      return;
    }

    const old = map.get(key);
    const oldRank = documentDecisionRank(old);
    const newRank = documentDecisionRank(row);
    const oldTime = approvalRequestTime(old);
    const newTime = approvalRequestTime(row);
    const oldBackend = old.source === 'backend';
    const newBackend = row.source === 'backend';

    let preferred = old;
    let secondary = row;

    if (
      newRank > oldRank ||
      (newRank === oldRank && newBackend && !oldBackend) ||
      (newRank === oldRank && newBackend === oldBackend && newTime >= oldTime)
    ) {
      preferred = row;
      secondary = old;
    }

    // Final backend decisions must never be overwritten by an older local pending copy.
    map.set(key, { ...secondary, ...preferred });
  });

  return Array.from(map.values()).sort((a, b) => {
    const timeDifference = approvalRequestTime(b) - approvalRequestTime(a);
    if (timeDifference !== 0) return timeDifference;
    return getDocumentRequestKey(b).localeCompare(getDocumentRequestKey(a));
  });
}

function getLeaveRequestKey(row = {}, index = 0) {
  return clean(row.leaveId || row.id || row.requestId || `${row.employeeId || row.email || row.employeeName || 'leave'}-${row.fromDate || row.startDate || ''}-${row.toDate || row.endDate || ''}`, `leave-${index}`);
}

function uniqueByLeave(rows = []) {
  const map = new Map();

  rows.filter(Boolean).forEach((row, index) => {
    const key = getLeaveRequestKey(row, index);
    const old = map.get(key);
    if (!old) {
      map.set(key, row);
      return;
    }

    const oldTime = new Date(old.updatedAt || old.requestedAt || old.createdAt || 0).getTime() || 0;
    const newTime = new Date(row.updatedAt || row.requestedAt || row.createdAt || 0).getTime() || 0;
    map.set(key, newTime >= oldTime ? { ...old, ...row } : { ...row, ...old });
  });

  return Array.from(map.values()).sort((a, b) => {
    const timeDifference = approvalRequestTime(b) - approvalRequestTime(a);
    if (timeDifference !== 0) return timeDifference;
    return getLeaveRequestKey(b).localeCompare(getLeaveRequestKey(a));
  });
}

const DOCUMENT_TYPES = ['PDF', 'JPG', 'PNG', 'DOC'];

function emptyUploadForm() {
  return { title: '', type: 'PDF', permission: 'View Only', description: '', uri: '', fileName: '', size: '', contentType: '', isImage: false };
}

export default function OperationsApprovalsScreen({ navigation }) {
  const app = useApp();
  const [toast, setToast] = useState('');
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [leavesLoading, setLeavesLoading] = useState(false);
  const [leaveMessage, setLeaveMessage] = useState('');
  const [leaveNotes, setLeaveNotes] = useState({});
  const [expandedLeaveId, setExpandedLeaveId] = useState(null);
  const [remoteDocumentRequests, setRemoteDocumentRequests] = useState([]);
  const [requestActionStates, setRequestActionStates] = useState({});
  // uploadForms: { [requestId]: { open: bool, form: {...}, uploading: bool, error: string } }
  const [uploadForms, setUploadForms] = useState({});

  const documentRequests = useMemo(() => {
    const bookings = Array.isArray(app.bookings) ? app.bookings : [];
    const explicitRequests = [
      ...(Array.isArray(app.documentViewRequests) ? app.documentViewRequests : []),
      ...(Array.isArray(app.documentRequests) ? app.documentRequests : []),
      ...(Array.isArray(app.customerDocumentRequests) ? app.customerDocumentRequests : []),
    ].map((item, index) => normalizeDocumentRequest(item, 'request', index, bookings));

    const savedRequests = (Array.isArray(app.savedDocuments) ? app.savedDocuments : [])
      // Only show savedDocuments entries that look like pending requests (not actual saved docs)
      .filter(item => {
        const text = String(item.requestStatus || item.status || '').toLowerCase();
        return text.includes('pending') || text.includes('request');
      })
      .map((item, index) => normalizeDocumentRequest(item, 'saved', index, bookings));

    const uploadedDocuments = (Array.isArray(app.documents) ? app.documents : [])
      .filter(item => {
        const text = String(
          item.requestStatus || item.viewStatus || item.approvalStatus || item.permissionStatus || item.status || ''
        ).toLowerCase();
        return text.includes('pending') || text.includes('request') || text.includes('view');
      })
      .map((item, index) => normalizeDocumentRequest(item, 'document', index, bookings));

    const remoteRequests = remoteDocumentRequests.map((item, index) => normalizeDocumentRequest(item, 'backend', index, bookings));
    return uniqueByRequest([...remoteRequests, ...explicitRequests, ...savedRequests, ...uploadedDocuments])
      .filter(request => request.requestType === 'download');
  }, [remoteDocumentRequests, app.bookings, app.documentRequests, app.documentViewRequests, app.customerDocumentRequests, app.savedDocuments, app.documents]);

  const loadAdminLeaves = useCallback(async () => {
    setLeavesLoading(true);
    setLeaveMessage('');
    try {
      const documentResult = await listAdminDocumentRequests().catch(() => null);
      if (documentResult?.ok && Array.isArray(documentResult.data)) setRemoteDocumentRequests(documentResult.data);
      const result = await listAdminLeaveApprovals();
      if (!result.ok) {
        setLeaveMessage(result.message || 'Unable to load leave approvals.');
        setLeaveRequests([]);
        return;
      }
      setLeaveRequests(uniqueByLeave(Array.isArray(result.data) ? result.data : []));
    } finally {
      setLeavesLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = navigation?.addListener?.('focus', loadAdminLeaves);
    loadAdminLeaves();
    return unsubscribe;
  }, [navigation, loadAdminLeaves]);

  const documentStats = [
    { label: 'Doc Total', value: documentRequests.length, color: COLORS.blue, bg: COLORS.blueSoft, icon: 'documents-outline' },
    { label: 'Doc Pending', value: documentRequests.filter(item => isPending(item.status)).length, color: COLORS.orange, bg: COLORS.orangeSoft, icon: 'time-outline' },
    { label: 'Leaves', value: leaveRequests.length, color: COLORS.green, bg: COLORS.greenSoft, icon: 'calendar-outline' },
    { label: 'Leave Pending', value: leaveRequests.filter(item => !isFinalLeave(item.status)).length, color: COLORS.orange, bg: COLORS.orangeSoft, icon: 'hourglass-outline' },
  ];

  const showToast = message => {
    setToast(message);
    setTimeout(() => setToast(''), 1700);
  };

  const toggleUploadForm = requestId => {
    setUploadForms(prev => {
      const current = prev[requestId] || { open: false, form: emptyUploadForm(), uploading: false, error: '' };
      return { ...prev, [requestId]: { ...current, open: !current.open } };
    });
  };

  const setUploadField = (requestId, field, value) => {
    setUploadForms(prev => {
      const current = prev[requestId] || { open: true, form: emptyUploadForm(), uploading: false, error: '' };
      return { ...prev, [requestId]: { ...current, form: { ...current.form, [field]: value }, error: '' } };
    });
  };

  const pickDocImageForRequest = async requestId => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          'application/pdf',
          'image/*',
          'application/msword',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        ],
        multiple: false,
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      const asset = result.assets?.[0];
      if (!asset?.uri) return;

      const fileName = asset.name || `booking-document-${Date.now()}`;
      const lowerName = fileName.toLowerCase();
      const contentType = asset.mimeType || (
        lowerName.endsWith('.pdf') ? 'application/pdf' :
        lowerName.endsWith('.png') ? 'image/png' :
        lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg') ? 'image/jpeg' :
        lowerName.endsWith('.docx') ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' :
        lowerName.endsWith('.doc') ? 'application/msword' :
        'application/octet-stream'
      );
      const inferredType = contentType.includes('pdf')
        ? 'PDF'
        : contentType.includes('png')
          ? 'PNG'
          : contentType.startsWith('image/')
            ? 'JPG'
            : 'DOC';

      setUploadForms(prev => {
        const current = prev[requestId] || { open: true, form: emptyUploadForm(), uploading: false, error: '' };
        return {
          ...prev,
          [requestId]: {
            ...current,
            form: {
              ...current.form,
              uri: asset.uri,
              fileName,
              contentType,
              isImage: contentType.startsWith('image/'),
              type: inferredType,
              size: asset.size ? `${Math.max(1, Math.round(asset.size / 1024))} KB` : 'File',
            },
            error: '',
          },
        };
      });
    } catch (error) {
      setUploadForms(prev => ({
        ...prev,
        [requestId]: {
          ...(prev[requestId] || { open: true, form: emptyUploadForm(), uploading: false }),
          error: error?.message || 'Unable to select this document.',
        },
      }));
    }
  };

  const handleUploadForRequest = async request => {
    const state = uploadForms[request.requestId] || {};
    const form = state.form || emptyUploadForm();

    if (!form.title.trim()) {
      setUploadForms(prev => ({ ...prev, [request.requestId]: { ...state, error: 'Please enter a document title.' } }));
      return;
    }
    if (!form.uri) {
      setUploadForms(prev => ({ ...prev, [request.requestId]: { ...state, error: 'Please select a document file.' } }));
      return;
    }

    setUploadForms(prev => ({ ...prev, [request.requestId]: { ...state, uploading: true, error: '' } }));

    const bookingId = request.bookingId;
    const draftDoc = {
      id: `DOC-${Date.now().toString().slice(-8)}`,
      bookingId,
      customerId: request.customerId,
      customerName: request.customerName,
      title: form.title.trim(),
      name: form.title.trim(),
      subtitle: form.description.trim() || 'Uploaded by Operations Head',
      description: form.description.trim() || 'Uploaded by Operations Head',
      type: form.type,
      fileType: form.type,
      size: form.size || 'File',
      contentType: form.contentType || '',
      mimeType: form.contentType || '',
      fileName: form.fileName || form.title.trim(),
      permission: form.permission,
      accessPermission: form.permission,
      canDownload: form.permission === 'Download Allowed',
      url: form.uri,
      fileUrl: form.uri,
      documentUrl: form.uri,
      previewImage: form.uri,
      image: form.uri,
      uploadedBy: 'Operations Head',
      uploadedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };

    try {
      // Save the actual file in the backend first and keep the backend URL/metadata.
      let savedDocument = draftDoc;
      if (app.addBookingDocument) {
        const result = await app.addBookingDocument(bookingId, draftDoc);
        savedDocument = result?.document || draftDoc;
      } else if (app.uploadBookingDocument) {
        const result = await app.uploadBookingDocument(bookingId, draftDoc);
        savedDocument = result?.document || draftDoc;
      } else {
        throw new Error('Booking document upload service is unavailable.');
      }

      // Keep the booking's in-memory document list synchronized with the backend record.
      if (app.updateBooking) {
        const existingBooking = (app.bookings || []).find(b => b.id === bookingId || b.bookingId === bookingId) || {};
        await app.updateBooking(bookingId, {
          documents: [
            savedDocument,
            ...(existingBooking.documents || []).filter(item =>
              (item.documentId || item.id) !== (savedDocument.documentId || savedDocument.id)
            ),
          ],
          documentUploaded: true,
          documentUploadedAt: new Date().toISOString(),
        });
      }

      // Mark the document request as fulfilled (approved with set permission)
      await updateDocumentPermission(request, form.permission, form.permission === 'Download Allowed' ? 'Download Allowed' : 'View Approved');

      setUploadForms(prev => ({ ...prev, [request.requestId]: { open: false, form: emptyUploadForm(), uploading: false, error: '' } }));
      showToast(`Document "${draftDoc.title}" uploaded with ${form.permission} permission.`);
    } catch (error) {
      setUploadForms(prev => ({ ...prev, [request.requestId]: { ...state, uploading: false, error: error?.message || 'Upload failed. Try again.' } }));
    }
  };

  const updateDocumentPermission = async (request, permission, status) => {
    const requestId = request.requestId || request.id;
    if (!requestId || requestActionStates[requestId]) return;

    const reviewedAt = new Date().toISOString();
    const isRejected = status === 'Rejected';
    const finalStatus = isRejected ? 'REJECTED' : 'DOWNLOAD_ALLOWED';
    const localUpdate = {
      ...request,
      permission: isRejected ? 'View Only' : 'Download Allowed',
      accessPermission: isRejected ? 'View Only' : 'Download Allowed',
      accessType: isRejected ? 'View Only' : 'Download Allowed',
      status: finalStatus,
      requestStatus: finalStatus,
      approvalStatus: finalStatus,
      permissionStatus: finalStatus,
      reviewedAt,
      updatedAt: reviewedAt,
      source: 'backend',
    };

    setRequestActionStates(current => ({ ...current, [requestId]: isRejected ? 'rejecting' : 'approving' }));

    try {
      const result = isRejected
        ? await rejectDocumentRequest(requestId, { remarks: 'Document download request rejected' })
        : await approveDocumentRequest(requestId, {
            accessType: 'Download Allowed',
            permission: 'Download Allowed',
            remarks: 'Document download approved',
          });

      if (!result?.ok) {
        throw new Error(result?.message || 'Unable to update the document request in the backend.');
      }

      const savedRequest = {
        ...localUpdate,
        ...(result.data || {}),
        requestId,
        source: 'backend',
      };

      // Update the card immediately. Do not call the direct document-permission endpoint here;
      // download permission is derived from this approved request in the backend.
      setRemoteDocumentRequests(current => uniqueByRequest([savedRequest, ...current]));

      const refresh = await listAdminDocumentRequests().catch(() => null);
      if (refresh?.ok && Array.isArray(refresh.data)) {
        setRemoteDocumentRequests(
          refresh.data.map(item => ({ ...item, source: 'backend' }))
        );
      }

      if (typeof app.refreshFromBackend === 'function') {
        app.refreshFromBackend().catch(() => null);
      }

      if (isRejected) {
        showToast('Download request rejected');
        Alert.alert(
          'Request Rejected',
          'The download request was rejected. The customer can still view the document, but cannot download it.'
        );
      } else {
        showToast('Download allowed');
        Alert.alert(
          'Download Allowed',
          'Approved successfully. The customer can now view and download this document.'
        );
      }

      return { success: true, request: savedRequest };
    } catch (error) {
      const message = error?.message || 'Unable to update document permission.';
      showToast(message);
      Alert.alert('Update Failed', message);
      return { success: false, message };
    } finally {
      setRequestActionStates(current => {
        const next = { ...current };
        delete next[requestId];
        return next;
      });
    }
  };

  const updateAdminLeave = async (item, nextStatus) => {
    const leaveId = item.leaveId || item.id || item.requestId;
    if (!leaveId) {
      showToast('Leave ID missing. Please refresh.');
      return;
    }

    const result = await updateLeaveStatus(leaveId, {
      status: nextStatus,
      note: leaveNotes[leaveId] || '',
    });

    if (!result.ok) {
      Alert.alert('Leave Update Failed', result.message || 'Unable to update leave status.');
      return;
    }

    setLeaveRequests(current =>
      current.map(row => {
        const rowId = row.leaveId || row.id || row.requestId;
        return rowId === leaveId ? { ...row, ...(result.data || {}) } : row;
      })
    );
    setLeaveNotes(current => ({ ...current, [leaveId]: '' }));
    showToast(nextStatus === 'Approved' ? 'Leave approved and HR notified' : `Leave marked as ${nextStatus}`);
  };

  return (
    <OperationsShell navigation={navigation} active="Approvals">
      <PageTitle
        title="Admin Approvals"
        subtitle="Approve customer document download requests and Operations Head leave requests here. Documents are uploaded proactively from Payment Approvals / All Bookings."
      />

      <View style={styles.statsRow}>
        {documentStats.map(stat => (
          <View key={stat.label} style={styles.statCard}>
            <View style={[styles.statIcon, { backgroundColor: stat.bg }]}> 
              <Ionicons name={stat.icon} size={18} color={stat.color} />
            </View>
            <Text style={styles.statValue}>{stat.value}</Text>
            <Text style={styles.statLabel} numberOfLines={1}>{stat.label}</Text>
          </View>
        ))}
      </View>

      <SectionTitle title="Customer Document Download Requests" />

      <View style={styles.listCard}>
        {documentRequests.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="document-lock-outline" size={34} color={COLORS.muted} />
            <Text style={styles.emptyTitle}>No document requests</Text>
            <Text style={styles.emptyText}>
              Customer download permission requests will appear here. Customers can already view uploaded documents without requesting access.
            </Text>
          </View>
        ) : (
          documentRequests.map((request, index) => {
            const meta = statusMeta(request.status);
            const access = accessMeta(request);
            const statusText = String(request.status || request.approvalStatus || '').toLowerCase();
            const isApproved = statusText.includes('approved') || statusText.includes('allowed') || statusText.includes('view') || statusText.includes('download');
            const isRejected = statusText.includes('reject');
            const isFinal = isApproved || isRejected;
            const isDownloadRequest = request.requestType === 'download';
            const actionState = requestActionStates[request.requestId || request.id] || '';
            const actionRunning = Boolean(actionState);

            return (
              <View key={`${request.requestId}-${index}`} style={[styles.requestRow, index !== documentRequests.length - 1 && styles.divider]}>
                <View style={[styles.requestIcon, { backgroundColor: isDownloadRequest ? COLORS.greenSoft : meta.bg }]}>
                  <Ionicons name={isDownloadRequest ? 'cloud-download-outline' : meta.icon} size={18} color={isDownloadRequest ? COLORS.green : meta.color} />
                </View>

                <View style={styles.requestInfo}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                    <Text style={styles.requestTitle} numberOfLines={1}>{request.documentTitle}</Text>
                    {isDownloadRequest ? (
                      <View style={[styles.inlinePill, { backgroundColor: COLORS.greenSoft }]}>
                        <Ionicons name="cloud-download-outline" size={10} color={COLORS.green} />
                        <Text style={[styles.inlinePillText, { color: COLORS.green }]}>Download Request</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.requestMeta} numberOfLines={1}>{request.customerName} • {request.bookingTitle}</Text>
                  <Text style={styles.requestSub} numberOfLines={1}>Requested: {formatDate(request.requestedAt)}</Text>

                  <View style={styles.documentStatusBox}>
                    <View style={styles.documentStatusItem}>
                      <Text style={styles.documentStatusLabel}>Status</Text>
                      <View style={[styles.inlinePill, { backgroundColor: meta.bg }]}>
                        <Ionicons name={meta.icon} size={11} color={meta.color} />
                        <Text style={[styles.inlinePillText, { color: meta.color }]}>{meta.label}</Text>
                      </View>
                    </View>
                    <View style={styles.documentStatusItem}>
                      <Text style={styles.documentStatusLabel}>Allowed</Text>
                      <View style={[styles.inlinePill, { backgroundColor: access.bg }]}>
                        <Ionicons name={access.icon} size={11} color={access.color} />
                        <Text style={[styles.inlinePillText, { color: access.color }]}>{access.label}</Text>
                      </View>
                    </View>
                  </View>

                  {!isFinal ? (
                    isDownloadRequest ? (
                      // For download requests: document is already uploaded, just approve/reject download
                      <View style={styles.documentButtonRow}>
                        <SmallAction
                          label={actionState === 'approving' ? 'Approving…' : 'Allow Download'}
                          icon={actionState === 'approving' ? 'hourglass-outline' : 'cloud-download-outline'}
                          color={COLORS.green}
                          onPress={() => updateDocumentPermission(request, 'Download Allowed', 'Download Allowed')}
                          compact
                          disabled={actionRunning}
                        />
                        <SmallAction
                          label={actionState === 'rejecting' ? 'Rejecting…' : 'Reject'}
                          icon={actionState === 'rejecting' ? 'hourglass-outline' : 'close-circle-outline'}
                          color={COLORS.red}
                          onPress={() => updateDocumentPermission(request, 'View Only', 'Rejected')}
                          compact
                          disabled={actionRunning}
                        />
                      </View>
                    ) : (
                      <UploadDocumentForm
                        request={request}
                        uploadForms={uploadForms}
                        onToggle={() => toggleUploadForm(request.requestId)}
                        onFieldChange={(field, value) => setUploadField(request.requestId, field, value)}
                        onPickImage={() => pickDocImageForRequest(request.requestId)}
                        onUpload={() => handleUploadForRequest(request)}
                        onReject={() => updateDocumentPermission(request, 'View Only', 'Rejected')}
                      />
                    )
                  ) : (
                    <View style={styles.approvedStatusBox}>
                      <Ionicons
                        name={isRejected ? 'close-circle-outline' : access.label === 'View + Download' ? 'cloud-download-outline' : 'eye-outline'}
                        size={15}
                        color={isRejected ? COLORS.red : access.label === 'View + Download' ? COLORS.green : COLORS.blue}
                      />
                      <Text style={[styles.approvedStatusText, { color: isRejected ? COLORS.red : access.label === 'View + Download' ? COLORS.green : COLORS.blue }]}>
                        {isRejected
                          ? 'Rejected — Customer can View Only; Download Not Allowed'
                          : access.label === 'View + Download'
                            ? 'Download Allowed — Customer can View and Download'
                            : 'Approved — Customer can View Only'}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            );
          })
        )}
      </View>

      <View style={styles.sectionHeaderRow}>
        <SectionTitle title="Admin Leave Approvals" />
        <TouchableOpacity activeOpacity={0.8} onPress={loadAdminLeaves} style={styles.refreshBtn}>
          <Ionicons name="refresh-outline" size={16} color={COLORS.blue} />
          <Text style={styles.refreshText}>Refresh</Text>
        </TouchableOpacity>
      </View>

      {leaveMessage ? (
        <View style={styles.messageBox}>
          <Ionicons name="information-circle-outline" size={17} color={COLORS.blue} />
          <Text style={styles.messageText}>{leaveMessage}</Text>
        </View>
      ) : null}

      <View style={styles.listCard}>
        {leavesLoading ? (
          <View style={styles.emptyBox}>
            <ActivityIndicator color={COLORS.navy} />
            <Text style={styles.emptyText}>Loading leave approvals...</Text>
          </View>
        ) : null}

        {!leavesLoading && leaveRequests.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="calendar-clear-outline" size={34} color={COLORS.muted} />
            <Text style={styles.emptyTitle}>No leave approval requests</Text>
            <Text style={styles.emptyText}>
              Leave requests from managers, HR, and Accounts & Finance will appear here.
            </Text>
          </View>
        ) : null}

        {!leavesLoading && leaveRequests.map((item, index) => {
          const leaveId = getLeaveRequestKey(item, index);
          const meta = statusMeta(item.status || 'Pending');
          const expanded = expandedLeaveId === leaveId;
          const locked = isFinalLeave(item.status);

          return (
            <View key={`${leaveId}-${index}`} style={[styles.leaveRow, index !== leaveRequests.length - 1 && styles.divider]}>
              <View style={[styles.requestIcon, { backgroundColor: meta.bg }]}> 
                <Ionicons name={meta.icon} size={18} color={meta.color} />
              </View>

              <View style={styles.requestInfo}>
                <View style={styles.leaveTitleRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.requestTitle} numberOfLines={1}>{clean(item.employeeName || item.requesterName || item.name, 'Employee')}</Text>
                    <Text style={styles.requestMeta} numberOfLines={1}>{clean(item.employeeRole || item.requesterRole || item.role, 'Employee')} • {clean(item.employeeId || item.staffId, 'No ID')}</Text>
                  </View>
                  <View style={[styles.statusPill, { backgroundColor: meta.bg }]}> 
                    <Text style={[styles.statusText, { color: meta.color }]}>{clean(item.status, 'Pending')}</Text>
                  </View>
                </View>

                <Text style={styles.requestSub} numberOfLines={2}>
                  {clean(item.leaveType || item.type, 'Leave')} • {clean(item.fromDate || item.startDate, '--')} to {clean(item.toDate || item.endDate, '--')} • {clean(item.days || item.totalDays, '--')}
                </Text>
                <Text style={styles.requestSub} numberOfLines={2}>Reason: {clean(item.reason || item.message, 'No reason provided')}</Text>

                <TouchableOpacity activeOpacity={0.85} onPress={() => setExpandedLeaveId(expanded ? null : leaveId)} style={styles.detailToggle}>
                  <Ionicons name={expanded ? 'chevron-up-outline' : 'chevron-down-outline'} size={15} color={COLORS.blue} />
                  <Text style={styles.detailToggleText}>{expanded ? 'Hide Details' : 'View Details'}</Text>
                </TouchableOpacity>

                {expanded ? (
                  <View style={styles.detailsBox}>
                    <DetailLine label="Request ID" value={leaveId} />
                    <DetailLine label="Email" value={clean(item.email || item.requesterEmail, '--')} />
                    <DetailLine label="Mobile" value={clean(item.phone || item.requesterMobile, '--')} />
                    <DetailLine label="Sent To" value={clean(item.sentTo || item.sendTo || item.to, 'Operations Head')} />
                    <DetailLine label="Approver" value={clean(item.approverName, 'Operations Head')} />
                    <DetailLine label="Requested At" value={formatDate(item.requestedAt || item.createdAt)} />
                    {item.reviewNote || item.managerNote || item.note ? <DetailLine label="Review Note" value={clean(item.reviewNote || item.managerNote || item.note)} /> : null}
                    {item.reviewedBy || item.approvedBy ? <DetailLine label="Reviewed By" value={`${clean(item.reviewedBy || item.approvedBy)} ${item.reviewedByRole || item.approvedByRole ? '(' + clean(item.reviewedByRole || item.approvedByRole) + ')' : ''}`} /> : null}
                  </View>
                ) : null}

                {!locked ? (
                  <>
                    <TextInput
                      value={leaveNotes[leaveId] || ''}
                      onChangeText={text => setLeaveNotes(current => ({ ...current, [leaveId]: text }))}
                      placeholder="Optional review note"
                      placeholderTextColor={COLORS.muted}
                      multiline
                      style={styles.noteInput}
                    />
                    <View style={styles.buttonRow}>
                      <SmallAction label="Approve" icon="checkmark-circle-outline" color={COLORS.green} onPress={() => updateAdminLeave(item, 'Approved')} />
                      <SmallAction label="Hold" icon="time-outline" color={COLORS.orange} onPress={() => updateAdminLeave(item, 'Hold')} />
                      <SmallAction label="Reject" icon="close-circle-outline" color={COLORS.red} onPress={() => updateAdminLeave(item, 'Rejected')} />
                    </View>
                  </>
                ) : (
                  <View style={styles.lockedBox}>
                    <Ionicons name="lock-closed-outline" size={15} color={COLORS.muted} />
                    <Text style={styles.lockedText}>Final status completed. This request is view-only.</Text>
                  </View>
                )}
              </View>
            </View>
          );
        })}
      </View>

      {toast ? <View style={styles.toast}><Text style={styles.toastText}>{toast}</Text></View> : null}
    </OperationsShell>
  );
}

function SmallAction({ label, icon, color, onPress, compact = false, disabled = false }) {
  return (
    <TouchableOpacity
      activeOpacity={0.86}
      style={[styles.smallAction, compact && styles.smallActionCompact, { borderColor: color }, disabled && { opacity: 0.55 }]}
      onPress={onPress}
      disabled={disabled}
    >
      <Ionicons name={icon} size={compact ? 12 : 13} color={color} />
      <Text style={[styles.smallActionText, compact && styles.smallActionTextCompact, { color }]} numberOfLines={1}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

function UploadDocumentForm({ request, uploadForms, onToggle, onFieldChange, onPickImage, onUpload, onReject }) {
  const state = uploadForms[request.requestId] || { open: false, form: { title: '', type: 'PDF', permission: 'View Only', description: '', uri: '', fileName: '', size: '' }, uploading: false, error: '' };
  const { open, form, uploading, error } = state;

  return (
    <View style={styles.uploadFormWrap}>
      <View style={styles.uploadFormHeader}>
        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.uploadFormToggleBtn}
          onPress={onToggle}
        >
          <Ionicons name="cloud-upload-outline" size={14} color={COLORS.teal} />
          <Text style={styles.uploadFormToggleText}>
            {open ? 'Cancel Upload' : 'Upload Document'}
          </Text>
          <Ionicons name={open ? 'chevron-up-outline' : 'chevron-down-outline'} size={13} color={COLORS.teal} />
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.rejectSmallBtn}
          onPress={onReject}
        >
          <Ionicons name="close-circle-outline" size={13} color={COLORS.red} />
          <Text style={styles.rejectSmallText}>Reject</Text>
        </TouchableOpacity>
      </View>

      {open ? (
        <View style={styles.uploadFormBody}>
          <Text style={styles.uploadFormNote}>
            Upload a document for this customer, then set View or Download permission.
          </Text>

          {error ? (
            <View style={styles.uploadErrorBox}>
              <Ionicons name="alert-circle-outline" size={14} color={COLORS.red} />
              <Text style={styles.uploadErrorText}>{error}</Text>
            </View>
          ) : null}

          {/* Title */}
          <Text style={styles.uploadFieldLabel}>Document Title *</Text>
          <TextInput
            style={styles.uploadTextInput}
            value={form.title}
            onChangeText={v => onFieldChange('title', v)}
            placeholder="e.g. Sale Agreement, Registration Copy"
            placeholderTextColor="#9CA3AF"
          />

          {/* Description */}
          <Text style={styles.uploadFieldLabel}>Description (optional)</Text>
          <TextInput
            style={styles.uploadTextInput}
            value={form.description}
            onChangeText={v => onFieldChange('description', v)}
            placeholder="e.g. Final registered sale deed"
            placeholderTextColor="#9CA3AF"
          />

          {/* File Type chips */}
          <Text style={styles.uploadFieldLabel}>File Type</Text>
          <View style={styles.chipRow}>
            {DOCUMENT_TYPES.map(t => (
              <TouchableOpacity
                key={t}
                activeOpacity={0.8}
                style={[styles.chip, form.type === t && styles.chipActive]}
                onPress={() => onFieldChange('type', t)}
              >
                <Text style={[styles.chipText, form.type === t && styles.chipTextActive]}>{t}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Permission chips */}
          <Text style={styles.uploadFieldLabel}>Customer Permission</Text>
          <View style={styles.chipRow}>
            {['View Only', 'Download Allowed'].map(p => (
              <TouchableOpacity
                key={p}
                activeOpacity={0.8}
                style={[
                  styles.chip,
                  styles.permChip,
                  form.permission === p && (p === 'View Only' ? styles.permChipViewActive : styles.permChipDownActive),
                ]}
                onPress={() => onFieldChange('permission', p)}
              >
                <Ionicons
                  name={p === 'View Only' ? 'eye-outline' : 'cloud-download-outline'}
                  size={12}
                  color={form.permission === p ? COLORS.white : (p === 'View Only' ? COLORS.blue : COLORS.green)}
                />
                <Text
                  style={[
                    styles.chipText,
                    form.permission === p && styles.chipTextActive,
                  ]}
                >
                  {p}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Image Picker */}
          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.uploadPickBox}
            onPress={onPickImage}
          >
            {form.uri && form.isImage ? (
              <Image source={{ uri: form.uri }} style={styles.uploadPreview} resizeMode="cover" />
            ) : form.uri ? (
              <>
                <Ionicons name="document-attach-outline" size={36} color={COLORS.teal} />
                <Text style={styles.uploadPickText} numberOfLines={1}>{form.fileName || 'Document selected'}</Text>
                <Text style={styles.uploadPickSub}>{form.type || 'FILE'} • {form.size || 'Selected'}</Text>
              </>
            ) : (
              <>
                <Ionicons name="document-attach-outline" size={32} color={COLORS.teal} />
                <Text style={styles.uploadPickText}>Tap to choose document</Text>
                <Text style={styles.uploadPickSub}>PDF, JPG, PNG, DOC or DOCX</Text>
              </>
            )}
          </TouchableOpacity>

          {form.uri ? (
            <View style={styles.selectedFileBox}>
              <Ionicons name="document-attach-outline" size={16} color={COLORS.teal} />
              <Text style={styles.selectedFileText} numberOfLines={1}>
                {form.fileName || 'Document selected'}
              </Text>
              <TouchableOpacity onPress={() => { onFieldChange('uri', ''); onFieldChange('fileName', ''); onFieldChange('contentType', ''); onFieldChange('isImage', false); }} hitSlop={{ top: 8, right: 8, bottom: 8, left: 8 }}>
                <Ionicons name="close-circle" size={18} color={COLORS.red} />
              </TouchableOpacity>
            </View>
          ) : null}

          {/* Submit */}
          <TouchableOpacity
            activeOpacity={0.87}
            style={[styles.uploadSubmitBtn, uploading && { opacity: 0.65 }]}
            onPress={onUpload}
            disabled={uploading}
          >
            {uploading ? (
              <ActivityIndicator size="small" color={COLORS.white} />
            ) : (
              <Ionicons name="cloud-upload-outline" size={16} color={COLORS.white} />
            )}
            <Text style={styles.uploadSubmitText}>
              {uploading ? 'Uploading…' : `Upload & Allow ${form.permission === 'Download Allowed' ? 'Download' : 'View Only'}`}
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
}

function DetailLine({ label, value }) {
  return (
    <View style={styles.detailLine}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  statsRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 14 },
  statCard: { width: '23.5%', backgroundColor: COLORS.white, borderRadius: 14, borderWidth: 1, borderColor: COLORS.line, padding: 10, alignItems: 'center', ...SHADOW },
  statIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', marginBottom: 5 },
  statValue: { color: COLORS.navy, fontSize: 17, fontWeight: '900' },
  statLabel: { color: COLORS.text, fontSize: 9.5, fontWeight: '800', textAlign: 'center', marginTop: 3 },
  listCard: { backgroundColor: COLORS.white, borderRadius: 16, borderWidth: 1, borderColor: COLORS.line, paddingHorizontal: 12, marginBottom: 16, ...SHADOW },
  requestRow: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 14 },
  leaveRow: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 14 },
  divider: { borderBottomWidth: 1, borderBottomColor: '#F0F3F8' },
  requestIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  requestInfo: { flex: 1 },
  requestTitle: { color: COLORS.navy, fontSize: 13.5, fontWeight: '900' },
  requestMeta: { color: COLORS.text, fontSize: 11.5, fontWeight: '800', marginTop: 4 },
  requestSub: { color: COLORS.muted, fontSize: 10.8, fontWeight: '700', marginTop: 4, lineHeight: 16 },
  leaveTitleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  statusPill: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 5, marginLeft: 8, maxWidth: 96 },
  statusText: { fontSize: 9.5, fontWeight: '900', textAlign: 'center' },
  buttonRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 10 },
  documentButtonRow: { flexDirection: 'row', flexWrap: 'nowrap', gap: 6, marginTop: 10 },
  documentStatusBox: { flexDirection: 'row', gap: 8, marginTop: 10 },
  // Upload form styles
  uploadFormWrap: { marginTop: 10 },
  uploadFormHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  uploadFormToggleBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#E7F8F7', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: '#009999' },
  uploadFormToggleText: { flex: 1, color: COLORS.teal, fontSize: 11.5, fontWeight: '900' },
  rejectSmallBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderColor: COLORS.red, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 8, backgroundColor: COLORS.white },
  rejectSmallText: { color: COLORS.red, fontSize: 11.5, fontWeight: '900' },
  uploadFormBody: { backgroundColor: '#F8FFFE', borderRadius: 14, borderWidth: 1.5, borderColor: '#B2E5E4', padding: 13, marginTop: 10 },
  uploadFormNote: { color: '#006B6B', fontSize: 11, fontWeight: '800', marginBottom: 10, lineHeight: 16 },
  uploadErrorBox: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFF0F0', borderRadius: 10, padding: 9, marginBottom: 10, borderWidth: 1, borderColor: '#FECACA' },
  uploadErrorText: { flex: 1, color: COLORS.red, fontSize: 11.5, fontWeight: '800' },
  uploadFieldLabel: { color: COLORS.navy, fontSize: 10.5, fontWeight: '900', textTransform: 'uppercase', marginTop: 10, marginBottom: 5, letterSpacing: 0.4 },
  uploadTextInput: { borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.white, borderRadius: 10, paddingHorizontal: 11, paddingVertical: 9, fontSize: 12.5, fontWeight: '700', color: COLORS.text },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: { borderWidth: 1, borderColor: COLORS.line, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: COLORS.white },
  chipActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  chipText: { color: COLORS.text, fontSize: 11, fontWeight: '900' },
  chipTextActive: { color: COLORS.white },
  permChip: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  permChipViewActive: { backgroundColor: COLORS.blue, borderColor: COLORS.blue },
  permChipDownActive: { backgroundColor: COLORS.green, borderColor: COLORS.green },
  uploadPickBox: { marginTop: 12, borderWidth: 1.5, borderColor: '#B2E5E4', borderStyle: 'dashed', borderRadius: 14, minHeight: 100, alignItems: 'center', justifyContent: 'center', padding: 16, backgroundColor: COLORS.white, gap: 6 },
  uploadPickText: { color: COLORS.teal, fontSize: 12.5, fontWeight: '900' },
  uploadPickSub: { color: COLORS.muted, fontSize: 10.5, fontWeight: '700' },
  uploadPreview: { width: '100%', height: 160, borderRadius: 10 },
  selectedFileBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#E7F8F7', borderRadius: 10, padding: 9, marginTop: 8, borderWidth: 1, borderColor: '#009999' },
  selectedFileText: { flex: 1, color: COLORS.teal, fontSize: 11.5, fontWeight: '800' },
  uploadSubmitBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: COLORS.teal, borderRadius: 12, paddingVertical: 13, marginTop: 14 },
  uploadSubmitText: { color: COLORS.white, fontSize: 13, fontWeight: '900' },
  documentStatusItem: { flex: 1, backgroundColor: COLORS.bg, borderRadius: 12, borderWidth: 1, borderColor: COLORS.line, padding: 8 },
  documentStatusLabel: { color: COLORS.muted, fontSize: 9.5, fontWeight: '900', textTransform: 'uppercase', marginBottom: 5 },
  inlinePill: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 7, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: '100%' },
  inlinePillText: { fontSize: 9.5, fontWeight: '900' },
  smallAction: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, backgroundColor: COLORS.white },
  smallActionCompact: { flex: 1, minWidth: 0, paddingHorizontal: 5, paddingVertical: 7 },
  smallActionText: { fontSize: 10.5, fontWeight: '900' },
  smallActionTextCompact: { fontSize: 9.2, flexShrink: 1 },
  emptyBox: { alignItems: 'center', paddingVertical: 34, paddingHorizontal: 16 },
  emptyTitle: { color: COLORS.navy, fontSize: 15, fontWeight: '900', marginTop: 9 },
  emptyText: { color: COLORS.muted, fontSize: 12, fontWeight: '700', marginTop: 5, textAlign: 'center', lineHeight: 18 },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  refreshBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.white, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6, marginBottom: 8 },
  refreshText: { color: COLORS.blue, fontSize: 10.5, fontWeight: '900' },
  messageBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.blueSoft, borderRadius: 12, padding: 10, marginBottom: 10, borderWidth: 1, borderColor: '#CFE5F7' },
  messageText: { flex: 1, marginLeft: 7, color: COLORS.navy, fontSize: 12, fontWeight: '800' },
  detailToggle: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, marginTop: 8, paddingVertical: 5 },
  detailToggleText: { color: COLORS.blue, fontSize: 11.5, fontWeight: '900' },
  detailsBox: { backgroundColor: COLORS.bg, borderRadius: 12, borderWidth: 1, borderColor: COLORS.line, padding: 10, marginTop: 6 },
  detailLine: { marginBottom: 7 },
  detailLabel: { color: COLORS.muted, fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
  detailValue: { color: COLORS.text, fontSize: 12.3, fontWeight: '800', marginTop: 2 },
  noteInput: { borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.bg, borderRadius: 12, padding: 10, color: COLORS.text, minHeight: 68, marginTop: 10, textAlignVertical: 'top', fontSize: 12, fontWeight: '700' },
  lockedBox: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.bg, borderRadius: 10, padding: 9, marginTop: 10 },
  lockedText: { flex: 1, color: COLORS.muted, fontSize: 11.5, fontWeight: '800' },
  approvedStatusBox: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: COLORS.bg, borderRadius: 10, padding: 9, marginTop: 10, borderWidth: 1, borderColor: COLORS.line },
  approvedStatusText: { flex: 1, fontSize: 11.5, fontWeight: '900', lineHeight: 17 },
  toast: { position: 'absolute', left: 18, right: 18, bottom: 20, backgroundColor: COLORS.navy, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', zIndex: 50 },
  toastText: { color: COLORS.white, fontSize: 13, fontWeight: '800' },
});
