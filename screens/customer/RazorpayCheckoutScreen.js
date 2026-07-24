import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { WebView } from 'react-native-webview';
import { useApp } from '../../context/AppContext';
import { verifyRazorpayPayment } from '../../api/razorpayApi';
import { openRazorpayCheckout } from '../../utils/razorpayCheckout';

const COLORS = {
  navy: '#07337F',
  darkNavy: '#061E54',
  white: '#FFFFFF',
  bg: '#F7FAFF',
  border: '#DDE8F8',
  text: '#0D1B3D',
  muted: '#5D6B86',
  green: '#159620',
  danger: '#D93025',
};

function firstValue(...values) {
  return values.find(value => value !== undefined && value !== null && String(value).trim() !== '');
}

function toAmountText(value) {
  const numeric = Number(String(value || '').replace(/[^0-9.]/g, ''));
  if (!Number.isFinite(numeric) || numeric <= 0) return String(value || '');
  return '₹' + numeric.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

function safeScriptJson(value) {
  return JSON.stringify(value || {})
    .replace(/</g, '\\u003C')
    .replace(/>/g, '\\u003E')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function getOrderId(order = {}) {
  return firstValue(order.orderId, order.razorpayOrderId, order.id, order.rawOrder?.id) || '';
}

function getAmountInPaise(order = {}, fallbackAmount) {
  const direct = Number(firstValue(order.amountInPaise, order.amount_in_paise, order.rawOrder?.amount));
  if (Number.isFinite(direct) && direct > 0) return Math.round(direct);

  const rupees = Number(String(firstValue(order.amount, order.paidAmount, fallbackAmount) || '').replace(/[^0-9.]/g, ''));
  if (Number.isFinite(rupees) && rupees > 0) return Math.round(rupees * 100);

  return 0;
}

function buildCheckoutHtml(order = {}, customer = {}, amountText = '') {
  const orderId = getOrderId(order);
  const data = {
    keyId: order.keyId || order.key_id || '',
    amountInPaise: getAmountInPaise(order, amountText),
    currency: order.currency || 'INR',
    orderId,
    bookingId: order.bookingId || '',
    ventureName: order.ventureName || '',
    unitNumber: order.unitNumber || '',
    amountText: amountText || toAmountText(order.amount),
    customerName: customer.name || order.customerName || '',
    customerEmail: customer.email || order.customerEmail || '',
    customerPhone: customer.phone || customer.mobile || order.customerPhone || '',
  };

  const json = safeScriptJson(data);

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
  <title>Aurov Razorpay Payment</title>
  <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100vh; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; background: #F7FAFF; color: #0D1B3D; }
    .wrap { min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 22px; }
    .card { width: 100%; max-width: 520px; background: #fff; border: 1px solid #DDE8F8; border-radius: 22px; padding: 24px; box-shadow: 0 16px 40px rgba(7,51,127,.14); }
    .brand { font-weight: 900; color: #07337F; font-size: 25px; margin-bottom: 6px; }
    .pill { display: inline-block; padding: 8px 11px; border-radius: 999px; background: #F0F6FF; color: #07337F; font-size: 12px; font-weight: 800; margin-bottom: 16px; }
    h1 { font-size: 22px; margin: 0 0 10px; }
    p { color: #5D6B86; line-height: 1.55; margin: 8px 0; }
    .amount { font-size: 30px; font-weight: 900; color: #061E54; margin: 18px 0 8px; }
    .btn { width: 100%; border: 0; border-radius: 15px; padding: 15px 18px; color: #fff; background: #07337F; font-size: 16px; font-weight: 900; margin-top: 18px; }
    .btn:disabled { opacity: .55; }
    .ok { color: #159620; font-weight: 800; }
    .err { color: #D93025; font-weight: 800; }
    .small { font-size: 12px; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="card">
      <div class="brand">Aurov Realty</div>
      <div class="pill">Secure Razorpay Test Checkout</div>
      <h1>Complete your booking payment</h1>
      <p id="summary">Preparing payment...</p>
      <div class="amount" id="amount"></div>
      <button class="btn" id="payBtn" type="button">Pay inside app</button>
      <p class="small" id="message">Use Razorpay test mode only. For card testing, select Card and use Razorpay's official test cards with any future expiry and random CVV. Random live/international cards can fail.</p>
    </div>
  </div>

  <script>
    const data = ${json};
    const post = (payload) => {
      try {
        window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(payload));
      } catch (e) {}
    };
    const message = document.getElementById('message');
    const payBtn = document.getElementById('payBtn');
    const summary = document.getElementById('summary');
    const amount = document.getElementById('amount');

    summary.textContent = (data.ventureName || 'Aurov Realty') + (data.unitNumber ? ' | Unit ' + data.unitNumber : '') + (data.bookingId ? ' | Booking ' + data.bookingId : '');
    amount.textContent = data.amountText || ('₹' + Number(data.amountInPaise / 100 || 0).toLocaleString('en-IN'));

    function showError(text) {
      message.className = 'small err';
      message.textContent = text || 'Unable to open Razorpay checkout.';
      payBtn.disabled = false;
      post({ type: 'error', message: message.textContent });
    }

    function openCheckout() {
      if (!window.Razorpay) {
        showError('Razorpay checkout script did not load. Check internet connection and try again.');
        return;
      }
      if (!data.keyId || !data.orderId || !data.amountInPaise) {
        showError('Payment details are incomplete. Please go back and try again.');
        return;
      }

      payBtn.disabled = true;
      message.className = 'small';
      message.textContent = 'Opening Razorpay checkout inside app...';

      const options = {
        key: data.keyId,
        amount: data.amountInPaise,
        currency: data.currency || 'INR',
        name: 'Aurov Realty',
        description: 'Booking payment',
        order_id: data.orderId,
        prefill: {
          name: data.customerName || '',
          email: data.customerEmail || '',
          contact: data.customerPhone || ''
        },
        notes: {
          bookingId: data.bookingId || '',
          ventureName: data.ventureName || '',
          unitNumber: data.unitNumber || ''
        },
        theme: { color: '#07337F' },
        modal: {
          ondismiss: function() {
            payBtn.disabled = false;
            message.className = 'small';
            message.textContent = 'Payment was closed. Tap Pay inside app to retry the same booking/order.';
            post({ type: 'dismissed', message: 'Razorpay checkout was closed. Tap Pay inside app to retry.' });
          }
        },
        handler: function(response) {
          message.className = 'small ok';
          message.textContent = 'Payment received. Verifying securely...';
          post({ type: 'success', response: response });
        }
      };

      const checkout = new Razorpay(options);
      checkout.on('payment.failed', function(response) {
        payBtn.disabled = false;
        const description = response && response.error && response.error.description ? response.error.description : 'Razorpay payment failed.';
        const retryMessage = description + ' Tap Pay inside app to retry this same booking/order.';
        message.className = 'small err';
        message.textContent = retryMessage;
        post({ type: 'failed', message: retryMessage, response: response });
      });
      checkout.open();
    }

    payBtn.addEventListener('click', openCheckout);
    window.addEventListener('load', function() { setTimeout(openCheckout, 600); });
  </script>
</body>
</html>`;
}

export default function RazorpayCheckoutScreen({ navigation, route }) {
  const app = useApp();
  const webViewRef = useRef(null);
  const completedRef = useRef(false);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');

  const params = route?.params || {};
  const order = params.order || {};
  const customer = params.customer || {};
  const bookingId = params.bookingId || order.bookingId || '';
  const amountText = params.amount || toAmountText(params.manualBookingAmount || order.amount);
  const source = params.source || 'payment';
  const orderId = getOrderId(order);

  const html = useMemo(() => buildCheckoutHtml(order, customer, amountText), [order, customer, amountText]);

  React.useEffect(() => {
    if (Platform.OS !== 'web') return;
    let cancelled = false;
    async function runWebCheckout() {
      try {
        setLoading(false);
        setVerifying(true);
        const checkout = await openRazorpayCheckout(order, customer);
        if (cancelled) return;
        if (!checkout.ok || !checkout.response) {
          throw new Error(checkout.message || 'Razorpay payment was not completed.');
        }
        await completePayment(checkout.response);
      } catch (webError) {
        if (!cancelled) {
          setVerifying(false);
          setError(webError?.message || 'Razorpay payment failed.');
        }
      }
    }
    runWebCheckout();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const goBackSafely = () => {
    if (verifying) return;
    Alert.alert(
      'Cancel payment?',
      'Your booking payment is not completed yet. Do you want to go back?',
      [
        { text: 'Stay', style: 'cancel' },
        { text: 'Go Back', style: 'destructive', onPress: () => navigation?.goBack?.() },
      ]
    );
  };

  const completePayment = async response => {
    if (verifying || completedRef.current) return;
    completedRef.current = true;
    setVerifying(true);
    setError('');

    try {
      const fallbackOrderId = response?.razorpay_order_id || orderId;
      const verificationPayload = {
        ...(response || {}),
        bookingId,
        orderId: fallbackOrderId,
        razorpayOrderId: fallbackOrderId,
        amount: params.manualBookingAmount || order.amount || amountText,
      };

      const verifyResult = await verifyRazorpayPayment(verificationPayload);
      if (!verifyResult?.ok) {
        throw new Error(verifyResult?.message || 'Razorpay payment verification failed.');
      }

      const verifyData = verifyResult.data || {};
      const paymentId = firstValue(
        verifyData.razorpayPaymentId,
        verifyData.paymentId,
        response?.razorpay_payment_id
      );
      const verifiedOrderId = firstValue(
        verifyData.razorpayOrderId,
        verifyData.orderId,
        fallbackOrderId
      );
      const finalBookingId = firstValue(verifyData.bookingId, bookingId);
      const now = new Date().toISOString();
      const amountValue = firstValue(verifyData.amount, params.manualBookingAmount, order.amount, amountText);

      const updatedBooking = {
        ...(params.booking || {}),
        ...verifyData,
        id: finalBookingId,
        bookingId: finalBookingId,
        requestId: finalBookingId,
        reservationId: finalBookingId,
        ventureId: params.venture?.id || params.venture?.ventureId || verifyData.ventureId || params.booking?.ventureId,
        ventureName: params.venture?.title || params.venture?.name || verifyData.ventureName || params.booking?.ventureName,
        unitId: params.unit?.id || params.unit?.unitId || verifyData.unitId || params.booking?.unitId,
        unitNumber: params.unit?.unitNumber || params.unit?.no || verifyData.unitNumber || params.booking?.unitNumber,
        customerId: customer.id || verifyData.customerId || params.booking?.customerId,
        customerName: customer.name || verifyData.customerName || params.booking?.customerName,
        customerPhone: customer.phone || customer.mobile || verifyData.customerPhone || params.booking?.customerPhone,
        customerEmail: customer.email || verifyData.customerEmail || params.booking?.customerEmail,
        status: verifyData.status || 'PAYMENT_PAID_WAITING_OPERATIONS_CONFIRMATION',
        bookingStatus: verifyData.status || 'PAYMENT_PAID_WAITING_OPERATIONS_CONFIRMATION',
        stage: verifyData.followUpStatus || 'Wait for Operations Head confirmation',
        paymentStatus: verifyData.paymentStatus || 'WAIT_FOR_OPERATIONS_CONFIRMATION',
        paymentMode: 'Razorpay',
        paymentMethod: 'Razorpay',
        paymentGateway: 'RAZORPAY_TEST',
        gateway: 'RAZORPAY_TEST',
        amount: amountValue,
        paidAmount: amountValue,
        transactionId: paymentId,
        referenceNumber: paymentId,
        razorpayOrderId: verifiedOrderId,
        razorpayPaymentId: paymentId,
        paidAt: now,
        updatedAt: now,
      };

      // The backend verification response and MySQL payment ledger are authoritative.
      try {
        await app.refreshFromBackend?.();
      } catch (refreshError) {
        // Payment remains safely stored in MySQL; the next refresh will load it.
      }

      navigation?.replace?.('PaymentSuccess', {
        resultType: source === 'request' ? 'paid_reservation_request' : 'payment_success',
        venture: params.venture,
        unit: params.unit,
        customer,
        paymentMethod: 'Razorpay',
        transactionId: paymentId,
        orderId: verifiedOrderId,
        amount: amountText,
        bookingId: finalBookingId,
        booking: updatedBooking,
        paymentJustCompleted: true,
        paymentUpdatedAt: now,
        paidAt: now,
        statusTitle: 'Payment Successful',
        statusSubtitle:
          source === 'request'
            ? 'Payment is verified and saved. Your payment booking is now visible in My Payments under Operations approval pending.'
            : 'Payment is verified and saved. Your payment booking status is updated in My Payments.',
      });
    } catch (verifyError) {
      completedRef.current = false;
      setVerifying(false);
      setError(verifyError?.message || 'Razorpay payment verification failed.');
    }
  };

  const onMessage = event => {
    let payload = null;
    try {
      payload = JSON.parse(event?.nativeEvent?.data || '{}');
    } catch (parseError) {
      payload = null;
    }

    if (!payload) return;

    if (payload.type === 'success' && payload.response) {
      completePayment(payload.response);
      return;
    }

    if (payload.type === 'failed' || payload.type === 'error') {
      setError(payload.message || 'Razorpay payment failed.');
      setVerifying(false);
      return;
    }

    if (payload.type === 'dismissed') {
      setError(payload.message || 'Razorpay checkout was closed.');
      setVerifying(false);
    }
  };

  const handleShouldStart = request => {
    const url = request?.url || '';
    const lower = url.toLowerCase();

    if (
      lower.startsWith('upi:') ||
      lower.startsWith('intent:') ||
      lower.startsWith('tez:') ||
      lower.startsWith('gpay:') ||
      lower.startsWith('phonepe:') ||
      lower.startsWith('paytmmp:') ||
      lower.startsWith('bhim:') ||
      lower.startsWith('mailto:') ||
      lower.startsWith('tel:')
    ) {
      Linking.openURL(url).catch(() => {
        setError('Unable to open the selected payment app. Choose card/netbanking or install a UPI app.');
      });
      return false;
    }

    return true;
  };

  if (Platform.OS === 'web') {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={goBackSafely}>
            <Ionicons name="chevron-back" size={22} color={COLORS.navy} />
          </TouchableOpacity>
          <View style={styles.headerTextWrap}>
            <Text style={styles.headerTitle}>Razorpay Checkout</Text>
            <Text style={styles.headerSub}>{bookingId ? `Booking ${bookingId}` : 'Aurov Realty'}</Text>
          </View>
        </View>
        <View style={styles.webFallbackCard}>
          {verifying ? <ActivityIndicator size="large" color={COLORS.navy} /> : null}
          <Text style={styles.webTitle}>{verifying ? 'Completing payment...' : 'Razorpay Checkout'}</Text>
          {error ? <Text style={styles.errorText}>{error}</Text> : <Text style={styles.mutedText}>Complete the Razorpay popup to continue.</Text>}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={goBackSafely}>
          <Ionicons name="chevron-back" size={22} color={COLORS.navy} />
        </TouchableOpacity>
        <View style={styles.headerTextWrap}>
          <Text style={styles.headerTitle}>Razorpay Checkout</Text>
          <Text style={styles.headerSub}>{bookingId ? `Booking ${bookingId}` : 'Aurov Realty'}</Text>
        </View>
      </View>

      {error ? (
        <View style={styles.errorBanner}>
          <Ionicons name="alert-circle-outline" size={18} color={COLORS.danger} />
          <Text style={styles.errorBannerText}>{error}</Text>
          <TouchableOpacity onPress={() => { setError(''); webViewRef.current?.injectJavaScript?.('openCheckout(); true;'); }}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <View style={styles.webViewWrap}>
        <WebView
          ref={webViewRef}
          source={{ html, baseUrl: 'https://checkout.razorpay.com' }}
          originWhitelist={['*']}
          javaScriptEnabled
          domStorageEnabled
          sharedCookiesEnabled
          thirdPartyCookiesEnabled
          setSupportMultipleWindows={false}
          mixedContentMode="always"
          onLoadEnd={() => setLoading(false)}
          onMessage={onMessage}
          onShouldStartLoadWithRequest={handleShouldStart}
          startInLoadingState
          renderLoading={() => (
            <View style={styles.loader}>
              <ActivityIndicator size="large" color={COLORS.navy} />
              <Text style={styles.loaderText}>Loading Razorpay...</Text>
            </View>
          )}
        />
      </View>

      {(loading || verifying) ? (
        <View style={styles.overlay} pointerEvents="auto">
          <ActivityIndicator size="large" color={COLORS.white} />
          <Text style={styles.overlayText}>{verifying ? 'Verifying payment...' : 'Preparing checkout...'}</Text>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F0F6FF',
    marginRight: 12,
  },
  headerTextWrap: {
    flex: 1,
  },
  headerTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: '900',
  },
  headerSub: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 2,
  },
  webViewWrap: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  loader: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.bg,
  },
  loaderText: {
    marginTop: 12,
    color: COLORS.muted,
    fontWeight: '700',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(6, 30, 84, 0.72)',
  },
  overlayText: {
    color: COLORS.white,
    marginTop: 12,
    fontWeight: '900',
    fontSize: 15,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#FDECEC',
    borderBottomWidth: 1,
    borderBottomColor: '#F7C7C7',
  },
  errorBannerText: {
    flex: 1,
    color: COLORS.danger,
    fontWeight: '700',
    fontSize: 12,
  },
  retryText: {
    color: COLORS.navy,
    fontWeight: '900',
  },
  webFallbackCard: {
    margin: 18,
    padding: 24,
    borderRadius: 18,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  webTitle: {
    marginTop: 12,
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '900',
  },
  mutedText: {
    color: COLORS.muted,
    textAlign: 'center',
    marginTop: 8,
  },
  errorText: {
    color: COLORS.danger,
    textAlign: 'center',
    marginTop: 8,
    fontWeight: '700',
  },
});
