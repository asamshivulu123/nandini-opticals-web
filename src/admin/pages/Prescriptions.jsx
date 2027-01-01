import React, { useEffect, useState } from 'react';
import { ExternalLink, FileText, Trash2 } from 'lucide-react';
import { Badge, Button } from '../../ui/index.js';
import { adminApi } from '../services/api.js';

export default function Prescriptions() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    adminApi
      .get('/admin/prescriptions')
      .then((res) => setList(res.data?.data || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const openSignedFile = async (id) => {
    const res = await adminApi.get(`/admin/prescriptions/${id}/signed-url`);
    if (res.data?.data?.signedUrl) {
      window.open(res.data.data.signedUrl, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#14213D]">Private Prescriptions</h1>
        <p className="mt-1 text-sm text-[#4B5563]">
          Prescription files are stored privately and viewed through short-lived 2-minute signed URLs.
        </p>
      </div>

      <div className="space-y-3">
        {loading ? (
          <p className="text-sm text-[#4B5563]">Loading prescriptions...</p>
        ) : list.length === 0 ? (
          <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-8 text-center text-sm text-[#4B5563]">
            No prescriptions submitted yet.
          </div>
        ) : (
          list.map((p) => (
            <div
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-[12px] border border-[#E5E7EB] bg-white p-5"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <FileText size={16} className="text-[#C9A227]" />
                  <span className="font-semibold text-[#14213D]">
                    {p.profiles?.full_name || 'Customer'} ({p.profiles?.mobile_number || p.profiles?.email})
                  </span>
                  <Badge tone="navy">{p.submission_method}</Badge>
                </div>
                <p className="text-xs text-[#4B5563]">
                  Submitted {new Date(p.created_at).toLocaleString('en-IN')}
                </p>
                {p.submission_method === 'manual' && (
                  <p className="font-mono text-xs text-[#14213D]">
                    OD: SPH {p.right_eye?.sph ?? '-'} / CYL {p.right_eye?.cyl ?? '-'} / AXIS {p.right_eye?.axis ?? '-'} ·{' '}
                    OS: SPH {p.left_eye?.sph ?? '-'} / CYL {p.left_eye?.cyl ?? '-'} / AXIS {p.left_eye?.axis ?? '-'}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2">
                {p.submission_method === 'uploaded' && p.file_path && (
                  <Button variant="outline" size="sm" onClick={() => openSignedFile(p.id)}>
                    <ExternalLink size={14} /> Open Private Document
                  </Button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    if (!window.confirm('Delete this prescription permanently from the database and storage?')) return;
                    await adminApi.delete(`/admin/prescriptions/${p.id}`);
                    load();
                  }}
                  title="Delete prescription permanently"
                  className="rounded-[8px] border border-red-200 p-2 text-red-600 hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
