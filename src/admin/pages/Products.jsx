import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import {
  Box,
  CheckCircle2,
  ExternalLink,
  Film,
  Link2,
  Plus,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  DEFAULT_FRAME_SHAPES,
  MAX_PRODUCT_MODEL_SIZE_BYTES,
  MAX_PRODUCT_VIDEO_SIZE_BYTES,
  formatINR,
} from '../../../shared/index.js';
import { Badge, Button } from '../../ui/index.js';
import { getFramedImageStyle, normalizeFramedMedia } from '../../utils/mediaFrame.js';
import { ImageFrameEditor } from '../components/ImageFrameEditor.jsx';
import { adminApi } from '../services/api.js';
import { prepareImageForUpload } from '../utils/imageUpload.js';

const Frame3DViewer = lazy(() =>
  import('../../components/tryon/Frame3DViewer.jsx').then((mod) => ({
    default: mod.Frame3DViewer,
  }))
);

async function isValidGlbFile(file) {
  if (!file) return false;
  if (file.size < 12 || file.size > MAX_PRODUCT_MODEL_SIZE_BYTES) return false;
  const header = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const magic = String.fromCharCode(header[0], header[1], header[2], header[3]);
  const version = header[4] | (header[5] << 8) | (header[6] << 16) | (header[7] << 24);
  return magic === 'glTF' && version === 2;
}

const PHOTO_SLOTS = [
  { index: 0, label: 'Photo 1 (Front View)', hint: 'Main frame thumbnail' },
  { index: 1, label: 'Photo 2 (Side View)', hint: 'Temple & angle view' },
  { index: 2, label: 'Photo 3 (Detail View)', hint: 'Close-up / bridge view' },
];

const INITIAL_FORM = {
  name: '',
  nameTe: '',
  sku: '',
  brandName: '',
  categoryId: '',
  shortDescription: '',
  shortDescriptionTe: '',
  description: '',
  descriptionTe: '',
  frameShape: 'Rectangle',
  frameColor: '',
  frameMaterial: 'Acetate',
  lensWidth: '',
  bridgeWidth: '',
  templeLength: '',
  originalPrice: '',
  discountedPrice: '',
  stockQuantity: '10',
  isPublished: true,
  isFeatured: false,
  isNewArrival: true,
  warrantyInfo: '',
  careInstructions: '',
};

export default function Products() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [slotFiles, setSlotFiles] = useState([null, null, null]);
  const [slotPreviews, setSlotPreviews] = useState([null, null, null]);
  const [slotExternalUrls, setSlotExternalUrls] = useState(['', '', '']);
  const [slotImageFrames, setSlotImageFrames] = useState([
    normalizeFramedMedia(''),
    normalizeFramedMedia(''),
    normalizeFramedMedia(''),
  ]);
  const [editingImages, setEditingImages] = useState([]);
  const [uploadingSlot, setUploadingSlot] = useState(null);
  const [slotAck, setSlotAck] = useState({});
  const [modelFile, setModelFile] = useState(null);
  const [modelPreviewUrl, setModelPreviewUrl] = useState('');
  const [existingModelUrl, setExistingModelUrl] = useState('');
  const [uploadingModel, setUploadingModel] = useState(false);
  const [modelAck, setModelAck] = useState('');
  const [videoFile, setVideoFile] = useState(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState('');
  const [existingVideoUrl, setExistingVideoUrl] = useState('');
  const [externalVideoInput, setExternalVideoInput] = useState('');
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [videoAck, setVideoAck] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [quickCatOpen, setQuickCatOpen] = useState(false);
  const [quickCatName, setQuickCatName] = useState('');
  const [creatingCat, setCreatingCat] = useState(false);

  const storefrontUrl = (import.meta.env.VITE_STOREFRONT_URL || '').replace(/\/$/, '');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [prodRes, catRes] = await Promise.all([
        adminApi.get('/admin/products'),
        adminApi.get('/admin/categories'),
      ]);
      setProducts(prodRes.data?.data || []);
      setCategories(catRes.data?.data || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    return () => {
      slotPreviews.forEach((p) => {
        if (p?.url) URL.revokeObjectURL(p.url);
      });
    };
  }, [slotPreviews]);

  useEffect(() => {
    return () => {
      if (modelPreviewUrl) URL.revokeObjectURL(modelPreviewUrl);
    };
  }, [modelPreviewUrl]);

  useEffect(() => {
    return () => {
      if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
    };
  }, [videoPreviewUrl]);

  const clearSelectedFiles = () => {
    setSlotPreviews((prev) => {
      prev.forEach((p) => {
        if (p?.url) URL.revokeObjectURL(p.url);
      });
      return [null, null, null];
    });
    setSlotFiles([null, null, null]);
    setSlotExternalUrls(['', '', '']);
    setSlotAck({});
    setModelFile(null);
    setModelPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return '';
    });
    setModelAck('');
    setVideoFile(null);
    setVideoPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return '';
    });
    setVideoAck('');
  };

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...INITIAL_FORM, categoryId: categories[0]?.id || '' });
    setEditingImages([]);
    setSlotImageFrames([
      normalizeFramedMedia(''),
      normalizeFramedMedia(''),
      normalizeFramedMedia(''),
    ]);
    setExistingModelUrl('');
    setExistingVideoUrl('');
    setExternalVideoInput('');
    clearSelectedFiles();
    setError('');
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditingId(p.id);
    setForm({
      name: p.name || '',
      nameTe: p.name_te || '',
      sku: p.sku || '',
      brandName: p.brand_name || '',
      categoryId: p.category_id || '',
      shortDescription: p.short_description || '',
      shortDescriptionTe: p.short_description_te || '',
      description: p.description || '',
      descriptionTe: p.description_te || '',
      frameShape: p.frame_shape || 'Rectangle',
      frameColor: p.frame_color || '',
      frameMaterial: p.frame_material || '',
      lensWidth: p.dimensions?.lensWidth || '',
      bridgeWidth: p.dimensions?.bridgeWidth || '',
      templeLength: p.dimensions?.templeLength || '',
      originalPrice: String(p.original_price ?? ''),
      discountedPrice: String(p.discounted_price ?? ''),
      stockQuantity: String(p.stock_quantity ?? 0),
      isPublished: Boolean(p.is_published),
      isFeatured: Boolean(p.is_featured),
      isNewArrival: Boolean(p.is_new_arrival),
      warrantyInfo: p.warranty_info || '',
      careInstructions: p.care_instructions || '',
    });
    const sortedImgs = [...(p.product_images || [])].sort(
      (a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0)
    );
    setEditingImages(sortedImgs);
    const savedFrames = Array.isArray(p.dimensions?.imageFrames) ? p.dimensions.imageFrames : [];
    setSlotImageFrames([0, 1, 2].map((i) => normalizeFramedMedia(savedFrames[i] || '')));
    setExistingModelUrl(p.try_on_model_url || p.dimensions?.model3dUrl || '');
    const vUrl = p.try_on_video_url || p.dimensions?.videoUrl || '';
    setExistingVideoUrl(vUrl);
    setExternalVideoInput(vUrl);
    clearSelectedFiles();
    setError('');
    setModalOpen(true);
  };

  const uploadProductGlbModel = async (productId, file) => {
    // Prefer signed direct-to-Supabase upload so files >4MB bypass serverless body limits
    try {
      const signRes = await adminApi.post('/admin/product-3d-model/upload-url', { productId });
      const { signedUrl, path, publicUrl } = signRes.data?.data || {};
      if (signedUrl && publicUrl) {
        const putRes = await fetch(signedUrl, {
          method: 'PUT',
          headers: { 'Content-Type': 'model/gltf-binary' },
          body: file,
        });
        if (putRes.ok) {
          const saveRes = await adminApi.patch(`/admin/products/${productId}/3d-model`, {
            model3dUrl: publicUrl,
            model3dPath: path,
          });
          return saveRes.data?.data?.try_on_model_url || publicUrl;
        }
      }
    } catch {
      // Fallback to direct multipart upload for smaller GLBs
    }

    const fd = new FormData();
    fd.append('productId', productId);
    fd.append('model', file);
    const res = await adminApi.post('/admin/product-3d-model', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000,
    });
    return res.data?.data?.try_on_model_url || '';
  };

  const handleModelFileChange = async (file) => {
    if (!file) return;
    setError('');

    if (!file.name.toLowerCase().endsWith('.glb')) {
      setError('Please select a valid .glb 3D model file.');
      return;
    }
    if (file.size > MAX_PRODUCT_MODEL_SIZE_BYTES) {
      setError('3D GLB file must be under 25 MB.');
      return;
    }
    const validGlb = await isValidGlbFile(file);
    if (!validGlb) {
      setError('Invalid GLB file. Please export a binary glTF 2.0 (.glb) model.');
      return;
    }

    if (editingId) {
      setUploadingModel(true);
      try {
        const uploadedUrl = await uploadProductGlbModel(editingId, file);
        setExistingModelUrl(uploadedUrl);
        setModelAck('3D GLB Uploaded');
        await loadData();
      } catch (err) {
        setError(err.message || 'Failed to upload 3D GLB model.');
      } finally {
        setUploadingModel(false);
      }
      return;
    }

    const preview = URL.createObjectURL(file);
    setModelFile(file);
    setModelPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return preview;
    });
    setModelAck('Ready on Save');
  };

  const handleRemoveModel = async () => {
    setError('');
    if (editingId && existingModelUrl) {
      setUploadingModel(true);
      try {
        await adminApi.delete(`/admin/products/${editingId}/3d-model`);
        setExistingModelUrl('');
        setModelAck('');
        await loadData();
      } catch (err) {
        setError(err.message || 'Unable to remove 3D model.');
      } finally {
        setUploadingModel(false);
      }
      return;
    }

    setModelFile(null);
    setModelPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return '';
    });
    setModelAck('');
  };

  const uploadProductVideo = async (productId, file) => {
    try {
      const signRes = await adminApi.post('/admin/product-video/upload-url', {
        productId,
        mimeType: file.type,
      });
      const { signedUrl, path, publicUrl } = signRes.data?.data || {};
      if (signedUrl && publicUrl) {
        const putRes = await fetch(signedUrl, {
          method: 'PUT',
          headers: { 'Content-Type': file.type || 'video/mp4' },
          body: file,
        });
        if (putRes.ok) {
          const saveRes = await adminApi.patch(`/admin/products/${productId}/video`, {
            videoUrl: publicUrl,
            videoPath: path,
          });
          return saveRes.data?.data?.try_on_video_url || publicUrl;
        }
      }
    } catch {
      // Fallback to direct multipart upload
    }

    const fd = new FormData();
    fd.append('productId', productId);
    fd.append('video', file);
    const res = await adminApi.post('/admin/product-video', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000,
    });
    return res.data?.data?.try_on_video_url || '';
  };

  const handleVideoFileChange = async (file) => {
    if (!file) return;
    setError('');
    if (!['video/mp4', 'video/webm', 'video/quicktime'].includes(file.type)) {
      setError('Please select an MP4 or WebM video file.');
      return;
    }
    if (file.size > MAX_PRODUCT_VIDEO_SIZE_BYTES) {
      setError('Product video must be under 25 MB.');
      return;
    }

    if (editingId) {
      setUploadingVideo(true);
      try {
        const url = await uploadProductVideo(editingId, file);
        setExistingVideoUrl(url);
        setExternalVideoInput(url);
        setVideoAck('Video Uploaded');
        await loadData();
      } catch (err) {
        setError(err.message || 'Video upload failed.');
      } finally {
        setUploadingVideo(false);
      }
      return;
    }

    const preview = URL.createObjectURL(file);
    setVideoFile(file);
    setVideoPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return preview;
    });
    setVideoAck('Ready on Save');
  };

  const handleSaveExternalVideo = async () => {
    const clean = externalVideoInput.trim();
    if (!clean) return;
    if (!/^https?:\/\//i.test(clean)) {
      setError('Video URL must start with http:// or https://');
      return;
    }
    setError('');
    if (editingId) {
      setUploadingVideo(true);
      try {
        const res = await adminApi.patch(`/admin/products/${editingId}/video`, {
          videoUrl: clean,
          videoPath: '',
        });
        setExistingVideoUrl(res.data?.data?.try_on_video_url || clean);
        setVideoAck('Video Link Saved');
        await loadData();
      } catch (err) {
        setError(err.message);
      } finally {
        setUploadingVideo(false);
      }
    } else {
      setExistingVideoUrl(clean);
      setVideoAck('Link Ready on Save');
    }
  };

  const handleRemoveVideo = async () => {
    setError('');
    if (editingId && existingVideoUrl) {
      setUploadingVideo(true);
      try {
        await adminApi.delete(`/admin/products/${editingId}/video`);
        setExistingVideoUrl('');
        setExternalVideoInput('');
        setVideoAck('');
        await loadData();
      } catch (err) {
        setError(err.message);
      } finally {
        setUploadingVideo(false);
      }
      return;
    }
    setVideoFile(null);
    setExistingVideoUrl('');
    setExternalVideoInput('');
    setVideoPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return '';
    });
    setVideoAck('');
  };

  const handleSlotExternalUrlApply = async (slotIndex) => {
    const url = (slotExternalUrls[slotIndex] || '').trim();
    if (!url) return;
    if (!/^https?:\/\//i.test(url)) {
      setError('External image link must start with http:// or https://');
      return;
    }
    setError('');

    if (editingId) {
      setUploadingSlot(slotIndex);
      try {
        const existingInSlot = getSlotExistingImage(slotIndex);
        const makePrimary = slotIndex === 0 || editingImages.length === 0;
        const res = await adminApi.post('/admin/product-images/external', {
          productId: editingId,
          imageUrl: url,
          sortOrder: slotIndex,
          isPrimary: makePrimary,
          altText: PHOTO_SLOTS[slotIndex]?.label || 'Frame image',
        });
        const uploadedRow = res.data?.data;
        if (existingInSlot && uploadedRow) {
          await adminApi.delete(`/admin/product-images/${existingInSlot.id}`).catch(() => {});
        }
        if (uploadedRow) {
          setEditingImages((prev) => {
            const filtered = existingInSlot ? prev.filter((x) => x.id !== existingInSlot.id) : prev;
            const base = makePrimary ? filtered.map((x) => ({ ...x, is_primary: false })) : filtered;
            return [...base, uploadedRow].sort(
              (a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0)
            );
          });
          setSlotAck((prev) => ({ ...prev, [slotIndex]: 'External URL Saved' }));
          await loadData();
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setUploadingSlot(null);
      }
      return;
    }

    setSlotFiles((prev) => {
      const next = [...prev];
      next[slotIndex] = null;
      return next;
    });
    setSlotPreviews((prev) => {
      const next = [...prev];
      if (next[slotIndex]?.url) URL.revokeObjectURL(next[slotIndex].url);
      next[slotIndex] = { name: 'External URL', url };
      return next;
    });
    setSlotAck((prev) => ({ ...prev, [slotIndex]: 'Link Ready on Save' }));
  };

  const uploadSingleSlotImage = async (productId, file, slotIndex, isPrimary) => {
    const prepared = await prepareImageForUpload(file);
    const fd = new FormData();
    fd.append('productId', productId);
    fd.append('sortOrder', String(slotIndex));
    fd.append('isPrimary', isPrimary ? 'true' : 'false');
    fd.append('altText', PHOTO_SLOTS[slotIndex]?.label || prepared.name);
    fd.append('images', prepared);
    const res = await adminApi.post('/admin/product-images', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data?.data?.[0] || null;
  };

  const slotExistingImages = React.useMemo(() => {
    const slots = [null, null, null];
    const usedIds = new Set();
    for (const img of editingImages) {
      const idx = Number(img.sort_order);
      if (idx >= 0 && idx < 3 && !slots[idx]) {
        slots[idx] = img;
        usedIds.add(img.id);
      }
    }
    for (const img of editingImages) {
      if (usedIds.has(img.id)) continue;
      const emptyIdx = slots.findIndex((s) => !s);
      if (emptyIdx === -1) break;
      slots[emptyIdx] = img;
      usedIds.add(img.id);
    }
    return slots;
  }, [editingImages]);

  const getSlotExistingImage = (slotIndex) => slotExistingImages[slotIndex] || null;

  const handleSlotFileChange = async (slotIndex, file) => {
    if (!file) return;
    setError('');

    if (editingId) {
      setUploadingSlot(slotIndex);
      try {
        const existingInSlot = getSlotExistingImage(slotIndex);
        const makePrimary = slotIndex === 0 || editingImages.length === 0;
        const uploadedRow = await uploadSingleSlotImage(editingId, file, slotIndex, makePrimary);

        if (existingInSlot && uploadedRow) {
          await adminApi.delete(`/admin/product-images/${existingInSlot.id}`).catch(() => {});
        }

        if (uploadedRow) {
          setEditingImages((prev) => {
            const filtered = existingInSlot
              ? prev.filter((x) => x.id !== existingInSlot.id)
              : prev;
            const base = makePrimary
              ? filtered.map((x) => ({ ...x, is_primary: false }))
              : filtered;
            return [...base, uploadedRow].sort(
              (a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0)
            );
          });
          setSlotAck((prev) => ({ ...prev, [slotIndex]: 'Uploaded' }));
          await loadData();
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setUploadingSlot(null);
      }
      return;
    }

    setUploadingSlot(slotIndex);
    try {
      const prepared = await prepareImageForUpload(file);
      const previewUrl = URL.createObjectURL(prepared);
      setSlotFiles((prev) => {
        const next = [...prev];
        next[slotIndex] = prepared;
        return next;
      });
      setSlotPreviews((prev) => {
        const next = [...prev];
        if (next[slotIndex]?.url) URL.revokeObjectURL(next[slotIndex].url);
        next[slotIndex] = { name: prepared.name, url: previewUrl };
        return next;
      });
      setSlotAck((prev) => ({ ...prev, [slotIndex]: 'Ready on Save' }));
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleRemoveSlot = async (slotIndex) => {
    if (editingId) {
      const existing = getSlotExistingImage(slotIndex);
      if (!existing) return;
      await adminApi.delete(`/admin/product-images/${existing.id}`);
      setEditingImages((prev) => prev.filter((x) => x.id !== existing.id));
      setSlotAck((prev) => ({ ...prev, [slotIndex]: '' }));
      loadData();
      return;
    }

    setSlotFiles((prev) => {
      const next = [...prev];
      next[slotIndex] = null;
      return next;
    });
    setSlotPreviews((prev) => {
      const next = [...prev];
      if (next[slotIndex]?.url) URL.revokeObjectURL(next[slotIndex].url);
      next[slotIndex] = null;
      return next;
    });
    setSlotAck((prev) => ({ ...prev, [slotIndex]: '' }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        nameTe: form.nameTe,
        sku: form.sku,
        brandName: form.brandName,
        categoryId: form.categoryId,
        shortDescription: form.shortDescription,
        shortDescriptionTe: form.shortDescriptionTe,
        description: form.description,
        descriptionTe: form.descriptionTe,
        frameShape: form.frameShape,
        frameColor: form.frameColor,
        frameMaterial: form.frameMaterial,
        dimensions: {
          lensWidth: form.lensWidth,
          bridgeWidth: form.bridgeWidth,
          templeLength: form.templeLength,
          imageFrames: slotImageFrames.map((f, idx) =>
            normalizeFramedMedia({
              ...f,
              url:
                editingId
                  ? getSlotExistingImage(idx)?.image_url || f.url
                  : slotPreviews[idx]?.url || slotExternalUrls[idx] || f.url,
            })
          ),
        },
        originalPrice: Number(form.originalPrice),
        discountedPrice: Number(form.discountedPrice),
        stockQuantity: Number(form.stockQuantity),
        isPublished: form.isPublished,
        isFeatured: form.isFeatured,
        isNewArrival: form.isNewArrival,
        warrantyInfo: form.warrantyInfo,
        careInstructions: form.careInstructions,
      };

      let savedProductId = editingId;
      if (editingId) {
        await adminApi.patch(`/admin/products/${editingId}`, payload);
      } else {
        const res = await adminApi.post('/admin/products', payload);
        savedProductId = res.data?.data?.id;
        if (savedProductId) setEditingId(savedProductId);
      }

      let uploadedCount = 0;
      let uploadedGlb = false;
      let uploadedVid = false;
      if (savedProductId) {
        for (let i = 0; i < 3; i += 1) {
          const file = slotFiles[i];
          const extUrl = (slotExternalUrls[i] || '').trim();
          if (file) {
            const row = await uploadSingleSlotImage(
              savedProductId,
              file,
              i,
              uploadedCount === 0 && i === 0
            );
            if (row) uploadedCount += 1;
          } else if (extUrl && !editingId) {
            const res = await adminApi.post('/admin/product-images/external', {
              productId: savedProductId,
              imageUrl: extUrl,
              sortOrder: i,
              isPrimary: uploadedCount === 0 && i === 0,
              altText: PHOTO_SLOTS[i]?.label || 'Frame image',
            });
            if (res.data?.data) uploadedCount += 1;
          }
        }
        if (modelFile) {
          await uploadProductGlbModel(savedProductId, modelFile);
          uploadedGlb = true;
        }
        if (videoFile) {
          await uploadProductVideo(savedProductId, videoFile);
          uploadedVid = true;
        } else if (externalVideoInput.trim() && !editingId) {
          await adminApi.patch(`/admin/products/${savedProductId}/video`, {
            videoUrl: externalVideoInput.trim(),
            videoPath: '',
          });
          uploadedVid = true;
        }
      }

      clearSelectedFiles();
      setModalOpen(false);
      setStatusMsg(
        uploadedCount > 0 || uploadedGlb || uploadedVid
          ? `Frame saved${uploadedCount > 0 ? `, ${uploadedCount} image(s)` : ''}${uploadedGlb ? ', 3D GLB' : ''}${uploadedVid ? ', video' : ''}.`
          : 'Frame saved successfully.'
      );
      setTimeout(() => setStatusMsg(''), 4000);
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this frame permanently?')) return;
    await adminApi.delete(`/admin/products/${id}`);
    loadData();
  };

  const toggleFlag = async (p, key, apiKey) => {
    await adminApi.patch(`/admin/products/${p.id}`, { [apiKey]: !p[key] });
    loadData();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#14213D]">Product Catalogue</h1>
          <p className="mt-1 text-sm text-[#4B5563]">
            Changes appear on the customer storefront immediately without redeployment.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {statusMsg && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-4 py-1.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 size={14} />
              {statusMsg}
            </span>
          )}
          <Button onClick={openCreate}>
            <Plus size={16} /> Add Frame
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-[12px] border border-[#E5E7EB] bg-white">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-[#E5E7EB] bg-[#F7F8FA] text-xs uppercase text-[#4B5563]">
              <th className="p-4">Frame</th>
              <th className="p-4">SKU / Category</th>
              <th className="p-4">Price</th>
              <th className="p-4">Stock</th>
              <th className="p-4">Flags</th>
              <th className="p-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E7EB]">
            {loading ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-sm text-[#4B5563]">
                  Loading products...
                </td>
              </tr>
            ) : products.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-10 text-center text-sm text-[#4B5563]">
                  No frames added yet. Click &ldquo;Add Frame&rdquo; to publish your first eyewear product.
                </td>
              </tr>
            ) : (
              products.map((p) => {
                const img =
                  p.product_images?.find((i) => i.is_primary)?.image_url ||
                  p.product_images?.[0]?.image_url;
                return (
                  <tr key={p.id}>
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="h-12 w-14 shrink-0 overflow-hidden rounded-[8px] border border-[#E5E7EB] bg-[#F7F8FA]">
                          {img && (
                            <img src={img} alt={p.name} className="h-full w-full object-cover object-center" />
                          )}
                        </div>
                        <div>
                          <p className="font-semibold text-[#14213D]">{p.name}</p>
                          <p className="text-xs text-[#4B5563]">
                            {p.brand_name || 'Nandini'} · {p.frame_shape} · {p.frame_color}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 text-xs">
                      <p className="font-mono font-semibold text-[#14213D]">{p.sku}</p>
                      <p className="text-[#4B5563]">{p.categories?.name}</p>
                    </td>
                    <td className="p-4 text-xs">
                      <p className="font-bold text-[#14213D]">{formatINR(p.discounted_price)}</p>
                      {Number(p.original_price) > Number(p.discounted_price) && (
                        <p className="line-through text-[#4B5563]">{formatINR(p.original_price)}</p>
                      )}
                    </td>
                    <td className="p-4">
                      <Badge tone={p.stock_quantity > 5 ? 'success' : 'warning'}>
                        {p.stock_quantity} left
                      </Badge>
                    </td>
                    <td className="p-4">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleFlag(p, 'is_published', 'isPublished')}
                          className="cursor-pointer"
                        >
                          <Badge tone={p.is_published ? 'success' : 'neutral'}>
                            {p.is_published ? 'Published' : 'Draft'}
                          </Badge>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleFlag(p, 'is_featured', 'isFeatured')}
                          className="cursor-pointer"
                        >
                          <Badge tone={p.is_featured ? 'gold' : 'neutral'}>Featured</Badge>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleFlag(p, 'is_new_arrival', 'isNewArrival')}
                          className="cursor-pointer"
                        >
                          <Badge tone={p.is_new_arrival ? 'navy' : 'neutral'}>New</Badge>
                        </button>
                        {(p.try_on_model_url || p.dimensions?.model3dUrl) && (
                          <Badge tone="gold">3D + Try-On</Badge>
                        )}
                        {(p.try_on_video_url || p.dimensions?.videoUrl) && (
                          <Badge tone="navy">Video</Badge>
                        )}
                      </div>
                    </td>
                    <td className="p-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        {p.is_published && (
                          <a
                            href={`${storefrontUrl}/products/${p.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Preview on Storefront"
                            className="p-2 text-[#4B5563] hover:text-[#14213D]"
                          >
                            <ExternalLink size={16} />
                          </a>
                        )}
                        <Button variant="outline" size="sm" onClick={() => openEdit(p)}>
                          Edit
                        </Button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p.id)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-[8px] cursor-pointer"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#14213D]/50 p-4">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-[12px] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-4">
              <h2 className="text-lg font-bold text-[#14213D]">
                {editingId ? 'Edit Frame' : 'Add New Frame'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-4 text-sm">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#14213D]">Frame Name (EN) *</label>
                  <input
                    required
                    minLength={2}
                    placeholder="e.g. Classic Tortoise Acetate"
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    className="mt-1 h-11 w-full rounded-[10px] border border-[#E5E7EB] px-3"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#14213D]">Frame Name (Telugu)</label>
                  <input
                    value={form.nameTe}
                    onChange={(e) => setForm((p) => ({ ...p, nameTe: e.target.value }))}
                    className="mt-1 h-11 w-full rounded-[10px] border border-[#E5E7EB] px-3"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#14213D]">SKU *</label>
                  <input
                    required
                    placeholder="e.g. NO-101"
                    value={form.sku}
                    onChange={(e) => setForm((p) => ({ ...p, sku: e.target.value }))}
                    className="mt-1 h-11 w-full rounded-[10px] border border-[#E5E7EB] px-3"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#14213D]">Brand</label>
                  <input
                    value={form.brandName}
                    onChange={(e) => setForm((p) => ({ ...p, brandName: e.target.value }))}
                    className="mt-1 h-11 w-full rounded-[10px] border border-[#E5E7EB] px-3"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-[#14213D]">Category *</label>
                    <button
                      type="button"
                      onClick={() => setQuickCatOpen((v) => !v)}
                      className="text-[11px] font-semibold text-[#C9A227] hover:underline cursor-pointer"
                    >
                      {quickCatOpen ? 'Close' : '+ Quick Add Category'}
                    </button>
                  </div>
                  <select
                    required
                    value={form.categoryId}
                    onChange={(e) => setForm((p) => ({ ...p, categoryId: e.target.value }))}
                    className="mt-1 h-11 w-full rounded-[10px] border border-[#E5E7EB] bg-white px-3 text-[#14213D]"
                  >
                    <option value="">-- Select a category --</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  {quickCatOpen && (
                    <div className="mt-2 flex gap-2">
                      <input
                        type="text"
                        placeholder="New category name"
                        value={quickCatName}
                        onChange={(e) => setQuickCatName(e.target.value)}
                        className="h-9 flex-1 rounded-[8px] border border-[#E5E7EB] px-2.5 text-xs"
                      />
                      <Button
                        type="button"
                        size="sm"
                        loading={creatingCat}
                        onClick={async () => {
                          const trimmed = quickCatName.trim();
                          if (!trimmed) return;
                          setCreatingCat(true);
                          setError('');
                          try {
                            const res = await adminApi.post('/admin/categories', { name: trimmed });
                            const created = res.data?.data;
                            if (created) {
                              setCategories((prev) => [...prev, created]);
                              setForm((p) => ({ ...p, categoryId: created.id }));
                            }
                            setQuickCatName('');
                            setQuickCatOpen(false);
                          } catch (err) {
                            setError(err.message);
                          } finally {
                            setCreatingCat(false);
                          }
                        }}
                      >
                        Add
                      </Button>
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#14213D]">Frame Shape *</label>
                  <input
                    list="frame-shapes-list"
                    required
                    value={form.frameShape}
                    onChange={(e) => setForm((p) => ({ ...p, frameShape: e.target.value }))}
                    className="mt-1 h-11 w-full rounded-[10px] border border-[#E5E7EB] px-3"
                  />
                  <datalist id="frame-shapes-list">
                    {DEFAULT_FRAME_SHAPES.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#14213D]">Colour *</label>
                  <input
                    required
                    value={form.frameColor}
                    onChange={(e) => setForm((p) => ({ ...p, frameColor: e.target.value }))}
                    className="mt-1 h-11 w-full rounded-[10px] border border-[#E5E7EB] px-3"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#14213D]">Material *</label>
                  <input
                    required
                    value={form.frameMaterial}
                    onChange={(e) => setForm((p) => ({ ...p, frameMaterial: e.target.value }))}
                    className="mt-1 h-11 w-full rounded-[10px] border border-[#E5E7EB] px-3"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#14213D]">Original Price (₹) *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={form.originalPrice}
                    onChange={(e) => setForm((p) => ({ ...p, originalPrice: e.target.value }))}
                    className="mt-1 h-11 w-full rounded-[10px] border border-[#E5E7EB] px-3"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#14213D]">Discounted Price (₹) *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={form.discountedPrice}
                    onChange={(e) => setForm((p) => ({ ...p, discountedPrice: e.target.value }))}
                    className="mt-1 h-11 w-full rounded-[10px] border border-[#E5E7EB] px-3"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#14213D]">Stock Quantity *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={form.stockQuantity}
                    onChange={(e) => setForm((p) => ({ ...p, stockQuantity: e.target.value }))}
                    className="mt-1 h-11 w-full rounded-[10px] border border-[#E5E7EB] px-3"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4B5563]">Lens (mm)</label>
                    <input
                      value={form.lensWidth}
                      onChange={(e) => setForm((p) => ({ ...p, lensWidth: e.target.value }))}
                      className="mt-1 h-11 w-full rounded-[10px] border border-[#E5E7EB] px-2"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4B5563]">Bridge</label>
                    <input
                      value={form.bridgeWidth}
                      onChange={(e) => setForm((p) => ({ ...p, bridgeWidth: e.target.value }))}
                      className="mt-1 h-11 w-full rounded-[10px] border border-[#E5E7EB] px-2"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4B5563]">Temple</label>
                    <input
                      value={form.templeLength}
                      onChange={(e) => setForm((p) => ({ ...p, templeLength: e.target.value }))}
                      className="mt-1 h-11 w-full rounded-[10px] border border-[#E5E7EB] px-2"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <textarea
                  rows={2}
                  placeholder="Short description (EN)"
                  value={form.shortDescription}
                  onChange={(e) => setForm((p) => ({ ...p, shortDescription: e.target.value }))}
                  className="rounded-[10px] border border-[#E5E7EB] p-3"
                />
                <textarea
                  rows={2}
                  placeholder="Short description (Telugu)"
                  value={form.shortDescriptionTe}
                  onChange={(e) => setForm((p) => ({ ...p, shortDescriptionTe: e.target.value }))}
                  className="rounded-[10px] border border-[#E5E7EB] p-3"
                />
                <textarea
                  rows={3}
                  placeholder="Full product description (EN)"
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  className="rounded-[10px] border border-[#E5E7EB] p-3"
                />
                <textarea
                  rows={3}
                  placeholder="Full product description (Telugu)"
                  value={form.descriptionTe}
                  onChange={(e) => setForm((p) => ({ ...p, descriptionTe: e.target.value }))}
                  className="rounded-[10px] border border-[#E5E7EB] p-3"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <input
                  placeholder="Warranty information"
                  value={form.warrantyInfo}
                  onChange={(e) => setForm((p) => ({ ...p, warrantyInfo: e.target.value }))}
                  className="h-11 rounded-[10px] border border-[#E5E7EB] px-3"
                />
                <input
                  placeholder="Care instructions"
                  value={form.careInstructions}
                  onChange={(e) => setForm((p) => ({ ...p, careInstructions: e.target.value }))}
                  className="h-11 rounded-[10px] border border-[#E5E7EB] px-3"
                />
              </div>

              <div className="flex flex-wrap gap-6 pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isPublished}
                    onChange={(e) => setForm((p) => ({ ...p, isPublished: e.target.checked }))}
                  />
                  <span>Publish on Storefront</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isFeatured}
                    onChange={(e) => setForm((p) => ({ ...p, isFeatured: e.target.checked }))}
                  />
                  <span>Featured Frame</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isNewArrival}
                    onChange={(e) => setForm((p) => ({ ...p, isNewArrival: e.target.checked }))}
                  />
                  <span>New Arrival</span>
                </label>
              </div>

              {/* 3 Dedicated Frame Photo Slots */}
              <div className="rounded-[12px] border border-[#E5E7EB] bg-[#F7F8FA] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#14213D]">
                    Frame Photographs (Upload up to 3 Different Photos)
                  </p>
                  <span className="text-[11px] text-[#4B5563]">
                    Each image fits cleanly to the frame
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {PHOTO_SLOTS.map((slot) => {
                    const existing = editingId ? getSlotExistingImage(slot.index) : null;
                    const localPreview = !editingId ? slotPreviews[slot.index] : null;
                    const previewUrl = existing?.image_url || localPreview?.url || '';
                    const frameMeta = normalizeFramedMedia({
                      ...slotImageFrames[slot.index],
                      url: previewUrl,
                    });
                    const isUploadingThis = uploadingSlot === slot.index;
                    const ack = slotAck[slot.index];

                    return (
                      <div
                        key={slot.index}
                        className="flex flex-col rounded-[10px] border border-[#E5E7EB] bg-white p-3 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <div>
                            <p className="text-xs font-semibold text-[#14213D]">{slot.label}</p>
                            <p className="text-[10px] text-[#4B5563]">{slot.hint}</p>
                          </div>
                          {existing?.is_primary && (
                            <span className="rounded bg-[#C9A227]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#14213D]">
                              Primary
                            </span>
                          )}
                        </div>

                        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[8px] border border-dashed border-[#E5E7EB] bg-[#F7F8FA]">
                          {previewUrl ? (
                            <>
                              <img
                                src={previewUrl}
                                alt={slot.label}
                                style={getFramedImageStyle(frameMeta)}
                                className="h-full w-full"
                              />
                              <div className="absolute right-1.5 top-1.5 flex gap-1">
                                {existing && !existing.is_primary && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await adminApi.patch(`/admin/product-images/${existing.id}/primary`);
                                      loadData();
                                      setEditingImages((prev) =>
                                        prev.map((x) => ({ ...x, is_primary: x.id === existing.id }))
                                      );
                                    }}
                                    title="Set as Primary"
                                    className="rounded bg-white/95 p-1 text-[#4B5563] shadow-xs hover:text-[#C9A227] cursor-pointer"
                                  >
                                    <Star size={12} />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleRemoveSlot(slot.index)}
                                  title="Remove photo"
                                  className="rounded bg-white/95 p-1 text-red-600 shadow-xs hover:bg-red-50 cursor-pointer"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </>
                          ) : (
                            <div className="flex h-full flex-col items-center justify-center text-center p-2 text-[#4B5563]">
                              <Upload size={18} className="text-[#C9A227]" />
                              <span className="mt-1 text-[11px]">Upload or paste URL</span>
                            </div>
                          )}
                        </div>

                        {/* External Image URL Input */}
                        <div className="flex gap-1">
                          <div className="relative flex-1">
                            <Link2 size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-[#4B5563]" />
                            <input
                              type="url"
                              placeholder="External image URL"
                              value={slotExternalUrls[slot.index]}
                              onChange={(e) => {
                                const val = e.target.value;
                                setSlotExternalUrls((prev) => {
                                  const next = [...prev];
                                  next[slot.index] = val;
                                  return next;
                                });
                              }}
                              className="h-8 w-full rounded-[6px] border border-[#E5E7EB] pl-6 pr-2 text-[11px]"
                            />
                          </div>
                          <button
                            type="button"
                            disabled={isUploadingThis || !slotExternalUrls[slot.index]?.trim()}
                            onClick={() => handleSlotExternalUrlApply(slot.index)}
                            className="h-8 rounded-[6px] border border-[#E5E7EB] bg-[#F7F8FA] px-2 text-[11px] font-semibold text-[#14213D] hover:border-[#14213D] disabled:opacity-40 cursor-pointer"
                          >
                            Use
                          </button>
                        </div>

                        {/* Frame Position/Zoom Adjustment when image present */}
                        {previewUrl && (
                          <div className="grid grid-cols-3 gap-1.5 rounded-[6px] bg-[#F7F8FA] p-1.5 text-[10px]">
                            <label className="block">
                              <span className="text-[#4B5563]">X {frameMeta.focalX}%</span>
                              <input
                                type="range"
                                min={0}
                                max={100}
                                value={frameMeta.focalX}
                                onChange={(e) =>
                                  setSlotImageFrames((prev) => {
                                    const next = [...prev];
                                    next[slot.index] = { ...frameMeta, focalX: Number(e.target.value) };
                                    return next;
                                  })
                                }
                                className="w-full accent-[#14213D]"
                              />
                            </label>
                            <label className="block">
                              <span className="text-[#4B5563]">Y {frameMeta.focalY}%</span>
                              <input
                                type="range"
                                min={0}
                                max={100}
                                value={frameMeta.focalY}
                                onChange={(e) =>
                                  setSlotImageFrames((prev) => {
                                    const next = [...prev];
                                    next[slot.index] = { ...frameMeta, focalY: Number(e.target.value) };
                                    return next;
                                  })
                                }
                                className="w-full accent-[#14213D]"
                              />
                            </label>
                            <label className="block">
                              <span className="text-[#4B5563]">Zoom {frameMeta.zoom.toFixed(1)}x</span>
                              <input
                                type="range"
                                min={0.85}
                                max={2.0}
                                step={0.05}
                                value={frameMeta.zoom}
                                onChange={(e) =>
                                  setSlotImageFrames((prev) => {
                                    const next = [...prev];
                                    next[slot.index] = { ...frameMeta, zoom: Number(e.target.value) };
                                    return next;
                                  })
                                }
                                className="w-full accent-[#14213D]"
                              />
                            </label>
                          </div>
                        )}

                        <label className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[8px] border border-[#E5E7EB] bg-[#F7F8FA] px-2.5 text-xs font-semibold text-[#14213D] hover:border-[#14213D]">
                          <Upload size={13} />
                          {isUploadingThis
                            ? 'Uploading...'
                            : previewUrl
                            ? `Change Photo ${slot.index + 1}`
                            : `Upload Photo ${slot.index + 1}`}
                          <input
                            type="file"
                            accept="image/*"
                            disabled={isUploadingThis}
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              await handleSlotFileChange(slot.index, file);
                            }}
                          />
                        </label>

                        {ack && (
                          <span className="inline-flex items-center justify-center gap-1 text-[11px] font-semibold text-emerald-700">
                            <CheckCircle2 size={12} />
                            {ack}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 3D Frame Model (.GLB) Upload & Interactive 3D Preview */}
              <div className="rounded-[12px] border border-[#E5E7EB] bg-[#F7F8FA] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-[#14213D]">
                      <Box size={14} className="text-[#C9A227]" />
                      3D Frame Model (.GLB) — Enables 3D View &amp; Virtual Try-On
                    </p>
                    <p className="text-[11px] text-[#4B5563]">
                      Upload a .glb model for this frame. Only frames with a .glb show 3D Mode &amp; Virtual Try-On to shoppers.
                    </p>
                  </div>
                  {(existingModelUrl || modelPreviewUrl) && (
                    <Badge tone="gold">3D Enabled</Badge>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 items-center">
                  <div className="sm:col-span-7">
                    {existingModelUrl || modelPreviewUrl ? (
                      <div className="relative overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white">
                        <Suspense
                          fallback={
                            <div className="flex h-48 items-center justify-center bg-[#F7F8FA] text-xs text-[#4B5563]">
                              Loading 3D preview...
                            </div>
                          }
                        >
                          <Frame3DViewer
                            modelUrl={modelPreviewUrl || existingModelUrl}
                            title={form.name || '3D Frame Preview'}
                            compact
                          />
                        </Suspense>
                      </div>
                    ) : (
                      <div className="flex h-40 flex-col items-center justify-center rounded-[10px] border border-dashed border-[#E5E7EB] bg-white p-4 text-center text-[#4B5563]">
                        <Box size={26} className="text-[#C9A227]" />
                        <p className="mt-2 text-xs font-medium text-[#14213D]">
                          No 3D .GLB model uploaded
                        </p>
                        <p className="mt-0.5 text-[11px]">
                          Add a binary .glb file (max 25 MB) to enable 360° 3D mode &amp; live webcam try-on.
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="sm:col-span-5 flex flex-col gap-2.5">
                    <label className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-[#14213D] bg-[#14213D] px-3 text-xs font-semibold text-white hover:bg-[#1d2e54]">
                      <Upload size={14} />
                      {uploadingModel
                        ? 'Uploading .GLB...'
                        : existingModelUrl || modelPreviewUrl
                        ? 'Replace 3D .GLB Model'
                        : 'Upload 3D .GLB Model'}
                      <input
                        type="file"
                        accept=".glb,model/gltf-binary"
                        disabled={uploadingModel}
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          await handleModelFileChange(file);
                        }}
                      />
                    </label>

                    {(existingModelUrl || modelPreviewUrl) && (
                      <button
                        type="button"
                        disabled={uploadingModel}
                        onClick={handleRemoveModel}
                        className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-[10px] border border-red-200 bg-white px-3 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 size={13} />
                        Remove 3D Model
                      </button>
                    )}

                    {modelAck && (
                      <span className="inline-flex items-center justify-center gap-1 text-[11px] font-semibold text-emerald-700">
                        <CheckCircle2 size={12} />
                        {modelAck}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Product Video (Upload MP4/WebM or External Video Link) */}
              <div className="rounded-[12px] border border-[#E5E7EB] bg-[#F7F8FA] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-[#14213D]">
                      <Film size={14} className="text-[#C9A227]" />
                      Product Showcase Video (MP4 / WebM or External Video Link)
                    </p>
                    <p className="text-[11px] text-[#4B5563]">
                      Customers can watch this video right inside the product gallery alongside photos and 3D Mode.
                    </p>
                  </div>
                  {(existingVideoUrl || videoPreviewUrl) && (
                    <Badge tone="navy">Video Attached</Badge>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 items-center">
                  <div className="sm:col-span-7">
                    {videoPreviewUrl || existingVideoUrl ? (
                      <div className="overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-black">
                        <video
                          src={videoPreviewUrl || existingVideoUrl}
                          controls
                          muted
                          playsInline
                          className="h-48 w-full object-contain"
                        />
                      </div>
                    ) : (
                      <div className="flex h-36 flex-col items-center justify-center rounded-[10px] border border-dashed border-[#E5E7EB] bg-white p-4 text-center text-[#4B5563]">
                        <Film size={24} className="text-[#C9A227]" />
                        <p className="mt-2 text-xs font-medium text-[#14213D]">
                          No product video added yet
                        </p>
                        <p className="mt-0.5 text-[11px]">
                          Upload MP4/WebM (max 25 MB) or paste an external video URL.
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="sm:col-span-5 flex flex-col gap-2.5">
                    <div className="flex gap-1.5">
                      <input
                        type="url"
                        placeholder="https://.../frame-video.mp4"
                        value={externalVideoInput}
                        onChange={(e) => setExternalVideoInput(e.target.value)}
                        className="h-9 flex-1 rounded-[8px] border border-[#E5E7EB] bg-white px-2.5 text-xs"
                      />
                      <button
                        type="button"
                        disabled={uploadingVideo || !externalVideoInput.trim()}
                        onClick={handleSaveExternalVideo}
                        className="h-9 rounded-[8px] border border-[#E5E7EB] bg-white px-2.5 text-xs font-semibold text-[#14213D] hover:border-[#14213D] disabled:opacity-40 cursor-pointer"
                      >
                        Use Link
                      </button>
                    </div>

                    <label className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-[#14213D] bg-[#14213D] px-3 text-xs font-semibold text-white hover:bg-[#1d2e54]">
                      <Upload size={14} />
                      {uploadingVideo
                        ? 'Uploading Video...'
                        : existingVideoUrl || videoPreviewUrl
                        ? 'Replace Video File'
                        : 'Upload Video (MP4/WebM)'}
                      <input
                        type="file"
                        accept="video/mp4,video/webm,video/quicktime"
                        disabled={uploadingVideo}
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          await handleVideoFileChange(file);
                        }}
                      />
                    </label>

                    {(existingVideoUrl || videoPreviewUrl) && (
                      <button
                        type="button"
                        disabled={uploadingVideo}
                        onClick={handleRemoveVideo}
                        className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-[10px] border border-red-200 bg-white px-3 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 size={13} />
                        Remove Video
                      </button>
                    )}

                    {videoAck && (
                      <span className="inline-flex items-center justify-center gap-1 text-[11px] font-semibold text-emerald-700">
                        <CheckCircle2 size={12} />
                        {videoAck}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {error && (
                <p className="rounded-[10px] bg-red-50 px-4 py-2.5 text-sm text-red-700">{error}</p>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <Button variant="outline" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" loading={saving}>
                  Save Frame
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
