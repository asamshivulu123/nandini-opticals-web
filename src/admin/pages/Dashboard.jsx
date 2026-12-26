import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  FileEdit,
  Glasses,
  MessageCircle,
  Star,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatINR } from '../../../shared/index.js';
import { Badge } from '../../ui/index.js';
import { adminApi } from '../services/api.js';

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminApi
      .get('/admin/dashboard')
      .then((res) => setData(res.data?.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <p className="text-sm text-[#4B5563]">Loading dashboard metrics...</p>;
  }

  const m = data?.metrics || {};
  const cards = [
    { label: 'Total Products', value: m.totalProducts ?? 0, icon: Glasses, to: '/admin/products' },
    { label: 'Published Products', value: m.publishedProducts ?? 0, icon: CheckCircle2, to: '/admin/products' },
    { label: 'Draft Products', value: m.draftProducts ?? 0, icon: FileEdit, to: '/admin/products' },
    { label: 'Low-Stock Frames', value: m.lowStockProducts ?? 0, icon: AlertTriangle, to: '/admin/products' },
    { label: 'New Order Enquiries', value: m.newOrderEnquiries ?? 0, icon: MessageCircle, to: '/admin/orders' },
    { label: 'Pending Confirmations', value: m.pendingConfirmations ?? 0, icon: MessageCircle, to: '/admin/orders' },
    { label: 'Pending Reviews', value: m.pendingReviews ?? 0, icon: Star, to: '/admin/reviews' },
    { label: 'Upcoming Appointments', value: m.upcomingAppointments ?? 0, icon: CalendarCheck, to: '/admin/appointments' },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-[#14213D]">Store Overview</h1>
        <p className="mt-1 text-sm text-[#4B5563]">
          Live store metrics from Supabase PostgreSQL.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Link
            key={c.label}
            to={c.to}
            className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 transition-shadow hover:shadow-md"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#4B5563]">{c.label}</span>
              <c.icon size={18} className="text-[#C9A227]" />
            </div>
            <p className="mt-3 text-3xl font-bold text-[#14213D]">{c.value}</p>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Category Distribution Chart */}
        <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-6 lg:col-span-5">
          <h2 className="text-base font-semibold text-[#14213D]">Frames by Category</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.categoryBreakdown || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#4B5563' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#4B5563' }} />
                <Tooltip />
                <Bar dataKey="count" fill="#14213D" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Recent Order Enquiries */}
        <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#14213D]">Recent WhatsApp Order Enquiries</h2>
            <Link to="/admin/orders" className="text-xs font-semibold text-[#C9A227] hover:underline">
              View All →
            </Link>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E5E7EB] text-xs text-[#4B5563]">
                  <th className="py-2 pr-3">Ref</th>
                  <th className="py-2 pr-3">Customer</th>
                  <th className="py-2 pr-3">Total</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {(data?.recentOrderEnquiries || []).length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-xs text-[#4B5563]">
                      No order enquiries yet.
                    </td>
                  </tr>
                ) : (
                  data.recentOrderEnquiries.map((o) => (
                    <tr key={o.id}>
                      <td className="py-3 pr-3 font-mono text-xs text-[#14213D]">
                        {o.order_reference}
                      </td>
                      <td className="py-3 pr-3">
                        <p className="font-medium text-[#14213D]">{o.customer_name}</p>
                        <p className="text-xs text-[#4B5563]">{o.customer_mobile}</p>
                      </td>
                      <td className="py-3 pr-3 font-semibold text-[#14213D]">
                        {formatINR(o.estimated_total)}
                      </td>
                      <td className="py-3">
                        <Badge tone={o.status === 'confirmed' ? 'success' : 'gold'}>
                          {o.status}
                        </Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
