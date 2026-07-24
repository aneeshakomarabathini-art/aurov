import { Linking } from 'react-native';
import { navigate } from '../navigation/rootNavigation';
import { getPdfTitleFromUrl, isPdfLikeUrl, makeAbsoluteFileUrl } from './inAppPdf';

let installed = false;
let originalOpenURL = null;
let originalCanOpenURL = null;

export function installInAppPdfLinkingInterceptor() {
  if (installed) return;
  installed = true;

  originalOpenURL = Linking.openURL.bind(Linking);
  originalCanOpenURL = Linking.canOpenURL.bind(Linking);

  Linking.canOpenURL = async function patchedCanOpenURL(url) {
    const rawUrl = url === null || url === undefined ? '' : String(url).trim();
    if (isPdfLikeUrl(rawUrl)) return true;
    return originalCanOpenURL(url);
  };

  Linking.openURL = async function patchedOpenURL(url) {
    const rawUrl = url === null || url === undefined ? '' : String(url).trim();

    if (isPdfLikeUrl(rawUrl)) {
      const uri = makeAbsoluteFileUrl(rawUrl);
      const openedInsideApp = navigate('InAppPdfViewer', {
        uri,
        originalUri: rawUrl,
        title: getPdfTitleFromUrl(uri, 'PDF Document'),
        fileName: getPdfTitleFromUrl(uri, 'document.pdf'),
        sourceLabel: 'Aurov Document',
      });

      if (openedInsideApp) {
        return true;
      }
    }

    return originalOpenURL(url);
  };
}

export function getOriginalOpenURL() {
  return originalOpenURL || Linking.openURL.bind(Linking);
}

export function getOriginalCanOpenURL() {
  return originalCanOpenURL || Linking.canOpenURL.bind(Linking);
}
