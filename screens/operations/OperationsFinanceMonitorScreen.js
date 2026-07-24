import React, { useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { OperationsShell, PageTitle, SectionTitle, COLORS, SHADOW } from './OperationsShared';
import { useApp } from '../../context/AppContext';

function parseAmount(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const number = Number(String(value || '').replace(/,/g, '').replace(/[^\d.]/g, ''));
  return Number.isFinite(number) ? number : 0;
}

function formatAmount(value, fallback = '₹0') {
  const amount = parseAmount(value);
  if (!amount) return fallback;
  return `₹${amount.toLocaleString('en-IN')}`;
}

function normalize(value = '') {
  return String(value || '').trim().toUpperCase();
}

function shortDate(value) {
  const parsed = new Date(value || Date.now());
  if (Number.isNaN(parsed.getTime())) return 'Today';
  return parsed.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function isBookingCollected(booking = {}) {
  const status = normalize(booking.status || booking.bookingStatus);
  const paymentStatus = normalize(booking.paymentStatus);
  const collected = parseAmount(booking.collectedAmount || booking.acceptedAmount);
  return collected > 0 || status === 'BOOKED' || status === 'CONFIRMED' || paymentStatus === 'VERIFIED' || paymentStatus === '10_PERCENT_VERIFIED';
}

function collectionLabel(booking = {}) {
  if (isBookingCollected(booking)) return 'Received';
  const paymentStatus = normalize(booking.paymentStatus);
  const status = normalize(booking.status || booking.bookingStatus);
  if (paymentStatus.includes('WAIT') || paymentStatus.includes('PENDING') || paymentStatus.includes('AWAITING') || status.includes('WAIT') || status.includes('PENDING')) {
    return 'Wait for confirmation';
  }
  if (paymentStatus.includes('REJECT') || status.includes('REJECT')) return 'Rejected';
  return 'Wait for confirmation';
}

function getBookingPaymentStatus(booking = {}) {
  const label = collectionLabel(booking);
  return label === 'Received' ? 'Approved / Collected' : label;
}

function buildFinanceRows(app) {
  const rows = [];

  (app.bookings || []).forEach(booking => {
    const amount = parseAmount(booking.paidAmount || booking.amount || booking.bookingAmount || booking.tenPercentAmount);
    const collectedAmount = isBookingCollected(booking) ? parseAmount(booking.collectedAmount || booking.acceptedAmount || amount) : 0;
    const pendingAmount = Math.max(amount - collectedAmount, 0);
    const paymentStatusNorm = normalize(booking.paymentStatus);
    const notPaidYet = paymentStatusNorm === 'NOT_STARTED' && !booking.razorpayPaymentId;
    const hasPayment = !notPaidYet && (amount > 0 || booking.razorpayPaymentId || paymentStatusNorm.includes('PAID') || paymentStatusNorm.includes('VERIFIED'));
    if (!hasPayment) return;

    rows.push({
      id: booking.razorpayPaymentId || booking.transactionId || booking.referenceNumber || booking.id,
      bookingId: booking.id || booking.bookingId,
      customerName: booking.customerName || booking.name || booking.customer?.name || 'Customer',
      ventureName: booking.ventureName || booking.projectName || 'Selected Venture',
      unitNumber: booking.unitNumber || booking.unitNo || '-',
      amount,
      collectedAmount,
      pendingAmount,
      mode: booking.paymentMethod || booking.paymentMode || booking.mode || 'Razorpay Test',
      gateway: booking.paymentGateway || booking.gateway || 'RAZORPAY_TEST_DUMMY',
      transactionId: booking.razorpayPaymentId || booking.transactionId || booking.referenceNumber || '-',
      status: getBookingPaymentStatus(booking),
      amountCollectionStatus: booking.amountCollectionStatus || collectionLabel(booking),
      date: booking.paidAt || booking.paymentDate || booking.createdAt || booking.updatedAt,
      source: 'booking',
    });
  });

  (app.payments || []).forEach(payment => {
    rows.push({
      id: payment.id || payment.paymentId || payment.transactionId,
      bookingId: payment.bookingId || '-',
      customerName: payment.customerName || payment.customer?.name || 'Customer',
      ventureName: payment.ventureName || payment.projectName || 'Booking Payment',
      unitNumber: payment.unitNumber || '-',
      amount: parseAmount(payment.amount || payment.paidAmount),
      collectedAmount: normalize(payment.status || payment.paymentStatus).includes('VERIFIED') || normalize(payment.status || payment.paymentStatus).includes('APPROVED') ? parseAmount(payment.amount || payment.paidAmount) : 0,
      pendingAmount: normalize(payment.status || payment.paymentStatus).includes('VERIFIED') || normalize(payment.status || payment.paymentStatus).includes('APPROVED') ? 0 : parseAmount(payment.amount || payment.paidAmount),
      mode: payment.paymentMethod || payment.paymentMode || payment.mode || 'Razorpay Test',
      gateway: payment.gateway || payment.paymentGateway || 'RAZORPAY_TEST_DUMMY',
      transactionId: payment.transactionId || payment.referenceNumber || payment.razorpayPaymentId || '-',
      status: normalize(payment.paymentStatus).includes('AWAITING') ? 'Pending Approval' : (payment.status || payment.paymentStatus || 'Paid'),
      date: payment.paymentDate || payment.createdAt || payment.updatedAt,
      source: 'payment',
    });
  });

  const map = new Map();
  rows.forEach(row => {
    const key = row.id || `${row.bookingId}-${row.amount}`;
    const old = map.get(key);
    if (!old || row.source === 'booking') map.set(key, row);
  });

  return Array.from(map.values()).filter(row => row.amount > 0).sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
}

function statusColor(status = '') {
  const value = normalize(status);
  if (value.includes('APPROVED') || value.includes('PAID') || value.includes('VERIFIED')) return COLORS.green;
  if (value.includes('REJECT')) return COLORS.red;
  return COLORS.orange;
}

export default function OperationsFinanceMonitorScreen({ navigation }) {
  const app = useApp();

  const collections = useMemo(() => buildFinanceRows(app), [app.bookings, app.payments]);
  const total = collections.reduce((sum, row) => sum + parseAmount(row.collectedAmount), 0);
  const approved = collections.reduce((sum, row) => sum + parseAmount(row.collectedAmount), 0);
  const pending = collections.reduce((sum, row) => sum + parseAmount(row.pendingAmount), 0);
  const razorpayCount = collections.filter(row => normalize(row.mode).includes('RAZORPAY') || normalize(row.gateway).includes('RAZORPAY')).length;

  const stats = [
    { label: 'Collected Amount', value: formatAmount(total), icon: 'wallet-outline', color: COLORS.green, bg: COLORS.greenSoft },
    { label: 'Approved Revenue', value: formatAmount(approved), icon: 'shield-checkmark-outline', color: COLORS.blue, bg: COLORS.blueSoft },
    { label: 'Wait Confirmation', value: formatAmount(pending), icon: 'time-outline', color: COLORS.orange, bg: COLORS.orangeSoft },
    { label: 'Razorpay Payments', value: String(razorpayCount), icon: 'card-outline', color: COLORS.purple, bg: COLORS.purpleSoft },
  ];

  return (
    <OperationsShell navigation={navigation} active="Systems">
      <PageTitle
        title="Finance Monitor"
        subtitle="Real-time booking payment collections from customer Razorpay test checkout."
      />

      <View style={styles.statsRow}>
        {stats.map(stat => (
          <View key={stat.label} style={styles.statCard}>
            <View style={[styles.statIconContainer, { backgroundColor: stat.bg }]}>
              <Ionicons name={stat.icon} size={22} color={stat.color} />
            </View>
            <Text style={styles.statLabel} numberOfLines={1}>{stat.label}</Text>
            <Text style={[styles.statValue, { color: stat.color }]} numberOfLines={1}>{stat.value}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.historySectionLabel}>FINANCE HISTORY</Text>
      <TouchableOpacity
        activeOpacity={0.86}
        style={styles.historyCard}
        onPress={() => navigation?.navigate?.('OperationsFinanceMonthlyHistory')}
      >
        <View style={styles.historyIcon}>
          <Ionicons name="calendar-number-outline" size={27} color={COLORS.teal} />
        </View>
        <View style={styles.historyTextWrap}>
          <Text style={styles.historyTitle}>Monthly Finance History</Text>
          <Text style={styles.historyText}>
            View saved daily transactions, approved amounts, pending payments, rejected payments, and monthly totals.
          </Text>
          <Text style={styles.historyHint}>Open monthly history</Text>
        </View>
        <Ionicons name="chevron-forward" size={21} color={COLORS.muted} />
      </TouchableOpacity>

      <SectionTitle title="Booking Payment Collections" />
      <View style={styles.listCard}>
        {collections.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="wallet-outline" size={30} color={COLORS.muted} />
            <Text style={styles.emptyTitle}>No booking payments yet</Text>
            <Text style={styles.emptyText}>Customer Razorpay test payments will appear here after booking checkout.</Text>
          </View>
        ) : collections.map((item, index) => {
          const color = statusColor(item.status);
          return (
            <TouchableOpacity key={`${item.id}-${index}`} activeOpacity={0.85} style={[styles.listItem, index !== collections.length - 1 && styles.listDivider]}>
              <View style={[styles.listIconWrap, { backgroundColor: color + '18' }]}>
                <Ionicons name="receipt-outline" size={19} color={color} />
              </View>
              <View style={styles.txInfo}>
                <Text style={styles.txTitle} numberOfLines={1}>{item.customerName}</Text>
                <Text style={styles.txDesc} numberOfLines={1}>{item.bookingId} • {item.ventureName} • Unit {item.unitNumber}</Text>
                <Text style={styles.txRef} numberOfLines={1}>{item.mode} • {item.transactionId}</Text>
              </View>
              <View style={styles.txRight}>
                <Text style={styles.txValueText}>{formatAmount(item.amount)}</Text>
                <View style={[styles.statusPill, { backgroundColor: color + '15' }]}>
                  <Text style={[styles.statusText, { color }]}>{item.status}</Text>
                </View>
                <Text style={styles.dateText}>{shortDate(item.date)}</Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      <SectionTitle title="Finance Notes" />
      <View style={styles.noteCard}>
        <Ionicons name="information-circle-outline" size={22} color={COLORS.blue} />
        <Text style={styles.noteText}>
          Razorpay paid booking requests stay in Wait for confirmation. The amount is added to Collected Amount only after Operations Head approves the booking.
        </Text>
      </View>
    </OperationsShell>
  );
}

const styles = StyleSheet.create({
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 22,
  },
  statCard: {
    width: '48%',
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.line,
    marginBottom: 12,
    ...SHADOW,
  },
  statIconContainer: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  statLabel: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
  },
  statValue: {
    fontSize: 20,
    fontWeight: '900',
    marginTop: 4,
  },
  historySectionLabel: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.1,
    marginBottom: 10,
  },
  historyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    marginBottom: 4,
    borderRadius: 19,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: '#CBEDEA',
    ...SHADOW,
  },
  historyIcon: {
    width: 54,
    height: 54,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E8F8F6',
  },
  historyTextWrap: {
    flex: 1,
    marginLeft: 13,
    paddingRight: 8,
  },
  historyTitle: {
    color: COLORS.navy,
    fontSize: 15,
    fontWeight: '900',
  },
  historyText: {
    color: COLORS.text,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 4,
  },
  historyHint: {
    color: COLORS.teal,
    fontSize: 10,
    fontWeight: '900',
    marginTop: 7,
  },
  listCard: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: 14,
    marginBottom: 24,
    ...SHADOW,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
  },
  listDivider: {
    borderBottomWidth: 1,
    borderBottomColor: '#F0F3F8',
  },
  listIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  txInfo: {
    flex: 1,
    paddingRight: 8,
  },
  txTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: COLORS.navy,
  },
  txDesc: {
    fontSize: 11,
    color: COLORS.text,
    marginTop: 2,
    fontWeight: '600',
  },
  txRef: {
    fontSize: 10.5,
    color: COLORS.muted,
    marginTop: 2,
    fontWeight: '600',
  },
  txRight: {
    alignItems: 'flex-end',
  },
  txValueText: {
    fontSize: 13.5,
    fontWeight: '900',
    color: COLORS.navy,
  },
  statusPill: {
    marginTop: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 10.5,
    fontWeight: '900',
  },
  dateText: {
    marginTop: 4,
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: '700',
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 34,
  },
  emptyTitle: {
    marginTop: 8,
    color: COLORS.navy,
    fontWeight: '900',
    fontSize: 16,
  },
  emptyText: {
    marginTop: 5,
    color: COLORS.text,
    textAlign: 'center',
    fontSize: 12,
    lineHeight: 18,
  },
  noteCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.line,
    ...SHADOW,
  },
  noteText: {
    flex: 1,
    marginLeft: 9,
    color: COLORS.text,
    fontWeight: '700',
    fontSize: 12.5,
    lineHeight: 19,
  },
});
