import { manualPrescriptionSchema } from '../../shared/index.js';
import { env } from '../config/env.js';
import { getSupabaseAdmin } from '../config/supabase.js';
import { calculateAndVerifyOrderItems } from '../services/pricingService.js';
import {
  captureRazorpayPayment,
  createRazorpayOrder,
  fetchRazorpayPayment,
  verifyRazorpaySignature,
  verifyRazorpayWebhookSignature,
} from '../services/razorpayService.js';
import { adjustProductStockBatch } from '../services/reportService.js';
import {
  createShortLivedPrescriptionUrl,
  uploadPrivatePrescriptionFile,
} from '../services/storageService.js';
import {
  importSupabaseCustomerData,
  resolveOrCreateProfileForClerkUser,
} from '../services/userSyncService.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { invalidateCachePrefix } from '../utils/cache.js';
import { generateReferenceCode } from '../utils/referenceCode.js';

export const syncClerkUser = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const profile = await resolveOrCreateProfileForClerkUser(supabase, req.clerkUserId, {
    syncDetails: true,
  });
  const customerData = await importSupabaseCustomerData(supabase, profile);

  res.json({
    success: true,
    data: customerData,
  });
});

export const getProfile = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const customerData = await importSupabaseCustomerData(supabase, req.profile);

  res.json({
    success: true,
    data: customerData,
  });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { fullName, mobileNumber, preferredLanguage } = req.body;

  const updates = {};
  if (typeof fullName === 'string' && fullName.trim().length >= 2) {
    updates.full_name = fullName.trim().slice(0, 120);
  }
  if (typeof mobileNumber === 'string' && mobileNumber.trim()) {
    const cleanMobile = mobileNumber.trim();
    if (!/^[+]?[0-9\s-]{10,15}$/.test(cleanMobile)) {
      throw new AppError('Enter a valid 10-digit mobile number', 400, 'VALIDATION_ERROR');
    }
    updates.mobile_number = cleanMobile;
  }
  if (preferredLanguage === 'en' || preferredLanguage === 'te') {
    updates.preferred_language = preferredLanguage;
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError('No valid profile fields provided', 400, 'VALIDATION_ERROR');
  }

  const { data, error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', req.user.id)
    .select('id, full_name, email, mobile_number, role, is_review_eligible, preferred_language')
    .single();

  if (error) throw new AppError(error.message, 400, 'PROFILE_UPDATE_FAILED');
  res.json({ success: true, data });
});

export const createAddress = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { label, houseNumber, streetLocality, cityVillage, district, pinCode, landmark, isDefault } = req.body;

  if (!houseNumber || !streetLocality || !cityVillage || !district || !pinCode) {
    throw new AppError('Complete address fields are required', 400, 'VALIDATION_ERROR');
  }
  if (!/^[1-9][0-9]{5}$/.test(String(pinCode).trim())) {
    throw new AppError('Enter a valid 6-digit PIN code', 400, 'VALIDATION_ERROR');
  }

  if (isDefault) {
    await supabase.from('addresses').update({ is_default: false }).eq('user_id', req.user.id);
  }

  const { data, error } = await supabase
    .from('addresses')
    .insert({
      user_id: req.user.id,
      label: String(label || 'Home').trim().slice(0, 40),
      house_number: String(houseNumber).trim().slice(0, 120),
      street_locality: String(streetLocality).trim().slice(0, 200),
      city_village: String(cityVillage).trim().slice(0, 100),
      district: String(district).trim().slice(0, 100),
      pin_code: String(pinCode).trim(),
      landmark: String(landmark || '').trim().slice(0, 160),
      is_default: Boolean(isDefault),
    })
    .select('*')
    .single();

  if (error) throw new AppError(error.message, 400, 'ADDRESS_CREATE_FAILED');
  res.status(201).json({ success: true, data });
});

export const deleteAddress = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from('addresses')
    .delete()
    .eq('id', req.params.id)
    .eq('user_id', req.user.id);

  if (error) throw new AppError(error.message, 400, 'ADDRESS_DELETE_FAILED');
  res.json({ success: true, message: 'Address removed' });
});

export const toggleWishlist = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { productId } = req.body;
  if (!productId) throw new AppError('productId is required', 400, 'VALIDATION_ERROR');

  const { data: existing } = await supabase
    .from('wishlists')
    .select('id')
    .eq('user_id', req.user.id)
    .eq('product_id', productId)
    .maybeSingle();

  if (existing) {
    await supabase.from('wishlists').delete().eq('id', existing.id);
    return res.json({ success: true, data: { saved: false } });
  }

  const { error } = await supabase
    .from('wishlists')
    .insert({ user_id: req.user.id, product_id: productId });

  if (error) throw new AppError(error.message, 400, 'WISHLIST_ERROR');
  res.status(201).json({ success: true, data: { saved: true } });
});

async function getOrCreateCart(supabase, userId) {
  const { data: existing } = await supabase
    .from('carts')
    .select('id')
    .eq('user_id', userId)
    .maybeSingle();
  if (existing) return existing;

  const { data: created, error } = await supabase
    .from('carts')
    .insert({ user_id: userId })
    .select('id')
    .single();
  if (error) throw new AppError(error.message, 500, 'CART_CREATE_FAILED');
  return created;
}

export const getCart = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const cart = await getOrCreateCart(supabase, req.user.id);

  const { data: items, error } = await supabase
    .from('cart_items')
    .select(
      '*, products(id, name, name_te, slug, sku, brand_name, frame_color, original_price, discounted_price, stock_quantity, is_published, product_images(image_url, is_primary)), lens_options(id, name, name_te, additional_price)'
    )
    .eq('cart_id', cart.id)
    .order('created_at', { ascending: true });

  if (error) throw new AppError(error.message, 500, 'CART_LOAD_FAILED');

  const allCoatingIds = [...new Set((items || []).flatMap((i) => i.coating_ids || []))];
  let coatingMap = new Map();
  if (allCoatingIds.length > 0) {
    const { data: coatings } = await supabase
      .from('lens_coatings')
      .select('id, name, name_te, additional_price')
      .in('id', allCoatingIds);
    coatingMap = new Map((coatings || []).map((c) => [c.id, c]));
  }

  let total = 0;
  const enriched = (items || []).map((item) => {
    const coatings = (item.coating_ids || []).map((cid) => coatingMap.get(cid)).filter(Boolean);
    const framePrice = Number(item.products?.discounted_price || 0);
    const lensPrice = Number(item.lens_options?.additional_price || 0);
    const coatingsPrice = coatings.reduce((acc, c) => acc + Number(c.additional_price || 0), 0);
    const lineTotal = (framePrice + lensPrice + coatingsPrice) * item.quantity;
    total += lineTotal;
    return {
      ...item,
      coatings,
      unitTotal: framePrice + lensPrice + coatingsPrice,
      lineTotal,
    };
  });

  res.json({
    success: true,
    data: {
      cartId: cart.id,
      items: enriched,
      estimatedTotal: total,
    },
  });
});

export const addCartItem = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const {
    productId,
    quantity = 1,
    lensUsage,
    lensOptionId = null,
    coatingIds = [],
    prescriptionId = null,
    prescriptionMethod = 'store_test',
    manualPrescription = {},
    includePrescriptionInWhatsApp = false,
  } = req.body;

  if (!productId || !lensUsage) {
    throw new AppError('productId and lensUsage are required', 400, 'VALIDATION_ERROR');
  }

  const desiredQty = Math.min(10, Math.max(1, Number(quantity)));
  const { data: product, error: prodErr } = await supabase
    .from('products')
    .select('id, name, stock_quantity, is_published')
    .eq('id', productId)
    .maybeSingle();

  if (prodErr) throw new AppError(prodErr.message, 500, 'DB_ERROR');
  if (!product || !product.is_published) {
    throw new AppError('This frame is no longer available.', 400, 'PRODUCT_UNAVAILABLE');
  }
  if (product.stock_quantity <= 0) {
    throw new AppError(`${product.name} is currently out of stock.`, 400, 'OUT_OF_STOCK');
  }
  if (desiredQty > product.stock_quantity) {
    throw new AppError(
      `Only ${product.stock_quantity} piece(s) of ${product.name} available in stock.`,
      400,
      'INSUFFICIENT_STOCK'
    );
  }

  if (prescriptionId) {
    const { data: rx } = await supabase
      .from('prescriptions')
      .select('id, user_id')
      .eq('id', prescriptionId)
      .maybeSingle();
    if (!rx || rx.user_id !== req.user.id) {
      throw new AppError('Invalid prescription reference for this account.', 403, 'FORBIDDEN');
    }
  }

  const cart = await getOrCreateCart(supabase, req.user.id);
  const { data, error } = await supabase
    .from('cart_items')
    .insert({
      cart_id: cart.id,
      product_id: productId,
      quantity: desiredQty,
      lens_usage: lensUsage,
      lens_option_id: lensOptionId || null,
      coating_ids: coatingIds || [],
      prescription_id: prescriptionId || null,
      prescription_method: prescriptionMethod,
      manual_prescription: manualPrescription || {},
      include_prescription_in_whatsapp: Boolean(includePrescriptionInWhatsApp),
    })
    .select('*')
    .single();

  if (error) throw new AppError(error.message, 400, 'CART_ADD_FAILED');
  res.status(201).json({ success: true, data });
});

export const updateCartItem = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const cart = await getOrCreateCart(supabase, req.user.id);
  const { quantity, lensUsage, lensOptionId, coatingIds, prescriptionMethod, prescriptionId, manualPrescription, includePrescriptionInWhatsApp } = req.body;

  const updates = {};
  if (quantity !== undefined) {
    const nextQty = Math.min(10, Math.max(1, Number(quantity)));
    const { data: cartItem } = await supabase
      .from('cart_items')
      .select('id, product_id')
      .eq('id', req.params.id)
      .eq('cart_id', cart.id)
      .maybeSingle();

    if (!cartItem) throw new AppError('Cart item not found', 404, 'NOT_FOUND');

    const { data: product } = await supabase
      .from('products')
      .select('id, name, stock_quantity')
      .eq('id', cartItem.product_id)
      .maybeSingle();

    if (product && nextQty > product.stock_quantity) {
      throw new AppError(
        `Only ${product.stock_quantity} piece(s) of ${product.name} available in stock.`,
        400,
        'INSUFFICIENT_STOCK'
      );
    }
    updates.quantity = nextQty;
  }
  if (lensUsage !== undefined) updates.lens_usage = lensUsage;
  if (lensOptionId !== undefined) updates.lens_option_id = lensOptionId;
  if (coatingIds !== undefined) updates.coating_ids = coatingIds;
  if (prescriptionMethod !== undefined) updates.prescription_method = prescriptionMethod;
  if (prescriptionId !== undefined) {
    if (prescriptionId !== null) {
      const { data: rx } = await supabase
        .from('prescriptions')
        .select('id, user_id')
        .eq('id', prescriptionId)
        .maybeSingle();
      if (!rx || rx.user_id !== req.user.id) {
        throw new AppError('Invalid prescription reference for this account.', 403, 'FORBIDDEN');
      }
    }
    updates.prescription_id = prescriptionId;
  }
  if (manualPrescription !== undefined) updates.manual_prescription = manualPrescription;
  if (includePrescriptionInWhatsApp !== undefined) updates.include_prescription_in_whatsapp = Boolean(includePrescriptionInWhatsApp);

  const { data, error } = await supabase
    .from('cart_items')
    .update(updates)
    .eq('id', req.params.id)
    .eq('cart_id', cart.id)
    .select('*')
    .single();

  if (error) throw new AppError(error.message, 400, 'CART_UPDATE_FAILED');
  res.json({ success: true, data });
});

export const removeCartItem = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const cart = await getOrCreateCart(supabase, req.user.id);

  const { error } = await supabase
    .from('cart_items')
    .delete()
    .eq('id', req.params.id)
    .eq('cart_id', cart.id);

  if (error) throw new AppError(error.message, 400, 'CART_DELETE_FAILED');
  res.json({ success: true, message: 'Item removed from cart' });
});

export const createPrescription = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const submissionMethod = req.body.submissionMethod || (req.file ? 'uploaded' : 'manual');
  const consentStored = req.body.consentStored === true || req.body.consentStored === 'true';

  if (!consentStored && submissionMethod !== 'store_test') {
    throw new AppError('Customer consent is required to store prescription data securely.', 400, 'CONSENT_REQUIRED');
  }

  let rightEye = {};
  let leftEye = {};
  let filePath = '';
  let fileName = '';
  let fileMimeType = '';
  let fileSize = 0;

  if (submissionMethod === 'uploaded') {
    if (!req.file) {
      throw new AppError('Please attach a JPG, PNG, or PDF prescription file.', 400, 'FILE_REQUIRED');
    }
    filePath = await uploadPrivatePrescriptionFile(supabase, req.user.id, req.file);
    fileName = req.file.originalname;
    fileMimeType = req.file.mimetype;
    fileSize = req.file.size;
  } else if (submissionMethod === 'manual') {
    const parsedBody = {
      rightEye: typeof req.body.rightEye === 'string' ? JSON.parse(req.body.rightEye) : req.body.rightEye,
      leftEye: typeof req.body.leftEye === 'string' ? JSON.parse(req.body.leftEye) : req.body.leftEye,
      consentToStore: consentStored,
    };
    const validated = manualPrescriptionSchema.safeParse(parsedBody);
    if (!validated.success) {
      throw new AppError(validated.error.issues[0]?.message || 'Invalid prescription values', 400, 'VALIDATION_ERROR');
    }
    rightEye = validated.data.rightEye;
    leftEye = validated.data.leftEye;
  }

  const { data, error } = await supabase
    .from('prescriptions')
    .insert({
      user_id: req.user.id,
      submission_method: submissionMethod,
      right_eye: rightEye,
      left_eye: leftEye,
      file_path: filePath,
      file_name: fileName,
      file_mime_type: fileMimeType,
      file_size: fileSize,
      consent_stored: consentStored,
      notes: req.body.notes || '',
    })
    .select('id, submission_method, right_eye, left_eye, file_name, file_mime_type, consent_stored, notes, created_at')
    .single();

  if (error) throw new AppError(error.message, 400, 'PRESCRIPTION_SAVE_FAILED');
  res.status(201).json({ success: true, data });
});

export const getPrescriptionSignedUrl = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { data: prescription, error } = await supabase
    .from('prescriptions')
    .select('id, user_id, file_path')
    .eq('id', req.params.id)
    .maybeSingle();

  if (error) throw new AppError(error.message, 500, 'DB_ERROR');
  if (!prescription) throw new AppError('Prescription not found', 404, 'NOT_FOUND');

  if (prescription.user_id !== req.user.id && req.profile?.role !== 'admin') {
    throw new AppError('Access denied', 403, 'FORBIDDEN');
  }

  const signedUrl = await createShortLivedPrescriptionUrl(supabase, prescription.file_path, 120);
  res.json({ success: true, data: { signedUrl, expiresInSeconds: 120 } });
});

async function finalizeConfirmedOrder({
  supabase,
  orderRow,
  razorpayPaymentId,
  razorpaySignature = '',
  paymentMethod = '',
  clearCart = false,
}) {
  const paidAt = new Date().toISOString();

  // Atomic transition guard: only confirm & decrement stock once even if webhook + verify race
  const { data: updatedOrder, error: updateErr } = await supabase
    .from('order_enquiries')
    .update({
      payment_status: 'paid',
      status: 'pending',
      razorpay_payment_id: razorpayPaymentId,
      razorpay_signature: razorpaySignature,
      payment_method: paymentMethod,
      paid_at: paidAt,
    })
    .eq('id', orderRow.id)
    .neq('payment_status', 'paid')
    .select('*, order_enquiry_items(*)')
    .maybeSingle();

  if (updateErr) {
    throw new AppError(updateErr.message, 500, 'ORDER_CONFIRM_FAILED');
  }

  let finalOrder = updatedOrder;
  if (!finalOrder) {
    // Already marked paid by a concurrent call — fetch without double-decrementing stock
    const { data: alreadyPaid, error: fetchErr } = await supabase
      .from('order_enquiries')
      .select('*, order_enquiry_items(*)')
      .eq('id', orderRow.id)
      .single();
    if (fetchErr) throw new AppError(fetchErr.message, 500, 'ORDER_FETCH_FAILED');
    finalOrder = alreadyPaid;
  } else {
    await adjustProductStockBatch(supabase, finalOrder.order_enquiry_items || [], -1);
    invalidateCachePrefix('products:');
  }

  if (clearCart && orderRow.user_id) {
    const { data: cart } = await supabase
      .from('carts')
      .select('id')
      .eq('user_id', orderRow.user_id)
      .maybeSingle();
    if (cart) {
      await supabase.from('cart_items').delete().eq('cart_id', cart.id);
    }
  }

  return finalOrder;
}

export const createRazorpayCheckoutOrder = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const payload = req.validatedBody;

  const { data: existingOrder } = await supabase
    .from('order_enquiries')
    .select('*, order_enquiry_items(*)')
    .eq('idempotency_key', payload.idempotencyKey)
    .eq('user_id', req.user.id)
    .maybeSingle();

  if (existingOrder?.payment_status === 'paid') {
    return res.json({
      success: true,
      data: {
        alreadyPaid: true,
        order: existingOrder,
      },
    });
  }

  const { verifiedItems, totals } = await calculateAndVerifyOrderItems(
    supabase,
    payload.items,
    req.user.id
  );
  const amountPaise = Math.round(Number(totals.estimatedTotal || 0) * 100);
  if (amountPaise < 100) {
    throw new AppError('Order total must be at least ₹1 to pay online.', 400, 'INVALID_AMOUNT');
  }

  // Reuse awaiting_payment Razorpay order if amount matches cleanly, syncing latest delivery/customer details
  if (
    existingOrder &&
    existingOrder.razorpay_order_id &&
    existingOrder.payment_status === 'pending' &&
    Number(existingOrder.amount_paise) === amountPaise
  ) {
    await supabase
      .from('order_enquiries')
      .update({
        customer_name: payload.customer.fullName,
        customer_mobile: payload.customer.mobileNumber,
        customer_email: payload.customer.email,
        delivery_method: payload.customer.deliveryMethod,
        delivery_address: {
          houseNumber: payload.customer.houseNumber,
          streetLocality: payload.customer.streetLocality,
          cityVillage: payload.customer.cityVillage,
          district: payload.customer.district,
          pinCode: payload.customer.pinCode,
          landmark: payload.customer.landmark,
        },
        additional_notes: payload.customer.additionalInstructions || '',
      })
      .eq('id', existingOrder.id);

    return res.json({
      success: true,
      data: {
        alreadyPaid: false,
        keyId: env.razorpayKeyId,
        razorpayOrderId: existingOrder.razorpay_order_id,
        amountPaise,
        currency: 'INR',
        orderId: existingOrder.id,
        orderReference: existingOrder.order_reference,
        totals,
        customer: payload.customer,
      },
    });
  }

  const orderReference = existingOrder?.order_reference || generateReferenceCode('NO');
  const rzpOrder = await createRazorpayOrder({
    amountPaise,
    currency: 'INR',
    receipt: orderReference,
    notes: {
      order_reference: orderReference,
      customer_name: payload.customer.fullName,
      customer_mobile: payload.customer.mobileNumber,
    },
  });

  let orderRow;
  if (existingOrder) {
    const { data: updated, error: updateErr } = await supabase
      .from('order_enquiries')
      .update({
        customer_name: payload.customer.fullName,
        customer_mobile: payload.customer.mobileNumber,
        customer_email: payload.customer.email,
        delivery_method: payload.customer.deliveryMethod,
        delivery_address: {
          houseNumber: payload.customer.houseNumber,
          streetLocality: payload.customer.streetLocality,
          cityVillage: payload.customer.cityVillage,
          district: payload.customer.district,
          pinCode: payload.customer.pinCode,
          landmark: payload.customer.landmark,
        },
        additional_notes: payload.customer.additionalInstructions || '',
        frame_subtotal: totals.frameSubtotal,
        lens_subtotal: totals.lensSubtotal,
        coating_subtotal: totals.coatingSubtotal,
        discount_total: totals.discountTotal,
        estimated_total: totals.estimatedTotal,
        whatsapp_message: '',
        payment_provider: 'razorpay',
        payment_status: 'pending',
        razorpay_order_id: rzpOrder.id,
        amount_paise: amountPaise,
        status: 'awaiting_payment',
      })
      .eq('id', existingOrder.id)
      .select('id, order_reference')
      .single();

    if (updateErr) throw new AppError(updateErr.message, 500, 'ORDER_SAVE_FAILED');
    orderRow = updated;
    await supabase.from('order_enquiry_items').delete().eq('order_enquiry_id', orderRow.id);
  } else {
    const { data: inserted, error: orderErr } = await supabase
      .from('order_enquiries')
      .insert({
        order_reference: orderReference,
        idempotency_key: payload.idempotencyKey,
        user_id: req.user.id,
        customer_name: payload.customer.fullName,
        customer_mobile: payload.customer.mobileNumber,
        customer_email: payload.customer.email,
        delivery_method: payload.customer.deliveryMethod,
        delivery_address: {
          houseNumber: payload.customer.houseNumber,
          streetLocality: payload.customer.streetLocality,
          cityVillage: payload.customer.cityVillage,
          district: payload.customer.district,
          pinCode: payload.customer.pinCode,
          landmark: payload.customer.landmark,
        },
        additional_notes: payload.customer.additionalInstructions || '',
        frame_subtotal: totals.frameSubtotal,
        lens_subtotal: totals.lensSubtotal,
        coating_subtotal: totals.coatingSubtotal,
        discount_total: totals.discountTotal,
        estimated_total: totals.estimatedTotal,
        whatsapp_message: '',
        payment_provider: 'razorpay',
        payment_status: 'pending',
        razorpay_order_id: rzpOrder.id,
        amount_paise: amountPaise,
        status: 'awaiting_payment',
      })
      .select('id, order_reference')
      .single();

    if (orderErr) throw new AppError(orderErr.message, 500, 'ORDER_SAVE_FAILED');
    orderRow = inserted;
  }

  const itemInserts = verifiedItems.map((item) => ({
    order_enquiry_id: orderRow.id,
    product_id: item.productId,
    product_name: item.productName,
    brand_name: item.brandName,
    sku: item.sku,
    frame_color: item.frameColor,
    quantity: item.quantity,
    unit_original_price: item.unitOriginalPrice,
    unit_discounted_price: item.unitDiscountedPrice,
    lens_usage: item.lensUsage,
    lens_option_id: item.lensOptionId,
    lens_type_name: item.lensTypeName,
    lens_price: item.lensPrice,
    coatings: item.coatings,
    coatings_price: item.coatingsPrice,
    prescription_method: item.prescriptionMethod,
    prescription_id: item.prescriptionId,
    manual_prescription: item.manualPrescription || {},
    line_total: item.lineTotal,
  }));

  const { error: itemsErr } = await supabase.from('order_enquiry_items').insert(itemInserts);
  if (itemsErr) throw new AppError(itemsErr.message, 500, 'ORDER_ITEMS_SAVE_FAILED');

  res.status(201).json({
    success: true,
    data: {
      alreadyPaid: false,
      keyId: env.razorpayKeyId,
      razorpayOrderId: rzpOrder.id,
      amountPaise,
      currency: rzpOrder.currency || 'INR',
      orderId: orderRow.id,
      orderReference: orderRow.order_reference,
      totals,
      customer: payload.customer,
    },
  });
});

export const verifyRazorpayPayment = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { razorpayOrderId, razorpayPaymentId, razorpaySignature, fromCart } = req.validatedBody;

  const { data: orderRow, error: orderFetchErr } = await supabase
    .from('order_enquiries')
    .select('*, order_enquiry_items(*)')
    .eq('razorpay_order_id', razorpayOrderId)
    .eq('user_id', req.user.id)
    .maybeSingle();

  if (orderFetchErr) throw new AppError(orderFetchErr.message, 500, 'DB_ERROR');
  if (!orderRow) throw new AppError('Order not found for this payment.', 404, 'ORDER_NOT_FOUND');

  if (orderRow.payment_status === 'paid') {
    if (fromCart) {
      const { data: cart } = await supabase
        .from('carts')
        .select('id')
        .eq('user_id', req.user.id)
        .maybeSingle();
      if (cart) {
        await supabase.from('cart_items').delete().eq('cart_id', cart.id);
      }
    }
    return res.json({
      success: true,
      data: {
        order: orderRow,
        message: 'Payment verified and order confirmed!',
      },
    });
  }

  const signatureValid = verifyRazorpaySignature({
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
  });

  if (!signatureValid) {
    throw new AppError(
      'Payment signature verification failed. Please contact support if amount was debited.',
      400,
      'INVALID_PAYMENT_SIGNATURE'
    );
  }

  const payment = await fetchRazorpayPayment(razorpayPaymentId);
  if (payment.order_id !== razorpayOrderId) {
    throw new AppError('Razorpay payment does not match this order.', 400, 'ORDER_MISMATCH');
  }

  const expectedPaise =
    Number(orderRow.amount_paise) > 0
      ? Number(orderRow.amount_paise)
      : Math.round(Number(orderRow.estimated_total || 0) * 100);

  if (Number(payment.amount) !== expectedPaise) {
    throw new AppError('Paid amount does not match the verified order total.', 400, 'AMOUNT_MISMATCH');
  }

  let verifiedPayment = payment;
  if (payment.status === 'authorized') {
    verifiedPayment = await captureRazorpayPayment(razorpayPaymentId, expectedPaise, 'INR');
  }

  if (verifiedPayment.status !== 'captured') {
    throw new AppError(
      `Payment is not captured (current status: ${verifiedPayment.status}).`,
      400,
      'PAYMENT_NOT_CAPTURED'
    );
  }

  const confirmedOrder = await finalizeConfirmedOrder({
    supabase,
    orderRow,
    razorpayPaymentId,
    razorpaySignature,
    paymentMethod: verifiedPayment.method || '',
    clearCart: Boolean(fromCart),
  });

  res.json({
    success: true,
    data: {
      order: confirmedOrder,
      message: 'Payment successful! Your order has been confirmed.',
    },
  });
});

export const recordRazorpayFailure = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { razorpayOrderId, reason } = req.validatedBody;

  const { data: orderRow } = await supabase
    .from('order_enquiries')
    .select('id, payment_status')
    .eq('razorpay_order_id', razorpayOrderId)
    .eq('user_id', req.user.id)
    .maybeSingle();

  if (orderRow && orderRow.payment_status !== 'paid') {
    await supabase
      .from('order_enquiries')
      .update({
        payment_status: 'failed',
        status: 'awaiting_payment',
        admin_notes: reason ? `Payment failed: ${reason}` : 'Payment failed',
      })
      .eq('id', orderRow.id);
  }

  res.json({
    success: true,
    message: 'Payment failure recorded. You can retry checkout anytime.',
  });
});

export const handleRazorpayWebhook = asyncHandler(async (req, res) => {
  const signature = req.header('X-Razorpay-Signature');
  if (env.razorpayWebhookSecret) {
    const valid = verifyRazorpayWebhookSignature(req.rawBody || JSON.stringify(req.body), signature);
    if (!valid) {
      throw new AppError('Invalid Razorpay webhook signature', 400, 'INVALID_WEBHOOK_SIGNATURE');
    }
  } else {
    throw new AppError('Webhook secret is not configured', 503, 'WEBHOOK_NOT_CONFIGURED');
  }

  const event = req.body?.event;
  const paymentEntity = req.body?.payload?.payment?.entity;
  const orderEntity = req.body?.payload?.order?.entity;
  const razorpayOrderId = paymentEntity?.order_id || orderEntity?.id;

  if (!razorpayOrderId) {
    return res.json({ success: true, received: true });
  }

  const supabase = getSupabaseAdmin();
  const { data: orderRow } = await supabase
    .from('order_enquiries')
    .select('*, order_enquiry_items(*)')
    .eq('razorpay_order_id', razorpayOrderId)
    .maybeSingle();

  if (!orderRow) {
    return res.json({ success: true, received: true });
  }

  if (event === 'payment.captured' || event === 'order.paid') {
    if (orderRow.payment_status !== 'paid') {
      await finalizeConfirmedOrder({
        supabase,
        orderRow,
        razorpayPaymentId: paymentEntity?.id || orderRow.razorpay_payment_id || '',
        razorpaySignature: '',
        paymentMethod: paymentEntity?.method || '',
        clearCart: true,
      });
    }
  } else if (event === 'payment.failed') {
    if (orderRow.payment_status !== 'paid') {
      await supabase
        .from('order_enquiries')
        .update({
          payment_status: 'failed',
          status: 'awaiting_payment',
        })
        .eq('id', orderRow.id);
    }
  }

  res.json({ success: true, received: true });
});

export const getMyOrders = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('order_enquiries')
    .select('*, order_enquiry_items(*)')
    .eq('user_id', req.user.id)
    .eq('payment_status', 'paid')
    .order('paid_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false });

  if (error) throw new AppError(error.message, 500, 'DB_ERROR');
  res.json({ success: true, data: data || [] });
});

export const submitReview = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const payload = req.validatedBody;

  const isEligible = Boolean(req.profile?.is_review_eligible);

  const { data, error } = await supabase
    .from('reviews')
    .insert({
      user_id: req.user.id,
      customer_name: payload.customerName,
      rating: payload.rating,
      comment: payload.comment,
      language: payload.language,
      status: 'pending',
      is_verified_purchase: isEligible,
      is_featured: false,
    })
    .select('id, status, is_verified_purchase, created_at')
    .single();

  if (error) throw new AppError(error.message, 400, 'REVIEW_SUBMIT_FAILED');
  res.status(201).json({
    success: true,
    data,
    message: 'Thank you! Your review has been submitted and is pending admin approval.',
  });
});

export const bookAppointment = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const payload = req.validatedBody;

  const today = new Date().toISOString().slice(0, 10);
  if (payload.appointmentDate < today) {
    throw new AppError('Past dates cannot be selected for eye test appointments.', 400, 'PAST_DATE');
  }

  const { data: holiday } = await supabase
    .from('appointment_holidays')
    .select('reason')
    .eq('holiday_date', payload.appointmentDate)
    .maybeSingle();

  if (holiday) {
    throw new AppError(`Store is unavailable on this date (${holiday.reason}).`, 400, 'HOLIDAY_BLOCKED');
  }

  const { data: slot } = await supabase
    .from('appointment_slots')
    .select('*')
    .eq('id', payload.slotId)
    .eq('is_active', true)
    .maybeSingle();

  if (!slot) throw new AppError('Selected time slot is unavailable.', 400, 'INVALID_SLOT');

  const { count } = await supabase
    .from('appointments')
    .select('id', { count: 'exact', head: true })
    .eq('appointment_date', payload.appointmentDate)
    .eq('slot_id', payload.slotId)
    .in('status', ['pending', 'confirmed']);

  if ((count || 0) >= slot.max_bookings) {
    throw new AppError('This time slot is fully booked. Please select another slot.', 409, 'SLOT_FULL');
  }

  const referenceCode = generateReferenceCode('EYE');
  const { data, error } = await supabase
    .from('appointments')
    .insert({
      reference_code: referenceCode,
      user_id: req.user?.id || null,
      customer_name: payload.customerName,
      mobile_number: payload.mobileNumber,
      email: payload.email || '',
      appointment_date: payload.appointmentDate,
      slot_id: payload.slotId,
      reason: payload.reason,
      notes: payload.notes || '',
      status: 'pending',
    })
    .select('*, appointment_slots(slot_label)')
    .single();

  if (error) throw new AppError(error.message, 400, 'APPOINTMENT_FAILED');
  res.status(201).json({
    success: true,
    data,
    message: 'Appointment request submitted. Please confirm via WhatsApp with our store team.',
  });
});

export const submitContactEnquiry = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const payload = req.validatedBody;

  const { data, error } = await supabase
    .from('contact_enquiries')
    .insert({
      user_id: req.user?.id || null,
      name: payload.name,
      mobile_number: payload.mobileNumber,
      subject: payload.subject,
      message: payload.message,
      status: 'new',
    })
    .select('id, created_at')
    .single();

  if (error) throw new AppError(error.message, 400, 'CONTACT_FAILED');
  res.status(201).json({
    success: true,
    data,
    message: 'Your enquiry has been sent to Nandini Opticals.',
  });
});
