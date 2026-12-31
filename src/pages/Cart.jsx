import React from 'react';
import { Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { formatINR } from '../../shared/index.js';
import { Button, EmptyState } from '../ui/index.js';
import { PageTransition } from '../components/common/MotionPrimitives.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

export default function Cart() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { items, estimatedTotal, updateItemQuantity, removeItem } = useCart();
  const [cartError, setCartError] = React.useState('');

  useDocumentTitle('Shopping Cart', 'Review your customized eyewear cart.', { noindex: true });

  const handleQtyChange = async (itemId, nextQty) => {
    setCartError('');
    try {
      await updateItemQuantity(itemId, nextQty);
    } catch (err) {
      setCartError(err.message || 'Unable to update quantity.');
    }
  };

  if (!isAuthenticated) {
    return (
      <PageTransition className="mx-auto max-w-xl px-4 py-20 text-center space-y-4">
        <EmptyState
          icon={ShoppingBag}
          title="Sign in to view your cart"
          description="Your customized frames and lens selections are saved to your account."
          action={
            <Link to="/sign-in" state={{ from: '/cart' }}>
              <Button>Sign In</Button>
            </Link>
          }
        />
      </PageTransition>
    );
  }

  return (
    <PageTransition className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-2xl font-bold text-[#14213D] sm:text-3xl">Your Optical Cart</h1>

      {cartError && (
        <div className="mt-4 rounded-[10px] border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {cartError}
        </div>
      )}

      {items.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            icon={ShoppingBag}
            title="Your cart is empty"
            description="Browse our optical frames and customize lenses for your needs."
            action={
              <Link to="/products">
                <Button>Explore Frames</Button>
              </Link>
            }
          />
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            {items.map((item) => {
              const img =
                item.products?.product_images?.find((i) => i.is_primary)?.image_url ||
                item.products?.product_images?.[0]?.image_url;
              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-4 rounded-[12px] border border-[#E5E7EB] bg-white p-4 sm:flex-row sm:items-center"
                >
                  <div className="h-24 w-32 shrink-0 overflow-hidden rounded-[8px] border border-[#E5E7EB] bg-[#F7F8FA]">
                    {img && (
                      <img
                        src={img}
                        alt={item.products?.name}
                        className="h-full w-full object-cover object-center"
                      />
                    )}
                  </div>
                  <div className="flex-1 space-y-1">
                    <h2 className="text-base font-semibold text-[#14213D]">
                      {item.products?.name}
                    </h2>
                    <p className="text-xs text-[#4B5563]">
                      Lens: {item.lens_options?.name || 'Standard'} · Usage: {item.lens_usage}
                    </p>
                    <p className="text-xs text-[#4B5563]">
                      Prescription: {item.prescription_method}
                      {item.coatings?.length > 0 &&
                        ` · Coatings: ${item.coatings.map((c) => c.name).join(', ')}`}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <div className="inline-flex items-center rounded-[10px] border border-[#E5E7EB]">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        onClick={() =>
                          item.quantity > 1 && handleQtyChange(item.id, item.quantity - 1)
                        }
                        className="flex h-10 w-10 items-center justify-center cursor-pointer"
                      >
                        <Minus size={14} />
                      </button>
                      <span className="px-3 text-sm font-semibold">{item.quantity}</span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        onClick={() => handleQtyChange(item.id, item.quantity + 1)}
                        className="flex h-10 w-10 items-center justify-center cursor-pointer"
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                    <span className="min-w-[80px] text-right text-base font-bold text-[#14213D]">
                      {formatINR(item.lineTotal)}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      aria-label="Remove item"
                      className="p-2 text-[#4B5563] hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <aside className="lg:col-span-4">
            <div className="rounded-[12px] border border-[#E5E7EB] bg-[#F7F8FA] p-6 space-y-4">
              <h2 className="text-lg font-semibold text-[#14213D]">Order Summary</h2>
              <div className="flex justify-between text-base font-bold text-[#14213D]">
                <span>Total Payable</span>
                <span>{formatINR(estimatedTotal)}</span>
              </div>
              <p className="text-xs text-[#4B5563]">
                Proceed to enter delivery details and complete your payment securely via Razorpay for instant order confirmation.
              </p>
              <Button variant="gold" onClick={() => navigate('/checkout')} className="w-full">
                Proceed to Checkout
              </Button>
              <Link to="/products" className="block text-center text-sm font-medium text-[#14213D] hover:underline">
                Continue Shopping
              </Link>
            </div>
          </aside>
        </div>
      )}
    </PageTransition>
  );
}
