import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createMoniLodge3DScene } from './moniLodge3DBuilder.js';
import { createProceduralSkyPMREM } from './pbrTextures.js';
import { formatTaka, monthBn, toBanglaDigits } from '../../lib/bangla.js';
import { floorMapUrl, stackFloors } from '../../lib/building.js';
import {
  ArrowRightIcon,
  ZoomInIcon,
  ZoomOutIcon,
  FloorPlanIcon,
  PhoneIcon,
} from '../common/Icons.jsx';
import './building3d.css';

function checkWebGLSupport() {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

const CAMERA_PRESETS = {
  corner: {
    id: 'corner',
    labelBn: 'কোণার ভিউ',
    pos: [11.2, 6.2, 11.4],
    target: [0.1, 3.45, 0.15],
  },
  front: {
    id: 'front',
    labelBn: 'সামনের দিক',
    pos: [0.0, 4.8, 14.6],
    target: [0.0, 3.4, 0.2],
  },
  back: {
    id: 'back',
    labelBn: 'পেছনের দিক',
    pos: [-10.0, 5.8, -10.6],
    target: [-0.1, 3.4, -0.2],
  },
};

/**
 * Ultra-Cool On-Demand 3D Moni Lodge Showcase (0% Idle GPU / Zero Mac Heating!).
 *
 * Performance Architecture:
 *  1. Strict On-Demand Rendering (`invalidate` loop): renders 0 FPS when stationary!
 *     A frame is drawn ONLY during active pointer drag, smooth ~400ms camera transition,
 *     hover material highlight swap, or resize.
 *  2. Static Shadow Map (`renderer.shadowMap.autoUpdate = false`): 1536x1536 shadow map
 *     bakes ONCE on load instead of 120 times per second!
 *  3. O(1) In-Place Hover/Selection Material Swaps: never rebuilds geometry on hover or click.
 *  4. Seamless Open-Canvas Layout (Crescent Park style): no heavy outer box border;
 *     clean minimal Floor-Unit Matrix + sleek floating dark/glass unit card.
 */
export default function Building3DView({
  floors,
  onlyAvailable,
  onToggleOnlyAvailable,
}) {
  const navigate = useNavigate();
  const stageRef = useRef(null);
  const canvasWrapRef = useRef(null);

  const [webglReady] = useState(checkWebGLSupport);

  const visibleFloors = useMemo(() => stackFloors(floors), [floors]);

  const allUnitEntries = useMemo(
    () =>
      visibleFloors.flatMap((floor) =>
        floor.units.map((unit) => ({ floor, unit }))
      ),
    [visibleFloors]
  );

  const availableEntries = useMemo(
    () => allUnitEntries.filter(({ unit }) => unit.status === 'available'),
    [allUnitEntries]
  );

  const primaryAvailable = availableEntries[0] || null;

  const [hoveredUnitId, setHoveredUnitId] = useState(null);
  const [selectedUnitId, setSelectedUnitId] = useState(
    () => primaryAvailable?.unit?.id || null
  );
  const [activePreset, setActivePreset] = useState('corner');

  useEffect(() => {
    if (!primaryAvailable) {
      if (selectedUnitId !== null) setSelectedUnitId(null);
      return;
    }
    if (
      !selectedUnitId ||
      !availableEntries.some((e) => e.unit.id === selectedUnitId)
    ) {
      setSelectedUnitId(primaryAvailable.unit.id);
    }
  }, [primaryAvailable, availableEntries, selectedUnitId]);

  const activeEntry = useMemo(
    () =>
      availableEntries.find(({ unit }) => unit.id === selectedUnitId) ||
      primaryAvailable ||
      null,
    [availableEntries, selectedUnitId, primaryAvailable]
  );

  const hoveredEntry = useMemo(
    () => allUnitEntries.find(({ unit }) => unit.id === hoveredUnitId) || null,
    [allUnitEntries, hoveredUnitId]
  );

  const engineRef = useRef({
    scene: null,
    camera: null,
    renderer: null,
    controls: null,
    model: null,
    tween: null,
    isVisible: true,
    userInteracting: false,
    requestRender: null,
  });

  const availablePinRefs = useRef({});
  const hoverPinRef = useRef(null);
  const hoveredUnitIdRef = useRef(hoveredUnitId);
  const selectedUnitIdRef = useRef(selectedUnitId);

  useEffect(() => {
    hoveredUnitIdRef.current = hoveredUnitId;
  }, [hoveredUnitId]);

  useEffect(() => {
    selectedUnitIdRef.current = selectedUnitId;
  }, [selectedUnitId]);

  /** Trigger a smooth camera tween and wake the on-demand renderer until settled. */
  const flyCameraTo = useCallback((posArr, targetArr, presetKey = '') => {
    const eng = engineRef.current;
    if (!eng.camera || !eng.controls) return;
    eng.tween = {
      destPos: new THREE.Vector3(...posArr),
      destTarget: new THREE.Vector3(...targetArr),
    };
    if (presetKey) setActivePreset(presetKey);
    if (eng.requestRender) eng.requestRender();
  }, []);

  /** Smoothly orbit the 3D building to face a unit; only select vacant units for the focus card. */
  const selectAndOrbitToUnit = useCallback(
    (unitId) => {
      const eng = engineRef.current;
      const targetEntry = allUnitEntries.find(({ unit }) => unit.id === unitId);
      if (targetEntry?.unit?.status === 'available') {
        setSelectedUnitId(unitId);
      }
      if (!eng.model) return;
      const found = eng.model.unitAnchors.find((a) => a.unit.id === unitId);
      if (!found) return;

      const p = found.position;
      const vDir = found.viewDir || new THREE.Vector3(0.75, 0.35, 0.85).normalize();
      const dist = 13.5;
      const camPos = [
        p.x * 0.24 + vDir.x * dist,
        Math.max(4.4, p.y * 0.44 + vDir.y * dist * 0.78),
        p.z * 0.24 + vDir.z * dist,
      ];
      const camTarget = [p.x * 0.15, 3.45, p.z * 0.14];
      flyCameraTo(camPos, camTarget, `unit-${unitId}`);
    },
    [flyCameraTo, allUnitEntries]
  );

  const stepZoom = useCallback((factor) => {
    const eng = engineRef.current;
    if (!eng.camera || !eng.controls) return;
    const offset = new THREE.Vector3().subVectors(eng.camera.position, eng.controls.target);
    const nextLen = Math.min(18.8, Math.max(7.4, offset.length() * factor));
    offset.setLength(nextLen);
    eng.tween = {
      destPos: new THREE.Vector3().addVectors(eng.controls.target, offset),
      destTarget: eng.controls.target.clone(),
    };
    if (eng.requestRender) eng.requestRender();
  }, []);

  useEffect(() => {
    if (onlyAvailable && primaryAvailable) {
      selectAndOrbitToUnit(primaryAvailable.unit.id);
    }
  }, [onlyAvailable]); // eslint-disable-line react-hooks/exhaustive-deps

  // =========================================================================
  // 1. INITIALIZE ON-DEMAND WEBGL RENDERER (0 FPS AT REST!)
  // =========================================================================
  useEffect(() => {
    if (!webglReady || !canvasWrapRef.current) return undefined;

    const container = canvasWrapRef.current;
    const width = container.clientWidth || 680;
    const height = container.clientHeight || 520;
    const initialAspect = width / height;

    THREE.ColorManagement.enabled = true;

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      initialAspect < 0.92 ? 45 : 36.5,
      initialAspect,
      0.2,
      85
    );
    camera.position.set(...CAMERA_PRESETS.corner.pos);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'default', // Friendly to Mac integrated/efficiency GPU cores!
    });
    // Cap DPR at 1.65: crisp on Retina while cutting fragment shader heat by ~40%
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // CRITICAL HEAT FIX: Sun & building are static — bake shadow map ONCE, never re-render per frame!
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const envRT = createProceduralSkyPMREM(renderer);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.62;

    const hemiLight = new THREE.HemisphereLight(0xfff2dc, 0x8f927c, 0.72);
    hemiLight.position.set(0, 20, 0);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xffe2b8, 2.55);
    sunLight.position.set(8.4, 11.2, 9.2);
    sunLight.target.position.set(0, 2.6, 0);
    scene.add(sunLight.target);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1536, 1536);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 34;
    sunLight.shadow.camera.left = -8.6;
    sunLight.shadow.camera.right = 8.6;
    sunLight.shadow.camera.top = 8.2;
    sunLight.shadow.camera.bottom = -6.6;
    sunLight.shadow.bias = -0.0003;
    sunLight.shadow.normalBias = 0.022;
    sunLight.shadow.radius = 2.8;
    scene.add(sunLight);

    const backFillLight = new THREE.DirectionalLight(0xd6e4f5, 0.42);
    backFillLight.position.set(-9.5, 6.5, -8.5);
    scene.add(backFillLight);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.corner.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.1;
    controls.enablePan = false;
    controls.enableZoom = false; // Leaves mouse-wheel scrolling 100% free for the webpage
    controls.minDistance = 7.2;
    controls.maxDistance = 19.5;
    controls.minPolarAngle = 0.34;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.rotateSpeed = 0.78;

    const eng = engineRef.current;
    eng.scene = scene;
    eng.camera = camera;
    eng.renderer = renderer;
    eng.controls = controls;

    // -----------------------------------------------------------------------
    // STRICT ON-DEMAND RENDER SCHEDULER (0 FPS when idle!)
    // -----------------------------------------------------------------------
    const projVec = new THREE.Vector3();
    const toCamVec = new THREE.Vector3();
    const prevCamPos = new THREE.Vector3();
    const prevTarget = new THREE.Vector3();
    let rafPending = false;
    let rafId = 0;

    const projectAnchorToDom = (
      el,
      worldPos,
      w,
      h,
      { normal = null, clampPadX = 68 } = {}
    ) => {
      if (!el || !worldPos) return;
      if (normal) {
        toCamVec.copy(camera.position).sub(worldPos).normalize();
        if (toCamVec.dot(normal) < 0.22) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
        }
      }
      projVec.copy(worldPos).project(camera);
      if (projVec.z >= 0.995) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        return;
      }
      const rawX = (projVec.x * 0.5 + 0.5) * w;
      const rawY = (-projVec.y * 0.5 + 0.5) * h;
      const insideBounds = rawX > 12 && rawX < w - 12 && rawY > 40 && rawY < h - 32;
      const clampedX = Math.min(w - clampPadX, Math.max(clampPadX, rawX));
      el.style.opacity = insideBounds ? '1' : '0';
      el.style.pointerEvents = insideBounds ? 'auto' : 'none';
      el.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${rawY.toFixed(1)}px, 0) translate(-50%, -50%)`;
    };

    const renderFrame = () => {
      rafPending = false;
      if (!eng.isVisible) return;

      prevCamPos.copy(camera.position);
      prevTarget.copy(controls.target);

      let keepAnimating = false;

      if (eng.tween) {
        camera.position.lerp(eng.tween.destPos, 0.14);
        controls.target.lerp(eng.tween.destTarget, 0.16);
        if (
          camera.position.distanceTo(eng.tween.destPos) < 0.025 &&
          controls.target.distanceTo(eng.tween.destTarget) < 0.025
        ) {
          camera.position.copy(eng.tween.destPos);
          controls.target.copy(eng.tween.destTarget);
          eng.tween = null;
        } else {
          keepAnimating = true;
        }
      }

      controls.update();

      // Check if OrbitControls damping is still settling (> 0.0006 world movement)
      if (
        eng.userInteracting ||
        camera.position.distanceToSquared(prevCamPos) > 0.0000005 ||
        controls.target.distanceToSquared(prevTarget) > 0.0000005
      ) {
        keepAnimating = true;
      }

      renderer.render(scene, camera);

      const w = container.clientWidth;
      const h = container.clientHeight;
      if (eng.model && w && h) {
        const pinPad = w < 460 ? 68 : 88;
        eng.model.unitAnchors.forEach((a) => {
          if (a.unit.status === 'available') {
            projectAnchorToDom(availablePinRefs.current[a.unit.id], a.position, w, h, {
              normal: a.viewDir,
              clampPadX: pinPad,
            });
          }
        });

        const curHoverId = hoveredUnitIdRef.current;
        if (hoverPinRef.current && curHoverId) {
          const hAnchor = eng.model.unitAnchors.find((a) => a.unit.id === curHoverId);
          if (hAnchor && hAnchor.unit.status !== 'available') {
            projectAnchorToDom(hoverPinRef.current, hAnchor.position, w, h, {
              clampPadX: 76,
            });
          } else {
            hoverPinRef.current.style.opacity = '0';
          }
        } else if (hoverPinRef.current) {
          hoverPinRef.current.style.opacity = '0';
        }
      }

      if (keepAnimating) {
        requestRender();
      }
    };

    function requestRender() {
      if (!rafPending && eng.isVisible) {
        rafPending = true;
        rafId = window.requestAnimationFrame(renderFrame);
      }
    }

    eng.requestRender = requestRender;

    const onControlStart = () => {
      eng.userInteracting = true;
      eng.tween = null;
      setActivePreset('');
      requestRender();
    };
    const onControlChange = () => {
      requestRender();
    };
    const onControlEnd = () => {
      eng.userInteracting = false;
      requestRender();
    };

    controls.addEventListener('start', onControlStart);
    controls.addEventListener('change', onControlChange);
    controls.addEventListener('end', onControlEnd);

    // Throttled pointer raycasting (max ~30Hz on mousemove, zero geometry rebuild!)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downPos = null;
    let downTime = 0;
    let lastMoveTs = 0;

    const getHitUnitId = (clientX, clientY) => {
      if (!eng.model || !eng.model.interactiveMeshes.length) return null;
      const rect = renderer.domElement.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(eng.model.interactiveMeshes, true);
      return hits.length > 0 ? hits[0].object?.userData?.unitId || null : null;
    };

    const handlePointerDown = (e) => {
      downPos = { x: e.clientX, y: e.clientY };
      downTime = performance.now();
    };

    const handlePointerMove = (e) => {
      if (e.pointerType === 'touch') return;
      if (eng.userInteracting) {
        renderer.domElement.style.cursor = 'grabbing';
        return;
      }
      const now = performance.now();
      if (now - lastMoveTs < 32) return;
      lastMoveTs = now;

      const hitId = getHitUnitId(e.clientX, e.clientY);
      renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
      if (hitId !== hoveredUnitIdRef.current) {
        setHoveredUnitId(hitId);
      }
    };

    const handlePointerLeave = () => {
      renderer.domElement.style.cursor = 'grab';
      if (hoveredUnitIdRef.current !== null) {
        setHoveredUnitId(null);
      }
    };

    const handlePointerUp = (e) => {
      if (!downPos) return;
      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      const elapsed = performance.now() - downTime;
      downPos = null;

      if (dist < 8 && elapsed < 500) {
        const hitId = getHitUnitId(e.clientX, e.clientY);
        if (hitId) {
          selectAndOrbitToUnit(hitId);
        }
      }
    };

    const domEl = renderer.domElement;
    domEl.style.cursor = 'grab';
    domEl.addEventListener('pointerdown', handlePointerDown);
    domEl.addEventListener('pointermove', handlePointerMove);
    domEl.addEventListener('pointerleave', handlePointerLeave);
    domEl.addEventListener('pointerup', handlePointerUp);

    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]) {
          eng.isVisible = entries[0].isIntersecting;
          if (eng.isVisible) requestRender();
        }
      },
      { threshold: 0.02 }
    );
    if (stageRef.current) io.observe(stageRef.current);

    const ro = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      const aspect = w / h;
      camera.fov = aspect < 0.92 ? 45 : 36.5;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    ro.observe(container);

    requestRender();

    return () => {
      window.cancelAnimationFrame(rafId);
      io.disconnect();
      ro.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      controls.removeEventListener('end', onControlEnd);
      domEl.removeEventListener('pointerdown', handlePointerDown);
      domEl.removeEventListener('pointermove', handlePointerMove);
      domEl.removeEventListener('pointerleave', handlePointerLeave);
      domEl.removeEventListener('pointerup', handlePointerUp);
      if (eng.model) {
        scene.remove(eng.model.rootGroup);
        eng.model.dispose();
        eng.model = null;
      }
      envRT.dispose();
      controls.dispose();
      renderer.dispose();
    };
  }, [webglReady, selectAndOrbitToUnit]);

  // =========================================================================
  // 2. BUILD GEOMETRY ONLY WHEN FLOORS OR FILTER CHANGE (Bake Shadow Once!)
  // =========================================================================
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng.scene || !eng.renderer) return;

    if (eng.model) {
      eng.scene.remove(eng.model.rootGroup);
      eng.model.dispose();
    }

    const built = createMoniLodge3DScene({
      floors,
      onlyAvailable,
      hoveredUnitId: hoveredUnitIdRef.current,
      selectedUnitId: selectedUnitIdRef.current,
    });
    eng.scene.add(built.rootGroup);
    eng.model = built;
    eng.renderer.shadowMap.needsUpdate = true;
    if (eng.requestRender) eng.requestRender();
  }, [floors, onlyAvailable]);

  // =========================================================================
  // 3. O(1) IN-PLACE MATERIAL HIGHLIGHT ON HOVER / SELECTION (Zero Rebuild!)
  // =========================================================================
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng.model) return;
    eng.model.updateHighlightState({
      nextHoveredId: hoveredUnitId,
      nextSelectedId: selectedUnitId,
      nextOnlyAvailable: onlyAvailable,
    });
    if (eng.requestRender) eng.requestRender();
  }, [hoveredUnitId, selectedUnitId, onlyAvailable]);

  if (!webglReady) {
    return null;
  }

  return (
    <div className="b3d-seamless-grid">
      {/* =====================================================================
          LEFT EDITORIAL COLUMN: Active Vacant Flat Card OR Single No-Vacancy Card
         ===================================================================== */}
      <div className="b3d-editorial-col">
        {activeEntry ? (() => {
          const { floor, unit } = activeEntry;
          const rentNum = Number(unit.rent) || 0;
          const isCompact = unit.id.endsWith('2') && floor.units.length === 3;
          const beds = unit.bedrooms || (isCompact ? 2 : 3);
          const baths = unit.washrooms || 2;
          const balconies = unit.balconies || (isCompact ? 2 : 3);
          const fromText = unit.availableFrom ? `${monthBn(unit.availableFrom)} হতে` : 'জানুয়ারি হতে';

          return (
            <div className="b3d-focus-card b3d-focus-card--dark" key={unit.id}>
              <div className="b3d-focus-card__meta">
                <span className="b3d-focus-badge b3d-focus-badge--open">
                  <span className="b3d-dot-live" aria-hidden="true" />
                  <span>ভাড়া হবে • {fromText}</span>
                </span>
                <span className="b3d-focus-floor">{floor.nameBn}</span>
              </div>

              <div className="b3d-focus-card__main">
                <div>
                  <h2 className="b3d-focus-card__unit">ইউনিট {unit.id}</h2>
                  <p className="b3d-focus-card__specs">
                    {toBanglaDigits(beds)} বেডরুম · {toBanglaDigits(baths)} বাথরুম ·{' '}
                    {toBanglaDigits(balconies)} বারান্দা
                  </p>
                </div>

                {rentNum > 0 && (
                  <div className="b3d-focus-card__price">
                    <strong>{formatTaka(rentNum)}</strong>
                    <span>/ মাস (গ্যাস-পানিসহ)</span>
                  </div>
                )}
              </div>

              <div className="b3d-focus-card__footer">
                <Link to={`/flat/${unit.id}`} className="b3d-primary-pill">
                  <span>ফ্ল্যাট ও ভিডিও ট্যুর দেখুন</span>
                  <ArrowRightIcon size={15} />
                </Link>
                <Link to={floorMapUrl(floor, unit)} className="b3d-ghost-link">
                  <FloorPlanIcon size={14} />
                  <span>ফ্লোর প্ল্যান</span>
                </Link>
              </div>
            </div>
          );
        })() : (
          <div className="b3d-focus-card b3d-focus-card--booked">
            <div className="b3d-focus-card__meta">
              <span className="b3d-focus-badge b3d-focus-badge--booked">
                বর্তমান অবস্থা
              </span>
              <span className="b3d-focus-floor">
                মোট {toBanglaDigits(allUnitEntries.length)}টি ইউনিট
              </span>
            </div>

            <div className="b3d-focus-card__booked-body">
              <h2 className="b3d-focus-card__booked-title">
                বর্তমানে কোনো ফ্ল্যাট খালি নেই
              </h2>
              <p className="b3d-focus-card__booked-sub">
                ভবনের সকল ফ্যামিলি ইউনিট বর্তমানে ভাড়া হয়ে গেছে। তলাগুলোর নকশা দেখতে ফ্লোর প্ল্যানে যান অথবা যেকোনো তথ্যের জন্য যোগাযোগ করুন।
              </p>
            </div>

            <div className="b3d-focus-card__footer">
              <Link
                to={`/floor/${visibleFloors[0]?.floorNumber || 5}`}
                className="b3d-secondary-pill"
              >
                <FloorPlanIcon size={14} />
                <span>ফ্লোর প্ল্যান দেখুন</span>
              </Link>
              <a href="#contact" className="b3d-ghost-link">
                <PhoneIcon size={13} />
                <span>যোগাযোগ</span>
              </a>
            </div>
          </div>
        )}

        {/* Minimal Borderless 5-Floor Unit Directory */}
        <div className="b3d-directory" aria-label="তলা ও ইউনিট তালিকা">
          <div className="b3d-directory__bar">
            <span className="b3d-directory__label">ফ্লোর ও ইউনিট ইনডেক্স</span>
            {onToggleOnlyAvailable && availableEntries.length > 0 && (
              <button
                type="button"
                role="switch"
                aria-checked={onlyAvailable}
                className={`b3d-mini-filter ${onlyAvailable ? 'b3d-mini-filter--on' : ''}`}
                onClick={onToggleOnlyAvailable}
              >
                <span className="b3d-mini-filter__dot" aria-hidden="true" />
                <span>শুধু খালি</span>
              </button>
            )}
          </div>

          <div className="b3d-directory__list">
            {visibleFloors.map((floor) => (
              <div key={floor.id} className="b3d-dir-row">
                <Link
                  to={`/floor/${floor.floorNumber}`}
                  className="b3d-dir-row__floor"
                  title={`${floor.nameBn}র ফ্লোর প্ল্যান`}
                >
                  {floor.nameBn}
                </Link>

                <div className="b3d-dir-row__units">
                  {floor.id === 'A' && (
                    <span className="b3d-dir-garage">গ্যারেজ</span>
                  )}
                  {floor.units.map((u) => {
                    const isAvail = u.status === 'available';
                    const isOwn = u.status === 'owner';
                    const isSel = selectedUnitId === u.id;
                    const isHov = hoveredUnitId === u.id;
                    return (
                      <button
                        key={u.id}
                        type="button"
                        className={[
                          'b3d-dir-unit',
                          isAvail && 'b3d-dir-unit--avail',
                          isOwn && 'b3d-dir-unit--owner',
                          isSel && 'b3d-dir-unit--selected',
                          isHov && 'b3d-dir-unit--hovered',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        onMouseEnter={() => setHoveredUnitId(u.id)}
                        onMouseLeave={() => setHoveredUnitId(null)}
                        onClick={() => selectAndOrbitToUnit(u.id)}
                      >
                        {isAvail && <span className="b3d-dot-live" aria-hidden="true" />}
                        <span>{u.id}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* =====================================================================
          RIGHT SEAMLESS 3D BUILDING CANVAS (Borderless Open Space — Crescent Park Style)
         ===================================================================== */}
      <div className="b3d-open-stage" ref={stageRef}>
        {/* Minimal Floating Glass Camera Angle Switcher */}
        <div className="b3d-topbar">
          <div className="b3d-presets" role="toolbar" aria-label="ক্যামেরা ভিউ">
            {Object.values(CAMERA_PRESETS).map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={`b3d-preset-btn ${activePreset === preset.id ? 'b3d-preset-btn--active' : ''}`}
                onClick={() => flyCameraTo(preset.pos, preset.target, preset.id)}
              >
                {preset.labelBn}
              </button>
            ))}
          </div>
        </div>

        <div className="b3d-canvas-wrap" ref={canvasWrapRef} />

        {/* Minimal Floating 3D Pin ONLY for Vacant Unit(s) + Hover Micro-Label */}
        <div className="b3d-overlay">
          {availableEntries.map(({ floor, unit }) => {
            const rentNum = Number(unit.rent) || 0;
            const isSel = selectedUnitId === unit.id;
            return (
              <button
                key={unit.id}
                type="button"
                ref={(el) => {
                  availablePinRefs.current[unit.id] = el;
                }}
                className={`b3d-unit-pin ${isSel ? 'b3d-unit-pin--selected' : ''}`}
                onClick={() => {
                  if (isSel) navigate(`/flat/${unit.id}`);
                  else selectAndOrbitToUnit(unit.id);
                }}
                aria-label={`খালি ইউনিট ${unit.id} (${floor.nameBn})`}
              >
                <span className="b3d-dot-live" aria-hidden="true" />
                <span>{unit.id}</span>
                {rentNum > 0 && <span className="b3d-unit-pin__price">{formatTaka(rentNum)}</span>}
              </button>
            );
          })}

          <div ref={hoverPinRef} className="b3d-hover-tip" aria-hidden="true">
            {hoveredEntry && hoveredEntry.unit.status !== 'available' && (
              <div className="b3d-hover-tip__inner">
                <strong>{hoveredEntry.unit.id}</strong>
                <span>
                  {hoveredEntry.unit.status === 'owner' ? 'বাড়িওয়ালা' : 'ভাড়া হয়ে গেছে'}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Minimal Glass Zoom Controls */}
        <div className="b3d-zoom-pod" role="group" aria-label="জুম কন্ট্রোল">
          <button
            type="button"
            className="b3d-zoom-btn"
            onClick={() => stepZoom(0.84)}
            aria-label="জুম ইন"
          >
            <ZoomInIcon size={15} />
          </button>
          <button
            type="button"
            className="b3d-zoom-btn"
            onClick={() => stepZoom(1.18)}
            aria-label="জুম আউট"
          >
            <ZoomOutIcon size={15} />
          </button>
        </div>

        <span className="b3d-drag-caption" aria-hidden="true">
          ৩৬০° ঘুরিয়ে দেখুন
        </span>
      </div>
    </div>
  );
}
