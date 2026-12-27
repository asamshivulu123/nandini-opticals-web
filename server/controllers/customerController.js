import {
  BUSINESS_INFO,
  buildWhatsAppLink,
  buildWhatsAppOrderMessage,
  manualPrescriptionSchema,
} from '../../shared/index.js';
import { env } from '../config/env.js';
import { getSupabaseAdmin } from '../config/supabase.js';
import { calculateAndVerifyOrderItems } from '../services/pricingService.js';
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
    updates.full_name = fullName.trim();
  }
  if (typeof mobileNumber === 'string' && mobileNumber.trim()) {
    updates.mobile_number = mobileNumber.trim();
  }
  if (preferredLanguage === 'en' || preferredLanguage === 'te') {
    updates.preferred_language = preferredLanguage;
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

  if (isDefault) {
    await supabase.from('addresses').update({ is_default: false }).eq('user_id', req.user.id);
  }

  const { data, error } = await supabase
    .from('addresses')
    .insert({
      user_id: req.user.id,
      label: label || 'Home',
      house_number: houseNumber,
      street_locality: streetLocality,
      city_village: cityVillage,
      district,
      pin_code: pinCode,
      landmark: landmark || '',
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

  const cart = await getOrCreateCart(supabase, req.user.id);
  const { data, error } = await supabase
    .from('cart_items')
    .insert({
      cart_id: cart.id,
      product_id: productId,
      quantity: Math.min(10, Math.max(1, Number(quantity))),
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
  if (quantity !== undefined) updates.quantity = Math.min(10, Math.max(1, Number(quantity)));
  if (lensUsage !== undefined) updates.lens_usage = lensUsage;
  if (lensOptionId !== undefined) updates.lens_option_id = lensOptionId;
  if (coatingIds !== undefined) updates.coating_ids = coatingIds;
  if (prescriptionMethod !== undefined) updates.prescription_method = prescriptionMethod;
  if (prescriptionId !== undefined) updates.prescription_id = prescriptionId;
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

export const createOrderEnquiry = asyncHandler(async (req, res) => {
  const supabase = getSupabaseAdmin();
  const payload = req.validatedBody;

  // Duplicate submission prevention via idempotency key
  const { data: existingOrder } = await supabase
    .from('order_enquiries')
    .select('id, order_reference, whatsapp_message, frame_subtotal, lens_subtotal, coating_subtotal, discount_total, estimated_total')
    .eq('idempotency_key', payload.idempotencyKey)
    .maybeSingle();

  if (existingOrder) {
    const whatsappUrl = buildWhatsAppLink(existingOrder.whatsapp_message, env.whatsappDigits);
    return res.json({
      success: true,
      data: {
        orderId: existingOrder.id,
        orderReference: existingOrder.order_reference,
        whatsappMessage: existingOrder.whatsapp_message,
        whatsappUrl,
        totals: {
          frameSubtotal: existingOrder.frame_subtotal,
          lensSubtotal: existingOrder.lens_subtotal,
          coatingSubtotal: existingOrder.coating_subtotal,
          discountTotal: existingOrder.discount_total,
          estimatedTotal: existingOrder.estimated_total,
        },
        duplicatePrevented: true,
      },
    });
  }

  const { verifiedItems, totals } = await calculateAndVerifyOrderItems(supabase, payload.items);
  const orderReference = generateReferenceCode('NO');

  const whatsappMessage = buildWhatsAppOrderMessage({
    orderReference,
    customer: payload.customer,
    items: verifiedItems,
    totals,
  });

  // Read store WhatsApp digits from settings if configured, fallback to env/BUSINESS_INFO
  const { data: businessSetting } = await supabase
    .from('site_settings')
    .select('value')
    .eq('key', 'business')
    .maybeSingle();
  const whatsappDigits =
    businessSetting?.value?.whatsappDigits || env.whatsappDigits || BUSINESS_INFO.whatsappDigits;

  const { data: orderRow, error: orderErr } = await supabase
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
      whatsapp_message: whatsappMessage,
      status: 'new',
    })
    .select('id, order_reference')
    .single();

  if (orderErr) throw new AppError(orderErr.message, 500, 'ORDER_SAVE_FAILED');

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

  if (payload.fromCart) {
    const { data: cart } = await supabase
      .from('carts')
      .select('id')
      .eq('user_id', req.user.id)
      .maybeSingle();
    if (cart) {
      await supabase.from('cart_items').delete().eq('cart_id', cart.id);
    }
  }

  const whatsappUrl = buildWhatsAppLink(whatsappMessage, whatsappDigits);

  res.status(201).json({
    success: true,
    data: {
      orderId: orderRow.id,
      orderReference: orderRow.order_reference,
      whatsappMessage,
      whatsappUrl,
      totals,
      notice:
        'Your order enquiry has been recorded. Please send the prefilled WhatsApp message to +91 8142772048 so Nandini Opticals can manually verify and confirm your order.',
    },
  });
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
