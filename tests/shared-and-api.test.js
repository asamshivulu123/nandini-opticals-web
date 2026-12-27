import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import {
  buildWhatsAppLink,
  buildWhatsAppOrderMessage,
  calculateDiscountPercent,
  customerDetailsSchema,
  manualPrescriptionSchema,
  parseInstagramReelUrl,
} from '../shared/index.js';
import app from '../server/app.js';
import { requireAdmin } from '../server/middleware/auth.js';
import { importSupabaseCustomerData } from '../server/services/userSyncService.js';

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
