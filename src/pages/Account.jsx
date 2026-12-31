import React, { useCallback, useEffect, useState } from 'react';
import { CalendarCheck, FileText, Heart, LogOut, MapPin, PackageCheck, Plus, Star, Trash2, User } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { formatINR } from '../../shared/index.js';
import { Badge, Button } from '../ui/index.js';
import { PageTransition } from '../components/common/MotionPrimitives.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { api } from '../services/api.js';

export default function Account() {
  const navigate = useNavigate();
  const {
    isAuthenticated,
    loading: authLoading,
    customerData,
    syncError,
    signOut,
    refreshProfile,
  } = useAuth();
  useDocumentTitle('My Account', 'Manage your Nandini Opticals orders and prescriptions.', { noindex: true });

  const [data, setData] = useState({ profile: null, addresses: [], prescriptions: [], wishlist: [] });
  const [orders, setOrders] = useState([]);
  const [fullName, setFullName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [message, setMessage] = useState('');

  const [showAddrForm, setShowAddrForm] = useState(false);
  const [addr, setAddr] = useState({
    label: 'Home',
    houseNumber: '',
    streetLocality: '',
    cityVillage: '',
    district: '',
    pinCode: '',
    landmark: '',
  });

  const loadAccount = useCallback(async () => {
    const imported = await refreshProfile();
    if (imported) {
      setData(imported);
      setFullName(imported.profile?.full_name || '');
      setMobileNumber(imported.profile?.mobile_number || '');
    }
  }, [refreshProfile]);

  useEffect(() => {
    if (customerData?.profile) {
      setData(customerData);
      setFullName((prev) => prev || customerData.profile.full_name || '');
      setMobileNumber((prev) => prev || customerData.profile.mobile_number || '');
    }
  }, [customerData]);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      navigate('/sign-in', { state: { from: '/account' }, replace: true });
    }
  }, [authLoading, isAuthenticated, navigate]);

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      api
        .get('/orders')
        .then((res) => setOrders(res.data?.data || []))
        .catch(() => {});
    }
  }, [authLoading, isAuthenticated]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setMessage('');
    try {
      await api.patch('/profile', { fullName, mobileNumber });
      await refreshProfile();
      setMessage('Profile updated successfully.');
    } catch (err) {
      setMessage(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddAddress = async (e) => {
    e.preventDefault();
    await api.post('/addresses', addr);
    setAddr({
      label: 'Home',
      houseNumber: '',
      streetLocality: '',
      cityVillage: '',
      district: '',
      pinCode: '',
      landmark: '',
    });
    setShowAddrForm(false);
    loadAccount();
  };

  const handleOpenPrescription = async (id) => {
    try {
      const res = await api.get(`/prescriptions/${id}/signed-url`);
      const url = res.data?.data?.signedUrl;
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
    } catch {
      // ignore
    }
  };

  return (
    <PageTransition className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E7EB] pb-6">
        <div>
          <h1 className="text-2xl font-bold text-[#14213D] sm:text-3xl">Customer Account</h1>
          <p className="mt-1 text-sm text-[#4B5563]">
            Manage your profile, saved addresses, prescriptions, and wishlist.
          </p>
        </div>
        <Button variant="outline" onClick={signOut}>
          <LogOut size={16} /> Logout
        </Button>
      </div>

      {syncError && (
        <div className="mt-6 rounded-[12px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {syncError}
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Profile Info */}
        <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-6 lg:col-span-5 space-y-4">
          <div className="flex items-center gap-2 text-[#14213D]">
            <User size={18} className="text-[#C9A227]" />
            <h2 className="text-lg font-semibold">Profile Information</h2>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#4B5563]">Full Name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 h-11 w-full rounded-[12px] border border-[#E5E7EB] px-3.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#4B5563]">Mobile Number</label>
              <input
                type="tel"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                className="mt-1 h-11 w-full rounded-[12px] border border-[#E5E7EB] px-3.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#4B5563]">Email</label>
              <input
                type="email"
                disabled
                value={data.profile?.email || ''}
                className="mt-1 h-11 w-full rounded-[12px] border border-[#E5E7EB] bg-[#F7F8FA] px-3.5 text-sm text-[#4B5563]"
              />
            </div>
            {data.profile?.is_review_eligible && (
              <Badge tone="gold">Verified Purchase Review Eligible</Badge>
            )}
            {message && <p className="text-xs font-medium text-emerald-700">{message}</p>}
            <Button type="submit" loading={savingProfile}>
              Save Profile
            </Button>
          </form>

          <div className="border-t border-[#E5E7EB] pt-4 flex flex-wrap gap-2.5">
            <Link to="/book-eye-test">
              <Button variant="outline" size="sm">
                <CalendarCheck size={15} /> Book Eye Test
              </Button>
            </Link>
            <Link to="/reviews">
              <Button variant="outline" size="sm">
                <Star size={15} /> Submit Review
              </Button>
            </Link>
          </div>
        </section>

        {/* Addresses, Orders & Prescriptions */}
        <div className="space-y-8 lg:col-span-7">
          {/* Confirmed Orders */}
          <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#14213D]">
              <PackageCheck size={18} className="text-[#C9A227]" />
              <h2 className="text-lg font-semibold">My Confirmed Orders</h2>
            </div>
            {orders.length === 0 ? (
              <p className="text-sm text-[#4B5563]">
                No paid orders yet. Completed Razorpay orders will appear here with payment and dispatch status.
              </p>
            ) : (
              <div className="space-y-3">
                {orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="rounded-[10px] border border-[#E5E7EB] bg-[#F7F8FA] p-4 text-xs space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-[#14213D]">
                          {ord.order_reference}
                        </span>
                        <span className="ml-2 text-[#4B5563]">
                          {new Date(ord.paid_at || ord.created_at).toLocaleDateString('en-IN', {
                            timeZone: 'Asia/Kolkata',
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Badge tone="success">Paid</Badge>
                        <Badge tone={ord.status === 'dispatched' ? 'success' : 'gold'}>
                          {ord.status === 'dispatched' ? 'Dispatched' : 'Pending Dispatch'}
                        </Badge>
                      </div>
                    </div>
                    <div className="space-y-1 text-[#4B5563]">
                      {(ord.order_enquiry_items || []).map((item) => (
                        <p key={item.id}>
                          {item.product_name} × {item.quantity} ({item.lens_type_name || 'Standard'})
                        </p>
                      ))}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] pt-2">
                      <span className="font-mono text-[11px] text-[#4B5563]">
                        {ord.razorpay_payment_id ? `Payment ID: ${ord.razorpay_payment_id}` : ''}
                      </span>
                      <span className="text-sm font-bold text-[#14213D]">
                        {formatINR(ord.estimated_total)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Saved Addresses */}
          <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[#14213D]">
                <MapPin size={18} className="text-[#C9A227]" />
                <h2 className="text-lg font-semibold">Saved Addresses</h2>
              </div>
              <Button variant="outline" size="sm" onClick={() => setShowAddrForm((v) => !v)}>
                <Plus size={15} /> Add Address
              </Button>
            </div>

            {showAddrForm && (
              <form onSubmit={handleAddAddress} className="grid grid-cols-1 gap-3 rounded-[12px] bg-[#F7F8FA] p-4 sm:grid-cols-2">
                <input
                  placeholder="Label (Home / Office)"
                  value={addr.label}
                  onChange={(e) => setAddr((p) => ({ ...p, label: e.target.value }))}
                  className="h-10 rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm"
                />
                <input
                  required
                  placeholder="House / Building No."
                  value={addr.houseNumber}
                  onChange={(e) => setAddr((p) => ({ ...p, houseNumber: e.target.value }))}
                  className="h-10 rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm"
                />
                <input
                  required
                  placeholder="Street / Locality"
                  value={addr.streetLocality}
                  onChange={(e) => setAddr((p) => ({ ...p, streetLocality: e.target.value }))}
                  className="h-10 rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm"
                />
                <input
                  required
                  placeholder="City / Village"
                  value={addr.cityVillage}
                  onChange={(e) => setAddr((p) => ({ ...p, cityVillage: e.target.value }))}
                  className="h-10 rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm"
                />
                <input
                  required
                  placeholder="District"
                  value={addr.district}
                  onChange={(e) => setAddr((p) => ({ ...p, district: e.target.value }))}
                  className="h-10 rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm"
                />
                <input
                  required
                  placeholder="PIN Code"
                  value={addr.pinCode}
                  onChange={(e) => setAddr((p) => ({ ...p, pinCode: e.target.value }))}
                  className="h-10 rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm"
                />
                <Button type="submit" size="sm" className="sm:col-span-2">
                  Save Address
                </Button>
              </form>
            )}

            {data.addresses.length === 0 ? (
              <p className="text-sm text-[#4B5563]">No saved addresses yet.</p>
            ) : (
              <div className="space-y-2.5">
                {data.addresses.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-start justify-between rounded-[10px] border border-[#E5E7EB] p-3.5 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-[#14213D]">{a.label}</p>
                      <p className="text-xs text-[#4B5563]">
                        {a.house_number}, {a.street_locality}, {a.city_village}, {a.district} - {a.pin_code}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.delete(`/addresses/${a.id}`);
                        loadAccount();
                      }}
                      className="text-red-600 p-1 cursor-pointer"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Saved Prescriptions */}
          <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#14213D]">
              <FileText size={18} className="text-[#C9A227]" />
              <h2 className="text-lg font-semibold">Saved Prescriptions (Private)</h2>
            </div>
            {data.prescriptions.length === 0 ? (
              <p className="text-sm text-[#4B5563]">
                No saved prescriptions yet. Prescriptions submitted with your consent appear here.
              </p>
            ) : (
              <div className="space-y-3">
                {data.prescriptions.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#E5E7EB] p-3.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#14213D] capitalize">
                        {p.submission_method} Prescription
                      </p>
                      <p className="text-[#4B5563]">
                        {new Date(p.created_at).toLocaleDateString('en-IN')}
                        {p.file_name ? ` · ${p.file_name}` : ''}
                      </p>
                    </div>
                    {p.submission_method === 'uploaded' && p.file_name && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenPrescription(p.id)}
                      >
                        View Private File
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Wishlist */}
          {data.wishlist.length > 0 && (
            <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-6 space-y-4">
              <div className="flex items-center gap-2 text-[#14213D]">
                <Heart size={18} className="text-[#C9A227]" />
                <h2 className="text-lg font-semibold">Saved Frames</h2>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {data.wishlist.map((w) => (
                  <Link
                    key={w.id}
                    to={`/products/${w.products?.slug}`}
                    className="flex items-center gap-3 rounded-[10px] border border-[#E5E7EB] p-3 hover:border-[#14213D]"
                  >
                    <div className="h-14 w-16 shrink-0 rounded-[8px] border border-[#E5E7EB] bg-[#F7F8FA] overflow-hidden">
                      {w.products?.product_images?.[0]?.image_url && (
                        <img
                          src={w.products.product_images[0].image_url}
                          alt={w.products.name}
                          className="h-full w-full object-cover object-center"
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#14213D]">
                        {w.products?.name}
                      </p>
                      <p className="text-xs text-[#4B5563]">{w.products?.frame_color}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </PageTransition>
  );
}
