import React from 'react';
import { CheckCircle2, CreditCard, MapPin, PackageCheck, ShoppingBag, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatINR } from '../../../shared/index.js';
import { Badge, Button } from '../../ui/index.js';

export function OrderConfirmationCard({ order }) {
  if (!order) return null;

  const items = order.order_enquiry_items || [];
  const addr = order.delivery_address || {};
  const paidDate = order.paid_at || order.created_at;

  return (
    <div className="mx-auto max-w-2xl space-y-6 py-6 text-left">
      <div className="rounded-[16px] border border-emerald-200 bg-emerald-50/70 p-6 text-center space-y-3">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm">
          <CheckCircle2 size={32} />
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Badge tone="success">Payment Successful · Paid</Badge>
          <Badge tone="gold">Order Ref: {order.order_reference}</Badge>
        </div>
        <h1 className="text-2xl font-bold text-[#14213D]">
          Thank You! Your Order is Confirmed
        </h1>
        <p className="mx-auto max-w-lg text-sm text-[#4B5563]">
          Your payment of{' '}
          <strong className="text-[#14213D]">{formatINR(order.estimated_total)}</strong> has been
          verified and your order is now with our Sircilla store team for processing and dispatch.
        </p>
      </div>

      {/* Payment & Status Receipt */}
      <div className="grid grid-cols-1 gap-4 rounded-[12px] border border-[#E5E7EB] bg-white p-5 sm:grid-cols-2 text-sm">
        <div className="space-y-1">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
            <CreditCard size={14} className="text-[#C9A227]" />
            Payment Receipt
          </p>
          <p className="font-semibold text-[#14213D]">
            Status: <span className="text-emerald-700">Paid</span>
            {order.payment_method ? ` (${order.payment_method.toUpperCase()})` : ''}
          </p>
          {order.razorpay_payment_id && (
            <p className="font-mono text-xs text-[#4B5563]">
              Payment ID: {order.razorpay_payment_id}
            </p>
          )}
          {paidDate && (
            <p className="text-xs text-[#4B5563]">
              Paid on {new Date(paidDate).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
            </p>
          )}
        </div>

        <div className="space-y-1">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
            <PackageCheck size={14} className="text-[#C9A227]" />
            Order &amp; Delivery Status
          </p>
          <p className="font-semibold text-[#14213D]">
            {order.status === 'dispatched' ? 'Dispatched' : 'Confirmed · Preparing for Dispatch'}
          </p>
          <p className="flex items-start gap-1 text-xs text-[#4B5563]">
            <MapPin size={13} className="mt-0.5 shrink-0 text-[#C9A227]" />
            <span>
              {order.delivery_method === 'home_delivery'
                ? `Home Delivery: ${[
                    addr.houseNumber,
                    addr.streetLocality,
                    addr.cityVillage,
                    addr.district,
                    addr.pinCode,
                  ]
                    .filter(Boolean)
                    .join(', ')}`
                : 'Store Pickup (Nandini Opticals, Sircilla)'}
            </span>
          </p>
        </div>
      </div>

      {/* Ordered Items */}
      {items.length > 0 && (
        <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
            Order Summary ({items.length} {items.length === 1 ? 'item' : 'items'})
          </h2>
          <div className="divide-y divide-[#E5E7EB] text-sm">
            {items.map((item) => (
              <div key={item.id} className="flex items-start justify-between gap-3 py-2.5">
                <div>
                  <p className="font-semibold text-[#14213D]">
                    {item.product_name} × {item.quantity}
                  </p>
                  <p className="text-xs text-[#4B5563]">
                    Lens: {item.lens_type_name || 'Standard'} · Usage: {item.lens_usage}
                  </p>
                </div>
                <span className="font-semibold text-[#14213D]">{formatINR(item.line_total)}</span>
              </div>
            ))}
          </div>
          <div className="flex justify-between border-t border-[#E5E7EB] pt-3 text-base font-bold text-[#14213D]">
            <span>Total Paid</span>
            <span>{formatINR(order.estimated_total)}</span>
          </div>
        </div>
      )}

      <div className="flex flex-col justify-center gap-3 sm:flex-row">
        <Link to="/account">
          <Button variant="primary" className="w-full sm:w-auto">
            <User size={16} />
            View Order in My Account
          </Button>
        </Link>
        <Link to="/products">
          <Button variant="outline" className="w-full sm:w-auto">
            <ShoppingBag size={16} />
            Continue Shopping
          </Button>
        </Link>
      </div>
    </div>
  );
}
