import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  TextInput,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '../../utils/appStorage';
import { listAllBookings } from '../../api/realEstateApi';

import TMBottomNavigation from '../../navigation/TelecallerManagerBottomNavigation';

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
    await AsyncStorage.setItem(key, JSON.stringify(Array.isArray(array) ? array : []));
  } catch (error) {
    // no alert
  }
}

async function readManyBookings() {
  const rows = [];

  for (const key of BOOKING_KEYS) {
    const data = await readJsonArray(key);

    rows.push(
      ...data.map((item, index) => ({
        ...item,
        sourceKey: key,
        sourceIndex: index,
      }))
    );
  }

  return rows;
}

function getBookingId(item, index = 0) {
  return toText(
    item?.id ||
      item?.bookingId ||
      item?.requestId ||
      item?.reservationId ||
      item?.orderId ||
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

  if (
    value.includes('complete') ||
    value.includes('closed') ||
    value.includes('done')
  ) {
    return 'Completed';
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
    value.includes('reject')
  ) {
    return 'Failed';
  }

  return 'Pending';
}

function normalizeBooking(item, index = 0) {
  const id = getBookingId(item, index);
  const createdAt = getBookingDate(item) || new Date().toISOString();

  return {
    ...item,
    id,
    bookingId: id,
    customerName: toText(
      item?.customerName ||
        item?.name ||
        item?.userName ||
        item?.clientName ||
        item?.buyerName,
      'Customer'
    ),
    phone: toText(
      item?.phone ||
        item?.mobile ||
        item?.customerPhone ||
        item?.customerMobile ||
        item?.contact,
      ''
    ),
    email: toText(item?.email || item?.customerEmail, ''),
    ventureName: toText(
      item?.ventureName ||
        item?.projectName ||
        item?.propertyName ||
        item?.siteName,
      'Venture'
    ),
    unitName: toText(
      item?.unitName ||
        item?.unitNumber ||
        item?.plotNumber ||
        item?.plotNo ||
        item?.flatNumber ||
        item?.villaNumber,
      'Unit'
    ),
    unitType: toText(
      item?.unitType ||
        item?.propertyType ||
        item?.type ||
        'Plot'
    ),
    area: toText(item?.area || item?.size || item?.sqft, '-'),
    facing: toText(item?.facing || item?.direction, '-'),
    price: item?.price || item?.amount || item?.totalAmount || item?.unitPrice || 0,
    paidAmount:
      item?.paidAmount ||
      item?.bookingAmount ||
      item?.advanceAmount ||
      item?.amountPaid ||
      item?.paymentAmount ||
      0,
    paymentStatus: normalizePaymentStatus(
      item?.paymentStatus ||
        item?.paymentStage ||
        item?.payment_status
    ),
    status: normalizeStatus(item?.status || item?.bookingStatus),
    bookingStage: toText(
      item?.bookingStage ||
        item?.stage ||
        item?.approvalStage ||
        'Manager Review'
    ),
    createdAt,
    updatedAt: item?.updatedAt || '',
    remarks: toText(item?.remarks || item?.note || item?.message, ''),
    sourceKey: item?.sourceKey || 'MM_BOOKINGS',
    sourceIndex: item?.sourceIndex || index,
  };
}

function mergeUniqueBookings(list) {
  const map = new Map();

  list.forEach((item, index) => {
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
  const targetKey = updatedBooking?.sourceKey || 'MM_BOOKINGS';

  const rows = await readJsonArray(targetKey);

  const existsInSource = rows.some((item, index) => {
    const normalized = normalizeBooking(
      {
        ...item,
        sourceKey: targetKey,
        sourceIndex: index,
      },
      index
    );

    return normalized.bookingId === updatedBooking.bookingId;
  });

  if (existsInSource) {
    const updatedRows = rows.map((item, index) => {
      const normalized = normalizeBooking(
        {
          ...item,
          sourceKey: targetKey,
          sourceIndex: index,
        },
        index
      );

      if (normalized.bookingId !== updatedBooking.bookingId) return item;

      return {
        ...item,
        ...updatedBooking,
        id: updatedBooking.bookingId,
        bookingId: updatedBooking.bookingId,
      };
    });

    await writeJsonArray(targetKey, updatedRows);
  }

  const managerRows = await readJsonArray('MM_BOOKINGS');

  const managerExists = managerRows.some((item, index) => {
    const normalized = normalizeBooking(
      {
        ...item,
        sourceKey: 'MM_BOOKINGS',
        sourceIndex: index,
      },
      index
    );

    return normalized.bookingId === updatedBooking.bookingId;
  });

  const finalManagerRows = managerExists
    ? managerRows.map((item, index) => {
        const normalized = normalizeBooking(
          {
            ...item,
            sourceKey: 'MM_BOOKINGS',
            sourceIndex: index,
          },
          index
        );

        if (normalized.bookingId !== updatedBooking.bookingId) return item;

        return {
          ...item,
          ...updatedBooking,
          id: updatedBooking.bookingId,
          bookingId: updatedBooking.bookingId,
        };
      })
    : [
        {
          ...updatedBooking,
          id: updatedBooking.bookingId,
          bookingId: updatedBooking.bookingId,
        },
        ...managerRows,
      ];

  await writeJsonArray('MM_BOOKINGS', finalManagerRows);
}

export default function TMBookingScreen({ navigation }) {
  const [bookings, setBookings] = useState([]);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [activeFilter, setActiveFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState('');

  React.useEffect(() => {
    const unsubscribe = navigation?.addListener?.('focus', loadBookings);
    loadBookings();

    return unsubscribe;
  }, [navigation]);

  async function loadBookings() {
    setMessage('');

    const remote = await listAllBookings();
    const backendRows = remote?.ok && Array.isArray(remote.data) ? remote.data : [];
    if (backendRows.length) {
      await writeJsonArray('AUROV_BOOKINGS', backendRows);
    }
    const rows = [...backendRows, ...(await readManyBookings())];
    const merged = mergeUniqueBookings(rows);

    setBookings(merged);

    setSelectedBooking(current => {
      if (!current) return merged[0] || null;

      return (
        merged.find(item => item.bookingId === current.bookingId) ||
        merged[0] ||
        null
      );
    });
  }

  const summary = bookings.reduce(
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

  const filteredBookings = bookings.filter(item => {
    const query = search.trim().toLowerCase();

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

  function getFilterCount(filter) {
    return bookings.filter(item => applyFilter(item, filter)).length;
  }

  async function updateStatus(status) {
    if (!selectedBooking) return;

    const now = new Date().toISOString();

    const updatedBooking = {
      ...selectedBooking,
      status,
      bookingStatus: status,
      bookingStage:
        status === 'Confirmed'
          ? 'Confirmed by CRM Manager'
          : status === 'Rejected'
            ? 'Rejected by CRM Manager'
            : status === 'Completed'
              ? 'Booking Completed'
              : 'Manager Review',
      updatedAt: now,
      managerUpdatedAt: now,
      managerAction: status,
    };

    await updateBookingInStorage(updatedBooking);

    setBookings(current =>
      current.map(item =>
        item.bookingId === selectedBooking.bookingId ? updatedBooking : item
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

    Linking.openURL(`tel:${cleanPhone}`).catch(() => {
      setMessage('Unable to open phone dialer.');
    });
  }

  function openWhatsApp(phone) {
    const cleanPhone = String(phone || '').replace(/[^\d]/g, '');

    if (!cleanPhone) {
      setMessage('Customer phone number not available.');
      return;
    }

    Linking.openURL(`https://wa.me/${cleanPhone}`).catch(() => {
      setMessage('Unable to open WhatsApp.');
    });
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollBody}
      >
        <View style={styles.header}>
          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.backBtn}
            onPress={() => navigation?.goBack?.()}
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

        {message ? (
          <View style={styles.messageBox}>
            <Ionicons name="information-circle-outline" size={18} color={COLORS.green} />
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

            <View style={{ flex: 1 }}>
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
          />
        </View>

        <View style={styles.filterRow}>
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
        </View>

        {selectedBooking ? (
          <View style={styles.detailCard}>
            <View style={styles.detailHeader}>
              <View style={styles.detailIcon}>
                <Ionicons name="receipt-outline" size={24} color={COLORS.purple} />
              </View>

              <View style={{ flex: 1 }}>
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

              <InfoLine icon="person-outline" label="Name" value={selectedBooking.customerName} />
              <InfoLine icon="call-outline" label="Phone" value={selectedBooking.phone || '-'} />
              <InfoLine icon="mail-outline" label="Email" value={selectedBooking.email || '-'} />
              <InfoLine icon="location-outline" label="Venture" value={selectedBooking.ventureName} />
              <InfoLine icon="cube-outline" label="Unit" value={`${selectedBooking.unitName} • ${selectedBooking.area} • ${selectedBooking.facing}`} />
              <InfoLine icon="flag-outline" label="Stage" value={selectedBooking.bookingStage} />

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
                <Text style={[styles.actionText, { color: COLORS.blue }]}>Call</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                style={[styles.actionButton, styles.whatsappButton]}
                onPress={() => openWhatsApp(selectedBooking.phone)}
              >
                <Ionicons name="logo-whatsapp" size={17} color={COLORS.green} />
                <Text style={[styles.actionText, { color: COLORS.green }]}>WhatsApp</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.approvalRow}>
              <TouchableOpacity
                activeOpacity={0.85}
                style={[styles.approvalButton, styles.rejectButton]}
                onPress={() => updateStatus('Rejected')}
              >
                <Ionicons name="close-circle-outline" size={18} color={COLORS.red} />
                <Text style={[styles.approvalText, { color: COLORS.red }]}>Reject</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                style={[styles.approvalButton, styles.confirmButton]}
                onPress={() => updateStatus('Confirmed')}
              >
                <Ionicons name="checkmark-circle-outline" size={18} color={COLORS.green} />
                <Text style={[styles.approvalText, { color: COLORS.green }]}>Confirm</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                style={[styles.approvalButton, styles.completeButton]}
                onPress={() => updateStatus('Completed')}
              >
                <Ionicons name="checkmark-done-outline" size={18} color={COLORS.blue} />
                <Text style={[styles.approvalText, { color: COLORS.blue }]}>Complete</Text>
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

      <TMBottomNavigation navigation={navigation} active="Home" />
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

  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 12,
  },

  filterChip: {
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: '#F1F5F9',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 7,
    marginRight: 7,
    marginBottom: 8,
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
