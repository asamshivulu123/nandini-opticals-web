import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { Button } from '@nandini/ui';

export default function AdminRedirect() {
  const adminUrl = import.meta.env.VITE_ADMIN_URL || 'http://localhost:5174';

  return (
    <div className="mx-auto max-w-lg px-4 py-24 text-center space-y-4">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#14213D] text-[#C9A227]">
        <ShieldCheck size={26} />
      </div>
      <h1 className="text-2xl font-bold text-[#14213D]">Nandini Opticals Admin Portal</h1>
      <p className="text-sm text-[#4B5563]">
        The dedicated Admin Dashboard runs as a separate secure application.
      </p>
      <a href={adminUrl} className="inline-block">
        <Button>Open Admin Dashboard</Button>
      </a>
    </div>
  );
}
