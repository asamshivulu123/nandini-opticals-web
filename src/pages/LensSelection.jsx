import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  FileText,
  Glasses,
  Info,
  Layers,
  MessageCircle,
  Monitor,
  ShieldCheck,
  ShoppingBag,
  Store,
  Trash2,
  Upload,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ALLOWED_PRESCRIPTION_MIME_TYPES,
  LENS_USAGES,
  MAX_PRESCRIPTION_FILE_SIZE_BYTES,
  buildWhatsAppLink,
  customerDetailsSchema,
  formatINR,
  isHighPowerPrescription,
  manualPrescriptionSchema,
} from '../../shared/index.js';
import { Badge, Button, Skeleton } from '../ui/index.js';
import { PageTransition } from '../components/common/MotionPrimitives.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useSite } from '../context/SiteContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { api } from '../services/api.js';

const USAGE_ICONS = {
  Eye,
  BookOpen,
  Layers,
  Monitor,
  ShieldCheck,
  Glasses,
  Store,
};

const EMPTY_EYE = { sph: '', cyl: '', axis: '', add: '', pd: '' };

export default function LensSelection() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const isTe = i18n.language === 'te';
  const { profile, customerData, isAuthenticated, loading: authLoading } = useAuth();
  const { lensOptions, lensUsages: configuredLensUsages } = useSite();
  const { addItem } = useCart();

  const availableUsages =
    Array.isArray(configuredLensUsages) && configuredLensUsages.length > 0
      ? configuredLensUsages
      : LENS_USAGES;

  useDocumentTitle('Customize Lenses', 'Select lenses, submit prescription, and order via WhatsApp.');

  const [product, setProduct] = useState(null);
  const [loadingProduct, setLoadingProduct] = useState(true);
  const [step, setStep] = useState(1);
  const [errorMsg, setErrorMsg] = useState('');
  const [showCompareModal, setShowCompareModal] = useState(false);

  // Step 1: Lens Usage
  const [lensUsage, setLensUsage] = useState('distance_vision');

  useEffect(() => {
    if (availableUsages.length > 0 && !availableUsages.some((u) => u.id === lensUsage)) {
      setLensUsage(availableUsages[0].id);
    }
  }, [availableUsages, lensUsage]);

  const currentUsageMeta =
    availableUsages.find((u) => u.id === lensUsage) || availableUsages[0] || LENS_USAGES[0];
  const showAddPd =
    Boolean(currentUsageMeta?.showAddPd) ||
    lensUsage === 'progressive_lenses' ||
    lensUsage === 'progressive';

  const handleSelectUsage = (usageId) => {
    setLensUsage(usageId);
    const meta = availableUsages.find((u) => u.id === usageId);
    const nextShowAddPd =
      Boolean(meta?.showAddPd) ||
      usageId === 'progressive_lenses' ||
      usageId === 'progressive';
    if (!nextShowAddPd) {
      setRightEye((p) => ({ ...p, add: '', pd: '' }));
      setLeftEye((p) => ({ ...p, add: '', pd: '' }));
    }
  };

  // Step 2: Prescription
  const [prescriptionMethod, setPrescriptionMethod] = useState('manual');
  const [rightEye, setRightEye] = useState({ ...EMPTY_EYE });
  const [leftEye, setLeftEye] = useState({ ...EMPTY_EYE });
  const [consentToStore, setConsentToStore] = useState(false);
  const [includePrescriptionInWhatsApp, setIncludePrescriptionInWhatsApp] = useState(false);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [uploadedPrescriptionId, setUploadedPrescriptionId] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [savedPrescriptionId, setSavedPrescriptionId] = useState(null);

  // Step 3: Lens Type
  const [selectedLensId, setSelectedLensId] = useState('');

  // Step 5: Customer Details
  const [customer, setCustomer] = useState({
    fullName: '',
    mobileNumber: '',
    email: '',
    deliveryMethod: 'store_pickup',
    houseNumber: '',
    streetLocality: '',
    cityVillage: '',
    district: '',
    pinCode: '',
    landmark: '',
    additionalInstructions: '',
  });
  const [savedAddresses, setSavedAddresses] = useState([]);

  // Step 7: WhatsApp Result
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderResult, setOrderResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const [addingToCart, setAddingToCart] = useState(false);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      navigate('/sign-in', { state: { from: `/lens-selection/${slug}` }, replace: true });
    }
  }, [authLoading, isAuthenticated, navigate, slug]);

  useEffect(() => {
    api
      .get(`/products/${slug}`)
      .then((res) => setProduct(res.data?.data?.product || null))
      .catch(() => setProduct(null))
      .finally(() => setLoadingProduct(false));
  }, [slug]);

  useEffect(() => {
    if (profile) {
      setCustomer((prev) => ({
        ...prev,
        fullName: prev.fullName || profile.full_name || '',
        mobileNumber: prev.mobileNumber || profile.mobile_number || '',
        email: prev.email || profile.email || '',
      }));
    }
    if (isAuthenticated && customerData?.addresses) {
      setSavedAddresses(customerData.addresses);
    }
  }, [profile, isAuthenticated, customerData]);

  const compatibleLenses = useMemo(() => {
    const filtered = lensOptions.filter(
      (l) => !Array.isArray(l.compatible_usages) || l.compatible_usages.includes(lensUsage)
    );
    return filtered.length > 0 ? filtered : lensOptions;
  }, [lensOptions, lensUsage]);

  useEffect(() => {
    if (compatibleLenses.length > 0 && !compatibleLenses.some((l) => l.id === selectedLensId)) {
      setSelectedLensId(compatibleLenses[0].id);
    }
  }, [compatibleLenses, selectedLensId]);

  const selectedLens = compatibleLenses.find((l) => l.id === selectedLensId) || null;

  const isHighPower =
    prescriptionMethod === 'manual' && isHighPowerPrescription(rightEye, leftEye);

  const highPowerWhatsAppUrl = buildWhatsAppLink(
    [
      'NANDINI OPTICALS – HIGH POWER PRESCRIPTION ENQUIRY',
      '',
      `Frame: ${product?.name || '-'} (SKU: ${product?.sku || '-'})`,
      `Lens Usage: ${currentUsageMeta?.defaultLabel || currentUsageMeta?.label || lensUsage}`,
      `Right Eye (OD): SPH ${rightEye.sph || '-'}, CYL ${rightEye.cyl || '-'}, AXIS ${rightEye.axis || '-'}${showAddPd ? `, ADD ${rightEye.add || '-'}, PD ${rightEye.pd || '-'}` : ''}`,
      `Left Eye (OS): SPH ${leftEye.sph || '-'}, CYL ${leftEye.cyl || '-'}, AXIS ${leftEye.axis || '-'}${showAddPd ? `, ADD ${leftEye.add || '-'}, PD ${leftEye.pd || '-'}` : ''}`,
      '',
      'For more details above this power range, please contact me soon.',
    ].join('\n')
  );

  const hasPriceRange = (lens) =>
    lens?.min_price !== null &&
    lens?.min_price !== undefined &&
    lens?.max_price !== null &&
    lens?.max_price !== undefined &&
    Number(lens.max_price) > Number(lens.min_price);

  const formatLensPriceLabel = (lens) => {
    if (!lens) return 'Standard';
    if (hasPriceRange(lens)) {
      return `${formatINR(lens.min_price)} – ${formatINR(lens.max_price)}`;
    }
    if (Number(lens.additional_price) > 0) {
      return `+${formatINR(lens.additional_price)}`;
    }
    return lens.whatsapp_more_details ? 'Confirm on WhatsApp' : 'Standard';
  };

  const framePrice = Number(product?.discounted_price || 0);
  const lensPrice = Number(selectedLens?.additional_price || 0);
  const estimatedTotal = framePrice + lensPrice;
  const selectedHasRange = hasPriceRange(selectedLens);
  const estimatedMinTotal = selectedHasRange
    ? framePrice + Number(selectedLens.min_price)
    : estimatedTotal;
  const estimatedMaxTotal = selectedHasRange
    ? framePrice + Number(selectedLens.max_price)
    : estimatedTotal;

  const handleFileSelected = async (file) => {
    setErrorMsg('');
    if (!file) return;
    if (!ALLOWED_PRESCRIPTION_MIME_TYPES.includes(file.type)) {
      setErrorMsg('Please upload a JPG, JPEG, PNG, or PDF prescription file.');
      return;
    }
    if (file.size > MAX_PRESCRIPTION_FILE_SIZE_BYTES) {
      setErrorMsg('Prescription file must be under 5 MB.');
      return;
    }
    setUploadedFile(file);
    setUploadProgress(25);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('submissionMethod', 'uploaded');
    formData.append('consentStored', 'true');

    try {
      setUploadProgress(65);
      const res = await api.post('/prescriptions', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setUploadedPrescriptionId(res.data?.data?.id || null);
      setUploadProgress(100);
    } catch (err) {
      setErrorMsg(err.message);
      setUploadedFile(null);
      setUploadProgress(0);
    }
  };

  const handleNext = async () => {
    setErrorMsg('');
    if (step === 1) {
      if (lensUsage === 'store_eye_test') {
        setPrescriptionMethod('store_test');
      }
      setStep(2);
      return;
    }

    const normalizedRightEye = showAddPd ? rightEye : { ...rightEye, add: '', pd: '' };
    const normalizedLeftEye = showAddPd ? leftEye : { ...leftEye, add: '', pd: '' };

    if (step === 2) {
      if (prescriptionMethod === 'manual') {
        if (isHighPower) {
          setErrorMsg(
            'For prescriptions with SPH above +6.00 / below -6.00 or CYL above +2.00 / below -2.00, please continue on WhatsApp — our team will contact you soon.'
          );
          window.open(highPowerWhatsAppUrl, '_blank', 'noopener,noreferrer');
          return;
        }
        const parsed = manualPrescriptionSchema.safeParse({
          rightEye: normalizedRightEye,
          leftEye: normalizedLeftEye,
          consentToStore,
          includeInWhatsApp: includePrescriptionInWhatsApp,
        });
        if (!parsed.success) {
          setErrorMsg(parsed.error.issues[0]?.message || 'Check your prescription values.');
          return;
        }
        try {
          const res = await api.post('/prescriptions', {
            submissionMethod: 'manual',
            rightEye: parsed.data.rightEye,
            leftEye: parsed.data.leftEye,
            consentStored: true,
          });
          setSavedPrescriptionId(res.data?.data?.id || null);
        } catch (err) {
          setErrorMsg(err.message);
          return;
        }
      } else if (prescriptionMethod === 'uploaded') {
        if (!uploadedPrescriptionId) {
          setErrorMsg('Please upload your prescription file or choose "Visit Store for Eye Test".');
          return;
        }
      }
      setStep(3);
      return;
    }

    if (step === 3) {
      setStep(4);
      return;
    }

    if (step === 4) {
      const parsed = customerDetailsSchema.safeParse(customer);
      if (!parsed.success) {
        setErrorMsg(parsed.error.issues[0]?.message || 'Please complete your contact details.');
        return;
      }
      setStep(5);
      return;
    }

    if (step === 5) {
      await handleSubmitWhatsAppOrder();
    }
  };

  const handleAddToCart = async () => {
    setErrorMsg('');
    setAddingToCart(true);
    try {
      const normalizedRightEye = showAddPd ? rightEye : { ...rightEye, add: '', pd: '' };
      const normalizedLeftEye = showAddPd ? leftEye : { ...leftEye, add: '', pd: '' };
      await addItem({
        productId: product.id,
        quantity: 1,
        lensUsage,
        lensOptionId: selectedLens?.id || null,
        coatingIds: [],
        prescriptionMethod,
        prescriptionId:
          prescriptionMethod === 'uploaded' ? uploadedPrescriptionId : savedPrescriptionId,
        manualPrescription:
          prescriptionMethod === 'manual'
            ? { rightEye: normalizedRightEye, leftEye: normalizedLeftEye }
            : {},
        includePrescriptionInWhatsApp,
      });
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setAddingToCart(false);
    }
  };

  const handleSubmitWhatsAppOrder = async () => {
    setErrorMsg('');
    setSubmittingOrder(true);
    try {
      const normalizedRightEye = showAddPd ? rightEye : { ...rightEye, add: '', pd: '' };
      const normalizedLeftEye = showAddPd ? leftEye : { ...leftEye, add: '', pd: '' };
      const res = await api.post('/order-enquiries', {
        idempotencyKey,
        customer,
        fromCart: false,
        items: [
          {
            productId: product.id,
            quantity: 1,
            lensUsage,
            lensOptionId: selectedLens?.id || null,
            coatingIds: [],
            prescriptionMethod,
            prescriptionId:
              prescriptionMethod === 'uploaded' ? uploadedPrescriptionId : savedPrescriptionId,
            manualPrescription:
              prescriptionMethod === 'manual'
                ? {
                    rightEye: normalizedRightEye,
                    leftEye: normalizedLeftEye,
                    consentToStore: true,
                    includeInWhatsApp: includePrescriptionInWhatsApp,
                  }
                : null,
            includePrescriptionInWhatsApp,
          },
        ],
      });
      setOrderResult(res.data?.data);
      setStep(6);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleCopyMessage = async () => {
    if (!orderResult?.whatsappMessage) return;
    await navigator.clipboard.writeText(orderResult.whatsappMessage);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  if (loadingProduct || authLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 space-y-4">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center space-y-4">
        <h1 className="text-xl font-bold text-[#14213D]">Selected frame unavailable</h1>
        <Link to="/products">
          <Button>Explore Frames</Button>
        </Link>
      </div>
    );
  }

  const stepsMeta = [
    t('wizard.step1'),
    t('wizard.step2'),
    t('wizard.step3'),
    t('wizard.step4'),
    t('wizard.step5'),
    t('wizard.step6'),
  ];

  const progressPct = Math.round((step / 6) * 100);

  return (
    <PageTransition className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 lg:px-8">
      {/* Top Progress Bar */}
      <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-[#4B5563]">
          <span>
            Step {step} of 6: <strong className="text-[#14213D]">{stepsMeta[step - 1]}</strong>
          </span>
          <span className="font-semibold text-[#14213D]">{product.name}</span>
        </div>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#F7F8FA]">
          <motion.div
            initial={false}
            animate={{ width: `${progressPct}%` }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className="h-full rounded-full bg-[#C9A227]"
          />
        </div>
        <div className="mt-3 hidden grid-cols-6 gap-2 text-[11px] sm:grid">
          {stepsMeta.map((label, idx) => {
            const num = idx + 1;
            const active = num === step;
            const done = num < step;
            return (
              <button
                key={label}
                type="button"
                disabled={num > step || step === 6}
                onClick={() => num < step && setStep(num)}
                className={`flex items-center gap-1.5 text-left transition-colors ${
                  active
                    ? 'font-semibold text-[#14213D]'
                    : done
                    ? 'text-emerald-700 cursor-pointer'
                    : 'text-[#4B5563]/60'
                }`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                    done
                      ? 'bg-emerald-600 text-white'
                      : active
                      ? 'bg-[#14213D] text-white'
                      : 'bg-[#E5E7EB] text-[#4B5563]'
                  }`}
                >
                  {done ? <Check size={12} /> : num}
                </span>
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Main Step Body */}
        <div className="lg:col-span-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.24, ease: 'easeOut' }}
              className="rounded-[12px] border border-[#E5E7EB] bg-white p-6"
            >
              {/* STEP 1: LENS USAGE */}
              {step === 1 && (
                <div className="space-y-5">
                  <div>
                    <h1 className="text-xl font-bold text-[#14213D]">1. Choose Lens Usage</h1>
                    <p className="mt-1 text-sm text-[#4B5563]">
                      Select how you will primarily use your spectacles.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {availableUsages.map((usage) => {
                      const Icon = USAGE_ICONS[usage.icon] || Eye;
                      const selected = lensUsage === usage.id;
                      const label =
                        (isTe && usage.labelTe) ||
                        (usage.labelKey ? t(usage.labelKey) : usage.defaultLabel || usage.label);
                      const desc =
                        (isTe && usage.descTe) ||
                        (usage.descKey ? t(usage.descKey) : usage.defaultDesc || usage.description);
                      return (
                        <button
                          key={usage.id}
                          type="button"
                          onClick={() => handleSelectUsage(usage.id)}
                          className={`flex items-start gap-3.5 rounded-[12px] border p-4 text-left transition-all cursor-pointer ${
                            selected
                              ? 'border-[#14213D] bg-[#14213D]/5 ring-1 ring-[#14213D]'
                              : 'border-[#E5E7EB] hover:border-[#14213D]/50'
                          }`}
                        >
                          <div
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] ${
                              selected ? 'bg-[#14213D] text-[#C9A227]' : 'bg-[#F7F8FA] text-[#14213D]'
                            }`}
                          >
                            <Icon size={20} />
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-[#14213D]">{label}</p>
                            <p className="mt-1 text-xs leading-relaxed text-[#4B5563]">{desc}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* STEP 2: PRESCRIPTION */}
              {step === 2 && (
                <div className="space-y-6">
                  <div>
                    <h2 className="text-xl font-bold text-[#14213D]">2. Submit Your Prescription</h2>
                    <p className="mt-1 text-sm text-[#4B5563]">
                      Enter your power manually, upload a prescription photo/PDF, or visit our Sircilla store for an eye test.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {[
                      {
                        id: 'manual',
                        title: 'Enter Manually',
                        desc: showAddPd
                          ? 'Type SPH, CYL, AXIS, ADD & PD'
                          : 'Type SPH, CYL & AXIS',
                      },
                      { id: 'uploaded', title: 'Upload Prescription', desc: 'JPG, PNG or PDF (max 5MB)' },
                      { id: 'store_test', title: 'Visit Store for Eye Test', desc: 'Check power in Sircilla' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPrescriptionMethod(opt.id)}
                        className={`rounded-[12px] border p-4 text-left cursor-pointer transition-all ${
                          prescriptionMethod === opt.id
                            ? 'border-[#14213D] bg-[#14213D]/5 ring-1 ring-[#14213D]'
                            : 'border-[#E5E7EB] hover:border-[#14213D]/50'
                        }`}
                      >
                        <p className="text-sm font-semibold text-[#14213D]">{opt.title}</p>
                        <p className="mt-1 text-xs text-[#4B5563]">{opt.desc}</p>
                      </button>
                    ))}
                  </div>

                  {prescriptionMethod === 'manual' && (
                    <div className="space-y-5">
                      <div className="rounded-[12px] bg-[#F7F8FA] p-4 text-xs text-[#4B5563] space-y-1">
                        <p className="font-semibold text-[#14213D] flex items-center gap-1.5">
                          <Info size={14} className="text-[#C9A227]" /> Prescription Guide
                        </p>
                        <p>
                          <strong>SPH</strong> (Sphere: 0.25 steps, e.g. -1.25),{' '}
                          <strong>CYL</strong> (Cylinder: 0.25 steps),{' '}
                          <strong>AXIS</strong> (1–180°, required if CYL is non-zero)
                          {showAddPd && (
                            <>
                              , <strong>ADD</strong> (Reading addition in 0.25 steps),{' '}
                              <strong>PD</strong> (Pupillary Distance in mm)
                            </>
                          )}
                          .
                        </p>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[460px] text-sm border-collapse">
                          <thead>
                            <tr className="border-b border-[#E5E7EB] text-left text-xs uppercase text-[#4B5563]">
                              <th className="py-2 pr-3">Parameter</th>
                              <th className="py-2 px-2">Right Eye (OD)</th>
                              <th className="py-2 pl-2">Left Eye (OS)</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E5E7EB]">
                            {[
                              { key: 'sph', label: 'SPH', step: '0.25', min: '-20', max: '20', placeholder: 'e.g. -1.25' },
                              { key: 'cyl', label: 'CYL', step: '0.25', min: '-10', max: '10', placeholder: 'e.g. -0.50' },
                              { key: 'axis', label: 'AXIS (1-180)', step: '1', min: '1', max: '180', placeholder: 'e.g. 90' },
                              ...(showAddPd
                                ? [
                                    { key: 'add', label: 'ADD', step: '0.25', min: '0', max: '4', placeholder: 'e.g. +1.50' },
                                    { key: 'pd', label: 'PD (mm)', step: '0.5', min: '20', max: '80', placeholder: 'e.g. 31' },
                                  ]
                                : []),
                            ].map((field) => (
                              <tr key={field.key}>
                                <td className="py-3 pr-3 font-medium text-[#14213D]">
                                  {field.label}
                                </td>
                                <td className="py-2 px-2">
                                  <input
                                    type="number"
                                    step={field.step}
                                    min={field.min}
                                    max={field.max}
                                    placeholder={field.placeholder}
                                    value={rightEye[field.key]}
                                    onChange={(e) =>
                                      setRightEye((p) => ({ ...p, [field.key]: e.target.value }))
                                    }
                                    className="h-11 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm text-[#14213D]"
                                  />
                                </td>
                                <td className="py-2 pl-2">
                                  <input
                                    type="number"
                                    step={field.step}
                                    min={field.min}
                                    max={field.max}
                                    placeholder={field.placeholder}
                                    value={leftEye[field.key]}
                                    onChange={(e) =>
                                      setLeftEye((p) => ({ ...p, [field.key]: e.target.value }))
                                    }
                                    className="h-11 w-full rounded-[10px] border border-[#E5E7EB] px-3 text-sm text-[#14213D]"
                                  />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {isHighPower && (
                        <div className="rounded-[12px] border border-[#C9A227] bg-[#C9A227]/12 p-4 space-y-3">
                          <div className="space-y-1">
                            <p className="text-sm font-semibold text-[#14213D]">
                              High Power Prescription Support
                            </p>
                            <p className="text-xs leading-relaxed text-[#4B5563]">
                              Your entered SPH is above +6.00 / below -6.00 or CYL is above +2.00 / below -2.00. For more details above this point, we will contact you soon.
                            </p>
                          </div>
                          <a
                            href={highPowerWhatsAppUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[40px] items-center gap-2 rounded-[10px] bg-[#14213D] px-4 text-xs font-semibold text-white hover:bg-[#1d2e54] transition-colors"
                          >
                            <MessageCircle size={15} className="text-[#C9A227]" />
                            Redirect to WhatsApp for More Details →
                          </a>
                        </div>
                      )}

                      <div className="space-y-2.5 border-t border-[#E5E7EB] pt-4">
                        <label className="flex items-start gap-2.5 text-sm text-[#14213D] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={consentToStore}
                            onChange={(e) => setConsentToStore(e.target.checked)}
                            className="mt-1 h-4 w-4 accent-[#14213D]"
                          />
                          <span>
                            I consent to Nandini Opticals storing my prescription privately to process this order.
                          </span>
                        </label>
                        <label className="flex items-start gap-2.5 text-sm text-[#4B5563] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={includePrescriptionInWhatsApp}
                            onChange={(e) => setIncludePrescriptionInWhatsApp(e.target.checked)}
                            className="mt-1 h-4 w-4 accent-[#14213D]"
                          />
                          <span>
                            Optional: Include numeric prescription values in the prefilled WhatsApp message (otherwise they stay private in the store dashboard).
                          </span>
                        </label>
                      </div>
                    </div>
                  )}

                  {prescriptionMethod === 'uploaded' && (
                    <div className="space-y-4">
                      <div
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          handleFileSelected(e.dataTransfer.files?.[0]);
                        }}
                        className="flex flex-col items-center justify-center rounded-[12px] border-2 border-dashed border-[#E5E7EB] bg-[#F7F8FA] p-8 text-center"
                      >
                        <Upload size={28} className="mb-3 text-[#C9A227]" />
                        <p className="text-sm font-semibold text-[#14213D]">
                          Drag &amp; drop your prescription here
                        </p>
                        <p className="mt-1 text-xs text-[#4B5563]">
                          Supports JPG, JPEG, PNG, PDF up to 5MB. Stored privately with short-lived access.
                        </p>
                        <div className="mt-4 flex flex-wrap justify-center gap-3">
                          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] bg-[#14213D] px-4 text-sm font-medium text-white">
                            <FileText size={16} />
                            Choose File
                            <input
                              type="file"
                              accept=".jpg,.jpeg,.png,.pdf"
                              className="hidden"
                              onChange={(e) => handleFileSelected(e.target.files?.[0])}
                            />
                          </label>
                          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] border border-[#E5E7EB] bg-white px-4 text-sm font-medium text-[#14213D]">
                            <Camera size={16} />
                            Take Photo
                            <input
                              type="file"
                              accept="image/*"
                              capture="environment"
                              className="hidden"
                              onChange={(e) => handleFileSelected(e.target.files?.[0])}
                            />
                          </label>
                        </div>
                      </div>

                      {uploadProgress > 0 && uploadProgress < 100 && (
                        <div className="h-2 w-full rounded-full bg-[#E5E7EB]">
                          <div
                            style={{ width: `${uploadProgress}%` }}
                            className="h-full rounded-full bg-[#C9A227] transition-all"
                          />
                        </div>
                      )}

                      {uploadedFile && (
                        <div className="flex items-center justify-between rounded-[12px] border border-emerald-200 bg-emerald-50 p-4">
                          <div className="flex items-center gap-3 min-w-0">
                            <CheckCircle2 size={20} className="shrink-0 text-emerald-600" />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-[#14213D]">
                                {uploadedFile.name}
                              </p>
                              <p className="text-xs text-[#4B5563]">
                                Stored privately in your encrypted prescription vault.
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setUploadedFile(null);
                              setUploadedPrescriptionId(null);
                              setUploadProgress(0);
                            }}
                            aria-label="Remove prescription file"
                            className="p-2 text-red-600 hover:bg-red-100 rounded-[8px] cursor-pointer"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {prescriptionMethod === 'store_test' && (
                    <div className="rounded-[12px] border border-[#C9A227]/40 bg-[#C9A227]/10 p-5 space-y-2">
                      <p className="font-semibold text-[#14213D]">
                        Visit Nandini Opticals, Sircilla for Your Eye Check-Up
                      </p>
                      <p className="text-sm text-[#4B5563]">
                        No problem if you do not have a prescription yet. Reserve this frame now and our optical team will confirm your eye check-up and lens fit via WhatsApp.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* STEP 3: LENS TYPE */}
              {step === 3 && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-xl font-bold text-[#14213D]">3. Choose Lens Type</h2>
                      <p className="mt-1 text-sm text-[#4B5563]">
                        Showing lens options compatible with your selected usage.
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowCompareModal((v) => !v)}
                    >
                      {showCompareModal ? 'Hide Comparison' : 'Compare Lenses'}
                    </Button>
                  </div>

                  {showCompareModal && (
                    <div className="overflow-x-auto rounded-[12px] border border-[#E5E7EB] bg-[#F7F8FA] p-4 text-xs">
                      <table className="w-full text-left">
                        <thead>
                          <tr className="border-b border-[#E5E7EB] text-[#14213D]">
                            <th className="py-2 pr-3">Lens Option</th>
                            <th className="py-2 pr-3">Key Benefit</th>
                            <th className="py-2">Price</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E7EB]">
                          {compatibleLenses.map((l) => (
                            <tr key={l.id}>
                              <td className="py-2 pr-3 font-semibold text-[#14213D]">{l.name}</td>
                              <td className="py-2 pr-3 text-[#4B5563]">{l.description}</td>
                              <td className="py-2 font-medium text-[#14213D]">
                                {formatLensPriceLabel(l)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <div className="space-y-3">
                    {compatibleLenses.map((lens) => {
                      const active = selectedLensId === lens.id;
                      const features = Array.isArray(lens.features) ? lens.features : [];
                      const showWhatsAppDetails = Boolean(lens.whatsapp_more_details || showAddPd);
                      const lensInquiryUrl = buildWhatsAppLink(
                        `Hello Nandini Opticals, I would like more details about "${lens.name}" (${formatLensPriceLabel(lens)}) for frame "${product.name}" (SKU: ${product.sku}).`
                      );
                      return (
                        <button
                          key={lens.id}
                          type="button"
                          onClick={() => setSelectedLensId(lens.id)}
                          className={`flex w-full flex-col justify-between gap-3 rounded-[12px] border p-4 text-left sm:flex-row sm:items-center cursor-pointer transition-all ${
                            active
                              ? 'border-[#14213D] bg-[#14213D]/5 ring-1 ring-[#14213D]'
                              : 'border-[#E5E7EB] hover:border-[#14213D]/50'
                          }`}
                        >
                          <div className="space-y-1.5">
                            <p className="text-base font-semibold text-[#14213D]">
                              {isTe && lens.name_te ? lens.name_te : lens.name}
                            </p>
                            <p className="text-xs leading-relaxed text-[#4B5563]">
                              {isTe && lens.description_te ? lens.description_te : lens.description}
                            </p>
                            {features.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {features.map((f) => (
                                  <Badge key={f} tone="neutral">
                                    {f}
                                  </Badge>
                                ))}
                              </div>
                            )}
                            {showWhatsAppDetails && (
                              <div className="pt-1.5">
                                <a
                                  href={lensInquiryUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14213D] underline decoration-[#C9A227] underline-offset-4 hover:text-[#C9A227]"
                                >
                                  <MessageCircle size={14} className="text-[#C9A227]" />
                                  For more details, chat on WhatsApp →
                                </a>
                              </div>
                            )}
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="text-base font-bold text-[#14213D]">
                              {formatLensPriceLabel(lens)}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* STEP 4: CUSTOMER DETAILS */}
              {step === 4 && (
                <div className="space-y-5">
                  <div>
                    <h2 className="text-xl font-bold text-[#14213D]">4. Customer &amp; Delivery Details</h2>
                    <p className="mt-1 text-sm text-[#4B5563]">
                      Choose Store Pickup in Sircilla or Home Delivery.
                    </p>
                  </div>

                  {savedAddresses.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
                        Fill from Saved Address
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {savedAddresses.map((addr) => (
                          <button
                            key={addr.id}
                            type="button"
                            onClick={() =>
                              setCustomer((p) => ({
                                ...p,
                                deliveryMethod: 'home_delivery',
                                houseNumber: addr.house_number,
                                streetLocality: addr.street_locality,
                                cityVillage: addr.city_village,
                                district: addr.district,
                                pinCode: addr.pin_code,
                                landmark: addr.landmark,
                              }))
                            }
                            className="rounded-[10px] border border-[#E5E7EB] bg-[#F7F8FA] px-3 py-2 text-xs font-medium text-[#14213D] hover:border-[#14213D] cursor-pointer"
                          >
                            {addr.label}: {addr.house_number}, {addr.city_village}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-sm font-medium text-[#14213D]">Full Name *</label>
                      <input
                        type="text"
                        value={customer.fullName}
                        onChange={(e) => setCustomer((p) => ({ ...p, fullName: e.target.value }))}
                        className="mt-1.5 h-11 w-full rounded-[12px] border border-[#E5E7EB] px-3.5 text-sm text-[#14213D]"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-[#14213D]">Mobile Number *</label>
                      <input
                        type="tel"
                        value={customer.mobileNumber}
                        onChange={(e) =>
                          setCustomer((p) => ({ ...p, mobileNumber: e.target.value }))
                        }
                        className="mt-1.5 h-11 w-full rounded-[12px] border border-[#E5E7EB] px-3.5 text-sm text-[#14213D]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-sm font-medium text-[#14213D]">Email Address *</label>
                      <input
                        type="email"
                        value={customer.email}
                        onChange={(e) => setCustomer((p) => ({ ...p, email: e.target.value }))}
                        className="mt-1.5 h-11 w-full rounded-[12px] border border-[#E5E7EB] px-3.5 text-sm text-[#14213D]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#14213D]">
                      Pickup or Delivery Preference
                    </label>
                    <div className="mt-2 grid grid-cols-2 gap-3">
                      {[
                        { id: 'store_pickup', label: 'Store Pickup (Sircilla)' },
                        { id: 'home_delivery', label: 'Home Delivery' },
                      ].map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setCustomer((p) => ({ ...p, deliveryMethod: m.id }))}
                          className={`min-h-[44px] rounded-[12px] border px-4 text-sm font-medium cursor-pointer ${
                            customer.deliveryMethod === m.id
                              ? 'border-[#14213D] bg-[#14213D] text-white'
                              : 'border-[#E5E7EB] text-[#14213D]'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {customer.deliveryMethod === 'home_delivery' && (
                    <div className="grid grid-cols-1 gap-4 rounded-[12px] bg-[#F7F8FA] p-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-[#14213D]">
                          House / Building No. *
                        </label>
                        <input
                          type="text"
                          value={customer.houseNumber}
                          onChange={(e) =>
                            setCustomer((p) => ({ ...p, houseNumber: e.target.value }))
                          }
                          className="mt-1 h-11 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#14213D]">
                          Street / Locality *
                        </label>
                        <input
                          type="text"
                          value={customer.streetLocality}
                          onChange={(e) =>
                            setCustomer((p) => ({ ...p, streetLocality: e.target.value }))
                          }
                          className="mt-1 h-11 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#14213D]">
                          City / Village *
                        </label>
                        <input
                          type="text"
                          placeholder="Enter city or village"
                          value={customer.cityVillage}
                          onChange={(e) =>
                            setCustomer((p) => ({ ...p, cityVillage: e.target.value }))
                          }
                          className="mt-1 h-11 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#14213D]">District *</label>
                        <input
                          type="text"
                          placeholder="Enter district"
                          value={customer.district}
                          onChange={(e) =>
                            setCustomer((p) => ({ ...p, district: e.target.value }))
                          }
                          className="mt-1 h-11 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#14213D]">PIN Code *</label>
                        <input
                          type="text"
                          maxLength={6}
                          value={customer.pinCode}
                          onChange={(e) => setCustomer((p) => ({ ...p, pinCode: e.target.value }))}
                          className="mt-1 h-11 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#14213D]">Landmark</label>
                        <input
                          type="text"
                          value={customer.landmark}
                          onChange={(e) =>
                            setCustomer((p) => ({ ...p, landmark: e.target.value }))
                          }
                          className="mt-1 h-11 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-sm"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-sm font-medium text-[#14213D]">
                      Additional Instructions (Optional)
                    </label>
                    <textarea
                      rows={2}
                      value={customer.additionalInstructions}
                      onChange={(e) =>
                        setCustomer((p) => ({ ...p, additionalInstructions: e.target.value }))
                      }
                      className="mt-1.5 w-full rounded-[12px] border border-[#E5E7EB] p-3 text-sm text-[#14213D]"
                    />
                  </div>
                </div>
              )}

              {/* STEP 5: REVIEW ORDER */}
              {step === 5 && (
                <div className="space-y-6">
                  <div>
                    <h2 className="text-xl font-bold text-[#14213D]">5. Review Your Order Enquiry</h2>
                    <p className="mt-1 text-sm text-[#4B5563]">
                      Verify all selections below before sending your order on WhatsApp. You can go back to edit any section.
                    </p>
                  </div>

                  <div className="divide-y divide-[#E5E7EB] rounded-[12px] border border-[#E5E7EB] p-4 text-sm">
                    <div className="flex justify-between py-2.5">
                      <span className="text-[#4B5563]">Frame</span>
                      <span className="font-semibold text-[#14213D]">
                        {product.name} ({product.sku}) · {product.frame_color}
                      </span>
                    </div>
                    <div className="flex justify-between py-2.5">
                      <span className="text-[#4B5563]">Lens Usage</span>
                      <button
                        type="button"
                        onClick={() => setStep(1)}
                        className="font-semibold text-[#14213D] underline decoration-[#C9A227] cursor-pointer"
                      >
                        {currentUsageMeta?.defaultLabel || currentUsageMeta?.label || lensUsage}
                      </button>
                    </div>
                    <div className="flex justify-between py-2.5">
                      <span className="text-[#4B5563]">Prescription Method</span>
                      <button
                        type="button"
                        onClick={() => setStep(2)}
                        className="font-semibold text-[#14213D] underline decoration-[#C9A227] cursor-pointer"
                      >
                        {prescriptionMethod === 'manual'
                          ? 'Manual Entry'
                          : prescriptionMethod === 'uploaded'
                          ? `Uploaded (${uploadedFile?.name || 'File'})`
                          : 'Visit Store for Eye Test'}
                      </button>
                    </div>
                    <div className="flex justify-between py-2.5">
                      <span className="text-[#4B5563]">Lens Type</span>
                      <button
                        type="button"
                        onClick={() => setStep(3)}
                        className="font-semibold text-[#14213D] underline decoration-[#C9A227] cursor-pointer"
                      >
                        {selectedLens?.name || 'Standard'}
                      </button>
                    </div>
                    <div className="flex justify-between py-2.5">
                      <span className="text-[#4B5563]">Customer &amp; Delivery</span>
                      <button
                        type="button"
                        onClick={() => setStep(4)}
                        className="text-right font-semibold text-[#14213D] underline decoration-[#C9A227] cursor-pointer"
                      >
                        {customer.fullName} ({customer.deliveryMethod === 'home_delivery' ? 'Home Delivery' : 'Store Pickup'})
                      </button>
                    </div>
                  </div>

                  <div className="rounded-[12px] bg-[#F7F8FA] p-4 text-xs text-[#4B5563]">
                    {t('wizard.whatsappNotice')}
                  </div>
                </div>
              )}

              {/* STEP 6: WHATSAPP ORDER */}
              {step === 6 && orderResult && (
                <div className="space-y-6 text-center py-4">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                    <CheckCircle2 size={32} />
                  </div>
                  <div>
                    <Badge tone="gold">Order Reference: {orderResult.orderReference}</Badge>
                    <h2 className="mt-3 text-2xl font-bold text-[#14213D]">
                      Ready to Send on WhatsApp
                    </h2>
                    <p className="mt-2 mx-auto max-w-lg text-sm text-[#4B5563]">
                      Click below to open WhatsApp with your formatted order enquiry to{' '}
                      <strong className="text-[#14213D]">+91 8142772048</strong>, then press Send.
                      Our store owner will manually review and confirm your order.
                    </p>
                  </div>

                  {prescriptionMethod === 'uploaded' && (
                    <div className="mx-auto max-w-lg rounded-[12px] border border-[#C9A227]/40 bg-[#C9A227]/10 p-4 text-xs text-[#14213D]">
                      Your prescription file is stored privately for our store team. If helpful, you may also attach it directly inside the WhatsApp chat.
                    </div>
                  )}

                  <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
                    <a
                      href={orderResult.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-[12px] bg-[#14213D] px-6 py-3 text-base font-semibold text-white hover:bg-[#1d2e54] transition-colors"
                    >
                      <MessageCircle size={20} className="text-[#C9A227]" />
                      {t('wizard.placeOrderWhatsApp')}
                    </a>
                    <Button variant="outline" onClick={handleCopyMessage} className="w-full sm:w-auto">
                      <Copy size={16} />
                      {copied ? 'Order Message Copied!' : 'Copy Order Message'}
                    </Button>
                  </div>

                  <div className="mx-auto max-w-xl text-left">
                    <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
                      Message Preview (Fallback Copy)
                    </p>
                    <pre className="max-h-60 overflow-y-auto whitespace-pre-wrap rounded-[12px] border border-[#E5E7EB] bg-[#F7F8FA] p-4 text-xs text-[#14213D]">
                      {orderResult.whatsappMessage}
                    </pre>
                  </div>
                </div>
              )}

              {errorMsg && (
                <div className="mt-5 rounded-[10px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {errorMsg}
                </div>
              )}

              {/* Navigation Buttons */}
              {step < 6 && (
                <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] pt-5">
                  <Button
                    variant="outline"
                    disabled={step === 1}
                    onClick={() => setStep((s) => Math.max(1, s - 1))}
                  >
                    {t('common.back')}
                  </Button>

                  <div className="flex flex-wrap gap-3">
                    {step >= 3 && step <= 5 && (
                      <Button variant="outline" loading={addingToCart} onClick={handleAddToCart}>
                        <ShoppingBag size={16} />
                        Add to Cart
                      </Button>
                    )}
                    {step === 2 && isHighPower ? (
                      <a
                        href={highPowerWhatsAppUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[12px] bg-[#C9A227] px-5 text-sm font-semibold text-[#14213D] hover:bg-[#b59020] transition-colors"
                      >
                        <MessageCircle size={17} />
                        For More Details, Continue on WhatsApp
                      </a>
                    ) : (
                      <Button
                        variant={step === 5 ? 'gold' : 'primary'}
                        loading={submittingOrder}
                        onClick={handleNext}
                      >
                        {step === 5 ? t('wizard.placeOrderWhatsApp') : t('common.next')}
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Right Summary Sidebar */}
        <aside className="lg:col-span-4">
          <div className="sticky top-24 rounded-[12px] border border-[#E5E7EB] bg-white p-5 space-y-4">
            <h3 className="text-base font-semibold text-[#14213D]">Order Summary</h3>
            <div className="flex gap-3.5 border-b border-[#E5E7EB] pb-4">
              <div className="h-16 w-20 shrink-0 overflow-hidden rounded-[8px] border border-[#E5E7EB] bg-[#F7F8FA]">
                {product.product_images?.[0]?.image_url && (
                  <img
                    src={product.product_images[0].image_url}
                    alt={product.name}
                    className="h-full w-full object-cover object-center"
                  />
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#14213D]">{product.name}</p>
                <p className="text-xs text-[#4B5563]">
                  {product.brand_name || 'Nandini Opticals'} · {product.frame_color}
                </p>
                <p className="mt-1 text-xs font-semibold text-[#14213D]">
                  {formatINR(framePrice)}
                </p>
              </div>
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-[#4B5563]">Frame Price</span>
                <span className="font-medium text-[#14213D]">{formatINR(framePrice)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4B5563]">Lens ({selectedLens?.name || 'Standard'})</span>
                <span className="font-medium text-[#14213D]">
                  {selectedHasRange ? formatLensPriceLabel(selectedLens) : formatINR(lensPrice)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#E5E7EB] pt-3 text-base font-bold text-[#14213D]">
                <span>Estimated Total</span>
                <span>
                  {selectedHasRange
                    ? `${formatINR(estimatedMinTotal)} – ${formatINR(estimatedMaxTotal)}`
                    : formatINR(estimatedTotal)}
                </span>
              </div>
            </div>

            {(selectedLens?.whatsapp_more_details || selectedHasRange) && (
              <a
                href={buildWhatsAppLink(
                  `Hello Nandini Opticals, I need more details for ${selectedLens?.name || 'Progressive'} lens (${formatLensPriceLabel(selectedLens)}) with frame "${product.name}" (SKU: ${product.sku}).`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 rounded-[10px] border border-[#C9A227]/50 bg-[#C9A227]/10 px-3 py-2.5 text-xs font-semibold text-[#14213D] hover:bg-[#C9A227]/20 transition-colors"
              >
                <MessageCircle size={15} className="text-[#C9A227]" />
                More Progressive Lens Details on WhatsApp
              </a>
            )}

            <div className="rounded-[10px] bg-[#F7F8FA] p-3 text-xs text-[#4B5563] space-y-1">
              <p>
                All bookings are redirected to WhatsApp (+91 8142772048) and our team will contact you soon.
              </p>
              <p className="font-medium text-[#14213D]">
                This is not the final price — our team will get back to you soon.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </PageTransition>
  );
}
