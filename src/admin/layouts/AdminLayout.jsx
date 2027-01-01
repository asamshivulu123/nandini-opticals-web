import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  CalendarCheck,
  CheckCircle2,
  ExternalLink,
  FileText,
  Film,
  FolderTree,
  Glasses,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Menu,
  Settings,
  ShoppingBag,
  Sliders,
  Star,
  Users,
  X,
} from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { BrandLogo } from '../../ui/index.js';
import { useAdminAuth } from '../context/AdminAuthContext.jsx';
import { subscribeAdminMutations } from '../services/api.js';

const NAV_ITEMS = [
  { to: '/admin', label: 'Orders', icon: ShoppingBag, end: true },
  { to: '/admin/reports', label: 'Daily Reports', icon: BarChart3 },
  { to: '/admin/dashboard', label: 'Store Overview', icon: LayoutDashboard },
  { to: '/admin/products', label: 'Products', icon: Glasses },
  { to: '/admin/categories', label: 'Categories', icon: FolderTree },
  { to: '/admin/lens-options', label: 'Lens Options', icon: Sliders },
  { to: '/admin/prescriptions', label: 'Prescriptions', icon: FileText },
  { to: '/admin/reviews', label: 'Reviews', icon: Star },
  { to: '/admin/appointments', label: 'Appointments', icon: CalendarCheck },
  { to: '/admin/customers', label: 'Customers', icon: Users },
  { to: '/admin/explore', label: 'Explore (Reels)', icon: Film },
  { to: '/admin/content', label: 'Website Content', icon: LayoutTemplate },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

export function AdminLayout() {
  useDocumentTitle('Admin Dashboard', 'Store administration for Nandini Opticals.', { noindex: true });
  const { adminProfile, signOut } = useAdminAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [adminToast, setAdminToast] = useState(null);

  useEffect(() => {
    let timer = null;
    const unsubscribe = subscribeAdminMutations((event) => {
      setAdminToast(event);
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        setAdminToast(null);
      }, 3500);
    });
    return () => {
      unsubscribe();
      if (timer) clearTimeout(timer);
    };
  }, []);

  const SidebarContent = () => (
    <div className="flex h-full flex-col bg-[#14213D] text-white">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
        <BrandLogo variant="dark" size="sm" />
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden text-white p-1"
        >
          <X size={20} />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex min-h-[44px] items-center gap-3 rounded-[10px] px-3.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-[#C9A227] text-[#14213D] font-semibold'
                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
              }`
            }
          >
            <item.icon size={18} />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-white/10 p-4 space-y-2">
        <Link
          to="/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-[40px] items-center justify-between rounded-[10px] border border-white/15 px-3 text-xs font-medium text-slate-200 hover:bg-white/10"
        >
          <span>View Storefront</span>
          <ExternalLink size={14} />
        </Link>
        <button
          type="button"
          onClick={signOut}
          className="flex min-h-[44px] w-full items-center gap-2.5 rounded-[10px] px-3 text-sm font-medium text-red-300 hover:bg-red-500/15 cursor-pointer"
        >
          <LogOut size={17} />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F7F8FA]">
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-[#14213D]/50"
          />
          <aside className="fixed left-0 top-0 bottom-0 w-68 shadow-2xl">
            <SidebarContent />
          </aside>
        </div>
      )}

      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#E5E7EB] bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="flex h-10 w-10 items-center justify-center rounded-[10px] border border-[#E5E7EB] text-[#14213D] lg:hidden cursor-pointer"
            >
              <Menu size={20} />
            </button>
            <span className="text-sm font-semibold text-[#14213D]">
              Nandini Opticals · Admin Control
            </span>
          </div>
          <div className="text-right text-xs">
            <p className="font-semibold text-[#14213D]">{adminProfile?.full_name || 'Admin'}</p>
            <p className="text-[#4B5563]">{adminProfile?.email}</p>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>

      {adminToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 top-20 z-50 flex items-center gap-2.5 rounded-[12px] border border-emerald-200 bg-white px-4 py-3 text-sm font-semibold text-[#14213D] shadow-[0_12px_30px_rgba(20,33,61,0.16)]"
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircle2 size={16} />
          </span>
          <span>{adminToast.message}</span>
          <button
            type="button"
            onClick={() => setAdminToast(null)}
            aria-label="Dismiss notification"
            className="ml-1 text-[#4B5563] hover:text-[#14213D] cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
