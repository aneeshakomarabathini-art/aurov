import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Image,
  TextInput,
  Modal,
  Linking,
  Platform,
  useWindowDimensions,
  BackHandler,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import OperationsBottomNavigation from '../../navigation/OperationsBottomNavigation';
import { useApp } from '../../context/AppContext';
import { listAllBookings, listAllSiteVisits, approveBooking, rejectBooking, updateBookingFollowUp, updateSiteVisitFollowUp } from '../../api/realEstateApi';

const LOGO = require('../../assets/images/homelogo.png');

const COLORS = {
  navy: '#082B5F',
  navyDark: '#061B3E',
  text: '#24314D',
  muted: '#667085',
  teal: '#008B8B',
  tealDark: '#006E70',
  tealSoft: '#E7F8F7',
  white: '#FFFFFF',
  bg: '#FBFEFF',
  line: '#E2E8F0',
  green: '#2F8A19',
  greenSoft: '#EAF8E4',
  orange: '#F57C00',
  orangeSoft: '#FFF0DF',
  blue: '#0C65A8',
  blueSoft: '#E9F4FF',
  red: '#D92D20',
  redSoft: '#FFE7E5',
  purple: '#6941C6',
  purpleSoft: '#F1EAFE',
  greySoft: '#F2F4F7',
};

const SHADOW = {
  shadowColor: '#0B1F3D',
  shadowOpacity: 0.06,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 5 },
  elevation: 3,
};

const FALLBACK_IMAGE =
  'https://placehold.co/900x560/EFF6FF/082B5F/png?text=Aurov+Realty';

const DOCUMENT_TYPES = ['PDF', 'JPG', 'PNG'];

function getImageSource(image) {
  if (!image) return { uri: FALLBACK_IMAGE };
  if (typeof image === 'string') return { uri: image.trim() || FALLBACK_IMAGE };
  if (image && typeof image === 'object' && 'uri' in image && !String(image.uri || '').trim()) return { uri: FALLBACK_IMAGE };
  return image;
}

function normalizeStatus(value) {
  return String(value || '').trim().toUpperCase();
}

function parseAmount(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;

  const number = Number(
    String(value || '')
      .replace(/,/g, '')
      .replace(/[^\d.]/g, '')
  );

  return Number.isFinite(number) ? number : 0;
}


function cleanText(value, fallback = '') {
  if (value === undefined || value === null) return fallback;
  if (typeof value === 'object') return fallback;
  const text = String(value).trim();
  return text || fallback;
}

function getDisplayText(value, fallback = '') {
  if (value === undefined || value === null) return fallback;
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value).trim() || fallback;
  }

  if (typeof value === 'object') {
    const nested =
      value.assignedTo ||
      value.assignedName ||
      value.employeeName ||
      value.name ||
      value.fullName ||
      value.customerName ||
      value.phone ||
      value.mobile ||
      value.assignedPhone ||
      value.remarks ||
      value.note ||
      value.notes ||
      value.status ||
      value.visitStatus;

    if (nested !== undefined && nested !== null && nested !== value) {
      return getDisplayText(nested, fallback);
    }

    return fallback;
  }

  return fallback;
}

function getNoteText(value, fallback = '') {
  if (value === undefined || value === null) return fallback;
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value).trim() || fallback;
  }

  if (typeof value === 'object') {
    const nested = value.notes || value.note || value.remarks || value.description || value.message || '';
    return getDisplayText(nested, fallback);
  }

  return fallback;
}

function getStableBookingKey(booking = {}) {
  const direct = cleanText(booking.id || booking.bookingId || booking.requestId || booking.reservationId, '');
  if (direct) return direct;

  const logical = [
    booking.customerId || booking.userId || booking.customerEmail || booking.email || booking.phone,
    booking.ventureId || booking.projectId || booking.ventureName || booking.projectName,
    booking.unitId || booking.unitNumber || booking.unitNo,
    booking.createdAt || booking.bookingDate || booking.dateTime,
  ].map(item => cleanText(item, '')).filter(Boolean).join('|');

  return logical || 'booking-unknown';
}

function getStableVisitKey(visit = {}) {
  const direct = cleanText(visit.id || visit.visitId || visit.siteVisitId || visit.requestId, '');
  if (direct) return direct;

  const logical = [
    visit.customerId || visit.userId || visit.customerEmail || visit.email || visit.phone,
    visit.ventureId || visit.projectId || visit.ventureName || visit.projectName,
    visit.unitId || visit.unitNumber || visit.unitNo,
    visit.visitDate || visit.scheduledDate || visit.date,
    visit.visitTime || visit.timeSlot || visit.slot || visit.time,
  ].map(item => cleanText(item, '')).filter(Boolean).join('|');

  return logical || 'visit-unknown';
}

function getLatestTime(row = {}) {
  const candidates = [
    row.paymentUpdatedAt,
    row.paidAt,
    row.approvedAt,
    row.operationsApprovedAt,
    row.updatedAt,
    row.createdAt,
    row.bookingDate,
    row.visitDate,
    row.dateTime,
    row.date,
  ];

  for (const value of candidates) {
    if (!value) continue;
    const time = new Date(value).getTime();
    if (Number.isFinite(time)) return time;
  }

  return 0;
}

function uniqueLatestRows(rows = [], keyGetter = item => item?.id) {
  const map = new Map();

  rows.filter(Boolean).forEach((row, index) => {
    const key = cleanText(keyGetter(row), `row-${index}`);
    const old = map.get(key);
    if (!old) {
      map.set(key, row);
      return;
    }

    // Prefer the latest row, but preserve any fields missing from the latest row.
    const oldTime = getLatestTime(old);
    const newTime = getLatestTime(row);
    map.set(key, newTime >= oldTime ? { ...old, ...row } : { ...row, ...old });
  });

  return Array.from(map.values()).sort((a, b) => {
    const timeDifference = getLatestTime(b) - getLatestTime(a);
    if (timeDifference !== 0) return timeDifference;
    return cleanText(keyGetter(b), '').localeCompare(cleanText(keyGetter(a), ''));
  });
}

function formatAmount(amount, fallback = 'After approval') {
  if (typeof amount === 'string' && amount.includes('₹')) return amount;

  const number = parseAmount(amount);

  if (!number) return fallback;

  return `₹${number.toLocaleString('en-IN')}`;
}

function formatDate(value) {
  if (!value) return 'Not available';

  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) return String(value);

  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getAllRouteNames(navigation) {
  const names = [];

  try {
    const currentState = navigation?.getState?.();
    if (Array.isArray(currentState?.routeNames)) {
      names.push(...currentState.routeNames);
    }

    const parent = navigation?.getParent?.();
    const parentState = parent?.getState?.();
    if (Array.isArray(parentState?.routeNames)) {
      names.push(...parentState.routeNames);
    }

    const grandParent = parent?.getParent?.();
    const grandParentState = grandParent?.getState?.();
    if (Array.isArray(grandParentState?.routeNames)) {
      names.push(...grandParentState.routeNames);
    }
  } catch (error) {
    return [];
  }

  return [...new Set(names)];
}

function getNavigationForRoute(navigation, routeName) {
  try {
    const currentState = navigation?.getState?.();
    if (currentState?.routeNames?.includes(routeName)) return navigation;

    const parent = navigation?.getParent?.();
    const parentState = parent?.getState?.();
    if (parentState?.routeNames?.includes(routeName)) return parent;

    const grandParent = parent?.getParent?.();
    const grandParentState = grandParent?.getState?.();
    if (grandParentState?.routeNames?.includes(routeName)) return grandParent;
  } catch (error) {
    return navigation;
  }

  return navigation;
}

function safeNavigate(navigation, routeOptions, params = {}) {
  if (!navigation) return;

  const routeList = Array.isArray(routeOptions) ? routeOptions : [routeOptions];
  const allRoutes = getAllRouteNames(navigation);

  if (!allRoutes.length) {
    navigation?.navigate?.(routeList[0], params);
    return;
  }

  const routeName = routeList.find(item => allRoutes.includes(item));

  if (!routeName) {
    console.log('Route not found:', routeList);
    return;
  }

  const targetNavigation = getNavigationForRoute(navigation, routeName);
  targetNavigation?.navigate?.(routeName, params);
}

function callCustomer(phone) {
  const cleanPhone = String(phone || '').replace(/\s/g, '');
  if (!cleanPhone) return;
  Linking.openURL(`tel:${cleanPhone}`).catch(() => {});
}

function getUnitLabel(unit = {}, item = {}) {
  const text = `${unit.unitType || item.unitType || unit.type || ''}`.toLowerCase();

  if (text.includes('flat')) return 'Flat';
  if (text.includes('villa')) return 'Villa';

  return 'Plot';
}

function getPaymentForBooking(app, bookingId) {
  return (app.payments || []).find(payment => payment.bookingId === bookingId) || null;
}

function getDocumentsForBooking(app, booking = {}, localDocuments = []) {
  const fromGetter = app.getDocumentsByBooking?.(booking.id);
  const fromContext = (app.documents || []).filter(document => document.bookingId === booking.id);
  const fromBooking = Array.isArray(booking.documents) ? booking.documents : [];
  const fromLocal = localDocuments.filter(document => document.bookingId === booking.id);

  const allDocs = [
    ...(Array.isArray(fromGetter) ? fromGetter : []),
    ...fromContext,
    ...fromBooking,
    ...fromLocal,
  ];

  const map = new Map();

  allDocs.forEach(document => {
    const id =
      document.id ||
      `${booking.id}-${document.title || document.name || document.url || Date.now()}`;

    map.set(id, {
      ...document,
      id,
      bookingId: booking.id,
    });
  });

  return Array.from(map.values());
}

function getBookingStage(booking = {}, payment = null, documents = []) {
  const status = normalizeStatus(booking.status);
  const paymentStatus = normalizeStatus(payment?.status || booking.paymentStatus);

  if (status === 'REJECTED' || status === 'PAYMENT_REJECTED') return 'Rejected';

  if (documents.length > 0) return 'Documents Uploaded';

  if (
    status === 'CONFIRMED' ||
    status === 'BOOKED' ||
    paymentStatus === '10_PERCENT_VERIFIED' ||
    paymentStatus === 'VERIFIED'
  ) {
    return 'Confirmed';
  }

  if (
    status === 'PAYMENT_UPLOADED' ||
    paymentStatus === 'PENDING_VERIFICATION'
  ) {
    return 'Payment Verification';
  }

  if (
    status === 'PAYMENT_PAID_PENDING_OPERATIONS_APPROVAL' ||
    status === 'PENDING_OPERATIONS_APPROVAL' ||
    status === 'PENDING_OPERATIONS_REVIEW' ||
    status === 'PENDING_OH_REVIEW' ||
    paymentStatus === 'PAID_AWAITING_OPERATIONS_APPROVAL' ||
    paymentStatus === 'PAID_AWAITING_APPROVAL' ||
    paymentStatus === 'PAID'
  ) {
    return 'Operations Review';
  }

  if (
    status === 'ADMIN_APPROVED' ||
    status === 'OPERATIONS_APPROVED' ||
    paymentStatus === 'WAITING_10_PERCENT' ||
    paymentStatus === 'PAYMENT_DUE'
  ) {
    return 'Approved';
  }

  return 'Operations Review';
}

function getStageConfig(stage) {
  if (stage === 'Documents Uploaded') {
    return {
      label: 'DOCUMENTS UPLOADED',
      bg: COLORS.purpleSoft,
      color: COLORS.purple,
      icon: 'documents-outline',
    };
  }

  if (stage === 'Confirmed') {
    return {
      label: 'BOOKING CONFIRMED',
      bg: COLORS.greenSoft,
      color: COLORS.green,
      icon: 'checkmark-circle-outline',
    };
  }

  if (stage === 'Payment Verification') {
    return {
      label: 'VERIFY PAYMENT',
      bg: COLORS.orangeSoft,
      color: COLORS.orange,
      icon: 'shield-checkmark-outline',
    };
  }

  if (stage === 'Approved') {
    return {
      label: 'APPROVED',
      bg: COLORS.blueSoft,
      color: COLORS.blue,
      icon: 'checkmark-done-outline',
    };
  }

  if (stage === 'Rejected') {
    return {
      label: 'REJECTED',
      bg: COLORS.redSoft,
      color: COLORS.red,
      icon: 'close-circle-outline',
    };
  }

  return {
    label: 'OPERATIONS REVIEW',
    bg: COLORS.orangeSoft,
    color: COLORS.orange,
    icon: 'time-outline',
  };
}

function getVisitStage(visit = {}) {
  const status = normalizeStatus(visit.status || visit.visitStatus);

  if (status === 'CONFIRMED' || status === 'ASSIGNED' || status === 'SCHEDULED') return 'Confirmed';
  if (status === 'COMPLETED' || status === 'DONE' || status === 'VISITED') return 'Completed';

  if (
    status === 'REJECTED' ||
    status === 'DECLINED' ||
    status === 'CANCELLED' ||
    status === 'CANCELED'
  ) {
    return 'Rejected';
  }

  return 'Requested';
}

function getVisitStageConfig(stage) {
  if (stage === 'Confirmed') {
    return {
      label: 'VISIT CONFIRMED',
      bg: COLORS.greenSoft,
      color: COLORS.green,
      icon: 'checkmark-circle-outline',
    };
  }

  if (stage === 'Completed') {
    return {
      label: 'VISIT COMPLETED',
      bg: COLORS.blueSoft,
      color: COLORS.blue,
      icon: 'shield-checkmark-outline',
    };
  }

  if (stage === 'Rejected') {
    return {
      label: 'VISIT REJECTED',
      bg: COLORS.redSoft,
      color: COLORS.red,
      icon: 'close-circle-outline',
    };
  }

  return {
    label: 'VISIT REQUESTED',
    bg: COLORS.orangeSoft,
    color: COLORS.orange,
    icon: 'time-outline',
  };
}

function getTenPercentAmount(unit = {}, booking = {}, payment = null) {
  const saved = parseAmount(
    booking.tenPercentAmount ||
      booking.tenPercentText ||
      booking.payableAmount ||
      booking.advanceAmount ||
      payment?.amount
  );

  if (saved > 0) return saved;

  const total = parseAmount(
    booking.totalPropertyValue ||
      booking.totalValue ||
      unit.totalPropertyValue ||
      unit.price ||
      unit.unitPrice ||
      booking.amount
  );

  if (!total) return 0;

  return Math.round(total * 0.1);
}

function emptyDocumentForm() {
  return {
    title: '',
    type: 'PDF',
    permission: 'View Only',
    description: '',
    uri: '',
    fileName: '',
    size: '',
  };
}

function buildBookingItem(app, booking = {}, localDocuments = []) {
  const venture = app.getVentureById?.(booking.ventureId) || booking.venture || {};
  const unit = app.getUnitById?.(booking.unitId) || booking.unit || booking.unitDetails || {};
  const payment = getPaymentForBooking(app, booking.id);
  const documents = getDocumentsForBooking(app, booking, localDocuments);

  const mergedBooking = {
    ...booking,
    paymentStatus: booking.paymentStatus || payment?.paymentStatus || payment?.status || 'NOT_STARTED',
    paymentMethod: booking.paymentMethod || booking.paymentMode || booking.mode || payment?.paymentMethod || payment?.mode || '',
    paidAmount: booking.paidAmount || payment?.amount || '',
    transactionId: payment?.transactionId || booking.transactionId || '',
  };

  const stage = getBookingStage(mergedBooking, payment, documents);
  const unitLabel = getUnitLabel(unit, booking);
  const customer = booking.customer || {};
  const totalValue =
    booking.totalPropertyValue ||
    booking.totalValue ||
    unit.totalPropertyValue ||
    unit.price ||
    unit.unitPrice ||
    booking.amount ||
    '';
  const tenPercentAmount = getTenPercentAmount(unit, mergedBooking, payment);

  return {
    id: booking.id,
    raw: mergedBooking,
    payment,
    documents,
    stage,
    venture,
    unit,
    ventureId: booking.ventureId || venture.id,
    unitId: booking.unitId || unit.id,
    ventureName:
      venture.title ||
      venture.name ||
      booking.ventureName ||
      booking.projectTitle ||
      'Selected Venture',
    location: venture.location || booking.location || 'Location not added',
    unitNumber:
      unit.unitNumber ||
      unit.no ||
      booking.unitNumber ||
      booking.unitNo ||
      '-',
    unitLabel,
    unitText: `${unitLabel} ID: ${
      unit.unitNumber ||
      unit.no ||
      booking.unitNumber ||
      booking.unitNo ||
      '-'
    }`,
    area: unit.area || booking.area || '-',
    facing: unit.facing || booking.facing || '-',
    dimension: unit.dimension || unit.size || booking.dimension || '-',
    floor: unit.floor || booking.floor || '',
    tower: unit.tower || booking.tower || '',
    customer:
      booking.customerName ||
      customer.name ||
      booking.customer ||
      'Customer',
    phone:
      booking.customerPhone ||
      customer.mobile ||
      customer.phone ||
      booking.phone ||
      '',
    email:
      booking.customerEmail ||
      customer.email ||
      booking.email ||
      '',
    address:
      booking.customerAddress ||
      customer.address ||
      booking.address ||
      '',
    totalValue,
    tenPercentAmount,
    paidAmount:
      booking.paidAmount ||
      payment?.amount ||
      '',
    fullPaymentStatus:
      booking.fullPaymentStatus ||
      booking.balancePaymentStatus ||
      booking.totalPaymentStatus ||
      (booking.totalAmountPaid || booking.fullAmountPaid ? 'PAID' : 'PENDING'),
    paymentMode:
      payment?.mode ||
      payment?.paymentMethod ||
      booking.paymentMethod ||
      booking.mode ||
      'Not paid',
    ref:
      payment?.transactionId ||
      payment?.ref ||
      booking.transactionId ||
      booking.ref ||
      'Not paid',
    date: formatDate(booking.createdAt || booking.updatedAt || booking.bookedOn),
    image:
      unit.images?.[0] ||
      venture.images?.[0] ||
      venture.image ||
      venture.layoutImage ||
      FALLBACK_IMAGE,
    rejectionReason: booking.rejectionReason || '',
    status: booking.status,
    paymentStatus: payment?.status || booking.paymentStatus || 'NOT_STARTED',
  };
}

function buildVisitItem(app, visit = {}) {
  const venture = app.getVentureById?.(visit.ventureId) || visit.venture || {};
  const unit = app.getUnitById?.(visit.unitId) || visit.unit || visit.unitDetails || {};
  const customer = visit.customer || {};
  const stage = getVisitStage(visit);

  return {
    id: getDisplayText(
      visit.id || visit.visitId || visit.siteVisitId || visit.requestId,
      getStableVisitKey(visit)
    ),
    raw: visit,
    stage,
    venture,
    unit,
    ventureId: visit.ventureId || venture.id,
    unitId: visit.unitId || unit.id,
    ventureName: getDisplayText(
      venture.title ||
        venture.name ||
        visit.ventureName ||
        visit.project,
      'Selected Venture'
    ),
    location: getDisplayText(
      venture.location ||
        visit.meetingPoint ||
        visit.location,
      'Location not added'
    ),
    unitNumber: getDisplayText(
      unit.unitNumber ||
        unit.no ||
        visit.unitNumber ||
        visit.unitNo,
      '-'
    ),
    unitLabel: getUnitLabel(unit, visit),
    customer: getDisplayText(
      visit.customerName ||
        customer.name ||
        visit.customer,
      'Customer'
    ),
    phone: getDisplayText(
      visit.customerPhone ||
        customer.mobile ||
        customer.phone ||
        visit.phone,
      ''
    ),
    email: getDisplayText(
      visit.customerEmail ||
        customer.email ||
        visit.email,
      ''
    ),
    address: getDisplayText(
      visit.customerAddress ||
        customer.address ||
        visit.address,
      ''
    ),
    date: getDisplayText(visit.date || visit.visitDate, '') || formatDate(visit.rawDate || visit.createdAt),
    rawDate: visit.rawDate || visit.createdAt || visit.date || visit.visitDate,
    time: getDisplayText(visit.time || visit.visitTime, 'Time not selected'),
    status: visit.status || visit.visitStatus || 'REQUESTED',
    assignedEmployeeId: getDisplayText(visit.assignedEmployeeId || visit.employeeId, ''),
    assignedTo: getDisplayText(visit.assignedTo || visit.assignedName, 'Not assigned'),
    notes: getNoteText(visit.notes || visit.description || visit.remarks, ''),
    image:
      unit.images?.[0] ||
      venture.images?.[0] ||
      venture.image ||
      venture.layoutImage ||
      FALLBACK_IMAGE,
  };
}

export default function OperationAllBookingScreen({ navigation, route }) {
  const app = useApp();
  const { width, height } = useWindowDimensions();

  const [screen, setScreen] = useState('list');
  const [activeTab, setActiveTab] = useState('reserve');
  const [search, setSearch] = useState('');
  const [selectedBookingId, setSelectedBookingId] = useState(null);
  const [selectedVisitId, setSelectedVisitId] = useState(null);
  const [rejectModal, setRejectModal] = useState(false);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [message, setMessage] = useState('');
  const [documentForm, setDocumentForm] = useState(emptyDocumentForm());
  const [documentError, setDocumentError] = useState('');
  const [localDocuments, setLocalDocuments] = useState([]);
  const [localBookingOverrides, setLocalBookingOverrides] = useState({});
  const [localVisitOverrides, setLocalVisitOverrides] = useState({});
  const [remoteBookings, setRemoteBookings] = useState([]);
  const [remoteVisits, setRemoteVisits] = useState([]);

  const bookings = useMemo(() => {
    const mergedBookings = uniqueLatestRows(
      [...remoteBookings, ...(app.bookings || [])],
      getStableBookingKey
    );

    return mergedBookings.map(booking => {
      const bookingKey = getStableBookingKey(booking);
      const override = localBookingOverrides[booking.id] || localBookingOverrides[bookingKey] || {};
      return buildBookingItem(app, { ...booking, ...override }, localDocuments);
    });
  }, [
    app,
    app.bookings,
    remoteBookings,
    app.payments,
    app.ventures,
    app.documents,
    localBookingOverrides,
    localDocuments,
  ]);

  const visits = useMemo(() => {
    const mergedVisits = uniqueLatestRows(
      [...remoteVisits, ...(app.siteVisits || [])],
      getStableVisitKey
    );

    return mergedVisits.map(visit => {
      const visitKey = getStableVisitKey(visit);
      const override = localVisitOverrides[visit.id] || localVisitOverrides[visitKey] || {};
      return buildVisitItem(app, { ...visit, ...override });
    });
  }, [app, app.siteVisits,
    remoteVisits, app.ventures, app.allUnits, localVisitOverrides]);

  const selectedBooking = useMemo(() => {
    return bookings.find(item => item.id === selectedBookingId) || null;
  }, [bookings, selectedBookingId]);

  const selectedVisit = useMemo(() => {
    return visits.find(item => item.id === selectedVisitId) || null;
  }, [visits, selectedVisitId]);

  const reserveBookings = useMemo(() => {
    return bookings.filter(
      item => item.stage === 'Operations Review' || item.stage === 'Rejected'
    );
  }, [bookings]);

  const approvedBookings = useMemo(() => {
    return bookings.filter(
      item =>
        item.stage === 'Approved' ||
        item.stage === 'Payment Verification' ||
        item.stage === 'Confirmed' ||
        item.stage === 'Documents Uploaded'
    );
  }, [bookings]);

  const filteredReserveBookings = useMemo(() => {
    const q = search.trim().toLowerCase();

    return reserveBookings.filter(item => {
      if (!q) return true;

      return (
        item.id.toLowerCase().includes(q) ||
        item.customer.toLowerCase().includes(q) ||
        item.ventureName.toLowerCase().includes(q) ||
        item.unitNumber.toLowerCase().includes(q) ||
        item.phone.toLowerCase().includes(q)
      );
    });
  }, [reserveBookings, search]);

  const filteredVisits = useMemo(() => {
    const q = search.trim().toLowerCase();

    return visits.filter(item => {
      if (!q) return true;

      return (
        item.id.toLowerCase().includes(q) ||
        item.customer.toLowerCase().includes(q) ||
        item.ventureName.toLowerCase().includes(q) ||
        item.unitNumber.toLowerCase().includes(q) ||
        item.phone.toLowerCase().includes(q)
      );
    });
  }, [visits, search]);

  const filteredApprovedBookings = useMemo(() => {
    const q = search.trim().toLowerCase();

    return approvedBookings.filter(item => {
      if (!q) return true;

      return (
        item.id.toLowerCase().includes(q) ||
        item.customer.toLowerCase().includes(q) ||
        item.ventureName.toLowerCase().includes(q) ||
        item.unitNumber.toLowerCase().includes(q) ||
        item.phone.toLowerCase().includes(q)
      );
    });
  }, [approvedBookings, search]);

  const stats = useMemo(
    () => ({
      reserve: reserveBookings.length,
      review: bookings.filter(item => item.stage === 'Operations Review').length,
      approved: approvedBookings.length,
      documents: bookings.reduce((sum, item) => sum + item.documents.length, 0),
    }),
    [bookings, reserveBookings, approvedBookings]
  );


  const loadRemoteRequests = useCallback(async () => {
    const [bookingResult, visitResult] = await Promise.all([
      listAllBookings().catch(() => null),
      listAllSiteVisits().catch(() => null),
    ]);
    if (bookingResult?.ok && Array.isArray(bookingResult.data)) setRemoteBookings(bookingResult.data);
    if (visitResult?.ok && Array.isArray(visitResult.data)) setRemoteVisits(visitResult.data);
  }, []);

  useEffect(() => {
    const unsubscribe = navigation?.addListener?.('focus', loadRemoteRequests);
    loadRemoteRequests();
    return unsubscribe;
  }, [navigation, loadRemoteRequests]);

  useEffect(() => {
    const bookingId = route?.params?.openUploadBookingId;
    if (!bookingId || !bookings.some(item => item.id === bookingId)) return;

    setSelectedBookingId(bookingId);
    setSelectedVisitId(null);
    setDocumentForm(emptyDocumentForm());
    setDocumentError('');
    setActiveTab('approved');
    setScreen('uploadDocuments');
    navigation?.setParams?.({ openUploadBookingId: undefined });
  }, [route?.params?.openUploadBookingId, bookings, navigation]);

  const showMessage = value => {
    setMessage(value);
    setTimeout(() => setMessage(''), 2200);
  };

  const goBackToPreviousPage = useCallback(() => {
    setMessage('');
    setDocumentError('');

    if (navigation?.canGoBack?.()) {
      navigation.goBack();
      return;
    }

    safeNavigate(navigation, ['OperationsDashboard', 'OperationHeadDashboard']);
  }, [navigation]);

  const goBackFromDocumentScreen = useCallback(() => {
    setDocumentError('');

    if (!selectedBooking) {
      setScreen('list');
      return;
    }

    if (activeTab === 'approved' || selectedBooking.stage !== 'Operations Review') {
      setScreen('approvedDetails');
      return;
    }

    setScreen('bookingDetails');
  }, [activeTab, selectedBooking]);

  const handleBackPress = useCallback(() => {
    setMessage('');
    setDocumentError('');

    if (rejectModal) {
      setRejectModal(false);
      setRejectTarget(null);
      setRejectReason('');
      return true;
    }

    if (screen === 'list') {
      goBackToPreviousPage();
      return true;
    }

    if (screen === 'uploadDocuments' || screen === 'bookingDocuments') {
      goBackFromDocumentScreen();
      return true;
    }

    if (
      screen === 'bookingDetails' ||
      screen === 'approvedDetails' ||
      screen === 'visitDetails'
    ) {
      setScreen('list');
      return true;
    }

    setScreen('list');
    return true;
  }, [goBackFromDocumentScreen, goBackToPreviousPage, rejectModal, screen]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      handleBackPress
    );

    return () => subscription.remove();
  }, [handleBackPress]);

  const updateBookingLocal = (bookingId, payload) => {
    setLocalBookingOverrides(prev => ({
      ...prev,
      [bookingId]: {
        ...(prev[bookingId] || {}),
        ...payload,
      },
    }));
  };

  const updateVisitLocal = (visitId, payload) => {
    setLocalVisitOverrides(prev => ({
      ...prev,
      [visitId]: {
        ...(prev[visitId] || {}),
        ...payload,
      },
    }));
  };

  const switchTab = tab => {
    setActiveTab(tab);
    setSearch('');
    setSelectedBookingId(null);
    setSelectedVisitId(null);
    setScreen('list');
  };

  const openBookingDetails = booking => {
    setSelectedBookingId(booking.id);
    setSelectedVisitId(null);
    setScreen('bookingDetails');
  };

  const openApprovedBookingDetails = booking => {
    setSelectedBookingId(booking.id);
    setSelectedVisitId(null);
    setScreen('approvedDetails');
  };

  const openVisitDetails = visit => {
    setSelectedVisitId(visit.id);
    setSelectedBookingId(null);
    setScreen('visitDetails');
  };

  const openUploadDocuments = booking => {
    setSelectedBookingId(booking.id);
    setSelectedVisitId(null);
    setDocumentForm(emptyDocumentForm());
    setDocumentError('');
    setScreen('uploadDocuments');
  };

  const openBookingDocuments = booking => {
    setSelectedBookingId(booking.id);
    setSelectedVisitId(null);
    setScreen('bookingDocuments');
  };

  const handleApproveBooking = async booking => {
    if (!booking?.id) return;

    try {
      if (app.approveReservation) {
        await app.approveReservation(
          booking.id,
          'Paid Razorpay test booking approved by Operations Head.'
        );
      } else {
        const remote = await approveBooking(booking.id, {
          remarks: 'Paid Razorpay test booking approved by Operations Head.',
        });
        if (!remote?.ok) throw new Error(remote?.message || 'Unable to approve booking in the backend.');
      }

      const payload = {
        status: 'BOOKED',
        bookingStatus: 'BOOKED',
        paymentStatus: 'VERIFIED',
        stage: 'Confirmed',
        approvedAt: new Date().toISOString(),
        operationsApprovedAt: new Date().toISOString(),
      };
      updateBookingLocal(booking.id, payload);
      setSelectedBookingId(booking.id);
      setSelectedVisitId(null);
      setDocumentForm(emptyDocumentForm());
      setDocumentError('');
      setActiveTab('approved');
      setScreen('uploadDocuments');
      showMessage(`${booking.customer} payment approved. Upload the customer documents now.`);
    } catch (error) {
      showMessage(error?.message || 'Booking approval failed. Nothing was changed locally.');
    }
  };

  const openRejectBooking = booking => {
    setRejectTarget({ type: 'booking', item: booking });
    setRejectReason('');
    setRejectModal(true);
  };

  const openRejectVisit = visit => {
    setRejectTarget({ type: 'visit', item: visit });
    setRejectReason('');
    setRejectModal(true);
  };

  const handleReject = async () => {
    if (!rejectTarget) return;

    const reason = rejectReason.trim() || 'Rejected by operations head';

    try {
      if (rejectTarget.type === 'booking') {
        if (app.rejectReservation) {
          await app.rejectReservation(rejectTarget.item.id, reason);
        } else {
          const remote = await rejectBooking(rejectTarget.item.id, { remarks: reason });
          if (!remote?.ok) throw new Error(remote?.message || 'Unable to reject booking in the backend.');
        }

        updateBookingLocal(rejectTarget.item.id, {
          status: 'REJECTED',
          bookingStatus: 'REJECTED',
          paymentStatus: 'REJECTED',
          rejectionReason: reason,
          rejectedAt: new Date().toISOString(),
        });
        showMessage(`${rejectTarget.item.customer} reservation rejected.`);
      }

      if (rejectTarget.type === 'visit') {
        if (app.updateSiteVisitStatus) {
          await app.updateSiteVisitStatus(rejectTarget.item.id, 'REJECTED', reason);
        } else {
          const remote = await updateSiteVisitFollowUp(rejectTarget.item.id, {
            status: 'REJECTED',
            visitStatus: 'REJECTED',
            followUpStatus: 'REJECTED',
            remarks: reason,
          });
          if (!remote?.ok) throw new Error(remote?.message || 'Unable to reject site booking in the backend.');
        }

        updateVisitLocal(rejectTarget.item.id, {
          status: 'REJECTED',
          visitStatus: 'REJECTED',
          rejectionReason: reason,
        });
        showMessage(`${rejectTarget.item.customer} site booking rejected.`);
      }

      setRejectModal(false);
      setRejectTarget(null);
      setRejectReason('');
      setScreen('list');
    } catch (error) {
      showMessage(error?.message || 'Rejection failed. Nothing was changed locally.');
    }
  };

  const handleVerifyPayment = async booking => {
    if (!booking?.id) return;

    try {
      if (app.approveReservation) {
        await app.approveReservation(booking.id, 'Customer payment verified by Operations Head.');
      } else {
        const remote = await approveBooking(booking.id, {
          remarks: 'Customer payment verified by Operations Head.',
        });
        if (!remote?.ok) throw new Error(remote?.message || 'Unable to verify payment in the backend.');
      }

      updateBookingLocal(booking.id, {
        status: 'BOOKED',
        bookingStatus: 'BOOKED',
        paymentStatus: 'VERIFIED',
        stage: 'Confirmed',
        paymentVerifiedAt: new Date().toISOString(),
      });
      setSelectedBookingId(booking.id);
      setSelectedVisitId(null);
      setDocumentForm(emptyDocumentForm());
      setDocumentError('');
      setActiveTab('approved');
      setScreen('uploadDocuments');
      showMessage(`Payment verified. Upload customer documents for ${booking.unitLabel} ${booking.unitNumber} now.`);
    } catch (error) {
      showMessage(error?.message || 'Payment verification failed. Nothing was changed locally.');
    }
  };

  const handleMarkFullPaid = async booking => {
    if (!booking?.id) return;

    try {
      if (!app.markBookingFullPayment) {
        throw new Error('Full-payment backend service is unavailable.');
      }
      const result = await app.markBookingFullPayment(booking.id, {
        amount: booking.totalValue || booking.raw?.totalPropertyValue,
        remarks: 'Full property payment marked as paid by Operations Head.',
      });
      const paidAt = result?.booking?.fullPaymentPaidAt || new Date().toISOString();
      updateBookingLocal(booking.id, {
        fullPaymentStatus: 'PAID',
        balancePaymentStatus: 'PAID',
        totalPaymentStatus: 'PAID',
        totalAmountPaid: true,
        fullAmountPaid: true,
        fullPaidAmount: booking.totalValue || booking.raw?.totalPropertyValue,
        fullPaymentPaidAt: paidAt,
        paymentStatus: 'FULLY_PAID',
        status: 'BOOKED',
      });
      showMessage(`${booking.customer} full payment marked as paid.`);
    } catch (error) {
      showMessage(error?.message || 'Unable to save full-payment status in the backend.');
    }
  };

  const persistVisitStatus = async (visit, status, successMessage) => {
    if (!visit?.id) return;

    try {
      if (app.updateSiteVisitStatus) {
        await app.updateSiteVisitStatus(visit.id, status, 'Updated by Operations Head.');
      } else {
        const remote = await updateSiteVisitFollowUp(visit.id, {
          status,
          visitStatus: status,
          followUpStatus: status,
          remarks: 'Updated by Operations Head.',
        });
        if (!remote?.ok) throw new Error(remote?.message || 'Unable to update site visit in the backend.');
      }
      updateVisitLocal(visit.id, { status, visitStatus: status });
      showMessage(successMessage);
      setScreen('list');
    } catch (error) {
      showMessage(error?.message || 'Site-visit update failed. Nothing was changed locally.');
    }
  };

  const handleConfirmVisit = visit =>
    persistVisitStatus(visit, 'CONFIRMED', `${visit.customer} site booking confirmed.`);

  const handleCompleteVisit = visit =>
    persistVisitStatus(visit, 'COMPLETED', `${visit.customer} site visit completed.`);

  const pickDocumentImage = async () => {
    setDocumentError('');

    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          'application/pdf',
          'image/*',
        ],
        multiple: false,
        copyToCacheDirectory: true,
      });

      if (result.canceled) return;

      const asset = result.assets?.[0];
      if (!asset?.uri) {
        setDocumentError('Unable to read the selected document. Please select it again.');
        return;
      }

      const mime = String(asset.mimeType || '').toLowerCase();
      const name = String(asset.name || asset.fileName || `booking-document-${Date.now()}`);
      const extension = name.split('.').pop()?.toLowerCase();
      const type = mime.includes('pdf') || extension === 'pdf'
        ? 'PDF'
        : mime.includes('png') || extension === 'png'
          ? 'PNG'
          : mime.includes('word') || ['doc', 'docx'].includes(extension)
            ? 'DOC'
            : 'JPG';
      const bytes = Number(asset.size || asset.fileSize || 0);
      const size = bytes
        ? bytes >= 1024 * 1024
          ? `${(bytes / 1024 / 1024).toFixed(2)} MB`
          : `${Math.max(1, Math.round(bytes / 1024))} KB`
        : 'Selected file';

      setDocumentForm(prev => ({
        ...prev,
        uri: asset.uri,
        fileName: name,
        size,
        type,
        permission: 'View Only',
      }));
    } catch (error) {
      setDocumentError(error?.message || 'Unable to select the document.');
    }
  };

  const uploadDocument = async () => {
    if (!selectedBooking) return;

    if (!documentForm.title.trim()) {
      setDocumentError('Please enter document title.');
      return;
    }

    if (!documentForm.uri) {
      setDocumentError('Please select a document file.');
      return;
    }

    const draftDoc = {
      id: `DOC-${Date.now().toString().slice(-8)}`,
      bookingId: selectedBooking.id,
      ventureId: selectedBooking.ventureId,
      unitId: selectedBooking.unitId,
      customerId: selectedBooking.raw?.customerId || selectedBooking.phone || 'CUSTOMER-LOCAL',
      customerName: selectedBooking.customer,
      customerPhone: selectedBooking.phone,
      title: documentForm.title.trim(),
      name: documentForm.title.trim(),
      subtitle: documentForm.description.trim() || 'Uploaded by operations head',
      description: documentForm.description.trim() || 'Uploaded by operations head',
      type: documentForm.type,
      fileType: documentForm.type,
      size: documentForm.size || 'Image',
      fileSize: documentForm.size || 'Image',
      permission: 'View Only',
      accessPermission: 'View Only',
      canDownload: false,
      url: documentForm.uri,
      fileUrl: documentForm.uri,
      documentUrl: documentForm.uri,
      uri: documentForm.uri,
      previewImage: documentForm.uri,
      image: documentForm.uri,
      uploadedBy: 'Operations Head',
      uploadedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };

    try {
      const saved = app.addBookingDocument
        ? await app.addBookingDocument(selectedBooking.id, draftDoc)
        : await app.uploadBookingDocument?.(selectedBooking.id, draftDoc);
      const doc = saved?.document || saved?.data || draftDoc;

      setLocalDocuments(prev => [doc, ...prev.filter(item => item.id !== doc.id && item.documentId !== doc.documentId)]);

      if (app.updateBooking) {
        app.updateBooking(selectedBooking.id, {
          documents: [doc, ...(selectedBooking.raw?.documents || [])],
          documentUploaded: true,
          documentUploadedAt: new Date().toISOString(),
        });
      }

      updateBookingLocal(selectedBooking.id, {
        documents: [doc, ...(selectedBooking.raw?.documents || [])],
        documentUploaded: true,
        documentUploadedAt: new Date().toISOString(),
      });

      setDocumentForm(emptyDocumentForm());
      setDocumentError('');
      setActiveTab('approved');
      setScreen('bookingDocuments');
      showMessage(`${doc.title || draftDoc.title} uploaded. Customer can view it now; download stays blocked until a download request is approved.`);
    } catch (error) {
      setDocumentError(error?.message || 'Unable to upload document to backend.');
    }
  };

  const renderHeader = ({ title, subtitle, showBack, onBack }) => (
    <>
      <View style={styles.header}>
        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.logoSide}
          onPress={showBack ? onBack : undefined}
        >
          {showBack ? <Ionicons name="arrow-back" size={22} color={COLORS.navy} /> : null}
          <Image source={LOGO} style={styles.logoImage} resizeMode="contain" />
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.avatarWrap}
          onPress={() =>
            safeNavigate(navigation, ['OperationsProfile', 'OperationHeadProfile'])
          }
        >
          <Ionicons name="person" size={22} color={COLORS.teal} />
        </TouchableOpacity>
      </View>

      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
    </>
  );

  const renderTabs = () => (
    <View style={styles.mainTabs}>
      <TabButton
        icon="bookmark-outline"
        label="Reserve Book"
        active={activeTab === 'reserve'}
        onPress={() => switchTab('reserve')}
      />

      <TabButton
        icon="calendar-outline"
        label="Site Booking"
        active={activeTab === 'site'}
        onPress={() => switchTab('site')}
      />

      <TabButton
        icon="checkmark-done-outline"
        label="Approved"
        active={activeTab === 'approved'}
        onPress={() => switchTab('approved')}
      />
    </View>
  );

  const renderSearch = () => (
    <View style={styles.searchBox}>
      <Ionicons name="search-outline" size={20} color={COLORS.teal} />

      <TextInput
        value={search}
        onChangeText={setSearch}
        placeholder={
          activeTab === 'site'
            ? 'Search site bookings'
            : activeTab === 'approved'
              ? 'Search approved bookings'
              : 'Search reserve bookings'
        }
        placeholderTextColor={COLORS.muted}
        style={styles.searchInput}
      />

      {search ? (
        <TouchableOpacity activeOpacity={0.85} onPress={() => setSearch('')}>
          <Ionicons name="close-circle" size={18} color={COLORS.muted} />
        </TouchableOpacity>
      ) : null}
    </View>
  );

  const renderList = () => (
    <>
      {renderHeader({
        title: 'Operations Bookings',
        subtitle: 'Manage reservations, approvals, site bookings and customer documents.',
        showBack: true,
        onBack: handleBackPress,
      })}

      {message ? <NoticeBox message={message} /> : null}

      <View style={styles.statsRow}>
        <StatCard
          icon="bookmark-outline"
          label="Reserve"
          value={stats.reserve}
          color={COLORS.teal}
          bg={COLORS.tealSoft}
        />
        <StatCard
          icon="time-outline"
          label="Review"
          value={stats.review}
          color={COLORS.orange}
          bg={COLORS.orangeSoft}
        />
        <StatCard
          icon="checkmark-circle-outline"
          label="Approved"
          value={stats.approved}
          color={COLORS.blue}
          bg={COLORS.blueSoft}
        />
        <StatCard
          icon="documents-outline"
          label="Docs"
          value={stats.documents}
          color={COLORS.purple}
          bg={COLORS.purpleSoft}
        />
      </View>

      {renderTabs()}
      {renderSearch()}

      {activeTab === 'reserve' ? renderReserveBookings() : null}
      {activeTab === 'site' ? renderSiteBookings() : null}
      {activeTab === 'approved' ? renderApprovedBookings() : null}
    </>
  );

  const renderReserveBookings = () => (
    <>
      <Text style={styles.sectionTitle}>Customer Reserve Requests</Text>

      {filteredReserveBookings.length ? (
        filteredReserveBookings.map((item, index) => (
          <BookingCard
            key={`${item.id || 'row'}-${index}`}
            item={item}
            onView={() => openBookingDetails(item)}
            onCall={() => callCustomer(item.phone)}
            onUpload={() => openUploadDocuments(item)}
            onDocs={() => openBookingDocuments(item)}
          />
        ))
      ) : (
        <EmptyState
          icon="calendar-clear-outline"
          title="No reserve requests"
          text="Pending customer reservation requests will appear here."
        />
      )}
    </>
  );

  const renderSiteBookings = () => (
    <>
      <Text style={styles.sectionTitle}>Customer Site Bookings</Text>

      {filteredVisits.length ? (
        filteredVisits.map((item, index) => (
          <VisitCard
            key={`${item.id || 'row'}-${index}`}
            item={item}
            onView={() => openVisitDetails(item)}
            onCall={() => callCustomer(item.phone)}
          />
        ))
      ) : (
        <EmptyState
          icon="calendar-outline"
          title="No site bookings"
          text="Customer site visit bookings will appear here."
        />
      )}
    </>
  );

  const renderApprovedBookings = () => (
    <>
      <View style={styles.approvedIntroCard}>
        <View style={styles.approvedIntroIcon}>
          <Ionicons name="checkmark-done-outline" size={28} color={COLORS.blue} />
        </View>

        <View style={{ flex: 1 }}>
          <Text style={styles.approvedIntroTitle}>Approved Bookings</Text>
          <Text style={styles.approvedIntroText}>
            Approved paid bookings appear here. Customers can request documents after Operations approval.
          </Text>
        </View>
      </View>

      {filteredApprovedBookings.length ? (
        filteredApprovedBookings.map((item, index) => (
          <ApprovedBookingCard
            key={`${item.id || 'row'}-${index}`}
            item={item}
            onOpenBooking={() => openApprovedBookingDetails(item)}
            onUpload={() => openUploadDocuments(item)}
            onOpenDocs={() => openBookingDocuments(item)}
          />
        ))
      ) : (
        <EmptyState
          icon="checkmark-done-outline"
          title="No approved bookings"
          text="Approved customer reservations will appear here."
        />
      )}
    </>
  );

  const renderBookingDetails = () => {
    if (!selectedBooking) {
      return (
        <>
          {renderHeader({
            title: 'Booking Details',
            subtitle: 'Selected booking not found.',
            showBack: true,
            onBack: handleBackPress,
          })}
          <EmptyState
            icon="bookmark-outline"
            title="Booking not found"
            text="Go back and select another booking."
          />
        </>
      );
    }

    const canApprove = selectedBooking.stage === 'Operations Review';
    const canReject =
      selectedBooking.stage === 'Operations Review' ||
      selectedBooking.stage === 'Approved' ||
      selectedBooking.stage === 'Payment Verification';
    const canVerify = selectedBooking.stage === 'Payment Verification';
    const canUploadDocs =
      selectedBooking.stage !== 'Operations Review' &&
      selectedBooking.stage !== 'Rejected';

    return (
      <>
        {renderHeader({
          title: 'Reservation Details',
          subtitle: `${selectedBooking.ventureName} • ${selectedBooking.unitText}`,
          showBack: true,
          onBack: handleBackPress,
        })}

        {message ? <NoticeBox message={message} /> : null}

        <View style={styles.detailsCard}>
          <Image source={getImageSource(selectedBooking.image)} style={styles.detailsImage} />

          <View style={styles.detailsTopRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.detailsId}>{selectedBooking.id}</Text>
              <Text style={styles.detailsName}>{selectedBooking.customer}</Text>
            </View>

            <StatusPill stage={selectedBooking.stage} />
          </View>

          <InfoLine label="Customer" value={selectedBooking.customer} />
          <InfoLine label="Phone" value={selectedBooking.phone || 'Not added'} />
          <InfoLine label="Email" value={selectedBooking.email || 'Not added'} />
          <InfoLine label="Address" value={selectedBooking.address || 'Not added'} />
          <InfoLine label="Venture" value={selectedBooking.ventureName} />
          <InfoLine label="Unit" value={`${selectedBooking.unitLabel} ${selectedBooking.unitNumber}`} />
          <InfoLine label="Location" value={selectedBooking.location} />
          <InfoLine label="Total Value" value={formatAmount(selectedBooking.totalValue)} />
          <InfoLine label="Booking Amount" value={formatAmount(selectedBooking.tenPercentAmount)} />
          <InfoLine label="Paid Amount" value={formatAmount(selectedBooking.paidAmount, 'Not paid')} />
          <InfoLine label="Payment Mode" value={selectedBooking.paymentMode} />
          <InfoLine label="Reference" value={selectedBooking.ref} />
          <InfoLine label="Payment Status" value={selectedBooking.paymentStatus} />
          <InfoLine label="Documents" value={`${selectedBooking.documents.length} uploaded`} />

          {selectedBooking.rejectionReason ? (
            <View style={styles.rejectionBox}>
              <Ionicons name="alert-circle-outline" size={17} color={COLORS.red} />
              <Text style={styles.rejectionText}>{selectedBooking.rejectionReason}</Text>
            </View>
          ) : null}

          <View style={styles.detailsActions}>
            {canApprove ? (
              <TouchableOpacity
                activeOpacity={0.88}
                style={styles.approveBtn}
                onPress={() => handleApproveBooking(selectedBooking)}
              >
                <Ionicons name="checkmark-circle-outline" size={18} color={COLORS.white} />
                <Text style={styles.actionWhiteText}>Approve Booking</Text>
              </TouchableOpacity>
            ) : null}

            {canVerify ? (
              <TouchableOpacity
                activeOpacity={0.88}
                style={styles.verifyBtn}
                onPress={() => handleVerifyPayment(selectedBooking)}
              >
                <Ionicons name="shield-checkmark-outline" size={18} color={COLORS.white} />
                <Text style={styles.actionWhiteText}>Verify Payment</Text>
              </TouchableOpacity>
            ) : null}

            {canUploadDocs ? (
              <TouchableOpacity
                activeOpacity={0.88}
                style={styles.uploadDocBtn}
                onPress={() => openUploadDocuments(selectedBooking)}
              >
                <Ionicons name="cloud-upload-outline" size={18} color={COLORS.white} />
                <Text style={styles.actionWhiteText}>Upload Booking Document</Text>
              </TouchableOpacity>
            ) : null}

            {selectedBooking.documents.length > 0 ? (
              <TouchableOpacity
                activeOpacity={0.88}
                style={styles.outlineBtn}
                onPress={() => openBookingDocuments(selectedBooking)}
              >
                <Ionicons name="documents-outline" size={18} color={COLORS.teal} />
                <Text style={styles.outlineBtnText}>View Uploaded Documents</Text>
              </TouchableOpacity>
            ) : null}

            {canReject ? (
              <TouchableOpacity
                activeOpacity={0.88}
                style={styles.rejectBtn}
                onPress={() => openRejectBooking(selectedBooking)}
              >
                <Ionicons name="close-circle-outline" size={18} color={COLORS.red} />
                <Text style={styles.rejectText}>Reject Booking</Text>
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              activeOpacity={0.88}
              style={styles.callBtn}
              onPress={() => callCustomer(selectedBooking.phone)}
            >
              <Ionicons name="call-outline" size={18} color={COLORS.teal} />
              <Text style={styles.callText}>Call Customer</Text>
            </TouchableOpacity>
          </View>
        </View>
      </>
    );
  };

  const renderApprovedBookingDetails = () => {
    if (!selectedBooking) {
      return (
        <>
          {renderHeader({
            title: 'Approved Unit',
            subtitle: 'Selected approved booking not found.',
            showBack: true,
            onBack: handleBackPress,
          })}
          <EmptyState
            icon="checkmark-done-outline"
            title="Approved booking not found"
            text="Go back and select another approved booking."
          />
        </>
      );
    }

    const canVerify = selectedBooking.stage === 'Payment Verification';

    return (
      <>
        {renderHeader({
          title: 'Approved Unit Details',
          subtitle: `${selectedBooking.customer} • ${selectedBooking.unitLabel} ${selectedBooking.unitNumber}`,
          showBack: true,
          onBack: handleBackPress,
        })}

        {message ? <NoticeBox message={message} /> : null}

        <View style={styles.approvedDetailHeaderCard}>
          <Image source={getImageSource(selectedBooking.image)} style={styles.approvedDetailImage} />
          <View style={styles.approvedDetailOverlay}>
            <StatusPill stage={selectedBooking.stage} />
          </View>
        </View>

        <View style={styles.approvedDetailCard}>
          <View style={styles.approvedDetailTitleRow}>
            <View style={styles.approvedDetailIcon}>
              <Ionicons name="business-outline" size={24} color={COLORS.blue} />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.approvedDetailTitle}>{selectedBooking.ventureName}</Text>
              <Text style={styles.approvedDetailSub}>
                Approved paid booking ready for customer document request/upload
              </Text>
            </View>
          </View>

          <SectionTitle title="Customer Details" icon="person-outline" />
          <InfoLine label="Customer Name" value={selectedBooking.customer} />
          <InfoLine label="Phone Number" value={selectedBooking.phone || 'Not added'} />
          <InfoLine label="Email Address" value={selectedBooking.email || 'Not added'} />
          <InfoLine label="Address" value={selectedBooking.address || 'Not added'} />

          <SectionTitle title="Approved Unit Details" icon="grid-outline" />
          <InfoLine label="Booking ID" value={selectedBooking.id} />
          <InfoLine label="Venture" value={selectedBooking.ventureName} />
          <InfoLine label="Unit" value={`${selectedBooking.unitLabel} ${selectedBooking.unitNumber}`} />
          <InfoLine label="Area" value={selectedBooking.area} />
          <InfoLine label="Facing" value={selectedBooking.facing} />
          <InfoLine label="Dimension / Size" value={selectedBooking.dimension} />
          <InfoLine label="Location" value={selectedBooking.location} />
          <InfoLine label="Approved Date" value={selectedBooking.date} />

          <SectionTitle title="Payment Details" icon="card-outline" />
          <InfoLine label="Total Property Value" value={formatAmount(selectedBooking.totalValue)} />
          <InfoLine label="Booking Amount" value={formatAmount(selectedBooking.tenPercentAmount)} />
          <InfoLine label="Paid Amount" value={formatAmount(selectedBooking.paidAmount, 'Not paid')} />
          <InfoLine label="Payment Mode" value={selectedBooking.paymentMode} />
          <InfoLine label="Transaction Ref" value={selectedBooking.ref} />
          <InfoLine label="Payment Status" value={selectedBooking.paymentStatus} />
          <InfoLine label="Full Payment" value={selectedBooking.fullPaymentStatus} />

          <SectionTitle title="Uploaded Documents" icon="documents-outline" />
          <InfoLine label="Documents Uploaded" value={`${selectedBooking.documents.length}`} />

          {selectedBooking.documents.length ? (
            <View style={styles.documentPreviewList}>
              {selectedBooking.documents.map(document => (
                <DocumentMiniCard
                  key={document.id}
                  document={document}
                  onPress={() => openBookingDocuments(selectedBooking)}
                />
              ))}
            </View>
          ) : (
            <View style={styles.noDocsBox}>
              <Ionicons name="document-outline" size={19} color={COLORS.orange} />
              <Text style={styles.noDocsText}>
                No documents uploaded yet. Upload the agreement, registration, receipt or layout documents after payment approval so the customer can view them.
              </Text>
            </View>
          )}

          <View style={styles.detailsActions}>
            <TouchableOpacity
              activeOpacity={0.88}
              style={styles.uploadDocBtn}
              onPress={() => openUploadDocuments(selectedBooking)}
            >
              <Ionicons name="cloud-upload-outline" size={18} color={COLORS.white} />
              <Text style={styles.actionWhiteText}>Upload Document to Customer</Text>
            </TouchableOpacity>

            {selectedBooking.documents.length > 0 ? (
              <TouchableOpacity
                activeOpacity={0.88}
                style={styles.outlineBtn}
                onPress={() => openBookingDocuments(selectedBooking)}
              >
                <Ionicons name="documents-outline" size={18} color={COLORS.teal} />
                <Text style={styles.outlineBtnText}>View Uploaded Documents</Text>
              </TouchableOpacity>
            ) : null}

            {canVerify ? (
              <TouchableOpacity
                activeOpacity={0.88}
                style={styles.verifyBtn}
                onPress={() => handleVerifyPayment(selectedBooking)}
              >
                <Ionicons name="shield-checkmark-outline" size={18} color={COLORS.white} />
                <Text style={styles.actionWhiteText}>Verify Payment</Text>
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              activeOpacity={0.88}
              style={styles.fullPaidBtn}
              onPress={() => handleMarkFullPaid(selectedBooking)}
            >
              <Ionicons name="wallet-outline" size={18} color={COLORS.white} />
              <Text style={styles.actionWhiteText}>Mark Full Payment Paid</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.88}
              style={styles.callBtn}
              onPress={() => callCustomer(selectedBooking.phone)}
            >
              <Ionicons name="call-outline" size={18} color={COLORS.teal} />
              <Text style={styles.callText}>Call Customer</Text>
            </TouchableOpacity>
          </View>
        </View>
      </>
    );
  };

  const renderVisitDetails = () => {
    if (!selectedVisit) {
      return (
        <>
          {renderHeader({
            title: 'Site Booking Details',
            subtitle: 'Selected site booking not found.',
            showBack: true,
            onBack: handleBackPress,
          })}
          <EmptyState
            icon="calendar-outline"
            title="Site booking not found"
            text="Go back and select another booking."
          />
        </>
      );
    }

    const canConfirm = selectedVisit.stage === 'Requested';
    const canComplete = selectedVisit.stage === 'Confirmed';
    const canReject = selectedVisit.stage === 'Requested' || selectedVisit.stage === 'Confirmed';

    return (
      <>
        {renderHeader({
          title: 'Site Booking Details',
          subtitle: `${selectedVisit.ventureName} • ${selectedVisit.date}`,
          showBack: true,
          onBack: handleBackPress,
        })}

        {message ? <NoticeBox message={message} /> : null}

        <View style={styles.detailsCard}>
          <Image source={getImageSource(selectedVisit.image)} style={styles.detailsImage} />

          <View style={styles.detailsTopRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.detailsId}>{selectedVisit.id}</Text>
              <Text style={styles.detailsName}>{selectedVisit.customer}</Text>
            </View>

            <VisitStatusPill stage={selectedVisit.stage} />
          </View>

          <InfoLine label="Customer" value={selectedVisit.customer} />
          <InfoLine label="Phone" value={selectedVisit.phone || 'Not added'} />
          <InfoLine label="Email" value={selectedVisit.email || 'Not added'} />
          <InfoLine label="Venture" value={selectedVisit.ventureName} />
          <InfoLine label="Unit" value={`${selectedVisit.unitLabel} ${selectedVisit.unitNumber}`} />
          <InfoLine label="Location" value={selectedVisit.location} />
          <InfoLine label="Visit Date" value={selectedVisit.date} />
          <InfoLine label="Visit Time" value={selectedVisit.time} />
          <InfoLine label="Assigned To" value={selectedVisit.assignedTo || 'Not assigned'} />
          <InfoLine label="Notes" value={selectedVisit.notes || 'No notes'} />

          <View style={styles.detailsActions}>
            {canConfirm ? (
              <TouchableOpacity
                activeOpacity={0.88}
                style={styles.approveBtn}
                onPress={() => handleConfirmVisit(selectedVisit)}
              >
                <Ionicons name="checkmark-circle-outline" size={18} color={COLORS.white} />
                <Text style={styles.actionWhiteText}>Confirm Site Booking</Text>
              </TouchableOpacity>
            ) : null}

            {canComplete ? (
              <TouchableOpacity
                activeOpacity={0.88}
                style={styles.verifyBtn}
                onPress={() => handleCompleteVisit(selectedVisit)}
              >
                <Ionicons name="shield-checkmark-outline" size={18} color={COLORS.white} />
                <Text style={styles.actionWhiteText}>Mark Completed</Text>
              </TouchableOpacity>
            ) : null}

            {canReject ? (
              <TouchableOpacity
                activeOpacity={0.88}
                style={styles.rejectBtn}
                onPress={() => openRejectVisit(selectedVisit)}
              >
                <Ionicons name="close-circle-outline" size={18} color={COLORS.red} />
                <Text style={styles.rejectText}>Reject Site Booking</Text>
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              activeOpacity={0.88}
              style={styles.callBtn}
              onPress={() => callCustomer(selectedVisit.phone)}
            >
              <Ionicons name="call-outline" size={18} color={COLORS.teal} />
              <Text style={styles.callText}>Call Customer</Text>
            </TouchableOpacity>
          </View>
        </View>
      </>
    );
  };


  const deleteBookingDocument = document => {
    if (!document?.id || !selectedBooking) return;

    const runDelete = async () => {
      try {
        if (!app.deleteBookingDocument) {
          throw new Error('Document-delete backend service is unavailable.');
        }
        await app.deleteBookingDocument(document.id);
        const updatedDocuments = selectedBooking.documents.filter(item => item.id !== document.id);
        setLocalDocuments(prev => prev.filter(item => item.id !== document.id));
        updateBookingLocal(selectedBooking.id, { documents: updatedDocuments });
        showMessage('Document deleted from this booking.');
      } catch (error) {
        showMessage(error?.message || 'Unable to delete document from the backend.');
      }
    };

    if (Platform.OS === 'web') {
      if (typeof window === 'undefined' || window.confirm('Delete this booking document?')) void runDelete();
      return;
    }

    Alert.alert('Delete Document', 'Delete this booking document?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void runDelete() },
    ]);
  };

  const renderUploadDocuments = () => {
    if (!selectedBooking) {
      return (
        <>
          {renderHeader({
            title: 'Upload Document',
            subtitle: 'Selected booking not found.',
            showBack: true,
            onBack: handleBackPress,
          })}
        </>
      );
    }

    return (
      <>
        {renderHeader({
          title: 'Upload Booking Document',
          subtitle: `${selectedBooking.customer} • ${selectedBooking.ventureName}`,
          showBack: true,
          onBack: handleBackPress,
        })}

        {message ? <NoticeBox message={message} /> : null}
        {documentError ? <ErrorBox message={documentError} /> : null}

        <View style={styles.documentUploadCard}>
          <View style={styles.documentCustomerCard}>
            <Image source={getImageSource(selectedBooking.image)} style={styles.documentCustomerImage} />

            <View style={{ flex: 1 }}>
              <Text style={styles.documentCustomerName}>{selectedBooking.customer}</Text>
              <Text style={styles.documentCustomerSub}>{selectedBooking.unitText}</Text>
              <Text style={styles.documentCustomerSub}>{selectedBooking.ventureName}</Text>
            </View>
          </View>

          <InputField
            label="Document Title *"
            value={documentForm.title}
            onChangeText={value => setDocumentForm(prev => ({ ...prev, title: value }))}
            placeholder="Example: Sale Agreement"
            icon="document-text-outline"
          />

          <Text style={styles.inputLabel}>Document Type</Text>

          <View style={styles.typeRow}>
            {DOCUMENT_TYPES.map(type => (
              <TouchableOpacity
                key={type}
                activeOpacity={0.85}
                style={[styles.typeChip, documentForm.type === type && styles.typeChipActive]}
                onPress={() => setDocumentForm(prev => ({ ...prev, type }))}
              >
                <Text style={[styles.typeChipText, documentForm.type === type && styles.typeChipTextActive]}>
                  {type}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.inputLabel}>Customer Access</Text>
          <View style={styles.documentAccessInfo}>
            <Ionicons name="eye-outline" size={18} color={COLORS.teal} />
            <Text style={styles.documentAccessInfoText}>
              View Only is applied automatically. The customer can request download permission after viewing the document.
            </Text>
          </View>

          <InputField
            label="Description"
            value={documentForm.description}
            onChangeText={value => setDocumentForm(prev => ({ ...prev, description: value }))}
            placeholder="Example: Final registration document"
            icon="reader-outline"
          />

          <TouchableOpacity activeOpacity={0.85} style={styles.uploadBox} onPress={pickDocumentImage}>
            <Ionicons
              name={documentForm.uri ? 'document-attach-outline' : 'cloud-upload-outline'}
              size={38}
              color={COLORS.teal}
            />
            <Text style={styles.uploadTitle}>
              {documentForm.uri ? 'Document Selected' : 'Select Customer Document'}
            </Text>
            <Text style={styles.uploadSub}>
              {documentForm.uri ? documentForm.fileName : 'PDF, JPG or PNG'}
            </Text>
          </TouchableOpacity>

          {documentForm.uri ? (
            <View style={styles.fileInfoBox}>
              <Ionicons name="document-attach-outline" size={18} color={COLORS.teal} />

              <Text style={styles.fileInfoText} numberOfLines={1}>
                {documentForm.fileName || 'Document selected'}
              </Text>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() =>
                  setDocumentForm(prev => ({
                    ...prev,
                    uri: '',
                    fileName: '',
                    size: '',
                  }))
                }
              >
                <Ionicons name="close-circle" size={20} color={COLORS.red} />
              </TouchableOpacity>
            </View>
          ) : null}

          <TouchableOpacity activeOpacity={0.88} style={styles.uploadDocBtn} onPress={uploadDocument}>
            <Ionicons name="cloud-upload-outline" size={18} color={COLORS.white} />
            <Text style={styles.actionWhiteText}>Upload to Customer Booking</Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.88}
            style={styles.outlineBtn}
            onPress={() => setScreen('bookingDocuments')}
          >
            <Ionicons name="documents-outline" size={18} color={COLORS.teal} />
            <Text style={styles.outlineBtnText}>View Uploaded Documents</Text>
          </TouchableOpacity>
        </View>
      </>
    );
  };

  const renderBookingDocuments = () => {
    if (!selectedBooking) {
      return (
        <>
          {renderHeader({
            title: 'Booking Documents',
            subtitle: 'Selected booking not found.',
            showBack: true,
            onBack: handleBackPress,
          })}
        </>
      );
    }

    return (
      <>
        {renderHeader({
          title: 'Booking Documents',
          subtitle: `${selectedBooking.customer} • ${selectedBooking.id}`,
          showBack: true,
          onBack: handleBackPress,
        })}

        {message ? <NoticeBox message={message} /> : null}

        <View style={styles.documentIntroCard}>
          <View style={styles.documentIntroIcon}>
            <Ionicons name="documents-outline" size={28} color={COLORS.purple} />
          </View>

          <View style={{ flex: 1 }}>
            <Text style={styles.documentIntroTitle}>{selectedBooking.documents.length} Documents</Text>
            <Text style={styles.documentIntroText}>
              These documents are linked with this booking ID. Customers can view uploaded documents immediately; downloading is allowed only after their download request is approved.
            </Text>
          </View>
        </View>

        {selectedBooking.documents.length ? (
          selectedBooking.documents.map(document => (
            <DocumentCard
              key={document.id}
              document={document}
              onOpen={() =>
                navigation?.navigate?.('BookingDocumentViewScreen', {
                  document,
                  booking: selectedBooking.raw || selectedBooking,
                })
              }
              onDelete={() => deleteBookingDocument(document)}
            />
          ))
        ) : (
          <EmptyState
            icon="document-outline"
            title="No documents uploaded"
            text="Upload agreement, receipt, registration or layout documents for this customer booking."
          />
        )}

        <TouchableOpacity
          activeOpacity={0.88}
          style={styles.uploadDocBtn}
          onPress={() => openUploadDocuments(selectedBooking)}
        >
          <Ionicons name="cloud-upload-outline" size={18} color={COLORS.white} />
          <Text style={styles.actionWhiteText}>Upload New Document</Text>
        </TouchableOpacity>
      </>
    );
  };

  const renderBody = () => {
    if (screen === 'bookingDetails') return renderBookingDetails();
    if (screen === 'approvedDetails') return renderApprovedBookingDetails();
    if (screen === 'visitDetails') return renderVisitDetails();
    if (screen === 'uploadDocuments') return renderUploadDocuments();
    if (screen === 'bookingDocuments') return renderBookingDocuments();

    return renderList();
  };

  return (
    <SafeAreaView
      style={[
        styles.safe,
        Platform.OS === 'web' ? { width, height, overflow: 'hidden' } : null,
      ]}
    >
      <View style={styles.page}>
        <View style={styles.bgBlobOne} />
        <View style={styles.bgBlobTwo} />

        <ScrollView
          style={styles.scroll}
          showsVerticalScrollIndicator={false}
          bounces={false}
          contentContainerStyle={styles.scrollContent}
        >
          {renderBody()}
          <View style={{ height: 105 }} />
        </ScrollView>

        <OperationsBottomNavigation
          navigation={navigation}
          active="Bookings"
          activeTab="Bookings"
        />

        <RejectModal
          visible={rejectModal}
          targetType={rejectTarget?.type}
          reason={rejectReason}
          setReason={setRejectReason}
          onClose={() => {
            setRejectModal(false);
            setRejectTarget(null);
            setRejectReason('');
          }}
          onReject={handleReject}
        />
      </View>
    </SafeAreaView>
  );
}

function TabButton({ icon, label, active, onPress }) {
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      style={[styles.mainTab, active && styles.mainTabActive]}
      onPress={onPress}
    >
      <Ionicons name={icon} size={17} color={active ? COLORS.white : COLORS.teal} />

      <Text style={[styles.mainTabText, active && styles.mainTabTextActive]} numberOfLines={1}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

function BookingCard({ item, onView, onCall, onUpload, onDocs }) {
  const stageConfig = getStageConfig(item.stage);
  const canUpload = item.stage !== 'Operations Review' && item.stage !== 'Rejected';

  return (
    <View style={styles.bookingCard}>
      <View style={styles.bookingTop}>
        <Image source={getImageSource(item.image)} style={styles.bookingImage} />

        <View style={styles.bookingInfo}>
          <Text style={styles.bookingId}>{item.id}</Text>
          <Text style={styles.ventureName} numberOfLines={1}>
            {item.ventureName}
          </Text>
          <Text style={styles.unitText}>{item.unitText}</Text>

          <View style={styles.customerRow}>
            <Ionicons name="person-outline" size={16} color={COLORS.teal} />
            <Text style={styles.customerText} numberOfLines={1}>
              {item.customer}
            </Text>
          </View>

          <StatusPill stage={item.stage} />
        </View>

        <View style={styles.amountBox}>
          <Text style={styles.amountText} numberOfLines={2}>
            {formatAmount(item.tenPercentAmount)}
          </Text>

          <Text style={styles.refText} numberOfLines={2}>
            Ref: {item.ref}
          </Text>

          <View style={styles.dateRow}>
            <Ionicons name="calendar-outline" size={15} color={COLORS.teal} />
            <Text style={styles.dateText}>{item.date}</Text>
          </View>
        </View>
      </View>

      <View style={[styles.stageNote, { backgroundColor: stageConfig.bg }]}>
        <Ionicons name={stageConfig.icon} size={16} color={stageConfig.color} />
        <Text style={[styles.stageNoteText, { color: stageConfig.color }]}>
          {stageConfig.label}
        </Text>
      </View>

      <View style={styles.quickInfoRow}>
        <MiniInfo label="Total" value={formatAmount(item.totalValue)} />
        <MiniInfo label="Payment" value={item.paymentStatus} />
        <MiniInfo label="Docs" value={item.documents.length} />
      </View>

      <View style={styles.cardActions}>
        <TouchableOpacity style={styles.actionHalf} onPress={onView}>
          <Ionicons name="eye-outline" size={18} color={COLORS.teal} />
          <Text style={styles.actionText}>Details</Text>
        </TouchableOpacity>

        <View style={styles.actionDivider} />

        {item.documents.length > 0 ? (
          <TouchableOpacity style={styles.actionHalf} onPress={onDocs}>
            <Ionicons name="documents-outline" size={18} color={COLORS.teal} />
            <Text style={styles.actionText}>Documents</Text>
          </TouchableOpacity>
        ) : canUpload ? (
          <TouchableOpacity style={styles.actionHalf} onPress={onUpload}>
            <Ionicons name="cloud-upload-outline" size={18} color={COLORS.teal} />
            <Text style={styles.actionText}>Upload Doc</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.actionHalf} onPress={onCall}>
            <Ionicons name="call-outline" size={18} color={COLORS.teal} />
            <Text style={styles.actionText}>Call</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

function ApprovedBookingCard({ item, onOpenBooking, onUpload, onOpenDocs }) {
  const stageConfig = getStageConfig(item.stage);

  return (
    <View style={styles.approvedCard}>
      <Image source={getImageSource(item.image)} style={styles.approvedImage} />

      <View style={styles.approvedContent}>
        <View style={styles.approvedTopRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.approvedCustomer} numberOfLines={1}>
              {item.customer}
            </Text>
            <Text style={styles.approvedProject} numberOfLines={1}>
              {item.ventureName}
            </Text>
            <Text style={styles.approvedUnit}>
              {item.unitLabel} {item.unitNumber}
            </Text>
          </View>

          <View style={[styles.approvedStatus, { backgroundColor: stageConfig.bg }]}>
            <Ionicons name={stageConfig.icon} size={14} color={stageConfig.color} />
          </View>
        </View>

        <View style={styles.approvedMetaRow}>
          <Ionicons name="ticket-outline" size={14} color={COLORS.teal} />
          <Text style={styles.approvedMetaText}>{item.id}</Text>
        </View>

        <View style={styles.approvedMetaRow}>
          <Ionicons name="cash-outline" size={14} color={COLORS.green} />
          <Text style={styles.approvedMetaText}>Amount: {formatAmount(item.tenPercentAmount)}</Text>
        </View>

        <View style={styles.approvedMetaRow}>
          <Ionicons name="documents-outline" size={14} color={COLORS.purple} />
          <Text style={styles.approvedMetaText}>{item.documents.length} documents uploaded</Text>
        </View>

        <View style={styles.approvedActions}>
          <TouchableOpacity activeOpacity={0.85} style={styles.approvedSmallBtn} onPress={onOpenBooking}>
            <Text style={styles.approvedSmallText}>Open Unit</Text>
          </TouchableOpacity>

          <TouchableOpacity activeOpacity={0.85} style={styles.approvedSmallBtn} onPress={onOpenDocs}>
            <Text style={styles.approvedSmallText}>Docs</Text>
          </TouchableOpacity>

          <TouchableOpacity activeOpacity={0.85} style={styles.approvedPrimaryBtn} onPress={onUpload}>
            <Text style={styles.approvedPrimaryText}>Upload</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

function VisitCard({ item, onView, onCall }) {
  const stageConfig = getVisitStageConfig(item.stage);

  return (
    <View style={styles.bookingCard}>
      <View style={styles.bookingTop}>
        <Image source={getImageSource(item.image)} style={styles.bookingImage} />

        <View style={styles.bookingInfo}>
          <Text style={styles.bookingId}>{item.id}</Text>
          <Text style={styles.ventureName} numberOfLines={1}>
            {item.ventureName}
          </Text>
          <Text style={styles.unitText}>
            {item.unitLabel} ID: {item.unitNumber}
          </Text>

          <View style={styles.customerRow}>
            <Ionicons name="person-outline" size={16} color={COLORS.teal} />
            <Text style={styles.customerText} numberOfLines={1}>
              {item.customer}
            </Text>
          </View>

          <VisitStatusPill stage={item.stage} />
        </View>

        <View style={styles.amountBox}>
          <Text style={styles.amountText} numberOfLines={2}>
            {item.time}
          </Text>

          <Text style={styles.refText} numberOfLines={2}>
            {item.date}
          </Text>

          <View style={styles.dateRow}>
            <Ionicons name="location-outline" size={15} color={COLORS.teal} />
            <Text style={styles.dateText} numberOfLines={2}>
              {item.location}
            </Text>
          </View>
        </View>
      </View>

      <View style={[styles.stageNote, { backgroundColor: stageConfig.bg }]}>
        <Ionicons name={stageConfig.icon} size={16} color={stageConfig.color} />
        <Text style={[styles.stageNoteText, { color: stageConfig.color }]}>
          {stageConfig.label}
        </Text>
      </View>

      <View style={styles.cardActions}>
        <TouchableOpacity style={styles.actionHalf} onPress={onView}>
          <Ionicons name="eye-outline" size={18} color={COLORS.teal} />
          <Text style={styles.actionText}>Details</Text>
        </TouchableOpacity>

        <View style={styles.actionDivider} />

        <TouchableOpacity style={styles.actionHalf} onPress={onCall}>
          <Ionicons name="call-outline" size={18} color={COLORS.teal} />
          <Text style={styles.actionText}>Call</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function DocumentMiniCard({ document, onPress }) {
  return (
    <TouchableOpacity activeOpacity={0.85} style={styles.documentMiniCard} onPress={onPress}>
      <View style={styles.documentMiniIcon}>
        <Ionicons name="document-text-outline" size={17} color={COLORS.purple} />
      </View>

      <View style={{ flex: 1 }}>
        <Text style={styles.documentMiniTitle} numberOfLines={1}>
          {document.title || document.name || 'Booking Document'}
        </Text>
        <Text style={styles.documentMiniSub} numberOfLines={1}>
          {document.type || document.fileType || 'DOC'} • {formatDate(document.uploadedAt || document.createdAt)}
        </Text>
      </View>

      <Ionicons name="chevron-forward" size={18} color={COLORS.muted} />
    </TouchableOpacity>
  );
}

function DocumentCard({ document, onOpen, onDelete }) {
  const url =
    document.url ||
    document.fileUrl ||
    document.documentUrl ||
    document.previewImage ||
    document.image;
  const permission = document.permission || document.accessPermission || (document.canDownload ? 'Download Allowed' : 'View Only');

  return (
    <View style={styles.documentCard}>
      <Image source={getImageSource(document.previewImage || document.image || url)} style={styles.documentImage} />

      <View style={{ flex: 1 }}>
        <Text style={styles.documentTitle} numberOfLines={1}>
          {document.title || document.name || 'Booking Document'}
        </Text>
        <Text style={styles.documentSub} numberOfLines={2}>
          {document.subtitle || document.description || 'Uploaded by operations head'}
        </Text>

        <View style={styles.documentMetaRow}>
          <Text style={styles.documentType}>{document.type || document.fileType || 'DOC'}</Text>
          <Text style={styles.documentDate}>{formatDate(document.uploadedAt || document.createdAt)}</Text>
        </View>

        <View style={styles.documentActionRow}>
          <View style={styles.permissionBtn}>
            <Ionicons
              name={permission === 'Download Allowed' ? 'download-outline' : 'eye-outline'}
              size={13}
              color={COLORS.teal}
            />
            <Text style={styles.permissionBtnText}>{permission}</Text>
          </View>

          <TouchableOpacity activeOpacity={0.85} style={styles.deleteDocBtn} onPress={onDelete}>
            <Ionicons name="trash-outline" size={13} color={COLORS.red} />
            <Text style={styles.deleteDocBtnText}>Delete</Text>
          </TouchableOpacity>
        </View>
      </View>

      <TouchableOpacity activeOpacity={0.85} style={styles.documentOpenBtn} onPress={onOpen}>
        <Ionicons name="open-outline" size={19} color={COLORS.teal} />
      </TouchableOpacity>
    </View>
  );
}

function MiniInfo({ label, value }) {
  return (
    <View style={styles.miniInfo}>
      <Text style={styles.miniInfoLabel}>{label}</Text>
      <Text style={styles.miniInfoValue} numberOfLines={1}>
        {String(value || '-')}
      </Text>
    </View>
  );
}

function NoticeBox({ message }) {
  return (
    <View style={styles.messageBox}>
      <Ionicons name="checkmark-circle-outline" size={18} color={COLORS.green} />
      <Text style={styles.messageText}>{message}</Text>
    </View>
  );
}

function ErrorBox({ message }) {
  return (
    <View style={styles.errorBox}>
      <Ionicons name="alert-circle-outline" size={18} color={COLORS.red} />
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}

function RejectModal({ visible, targetType, reason, setReason, onClose, onReject }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity activeOpacity={1} style={styles.overlay} onPress={onClose}>
        <TouchableOpacity activeOpacity={1} style={styles.rejectSheet}>
          <Text style={styles.rejectSheetTitle}>
            {targetType === 'visit' ? 'Reject Site Booking' : 'Reject Booking'}
          </Text>
          <Text style={styles.rejectSheetSub}>
            Add a reason. Customer can see why this request was rejected.
          </Text>

          <TextInput
            value={reason}
            onChangeText={setReason}
            placeholder="Enter rejection reason"
            placeholderTextColor={COLORS.muted}
            multiline
            style={styles.rejectInput}
          />

          <View style={styles.rejectActions}>
            <TouchableOpacity style={styles.cancelRejectBtn} onPress={onClose}>
              <Text style={styles.cancelRejectText}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.confirmRejectBtn} onPress={onReject}>
              <Text style={styles.confirmRejectText}>Reject</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

function InputField({ label, value, onChangeText, placeholder, icon }) {
  return (
    <View style={styles.inputWrap}>
      <Text style={styles.inputLabel}>{label}</Text>

      <View style={styles.inputRow}>
        <Ionicons name={icon} size={18} color={COLORS.teal} />

        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={COLORS.muted}
          style={styles.input}
        />
      </View>
    </View>
  );
}

function StatCard({ icon, label, value, color, bg }) {
  return (
    <View style={styles.statCard}>
      <View style={[styles.statIcon, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={22} color={color} />
      </View>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
    </View>
  );
}

function StatusPill({ stage }) {
  const current = getStageConfig(stage);

  return (
    <View style={[styles.statusPill, { backgroundColor: current.bg }]}>
      <Text style={[styles.statusText, { color: current.color }]}>
        {current.label}
      </Text>
    </View>
  );
}

function VisitStatusPill({ stage }) {
  const current = getVisitStageConfig(stage);

  return (
    <View style={[styles.statusPill, { backgroundColor: current.bg }]}>
      <Text style={[styles.statusText, { color: current.color }]}>
        {current.label}
      </Text>
    </View>
  );
}

function InfoLine({ label, value }) {
  return (
    <View style={styles.infoLine}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue} numberOfLines={2}>
        {getDisplayText(value, '-')}
      </Text>
    </View>
  );
}

function SectionTitle({ title, icon }) {
  return (
    <View style={styles.sectionTitleRow}>
      <Ionicons name={icon} size={18} color={COLORS.teal} />
      <Text style={styles.sectionSmallTitle}>{title}</Text>
    </View>
  );
}

function EmptyState({ icon, title, text }) {
  return (
    <View style={styles.emptyBox}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={34} color={COLORS.teal} />
      </View>

      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },

  page: {
    flex: 1,
    backgroundColor: COLORS.bg,
    overflow: 'hidden',
  },

  scroll: {
    flex: 1,
  },

  scrollContent: {
    paddingHorizontal: 13,
    paddingTop: Platform.OS === 'android' ? 14 : 8,
  },

  bgBlobOne: {
    position: 'absolute',
    top: -25,
    right: -45,
    width: 195,
    height: 155,
    borderBottomLeftRadius: 125,
    backgroundColor: '#DDF5F6',
    opacity: 0.65,
  },

  bgBlobTwo: {
    position: 'absolute',
    top: 70,
    right: 45,
    width: 100,
    height: 82,
    borderRadius: 60,
    backgroundColor: '#EEF9F0',
    opacity: 0.5,
  },

  header: {
    marginTop: 6,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  logoSide: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },

  logoImage: {
    width: 184,
    height: 48,
    marginLeft: 4,
  },

  avatarWrap: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: COLORS.white,
    borderWidth: 1.5,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOW,
  },

  title: {
    color: COLORS.navy,
    fontSize: 27,
    lineHeight: 34,
    fontWeight: '900',
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
  },

  subtitle: {
    marginTop: 5,
    color: COLORS.text,
    fontSize: 13.2,
    lineHeight: 19,
    fontWeight: '500',
  },

  messageBox: {
    marginTop: 14,
    borderRadius: 13,
    backgroundColor: COLORS.greenSoft,
    borderWidth: 1,
    borderColor: '#BFE8C7',
    paddingHorizontal: 11,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },

  messageText: {
    flex: 1,
    marginLeft: 7,
    color: COLORS.green,
    fontSize: 12.2,
    fontWeight: '900',
  },

  errorBox: {
    marginTop: 14,
    borderRadius: 13,
    backgroundColor: COLORS.redSoft,
    borderWidth: 1,
    borderColor: '#F4B6B4',
    paddingHorizontal: 11,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },

  errorText: {
    flex: 1,
    marginLeft: 7,
    color: COLORS.red,
    fontSize: 12.2,
    fontWeight: '900',
  },

  statsRow: {
    marginTop: 22,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },

  statCard: {
    width: '23.5%',
    minHeight: 106,
    borderRadius: 15,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    ...SHADOW,
  },

  statIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 7,
  },

  statLabel: {
    color: COLORS.navyDark,
    fontSize: 9.7,
    fontWeight: '900',
    textAlign: 'center',
  },

  statValue: {
    marginTop: 5,
    fontSize: 21,
    fontWeight: '900',
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
  },

  mainTabs: {
    marginTop: 20,
    borderRadius: 15,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 6,
    flexDirection: 'row',
    ...SHADOW,
  },

  mainTab: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    paddingHorizontal: 5,
  },

  mainTabActive: {
    backgroundColor: COLORS.teal,
  },

  mainTabText: {
    marginLeft: 5,
    color: COLORS.teal,
    fontSize: 10.8,
    fontWeight: '900',
  },

  mainTabTextActive: {
    color: COLORS.white,
  },

  searchBox: {
    marginTop: 15,
    height: 50,
    borderRadius: 15,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    ...SHADOW,
  },

  searchInput: {
    flex: 1,
    marginLeft: 8,
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },

  sectionTitle: {
    marginTop: 20,
    marginBottom: 12,
    color: COLORS.navy,
    fontSize: 19,
    fontWeight: '900',
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
  },

  bookingCard: {
    marginBottom: 14,
    borderRadius: 18,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 12,
    ...SHADOW,
  },

  bookingTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },

  bookingImage: {
    width: 74,
    height: 74,
    borderRadius: 14,
    backgroundColor: COLORS.line,
  },

  bookingInfo: {
    flex: 1,
    marginLeft: 10,
  },

  bookingId: {
    color: COLORS.muted,
    fontSize: 10.8,
    fontWeight: '900',
  },

  ventureName: {
    marginTop: 3,
    color: COLORS.navy,
    fontSize: 14,
    fontWeight: '900',
  },

  unitText: {
    marginTop: 3,
    color: COLORS.text,
    fontSize: 11.5,
    fontWeight: '700',
  },

  customerRow: {
    marginTop: 7,
    flexDirection: 'row',
    alignItems: 'center',
  },

  customerText: {
    marginLeft: 5,
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '800',
  },

  amountBox: {
    width: 92,
    alignItems: 'flex-end',
  },

  amountText: {
    color: COLORS.green,
    fontSize: 12.5,
    fontWeight: '900',
    textAlign: 'right',
  },

  refText: {
    marginTop: 4,
    color: COLORS.muted,
    fontSize: 9.5,
    fontWeight: '700',
    textAlign: 'right',
  },

  dateRow: {
    marginTop: 7,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },

  dateText: {
    marginLeft: 4,
    color: COLORS.text,
    fontSize: 9.8,
    fontWeight: '800',
    textAlign: 'right',
  },

  statusPill: {
    marginTop: 8,
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },

  statusText: {
    fontSize: 9.5,
    fontWeight: '900',
  },

  stageNote: {
    marginTop: 12,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
  },

  stageNoteText: {
    flex: 1,
    marginLeft: 7,
    fontSize: 10.8,
    fontWeight: '900',
  },

  quickInfoRow: {
    marginTop: 11,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },

  miniInfo: {
    width: '31.5%',
    borderRadius: 11,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: COLORS.line,
    minHeight: 45,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },

  miniInfoLabel: {
    color: COLORS.muted,
    fontSize: 9.5,
    fontWeight: '800',
  },

  miniInfoValue: {
    marginTop: 3,
    color: COLORS.navy,
    fontSize: 10.5,
    fontWeight: '900',
  },

  cardActions: {
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
    paddingTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },

  actionHalf: {
    flex: 1,
    minHeight: 35,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },

  actionText: {
    marginLeft: 6,
    color: COLORS.teal,
    fontSize: 12,
    fontWeight: '900',
  },

  actionDivider: {
    width: 1,
    height: 25,
    backgroundColor: COLORS.line,
  },

  approvedIntroCard: {
    marginTop: 18,
    borderRadius: 18,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    ...SHADOW,
  },

  approvedIntroIcon: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: COLORS.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },

  approvedIntroTitle: {
    color: COLORS.navy,
    fontSize: 15,
    fontWeight: '900',
  },

  approvedIntroText: {
    marginTop: 4,
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '700',
  },

  approvedCard: {
    marginTop: 14,
    borderRadius: 18,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    overflow: 'hidden',
    ...SHADOW,
  },

  approvedImage: {
    width: '100%',
    height: 118,
    backgroundColor: COLORS.line,
  },

  approvedContent: {
    padding: 13,
  },

  approvedTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },

  approvedCustomer: {
    color: COLORS.navy,
    fontSize: 15.5,
    fontWeight: '900',
  },

  approvedProject: {
    marginTop: 4,
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: '700',
  },

  approvedUnit: {
    marginTop: 4,
    color: COLORS.teal,
    fontSize: 12,
    fontWeight: '900',
  },

  approvedStatus: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },

  approvedMetaRow: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },

  approvedMetaText: {
    marginLeft: 7,
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '800',
  },

  approvedActions: {
    marginTop: 13,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },

  approvedSmallBtn: {
    width: '30%',
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },

  approvedSmallText: {
    color: COLORS.teal,
    fontSize: 11,
    fontWeight: '900',
  },

  approvedPrimaryBtn: {
    width: '30%',
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },

  approvedPrimaryText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '900',
  },

  detailsCard: {
    marginTop: 18,
    borderRadius: 18,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 13,
    ...SHADOW,
  },

  detailsImage: {
    width: '100%',
    height: 170,
    borderRadius: 15,
    backgroundColor: COLORS.line,
  },

  detailsTopRow: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },

  detailsId: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '900',
  },

  detailsName: {
    marginTop: 4,
    color: COLORS.navy,
    fontSize: 17,
    fontWeight: '900',
  },

  infoLine: {
    minHeight: 43,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  infoLabel: {
    color: COLORS.muted,
    fontSize: 12.2,
    fontWeight: '800',
  },

  infoValue: {
    maxWidth: '58%',
    color: COLORS.text,
    fontSize: 12.2,
    fontWeight: '900',
    textAlign: 'right',
  },

  rejectionBox: {
    marginTop: 13,
    borderRadius: 12,
    backgroundColor: COLORS.redSoft,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },

  rejectionText: {
    flex: 1,
    marginLeft: 7,
    color: COLORS.red,
    fontSize: 12,
    fontWeight: '800',
  },

  detailsActions: {
    marginTop: 16,
  },

  approveBtn: {
    minHeight: 48,
    borderRadius: 13,
    backgroundColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginBottom: 10,
  },

  verifyBtn: {
    minHeight: 48,
    borderRadius: 13,
    backgroundColor: COLORS.orange,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginBottom: 10,
  },

  uploadDocBtn: {
    minHeight: 48,
    borderRadius: 13,
    backgroundColor: COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginTop: 10,
    marginBottom: 10,
  },

  fullPaidBtn: {
    minHeight: 48,
    borderRadius: 13,
    backgroundColor: COLORS.purple,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginBottom: 10,
  },

  actionWhiteText: {
    marginLeft: 7,
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '900',
  },

  outlineBtn: {
    minHeight: 47,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.teal,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginBottom: 10,
  },

  outlineBtnText: {
    marginLeft: 7,
    color: COLORS.teal,
    fontSize: 13,
    fontWeight: '900',
  },

  rejectBtn: {
    minHeight: 47,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.red,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginBottom: 10,
  },

  rejectText: {
    marginLeft: 7,
    color: COLORS.red,
    fontSize: 13,
    fontWeight: '900',
  },

  callBtn: {
    minHeight: 47,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },

  callText: {
    marginLeft: 7,
    color: COLORS.teal,
    fontSize: 13,
    fontWeight: '900',
  },

  approvedDetailHeaderCard: {
    marginTop: 18,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    ...SHADOW,
  },

  approvedDetailImage: {
    width: '100%',
    height: 165,
    backgroundColor: COLORS.line,
  },

  approvedDetailOverlay: {
    position: 'absolute',
    left: 12,
    bottom: 12,
  },

  approvedDetailCard: {
    marginTop: 16,
    borderRadius: 18,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 14,
    ...SHADOW,
  },

  approvedDetailTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },

  approvedDetailIcon: {
    width: 52,
    height: 52,
    borderRadius: 18,
    backgroundColor: COLORS.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },

  approvedDetailTitle: {
    color: COLORS.navy,
    fontSize: 16,
    fontWeight: '900',
  },

  approvedDetailSub: {
    marginTop: 4,
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '700',
  },

  sectionTitleRow: {
    marginTop: 16,
    marginBottom: 7,
    flexDirection: 'row',
    alignItems: 'center',
  },

  sectionSmallTitle: {
    marginLeft: 7,
    color: COLORS.navy,
    fontSize: 15,
    fontWeight: '900',
  },

  documentPreviewList: {
    marginTop: 8,
  },

  documentMiniCard: {
    minHeight: 58,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: '#F8FAFC',
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },

  documentMiniIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: COLORS.purpleSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  documentMiniTitle: {
    color: COLORS.navy,
    fontSize: 12.7,
    fontWeight: '900',
  },

  documentMiniSub: {
    marginTop: 3,
    color: COLORS.muted,
    fontSize: 10.8,
    fontWeight: '700',
  },

  noDocsBox: {
    marginTop: 8,
    borderRadius: 13,
    backgroundColor: COLORS.orangeSoft,
    padding: 11,
    flexDirection: 'row',
    alignItems: 'center',
  },

  noDocsText: {
    flex: 1,
    marginLeft: 7,
    color: COLORS.orange,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '800',
  },

  documentUploadCard: {
    marginTop: 18,
    borderRadius: 18,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 14,
    ...SHADOW,
  },

  documentCustomerCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: '#F8FAFC',
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },

  documentCustomerImage: {
    width: 62,
    height: 62,
    borderRadius: 14,
    backgroundColor: COLORS.line,
    marginRight: 11,
  },

  documentCustomerName: {
    color: COLORS.navy,
    fontSize: 14.5,
    fontWeight: '900',
  },

  documentCustomerSub: {
    marginTop: 3,
    color: COLORS.muted,
    fontSize: 11.5,
    fontWeight: '800',
  },

  inputWrap: {
    marginTop: 14,
  },

  inputLabel: {
    color: COLORS.navyDark,
    fontSize: 12.5,
    fontWeight: '900',
    marginTop: 14,
    marginBottom: 7,
  },

  inputRow: {
    minHeight: 50,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
  },

  input: {
    flex: 1,
    marginLeft: 9,
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: '700',
  },

  typeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },

  typeChip: {
    minHeight: 36,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    marginBottom: 8,
    backgroundColor: COLORS.white,
  },

  typeChipActive: {
    backgroundColor: COLORS.tealSoft,
    borderColor: COLORS.teal,
  },

  typeChipText: {
    color: COLORS.text,
    fontSize: 11.5,
    fontWeight: '800',
  },

  typeChipTextActive: {
    color: COLORS.teal,
    fontWeight: '900',
  },

  uploadBox: {
    marginTop: 16,
    height: 150,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: COLORS.line,
    borderStyle: 'dashed',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },

  uploadPreview: {
    width: '100%',
    height: '100%',
  },

  uploadTitle: {
    marginTop: 9,
    color: COLORS.teal,
    fontSize: 13.5,
    fontWeight: '900',
  },

  uploadSub: {
    marginTop: 4,
    color: COLORS.muted,
    fontSize: 11.5,
    fontWeight: '700',
  },

  fileInfoBox: {
    marginTop: 12,
    minHeight: 42,
    borderRadius: 12,
    backgroundColor: COLORS.tealSoft,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
  },

  fileInfoText: {
    flex: 1,
    marginLeft: 7,
    color: COLORS.teal,
    fontSize: 12,
    fontWeight: '900',
  },

  documentIntroCard: {
    marginTop: 18,
    borderRadius: 18,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    ...SHADOW,
  },

  documentIntroIcon: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: COLORS.purpleSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },

  documentIntroTitle: {
    color: COLORS.navy,
    fontSize: 15,
    fontWeight: '900',
  },

  documentIntroText: {
    marginTop: 4,
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '700',
  },

  documentCard: {
    marginTop: 13,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.white,
    padding: 11,
    flexDirection: 'row',
    alignItems: 'center',
    ...SHADOW,
  },

  documentImage: {
    width: 58,
    height: 58,
    borderRadius: 13,
    backgroundColor: COLORS.line,
    marginRight: 11,
  },

  documentTitle: {
    color: COLORS.navy,
    fontSize: 13.5,
    fontWeight: '900',
  },

  documentSub: {
    marginTop: 4,
    color: COLORS.muted,
    fontSize: 11.4,
    lineHeight: 16,
    fontWeight: '700',
  },

  documentMetaRow: {
    marginTop: 7,
    flexDirection: 'row',
    alignItems: 'center',
  },

  documentType: {
    color: COLORS.purple,
    fontSize: 10.5,
    fontWeight: '900',
    backgroundColor: COLORS.purpleSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
  },

  documentDate: {
    marginLeft: 8,
    color: COLORS.muted,
    fontSize: 10.5,
    fontWeight: '800',
  },

  documentActionRow: {
    marginTop: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },

  documentAccessInfo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.tealSoft,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  documentAccessInfoText: {
    flex: 1,
    color: COLORS.text,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '600',
  },
  permissionBtn: {
    minHeight: 28,
    borderRadius: 999,
    backgroundColor: COLORS.tealSoft,
    paddingHorizontal: 9,
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 7,
    marginBottom: 5,
  },

  permissionBtnText: {
    marginLeft: 4,
    color: COLORS.teal,
    fontSize: 10.5,
    fontWeight: '900',
  },

  deleteDocBtn: {
    minHeight: 28,
    borderRadius: 999,
    backgroundColor: COLORS.redSoft,
    paddingHorizontal: 9,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 5,
  },

  deleteDocBtnText: {
    marginLeft: 4,
    color: COLORS.red,
    fontSize: 10.5,
    fontWeight: '900',
  },

  documentOpenBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },

  emptyBox: {
    minHeight: 170,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
    marginTop: 18,
    ...SHADOW,
  },

  emptyIcon: {
    width: 62,
    height: 62,
    borderRadius: 22,
    backgroundColor: COLORS.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },

  emptyTitle: {
    marginTop: 10,
    color: COLORS.navy,
    fontSize: 16,
    fontWeight: '900',
  },

  emptyText: {
    marginTop: 6,
    color: COLORS.muted,
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '700',
    textAlign: 'center',
  },

  overlay: {
    flex: 1,
    backgroundColor: 'rgba(8, 43, 95, 0.32)',
    justifyContent: 'flex-end',
  },

  rejectSheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
  },

  rejectSheetTitle: {
    color: COLORS.navy,
    fontSize: 20,
    fontWeight: '900',
  },

  rejectSheetSub: {
    marginTop: 5,
    color: COLORS.muted,
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '700',
  },

  rejectInput: {
    marginTop: 14,
    minHeight: 95,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: '#F8FAFC',
    padding: 12,
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
    textAlignVertical: 'top',
  },

  rejectActions: {
    marginTop: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },

  cancelRejectBtn: {
    width: '48%',
    height: 48,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },

  cancelRejectText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '900',
  },

  confirmRejectBtn: {
    width: '48%',
    height: 48,
    borderRadius: 13,
    backgroundColor: COLORS.red,
    alignItems: 'center',
    justifyContent: 'center',
  },

  confirmRejectText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '900',
  },
});