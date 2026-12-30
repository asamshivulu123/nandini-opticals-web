import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  BookmarkCheck,
  Calendar,
  CheckCircle2,
  CreditCard,
  Download,
  Glasses,
  Package,
  Printer,
  RefreshCw,
  Truck,
} from 'lucide-react';
import { formatINR } from '../../../shared/index.js';
import { Badge, Button } from '../../ui/index.js';
import { adminApi } from '../services/api.js';

function getTodayIST() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function getYesterdayIST() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(Date.now() - 86400000));
}

function downloadReportCsv(report, notes = '') {
  if (!report) return;
  const rows = [
    ['Nandini Opticals - Daily Sales Report', report.reportDate],
    ['Paid Orders', report.totalOrders],
    ['Pending Dispatch', report.pendingOrders],
    ['Dispatched Orders', report.dispatchedOrders],
    ['Cancelled Orders', report.cancelledOrders],
    ['Total Pieces Sold', report.totalPiecesSold],
    ['Gross Frame Sales (INR)', report.grossFrameSales],
    ['Lens Sales (INR)', report.lensSales],
    ['Coating Sales (INR)', report.coatingSales],
    ['Discount Total (INR)', report.discountTotal],
    ['Net Sales (INR)', report.netSales],
    ['Notes', notes || ''],
    [],
    ['Product Name', 'Brand', 'SKU', 'Colour', 'Pieces Sold', 'Orders', 'Frame Revenue', 'Lens Revenue', 'Total Sales', 'Remaining Stock'],
    ...(report.productBreakdown || []).map((p) => [
      p.productName,
      p.brandName,
      p.sku,
      p.frameColor,
      p.piecesSold,
      p.orderCount,
      p.frameRevenue,
      p.lensRevenue + (p.coatingRevenue || 0),
      p.totalSales,
      p.remainingStock ?? '-',
    ]),
  ];

  const csv = rows
    .map((r) =>
      r
        .map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`)
        .join(',')
    )
    .join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `nandini-daily-report-${report.reportDate}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function DailyReports() {
  const [selectedDate, setSelectedDate] = useState(() => getTodayIST());
  const [liveReport, setLiveReport] = useState(null);
  const [savedSnapshot, setSavedSnapshot] = useState(null);
  const [savedReports, setSavedReports] = useState([]);
  const [migrationRequired, setMigrationRequired] = useState(false);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const loadReports = useCallback(async (dateStr) => {
    setLoading(true);
    setFeedback({ type: '', text: '' });
    try {
      const [dailyRes, savedRes] = await Promise.all([
        adminApi.get(`/admin/reports/daily?date=${dateStr}`),
        adminApi.get('/admin/reports/saved'),
      ]);
      const data = dailyRes.data?.data || {};
      setLiveReport(data.liveReport || null);
      setSavedSnapshot(data.savedSnapshot || null);
      setNotes(data.savedSnapshot?.notes || '');
      setSavedReports(savedRes.data?.data || []);
      setMigrationRequired(Boolean(savedRes.data?.migrationRequired));
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReports(selectedDate);
  }, [selectedDate, loadReports]);

  const handleSaveReport = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      const res = await adminApi.post('/admin/reports/daily/save', {
        reportDate: selectedDate,
        notes,
      });
      const saved = res.data?.data?.savedReport;
      setSavedSnapshot(saved || null);
      if (res.data?.data?.liveReport) setLiveReport(res.data.data.liveReport);
      const listRes = await adminApi.get('/admin/reports/saved');
      setSavedReports(listRes.data?.data || []);
      setFeedback({
        type: 'success',
        text: `Daily report for ${selectedDate} saved to database successfully!`,
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const report = liveReport || {
    reportDate: selectedDate,
    totalOrders: 0,
    pendingOrders: 0,
    dispatchedOrders: 0,
    cancelledOrders: 0,
    totalPiecesSold: 0,
    grossFrameSales: 0,
    lensSales: 0,
    coatingSales: 0,
    discountTotal: 0,
    netSales: 0,
    paymentBreakdown: {},
    deliveryBreakdown: {
      store_pickup: { count: 0, amount: 0 },
      home_delivery: { count: 0, amount: 0 },
    },
    productBreakdown: [],
    lensBreakdown: [],
  };

  const isSnapshotOutdated =
    savedSnapshot &&
    (Number(savedSnapshot.net_sales) !== Number(report.netSales) ||
      Number(savedSnapshot.total_pieces_sold) !== Number(report.totalPiecesSold) ||
      Number(savedSnapshot.total_orders) !== Number(report.totalOrders));

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-[#14213D]">Daily Sales &amp; Stock Reports</h1>
          <p className="mt-1 text-sm text-[#4B5563]">
            View daily pieces sold, product-by-product sales, remaining stock, payment methods, and save daily closing reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setSelectedDate(getTodayIST())}>
            Today
          </Button>
          <Button variant="outline" size="sm" onClick={() => setSelectedDate(getYesterdayIST())}>
            Yesterday
          </Button>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
            className="h-9 rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm text-[#14213D]"
          />
          <Button variant="outline" size="sm" onClick={() => loadReports(selectedDate)}>
            <RefreshCw size={14} />
            Refresh
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => downloadReportCsv(report, notes)}
          >
            <Download size={14} />
            CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer size={14} />
            Print
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#4B5563]">
            <span>Paid Orders ({selectedDate})</span>
            <Calendar size={16} className="text-[#C9A227]" />
          </div>
          <p className="mt-2 text-3xl font-bold text-[#14213D]">{report.totalOrders}</p>
          <p className="mt-1 text-xs text-[#4B5563]">
            {report.pendingOrders} pending · {report.dispatchedOrders} dispatched
            {report.cancelledOrders > 0 ? ` · ${report.cancelledOrders} cancelled` : ''}
          </p>
        </div>

        <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#4B5563]">
            <span>Total Pieces Sold</span>
            <Package size={16} className="text-[#C9A227]" />
          </div>
          <p className="mt-2 text-3xl font-bold text-[#14213D]">{report.totalPiecesSold}</p>
          <p className="mt-1 text-xs text-[#4B5563]">
            Across {(report.productBreakdown || []).length} distinct product(s)
          </p>
        </div>

        <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#4B5563]">
            <span>Net Sales</span>
            <BarChart3 size={16} className="text-emerald-600" />
          </div>
          <p className="mt-2 text-3xl font-bold text-emerald-700">{formatINR(report.netSales)}</p>
          <p className="mt-1 text-xs text-[#4B5563]">
            Frames {formatINR(report.grossFrameSales - report.discountTotal)} · Lenses {formatINR(report.lensSales + report.coatingSales)}
          </p>
        </div>

        <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#4B5563]">
            <span>Snapshot Status</span>
            <BookmarkCheck size={16} className="text-[#C9A227]" />
          </div>
          <div className="mt-2.5">
            {savedSnapshot ? (
              <Badge tone={isSnapshotOutdated ? 'gold' : 'success'}>
                {isSnapshotOutdated ? 'Saved · New Orders Available' : 'Saved & Up to Date'}
              </Badge>
            ) : (
              <Badge tone="neutral">Not Saved Yet</Badge>
            )}
          </div>
          <p className="mt-2 text-xs text-[#4B5563]">
            {savedSnapshot
              ? `Last saved ${new Date(savedSnapshot.updated_at).toLocaleString('en-IN', {
                  timeZone: 'Asia/Kolkata',
                })}`
              : 'Click Save Report below to archive this day.'}
          </p>
        </div>
      </div>

      {/* Save Report Form */}
      <form
        onSubmit={handleSaveReport}
        className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 space-y-3 print:hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#14213D]">
              Save Daily Report Snapshot ({selectedDate})
            </h2>
            <p className="text-xs text-[#4B5563]">
              Saves today&apos;s order totals, pieces sold per product, sales revenue, and closing notes to your permanent report archive.
            </p>
          </div>
          <Button type="submit" variant="gold" loading={saving || loading}>
            <BookmarkCheck size={16} />
            {savedSnapshot ? 'Update Saved Report' : 'Save Daily Report'}
          </Button>
        </div>

        <textarea
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Optional daily closing notes (e.g. walk-in adjustments, courier summary, stock restock needed)..."
          className="w-full rounded-[10px] border border-[#E5E7EB] p-3 text-sm text-[#14213D]"
        />

        {migrationRequired && (
          <p className="rounded-[10px] border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
            Note: Run <code>supabase/migrations/005_daily_sales_reports.sql</code> in your Supabase SQL Editor to enable saving and viewing archived daily report snapshots. Live reports and CSV exports already work.
          </p>
        )}

        {feedback.text && (
          <p
            className={`flex items-center gap-2 rounded-[10px] px-3.5 py-2 text-xs font-medium ${
              feedback.type === 'error'
                ? 'bg-red-50 text-red-700'
                : 'bg-emerald-50 text-emerald-800'
            }`}
          >
            {feedback.type === 'success' && <CheckCircle2 size={15} />}
            {feedback.text}
          </p>
        )}
      </form>

      {/* Product Breakdown Table */}
      <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Glasses size={18} className="text-[#C9A227]" />
            <h2 className="text-base font-semibold text-[#14213D]">
              Products &amp; Pieces Sold ({selectedDate})
            </h2>
          </div>
          <span className="text-xs font-medium text-[#4B5563]">
            {report.totalPiecesSold} total piece(s)
          </span>
        </div>

        {loading ? (
          <p className="text-sm text-[#4B5563]">Loading daily sales breakdown...</p>
        ) : (report.productBreakdown || []).length === 0 ? (
          <div className="rounded-[10px] bg-[#F7F8FA] p-6 text-center text-sm text-[#4B5563]">
            No paid product sales recorded for {selectedDate}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E5E7EB] text-xs uppercase text-[#4B5563]">
                  <th className="py-2.5 pr-3">Product</th>
                  <th className="py-2.5 pr-3">SKU</th>
                  <th className="py-2.5 pr-3 text-right">Pieces Sold</th>
                  <th className="py-2.5 pr-3 text-right">Orders</th>
                  <th className="py-2.5 pr-3 text-right">Frame Sales</th>
                  <th className="py-2.5 pr-3 text-right">Lens Sales</th>
                  <th className="py-2.5 pr-3 text-right">Total Sales</th>
                  <th className="py-2.5 text-right">Remaining Stock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {report.productBreakdown.map((item) => (
                  <tr key={`${item.sku}-${item.productName}`}>
                    <td className="py-3 pr-3">
                      <p className="font-semibold text-[#14213D]">{item.productName}</p>
                      <p className="text-xs text-[#4B5563]">
                        {item.brandName} · {item.frameColor}
                      </p>
                    </td>
                    <td className="py-3 pr-3 font-mono text-xs text-[#4B5563]">{item.sku}</td>
                    <td className="py-3 pr-3 text-right font-bold text-[#14213D]">
                      {item.piecesSold}
                    </td>
                    <td className="py-3 pr-3 text-right text-[#4B5563]">{item.orderCount}</td>
                    <td className="py-3 pr-3 text-right text-[#4B5563]">
                      {formatINR(item.frameRevenue)}
                    </td>
                    <td className="py-3 pr-3 text-right text-[#4B5563]">
                      {formatINR((item.lensRevenue || 0) + (item.coatingRevenue || 0))}
                    </td>
                    <td className="py-3 pr-3 text-right font-bold text-[#14213D]">
                      {formatINR(item.totalSales)}
                    </td>
                    <td className="py-3 text-right">
                      {item.remainingStock === null || item.remainingStock === undefined ? (
                        <span className="text-xs text-[#4B5563]">-</span>
                      ) : item.remainingStock <= 0 ? (
                        <Badge tone="danger">0 (Out)</Badge>
                      ) : item.remainingStock <= 5 ? (
                        <Badge tone="gold">{item.remainingStock} left</Badge>
                      ) : (
                        <Badge tone="success">{item.remainingStock} in stock</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Lenses, Payments, and Delivery */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Lens Breakdown */}
        <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#14213D]">Lenses Sold</h3>
          {(report.lensBreakdown || []).length === 0 ? (
            <p className="text-xs text-[#4B5563]">No lens sales for this date.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {report.lensBreakdown.map((l) => (
                <div
                  key={`${l.lensName}-${l.usage}`}
                  className="flex items-center justify-between rounded-[8px] bg-[#F7F8FA] px-3 py-2"
                >
                  <div>
                    <p className="font-semibold text-[#14213D]">{l.lensName}</p>
                    <p className="text-[#4B5563]">{l.pieces} piece(s)</p>
                  </div>
                  <span className="font-bold text-[#14213D]">{formatINR(l.revenue)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Payment Methods */}
        <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 space-y-3">
          <div className="flex items-center gap-1.5">
            <CreditCard size={16} className="text-[#C9A227]" />
            <h3 className="text-sm font-semibold text-[#14213D]">Payment Methods</h3>
          </div>
          {Object.keys(report.paymentBreakdown || {}).length === 0 ? (
            <p className="text-xs text-[#4B5563]">No payments recorded for this date.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {Object.entries(report.paymentBreakdown).map(([method, info]) => (
                <div
                  key={method}
                  className="flex items-center justify-between rounded-[8px] bg-[#F7F8FA] px-3 py-2"
                >
                  <div>
                    <p className="font-semibold uppercase text-[#14213D]">{method}</p>
                    <p className="text-[#4B5563]">{info.count} order(s)</p>
                  </div>
                  <span className="font-bold text-[#14213D]">{formatINR(info.amount)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Delivery Breakdown */}
        <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 space-y-3">
          <div className="flex items-center gap-1.5">
            <Truck size={16} className="text-[#C9A227]" />
            <h3 className="text-sm font-semibold text-[#14213D]">Fulfillment Split</h3>
          </div>
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between rounded-[8px] bg-[#F7F8FA] px-3 py-2">
              <div>
                <p className="font-semibold text-[#14213D]">Store Pickup (Sircilla)</p>
                <p className="text-[#4B5563]">
                  {report.deliveryBreakdown?.store_pickup?.count || 0} order(s)
                </p>
              </div>
              <span className="font-bold text-[#14213D]">
                {formatINR(report.deliveryBreakdown?.store_pickup?.amount || 0)}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-[8px] bg-[#F7F8FA] px-3 py-2">
              <div>
                <p className="font-semibold text-[#14213D]">Home Delivery</p>
                <p className="text-[#4B5563]">
                  {report.deliveryBreakdown?.home_delivery?.count || 0} order(s)
                </p>
              </div>
              <span className="font-bold text-[#14213D]">
                {formatINR(report.deliveryBreakdown?.home_delivery?.amount || 0)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Saved Reports Archive */}
      <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-6 space-y-4 print:hidden">
        <div>
          <h2 className="text-base font-semibold text-[#14213D]">Saved Daily Reports Archive</h2>
          <p className="text-xs text-[#4B5563]">
            Previously saved daily closing snapshots stored in PostgreSQL.
          </p>
        </div>

        {savedReports.length === 0 ? (
          <p className="text-sm text-[#4B5563]">
            No daily reports saved yet. Click &ldquo;Save Daily Report&rdquo; above to archive your first daily summary.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E5E7EB] text-xs uppercase text-[#4B5563]">
                  <th className="py-2 pr-3">Report Date</th>
                  <th className="py-2 pr-3 text-right">Orders</th>
                  <th className="py-2 pr-3 text-right">Pieces Sold</th>
                  <th className="py-2 pr-3 text-right">Net Sales</th>
                  <th className="py-2 pr-3">Notes</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {savedReports.map((rep) => (
                  <tr key={rep.id}>
                    <td className="py-3 pr-3 font-mono text-xs font-bold text-[#14213D]">
                      {rep.report_date}
                    </td>
                    <td className="py-3 pr-3 text-right text-[#14213D]">{rep.total_orders}</td>
                    <td className="py-3 pr-3 text-right font-semibold text-[#14213D]">
                      {rep.total_pieces_sold}
                    </td>
                    <td className="py-3 pr-3 text-right font-bold text-emerald-700">
                      {formatINR(rep.net_sales)}
                    </td>
                    <td className="py-3 pr-3 text-xs text-[#4B5563] max-w-xs truncate">
                      {rep.notes || '-'}
                    </td>
                    <td className="py-3 text-right space-x-2 whitespace-nowrap">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedDate(rep.report_date)}
                      >
                        View
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          downloadReportCsv(
                            {
                              reportDate: rep.report_date,
                              totalOrders: rep.total_orders,
                              pendingOrders: rep.pending_orders,
                              dispatchedOrders: rep.dispatched_orders,
                              cancelledOrders: rep.cancelled_orders,
                              totalPiecesSold: rep.total_pieces_sold,
                              grossFrameSales: rep.gross_frame_sales,
                              lensSales: rep.lens_sales,
                              coatingSales: rep.coating_sales,
                              discountTotal: rep.discount_total,
                              netSales: rep.net_sales,
                              productBreakdown: rep.product_breakdown || [],
                            },
                            rep.notes
                          )
                        }
                      >
                        <Download size={13} /> CSV
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
