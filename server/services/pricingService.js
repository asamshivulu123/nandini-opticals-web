import { LENS_USAGES, formatINR } from '../../shared/index.js';
import { AppError } from '../utils/AppError.js';

/**
 * Verifies current product prices, stock availability, lens option prices,
 * and coating prices strictly on the backend from authoritative DB records.
 */
export async function calculateAndVerifyOrderItems(supabase, requestedItems, userId = null) {
  const productIds = [...new Set(requestedItems.map((i) => i.productId))];
  const lensOptionIds = [...new Set(requestedItems.map((i) => i.lensOptionId).filter(Boolean))];
  const coatingIds = [...new Set(requestedItems.flatMap((i) => i.coatingIds || []))];
  const prescriptionIds = [...new Set(requestedItems.map((i) => i.prescriptionId).filter(Boolean))];

  if (userId && prescriptionIds.length > 0) {
    const { data: rxRows, error: rxErr } = await supabase
      .from('prescriptions')
      .select('id, user_id')
      .in('id', prescriptionIds);
    if (rxErr) throw new AppError('Failed to verify prescription ownership', 500, 'DB_ERROR');
    const ownedIds = new Set(
      (rxRows || []).filter((r) => r.user_id === userId).map((r) => r.id)
    );
    for (const rxId of prescriptionIds) {
      if (!ownedIds.has(rxId)) {
        throw new AppError('Invalid prescription reference for this account.', 403, 'FORBIDDEN');
      }
    }
  }

  const { data: products, error: prodErr } = await supabase
    .from('products')
    .select('id, name, sku, brand_name, frame_color, original_price, discounted_price, stock_quantity, is_published')
    .in('id', productIds);

  if (prodErr) throw new AppError('Failed to verify product prices', 500, 'DB_ERROR');

  const productMap = new Map((products || []).map((p) => [p.id, p]));

  let lensMap = new Map();
  let lensUsageList = LENS_USAGES;
  let lensPricingMeta = {};

  const [{ data: settingsRows }, lensesRes, coatingsRes] = await Promise.all([
    supabase.from('site_settings').select('key, value').in('key', ['lens_usages', 'lens_pricing_meta']),
    lensOptionIds.length > 0
      ? supabase
          .from('lens_options')
          .select('id, name, slug, additional_price, compatible_usages, is_active')
          .in('id', lensOptionIds)
      : Promise.resolve({ data: [], error: null }),
    coatingIds.length > 0
      ? supabase
          .from('lens_coatings')
          .select('id, name, additional_price, is_active')
          .in('id', coatingIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (lensesRes.error) throw new AppError('Failed to verify lens options', 500, 'DB_ERROR');
  if (coatingsRes.error) throw new AppError('Failed to verify lens coatings', 500, 'DB_ERROR');

  for (const row of settingsRows || []) {
    if (row.key === 'lens_usages' && Array.isArray(row.value?.items) && row.value.items.length > 0) {
      lensUsageList = row.value.items;
    }
    if (row.key === 'lens_pricing_meta' && row.value) {
      lensPricingMeta = row.value;
    }
  }

  lensMap = new Map((lensesRes.data || []).map((l) => [l.id, l]));
  const coatingMap = new Map((coatingsRes.data || []).map((c) => [c.id, c]));

  let frameSubtotal = 0;
  let lensSubtotal = 0;
  let coatingSubtotal = 0;
  let discountTotal = 0;

  const requestedQtyByProduct = new Map();
  for (const reqItem of requestedItems) {
    const qty = Number(reqItem.quantity || 1);
    requestedQtyByProduct.set(
      reqItem.productId,
      (requestedQtyByProduct.get(reqItem.productId) || 0) + qty
    );
  }

  for (const [productId, totalQty] of requestedQtyByProduct.entries()) {
    const product = productMap.get(productId);
    if (!product || !product.is_published) {
      throw new AppError('One or more selected frames are no longer available.', 400, 'PRODUCT_UNAVAILABLE');
    }
    if (product.stock_quantity < totalQty) {
      throw new AppError(
        `Insufficient stock for ${product.name}. Available: ${product.stock_quantity}.`,
        400,
        'OUT_OF_STOCK'
      );
    }
  }

  const verifiedItems = requestedItems.map((reqItem) => {
    const product = productMap.get(reqItem.productId);
    if (!product || !product.is_published) {
      throw new AppError('One or more selected frames are no longer available.', 400, 'PRODUCT_UNAVAILABLE');
    }

    const usageMeta = lensUsageList.find((u) => u.id === reqItem.lensUsage) || LENS_USAGES.find((u) => u.id === reqItem.lensUsage);
    const lensUsageLabel = usageMeta ? usageMeta.defaultLabel || usageMeta.label : reqItem.lensUsage;

    let lensOption = null;
    let lensPrice = 0;
    let lensPriceRange = '';
    if (reqItem.lensOptionId) {
      lensOption = lensMap.get(reqItem.lensOptionId);
      if (!lensOption || !lensOption.is_active) {
        throw new AppError('Selected lens option is unavailable.', 400, 'LENS_UNAVAILABLE');
      }
      if (
        Array.isArray(lensOption.compatible_usages) &&
        lensOption.compatible_usages.length > 0 &&
        !lensOption.compatible_usages.includes(reqItem.lensUsage)
      ) {
        throw new AppError(
          `Lens "${lensOption.name}" is not compatible with "${lensUsageLabel}".`,
          400,
          'LENS_INCOMPATIBLE'
        );
      }
      lensPrice = Number(lensOption.additional_price || 0);
      const meta = lensPricingMeta[lensOption.id] || lensPricingMeta[lensOption.slug];
      if (meta && meta.minPrice != null && meta.maxPrice != null && Number(meta.maxPrice) > Number(meta.minPrice)) {
        lensPriceRange = `${formatINR(meta.minPrice)} – ${formatINR(meta.maxPrice)}`;
      }
    }

    const selectedCoatings = [];
    let unitCoatingsPrice = 0;
    for (const cId of reqItem.coatingIds || []) {
      const coating = coatingMap.get(cId);
      if (!coating || !coating.is_active) {
        throw new AppError('Selected lens coating is unavailable.', 400, 'COATING_UNAVAILABLE');
      }
      const price = Number(coating.additional_price || 0);
      selectedCoatings.push({ id: coating.id, name: coating.name, price });
      unitCoatingsPrice += price;
    }

    const unitOriginalPrice = Number(product.original_price);
    const unitDiscountedPrice = Number(product.discounted_price);
    const unitDiscountAmount = Math.max(0, unitOriginalPrice - unitDiscountedPrice);
    const qty = Number(reqItem.quantity || 1);

    frameSubtotal += unitOriginalPrice * qty;
    discountTotal += unitDiscountAmount * qty;
    lensSubtotal += lensPrice * qty;
    coatingSubtotal += unitCoatingsPrice * qty;

    const lineTotal = (unitDiscountedPrice + lensPrice + unitCoatingsPrice) * qty;

    return {
      productId: product.id,
      productName: product.name,
      brandName: product.brand_name || 'Nandini Opticals',
      sku: product.sku,
      frameColor: product.frame_color,
      quantity: qty,
      unitOriginalPrice,
      unitDiscountedPrice,
      unitDiscountAmount,
      lensUsage: reqItem.lensUsage,
      lensUsageLabel,
      lensOptionId: lensOption?.id || null,
      lensTypeName: lensOption?.name || 'Standard / Visit Store',
      lensPrice,
      lensPriceRange,
      coatings: selectedCoatings,
      coatingsPrice: unitCoatingsPrice,
      prescriptionMethod: reqItem.prescriptionMethod,
      prescriptionId: reqItem.prescriptionId || null,
      manualPrescription: reqItem.manualPrescription || null,
      includePrescriptionInWhatsApp: Boolean(reqItem.includePrescriptionInWhatsApp),
      lineTotal,
    };
  });

  const estimatedTotal = Math.max(0, frameSubtotal - discountTotal + lensSubtotal + coatingSubtotal);

  return {
    verifiedItems,
    totals: {
      frameSubtotal,
      lensSubtotal,
      coatingSubtotal,
      discountTotal,
      estimatedTotal,
    },
  };
}
