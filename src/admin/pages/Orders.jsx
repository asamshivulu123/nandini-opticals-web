import React, { useCallback, useEffect, useState } from 'react';
import { FileText, MessageCircle } from 'lucide-react';
import { buildWhatsAppLink, formatINR } from '../../../shared/index.js';
import { Badge, Button } from '../../ui/index.js';
import { adminApi } from '../services/api.js';

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [selected, setSelected] = useState(null);
  const [notesDraft, setNotesDraft] = useState('');

  const loadOrders = useCallback(() => {
    adminApi
      .get(`/admin/order-enquiries?status=${statusFilter}`)
      .then((res) => setOrders(res.data?.data || []));
  }, [statusFilter]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const updateOrder = async (id, payload) => {
    await adminApi.patch(`/admin/order-enquiries/${id}`, payload);
    loadOrders();
    if (selected?.id === id) {
      setSelected((prev) => ({ ...prev, ...payload }));
    }
  };

  const openPrescriptionFile = async (prescriptionId) => {
    const res = await adminApi.get(`/admin/prescriptions/${prescriptionId}/signed-url`);
    if (res.data?.data?.signedUrl) {
      window.open(res.data.data.signedUrl, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#14213D]">WhatsApp Order Enquiries</h1>
          <p className="mt-1 text-sm text-[#4B5563]">
            Internal admin workflow to contact customers on WhatsApp and confirm orders manually.
          </p>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm"
        >
          <option value="all">All Statuses</option>
          <option value="new">New</option>
          <option value="contacted">Contacted</option>
          <option value="confirmed">Confirmed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-5">
          {orders.length === 0 ? (
            <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-8 text-center text-sm text-[#4B5563]">
              No order enquiries found.
            </div>
          ) : (
            orders.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => {
                  setSelected(o);
                  setNotesDraft(o.admin_notes || '');
                }}
                className={`w-full rounded-[12px] border bg-white p-4 text-left transition-all cursor-pointer ${
                  selected?.id === o.id
                    ? 'border-[#14213D] ring-1 ring-[#14213D]'
                    : 'border-[#E5E7EB] hover:border-[#14213D]/50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-[#14213D]">
                    {o.order_reference}
                  </span>
                  <Badge tone={o.status === 'confirmed' ? 'success' : o.status === 'cancelled' ? 'danger' : 'gold'}>
                    {o.status}
                  </Badge>
                </div>
                <p className="mt-2 font-semibold text-[#14213D]">{o.customer_name}</p>
                <div className="mt-1 flex items-center justify-between text-xs text-[#4B5563]">
                  <span>{o.customer_mobile}</span>
                  <span className="font-bold text-[#14213D]">{formatINR(o.estimated_total)}</span>
                </div>
              </button>
            ))
          )}
        </div>

        <div className="lg:col-span-7">
          {selected ? (
            <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] pb-4">
                <div>
                  <p className="font-mono text-xs text-[#C9A227]">{selected.order_reference}</p>
                  <h2 className="text-xl font-bold text-[#14213D]">{selected.customer_name}</h2>
                  <p className="text-xs text-[#4B5563]">
                    {selected.customer_mobile} · {selected.customer_email}
                  </p>
                </div>
                <a
                  href={buildWhatsAppLink(
                    `Hello ${selected.customer_name}, regarding your Nandini Opticals enquiry ${selected.order_reference}.`,
                    selected.customer_mobile
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button variant="gold" size="sm">
                    <MessageCircle size={15} /> Open Customer WhatsApp
                  </Button>
                </a>
              </div>

              <div className="space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
                  Frame &amp; Lens Configuration
                </h3>
                {(selected.order_enquiry_items || []).map((item) => (
                  <div
                    key={item.id}
                    className="rounded-[10px] border border-[#E5E7EB] bg-[#F7F8FA] p-4 text-sm space-y-1.5"
                  >
                    <div className="flex justify-between font-semibold text-[#14213D]">
                      <span>
                        {item.product_name} ({item.sku}) × {item.quantity}
                      </span>
                      <span>{formatINR(item.line_total)}</span>
                    </div>
                    <p className="text-xs text-[#4B5563]">
                      Usage: {item.lens_usage} · Lens: {item.lens_type_name} · Rx Method:{' '}
                      {item.prescription_method}
                    </p>
                    {item.prescription_id && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openPrescriptionFile(item.prescription_id)}
                      >
                        <FileText size={14} /> View Linked Prescription
                      </Button>
                    )}
                  </div>
                ))}
              </div>

              <div className="rounded-[10px] border border-[#E5E7EB] p-4 text-xs space-y-1">
                <p className="font-semibold text-[#14213D]">
                  Delivery: {selected.delivery_method === 'home_delivery' ? 'Home Delivery' : 'Store Pickup (Sircilla)'}
                </p>
                {selected.delivery_method === 'home_delivery' && (
                  <p className="text-[#4B5563]">
                    {selected.delivery_address?.houseNumber}, {selected.delivery_address?.streetLocality},{' '}
                    {selected.delivery_address?.cityVillage}, {selected.delivery_address?.district} -{' '}
                    {selected.delivery_address?.pinCode}
                  </p>
                )}
                <p className="pt-1 font-bold text-sm text-[#14213D]">
                  Estimated Total: {formatINR(selected.estimated_total)}
                </p>
              </div>

              <div className="space-y-3 border-t border-[#E5E7EB] pt-4">
                <label className="block text-xs font-semibold text-[#14213D]">Internal Admin Notes</label>
                <textarea
                  rows={2}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  className="w-full rounded-[10px] border border-[#E5E7EB] p-3 text-sm"
                />
                <div className="flex flex-wrap gap-2">
                  {['new', 'contacted', 'confirmed', 'cancelled'].map((st) => (
                    <Button
                      key={st}
                      size="sm"
                      variant={selected.status === st ? 'primary' : 'outline'}
                      onClick={() => updateOrder(selected.id, { status: st, adminNotes: notesDraft })}
                    >
                      Mark {st}
                    </Button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-12 text-center text-sm text-[#4B5563]">
              Select an order enquiry on the left to view full details.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
