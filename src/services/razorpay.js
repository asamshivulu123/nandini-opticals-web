const RAZORPAY_SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js';

let scriptPromise = null;

/**
 * Dynamically loads the official Razorpay Checkout script once.
 */
export function loadRazorpayScript() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Razorpay checkout is only available in the browser.'));
  }
  if (window.Razorpay) {
    return Promise.resolve(true);
  }
  if (scriptPromise) {
    return scriptPromise;
  }

  scriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${RAZORPAY_SCRIPT_URL}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(true));
      existing.addEventListener('error', () => {
        scriptPromise = null;
        reject(new Error('Unable to load Razorpay payment gateway. Check your internet connection.'));
      });
      return;
    }

    const script = document.createElement('script');
    script.src = RAZORPAY_SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error('Unable to load Razorpay payment gateway. Check your internet connection.'));
    };
    document.body.appendChild(script);
  });

  return scriptPromise;
}

/**
 * Opens the real-time Razorpay payment modal and resolves with the payment
 * response upon authorization/capture, or rejects on failure/dismissal.
 */
export async function openRazorpayCheckout({
  keyId,
  razorpayOrderId,
  amountPaise,
  currency = 'INR',
  orderReference,
  customer,
  onPaymentFailed,
}) {
  await loadRazorpayScript();

  if (!window.Razorpay) {
    throw new Error('Razorpay SDK failed to initialize.');
  }
  if (!keyId) {
    throw new Error('Razorpay Key ID is missing. Configure RAZORPAY_KEY_ID on the server.');
  }

  return new Promise((resolve, reject) => {
    let settled = false;

    const options = {
      key: keyId,
      amount: amountPaise,
      currency,
      name: 'Nandini Opticals',
      description: `Eyewear Order ${orderReference}`,
      image: '/logo.svg',
      order_id: razorpayOrderId,
      prefill: {
        name: customer?.fullName || '',
        email: customer?.email || '',
        contact: customer?.mobileNumber || '',
      },
      notes: {
        order_reference: orderReference,
      },
      theme: {
        color: '#14213D',
      },
      modal: {
        ondismiss: () => {
          if (!settled) {
            settled = true;
            reject(new Error('Payment window was closed before completion. You can retry anytime.'));
          }
        },
      },
      handler: (response) => {
        if (!settled) {
          settled = true;
          resolve(response);
        }
      },
    };

    const rzp = new window.Razorpay(options);
    rzp.on('payment.failed', (failureRes) => {
      const description =
        failureRes?.error?.description ||
        failureRes?.error?.reason ||
        'Payment failed. Please try again.';
      if (typeof onPaymentFailed === 'function') {
        onPaymentFailed(description, failureRes?.error);
      }
      if (!settled) {
        settled = true;
        reject(new Error(description));
      }
    });

    rzp.open();
  });
}
