
import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Image,
  StatusBar,
  Dimensions,
  Platform,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import CustomerBottomNavigation from '../../navigation/CustomerBottomNavigation';
import { isPdfLikeUrl, openPdfInsideApp } from '../../utils/inAppPdf';
import { useApp } from '../../context/AppContext';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const isTinyPhone = SCREEN_WIDTH <= 340;
const isSmallPhone = SCREEN_WIDTH <= 375;

const VIEWER_IMAGE_HEIGHT = Math.max(
  isTinyPhone ? 360 : 410,
  SCREEN_HEIGHT - (isTinyPhone ? 255 : 285)
);

const COLORS = {
  primary: '#062D67',
  teal: '#008D95',
  green: '#149846',
  text: '#0A2A5E',
  muted: '#5D6B86',
  lightMuted: '#8792A8',
  border: '#E7ECF3',
  white: '#FFFFFF',
  bg: '#F7FAFF',
  danger: '#E92014',
  blue: '#0A4D8F',
  softBlue: '#EEF6FF',
  softGreen: '#E9F8ED',
  softTeal: '#EAF9F8',
  orange: '#EF5A24',
  orangeSoft: '#FFF4DE',
  card: '#FFFFFF',
  purple: '#6941C6',
  purpleSoft: '#F4ECFF',
};

const LOGO = require('../../assets/images/homelogo.png');

const fallbackPreview =
  'https://placehold.co/900x560/EFF6FF/082B5F/png?text=Aurov+Realty';

let LOCAL_SAVED_DOCUMENTS_STORE = [];

function clean(value, fallback = '') {
  if (value === undefined || value === null) return fallback;
  return String(value).trim() || fallback;
}

function sameId(left, right) {
  return clean(left, '') !== '' && clean(left, '') === clean(right, '');
}

function formatDate(value, fallback = 'Not available') {
  if (!value) return fallback;

  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) return String(value);

  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getCustomerId(app) {
  return (
    app?.auth?.user?.id ||
    app?.profiles?.customer?.id ||
    app?.profiles?.customer?.phone ||
    app?.auth?.user?.phone ||
    'CUSTOMER-LOCAL'
  );
}

function getProfileImage(app) {
  return (
    app?.auth?.user?.avatar ||
    app?.auth?.user?.profileImage ||
    app?.profiles?.customer?.avatar ||
    app?.profiles?.customer?.profileImage ||
    ''
  );
}

function getStatusText(booking = {}) {
  const status = String(booking.status || '').toUpperCase();
  const paymentStatus = String(booking.paymentStatus || '').toUpperCase();

  if (status === 'CONFIRMED' || status === 'BOOKED' || paymentStatus === '10_PERCENT_VERIFIED') {
    return 'Confirmed';
  }

  if (status === 'ADMIN_APPROVED' || paymentStatus === 'WAITING_10_PERCENT') {
    return 'Approved';
  }

  if (status === 'PAYMENT_UPLOADED' || paymentStatus === 'PENDING_VERIFICATION') {
    return 'Payment Verification';
  }

  if (status === 'REJECTED' || paymentStatus === 'PAYMENT_REJECTED') {
    return 'Rejected';
  }

  return clean(booking.status || booking.stage, 'Requested');
}

function getFileColor(type = '') {
  const value = String(type || '').toUpperCase();

  if (value.includes('PDF')) return '#D71920';
  if (value.includes('JPG') || value.includes('JPEG') || value.includes('PNG')) return '#EF5A24';
  if (value.includes('DOC')) return '#0A63C7';

  return COLORS.teal;
}

function getDocumentUrl(document = {}) {
  return (
    document.url ||
    document.fileUrl ||
    document.documentUrl ||
    document.image ||
    document.previewImage ||
    document.imageUrl ||
    ''
  );
}

function getDocumentPermission(document = {}) {
  if (document.canDownload === true) return 'Download Allowed';

  const rawPermission = clean(
    document.permission ||
      document.accessPermission ||
      document.downloadPermission ||
      document.access ||
      document.permissionStatus ||
      document.requestStatus,
    'View Only'
  );

  const normalized = rawPermission.replace(/[_-]+/g, ' ').toUpperCase();

  if (normalized.includes('REJECT')) return 'Rejected';
  if (
    normalized.includes('DOWNLOAD') &&
    (normalized.includes('ALLOW') || normalized.includes('APPROV'))
  ) {
    return 'Download Allowed';
  }

  return 'View Only';
}

function canDownloadDocument(document = {}) {
  return getDocumentPermission(document) === 'Download Allowed';
}

function isPdfDocument(document = {}) {
  const url = getDocumentUrl(document);
  const type = String(document.type || document.mimeType || document.contentType || document.fileType || '').toLowerCase();
  const name = String(document.fileName || document.name || document.title || '').toLowerCase();
  return isPdfLikeUrl(url) || type.includes('pdf') || name.endsWith('.pdf');
}

function isImageUrl(url = '') {
  const lowerUrl = String(url || '').toLowerCase();

  return (
    lowerUrl.startsWith('file:') ||
    lowerUrl.startsWith('content:') ||
    lowerUrl.startsWith('data:image') ||
    lowerUrl.endsWith('.jpg') ||
    lowerUrl.endsWith('.jpeg') ||
    lowerUrl.endsWith('.png') ||
    lowerUrl.endsWith('.webp')
  );
}

function getDocumentPreviewImage(document = {}) {
  const image =
    document.previewImage ||
    document.image ||
    document.imageUrl ||
    document.documentImage ||
    document.fileImage;

  if (image) return image;

  const url = getDocumentUrl(document);

  if (isImageUrl(url)) return url;

  return fallbackPreview;
}

function makeSavedKey(document = {}, booking = {}) {
  const bookingId = booking.id || booking.bookingId || document.bookingId || 'BOOKING';
  const documentId = document.id || document.title || document.name || getDocumentUrl(document) || 'DOCUMENT';

  return `${bookingId}_${documentId}`;
}

function normalizeDocument(document = {}, booking = {}) {
  const type = clean(document.type || document.fileType, 'FILE').toUpperCase();
  const url = getDocumentUrl(document);
  const permission = getDocumentPermission(document);

  return {
    ...document,
    id:
      document.id ||
      `${booking.id || document.bookingId || 'BOOKING'}-${document.title || document.name || url || Date.now()}`,
    bookingId: document.bookingId || booking.id || booking.bookingId || '',
    title: clean(document.title || document.name, 'Booking Document'),
    name: clean(document.name || document.title, 'Booking Document'),
    subtitle: clean(document.subtitle || document.description, 'Uploaded by admin'),
    description: clean(document.description || document.subtitle, 'Uploaded by admin'),
    type,
    fileType: type,
    size: clean(document.size || document.fileSize, ''),
    fileSize: clean(document.fileSize || document.size, ''),
    color: document.color || getFileColor(type),
    url,
    fileUrl: document.fileUrl || url,
    documentUrl: document.documentUrl || url,
    previewImage: getDocumentPreviewImage(document),
    image: document.image || document.previewImage || getDocumentPreviewImage(document),
    uploadedAt: document.uploadedAt || document.createdAt || '',
    uploadedBy: document.uploadedBy || 'Operations Head',
    permission,
    accessPermission: permission,
    canDownload: permission === 'Download Allowed',
  };
}

function uniqueDocuments(documents = [], booking = {}) {
  const map = new Map();

  documents.filter(Boolean).forEach(document => {
    const normalized = normalizeDocument(document, booking);
    map.set(normalized.id, normalized);
  });

  return Array.from(map.values());
}

function normalizeBooking(app, routeParams = {}) {
  const routeBooking = routeParams.booking || {};
  const bookingId =
    routeParams.bookingId ||
    routeBooking.bookingId ||
    routeBooking.id ||
    routeParams.id ||
    '';

  const contextBooking =
    (app.bookings || []).find(item => item.id === bookingId) ||
    (app.bookings || []).find(item => item.bookingId === bookingId) ||
    null;

  const booking = {
    ...(contextBooking || {}),
    ...routeBooking,
  };

  const finalBookingId = booking.id || booking.bookingId || bookingId || '';

  const venture =
    app.getVentureById?.(booking.ventureId) ||
    booking.venture ||
    booking.project ||
    {};

  const unit =
    app.getUnitById?.(booking.unitId) ||
    booking.unit ||
    booking.unitDetails ||
    {};

  return {
    ...booking,
    id: finalBookingId,
    bookingId: finalBookingId,
    projectName:
      booking.projectName ||
      booking.ventureName ||
      booking.projectTitle ||
      venture.title ||
      venture.name ||
      'Booking Project',
    bookingDate:
      booking.bookingDate ||
      formatDate(booking.createdAt || booking.updatedAt || booking.bookedOn, 'Recently'),
    status: getStatusText(booking),
    customerName:
      booking.customerName ||
      booking.customer?.name ||
      app?.profiles?.customer?.name ||
      'Customer',
    unitNo:
      booking.unitNo ||
      booking.unitNumber ||
      booking.selectedUnitNo ||
      booking.selectedPlotNo ||
      unit.unitNumber ||
      unit.no ||
      '-',
    unitLabel:
      booking.unitLabel ||
      unit.unitLabel ||
      (unit.unitType === 'Flat' ? 'Flat No.' : unit.unitType === 'Villa' ? 'Villa No.' : 'Plot No.'),
    venture,
    unit,
  };
}

function getBookingDocuments(app, booking, routeParams = {}) {
  const bookingId = booking?.id || booking?.bookingId;

  const fromGetter = bookingId ? app.getDocumentsByBooking?.(bookingId) : [];
  const fromContext = bookingId
    ? (app.documents || []).filter(document => document.bookingId === bookingId)
    : [];
  const fromRoute = Array.isArray(routeParams.documents) ? routeParams.documents : [];
  const fromBooking = Array.isArray(booking?.documents) ? booking.documents : [];

  return uniqueDocuments(
    [
      ...(Array.isArray(fromGetter) ? fromGetter : []),
      ...fromContext,
      ...fromRoute,
      ...fromBooking,
    ],
    booking
  );
}

function getSavedKeys(app, booking, customerId) {
  const bookingId = booking?.id || booking?.bookingId;

  const contextKeys = (app.savedDocuments || [])
    .filter(item => sameId(item.customerId, customerId) || customerId === 'CUSTOMER-LOCAL')
    .map(item => {
      const doc = (app.documents || []).find(document => document.id === item.documentId);
      if (!doc) return `${bookingId}_${item.documentId}`;
      return makeSavedKey(doc, booking);
    });

  const localKeys = LOCAL_SAVED_DOCUMENTS_STORE.filter(item => {
    const bookingMatch = !bookingId || item.bookingId === bookingId;
    const customerMatch = !item.customerId || sameId(item.customerId, customerId) || customerId === 'CUSTOMER-LOCAL';
    return bookingMatch && customerMatch;
  }).map(item => item.savedKey);

  return [...new Set([...contextKeys, ...localKeys])];
}

function isDocumentSaved(app, document, booking, customerId) {
  const documentId = document?.documentId || document?.id;
  const savedKey = makeSavedKey(document, booking);

  const existsInContext = (app.savedDocuments || []).some(item => {
    const sameCustomer =
      sameId(item.customerId, customerId) ||
      customerId === 'CUSTOMER-LOCAL';

    return sameId(item.documentId || item.id, documentId) && sameCustomer;
  });

  const existsLocal = LOCAL_SAVED_DOCUMENTS_STORE.some(item => item.savedKey === savedKey);

  return existsInContext || existsLocal;
}

function saveLocalDocument(document, booking, customerId) {
  const normalized = normalizeDocument(document, booking);
  const savedKey = makeSavedKey(normalized, booking);

  const savedItem = {
    ...normalized,
    savedKey,
    bookingId: booking.id || booking.bookingId,
    customerId,
    savedAt: new Date().toISOString(),
    booking: {
      id: booking.id || booking.bookingId,
      bookingId: booking.id || booking.bookingId,
      projectName: booking.projectName,
      bookingDate: booking.bookingDate,
      status: booking.status,
      customerName: booking.customerName,
      unitNo: booking.unitNo,
      unitLabel: booking.unitLabel,
    },
  };

  const exists = LOCAL_SAVED_DOCUMENTS_STORE.some(item => item.savedKey === savedKey);

  if (!exists) {
    LOCAL_SAVED_DOCUMENTS_STORE = [savedItem, ...LOCAL_SAVED_DOCUMENTS_STORE];
  }

  return savedItem;
}

function removeLocalDocument(document, booking) {
  const savedKey = makeSavedKey(document, booking);

  LOCAL_SAVED_DOCUMENTS_STORE = LOCAL_SAVED_DOCUMENTS_STORE.filter(
    item => item.savedKey !== savedKey
  );
}

function getSavedDocumentsForCustomer(app, customerId) {
  const savedFromGetter = app.getSavedDocumentsByCustomer?.(customerId);
  const getterDocuments = Array.isArray(savedFromGetter) ? savedFromGetter : [];

  const savedIds = (app.savedDocuments || [])
    .filter(item => sameId(item.customerId, customerId) || customerId === 'CUSTOMER-LOCAL')
    .map(item => item.documentId);

  const contextDocuments = (app.documents || []).filter(document =>
    savedIds.includes(document.id)
  );

  const finalDocuments = uniqueDocuments([...getterDocuments, ...contextDocuments]);

  const contextSaved = finalDocuments.map(document => {
    const booking =
      (app.bookings || []).find(item => item.id === document.bookingId) ||
      {};

    const normalizedBooking = normalizeBooking(app, {
      bookingId: document.bookingId,
      booking,
    });

    return {
      ...normalizeDocument(document, normalizedBooking),
      savedKey: makeSavedKey(document, normalizedBooking),
      bookingId: document.bookingId || normalizedBooking.id,
      customerId,
      savedAt: document.savedAt || document.uploadedAt || '',
      booking: {
        id: normalizedBooking.id,
        bookingId: normalizedBooking.id,
        projectName: normalizedBooking.projectName,
        bookingDate: normalizedBooking.bookingDate,
        status: normalizedBooking.status,
        customerName: normalizedBooking.customerName,
        unitNo: normalizedBooking.unitNo,
        unitLabel: normalizedBooking.unitLabel,
      },
    };
  });

  const localSaved = LOCAL_SAVED_DOCUMENTS_STORE.filter(item => {
    return sameId(item.customerId, customerId) || customerId === 'CUSTOMER-LOCAL';
  });

  const map = new Map();

  [...contextSaved, ...localSaved].forEach(item => {
    map.set(item.savedKey, item);
  });

  return Array.from(map.values());
}

async function openDownloadLink(document, showMessage) {
  const url = getDocumentUrl(document);

  if (!url) {
    showMessage('Document file is not available');
    return;
  }

  try {
    const canOpen = await Linking.canOpenURL(url);

    if (canOpen || url.startsWith('file:') || url.startsWith('content:')) {
      await Linking.openURL(url);
      showMessage('Document opened');
      return;
    }

    showMessage('Unable to open this document');
  } catch (error) {
    try {
      await Linking.openURL(url);
      showMessage('Document opened');
    } catch (openError) {
      showMessage('Unable to open this document');
    }
  }
}

function safeNavigate(navigation, names = [], params = {}) {
  const routeNames = navigation?.getState?.()?.routeNames || [];
  const target = names.find(name => routeNames.includes(name)) || names[0];

  navigation?.navigate?.(target, params);
}

export default function BookingDocumentsScreen({ navigation, route }) {
  const app = useApp();
  const customerId = getCustomerId(app);

  const [savedDocs, setSavedDocs] = useState([]);
  const [message, setMessage] = useState('');

  const booking = useMemo(
    () => normalizeBooking(app, route?.params || {}),
    [app.bookings, app.ventures, app.allUnits, route?.params]
  );

  const documents = useMemo(
    () => getBookingDocuments(app, booking, route?.params || {}),
    [app.documents, app.savedDocuments, app.bookings, booking, route?.params]
  );

  useFocusEffect(
    useCallback(() => {
      setSavedDocs(getSavedKeys(app, booking, customerId));
    }, [app.savedDocuments, app.documents, booking, customerId])
  );

  const showMessage = text => {
    setMessage(text);
    setTimeout(() => setMessage(''), 1800);
  };

  const goBack = () => {
    if (navigation?.canGoBack?.()) {
      navigation.goBack();
      return;
    }

    safeNavigate(navigation, ['MyBookings', 'MyBookingsScreen', 'CustomerHome']);
  };

  const openDocumentView = document => {
    const normalizedDocument = normalizeDocument(document, booking);
    const documentUrl = getDocumentUrl(normalizedDocument);

    if (documentUrl && isPdfDocument(normalizedDocument)) {
      openPdfInsideApp(navigation, {
        uri: documentUrl,
        title: normalizedDocument?.title || normalizedDocument?.fileName || 'Booking Document',
        fileName: normalizedDocument?.fileName || normalizedDocument?.title || 'booking-document.pdf',
        allowDownload: canDownloadDocument(normalizedDocument),
        sourceLabel: 'Booking Document',
      });
      return;
    }

    safeNavigate(
      navigation,
      ['BookingDocumentViewScreen', 'BookingDocumentView'],
      {
        document: normalizedDocument,
        booking,
        bookingId: booking.id,
        saved: isDocumentSaved(app, normalizedDocument, booking, customerId),
      }
    );
  };

  const downloadDocument = async document => {
    if (!canDownloadDocument(document)) {
      showMessage(
        getDocumentPermission(document) === 'Rejected'
          ? 'Download request was rejected. You can still view this document.'
          : 'Download is not allowed yet. You can still view this document.'
      );
      return;
    }
    await openDownloadLink(document, showMessage);
  };

  const toggleSave = async document => {
    const normalizedDocument = normalizeDocument(document, booking);
    const alreadySaved = isDocumentSaved(app, normalizedDocument, booking, customerId);
    const documentId = normalizedDocument.documentId || normalizedDocument.id;

    try {
      if (alreadySaved) {
        await app.unsaveDocument?.(documentId, customerId);
        removeLocalDocument(normalizedDocument, booking);
        showMessage('Removed from saved documents');
      } else {
        await app.saveDocument?.(normalizedDocument, customerId);
        saveLocalDocument(normalizedDocument, booking, customerId);
        showMessage('Document saved');
      }
      setSavedDocs(getSavedKeys(app, booking, customerId));
    } catch (error) {
      showMessage(error?.message || 'Unable to update saved documents.');
    }
  };

  const openSavedDocuments = () => {
    safeNavigate(
      navigation,
      ['SaveDocumentsScreen', 'SavedDocumentsScreen', 'SavedDocuments'],
      {
        bookingId: booking.id,
      }
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

      <View style={styles.screen}>
        <View pointerEvents="none" style={styles.topWatermark} />

        <View style={styles.header}>
          <TouchableOpacity activeOpacity={0.75} onPress={goBack} style={styles.backButton}>
            <Ionicons name="arrow-back" size={isTinyPhone ? 23 : 26} color={COLORS.teal} />
          </TouchableOpacity>

          <Image source={LOGO} style={styles.logo} resizeMode="contain" />

          <View style={styles.headerAvatar}>
            {getProfileImage(app) ? (
              <Image source={{ uri: getProfileImage(app) || 'https://placehold.co/160x160/EAF8F7/082B5F/png?text=AR'  }} style={styles.headerAvatarImage} />
            ) : (
              <Ionicons name="person" size={22} color={COLORS.teal} />
            )}
          </View>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <Text style={styles.pageTitle}>Booking Documents</Text>
          <Text style={styles.pageSubtitle}>
            View, save and download documents uploaded by admin for this booking.
          </Text>

          <View style={styles.bookingCard}>
            <View style={styles.cardHeader}>
              <View style={styles.headerIconBox}>
                <Ionicons name="calendar" size={isTinyPhone ? 20 : 23} color={COLORS.blue} />
              </View>

              <View style={styles.cardHeaderTextBox}>
                <Text style={styles.cardHeaderTitle}>Booking Details</Text>
                <Text style={styles.cardHeaderSubTitle} numberOfLines={1}>
                  {booking.projectName}
                </Text>
              </View>
            </View>

            <DetailRow icon="ticket-outline" label="Booking ID" value={booking.id || '-'} />
            <DetailRow icon="business-outline" label="Project Name" value={booking.projectName} />
            <DetailRow icon="grid-outline" label={booking.unitLabel || 'Unit'} value={booking.unitNo || '-'} />
            <DetailRow icon="calendar-outline" label="Booking Date" value={booking.bookingDate} />

            <View style={[styles.detailRow, styles.noBorder]}>
              <View style={styles.detailLeft}>
                <Ionicons
                  name="checkmark-circle-outline"
                  size={isTinyPhone ? 20 : 22}
                  color={COLORS.text}
                />
                <Text style={styles.detailLabel}>Status</Text>
              </View>

              <View style={styles.statusBadge}>
                <Text style={styles.statusText}>{booking.status}</Text>
              </View>
            </View>
          </View>

          <View style={styles.sectionHeadingRow}>
            <View>
              <Text style={styles.sectionTitle}>Documents</Text>
              <Text style={styles.sectionSubtitle}>{documents.length} files uploaded</Text>
            </View>

            <TouchableOpacity activeOpacity={0.8} style={styles.savedShortcut} onPress={openSavedDocuments}>
              <Ionicons name="bookmark" size={15} color={COLORS.teal} />
              <Text style={styles.savedShortcutText}>Saved</Text>
            </TouchableOpacity>
          </View>

          {documents.length ? (
            documents.map(document => {
              const savedKey = makeSavedKey(document, booking);

              return (
                <DocumentCard
                  key={document.id}
                  document={document}
                  saved={savedDocs.includes(savedKey)}
                  onView={() => openDocumentView(document)}
                  onDownload={() => downloadDocument(document)}
                  downloadAllowed={canDownloadDocument(document)}
                  onSave={() => toggleSave(document)}
                />
              );
            })
          ) : (
            <EmptyDocuments
              title="No documents uploaded yet"
              text="Operations Head uploaded booking documents will appear here automatically."
            />
          )}

          <View style={styles.infoBox}>
            <View style={styles.infoIconCircle}>
              <Ionicons name="information-circle-outline" size={24} color={COLORS.blue} />
            </View>

            <Text style={styles.infoText}>
              If any document is missing or unclear, please contact the support team.
            </Text>
          </View>

          <View style={styles.secureBox}>
            <View style={styles.secureIconCircle}>
              <Ionicons name="shield-checkmark" size={28} color={COLORS.green} />
            </View>

            <View style={styles.secureTextBox}>
              <Text style={styles.secureTitle}>Secure & Verified</Text>
              <Text style={styles.secureSubtitle}>
                These booking documents are uploaded by admin and linked with your booking.
              </Text>
            </View>
          </View>
        </ScrollView>

        <CustomerBottomNavigation navigation={navigation} activeTab="Payments" />

        {message ? (
          <View style={styles.toast}>
            <Text style={styles.toastText}>{message}</Text>
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

export function BookingDocumentViewScreen({ navigation, route }) {
  const app = useApp();
  const customerId = getCustomerId(app);

  const rawBooking = route?.params?.booking || {};
  const booking = useMemo(
    () => normalizeBooking(app, { booking: rawBooking, bookingId: route?.params?.bookingId }),
    [app.bookings, app.ventures, app.allUnits, rawBooking, route?.params?.bookingId]
  );

  const document = useMemo(
    () => normalizeDocument(route?.params?.document || {}, booking),
    [route?.params?.document, booking]
  );

  const [saved, setSaved] = useState(Boolean(route?.params?.saved));
  const [message, setMessage] = useState('');

  useFocusEffect(
    useCallback(() => {
      setSaved(isDocumentSaved(app, document, booking, customerId));
    }, [app.savedDocuments, document, booking, customerId])
  );

  const previewImage = getDocumentPreviewImage(document);
  const downloadAllowed = canDownloadDocument(document);
  const documentPermission = getDocumentPermission(document);

  const showMessage = text => {
    setMessage(text);
    setTimeout(() => setMessage(''), 1800);
  };

  const goBack = () => {
    if (navigation?.canGoBack?.()) {
      navigation.goBack();
      return;
    }

    safeNavigate(navigation, ['BookingDocumentsScreen'], { booking, bookingId: booking.id });
  };

  const toggleSave = async () => {
    const alreadySaved = isDocumentSaved(app, document, booking, customerId);
    const documentId = document.documentId || document.id;

    try {
      if (alreadySaved) {
        await app.unsaveDocument?.(documentId, customerId);
        removeLocalDocument(document, booking);
        setSaved(false);
        showMessage('Removed from saved documents');
      } else {
        await app.saveDocument?.(document, customerId);
        saveLocalDocument(document, booking, customerId);
        setSaved(true);
        showMessage('Document saved');
      }
    } catch (error) {
      showMessage(error?.message || 'Unable to update saved documents.');
    }
  };

  const downloadDocument = async () => {
    if (!canDownloadDocument(document)) {
      showMessage(
        getDocumentPermission(document) === 'Rejected'
          ? 'Download request was rejected. You can still view this document.'
          : 'Download is not allowed yet. You can still view this document.'
      );
      return;
    }
    await openDownloadLink(document, showMessage);
  };

  if (!document?.id && !document?.title) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.screen}>
          <View style={styles.header}>
            <TouchableOpacity activeOpacity={0.75} onPress={goBack} style={styles.backButton}>
              <Ionicons name="arrow-back" size={26} color={COLORS.teal} />
            </TouchableOpacity>

            <Image source={LOGO} style={styles.logo} resizeMode="contain" />

            <View style={styles.headerSaveButton}>
              <Ionicons name="document-outline" size={22} color={COLORS.primary} />
            </View>
          </View>

          <EmptyDocuments
            title="Document not found"
            text="Please open this document again from booking documents."
          />

          <CustomerBottomNavigation navigation={navigation} activeTab="Payments" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

      <View style={styles.screen}>
        <View pointerEvents="none" style={styles.topWatermark} />

        <View style={styles.header}>
          <TouchableOpacity activeOpacity={0.75} onPress={goBack} style={styles.backButton}>
            <Ionicons name="arrow-back" size={isTinyPhone ? 23 : 26} color={COLORS.teal} />
          </TouchableOpacity>

          <Image source={LOGO} style={styles.logo} resizeMode="contain" />

          <TouchableOpacity activeOpacity={0.78} style={styles.headerSaveButton} onPress={toggleSave}>
            <Ionicons
              name={saved ? 'bookmark' : 'bookmark-outline'}
              size={22}
              color={saved ? COLORS.green : COLORS.primary}
            />
          </TouchableOpacity>
        </View>

        <View style={styles.viewerContent}>
          <View style={styles.viewerInfoRow}>
            <View style={[styles.viewerFileIcon, { backgroundColor: document.color || COLORS.blue }]}>
              <Ionicons name="document-text-outline" size={22} color={COLORS.white} />
            </View>

            <View style={styles.viewerDocInfo}>
              <Text style={styles.viewerDocTitle} numberOfLines={1}>
                {document.title}
              </Text>

              <Text style={styles.viewerDocMeta} numberOfLines={1}>
                {document.type || 'FILE'} {document.size ? `• ${document.size}` : ''}
              </Text>
            </View>

            <View style={styles.viewerStatusBadge}>
              <Text style={styles.viewerStatusText}>{booking.status}</Text>
            </View>
          </View>

          <View style={styles.fullImageViewerBox}>
            <Image source={{ uri: previewImage || 'https://placehold.co/900x560/EFF6FF/082B5F/png?text=Aurov+Realty'  }} style={styles.fullDocumentImage} resizeMode="contain" />

            <View style={styles.previewOverlay}>
              <View style={styles.previewOverlayBadge}>
                <Ionicons name="eye-outline" size={16} color={COLORS.white} />
                <Text style={styles.previewOverlayText}>Full Preview</Text>
              </View>
            </View>
          </View>

          <View style={styles.viewerBottomCard}>
            <View style={styles.viewerBottomRow}>
              <Ionicons name="ticket-outline" size={17} color={COLORS.teal} />
              <Text style={styles.viewerBottomText} numberOfLines={1}>
                {booking.id || '-'} • {booking.projectName}
              </Text>
            </View>

            <Text style={styles.viewerHelpText}>
              {downloadAllowed
                ? 'Document preview is shown inside this screen. Download access is approved.'
                : documentPermission === 'Rejected'
                  ? 'Your download request was rejected. You can continue viewing the document here.'
                  : 'This document is available for viewing. Download access is not approved yet.'}
            </Text>

            <TouchableOpacity
              activeOpacity={downloadAllowed ? 0.85 : 1}
              style={[styles.openOriginalButton, !downloadAllowed && { opacity: 0.55 }]}
              onPress={downloadDocument}
            >
              <Ionicons
                name={downloadAllowed ? 'download-outline' : 'lock-closed-outline'}
                size={18}
                color={COLORS.white}
              />
              <Text style={styles.openOriginalButtonText}>
                {downloadAllowed ? 'Open / Download Original' : 'View Only'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <CustomerBottomNavigation navigation={navigation} activeTab="Payments" />

        {message ? (
          <View style={styles.toast}>
            <Text style={styles.toastText}>{message}</Text>
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

export function SaveDocumentsScreen({ navigation }) {
  const app = useApp();
  const customerId = getCustomerId(app);

  const [savedDocuments, setSavedDocuments] = useState([]);
  const [message, setMessage] = useState('');

  useFocusEffect(
    useCallback(() => {
      setSavedDocuments(getSavedDocumentsForCustomer(app, customerId));
    }, [app.savedDocuments, app.documents, app.bookings, customerId])
  );

  const showMessage = text => {
    setMessage(text);
    setTimeout(() => setMessage(''), 1800);
  };

  const goBack = () => {
    if (navigation?.canGoBack?.()) {
      navigation.goBack();
      return;
    }

    safeNavigate(navigation, ['MyBookings', 'MyBookingsScreen', 'CustomerHome']);
  };

  const openDocumentView = item => {
    const documentUrl = getDocumentUrl(item);

    if (documentUrl && isPdfDocument(item)) {
      openPdfInsideApp(navigation, {
        uri: documentUrl,
        title: item?.title || item?.fileName || 'Saved Document',
        fileName: item?.fileName || item?.title || 'saved-document.pdf',
        allowDownload: canDownloadDocument(item),
        sourceLabel: 'Saved Document',
      });
      return;
    }

    safeNavigate(
      navigation,
      ['BookingDocumentViewScreen', 'BookingDocumentView'],
      {
        document: item,
        booking: item.booking,
        bookingId: item.bookingId,
        saved: true,
      }
    );
  };

  const downloadDocument = async item => {
    if (!canDownloadDocument(item)) {
      showMessage(
        getDocumentPermission(item) === 'Rejected'
          ? 'Download request was rejected. You can still view this document.'
          : 'Download is not allowed yet. You can still view this document.'
      );
      return;
    }
    await openDownloadLink(item, showMessage);
  };

  const removeSavedDocument = async item => {
    try {
      await app.unsaveDocument?.(item.documentId || item.id, customerId);
      LOCAL_SAVED_DOCUMENTS_STORE = LOCAL_SAVED_DOCUMENTS_STORE.filter(
        document => document.savedKey !== item.savedKey
      );
      setSavedDocuments(getSavedDocumentsForCustomer(app, customerId));
      showMessage('Removed from saved documents');
    } catch (error) {
      showMessage(error?.message || 'Unable to remove saved document.');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

      <View style={styles.screen}>
        <View pointerEvents="none" style={styles.topWatermark} />

        <View style={styles.header}>
          <TouchableOpacity activeOpacity={0.75} onPress={goBack} style={styles.backButton}>
            <Ionicons name="arrow-back" size={isTinyPhone ? 23 : 26} color={COLORS.teal} />
          </TouchableOpacity>

          <Image source={LOGO} style={styles.logo} resizeMode="contain" />

          <View style={styles.headerAvatar}>
            {getProfileImage(app) ? (
              <Image source={{ uri: getProfileImage(app) || 'https://placehold.co/160x160/EAF8F7/082B5F/png?text=AR'  }} style={styles.headerAvatarImage} />
            ) : (
              <Ionicons name="person" size={22} color={COLORS.teal} />
            )}
          </View>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <View style={styles.savedTopRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.pageTitle}>Saved Documents</Text>
              <Text style={styles.pageSubtitle}>
                Your saved booking documents will appear here.
              </Text>
            </View>

            <View style={styles.countBadge}>
              <Text style={styles.countBadgeText}>{savedDocuments.length}</Text>
            </View>
          </View>

          {savedDocuments.length === 0 ? (
            <View style={styles.emptyBox}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="bookmark-outline" size={38} color={COLORS.teal} />
              </View>

              <Text style={styles.emptyTitle}>No saved documents</Text>
              <Text style={styles.emptySubtitle}>
                Open booking documents and tap Save. Saved files will show here automatically.
              </Text>

              <TouchableOpacity
                activeOpacity={0.82}
                style={styles.goDocumentsButton}
                onPress={() => safeNavigate(navigation, ['MyBookings', 'MyBookingsScreen'])}
              >
                <Ionicons name="calendar-outline" size={18} color={COLORS.white} />
                <Text style={styles.goDocumentsButtonText}>Go to My Bookings</Text>
              </TouchableOpacity>
            </View>
          ) : (
            savedDocuments.map(item => (
              <SavedDocumentCard
                key={item.savedKey}
                document={item}
                onView={() => openDocumentView(item)}
                onDownload={() => downloadDocument(item)}
                downloadAllowed={canDownloadDocument(item)}
                onRemove={() => removeSavedDocument(item)}
              />
            ))
          )}
        </ScrollView>

        <CustomerBottomNavigation navigation={navigation} activeTab="Payments" />

        {message ? (
          <View style={styles.toast}>
            <Text style={styles.toastText}>{message}</Text>
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

export const SavedDocumentsScreen = SaveDocumentsScreen;

function DetailRow({ icon, label, value }) {
  return (
    <View style={styles.detailRow}>
      <View style={styles.detailLeft}>
        <Ionicons name={icon} size={isTinyPhone ? 20 : 22} color={COLORS.text} />
        <Text style={styles.detailLabel}>{label}</Text>
      </View>

      <Text style={styles.detailValue} numberOfLines={1}>
        {value || '-'}
      </Text>
    </View>
  );
}

function EmptyDocuments({ title, text }) {
  return (
    <View style={styles.emptyBox}>
      <View style={styles.emptyIconCircle}>
        <Ionicons name="document-outline" size={38} color={COLORS.teal} />
      </View>

      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptySubtitle}>{text}</Text>
    </View>
  );
}

function DocumentCard({ document, saved, onView, onDownload, downloadAllowed, onSave }) {
  const fileColor = document.color || COLORS.blue;
  const previewImage = getDocumentPreviewImage(document);

  return (
    <View style={styles.documentCard}>
      <View style={styles.documentTopRow}>
        <Image source={{ uri: previewImage || 'https://placehold.co/900x560/EFF6FF/082B5F/png?text=Aurov+Realty'  }} style={styles.documentThumb} resizeMode="cover" />

        <View style={styles.documentInfo}>
          <View style={styles.documentTitleRow}>
            <Text style={styles.documentTitle} numberOfLines={1}>
              {document.title || 'Booking Document'}
            </Text>

            <View style={[styles.typeSmallBadge, { backgroundColor: fileColor }]}>
              <Text style={styles.typeSmallBadgeText}>{document.type || 'FILE'}</Text>
            </View>
          </View>

          <Text style={styles.documentSubtitle} numberOfLines={1}>
            {document.subtitle || 'Uploaded booking document'}
          </Text>

          <View style={styles.documentMetaRow}>
            <Ionicons name="document-text-outline" size={14} color={COLORS.lightMuted} />
            <Text style={styles.documentMeta} numberOfLines={1}>
              {document.type || 'FILE'} {document.size ? `• ${document.size}` : ''} • {document.uploadedBy || 'Operations Head'}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.documentActions}>
        <ActionButton icon="eye" label="View" color={COLORS.blue} bg="#EEF5FF" onPress={onView} />

        <ActionButton
          icon={downloadAllowed ? 'download-outline' : 'lock-closed-outline'}
          label={downloadAllowed ? 'Download' : 'View Only'}
          color={downloadAllowed ? COLORS.teal : COLORS.muted}
          bg={downloadAllowed ? '#EAF9F8' : '#F4F6FB'}
          onPress={onDownload}
        />

        <ActionButton
          icon={saved ? 'bookmark' : 'bookmark-outline'}
          label={saved ? 'Saved' : 'Save'}
          color={saved ? COLORS.green : COLORS.text}
          bg={saved ? '#E9F8ED' : '#F4F6FB'}
          onPress={onSave}
        />
      </View>
    </View>
  );
}

function SavedDocumentCard({ document, onView, onDownload, downloadAllowed, onRemove }) {
  const fileColor = document.color || COLORS.blue;
  const previewImage = getDocumentPreviewImage(document);

  return (
    <View style={styles.documentCard}>
      <View style={styles.documentTopRow}>
        <Image source={{ uri: previewImage || 'https://placehold.co/900x560/EFF6FF/082B5F/png?text=Aurov+Realty'  }} style={styles.documentThumb} resizeMode="cover" />

        <View style={styles.documentInfo}>
          <View style={styles.documentTitleRow}>
            <Text style={styles.documentTitle} numberOfLines={1}>
              {document.title || 'Saved Document'}
            </Text>

            <View style={[styles.typeSmallBadge, { backgroundColor: fileColor }]}>
              <Text style={styles.typeSmallBadgeText}>{document.type || 'FILE'}</Text>
            </View>
          </View>

          <Text style={styles.documentSubtitle} numberOfLines={1}>
            {document.booking?.projectName || 'Booking Project'}
          </Text>

          <View style={styles.documentMetaRow}>
            <Ionicons name="ticket-outline" size={14} color={COLORS.lightMuted} />
            <Text style={styles.documentMeta} numberOfLines={1}>
              {document.booking?.id || document.bookingId || 'Booking ID'} {document.size ? `• ${document.size}` : ''}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.documentActions}>
        <ActionButton icon="eye" label="View" color={COLORS.blue} bg="#EEF5FF" onPress={onView} />

        <ActionButton
          icon={downloadAllowed ? 'download-outline' : 'lock-closed-outline'}
          label={downloadAllowed ? 'Download' : 'View Only'}
          color={downloadAllowed ? COLORS.teal : COLORS.muted}
          bg={downloadAllowed ? '#EAF9F8' : '#F4F6FB'}
          onPress={onDownload}
        />

        <ActionButton
          icon="trash-outline"
          label="Remove"
          color={COLORS.danger}
          bg="#FFF1F1"
          onPress={onRemove}
        />
      </View>
    </View>
  );
}

function ActionButton({ icon, label, color, bg, onPress }) {
  return (
    <TouchableOpacity activeOpacity={0.78} style={styles.actionButton} onPress={onPress}>
      <View style={[styles.actionIconCircle, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={isTinyPhone ? 17 : 19} color={color} />
      </View>

      <Text style={[styles.actionLabel, { color }]} numberOfLines={1}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.white,
  },

  screen: {
    flex: 1,
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
    backgroundColor: COLORS.bg,
    overflow: 'hidden',
  },

  topWatermark: {
    position: 'absolute',
    top: 0,
    right: -38,
    width: isTinyPhone ? 155 : 210,
    height: isTinyPhone ? 105 : 142,
    backgroundColor: '#E4F9FC',
    borderBottomLeftRadius: 180,
    opacity: 0.9,
  },

  header: {
    height: isTinyPhone ? 68 : 78,
    paddingTop: Platform.OS === 'android' ? 6 : 0,
    paddingHorizontal: isTinyPhone ? 12 : isSmallPhone ? 15 : 18,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F3F8',
  },

  backButton: {
    width: isTinyPhone ? 34 : 38,
    height: isTinyPhone ? 34 : 38,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: isTinyPhone ? 4 : 7,
    backgroundColor: '#F3FAFB',
  },

  logo: {
    flex: 1,
    height: isTinyPhone ? 40 : 50,
    maxWidth: isTinyPhone ? 185 : 245,
  },

  headerAvatar: {
    width: isTinyPhone ? 38 : 44,
    height: isTinyPhone ? 38 : 44,
    borderRadius: isTinyPhone ? 19 : 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.softTeal,
    marginLeft: 8,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },

  headerAvatarImage: {
    width: '100%',
    height: '100%',
  },

  headerSaveButton: {
    width: isTinyPhone ? 38 : 44,
    height: isTinyPhone ? 38 : 44,
    borderRadius: isTinyPhone ? 19 : 22,
    backgroundColor: '#F4F8FF',
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },

  scrollContent: {
    paddingHorizontal: isTinyPhone ? 12 : isSmallPhone ? 14 : 18,
    paddingTop: isTinyPhone ? 14 : 18,
    paddingBottom: 110,
  },

  pageTitle: {
    fontSize: isTinyPhone ? 22 : isSmallPhone ? 25 : 28,
    color: COLORS.primary,
    fontWeight: '900',
  },

  pageSubtitle: {
    fontSize: isTinyPhone ? 12.5 : 14,
    lineHeight: isTinyPhone ? 18 : 21,
    color: COLORS.muted,
    fontWeight: '600',
    marginTop: 7,
    marginBottom: isTinyPhone ? 14 : 18,
  },

  bookingCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card,
    paddingHorizontal: isTinyPhone ? 11 : 14,
    paddingVertical: isTinyPhone ? 11 : 14,
    shadowColor: '#000',
    shadowOpacity: 0.07,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },

  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: isTinyPhone ? 10 : 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },

  headerIconBox: {
    width: isTinyPhone ? 38 : 44,
    height: isTinyPhone ? 38 : 44,
    borderRadius: isTinyPhone ? 19 : 22,
    backgroundColor: COLORS.softBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: isTinyPhone ? 9 : 11,
  },

  cardHeaderTextBox: {
    flex: 1,
    minWidth: 0,
  },

  cardHeaderTitle: {
    fontSize: isTinyPhone ? 16 : isSmallPhone ? 18 : 20,
    color: COLORS.primary,
    fontWeight: '900',
  },

  cardHeaderSubTitle: {
    fontSize: isTinyPhone ? 11.5 : 13,
    color: COLORS.muted,
    fontWeight: '600',
    marginTop: 3,
  },

  detailRow: {
    minHeight: isTinyPhone ? 46 : 52,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  noBorder: {
    borderBottomWidth: 0,
  },

  detailLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
  },

  detailLabel: {
    marginLeft: isTinyPhone ? 9 : 11,
    fontSize: isTinyPhone ? 12.5 : 14,
    color: COLORS.primary,
    fontWeight: '800',
  },

  detailValue: {
    maxWidth: '52%',
    fontSize: isTinyPhone ? 11.5 : 13,
    color: COLORS.text,
    fontWeight: '700',
    textAlign: 'right',
  },

  statusBadge: {
    backgroundColor: COLORS.softGreen,
    borderRadius: 9,
    paddingHorizontal: isTinyPhone ? 9 : 12,
    paddingVertical: isTinyPhone ? 5 : 7,
  },

  statusText: {
    color: COLORS.green,
    fontSize: isTinyPhone ? 11.5 : 13,
    fontWeight: '900',
  },

  sectionHeadingRow: {
    marginTop: isTinyPhone ? 21 : 25,
    marginBottom: isTinyPhone ? 10 : 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  sectionTitle: {
    fontSize: isTinyPhone ? 19 : isSmallPhone ? 21 : 23,
    color: COLORS.primary,
    fontWeight: '900',
  },

  sectionSubtitle: {
    fontSize: isTinyPhone ? 11.5 : 13,
    color: COLORS.muted,
    fontWeight: '700',
    marginTop: 3,
  },

  countBadge: {
    minWidth: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.softTeal,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    marginLeft: 10,
  },

  countBadgeText: {
    color: COLORS.teal,
    fontSize: 15,
    fontWeight: '900',
  },

  savedShortcut: {
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.softTeal,
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
  },

  savedShortcutText: {
    color: COLORS.teal,
    fontSize: 12.5,
    fontWeight: '900',
    marginLeft: 5,
  },

  documentCard: {
    borderRadius: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card,
    padding: isTinyPhone ? 10 : 12,
    marginBottom: isTinyPhone ? 10 : 12,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },

  documentTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  documentThumb: {
    width: isTinyPhone ? 54 : 62,
    height: isTinyPhone ? 54 : 62,
    borderRadius: 14,
    backgroundColor: '#EEF2F7',
    marginRight: isTinyPhone ? 10 : 12,
  },

  documentInfo: {
    flex: 1,
    minWidth: 0,
  },

  documentTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  documentTitle: {
    flex: 1,
    fontSize: isTinyPhone ? 14 : isSmallPhone ? 15.5 : 16.5,
    color: COLORS.primary,
    fontWeight: '900',
    marginRight: 8,
  },

  typeSmallBadge: {
    borderRadius: 7,
    paddingHorizontal: 7,
    paddingVertical: 4,
  },

  typeSmallBadgeText: {
    color: COLORS.white,
    fontSize: isTinyPhone ? 9 : 10,
    fontWeight: '900',
  },

  documentSubtitle: {
    fontSize: isTinyPhone ? 11.5 : 12.8,
    color: COLORS.muted,
    fontWeight: '600',
    marginTop: 5,
  },

  documentMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },

  documentMeta: {
    fontSize: isTinyPhone ? 11 : 12.5,
    color: COLORS.lightMuted,
    fontWeight: '700',
    marginLeft: 5,
    flex: 1,
  },

  documentActions: {
    marginTop: isTinyPhone ? 10 : 12,
    paddingTop: isTinyPhone ? 9 : 11,
    borderTopWidth: 1,
    borderTopColor: '#EEF1F6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  actionButton: {
    flex: 1,
    height: isTinyPhone ? 42 : 46,
    borderRadius: 12,
    backgroundColor: '#FAFBFD',
    borderWidth: 1,
    borderColor: '#EEF1F6',
    marginHorizontal: 3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  actionIconCircle: {
    width: isTinyPhone ? 27 : 30,
    height: isTinyPhone ? 27 : 30,
    borderRadius: isTinyPhone ? 14 : 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 5,
  },

  actionLabel: {
    fontSize: isTinyPhone ? 10.2 : 11.5,
    fontWeight: '900',
  },

  infoBox: {
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#CFE1FF',
    backgroundColor: '#F3F8FF',
    padding: isTinyPhone ? 11 : 13,
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: isTinyPhone ? 8 : 12,
  },

  infoIconCircle: {
    width: isTinyPhone ? 36 : 42,
    height: isTinyPhone ? 36 : 42,
    borderRadius: isTinyPhone ? 18 : 21,
    backgroundColor: '#E3EFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },

  infoText: {
    flex: 1,
    fontSize: isTinyPhone ? 12.3 : 13.5,
    lineHeight: isTinyPhone ? 18 : 20,
    color: COLORS.text,
    fontWeight: '600',
  },

  secureBox: {
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#A4E3BA',
    backgroundColor: '#F4FFF8',
    padding: isTinyPhone ? 12 : 14,
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
  },

  secureIconCircle: {
    width: isTinyPhone ? 42 : 48,
    height: isTinyPhone ? 42 : 48,
    borderRadius: isTinyPhone ? 21 : 24,
    backgroundColor: '#E9F8ED',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },

  secureTextBox: {
    flex: 1,
    minWidth: 0,
  },

  secureTitle: {
    fontSize: isTinyPhone ? 14 : 16,
    color: COLORS.green,
    fontWeight: '900',
    marginBottom: 4,
  },

  secureSubtitle: {
    fontSize: isTinyPhone ? 11.8 : 13,
    lineHeight: isTinyPhone ? 17 : 19,
    color: COLORS.text,
    fontWeight: '600',
  },

  viewerContent: {
    flex: 1,
    paddingHorizontal: isTinyPhone ? 10 : isSmallPhone ? 12 : 14,
    paddingTop: isTinyPhone ? 10 : 12,
    paddingBottom: 94,
  },

  viewerInfoRow: {
    minHeight: isTinyPhone ? 58 : 64,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    paddingHorizontal: isTinyPhone ? 10 : 12,
    paddingVertical: isTinyPhone ? 8 : 10,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: isTinyPhone ? 9 : 11,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },

  viewerFileIcon: {
    width: isTinyPhone ? 40 : 44,
    height: isTinyPhone ? 40 : 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  viewerDocInfo: {
    flex: 1,
    minWidth: 0,
  },

  viewerDocTitle: {
    color: COLORS.primary,
    fontSize: isTinyPhone ? 14 : 15.5,
    fontWeight: '900',
  },

  viewerDocMeta: {
    color: COLORS.muted,
    fontSize: isTinyPhone ? 11.2 : 12.5,
    fontWeight: '700',
    marginTop: 4,
  },

  viewerStatusBadge: {
    backgroundColor: COLORS.softGreen,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 9,
    marginLeft: 6,
  },

  viewerStatusText: {
    color: COLORS.green,
    fontSize: isTinyPhone ? 10 : 11.2,
    fontWeight: '900',
  },

  fullImageViewerBox: {
    flex: 1,
    width: '100%',
    minHeight: VIEWER_IMAGE_HEIGHT,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: '#000',
    shadowOpacity: 0.07,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },

  fullDocumentImage: {
    width: '100%',
    height: '100%',
    backgroundColor: COLORS.white,
  },

  previewOverlay: {
    position: 'absolute',
    left: 10,
    top: 10,
  },

  previewOverlayBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(6,45,103,0.82)',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },

  previewOverlayText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '900',
    marginLeft: 5,
  },

  viewerBottomCard: {
    marginTop: isTinyPhone ? 9 : 11,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#CDEEEB',
    backgroundColor: '#F2FFFE',
    padding: isTinyPhone ? 10 : 12,
  },

  viewerBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  viewerBottomText: {
    flex: 1,
    marginLeft: 7,
    color: COLORS.primary,
    fontSize: isTinyPhone ? 11.8 : 13,
    fontWeight: '900',
  },

  viewerHelpText: {
    marginTop: 6,
    color: COLORS.muted,
    fontSize: isTinyPhone ? 11.3 : 12.5,
    lineHeight: isTinyPhone ? 16 : 18,
    fontWeight: '600',
  },

  openOriginalButton: {
    marginTop: 12,
    height: 44,
    borderRadius: 13,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },

  openOriginalButtonText: {
    marginLeft: 7,
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '900',
  },

  savedTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },

  emptyBox: {
    marginTop: 18,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    paddingHorizontal: 20,
    paddingVertical: 28,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },

  emptyIconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: COLORS.softTeal,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },

  emptyTitle: {
    fontSize: isTinyPhone ? 18 : 20,
    color: COLORS.primary,
    fontWeight: '900',
    marginBottom: 8,
    textAlign: 'center',
  },

  emptySubtitle: {
    fontSize: isTinyPhone ? 12.5 : 14,
    lineHeight: isTinyPhone ? 18 : 21,
    color: COLORS.muted,
    fontWeight: '600',
    textAlign: 'center',
  },

  goDocumentsButton: {
    marginTop: 18,
    height: 48,
    borderRadius: 15,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  goDocumentsButtonText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '900',
    marginLeft: 8,
  },

  toast: {
    position: 'absolute',
    left: 18,
    right: 18,
    bottom: 92,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 50,
  },

  toastText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '800',
  },
});