import { FilesetResolver, FaceLandmarker } from '@mediapipe/tasks-vision';
import * as THREE from 'three';

/**
 * Canonical MediaPipe Face Landmarker indices used for eyewear alignment.
 */
export const FACE_LANDMARKS = Object.freeze({
  RIGHT_EYE_OUTER: 33,
  RIGHT_EYE_INNER: 133,
  LEFT_EYE_OUTER: 263,
  LEFT_EYE_INNER: 362,
  RIGHT_IRIS_CENTER: 468,
  LEFT_IRIS_CENTER: 473,
  NOSE_BRIDGE_TOP: 168,
  NOSE_BRIDGE_MID: 6,
  NOSE_TIP: 1,
  FOREHEAD_CENTER: 10,
  CHIN_CENTER: 152,
  UPPER_TEMPLE_RIGHT: 162,
  UPPER_TEMPLE_LEFT: 389,
  TEMPLE_RIGHT: 127,
  TEMPLE_LEFT: 356,
  CHEEK_RIGHT: 234,
  CHEEK_LEFT: 454,
});

const LOCAL_WASM_PATH = '/mediapipe/wasm';
const CDN_WASM_PATH = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm';
const LOCAL_MODEL_PATH = '/mediapipe/models/face_landmarker.task';
const CDN_MODEL_PATH =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

// Actual outer browline width of /models/frame-001.glb (2 * 0.070m)
const MODEL_BROWLINE_WIDTH_M = 0.14;
// Typical laptop/mobile webcam vertical field of view
const BASE_VIDEO_VERTICAL_FOV_DEG = 54;
const TAN_HALF_FOV = Math.tan(THREE.MathUtils.degToRad(BASE_VIDEO_VERTICAL_FOV_DEG) / 2);

/**
 * Real-time facial tracker powered by @mediapipe/tasks-vision FaceLandmarker.
 * Dynamically adapts both front lens/frame width and temple-arm spread to each
 * user's facial proportions in perspective-matched 3D space.
 */
export class FaceTracker {
  constructor() {
    this.landmarker = null;
    this.lastVideoTime = -1;
    this.disposed = false;
    this._learnedTempleToEyeRatio = 1.44;
    this._learnedEarToEyeRatio = 1.56;
    this._hasLearnedRatio = false;

    // Reusable math objects (zero per-frame allocations)
    this._mat4 = new THREE.Matrix4();
    this._pos = new THREE.Vector3();
    this._quat = new THREE.Quaternion();
    this._scl = new THREE.Vector3();
    this._xHead = new THREE.Vector3();
    this._xAxis = new THREE.Vector3();
    this._yAxis = new THREE.Vector3();
    this._zAxis = new THREE.Vector3();
    this._pRightOuter = new THREE.Vector3();
    this._pLeftOuter = new THREE.Vector3();
    this._pForehead = new THREE.Vector3();
    this._pChin = new THREE.Vector3();
    this._basisMat = new THREE.Matrix4();
    this._euler = new THREE.Euler(0, 0, 0, 'YXZ');
  }

  async init(onStatus) {
    if (this.landmarker) return this.landmarker;
    if (typeof window === 'undefined') {
      throw new Error('FaceTracker can only be initialized in a browser environment.');
    }

    onStatus?.('Loading face tracking runtime...');
    let visionFileset;
    try {
      visionFileset = await FilesetResolver.forVisionTasks(LOCAL_WASM_PATH);
    } catch {
      visionFileset = await FilesetResolver.forVisionTasks(CDN_WASM_PATH);
    }

    if (this.disposed) return null;

    onStatus?.('Loading facial landmark model...');
    const modelCandidates = [LOCAL_MODEL_PATH, CDN_MODEL_PATH];
    const delegates = ['GPU', 'CPU'];

    let lastError = null;
    for (const modelAssetPath of modelCandidates) {
      for (const delegate of delegates) {
        try {
          const landmarker = await FaceLandmarker.createFromOptions(visionFileset, {
            baseOptions: {
              modelAssetPath,
              delegate,
            },
            runningMode: 'VIDEO',
            numFaces: 1,
            minFaceDetectionConfidence: 0.55,
            minFacePresenceConfidence: 0.55,
            minTrackingConfidence: 0.55,
            outputFaceBlendshapes: false,
            outputFacialTransformationMatrixes: true,
          });

          if (this.disposed) {
            landmarker.close();
            return null;
          }

          this.landmarker = landmarker;
          this.lastVideoTime = -1;
          return landmarker;
        } catch (err) {
          lastError = err;
        }
      }
    }

    throw lastError || new Error('Failed to initialize MediaPipe Face Landmarker.');
  }

  /**
   * Computes the vertical FOV (degrees) for a Three.js PerspectiveCamera
   * so that its frustum matches CSS `object-cover` on the underlying <video>.
   */
  static getMatchedCameraFovDeg(containerAspect, videoAspect) {
    if (!containerAspect || !videoAspect || containerAspect <= videoAspect) {
      return BASE_VIDEO_VERTICAL_FOV_DEG;
    }
    const halfTan = TAN_HALF_FOV * (videoAspect / containerAspect);
    return THREE.MathUtils.radToDeg(2 * Math.atan(halfTan));
  }

  /**
   * Processes the current video frame and returns auto-fitted 3D face pose & telemetry.
   * Returns null if video is not ready or the frame timestamp hasn't advanced.
   */
  detect(video, { mirrored = true } = {}) {
    if (!this.landmarker || !video || video.readyState < 2) return null;
    if (!video.videoWidth || !video.videoHeight) return null;

    if (video.currentTime === this.lastVideoTime) {
      return { skipped: true };
    }
    this.lastVideoTime = video.currentTime;

    const nowMs = performance.now();
    const result = this.landmarker.detectForVideo(video, nowMs);
    const landmarks = result?.faceLandmarks?.[0];

    if (!landmarks || landmarks.length < 400) {
      this._hasLearnedRatio = false;
      return {
        detected: false,
        skipped: false,
      };
    }

    const videoAspect = video.videoWidth / video.videoHeight;

    const lmRightOuter = landmarks[FACE_LANDMARKS.RIGHT_EYE_OUTER];
    const lmRightInner = landmarks[FACE_LANDMARKS.RIGHT_EYE_INNER];
    const lmLeftOuter = landmarks[FACE_LANDMARKS.LEFT_EYE_OUTER];
    const lmLeftInner = landmarks[FACE_LANDMARKS.LEFT_EYE_INNER];
    const lmRightIris = landmarks[FACE_LANDMARKS.RIGHT_IRIS_CENTER];
    const lmLeftIris = landmarks[FACE_LANDMARKS.LEFT_IRIS_CENTER];
    const lmBridgeTop = landmarks[FACE_LANDMARKS.NOSE_BRIDGE_TOP];
    const lmBridgeMid = landmarks[FACE_LANDMARKS.NOSE_BRIDGE_MID];
    const lmNoseTip = landmarks[FACE_LANDMARKS.NOSE_TIP];
    const lmForehead = landmarks[FACE_LANDMARKS.FOREHEAD_CENTER];
    const lmChin = landmarks[FACE_LANDMARKS.CHIN_CENTER];
    const lmUpperTempleRight = landmarks[FACE_LANDMARKS.UPPER_TEMPLE_RIGHT];
    const lmUpperTempleLeft = landmarks[FACE_LANDMARKS.UPPER_TEMPLE_LEFT];
    const lmTempleRight = landmarks[FACE_LANDMARKS.TEMPLE_RIGHT];
    const lmTempleLeft = landmarks[FACE_LANDMARKS.TEMPLE_LEFT];

    // Eye centers (prefer iris centers blended with eye corners for blink stability)
    const rightCornerMidX = (lmRightOuter.x + lmRightInner.x) * 0.5;
    const rightCornerMidY = (lmRightOuter.y + lmRightInner.y) * 0.5;
    const leftCornerMidX = (lmLeftOuter.x + lmLeftInner.x) * 0.5;
    const leftCornerMidY = (lmLeftOuter.y + lmLeftInner.y) * 0.5;

    const rightEyeCenterX = lmRightIris ? lmRightIris.x * 0.5 + rightCornerMidX * 0.5 : rightCornerMidX;
    const rightEyeCenterY = lmRightIris ? lmRightIris.y * 0.5 + rightCornerMidY * 0.5 : rightCornerMidY;
    const leftEyeCenterX = lmLeftIris ? lmLeftIris.x * 0.5 + leftCornerMidX * 0.5 : leftCornerMidX;
    const leftEyeCenterY = lmLeftIris ? lmLeftIris.y * 0.5 + leftCornerMidY * 0.5 : leftCornerMidY;

    const eyeMidX = (rightEyeCenterX + leftEyeCenterX) * 0.5;
    const eyeMidY = (rightEyeCenterY + leftEyeCenterY) * 0.5;

    // 3D Head Rotation Quaternion:
    // Prefer MediaPipe's rigid 4x4 facial transformation matrix when available,
    // and fall back to an orthonormal 3D landmark basis if absent.
    const matrixData = result?.facialTransformationMatrixes?.[0]?.data;
    if (matrixData && matrixData.length === 16) {
      this._mat4.fromArray(matrixData);
      if (Math.abs(matrixData[11]) > Math.abs(matrixData[14]) + 0.01) {
        this._mat4.transpose();
      }
      this._mat4.decompose(this._pos, this._quat, this._scl);

      if (mirrored) {
        // Conjugate by horizontal mirror reflection M = diag(-1, 1, 1):
        // preserves pitch (x), negates yaw (y) and roll (z).
        this._quat.set(this._quat.x, -this._quat.y, -this._quat.z, this._quat.w).normalize();
      }
    } else {
      this._computeBasisQuaternion(
        lmRightOuter,
        lmLeftOuter,
        lmForehead,
        lmChin,
        videoAspect,
        mirrored,
        this._quat
      );
    }

    // De-foreshorten clean 2D screen spans along the head's 3D horizontal axis X_head.
    this._xHead.set(1, 0, 0).applyQuaternion(this._quat);
    const cosProj = Math.max(0.42, Math.hypot(this._xHead.x, this._xHead.y));

    const span2D = (a, b) => {
      const dx = (a.x - b.x) * videoAspect;
      const dy = -(a.y - b.y);
      return Math.hypot(dx, dy);
    };

    const outerEyeSpan2D = Math.max(0.02, span2D(lmLeftOuter, lmRightOuter));
    const upperTempleSpan2D = Math.max(0.03, span2D(lmUpperTempleLeft, lmUpperTempleRight));
    const earTempleSpan2D = Math.max(0.03, span2D(lmTempleLeft, lmTempleRight));
    const ipdSpan2D = Math.max(
      0.015,
      Math.hypot((leftEyeCenterX - rightEyeCenterX) * videoAspect, -(leftEyeCenterY - rightEyeCenterY))
    );

    const trueOuterEyeSpan = outerEyeSpan2D / cosProj;
    const trueUpperTempleSpan = upperTempleSpan2D / cosProj;
    const trueEarTempleSpan = earTempleSpan2D / cosProj;
    const trueIpdSpan = ipdSpan2D / cosProj;

    // Perspective compensation: upper temples (162..389) sit ~2.5cm behind the front lens plane,
    // and ear temples (127..356) sit ~5.5cm behind. Learn the user's personal proportions when
    // facing mostly forward (cosProj > 0.92) so deep side turns stay locked without distortion.
    if (cosProj > 0.92 && trueOuterEyeSpan > 0.02) {
      const upperRatio = THREE.MathUtils.clamp(
        (trueUpperTempleSpan * 1.05) / trueOuterEyeSpan,
        1.32,
        1.72
      );
      const earRatio = THREE.MathUtils.clamp(
        (trueEarTempleSpan * 1.11) / trueOuterEyeSpan,
        1.38,
        1.82
      );
      this._learnedTempleToEyeRatio = this._hasLearnedRatio
        ? THREE.MathUtils.lerp(this._learnedTempleToEyeRatio, upperRatio, 0.18)
        : upperRatio;
      this._learnedEarToEyeRatio = this._hasLearnedRatio
        ? THREE.MathUtils.lerp(this._learnedEarToEyeRatio, earRatio, 0.18)
        : earRatio;
      this._hasLearnedRatio = true;
    }

    // Fit vertical/depth eye scale from outer eye span so lens height stays true to eye size,
    // while dynamically adjusting horizontal frame/lens width (scaleX) to match the user's
    // actual upper-temple face contour (162..389) without double-counting.
    const contourScreenSpan = trueOuterEyeSpan * this._learnedTempleToEyeRatio;
    const baseEyeFramedSpan = trueOuterEyeSpan * 1.48;
    const targetBrowlineScreenSpan = Math.max(
      0.04,
      contourScreenSpan * 0.65 + baseEyeFramedSpan * 0.35
    );

    const distanceMeters = THREE.MathUtils.clamp(
      MODEL_BROWLINE_WIDTH_M / (baseEyeFramedSpan * 2 * TAN_HALF_FOV),
      0.18,
      2.2
    );

    // Dynamic horizontal lens-width adaptation (0.88x–1.16x) and temple-arm outward splay
    const widthProportion = THREE.MathUtils.clamp(
      targetBrowlineScreenSpan / Math.max(0.02, baseEyeFramedSpan),
      0.88,
      1.16
    );
    const templeSpreadRad = THREE.MathUtils.clamp(
      0.15 + (this._learnedEarToEyeRatio - 1.48) * 0.25,
      0.12,
      0.23
    );

    // Anchor headRoot at the 3D eye-center midpoint (zero nose-protrusion parallax)
    const anchorX = eyeMidX * 0.8 + lmBridgeMid.x * 0.2;
    const anchorY = eyeMidY * 0.85 + lmBridgeMid.y * 0.15;

    const screenX = mirrored ? 1 - anchorX : anchorX;
    const ndcX = screenX * 2 - 1;
    const ndcY = (1 - anchorY) * 2 - 1;

    const worldX = ndcX * distanceMeters * TAN_HALF_FOV * videoAspect;
    const worldY = ndcY * distanceMeters * TAN_HALF_FOV;
    const worldZ = -distanceMeters;

    this._euler.setFromQuaternion(this._quat, 'YXZ');

    return {
      detected: true,
      skipped: false,
      position: { x: worldX, y: worldY, z: worldZ },
      quaternion: {
        x: this._quat.x,
        y: this._quat.y,
        z: this._quat.z,
        w: this._quat.w,
      },
      scale: 1.0,
      scaleX: widthProportion,
      templeSpreadRad,
      metrics: {
        distanceMeters,
        outerEyeSpan: trueOuterEyeSpan,
        ipdSpan: trueIpdSpan,
        faceWidthSpan: contourScreenSpan,
        noseBridge: { x: lmBridgeTop.x, y: lmBridgeTop.y },
        noseCenter: { x: lmNoseTip.x, y: lmNoseTip.y },
        eyeCenters: {
          right: { x: rightEyeCenterX, y: rightEyeCenterY },
          left: { x: leftEyeCenterX, y: leftEyeCenterY },
        },
        headRotationDeg: {
          pitch: THREE.MathUtils.radToDeg(this._euler.x),
          yaw: THREE.MathUtils.radToDeg(this._euler.y),
          roll: THREE.MathUtils.radToDeg(this._euler.z),
        },
      },
    };
  }

  _computeBasisQuaternion(
    lmRightOuter,
    lmLeftOuter,
    lmForehead,
    lmChin,
    videoAspect,
    mirrored,
    outQuat
  ) {
    const mapPoint = (lm, target) => {
      const sx = mirrored ? 1 - lm.x : lm.x;
      target.set((sx - 0.5) * videoAspect, -(lm.y - 0.5), -lm.z * videoAspect);
      return target;
    };

    mapPoint(lmRightOuter, this._pRightOuter);
    mapPoint(lmLeftOuter, this._pLeftOuter);
    mapPoint(lmForehead, this._pForehead);
    mapPoint(lmChin, this._pChin);

    if (mirrored) {
      this._xAxis.subVectors(this._pRightOuter, this._pLeftOuter).normalize();
    } else {
      this._xAxis.subVectors(this._pLeftOuter, this._pRightOuter).normalize();
    }

    this._yAxis.subVectors(this._pForehead, this._pChin).normalize();
    this._zAxis.crossVectors(this._xAxis, this._yAxis).normalize();
    this._yAxis.crossVectors(this._zAxis, this._xAxis).normalize();

    this._basisMat.makeBasis(this._xAxis, this._yAxis, this._zAxis);
    outQuat.setFromRotationMatrix(this._basisMat);
  }

  dispose() {
    this.disposed = true;
    if (this.landmarker) {
      try {
        this.landmarker.close();
      } catch {
        // ignore close errors
      }
      this.landmarker = null;
    }
  }
}
