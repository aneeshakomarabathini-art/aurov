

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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useFocusEffect } from '@react-navigation/native';
import CustomerBottomNavigation from '../../navigation/CustomerBottomNavigation';
import AsyncStorage from '../../utils/appStorage';
import { useApp } from '../../context/AppContext';
import { BASE_URL } from '../../api/authApi';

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
  card: '#FFFFFF',
};

const LOGO = require('../../assets/images/homelogo.png');

const smallProfileImage =
  'https://placehold.co/160x160/EAF8F7/082B5F/png?text=AR';

const fallbackPreview =
  'https://placehold.co/900x560/EFF6FF/082B5F/png?text=Aurov+Realty';

const EMPTY_BOOKING = { id: '', projectName: '', bookingDate: '', status: '', documents: [] };


let SAVED_DOCUMENTS_STORE = [];

const getDocumentPreviewImage = document => {
  if (!document) return '';

  const image =
    document.previewImage ||
    document.image ||
    document.imageUrl ||
    document.documentImage ||
    document.fileImage;

  if (image) return image;

  const url = document.url || document.fileUrl || document.documentUrl || '';
  const lowerUrl = String(url).toLowerCase();

  if (
    lowerUrl.endsWith('.jpg') ||
    lowerUrl.endsWith('.jpeg') ||
    lowerUrl.endsWith('.png') ||
    lowerUrl.endsWith('.webp')
  ) {
    return url;
  }

  return '';
};

const getDocumentUrl = document => {
  return document?.url || document?.fileUrl || document?.documentUrl || document?.uri || '';
};


const getDocumentPermission = document =>
  document?.permission ||
  document?.accessPermission ||
  (document?.canDownload ? 'Download Allowed' : 'View Only');

const canDownloadDocument = document => getDocumentPermission(document) === 'Download Allowed';

const getDownloadRequestState = request => {
  const status = String(
    request?.status || request?.requestStatus || request?.approvalStatus || request?.permissionStatus || ''
  ).toUpperCase();
  if (status.includes('REJECT')) return 'REJECTED';
  if (status.includes('DOWNLOAD_ALLOWED') || status.includes('APPROVED') || status.includes('ALLOWED')) return 'DOWNLOAD_ALLOWED';
  if (status.includes('PENDING') || status.includes('REQUEST')) return 'PENDING';
  return '';
};

const getBookingId = booking => {
  return booking?.id || booking?.bookingId || '';
};

const makeSavedKey = (document, booking) => {
  const bookingId = getBookingId(booking);
  const documentId = document?.id || document?.title || 'document';
  return `${bookingId}_${documentId}`;
};

const getSavedDocuments = app => {
  const backendSaved = Array.isArray(app?.savedDocuments) ? app.savedDocuments : [];
  const map = new Map();
  [...backendSaved, ...SAVED_DOCUMENTS_STORE].filter(Boolean).forEach(item => {
    const key = item.savedKey || `${item.bookingId || 'BOOKING'}_${item.documentId || item.id || item.title || 'document'}`;
    map.set(key, { ...item, savedKey: key });
  });
  return Array.from(map.values());
};

const isDocumentSaved = (document, booking, app) => {
  const savedKey = makeSavedKey(document, booking);
  const documentId = document?.documentId || document?.id;
  return getSavedDocuments(app).some(item =>
    item.savedKey === savedKey ||
    (documentId && (item.documentId === documentId || item.id === documentId))
  );
};

const getSavedKeysForBooking = (booking, app) => {
  const bookingId = getBookingId(booking);
  return getSavedDocuments(app)
    .filter(item => !bookingId || item.bookingId === bookingId)
    .map(item => item.savedKey || makeSavedKey(item, booking));
};

const saveDocumentToStore = (document, booking) => {
  const savedKey = makeSavedKey(document, booking);
  const bookingId = getBookingId(booking);

  const savedItem = {
    ...document,
    savedKey,
    bookingId,
    savedAt: new Date().toISOString(),
    booking: {
      id: booking?.id || booking?.bookingId || '',
      projectName: booking?.projectName || booking?.ventureName || '',
      bookingDate: booking?.bookingDate || booking?.createdAt || '',
      status: booking?.status || '',
    },
  };

  const alreadySaved = SAVED_DOCUMENTS_STORE.some(item => item.savedKey === savedKey);

  if (!alreadySaved) {
    SAVED_DOCUMENTS_STORE = [savedItem, ...SAVED_DOCUMENTS_STORE];
  }

  return savedItem;
};

const removeDocumentFromStore = savedKey => {
  SAVED_DOCUMENTS_STORE = SAVED_DOCUMENTS_STORE.filter(item => item.savedKey !== savedKey);
};

const safeFileName = value => {
  const name = String(value || `booking-document-${Date.now()}`)
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 90);
  return name || `booking-document-${Date.now()}`;
};

const inferExtension = document => {
  const raw = `${document?.fileName || document?.title || ''} ${getDocumentUrl(document)} ${document?.type || ''}`.toLowerCase();
  if (raw.includes('.pdf') || raw.includes('pdf')) return '.pdf';
  if (raw.includes('.png') || raw.includes('png')) return '.png';
  if (raw.includes('.webp') || raw.includes('webp')) return '.webp';
  return '.jpg';
};

const openDownloadLink = async (document, showMessage) => {
  const url = getDocumentUrl(document);

  if (!url) {
    showMessage('Document is not uploaded yet');
    return;
  }

  try {
    const extension = inferExtension(document);
    const fileName = safeFileName(document?.fileName || document?.title || `booking-document-${Date.now()}`);
    const finalName = fileName.toLowerCase().endsWith(extension) ? fileName : `${fileName}${extension}`;
    const destination = `${FileSystem.documentDirectory}${finalName}`;

    if (String(url).startsWith('file://')) {
      await FileSystem.copyAsync({ from: url, to: destination });
    } else {
      const token = await AsyncStorage.getItem('AUTH_TOKEN');
      if (!token) throw new Error('Login token missing. Please login again.');
      const absoluteUrl = /^(https?:)/i.test(String(url))
        ? String(url)
        : `${BASE_URL}${String(url).startsWith('/') ? '' : '/'}${String(url)}`;
      const separator = absoluteUrl.includes('?') ? '&' : '?';
      await FileSystem.downloadAsync(`${absoluteUrl}${separator}download=true`, destination, {
        headers: { Authorization: `Bearer ${token}` },
      });
    }

    showMessage('Document saved locally.');

    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(destination, { dialogTitle: 'Save booking document' });
    }
  } catch (error) {
    showMessage('Unable to save this document. Please try again.');
  }
};

export default function BookingDocumentsScreen({ navigation, route }) {
  const app = useApp();
  const [savedDocs, setSavedDocs] = useState([]);
  const [message, setMessage] = useState('');
  // Track which document IDs have a pending download request sent
  const [pendingDownloadReqs, setPendingDownloadReqs] = useState({});

  const routeBooking = route?.params?.booking || EMPTY_BOOKING;
  const currentUser = app?.auth?.user || {};
  const bookingId = getBookingId(routeBooking) || route?.params?.bookingId || '';
  const backendBooking = (app?.bookings || []).find(item => getBookingId(item) === bookingId) || {};
  const booking = useMemo(
    () => ({ ...routeBooking, ...backendBooking, id: getBookingId(backendBooking) || bookingId }),
    [routeBooking, backendBooking, bookingId]
  );

  const downloadRequestsByDocument = useMemo(() => {
    const map = new Map();
    (Array.isArray(app?.documentRequests) ? app.documentRequests : [])
      .filter(request => {
        const requestBookingId = String(request?.bookingId || request?.booking?.id || '');
        const requestType = String(request?.requestType || request?.accessType || '').toLowerCase();
        return requestBookingId === String(bookingId || '') && requestType.includes('download');
      })
      .sort((a, b) => {
        const aTime = new Date(a?.updatedAt || a?.createdAt || a?.requestedAt || 0).getTime() || 0;
        const bTime = new Date(b?.updatedAt || b?.createdAt || b?.requestedAt || 0).getTime() || 0;
        return bTime - aTime;
      })
      .forEach(request => {
        const documentId = String(request?.documentId || request?.fileId || '');
        if (documentId && !map.has(documentId)) map.set(documentId, request);
      });
    return map;
  }, [app?.documentRequests, bookingId]);

  const documents = useMemo(() => {
    const rows = [
      ...(Array.isArray(booking?.documents) ? booking.documents : []),
      ...(typeof app?.getDocumentsByBooking === 'function' ? app.getDocumentsByBooking(bookingId) || [] : []),
      ...(app?.documents || []).filter(item => String(item.bookingId || '') === String(bookingId || '')),
    ].filter(Boolean);
    const map = new Map();
    rows.forEach((item, index) => {
      const key = item.documentId || item.id || `${item.title || 'document'}-${index}`;
      map.set(String(key), item);
    });
    return Array.from(map.values()).map(document => {
      const documentId = String(document?.documentId || document?.id || '');
      const request = downloadRequestsByDocument.get(documentId);
      const requestState = getDownloadRequestState(request);

      if (requestState === 'DOWNLOAD_ALLOWED') {
        return {
          ...document,
          permission: 'Download Allowed',
          accessPermission: 'Download Allowed',
          canDownload: true,
          downloadRequestStatus: 'DOWNLOAD_ALLOWED',
        };
      }

      return {
        ...document,
        downloadRequestStatus: requestState,
      };
    });
  }, [app?.documents, booking?.documents, bookingId, downloadRequestsByDocument]);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      const refresh = async () => {
        await app?.refreshFromBackend?.().catch(() => null);
        if (active) setSavedDocs(getSavedKeysForBooking(booking, app));
      };

      refresh();
      const timer = setInterval(refresh, 10000);

      return () => {
        active = false;
        clearInterval(timer);
      };
    }, [bookingId])
  );

  const showMessage = text => {
    setMessage(text);
    setTimeout(() => setMessage(''), 2200);
  };

  const goBack = () => {
    if (navigation?.canGoBack?.()) {
      navigation.goBack();
    } else {
      navigation?.navigate?.('MyBookings');
    }
  };

  const openDocumentView = document => {
    navigation?.navigate?.('BookingDocumentViewScreen', {
      document,
      booking,
      saved: isDocumentSaved(document, booking, app),
    });
  };

  const downloadDocument = async document => {
    if (!canDownloadDocument(document)) {
      showMessage('Download not allowed. Tap "Request Download" to ask Operations Head / MD for permission.');
      return;
    }
    await openDownloadLink(document, showMessage);
  };

  const requestDownloadPermission = async document => {
    const docId = document?.id || document?.documentId || document?.title || 'doc';

    if (pendingDownloadReqs[docId]) {
      showMessage('Download request already sent. Waiting for Operations Head / MD approval.');
      return;
    }

    // Mark as pending immediately in UI
    setPendingDownloadReqs(prev => ({ ...prev, [docId]: true }));

    // Build a unique download request object
    const requestId = `DOWNREQ-${docId}-${Date.now()}`;
    const downloadRequest = {
      id: requestId,
      requestId,
      documentId: docId,
      documentTitle: document?.title || document?.name || 'Booking Document',
      bookingId: booking?.id || booking?.bookingId || '',
      customerId: currentUser?.id || currentUser?.phone || '',
      customerName: currentUser?.name || 'Customer',
      requestType: 'download',          // <-- key: differentiates from view-only request
      accessType: 'Download Allowed',
      permission: 'Download Allowed',
      status: 'Pending',
      requestStatus: 'Pending',
      approvalStatus: 'Pending',
      notes: `Customer requests download permission for: ${document?.title || 'document'}`,
      requestedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      // include the document itself so OperationsApprovals can show it
      title: document?.title || document?.name || 'Booking Document',
      name: document?.title || document?.name || 'Booking Document',
      url: document?.url || document?.fileUrl || '',
      previewImage: document?.previewImage || document?.image || '',
      type: document?.type || 'FILE',
    };

    try {
      // Persist first. Never show a successful request when the backend did not save it.
      if (typeof app?.requestBookingDocumentDownload !== 'function') {
        throw new Error('Download-request backend service is unavailable.');
      }
      await app.requestBookingDocumentDownload(booking?.id || '', downloadRequest);

      showMessage('✅ Download request sent to Operations Head / MD. You can view the document anytime while waiting.');
    } catch (err) {
      setPendingDownloadReqs(prev => ({ ...prev, [docId]: false }));
      showMessage('Failed to send request. Please try again.');
    }
  };

  const toggleSave = async document => {
    if (!canDownloadDocument(document)) {
      showMessage('This document is View Only. Saving/download is not allowed.');
      return;
    }

    const savedKey = makeSavedKey(document, booking);
    const alreadySaved = isDocumentSaved(document, booking, app);
    const documentId = document?.documentId || document?.id || savedKey;

    try {
      if (alreadySaved) {
        if (typeof app?.unsaveDocument !== 'function') throw new Error('Saved documents service is unavailable.');
        await app.unsaveDocument(documentId, currentUser?.id || '');
        removeDocumentFromStore(savedKey);
        showMessage('Removed from saved documents');
      } else {
        if (typeof app?.saveDocument !== 'function') throw new Error('Saved documents service is unavailable.');
        await app.saveDocument(
          {
            ...document,
            savedKey,
            bookingId: booking?.id || '',
            booking: {
              id: booking?.id || '',
              projectName: booking?.projectName || booking?.ventureName || '',
              bookingDate: booking?.bookingDate || booking?.createdAt || '',
              status: booking?.status || '',
            },
            savedAt: new Date().toISOString(),
          },
          currentUser?.id || ''
        );
        saveDocumentToStore(document, booking);
        showMessage('✅ Document saved! View it in Saved Documents.');
      }
      setSavedDocs(getSavedKeysForBooking(booking, app));
    } catch (error) {
      showMessage(error?.message || 'Unable to update saved documents.');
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

          <Image source={{ uri: smallProfileImage || 'https://placehold.co/160x160/EAF8F7/082B5F/png?text=AR'  }} style={styles.headerAvatar} />
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <Text style={styles.pageTitle}>Booking Documents</Text>
          <Text style={styles.pageSubtitle}>
            You can view your documents unlimited times. Download requires permission from Operations Head or MD — tap "Request Download" on each document.
          </Text>

          <View style={styles.bookingCard}>
            <View style={styles.cardHeader}>
              <View style={styles.headerIconBox}>
                <Ionicons name="calendar" size={isTinyPhone ? 20 : 23} color={COLORS.blue} />
              </View>

              <View style={styles.cardHeaderTextBox}>
                <Text style={styles.cardHeaderTitle}>Booking Details</Text>
                <Text style={styles.cardHeaderSubTitle} numberOfLines={1}>
                  {booking?.projectName || booking?.ventureName || 'No booking selected'}
                </Text>
              </View>
            </View>

            <DetailRow
              icon="ticket-outline"
              label="Booking ID"
              value={booking?.id || booking?.bookingId || 'Not available'}
            />

            <DetailRow
              icon="business-outline"
              label="Project Name"
              value={booking?.projectName || booking?.ventureName || 'No booking selected'}
            />

            <DetailRow
              icon="calendar-outline"
              label="Booking Date"
              value={booking?.bookingDate || booking?.createdAt || 'Not available'}
            />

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
                <Text style={styles.statusText}>{booking?.status || 'Not available'}</Text>
              </View>
            </View>
          </View>

          <View style={styles.sectionHeadingRow}>
            <View>
              <Text style={styles.sectionTitle}>Documents</Text>
              <Text style={styles.sectionSubtitle}>{documents.length} files uploaded</Text>
            </View>

            <TouchableOpacity
              activeOpacity={0.8}
              style={styles.savedShortcut}
              onPress={() => navigation?.navigate?.('SaveDocumentsScreen')}
            >
              <Ionicons name="bookmark" size={15} color={COLORS.teal} />
              <Text style={styles.savedShortcutText}>Saved</Text>
            </TouchableOpacity>
          </View>

          {documents.length === 0 ? (
            <View style={styles.emptyBox}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="document-text-outline" size={30} color={COLORS.lightMuted} />
              </View>
              <Text style={styles.emptyTitle}>No documents uploaded</Text>
              <Text style={styles.emptySubtitle}>Documents will appear here after Operations Head uploads them from backend.</Text>
            </View>
          ) : documents.map(document => {
            const savedKey = makeSavedKey(document, booking);
            const docId = document?.id || document?.documentId || document?.title || 'doc';

            const requestState = document?.downloadRequestStatus || '';
            return (
              <DocumentCard
                key={document.id}
                document={document}
                saved={savedDocs.includes(savedKey)}
                pendingDownload={requestState === 'PENDING' || !!pendingDownloadReqs[docId]}
                rejectedDownload={requestState === 'REJECTED'}
                onView={() => openDocumentView(document)}
                onDownload={() => downloadDocument(document)}
                onSave={() => toggleSave(document)}
                onRequestDownload={() => requestDownloadPermission(document)}
              />
            );
          })}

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
                These booking documents are uploaded and verified by admin.
              </Text>
            </View>
          </View>
        </ScrollView>

        <CustomerBottomNavigation navigation={navigation} activeTab="Bookings" />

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
  const currentUser = app?.auth?.user || {};
  const [saved, setSaved] = useState(Boolean(route?.params?.saved));
  const [message, setMessage] = useState('');

  const document = route?.params?.document || null;
  const booking = route?.params?.booking || EMPTY_BOOKING;

  const previewImage = getDocumentPreviewImage(document);

  useFocusEffect(
    useCallback(() => {
      setSaved(isDocumentSaved(document, booking, app));
    }, [document, booking, app.savedDocuments])
  );

  const showMessage = text => {
    setMessage(text);
    setTimeout(() => setMessage(''), 1800);
  };

  const goBack = () => {
    if (navigation?.canGoBack?.()) {
      navigation.goBack();
    } else {
      navigation?.navigate?.('BookingDocumentsScreen', { booking });
    }
  };

  const toggleSave = async () => {
    if (!canDownloadDocument(document)) {
      showMessage('This document is View Only. Saving/download is not allowed.');
      return;
    }

    const savedKey = makeSavedKey(document, booking);
    const alreadySaved = isDocumentSaved(document, booking, app);
    const documentId = document?.documentId || document?.id;

    try {
      if (!documentId) throw new Error('Document ID is missing.');
      if (alreadySaved) {
        await app.unsaveDocument?.(documentId, currentUser?.id || '');
        removeDocumentFromStore(savedKey);
        setSaved(false);
        showMessage('Removed from saved documents');
      } else {
        await app.saveDocument?.({ ...document, bookingId: getBookingId(booking) }, currentUser?.id || '');
        saveDocumentToStore(document, booking);
        setSaved(true);
        showMessage('Document saved');
      }
    } catch (error) {
      showMessage(error?.message || 'Unable to update saved documents.');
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
            <View style={[styles.viewerFileIcon, { backgroundColor: document?.color || COLORS.blue }]}>
              <Ionicons name="document-text-outline" size={22} color={COLORS.white} />
            </View>

            <View style={styles.viewerDocInfo}>
              <Text style={styles.viewerDocTitle} numberOfLines={1}>
                {document?.title || 'Booking Document'}
              </Text>

              <Text style={styles.viewerDocMeta} numberOfLines={1}>
                {document?.type || 'FILE'} • {document?.size || '0 KB'}
              </Text>
            </View>

            <View style={styles.viewerStatusBadge}>
              <Text style={styles.viewerStatusText}>{booking?.status || 'Not available'}</Text>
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
                {booking?.id || 'BK-2024-000123'} • {booking?.projectName || booking?.ventureName || 'No booking selected'}
              </Text>
            </View>

            <Text style={styles.viewerHelpText}>
              Full document image is shown inside this screen. Bookmark/save is available only when Operations allowed download.
            </Text>
          </View>
        </View>

        <CustomerBottomNavigation navigation={navigation} activeTab="Bookings" />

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
  const [savedDocuments, setSavedDocuments] = useState(getSavedDocuments());
  const [message, setMessage] = useState('');

  useFocusEffect(
    useCallback(() => {
      setSavedDocuments(getSavedDocuments());
    }, [])
  );

  const showMessage = text => {
    setMessage(text);
    setTimeout(() => setMessage(''), 1800);
  };

  const goBack = () => {
    if (navigation?.canGoBack?.()) {
      navigation.goBack();
    } else {
      navigation?.navigate?.('BookingDocumentsScreen');
    }
  };

  const openDocumentView = item => {
    navigation?.navigate?.('BookingDocumentViewScreen', {
      document: item,
      booking: item.booking,
      saved: true,
    });
  };

  const downloadDocument = async item => {
    if (!canDownloadDocument(item)) {
      showMessage('This document is View Only. Download is not allowed.');
      return;
    }

    await openDownloadLink(item, showMessage);
  };

  const removeSavedDocument = item => {
    removeDocumentFromStore(item.savedKey);
    setSavedDocuments(getSavedDocuments());
    showMessage('Removed from saved documents');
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

          <Image source={{ uri: smallProfileImage || 'https://placehold.co/160x160/EAF8F7/082B5F/png?text=AR'  }} style={styles.headerAvatar} />
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <View style={styles.savedTopRow}>
            <View>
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
                Go to booking documents and tap Save. Saved files will show here automatically.
              </Text>

              <TouchableOpacity
                activeOpacity={0.82}
                style={styles.goDocumentsButton}
                onPress={() => navigation?.navigate?.('BookingDocumentsScreen')}
              >
                <Ionicons name="document-text-outline" size={18} color={COLORS.white} />
                <Text style={styles.goDocumentsButtonText}>Go to Documents</Text>
              </TouchableOpacity>
            </View>
          ) : (
            savedDocuments.map(item => (
              <SavedDocumentCard
                key={item.savedKey}
                document={item}
                onView={() => openDocumentView(item)}
                onDownload={() => downloadDocument(item)}
                onRemove={() => removeSavedDocument(item)}
              />
            ))
          )}
        </ScrollView>

        <CustomerBottomNavigation navigation={navigation} activeTab="Bookings" />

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
        {value}
      </Text>
    </View>
  );
}

function DocumentCard({ document, saved, pendingDownload, rejectedDownload, onView, onDownload, onSave, onRequestDownload }) {
  const fileColor = document?.color || COLORS.blue;
  const previewImage = getDocumentPreviewImage(document);
  const permission = getDocumentPermission(document);
  const downloadAllowed = canDownloadDocument(document);

  return (
    <View style={styles.documentCard}>
      <View style={styles.documentTopRow}>
        <Image
          source={{ uri: previewImage || 'https://placehold.co/900x560/EFF6FF/082B5F/png?text=Aurov+Realty' }}
          style={styles.documentThumb}
          resizeMode="cover"
        />

        <View style={styles.documentInfo}>
          <View style={styles.documentTitleRow}>
            <Text style={styles.documentTitle} numberOfLines={1}>
              {document?.title || 'Booking Document'}
            </Text>

            <View style={[styles.typeSmallBadge, { backgroundColor: fileColor }]}>
              <Text style={styles.typeSmallBadgeText}>{document?.type || 'FILE'}</Text>
            </View>
          </View>

          <Text style={styles.documentSubtitle} numberOfLines={1}>
            {document?.subtitle || 'Uploaded booking document'}
          </Text>

          <View style={styles.documentMetaRow}>
            <Ionicons name="document-text-outline" size={14} color={COLORS.lightMuted} />
            <Text style={styles.documentMeta} numberOfLines={1}>
              {document?.type || 'FILE'} • {document?.size || '0 KB'} • {permission}
            </Text>
          </View>

          {downloadAllowed ? (
            <View style={styles.permissionGrantedBadge}>
              <Ionicons name="checkmark-circle-outline" size={13} color={COLORS.green} />
              <Text style={styles.permissionGrantedText}>View & Download Allowed</Text>
            </View>
          ) : rejectedDownload ? (
            <View style={[styles.permissionViewBadge, { backgroundColor: '#FFF0F0', borderColor: COLORS.danger }]}>
              <Ionicons name="close-circle-outline" size={13} color={COLORS.danger} />
              <Text style={[styles.permissionViewText, { color: COLORS.danger }]}>View Only • Download Request Rejected</Text>
            </View>
          ) : pendingDownload ? (
            <View style={[styles.permissionViewBadge, { backgroundColor: '#FFF8E7', borderColor: '#F59E0B' }]}>
              <Ionicons name="hourglass-outline" size={13} color="#B45309" />
              <Text style={[styles.permissionViewText, { color: '#B45309' }]}>View Only • Download Request Sent — Waiting for OH/MD</Text>
            </View>
          ) : (
            <View style={styles.permissionViewBadge}>
              <Ionicons name="eye-outline" size={13} color={COLORS.blue} />
              <Text style={styles.permissionViewText}>View Only (Unlimited) • Download: Request Required</Text>
            </View>
          )}
        </View>
      </View>

      <View style={styles.documentActions}>
        <ActionButton icon="eye" label="View" color={COLORS.blue} bg="#EEF5FF" onPress={onView} />

        {downloadAllowed ? (
          <>
            <ActionButton
              icon="download-outline"
              label="Download"
              color={COLORS.teal}
              bg="#EAF9F8"
              onPress={onDownload}
            />

            <ActionButton
              icon={saved ? 'bookmark' : 'bookmark-outline'}
              label={saved ? 'Saved' : 'Save'}
              color={saved ? COLORS.green : COLORS.text}
              bg={saved ? '#E9F8ED' : '#F4F6FB'}
              onPress={onSave}
            />
          </>
        ) : rejectedDownload ? (
          <ActionButton
            icon="close-circle-outline"
            label="Rejected"
            color={COLORS.danger}
            bg="#FFF0F0"
            disabled
          />
        ) : pendingDownload ? (
          <ActionButton
            icon="hourglass-outline"
            label="Request Sent"
            color="#B45309"
            bg="#FFF8E7"
            disabled
          />
        ) : (
          <ActionButton
            icon="send-outline"
            label="Request Download"
            color={COLORS.orange}
            bg="#FFF4DE"
            onPress={onRequestDownload}
          />
        )}
      </View>
    </View>
  );
}

function SavedDocumentCard({ document, onView, onDownload, onRemove }) {
  const fileColor = document?.color || COLORS.blue;
  const previewImage = getDocumentPreviewImage(document);

  return (
    <View style={styles.documentCard}>
      <View style={styles.documentTopRow}>
        <Image source={{ uri: previewImage || 'https://placehold.co/900x560/EFF6FF/082B5F/png?text=Aurov+Realty'  }} style={styles.documentThumb} resizeMode="cover" />

        <View style={styles.documentInfo}>
          <View style={styles.documentTitleRow}>
            <Text style={styles.documentTitle} numberOfLines={1}>
              {document?.title || 'Saved Document'}
            </Text>

            <View style={[styles.typeSmallBadge, { backgroundColor: fileColor }]}>
              <Text style={styles.typeSmallBadgeText}>{document?.type || 'FILE'}</Text>
            </View>
          </View>

          <Text style={styles.documentSubtitle} numberOfLines={1}>
            {document?.booking?.projectName || 'Booking Project'}
          </Text>

          <View style={styles.documentMetaRow}>
            <Ionicons name="ticket-outline" size={14} color={COLORS.lightMuted} />
            <Text style={styles.documentMeta} numberOfLines={1}>
              {document?.booking?.id || 'Booking ID'} • {document?.size || '0 KB'}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.documentActions}>
        <ActionButton icon="eye" label="View" color={COLORS.blue} bg="#EEF5FF" onPress={onView} />

        <ActionButton
          icon="download-outline"
          label="Download"
          color={COLORS.teal}
          bg="#EAF9F8"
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

function ActionButton({ icon, label, color, bg, onPress, disabled = false }) {
  return (
    <TouchableOpacity
      activeOpacity={0.78}
      style={[styles.actionButton, disabled && { opacity: 0.62 }]}
      onPress={onPress}
      disabled={disabled}
    >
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
    borderWidth: 2,
    borderColor: COLORS.white,
    marginLeft: 8,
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
  },

  permissionGrantedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
    backgroundColor: '#E9F8ED',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 3,
    alignSelf: 'flex-start',
  },
  permissionGrantedText: {
    color: COLORS.green,
    fontSize: 10.5,
    fontWeight: '900',
  },
  permissionViewBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
    backgroundColor: '#EEF5FF',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 3,
    alignSelf: 'flex-start',
  },
  permissionViewText: {
    color: COLORS.blue,
    fontSize: 10,
    fontWeight: '900',
    flexShrink: 1,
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