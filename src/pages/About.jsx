import React, { useState } from 'react';
import { Award, CalendarCheck, ChevronDown, Eye, MapPin, ShieldCheck, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import {
  CANONICAL_ORIGIN,
  PUBLIC_ROUTE_META,
  buildOpticianJsonLd,
} from '../../shared/index.js';
import { Badge, Button } from '../ui/index.js';
import { PageTransition, RevealSection } from '../components/common/MotionPrimitives.jsx';
import { useSite } from '../context/SiteContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { getFramedImageStyle } from '../utils/mediaFrame.js';

const FAQS = [
  {
    q: 'How do I place an order on Nandini Opticals?',
    a: 'Select your preferred frame, customize your lens usage, lens type, and prescription (or add a frame directly to your cart), enter your delivery details, and pay securely online via Razorpay (UPI, Cards, Netbanking) for instant confirmation.',
  },
  {
    q: 'Do you accept online payments?',
    a: 'Yes! We support real-time online payments through Razorpay (UPI, Debit/Credit Cards, Netbanking, and Wallets). Your order and payment status are confirmed immediately upon payment.',
  },
  {
    q: 'What if I do not know my eye prescription?',
    a: 'You can select "Visit Store for Eye Test" during lens customization or book an appointment online to visit our Sircilla store.',
  },
  {
    q: 'Are uploaded prescription documents kept private?',
    a: 'Yes. Uploaded prescriptions are stored in a private encrypted storage bucket and are accessible only to you and authorized store staff via short-lived links.',
  },
];

export default function About() {
  const { i18n } = useTranslation();
  const isTe = i18n.language === 'te';
  const { sections, settings } = useSite();
  const [openFaq, setOpenFaq] = useState(0);

  const about = sections.about || {};
  const content = about.content || {};
  const biz = settings.business || {};
  const aboutMeta = PUBLIC_ROUTE_META['/about'];
  const aboutJsonLd = React.useMemo(
    () =>
      buildOpticianJsonLd({
        origin: CANONICAL_ORIGIN,
        business: biz,
        imageUrl: content.storeImageUrl || '',
      }),
    [biz, content.storeImageUrl]
  );

  useDocumentTitle('About Us', aboutMeta.description, {
    fullTitle: aboutMeta.title,
    canonicalPath: '/about',
    imageUrl: content.storeImageUrl || '',
    jsonLd: aboutJsonLd,
  });
  const rawTimeline = Array.isArray(content.timeline) ? content.timeline : [];
  const timeline = rawTimeline.map((step) => {
    if (
      typeof step.description === 'string' &&
      step.description.includes('direct WhatsApp ordering')
    ) {
      return {
        ...step,
        description:
          'Continuing our in-store precision with seamless online frame browsing, custom lens fitting, and secure Razorpay checkout.',
      };
    }
    return step;
  });
  const commitmentText =
    content.commitment && !content.commitment.includes('before confirmation on WhatsApp')
      ? content.commitment
      : 'Every frame and prescription is crafted with care, instant stock verification, and dedicated support from our Sircilla store.';

  return (
    <PageTransition>
      {/* Hero */}
      <section className="border-b border-[#E5E7EB] bg-[#14213D] py-16 text-white">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <Badge tone="gold">Since 2001 · Sircilla, Telangana</Badge>
          <h1 className="mt-4 text-3xl font-bold text-white sm:text-5xl">
            Nandini Opticals – Since 2001
          </h1>
          <p className="mt-3 max-w-2xl text-base text-slate-200 sm:text-lg">
            25+ Years of Excellence in Eye Care, serving families in Sircilla with dependable optical guidance and curated eyewear.
          </p>
        </div>
      </section>

      {/* Story & Store Photo */}
      <RevealSection className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6 space-y-5">
            <h2 className="text-2xl font-bold text-[#14213D] sm:text-3xl">Our Story &amp; Journey</h2>
            <p className="text-base leading-relaxed text-[#4B5563]">
              {(isTe ? content.storyTe : content.story) ||
                'Established in 2001 in Sircilla, Telangana, Nandini Opticals has dedicated over 25 years to helping individuals and families see clearly and comfortably.'}
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-2">
              <div className="rounded-[12px] border border-[#E5E7EB] bg-[#F7F8FA] p-5">
                <Eye size={20} className="text-[#C9A227]" />
                <h3 className="mt-2.5 text-sm font-semibold text-[#14213D]">Our Mission</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#4B5563]">
                  {content.mission ||
                    'To deliver accurate lens fitting, durable eyewear, and honest optical guidance for every generation in Sircilla.'}
                </p>
              </div>
              <div className="rounded-[12px] border border-[#E5E7EB] bg-[#F7F8FA] p-5">
                <ShieldCheck size={20} className="text-[#C9A227]" />
                <h3 className="mt-2.5 text-sm font-semibold text-[#14213D]">Our Commitment</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#4B5563]">{commitmentText}</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="overflow-hidden rounded-[12px] border border-[#E5E7EB] bg-[#F7F8FA]">
              {content.storeImageUrl ? (
                <div className="aspect-[4/3] w-full overflow-hidden">
                  <img
                    src={content.storeImageUrl}
                    alt="Nandini Opticals Store"
                    style={getFramedImageStyle(content.storeImageFrame || content.storeImageUrl)}
                    className="h-full w-full"
                  />
                </div>
              ) : (
                <div className="flex aspect-[4/3] flex-col items-center justify-center bg-[#14213D] p-6 text-center text-white">
                  <Award size={32} className="text-[#C9A227]" />
                  <p className="mt-2 text-sm font-semibold">Nandini Opticals · Sircilla</p>
                  <p className="mt-1 text-xs text-slate-300">Trusted Eyewear Store Since 2001</p>
                </div>
              )}
            </div>
            <div className="overflow-hidden rounded-[12px] border border-[#E5E7EB] bg-[#F7F8FA]">
              {content.teamImageUrl ? (
                <div className="aspect-[4/3] w-full overflow-hidden">
                  <img
                    src={content.teamImageUrl}
                    alt="Nandini Opticals Team"
                    style={getFramedImageStyle(content.teamImageFrame || content.teamImageUrl)}
                    className="h-full w-full"
                  />
                </div>
              ) : (
                <div className="flex aspect-[4/3] flex-col items-center justify-center p-6 text-center">
                  <Users size={30} className="text-[#C9A227]" />
                  <p className="mt-2 text-sm font-semibold text-[#14213D]">Dedicated Optical Care</p>
                  <p className="mt-1 text-xs text-[#4B5563]">
                    Personalized frame fitting &amp; lens guidance in Sircilla
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </RevealSection>

      {/* Timeline */}
      {timeline.length > 0 && (
        <RevealSection className="border-y border-[#E5E7EB] bg-[#F7F8FA] py-16">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
            <h2 className="text-center text-2xl font-bold text-[#14213D] sm:text-3xl">
              25+ Years in Sircilla
            </h2>
            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
              {timeline.map((step) => (
                <div
                  key={step.year}
                  className="rounded-[12px] border border-[#E5E7EB] bg-white p-6"
                >
                  <Badge tone="gold">{step.year}</Badge>
                  <h3 className="mt-3 text-lg font-semibold text-[#14213D]">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">{step.description}</p>
                </div>
              ))}
            </div>
          </div>
        </RevealSection>
      )}

      {/* FAQs */}
      <RevealSection className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <h2 className="text-center text-2xl font-bold text-[#14213D]">
          Frequently Asked Questions
        </h2>
        <div className="mt-8 divide-y divide-[#E5E7EB] rounded-[12px] border border-[#E5E7EB] bg-white px-6">
          {FAQS.map((item, idx) => (
            <div key={item.q}>
              <button
                type="button"
                onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                aria-expanded={openFaq === idx}
                className="flex w-full min-h-[52px] items-center justify-between py-4 text-left cursor-pointer"
              >
                <h3 className="pr-4 text-sm font-semibold text-[#14213D]">{item.q}</h3>
                <ChevronDown
                  size={18}
                  className={`shrink-0 text-[#14213D] transition-transform ${openFaq === idx ? 'rotate-180' : ''}`}
                />
              </button>
              {openFaq === idx && (
                <p className="pb-4 text-sm leading-relaxed text-[#4B5563]">{item.a}</p>
              )}
            </div>
          ))}
        </div>
      </RevealSection>

      {/* Visit Us CTA */}
      <section className="mx-auto max-w-[1440px] px-4 pb-16 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 rounded-[16px] border border-[#E5E7EB] bg-[#F7F8FA] p-8 sm:flex-row sm:items-center">
          <div className="space-y-1.5">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#C9A227]">
              <MapPin size={14} /> Visit Us in Sircilla
            </p>
            <h2 className="text-xl font-bold text-[#14213D]">{biz.address || 'Sircilla, Telangana, India'}</h2>
            <p className="text-sm text-[#4B5563]">{biz.timings}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/book-eye-test">
              <Button>
                <CalendarCheck size={16} /> Book Eye Test
              </Button>
            </Link>
            <Link to="/products">
              <Button variant="outline">Explore Frames</Button>
            </Link>
          </div>
        </div>
      </section>
    </PageTransition>
  );
}
