import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FinanceShell, PageTitle, COLORS, SHADOW } from './FinanceShared';

function amount(value) {
  if (typeof value === 'number') return value;
  const parsed = Number(String(value || '').replace(/,/g, '').replace(/[^\d.]/g, ''));
  return Number.isFinite(parsed) ? parsed : 0;
}

function money(value) {
  return `₹${amount(value).toLocaleString('en-IN')}`;
}

function dateText(value) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return 'Not available';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function PaymentDetailsScreen({ navigation, route }) {
  const payment = route?.params?.payment || {};
  const status = payment.status || payment.paymentStatus || 'Not available';
  const statusUpper = String(status).toUpperCase();
  const statusColor = statusUpper.includes('REJECT')
    ? COLORS.red
    : statusUpper.includes('RECEIVED') || statusUpper.includes('APPROVED') || statusUpper.includes('VERIFIED')
      ? COLORS.green
      : COLORS.orange;

  const rows = [
    { label: 'Booking ID', value: payment.bookingId || payment.id || 'Not available', icon: 'document-text-outline' },
    { label: 'Transaction Reference', value: payment.ref || payment.transactionId || payment.razorpayPaymentId || 'Not available', icon: 'receipt-outline' },
    { label: 'Customer', value: payment.name || payment.customerName || 'Not available', icon: 'person-outline' },
    { label: 'Project', value: payment.project || payment.ventureName || payment.projectName || 'Not available', icon: 'business-outline' },
    { label: 'Payment Mode', value: payment.mode || payment.paymentMode || payment.paymentMethod || 'Not available', icon: 'card-outline' },
    { label: 'Payment Date', value: dateText(payment.date || payment.paymentDate || payment.createdAt), icon: 'calendar-outline' },
  ];

  const totalAmount = amount(payment.amount || payment.paidAmount);
  const collectedAmount = amount(payment.collectedAmount);
  const pendingAmount = amount(payment.pendingAmount || Math.max(totalAmount - collectedAmount, 0));

  return (
    <FinanceShell navigation={navigation} active="Payments" showBack>
      <PageTitle title="Payment Details" subtitle="Customer booking payment information." />

      <View style={styles.summaryCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{String(payment.name || payment.customerName || 'C').slice(0, 1).toUpperCase()}</Text>
        </View>
        <View style={styles.summaryInfo}>
          <Text style={styles.customerName}>{payment.name || payment.customerName || 'Customer'}</Text>
          <Text style={styles.reference} numberOfLines={1}>{payment.ref || payment.bookingId || 'No reference'}</Text>
        </View>
        <View style={[styles.statusPill, { backgroundColor: `${statusColor}15` }]}>
          <Text style={[styles.statusText, { color: statusColor }]}>{status}</Text>
        </View>
      </View>

      <View style={styles.amountGrid}>
        <AmountCard label="Payment Amount" value={money(totalAmount)} color={COLORS.navy} icon="wallet-outline" />
        <AmountCard label="Approved / Collected" value={money(collectedAmount)} color={COLORS.green} icon="checkmark-circle-outline" />
        <AmountCard label="Pending" value={money(pendingAmount)} color={COLORS.orange} icon="time-outline" />
      </View>

      <Text style={styles.sectionTitle}>Transaction Information</Text>
      <View style={styles.detailsCard}>
        {rows.map((row, index) => (
          <View key={row.label} style={[styles.detailRow, index === rows.length - 1 && styles.noBorder]}>
            <View style={styles.detailIcon}>
              <Ionicons name={row.icon} size={18} color={COLORS.teal} />
            </View>
            <View style={styles.detailInfo}>
              <Text style={styles.detailLabel}>{row.label}</Text>
              <Text style={styles.detailValue} numberOfLines={2}>{row.value}</Text>
            </View>
          </View>
        ))}
      </View>

      <View style={styles.noteCard}>
        <Ionicons name="information-circle-outline" size={21} color={COLORS.blue} />
        <Text style={styles.noteText}>
          Finance displays the final approved amount only after Operations Head or Managing Director confirms the booking payment.
        </Text>
      </View>
    </FinanceShell>
  );
}

function AmountCard({ label, value, color, icon }) {
  return (
    <View style={styles.amountCard}>
      <Ionicons name={icon} size={21} color={color} />
      <Text style={styles.amountLabel}>{label}</Text>
      <Text style={[styles.amountValue, { color }]} numberOfLines={1}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  summaryCard: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    ...SHADOW,
  },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: COLORS.blueSoft, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  avatarText: { color: COLORS.blue, fontSize: 18, fontWeight: '900' },
  summaryInfo: { flex: 1 },
  customerName: { color: COLORS.navy, fontSize: 16, fontWeight: '900' },
  reference: { marginTop: 4, color: COLORS.muted, fontSize: 11.5, fontWeight: '700' },
  statusPill: { maxWidth: 130, paddingHorizontal: 9, paddingVertical: 6, borderRadius: 10, marginLeft: 8 },
  statusText: { fontSize: 10, fontWeight: '900', textAlign: 'center' },
  amountGrid: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 22 },
  amountCard: { width: '31.5%', minHeight: 112, backgroundColor: COLORS.white, borderRadius: 14, borderWidth: 1, borderColor: COLORS.line, padding: 12, alignItems: 'center', justifyContent: 'center', ...SHADOW },
  amountLabel: { marginTop: 7, color: COLORS.muted, fontSize: 10.5, fontWeight: '700', textAlign: 'center' },
  amountValue: { marginTop: 5, fontSize: 14, fontWeight: '900' },
  sectionTitle: { color: COLORS.navy, fontSize: 17, fontWeight: '900', marginBottom: 12 },
  detailsCard: { backgroundColor: COLORS.white, borderRadius: 16, borderWidth: 1, borderColor: COLORS.line, paddingHorizontal: 15, ...SHADOW },
  detailRow: { minHeight: 66, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: COLORS.line },
  noBorder: { borderBottomWidth: 0 },
  detailIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: COLORS.greenSoft, alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  detailInfo: { flex: 1 },
  detailLabel: { color: COLORS.muted, fontSize: 11.5, fontWeight: '700' },
  detailValue: { marginTop: 3, color: COLORS.navy, fontSize: 13, fontWeight: '900' },
  noteCard: { marginTop: 18, marginBottom: 8, backgroundColor: COLORS.blueSoft, borderRadius: 14, padding: 14, flexDirection: 'row', alignItems: 'flex-start' },
  noteText: { flex: 1, marginLeft: 9, color: COLORS.text, fontSize: 12, lineHeight: 18, fontWeight: '700' },
});
