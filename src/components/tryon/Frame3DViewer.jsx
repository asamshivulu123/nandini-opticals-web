import React, { useEffect, useRef, useState } from 'react';
import { Box, Glasses, Pause, Play, RotateCcw } from 'lucide-react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * Interactive 360° 3D GLB Viewer for product gallery & admin preview.
 * Preserves original GLB materials and transparent lenses while auto-framing the model.
 */
export function Frame3DViewer({
  modelUrl,
  title = '3D Eyeglasses Frame',
  compact = false,
  onTryOn = null,
}) {
  const containerRef = useRef(null);
  const controlsRef = useRef(null);
  const cameraRef = useRef(null);
  const autoRotateRef = useRef(true);
  const defaultCameraPosRef = useRef(new THREE.Vector3(0.06, 0.03, 0.22));

  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [autoRotate, setAutoRotate] = useState(true);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !modelUrl) return undefined;

    let disposed = false;
    setLoading(true);
    setProgress(0);
    setError('');

    const width = container.clientWidth || 400;
    const height = container.clientHeight || 300;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 1.05;

    const hemi = new THREE.HemisphereLight(0xffffff, 0x334155, 0.9);
    const key = new THREE.DirectionalLight(0xffffff, 1.5);
    key.position.set(1.2, 1.6, 2.0);
    const fill = new THREE.DirectionalLight(0xeef6ff, 0.7);
    fill.position.set(-1.4, 0.4, 1.2);
    const rim = new THREE.DirectionalLight(0xffffff, 0.8);
    rim.position.set(0, 1.0, -2.0);
    scene.add(hemi, key, fill, rim);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.01, 50);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.autoRotate = autoRotateRef.current;
    controls.autoRotateSpeed = 1.6;
    controlsRef.current = controls;

    let loadedModel = null;

    const loader = new GLTFLoader();
    loader.load(
      modelUrl,
      (gltf) => {
        if (disposed) {
          gltf.scene.traverse((obj) => {
            obj.geometry?.dispose();
          });
          return;
        }

        const model = gltf.scene;
        model.traverse((child) => {
          if (!child.isMesh) return;
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          let hasTransparency = false;
          for (const mat of mats) {
            if (!mat) continue;
            if (mat.transparent || mat.opacity < 1) {
              hasTransparency = true;
              mat.depthWrite = false;
              mat.needsUpdate = true;
            }
          }
          child.renderOrder = hasTransparency ? 2 : 1;
        });

        // Normalize into a ~0.22-unit hero framing centered at origin
        const box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 0.14;
        const scaleFactor = 0.18 / maxDim;

        model.scale.setScalar(scaleFactor);
        model.position.copy(center).multiplyScalar(-scaleFactor);

        loadedModel = model;
        scene.add(model);

        const dist = compact ? 0.25 : 0.27;
        defaultCameraPosRef.current.set(dist * 0.35, dist * 0.16, dist);
        camera.position.copy(defaultCameraPosRef.current);
        camera.lookAt(0, 0, 0);
        controls.target.set(0, 0, 0);
        controls.minDistance = dist * 0.55;
        controls.maxDistance = dist * 2.2;
        controls.update();

        setLoading(false);
      },
      (xhr) => {
        if (!disposed && xhr.lengthComputable) {
          setProgress(Math.round((xhr.loaded / xhr.total) * 100));
        }
      },
      (err) => {
        if (!disposed) {
          setLoading(false);
          setError(err?.message || 'Unable to load 3D frame model.');
        }
      }
    );

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            if (disposed || !container) return;
            const w = container.clientWidth;
            const h = container.clientHeight;
            if (!w || !h) return;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
          })
        : null;

    resizeObserver?.observe(container);

    renderer.setAnimationLoop(() => {
      if (disposed) return;
      controls.update();
      renderer.render(scene, camera);
    });

    return () => {
      disposed = true;
      resizeObserver?.disconnect();
      renderer.setAnimationLoop(null);
      controls.dispose();

      if (loadedModel) {
        loadedModel.traverse((obj) => {
          obj.dispose?.();
          obj.geometry?.dispose();
          if (obj.material) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const mat of mats) {
              if (!mat) continue;
              for (const val of Object.values(mat)) {
                if (val?.isTexture) val.dispose();
              }
              mat.dispose();
            }
          }
        });
      }

      scene.clear();
      roomEnv.dispose();
      envTex.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [modelUrl, compact]);

  const handleResetView = (e) => {
    e?.stopPropagation();
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    camera.position.copy(defaultCameraPosRef.current);
    controls.target.set(0, 0, 0);
    controls.update();
  };

  return (
    <div
      className={`relative w-full overflow-hidden bg-gradient-to-b from-[#F7F8FA] via-[#FFFFFF] to-[#EEF1F6] ${
        compact ? 'h-48 rounded-[10px]' : 'aspect-[4/3] rounded-[12px]'
      }`}
    >
      <div
        ref={containerRef}
        aria-label={`${title} interactive 3D view`}
        className="h-full w-full cursor-grab active:cursor-grabbing"
      />

      {/* Top 3D Badge */}
      <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-[#14213D]/90 px-3 py-1 text-[11px] font-semibold text-white shadow-xs">
        <Box size={13} className="text-[#C9A227]" />
        <span>3D View · Drag to Rotate</span>
      </div>

      {/* Bottom Interactive Controls */}
      {!loading && !error && (
        <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setAutoRotate((v) => !v);
              }}
              title={autoRotate ? 'Pause rotation' : 'Auto rotate'}
              className="inline-flex h-8 items-center gap-1 rounded-full border border-[#E5E7EB] bg-white/95 px-2.5 text-[11px] font-medium text-[#14213D] shadow-xs hover:bg-white cursor-pointer"
            >
              {autoRotate ? <Pause size={12} /> : <Play size={12} />}
              <span>{autoRotate ? 'Pause' : 'Spin'}</span>
            </button>
            <button
              type="button"
              onClick={handleResetView}
              title="Reset 3D camera angle"
              className="inline-flex h-8 items-center gap-1 rounded-full border border-[#E5E7EB] bg-white/95 px-2.5 text-[11px] font-medium text-[#14213D] shadow-xs hover:bg-white cursor-pointer"
            >
              <RotateCcw size={12} />
              <span>Reset</span>
            </button>
          </div>

          {onTryOn && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onTryOn();
              }}
              className="pointer-events-auto inline-flex h-8 items-center gap-1.5 rounded-full bg-[#14213D] px-3.5 text-[11px] font-semibold text-[#C9A227] shadow-sm hover:bg-[#1d2e54] cursor-pointer"
            >
              <Glasses size={13} />
              <span>Virtual Try-On</span>
            </button>
          )}
        </div>
      )}

      {/* Loading Indicator */}
      {loading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#F7F8FA]/85 p-4 text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#14213D] border-t-[#C9A227]" />
          <p className="mt-2.5 text-xs font-semibold text-[#14213D]">
            Loading 3D Model{progress > 0 ? ` (${progress}%)` : '...'}
          </p>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-red-50/90 p-4 text-center text-xs text-red-700">
          <p className="font-semibold">Unable to render 3D preview</p>
          <p className="mt-1">{error}</p>
        </div>
      )}
    </div>
  );
}
