import { BUSINESS_INFO } from '../constants/index.js';

export function formatINR(value) {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function calculateDiscountPercent(originalPrice, discountedPrice) {
  const orig = Number(originalPrice ?? 0);
  const disc = Number(discountedPrice ?? 0);
  if (orig <= 0 || disc >= orig) return 0;
  return Math.round(((orig - disc) / orig) * 100);
}

export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export function buildWhatsAppLink(message, whatsappDigits = BUSINESS_INFO.whatsappDigits) {
  const cleanDigits = String(whatsappDigits || BUSINESS_INFO.whatsappDigits).replace(/\D/g, '');
  const encoded = encodeURIComponent(message || '');
  return `https://wa.me/${cleanDigits}?text=${encoded}`;
}

export function isOutOfStandardPowerRange(eye) {
  if (!eye || typeof eye !== 'object') return false;
  const hasSph = eye.sph !== '' && eye.sph !== null && eye.sph !== undefined;
  const hasCyl = eye.cyl !== '' && eye.cyl !== null && eye.cyl !== undefined;
  const sphVal = hasSph ? Number(eye.sph) : null;
  const cylVal = hasCyl ? Number(eye.cyl) : null;
  if (sphVal !== null && !Number.isNaN(sphVal) && (sphVal > 6 || sphVal < -6)) {
    return true;
  }
  if (cylVal !== null && !Number.isNaN(cylVal) && (cylVal > 2 || cylVal < -2)) {
    return true;
  }
  return false;
}

export function isHighPowerPrescription(rightEye, leftEye) {
  return isOutOfStandardPowerRange(rightEye) || isOutOfStandardPowerRange(leftEye);
}

function formatEyeBlock(eyeData, includeValues) {
  if (!includeValues || !eyeData) {
    return ['SPH: Shared privately with store', 'CYL: -', 'AXIS: -', 'ADD: -', 'PD: -'].join('\n');
  }
  const lines = [
    `SPH: ${eyeData.sph ?? '-'}`,
    `CYL: ${eyeData.cyl ?? '-'}`,
    `AXIS: ${eyeData.axis ?? '-'}`,
  ];
  if (eyeData.add !== null && eyeData.add !== undefined && eyeData.add !== '') {
    lines.push(`ADD: ${eyeData.add}`);
  }
  if (eyeData.pd !== null && eyeData.pd !== undefined && eyeData.pd !== '') {
    lines.push(`PD: ${eyeData.pd}`);
  }
  return lines.join('\n');
}

/**
 * Generates the exact structured WhatsApp order message required by Nandini Opticals.
 * Respects prescription privacy: avoids including sensitive prescription metrics unless
 * the customer explicitly opted in, and never includes private signed/public URLs.
 */
export function buildWhatsAppOrderMessage(order) {
  const item = order.items?.[0] || {};
  const customer = order.customer || {};
  const addressParts = [
    customer.houseNumber,
    customer.streetLocality,
    customer.cityVillage,
    customer.district,
    customer.pinCode,
  ].filter(Boolean);

  const methodLabels = {
    manual: 'Manual',
    uploaded: 'Uploaded',
    store_test: 'Store Test',
  };

  const prescriptionMethodLabel = methodLabels[item.prescriptionMethod] || 'Store Test';
  const includePrescriptionDetails =
    item.prescriptionMethod === 'manual' && Boolean(item.includePrescriptionInWhatsApp);

  const prescriptionFileStatus =
    item.prescriptionMethod === 'uploaded'
      ? 'Submitted to Store (I will also attach in this WhatsApp chat if needed)'
      : 'Not Submitted';

  const coatingsList =
    item.coatings && item.coatings.length > 0
      ? item.coatings.map((c) => c.name).join(', ')
      : 'None';

  const multiItemNote =
    order.items && order.items.length > 1
      ? `\nAdditional Frames in Cart (${order.items.length - 1}):\n` +
        order.items
          .slice(1)
          .map(
            (extra, idx) =>
              `${idx + 2}. ${extra.productName} (SKU: ${extra.sku}) x${extra.quantity} - ${formatINR(extra.lineTotal)}`
          )
          .join('\n')
      : '';

  const lines = [
    'NANDINI OPTICALS – NEW ORDER',
    '',
    `Order Reference: ${order.orderReference}`,
    '',
    'CUSTOMER DETAILS',
    '',
    `Name: ${customer.fullName || '-'}`,
    `Mobile: ${customer.mobileNumber || '-'}`,
    `Email: ${customer.email || '-'}`,
    '',
    'FRAME DETAILS',
    '',
    `Frame Name: ${item.productName || '-'}`,
    `Brand: ${item.brandName || '-'}`,
    `SKU: ${item.sku || '-'}`,
    `Colour: ${item.frameColor || '-'}`,
    `Frame Price: ${formatINR(item.unitOriginalPrice ?? item.framePrice)}`,
    `Discount: ${formatINR(item.unitDiscountAmount ?? 0)}`,
    '',
    'LENS DETAILS',
    '',
    `Usage: ${item.lensUsageLabel || item.lensUsage || '-'}`,
    `Lens Type: ${item.lensTypeName || 'Standard / Frame Only'}${
      item.lensPriceRange ? ` (${item.lensPriceRange})` : ''
    }`,
    `Coatings: ${coatingsList}`,
    '',
    'PRESCRIPTION DETAILS',
    '',
    `Submission Method: ${prescriptionMethodLabel}`,
    '',
    'Right Eye:',
    formatEyeBlock(item.manualPrescription?.rightEye, includePrescriptionDetails),
    '',
    'Left Eye:',
    formatEyeBlock(item.manualPrescription?.leftEye, includePrescriptionDetails),
    '',
    `Prescription File: ${prescriptionFileStatus}`,
    '',
    'DELIVERY DETAILS',
    '',
    `Delivery Method: ${customer.deliveryMethod === 'home_delivery' ? 'Home Delivery' : 'Store Pickup (Sircilla)'}`,
    `Address: ${addressParts.length ? addressParts.join(', ') : 'Store Pickup'}`,
    `City: ${customer.cityVillage || '-'}`,
    `District: ${customer.district || '-'}`,
    `PIN Code: ${customer.pinCode || '-'}`,
    `Landmark: ${customer.landmark || '-'}`,
    multiItemNote,
    '',
    'ORDER SUMMARY',
    '',
    `Frame Price: ${formatINR(order.totals?.frameSubtotal ?? 0)}`,
    `Lens Price: ${formatINR(order.totals?.lensSubtotal ?? 0)}`,
    `Coating Price: ${formatINR(order.totals?.coatingSubtotal ?? 0)}`,
    `Discount: ${formatINR(order.totals?.discountTotal ?? 0)}`,
    `Estimated Total: ${formatINR(order.totals?.estimatedTotal ?? 0)}`,
    '',
    `Additional Notes: ${customer.additionalInstructions || 'None'}`,
    '',
    'Please confirm my order.',
  ];

  return lines.filter((line) => line !== undefined).join('\n');
}

export function buildAppointmentWhatsAppMessage(appointment) {
  return [
    'NANDINI OPTICALS – EYE TEST APPOINTMENT REQUEST',
    '',
    `Reference: ${appointment.referenceCode || appointment.id}`,
    `Name: ${appointment.customerName}`,
    `Mobile: ${appointment.mobileNumber}`,
    `Preferred Date: ${appointment.appointmentDate}`,
    `Time Slot: ${appointment.slotLabel || appointment.slotTime || '-'}`,
    `Reason for Visit: ${appointment.reason}`,
    `Notes: ${appointment.notes || 'None'}`,
    '',
    'Please confirm my appointment slot.',
  ].join('\n');
}

export function buildContactWhatsAppMessage(contact) {
  return [
    'NANDINI OPTICALS – CUSTOMER ENQUIRY',
    '',
    `Name: ${contact.name}`,
    `Mobile: ${contact.mobileNumber}`,
    `Subject: ${contact.subject}`,
    `Message: ${contact.message}`,
  ].join('\n');
}

export function buildProductShareWhatsAppMessage(product, productUrl) {
  const price =
    product.discounted_price ??
    product.discountedPrice ??
    product.original_price ??
    product.originalPrice ??
    0;
  const brand = product.brand_name || product.brandName;
  return [
    `Check out this frame at Nandini Opticals (Sircilla):`,
    `${product.name}${brand ? ` by ${brand}` : ''}`,
    `Price: ${formatINR(price)}`,
    productUrl,
  ].join('\n');
}

/**
 * Extracts and normalizes an Instagram Reel / Post / TV / Share URL (or embed snippet).
 */
export function parseInstagramReelUrl(rawInput) {
  let trimmed = String(rawInput || '').trim();
  if (!trimmed) {
    return {
      isValid: false,
      isShareLink: false,
      needsResolve: false,
      shortcode: '',
      kind: '',
      cleanUrl: '',
      embedUrl: '',
      inputUrl: '',
    };
  }

  // Extract URL from pasted Instagram embed HTML or text containing a link
  const permalinkMatch = trimmed.match(/data-instgrm-permalink=["']([^"']+)["']/i);
  if (permalinkMatch) {
    trimmed = permalinkMatch[1].trim();
  } else {
    const urlInTextMatch = trimmed.match(
      /https?:\/\/(?:www\.|m\.|l\.)?(?:instagram\.com|instagr\.am|ddinstagram\.com|kkinstagram\.com|vxinstagram\.com)\S+/i
    );
    if (urlInTextMatch) {
      trimmed = urlInTextMatch[0].replace(/["'<>).,;]+$/, '');
    }
  }

  const normalizedInput = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    let parsed = new URL(normalizedInput);
    let host = parsed.hostname.replace(/^(?:www\.|m\.)/i, '').toLowerCase();

    // Unwrap l.instagram.com/?u=<encoded>
    if (host === 'l.instagram.com' && parsed.searchParams.get('u')) {
      parsed = new URL(parsed.searchParams.get('u'));
      host = parsed.hostname.replace(/^(?:www\.|m\.)/i, '').toLowerCase();
    }

    const allowedHosts = new Set([
      'instagram.com',
      'instagr.am',
      'ddinstagram.com',
      'kkinstagram.com',
      'vxinstagram.com',
    ]);

    if (!allowedHosts.has(host)) {
      return {
        isValid: false,
        isShareLink: false,
        needsResolve: false,
        shortcode: '',
        kind: '',
        cleanUrl: '',
        embedUrl: '',
        inputUrl: '',
      };
    }

    // Handle Instagram mobile share links: /share/reel/<token>, /share/p/<token>, /share/<token>
    const shareMatch = parsed.pathname.match(/^\/share\/(?:(reel|reels|p|tv)\/)?([A-Za-z0-9_-]+)/i);
    if (shareMatch) {
      const shareKind = shareMatch[1]
        ? shareMatch[1].toLowerCase() === 'reels'
          ? 'reel'
          : shareMatch[1].toLowerCase()
        : 'reel';
      const token = shareMatch[2];
      const cleanShareUrl = `https://www.instagram.com/share/${shareMatch[1] ? `${shareKind}/` : ''}${token}/`;
      return {
        isValid: true,
        isShareLink: true,
        needsResolve: true,
        shortcode: token,
        kind: shareKind,
        cleanUrl: cleanShareUrl,
        embedUrl: '',
        inputUrl: parsed.toString(),
      };
    }

    // Handle instagr.am/p/<shortcode> or instagram.com/(<user>/)?(reel|reels|p|tv)/<shortcode>
    const match = parsed.pathname.match(/^\/(?:[^/]+\/)?(reel|reels|p|tv)\/([A-Za-z0-9_-]+)/i);
    if (!match) {
      return {
        isValid: false,
        isShareLink: false,
        needsResolve: false,
        shortcode: '',
        kind: '',
        cleanUrl: '',
        embedUrl: '',
        inputUrl: '',
      };
    }

    const rawKind = match[1].toLowerCase();
    const kind = rawKind === 'reels' ? 'reel' : rawKind;
    const shortcode = match[2];
    const cleanUrl = `https://www.instagram.com/${kind}/${shortcode}/`;
    const embedUrl = `https://www.instagram.com/${kind}/${shortcode}/embed/`;

    return {
      isValid: true,
      isShareLink: false,
      needsResolve: false,
      shortcode,
      kind,
      cleanUrl,
      embedUrl,
      inputUrl: parsed.toString(),
    };
  } catch {
    return {
      isValid: false,
      isShareLink: false,
      needsResolve: false,
      shortcode: '',
      kind: '',
      cleanUrl: '',
      embedUrl: '',
      inputUrl: '',
    };
  }
}
