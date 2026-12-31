import React from 'react';
import { Glasses } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '../ui/index.js';
import { PageTransition } from '../components/common/MotionPrimitives.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

export default function NotFound() {
  useDocumentTitle(
    'Page Not Found',
    'The requested page could not be found on Nandini Opticals.',
    { noindex: true }
  );

  return (
    <PageTransition className="mx-auto max-w-xl px-4 py-24 text-center space-y-5">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#F7F8FA] text-[#C9A227]">
        <Glasses size={32} />
      </div>
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C9A227]">404 Error</p>
      <h1 className="text-3xl font-bold text-[#14213D]">Page Not Found</h1>
      <p className="text-sm text-[#4B5563]">
        The page you are looking for does not exist or may have moved. Explore our frames or visit our Sircilla store page.
      </p>
      <div className="flex flex-wrap justify-center gap-3 pt-2">
        <Link to="/">
          <Button>Return Home</Button>
        </Link>
        <Link to="/products">
          <Button variant="outline">Explore Frames</Button>
        </Link>
      </div>
    </PageTransition>
  );
}
