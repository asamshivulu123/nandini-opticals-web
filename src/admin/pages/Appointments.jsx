import React, { useEffect, useState } from 'react';
import { MessageCircle, Trash2 } from 'lucide-react';
import { buildWhatsAppLink } from '../../../shared/index.js';
import { Badge, Button } from '../../ui/index.js';
import { adminApi } from '../services/api.js';

export default function Appointments() {
  const [data, setData] = useState({ appointments: [], slots: [], holidays: [] });
  const [holidayDate, setHolidayDate] = useState('');
  const [holidayReason, setHolidayReason] = useState('Store Holiday');

  const load = () => {
    adminApi.get('/admin/appointments').then((res) => setData(res.data?.data || {}));
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-[#14213D]">Eye Test Appointments</h1>

      <div className="space-y-3">
        {(data.appointments || []).length === 0 ? (
          <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-8 text-center text-sm text-[#4B5563]">
            No eye test appointments booked yet.
          </div>
        ) : (
          data.appointments.map((a) => (
            <div
              key={a.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-[12px] border border-[#E5E7EB] bg-white p-5"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#C9A227]">
                    {a.reference_code}
                  </span>
                  <Badge tone={a.status === 'confirmed' ? 'success' : 'gold'}>{a.status}</Badge>
                </div>
                <p className="mt-1 font-semibold text-[#14213D]">
                  {a.customer_name} · {a.mobile_number}
                </p>
                <p className="text-xs text-[#4B5563]">
                  {a.appointment_date} ({a.appointment_slots?.slot_label}) · {a.reason}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={buildWhatsAppLink(
                    `Hello ${a.customer_name}, confirming your eye test appointment (${a.reference_code}) on ${a.appointment_date} at Nandini Opticals, Sircilla.`,
                    a.mobile_number
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button variant="outline" size="sm">
                    <MessageCircle size={14} /> WhatsApp
                  </Button>
                </a>
                {['confirmed', 'completed', 'cancelled'].map((st) => (
                  <Button
                    key={st}
                    size="sm"
                    variant={a.status === st ? 'primary' : 'outline'}
                    onClick={async () => {
                      await adminApi.patch(`/admin/appointments/${a.id}`, { status: st });
                      load();
                    }}
                  >
                    {st}
                  </Button>
                ))}
                <button
                  type="button"
                  onClick={async () => {
                    if (!window.confirm('Delete this appointment permanently from the database?')) return;
                    await adminApi.delete(`/admin/appointments/${a.id}`);
                    load();
                  }}
                  title="Delete appointment permanently"
                  className="rounded-[8px] border border-red-200 p-2 text-red-600 hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Holiday Blocking */}
      <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-6 space-y-4">
        <h2 className="text-lg font-semibold text-[#14213D]">Holiday Blocking</h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!holidayDate) return;
            await adminApi.post('/admin/appointment-holidays', { holidayDate, reason: holidayReason });
            setHolidayDate('');
            load();
          }}
          className="flex flex-wrap gap-3"
        >
          <input
            type="date"
            required
            value={holidayDate}
            onChange={(e) => setHolidayDate(e.target.value)}
            className="h-10 rounded-[10px] border border-[#E5E7EB] px-3 text-sm"
          />
          <input
            placeholder="Reason"
            value={holidayReason}
            onChange={(e) => setHolidayReason(e.target.value)}
            className="h-10 flex-1 rounded-[10px] border border-[#E5E7EB] px-3 text-sm"
          />
          <Button type="submit" size="sm">
            Block Date
          </Button>
        </form>

        <div className="flex flex-wrap gap-2">
          {(data.holidays || []).map((h) => (
            <div
              key={h.id}
              className="inline-flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-1.5 text-xs"
            >
              <span>
                {h.holiday_date} ({h.reason})
              </span>
              <button
                type="button"
                onClick={async () => {
                  await adminApi.delete(`/admin/appointment-holidays/${h.id}`);
                  load();
                }}
                className="text-red-600 cursor-pointer"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
