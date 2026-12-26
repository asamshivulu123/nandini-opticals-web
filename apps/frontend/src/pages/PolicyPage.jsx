import React from 'react';
import { PageTransition } from '../components/common/MotionPrimitives.jsx';
import { useSite } from '../context/SiteContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

export default function PolicyPage({ type = 'privacy' }) {
  const { settings } = useSite();
  const policies = settings.policies || {};
  const isPrivacy = type === 'privacy';
  const title = isPrivacy ? 'Privacy Policy' : 'Terms & Conditions';

  useDocumentTitle(title);

  return (
    <PageTransition className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <h1 className="text-3xl font-bold text-[#14213D]">{title}</h1>
      <p className="mt-2 text-xs text-[#4B5563]">Nandini Opticals · Sircilla, Telangana, India</p>
      <div className="mt-6 rounded-[12px] border border-[#E5E7EB] bg-white p-6 text-sm leading-relaxed text-[#4B5563] whitespace-pre-line">
        {isPrivacy ? policies.privacyPolicy : policies.termsConditions}
      </div>
    </PageTransition>
  );
}
