import { Linking, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { BASE_URL } from '../api/authApi';


const AUTH_TOKEN_KEY = 'AUTH_TOKEN';

function cleanFileName(value) {
  const text = String(value || 'completed-work.pdf').trim() || 'completed-work.pdf';
  const safe = text.replace(/[^a-zA-Z0-9._-]+/g, '_');
  return safe.toLowerCase().endsWith('.pdf') ? safe : `${safe}.pdf`;
}

function firstUrl(item = {}) {
  return [
    item.downloadUrl,
    item.pdfUri,
    item.fileUrl,
    item.uri,
    item.fileUri,
    item.url,
  ].find(Boolean) || '';
}

export async function openAuthenticatedPdf(item = {}) {
  let uri = String(firstUrl(item) || '').trim();
  if (!uri) throw new Error('PDF file path is missing.');

  // Resolve relative backend paths (e.g. /api/sales-work/submissions/.../pdf) to full URLs
  if (uri.startsWith('/api/') || uri.startsWith('/')) {
    uri = BASE_URL + uri;
  }

  if (!/^https?:\/\//i.test(uri)) {

    const canShare = Platform.OS !== 'web' && (await Sharing.isAvailableAsync());
    if (canShare) {
      await Sharing.shareAsync(uri, {
        mimeType: 'application/pdf',
        dialogTitle: 'Open Completed Work PDF',
        UTI: 'com.adobe.pdf',
      });
      return;
    }
    await Linking.openURL(uri);
    return;
  }

  const token = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
  if (!token) throw new Error('Login token missing. Please login again.');

  if (Platform.OS === 'web') {
    const response = await fetch(uri, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) throw new Error(`Unable to download PDF (${response.status}).`);

    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const popup = window.open(objectUrl, '_blank', 'noopener,noreferrer');
    if (!popup) {
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      anchor.click();
    }
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
    return;
  }

  const cacheDirectory = FileSystem.cacheDirectory || FileSystem.documentDirectory;
  if (!cacheDirectory) throw new Error('Device storage is unavailable.');

  const fileName = cleanFileName(item.fileName || item.submittedFile || item.title);
  const localUri = `${cacheDirectory}${Date.now()}-${fileName}`;
  const download = await FileSystem.downloadAsync(uri, localUri, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (download.status < 200 || download.status >= 300) {
    throw new Error(`Unable to download PDF (${download.status}).`);
  }

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(download.uri, {
      mimeType: 'application/pdf',
      dialogTitle: 'Open Completed Work PDF',
      UTI: 'com.adobe.pdf',
    });
    return;
  }

  await Linking.openURL(download.uri);
}
