import crypto from 'node:crypto';
import axios from 'axios';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const RAZORPAY_API_BASE = 'https://api.razorpay.com/v1';

export function isRazorpayConfigured() {
  return Boolean(
    env.razorpayKeyId &&
      env.razorpayKeySecret &&
      !env.razorpayKeyId.includes('your-key-id') &&
      !env.razorpayKeySecret.includes('your-razorpay-key-secret')
  );
}

function getRazorpayAuthHeader() {
  const credentials = Buffer.from(`${env.razorpayKeyId}:${env.razorpayKeySecret}`).toString('base64');
  return `Basic ${credentials}`;
}

function safeHexCompare(expectedHex, actualHex) {
  if (!expectedHex || !actualHex) return false;
  const expectedBuf = Buffer.from(String(expectedHex), 'utf8');
  const actualBuf = Buffer.from(String(actualHex), 'utf8');
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function verifyRazorpaySignature({
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
  keySecret = env.razorpayKeySecret,
}) {
  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature || !keySecret) {
    return false;
  }
  const body = `${razorpayOrderId}|${razorpayPaymentId}`;
  const expected = crypto.createHmac('sha256', keySecret).update(body).digest('hex');
  return safeHexCompare(expected, razorpaySignature);
}

export function verifyRazorpayWebhookSignature(
  rawBody,
  signatureHeader,
  webhookSecret = env.razorpayWebhookSecret
) {
  if (!rawBody || !signatureHeader || !webhookSecret) {
    return false;
  }
  const payload = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody), 'utf8');
  const expected = crypto.createHmac('sha256', webhookSecret).update(payload).digest('hex');
  return safeHexCompare(expected, signatureHeader);
}

export async function createRazorpayOrder({
  amountPaise,
  currency = 'INR',
  receipt,
  notes = {},
}) {
  if (!isRazorpayConfigured()) {
    throw new AppError(
      'Razorpay payment gateway is not configured on the server. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.',
      503,
      'RAZORPAY_NOT_CONFIGURED'
    );
  }

  try {
    const res = await axios.post(
      `${RAZORPAY_API_BASE}/orders`,
      {
        amount: amountPaise,
        currency,
        receipt,
        payment_capture: 1,
        notes,
      },
      {
        headers: {
          Authorization: getRazorpayAuthHeader(),
          'Content-Type': 'application/json',
        },
        timeout: 15000,
      }
    );
    return res.data;
  } catch (err) {
    const msg =
      err.response?.data?.error?.description ||
      err.message ||
      'Unable to create Razorpay order.';
    throw new AppError(msg, err.response?.status || 502, 'RAZORPAY_ORDER_FAILED');
  }
}

export async function fetchRazorpayPayment(paymentId) {
  if (!isRazorpayConfigured()) {
    throw new AppError(
      'Razorpay payment gateway is not configured on the server.',
      503,
      'RAZORPAY_NOT_CONFIGURED'
    );
  }

  try {
    const res = await axios.get(`${RAZORPAY_API_BASE}/payments/${encodeURIComponent(paymentId)}`, {
      headers: {
        Authorization: getRazorpayAuthHeader(),
      },
      timeout: 15000,
    });
    return res.data;
  } catch (err) {
    const msg =
      err.response?.data?.error?.description ||
      err.message ||
      'Unable to verify payment status with Razorpay.';
    throw new AppError(msg, err.response?.status || 502, 'RAZORPAY_FETCH_FAILED');
  }
}

export async function captureRazorpayPayment(paymentId, amountPaise, currency = 'INR') {
  try {
    const res = await axios.post(
      `${RAZORPAY_API_BASE}/payments/${encodeURIComponent(paymentId)}/capture`,
      { amount: amountPaise, currency },
      {
        headers: {
          Authorization: getRazorpayAuthHeader(),
          'Content-Type': 'application/json',
        },
        timeout: 15000,
      }
    );
    return res.data;
  } catch (err) {
    const msg =
      err.response?.data?.error?.description ||
      err.message ||
      'Unable to capture Razorpay payment.';
    throw new AppError(msg, err.response?.status || 502, 'RAZORPAY_CAPTURE_FAILED');
  }
}
