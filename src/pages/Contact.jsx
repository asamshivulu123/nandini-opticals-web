import React, { useState } from 'react';
import { Clock, Instagram, MapPin, MessageCircle, Navigation, Phone } from 'lucide-react';
import {
  BUSINESS_INFO,
  CANONICAL_ORIGIN,
  PUBLIC_ROUTE_META,
  buildContactWhatsAppMessage,
  buildOpticianJsonLd,
  buildWhatsAppLink,
} from '../../shared/index.js';
import { Button } from '../ui/index.js';
import { PageTransition } from '../components/common/MotionPrimitives.jsx';
import { useSite } from '../context/SiteContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { api } from '../services/api.js';

export default function Contact() {
  const { settings } = useSite();
  const biz = settings.business || {};

  const contactMeta = PUBLIC_ROUTE_META['/contact'];
  const contactJsonLd = React.useMemo(
    () => buildOpticianJsonLd({ origin: CANONICAL_ORIGIN, business: biz }),
    [biz]
  );

  useDocumentTitle('Contact Us', contactMeta.description, {
    fullTitle: contactMeta.title,
    canonicalPath: '/contact',
    jsonLd: contactJsonLd,
  });

  const [form, setForm] = useState({ name: '', mobileNumber: '', subject: '', message: '' });
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState({ type: '', text: '' });

  const whatsappDigits = biz.whatsappDigits || BUSINESS_INFO.whatsappDigits;
  const whatsappDirectUrl = buildWhatsAppLink(
    'Hello Nandini Opticals, I have an enquiry.',
    whatsappDigits
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus({ type: '', text: '' });
    setSubmitting(true);
    try {
      const res = await api.post('/contact', form);
      setStatus({ type: 'success', text: res.data?.message || 'Enquiry submitted!' });
      setForm({ name: '', mobileNumber: '', subject: '', message: '' });
    } catch (err) {
      setStatus({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleWhatsAppEnquiry = () => {
    const msg = buildContactWhatsAppMessage(form);
    window.open(buildWhatsAppLink(msg, whatsappDigits), '_blank', 'noopener,noreferrer');
  };

  return (
    <PageTransition className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <h1 className="text-3xl font-bold text-[#14213D]">Contact Nandini Opticals</h1>
        <p className="mt-2 text-sm text-[#4B5563]">
          Serving Sircilla, Telangana since 2001. Reach us directly on WhatsApp or visit our optical store.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Store Details */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-[12px] border border-[#E5E7EB] bg-[#F7F8FA] p-6 space-y-5">
            <div className="flex items-start gap-3">
              <MapPin size={20} className="mt-0.5 shrink-0 text-[#C9A227]" />
              <div>
                <h2 className="text-sm font-semibold text-[#14213D]">Store Address</h2>
                <p className="mt-1 text-sm text-[#4B5563]">
                  {biz.address || 'Sircilla, Telangana, India (Configure full address in Admin Settings)'}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Phone size={20} className="mt-0.5 shrink-0 text-[#C9A227]" />
              <div>
                <h2 className="text-sm font-semibold text-[#14213D]">WhatsApp &amp; Phone</h2>
                <p className="mt-1 text-sm font-medium text-[#14213D]">
                  {biz.whatsappNumber || BUSINESS_INFO.whatsappNumber}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Clock size={20} className="mt-0.5 shrink-0 text-[#C9A227]" />
              <div>
                <h2 className="text-sm font-semibold text-[#14213D]">Store Timings</h2>
                <p className="mt-1 text-sm text-[#4B5563]">
                  {biz.timings || 'Configure store timings in Admin Settings'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 pt-2 sm:grid-cols-2">
              <a
                href={whatsappDirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[12px] bg-[#14213D] px-4 text-sm font-medium text-white"
              >
                <MessageCircle size={16} className="text-[#C9A227]" />
                Contact on WhatsApp
              </a>
              <a
                href={`tel:${biz.whatsappNumber || BUSINESS_INFO.whatsappNumber}`}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[12px] border border-[#E5E7EB] bg-white px-4 text-sm font-medium text-[#14213D]"
              >
                <Phone size={16} />
                Call Store
              </a>
              {biz.googleMapsUrl && (
                <a
                  href={biz.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[12px] border border-[#E5E7EB] bg-white px-4 text-sm font-medium text-[#14213D]"
                >
                  <Navigation size={16} />
                  Get Directions
                </a>
              )}
              {biz.instagramUrl && (
                <a
                  href={biz.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[12px] border border-[#E5E7EB] bg-white px-4 text-sm font-medium text-[#14213D]"
                >
                  <Instagram size={16} />
                  Follow on Instagram
                </a>
              )}
            </div>
          </div>

          {biz.googleMapsEmbedUrl && (
            <div className="overflow-hidden rounded-[12px] border border-[#E5E7EB]">
              <iframe
                title="Nandini Opticals Location Map"
                src={biz.googleMapsEmbedUrl}
                className="h-64 w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          )}
        </div>

        {/* Right: Contact Form */}
        <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-6 sm:p-8 lg:col-span-7">
          <h2 className="text-xl font-bold text-[#14213D]">Send an Enquiry</h2>
          <p className="mt-1 text-sm text-[#4B5563]">
            Submit your question here or send it directly through WhatsApp.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-[#14213D]">Name *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  className="mt-1.5 h-11 w-full rounded-[12px] border border-[#E5E7EB] px-3.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#14213D]">Mobile Number *</label>
                <input
                  type="tel"
                  required
                  value={form.mobileNumber}
                  onChange={(e) => setForm((p) => ({ ...p, mobileNumber: e.target.value }))}
                  className="mt-1.5 h-11 w-full rounded-[12px] border border-[#E5E7EB] px-3.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#14213D]">Subject *</label>
              <input
                type="text"
                required
                value={form.subject}
                onChange={(e) => setForm((p) => ({ ...p, subject: e.target.value }))}
                className="mt-1.5 h-11 w-full rounded-[12px] border border-[#E5E7EB] px-3.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#14213D]">Message *</label>
              <textarea
                rows={4}
                required
                value={form.message}
                onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))}
                className="mt-1.5 w-full rounded-[12px] border border-[#E5E7EB] p-3.5 text-sm"
              />
            </div>

            {status.text && (
              <p
                className={`rounded-[10px] px-4 py-2.5 text-sm ${
                  status.type === 'error'
                    ? 'bg-red-50 text-red-700'
                    : 'bg-emerald-50 text-emerald-800'
                }`}
              >
                {status.text}
              </p>
            )}

            <div className="flex flex-wrap gap-3 pt-2">
              <Button type="submit" loading={submitting}>
                Submit Enquiry
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleWhatsAppEnquiry}
                disabled={!form.name || !form.message}
              >
                <MessageCircle size={16} className="text-[#C9A227]" />
                Send via WhatsApp
              </Button>
            </div>
          </form>
        </div>
      </div>
    </PageTransition>
  );
}
