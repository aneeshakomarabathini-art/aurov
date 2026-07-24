

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  TextInput,
  Linking,
  RefreshControl,
  StatusBar,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '../../utils/appStorage';
import { listAllBookings } from '../../api/realEstateApi';

import { useApp } from '../../context/AppContext';
import MarketingManagerBottomNavigation from '../../navigation/MarketingManagerBottomNavigation';

const COLORS = {
  navy: '#082B5F',
  deepNavy: '#061F46',
  blue: '#1E7BFF',
  green: '#00A86B',
  purple: '#8B5CF6',
  orange: '#F59E0B',
  red: '#EF4444',
  bg: '#F5F8FC',
  white: '#FFFFFF',
  line: '#E5EAF2',
  muted: '#6B7890',
  text: '#1E2A44',
  softBlue: '#EAF2FF',
  softGreen: '#EAFBF3',
  softPurple: '#F2ECFF',
  softOrange: '#FFF5E6',
  softRed: '#FFECEC',
};

const BOOKING_KEYS = [
  'MM_BOOKINGS',
  'MM_BOOKING_REQUESTS',
  'MARKETING_MANAGER_BOOKINGS',
  'CUSTOMER_BOOKINGS',
  'CUSTOMER_BOOKING_REQUESTS',
  'ALL_BOOKINGS',
  'BOOKINGS',
  'AUROV_BOOKINGS',
];

const STATUS_FILTERS = ['All', 'Pending', 'Confirmed', 'Rejected', 'Completed'];

function toText(value, fallback = '') {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';

  if (typeof value === 'object') {
    return (
      value.name ||
      value.title ||
      value.label ||
      value.status ||
      value.id ||
      fallback
    );
  }

  return String(value);
}

function cleanText(value, fallback = '') {
  const text = toText(value, fallback).trim();
  return text || fallback;
}

function toNumber(value) {
  const number = Number(String(value || '').replace(/[^\d.]/g, ''));
  return Number.isNaN(number) ? 0 : number;
}

function formatMoney(value) {
  const amount = toNumber(value);

  if (!amount) return '₹0';

  return `₹${amount.toLocaleString('en-IN')}`;
}

function safeDate(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
}

function formatDate(value) {
  const date = safeDate(value);

  if (!date) return '-';

  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateTime(value) {
  const date = safeDate(value);

  if (!date) return '-';

  const dateText = date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const timeText = date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return `${dateText} • ${timeText}`;
}

function isToday(value) {
  const date = safeDate(value);
  if (!date) return false;

  const now = new Date();

  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  );
}

function extractArrayPayload(parsed) {
  if (Array.isArray(parsed)) return parsed;

  if (!parsed || typeof parsed !== 'object') return [];

  const possibleArrays = [
    parsed.bookings,
    parsed.requests,
    parsed.items,
    parsed.data,
    parsed.records,
    parsed.customerBookings,
    parsed.allBookings,
  ].filter(Array.isArray);

  if (possibleArrays.length === 0) return [];

  return possibleArrays.sort((a, b) => b.length - a.length)[0];
}

async function readJsonArray(key) {
  try {
    const raw = await AsyncStorage.getItem(key);

    if (!raw) return [];

    const parsed = JSON.parse(raw);
    const array = extractArrayPayload(parsed);

    return Array.isArray(array) ? array : [];
  } catch (error) {
    return [];
  }
}

async function writeJsonArray(key, array) {
  try {
    await AsyncStorage.setItem(
      key,
      JSON.stringify(Array.isArray(array) ? array : [])
    );
  } catch (error) {
    // Silent fail to avoid UI crash.
  }
}

async function readManyBookings() {
  const rows = [];

  for (const key of BOOKING_KEYS) {
    const data = await readJsonArray(key);

    rows.push(
      ...data.map((item, index) => ({
        ...item,
        sourceKey: item.sourceKey || key,
        sourceIndex: item.sourceIndex ?? index,
      }))
    );
  }

  return rows;
}

function getBookingId(item, index = 0) {
  return cleanText(
    item?.bookingId ||
      item?.id ||
      item?.requestId ||
      item?.reservationId ||
      item?.orderId,
    `BOOKING-${index}`
  );
}

function getBookingDate(item) {
  return (
    item?.createdAt ||
    item?.bookingDate ||
    item?.bookedAt ||
    item?.reservedAt ||
    item?.date ||
    item?.updatedAt ||
    null
  );
}

function normalizeStatus(status) {
  const value = String(status || '').toLowerCase();

  if (
    value.includes('complete') ||
    value.includes('closed') ||
    value.includes('done')
  ) {
    return 'Completed';
  }

  if (
    value.includes('confirm') ||
    value.includes('approved') ||
    value.includes('booked') ||
    value.includes('verified')
  ) {
    return 'Confirmed';
  }

  if (
    value.includes('reject') ||
    value.includes('cancel') ||
    value.includes('decline')
  ) {
    return 'Rejected';
  }

  return 'Pending';
}

function normalizePaymentStatus(status) {
  const value = String(status || '').toLowerCase();

  if (
    value.includes('paid') ||
    value.includes('success') ||
    value.includes('verified') ||
    value.includes('complete')
  ) {
    return 'Paid';
  }

  if (
    value.includes('failed') ||
    value.includes('reject') ||
    value.includes('cancel')
  ) {
    return 'Failed';
  }

  return 'Pending';
}

function normalizeBooking(item = {}, index = 0) {
  const id = getBookingId(item, index);
  const createdAt = getBookingDate(item) || new Date().toISOString();

  const ventureName = cleanText(
    item.ventureName ||
      item.projectName ||
      item.propertyName ||
      item.siteName ||
      item.venture ||
      item.project,
    'Venture'
  );

  const unitName = cleanText(
    item.unitName ||
      item.unitNumber ||
      item.unitNo ||
      item.plotNumber ||
      item.plotNo ||
      item.flatNumber ||
      item.villaNumber,
    'Unit'
  );

  const price =
    item.price ||
    item.amount ||
    item.totalAmount ||
    item.unitPrice ||
    item.finalAmount ||
    0;

  const paidAmount =
    item.paidAmount ||
    item.bookingAmount ||
    item.advanceAmount ||
    item.amountPaid ||
    item.paymentAmount ||
    item.paid ||
    0;

  const status = normalizeStatus(item.status || item.bookingStatus);
  const paymentStatus = normalizePaymentStatus(
    item.paymentStatus ||
      item.paymentStage ||
      item.payment_status ||
      item.transactionStatus
  );

  return {
    ...item,
    id,
    bookingId: id,
    requestId: item.requestId || id,

    customerName: cleanText(
      item.customerName ||
        item.name ||
        item.userName ||
        item.clientName ||
        item.buyerName,
      'Customer'
    ),
    phone: cleanText(
      item.phone ||
        item.mobile ||
        item.customerPhone ||
        item.customerMobile ||
        item.contact,
      ''
    ),
    email: cleanText(item.email || item.customerEmail, ''),

    ventureName,
    projectName: item.projectName || ventureName,

    unitName,
    unitNumber: item.unitNumber || item.unitNo || unitName,
    unitType: cleanText(item.unitType || item.propertyType || item.type, 'Plot'),
    area: cleanText(item.area || item.size || item.sqft, '-'),
    facing: cleanText(item.facing || item.direction, '-'),

    price,
    paidAmount,
    paymentStatus,

    status,
    bookingStatus: status,
    bookingStage: cleanText(
      item.bookingStage ||
        item.stage ||
        item.approvalStage ||
        'Manager Review'
    ),

    createdAt,
    updatedAt: item.updatedAt || '',
    remarks: cleanText(item.remarks || item.note || item.message, ''),

    sourceKey: item.sourceKey || 'MM_BOOKINGS',
    sourceIndex: item.sourceIndex ?? index,
  };
}

function mergeUniqueBookings(list) {
  const map = new Map();

  list.filter(Boolean).forEach((item, index) => {
    const normalized = normalizeBooking(item, index);
    const key = normalized.bookingId;

    if (!map.has(key)) {
      map.set(key, normalized);
    } else {
      map.set(key, {
        ...map.get(key),
        ...normalized,
      });
    }
  });

  return Array.from(map.values()).sort((a, b) => {
    const first = safeDate(a.createdAt)?.getTime() || 0;
    const second = safeDate(b.createdAt)?.getTime() || 0;

    return second - first;
  });
}

function applyFilter(item, filter) {
  if (filter === 'All') return true;
  return normalizeStatus(item.status) === filter;
}

function getStatusColors(status) {
  const value = normalizeStatus(status);

  if (value === 'Confirmed') {
    return {
      bg: COLORS.softGreen,
      color: COLORS.green,
      icon: 'checkmark-circle-outline',
    };
  }

  if (value === 'Rejected') {
    return {
      bg: COLORS.softRed,
      color: COLORS.red,
      icon: 'close-circle-outline',
    };
  }

  if (value === 'Completed') {
    return {
      bg: COLORS.softBlue,
      color: COLORS.blue,
      icon: 'checkmark-done-outline',
    };
  }

  return {
    bg: COLORS.softOrange,
    color: COLORS.orange,
    icon: 'time-outline',
  };
}

async function updateBookingInStorage(updatedBooking) {
  const normalizedUpdate = normalizeBooking(updatedBooking);
  const touchedKeys = new Set();

  for (const key of BOOKING_KEYS) {
    const rows = await readJsonArray(key);

    if (!rows.length) continue;

    let found = false;

    const updatedRows = rows.map((item, index) => {
      const normalized = normalizeBooking(
        {
          ...item,
          sourceKey: key,
          sourceIndex: index,
        },
        index
      );

      if (normalized.bookingId !== normalizedUpdate.bookingId) {
        return item;
      }

      found = true;

      return {
        ...item,
        ...normalizedUpdate,
        id: normalizedUpdate.bookingId,
        bookingId: normalizedUpdate.bookingId,
        sourceKey: key,
        sourceIndex: index,
      };
    });

    if (found) {
      touchedKeys.add(key);
      await writeJsonArray(key, updatedRows);
    }
  }

  if (!touchedKeys.has('MM_BOOKINGS')) {
    const managerRows = await readJsonArray('MM_BOOKINGS');

    await writeJsonArray('MM_BOOKINGS', [
      {
        ...normalizedUpdate,
        id: normalizedUpdate.bookingId,
        bookingId: normalizedUpdate.bookingId,
        sourceKey: 'MM_BOOKINGS',
        sourceIndex: 0,
      },
      ...managerRows,
    ]);
  }
}

async function addManagerNotification(booking, status) {
  try {
    const key = 'MM_MANAGER_NOTIFICATIONS';
    const oldRows = await readJsonArray(key);

    const notification = {
      id: `MM-BOOKING-${booking.bookingId}-${Date.now()}`,
      title: `Booking ${status}`,
      message: `${booking.customerName} booking for ${booking.ventureName} • ${booking.unitName} marked as ${status}.`,
      icon:
        status === 'Rejected'
          ? 'close-circle-outline'
          : status === 'Completed'
            ? 'checkmark-done-outline'
            : 'checkmark-circle-outline',
      category: 'Booking',
      relatedId: booking.bookingId,
      relatedType: 'BOOKING',
      route: 'MMBookingScreen',
      read: false,
      createdAt: new Date().toISOString(),
    };

    await writeJsonArray(key, [notification, ...oldRows]);
  } catch (error) {
    // Silent fail.
  }
}

async function openUrl(url, setMessage) {
  try {
    const supported = await Linking.canOpenURL(url);

    if (!supported) {
      setMessage('Unable to open this option.');
      return;
    }

    await Linking.openURL(url);
  } catch (error) {
    setMessage('Unable to open this option.');
  }
}

export default function MMBookingScreen({ navigation }) {
  const app = useApp();

  const [storageBookings, setStorageBookings] = useState([]);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [activeFilter, setActiveFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const loadBookings = useCallback(async () => {
    setRefreshing(true);
    setMessage('');

    try {
      const remote = await listAllBookings();
      const backendRows = remote?.ok && Array.isArray(remote.data) ? remote.data : [];
      if (backendRows.length) await writeJsonArray('AUROV_BOOKINGS', backendRows);
      const rows = [...backendRows, ...(await readManyBookings())];
      setStorageBookings(rows);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadBookings();
    }, [loadBookings])
  );

  const bookings = useMemo(() => {
    const contextBookings = Array.isArray(app?.bookings) ? app.bookings : [];
    return mergeUniqueBookings([...contextBookings, ...storageBookings]);
  }, [app?.bookings, storageBookings]);

  useEffect(() => {
    if (bookings.length === 0) {
      setSelectedBooking(null);
      return;
    }

    setSelectedBooking(current => {
      if (!current) return bookings[0];

      return (
        bookings.find(item => item.bookingId === current.bookingId) ||
        bookings[0]
      );
    });
  }, [bookings]);

  const summary = useMemo(() => {
    return bookings.reduce(
      (acc, item) => {
        const status = normalizeStatus(item.status);

        acc.total += 1;

        if (isToday(item.createdAt)) acc.today += 1;
        if (status === 'Pending') acc.pending += 1;
        if (status === 'Confirmed') acc.confirmed += 1;
        if (status === 'Rejected') acc.rejected += 1;
        if (status === 'Completed') acc.completed += 1;

        acc.revenue += toNumber(item.paidAmount);

        return acc;
      },
      {
        total: 0,
        today: 0,
        pending: 0,
        confirmed: 0,
        rejected: 0,
        completed: 0,
        revenue: 0,
      }
    );
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    const query = search.trim().toLowerCase();

    return bookings.filter(item => {
      const matchFilter = applyFilter(item, activeFilter);

      const matchSearch =
        !query ||
        String(item.customerName).toLowerCase().includes(query) ||
        String(item.phone).toLowerCase().includes(query) ||
        String(item.ventureName).toLowerCase().includes(query) ||
        String(item.unitName).toLowerCase().includes(query) ||
        String(item.bookingId).toLowerCase().includes(query);

      return matchFilter && matchSearch;
    });
  }, [activeFilter, bookings, search]);

  function getFilterCount(filter) {
    return bookings.filter(item => applyFilter(item, filter)).length;
  }

  async function updateStatus(status) {
    if (!selectedBooking) return;

    const now = new Date().toISOString();

    const updatedBooking = normalizeBooking({
      ...selectedBooking,
      status,
      bookingStatus: status,
      bookingStage:
        status === 'Confirmed'
          ? 'Confirmed by Marketing Manager'
          : status === 'Rejected'
            ? 'Rejected by Marketing Manager'
            : status === 'Completed'
              ? 'Booking Completed'
              : 'Manager Review',
      updatedAt: now,
      managerUpdatedAt: now,
      managerAction: status,
    });

    await updateBookingInStorage(updatedBooking);

    if (app?.updateBooking) {
      await app.updateBooking(updatedBooking.bookingId, updatedBooking);
    }

    if (app?.addNotification) {
      await app.addNotification({
        id: `MM-BOOKING-${updatedBooking.bookingId}-${Date.now()}`,
        title: `Booking ${status}`,
        message: `${updatedBooking.customerName} booking marked as ${status}.`,
        category: 'Booking',
        relatedId: updatedBooking.bookingId,
        relatedType: 'BOOKING',
        route: 'MMBookingScreen',
        read: false,
        createdAt: now,
        icon:
          status === 'Rejected'
            ? 'close-circle-outline'
            : status === 'Completed'
              ? 'checkmark-done-outline'
              : 'checkmark-circle-outline',
      });
    }

    await addManagerNotification(updatedBooking, status);

    setStorageBookings(current =>
      mergeUniqueBookings(
        current.map(item => {
          const normalized = normalizeBooking(item);

          if (normalized.bookingId !== updatedBooking.bookingId) {
            return item;
          }

          return updatedBooking;
        })
      )
    );

    setSelectedBooking(updatedBooking);
    setMessage(`Booking marked as ${status}.`);
  }

  function callCustomer(phone) {
    const cleanPhone = String(phone || '').replace(/[^\d+]/g, '');

    if (!cleanPhone) {
      setMessage('Customer phone number not available.');
      return;
    }

    openUrl(`tel:${cleanPhone}`, setMessage);
  }

  function openWhatsApp(phone) {
    const cleanPhone = String(phone || '').replace(/[^\d]/g, '');

    if (!cleanPhone) {
      setMessage('Customer phone number not available.');
      return;
    }

    openUrl(`https://wa.me/${cleanPhone}`, setMessage);
  }

  function handleBack() {
    if (navigation?.canGoBack?.()) {
      navigation.goBack();
      return;
    }

    navigation?.navigate?.('MarketingManagerDashboard');
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.bg} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollBody}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={loadBookings} />
        }
      >
        <View style={styles.header}>
          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.backBtn}
            onPress={handleBack}
          >
            <Ionicons name="arrow-back" size={18} color={COLORS.navy} />
          </TouchableOpacity>

          <View style={styles.headerInfo}>
            <Text style={styles.headerTitle}>Bookings</Text>
            <Text style={styles.headerSub}>
              Customer booking requests and approvals
            </Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.refreshBtn}
            onPress={loadBookings}
          >
            <Ionicons name="refresh-outline" size={19} color={COLORS.white} />
          </TouchableOpacity>
        </View>

        {!!message ? (
          <View style={styles.messageBox}>
            <Ionicons
              name="information-circle-outline"
              size={18}
              color={COLORS.green}
            />
            <Text style={styles.messageText}>{message}</Text>
          </View>
        ) : null}

        <View style={styles.summaryGrid}>
          <SummaryCard
            title="Total"
            value={summary.total}
            icon="business-outline"
            color={COLORS.blue}
            bg={COLORS.softBlue}
          />

          <SummaryCard
            title="Today"
            value={summary.today}
            icon="today-outline"
            color={COLORS.purple}
            bg={COLORS.softPurple}
          />

          <SummaryCard
            title="Pending"
            value={summary.pending}
            icon="time-outline"
            color={COLORS.orange}
            bg={COLORS.softOrange}
          />

          <SummaryCard
            title="Confirmed"
            value={summary.confirmed}
            icon="checkmark-circle-outline"
            color={COLORS.green}
            bg={COLORS.softGreen}
          />
        </View>

        <View style={styles.revenueCard}>
          <View style={styles.revenueLeft}>
            <View style={styles.revenueIcon}>
              <Ionicons name="wallet-outline" size={24} color={COLORS.green} />
            </View>

            <View style={styles.revenueInfo}>
              <Text style={styles.revenueTitle}>Collected Booking Amount</Text>
              <Text style={styles.revenueSub}>
                Based on booking payment data
              </Text>
            </View>
          </View>

          <Text style={styles.revenueValue}>
            {formatMoney(summary.revenue)}
          </Text>
        </View>

        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={19} color={COLORS.muted} />

          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search customer, venture, unit, phone..."
            placeholderTextColor={COLORS.muted}
            style={styles.searchInput}
            autoCorrect={false}
          />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScrollContent}
        >
          {STATUS_FILTERS.map(filter => {
            const active = activeFilter === filter;

            return (
              <TouchableOpacity
                key={filter}
                activeOpacity={0.85}
                style={[
                  styles.filterChip,
                  active && styles.filterChipActive,
                ]}
                onPress={() => setActiveFilter(filter)}
              >
                <Text
                  style={[
                    styles.filterText,
                    active && styles.filterTextActive,
                  ]}
                >
                  {filter} ({getFilterCount(filter)})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {selectedBooking ? (
          <View style={styles.detailCard}>
            <View style={styles.detailHeader}>
              <View style={styles.detailIcon}>
                <Ionicons
                  name="receipt-outline"
                  size={24}
                  color={COLORS.purple}
                />
              </View>

              <View style={styles.detailInfo}>
                <Text style={styles.detailTitle} numberOfLines={1}>
                  {selectedBooking.customerName}
                </Text>

                <Text style={styles.detailSub} numberOfLines={1}>
                  {selectedBooking.ventureName} • {selectedBooking.unitName}
                </Text>
              </View>

              <StatusPill status={selectedBooking.status} />
            </View>

            <View style={styles.infoGrid}>
              <InfoBox label="Booking ID" value={selectedBooking.bookingId} />
              <InfoBox label="Date" value={formatDate(selectedBooking.createdAt)} />
              <InfoBox label="Unit Type" value={selectedBooking.unitType} />
              <InfoBox label="Payment" value={selectedBooking.paymentStatus} />
              <InfoBox label="Price" value={formatMoney(selectedBooking.price)} />
              <InfoBox label="Paid" value={formatMoney(selectedBooking.paidAmount)} />
            </View>

            <View style={styles.customerBox}>
              <Text style={styles.customerBoxTitle}>Customer Details</Text>

              <InfoLine
                icon="person-outline"
                label="Name"
                value={selectedBooking.customerName}
              />

              <InfoLine
                icon="call-outline"
                label="Phone"
                value={selectedBooking.phone || '-'}
              />

              <InfoLine
                icon="mail-outline"
                label="Email"
                value={selectedBooking.email || '-'}
              />

              <InfoLine
                icon="location-outline"
                label="Venture"
                value={selectedBooking.ventureName}
              />

              <InfoLine
                icon="cube-outline"
                label="Unit"
                value={`${selectedBooking.unitName} • ${selectedBooking.area} • ${selectedBooking.facing}`}
              />

              <InfoLine
                icon="flag-outline"
                label="Stage"
                value={selectedBooking.bookingStage}
              />

              {selectedBooking.remarks ? (
                <InfoLine
                  icon="chatbubble-ellipses-outline"
                  label="Remarks"
                  value={selectedBooking.remarks}
                />
              ) : null}
            </View>

            <View style={styles.actionRow}>
              <TouchableOpacity
                activeOpacity={0.85}
                style={[styles.actionButton, styles.callButton]}
                onPress={() => callCustomer(selectedBooking.phone)}
              >
                <Ionicons name="call-outline" size={17} color={COLORS.blue} />
                <Text style={[styles.actionText, { color: COLORS.blue }]}>
                  Call
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                style={[styles.actionButton, styles.whatsappButton]}
                onPress={() => openWhatsApp(selectedBooking.phone)}
              >
                <Ionicons name="logo-whatsapp" size={17} color={COLORS.green} />
                <Text style={[styles.actionText, { color: COLORS.green }]}>
                  WhatsApp
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.approvalRow}>
              <TouchableOpacity
                activeOpacity={0.85}
                style={[styles.approvalButton, styles.rejectButton]}
                onPress={() => updateStatus('Rejected')}
              >
                <Ionicons
                  name="close-circle-outline"
                  size={18}
                  color={COLORS.red}
                />
                <Text style={[styles.approvalText, { color: COLORS.red }]}>
                  Reject
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                style={[styles.approvalButton, styles.confirmButton]}
                onPress={() => updateStatus('Confirmed')}
              >
                <Ionicons
                  name="checkmark-circle-outline"
                  size={18}
                  color={COLORS.green}
                />
                <Text style={[styles.approvalText, { color: COLORS.green }]}>
                  Confirm
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                style={[styles.approvalButton, styles.completeButton]}
                onPress={() => updateStatus('Completed')}
              >
                <Ionicons
                  name="checkmark-done-outline"
                  size={18}
                  color={COLORS.blue}
                />
                <Text style={[styles.approvalText, { color: COLORS.blue }]}>
                  Complete
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Booking List</Text>
          <Text style={styles.sectionHint}>{filteredBookings.length} found</Text>
        </View>

        {filteredBookings.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="business-outline" size={30} color={COLORS.muted} />
            <Text style={styles.emptyTitle}>No bookings found</Text>
            <Text style={styles.emptyText}>
              Customer bookings will appear here when available.
            </Text>
          </View>
        ) : (
          filteredBookings.map(item => (
            <BookingRow
              key={`${item.bookingId}-${item.sourceKey}`}
              item={item}
              active={selectedBooking?.bookingId === item.bookingId}
              onPress={() => {
                setSelectedBooking(item);
                setMessage('');
              }}
            />
          ))
        )}
      </ScrollView>

      <MarketingManagerBottomNavigation navigation={navigation} active="Home" />
    </SafeAreaView>
  );
}

function SummaryCard({ title, value, icon, color, bg }) {
  return (
    <View style={styles.summaryCard}>
      <View style={[styles.summaryIcon, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>

      <Text style={styles.summaryValue}>{toText(value, '0')}</Text>
      <Text style={styles.summaryTitle}>{title}</Text>
    </View>
  );
}

function StatusPill({ status }) {
  const color = getStatusColors(status);

  return (
    <View style={[styles.statusPill, { backgroundColor: color.bg }]}>
      <Text style={[styles.statusText, { color: color.color }]}>
        {normalizeStatus(status)}
      </Text>
    </View>
  );
}

function InfoBox({ label, value }) {
  return (
    <View style={styles.infoBox}>
      <Text style={styles.infoBoxLabel}>{label}</Text>
      <Text style={styles.infoBoxValue} numberOfLines={1}>
        {toText(value, '-')}
      </Text>
    </View>
  );
}

function InfoLine({ icon, label, value }) {
  return (
    <View style={styles.infoLine}>
      <Ionicons name={icon} size={16} color={COLORS.muted} />
      <Text style={styles.infoLineLabel}>{label}</Text>
      <Text style={styles.infoLineValue} numberOfLines={2}>
        {toText(value, '-')}
      </Text>
    </View>
  );
}

function BookingRow({ item, active, onPress }) {
  const color = getStatusColors(item.status);

  return (
    <TouchableOpacity
      activeOpacity={0.88}
      style={[
        styles.bookingRow,
        active && styles.bookingRowActive,
      ]}
      onPress={onPress}
    >
      <View style={[styles.bookingIcon, { backgroundColor: color.bg }]}>
        <Ionicons name={color.icon} size={20} color={color.color} />
      </View>

      <View style={styles.bookingInfo}>
        <Text style={styles.bookingTitle} numberOfLines={1}>
          {item.customerName}
        </Text>

        <Text style={styles.bookingMeta} numberOfLines={1}>
          {item.ventureName} • {item.unitName}
        </Text>

        <Text style={styles.bookingDate} numberOfLines={1}>
          {formatDateTime(item.createdAt)}
        </Text>
      </View>

      <View style={styles.bookingRight}>
        <Text style={styles.bookingAmount}>
          {formatMoney(item.paidAmount || item.price)}
        </Text>

        <StatusPill status={item.status} />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },

  scrollBody: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 96,
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },

  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  headerInfo: {
    flex: 1,
  },

  headerTitle: {
    color: COLORS.navy,
    fontSize: 20,
    fontWeight: '900',
  },

  headerSub: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },

  refreshBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
  },

  messageBox: {
    borderWidth: 1,
    borderColor: '#BCEBD1',
    borderRadius: 16,
    backgroundColor: COLORS.softGreen,
    padding: 11,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },

  messageText: {
    flex: 1,
    color: COLORS.navy,
    fontSize: 12,
    fontWeight: '800',
    marginLeft: 8,
    lineHeight: 17,
  },

  summaryGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },

  summaryCard: {
    width: '23.5%',
    minHeight: 104,
    backgroundColor: COLORS.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },

  summaryIcon: {
    width: 38,
    height: 38,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 7,
  },

  summaryValue: {
    color: COLORS.navy,
    fontSize: 20,
    fontWeight: '900',
  },

  summaryTitle: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: '800',
    marginTop: 2,
    textAlign: 'center',
  },

  revenueCard: {
    backgroundColor: COLORS.deepNavy,
    borderRadius: 22,
    padding: 15,
    marginBottom: 12,
  },

  revenueLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  revenueIcon: {
    width: 48,
    height: 48,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },

  revenueInfo: {
    flex: 1,
  },

  revenueTitle: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '900',
  },

  revenueSub: {
    color: '#D8E6FF',
    fontSize: 11,
    fontWeight: '700',
    marginTop: 3,
  },

  revenueValue: {
    color: COLORS.white,
    fontSize: 25,
    fontWeight: '900',
    marginTop: 13,
  },

  searchBox: {
    height: 48,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.white,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    marginBottom: 12,
  },

  searchInput: {
    flex: 1,
    marginLeft: 8,
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: '700',
  },

  filterScrollContent: {
    paddingBottom: 12,
  },

  filterChip: {
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: '#F1F5F9',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 7,
    marginRight: 7,
  },

  filterChipActive: {
    backgroundColor: COLORS.green,
    borderColor: COLORS.green,
  },

  filterText: {
    color: COLORS.navy,
    fontSize: 11,
    fontWeight: '900',
  },

  filterTextActive: {
    color: COLORS.white,
  },

  detailCard: {
    backgroundColor: COLORS.white,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 14,
    marginBottom: 14,
  },

  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  detailIcon: {
    width: 50,
    height: 50,
    borderRadius: 18,
    backgroundColor: COLORS.softPurple,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },

  detailInfo: {
    flex: 1,
  },

  detailTitle: {
    color: COLORS.navy,
    fontSize: 15,
    fontWeight: '900',
  },

  detailSub: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '700',
    marginTop: 3,
  },

  statusPill: {
    minHeight: 27,
    borderRadius: 14,
    paddingHorizontal: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },

  statusText: {
    fontSize: 10,
    fontWeight: '900',
  },

  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: 14,
  },

  infoBox: {
    width: '48.5%',
    borderRadius: 16,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 10,
    marginBottom: 8,
  },

  infoBoxLabel: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: '800',
  },

  infoBoxValue: {
    color: COLORS.navy,
    fontSize: 12.5,
    fontWeight: '900',
    marginTop: 3,
  },

  customerBox: {
    borderRadius: 18,
    backgroundColor: '#F8FAFC',
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    marginTop: 4,
  },

  customerBoxTitle: {
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: '900',
    marginBottom: 8,
  },

  infoLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 8,
  },

  infoLineLabel: {
    width: 72,
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '800',
    marginLeft: 6,
  },

  infoLineValue: {
    flex: 1,
    color: COLORS.navy,
    fontSize: 11.5,
    fontWeight: '800',
    lineHeight: 16,
  },

  actionRow: {
    flexDirection: 'row',
    marginTop: 12,
  },

  actionButton: {
    flex: 1,
    minHeight: 42,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginRight: 8,
  },

  callButton: {
    borderColor: COLORS.blue,
    backgroundColor: COLORS.softBlue,
  },

  whatsappButton: {
    borderColor: COLORS.green,
    backgroundColor: COLORS.softGreen,
    marginRight: 0,
  },

  actionText: {
    fontSize: 12,
    fontWeight: '900',
    marginLeft: 5,
  },

  approvalRow: {
    flexDirection: 'row',
    marginTop: 10,
  },

  approvalButton: {
    flex: 1,
    minHeight: 42,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginRight: 7,
  },

  rejectButton: {
    borderColor: COLORS.red,
    backgroundColor: COLORS.softRed,
  },

  confirmButton: {
    borderColor: COLORS.green,
    backgroundColor: COLORS.softGreen,
  },

  completeButton: {
    borderColor: COLORS.blue,
    backgroundColor: COLORS.softBlue,
    marginRight: 0,
  },

  approvalText: {
    fontSize: 11,
    fontWeight: '900',
    marginLeft: 4,
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },

  sectionTitle: {
    color: COLORS.navy,
    fontSize: 15,
    fontWeight: '900',
  },

  sectionHint: {
    color: COLORS.muted,
    fontSize: 10.5,
    fontWeight: '800',
  },

  bookingRow: {
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.white,
    borderRadius: 18,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },

  bookingRowActive: {
    borderColor: COLORS.green,
    backgroundColor: COLORS.softGreen,
  },

  bookingIcon: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  bookingInfo: {
    flex: 1,
    paddingRight: 8,
  },

  bookingTitle: {
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: '900',
  },

  bookingMeta: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '800',
    marginTop: 3,
  },

  bookingDate: {
    color: COLORS.green,
    fontSize: 10,
    fontWeight: '900',
    marginTop: 4,
  },

  bookingRight: {
    alignItems: 'flex-end',
  },

  bookingAmount: {
    color: COLORS.navy,
    fontSize: 12,
    fontWeight: '900',
    marginBottom: 6,
  },

  emptyBox: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 18,
    padding: 18,
    alignItems: 'center',
    marginBottom: 20,
  },

  emptyTitle: {
    color: COLORS.navy,
    fontSize: 14,
    fontWeight: '900',
    marginTop: 8,
  },

  emptyText: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
});