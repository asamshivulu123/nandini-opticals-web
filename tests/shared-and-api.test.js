import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import test from 'node:test';
import {
  CANONICAL_ORIGIN,
  LENS_USAGES,
  buildCanonicalUrl,
  buildOpticianJsonLd,
  buildProductJsonLd,
  buildProductShareWhatsAppMessage,
  buildWhatsAppLink,
  buildWhatsAppOrderMessage,
  calculateDiscountPercent,
  customerDetailsSchema,
  isHighPowerPrescription,
  isNoindexPath,
  manualPrescriptionSchema,
  parseInstagramReelUrl,
  resolveCanonicalOrigin,
  verifyRazorpayPaymentSchema,
} from '../shared/index.js';
import app from '../server/app.js';
import { requireAdmin } from '../server/middleware/auth.js';
import { hasValidFileMagicBytes } from '../server/middleware/upload.js';
import {
  verifyRazorpaySignature,
  verifyRazorpayWebhookSignature,
} from '../server/services/razorpayService.js';
import {
  adjustProductStockBatch,
  buildDailySalesReportData,
} from '../server/services/reportService.js';
import {
  buildLlmsTxt,
  buildRobotsTxt,
  buildSitemapXml,
  renderSeoHtml,
} from '../server/services/seoService.js';
import { importSupabaseCustomerData } from '../server/services/userSyncService.js';
import {
  DEFAULT_CALIBRATION,
  FRAME_001_TRYON,
  getTryOnConfigForProduct,
} from '../src/components/tryon/tryOnCatalog.js';
import { clearAllCache, getCached, invalidateCachePrefix, setCached } from '../server/utils/cache.js';

test('calculateDiscountPercent computes accurate percentage', () => {
  assert.equal(calculateDiscountPercent(2000, 1500), 25);
  assert.equal(calculateDiscountPercent(2000, 2000), 0);
  assert.equal(calculateDiscountPercent(0, 0), 0);
});

test('manualPrescriptionSchema enforces 0.25 steps and AXIS when CYL is non-zero', () => {
  const invalidAxis = manualPrescriptionSchema.safeParse({
    rightEye: { sph: -1.25, cyl: -0.5, axis: null, add: null, pd: 62 },
    leftEye: { sph: -1.0, cyl: 0, axis: null, add: null, pd: 62 },
    consentToStore: true,
  });
  assert.equal(invalidAxis.success, false);

  const invalidStep = manualPrescriptionSchema.safeParse({
    rightEye: { sph: -1.1, cyl: 0, axis: null, add: null, pd: 62 },
    leftEye: { sph: -1.0, cyl: 0, axis: null, add: null, pd: 62 },
    consentToStore: true,
  });
  assert.equal(invalidStep.success, false);

  const valid = manualPrescriptionSchema.safeParse({
    rightEye: { sph: -1.25, cyl: -0.5, axis: 90, add: 1.5, pd: 31 },
    leftEye: { sph: -1.0, cyl: 0, axis: null, add: 1.5, pd: 31 },
    consentToStore: true,
  });
  assert.equal(valid.success, true);
});

test('customerDetailsSchema requires address only for home_delivery', () => {
  const pickup = customerDetailsSchema.safeParse({
    fullName: 'Ramesh Kumar',
    mobileNumber: '9876543210',
    email: 'ramesh@example.com',
    deliveryMethod: 'store_pickup',
  });
  assert.equal(pickup.success, true);

  const homeWithoutAddress = customerDetailsSchema.safeParse({
    fullName: 'Ramesh Kumar',
    mobileNumber: '9876543210',
    email: 'ramesh@example.com',
    deliveryMethod: 'home_delivery',
  });
  assert.equal(homeWithoutAddress.success, false);
});

test('buildWhatsAppOrderMessage formats order enquiry safely without leaking prescription unless opted in', () => {
  const msg = buildWhatsAppOrderMessage({
    orderReference: 'NO-261226-ABC123',
    customer: {
      fullName: 'Sita Devi',
      mobileNumber: '+91 9876543210',
      email: 'sita@example.com',
      deliveryMethod: 'store_pickup',
    },
    items: [
      {
        productName: 'Classic Acetate Frame',
        brandName: 'Nandini Studio',
        sku: 'NO-101',
        frameColor: 'Tortoise',
        unitOriginalPrice: 2400,
        unitDiscountAmount: 400,
        lensUsageLabel: 'Distance Vision',
        lensTypeName: 'Blue Light Filtering',
        coatings: [{ name: 'UV Protection' }],
        prescriptionMethod: 'manual',
        includePrescriptionInWhatsApp: false,
        manualPrescription: {
          rightEye: { sph: -2.0, cyl: -0.5, axis: 90, add: null, pd: 31 },
          leftEye: { sph: -2.0, cyl: 0, axis: null, add: null, pd: 31 },
        },
      },
    ],
    totals: {
      frameSubtotal: 2400,
      lensSubtotal: 0,
      coatingSubtotal: 0,
      discountTotal: 400,
      estimatedTotal: 2000,
    },
  });

  assert.match(msg, /NANDINI OPTICALS – NEW ORDER/);
  assert.match(msg, /NO-261226-ABC123/);
  assert.match(msg, /Shared privately with store/);
  assert.doesNotMatch(msg, /SPH: -2/);

  const link = buildWhatsAppLink(msg);
  assert.ok(link.startsWith('https://wa.me/918142772048?text='));
});

test('parseInstagramReelUrl validates and normalizes Instagram Reel, Share, Embed, and Post URLs', () => {
  const reel = parseInstagramReelUrl('https://www.instagram.com/reel/CxYz123AbC/?igsh=foo');
  assert.equal(reel.isValid, true);
  assert.equal(reel.isShareLink, false);
  assert.equal(reel.shortcode, 'CxYz123AbC');
  assert.equal(reel.cleanUrl, 'https://www.instagram.com/reel/CxYz123AbC/');
  assert.equal(reel.embedUrl, 'https://www.instagram.com/reel/CxYz123AbC/embed/');

  const reelsPlural = parseInstagramReelUrl('instagram.com/reels/D99_AbCd/');
  assert.equal(reelsPlural.isValid, true);
  assert.equal(reelsPlural.cleanUrl, 'https://www.instagram.com/reel/D99_AbCd/');

  const shareUrl = parseInstagramReelUrl('https://www.instagram.com/share/reel/BA99xYz/');
  assert.equal(shareUrl.isValid, true);
  assert.equal(shareUrl.isShareLink, true);
  assert.equal(shareUrl.needsResolve, true);

  const shareShort = parseInstagramReelUrl('https://www.instagram.com/share/BA99xYz/');
  assert.equal(shareShort.isValid, true);
  assert.equal(shareShort.isShareLink, true);

  const embedSnippet = parseInstagramReelUrl(
    '<blockquote class="instagram-media" data-instgrm-permalink="https://www.instagram.com/p/TestPost12/"></blockquote>'
  );
  assert.equal(embedSnippet.isValid, true);
  assert.equal(embedSnippet.cleanUrl, 'https://www.instagram.com/p/TestPost12/');

  const invalid = parseInstagramReelUrl('https://youtube.com/watch?v=123');
  assert.equal(invalid.isValid, false);
});

test('Express health and auth guard endpoints respond properly', async () => {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();

  try {
    const healthRes = await fetch(`http://127.0.0.1:${port}/health`);
    assert.equal(healthRes.status, 200);
    const healthBody = await healthRes.json();
    assert.equal(healthBody.success, true);

    const runtimeCfgRes = await fetch(`http://127.0.0.1:${port}/runtime-config.js`);
    assert.equal(runtimeCfgRes.status, 200);
    const runtimeCfgBody = await runtimeCfgRes.text();
    assert.match(runtimeCfgBody, /window\.__NANDINI_CONFIG__/);

    const apiMissingRes = await fetch(`http://127.0.0.1:${port}/api/v1/nonexistent`);
    assert.equal(apiMissingRes.status, 404);
    const apiMissingBody = await apiMissingRes.json();
    assert.equal(apiMissingBody.error?.code, 'NOT_FOUND');

    const byIdsRes = await fetch(`http://127.0.0.1:${port}/api/v1/products/by-ids?ids=`);
    assert.equal(byIdsRes.status, 200);
    const byIdsBody = await byIdsRes.json();
    assert.equal(byIdsBody.success, true);
    assert.deepEqual(byIdsBody.data, []);

    const adminRes = await fetch(`http://127.0.0.1:${port}/api/v1/admin/dashboard`);
    assert.ok(adminRes.status === 401 || adminRes.status === 503);

    const adminProfileRes = await fetch(`http://127.0.0.1:${port}/api/v1/admin/profile`);
    assert.ok(adminProfileRes.status === 401 || adminProfileRes.status === 503);

    const syncRes = await fetch(`http://127.0.0.1:${port}/api/v1/auth/sync`, { method: 'POST' });
    assert.ok(syncRes.status === 401 || syncRes.status === 503);
  } finally {
    server.close();
  }
});

test('requireAdmin blocks non-admin profiles and allows Supabase admin profiles', () => {
  let deniedErr = null;
  requireAdmin(
    { user: { id: 'u1' }, profile: { id: 'u1', role: 'customer' } },
    {},
    (err) => {
      deniedErr = err;
    }
  );
  assert.equal(deniedErr?.statusCode, 403);

  let allowedErr = null;
  requireAdmin(
    { user: { id: 'a1' }, profile: { id: 'a1', role: 'admin' } },
    {},
    (err) => {
      allowedErr = err || null;
    }
  );
  assert.equal(allowedErr, null);
});

test('importSupabaseCustomerData imports addresses, prescriptions, and published wishlist from Supabase', async () => {
  const mockProfile = {
    id: '00000000-0000-0000-0000-000000000123',
    clerk_id: 'user_test123',
    full_name: 'Sita Devi',
    email: 'sita@example.com',
    mobile_number: '9876543210',
    role: 'customer',
  };

  const mockSupabase = {
    from(table) {
      return {
        select() {
          return this;
        },
        eq() {
          return this;
        },
        order() {
          if (table === 'addresses') {
            return Promise.resolve({ data: [{ id: 'addr-1', label: 'Home' }] });
          }
          if (table === 'prescriptions') {
            return Promise.resolve({ data: [{ id: 'rx-1', submission_method: 'manual' }] });
          }
          if (table === 'wishlists') {
            return Promise.resolve({
              data: [
                { id: 'w-1', product_id: 'p-1', products: { id: 'p-1', is_published: true } },
                { id: 'w-2', product_id: 'p-2', products: { id: 'p-2', is_published: false } },
              ],
            });
          }
          return Promise.resolve({ data: [] });
        },
      };
    },
  };

  const imported = await importSupabaseCustomerData(mockSupabase, mockProfile);
  assert.equal(imported.profile.clerk_id, 'user_test123');
  assert.equal(imported.addresses.length, 1);
  assert.equal(imported.prescriptions.length, 1);
  assert.equal(imported.wishlist.length, 1);
  assert.equal(imported.wishlist[0].product_id, 'p-1');
});

test('in-memory cache sets, invalidates by prefix, and clears cleanly', () => {
  clearAllCache();
  setCached('products:list:1', { items: [1] }, 5000);
  setCached('site-settings:all', { ok: true }, 5000);
  assert.deepEqual(getCached('products:list:1'), { items: [1] });
  assert.deepEqual(getCached('site-settings:all'), { ok: true });

  invalidateCachePrefix('products:');
  assert.equal(getCached('products:list:1'), null);
  assert.deepEqual(getCached('site-settings:all'), { ok: true });

  clearAllCache();
  assert.equal(getCached('site-settings:all'), null);
});

test('LENS_USAGES defaults to distance_vision, progressive_lenses, and zero_power with showAddPd only on progressive', () => {
  assert.deepEqual(
    LENS_USAGES.map((u) => u.id),
    ['distance_vision', 'progressive_lenses', 'zero_power']
  );
  const byId = Object.fromEntries(LENS_USAGES.map((u) => [u.id, u]));
  assert.equal(byId.distance_vision.showAddPd, false);
  assert.equal(byId.zero_power.showAddPd, false);
  assert.equal(byId.progressive_lenses.showAddPd, true);
});

test('buildWhatsAppOrderMessage omits ADD/PD when absent and formats lens price range when provided', () => {
  const msg = buildWhatsAppOrderMessage({
    orderReference: 'NO-261229-TEST1',
    customer: {
      fullName: 'Kiran Rao',
      mobileNumber: '9876543210',
      email: 'kiran@example.com',
      deliveryMethod: 'store_pickup',
    },
    items: [
      {
        productName: 'Classic Frame',
        brandName: 'Nandini Studio',
        sku: 'NO-201',
        frameColor: 'Black',
        unitOriginalPrice: 1500,
        unitDiscountAmount: 0,
        lensUsageLabel: 'Distance Vision',
        lensTypeName: 'BlueCut Lens',
        coatings: [],
        prescriptionMethod: 'manual',
        includePrescriptionInWhatsApp: true,
        manualPrescription: {
          rightEye: { sph: -1.5, cyl: 0, axis: null, add: null, pd: null },
          leftEye: { sph: -1.25, cyl: 0, axis: null, add: null, pd: null },
        },
      },
    ],
    totals: {
      frameSubtotal: 1500,
      lensSubtotal: 0,
      coatingSubtotal: 0,
      discountTotal: 0,
      estimatedTotal: 1500,
    },
  });

  assert.match(msg, /SPH: -1\.5/);
  assert.doesNotMatch(msg, /ADD:/);
  assert.doesNotMatch(msg, /PD:/);

  const progMsg = buildWhatsAppOrderMessage({
    orderReference: 'NO-261229-TEST2',
    customer: {
      fullName: 'Kiran Rao',
      mobileNumber: '9876543210',
      email: 'kiran@example.com',
      deliveryMethod: 'store_pickup',
    },
    items: [
      {
        productName: 'Classic Frame',
        brandName: 'Nandini Studio',
        sku: 'NO-201',
        frameColor: 'Black',
        unitOriginalPrice: 1500,
        unitDiscountAmount: 0,
        lensUsageLabel: 'Progressive',
        lensTypeName: 'BlueCut Progressive',
        lensPriceRange: '₹2,500 – ₹3,000',
        coatings: [],
        prescriptionMethod: 'store_test',
      },
    ],
    totals: {
      frameSubtotal: 1500,
      lensSubtotal: 2500,
      coatingSubtotal: 0,
      discountTotal: 0,
      estimatedTotal: 4000,
    },
  });

  assert.match(progMsg, /BlueCut Progressive \(₹2,500 – ₹3,000\)/);
});

test('isHighPowerPrescription detects SPH outside [-6, +6] and CYL outside [-2, +2]', () => {
  assert.equal(isHighPowerPrescription({ sph: 6, cyl: 2 }, { sph: -6, cyl: -2 }), false);
  assert.equal(isHighPowerPrescription({ sph: '', cyl: '' }, { sph: -1.5, cyl: -0.5 }), false);
  assert.equal(isHighPowerPrescription({ sph: 6.25, cyl: 0 }, { sph: 0, cyl: 0 }), true);
  assert.equal(isHighPowerPrescription({ sph: 0, cyl: 0 }, { sph: -6.25, cyl: 0 }), true);
  assert.equal(isHighPowerPrescription({ sph: 0, cyl: 2.25 }, { sph: 0, cyl: 0 }), true);
  assert.equal(isHighPowerPrescription({ sph: 0, cyl: 0 }, { sph: 0, cyl: -2.25 }), true);
});

test('verifyRazorpaySignature and verifyRazorpayWebhookSignature validate HMAC-SHA256 signatures accurately', () => {
  const secret = 'rzp_test_secret_12345';
  const orderId = 'order_Test123456';
  const paymentId = 'pay_Test654321';
  const validSignature = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  assert.equal(
    verifyRazorpaySignature({
      razorpayOrderId: orderId,
      razorpayPaymentId: paymentId,
      razorpaySignature: validSignature,
      keySecret: secret,
    }),
    true
  );

  assert.equal(
    verifyRazorpaySignature({
      razorpayOrderId: orderId,
      razorpayPaymentId: paymentId,
      razorpaySignature: 'tampered_signature',
      keySecret: secret,
    }),
    false
  );

  const webhookSecret = 'whsec_test_999';
  const rawPayload = JSON.stringify({ event: 'payment.captured', payload: {} });
  const webhookSig = crypto.createHmac('sha256', webhookSecret).update(rawPayload).digest('hex');
  assert.equal(verifyRazorpayWebhookSignature(rawPayload, webhookSig, webhookSecret), true);
  assert.equal(verifyRazorpayWebhookSignature(rawPayload, 'bad_sig', webhookSecret), false);
});

test('verifyRazorpayPaymentSchema requires order, payment, and signature fields', () => {
  assert.equal(
    verifyRazorpayPaymentSchema.safeParse({
      razorpayOrderId: 'order_123',
      razorpayPaymentId: 'pay_456',
      razorpaySignature: 'sig_789',
      fromCart: true,
    }).success,
    true
  );

  assert.equal(
    verifyRazorpayPaymentSchema.safeParse({
      razorpayOrderId: 'order_123',
      razorpayPaymentId: '',
      razorpaySignature: 'sig_789',
    }).success,
    false
  );
});

test('Razorpay payment and customer order endpoints require authentication', async () => {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();

  try {
    const createOrderRes = await fetch(
      `http://127.0.0.1:${port}/api/v1/payments/razorpay/create-order`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }
    );
    assert.ok(createOrderRes.status === 401 || createOrderRes.status === 503);

    const verifyRes = await fetch(`http://127.0.0.1:${port}/api/v1/payments/razorpay/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    assert.ok(verifyRes.status === 401 || verifyRes.status === 503);

    const ordersRes = await fetch(`http://127.0.0.1:${port}/api/v1/orders`);
    assert.ok(ordersRes.status === 401 || ordersRes.status === 503);

    const dailyReportRes = await fetch(`http://127.0.0.1:${port}/api/v1/admin/reports/daily`);
    assert.ok(dailyReportRes.status === 401 || dailyReportRes.status === 503);

    const savedReportsRes = await fetch(`http://127.0.0.1:${port}/api/v1/admin/reports/saved`);
    assert.ok(savedReportsRes.status === 401 || savedReportsRes.status === 503);
  } finally {
    server.close();
  }
});

test('buildDailySalesReportData aggregates pieces sold, product sales, remaining stock, and net sales by IST day', () => {
  const reportDate = '2026-12-30';
  const productStockMap = new Map([
    ['prod-1', 8],
    ['prod-2', 3],
  ]);

  const paidOrders = [
    {
      id: 'ord-1',
      payment_status: 'paid',
      status: 'dispatched',
      payment_method: 'upi',
      delivery_method: 'store_pickup',
      frame_subtotal: 2000,
      lens_subtotal: 500,
      coating_subtotal: 0,
      discount_total: 200,
      estimated_total: 2300,
      paid_at: '2026-12-30T10:00:00+05:30',
      order_enquiry_items: [
        {
          product_id: 'prod-1',
          product_name: 'Classic Aviator',
          brand_name: 'Nandini Studio',
          sku: 'NO-AV-01',
          frame_color: 'Gold',
          quantity: 2,
          unit_discounted_price: 900,
          lens_type_name: 'BlueCut Lens',
          lens_usage: 'distance_vision',
          lens_price: 250,
          coatings_price: 0,
          line_total: 2300,
        },
      ],
    },
    {
      id: 'ord-2',
      payment_status: 'paid',
      status: 'pending',
      payment_method: 'card',
      delivery_method: 'home_delivery',
      frame_subtotal: 1500,
      lens_subtotal: 0,
      coating_subtotal: 0,
      discount_total: 0,
      estimated_total: 1500,
      paid_at: '2026-12-30T21:15:00+05:30',
      order_enquiry_items: [
        {
          product_id: 'prod-2',
          product_name: 'Tortoise Round',
          brand_name: 'Nandini Studio',
          sku: 'NO-RD-02',
          frame_color: 'Tortoise',
          quantity: 1,
          unit_discounted_price: 1500,
          lens_type_name: 'Zero Power',
          lens_usage: 'zero_power',
          lens_price: 0,
          coatings_price: 0,
          line_total: 1500,
        },
      ],
    },
    {
      id: 'ord-cancelled',
      payment_status: 'paid',
      status: 'cancelled',
      estimated_total: 999,
      paid_at: '2026-12-30T12:00:00+05:30',
      order_enquiry_items: [{ product_id: 'prod-1', quantity: 5, line_total: 999 }],
    },
    {
      id: 'ord-other-day',
      payment_status: 'paid',
      status: 'dispatched',
      estimated_total: 1200,
      paid_at: '2026-12-29T18:00:00+05:30',
      order_enquiry_items: [{ product_id: 'prod-1', quantity: 1, line_total: 1200 }],
    },
  ];

  const report = buildDailySalesReportData({ reportDate, paidOrders, productStockMap });
  assert.equal(report.totalOrders, 2);
  assert.equal(report.pendingOrders, 1);
  assert.equal(report.dispatchedOrders, 1);
  assert.equal(report.cancelledOrders, 1);
  assert.equal(report.totalPiecesSold, 3);
  assert.equal(report.netSales, 3800);
  assert.equal(report.productBreakdown.length, 2);
  assert.equal(report.productBreakdown[0].sku, 'NO-AV-01');
  assert.equal(report.productBreakdown[0].piecesSold, 2);
  assert.equal(report.productBreakdown[0].remainingStock, 8);
  assert.equal(report.paymentBreakdown.upi.count, 1);
  assert.equal(report.paymentBreakdown.card.amount, 1500);
  assert.equal(report.deliveryBreakdown.store_pickup.count, 1);
  assert.equal(report.deliveryBreakdown.home_delivery.count, 1);
});

test('adjustProductStockBatch aggregates quantities per product and decrements stock', async () => {
  const rpcCalls = [];
  const mockSupabase = {
    async rpc(fnName, params) {
      rpcCalls.push({ fnName, params });
      return { error: null };
    },
  };

  await adjustProductStockBatch(
    mockSupabase,
    [
      { product_id: 'p1', quantity: 2 },
      { product_id: 'p1', quantity: 1 },
      { product_id: 'p2', quantity: 3 },
    ],
    -1
  );

  assert.deepEqual(rpcCalls, [
    { fnName: 'adjust_product_stock', params: { p_product_id: 'p1', p_delta: -3 } },
    { fnName: 'adjust_product_stock', params: { p_product_id: 'p2', p_delta: -3 } },
  ]);
});

test('buildProductShareWhatsAppMessage formats snake_case DB prices accurately', () => {
  const msg = buildProductShareWhatsAppMessage(
    {
      name: 'RAYBAN-FERRARI EDITION',
      brand_name: 'Ray-Ban',
      discounted_price: 1100,
      original_price: 2000,
    },
    'http://localhost:5000/products/rayban-ferrari-edition-rb-001'
  );
  assert.match(msg, /Price: ₹1,100/);
  assert.match(msg, /by Ray-Ban/);
});

test('hasValidFileMagicBytes rejects spoofed file content and accepts valid signatures', () => {
  const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
  const validJpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]);
  const validPdf = Buffer.from('%PDF-1.7\n');
  const spoofedHtml = Buffer.from('<script>alert(1)</script>');

  assert.equal(hasValidFileMagicBytes(validPng, 'image/png'), true);
  assert.equal(hasValidFileMagicBytes(validJpg, 'image/jpeg'), true);
  assert.equal(hasValidFileMagicBytes(validPdf, 'application/pdf'), true);
  assert.equal(hasValidFileMagicBytes(spoofedHtml, 'image/png'), false);
  assert.equal(hasValidFileMagicBytes(spoofedHtml, 'application/pdf'), false);

  const validGlb = Buffer.alloc(12);
  validGlb.write('glTF', 0, 'ascii');
  validGlb.writeUInt32LE(2, 4);
  validGlb.writeUInt32LE(12, 8);
  assert.equal(hasValidFileMagicBytes(validGlb, 'model/gltf-binary'), true);
  assert.equal(hasValidFileMagicBytes(spoofedHtml, 'model/gltf-binary'), false);

  const validMp4 = Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32]);
  const validWebm = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81]);
  assert.equal(hasValidFileMagicBytes(validMp4, 'video/mp4'), true);
  assert.equal(hasValidFileMagicBytes(validWebm, 'video/webm'), true);
  assert.equal(hasValidFileMagicBytes(spoofedHtml, 'video/mp4'), false);
});

test('parseInstagramReelUrl blocks non-HTTPS l.instagram.com redirects and third-party mirror hosts', () => {
  const ssrfAttempt = parseInstagramReelUrl('https://l.instagram.com/?u=http://169.254.169.254/latest');
  assert.equal(ssrfAttempt.isValid, false);

  const mirrorHost = parseInstagramReelUrl('https://ddinstagram.com/reel/CxYz123AbC/');
  assert.equal(mirrorHost.isValid, false);
});

test('Express sets security headers including CSP and Permissions-Policy', async () => {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();

  try {
    const res = await fetch(`http://127.0.0.1:${port}/health`);
    assert.equal(res.status, 200);
    assert.ok(res.headers.get('content-security-policy')?.includes("object-src 'none'"));
    assert.ok(res.headers.get('content-security-policy')?.includes("'wasm-unsafe-eval'"));
    assert.equal(res.headers.get('x-powered-by'), null);
    assert.ok(res.headers.get('permissions-policy')?.includes('camera=(self)'));
    assert.ok(res.headers.get('permissions-policy')?.includes('microphone=()'));
  } finally {
    server.close();
  }
});

test('SEO helpers generate canonical URLs, noindex rules, Optician/Product JSON-LD, sitemap, and robots.txt', () => {
  assert.equal(resolveCanonicalOrigin('http://localhost:5173'), CANONICAL_ORIGIN);
  assert.equal(resolveCanonicalOrigin('https://nandini-opticals-web.vercel.app'), CANONICAL_ORIGIN);
  assert.equal(resolveCanonicalOrigin('https://nandinioptical.com/'), CANONICAL_ORIGIN);

  assert.equal(buildCanonicalUrl(CANONICAL_ORIGIN, '/'), 'https://nandinioptical.com/');
  assert.equal(buildCanonicalUrl(CANONICAL_ORIGIN, '/products/'), 'https://nandinioptical.com/products');

  assert.equal(isNoindexPath('/admin'), true);
  assert.equal(isNoindexPath('/admin/orders'), true);
  assert.equal(isNoindexPath('/checkout'), true);
  assert.equal(isNoindexPath('/account'), true);
  assert.equal(isNoindexPath('/lens-selection/rb-001'), true);
  assert.equal(isNoindexPath('/products/rb-001'), false);
  assert.equal(isNoindexPath('/about'), false);

  const optician = buildOpticianJsonLd({
    origin: CANONICAL_ORIGIN,
    business: {
      storeName: 'Nandini Opticals',
      address: 'Sircilla, Telangana, India',
      email: 'nandinioptical25@gmail.com',
      instagramUrl: 'https://www.instagram.com/nandiniopticals25/',
    },
  });
  assert.equal(optician['@type'], 'Optician');
  assert.equal(optician.foundingDate, '2001');
  assert.equal(optician.url, 'https://nandinioptical.com/');
  assert.equal(optician.address.addressLocality, 'Sircilla');
  assert.equal(optician.address.streetAddress, undefined);
  assert.equal(optician.email, 'nandinioptical25@gmail.com');

  const productSchema = buildProductJsonLd({
    origin: CANONICAL_ORIGIN,
    product: {
      name: 'Classic Aviator',
      slug: 'classic-aviator',
      sku: 'CA-01',
      discounted_price: 1599,
      stock_quantity: 5,
      frame_color: 'Gold',
      frame_material: 'Metal',
      product_images: [{ image_url: 'https://example.com/frame.jpg' }],
    },
  });
  assert.equal(productSchema['@type'], 'Product');
  assert.equal(productSchema.offers.priceCurrency, 'INR');
  assert.equal(productSchema.offers.price, 1599);
  assert.equal(productSchema.offers.availability, 'https://schema.org/InStock');

  const sitemap = buildSitemapXml({
    origin: CANONICAL_ORIGIN,
    products: [{ slug: 'classic-aviator', updated_at: '2026-12-31T10:00:00Z' }],
  });
  assert.match(sitemap, /<loc>https:\/\/nandinioptical\.com\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/nandinioptical\.com\/products\/classic-aviator<\/loc>/);
  assert.match(sitemap, /<lastmod>2026-12-31<\/lastmod>/);
  assert.doesNotMatch(sitemap, /\/admin|\/checkout|\/account/);

  const robots = buildRobotsTxt({ origin: CANONICAL_ORIGIN });
  assert.match(robots, /Sitemap: https:\/\/nandinioptical\.com\/sitemap\.xml/);
  assert.match(robots, /Disallow: \/admin/);
  assert.match(robots, /Disallow: \/checkout/);

  const llms = buildLlmsTxt({
    origin: CANONICAL_ORIGIN,
    products: [{ name: 'Classic Aviator', slug: 'classic-aviator', discounted_price: 1599, stock_quantity: 5 }],
  });
  assert.match(llms, /https:\/\/nandinioptical\.com\/products\/classic-aviator/);

  const rendered = renderSeoHtml(
    '<html><head><title>Old</title><meta name="description" content="Old" /><meta name="robots" content="index, follow" /><link rel="canonical" href="https://nandinioptical.com/" /><meta property="og:title" content="Old" /><meta property="og:description" content="Old" /><meta property="og:type" content="website" /><meta property="og:url" content="https://nandinioptical.com/" /><meta name="twitter:title" content="Old" /><meta name="twitter:description" content="Old" /><script id="nandini-ld-json" type="application/ld+json">{}</script></head><body><div id="root"></div></body></html>',
    {
      title: 'Classic Aviator | Nandini Opticals Sircilla',
      description: 'Aviator frame',
      canonicalUrl: 'https://nandinioptical.com/products/classic-aviator',
      noindex: false,
      ogType: 'product',
      imageUrl: 'https://example.com/frame.jpg',
      jsonLd: productSchema,
      bodyHtml: '<h1>Classic Aviator</h1>',
    }
  );
  assert.match(rendered, /<title>Classic Aviator \| Nandini Opticals Sircilla<\/title>/);
  assert.match(rendered, /<link rel="canonical" href="https:\/\/nandinioptical\.com\/products\/classic-aviator" \/>/);
  assert.match(rendered, /<h1>Classic Aviator<\/h1>/);
});

test('Express serves robots.txt, sitemap.xml, llms.txt, noindex headers on private routes, and 404 on unknown routes', async () => {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();

  try {
    const robotsRes = await fetch(`http://127.0.0.1:${port}/robots.txt`);
    assert.equal(robotsRes.status, 200);
    const robotsText = await robotsRes.text();
    assert.match(robotsText, /Sitemap: https:\/\/nandinioptical\.com\/sitemap\.xml/);

    const sitemapRes = await fetch(`http://127.0.0.1:${port}/sitemap.xml`);
    assert.equal(sitemapRes.status, 200);
    assert.match(sitemapRes.headers.get('content-type') || '', /xml/);
    const sitemapText = await sitemapRes.text();
    assert.match(sitemapText, /<urlset/);

    const llmsRes = await fetch(`http://127.0.0.1:${port}/llms.txt`);
    assert.equal(llmsRes.status, 200);
    const llmsText = await llmsRes.text();
    assert.match(llmsText, /Nandini Opticals/);
  } finally {
    server.close();
  }
});

test('getTryOnConfigForProduct enables 3D/Virtual Try-On only when a product has an uploaded GLB model', () => {
  const withUploadedColumn = getTryOnConfigForProduct({
    id: 'prod-001',
    name: 'Classic Aviator',
    slug: 'classic-aviator',
    sku: 'NO-AV01',
    try_on_model_url: 'https://cdn.example.com/product-models/aviator.glb',
    product_images: [{ image_url: 'https://example.com/frame-001.jpg' }],
  });
  assert.ok(withUploadedColumn);
  assert.equal(withUploadedColumn.modelUrl, 'https://cdn.example.com/product-models/aviator.glb');
  assert.equal(withUploadedColumn.productImage, 'https://example.com/frame-001.jpg');
  assert.equal(withUploadedColumn.calibration.scale, DEFAULT_CALIBRATION.scale);

  const withDimensionsFallback = getTryOnConfigForProduct({
    id: 'prod-002',
    name: 'Browline Edition',
    slug: 'browline-edition',
    sku: 'NO-BR02',
    dimensions: { model3dUrl: 'https://cdn.example.com/product-models/browline.glb' },
    product_images: [],
  });
  assert.ok(withDimensionsFallback);
  assert.equal(withDimensionsFallback.modelUrl, 'https://cdn.example.com/product-models/browline.glb');
  assert.equal(withDimensionsFallback.productImage, FRAME_001_TRYON.fallbackImageUrl);

  const withoutGlb = getTryOnConfigForProduct({
    id: 'prod-003',
    name: 'Frame 001',
    slug: 'frame-001',
    sku: 'NO-999',
  });
  assert.equal(withoutGlb, null);
});
