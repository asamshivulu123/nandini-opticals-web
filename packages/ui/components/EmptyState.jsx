import React from 'react';

export function EmptyState({ icon: Icon, title, description, action, className = '' }) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-[12px] border border-[#E5E7EB] bg-[#F7F8FA] px-6 py-12 text-center ${className}`}
    >
      {Icon && (
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-white border border-[#E5E7EB] text-[#14213D]">
          <Icon size={22} />
        </div>
      )}
      <h3 className="text-lg font-semibold text-[#14213D]">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-md text-sm text-[#4B5563]">{description}</p>
      )}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
