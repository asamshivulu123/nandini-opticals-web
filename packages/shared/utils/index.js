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

function formatEyeBlock(eyeData, includeValues) {
  if (!includeValues || !eyeData) {
    return ['SPH: Shared privately with store', 'CYL: -', 'AXIS: -', 'ADD: -', 'PD: -'].join('\n');
  }
  return [
    `SPH: ${eyeData.sph ?? '-'}`,
    `CYL: ${eyeData.cyl ?? '-'}`,
    `AXIS: ${eyeData.axis ?? '-'}`,
    `ADD: ${eyeData.add ?? '-'}`,
    `PD: ${eyeData.pd ?? '-'}`,
  ].join('\n');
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
    `Lens Type: ${item.lensTypeName || 'Standard / Frame Only'}`,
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
  return [
    `Check out this frame at Nandini Opticals (Sircilla):`,
    `${product.name}${product.brandName ? ` by ${product.brandName}` : ''}`,
    `Price: ${formatINR(product.discountedPrice ?? product.originalPrice)}`,
    productUrl,
  ].join('\n');
}
