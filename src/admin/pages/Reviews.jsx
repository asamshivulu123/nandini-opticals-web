import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Badge, Button, StarRating } from '../../ui/index.js';
import { adminApi } from '../services/api.js';

export default function Reviews() {
  const [reviews, setReviews] = useState([]);

  const load = () => {
    adminApi.get('/admin/reviews').then((res) => setReviews(res.data?.data || []));
  };

  useEffect(() => {
    load();
  }, []);

  const moderate = async (id, payload) => {
    await adminApi.patch(`/admin/reviews/${id}`, payload);
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#14213D]">Review Moderation</h1>
        <p className="mt-1 text-sm text-[#4B5563]">
          Approve, reject, hide, or feature genuine customer reviews. Only approved reviews appear publicly.
        </p>
      </div>

      <div className="space-y-4">
        {reviews.length === 0 ? (
          <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-8 text-center text-sm text-[#4B5563]">
            No customer reviews submitted yet.
          </div>
        ) : (
          reviews.map((r) => (
            <div
              key={r.id}
              className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-[#14213D]">{r.customer_name}</span>
                  <StarRating rating={r.rating} />
                  <Badge tone={r.language === 'te' ? 'navy' : 'neutral'}>
                    {r.language === 'te' ? 'Telugu' : 'English'}
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    tone={
                      r.status === 'approved'
                        ? 'success'
                        : r.status === 'rejected'
                        ? 'danger'
                        : 'gold'
                    }
                  >
                    {r.status}
                  </Badge>
                  {r.is_featured && <Badge tone="gold">Featured</Badge>}
                  {r.is_verified_purchase && <Badge tone="navy">Verified</Badge>}
                </div>
              </div>

              <p className="text-sm text-[#4B5563]">“{r.comment}”</p>

              <div className="flex flex-wrap gap-2 pt-1">
                <Button size="sm" onClick={() => moderate(r.id, { status: 'approved' })}>
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => moderate(r.id, { status: 'rejected' })}
                >
                  Reject
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => moderate(r.id, { status: 'hidden' })}
                >
                  Hide
                </Button>
                <Button
                  size="sm"
                  variant="gold"
                  onClick={() => moderate(r.id, { isFeatured: !r.is_featured })}
                >
                  {r.is_featured ? 'Unfeature' : 'Feature'}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    moderate(r.id, { isVerifiedPurchase: !r.is_verified_purchase })
                  }
                >
                  {r.is_verified_purchase ? 'Remove Verified Badge' : 'Mark Verified Purchase'}
                </Button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!window.confirm('Delete this review permanently from the database?')) return;
                    await adminApi.delete(`/admin/reviews/${r.id}`);
                    load();
                  }}
                  title="Delete review permanently"
                  className="ml-auto inline-flex items-center gap-1 rounded-[8px] border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 size={14} /> Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
