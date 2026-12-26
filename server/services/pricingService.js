import { LENS_USAGES } from '../../shared/index.js';
import { AppError } from '../utils/AppError.js';

/**
 * Verifies current product prices, stock availability, lens option prices,
 * and coating prices strictly on the backend from authoritative DB records.
 */
export async function calculateAndVerifyOrderItems(supabase, requestedItems) {
  const productIds = [...new Set(requestedItems.map((i) => i.productId))];
  const lensOptionIds = [...new Set(requestedItems.map((i) => i.lensOptionId).filter(Boolean))];
  const coatingIds = [...new Set(requestedItems.flatMap((i) => i.coatingIds || []))];

  const { data: products, error: prodErr } = await supabase
    .from('products')
    .select('id, name, sku, brand_name, frame_color, original_price, discounted_price, stock_quantity, is_published')
    .in('id', productIds);

  if (prodErr) throw new AppError('Failed to verify product prices', 500, 'DB_ERROR');

  const productMap = new Map((products || []).map((p) => [p.id, p]));

  let lensMap = new Map();
  if (lensOptionIds.length > 0) {
    const { data: lenses, error: lensErr } = await supabase
      .from('lens_options')
      .select('id, name, additional_price, compatible_usages, is_active')
      .in('id', lensOptionIds);
    if (lensErr) throw new AppError('Failed to verify lens options', 500, 'DB_ERROR');
    lensMap = new Map((lenses || []).map((l) => [l.id, l]));
  }

  let coatingMap = new Map();
  if (coatingIds.length > 0) {
    const { data: coatings, error: coatErr } = await supabase
      .from('lens_coatings')
      .select('id, name, additional_price, is_active')
      .in('id', coatingIds);
    if (coatErr) throw new AppError('Failed to verify lens coatings', 500, 'DB_ERROR');
    coatingMap = new Map((coatings || []).map((c) => [c.id, c]));
  }

  let frameSubtotal = 0;
  let lensSubtotal = 0;
  let coatingSubtotal = 0;
  let discountTotal = 0;

  const verifiedItems = requestedItems.map((reqItem) => {
    const product = productMap.get(reqItem.productId);
    if (!product || !product.is_published) {
      throw new AppError('One or more selected frames are no longer available.', 400, 'PRODUCT_UNAVAILABLE');
    }
    if (product.stock_quantity < reqItem.quantity) {
      throw new AppError(
        `Insufficient stock for ${product.name}. Available: ${product.stock_quantity}.`,
        400,
        'OUT_OF_STOCK'
      );
    }

    const usageMeta = LENS_USAGES.find((u) => u.id === reqItem.lensUsage);
    const lensUsageLabel = usageMeta ? usageMeta.defaultLabel : reqItem.lensUsage;

    let lensOption = null;
    let lensPrice = 0;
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
