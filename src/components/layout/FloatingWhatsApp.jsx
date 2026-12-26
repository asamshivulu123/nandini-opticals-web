import React from 'react';
import { MessageCircle } from 'lucide-react';
import { BUSINESS_INFO, buildWhatsAppLink } from '../../../shared/index.js';
import { useSite } from '../../context/SiteContext.jsx';

export function FloatingWhatsApp() {
  const { settings } = useSite();
  const digits = settings.business?.whatsappDigits || BUSINESS_INFO.whatsappDigits;
  const href = buildWhatsAppLink(
    'Hello Nandini Opticals, I would like assistance with eyewear and lenses.',
    digits
  );

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with Nandini Opticals on WhatsApp"
      className="fixed bottom-5 right-5 z-30 hidden sm:inline-flex h-13 items-center gap-2.5 rounded-full bg-[#14213D] px-5 text-sm font-medium text-white shadow-lg border border-[#C9A227]/50 hover:bg-[#1d2e54] transition-all duration-200"
    >
      <MessageCircle size={19} className="text-[#C9A227]" />
      <span>WhatsApp Help</span>
    </a>
  );
}
