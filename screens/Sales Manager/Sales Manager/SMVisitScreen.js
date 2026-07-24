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
import AsyncStorage from '../../../utils/appStorage';
import { listAllSiteVisits, updateSiteVisitFollowUp } from '../../../api/realEstateApi';

import SMBottomNavigation from '../../../navigation/Smbottomnavigation';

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

const VISIT_KEYS = [
  'SM_SITE_VISITS',
  'SM_VISITS',
  'SM_VISIT_REQUESTS',
  'MM_SITE_VISITS',
  'MM_VISITS',
  'MM_VISIT_REQUESTS',
  'MARKETING_MANAGER_VISITS',
  'CUSTOMER_SITE_VISITS',
  'SITE_VISIT_REQUESTS',
  'SITE_VISITS',
  'BOOK_SITE_VISITS',
  'AUROV_SITE_VISITS',
];

const STATUS_FILTERS = [
  'All',
  'Pending',
  'Scheduled',
  'Completed',
  'Cancelled',
];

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

function formatTime(value) {
  const date = safeDate(value);

  if (!date) return toText(value, '-');

  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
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
    parsed.visits,
    parsed.siteVisits,
    parsed.requests,
    parsed.items,
    parsed.data,
    parsed.records,
    parsed.customerVisits,
    parsed.siteVisitRequests,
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
    // no alert
  }
}

async function readManyVisits() {
  const rows = [];

  for (const key of VISIT_KEYS) {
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

function getVisitId(item, index = 0) {
  return toText(
    item?.id ||
      item?.visitId ||
      item?.siteVisitId ||
      item?.requestId ||
      item?.bookingId ||
      `VISIT-${index}`
  );
}

function getVisitDate(item) {
  return (
    item?.visitDate ||
    item?.scheduledDate ||
    item?.siteVisitDate ||
    item?.date ||
    item?.createdAt ||
    item?.bookedAt ||
    item?.updatedAt ||
    null
  );
}

function normalizeStatus(status) {
  const value = String(status || '').toLowerCase();

  if (
    value.includes('complete') ||
    value.includes('visited') ||
    value.includes('done') ||
    value.includes('closed')
  ) {
    return 'Completed';
  }

  if (
    value.includes('cancel') ||
    value.includes('reject') ||
    value.includes('decline')
  ) {
    return 'Cancelled';
  }

  if (
    value.includes('schedule') ||
    value.includes('assigned') ||
    value.includes('confirm') ||
    value.includes('approved')
  ) {
    return 'Scheduled';
  }

  return 'Pending';
}

function normalizeVisit(item, index = 0) {
  const id = getVisitId(item, index);
  const visitDate = getVisitDate(item) || new Date().toISOString();

  return {
    ...item,
    id,
    visitId: id,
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
    visitDate,
    visitTime: toText(item?.visitTime || item?.time || item?.slot || ''),
    address: toText(
      item?.address ||
        item?.siteAddress ||
        item?.location ||
        item?.pickupAddress ||
        item?.ventureAddress,
      ''
    ),
    assignedTo: toText(
      item?.assignedTo ||
        item?.executiveName ||
        item?.employeeName ||
        item?.staffName,
      'Not Assigned'
    ),
    status: normalizeStatus(item?.status || item?.visitStatus),
    stage: toText(
      item?.stage ||
        item?.visitStage ||
        item?.approvalStage ||
        'Manager Review'
    ),
    createdAt: item?.createdAt || visitDate,
    updatedAt: item?.updatedAt || '',
    remarks: toText(item?.remarks || item?.note || item?.message, ''),
    sourceKey: item?.sourceKey || 'MM_SITE_VISITS',
    sourceIndex: item?.sourceIndex || index,
  };
}

function mergeUniqueVisits(list) {
  const map = new Map();

  list.forEach((item, index) => {
    const normalized = normalizeVisit(item, index);
    const key = normalized.visitId;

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
    const first = safeDate(a.visitDate)?.getTime() || 0;
    const second = safeDate(b.visitDate)?.getTime() || 0;

    return second - first;
  });
}

function applyFilter(item, filter) {
  if (filter === 'All') return true;
  return normalizeStatus(item.status) === filter;
}

function getStatusColors(status) {
  const value = normalizeStatus(status);

  if (value === 'Completed') {
    return {
      bg: COLORS.softGreen,
      color: COLORS.green,
      icon: 'checkmark-done-outline',
    };
  }

  if (value === 'Cancelled') {
    return {
      bg: COLORS.softRed,
      color: COLORS.red,
      icon: 'close-circle-outline',
    };
  }

  if (value === 'Scheduled') {
    return {
      bg: COLORS.softBlue,
      color: COLORS.blue,
      icon: 'calendar-outline',
    };
  }

  return {
    bg: COLORS.softOrange,
    color: COLORS.orange,
    icon: 'time-outline',
  };
}

async function updateVisitInStorage(updatedVisit) {
  const targetKey = updatedVisit?.sourceKey || 'MM_SITE_VISITS';

  const rows = await readJsonArray(targetKey);

  const existsInSource = rows.some((item, index) => {
    const normalized = normalizeVisit(
      {
        ...item,
        sourceKey: targetKey,
        sourceIndex: index,
      },
      index
    );

    return normalized.visitId === updatedVisit.visitId;
  });

  if (existsInSource) {
    const updatedRows = rows.map((item, index) => {
      const normalized = normalizeVisit(
        {
          ...item,
          sourceKey: targetKey,
          sourceIndex: index,
        },
        index
      );

      if (normalized.visitId !== updatedVisit.visitId) return item;

      return {
        ...item,
        ...updatedVisit,
        id: updatedVisit.visitId,
        visitId: updatedVisit.visitId,
      };
    });

    await writeJsonArray(targetKey, updatedRows);
  }

  const managerRows = await readJsonArray('MM_SITE_VISITS');

  const managerExists = managerRows.some((item, index) => {
    const normalized = normalizeVisit(
      {
        ...item,
        sourceKey: 'MM_SITE_VISITS',
        sourceIndex: index,
      },
      index
    );

    return normalized.visitId === updatedVisit.visitId;
  });

  const finalManagerRows = managerExists
    ? managerRows.map((item, index) => {
        const normalized = normalizeVisit(
          {
            ...item,
            sourceKey: 'MM_SITE_VISITS',
            sourceIndex: index,
          },
          index
        );

        if (normalized.visitId !== updatedVisit.visitId) return item;

        return {
          ...item,
          ...updatedVisit,
          id: updatedVisit.visitId,
          visitId: updatedVisit.visitId,
        };
      })
    : [
        {
          ...updatedVisit,
          id: updatedVisit.visitId,
          visitId: updatedVisit.visitId,
        },
        ...managerRows,
      ];

  await writeJsonArray('MM_SITE_VISITS', finalManagerRows);
}

export default function SMVisitScreen({ navigation }) {
  const [visits, setVisits] = useState([]);
  const [selectedVisit, setSelectedVisit] = useState(null);
  const [activeFilter, setActiveFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState('');

  React.useEffect(() => {
    const unsubscribe = navigation?.addListener?.('focus', loadVisits);
    loadVisits();

    return unsubscribe;
  }, [navigation]);

  async function loadVisits() {
    setMessage('');

    const remote = await listAllSiteVisits();
    const backendRows = remote?.ok && Array.isArray(remote.data) ? remote.data : [];
    if (backendRows.length) {
      await writeJsonArray('AUROV_SITE_VISITS', backendRows);
    }
    const rows = [...backendRows, ...(await readManyVisits())];
    const merged = mergeUniqueVisits(rows);

    setVisits(merged);

    setSelectedVisit(current => {
      if (!current) return merged[0] || null;

      return (
        merged.find(item => item.visitId === current.visitId) ||
        merged[0] ||
        null
      );
    });
  }

  const summary = visits.reduce(
    (acc, item) => {
      const status = normalizeStatus(item.status);

      acc.total += 1;

      if (isToday(item.visitDate)) acc.today += 1;
      if (status === 'Pending') acc.pending += 1;
      if (status === 'Scheduled') acc.scheduled += 1;
      if (status === 'Completed') acc.completed += 1;
      if (status === 'Cancelled') acc.cancelled += 1;

      return acc;
    },
    {
      total: 0,
      today: 0,
      pending: 0,
      scheduled: 0,
      completed: 0,
      cancelled: 0,
    }
  );

  const filteredVisits = visits.filter(item => {
    const query = search.trim().toLowerCase();

    const matchFilter = applyFilter(item, activeFilter);

    const matchSearch =
      !query ||
      String(item.customerName).toLowerCase().includes(query) ||
      String(item.phone).toLowerCase().includes(query) ||
      String(item.ventureName).toLowerCase().includes(query) ||
      String(item.unitName).toLowerCase().includes(query) ||
      String(item.visitId).toLowerCase().includes(query) ||
      String(item.assignedTo).toLowerCase().includes(query);

    return matchFilter && matchSearch;
  });

  function getFilterCount(filter) {
    return visits.filter(item => applyFilter(item, filter)).length;
  }

  async function updateStatus(status) {
    if (!selectedVisit) return;

    const now = new Date().toISOString();

    const updatedVisit = {
      ...selectedVisit,
      status,
      visitStatus: status,
      stage:
        status === 'Scheduled'
          ? 'Scheduled by Sales Manager'
          : status === 'Completed'
            ? 'Visit Completed'
            : status === 'Cancelled'
              ? 'Cancelled by Sales Manager'
              : 'Manager Review',
      updatedAt: now,
      managerUpdatedAt: now,
      managerAction: status,
    };

    await updateSiteVisitFollowUp(updatedVisit.visitId, { status, visitStatus: status, followUpStatus: status, notes: updatedVisit.stage }).catch(() => {});
    await updateVisitInStorage(updatedVisit);

    setVisits(current =>
      current.map(item =>
        item.visitId === selectedVisit.visitId ? updatedVisit : item
      )
    );

    setSelectedVisit(updatedVisit);
    setMessage(`Site visit marked as ${status}.`);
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

  function openMap(address) {
    const finalAddress = String(address || '').trim();

    if (!finalAddress) {
      setMessage('Site address not available.');
      return;
    }

    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      finalAddress
    )}`;

    Linking.openURL(url).catch(() => {
      setMessage('Unable to open map.');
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
            <Text style={styles.headerTitle}>Site Visits</Text>
            <Text style={styles.headerSub}>
              Customer visit requests and follow-up tracking
            </Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.refreshBtn}
            onPress={loadVisits}
          >
            <Ionicons name="refresh-outline" size={19} color={COLORS.white} />
          </TouchableOpacity>
        </View>

        {message ? (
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
            icon="calendar-outline"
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
            title="Completed"
            value={summary.completed}
            icon="checkmark-done-outline"
            color={COLORS.green}
            bg={COLORS.softGreen}
          />
        </View>

        <View style={styles.heroCard}>
          <View style={styles.heroIcon}>
            <Ionicons name="location-outline" size={26} color={COLORS.orange} />
          </View>

          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle}>Today Site Visit Plan</Text>
            <Text style={styles.heroSub}>
              {summary.today} visit(s) scheduled for today • {summary.pending} waiting for action
            </Text>
          </View>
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

        {selectedVisit ? (
          <View style={styles.detailCard}>
            <View style={styles.detailHeader}>
              <View style={styles.detailIcon}>
                <Ionicons
                  name="calendar-outline"
                  size={24}
                  color={COLORS.orange}
                />
              </View>

              <View style={{ flex: 1 }}>
                <Text style={styles.detailTitle} numberOfLines={1}>
                  {selectedVisit.customerName}
                </Text>
                <Text style={styles.detailSub} numberOfLines={1}>
                  {selectedVisit.ventureName} • {selectedVisit.unitName}
                </Text>
              </View>

              <StatusPill status={selectedVisit.status} />
            </View>

            <View style={styles.infoGrid}>
              <InfoBox label="Visit ID" value={selectedVisit.visitId} />
              <InfoBox label="Visit Date" value={formatDate(selectedVisit.visitDate)} />
              <InfoBox
                label="Visit Time"
                value={selectedVisit.visitTime || formatTime(selectedVisit.visitDate)}
              />
              <InfoBox label="Assigned To" value={selectedVisit.assignedTo} />
              <InfoBox label="Unit Type" value={selectedVisit.unitType} />
              <InfoBox label="Status" value={selectedVisit.status} />
            </View>

            <View style={styles.customerBox}>
              <Text style={styles.customerBoxTitle}>Visit Details</Text>

              <InfoLine
                icon="person-outline"
                label="Name"
                value={selectedVisit.customerName}
              />

              <InfoLine
                icon="call-outline"
                label="Phone"
                value={selectedVisit.phone || '-'}
              />

              <InfoLine
                icon="mail-outline"
                label="Email"
                value={selectedVisit.email || '-'}
              />

              <InfoLine
                icon="location-outline"
                label="Venture"
                value={selectedVisit.ventureName}
              />

              <InfoLine
                icon="cube-outline"
                label="Unit"
                value={`${selectedVisit.unitName} • ${selectedVisit.unitType}`}
              />

              <InfoLine
                icon="map-outline"
                label="Address"
                value={selectedVisit.address || '-'}
              />

              <InfoLine
                icon="flag-outline"
                label="Stage"
                value={selectedVisit.stage}
              />

              {selectedVisit.remarks ? (
                <InfoLine
                  icon="chatbubble-ellipses-outline"
                  label="Remarks"
                  value={selectedVisit.remarks}
                />
              ) : null}
            </View>

            <View style={styles.actionRow}>
              <TouchableOpacity
                activeOpacity={0.85}
                style={[styles.actionButton, styles.callButton]}
                onPress={() => callCustomer(selectedVisit.phone)}
              >
                <Ionicons name="call-outline" size={17} color={COLORS.blue} />
                <Text style={[styles.actionText, { color: COLORS.blue }]}>
                  Call
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                style={[styles.actionButton, styles.whatsappButton]}
                onPress={() => openWhatsApp(selectedVisit.phone)}
              >
                <Ionicons name="logo-whatsapp" size={17} color={COLORS.green} />
                <Text style={[styles.actionText, { color: COLORS.green }]}>
                  WhatsApp
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                style={[styles.actionButton, styles.mapButton]}
                onPress={() => openMap(selectedVisit.address)}
              >
                <Ionicons name="map-outline" size={17} color={COLORS.orange} />
                <Text style={[styles.actionText, { color: COLORS.orange }]}>
                  Map
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.approvalRow}>
              <TouchableOpacity
                activeOpacity={0.85}
                style={[styles.approvalButton, styles.scheduleButton]}
                onPress={() => updateStatus('Scheduled')}
              >
                <Ionicons
                  name="calendar-outline"
                  size={18}
                  color={COLORS.blue}
                />
                <Text style={[styles.approvalText, { color: COLORS.blue }]}>
                  Schedule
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
                  color={COLORS.green}
                />
                <Text style={[styles.approvalText, { color: COLORS.green }]}>
                  Complete
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                style={[styles.approvalButton, styles.cancelButton]}
                onPress={() => updateStatus('Cancelled')}
              >
                <Ionicons
                  name="close-circle-outline"
                  size={18}
                  color={COLORS.red}
                />
                <Text style={[styles.approvalText, { color: COLORS.red }]}>
                  Cancel
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Visit List</Text>
          <Text style={styles.sectionHint}>{filteredVisits.length} found</Text>
        </View>

        {filteredVisits.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="calendar-outline" size={30} color={COLORS.muted} />
            <Text style={styles.emptyTitle}>No site visits found</Text>
            <Text style={styles.emptyText}>
              Customer site visit requests will appear here when available.
            </Text>
          </View>
        ) : (
          filteredVisits.map(item => (
            <VisitRow
              key={`${item.visitId}-${item.sourceKey}`}
              item={item}
              active={selectedVisit?.visitId === item.visitId}
              onPress={() => {
                setSelectedVisit(item);
                setMessage('');
              }}
            />
          ))
        )}
      </ScrollView>

      <SMBottomNavigation navigation={navigation} active="Home" />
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

function VisitRow({ item, active, onPress }) {
  const color = getStatusColors(item.status);

  return (
    <TouchableOpacity
      activeOpacity={0.88}
      style={[
        styles.visitRow,
        active && styles.visitRowActive,
      ]}
      onPress={onPress}
    >
      <View style={[styles.visitIcon, { backgroundColor: color.bg }]}>
        <Ionicons name={color.icon} size={20} color={color.color} />
      </View>

      <View style={styles.visitInfo}>
        <Text style={styles.visitTitle} numberOfLines={1}>
          {item.customerName}
        </Text>

        <Text style={styles.visitMeta} numberOfLines={1}>
          {item.ventureName} • {item.unitName}
        </Text>

        <Text style={styles.visitDate} numberOfLines={1}>
          {formatDateTime(item.visitDate)}
        </Text>
      </View>

      <View style={styles.visitRight}>
        <Text style={styles.visitTime}>
          {item.visitTime || formatTime(item.visitDate)}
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

  heroCard: {
    backgroundColor: COLORS.deepNavy,
    borderRadius: 22,
    padding: 15,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },

  heroIcon: {
    width: 50,
    height: 50,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },

  heroTitle: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '900',
  },

  heroSub: {
    color: '#D8E6FF',
    fontSize: 11,
    fontWeight: '700',
    marginTop: 3,
    lineHeight: 16,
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
    backgroundColor: COLORS.softOrange,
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
    marginRight: 7,
  },

  callButton: {
    borderColor: COLORS.blue,
    backgroundColor: COLORS.softBlue,
  },

  whatsappButton: {
    borderColor: COLORS.green,
    backgroundColor: COLORS.softGreen,
  },

  mapButton: {
    borderColor: COLORS.orange,
    backgroundColor: COLORS.softOrange,
    marginRight: 0,
  },

  actionText: {
    fontSize: 11,
    fontWeight: '900',
    marginLeft: 4,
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

  scheduleButton: {
    borderColor: COLORS.blue,
    backgroundColor: COLORS.softBlue,
  },

  completeButton: {
    borderColor: COLORS.green,
    backgroundColor: COLORS.softGreen,
  },

  cancelButton: {
    borderColor: COLORS.red,
    backgroundColor: COLORS.softRed,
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

  visitRow: {
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.white,
    borderRadius: 18,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },

  visitRowActive: {
    borderColor: COLORS.green,
    backgroundColor: COLORS.softGreen,
  },

  visitIcon: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  visitInfo: {
    flex: 1,
    paddingRight: 8,
  },

  visitTitle: {
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: '900',
  },

  visitMeta: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '800',
    marginTop: 3,
  },

  visitDate: {
    color: COLORS.green,
    fontSize: 10,
    fontWeight: '900',
    marginTop: 4,
  },

  visitRight: {
    alignItems: 'flex-end',
  },

  visitTime: {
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
