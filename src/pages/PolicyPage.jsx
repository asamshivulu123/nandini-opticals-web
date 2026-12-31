import React from 'react';
import { PUBLIC_ROUTE_META } from '../../shared/index.js';
import { PageTransition } from '../components/common/MotionPrimitives.jsx';
import { useSite } from '../context/SiteContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

const DEFAULT_PRIVACY_POLICY =
  'Nandini Opticals respects your privacy. Customer contact details and prescription files are stored securely and used solely to process your orders, verify payments via Razorpay, and provide optical & in-store service.';

const DEFAULT_TERMS_CONDITIONS =
  'All orders placed on this website are confirmed upon successful online payment via Razorpay and fulfilled by Nandini Opticals, Sircilla. Stock availability, lens specifications, and delivery details are recorded immediately in your account and our store dashboard.';

export default function PolicyPage({ type = 'privacy' }) {
  const { settings } = useSite();
  const policies = settings.policies || {};
  const isPrivacy = type === 'privacy';
  const title = isPrivacy ? 'Privacy Policy' : 'Terms & Conditions';
  const canonicalPath = isPrivacy ? '/privacy-policy' : '/terms-and-conditions';
  const meta = PUBLIC_ROUTE_META[canonicalPath];

  useDocumentTitle(title, meta?.description, {
    fullTitle: meta?.title,
    canonicalPath,
  });

  const rawPrivacy = policies.privacyPolicy || '';
  const rawTerms = policies.termsConditions || '';

  const privacyText =
    !rawPrivacy || rawPrivacy.includes('via WhatsApp and in-store service')
      ? DEFAULT_PRIVACY_POLICY
      : rawPrivacy;

  const termsText =
    !rawTerms || rawTerms.includes('confirmed manually by Nandini Opticals over WhatsApp')
      ? DEFAULT_TERMS_CONDITIONS
      : rawTerms;

  return (
    <PageTransition className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <h1 className="text-3xl font-bold text-[#14213D]">{title}</h1>
      <p className="mt-2 text-xs text-[#4B5563]">Nandini Opticals · Sircilla, Telangana, India</p>
      <div className="mt-6 rounded-[12px] border border-[#E5E7EB] bg-white p-6 text-sm leading-relaxed text-[#4B5563] whitespace-pre-line">
        {isPrivacy ? privacyText : termsText}
      </div>
    </PageTransition>
  );
}
