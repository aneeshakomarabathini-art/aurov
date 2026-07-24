
import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  SafeAreaView,
  Platform,
  Dimensions,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import CustomerBottomNavigation from '../../navigation/CustomerBottomNavigation';
import { useApp } from '../../context/AppContext';

const { width } = Dimensions.get('window');

const isTiny = width <= 330;
const isSmall = width <= 380;

const H_PADDING = isTiny ? 10 : isSmall ? 12 : 14;
const CARD_IMAGE_WIDTH = isTiny ? '100%' : isSmall ? 92 : 104;
const CARD_IMAGE_HEIGHT = isTiny ? 118 : isSmall ? 108 : 116;

const HOME_LOGO = require('../../assets/images/homelogo.png');

const FALLBACK_IMAGE =
  'https://placehold.co/900x560/EFF6FF/082B5F/png?text=Aurov+Realty';

const COLORS = {
  navy: '#07337F',
  darkNavy: '#061E54',
  blue: '#0054C8',
  white: '#FFFFFF',
  bg: '#F7FAFF',
  card: '#FFFFFF',
  border: '#DDE8F8',
  borderBlue: '#BFD4F5',
  text: '#0D1B3D',
  muted: '#5F6876',
  green: '#159620',
  lightGreen: '#EAF8ED',
  softBlue: '#F0F6FF',
  grey: '#6E7687',
  greyBg: '#EEF2F7',
  danger: '#D93025',
  dangerBg: '#FDECEC',
  orange: '#F6A21A',
  orangeBg: '#FFF4DE',
  purple: '#6941C6',
  purpleBg: '#F1EAFE',
  shadow: '#0A2E68',
};

const TABS = [
  {
    key: 'upcoming',
    label: 'Upcoming',
    icon: 'calendar-outline',
  },
  {
    key: 'completed',
    label: 'Completed',
    icon: 'checkmark-circle-outline',
  },
  {
    key: 'cancelled',
    label: 'Cancelled',
    icon: 'close-circle-outline',
  },
];

function getImageSource(image) {
  if (!image) return { uri: FALLBACK_IMAGE };
  if (typeof image === 'string') return { uri: image.trim() || FALLBACK_IMAGE };
  if (image && typeof image === 'object' && 'uri' in image && !String(image.uri || '').trim()) return { uri: FALLBACK_IMAGE };
  return image;
}

function clean(value, fallback = '') {
  if (value === undefined || value === null) return fallback;
  return String(value).trim() || fallback;
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function asObject(value) {
  return isPlainObject(value) ? value : {};
}

function safeArray(value) {
  return Array.isArray(value) ? value.filter(Boolean) : [];
}

function parseAmount(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }

  const number = Number(
    String(value || '')
      .replace(/,/g, '')
      .replace(/[^\d.]/g, '')
  );

  return Number.isFinite(number) ? number : 0;
}

function formatINR(amount, fallback = '') {
  if (typeof amount === 'string' && amount.includes('₹') && parseAmount(amount) > 0) {
    return amount;
  }

  const number = parseAmount(amount);

  if (!number) return fallback;

  return `₹${number.toLocaleString('en-IN')}`;
}

function formatDateTime(value) {
  if (!value) {
    return {
      date: 'Today',
      time: 'Pending',
    };
  }

  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    return {
      date: String(value),
      time: '',
    };
  }

  return {
    date: parsed.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    time: parsed.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    }),
  };
}

function getCustomerId(app) {
  app = asObject(app);
  return (
    app?.auth?.user?.id ||
    app?.profiles?.customer?.id ||
    app?.profiles?.customer?.phone ||
    'CUSTOMER-LOCAL'
  );
}

function getCustomerPhone(app) {
  app = asObject(app);
  return (
    app?.auth?.user?.phone ||
    app?.profiles?.customer?.phone ||
    app?.profiles?.customer?.mobile ||
    ''
  );
}

function getUnitLabel(unitType, fallback = 'Unit No.') {
  const type = String(unitType || fallback).toLowerCase();

  if (type.includes('flat')) return 'Flat No.';
  if (type.includes('villa')) return 'Villa No.';
  if (type.includes('plot')) return 'Plot No.';

  return fallback;
}

function getVentureImage(venture, unit) {
  return (
    unit?.images?.[0] ||
    unit?.image ||
    venture?.images?.[0] ||
    venture?.image ||
    venture?.layoutImage ||
    FALLBACK_IMAGE
  );
}

function getPaymentForBooking(app, bookingId) {
  if (!bookingId) return null;

  return (
    safeArray(app.payments).find(payment => String(payment?.bookingId || '') === String(bookingId)) ||
    null
  );
}

function getTotalPropertyValue(unit = {}, booking = {}) {
  return (
    unit.totalPropertyValue ||
    unit.price ||
    unit.unitPrice ||
    booking.totalPropertyValue ||
    booking.totalValue ||
    booking.propertyValue ||
    booking.amount ||
    ''
  );
}

function getTenPercentAmount(unit = {}, booking = {}) {
  const savedAmount = parseAmount(
    booking.tenPercentAmount ||
      booking.tenPercentText ||
      booking.payableAmount ||
      booking.advanceAmount ||
      booking.tokenAmount
  );

  if (savedAmount > 0) return Math.round(savedAmount);

  const totalValue = parseAmount(getTotalPropertyValue(unit, booking));

  if (!totalValue) return 0;

  return Math.round(totalValue * 0.1);
}

function getTenPercentText(unit = {}, booking = {}) {
  const tenPercentAmount = getTenPercentAmount(unit, booking);

  if (tenPercentAmount > 0) {
    return formatINR(tenPercentAmount);
  }

  return 'After Operations approval';
}

function getBookingStatusGroup(status = '') {
  const value = String(status || '').toUpperCase();

  if (
    value === 'REJECTED' ||
    value === 'PAYMENT_REJECTED' ||
    value === 'CANCELLED' ||
    value === 'CANCELED'
  ) {
    return 'cancelled';
  }

  if (
    value === 'CONFIRMED' ||
    value === 'COMPLETED' ||
    value === 'BOOKED' ||
    value === '10_PERCENT_VERIFIED'
  ) {
    return 'completed';
  }

  return 'upcoming';
}

function getVisitStatusGroup(status = '') {
  const value = String(status || '').toUpperCase();

  if (
    value === 'REJECTED' ||
    value === 'DECLINED' ||
    value === 'CANCELLED' ||
    value === 'CANCELED'
  ) {
    return 'cancelled';
  }

  if (value === 'COMPLETED' || value === 'DONE' || value === 'VISITED') {
    return 'completed';
  }

  return 'upcoming';
}

function getBookingReadableStatus(booking = {}) {
  booking = asObject(booking);
  const status = String(booking.status || '').toUpperCase();
  const paymentStatus = String(booking.paymentStatus || '').toUpperCase();

  if (
    status === 'PENDING_ADMIN_APPROVAL' ||
    status === 'PENDING_OPERATIONS_REVIEW' ||
    status === 'PENDING_OH_REVIEW' ||
    status === 'PAYMENT_PAID_PENDING_OPERATIONS_APPROVAL' ||
    status === 'PENDING_OPERATIONS_APPROVAL' ||
    paymentStatus === 'PAID_AWAITING_OPERATIONS_APPROVAL' ||
    paymentStatus === 'PAID_AWAITING_APPROVAL' ||
    paymentStatus === 'PAID'
  ) return 'OPERATIONS APPROVAL PENDING';

  // Backend Razorpay payment waiting for Operations Head confirmation
  if (
    status === 'PAYMENT_PAID_WAITING_OPERATIONS_CONFIRMATION' ||
    paymentStatus === 'WAIT_FOR_OPERATIONS_CONFIRMATION' ||
    paymentStatus === 'RAZORPAY_ORDER_CREATED'
  ) return 'PAYMENT RECEIVED — AWAITING CONFIRMATION';

  if (status === 'ADMIN_APPROVED' || paymentStatus === 'WAITING_10_PERCENT') {
    return 'PAYMENT DUE';
  }

  if (status === 'PAYMENT_UPLOADED' || paymentStatus === 'PENDING_VERIFICATION') {
    return 'PAYMENT UNDER VERIFICATION';
  }

  if (
    status === 'CONFIRMED' ||
    status === 'BOOKED' ||
    paymentStatus === '10_PERCENT_VERIFIED'
  ) {
    return 'CONFIRMED';
  }

  if (status === 'REJECTED') return 'REJECTED';
  if (status === 'PAYMENT_REJECTED') return 'PAYMENT REJECTED';

  return clean(booking.stage || booking.status, 'REQUESTED').toUpperCase();
}


function getVisitReadableStatus(visit = {}) {
  visit = asObject(visit);
  const status = String(visit.status || visit.visitStatus || '').toUpperCase();

  if (status === 'REQUESTED') return 'REQUESTED';
  if (status === 'CONFIRMED' || status === 'ASSIGNED' || status === 'SCHEDULED') {
    return 'SCHEDULED';
  }
  if (status === 'COMPLETED' || status === 'DONE' || status === 'VISITED') {
    return 'COMPLETED';
  }
  if (
    status === 'REJECTED' ||
    status === 'DECLINED' ||
    status === 'CANCELLED' ||
    status === 'CANCELED'
  ) {
    return 'CANCELLED';
  }

  return clean(visit.visitStatus || visit.status, 'SCHEDULED').toUpperCase();
}

function getStatusConfig(item = {}) {
  item = asObject(item);
  const label =
    item.type === 'visit'
      ? getVisitReadableStatus(item.raw || item)
      : getBookingReadableStatus(item.raw || item);

  if (item.type === 'reservation' && item.documents?.length > 0 && label === 'CONFIRMED') {
    return {
      label: 'DOCUMENTS READY',
      color: COLORS.purple,
      bg: COLORS.purpleBg,
      border: '#D6BBFB',
      icon: 'documents-outline',
    };
  }

  if (label === 'CONFIRMED' || label === 'COMPLETED') {
    return {
      label,
      color: COLORS.green,
      bg: COLORS.lightGreen,
      border: '#BFE8C7',
      icon: 'checkmark-circle-outline',
    };
  }

  if (label.includes('REJECTED') || label.includes('CANCELLED')) {
    return {
      label,
      color: COLORS.danger,
      bg: COLORS.dangerBg,
      border: '#F4C9C9',
      icon: 'close-circle-outline',
    };
  }

  if (label.includes('DUE') || label.includes('REVIEW') || label.includes('VERIFY') || label.includes('APPROVAL') || label.includes('CONFIRMATION')) {
    return {
      label,
      color: COLORS.orange,
      bg: COLORS.orangeBg,
      border: '#F6D198',
      icon: label.includes('CONFIRMATION') ? 'wallet-outline' : 'time-outline',
    };
  }

  return {
    label,
    color: COLORS.blue,
    bg: '#EAF1FF',
    border: '#C7D9FB',
    icon: 'calendar-outline',
  };
}

function getTypeColors(type, statusGroup) {
  if (statusGroup === 'completed') {
    return {
      bg: COLORS.green,
      text: COLORS.white,
    };
  }

  if (statusGroup === 'cancelled') {
    return {
      bg: COLORS.danger,
      text: COLORS.white,
    };
  }

  if (type === 'reservation') {
    return {
      bg: COLORS.green,
      text: COLORS.white,
    };
  }

  return {
    bg: COLORS.blue,
    text: COLORS.white,
  };
}

function getBookingDocuments(app, bookingOrId) {
  const booking = isPlainObject(bookingOrId) ? bookingOrId : null;

  const bookingId = booking?.id || bookingOrId;

  if (!bookingId) return [];

  const fromGetter = app.getDocumentsByBooking?.(bookingId);
  const fromContext = safeArray(app.documents).filter(
    document => String(document?.bookingId || '') === String(bookingId)
  );
  const fromBooking = safeArray(booking?.documents);

  const finalDocuments = [
    ...(Array.isArray(fromGetter) ? fromGetter : []),
    ...fromContext,
    ...fromBooking,
  ];

  const map = new Map();

  finalDocuments.forEach(document => {
    const id =
      document.id ||
      `${bookingId}-${document.title || document.name || document.url || Date.now()}`;

    map.set(id, {
      ...document,
      id,
      bookingId,
    });
  });

  return Array.from(map.values());
}

function getDocumentAccessRequest(app, bookingId) {
  if (!bookingId) return null;
  const requests = [
    ...safeArray(app.documentRequests),
    ...safeArray(app.documentViewRequests),
    ...safeArray(app.customerDocumentRequests),
  ];

  return requests
    .filter(row => String(row?.bookingId || row?.booking?.id || '').trim() === String(bookingId).trim())
    .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime())[0] || null;
}

function isDocumentAccessApproved(request = {}) {
  request = asObject(request);
  const status = String(request.status || request.approvalStatus || '').toUpperCase();
  return status.includes('VIEW_ALLOWED') || status.includes('DOWNLOAD_ALLOWED') || status.includes('APPROVED');
}

function isDocumentAccessRejected(request = {}) {
  request = asObject(request);
  const status = String(request.status || request.approvalStatus || '').toUpperCase();
  return status.includes('REJECT');
}

function isDocumentAccessPending(request = {}) {
  if (!request) return false;
  return !isDocumentAccessApproved(request) && !isDocumentAccessRejected(request);
}

function normalizeDocument(document = {}) {
  document = asObject(document);
  const permission = document.permission || document.accessPermission || (document.canDownload ? 'Download Allowed' : 'View Only');
  return {
    id: document.id || document.documentId || `DOC-${Date.now()}`,
    documentId: document.documentId || document.id || '',
    bookingId: document.bookingId || '',
    title: document.title || document.name || 'Booking Document',
    subtitle: document.subtitle || document.description || 'Uploaded by admin',
    type: document.type || document.fileType || 'FILE',
    size: document.size || document.fileSize || '',
    color: document.color || COLORS.blue,
    url: document.url || document.fileUrl || document.documentUrl || document.uri || '',
    fileUrl: document.fileUrl || document.documentUrl || document.url || document.uri || '',
    documentUrl: document.documentUrl || document.fileUrl || document.url || document.uri || '',
    permission,
    accessPermission: permission,
    canDownload: document.canDownload === true || String(permission).toLowerCase().includes('download'),
    previewImage:
      document.previewImage ||
      document.image ||
      document.imageUrl ||
      document.documentUrl ||
      document.fileUrl ||
      document.url ||
      document.uri ||
      '',
  };
}

function getBookingDocumentPayload(item, documents = []) {
  return {
    id: item.id,
    bookingId: item.id,
    projectName: item.projectTitle,
    bookingDate: item.date,
    status: item.statusLabel,
    customerName: item.customerName,
    unitNo: item.unitNo,
    unitLabel: item.unitLabel,
    documents: documents.map(normalizeDocument),
    documentAccessRequest: item.documentAccessRequest || null,
    documentAccessStatus: item.documentAccessStatus || '',
  };
}

function buildBookingItem(app, booking = {}) {
  booking = asObject(booking);
  const venture = app.getVentureById?.(booking.ventureId) || booking.venture || {};
  const unit = app.getUnitById?.(booking.unitId) || booking.unitDetails || booking.unit || {};
  const payment = getPaymentForBooking(app, booking.id);

  const mergedBooking = {
    ...booking,
    paymentStatus: booking.paymentStatus || payment?.paymentStatus || payment?.status || 'NOT_STARTED',
    paymentMethod: booking.paymentMethod || booking.paymentMode || booking.mode || payment?.paymentMethod || payment?.mode || '',
    paidAmount: booking.paidAmount || payment?.amount || booking.fullPaidAmount || '',
    transactionId: payment?.transactionId || booking.transactionId || '',
  };

  const created = formatDateTime(
    booking.createdAt || booking.bookedOn || booking.updatedAt
  );

  const statusGroup = getBookingStatusGroup(
    mergedBooking.status || mergedBooking.paymentStatus
  );

  const documents = getBookingDocuments(app, booking);
  const documentAccessRequest = getDocumentAccessRequest(app, booking.id || booking.bookingId);
  const tenPercentText = getTenPercentText(unit, mergedBooking);
  const totalValue = getTotalPropertyValue(unit, mergedBooking);

  return {
    id: booking.id,
    source: 'booking',
    type: 'reservation',
    label: `${getUnitLabel(unit.unitType || booking.unitType, 'Unit No.').replace(
      ' No.',
      ''
    )} Reservation`,
    projectTitle:
      venture.title ||
      venture.name ||
      booking.ventureName ||
      booking.project ||
      'Selected Venture',
    location: venture.location || booking.location || 'Location not added',
    date: created.date,
    time: created.time || 'Request Time',
    unitNo: unit.unitNumber || unit.no || booking.unitNumber || booking.unitNo || '-',
    unitLabel: getUnitLabel(unit.unitType || booking.unitType, booking.unitLabel),
    area: unit.area || booking.area || '-',
    facing: unit.facing ? `${unit.facing} Facing` : booking.facing || unit.dimension || '-',
    tokenAmount: tenPercentText,
    totalValue,
    totalValueText: formatINR(totalValue, clean(totalValue, 'Price not available')),
    paymentStatus: mergedBooking.paymentStatus,
    paymentMethod: mergedBooking.paymentMethod,
    transactionId: mergedBooking.transactionId,
    customerName: booking.customerName || booking.customer?.name || booking.customer || 'Customer',
    mobile: booking.customerPhone || booking.customer?.phone || booking.phone || '',
    email: booking.customerEmail || booking.customer?.email || booking.email || '',
    address: booking.customerAddress || booking.customer?.address || booking.address || '',
    image: getVentureImage(venture, unit),
    statusGroup,
    statusLabel: getBookingReadableStatus(mergedBooking),
    rawStatus: mergedBooking.status,
    documents,
    documentAccessRequest,
    documentAccessStatus: documentAccessRequest?.status || '',
    documentAccessPermission: documentAccessRequest?.permission || documentAccessRequest?.accessType || 'View Only',
    raw: mergedBooking,
    venture,
    unit,
    ventureId: booking.ventureId,
    unitId: booking.unitId,
  };
}

function buildVisitItem(app, visit = {}) {
  visit = asObject(visit);
  const venture = app.getVentureById?.(visit.ventureId) || visit.venture || {};
  const unit = app.getUnitById?.(visit.unitId) || visit.unitDetails || visit.unit || {};
  const created = formatDateTime(visit.createdAt || visit.updatedAt);
  const statusGroup = getVisitStatusGroup(visit.status || visit.visitStatus);

  return {
    id: visit.id,
    source: 'visit',
    type: 'visit',
    label: 'Site Visit',
    projectTitle:
      venture.title ||
      venture.name ||
      visit.ventureName ||
      visit.project ||
      'Selected Venture',
    location: venture.location || visit.meetingPoint || visit.location || 'Location not added',
    date: visit.date || created.date,
    time: visit.time || created.time || 'Time not selected',
    unitNo: unit.unitNumber || unit.no || visit.unitNumber || visit.unit || '-',
    unitLabel: getUnitLabel(unit.unitType || visit.unitType, 'Unit No.'),
    area: unit.area || visit.area || '-',
    facing: unit.facing ? `${unit.facing} Facing` : visit.facing || unit.dimension || '-',
    tokenAmount: '',
    totalValue: '',
    totalValueText: '',
    paymentStatus: 'Not Required',
    paymentMethod: '',
    transactionId: '',
    customerName: visit.customerName || visit.customer?.name || visit.customer || 'Customer',
    mobile: visit.customerPhone || visit.customer?.phone || visit.phone || '',
    email: visit.customerEmail || visit.customer?.email || visit.email || '',
    address: visit.address || visit.customerAddress || '',
    image: getVentureImage(venture, unit),
    statusGroup,
    statusLabel: getVisitReadableStatus(visit),
    rawStatus: visit.status,
    documents: [],
    raw: visit,
    venture,
    unit,
    ventureId: visit.ventureId,
    unitId: visit.unitId,
  };
}

function buildRouteItem(params = {}) {
  params = asObject(params);
  if (!params?.bookingId && !params?.booking && !params?.visit) return null;

  const raw = asObject(params.booking || params.visit || params);
  const venture = raw.venture || raw.project || {};
  const unit = raw.unit || raw.unitDetails || {};
  const customer = raw.customer || {};
  const isVisit = raw.type === 'visit' || raw.mode === 'visit';

  const created = formatDateTime(raw.createdAt || raw.paidAt);
  const tenPercentText = getTenPercentText(unit, raw);

  return {
    id: raw.bookingId || raw.id || `LOCAL-${Date.now()}`,
    source: isVisit ? 'visit' : 'booking',
    type: isVisit ? 'visit' : 'reservation',
    label: isVisit ? 'Site Visit' : 'Reservation',
    projectTitle: venture.title || venture.name || raw.projectTitle || 'Selected Venture',
    location: venture.location || raw.location || 'Location not added',
    date: raw.date || raw.visitDate || created.date,
    time: raw.time || raw.visitTime || created.time || '',
    unitNo: unit.unitNumber || unit.no || raw.selectedUnitNo || raw.selectedPlotNo || '-',
    unitLabel: getUnitLabel(unit.unitType || raw.unitType, 'Unit No.'),
    area: unit.area || raw.area || '-',
    facing: unit.facing ? `${unit.facing} Facing` : raw.facing || '-',
    tokenAmount: raw.amount || tenPercentText,
    totalValue: getTotalPropertyValue(unit, raw),
    totalValueText: formatINR(getTotalPropertyValue(unit, raw), 'Price not available'),
    paymentStatus: raw.paymentStatus || '',
    paymentMethod: raw.paymentMethod || '',
    transactionId: raw.transactionId || '',
    customerName: customer.name || raw.fullName || raw.customerName || 'Customer',
    mobile: customer.mobile || customer.phone || raw.mobile || raw.phone || '',
    email: customer.email || raw.email || '',
    address: customer.address || raw.address || '',
    image: getVentureImage(venture, unit),
    statusGroup: isVisit ? 'upcoming' : getBookingStatusGroup(raw.status || raw.paymentStatus),
    statusLabel: isVisit ? 'SCHEDULED' : getBookingReadableStatus(raw),
    rawStatus: raw.status,
    documents: safeArray(raw.documents),
    raw,
    venture,
    unit,
    ventureId: raw.ventureId || venture.id,
    unitId: raw.unitId || unit.id,
  };
}

function getAllCustomerItems(app, routeParams = {}) {
  app = asObject(app);
  routeParams = asObject(routeParams);
  const customerId = getCustomerId(app);
  const customerPhone = getCustomerPhone(app);

  const bookings = safeArray(app.bookings)
    .filter(booking => {
      booking = asObject(booking);
      const idMatch = String(booking.customerId || '') === String(customerId);
      const phoneMatch =
        customerPhone &&
        (String(booking.customerPhone || '') === String(customerPhone) ||
          String(booking.phone || '') === String(customerPhone) ||
          String(booking.customer?.phone || '') === String(customerPhone));

      return idMatch || phoneMatch || customerId === 'CUSTOMER-LOCAL';
    })
    .map(booking => buildBookingItem(app, booking));

  const visits = safeArray(app.siteVisits)
    .filter(visit => {
      visit = asObject(visit);
      const idMatch = String(visit.customerId || '') === String(customerId);
      const phoneMatch =
        customerPhone &&
        (String(visit.customerPhone || '') === String(customerPhone) ||
          String(visit.phone || '') === String(customerPhone) ||
          String(visit.customer?.phone || '') === String(customerPhone));

      return idMatch || phoneMatch || customerId === 'CUSTOMER-LOCAL';
    })
    .map(visit => buildVisitItem(app, visit));

  const routeItem = buildRouteItem(routeParams);

  const merged = routeItem ? [routeItem, ...bookings, ...visits] : [...bookings, ...visits];

  const unique = [];
  const seen = new Set();

  merged.filter(Boolean).forEach(item => {
    item = asObject(item);
    const key = `${item.source || 'item'}-${item.id || item.bookingId || item.visitId || Date.now()}`;

    if (!seen.has(key)) {
      seen.add(key);
      unique.push(item);
    }
  });

  return unique.sort((a, b) => {
    const aTime = new Date(a?.raw?.createdAt || a?.raw?.updatedAt || 0).getTime();
    const bTime = new Date(b?.raw?.createdAt || b?.raw?.updatedAt || 0).getTime();
    return bTime - aTime;
  });
}


function getCustomerItemsForMode(items = [], mode = 'bookings') {
  const normalizedMode = String(mode || 'bookings').toLowerCase();

  if (normalizedMode === 'payments' || normalizedMode === 'payment') {
    return items.filter(item => item?.source === 'booking' || item?.type === 'reservation');
  }

  if (normalizedMode === 'bookings' || normalizedMode === 'visits' || normalizedMode === 'site-visits') {
    return items.filter(item => item?.source === 'visit' || item?.type === 'visit');
  }

  return items;
}

function canPayTenPercent(item = {}) {
  item = asObject(item);
  const booking = asObject(item.raw);
  const status = String(booking.status || '').toUpperCase();
  const paymentStatus = String(booking.paymentStatus || '').toUpperCase();

  return (
    item.type === 'reservation' &&
    (status === 'ADMIN_APPROVED' ||
      status === 'OPERATIONS_APPROVED' ||
      status === 'PENDING_PAYMENT' ||
      paymentStatus === 'WAITING_10_PERCENT' ||
      paymentStatus === 'NOT_STARTED')
  );
}

function isPaymentUnderVerification(item = {}) {
  item = asObject(item);
  const booking = asObject(item.raw);
  const status = String(booking.status || '').toUpperCase();
  const paymentStatus = String(booking.paymentStatus || '').toUpperCase();

  return (
    item.type === 'reservation' &&
    (status === 'PAYMENT_UPLOADED' || status === 'PAYMENT_PAID_PENDING_OPERATIONS_APPROVAL' || status === 'PENDING_OPERATIONS_APPROVAL' || paymentStatus === 'PENDING_VERIFICATION' || paymentStatus === 'PAID_AWAITING_OPERATIONS_APPROVAL' || paymentStatus === 'PAID_AWAITING_APPROVAL' || paymentStatus === 'PAID')
  );
}

function isBookingApprovedForDocuments(item = {}) {
  item = asObject(item);
  const booking = asObject(item.raw);
  const status = String(booking.status || '').toUpperCase();
  const paymentStatus = String(booking.paymentStatus || '').toUpperCase();
  return item.type === 'reservation' && (status === 'BOOKED' || status === 'CONFIRMED' || paymentStatus === 'VERIFIED' || paymentStatus === '10_PERCENT_VERIFIED');
}

function canViewDocuments(item = {}) {
  // Customer can view documents unlimited times once booking is confirmed and documents are uploaded.
  // No separate document-access approval required for viewing.
  return (
    isBookingApprovedForDocuments(item) &&
    Array.isArray(item.documents) &&
    item.documents.length > 0
  );
}

function canRequestDocuments(item = {}) {
  // Request docs only shown if booking is not yet in document-visible state
  return isBookingApprovedForDocuments(item) && !canViewDocuments(item);
}

function Header({ navigation, title }) {
  const goBack = () => {
    if (navigation?.canGoBack?.()) {
      navigation.goBack();
      return;
    }

    navigation?.navigate?.('CustomerHome');
  };

  return (
    <View style={styles.header}>
      <TouchableOpacity activeOpacity={0.75} style={styles.headerIcon} onPress={goBack}>
        <Ionicons name="arrow-back" size={22} color={COLORS.darkNavy} />
      </TouchableOpacity>

      {title ? (
        <Text style={styles.headerTitle} numberOfLines={1}>
          {title}
        </Text>
      ) : (
        <Image source={HOME_LOGO} style={styles.logo} resizeMode="contain" />
      )}

      <TouchableOpacity
        activeOpacity={0.75}
        style={styles.profileBtn}
        onPress={() => navigation?.navigate?.('CustomerProfile')}
      >
        <Ionicons name="person" size={19} color={COLORS.blue} />
      </TouchableOpacity>
    </View>
  );
}

function BookingTabs({ activeTab, setActiveTab }) {
  return (
    <View style={styles.tabsOuter}>
      {TABS.map(tab => {
        const active = activeTab === tab.key;

        return (
          <TouchableOpacity
            key={tab.key}
            activeOpacity={0.8}
            style={styles.tabButton}
            onPress={() => setActiveTab(tab.key)}
          >
            <View style={styles.tabInner}>
              <Ionicons
                name={tab.icon}
                size={isTiny ? 16 : 18}
                color={active ? COLORS.blue : COLORS.muted}
              />

              <Text
                style={[styles.tabText, active && styles.tabTextActive]}
                numberOfLines={1}
              >
                {tab.label}
              </Text>
            </View>

            {active ? <View style={styles.activeTabLine} /> : null}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function InfoLine({ icon, children }) {
  return (
    <View style={styles.infoLine}>
      <Ionicons name={icon} size={15} color={COLORS.muted} />
      <Text style={styles.infoLineText} numberOfLines={2}>
        {children}
      </Text>
    </View>
  );
}

function openBookingDocuments(navigation, item) {
  navigation?.navigate?.('BookingDocumentsScreen', {
    booking: getBookingDocumentPayload(item, item.documents),
    bookingId: item.id,
    documents: item.documents.map(normalizeDocument),
    customerName: item.customerName,
    projectName: item.projectTitle,
    unitNo: item.unitNo,
  });
}

function openSupportCall(phone, setMessage) {
  const cleaned = String(phone || '9014047419').replace(/\s/g, '');

  Linking.openURL(`tel:${cleaned}`).catch(() => {
    setMessage('Unable to open phone dialer.');
  });
}

function StatusInfoBox({ item }) {
  item = asObject(item);
  if (isPaymentUnderVerification(item)) {
    return (
      <View style={[styles.inlineInfoBox, styles.waitInfoBox]}>
        <Ionicons name="hourglass-outline" size={16} color={COLORS.orange} />
        <Text style={[styles.inlineInfoText, { color: '#92400E' }]}>
          ⏳ Wait for Confirmation — Your payment is received. Operations Head / MD will confirm your booking shortly.
        </Text>
      </View>
    );
  }

  if (canPayTenPercent(item)) {
    return (
      <View style={styles.inlineInfoBox}>
        <Ionicons name="card-outline" size={16} color={COLORS.orange} />
        <Text style={styles.inlineInfoText}>
          Payment is already completed. Please wait for Operations Head approval.
        </Text>
      </View>
    );
  }

  if (canViewDocuments(item)) {
    return (
      <View style={[styles.inlineInfoBox, styles.documentInfoBox]}>
        <Ionicons name="documents-outline" size={16} color={COLORS.purple} />
        <Text style={[styles.inlineInfoText, { color: COLORS.purple }]}>
          {item.documents.length} document{item.documents.length > 1 ? 's' : ''} available. Tap to view (unlimited). Request download permission from OH/MD.
        </Text>
      </View>
    );
  }

  if (isBookingApprovedForDocuments(item) && !item.documents?.length) {
    return (
      <View style={styles.inlineInfoBox}>
        <Ionicons name="checkmark-circle-outline" size={16} color={COLORS.green} />
        <Text style={styles.inlineInfoText}>
          Booking confirmed! Documents will appear here once Operations Head uploads them.
        </Text>
      </View>
    );
  }

  return null;
}

function BookingCard({ booking, navigation, setMessage }) {
  booking = asObject(booking);
  const statusConfig = getStatusConfig(booking);
  const typeColors = getTypeColors(booking.type, booking.statusGroup);

  const isReservation = booking.type === 'reservation';
  const isVisit = booking.type === 'visit';
  const isCancelled = booking.statusGroup === 'cancelled';
  const showPay = canPayTenPercent(booking);
  const showDocuments = canViewDocuments(booking);
  const showRequestDocs = canRequestDocuments(booking) && !showDocuments;
  const verifying = isPaymentUnderVerification(booking);

  const handleOpenDetails = () => {
    navigation?.navigate?.('BookingDetails', {
      booking,
      bookingId: booking.id,
      source: booking.source,
    });
  };

  const handlePay = () => {
    navigation?.navigate?.('ReservePaymentSummary', {
      bookingId: booking.id,
      booking: booking.raw,
      ventureId: booking.ventureId,
      unitId: booking.unitId,
      venture: booking.venture,
      unit: booking.unit,
    });
  };

  const handleOpenDocuments = () => {
    if (!booking.documents?.length) {
      setMessage('No admin uploaded documents yet.');
      return;
    }

    openBookingDocuments(navigation, booking);
  };

  const handleReschedule = () => {
    navigation?.navigate?.('BookSiteVisit', {
      mode: 'visit',
      visitId: booking.id,
      visit: booking.raw,
      visitDate: booking.date,
      visitTime: booking.time,
      selectedPlotNo: booking.unitNo,
      selectedUnitNo: booking.unitNo,
      fullName: booking.customerName,
      mobile: booking.mobile,
      email: booking.email,
      address: booking.address,
      venture: booking.venture,
      unitDetails: booking.unit,
    });
  };

  return (
    <TouchableOpacity
      activeOpacity={0.92}
      style={styles.bookingCard}
      onPress={handleOpenDetails}
    >
      <View style={styles.cardTopRow}>
        <View style={styles.imageWrap}>
          <Image source={getImageSource(booking.image)} style={styles.bookingImage} />

          <View style={[styles.typeBadge, { backgroundColor: typeColors.bg }]}>
            <Text style={[styles.typeBadgeText, { color: typeColors.text }]}>
              {booking.label}
            </Text>
          </View>
        </View>

        <View style={styles.bookingContent}>
          <View style={styles.bookingTitleRow}>
            <Text style={styles.projectName} numberOfLines={1}>
              {booking.projectTitle}
            </Text>

            <View
              style={[
                styles.statusBadge,
                {
                  backgroundColor: statusConfig.bg,
                  borderColor: statusConfig.border,
                },
              ]}
            >
              <Text style={[styles.statusText, { color: statusConfig.color }]}>
                {statusConfig.label}
              </Text>
            </View>
          </View>

          <InfoLine icon="location-outline">{booking.location}</InfoLine>

          <View style={styles.dateTimeRow}>
            <View style={styles.dateBox}>
              <Ionicons name="calendar-outline" size={15} color={COLORS.muted} />
              <Text style={styles.dateTimeText} numberOfLines={1}>
                {booking.date}
              </Text>
            </View>

            <View style={styles.timeBox}>
              <Ionicons name="time-outline" size={15} color={COLORS.muted} />
              <Text style={styles.dateTimeText} numberOfLines={1}>
                {booking.time}
              </Text>
            </View>
          </View>

          <InfoLine icon="grid-outline">
            {booking.unitLabel} {booking.unitNo} • {booking.area} • {booking.facing}
          </InfoLine>

          <View style={styles.bookingIdRow}>
            <Text style={styles.bookingIdLabel}>
              {isVisit ? 'Visit ID: ' : 'Booking ID: '}
            </Text>

            <Text
              style={[
                styles.bookingIdValue,
                isReservation && { color: COLORS.green },
              ]}
              numberOfLines={1}
            >
              {booking.id}
            </Text>
          </View>

          {isReservation ? (
            <>
              <View style={styles.tokenRow}>
                <Ionicons name="cash-outline" size={15} color={COLORS.muted} />
                <Text style={styles.tokenLabel}>Booking Amount: </Text>
                <Text style={styles.tokenValue}>{booking.tokenAmount}</Text>
              </View>

              <StatusInfoBox item={booking} />
            </>
          ) : null}
        </View>
      </View>

      {!isCancelled ? (
        <View style={styles.actionRow}>
          {showPay ? (
            <>
              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.greenOutlineBtn}
                onPress={showDocuments ? handleOpenDocuments : handleOpenDetails}
              >
                <Ionicons
                  name={showDocuments ? 'documents-outline' : 'document-text-outline'}
                  size={17}
                  color={COLORS.green}
                />
                <Text style={styles.greenOutlineText}>
                  {showDocuments ? 'Documents' : 'Details'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.greenFillBtn}
                onPress={handlePay}
              >
                <Ionicons name="card-outline" size={17} color={COLORS.white} />
                <Text style={styles.greenFillText}>Pay Amount</Text>
              </TouchableOpacity>
            </>
          ) : showDocuments ? (
            <>
              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.greenOutlineBtn}
                onPress={handleOpenDetails}
              >
                <Ionicons name="document-text-outline" size={17} color={COLORS.green} />
                <Text style={styles.greenOutlineText}>Details</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.greenFillBtn}
                onPress={handleOpenDocuments}
              >
                <Ionicons name="documents-outline" size={17} color={COLORS.white} />
                <Text style={styles.greenFillText}>Documents</Text>
              </TouchableOpacity>
            </>
          ) : showRequestDocs ? (
            <>
              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.greenOutlineBtn}
                onPress={handleOpenDetails}
              >
                <Ionicons name="document-text-outline" size={17} color={COLORS.green} />
                <Text style={styles.greenOutlineText}>Details</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.greenFillBtn}
                onPress={handleOpenDetails}
              >
                <Ionicons name="documents-outline" size={17} color={COLORS.white} />
                <Text style={styles.greenFillText}>Request Docs</Text>
              </TouchableOpacity>
            </>
          ) : verifying ? (
            <>
              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.orangeOutlineBtn}
                onPress={handleOpenDetails}
              >
                <Ionicons name="time-outline" size={17} color={COLORS.orange} />
                <Text style={styles.orangeOutlineText}>Verification</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.greenFillBtn}
                onPress={() => openSupportCall(booking.mobile, setMessage)}
              >
                <Ionicons name="call-outline" size={17} color={COLORS.white} />
                <Text style={styles.greenFillText}>Contact</Text>
              </TouchableOpacity>
            </>
          ) : isVisit ? (
            <>
              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.outlineBtn}
                onPress={handleReschedule}
              >
                <Ionicons name="calendar-outline" size={17} color={COLORS.blue} />
                <Text style={styles.outlineBtnText}>Reschedule</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.fillBtn}
                onPress={() => openSupportCall(booking.mobile, setMessage)}
              >
                <Ionicons name="call-outline" size={17} color={COLORS.white} />
                <Text style={styles.fillBtnText}>Contact</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.greenOutlineBtn}
                onPress={handleOpenDetails}
              >
                <Ionicons name="document-text-outline" size={17} color={COLORS.green} />
                <Text style={styles.greenOutlineText}>View Details</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.greenFillBtn}
                onPress={() => openSupportCall(booking.mobile, setMessage)}
              >
                <Ionicons name="call-outline" size={17} color={COLORS.white} />
                <Text style={styles.greenFillText}>Contact</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      ) : null}
    </TouchableOpacity>
  );
}

function EmptyBookings({ activeTab, navigation }) {
  return (
    <View style={styles.emptyBox}>
      <View style={styles.emptyIconBox}>
        <Ionicons name="calendar-clear-outline" size={30} color={COLORS.blue} />
      </View>

      <Text style={styles.emptyTitle}>No bookings found</Text>

      <Text style={styles.emptyText}>
        You do not have any {activeTab} bookings right now.
      </Text>

      <TouchableOpacity
        activeOpacity={0.85}
        style={styles.emptyButton}
        onPress={() => navigation?.navigate?.('ExploreVentures')}
      >
        <Text style={styles.emptyButtonText}>Explore Ventures</Text>
      </TouchableOpacity>
    </View>
  );
}

function HelpCard() {
  return (
    <View style={styles.helpCard}>
      <View style={styles.helpLeft}>
        <View style={styles.helpIconBox}>
          <Ionicons name="information-circle-outline" size={21} color={COLORS.blue} />
        </View>

        <View style={styles.helpTextBox}>
          <Text style={styles.helpTitle}>Need help with your booking?</Text>
          <Text style={styles.helpText}>Our team is here to assist you.</Text>
        </View>
      </View>

      <TouchableOpacity
        activeOpacity={0.85}
        style={styles.supportBtn}
        onPress={() => Linking.openURL('tel:9014047419')}
      >
        <Ionicons name="headset-outline" size={17} color={COLORS.blue} />
        <Text style={styles.supportText}>Support</Text>
      </TouchableOpacity>
    </View>
  );
}

function MessageBox({ message, onClose }) {
  if (!message) return null;

  return (
    <View style={styles.messageBox}>
      <Ionicons name="checkmark-circle-outline" size={16} color={COLORS.green} />
      <Text style={styles.messageText}>{message}</Text>

      <TouchableOpacity activeOpacity={0.7} onPress={onClose} style={styles.messageClose}>
        <Ionicons name="close" size={14} color={COLORS.muted} />
      </TouchableOpacity>
    </View>
  );
}

function DetailRow({ icon, label, value, valueColor }) {
  return (
    <View style={styles.detailRow}>
      <View style={styles.detailIconBox}>
        <Ionicons name={icon} size={18} color={COLORS.blue} />
      </View>

      <View style={styles.detailTextBox}>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text
          style={[styles.detailValue, valueColor && { color: valueColor }]}
          numberOfLines={2}
        >
          {value || '-'}
        </Text>
      </View>
    </View>
  );
}

function DetailSection({ title, children }) {
  return (
    <View style={styles.detailSection}>
      <Text style={styles.detailSectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function TimelineItem({ active, danger, title, subtitle, icon }) {
  return (
    <View style={styles.timelineRow}>
      <View
        style={[
          styles.timelineIcon,
          active && styles.timelineIconActive,
          danger && styles.timelineIconDanger,
        ]}
      >
        <Ionicons
          name={icon || (active ? 'checkmark' : 'time-outline')}
          size={14}
          color={active || danger ? COLORS.white : COLORS.muted}
        />
      </View>

      <View style={styles.timelineTextBox}>
        <Text style={styles.timelineTitle}>{title}</Text>
        <Text style={styles.timelineSub}>{subtitle}</Text>
      </View>
    </View>
  );
}

function BookingTimeline({ item }) {
  item = asObject(item);
  const booking = asObject(item.raw);
  const status = String(booking.status || '').toUpperCase();
  const paymentStatus = String(booking.paymentStatus || '').toUpperCase();

  const requested = true;
  const approved =
    status === 'ADMIN_APPROVED' ||
    status === 'PAYMENT_PAID_PENDING_OPERATIONS_APPROVAL' ||
    status === 'PENDING_OPERATIONS_APPROVAL' ||
    status === 'PAYMENT_PAID_PENDING_OPERATIONS_APPROVAL' ||
    status === 'PENDING_OPERATIONS_APPROVAL' ||
    status === 'PAYMENT_UPLOADED' ||
    status === 'CONFIRMED' ||
    status === 'BOOKED' ||
    paymentStatus === 'WAITING_10_PERCENT' ||
    paymentStatus === 'PAID_AWAITING_OPERATIONS_APPROVAL' ||
    paymentStatus === 'PAID_AWAITING_APPROVAL' ||
    paymentStatus === 'PAID' ||
    paymentStatus === 'PAID_AWAITING_OPERATIONS_APPROVAL' ||
    paymentStatus === 'PAID_AWAITING_APPROVAL' ||
    paymentStatus === 'PAID' ||
    paymentStatus === 'PENDING_VERIFICATION' ||
    paymentStatus === '10_PERCENT_VERIFIED';

  const paid =
    status === 'PAYMENT_PAID_PENDING_OPERATIONS_APPROVAL' ||
    status === 'PENDING_OPERATIONS_APPROVAL' ||
    status === 'PAYMENT_UPLOADED' ||
    status === 'CONFIRMED' ||
    status === 'BOOKED' ||
    paymentStatus === 'PAID_AWAITING_OPERATIONS_APPROVAL' ||
    paymentStatus === 'PAID_AWAITING_APPROVAL' ||
    paymentStatus === 'PAID' ||
    paymentStatus === 'PENDING_VERIFICATION' ||
    paymentStatus === '10_PERCENT_VERIFIED';

  const confirmed =
    status === 'CONFIRMED' ||
    status === 'BOOKED' ||
    paymentStatus === '10_PERCENT_VERIFIED';

  const documentsReady = item.documents?.length > 0;
  const rejected = item.statusGroup === 'cancelled';

  if (item.type === 'visit') {
    const completed = item.statusGroup === 'completed';

    return (
      <DetailSection title="Visit Timeline">
        <TimelineItem
          active
          title="Visit Requested"
          subtitle="Your site visit request was received."
        />

        <View style={styles.timelineLine} />

        <TimelineItem
          active={item.rawStatus !== 'REQUESTED'}
          title="Visit Scheduled"
          subtitle="Our team will confirm and assign an executive."
        />

        <View style={styles.timelineLine} />

        <TimelineItem
          active={completed}
          title="Visit Completed"
          subtitle={completed ? 'Site visit is completed.' : 'This will update after visit completion.'}
        />
      </DetailSection>
    );
  }

  return (
    <DetailSection title="Booking Timeline">
      <TimelineItem
        active={requested}
        title="Reservation Requested"
        subtitle="Your selected unit request was sent to admin."
      />

      <View style={styles.timelineLine} />

      <TimelineItem
        active={approved}
        danger={rejected}
        icon={rejected ? 'close' : undefined}
        title={rejected ? 'Request Rejected' : 'Operations Head Approval'}
        subtitle={
          rejected
            ? booking.rejectionReason || 'Operations Head rejected this reservation request.'
            : approved
              ? 'Operations Head approved this reservation.'
              : 'Waiting for Operations approval.'
        }
      />

      <View style={styles.timelineLine} />

      <TimelineItem
        active={paid}
        title="Booking Payment"
        subtitle={
          paid
            ? 'Payment has been submitted.'
            : 'Payment opens after Operations approval.'
        }
      />

      <View style={styles.timelineLine} />

      <TimelineItem
        active={confirmed}
        title="Booking Confirmed"
        subtitle={
          confirmed
            ? 'Payment verified. Unit is booked.'
            : 'Booking confirms after payment verification.'
        }
      />

      <View style={styles.timelineLine} />

      <TimelineItem
        active={documentsReady}
        title="Documents Uploaded"
        subtitle={
          documentsReady
            ? `${item.documents.length} document${item.documents.length > 1 ? 's are' : ' is'} available.`
            : 'Operations Head uploaded documents will appear here.'
        }
        icon="documents-outline"
      />
    </DetailSection>
  );
}

function findItemFromRoute(app, params = {}) {
  params = asObject(params);
  const routeItem = isPlainObject(params.booking) ? params.booking : null;

  if (routeItem?.source) return routeItem;

  const source = params.source;
  const id = params.bookingId || routeItem?.id;

  const allItems = getAllCustomerItems(app, params).filter(Boolean);

  if (id && source) {
    const exact = allItems.find(item => String(item?.id || '') === String(id) && item?.source === source);
    if (exact) return exact;
  }

  if (id) {
    const byId = allItems.find(item => String(item?.id || '') === String(id));
    if (byId) return byId;
  }

  if (routeItem) {
    return buildRouteItem({ booking: routeItem });
  }

  return allItems[0] || null;
}

export function CustomerPaymentBookingsScreen(props) {
  return <MyBookingsScreen {...props} forcedMode="payments" />;
}

export default function MyBookingsScreen({ navigation, route, forcedMode }) {
  const app = useApp();

  const [activeTab, setActiveTab] = useState('upcoming');
  const [message, setMessage] = useState('');

  const screenMode = forcedMode || route?.params?.mode || (route?.name === 'CustomerPaymentBookings' || route?.name === 'MyPayments' ? 'payments' : 'bookings');
  const isPaymentsScreen = screenMode === 'payments' || screenMode === 'payment';

  const bookings = useMemo(
    () => safeArray(getCustomerItemsForMode(getAllCustomerItems(app, route?.params || {}), screenMode)),
    [
      app.bookings,
      app.siteVisits,
      app.documents,
      app.payments,
      app.ventures,
      app.profiles,
      app.auth,
      route?.params,
      screenMode,
    ]
  );

  const filteredBookings = useMemo(() => {
    return safeArray(bookings).filter(item => item?.statusGroup === activeTab);
  }, [activeTab, bookings]);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

      <SafeAreaView style={styles.safe}>
        <Header navigation={navigation} />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.titleBlock}>
            <Text style={styles.pageTitle}>{isPaymentsScreen ? 'My Payments' : 'My Bookings'}</Text>
            <Text style={styles.pageSubtitle}>
              {isPaymentsScreen ? 'Property reservation payments, approval status and documents' : 'Site visit bookings and visit status'}
            </Text>
          </View>

          <BookingTabs activeTab={activeTab} setActiveTab={setActiveTab} />

          <MessageBox message={message} onClose={() => setMessage('')} />

          {filteredBookings.length ? (
            filteredBookings.map(item => (
              <BookingCard
                key={`${item.source}-${item.id}`}
                booking={item}
                navigation={navigation}
                setMessage={setMessage}
              />
            ))
          ) : (
            <EmptyBookings activeTab={activeTab} navigation={navigation} />
          )}

          <HelpCard />
        </ScrollView>

        <CustomerBottomNavigation navigation={navigation} activeTab={isPaymentsScreen ? "Payments" : "Bookings"} />
      </SafeAreaView>
    </View>
  );
}

export function BookingDetailsScreen({ navigation, route }) {
  const app = useApp();
  const [message, setMessage] = useState('');

  const item = useMemo(
    () => findItemFromRoute(app, route?.params || {}),
    [
      app.bookings,
      app.siteVisits,
      app.documents,
      app.payments,
      app.ventures,
      app.profiles,
      app.auth,
      route?.params,
    ]
  );

  if (!item) {
    return (
      <View style={styles.root}>
        <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

        <SafeAreaView style={styles.safe}>
          <Header navigation={navigation} title="Booking Details" />

          <View style={styles.emptyDetails}>
            <Ionicons name="calendar-clear-outline" size={40} color={COLORS.blue} />
            <Text style={styles.emptyTitle}>Booking not found</Text>
            <Text style={styles.emptyText}>Please open your booking again from My Bookings.</Text>
          </View>

          <CustomerBottomNavigation navigation={navigation} activeTab="Bookings" />
        </SafeAreaView>
      </View>
    );
  }

  const statusConfig = getStatusConfig(item);
  const typeColors = getTypeColors(item.type, item.statusGroup);

  const isReservation = item.type === 'reservation';
  const isVisit = item.type === 'visit';
  const showPay = canPayTenPercent(item);
  const showDocuments = canViewDocuments(item);
  const showRequestDocs = canRequestDocuments(item) && !showDocuments;
  const verifying = isPaymentUnderVerification(item);

  const handleContact = () => {
    openSupportCall(item.mobile, setMessage);
  };

  const handleReschedule = () => {
    navigation?.navigate?.('BookSiteVisit', {
      mode: 'visit',
      visitId: item.id,
      visit: item.raw,
      visitDate: item.date,
      visitTime: item.time,
      selectedPlotNo: item.unitNo,
      selectedUnitNo: item.unitNo,
      fullName: item.customerName,
      mobile: item.mobile,
      email: item.email,
      address: item.address,
      venture: item.venture,
      unitDetails: item.unit,
    });
  };

  const handleOpenDocuments = () => {
    if (!item.documents?.length) {
      setMessage('No admin uploaded documents yet.');
      return;
    }

    openBookingDocuments(navigation, item);
  };

  const handleRequestDocuments = async () => {
    try {
      await app.requestBookingDocuments?.(item.id, 'Customer requested booking documents after approval.');
      await app.refreshFromBackend?.();
      setMessage('Document request sent to MD / Operation Head for approval.');
    } catch (error) {
      setMessage(error?.message || 'Unable to request documents. Please try again.');
    }
  };

  const handlePay = () => {
    navigation?.navigate?.('ReservePaymentSummary', {
      bookingId: item.id,
      booking: item.raw,
      ventureId: item.ventureId,
      unitId: item.unitId,
      venture: item.venture,
      unit: item.unit,
    });
  };

  const handleReserveAnother = async () => {
    try {
      await app.refreshFromBackend?.();
    } catch (error) {}

    navigation?.navigate?.('LayoutSelect', {
      ventureId: item.ventureId,
      venture: item.venture,
      project: item.venture,
      openMode: 'reserve_another',
    });
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

      <SafeAreaView style={styles.safe}>
        <Header navigation={navigation} title="Booking Details" />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.detailsScrollContent}
        >
          <View style={styles.detailsHeroCard}>
            <Image source={getImageSource(item.image)} style={styles.detailsHeroImage} />

            <View style={styles.detailsHeroOverlay}>
              <View style={[styles.typeBadge, { backgroundColor: typeColors.bg }]}>
                <Text style={[styles.typeBadgeText, { color: typeColors.text }]}>
                  {item.label}
                </Text>
              </View>

              <View
                style={[
                  styles.detailsStatusBadge,
                  {
                    backgroundColor: statusConfig.bg,
                    borderColor: statusConfig.border,
                  },
                ]}
              >
                <Ionicons
                  name={statusConfig.icon}
                  size={14}
                  color={statusConfig.color}
                />
                <Text style={[styles.detailsStatusText, { color: statusConfig.color }]}>
                  {statusConfig.label}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.detailsTitleCard}>
            <Text style={styles.detailsProjectTitle} numberOfLines={2}>
              {item.projectTitle}
            </Text>

            <View style={styles.detailsLocationRow}>
              <Ionicons name="location-outline" size={16} color={COLORS.muted} />
              <Text style={styles.detailsLocationText} numberOfLines={1}>
                {item.location}
              </Text>
            </View>

            <View style={styles.detailsBookingIdBox}>
              <Text style={styles.detailsBookingIdLabel}>
                {isVisit ? 'Visit ID' : 'Booking ID'}
              </Text>
              <Text
                style={[
                  styles.detailsBookingIdValue,
                  isReservation && { color: COLORS.green },
                ]}
                numberOfLines={1}
              >
                {item.id}
              </Text>
            </View>
          </View>

          <MessageBox message={message} onClose={() => setMessage('')} />

          {showPay ? (
            <View style={styles.approvalAlertBox}>
              <Ionicons name="checkmark-circle-outline" size={20} color={COLORS.green} />
              <Text style={styles.approvalAlertText}>
                Payment is completed. Operations Head approval is pending before document request.
              </Text>
            </View>
          ) : null}

          {verifying ? (
            <View style={[styles.verificationAlertBox, { backgroundColor: '#FFF7ED', borderColor: '#F6B84E' }]}>
              <Ionicons name="hourglass-outline" size={20} color={COLORS.orange} />
              <Text style={styles.verificationAlertText}>
                ⏳ Wait for Confirmation — Your payment has been received. Operations Head or MD will review and confirm your booking. Check back for status updates.
              </Text>
            </View>
          ) : null}

          {isBookingApprovedForDocuments(item) && !item.documents?.length ? (
            <View style={styles.documentAlertBox}>
              <Ionicons name="checkmark-circle-outline" size={20} color={COLORS.green} />
              <Text style={styles.documentAlertText}>
                Booking confirmed! Documents will appear here once Operations Head uploads them.
              </Text>
            </View>
          ) : null}

          {showDocuments ? (
            <TouchableOpacity
              activeOpacity={0.86}
              style={styles.documentAlertBox}
              onPress={handleOpenDocuments}
            >
              <Ionicons name="documents-outline" size={20} color={COLORS.purple} />
              <Text style={styles.documentAlertText}>
                {item.documents.length} document{item.documents.length > 1 ? 's' : ''} uploaded. Tap to view (unlimited). Request download permission via each document.
              </Text>
              <Ionicons name="chevron-forward" size={18} color={COLORS.purple} />
            </TouchableOpacity>
          ) : null}

          <DetailSection title={isVisit ? 'Visit Details' : 'Schedule Details'}>
            <DetailRow icon="calendar-outline" label="Date" value={item.date} />
            <DetailRow icon="time-outline" label="Time" value={item.time} />
            <DetailRow icon="location-outline" label="Location" value={item.location} />
          </DetailSection>

          <DetailSection title="Unit Details">
            <DetailRow icon="grid-outline" label={item.unitLabel} value={item.unitNo} />
            <DetailRow icon="resize-outline" label="Area / Size" value={item.area} />
            <DetailRow
              icon="navigate-circle-outline"
              label="Facing / Type"
              value={item.facing}
            />
            {isReservation ? (
              <DetailRow
                icon="cash-outline"
                label="Total Property Value"
                value={item.totalValueText}
                valueColor={COLORS.green}
              />
            ) : null}
          </DetailSection>

          <DetailSection title="Customer Details">
            <DetailRow icon="person-outline" label="Customer Name" value={item.customerName} />
            <DetailRow icon="call-outline" label="Mobile Number" value={item.mobile} />
            <DetailRow icon="mail-outline" label="Email Address" value={item.email} />
            <DetailRow icon="home-outline" label="Address" value={item.address} />
          </DetailSection>

          {isReservation ? (
            <DetailSection title="Payment Details">
              <DetailRow
                icon="cash-outline"
                label="Booking Amount"
                value={item.tokenAmount}
                valueColor={COLORS.green}
              />
              <DetailRow
                icon="card-outline"
                label="Payment Method"
                value={item.paymentMethod || 'Not Paid Yet'}
              />
              <DetailRow
                icon="receipt-outline"
                label="Transaction ID"
                value={item.transactionId || 'Not available'}
              />
              <DetailRow
                icon="shield-checkmark-outline"
                label="Payment Status"
                value={item.paymentStatus || 'NOT_STARTED'}
                valueColor={
                  item.paymentStatus === '10_PERCENT_VERIFIED'
                    ? COLORS.green
                    : item.paymentStatus === 'PENDING_VERIFICATION'
                      ? COLORS.orange
                      : COLORS.blue
                }
              />

              <View style={styles.paymentNote}>
                <Ionicons name="information-circle-outline" size={18} color={COLORS.blue} />
                <Text style={styles.paymentNoteText}>
                  Customer pays through Razorpay test before Operations approval. Booking confirms after
                  Operations Head approval.
                </Text>
              </View>
            </DetailSection>
          ) : null}

          {showDocuments ? (
            <DetailSection title="Uploaded Documents">
              {item.documents.map(document => {
                const doc = normalizeDocument(document);

                return (
                  <TouchableOpacity
                    key={doc.id}
                    activeOpacity={0.86}
                    style={styles.documentMiniRow}
                    onPress={handleOpenDocuments}
                  >
                    <View style={styles.documentMiniIcon}>
                      <Ionicons name="document-text-outline" size={18} color={COLORS.purple} />
                    </View>

                    <View style={{ flex: 1 }}>
                      <Text style={styles.documentMiniTitle} numberOfLines={1}>
                        {doc.title}
                      </Text>
                      <Text style={styles.documentMiniSub} numberOfLines={1}>
                        {doc.type} {doc.size ? `• ${doc.size}` : ''}
                      </Text>
                    </View>

                    <Ionicons name="chevron-forward" size={18} color={COLORS.muted} />
                  </TouchableOpacity>
                );
              })}
            </DetailSection>
          ) : null}

          <BookingTimeline item={item} />

          {isReservation && item.ventureId ? (
            <TouchableOpacity
              activeOpacity={0.88}
              style={styles.reserveAnotherCard}
              onPress={handleReserveAnother}
            >
              <View style={styles.reserveAnotherIconBox}>
                <Ionicons name="add-circle-outline" size={21} color={COLORS.green} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.reserveAnotherTitle}>Reserve another unit in this venture</Text>
                <Text style={styles.reserveAnotherText}>
                  Your current booking stays saved. Select any other available plot, flat or villa.
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={19} color={COLORS.green} />
            </TouchableOpacity>
          ) : null}

          <View style={styles.detailsActionRow}>
            {showPay ? (
              <>
                <TouchableOpacity
                  activeOpacity={0.85}
                  style={styles.detailsGreenOutlineButton}
                  onPress={showDocuments ? handleOpenDocuments : handleContact}
                >
                  <Ionicons
                    name={showDocuments ? 'documents-outline' : 'call-outline'}
                    size={18}
                    color={COLORS.green}
                  />
                  <Text style={styles.detailsGreenOutlineText}>
                    {showDocuments ? 'Documents' : 'Contact'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.85}
                  style={styles.detailsGreenFillButton}
                  onPress={handlePay}
                >
                  <Ionicons name="card-outline" size={18} color={COLORS.white} />
                  <Text style={styles.detailsGreenFillText}>Pay Amount</Text>
                </TouchableOpacity>
              </>
            ) : isVisit && item.statusGroup !== 'completed' ? (
              <>
                <TouchableOpacity
                  activeOpacity={0.85}
                  style={styles.detailsOutlineButton}
                  onPress={handleReschedule}
                >
                  <Ionicons name="calendar-outline" size={18} color={COLORS.blue} />
                  <Text style={styles.detailsOutlineButtonText}>Reschedule</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.85}
                  style={styles.detailsFillButton}
                  onPress={handleContact}
                >
                  <Ionicons name="call-outline" size={18} color={COLORS.white} />
                  <Text style={styles.detailsFillButtonText}>Contact Us</Text>
                </TouchableOpacity>
              </>
            ) : showRequestDocs ? (
              <>
                <TouchableOpacity
                  activeOpacity={0.85}
                  style={styles.detailsGreenOutlineButton}
                  onPress={handleRequestDocuments}
                >
                  <Ionicons name="documents-outline" size={18} color={COLORS.green} />
                  <Text style={styles.detailsGreenOutlineText}>Request Documents</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.85}
                  style={styles.detailsGreenFillButton}
                  onPress={handleContact}
                >
                  <Ionicons name="call-outline" size={18} color={COLORS.white} />
                  <Text style={styles.detailsGreenFillText}>Contact Us</Text>
                </TouchableOpacity>
              </>
            ) : showDocuments ? (
              <>
                <TouchableOpacity
                  activeOpacity={0.85}
                  style={styles.detailsGreenOutlineButton}
                  onPress={handleOpenDocuments}
                >
                  <Ionicons name="documents-outline" size={18} color={COLORS.green} />
                  <Text style={styles.detailsGreenOutlineText}>Documents</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.85}
                  style={styles.detailsGreenFillButton}
                  onPress={handleContact}
                >
                  <Ionicons name="call-outline" size={18} color={COLORS.white} />
                  <Text style={styles.detailsGreenFillText}>Contact Us</Text>
                </TouchableOpacity>
              </>
            ) : (
              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.detailsFullOutlineButton}
                onPress={handleContact}
              >
                <Ionicons name="call-outline" size={18} color={COLORS.blue} />
                <Text style={styles.detailsFullOutlineText}>Contact Support</Text>
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>

        <CustomerBottomNavigation navigation={navigation} activeTab={isReservation ? "Payments" : "Bookings"} />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.white,
  },

  safe: {
    flex: 1,
    backgroundColor: COLORS.white,
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight || 0 : 0,
  },

  header: {
    height: isTiny ? 52 : 56,
    paddingHorizontal: H_PADDING,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.white,
  },

  headerIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },

  headerTitle: {
    flex: 1,
    marginHorizontal: 8,
    color: COLORS.darkNavy,
    fontSize: isTiny ? 17 : 18,
    fontWeight: '900',
    textAlign: 'center',
  },

  logo: {
    width: isTiny ? 138 : isSmall ? 150 : 165,
    height: 40,
  },

  profileBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#DCE9FF',
    alignItems: 'center',
    justifyContent: 'center',
  },

  scrollContent: {
    paddingHorizontal: H_PADDING,
    paddingBottom: Platform.OS === 'ios' ? 104 : 88,
  },

  detailsScrollContent: {
    paddingHorizontal: H_PADDING,
    paddingBottom: Platform.OS === 'ios' ? 110 : 94,
  },

  titleBlock: {
    marginTop: 4,
    marginBottom: 10,
  },

  pageTitle: {
    color: COLORS.darkNavy,
    fontSize: isTiny ? 25 : isSmall ? 27 : 29,
    fontWeight: '900',
    lineHeight: isTiny ? 31 : 35,
  },

  pageSubtitle: {
    marginTop: 2,
    color: COLORS.muted,
    fontSize: isTiny ? 12 : 13,
    fontWeight: '700',
  },

  tabsOuter: {
    height: 46,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    flexDirection: 'row',
    marginBottom: 12,
  },

  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  tabInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  tabText: {
    marginLeft: 4,
    color: COLORS.muted,
    fontSize: isTiny ? 10.5 : isSmall ? 11.5 : 12.5,
    fontWeight: '800',
  },

  tabTextActive: {
    color: COLORS.blue,
    fontWeight: '900',
  },

  activeTabLine: {
    position: 'absolute',
    left: 2,
    right: 2,
    bottom: -1,
    height: 3,
    borderRadius: 2,
    backgroundColor: COLORS.blue,
  },

  messageBox: {
    marginBottom: 10,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#BDEBC7',
    backgroundColor: '#F3FFF6',
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },

  messageText: {
    flex: 1,
    marginLeft: 6,
    color: COLORS.text,
    fontSize: 11.5,
    fontWeight: '800',
  },

  messageClose: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },

  bookingCard: {
    borderRadius: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    padding: isTiny ? 9 : 10,
    marginBottom: 12,
    elevation: 2,
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.07,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 9,
  },

  cardTopRow: {
    flexDirection: isTiny ? 'column' : 'row',
    alignItems: isTiny ? 'stretch' : 'flex-start',
  },

  imageWrap: {
    width: CARD_IMAGE_WIDTH,
    height: CARD_IMAGE_HEIGHT,
    borderRadius: 11,
    overflow: 'hidden',
    backgroundColor: '#E8EEF7',
  },

  bookingImage: {
    width: '100%',
    height: '100%',
  },

  typeBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    borderRadius: 7,
    paddingHorizontal: 7,
    paddingVertical: 4,
  },

  typeBadgeText: {
    fontSize: isTiny ? 10.5 : 11,
    fontWeight: '900',
  },

  bookingContent: {
    flex: 1,
    marginLeft: isTiny ? 0 : 10,
    marginTop: isTiny ? 10 : 0,
  },

  bookingTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 4,
  },

  projectName: {
    flex: 1,
    color: COLORS.darkNavy,
    fontSize: isTiny ? 15.5 : isSmall ? 16 : 17,
    fontWeight: '900',
    marginRight: 6,
    lineHeight: 21,
  },

  statusBadge: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 4,
    marginTop: 1,
  },

  statusText: {
    fontSize: isTiny ? 8.5 : 9.2,
    fontWeight: '900',
  },

  infoLine: {
    marginTop: 5,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },

  infoLineText: {
    flex: 1,
    marginLeft: 6,
    color: COLORS.text,
    fontSize: isTiny ? 11.3 : 12.2,
    fontWeight: '700',
    lineHeight: 16,
  },

  dateTimeRow: {
    marginTop: 7,
    flexDirection: 'row',
    alignItems: 'center',
  },

  dateBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 0,
  },

  timeBox: {
    width: isTiny ? 92 : isSmall ? 94 : 102,
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 4,
  },

  dateTimeText: {
    marginLeft: 6,
    color: COLORS.darkNavy,
    fontSize: isTiny ? 11.3 : 12.2,
    fontWeight: '800',
  },

  bookingIdRow: {
    marginTop: 7,
    flexDirection: 'row',
    alignItems: 'center',
  },

  bookingIdLabel: {
    color: COLORS.muted,
    fontSize: isTiny ? 11.2 : 12,
    fontWeight: '700',
  },

  bookingIdValue: {
    flex: 1,
    color: COLORS.blue,
    fontSize: isTiny ? 11.2 : 12,
    fontWeight: '900',
  },

  tokenRow: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
  },

  tokenLabel: {
    marginLeft: 5,
    color: COLORS.muted,
    fontSize: isTiny ? 11.5 : 12.2,
    fontWeight: '700',
  },

  tokenValue: {
    color: COLORS.green,
    fontSize: isTiny ? 12.5 : 13.2,
    fontWeight: '900',
  },

  inlineInfoBox: {
    marginTop: 8,
    borderRadius: 10,
    backgroundColor: COLORS.orangeBg,
    borderWidth: 1,
    borderColor: '#F6D198',
    paddingHorizontal: 9,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
  },

  documentInfoBox: {
    backgroundColor: COLORS.purpleBg,
    borderColor: '#D6BBFB',
  },

  waitInfoBox: {
    backgroundColor: '#FFF7ED',
    borderColor: '#F6B84E',
    borderWidth: 1.5,
  },

  inlineInfoText: {
    flex: 1,
    marginLeft: 6,
    color: COLORS.orange,
    fontSize: 10.7,
    fontWeight: '800',
    lineHeight: 15,
  },

  actionRow: {
    marginTop: 11,
    flexDirection: isTiny ? 'column' : 'row',
    alignItems: 'center',
  },

  outlineBtn: {
    flex: 1,
    width: isTiny ? '100%' : undefined,
    height: 42,
    borderRadius: 10,
    borderWidth: 1.3,
    borderColor: COLORS.blue,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginRight: isTiny ? 0 : 8,
    marginBottom: isTiny ? 8 : 0,
  },

  outlineBtnText: {
    marginLeft: 6,
    color: COLORS.blue,
    fontSize: isTiny ? 12 : 12.5,
    fontWeight: '900',
  },

  fillBtn: {
    flex: 1,
    width: isTiny ? '100%' : undefined,
    height: 42,
    borderRadius: 10,
    backgroundColor: COLORS.blue,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },

  fillBtnText: {
    marginLeft: 6,
    color: COLORS.white,
    fontSize: isTiny ? 12 : 12.5,
    fontWeight: '900',
  },

  greenOutlineBtn: {
    flex: 1,
    width: isTiny ? '100%' : undefined,
    height: 42,
    borderRadius: 10,
    borderWidth: 1.3,
    borderColor: COLORS.green,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginRight: isTiny ? 0 : 8,
    marginBottom: isTiny ? 8 : 0,
  },

  greenOutlineText: {
    marginLeft: 6,
    color: COLORS.green,
    fontSize: isTiny ? 12 : 12.5,
    fontWeight: '900',
  },

  greenFillBtn: {
    flex: 1,
    width: isTiny ? '100%' : undefined,
    height: 42,
    borderRadius: 10,
    backgroundColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },

  greenFillText: {
    marginLeft: 6,
    color: COLORS.white,
    fontSize: isTiny ? 12 : 12.5,
    fontWeight: '900',
  },

  orangeOutlineBtn: {
    flex: 1,
    width: isTiny ? '100%' : undefined,
    height: 42,
    borderRadius: 10,
    borderWidth: 1.3,
    borderColor: COLORS.orange,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginRight: isTiny ? 0 : 8,
    marginBottom: isTiny ? 8 : 0,
  },

  orangeOutlineText: {
    marginLeft: 6,
    color: COLORS.orange,
    fontSize: isTiny ? 12 : 12.5,
    fontWeight: '900',
  },

  helpCard: {
    marginTop: 2,
    marginBottom: 10,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.borderBlue,
    backgroundColor: '#F0F6FF',
    padding: 10,
    flexDirection: isSmall ? 'column' : 'row',
    alignItems: isSmall ? 'stretch' : 'center',
    justifyContent: 'space-between',
  },

  helpLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },

  helpIconBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 9,
  },

  helpTextBox: {
    flex: 1,
  },

  helpTitle: {
    color: COLORS.darkNavy,
    fontSize: isTiny ? 12 : 13,
    fontWeight: '900',
  },

  helpText: {
    marginTop: 2,
    color: COLORS.muted,
    fontSize: isTiny ? 11 : 12,
    fontWeight: '700',
  },

  supportBtn: {
    height: 38,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderBlue,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginTop: isSmall ? 10 : 0,
  },

  supportText: {
    marginLeft: 6,
    color: COLORS.blue,
    fontSize: 12.5,
    fontWeight: '900',
  },

  emptyBox: {
    minHeight: 210,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
    marginBottom: 12,
  },

  emptyIconBox: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: COLORS.softBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },

  emptyTitle: {
    marginTop: 12,
    color: COLORS.darkNavy,
    fontSize: 17,
    fontWeight: '900',
  },

  emptyText: {
    marginTop: 5,
    color: COLORS.muted,
    fontSize: 12.5,
    fontWeight: '700',
    textAlign: 'center',
  },

  emptyButton: {
    marginTop: 14,
    height: 42,
    paddingHorizontal: 18,
    borderRadius: 11,
    backgroundColor: COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },

  emptyButtonText: {
    color: COLORS.white,
    fontSize: 12.5,
    fontWeight: '900',
  },

  emptyDetails: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },

  detailsHeroCard: {
    marginTop: 10,
    height: isTiny ? 170 : 190,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#E8EEF7',
  },

  detailsHeroImage: {
    width: '100%',
    height: '100%',
  },

  detailsHeroOverlay: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },

  detailsStatusBadge: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 5,
    flexDirection: 'row',
    alignItems: 'center',
  },

  detailsStatusText: {
    marginLeft: 4,
    fontSize: 9.5,
    fontWeight: '900',
  },

  detailsTitleCard: {
    marginTop: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    padding: 12,
  },

  detailsProjectTitle: {
    color: COLORS.darkNavy,
    fontSize: isTiny ? 20 : 23,
    fontWeight: '900',
    lineHeight: isTiny ? 25 : 28,
  },

  detailsLocationRow: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },

  detailsLocationText: {
    flex: 1,
    marginLeft: 6,
    color: COLORS.muted,
    fontSize: 13,
    fontWeight: '700',
  },

  detailsBookingIdBox: {
    marginTop: 12,
    borderRadius: 12,
    backgroundColor: COLORS.softBlue,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },

  detailsBookingIdLabel: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '800',
  },

  detailsBookingIdValue: {
    marginTop: 3,
    color: COLORS.blue,
    fontSize: 14,
    fontWeight: '900',
  },

  approvalAlertBox: {
    marginTop: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#BFE8C7',
    backgroundColor: COLORS.lightGreen,
    padding: 11,
    flexDirection: 'row',
    alignItems: 'center',
  },

  approvalAlertText: {
    flex: 1,
    marginLeft: 8,
    color: COLORS.green,
    fontSize: 12.2,
    fontWeight: '900',
    lineHeight: 17,
  },

  verificationAlertBox: {
    marginTop: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#F6D198',
    backgroundColor: COLORS.orangeBg,
    padding: 11,
    flexDirection: 'row',
    alignItems: 'center',
  },

  verificationAlertText: {
    flex: 1,
    marginLeft: 8,
    color: COLORS.orange,
    fontSize: 12.2,
    fontWeight: '900',
    lineHeight: 17,
  },

  documentAlertBox: {
    marginTop: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D6BBFB',
    backgroundColor: COLORS.purpleBg,
    padding: 11,
    flexDirection: 'row',
    alignItems: 'center',
  },

  documentAlertText: {
    flex: 1,
    marginLeft: 8,
    color: COLORS.purple,
    fontSize: 12.2,
    fontWeight: '900',
    lineHeight: 17,
  },

  detailSection: {
    marginTop: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    padding: 12,
  },

  detailSectionTitle: {
    color: COLORS.darkNavy,
    fontSize: 16,
    fontWeight: '900',
    marginBottom: 8,
  },

  detailRow: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2F7',
    paddingVertical: 8,
  },

  detailIconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: COLORS.softBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  detailTextBox: {
    flex: 1,
  },

  detailLabel: {
    color: COLORS.muted,
    fontSize: 11.5,
    fontWeight: '800',
  },

  detailValue: {
    marginTop: 3,
    color: COLORS.darkNavy,
    fontSize: 13.5,
    fontWeight: '900',
    lineHeight: 18,
  },

  paymentNote: {
    marginTop: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderBlue,
    backgroundColor: COLORS.softBlue,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },

  paymentNoteText: {
    flex: 1,
    marginLeft: 7,
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 17,
  },

  documentMiniRow: {
    minHeight: 54,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E4D5FF',
    backgroundColor: '#FBF8FF',
    paddingHorizontal: 9,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },

  documentMiniIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: COLORS.purpleBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 9,
  },

  documentMiniTitle: {
    color: COLORS.darkNavy,
    fontSize: 13,
    fontWeight: '900',
  },

  documentMiniSub: {
    marginTop: 3,
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '700',
  },

  timelineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 46,
  },

  timelineIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#EEF2F7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  timelineIconActive: {
    backgroundColor: COLORS.green,
  },

  timelineIconDanger: {
    backgroundColor: COLORS.danger,
  },

  timelineTextBox: {
    flex: 1,
  },

  timelineTitle: {
    color: COLORS.darkNavy,
    fontSize: 13,
    fontWeight: '900',
  },

  timelineSub: {
    marginTop: 2,
    color: COLORS.muted,
    fontSize: 11.5,
    fontWeight: '700',
    lineHeight: 16,
  },

  timelineLine: {
    width: 2,
    height: 16,
    backgroundColor: COLORS.border,
    marginLeft: 13,
  },

  detailsActionRow: {
    marginTop: 14,
    marginBottom: 8,
    flexDirection: isTiny ? 'column' : 'row',
    alignItems: 'center',
  },

  detailsOutlineButton: {
    flex: 1,
    width: isTiny ? '100%' : undefined,
    height: 48,
    borderRadius: 13,
    borderWidth: 1.3,
    borderColor: COLORS.blue,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginRight: isTiny ? 0 : 9,
    marginBottom: isTiny ? 9 : 0,
  },

  detailsOutlineButtonText: {
    marginLeft: 7,
    color: COLORS.blue,
    fontSize: 13,
    fontWeight: '900',
  },

  detailsFillButton: {
    flex: 1,
    width: isTiny ? '100%' : undefined,
    height: 48,
    borderRadius: 13,
    backgroundColor: COLORS.blue,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },

  detailsFillButtonText: {
    marginLeft: 7,
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '900',
  },

  reserveAnotherCard: {
    marginTop: 4,
    marginBottom: 12,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#BAE6C6',
    backgroundColor: '#F0FFF4',
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },

  reserveAnotherIconBox: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  reserveAnotherTitle: {
    color: COLORS.darkNavy,
    fontSize: 13.5,
    fontWeight: '900',
  },

  reserveAnotherText: {
    marginTop: 3,
    color: COLORS.muted,
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: '700',
  },

  detailsGreenOutlineButton: {
    flex: 1,
    width: isTiny ? '100%' : undefined,
    height: 48,
    borderRadius: 13,
    borderWidth: 1.3,
    borderColor: COLORS.green,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginRight: isTiny ? 0 : 9,
    marginBottom: isTiny ? 9 : 0,
  },

  detailsGreenOutlineText: {
    marginLeft: 7,
    color: COLORS.green,
    fontSize: 13,
    fontWeight: '900',
  },

  detailsGreenFillButton: {
    flex: 1,
    width: isTiny ? '100%' : undefined,
    height: 48,
    borderRadius: 13,
    backgroundColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },

  detailsGreenFillText: {
    marginLeft: 7,
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '900',
  },

  detailsFullOutlineButton: {
    width: '100%',
    height: 48,
    borderRadius: 13,
    borderWidth: 1.3,
    borderColor: COLORS.blue,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },

  detailsFullOutlineText: {
    marginLeft: 7,
    color: COLORS.blue,
    fontSize: 13,
    fontWeight: '900',
  },
});