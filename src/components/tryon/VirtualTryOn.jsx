import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Download,
  Eye,
  Glasses,
  Lock,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { formatINR } from '../../../shared/index.js';
import { Badge, Button } from '../../ui/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { FaceTracker } from './FaceTracker.js';
import { GlassesModelScene } from './GlassesModel.js';
import { TryOnControls } from './TryOnControls.jsx';
import { DEFAULT_CALIBRATION, FRAME_001_TRYON, getProductModel3dUrl } from './tryOnCatalog.js';

function getFriendlyCameraError(err) {
  const name = err?.name || '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Camera access was denied. Please allow camera permission in your browser address bar or site settings, then try again.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No webcam or camera device was detected on this device.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Your camera appears to be in use by another app. Close other video apps and retry.';
  }
  if (name === 'OverconstrainedError') {
    return 'The selected camera mode is unavailable on this device. Try switching cameras or restarting.';
  }
  return err?.message || 'Unable to start camera. Please check browser permissions and try again.';
}

export function VirtualTryOn({ product = null, onClose = null, embedded = false }) {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { addItem } = useCart();

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const stageRef = useRef(null);
  const streamRef = useRef(null);
  const trackerRef = useRef(null);
  const sceneRef = useRef(null);
  const rafRef = useRef(null);
  const resizeObserverRef = useRef(null);
  const faceDetectedRef = useRef(false);
  const facingModeRef = useRef('user');
  const activeRunIdRef = useRef(0);

  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isInitializing, setIsInitializing] = useState(false);
  const [isModelReady, setIsModelReady] = useState(false);
  const [modelProgress, setModelProgress] = useState(0);
  const [loadingStatus, setLoadingStatus] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [faceDetected, setFaceDetected] = useState(false);
  const [facingMode, setFacingMode] = useState('user');
  const [canSwitchCamera, setCanSwitchCamera] = useState(false);
  const [calibration, setCalibration] = useState(() => ({ ...DEFAULT_CALIBRATION }));
  const [capturedPhotoUrl, setCapturedPhotoUrl] = useState('');
  const [addingToCart, setAddingToCart] = useState(false);
  const [cartNotice, setCartNotice] = useState('');
  const [cartError, setCartError] = useState('');

  const productName = product?.name || FRAME_001_TRYON.name;
  const activeModelUrl = getProductModel3dUrl(product) || FRAME_001_TRYON.modelUrl;
  const productImage =
    product?.product_images?.[0]?.image_url || FRAME_001_TRYON.fallbackImageUrl;
  const productPrice = product?.discounted_price;
  const originalPrice = product?.original_price;
  const hasStock = product ? (product.stock_quantity || 0) > 0 : true;
  const canAddToCart = Boolean(product?.id);

  // Detect whether multiple cameras are available (or mobile front/back switching)
  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
      return;
    }
    let mounted = true;
    const isTouchMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
    navigator.mediaDevices
      .enumerateDevices()
      .then((devices) => {
        if (!mounted) return;
        const videoInputs = devices.filter((d) => d.kind === 'videoinput');
        setCanSwitchCamera(videoInputs.length > 1 || isTouchMobile);
      })
      .catch(() => {
        if (mounted) setCanSwitchCamera(isTouchMobile);
      });
    return () => {
      mounted = false;
    };
  }, [isCameraActive]);

  const syncRendererSize = useCallback(() => {
    const stage = stageRef.current;
    const video = videoRef.current;
    const glassesScene = sceneRef.current;
    if (!stage || !glassesScene) return;

    const width = stage.clientWidth;
    const height = stage.clientHeight;
    if (!width || !height) return;

    const containerAspect = width / height;
    const videoAspect =
      video && video.videoWidth && video.videoHeight
        ? video.videoWidth / video.videoHeight
        : containerAspect;

    const fovDeg = FaceTracker.getMatchedCameraFovDeg(containerAspect, videoAspect);
    glassesScene.resize(width, height, fovDeg);
  }, []);

  const stopEverything = useCallback(() => {
    activeRunIdRef.current += 1;

    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    if (resizeObserverRef.current) {
      resizeObserverRef.current.disconnect();
      resizeObserverRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    if (trackerRef.current) {
      trackerRef.current.dispose();
      trackerRef.current = null;
    }

    if (sceneRef.current) {
      sceneRef.current.dispose();
      sceneRef.current = null;
    }

    faceDetectedRef.current = false;
    setFaceDetected(false);
    setIsCameraActive(false);
    setIsInitializing(false);
    setIsModelReady(false);
    setModelProgress(0);
    setLoadingStatus('');
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopEverything();
    };
  }, [stopEverything]);

  // Revoke previous snapshot object URL when replaced or unmounted
  useEffect(() => {
    return () => {
      if (capturedPhotoUrl) {
        URL.revokeObjectURL(capturedPhotoUrl);
      }
    };
  }, [capturedPhotoUrl]);

  const startTryOn = useCallback(
    async (requestedFacingMode = facingModeRef.current) => {
      if (typeof window === 'undefined') return;

      if (!window.isSecureContext && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
        setErrorMessage(
          'Webcam access requires a secure HTTPS connection. Please open the site over HTTPS.'
        );
        return;
      }

      if (!navigator.mediaDevices?.getUserMedia) {
        setErrorMessage(
          'Your browser does not support webcam access (getUserMedia). Please try Chrome, Safari, or Edge.'
        );
        return;
      }

      stopEverything();
      const runId = ++activeRunIdRef.current;

      facingModeRef.current = requestedFacingMode;
      setFacingMode(requestedFacingMode);
      setErrorMessage('');
      setIsInitializing(true);
      setLoadingStatus('Requesting camera permission...');

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: requestedFacingMode },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        });

        if (activeRunIdRef.current !== runId) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) throw new Error('Video preview element is unavailable.');

        video.srcObject = stream;
        await video.play();

        if (activeRunIdRef.current !== runId) return;

        setIsCameraActive(true);
        setLoadingStatus('Loading 3D glasses model...');

        // Initialize Three.js scene and GLB model
        const canvas = canvasRef.current;
        if (!canvas) throw new Error('3D rendering canvas is unavailable.');

        const glassesScene = new GlassesModelScene(canvas, {
          modelUrl: activeModelUrl,
          onProgress: (pct) => {
            if (activeRunIdRef.current === runId) {
              setModelProgress(pct);
            }
          },
        });
        glassesScene.setCalibration(calibration);
        sceneRef.current = glassesScene;

        const tracker = new FaceTracker();
        trackerRef.current = tracker;

        // Load 3D GLB model and MediaPipe Face Landmarker in parallel
        await Promise.all([
          glassesScene.loadModel(),
          tracker.init((msg) => {
            if (activeRunIdRef.current === runId) {
              setLoadingStatus(msg);
            }
          }),
        ]);

        if (activeRunIdRef.current !== runId) return;

        syncRendererSize();
        if (typeof ResizeObserver !== 'undefined' && stageRef.current) {
          const observer = new ResizeObserver(() => syncRendererSize());
          observer.observe(stageRef.current);
          resizeObserverRef.current = observer;
        }

        setIsModelReady(true);
        setIsInitializing(false);
        setLoadingStatus('');

        // Real-time tracking & rendering loop (no React state updates per frame)
        const tick = () => {
          if (activeRunIdRef.current !== runId) return;

          const activeVideo = videoRef.current;
          const activeTracker = trackerRef.current;
          const activeScene = sceneRef.current;

          if (activeVideo && activeTracker && activeScene) {
            const isMirrored = facingModeRef.current === 'user';
            const pose = activeTracker.detect(activeVideo, { mirrored: isMirrored });

            if (pose && !pose.skipped) {
              activeScene.updatePose(pose);

              const nowDetected = Boolean(pose.detected);
              if (nowDetected !== faceDetectedRef.current) {
                faceDetectedRef.current = nowDetected;
                setFaceDetected(nowDetected);
              }
            }

            activeScene.render();
          }

          rafRef.current = requestAnimationFrame(tick);
        };

        rafRef.current = requestAnimationFrame(tick);
      } catch (err) {
        if (activeRunIdRef.current !== runId) return;
        stopEverything();
        setErrorMessage(getFriendlyCameraError(err));
      }
    },
    [activeModelUrl, calibration, stopEverything, syncRendererSize]
  );

  const handleSwitchCamera = useCallback(() => {
    const nextMode = facingModeRef.current === 'user' ? 'environment' : 'user';
    startTryOn(nextMode);
  }, [startTryOn]);

  const handleCalibrationChange = useCallback((key, value) => {
    setCalibration((prev) => {
      const next = { ...prev, [key]: value };
      sceneRef.current?.setCalibration(next);
      return next;
    });
  }, []);

  const handleResetPosition = useCallback(() => {
    const resetValues = { ...DEFAULT_CALIBRATION };
    setCalibration(resetValues);
    if (sceneRef.current) {
      sceneRef.current.setCalibration(resetValues);
      sceneRef.current.resetTracking();
    }
  }, []);

  const handleTakePhoto = useCallback(() => {
    const video = videoRef.current;
    const glassesScene = sceneRef.current;
    const stage = stageRef.current;
    if (!video || !glassesScene || !stage || !video.videoWidth || !video.videoHeight) return;

    // Ensure latest 3D frame is rendered
    glassesScene.render();

    const width = stage.clientWidth || video.videoWidth;
    const height = stage.clientHeight || video.videoHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const outCanvas = document.createElement('canvas');
    outCanvas.width = Math.round(width * dpr);
    outCanvas.height = Math.round(height * dpr);
    const ctx = outCanvas.getContext('2d');
    if (!ctx) return;

    ctx.scale(dpr, dpr);

    // Draw webcam frame matching CSS object-cover crop
    const videoAspect = video.videoWidth / video.videoHeight;
    const stageAspect = width / height;
    let drawW = width;
    let drawH = height;
    let offsetX = 0;
    let offsetY = 0;

    if (stageAspect > videoAspect) {
      drawW = width;
      drawH = width / videoAspect;
      offsetY = (height - drawH) / 2;
    } else {
      drawH = height;
      drawW = height * videoAspect;
      offsetX = (width - drawW) / 2;
    }

    ctx.save();
    if (facingModeRef.current === 'user') {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, offsetX, offsetY, drawW, drawH);
    ctx.restore();

    // Composite WebGL glasses overlay
    ctx.drawImage(glassesScene.renderer.domElement, 0, 0, width, height);

    // Subtle Nandini Opticals brand badge
    ctx.save();
    ctx.fillStyle = 'rgba(20, 33, 61, 0.82)';
    const badgeW = 216;
    const badgeH = 34;
    const bx = 16;
    const by = height - badgeH - 16;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(bx, by, badgeW, badgeH, 10);
    } else {
      ctx.rect(bx, by, badgeW, badgeH);
    }
    ctx.fill();
    ctx.fillStyle = '#C9A227';
    ctx.font = '600 12px Inter, system-ui, sans-serif';
    ctx.fillText('NANDINI OPTICALS', bx + 12, by + 15);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '400 11px Inter, system-ui, sans-serif';
    ctx.fillText(`${productName} · Virtual Try-On`, bx + 12, by + 28);
    ctx.restore();

    outCanvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      setCapturedPhotoUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
    }, 'image/png');
  }, [productName]);

  const handleAddToCart = async () => {
    setCartError('');
    setCartNotice('');
    if (!canAddToCart) return;

    if (!isAuthenticated) {
      if (onClose) onClose();
      navigate('/sign-in', { state: { from: window.location.pathname } });
      return;
    }

    setAddingToCart(true);
    try {
      await addItem({
        productId: product.id,
        quantity: 1,
        lensUsage: 'zero_power',
        lensOptionId: null,
        coatingIds: [],
        prescriptionMethod: 'store_test',
      });
      setCartNotice(`${productName} added to your cart.`);
    } catch (err) {
      setCartError(err.message || 'Unable to add frame to cart.');
    } finally {
      setAddingToCart(false);
    }
  };

  const isMirrored = facingMode === 'user';

  return (
    <div className={embedded ? '' : 'mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8'}>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left/Main: Live Camera Stage + Controls */}
        <div className="lg:col-span-8 space-y-4">
          <div
            ref={stageRef}
            className="relative aspect-[3/4] sm:aspect-[4/3] lg:aspect-[16/10] w-full overflow-hidden rounded-[16px] border border-[#E5E7EB] bg-[#14213D] shadow-sm"
          >
            {/* Live Webcam Video */}
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className={`h-full w-full object-cover transition-opacity duration-300 ${
                isCameraActive ? 'opacity-100' : 'opacity-0'
              } ${isMirrored ? '-scale-x-100' : ''}`}
            />

            {/* Three.js 3D Glasses Overlay Canvas */}
            <canvas
              ref={canvasRef}
              className={`pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-200 ${
                isCameraActive && isModelReady ? 'opacity-100' : 'opacity-0'
              }`}
            />

            {/* Top Overlay Status Bar */}
            <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#14213D]/85 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-sm">
                <Sparkles size={13} className="text-[#C9A227]" />
                <span>{FRAME_001_TRYON.label}</span>
                <span className="text-white/50">·</span>
                <span className="text-[#C9A227]">{productName}</span>
              </div>

              {isCameraActive && isModelReady && (
                <div
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium backdrop-blur-sm ${
                    faceDetected
                      ? 'bg-emerald-950/80 text-emerald-200 border border-emerald-500/30'
                      : 'bg-amber-950/80 text-amber-200 border border-amber-500/30'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      faceDetected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                    }`}
                  />
                  {faceDetected ? 'Auto-Fitted · Move Naturally' : 'Align Your Face in Frame'}
                </div>
              )}

              {onClose && (
                <button
                  type="button"
                  onClick={() => {
                    stopEverything();
                    onClose();
                  }}
                  aria-label="Close virtual try-on"
                  className="pointer-events-auto ml-auto flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#14213D] shadow-sm hover:bg-white cursor-pointer lg:hidden"
                >
                  <X size={18} />
                </button>
              )}
            </div>

            {/* Camera-Off State & Permission Guide */}
            {!isCameraActive && !isInitializing && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-gradient-to-br from-[#14213D] via-[#1b2c50] to-[#0f1930] p-6 text-center text-white">
                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#C9A227]/40 bg-[#C9A227]/15">
                  <Glasses size={32} className="text-[#C9A227]" />
                </div>

                <Badge tone="gold" className="mb-3">
                  Real-Time 3D Virtual Try-On
                </Badge>

                <h2 className="text-xl font-bold text-white sm:text-2xl">
                  Try On {productName} Live
                </h2>
                <p className="mt-2 max-w-md text-xs leading-relaxed text-slate-300 sm:text-sm">
                  See how this frame looks from every angle. Move your head left, right, up, and down — our 3D model follows naturally in real time.
                </p>

                {errorMessage ? (
                  <div className="mt-4 flex max-w-md items-start gap-2.5 rounded-[12px] border border-red-400/40 bg-red-950/60 p-3.5 text-left text-xs text-red-100">
                    <AlertCircle size={16} className="mt-0.5 shrink-0 text-red-300" />
                    <div>
                      <p className="font-semibold text-white">Camera or Model Notice</p>
                      <p className="mt-0.5 leading-relaxed">{errorMessage}</p>
                    </div>
                  </div>
                ) : (
                  <div className="mt-5 grid w-full max-w-md grid-cols-1 gap-2 rounded-[12px] border border-white/10 bg-white/5 p-3.5 text-left text-xs text-slate-200 sm:grid-cols-2">
                    <div className="flex items-start gap-2">
                      <Lock size={14} className="mt-0.5 shrink-0 text-[#C9A227]" />
                      <span>Processed 100% locally in your browser. Video is never uploaded.</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <Camera size={14} className="mt-0.5 shrink-0 text-[#C9A227]" />
                      <span>Allow camera access when prompted &amp; stay in even lighting.</span>
                    </div>
                  </div>
                )}

                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <Button variant="gold" size="lg" onClick={() => startTryOn(facingMode)}>
                    {errorMessage ? <RefreshCw size={17} /> : <Eye size={17} />}
                    {errorMessage ? 'Retry Virtual Try-On' : 'Start Virtual Try-On'}
                  </Button>
                </div>
              </div>
            )}

            {/* Loading Overlay (While Model / MediaPipe Initializes) */}
            {(isInitializing || (isCameraActive && !isModelReady)) && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#14213D]/75 p-6 text-center text-white backdrop-blur-xs">
                <div className="h-11 w-11 animate-spin rounded-full border-3 border-[#C9A227] border-t-transparent" />
                <p className="mt-4 text-sm font-semibold text-white">
                  {loadingStatus || 'Preparing 3D Virtual Try-On...'}
                </p>
                {modelProgress > 0 && modelProgress < 100 && (
                  <p className="mt-1 text-xs text-[#C9A227]">
                    Loading 3D Frame ({modelProgress}%)
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Controls Bar & Calibration Sliders */}
          <TryOnControls
            isCameraActive={isCameraActive}
            isInitializing={isInitializing}
            canSwitchCamera={canSwitchCamera}
            isModelReady={isModelReady}
            calibration={calibration}
            onStartCamera={() => startTryOn(facingMode)}
            onStopCamera={stopEverything}
            onSwitchCamera={handleSwitchCamera}
            onTakePhoto={handleTakePhoto}
            onResetPosition={handleResetPosition}
            onCalibrationChange={handleCalibrationChange}
          />
        </div>

        {/* Right: Product Info, Add to Cart & Snapshot Preview */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="rounded-[16px] border border-[#E5E7EB] bg-white p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-2">
              <Badge tone="gold">{FRAME_001_TRYON.label}</Badge>
              <span className="text-xs font-medium uppercase tracking-wider text-[#4B5563]">
                {product?.brand_name || 'Nandini Opticals'}
              </span>
            </div>

            <div className="overflow-hidden rounded-[12px] border border-[#E5E7EB] bg-[#F7F8FA]">
              <img
                src={productImage}
                alt={productName}
                className="aspect-[4/3] w-full object-cover object-center"
              />
            </div>

            <div>
              <h3 className="text-xl font-bold text-[#14213D]">{productName}</h3>
              <p className="mt-1 text-xs text-[#4B5563]">
                {product?.frame_shape || FRAME_001_TRYON.frameShape} ·{' '}
                {product?.frame_color || FRAME_001_TRYON.frameColor}
              </p>

              {productPrice !== undefined && productPrice !== null && (
                <div className="mt-3 flex items-baseline gap-2.5">
                  <span className="text-2xl font-bold text-[#14213D]">
                    {formatINR(productPrice)}
                  </span>
                  {originalPrice > productPrice && (
                    <span className="text-sm text-[#4B5563] line-through">
                      {formatINR(originalPrice)}
                    </span>
                  )}
                </div>
              )}
            </div>

            {canAddToCart ? (
              <div className="space-y-2.5 pt-1">
                <Button
                  variant="gold"
                  size="lg"
                  disabled={!hasStock}
                  loading={addingToCart}
                  onClick={handleAddToCart}
                  className="w-full"
                >
                  <ShoppingBag size={17} />
                  {hasStock ? 'Add to Cart' : 'Out of Stock'}
                </Button>

                {cartNotice && (
                  <p className="flex items-center gap-1.5 rounded-[10px] bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                    <CheckCircle2 size={14} className="shrink-0" />
                    {cartNotice}
                  </p>
                )}
                {cartError && (
                  <p className="rounded-[10px] bg-red-50 px-3 py-2 text-xs text-red-700">
                    {cartError}
                  </p>
                )}
              </div>
            ) : (
              <Button
                variant="primary"
                size="md"
                onClick={() => navigate('/products')}
                className="w-full"
              >
                Browse Store Frames
              </Button>
            )}

            <div className="rounded-[12px] bg-[#F7F8FA] p-3.5 text-xs leading-relaxed text-[#4B5563] space-y-1.5">
              <p className="font-semibold text-[#14213D]">Tips for best 3D fit:</p>
              <ul className="list-disc pl-4 space-y-1">
                <li>Face a window or soft front light so facial landmarks stay sharp.</li>
                <li>Slowly turn your head left and right to inspect temple and bridge fit.</li>
                <li>Use Fine-Tune Calibration below if you want the bridge slightly higher or lower.</li>
              </ul>
            </div>
          </div>

          {/* Captured Photo Preview */}
          {capturedPhotoUrl && (
            <div className="rounded-[16px] border border-[#C9A227]/40 bg-white p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[#14213D]">Your Try-On Photo</span>
                <button
                  type="button"
                  onClick={() => setCapturedPhotoUrl('')}
                  aria-label="Dismiss captured photo"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[#4B5563] hover:bg-[#F7F8FA] cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>
              <img
                src={capturedPhotoUrl}
                alt={`${productName} virtual try-on snapshot`}
                className="w-full rounded-[10px] border border-[#E5E7EB] object-cover"
              />
              <a
                href={capturedPhotoUrl}
                download={`nandini-opticals-${FRAME_001_TRYON.slug}-tryon.png`}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#14213D] px-4 text-xs font-semibold text-white hover:bg-[#1d2e54] transition-colors"
              >
                <Download size={15} />
                Download Photo
              </a>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

/**
 * Modal wrapper for launching VirtualTryOn directly from the ProductDetails page.
 */
export function VirtualTryOnModal({ open, onClose, product }) {
  useEffect(() => {
    if (!open) return undefined;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#14213D]/60 p-2 sm:p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="virtual-tryon-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[95vh] w-full max-w-6xl overflow-y-auto rounded-[18px] border border-[#E5E7EB] bg-white shadow-2xl"
      >
        <div className="sticky top-0 z-30 flex items-center justify-between border-b border-[#E5E7EB] bg-white/95 px-4 py-3.5 backdrop-blur-xs sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#14213D] text-[#C9A227]">
              <Glasses size={19} />
            </div>
            <div>
              <h2
                id="virtual-tryon-modal-title"
                className="text-base font-bold text-[#14213D] sm:text-lg"
              >
                {product?.name || FRAME_001_TRYON.name} — 3D Virtual Try-On
              </h2>
              <p className="text-xs text-[#4B5563]">
                Nandini Opticals · Live Webcam Fitting Studio
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close virtual try-on"
            className="flex h-10 w-10 items-center justify-center rounded-[10px] border border-[#E5E7EB] text-[#14213D] hover:bg-[#F7F8FA] cursor-pointer"
          >
            <X size={19} />
          </button>
        </div>

        <div className="p-4 sm:p-6">
          <VirtualTryOn product={product} onClose={onClose} embedded />
        </div>
      </div>
    </div>
  );
}
