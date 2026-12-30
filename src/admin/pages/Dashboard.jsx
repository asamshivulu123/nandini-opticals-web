import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  Clock,
  FileEdit,
  Glasses,
  Star,
  Truck,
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
    { label: "Today's Paid Orders", value: m.todayOrdersCount ?? 0, icon: Calendar, to: '/admin' },
    { label: 'Pending Dispatch', value: m.pendingOrdersCount ?? 0, icon: Clock, to: '/admin' },
    { label: 'Dispatched Orders', value: m.dispatchedOrdersCount ?? 0, icon: Truck, to: '/admin' },
    { label: "Today's Revenue", value: formatINR(m.todayRevenue ?? 0), icon: CheckCircle2, to: '/admin' },
    { label: 'Total Products', value: m.totalProducts ?? 0, icon: Glasses, to: '/admin/products' },
    { label: 'Published Products', value: m.publishedProducts ?? 0, icon: CheckCircle2, to: '/admin/products' },
    { label: 'Low-Stock Frames', value: m.lowStockProducts ?? 0, icon: AlertTriangle, to: '/admin/products' },
    { label: 'Pending Reviews', value: m.pendingReviews ?? 0, icon: Star, to: '/admin/reviews' },
    { label: 'Draft Products', value: m.draftProducts ?? 0, icon: FileEdit, to: '/admin/products' },
    { label: 'Upcoming Appointments', value: m.upcomingAppointments ?? 0, icon: CalendarCheck, to: '/admin/appointments' },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-[#14213D]">Store Overview</h1>
        <p className="mt-1 text-sm text-[#4B5563]">
          Live store metrics and confirmed Razorpay orders from Supabase PostgreSQL.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.slice(0, 8).map((c) => (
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

        {/* Recent Confirmed Orders */}
        <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#14213D]">Recent Confirmed Orders</h2>
            <Link to="/admin" className="text-xs font-semibold text-[#C9A227] hover:underline">
              View All Orders →
            </Link>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E5E7EB] text-xs text-[#4B5563]">
                  <th className="py-2 pr-3">Ref</th>
                  <th className="py-2 pr-3">Customer</th>
                  <th className="py-2 pr-3">Amount</th>
                  <th className="py-2 pr-3">Payment</th>
                  <th className="py-2">Dispatch</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {(data?.recentOrderEnquiries || []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-xs text-[#4B5563]">
                      No confirmed paid orders yet.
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
                      <td className="py-3 pr-3">
                        <Badge tone="success">Paid</Badge>
                      </td>
                      <td className="py-3">
                        <Badge tone={o.status === 'dispatched' ? 'success' : 'gold'}>
                          {o.status === 'dispatched' ? 'Dispatched' : 'Pending'}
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
