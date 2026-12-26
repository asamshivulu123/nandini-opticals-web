import React from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';

export function ToastBanner({ toast, onClose }) {
  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className={`fixed bottom-20 right-4 z-50 flex max-w-sm items-start gap-3 rounded-[12px] border px-4 py-3 shadow-lg ${
            toast.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-900'
              : 'border-emerald-200 bg-white text-[#14213D]'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle size={18} className="mt-0.5 shrink-0 text-red-600" />
          ) : (
            <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-600" />
          )}
          <p className="text-sm font-medium">{toast.message}</p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notification"
            className="ml-2 text-[#4B5563] hover:text-[#14213D] cursor-pointer"
          >
            <X size={16} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
