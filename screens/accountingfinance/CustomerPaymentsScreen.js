import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import { FinanceShell, PageTitle, COLORS, SHADOW } from './FinanceShared';
import { listPayments } from '../../api/paymentsApi';

function parseAmount(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const number = Number(String(value || '').replace(/,/g, '').replace(/[^\d.]/g, ''));
  return Number.isFinite(number) ? number : 0;
}

function formatAmount(value) {
  return `₹${parseAmount(value).toLocaleString('en-IN')}`;
}

function normalize(value = '') {
  return String(value || '').trim().toUpperCase();
}

function shortDate(value) {
  const parsed = value ? new Date(value) : null;
  if (!parsed || Number.isNaN(parsed.getTime())) return 'Date unavailable';
  return parsed.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function paymentLabel(status = '') {
  const value = normalize(status);
  if (value === 'APPROVED' || value === 'FULL_PAYMENT_RECORDED') return 'Approved';
  if (value === 'REJECTED' || value === 'FAILED') return 'Rejected';
  if (value === 'PENDING_OPERATIONS_APPROVAL') return 'Pending OH/MD';
  if (value === 'ORDER_CREATED') return 'Checkout Started';
  return value ? value.replace(/_/g, ' ') : 'Pending';
}

function statusGroup(status = '') {
  const value = normalize(status);
  if (value === 'APPROVED' || value === 'FULL_PAYMENT_RECORDED') return 'Approved';
  if (value === 'REJECTED' || value === 'FAILED') return 'Rejected';
  return 'Pending';
}

function statusColor(status = '') {
  const group = statusGroup(status);
  if (group === 'Approved') return COLORS.green;
  if (group === 'Rejected') return COLORS.red;
  return COLORS.orange;
}

function normalizePayment(payment = {}) {
  const amount = parseAmount(payment.amount || payment.paidAmount);
  const status = payment.status || payment.paymentStatus || 'PENDING_OPERATIONS_APPROVAL';
  return {
    ...payment,
    id: payment.transactionId || payment.id || payment.razorpayPaymentId || payment.razorpayOrderId,
    transactionId: payment.transactionId || payment.id,
    bookingId: payment.bookingId || 'Not available',
    customerName: payment.customerName || payment.name || 'Customer',
    project: [payment.ventureName, payment.unitNumber].filter(Boolean).join(' • ') || 'Booking payment',
    referenceNumber: payment.razorpayPaymentId || payment.referenceNumber || payment.razorpayOrderId || payment.transactionId || 'Not available',
    amount,
    paymentMode: payment.paymentMode || payment.mode || payment.paymentGateway || 'Razorpay',
    status,
    createdAt: payment.createdAt || payment.updatedAt || payment.approvedAt,
    collectedAmount: statusGroup(status) === 'Approved' ? amount : 0,
    pendingAmount: statusGroup(status) === 'Pending' ? amount : 0,
  };
}

const FILTERS = ['All', 'Approved', 'Pending', 'Rejected'];

export default function CustomerPaymentsScreen({ navigation }) {
  const [payments, setPayments] = useState([]);
  const [activeFilter, setActiveFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadPayments = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    else setLoading(true);

    const result = await listPayments();
    if (result?.ok) {
      const rows = (Array.isArray(result.data) ? result.data : [])
        .map(normalizePayment)
        .filter(item => item.id)
        .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
      setPayments(rows);
      setError('');
    } else {
      setError(result?.message || 'Unable to load payment transactions.');
    }

    setLoading(false);
    setRefreshing(false);
  }, []);

  useFocusEffect(useCallback(() => { loadPayments(); }, [loadPayments]));

  const filteredPayments = useMemo(() => {
    const term = search.trim().toLowerCase();
    return payments.filter(payment => {
      const matchesFilter = activeFilter === 'All' || statusGroup(payment.status) === activeFilter;
      if (!matchesFilter) return false;
      if (!term) return true;
      return [
        payment.customerName,
        payment.bookingId,
        payment.transactionId,
        payment.referenceNumber,
        payment.project,
      ].some(value => String(value || '').toLowerCase().includes(term));
    });
  }, [payments, activeFilter, search]);

  return (
    <FinanceShell navigation={navigation} active="Payments">
      <PageTitle
        title="Payment Transactions"
        subtitle="View each customer payment separately. Reports and totals are available only in the Reports tab."
      />

      <View style={styles.toolbar}>
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={18} color={COLORS.muted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search customer, booking or reference"
            placeholderTextColor={COLORS.muted}
            style={styles.searchInput}
          />
        </View>
        <TouchableOpacity style={styles.refreshButton} onPress={() => loadPayments(true)} disabled={refreshing}>
          {refreshing ? <ActivityIndicator size="small" color={COLORS.teal} /> : <Ionicons name="refresh-outline" size={20} color={COLORS.teal} />}
        </TouchableOpacity>
      </View>

      <View style={styles.filterRow}>
        {FILTERS.map((filter, index) => (
          <TouchableOpacity
            key={filter}
            style={[styles.filterButton, index < FILTERS.length - 1 && styles.filterSpacing, activeFilter === filter && styles.filterButtonActive]}
            onPress={() => setActiveFilter(filter)}
          >
            <Text style={[styles.filterText, activeFilter === filter && styles.filterTextActive]} numberOfLines={1}>{filter}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.resultHeader}>
        <Text style={styles.resultTitle}>Transactions</Text>
        <Text style={styles.resultCount}>{filteredPayments.length} record{filteredPayments.length === 1 ? '' : 's'}</Text>
      </View>

      {loading ? (
        <View style={styles.stateBox}>
          <ActivityIndicator size="large" color={COLORS.teal} />
          <Text style={styles.stateText}>Loading payment ledger...</Text>
        </View>
      ) : error ? (
        <View style={styles.stateBox}>
          <Ionicons name="alert-circle-outline" size={30} color={COLORS.red} />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={() => loadPayments()}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : filteredPayments.length === 0 ? (
        <View style={styles.stateBox}>
          <Ionicons name="receipt-outline" size={34} color={COLORS.muted} />
          <Text style={styles.stateTitle}>No matching payments</Text>
          <Text style={styles.stateText}>Payment transactions will appear here after checkout.</Text>
        </View>
      ) : (
        filteredPayments.map(payment => {
          const color = statusColor(payment.status);
          return (
            <TouchableOpacity
              key={payment.id}
              style={styles.paymentCard}
              activeOpacity={0.88}
              onPress={() => navigation.navigate('PaymentDetails', { payment })}
            >
              <View style={styles.paymentTopRow}>
                <View style={styles.customerAvatar}>
                  <Text style={styles.customerInitial}>{String(payment.customerName || 'C').slice(0, 1).toUpperCase()}</Text>
                </View>
                <View style={styles.customerInfo}>
                  <Text style={styles.customerName} numberOfLines={1}>{payment.customerName}</Text>
                  <Text style={styles.bookingText} numberOfLines={1}>Booking: {payment.bookingId}</Text>
                </View>
                <Text style={styles.amount}>{formatAmount(payment.amount)}</Text>
              </View>

              <View style={styles.projectRow}>
                <Ionicons name="business-outline" size={15} color={COLORS.teal} />
                <Text style={styles.projectText} numberOfLines={1}>{payment.project}</Text>
              </View>

              <View style={styles.referenceBox}>
                <View style={styles.referenceInfo}>
                  <Text style={styles.referenceLabel}>Transaction Reference</Text>
                  <Text style={styles.referenceValue} numberOfLines={1}>{payment.referenceNumber}</Text>
                </View>
                <View style={styles.modeInfo}>
                  <Text style={styles.referenceLabel}>Mode</Text>
                  <Text style={styles.modeValue} numberOfLines={1}>{payment.paymentMode}</Text>
                </View>
              </View>

              <View style={styles.cardFooter}>
                <Text style={styles.dateText}>{shortDate(payment.createdAt)}</Text>
                <View style={[styles.statusPill, { backgroundColor: `${color}15` }]}>
                  <Text style={[styles.statusText, { color }]}>{paymentLabel(payment.status)}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={COLORS.navy} />
              </View>
            </TouchableOpacity>
          );
        })
      )}
    </FinanceShell>
  );
}

const styles = StyleSheet.create({
  toolbar: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  searchBox: { flex: 1, minHeight: 48, borderRadius: 13, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.white, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 13 },
  searchInput: { flex: 1, marginLeft: 8, color: COLORS.navy, fontSize: 13, fontWeight: '700' },
  refreshButton: { width: 48, height: 48, marginLeft: 10, borderRadius: 13, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.white, alignItems: 'center', justifyContent: 'center' },
  filterRow: { flexDirection: 'row', marginBottom: 18 },
  filterButton: { flex: 1, minHeight: 38, borderRadius: 10, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.white, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  filterSpacing: { marginRight: 7 },
  filterButtonActive: { borderColor: COLORS.teal, backgroundColor: COLORS.greenSoft },
  filterText: { color: COLORS.muted, fontSize: 10.5, fontWeight: '800' },
  filterTextActive: { color: COLORS.teal },
  resultHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 11 },
  resultTitle: { color: COLORS.navy, fontSize: 17, fontWeight: '900' },
  resultCount: { color: COLORS.muted, fontSize: 11.5, fontWeight: '800' },
  stateBox: { minHeight: 230, backgroundColor: COLORS.white, borderRadius: 16, borderWidth: 1, borderColor: COLORS.line, alignItems: 'center', justifyContent: 'center', padding: 22, ...SHADOW },
  stateTitle: { marginTop: 10, color: COLORS.navy, fontSize: 15, fontWeight: '900' },
  stateText: { marginTop: 8, color: COLORS.muted, fontSize: 12.5, lineHeight: 18, fontWeight: '600', textAlign: 'center' },
  errorText: { marginTop: 9, color: COLORS.red, fontSize: 12.5, lineHeight: 18, fontWeight: '700', textAlign: 'center' },
  retryButton: { marginTop: 14, minWidth: 92, minHeight: 40, borderRadius: 10, backgroundColor: COLORS.teal, alignItems: 'center', justifyContent: 'center' },
  retryText: { color: COLORS.white, fontSize: 12.5, fontWeight: '900' },
  paymentCard: { backgroundColor: COLORS.white, borderRadius: 16, borderWidth: 1, borderColor: COLORS.line, padding: 15, marginBottom: 13, ...SHADOW },
  paymentTopRow: { flexDirection: 'row', alignItems: 'center' },
  customerAvatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.blueSoft, alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  customerInitial: { color: COLORS.blue, fontSize: 17, fontWeight: '900' },
  customerInfo: { flex: 1 },
  customerName: { color: COLORS.navy, fontSize: 14.5, fontWeight: '900' },
  bookingText: { marginTop: 3, color: COLORS.muted, fontSize: 11.5, fontWeight: '700' },
  amount: { color: COLORS.navy, fontSize: 16, fontWeight: '900', marginLeft: 8 },
  projectRow: { flexDirection: 'row', alignItems: 'center', marginTop: 13 },
  projectText: { flex: 1, marginLeft: 7, color: COLORS.text, fontSize: 12, fontWeight: '700' },
  referenceBox: { marginTop: 12, padding: 11, borderRadius: 12, backgroundColor: COLORS.bg, flexDirection: 'row' },
  referenceInfo: { flex: 1.35, paddingRight: 9 },
  modeInfo: { flex: 0.8 },
  referenceLabel: { color: COLORS.muted, fontSize: 9.5, fontWeight: '800', textTransform: 'uppercase' },
  referenceValue: { marginTop: 4, color: COLORS.navy, fontSize: 11.5, fontWeight: '800' },
  modeValue: { marginTop: 4, color: COLORS.teal, fontSize: 11.5, fontWeight: '900' },
  cardFooter: { flexDirection: 'row', alignItems: 'center', marginTop: 13 },
  dateText: { flex: 1, color: COLORS.muted, fontSize: 10.5, fontWeight: '700' },
  statusPill: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: 999, marginRight: 7 },
  statusText: { fontSize: 10, fontWeight: '900' },
});
