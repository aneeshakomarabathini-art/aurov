import { BASE_URL } from '../api/authApi';

const PDF_PATH_PATTERN = /(\.pdf(?:[?#].*)?$|\/pdf(?:[/?#].*)?$|content-type=application%2Fpdf|content-type=application\/pdf)/i;
const EXTERNAL_SCHEME_PATTERN = /^(tel|mailto|sms|upi|intent|whatsapp|geo|market):/i;
const EXTERNAL_WEB_PATTERN = /(wa\.me\/|api\.whatsapp\.com\/|google\.[^/]+\/maps|maps\.google\.[^/]+|openstreetmap\.org)/i;

export function cleanPdfUrl(value) {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

export function makeAbsoluteFileUrl(value) {
  const uri = cleanPdfUrl(value);
  if (!uri) return '';

  if (/^(https?:|file:|content:|data:|blob:)/i.test(uri)) {
    return uri;
  }

  if (uri.startsWith('/')) {
    return `${BASE_URL}${uri}`;
  }

  return `${BASE_URL}/${uri}`;
}

export function isPdfLikeUrl(value) {
  const uri = cleanPdfUrl(value);
  if (!uri) return false;
  if (EXTERNAL_SCHEME_PATTERN.test(uri) || EXTERNAL_WEB_PATTERN.test(uri)) return false;
  if (/^data:application\/pdf/i.test(uri)) return true;
  return PDF_PATH_PATTERN.test(uri);
}

export function getPdfTitleFromUrl(value, fallback = 'PDF Document') {
  const uri = cleanPdfUrl(value);
  if (!uri) return fallback;

  try {
    const withoutQuery = uri.split(/[?#]/)[0];
    const last = decodeURIComponent(withoutQuery.split('/').filter(Boolean).pop() || '');
    if (last && last.toLowerCase() !== 'pdf') return last;
  } catch (error) {
    // Ignore malformed URI names.
  }

  return fallback;
}

export function openPdfInsideApp(navigation, input = {}) {
  const uri = cleanPdfUrl(input.uri || input.url || input.fileUrl || input.pdfUri || input.downloadUrl || input.documentUrl);
  if (!uri) return false;

  const targetUrl = makeAbsoluteFileUrl(uri);
  const title = input.title || input.fileName || input.name || getPdfTitleFromUrl(targetUrl, 'PDF Document');

  const params = {
    uri: targetUrl,
    originalUri: uri,
    title,
    fileName: input.fileName || input.name || title,
    allowDownload: Boolean(input.allowDownload || input.canDownload),
    sourceLabel: input.sourceLabel || 'Aurov Document',
  };

  if (navigation && typeof navigation.navigate === 'function') {
    navigation.navigate('InAppPdfViewer', params);
    return true;
  }

  return false;
}
