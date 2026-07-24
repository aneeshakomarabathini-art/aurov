import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Image,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system/legacy';
import { BASE_URL } from '../../api/authApi';
import { makeAbsoluteFileUrl } from '../../utils/inAppPdf';

const COLORS = {
  primary: '#062D67',
  teal: '#008D95',
  white: '#FFFFFF',
  bg: '#F7FAFF',
  text: '#0A2A5E',
  muted: '#5D6B86',
  border: '#E7ECF3',
  danger: '#E92014',
  success: '#12805C',
};

const AUTH_TOKEN_KEYS = ['AUTH_TOKEN', 'ME_AUTH_TOKEN', 'aurov_token', 'auro_token'];
const PDF_PREVIEW_ENDPOINT = `${BASE_URL}/api/pdf-preview/render`;
const MAX_PREVIEW_PAGES = 15;

function safeText(value, fallback = '') {
  if (value === null || value === undefined) return fallback;
  const text = String(value).trim();
  return text || fallback;
}

function isLocalUri(uri = '') {
  return /^(file|content):\/\//i.test(String(uri || '').trim());
}

function isDataPdf(uri = '') {
  return /^data:application\/pdf;base64,/i.test(String(uri || '').trim());
}

function normalizeError(error) {
  if (!error) return 'Unable to preview this PDF.';
  if (typeof error === 'string') return error;
  return error.message || error.error || 'Unable to preview this PDF.';
}

async function getAuthToken() {
  for (const key of AUTH_TOKEN_KEYS) {
    try {
      const value = await AsyncStorage.getItem(key);
      if (value) return value;
    } catch (error) {
      // Keep trying the next key.
    }
  }
  return '';
}

async function getLocalPdfBase64(uri) {
  const value = String(uri || '').trim();

  if (!value) return '';

  if (isDataPdf(value)) {
    return value.replace(/^data:application\/pdf;base64,/i, '').trim();
  }

  if (isLocalUri(value)) {
    return FileSystem.readAsStringAsync(value, { encoding: FileSystem.EncodingType.Base64 });
  }

  return '';
}

function extractPreviewData(json) {
  if (!json) return null;
  if (json.data) return json.data;
  return json;
}

async function requestBackendPreview({ pdfUri, originalUri, token }) {
  const localBase64 = await getLocalPdfBase64(originalUri || pdfUri);

  const payload = {
    url: localBase64 ? '' : pdfUri,
    base64: localBase64,
    maxPages: MAX_PREVIEW_PAGES,
  };

  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(PDF_PREVIEW_ENDPOINT, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  let json = null;
  try {
    json = await response.json();
  } catch (error) {
    // Non-JSON response; handled below.
  }

  if (!response.ok) {
    const message = json?.message || json?.error || `PDF preview failed with status ${response.status}.`;
    throw new Error(message);
  }

  if (json && json.success === false) {
    throw new Error(json.message || 'PDF preview failed.');
  }

  const data = extractPreviewData(json);
  const pages = Array.isArray(data?.pages) ? data.pages : [];

  if (!pages.length) {
    throw new Error(data?.message || 'No preview pages were returned for this PDF.');
  }

  return {
    title: data.title || 'PDF Document',
    pageCount: Number(data.pageCount || pages.length),
    truncated: Boolean(data.truncated),
    pages,
  };
}

function PdfPage({ page }) {
  const windowWidth = Dimensions.get('window').width;
  const availableWidth = Math.max(280, windowWidth - 28);
  const sourceWidth = Number(page.width || 1);
  const sourceHeight = Number(page.height || 1);
  const ratio = sourceHeight > 0 && sourceWidth > 0 ? sourceHeight / sourceWidth : 1.414;
  const imageHeight = Math.min(availableWidth * ratio, 2500);
  const mimeType = page.mimeType || 'image/jpeg';
  const imageUri = `data:${mimeType};base64,${page.base64}`;

  return (
    <View style={styles.pageCard}>
      <View style={styles.pageHeader}>
        <Text style={styles.pageTitle}>Page {page.pageNumber}</Text>
        <Text style={styles.pageSize}>{sourceWidth} × {sourceHeight}</Text>
      </View>
      <Image
        source={{ uri: imageUri }}
        style={[styles.pageImage, { width: availableWidth, height: imageHeight }]}
        resizeMode="contain"
      />
    </View>
  );
}

export default function InAppPdfViewerScreen({ navigation, route }) {
  const params = route?.params || {};
  const originalUri = safeText(params.originalUri || params.uri || params.url || params.pdfUri || params.fileUrl || params.downloadUrl, '');
  const pdfUri = makeAbsoluteFileUrl(params.uri || params.url || params.pdfUri || params.fileUrl || params.downloadUrl || originalUri);
  const title = safeText(params.title || params.fileName, 'PDF Document');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pages, setPages] = useState([]);
  const [pageCount, setPageCount] = useState(0);
  const [truncated, setTruncated] = useState(false);
  const [reloadCounter, setReloadCounter] = useState(0);

  const loadPdf = useCallback(async () => {
    setLoading(true);
    setError('');
    setPages([]);
    setPageCount(0);
    setTruncated(false);

    try {
      if (!pdfUri && !originalUri) {
        throw new Error('This document does not have a valid PDF file URL.');
      }

      const token = await getAuthToken();
      const preview = await requestBackendPreview({ pdfUri, originalUri, token });

      setPages(preview.pages);
      setPageCount(preview.pageCount || preview.pages.length);
      setTruncated(preview.truncated);
    } catch (loadError) {
      setError(normalizeError(loadError));
    } finally {
      setLoading(false);
    }
  }, [pdfUri, originalUri, reloadCounter]);

  useEffect(() => {
    loadPdf();
  }, [loadPdf]);

  const goBack = () => {
    if (navigation?.canGoBack?.()) {
      navigation.goBack();
      return;
    }

    navigation?.navigate?.('CustomerHome');
  };

  const retry = () => {
    setReloadCounter(value => value + 1);
  };

  const subtitle = useMemo(() => {
    if (loading) return 'Preparing preview inside app';
    if (error) return 'Preview failed';
    const count = pageCount || pages.length;
    if (!count) return 'PDF preview inside app';
    return `${count} ${count === 1 ? 'page' : 'pages'}${truncated ? ` • showing first ${pages.length}` : ''}`;
  }, [error, loading, pageCount, pages.length, truncated]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.white} />

      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity activeOpacity={0.8} onPress={goBack} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color={COLORS.teal} />
          </TouchableOpacity>

          <View style={styles.titleBox}>
            <Text style={styles.title} numberOfLines={1}>{title}</Text>
            <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text>
          </View>

          <TouchableOpacity activeOpacity={0.85} onPress={retry} style={styles.reloadButton}>
            <Ionicons name="refresh" size={18} color={COLORS.primary} />
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.stateBox}>
            <ActivityIndicator size="large" color={COLORS.teal} />
            <Text style={styles.stateTitle}>Preparing PDF preview...</Text>
            <Text style={styles.stateText}>The app is converting this PDF into in-app preview pages.</Text>
          </View>
        ) : error ? (
          <View style={styles.stateBox}>
            <Ionicons name="warning-outline" size={42} color={COLORS.danger} />
            <Text style={styles.stateTitle}>Unable to preview PDF</Text>
            <Text style={styles.stateText}>{error}</Text>
            <Text style={styles.hintText}>
              Make sure backend is restarted after applying this patch and your phone can reach BASE_URL: {BASE_URL}
            </Text>
            <TouchableOpacity activeOpacity={0.88} onPress={retry} style={styles.retryButton}>
              <Text style={styles.retryButtonText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
            {truncated ? (
              <View style={styles.noticeBox}>
                <Ionicons name="information-circle-outline" size={18} color={COLORS.primary} />
                <Text style={styles.noticeText}>Large PDF detected. Showing first {pages.length} pages for smooth preview.</Text>
              </View>
            ) : null}

            {pages.map((page, index) => (
              <PdfPage key={`${page.pageNumber || index}-${index}`} page={{ ...page, pageNumber: page.pageNumber || index + 1 }} />
            ))}

            <View style={styles.bottomSpace} />
          </ScrollView>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EAF9F8',
    marginRight: 10,
  },
  titleBox: {
    flex: 1,
  },
  title: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '900',
  },
  subtitle: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  reloadButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EEF6FF',
    marginLeft: 8,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 10,
  },
  pageCard: {
    marginBottom: 14,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: '#062D67',
    shadowOpacity: 0.08,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  pageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: '#F8FBFF',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  pageTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '900',
  },
  pageSize: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '700',
  },
  pageImage: {
    alignSelf: 'center',
    backgroundColor: COLORS.white,
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#EEF6FF',
    borderWidth: 1,
    borderColor: '#D8E8FF',
    marginBottom: 12,
  },
  noticeText: {
    flex: 1,
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 17,
  },
  stateBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  stateTitle: {
    marginTop: 14,
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '900',
    textAlign: 'center',
  },
  stateText: {
    marginTop: 8,
    color: COLORS.muted,
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 21,
  },
  hintText: {
    marginTop: 10,
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 18,
  },
  retryButton: {
    marginTop: 16,
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 999,
    backgroundColor: COLORS.teal,
  },
  retryButtonText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '900',
  },
  bottomSpace: {
    height: 28,
  },
});
