import { Platform } from 'react-native';

function loadRazorpayScript() {
  if (Platform.OS !== 'web') {
    return Promise.resolve(false);
  }

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(false);
  }

  if (window.Razorpay) {
    return Promise.resolve(true);
  }

  return new Promise(resolve => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function getOrderId(order = {}) {
  return order.orderId || order.razorpayOrderId || order.id || '';
}

export async function openRazorpayCheckout(order = {}, customer = {}) {
  const orderId = getOrderId(order);

  if (!orderId) {
    return { ok: false, message: 'Razorpay order id missing.' };
  }

  if (Platform.OS !== 'web') {
    return {
      ok: false,
      requiresInAppCheckout: true,
      orderId,
      message: 'Use the RazorpayCheckout screen for Android/iOS so checkout opens inside the app.',
    };
  }

  if (!order.keyId || !String(order.keyId).startsWith('rzp_test_')) {
    return {
      ok: false,
      message: 'Razorpay key is not loaded from backend. Add RAZORPAY_KEY_ID in backend/.env and restart backend.',
    };
  }

  const loaded = await loadRazorpayScript();
  if (!loaded || !window.Razorpay) {
    return {
      ok: false,
      message: 'Unable to load Razorpay checkout. Please check internet connection and try again.',
    };
  }

  return new Promise(resolve => {
    const options = {
      key: order.keyId,
      amount: order.amountInPaise,
      currency: order.currency || 'INR',
      name: 'Aurov Realty',
      description: 'Test booking payment',
      order_id: orderId,
      prefill: {
        name: customer.name || order.customerName || '',
        email: customer.email || order.customerEmail || '',
        contact: customer.phone || customer.mobile || order.customerPhone || '',
      },
      notes: {
        bookingId: order.bookingId || '',
        ventureName: order.ventureName || '',
        unitNumber: order.unitNumber || '',
      },
      theme: {
        color: '#07337F',
      },
      handler(response) {
        resolve({ ok: true, response, orderId });
      },
      modal: {
        ondismiss() {
          resolve({ ok: false, dismissed: true, message: 'Razorpay checkout was closed.' });
        },
      },
    };

    const checkout = new window.Razorpay(options);
    checkout.on('payment.failed', response => {
      resolve({
        ok: false,
        failed: true,
        message: response?.error?.description || 'Razorpay payment failed.',
        response,
      });
    });
    checkout.open();
  });
}
