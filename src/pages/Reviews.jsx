import React, { useEffect, useState } from 'react';
import { CheckCircle2, MessageSquarePlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PUBLIC_ROUTE_META } from '../../shared/index.js';
import { Badge, Button, EmptyState, StarRating } from '../ui/index.js';
import { PageTransition } from '../components/common/MotionPrimitives.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { api } from '../services/api.js';

export default function Reviews() {
  const { isAuthenticated, profile } = useAuth();
  const reviewsMeta = PUBLIC_ROUTE_META['/reviews'];
  useDocumentTitle('Customer Reviews', reviewsMeta.description, {
    fullTitle: reviewsMeta.title,
    canonicalPath: '/reviews',
  });

  const [reviews, setReviews] = useState([]);
  const [stats, setStats] = useState({
    totalCount: 0,
    averageRating: 0,
    distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  });
  const [languageFilter, setLanguageFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const [customerName, setCustomerName] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [language, setLanguage] = useState('en');
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    if (profile?.full_name && !customerName) setCustomerName(profile.full_name);
  }, [profile, customerName]);

  useEffect(() => {
    setLoading(true);
    const query = languageFilter !== 'all' ? `?language=${languageFilter}` : '';
    api
      .get(`/reviews${query}`)
      .then((res) => {
        setReviews(res.data?.data?.reviews || []);
        setStats(
          res.data?.data?.stats || {
            totalCount: 0,
            averageRating: 0,
            distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
          }
        );
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [languageFilter]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatusMsg({ type: '', text: '' });
    setSubmitting(true);
    try {
      const res = await api.post('/reviews', { customerName, rating, comment, language });
      setComment('');
      setStatusMsg({
        type: 'success',
        text: res.data?.message || 'Submitted! Your review is pending admin approval.',
      });
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageTransition className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-8 border-b border-[#E5E7EB] pb-10 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-3">
          <Badge tone="gold">Authentic Feedback Only</Badge>
          <h1 className="text-3xl font-bold text-[#14213D]">Customer Reviews</h1>
          <p className="text-sm text-[#4B5563]">
            Read genuine feedback from customers who visited Nandini Opticals in Sircilla. Every review is moderated for authenticity.
          </p>
          <div className="pt-2 flex items-baseline gap-3">
            <span className="text-4xl font-bold text-[#14213D]">{stats.averageRating}</span>
            <StarRating rating={stats.averageRating} size={20} />
            <span className="text-sm text-[#4B5563]">({stats.totalCount} approved reviews)</span>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-2.5">
          {[5, 4, 3, 2, 1].map((star) => {
            const count = stats.distribution?.[star] || 0;
            const pct = stats.totalCount ? Math.round((count / stats.totalCount) * 100) : 0;
            return (
              <div key={star} className="flex items-center gap-3 text-xs">
                <span className="w-12 font-semibold text-[#14213D]">{star} Star</span>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#F7F8FA]">
                  <div style={{ width: `${pct}%` }} className="h-full rounded-full bg-[#C9A227]" />
                </div>
                <span className="w-10 text-right text-[#4B5563]">{count}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex gap-2">
          {[
            { id: 'all', label: 'All Languages' },
            { id: 'en', label: 'English' },
            { id: 'te', label: 'తెలుగు (Telugu)' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setLanguageFilter(f.id)}
              className={`min-h-[40px] rounded-[10px] border px-4 text-xs font-semibold cursor-pointer ${
                languageFilter === f.id
                  ? 'border-[#14213D] bg-[#14213D] text-white'
                  : 'border-[#E5E7EB] text-[#14213D]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Reviews Grid */}
      <div className="mt-8">
        {loading ? (
          <p className="text-sm text-[#4B5563]">Loading reviews...</p>
        ) : reviews.length === 0 ? (
          <EmptyState
            icon={CheckCircle2}
            title="No approved reviews yet"
            description="Only real reviews verified and approved by Nandini Opticals appear on this page."
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {reviews.map((rev) => (
              <div
                key={rev.id}
                className="flex flex-col justify-between rounded-[12px] border border-[#E5E7EB] bg-white p-6"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <StarRating rating={rev.rating} />
                    {rev.is_verified_purchase && <Badge tone="gold">Verified Customer</Badge>}
                  </div>
                  <p
                    className={`mt-4 text-sm leading-relaxed text-[#4B5563] ${
                      rev.language === 'te' ? 'telugu-font' : ''
                    }`}
                  >
                    “{rev.comment}”
                  </p>
                </div>
                <div className="mt-5 flex items-center justify-between border-t border-[#E5E7EB] pt-3 text-xs">
                  <span className="font-semibold text-[#14213D]">{rev.customer_name}</span>
                  <span className="text-[#4B5563]">
                    {new Date(rev.created_at).toLocaleDateString('en-IN')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Submission Section */}
      <section className="mt-14 rounded-[12px] border border-[#E5E7EB] bg-[#F7F8FA] p-6 sm:p-8">
        <div className="mx-auto max-w-2xl">
          <div className="flex items-center gap-2 text-[#14213D]">
            <MessageSquarePlus size={20} className="text-[#C9A227]" />
            <h2 className="text-xl font-bold">Write a Review</h2>
          </div>
          <p className="mt-1 text-sm text-[#4B5563]">
            Verified customer badges are enabled by our store owner after an in-store or online purchase. All reviews remain pending until approved.
          </p>

          {!isAuthenticated ? (
            <div className="mt-5">
              <Link to="/sign-in" state={{ from: '/reviews' }}>
                <Button>Sign In to Submit a Review</Button>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  placeholder="Your Name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="h-11 rounded-[12px] border border-[#E5E7EB] bg-white px-3.5 text-sm"
                />
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="h-11 rounded-[12px] border border-[#E5E7EB] bg-white px-3.5 text-sm"
                >
                  <option value="en">English</option>
                  <option value="te">తెలుగు (Telugu)</option>
                </select>
              </div>
              <StarRating rating={rating} size={24} interactive onChange={setRating} />
              <textarea
                rows={3}
                required
                minLength={10}
                placeholder="Share your honest experience with Nandini Opticals..."
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                className="w-full rounded-[12px] border border-[#E5E7EB] bg-white p-3.5 text-sm"
              />
              {statusMsg.text && (
                <p
                  className={`rounded-[10px] px-4 py-2 text-sm ${
                    statusMsg.type === 'error'
                      ? 'bg-red-50 text-red-700'
                      : 'bg-emerald-50 text-emerald-800'
                  }`}
                >
                  {statusMsg.text}
                </p>
              )}
              <Button type="submit" loading={submitting}>
                Submit Review
              </Button>
            </form>
          )}
        </div>
      </section>
    </PageTransition>
  );
}
