import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DEFAULT_CALIBRATION } from './tryOnCatalog.js';

/**
 * One-Euro style adaptive smoothing factor (frame-rate independent).
 * Keeps frames rock-solid with zero micro-jitter when still, while snapping
 * responsively on fast head turns.
 */
function adaptiveAlpha(deltaSec, speed, minCutoff = 6, speedSlope = 36) {
  const dt = Math.min(Math.max(deltaSec, 1 / 240), 0.1);
  const cutoff = minCutoff + speed * speedSlope;
  return 1 - Math.exp(-cutoff * dt);
}

/**
 * Manages the Three.js WebGL scene, lighting, environment reflections,
 * GLB model loading, head-space calibration, and smoothed 3D tracking updates.
 */
export class GlassesModelScene {
  constructor(canvas, { modelUrl = '/models/frame-001.glb', onProgress } = {}) {
    this.canvas = canvas;
    this.modelUrl = modelUrl;
    this.onProgress = onProgress;

    this.calibration = { ...DEFAULT_CALIBRATION };
    this.hasTrackingPose = false;
    this.isDisposed = false;

    // Renderer (transparent overlay over webcam video)
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setClearColor(0x000000, 0);

    // Scene & Camera
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(54, 1, 0.05, 10);
    this.camera.position.set(0, 0, 0);

    // Studio-grade IBL + key, fill & lateral rim lighting so matte frame,
    // metallic hinges, clear lenses, and side temple arms read clearly against hair & skin.
    this._pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this._roomEnv = new RoomEnvironment();
    this._envTexture = this._pmremGenerator.fromScene(this._roomEnv, 0.04).texture;
    this.scene.environment = this._envTexture;
    this.scene.environmentIntensity = 1.1;

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x334155, 0.9);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.45);
    keyLight.position.set(0.6, 1.2, 1.6);
    const fillLight = new THREE.DirectionalLight(0xeef6ff, 0.65);
    fillLight.position.set(-1.0, 0.3, 1.0);
    const rimRight = new THREE.DirectionalLight(0xffffff, 0.75);
    rimRight.position.set(-1.5, 0.5, 0.4);
    const rimLeft = new THREE.DirectionalLight(0xffffff, 0.75);
    rimLeft.position.set(1.5, 0.5, 0.4);
    this.scene.add(hemiLight, keyLight, fillLight, rimRight, rimLeft);

    // Transform hierarchy:
    // headRoot (tracks 6-DoF face pose in camera world space)
    //   ├── occluderMesh (invisible depth-only head volume hiding far temple on turns)
    //   └── calibrationGroup (local head-space calibration offsets)
    //         └── gltfScene (/models/frame-001.glb)
    this.headRoot = new THREE.Group();
    this.headRoot.visible = false;
    this.scene.add(this.headRoot);

    this.calibrationGroup = new THREE.Group();
    this.headRoot.add(this.calibrationGroup);

    this.occluderMesh = this._createHeadOccluder();
    this.headRoot.add(this.occluderMesh);

    this.modelRoot = null;
    this.templeR = null;
    this.templeL = null;

    // Smoothing targets & reusable math objects
    this._targetPos = new THREE.Vector3(0, 0, -0.5);
    this._targetQuat = new THREE.Quaternion();
    this._targetScale = 1.0;
    this._smoothedScale = 1.0;
    this._smoothedScaleX = 1.0;
    this._smoothedTempleSpread = 0.15;
    this._lastUpdateMs = 0;

    this._applyCalibration();
  }

  _createHeadOccluder() {
    // Narrow cranium depth occluder (x in [-0.045, +0.045], front at z = -0.040m).
    // Keeps front rims and near-side temple arms 100% visible while hiding the far temple behind the head on side turns.
    const geo = new THREE.SphereGeometry(1, 24, 18);
    geo.scale(0.045, 0.086, 0.068);
    const mat = new THREE.MeshBasicMaterial({
      colorWrite: false,
      depthWrite: true,
      side: THREE.FrontSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, -0.018, -0.108);
    mesh.renderOrder = -1;
    return mesh;
  }

  async loadModel() {
    const loader = new GLTFLoader();

    const gltf = await new Promise((resolve, reject) => {
      loader.load(
        this.modelUrl,
        resolve,
        (xhr) => {
          if (xhr.lengthComputable && this.onProgress) {
            this.onProgress(Math.round((xhr.loaded / xhr.total) * 100));
          }
        },
        reject
      );
    });

    if (this.isDisposed) {
      this._disposeObjectTree(gltf.scene);
      return null;
    }

    const model = gltf.scene;

    // Preserve original GLB materials, colors, and textures while ensuring clean
    // transparent lens depth-sorting over the live webcam feed.
    model.traverse((child) => {
      if (!child.isMesh) return;
      child.frustumCulled = false;

      const materials = Array.isArray(child.material) ? child.material : [child.material];
      let hasTransparency = false;

      for (const mat of materials) {
        if (!mat) continue;
        if (mat.transparent || mat.opacity < 1) {
          hasTransparency = true;
          mat.depthWrite = false;
          mat.needsUpdate = true;
        }
      }

      child.renderOrder = hasTransparency ? 2 : 1;
    });

    this.modelRoot = model;
    this.templeR = model.getObjectByName('Temple_R') || null;
    this.templeL = model.getObjectByName('Temple_L') || null;
    if (this.templeR) this.templeR.rotation.y = this._smoothedTempleSpread;
    if (this.templeL) this.templeL.rotation.y = -this._smoothedTempleSpread;

    // Auto-normalize any admin-uploaded GLB so its front width matches 0.140m (140mm)
    // and sits horizontally centered at the nose bridge plane.
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    if (size.x > 0 && Math.abs(size.x - 0.14) > 0.015) {
      const normScale = 0.14 / size.x;
      model.scale.multiplyScalar(normScale);
      model.position.set(
        -center.x * normScale,
        -center.y * normScale,
        -box.max.z * normScale
      );
    }

    this.calibrationGroup.add(model);
    return model;
  }

  setCalibration(nextCalibration) {
    this.calibration = { ...DEFAULT_CALIBRATION, ...nextCalibration };
    this._applyCalibration();
  }

  _applyCalibration() {
    const c = this.calibration;
    this.calibrationGroup.position.set(
      c.horizontalOffset,
      c.verticalOffset + c.bridgeOffsetY,
      c.depthOffset
    );
    this.calibrationGroup.rotation.set(c.rotationX, c.rotationY, c.rotationZ, 'YXZ');
    this.calibrationGroup.scale.setScalar(c.scale);
  }

  resize(width, height, cameraFovDeg = 54) {
    if (this.isDisposed || width <= 0 || height <= 0) return;
    this.renderer.setSize(width, height, false);
    this.camera.fov = cameraFovDeg;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  resetTracking() {
    this.hasTrackingPose = false;
    this.headRoot.visible = false;
    this._lastUpdateMs = 0;
  }

  /**
   * Updates the 3D glasses pose from FaceTracker output using adaptive smoothing.
   */
  updatePose(trackingResult) {
    if (this.isDisposed || !this.modelRoot) return;

    if (!trackingResult || !trackingResult.detected) {
      const nowMs = performance.now();
      if (this._lastUpdateMs > 0 && nowMs - this._lastUpdateMs > 280) {
        this.hasTrackingPose = false;
      }
      this.headRoot.visible = false;
      return;
    }

    const nowMs = performance.now();
    const dt = this._lastUpdateMs > 0 ? (nowMs - this._lastUpdateMs) / 1000 : 1 / 60;
    this._lastUpdateMs = nowMs;

    this._targetPos.set(
      trackingResult.position.x,
      trackingResult.position.y,
      trackingResult.position.z
    );
    this._targetQuat.set(
      trackingResult.quaternion.x,
      trackingResult.quaternion.y,
      trackingResult.quaternion.z,
      trackingResult.quaternion.w
    ).normalize();
    this._targetScale = trackingResult.scale ?? 1.0;

    const targetScaleX = trackingResult.scaleX ?? 1.0;
    const targetTempleSpread = trackingResult.templeSpreadRad ?? 0.15;

    if (!this.hasTrackingPose) {
      // Snap immediately on first lock so there is no fly-in from origin
      this.headRoot.position.copy(this._targetPos);
      this.headRoot.quaternion.copy(this._targetQuat);
      this._smoothedScale = this._targetScale;
      this._smoothedScaleX = targetScaleX;
      this._smoothedTempleSpread = targetTempleSpread;
      this.headRoot.scale.set(
        this._smoothedScale * this._smoothedScaleX,
        this._smoothedScale,
        this._smoothedScale
      );
      this.hasTrackingPose = true;
    } else {
      const posDelta = this.headRoot.position.distanceTo(this._targetPos);
      const posSpeed = posDelta / Math.max(dt, 1 / 120);
      const posAlpha = adaptiveAlpha(dt, posSpeed, 7, 45);

      // Angular difference in radians
      const dot = Math.min(1, Math.abs(this.headRoot.quaternion.dot(this._targetQuat)));
      const angleDelta = 2 * Math.acos(dot);
      const rotSpeed = angleDelta / Math.max(dt, 1 / 120);
      const rotAlpha = adaptiveAlpha(dt, rotSpeed, 7.5, 28);

      this.headRoot.position.lerp(this._targetPos, posAlpha);
      this.headRoot.quaternion.slerp(this._targetQuat, rotAlpha);

      const scaleAlpha = adaptiveAlpha(dt, Math.abs(this._targetScale - this._smoothedScale), 8, 16);
      this._smoothedScale = THREE.MathUtils.lerp(
        this._smoothedScale,
        this._targetScale,
        scaleAlpha
      );
      this._smoothedScaleX = THREE.MathUtils.lerp(this._smoothedScaleX, targetScaleX, scaleAlpha);
      this._smoothedTempleSpread = THREE.MathUtils.lerp(
        this._smoothedTempleSpread,
        targetTempleSpread,
        scaleAlpha
      );
      this.headRoot.scale.set(
        this._smoothedScale * this._smoothedScaleX,
        this._smoothedScale,
        this._smoothedScale
      );
    }

    if (this.templeR) this.templeR.rotation.y = this._smoothedTempleSpread;
    if (this.templeL) this.templeL.rotation.y = -this._smoothedTempleSpread;

    this.headRoot.visible = true;
  }

  render() {
    if (this.isDisposed) return;
    this.renderer.render(this.scene, this.camera);
  }

  _disposeObjectTree(root) {
    if (!root) return;
    root.traverse((obj) => {
      if (typeof obj.dispose === 'function' && obj !== this.scene) {
        try {
          obj.dispose();
        } catch {
          // ignore
        }
      }
      if (obj.geometry) {
        obj.geometry.dispose();
      }
      if (obj.material) {
        const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of materials) {
          if (!mat) continue;
          for (const value of Object.values(mat)) {
            if (value?.isTexture) value.dispose();
          }
          mat.dispose();
        }
      }
    });
  }

  dispose() {
    if (this.isDisposed) return;
    this.isDisposed = true;

    this._disposeObjectTree(this.headRoot);
    this.scene.clear();

    this._roomEnv?.dispose();
    this._envTexture?.dispose();
    this._pmremGenerator?.dispose();

    this.renderer.setAnimationLoop(null);
    this.renderer.dispose();
  }
}
