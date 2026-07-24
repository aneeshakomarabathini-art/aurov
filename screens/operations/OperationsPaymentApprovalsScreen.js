import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Text,
  TouchableOpacity,
  View,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../../context/AppContext';
import { listAllBookings, approveBooking, rejectBooking } from '../../api/realEstateApi';
import { OperationsShell, PageTitle, SectionTitle, COLORS, SHADOW } from './OperationsShared';

function clean(value, fallback = '') {
  const text = String(value ?? '').trim();
  return text || fallback;
}

function parseAmount(value) {
  const number = Number(String(value ?? 0).replace(/[^0-9.]/g, ''));
  return Number.isFinite(number) ? number : 0;
}

function formatAmount(value, fallback = '₹0') {
  const amount = parseAmount(value);
  if (!amount) return fallback;
  return `₹${amount.toLocaleString('en-IN')}`;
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

function bookingKey(row = {}, index = 0) {
  return clean(row.bookingId || row.id || row.requestId || row.reservationId, `booking-${index}`);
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

// Keep the approval queue in request-time order. Status updates must not move an
// older payment above a newer payment request.
function paymentApprovalTime(row = {}) {
  const candidates = [
    row.paymentUpdatedAt,
    row.paidAt,
    row.paymentDate,
    row.transactionDate,
    row.createdAt,
    row.bookingDate,
    row.requestedAt,
    row.updatedAt,
  ];

  for (const value of candidates) {
    const time = epoch(value);
    if (time) return time;
  }

  return timestampFromId(bookingKey(row));
}

function uniqueByBooking(rows = []) {
  const map = new Map();
  rows.filter(Boolean).forEach((row, index) => {
    const key = bookingKey(row, index);
    const old = map.get(key);
    if (!old) {
      map.set(key, row);
      return;
    }
    const oldTime = new Date(old.updatedAt || old.createdAt || 0).getTime() || 0;
    const newTime = new Date(row.updatedAt || row.createdAt || 0).getTime() || 0;
    map.set(key, newTime >= oldTime ? { ...old, ...row } : { ...row, ...old });
  });
  return Array.from(map.values()).sort((a, b) => {
    const timeDifference = paymentApprovalTime(b) - paymentApprovalTime(a);
    if (timeDifference !== 0) return timeDifference;
    return bookingKey(b).localeCompare(bookingKey(a));
  });
}

function paymentStatusText(booking = {}) {
  return String([
    booking.status,
    booking.bookingStatus,
    booking.paymentStatus,
    booking.amountCollectionStatus,
    booking.collectionStatus,
    booking.followUpStatus,
  ].filter(Boolean).join(' ')).toUpperCase();
}

function isPaymentApprovalBooking(booking = {}) {
  const statusText = paymentStatusText(booking);
  const paidAmount = parseAmount(booking.paidAmount || booking.amount || booking.bookingAmount || booking.tenPercentAmount || booking.tokenAmount);
  const collectedAmount = parseAmount(booking.collectedAmount || booking.acceptedAmount);
  const hasRazorpayPayment = !!clean(booking.razorpayPaymentId || booking.paymentId || booking.referenceNumber || booking.transactionId, '');
  const hasPaidStatus =
    statusText.includes('WAIT_FOR_OPERATIONS_CONFIRMATION') ||
    statusText.includes('WAITING_OPERATIONS_CONFIRMATION') ||
    statusText.includes('PAYMENT_PAID') ||
    statusText.includes('PAYMENT VERIFICATION') ||
    statusText.includes('VERIFIED') ||
    statusText.includes('PAID') ||
    statusText.includes('COLLECTED') ||
    statusText.includes('BOOKED') ||
    statusText.includes('CONFIRMED') ||
    statusText.includes('REJECTED');

  return (paidAmount > 0 || hasRazorpayPayment) && hasPaidStatus && !(paidAmount === 0 && collectedAmount === 0);
}

function isPaymentFinal(booking = {}) {
  const statusText = paymentStatusText(booking);
  const collectedAmount = parseAmount(booking.collectedAmount || booking.acceptedAmount);
  return collectedAmount > 0 || statusText.includes('BOOKED') || statusText.includes('CONFIRMED') || statusText.includes('REJECTED');
}

function isPaymentPending(booking = {}) {
  const statusText = paymentStatusText(booking);
  const collectedAmount = parseAmount(booking.collectedAmount || booking.acceptedAmount);
  if (statusText.includes('REJECTED')) return false;
  if (collectedAmount > 0 || statusText.includes('BOOKED') || statusText.includes('CONFIRMED') || statusText.includes('COLLECTED')) return false;
  return isPaymentApprovalBooking(booking);
}

function paymentMeta(booking = {}) {
  const statusText = paymentStatusText(booking);
  const collectedAmount = parseAmount(booking.collectedAmount || booking.acceptedAmount);

  if (statusText.includes('REJECTED')) {
    return { label: 'Rejected', color: COLORS.red, bg: COLORS.redSoft, icon: 'close-circle-outline' };
  }

  if (collectedAmount > 0 || statusText.includes('BOOKED') || statusText.includes('CONFIRMED') || statusText.includes('COLLECTED')) {
    return { label: 'Approved & Collected', color: COLORS.green, bg: COLORS.greenSoft, icon: 'checkmark-circle-outline' };
  }

  return { label: 'Waiting Approval', color: COLORS.orange, bg: COLORS.orangeSoft, icon: 'card-outline' };
}

export default function OperationsPaymentApprovalsScreen({ navigation }) {
  const app = useApp();
  const [toast, setToast] = useState('');
  const [loading, setLoading] = useState(false);
  const [remoteBookings, setRemoteBookings] = useState([]);
  const [actionId, setActionId] = useState('');
  const [message, setMessage] = useState('');

  const paymentApprovalRequests = useMemo(() => {
    const appBookings = Array.isArray(app.bookings) ? app.bookings : [];
    return uniqueByBooking([...remoteBookings, ...appBookings]).filter(isPaymentApprovalBooking);
  }, [remoteBookings, app.bookings]);

  const pendingCount = paymentApprovalRequests.filter(isPaymentPending).length;
  const approvedCount = paymentApprovalRequests.filter(item => !isPaymentPending(item) && !paymentStatusText(item).includes('REJECTED')).length;
  const rejectedCount = paymentApprovalRequests.filter(item => paymentStatusText(item).includes('REJECTED')).length;

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setMessage('');
    try {
      const result = await listAllBookings();
      if (!result.ok) {
        setMessage(result.message || 'Unable to load payment approvals.');
        setRemoteBookings([]);
        return;
      }
      setRemoteBookings(Array.isArray(result.data) ? result.data : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = navigation?.addListener?.('focus', loadPayments);
    loadPayments();
    return unsubscribe;
  }, [navigation, loadPayments]);

  const showToast = messageText => {
    setToast(messageText);
    setTimeout(() => setToast(''), 1700);
  };

  const updatePaymentApproval = async (booking, decision) => {
    const id = bookingKey(booking);
    if (!id) {
      Alert.alert('Payment Approval', 'Booking ID missing. Please refresh payment approvals.');
      return;
    }

    setActionId(`${decision}-${id}`);
    try {
      const payload = {
        remarks: decision === 'approve'
          ? 'Payment approved by Operation Head / Managing Director. Amount moved to collected amount.'
          : 'Payment rejected by Operation Head / Managing Director.',
      };
      const result = decision === 'approve'
        ? await approveBooking(id, payload)
        : await rejectBooking(id, payload);

      if (!result.ok) {
        Alert.alert('Payment Approval Failed', result.message || 'Unable to update payment approval.');
        return;
      }

      const updated = result.data || {};
      setRemoteBookings(current => {
        const exists = current.some(row => bookingKey(row) === id);
        const rows = current.map(row => bookingKey(row) === id ? { ...row, ...updated } : row);
        return exists ? rows : [updated, ...rows];
      });
      await app.refreshFromBackend?.().catch(() => {});
      await loadPayments();
      if (decision === 'approve') {
        showToast('Payment approved. Upload customer documents now.');
        navigation.navigate('OperationAllBooking', { openUploadBookingId: id });
      } else {
        showToast('Payment rejected and booking released');
      }
    } finally {
      setActionId('');
    }
  };

  return (
    <OperationsShell navigation={navigation} active="">
      <PageTitle
        title="Payment Approvals"
        subtitle="Approve customer Razorpay payment confirmations here. After approval, upload the customer documents immediately; download requests remain in Admin Approvals."
      />

      <View style={styles.statsRow}>
        <StatCard label="Pending" value={pendingCount} icon="time-outline" color={COLORS.orange} bg={COLORS.orangeSoft} />
        <StatCard label="Approved" value={approvedCount} icon="checkmark-circle-outline" color={COLORS.green} bg={COLORS.greenSoft} />
        <StatCard label="Rejected" value={rejectedCount} icon="close-circle-outline" color={COLORS.red} bg={COLORS.redSoft} />
      </View>

      <View style={styles.infoBox}>
        <Ionicons name="information-circle-outline" size={17} color={COLORS.blue} />
        <Text style={styles.infoText}>
          Paid amount is shown here as waiting. It becomes collected amount only after Operation Head / MD approval.
        </Text>
      </View>

      <View style={styles.sectionHeaderRow}>
        <SectionTitle title="Customer Payment Approvals" />
        <TouchableOpacity activeOpacity={0.8} onPress={loadPayments} style={styles.refreshBtn}>
          <Ionicons name="refresh-outline" size={16} color={COLORS.blue} />
          <Text style={styles.refreshText}>Refresh</Text>
        </TouchableOpacity>
      </View>

      {message ? (
        <View style={styles.messageBox}>
          <Ionicons name="warning-outline" size={17} color={COLORS.orange} />
          <Text style={styles.messageText}>{message}</Text>
        </View>
      ) : null}

      <View style={styles.listCard}>
        {loading ? (
          <View style={styles.emptyBox}>
            <ActivityIndicator color={COLORS.navy} />
            <Text style={styles.emptyText}>Loading payment approvals...</Text>
          </View>
        ) : null}

        {!loading && paymentApprovalRequests.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="card-outline" size={34} color={COLORS.muted} />
            <Text style={styles.emptyTitle}>No payment approvals</Text>
            <Text style={styles.emptyText}>
              Razorpay paid bookings waiting for Operation Head / MD confirmation will appear here.
            </Text>
          </View>
        ) : null}

        {!loading && paymentApprovalRequests.map((booking, index) => {
          const id = bookingKey(booking, index);
          const meta = paymentMeta(booking);
          const locked = isPaymentFinal(booking);
          const paidAmount = booking.paidAmount || booking.amount || booking.bookingAmount || booking.tenPercentAmount || booking.tokenAmount;
          const collectedAmount = booking.collectedAmount || booking.acceptedAmount;
          const actionLoading = actionId.endsWith(`-${id}`);

          return (
            <View key={`${id}-${index}`} style={[styles.requestRow, index !== paymentApprovalRequests.length - 1 && styles.divider]}>
              <View style={[styles.requestIcon, { backgroundColor: meta.bg }]}> 
                <Ionicons name={meta.icon} size={18} color={meta.color} />
              </View>

              <View style={styles.requestInfo}>
                <Text style={styles.requestTitle} numberOfLines={1}>{bookingLabel(booking)}</Text>
                <Text style={styles.requestMeta} numberOfLines={1}>{clean(booking.customerName || booking.name, 'Customer')} • {clean(booking.unitNumber || booking.unitLabel, 'Unit')}</Text>
                <Text style={styles.requestSub} numberOfLines={1}>Paid Amount: {formatAmount(paidAmount, 'Not paid')}</Text>
                <Text style={styles.requestSub} numberOfLines={1}>Collected Amount: {formatAmount(collectedAmount, '₹0 - waiting')}</Text>
                <Text style={styles.requestSub} numberOfLines={1}>Transaction: {clean(booking.razorpayPaymentId || booking.transactionId || booking.referenceNumber, 'Not available')}</Text>
                <Text style={styles.requestSub} numberOfLines={1}>Updated: {formatDate(booking.updatedAt || booking.createdAt)}</Text>

                {!locked ? (
                  <View style={styles.buttonRow}>
                    <SmallAction
                      label={actionLoading && actionId.startsWith('approve') ? 'Approving...' : 'Approve Payment'}
                      icon="checkmark-circle-outline"
                      color={COLORS.green}
                      disabled={actionLoading}
                      onPress={() => updatePaymentApproval(booking, 'approve')}
                    />
                    <SmallAction
                      label={actionLoading && actionId.startsWith('reject') ? 'Rejecting...' : 'Reject'}
                      icon="close-circle-outline"
                      color={COLORS.red}
                      disabled={actionLoading}
                      onPress={() => updatePaymentApproval(booking, 'reject')}
                    />
                  </View>
                ) : (
                  <View style={styles.lockedBox}>
                    <Ionicons name="lock-closed-outline" size={15} color={COLORS.muted} />
                    <Text style={styles.lockedText}>Final payment decision completed. This payment is view-only.</Text>
                  </View>
                )}
              </View>

              <View style={[styles.statusPill, { backgroundColor: meta.bg }]}> 
                <Text style={[styles.statusText, { color: meta.color }]}>{meta.label}</Text>
              </View>
            </View>
          );
        })}
      </View>

      {toast ? <View style={styles.toast}><Text style={styles.toastText}>{toast}</Text></View> : null}
    </OperationsShell>
  );
}

function StatCard({ label, value, icon, color, bg }) {
  return (
    <View style={styles.statCard}>
      <View style={[styles.statIcon, { backgroundColor: bg }]}> 
        <Ionicons name={icon} size={18} color={color} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel} numberOfLines={1}>{label}</Text>
    </View>
  );
}

function SmallAction({ label, icon, color, onPress, disabled }) {
  return (
    <TouchableOpacity activeOpacity={0.86} disabled={disabled} style={[styles.smallAction, { borderColor: color }, disabled && styles.disabled]} onPress={onPress}>
      <Ionicons name={icon} size={13} color={color} />
      <Text style={[styles.smallActionText, { color }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  statsRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 14 },
  statCard: { width: '31.5%', backgroundColor: COLORS.white, borderRadius: 14, borderWidth: 1, borderColor: COLORS.line, padding: 10, alignItems: 'center', ...SHADOW },
  statIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', marginBottom: 5 },
  statValue: { color: COLORS.navy, fontSize: 17, fontWeight: '900' },
  statLabel: { color: COLORS.text, fontSize: 9.5, fontWeight: '800', textAlign: 'center', marginTop: 3 },
  infoBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.blueSoft, borderRadius: 12, padding: 10, marginBottom: 10, borderWidth: 1, borderColor: '#CFE5F7' },
  infoText: { flex: 1, marginLeft: 7, color: COLORS.navy, fontSize: 12, fontWeight: '800', lineHeight: 18 },
  listCard: { backgroundColor: COLORS.white, borderRadius: 16, borderWidth: 1, borderColor: COLORS.line, paddingHorizontal: 12, marginBottom: 16, ...SHADOW },
  requestRow: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 14 },
  divider: { borderBottomWidth: 1, borderBottomColor: '#F0F3F8' },
  requestIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  requestInfo: { flex: 1 },
  requestTitle: { color: COLORS.navy, fontSize: 13.5, fontWeight: '900' },
  requestMeta: { color: COLORS.text, fontSize: 11.5, fontWeight: '800', marginTop: 4 },
  requestSub: { color: COLORS.muted, fontSize: 10.8, fontWeight: '700', marginTop: 4, lineHeight: 16 },
  statusPill: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 5, marginLeft: 8, maxWidth: 96 },
  statusText: { fontSize: 9.5, fontWeight: '900', textAlign: 'center' },
  buttonRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 10 },
  smallAction: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: COLORS.white },
  smallActionText: { fontSize: 10.5, fontWeight: '900' },
  disabled: { opacity: 0.55 },
  emptyBox: { alignItems: 'center', paddingVertical: 34, paddingHorizontal: 16 },
  emptyTitle: { color: COLORS.navy, fontSize: 15, fontWeight: '900', marginTop: 9 },
  emptyText: { color: COLORS.muted, fontSize: 12, fontWeight: '700', marginTop: 5, textAlign: 'center', lineHeight: 18 },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  refreshBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.white, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6, marginBottom: 8 },
  refreshText: { color: COLORS.blue, fontSize: 10.5, fontWeight: '900' },
  messageBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.orangeSoft, borderRadius: 12, padding: 10, marginBottom: 10, borderWidth: 1, borderColor: '#F7DEC4' },
  messageText: { flex: 1, marginLeft: 7, color: COLORS.navy, fontSize: 12, fontWeight: '800' },
  lockedBox: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.bg, borderRadius: 10, padding: 9, marginTop: 10 },
  lockedText: { flex: 1, color: COLORS.muted, fontSize: 11.5, fontWeight: '800' },
  toast: { position: 'absolute', left: 18, right: 18, bottom: 20, backgroundColor: COLORS.navy, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', zIndex: 50 },
  toastText: { color: COLORS.white, fontSize: 13, fontWeight: '800' },
});
