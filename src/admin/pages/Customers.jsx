import React, { useEffect, useState } from 'react';
import { Badge, Button } from '../../ui/index.js';
import { adminApi } from '../services/api.js';

export default function Customers() {
  const [customers, setCustomers] = useState([]);
  const [enquiries, setEnquiries] = useState([]);

  const load = () => {
    Promise.all([
      adminApi.get('/admin/customers'),
      adminApi.get('/admin/contact-enquiries'),
    ]).then(([custRes, enqRes]) => {
      setCustomers(custRes.data?.data || []);
      setEnquiries(enqRes.data?.data || []);
    });
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-[#14213D]">Customers &amp; Contact Enquiries</h1>
        <p className="mt-1 text-sm text-[#4B5563]">
          Mark customers as eligible for verified purchase reviews after completing an order.
        </p>
      </div>

      <section className="overflow-x-auto rounded-[12px] border border-[#E5E7EB] bg-white">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-[#E5E7EB] bg-[#F7F8FA] text-xs uppercase text-[#4B5563]">
              <th className="p-4">Customer</th>
              <th className="p-4">Contact</th>
              <th className="p-4">Role</th>
              <th className="p-4">Review Eligibility</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E7EB]">
            {customers.map((c) => (
              <tr key={c.id}>
                <td className="p-4 font-semibold text-[#14213D]">{c.full_name || 'Customer'}</td>
                <td className="p-4 text-xs text-[#4B5563]">
                  <p>{c.email}</p>
                  <p>{c.mobile_number}</p>
                </td>
                <td className="p-4">
                  <Badge tone={c.role === 'admin' ? 'gold' : 'neutral'}>{c.role}</Badge>
                </td>
                <td className="p-4">
                  <Button
                    size="sm"
                    variant={c.is_review_eligible ? 'gold' : 'outline'}
                    onClick={async () => {
                      await adminApi.patch(`/admin/customers/${c.id}/review-eligibility`, {
                        isReviewEligible: !c.is_review_eligible,
                      });
                      load();
                    }}
                  >
                    {c.is_review_eligible ? 'Eligible (Verified)' : 'Mark Review Eligible'}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-6 space-y-4">
        <h2 className="text-lg font-semibold text-[#14213D]">Contact Enquiries</h2>
        {enquiries.length === 0 ? (
          <p className="text-sm text-[#4B5563]">No contact enquiries received yet.</p>
        ) : (
          <div className="divide-y divide-[#E5E7EB]">
            {enquiries.map((e) => (
              <div key={e.id} className="py-3.5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="font-semibold text-[#14213D]">
                    {e.subject} — {e.name} ({e.mobile_number})
                  </p>
                  <p className="text-xs text-[#4B5563] mt-1">{e.message}</p>
                </div>
                <Button
                  size="sm"
                  variant={e.status === 'resolved' ? 'gold' : 'outline'}
                  onClick={async () => {
                    await adminApi.patch(`/admin/contact-enquiries/${e.id}`, {
                      status: e.status === 'resolved' ? 'new' : 'resolved',
                    });
                    load();
                  }}
                >
                  {e.status === 'resolved' ? 'Resolved' : 'Mark Resolved'}
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
