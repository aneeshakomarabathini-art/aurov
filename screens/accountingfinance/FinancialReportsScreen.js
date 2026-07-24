import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import { FinanceShell, PageTitle, COLORS, SHADOW } from './FinanceShared';
import { paymentReports } from '../../api/paymentsApi';

function parseAmount(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const parsed = Number(String(value || '').replace(/,/g, '').replace(/[^\d.]/g, ''));
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatAmount(value) {
  return `₹${parseAmount(value).toLocaleString('en-IN')}`;
}

const EMPTY_REPORT = {
  totalApproved: 0,
  thisMonthApproved: 0,
  pendingAmount: 0,
  rejectedAmount: 0,
  approvedCount: 0,
  pendingCount: 0,
  rejectedCount: 0,
  modeCounts: {},
};

export default function FinancialReportsScreen({ navigation }) {
  const [report, setReport] = useState(EMPTY_REPORT);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadReport = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    else setLoading(true);

    const result = await paymentReports();
    if (result?.ok && result.data) {
      setReport({ ...EMPTY_REPORT, ...result.data });
      setError('');
    } else {
      setError(result?.message || 'Unable to load payment reports.');
    }

    setLoading(false);
    setRefreshing(false);
  }, []);

  useFocusEffect(useCallback(() => { loadReport(); }, [loadReport]));

  const totalCount = Number(report.approvedCount || 0) + Number(report.pendingCount || 0) + Number(report.rejectedCount || 0);
  const totalTrackedAmount = parseAmount(report.totalApproved) + parseAmount(report.pendingAmount) + parseAmount(report.rejectedAmount);

  const statusRows = useMemo(() => [
    { label: 'Approved', count: report.approvedCount, amount: report.totalApproved, color: COLORS.green },
    { label: 'Pending OH/MD Approval', count: report.pendingCount, amount: report.pendingAmount, color: COLORS.orange },
    { label: 'Rejected / Failed', count: report.rejectedCount, amount: report.rejectedAmount, color: COLORS.red },
  ], [report]);

  return (
    <FinanceShell navigation={navigation} active="Reports">
      <View style={styles.titleRow}>
        <View style={styles.titleInfo}>
          <PageTitle
            title="Payment Reports"
            subtitle="Aggregated financial summaries only. Open Payments to view individual transactions."
          />
        </View>
        <TouchableOpacity style={styles.refreshButton} onPress={() => loadReport(true)} disabled={refreshing}>
          {refreshing ? <ActivityIndicator size="small" color={COLORS.teal} /> : <Ionicons name="refresh-outline" size={20} color={COLORS.teal} />}
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.stateBox}>
          <ActivityIndicator size="large" color={COLORS.teal} />
          <Text style={styles.stateText}>Preparing payment report...</Text>
        </View>
      ) : error ? (
        <View style={styles.stateBox}>
          <Ionicons name="alert-circle-outline" size={30} color={COLORS.red} />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={() => loadReport()}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <View style={styles.statGrid}>
            <StatCard label="Approved Revenue" value={formatAmount(report.totalApproved)} icon="checkmark-circle-outline" color={COLORS.green} bg={COLORS.greenSoft} />
            <StatCard label="Approved This Month" value={formatAmount(report.thisMonthApproved)} icon="calendar-outline" color={COLORS.blue} bg={COLORS.blueSoft} />
            <StatCard label="Pending Value" value={formatAmount(report.pendingAmount)} icon="time-outline" color={COLORS.orange} bg={COLORS.orangeSoft} />
            <StatCard label="Tracked Transactions" value={String(totalCount)} icon="analytics-outline" color={COLORS.purple} bg={COLORS.purpleSoft} />
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Financial Overview</Text>
            <View style={styles.overviewRow}>
              <OverviewItem label="Total tracked value" value={formatAmount(totalTrackedAmount)} />
              <View style={styles.overviewDivider} />
              <OverviewItem label="Rejected / failed value" value={formatAmount(report.rejectedAmount)} danger />
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Status Summary</Text>
            {statusRows.map((row, index) => {
              const percentage = totalCount > 0 ? Math.round((Number(row.count || 0) / totalCount) * 100) : 0;
              return (
                <View key={row.label} style={[styles.statusBlock, index < statusRows.length - 1 && styles.statusBorder]}>
                  <View style={styles.statusTopRow}>
                    <View style={[styles.statusDot, { backgroundColor: row.color }]} />
                    <Text style={styles.statusLabel}>{row.label}</Text>
                    <Text style={[styles.statusCount, { color: row.color }]}>{row.count || 0}</Text>
                  </View>
                  <View style={styles.statusBottomRow}>
                    <Text style={styles.statusAmount}>{formatAmount(row.amount)}</Text>
                    <Text style={styles.percentage}>{percentage}% of transactions</Text>
                  </View>
                  <View style={styles.track}>
                    <View style={[styles.fill, { width: `${percentage}%`, backgroundColor: row.color }]} />
                  </View>
                </View>
              );
            })}
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Payment Modes</Text>
            {Object.keys(report.modeCounts || {}).length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="card-outline" size={28} color={COLORS.muted} />
                <Text style={styles.emptyText}>No payment mode data available yet.</Text>
              </View>
            ) : (
              Object.entries(report.modeCounts || {})
                .sort((a, b) => Number(b[1]) - Number(a[1]))
                .map(([mode, count], index, entries) => (
                  <View key={mode} style={[styles.modeRow, index === entries.length - 1 && styles.noBorder]}>
                    <View style={styles.modeIcon}>
                      <Ionicons name="card-outline" size={18} color={COLORS.teal} />
                    </View>
                    <Text style={styles.modeLabel}>{mode}</Text>
                    <Text style={styles.modeCount}>{count}</Text>
                  </View>
                ))
            )}
          </View>

          <TouchableOpacity style={styles.historyCard} activeOpacity={0.8} onPress={() => navigation?.navigate?.('FinanceMonthlyHistory')}>
            <View style={styles.historyIcon}><Ionicons name="calendar-outline" size={22} color={COLORS.teal} /></View>
            <View style={{ flex: 1 }}><Text style={styles.historyTitle}>Monthly Transaction History</Text><Text style={styles.historyText}>Open day-by-day saved transactions, totals and payment details.</Text></View>
            <Ionicons name="chevron-forward" size={20} color={COLORS.muted} />
          </TouchableOpacity>

          <View style={styles.infoCard}>
            <Ionicons name="information-circle-outline" size={21} color={COLORS.blue} />
            <Text style={styles.infoText}>
              Reports contain totals and grouped summaries only. Individual customers, booking references and transaction details are intentionally kept in the Payments tab.
            </Text>
          </View>
        </>
      )}
    </FinanceShell>
  );
}

function StatCard({ label, value, icon, color, bg }) {
  return (
    <View style={styles.statCard}>
      <View style={[styles.iconWrap, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={22} color={color} />
      </View>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, { color }]} numberOfLines={1}>{value}</Text>
    </View>
  );
}

function OverviewItem({ label, value, danger }) {
  return (
    <View style={styles.overviewItem}>
      <Text style={styles.overviewLabel}>{label}</Text>
      <Text style={[styles.overviewValue, danger && { color: COLORS.red }]} numberOfLines={1}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'flex-start' },
  titleInfo: { flex: 1 },
  refreshButton: { width: 44, height: 44, marginTop: 16, marginLeft: 10, borderRadius: 13, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.white, alignItems: 'center', justifyContent: 'center' },
  stateBox: { minHeight: 260, backgroundColor: COLORS.white, borderRadius: 16, borderWidth: 1, borderColor: COLORS.line, alignItems: 'center', justifyContent: 'center', padding: 22, ...SHADOW },
  stateText: { marginTop: 9, color: COLORS.muted, fontSize: 12.5, fontWeight: '700', textAlign: 'center' },
  errorText: { marginTop: 9, color: COLORS.red, fontSize: 12.5, lineHeight: 18, fontWeight: '700', textAlign: 'center' },
  retryButton: { marginTop: 14, minWidth: 92, minHeight: 40, borderRadius: 10, backgroundColor: COLORS.teal, alignItems: 'center', justifyContent: 'center' },
  retryText: { color: COLORS.white, fontSize: 12.5, fontWeight: '900' },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 5 },
  statCard: { width: '48%', backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line, borderRadius: 14, padding: 14, marginBottom: 12, alignItems: 'center', ...SHADOW },
  iconWrap: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', marginBottom: 9 },
  statLabel: { color: COLORS.text, fontSize: 11, fontWeight: '700', textAlign: 'center', marginBottom: 5 },
  statValue: { fontSize: 17, fontWeight: '900' },
  card: { backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line, borderRadius: 14, padding: 16, marginBottom: 16, ...SHADOW },
  sectionTitle: { color: COLORS.navy, fontSize: 17, fontWeight: '900', marginBottom: 13 },
  overviewRow: { flexDirection: 'row', alignItems: 'center' },
  overviewItem: { flex: 1 },
  overviewDivider: { width: 1, height: 50, backgroundColor: COLORS.line, marginHorizontal: 12 },
  overviewLabel: { color: COLORS.muted, fontSize: 10.5, fontWeight: '800', textTransform: 'uppercase' },
  overviewValue: { marginTop: 7, color: COLORS.navy, fontSize: 17, fontWeight: '900' },
  statusBlock: { paddingVertical: 12 },
  statusBorder: { borderBottomWidth: 1, borderBottomColor: COLORS.line },
  statusTopRow: { flexDirection: 'row', alignItems: 'center' },
  statusDot: { width: 9, height: 9, borderRadius: 5, marginRight: 9 },
  statusLabel: { flex: 1, color: COLORS.navy, fontSize: 12.5, fontWeight: '800' },
  statusCount: { fontSize: 15, fontWeight: '900' },
  statusBottomRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 7 },
  statusAmount: { color: COLORS.text, fontSize: 12, fontWeight: '900' },
  percentage: { color: COLORS.muted, fontSize: 10.5, fontWeight: '700' },
  track: { height: 7, borderRadius: 4, backgroundColor: COLORS.track, overflow: 'hidden', marginTop: 8 },
  fill: { height: '100%', borderRadius: 4 },
  modeRow: { flexDirection: 'row', alignItems: 'center', minHeight: 54, borderBottomWidth: 1, borderBottomColor: COLORS.line },
  noBorder: { borderBottomWidth: 0 },
  modeIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.greenSoft, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  modeLabel: { flex: 1, color: COLORS.navy, fontSize: 13, fontWeight: '800' },
  modeCount: { color: COLORS.teal, fontSize: 16, fontWeight: '900' },
  emptyBox: { minHeight: 100, alignItems: 'center', justifyContent: 'center' },
  emptyText: { marginTop: 7, color: COLORS.muted, textAlign: 'center', fontSize: 12.5, fontWeight: '600' },
  historyCard: { backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line, borderRadius: 14, padding: 14, flexDirection: 'row', alignItems: 'center', marginBottom: 16, ...SHADOW },
  historyIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: COLORS.greenSoft, alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  historyTitle: { color: COLORS.navy, fontSize: 13.5, fontWeight: '900' },
  historyText: { color: COLORS.text, fontSize: 10.5, lineHeight: 16, marginTop: 3 },
  infoCard: { backgroundColor: COLORS.blueSoft, borderRadius: 14, padding: 14, flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8 },
  infoText: { flex: 1, marginLeft: 9, color: COLORS.text, fontSize: 12, lineHeight: 18, fontWeight: '700' },
});
