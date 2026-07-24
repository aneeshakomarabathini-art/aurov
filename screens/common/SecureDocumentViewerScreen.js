import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system/legacy';
import { BASE_URL } from '../../api/authApi';

const COLORS = {
  navy: '#082B5F',
  teal: '#078F83',
  bg: '#F7FAFC',
  white: '#FFFFFF',
  line: '#E5EAF1',
  muted: '#667085',
  red: '#D92D20',
};

const AUTH_TOKEN_KEYS = ['AUTH_TOKEN', 'ME_AUTH_TOKEN', 'aurov_token', 'auro_token'];

function clean(value, fallback = '') {
  const text = String(value ?? '').trim();
  return text || fallback;
}

function documentUrl(document = {}) {
  return clean(document.url || document.fileUrl || document.documentUrl || document.uri, '');
}

function absoluteUrl(value) {
  const url = clean(value, '');
  if (!url || /^(file|content|blob|data):/i.test(url) || /^https?:/i.test(url)) return url;
  return `${BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}

function isPdf(document = {}, url = '') {
  const text = `${document.type || ''} ${document.fileType || ''} ${document.contentType || ''} ${document.fileName || ''} ${url}`.toLowerCase();
  return text.includes('pdf');
}

function isImage(document = {}, url = '') {
  const text = `${document.type || ''} ${document.fileType || ''} ${document.contentType || ''} ${document.fileName || ''} ${url}`.toLowerCase();
  return /image|jpg|jpeg|png|webp/.test(text);
}

async function getToken() {
  for (const key of AUTH_TOKEN_KEYS) {
    const value = await AsyncStorage.getItem(key).catch(() => '');
    if (value) return value;
  }
  return '';
}

function safeFileName(document = {}) {
  const raw = clean(document.fileName || document.title || document.name, `document-${Date.now()}`);
  return raw.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 90) || `document-${Date.now()}`;
}

export default function SecureDocumentViewerScreen({ navigation, route }) {
  const document = route?.params?.document || {};
  const booking = route?.params?.booking || {};
  const url = useMemo(() => absoluteUrl(documentUrl(document)), [document]);
  const title = clean(document.title || document.name || document.fileName, 'Booking Document');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [previewUri, setPreviewUri] = useState('');

  useEffect(() => {
    if (isPdf(document, url)) {
      navigation.replace('InAppPdfViewer', {
        uri: url,
        originalUri: url,
        title,
        fileName: document.fileName || title,
      });
      return undefined;
    }

    let active = true;
    let objectUrl = '';

    const load = async () => {
      setLoading(true);
      setError('');
      try {
        if (!url) throw new Error('Document file is not available.');
        if (!isImage(document, url)) {
          throw new Error('This file format cannot be previewed inside the app. Upload PDF, JPG or PNG for in-app viewing.');
        }
        if (/^(file|content|blob|data):/i.test(url)) {
          if (active) setPreviewUri(url);
          return;
        }

        const token = await getToken();
        if (!token) throw new Error('Login token missing. Please login again.');

        if (Platform.OS === 'web') {
          const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
          if (!response.ok) throw new Error(`Unable to open document (${response.status}).`);
          const blob = await response.blob();
          objectUrl = URL.createObjectURL(blob);
          if (active) setPreviewUri(objectUrl);
        } else {
          const extension = clean(document.fileName, '').toLowerCase().endsWith('.png') ? '.png' : '.jpg';
          const target = `${FileSystem.cacheDirectory}${safeFileName(document)}-${Date.now()}${extension}`;
          const result = await FileSystem.downloadAsync(url, target, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (result.status && result.status >= 400) throw new Error(`Unable to open document (${result.status}).`);
          if (active) setPreviewUri(result.uri);
        }
      } catch (loadError) {
        if (active) setError(loadError?.message || 'Unable to preview this document.');
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => {
      active = false;
      if (objectUrl && Platform.OS === 'web') URL.revokeObjectURL(objectUrl);
    };
  }, [document, navigation, title, url]);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.back} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={23} color={COLORS.navy} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title} numberOfLines={1}>{title}</Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {clean(booking.bookingId || booking.id, 'Secure booking document')}
          </Text>
        </View>
        <Ionicons name="shield-checkmark-outline" size={23} color={COLORS.teal} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {loading ? (
          <View style={styles.stateBox}>
            <ActivityIndicator size="large" color={COLORS.teal} />
            <Text style={styles.stateText}>Opening secure document…</Text>
          </View>
        ) : error ? (
          <View style={styles.stateBox}>
            <Ionicons name="alert-circle-outline" size={44} color={COLORS.red} />
            <Text style={styles.errorTitle}>Preview unavailable</Text>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : (
          <View style={styles.previewCard}>
            <Image source={{ uri: previewUri }} style={styles.preview} resizeMode="contain" />
          </View>
        )}

        <View style={styles.infoBox}>
          <Ionicons name="eye-outline" size={20} color={COLORS.teal} />
          <Text style={styles.infoText}>
            This is an authenticated in-app preview. Download remains blocked unless the customer’s download request is approved.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: { minHeight: 72, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white, borderBottomWidth: 1, borderBottomColor: COLORS.line },
  back: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginRight: 9 },
  title: { color: COLORS.navy, fontSize: 18, fontWeight: '900' },
  subtitle: { color: COLORS.muted, fontSize: 11.5, marginTop: 2 },
  content: { padding: 14, paddingBottom: 40, flexGrow: 1 },
  stateBox: { minHeight: 380, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.white, borderRadius: 16, borderWidth: 1, borderColor: COLORS.line, padding: 24 },
  stateText: { marginTop: 14, color: COLORS.muted, fontSize: 13, fontWeight: '700' },
  errorTitle: { marginTop: 12, color: COLORS.navy, fontSize: 17, fontWeight: '900' },
  errorText: { marginTop: 7, color: COLORS.muted, fontSize: 13, lineHeight: 19, textAlign: 'center' },
  previewCard: { minHeight: 500, backgroundColor: COLORS.white, borderRadius: 16, borderWidth: 1, borderColor: COLORS.line, overflow: 'hidden' },
  preview: { width: '100%', minHeight: 500, backgroundColor: COLORS.white },
  infoBox: { marginTop: 12, padding: 13, borderRadius: 13, backgroundColor: '#EAF9F7', flexDirection: 'row', alignItems: 'flex-start' },
  infoText: { flex: 1, marginLeft: 9, color: COLORS.navy, fontSize: 12.5, lineHeight: 18, fontWeight: '600' },
});
