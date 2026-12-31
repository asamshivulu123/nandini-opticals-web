import React, { useEffect, useState } from 'react';
import { CalendarCheck, CheckCircle2, Clock, MessageCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  PUBLIC_ROUTE_META,
  buildAppointmentWhatsAppMessage,
  buildWhatsAppLink,
} from '../../shared/index.js';
import { Badge, Button } from '../ui/index.js';
import { PageTransition } from '../components/common/MotionPrimitives.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { api } from '../services/api.js';

export default function BookEyeTest() {
  const { isAuthenticated, profile } = useAuth();
  const eyeTestMeta = PUBLIC_ROUTE_META['/book-eye-test'];
  useDocumentTitle('Book Eye Test', eyeTestMeta.description, {
    fullTitle: eyeTestMeta.title,
    canonicalPath: '/book-eye-test',
  });

  const todayStr = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(todayStr);
  const [slotsData, setSlotsData] = useState({ isHoliday: false, holidayReason: '', slots: [] });
  const [loadingSlots, setLoadingSlots] = useState(false);

  const [form, setForm] = useState({
    customerName: '',
    mobileNumber: '',
    email: '',
    slotId: '',
    reason: 'Routine Eye Check-Up',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [booked, setBooked] = useState(null);

  useEffect(() => {
    if (profile) {
      setForm((p) => ({
        ...p,
        customerName: p.customerName || profile.full_name || '',
        mobileNumber: p.mobileNumber || profile.mobile_number || '',
        email: p.email || profile.email || '',
      }));
    }
  }, [profile]);

  useEffect(() => {
    setLoadingSlots(true);
    api
      .get(`/appointments/slots?date=${date}`)
      .then((res) => {
        const data = res.data?.data || { isHoliday: false, slots: [] };
        setSlotsData(data);
        const firstAvailable = (data.slots || []).find((s) => s.isAvailable);
        setForm((p) => ({ ...p, slotId: firstAvailable?.id || '' }));
      })
      .catch(() => {})
      .finally(() => setLoadingSlots(false));
  }, [date]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await api.post('/appointments', {
        ...form,
        appointmentDate: date,
      });
      setBooked(res.data?.data);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (booked) {
    const waMsg = buildAppointmentWhatsAppMessage({
      referenceCode: booked.reference_code,
      customerName: booked.customer_name,
      mobileNumber: booked.mobile_number,
      appointmentDate: booked.appointment_date,
      slotLabel: booked.appointment_slots?.slot_label,
      reason: booked.reason,
      notes: booked.notes,
    });
    const waUrl = buildWhatsAppLink(waMsg);

    return (
      <PageTransition className="mx-auto max-w-2xl px-4 py-16 text-center space-y-6">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <CheckCircle2 size={32} />
        </div>
        <Badge tone="gold">Reference: {booked.reference_code}</Badge>
        <h1 className="text-2xl font-bold text-[#14213D]">Appointment Request Submitted</h1>
        <p className="text-sm text-[#4B5563]">
          Your slot for <strong className="text-[#14213D]">{booked.appointment_date}</strong> (
          {booked.appointment_slots?.slot_label}) has been recorded. Send a quick confirmation message on WhatsApp to{' '}
          <strong className="text-[#14213D]">+91 8142772048</strong>; our store owner will confirm your booking manually.
        </p>
        <a
          href={waUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[12px] bg-[#14213D] px-6 text-sm font-semibold text-white"
        >
          <MessageCircle size={18} className="text-[#C9A227]" />
          Confirm Appointment on WhatsApp
        </a>
      </PageTransition>
    );
  }

  return (
    <PageTransition className="mx-auto max-w-[1100px] px-4 py-10 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <Badge tone="navy">In-Store Appointment · Sircilla</Badge>
        <h1 className="mt-3 text-3xl font-bold text-[#14213D]">Book Your Eye Test</h1>
        <p className="mt-2 text-sm text-[#4B5563]">
          Visit Nandini Opticals for personalized eye care, frame fitting, and vision testing.
        </p>
      </div>

      {!isAuthenticated ? (
        <div className="mt-8 rounded-[12px] border border-[#E5E7EB] bg-[#F7F8FA] p-8 text-center space-y-4">
          <CalendarCheck size={32} className="mx-auto text-[#C9A227]" />
          <h2 className="text-lg font-semibold text-[#14213D]">Sign in to book an eye test</h2>
          <p className="mx-auto max-w-md text-sm text-[#4B5563]">
            Please sign in with your account to reserve a date and time slot at our Sircilla store.
          </p>
          <Link to="/sign-in" state={{ from: '/book-eye-test' }}>
            <Button>Sign In to Continue</Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-5 rounded-[12px] border border-[#E5E7EB] bg-white p-6 lg:col-span-7">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-[#14213D]">Customer Name *</label>
                <input
                  type="text"
                  required
                  value={form.customerName}
                  onChange={(e) => setForm((p) => ({ ...p, customerName: e.target.value }))}
                  className="mt-1.5 h-11 w-full rounded-[12px] border border-[#E5E7EB] px-3.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#14213D]">Mobile Number *</label>
                <input
                  type="tel"
                  required
                  value={form.mobileNumber}
                  onChange={(e) => setForm((p) => ({ ...p, mobileNumber: e.target.value }))}
                  className="mt-1.5 h-11 w-full rounded-[12px] border border-[#E5E7EB] px-3.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#14213D]">Email</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  className="mt-1.5 h-11 w-full rounded-[12px] border border-[#E5E7EB] px-3.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#14213D]">Reason for Visit *</label>
                <select
                  value={form.reason}
                  onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))}
                  className="mt-1.5 h-11 w-full rounded-[12px] border border-[#E5E7EB] px-3.5 text-sm"
                >
                  <option value="Routine Eye Check-Up">Routine Eye Check-Up</option>
                  <option value="New Spectacles Power Check">New Spectacles Power Check</option>
                  <option value="Progressive Lens Consultation">Progressive Lens Consultation</option>
                  <option value="Kids Vision Check">Kids Vision Check</option>
                  <option value="Frame Fitting & Adjustment">Frame Fitting &amp; Adjustment</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#14213D]">Additional Notes</label>
              <textarea
                rows={3}
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                placeholder="Any specific concerns or preferred frame style..."
                className="mt-1.5 w-full rounded-[12px] border border-[#E5E7EB] p-3 text-sm"
              />
            </div>

            {errorMsg && (
              <p className="rounded-[10px] bg-red-50 px-4 py-2.5 text-sm text-red-700">{errorMsg}</p>
            )}

            <Button type="submit" loading={submitting} disabled={!form.slotId || slotsData.isHoliday}>
              Request Appointment
            </Button>
          </div>

          <div className="space-y-4 rounded-[12px] border border-[#E5E7EB] bg-[#F7F8FA] p-6 lg:col-span-5">
            <div>
              <label className="block text-sm font-semibold text-[#14213D]">
                Select Preferred Date *
              </label>
              <input
                type="date"
                min={todayStr}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-2 h-11 w-full rounded-[12px] border border-[#E5E7EB] bg-white px-3.5 text-sm text-[#14213D]"
              />
            </div>

            <div>
              <p className="flex items-center gap-1.5 text-sm font-semibold text-[#14213D]">
                <Clock size={16} className="text-[#C9A227]" /> Available Time Slots
              </p>

              {loadingSlots ? (
                <p className="mt-3 text-xs text-[#4B5563]">Checking availability...</p>
              ) : slotsData.isHoliday ? (
                <div className="mt-3 rounded-[10px] border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  Store closed on this date ({slotsData.holidayReason}). Please choose another date.
                </div>
              ) : (
                <div className="mt-3 grid grid-cols-1 gap-2">
                  {slotsData.slots.map((slot) => (
                    <button
                      key={slot.id}
                      type="button"
                      disabled={!slot.isAvailable}
                      onClick={() => setForm((p) => ({ ...p, slotId: slot.id }))}
                      className={`flex min-h-[44px] items-center justify-between rounded-[10px] border px-3.5 text-xs font-medium transition-colors ${
                        !slot.isAvailable
                          ? 'border-[#E5E7EB] bg-[#E5E7EB]/40 text-[#4B5563]/60 cursor-not-allowed'
                          : form.slotId === slot.id
                          ? 'border-[#14213D] bg-[#14213D] text-white cursor-pointer'
                          : 'border-[#E5E7EB] bg-white text-[#14213D] hover:border-[#14213D] cursor-pointer'
                      }`}
                    >
                      <span>{slot.slot_label}</span>
                      <span>
                        {slot.isAvailable ? `${slot.availableCount} left` : 'Booked'}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </form>
      )}
    </PageTransition>
  );
}
