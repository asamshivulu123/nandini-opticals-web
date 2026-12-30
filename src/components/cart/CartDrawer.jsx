import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { formatINR } from '../../../shared/index.js';
import { Button } from '../../ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCart } from '../../context/CartContext.jsx';

export function CartDrawer() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const {
    items,
    estimatedTotal,
    isDrawerOpen,
    setIsDrawerOpen,
    updateItemQuantity,
    removeItem,
  } = useCart();
  const [drawerError, setDrawerError] = React.useState('');

  const handleQtyChange = async (itemId, nextQty) => {
    setDrawerError('');
    try {
      await updateItemQuantity(itemId, nextQty);
    } catch (err) {
      setDrawerError(err.message || 'Unable to update quantity.');
    }
  };

  const goTo = (path) => {
    setIsDrawerOpen(false);
    navigate(path);
  };

  return (
    <AnimatePresence>
      {isDrawerOpen && (
        <div className="fixed inset-0 z-50">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setIsDrawerOpen(false)}
            className="fixed inset-0 bg-[#14213D]/40 backdrop-blur-xs"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.28, ease: 'easeOut' }}
            className="fixed right-0 top-0 bottom-0 flex w-full max-w-md flex-col bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E5E7EB] px-6 py-4">
              <div className="flex items-center gap-2.5">
                <ShoppingBag size={20} className="text-[#14213D]" />
                <h2 className="text-lg font-semibold text-[#14213D]">Your Optical Bag</h2>
              </div>
              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                aria-label="Close cart"
                className="flex h-10 w-10 items-center justify-center rounded-[12px] hover:bg-[#F7F8FA] cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
              {drawerError && (
                <div className="rounded-[10px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {drawerError}
                </div>
              )}
              {!isAuthenticated ? (
                <div className="rounded-[12px] border border-[#E5E7EB] bg-[#F7F8FA] p-6 text-center space-y-3">
                  <p className="text-sm text-[#4B5563]">
                    Please sign in to save frames, customize lenses, and place your order online.
                  </p>
                  <Button onClick={() => goTo('/sign-in')} className="w-full">
                    Sign In to Continue
                  </Button>
                </div>
              ) : items.length === 0 ? (
                <div className="py-16 text-center space-y-4">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#F7F8FA] text-[#14213D]">
                    <ShoppingBag size={24} />
                  </div>
                  <h3 className="text-base font-semibold text-[#14213D]">Your cart is empty</h3>
                  <p className="text-sm text-[#4B5563]">
                    Explore our eyewear collections and customize lenses for your vision.
                  </p>
                  <Button variant="outline" onClick={() => goTo('/products')}>
                    Continue Shopping
                  </Button>
                </div>
              ) : (
                items.map((item) => {
                  const primaryImage =
                    item.products?.product_images?.find((img) => img.is_primary)?.image_url ||
                    item.products?.product_images?.[0]?.image_url;
                  return (
                    <div
                      key={item.id}
                      className="flex gap-4 rounded-[12px] border border-[#E5E7EB] p-3.5"
                    >
                      <div className="h-20 w-24 shrink-0 overflow-hidden rounded-[8px] border border-[#E5E7EB] bg-[#F7F8FA]">
                        {primaryImage ? (
                          <img
                            src={primaryImage}
                            alt={item.products?.name || 'Frame'}
                            className="h-full w-full object-cover object-center"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-xs text-[#4B5563]">
                            No image
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="truncate text-sm font-semibold text-[#14213D]">
                          {item.products?.name}
                        </h4>
                        <p className="text-xs text-[#4B5563]">
                          {item.lens_options?.name || 'Standard'} · {item.prescription_method}
                        </p>
                        {item.coatings?.length > 0 && (
                          <p className="mt-0.5 text-[11px] text-[#4B5563] truncate">
                            Coatings: {item.coatings.map((c) => c.name).join(', ')}
                          </p>
                        )}
                        <div className="mt-2 flex items-center justify-between">
                          <div className="inline-flex items-center rounded-[8px] border border-[#E5E7EB]">
                            <button
                              type="button"
                              onClick={() =>
                                item.quantity > 1 && handleQtyChange(item.id, item.quantity - 1)
                              }
                              aria-label="Decrease quantity"
                              className="flex h-8 w-8 items-center justify-center text-[#14213D] hover:bg-[#F7F8FA] cursor-pointer"
                            >
                              <Minus size={14} />
                            </button>
                            <span className="px-2 text-xs font-semibold text-[#14213D]">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleQtyChange(item.id, item.quantity + 1)}
                              aria-label="Increase quantity"
                              className="flex h-8 w-8 items-center justify-center text-[#14213D] hover:bg-[#F7F8FA] cursor-pointer"
                            >
                              <Plus size={14} />
                            </button>
                          </div>
                          <span className="text-sm font-semibold text-[#14213D]">
                            {formatINR(item.lineTotal)}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        aria-label="Remove item"
                        className="self-start p-1 text-[#4B5563] hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            {isAuthenticated && items.length > 0 && (
              <div className="border-t border-[#E5E7EB] bg-[#F7F8FA] p-6 space-y-4">
                <div className="flex items-center justify-between text-base font-semibold text-[#14213D]">
                  <span>Total Payable</span>
                  <span>{formatINR(estimatedTotal)}</span>
                </div>
                <p className="text-xs text-[#4B5563]">
                  Pay securely online via Razorpay (UPI, Cards, Netbanking) for instant order confirmation.
                </p>
                <div className="grid grid-cols-1 gap-2">
                  <Button variant="gold" onClick={() => goTo('/checkout')} className="w-full">
                    Proceed to Checkout
                  </Button>
                  <Button variant="outline" onClick={() => goTo('/cart')} className="w-full">
                    View Full Cart
                  </Button>
                </div>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
