import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import {
  OperationsShell,
  PageTitle,
  COLORS,
  SHADOW,
} from './OperationsShared';
import { paymentMonthlyHistory } from '../../api/paymentsApi';

function money(value) {
  return `₹${Number(value || 0).toLocaleString('en-IN', {
    maximumFractionDigits: 2,
  })}`;
}

function yearMonth(date) {
  return {
    year: date.getFullYear(),
    month: date.getMonth() + 1,
  };
}

function monthTitle(date) {
  return date.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

function transactionStatusColor(status = '') {
  const normalized = String(status || '').toUpperCase();
  if (normalized.includes('APPROVED') || normalized.includes('FULL')) {
    return COLORS.green;
  }
  if (normalized.includes('REJECT') || normalized.includes('FAIL')) {
    return COLORS.red;
  }
  return COLORS.orange;
}

export default function OperationsFinanceMonthlyHistoryScreen({ navigation }) {
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [data, setData] = useState({ days: [], summary: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openDate, setOpenDate] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const result = await paymentMonthlyHistory(yearMonth(month));
    if (result?.ok) {
      setData(result.data || { days: [], summary: {} });
      setError('');
    } else {
      setError(result?.message || 'Unable to load monthly finance history.');
    }
    setLoading(false);
  }, [month]);

  useFocusEffect(useCallback(() => {
    load();
  }, [load]));

  const days = useMemo(
    () => (Array.isArray(data.days) ? data.days : []),
    [data.days]
  );

  const isCurrentMonth = useMemo(() => {
    const now = new Date();
    return month.getFullYear() === now.getFullYear()
      && month.getMonth() === now.getMonth();
  }, [month]);

  function moveMonth(offset) {
    setOpenDate('');
    setMonth(current => new Date(
      current.getFullYear(),
      current.getMonth() + offset,
      1
    ));
  }

  return (
    <OperationsShell navigation={navigation} active="Systems" showBack>
      <PageTitle
        title="Monthly Finance History"
        subtitle="View saved daily payment transactions and monthly totals from the backend database."
      />

      <View style={styles.monthRow}>
        <TouchableOpacity style={styles.monthButton} onPress={() => moveMonth(-1)}>
          <Ionicons name="chevron-back" size={21} color={COLORS.teal} />
        </TouchableOpacity>

        <View style={styles.monthTextWrap}>
          <Text style={styles.monthText}>{monthTitle(month)}</Text>
          <Text style={styles.monthSubText}>Saved payment transactions</Text>
        </View>

        <TouchableOpacity
          style={[styles.monthButton, isCurrentMonth && styles.monthButtonDisabled]}
          disabled={isCurrentMonth}
          onPress={() => moveMonth(1)}
        >
          <Ionicons
            name="chevron-forward"
            size={21}
            color={isCurrentMonth ? COLORS.muted : COLORS.teal}
          />
        </TouchableOpacity>
      </View>

      {loading ? (
        <StateCard text="Loading monthly finance history..." loading />
      ) : error ? (
        <StateCard text={error} action={load} />
      ) : (
        <>
          <View style={styles.metricGrid}>
            <Metric label="Approved" value={money(data.summary?.approvedAmount)} color={COLORS.green} />
            <Metric label="Pending" value={money(data.summary?.pendingAmount)} color={COLORS.orange} />
            <Metric label="Rejected" value={money(data.summary?.rejectedAmount)} color={COLORS.red} />
            <Metric label="Transactions" value={String(data.summary?.transactionCount || 0)} color={COLORS.blue} />
          </View>

          {days.length === 0 ? (
            <StateCard text="No finance transactions are saved for this month." />
          ) : (
            days.map(day => {
              const expanded = openDate === day.date;
              const transactions = Array.isArray(day.transactions) ? day.transactions : [];
              const parsedDate = new Date(`${day.date}T00:00:00`);

              return (
                <View key={day.date} style={styles.dayCard}>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    style={styles.dayHeader}
                    onPress={() => setOpenDate(expanded ? '' : day.date)}
                  >
                    <View style={styles.dateBox}>
                      <Text style={styles.dateNumber}>{String(day.date || '').slice(-2)}</Text>
                      <Text style={styles.dateDay}>
                        {Number.isNaN(parsedDate.getTime())
                          ? '-'
                          : parsedDate.toLocaleDateString('en-IN', { weekday: 'short' })}
                      </Text>
                    </View>

                    <View style={styles.dayInfo}>
                      <Text style={styles.dayTotal}>{money(day.totalAmount)}</Text>
                      <Text style={styles.dayMeta}>
                        {day.transactionCount || 0} transactions · {day.approvedCount || 0} approved · {day.pendingCount || 0} pending
                      </Text>
                    </View>

                    <Ionicons
                      name={expanded ? 'chevron-up' : 'chevron-down'}
                      size={20}
                      color={COLORS.muted}
                    />
                  </TouchableOpacity>

                  {expanded ? (
                    <View style={styles.transactionList}>
                      {transactions.map((transaction, index) => {
                        const statusColor = transactionStatusColor(transaction.status);
                        return (
                          <TouchableOpacity
                            key={transaction.transactionId || `${day.date}-${index}`}
                            activeOpacity={0.82}
                            style={[
                              styles.transactionRow,
                              index < transactions.length - 1 && styles.transactionBorder,
                            ]}
                            onPress={() => navigation?.navigate?.('PaymentDetails', {
                              payment: transaction,
                              transactionId: transaction.transactionId,
                            })}
                          >
                            <View style={styles.transactionInfo}>
                              <Text style={styles.transactionTitle} numberOfLines={1}>
                                {transaction.customerName || 'Customer'} · {transaction.bookingId || 'Booking'}
                              </Text>
                              <Text style={styles.transactionMeta} numberOfLines={1}>
                                {transaction.paymentMode || transaction.mode || 'Payment'} · {transaction.referenceNumber || transaction.transactionId || '-'}
                              </Text>
                              <Text style={styles.transactionMeta} numberOfLines={1}>
                                {transaction.ventureName || ''} {transaction.unitNumber || ''}
                              </Text>
                            </View>

                            <View style={styles.transactionRight}>
                              <Text style={styles.transactionAmount}>{money(transaction.amount)}</Text>
                              <Text style={[styles.transactionStatus, { color: statusColor }]}>
                                {transaction.status || 'Pending'}
                              </Text>
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  ) : null}
                </View>
              );
            })
          )}
        </>
      )}
    </OperationsShell>
  );
}

function Metric({ label, value, color }) {
  return (
    <View style={styles.metricCard}>
      <Text style={[styles.metricValue, { color }]} numberOfLines={1}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

function StateCard({ text, action, loading }) {
  return (
    <View style={styles.stateCard}>
      {loading ? (
        <ActivityIndicator color={COLORS.teal} />
      ) : (
        <Ionicons name="calendar-outline" size={35} color={COLORS.muted} />
      )}
      <Text style={styles.stateText}>{text}</Text>
      {action ? (
        <TouchableOpacity style={styles.retryButton} onPress={action}>
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 15,
    padding: 12,
    marginBottom: 13,
    ...SHADOW,
  },
  monthButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E8F8F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthButtonDisabled: {
    backgroundColor: COLORS.track,
  },
  monthTextWrap: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  monthText: {
    fontSize: 17,
    fontWeight: '900',
    color: COLORS.navy,
  },
  monthSubText: {
    fontSize: 10.5,
    color: COLORS.muted,
    marginTop: 2,
  },
  metricGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  metricCard: {
    width: '48%',
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 13,
    padding: 13,
    marginBottom: 10,
    ...SHADOW,
  },
  metricValue: {
    fontSize: 17,
    fontWeight: '900',
  },
  metricLabel: {
    fontSize: 10.5,
    color: COLORS.text,
    fontWeight: '700',
    marginTop: 4,
  },
  dayCard: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 15,
    marginBottom: 11,
    overflow: 'hidden',
    ...SHADOW,
  },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 13,
  },
  dateBox: {
    width: 46,
    height: 50,
    borderRadius: 12,
    backgroundColor: COLORS.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  dateNumber: {
    fontSize: 17,
    fontWeight: '900',
    color: COLORS.blue,
  },
  dateDay: {
    fontSize: 9.5,
    fontWeight: '800',
    color: COLORS.text,
  },
  dayInfo: {
    flex: 1,
    paddingRight: 8,
  },
  dayTotal: {
    fontSize: 15,
    fontWeight: '900',
    color: COLORS.navy,
  },
  dayMeta: {
    fontSize: 10.5,
    color: COLORS.muted,
    marginTop: 3,
    lineHeight: 15,
  },
  transactionList: {
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
    paddingHorizontal: 13,
  },
  transactionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  transactionBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  transactionInfo: {
    flex: 1,
    paddingRight: 10,
  },
  transactionTitle: {
    fontSize: 12,
    fontWeight: '900',
    color: COLORS.navy,
  },
  transactionMeta: {
    fontSize: 10,
    color: COLORS.muted,
    marginTop: 2,
  },
  transactionRight: {
    alignItems: 'flex-end',
    maxWidth: '38%',
  },
  transactionAmount: {
    fontSize: 13,
    fontWeight: '900',
    color: COLORS.navy,
  },
  transactionStatus: {
    fontSize: 9,
    fontWeight: '900',
    marginTop: 4,
    textAlign: 'right',
  },
  stateCard: {
    minHeight: 210,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 15,
    padding: 20,
  },
  stateText: {
    marginTop: 9,
    color: COLORS.muted,
    fontWeight: '700',
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 12,
    backgroundColor: COLORS.teal,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  retryText: {
    color: COLORS.white,
    fontWeight: '900',
  },
});
