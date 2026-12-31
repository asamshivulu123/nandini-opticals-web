import React, { useEffect, useState } from 'react';
import { CreditCard, Lock, ShieldCheck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { customerDetailsSchema, formatINR } from '../../shared/index.js';
import { Button } from '../ui/index.js';
import { OrderConfirmationCard } from '../components/checkout/OrderConfirmationCard.jsx';
import { PageTransition } from '../components/common/MotionPrimitives.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { api } from '../services/api.js';
import { openRazorpayCheckout } from '../services/razorpay.js';

export default function Checkout() {
  const navigate = useNavigate();
  const { isAuthenticated, profile, customerData, loading: authLoading } = useAuth();
  const { items, estimatedTotal, fetchCart } = useCart();

  useDocumentTitle('Secure Checkout', 'Complete delivery details and payment.', { noindex: true });

  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [customer, setCustomer] = useState({
    fullName: '',
    mobileNumber: '',
    email: '',
    deliveryMethod: 'store_pickup',
    houseNumber: '',
    streetLocality: '',
    cityVillage: '',
    district: '',
    pinCode: '',
    landmark: '',
    additionalInstructions: '',
  });
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [verifyingPayment, setVerifyingPayment] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      navigate('/sign-in', { state: { from: '/checkout' }, replace: true });
    }
  }, [authLoading, isAuthenticated, navigate]);

  useEffect(() => {
    if (profile) {
      setCustomer((p) => ({
        ...p,
        fullName: p.fullName || profile.full_name || '',
        mobileNumber: p.mobileNumber || profile.mobile_number || '',
        email: p.email || profile.email || '',
      }));
    }
  }, [profile]);

  const savedAddresses = customerData?.addresses || [];

  const handlePayWithRazorpay = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    const parsed = customerDetailsSchema.safeParse(customer);
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message || 'Please complete your details.');
      return;
    }

    setSubmitting(true);
    try {
      const orderRes = await api.post('/payments/razorpay/create-order', {
        idempotencyKey,
        customer: parsed.data,
        fromCart: true,
        items: items.map((item) => ({
          productId: item.product_id,
          quantity: item.quantity,
          lensUsage: item.lens_usage,
          lensOptionId: item.lens_option_id || null,
          coatingIds: item.coating_ids || [],
          prescriptionMethod: item.prescription_method || 'store_test',
          prescriptionId: item.prescription_id || null,
          manualPrescription: null,
          includePrescriptionInWhatsApp: false,
        })),
      });

      const data = orderRes.data?.data;
      if (data?.alreadyPaid && data?.order) {
        setConfirmedOrder(data.order);
        await fetchCart();
        return;
      }

      const paymentResponse = await openRazorpayCheckout({
        keyId: data.keyId,
        razorpayOrderId: data.razorpayOrderId,
        amountPaise: data.amountPaise,
        currency: data.currency || 'INR',
        orderReference: data.orderReference,
        customer: parsed.data,
        onPaymentFailed: (reason) => {
          api
            .post('/payments/razorpay/failed', {
              razorpayOrderId: data.razorpayOrderId,
              reason,
            })
            .catch(() => {});
        },
      });

      setVerifyingPayment(true);
      const verifyRes = await api.post('/payments/razorpay/verify', {
        razorpayOrderId: paymentResponse.razorpay_order_id,
        razorpayPaymentId: paymentResponse.razorpay_payment_id,
        razorpaySignature: paymentResponse.razorpay_signature,
        fromCart: true,
      });

      setConfirmedOrder(verifyRes.data?.data?.order || null);
      await fetchCart();
    } catch (err) {
      setErrorMsg(err.message || 'Unable to complete payment. Please try again.');
    } finally {
      setSubmitting(false);
      setVerifyingPayment(false);
    }
  };

  if (confirmedOrder) {
    return (
      <PageTransition className="mx-auto max-w-3xl px-4 py-10">
        <OrderConfirmationCard order={confirmedOrder} />
      </PageTransition>
    );
  }

  if (items.length === 0) {
    return (
      <PageTransition className="mx-auto max-w-xl px-4 py-20 text-center space-y-4">
        <h1 className="text-xl font-bold text-[#14213D]">Your cart is empty</h1>
        <Link to="/products">
          <Button>Explore Frames</Button>
        </Link>
      </PageTransition>
    );
  }

  return (
    <PageTransition className="mx-auto max-w-[1100px] px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold text-[#14213D]">Secure Checkout</h1>
      <p className="mt-1 text-sm text-[#4B5563]">
        Complete your delivery details and pay securely via Razorpay (UPI, Cards, Netbanking, or Wallets) for instant order confirmation.
      </p>

      <form onSubmit={handlePayWithRazorpay} className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-4 rounded-[12px] border border-[#E5E7EB] bg-white p-6 lg:col-span-7">
          {savedAddresses.length > 0 && (
            <div className="space-y-2 pb-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
                Fill from Saved Address
              </p>
              <div className="flex flex-wrap gap-2">
                {savedAddresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() =>
                      setCustomer((p) => ({
                        ...p,
                        deliveryMethod: 'home_delivery',
                        houseNumber: addr.house_number,
                        streetLocality: addr.street_locality,
                        cityVillage: addr.city_village,
                        district: addr.district,
                        pinCode: addr.pin_code,
                        landmark: addr.landmark,
                      }))
                    }
                    className="rounded-[10px] border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-2 text-xs font-medium text-[#14213D] hover:border-[#14213D] cursor-pointer"
                  >
                    {addr.label}: {addr.house_number}, {addr.city_village}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-[#14213D]">Full Name *</label>
              <input
                type="text"
                required
                value={customer.fullName}
                onChange={(e) => setCustomer((p) => ({ ...p, fullName: e.target.value }))}
                className="mt-1.5 h-11 w-full rounded-[12px] border border-[#E5E7EB] px-3.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#14213D]">Mobile Number *</label>
              <input
                type="tel"
                required
                value={customer.mobileNumber}
                onChange={(e) => setCustomer((p) => ({ ...p, mobileNumber: e.target.value }))}
                className="mt-1.5 h-11 w-full rounded-[12px] border border-[#E5E7EB] px-3.5 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-[#14213D]">Email Address *</label>
              <input
                type="email"
                required
                value={customer.email}
                onChange={(e) => setCustomer((p) => ({ ...p, email: e.target.value }))}
                className="mt-1.5 h-11 w-full rounded-[12px] border border-[#E5E7EB] px-3.5 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            {[
              { id: 'store_pickup', label: 'Store Pickup (Sircilla)' },
              { id: 'home_delivery', label: 'Home Delivery' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setCustomer((p) => ({ ...p, deliveryMethod: m.id }))}
                className={`min-h-[44px] rounded-[12px] border text-sm font-medium cursor-pointer ${
                  customer.deliveryMethod === m.id
                    ? 'border-[#14213D] bg-[#14213D] text-white'
                    : 'border-[#E5E7EB] text-[#14213D]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {customer.deliveryMethod === 'home_delivery' && (
            <div className="grid grid-cols-1 gap-3 rounded-[12px] bg-[#F7F8FA] p-4 sm:grid-cols-2">
              <input
                placeholder="House / Building No. *"
                value={customer.houseNumber}
                onChange={(e) => setCustomer((p) => ({ ...p, houseNumber: e.target.value }))}
                className="h-11 rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm"
              />
              <input
                placeholder="Street / Locality *"
                value={customer.streetLocality}
                onChange={(e) => setCustomer((p) => ({ ...p, streetLocality: e.target.value }))}
                className="h-11 rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm"
              />
              <input
                placeholder="City / Village *"
                value={customer.cityVillage}
                onChange={(e) => setCustomer((p) => ({ ...p, cityVillage: e.target.value }))}
                className="h-11 rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm"
              />
              <input
                placeholder="District *"
                value={customer.district}
                onChange={(e) => setCustomer((p) => ({ ...p, district: e.target.value }))}
                className="h-11 rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm"
              />
              <input
                placeholder="PIN Code *"
                value={customer.pinCode}
                onChange={(e) => setCustomer((p) => ({ ...p, pinCode: e.target.value }))}
                className="h-11 rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm"
              />
              <input
                placeholder="Landmark"
                value={customer.landmark}
                onChange={(e) => setCustomer((p) => ({ ...p, landmark: e.target.value }))}
                className="h-11 rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm"
              />
            </div>
          )}

          <textarea
            rows={2}
            placeholder="Additional notes for Nandini Opticals..."
            value={customer.additionalInstructions}
            onChange={(e) =>
              setCustomer((p) => ({ ...p, additionalInstructions: e.target.value }))
            }
            className="w-full rounded-[12px] border border-[#E5E7EB] p-3 text-sm"
          />

          {errorMsg && (
            <p className="rounded-[10px] bg-red-50 px-4 py-2.5 text-sm text-red-700">{errorMsg}</p>
          )}
        </div>

        <div className="lg:col-span-5">
          <div className="rounded-[12px] border border-[#E5E7EB] bg-[#F7F8FA] p-6 space-y-4">
            <h2 className="text-lg font-semibold text-[#14213D]">Items ({items.length})</h2>
            <div className="divide-y divide-[#E5E7EB] text-sm">
              {items.map((item) => (
                <div key={item.id} className="flex justify-between py-2.5">
                  <div>
                    <p className="font-semibold text-[#14213D]">
                      {item.products?.name} × {item.quantity}
                    </p>
                    <p className="text-xs text-[#4B5563]">{item.lens_options?.name || 'Standard'}</p>
                  </div>
                  <span className="font-semibold text-[#14213D]">{formatINR(item.lineTotal)}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-between border-t border-[#E5E7EB] pt-3 text-lg font-bold text-[#14213D]">
              <span>Total Payable</span>
              <span>{formatINR(estimatedTotal)}</span>
            </div>
            <div className="flex items-start gap-2 rounded-[10px] border border-[#E5E7EB] bg-white p-3 text-xs text-[#4B5563]">
              <ShieldCheck size={16} className="mt-0.5 shrink-0 text-[#C9A227]" />
              <span>
                Secured by Razorpay. Your order is confirmed immediately once payment succeeds.
              </span>
            </div>
            <Button
              type="submit"
              variant="gold"
              loading={submitting || verifyingPayment}
              className="w-full"
            >
              {verifyingPayment ? (
                'Verifying Payment...'
              ) : (
                <>
                  <CreditCard size={18} />
                  Pay {formatINR(estimatedTotal)} with Razorpay
                </>
              )}
            </Button>
            <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#4B5563]">
              <Lock size={12} /> 256-bit Encrypted Payment · UPI, Cards &amp; Netbanking
            </p>
          </div>
        </div>
      </form>
    </PageTransition>
  );
}
