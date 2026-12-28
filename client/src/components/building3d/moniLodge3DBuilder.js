import * as THREE from 'three';
import { stackFloors } from '../../lib/building.js';
import { getMoniLodgePBRTextures } from './pbrTextures.js';

/**
 * Physically-Based Architectural 3D Digital Twin of Moni Lodge (মনি লজ, নোয়াখালী).
 *
 * Rendering & Performance Highlights:
 *  - Procedural weathered stucco albedo + Sobel tangent-space normal & roughness maps
 *    (subtle under-slab ambient darkening + rain-streak weathering, roughness 0.88–0.95, metalness 0.0).
 *  - Metallic vs Satin vs Matte PBR split:
 *      • Balcony grilles, window sashes & corrugated shutters: roughness 0.28–0.33, metalness 0.78–0.84
 *      • Terracotta/emerald architectural accent bands & canopy ledges: roughness 0.58–0.65, metalness 0.05
 *      • Molded rooftop polymer water tank with ribbed normal map: roughness 0.44
 *  - True recessed window micro-geometry with protruding drip-edge sills, inner shadow reveals,
 *    MeshPhysicalMaterial clearcoat Fresnel glass, and translucent softly-lit sheer curtain backing
 *    inside vacant units (e.g. Unit E3).
 *  - Crevice Ambient Occlusion strips under balcony overhangs & tight footprint contact shadow.
 *  - Grounded architectural diorama plinth with concrete expansion-joint pavers, raised street curbs,
 *    asphalt roadway, and noise-textured grass turf strips.
 *  - InstancedMesh batching for all ~700+ balcony security grille bars -> 1–2 GPU draw calls (60 FPS).
 */

const STORY_H = 1.1;
const PLINTH_H = 0.24;
const SLAB_THICK = 0.085;

const _tmpPos = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpScale = new THREE.Vector3();
const _tmpEuler = new THREE.Euler();

/** Tag every mesh inside an Object3D subtree with a unitId and material-role for O(1) in-place hover updates. */
function tagUnitSubtree(obj, unitMeta, mats) {
  obj.traverse((child) => {
    if (child.isMesh) {
      child.userData.unitId = unitMeta.unitId;
      child.userData.floorNumber = unitMeta.floorNumber;
      // Record role so hover/selection can swap materials in-place without rebuilding geometry!
      const m = child.material;
      if (
        m === mats.wallStucco ||
        m === mats.wallOwner ||
        m === mats.wallSelected ||
        m === mats.wallAvailable ||
        m === mats.wallAvailableActive ||
        m === mats.wallDimmed
      ) {
        child.userData.matRole = 'wall';
      } else if (
        m === mats.slabSandstone ||
        m === mats.slabHover ||
        m === mats.slabTerracotta ||
        m === mats.slabAvailable ||
        m === mats.slabAvailableActive
      ) {
        child.userData.matRole = 'slab';
      }
      if (!child.userData.noShadow) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    }
  });
}

/**
 * Recessed PBR Architectural Window Assembly:
 *  - Raised outer plaster architrave molding + protruding bottom sill with underside drip-edge lip
 *  - Dark recessed inner reveal jambs casting real raking micro-shadows onto the glass
 *  - Interior curtain/blinds backing plane (warm softly-lit sheer curtains on vacant Unit E3!)
 *  - Inset MeshPhysicalMaterial Fresnel glass pane + metallic anodized sliding mullion & sash
 */
function createRecessedPBRWindow({
  width = 0.96,
  height = 0.54,
  isVent = false,
  mats,
  style,
}) {
  const group = new THREE.Group();
  const frameDepth = 0.072;
  const border = isVent ? 0.052 : 0.066;

  // 1. Raised outer plaster architrave (top + left + right)
  const topBar = new THREE.Mesh(
    new THREE.BoxGeometry(width + border * 2.1, border * 1.08, frameDepth),
    style.trimMat
  );
  topBar.position.set(0, height / 2 + border * 0.5, frameDepth * 0.36);
  group.add(topBar);

  // Subtle top lintel drip lip
  const topLip = new THREE.Mesh(
    new THREE.BoxGeometry(width + border * 2.35, 0.022, frameDepth + 0.028),
    style.trimMat
  );
  topLip.position.set(0, height / 2 + border * 1.05, frameDepth * 0.48);
  group.add(topLip);

  // Protruding angled window sill + underside drip-edge lip
  const sillBar = new THREE.Mesh(
    new THREE.BoxGeometry(width + border * 2.45, border * 0.92, frameDepth + 0.045),
    style.trimMat
  );
  sillBar.position.set(0, -height / 2 - border * 0.44, frameDepth * 0.52);
  group.add(sillBar);

  const sillDrip = new THREE.Mesh(
    new THREE.BoxGeometry(width + border * 2.35, 0.018, 0.02),
    style.trimMat
  );
  sillDrip.position.set(0, -height / 2 - border * 0.92, frameDepth * 0.88);
  group.add(sillDrip);

  const leftBar = new THREE.Mesh(
    new THREE.BoxGeometry(border, height, frameDepth),
    style.trimMat
  );
  leftBar.position.set(-width / 2 - border * 0.5, 0, frameDepth * 0.36);
  group.add(leftBar);

  const rightBar = new THREE.Mesh(
    new THREE.BoxGeometry(border, height, frameDepth),
    style.trimMat
  );
  rightBar.position.set(width / 2 + border * 0.5, 0, frameDepth * 0.36);
  group.add(rightBar);

  if (isVent) {
    const hood = new THREE.Mesh(
      new THREE.BoxGeometry(width + border * 2.5, 0.036, 0.145),
      style.trimMat
    );
    hood.position.set(0, height / 2 + border + 0.018, 0.068);
    group.add(hood);
  }

  // 2. Dark recessed inner window reveal / metallic perimeter sash (casts micro-shadow onto inset glass)
  const sashThick = 0.024;
  const sashDepth = 0.042;
  const sashMat = style.isDimmed ? mats.trimDimmed : mats.windowFrameMetal;

  const sashTop = new THREE.Mesh(new THREE.BoxGeometry(width, sashThick, sashDepth), sashMat);
  sashTop.position.set(0, height / 2 - sashThick / 2, 0.012);
  group.add(sashTop);

  const sashBot = new THREE.Mesh(new THREE.BoxGeometry(width, sashThick, sashDepth), sashMat);
  sashBot.position.set(0, -height / 2 + sashThick / 2, 0.012);
  group.add(sashBot);

  const sashL = new THREE.Mesh(
    new THREE.BoxGeometry(sashThick, height - sashThick * 2, sashDepth),
    sashMat
  );
  sashL.position.set(-width / 2 + sashThick / 2, 0, 0.012);
  group.add(sashL);

  const sashR = new THREE.Mesh(
    new THREE.BoxGeometry(sashThick, height - sashThick * 2, sashDepth),
    sashMat
  );
  sashR.position.set(width / 2 - sashThick / 2, 0, 0.012);
  group.add(sashR);

  const innerW = width - sashThick * 2;
  const innerH = height - sashThick * 2;

  if (isVent) {
    const ventPane = new THREE.Mesh(
      new THREE.BoxGeometry(innerW, innerH, 0.016),
      style.isDimmed ? mats.glassDimmed : mats.glassVent
    );
    ventPane.position.set(0, 0, 0.004);
    group.add(ventPane);
    return group;
  }

  // 3. Interior room depth plane (behind the physical glass!)
  const interiorBack = new THREE.Mesh(
    new THREE.PlaneGeometry(innerW, innerH),
    style.interiorBackMat
  );
  interiorBack.position.set(0, 0, 0.002);
  interiorBack.userData.noShadow = true;
  group.add(interiorBack);

  // 4. Inset Physical Fresnel Glass Pane (recessed behind outer +0.072 architrave!)
  const glassPane = new THREE.Mesh(
    new THREE.PlaneGeometry(innerW, innerH),
    style.glassMat
  );
  glassPane.position.set(0, 0, 0.015);
  glassPane.userData.noShadow = true;
  group.add(glassPane);

  // 5. Metallic sliding window center mullion & horizontal meeting rail highlight
  const mullion = new THREE.Mesh(
    new THREE.BoxGeometry(0.024, innerH, 0.028),
    sashMat
  );
  mullion.position.set(0, 0, 0.019);
  group.add(mullion);

  return group;
}

function placeWallWindow(parent, face, xOrZ, yLocal, opts) {
  const win = createRecessedPBRWindow(opts);
  if (face === 'front') {
    win.position.set(xOrZ, yLocal, opts.wallPos);
  } else if (face === 'back') {
    win.position.set(xOrZ, yLocal, opts.wallPos);
    win.rotation.y = Math.PI;
  } else if (face === 'right') {
    win.position.set(opts.wallPos, yLocal, xOrZ);
    win.rotation.y = Math.PI / 2;
  } else if (face === 'left') {
    win.position.set(opts.wallPos, yLocal, xOrZ);
    win.rotation.y = -Math.PI / 2;
  }
  parent.add(win);
}

/**
 * Push instanced metallic grille bar matrices for a horizontal safety grille panel
 * centered at world `(wx, wy, wz)` with Y-rotation `rotY` (0 or Math.PI/2).
 * Collapses ~700 individual grille bar meshes into a single GPU InstancedMesh!
 */
function pushInstancedGrillePanel(targetMatrixList, wx, wy, wz, length, height, rotY = 0) {
  const rails = 5;
  const barThick = 0.014;
  _tmpEuler.set(0, rotY, 0);
  _tmpQuat.setFromEuler(_tmpEuler);

  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);

  // 5 horizontal metallic rails
  for (let i = 0; i < rails; i += 1) {
    const t = (i + 0.55) / (rails + 0.1);
    const localY = -height / 2 + t * height;
    _tmpPos.set(wx, wy + localY, wz);
    _tmpScale.set(length, barThick, barThick);
    const mat = new THREE.Matrix4().compose(_tmpPos, _tmpQuat, _tmpScale);
    targetMatrixList.push(mat);
  }

  // Vertical end & center stiles
  const stiles =
    length > 0.9
      ? [-length / 2 + 0.014, 0, length / 2 - 0.014]
      : [-length / 2 + 0.014, length / 2 - 0.014];
  stiles.forEach((lx) => {
    _tmpPos.set(wx + lx * cosY, wy, wz - lx * sinY);
    _tmpScale.set(0.016, height, 0.016);
    const mat = new THREE.Matrix4().compose(_tmpPos, _tmpQuat, _tmpScale);
    targetMatrixList.push(mat);
  });
}

/**
 * Add a soft Crevice Ambient Occlusion decal strip underneath an overhang or slab crease.
 */
function addUnderSlabAOStrip(parent, cx, yTop, zWall, width, height, facingZSign, aoMat) {
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(width, height), aoMat);
  strip.position.set(cx, yTop - height / 2, zWall + facingZSign * 0.006);
  if (facingZSign < 0) strip.rotation.y = Math.PI;
  strip.userData.noShadow = true;
  parent.add(strip);
}

/**
 * Protruding cantilevered Front Balcony (`বারান্দা`) with stepped drip-edge slab,
 * under-balcony crevice AO, recessed parapet panel, instanced metallic horizontal grilles,
 * and recessed physical sliding glass balcony door with interior curtain depth.
 */
function createCantileveredVeranda({
  cx,
  yFloor,
  width = 1.36,
  depth = 0.46,
  zBase = 2.2,
  style,
  mats,
  grilleQueue,
}) {
  const vGroup = new THREE.Group();
  const parapetH = 0.41;
  const openH = STORY_H - SLAB_THICK - parapetH;

  // Bottom balcony floor slab + underside drip-edge lip
  const floorSlab = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.055, SLAB_THICK, depth + 0.045),
    style.accentSlabMat
  );
  floorSlab.position.set(cx, yFloor + SLAB_THICK / 2, zBase + depth / 2);
  vGroup.add(floorSlab);

  const dripLip = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.075, 0.022, depth + 0.06),
    style.trimMat
  );
  dripLip.position.set(cx, yFloor + 0.008, zBase + depth / 2);
  vGroup.add(dripLip);

  // Under-balcony Crevice Ambient Occlusion strip on main wall below this slab (if upper floor)
  if (yFloor > PLINTH_H + 0.1 && !style.isDimmed) {
    addUnderSlabAOStrip(vGroup, cx, yFloor, zBase, width + 0.08, 0.24, 1, mats.creviceAO);
  }

  // Top ceiling soffit slab
  const ceilSlab = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.055, 0.052, depth + 0.045),
    style.trimMat
  );
  ceilSlab.position.set(cx, yFloor + STORY_H - 0.026, zBase + depth / 2);
  vGroup.add(ceilSlab);

  // Balcony interior soffit shadow strip
  if (!style.isDimmed) {
    addUnderSlabAOStrip(
      vGroup,
      cx,
      yFloor + STORY_H - 0.052,
      zBase,
      width - 0.06,
      0.22,
      1,
      mats.creviceAO
    );
  }

  // Lower solid parapet half-wall (front + sides)
  const frontParapet = new THREE.Mesh(
    new THREE.BoxGeometry(width, parapetH, 0.068),
    style.wallMat
  );
  frontParapet.position.set(cx, yFloor + SLAB_THICK + parapetH / 2, zBase + depth - 0.034);
  vGroup.add(frontParapet);

  // Painted satin accent band across parapet front
  const insetBand = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.16, parapetH * 0.42, 0.018),
    style.accentTrimMat
  );
  insetBand.position.set(cx, yFloor + SLAB_THICK + parapetH * 0.52, zBase + depth + 0.005);
  vGroup.add(insetBand);

  const sideGeo = new THREE.BoxGeometry(0.068, parapetH, depth);
  const leftParapet = new THREE.Mesh(sideGeo, style.wallMat);
  leftParapet.position.set(
    cx - width / 2 + 0.034,
    yFloor + SLAB_THICK + parapetH / 2,
    zBase + depth / 2
  );
  vGroup.add(leftParapet);

  const rightParapet = new THREE.Mesh(sideGeo, style.wallMat);
  rightParapet.position.set(
    cx + width / 2 - 0.034,
    yFloor + SLAB_THICK + parapetH / 2,
    zBase + depth / 2
  );
  vGroup.add(rightParapet);

  // Stepped stone coping ledge with drip edge atop parapet (catches specular rim light!)
  const frontCoping = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.045, 0.034, 0.105),
    style.trimMat
  );
  frontCoping.position.set(cx, yFloor + SLAB_THICK + parapetH + 0.016, zBase + depth - 0.034);
  vGroup.add(frontCoping);

  const sideCopingGeo = new THREE.BoxGeometry(0.098, 0.032, depth + 0.02);
  const leftCoping = new THREE.Mesh(sideCopingGeo, style.trimMat);
  leftCoping.position.set(cx - width / 2 + 0.034, yFloor + SLAB_THICK + parapetH + 0.015, zBase + depth / 2);
  vGroup.add(leftCoping);

  const rightCoping = new THREE.Mesh(sideCopingGeo, style.trimMat);
  rightCoping.position.set(cx + width / 2 - 0.034, yFloor + SLAB_THICK + parapetH + 0.015, zBase + depth / 2);
  vGroup.add(rightCoping);

  // Queue instanced metallic horizontal safety grilles (front + left + right)
  const grilleY = yFloor + SLAB_THICK + parapetH + openH / 2;
  pushInstancedGrillePanel(grilleQueue, cx, grilleY, zBase + depth - 0.03, width - 0.02, openH, 0);
  pushInstancedGrillePanel(
    grilleQueue,
    cx - width / 2 + 0.03,
    grilleY,
    zBase + depth / 2,
    depth - 0.04,
    openH,
    Math.PI / 2
  );
  pushInstancedGrillePanel(
    grilleQueue,
    cx + width / 2 - 0.03,
    grilleY,
    zBase + depth / 2,
    depth - 0.04,
    openH,
    Math.PI / 2
  );

  // Inner balcony sliding glass door with recessed metallic frame + interior curtain depth
  const doorW = width * 0.62;
  const doorH = STORY_H * 0.72;
  const doorY = yFloor + STORY_H * 0.45;
  const frameMat = style.isDimmed ? mats.trimDimmed : mats.windowFrameMetal;

  const doorFrame = new THREE.Mesh(
    new THREE.BoxGeometry(doorW + 0.05, doorH + 0.05, 0.036),
    frameMat
  );
  doorFrame.position.set(cx, doorY, zBase + 0.01);
  vGroup.add(doorFrame);

  const doorBack = new THREE.Mesh(
    new THREE.PlaneGeometry(doorW - 0.02, doorH - 0.02),
    style.interiorBackMat
  );
  doorBack.position.set(cx, doorY, zBase + 0.031);
  doorBack.userData.noShadow = true;
  vGroup.add(doorBack);

  const doorGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(doorW - 0.02, doorH - 0.02),
    style.glassMat
  );
  doorGlass.position.set(cx, doorY, zBase + 0.038);
  doorGlass.userData.noShadow = true;
  vGroup.add(doorGlass);

  const doorMullion = new THREE.Mesh(
    new THREE.BoxGeometry(0.024, doorH, 0.046),
    frameMat
  );
  doorMullion.position.set(cx, doorY, zBase + 0.024);
  vGroup.add(doorMullion);

  return vGroup;
}

/** Recessed Corner Veranda (`কোণার বারান্দা`) with instanced metallic horizontal grilles. */
function createCornerRecessedVeranda({
  xMin,
  xMax,
  zMin,
  zMax,
  yFloor,
  outerXSide,
  style,
  grilleQueue,
}) {
  const group = new THREE.Group();
  const w = xMax - xMin;
  const d = zMax - zMin;
  const cx = (xMin + xMax) / 2;
  const cz = (zMin + zMax) / 2;
  const parapetH = 0.41;
  const openH = STORY_H - SLAB_THICK - parapetH;
  const grilleY = yFloor + SLAB_THICK + parapetH + openH / 2;

  const baseBox = new THREE.Mesh(
    new THREE.BoxGeometry(w, SLAB_THICK + parapetH, d),
    style.wallMat
  );
  baseBox.position.set(cx, yFloor + (SLAB_THICK + parapetH) / 2, cz);
  group.add(baseBox);

  const coping = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.035, 0.03, d + 0.035),
    style.trimMat
  );
  coping.position.set(cx, yFloor + SLAB_THICK + parapetH + 0.014, cz);
  group.add(coping);

  const topCap = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.03, SLAB_THICK, d + 0.03),
    style.accentSlabMat
  );
  topCap.position.set(cx, yFloor + STORY_H - SLAB_THICK / 2, cz);
  group.add(topCap);

  pushInstancedGrillePanel(
    grilleQueue,
    outerXSide === 'right' ? xMax - 0.022 : xMin + 0.022,
    grilleY,
    cz,
    d - 0.04,
    openH,
    Math.PI / 2
  );
  pushInstancedGrillePanel(grilleQueue, cx, grilleY, zMin + 0.022, w - 0.04, openH, 0);

  return group;
}

/**
 * Resolve PBR materials per unit status (`available`, `occupied`, `owner`) + hover/selection.
 */
function pickUnitStyle(status, { isHovered, isSelected, onlyAvailable }, mats) {
  const isAvailable = status === 'available';
  const isOwner = status === 'owner';
  const isDimmed = onlyAvailable && !isAvailable;

  if (isAvailable) {
    const active = isHovered || isSelected;
    return {
      isAvailable: true,
      isDimmed: false,
      wallMat: active ? mats.wallAvailableActive : mats.wallAvailable,
      trimMat: mats.trimCrisp,
      accentSlabMat: active ? mats.slabAvailableActive : mats.slabAvailable,
      accentTrimMat: mats.slabAvailable,
      glassMat: mats.glassVacantPhysical,
      interiorBackMat: mats.curtainLitBack,
    };
  }

  if (isDimmed) {
    return {
      isAvailable: false,
      isDimmed: true,
      wallMat: mats.wallDimmed,
      trimMat: mats.trimDimmed,
      accentSlabMat: mats.trimDimmed,
      accentTrimMat: mats.trimDimmed,
      glassMat: mats.glassDimmed,
      interiorBackMat: mats.trimDimmed,
    };
  }

  if (isSelected || isHovered) {
    return {
      isAvailable: false,
      isDimmed: false,
      wallMat: mats.wallSelected,
      trimMat: mats.trimCrisp,
      accentSlabMat: isSelected ? mats.slabTerracotta : mats.slabHover,
      accentTrimMat: mats.slabTerracotta,
      glassMat: mats.glassOccupiedPhysical,
      interiorBackMat: mats.interiorOccupiedBack,
    };
  }

  if (isOwner) {
    return {
      isAvailable: false,
      isDimmed: false,
      wallMat: mats.wallOwner,
      trimMat: mats.trimCrisp,
      accentSlabMat: mats.slabSandstone,
      accentTrimMat: mats.slabSandstone,
      glassMat: mats.glassOccupiedPhysical,
      interiorBackMat: mats.interiorOccupiedBack,
    };
  }

  return {
    isAvailable: false,
    isDimmed: false,
    wallMat: mats.wallStucco,
    trimMat: mats.trimCrisp,
    accentSlabMat: mats.slabSandstone,
    accentTrimMat: mats.slabSandstone,
    glassMat: mats.glassOccupiedPhysical,
    interiorBackMat: mats.interiorOccupiedBack,
  };
}

/** Build a solid rectangular story volume + overhanging drip-edge cornice slab band. */
function addBlockWithBand(parent, x1, x2, z1, z2, yFloor, style) {
  const w = x2 - x1;
  const d = z2 - z1;
  const cx = (x1 + x2) / 2;
  const cz = (z1 + z2) / 2;
  const bodyH = STORY_H - SLAB_THICK;

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, bodyH, d), style.wallMat);
  body.position.set(cx, yFloor + bodyH / 2, cz);
  parent.add(body);

  // Overhanging floor slab band + subtle underside drip lip for specular rim highlights
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.06, SLAB_THICK, d + 0.06),
    style.accentSlabMat
  );
  slab.position.set(cx, yFloor + STORY_H - SLAB_THICK / 2, cz);
  parent.add(slab);

  const drip = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.075, 0.018, d + 0.075),
    style.trimMat
  );
  drip.position.set(cx, yFloor + STORY_H - SLAB_THICK - 0.006, cz);
  parent.add(drip);
}

/**
 * Construct the complete PBR Moni Lodge 3D architectural diorama.
 */
export function createMoniLodge3DScene({
  floors = [],
  onlyAvailable = false,
  hoveredUnitId = null,
  selectedUnitId = null,
}) {
  const rootGroup = new THREE.Group();
  const interactiveMeshes = [];
  const unitAnchors = [];
  const disposables = [];

  // Two instanced matrix buckets for all metallic balcony security grille bars
  const grilleMatricesRegular = [];
  const grilleMatricesDimmed = [];

  const trackMat = (m) => {
    if (m) disposables.push(m);
    return m;
  };

  const tex = getMoniLodgePBRTextures();
  const stuccoNormalScale = new THREE.Vector2(0.58, 0.58);

  // =========================================================================
  // 1. PHYSICALLY BASED MATERIAL SEPARATION (Matte Plaster / Satin Trim / Metallic / Glass)
  // =========================================================================
  const mats = {
    // (A) MATTE EXTERIOR PLASTER WALLS & PARAPET (roughness 0.88–0.95, metalness 0.0)
    wallStucco: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfbf8f3,
        map: tex?.stuccoAlbedo || null,
        normalMap: tex?.stuccoNormal || null,
        normalScale: stuccoNormalScale,
        roughnessMap: tex?.stuccoRoughness || null,
        roughness: 0.93,
        metalness: 0.0,
      })
    ),
    wallOwner: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf2eadf,
        map: tex?.stuccoAlbedo || null,
        normalMap: tex?.stuccoNormal || null,
        normalScale: stuccoNormalScale,
        roughnessMap: tex?.stuccoRoughness || null,
        roughness: 0.93,
        metalness: 0.0,
      })
    ),
    wallSelected: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfffaf2,
        map: tex?.stuccoAlbedo || null,
        normalMap: tex?.stuccoNormal || null,
        normalScale: stuccoNormalScale,
        emissive: 0xc85a32,
        emissiveIntensity: 0.08,
        roughness: 0.9,
        metalness: 0.0,
      })
    ),
    wallAvailable: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex?.stuccoAlbedo || null,
        normalMap: tex?.stuccoNormal || null,
        normalScale: stuccoNormalScale,
        emissive: 0x2d6a4f,
        emissiveIntensity: 0.05,
        roughness: 0.89,
        metalness: 0.0,
      })
    ),
    wallAvailableActive: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex?.stuccoAlbedo || null,
        normalMap: tex?.stuccoNormal || null,
        normalScale: stuccoNormalScale,
        emissive: 0x2d6a4f,
        emissiveIntensity: 0.11,
        roughness: 0.88,
        metalness: 0.0,
      })
    ),
    wallDimmed: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xded9cf,
        roughness: 0.95,
        metalness: 0.0,
        transparent: true,
        opacity: 0.35,
      })
    ),

    // Crisp architectural stone moldings, sills, coping & drip edges
    trimCrisp: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfdfbf7,
        normalMap: tex?.stuccoNormal || null,
        normalScale: new THREE.Vector2(0.22, 0.22),
        roughness: 0.82,
        metalness: 0.0,
      })
    ),
    slabSandstone: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe3d8c6,
        normalMap: tex?.stuccoNormal || null,
        normalScale: new THREE.Vector2(0.28, 0.28),
        roughness: 0.84,
        metalness: 0.02,
      })
    ),

    // (B) PAINTED SATIN ACCENTS, LEDGES & BANDS (roughness 0.55–0.70, metalness 0.05)
    terracottaSatin: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc85a32,
        roughness: 0.6,
        metalness: 0.05,
      })
    ),
    slabHover: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdc7a52,
        emissive: 0xc85a32,
        emissiveIntensity: 0.12,
        roughness: 0.6,
        metalness: 0.05,
      })
    ),
    slabTerracotta: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc85a32,
        emissive: 0xc85a32,
        emissiveIntensity: 0.16,
        roughness: 0.58,
        metalness: 0.05,
      })
    ),
    slabAvailable: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x2d6a4f,
        emissive: 0x2d6a4f,
        emissiveIntensity: 0.18,
        roughness: 0.58,
        metalness: 0.05,
      })
    ),
    slabAvailableActive: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x358260,
        emissive: 0x40916c,
        emissiveIntensity: 0.3,
        roughness: 0.56,
        metalness: 0.05,
      })
    ),
    trimDimmed: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe4dfd6,
        roughness: 0.92,
        metalness: 0.0,
        transparent: true,
        opacity: 0.35,
      })
    ),

    // (C) MOLDED POLYMER WATER TANK (roughness 0.40–0.50)
    waterTankPolymer: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf7f4ed,
        normalMap: tex?.waterTankNormal || null,
        normalScale: new THREE.Vector2(0.7, 0.7),
        roughness: 0.44,
        metalness: 0.04,
      })
    ),

    // (D) METALLIC GRILLES, WINDOW FRAMES & CORRUGATED GARAGE SHUTTERS (roughness 0.25–0.38, metalness 0.75–0.85)
    grilleMetallic: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf6f5f0,
        roughness: 0.29,
        metalness: 0.78,
        envMapIntensity: 1.25,
      })
    ),
    grilleDimmed: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe2dfd8,
        roughness: 0.5,
        metalness: 0.4,
        transparent: true,
        opacity: 0.26,
      })
    ),
    windowFrameMetal: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x30343a,
        roughness: 0.28,
        metalness: 0.82,
        envMapIntensity: 1.35,
      })
    ),
    corrugatedShutterMetal: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x24272b,
        normalMap: tex?.shutterNormal || null,
        normalScale: new THREE.Vector2(1.25, 1.25),
        roughness: 0.32,
        metalness: 0.82,
        envMapIntensity: 1.3,
      })
    ),

    // Beveled Horizontal-Slat Brown Main Entrance Gate
    entranceGateWood: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex?.gateAlbedo || null,
        normalMap: tex?.gateNormal || null,
        normalScale: new THREE.Vector2(1.0, 1.0),
        roughness: 0.54,
        metalness: 0.08,
      })
    ),

    // (E) FAST ARCHITECTURAL WINDOW GLASS (Standard PBR instead of dual-lobe Clearcoat for cool Mac GPU!)
    glassOccupiedPhysical: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x162c42,
        transparent: true,
        opacity: 0.82,
        roughness: 0.09,
        metalness: 0.24,
        envMapIntensity: 1.45,
      })
    ),
    glassVacantPhysical: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd8ecff,
        transparent: true,
        opacity: 0.36,
        roughness: 0.08,
        metalness: 0.18,
        envMapIntensity: 1.5,
      })
    ),
    curtainLitBack: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfff5e4,
        map: tex?.warmCurtainTex || null,
        emissive: 0xffb347,
        emissiveMap: tex?.warmCurtainTex || null,
        emissiveIntensity: 0.82,
        roughness: 0.92,
        metalness: 0.0,
      })
    ),
    interiorOccupiedBack: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex?.occupiedInteriorTex || null,
        roughness: 0.95,
        metalness: 0.0,
      })
    ),
    glassVent: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e242a,
        roughness: 0.3,
        metalness: 0.4,
      })
    ),
    glassDimmed: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x8b98a6,
        roughness: 0.45,
        transparent: true,
        opacity: 0.28,
      })
    ),

    // (F) STAIRWELL CORE, FOUNDATION & DIORAMA PLINTH MATERIALS
    stairCore: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf4eee4,
        map: tex?.stuccoAlbedo || null,
        normalMap: tex?.stuccoNormal || null,
        normalScale: new THREE.Vector2(0.45, 0.45),
        roughness: 0.92,
        metalness: 0.0,
      })
    ),
    stonePlinth: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc9bfb0,
        normalMap: tex?.concretePaverNormal || null,
        normalScale: new THREE.Vector2(0.5, 0.5),
        roughness: 0.9,
        metalness: 0.0,
      })
    ),
    dioramaWalnutBase: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3a3530,
        roughness: 0.55,
        metalness: 0.16,
      })
    ),
    concretePaver: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex?.concretePaverAlbedo || null,
        normalMap: tex?.concretePaverNormal || null,
        normalScale: new THREE.Vector2(0.65, 0.65),
        roughness: 0.88,
        metalness: 0.0,
      })
    ),
    concreteCurb: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdad1c2,
        normalMap: tex?.stuccoNormal || null,
        normalScale: new THREE.Vector2(0.35, 0.35),
        roughness: 0.85,
        metalness: 0.0,
      })
    ),
    roadAsphalt: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex?.roadAsphaltAlbedo || null,
        normalMap: tex?.stuccoNormal || null,
        normalScale: new THREE.Vector2(0.4, 0.4),
        roughness: 0.92,
        metalness: 0.0,
      })
    ),
    grassTurf: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex?.grassAlbedo || null,
        normalMap: tex?.grassNormal || null,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughness: 0.94,
        metalness: 0.0,
      })
    ),
    treeFoliageA: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x568259,
        normalMap: tex?.grassNormal || null,
        normalScale: new THREE.Vector2(0.4, 0.4),
        roughness: 0.88,
        metalness: 0.0,
      })
    ),
    treeFoliageB: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x6f9a6e,
        roughness: 0.86,
        metalness: 0.0,
      })
    ),
    treeTrunk: trackMat(
      new THREE.MeshStandardMaterial({ color: 0x694e3a, roughness: 0.92, metalness: 0.0 })
    ),

    // Crevice AO & Footprint Contact Shadow Decals
    creviceAO: trackMat(
      new THREE.MeshBasicMaterial({
        map: tex?.creviceAOTex || null,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    ),
    footprintShadow: trackMat(
      new THREE.MeshBasicMaterial({
        map: tex?.footprintShadowTex || null,
        transparent: true,
        depthWrite: false,
      })
    ),
  };

  // =========================================================================
  // 2. GROUNDED ARCHITECTURAL DIORAMA BASE (Pavers, Raised Curbs, Turf & Contact AO)
  // =========================================================================
  const siteGroup = new THREE.Group();

  // Architectural display plinth lower dark bevel pedestal + upper concrete deck
  const lowerPedestal = new THREE.Mesh(
    new THREE.BoxGeometry(13.36, 0.16, 10.36),
    mats.dioramaWalnutBase
  );
  lowerPedestal.position.set(0.15, -0.19, 0.4);
  siteGroup.add(lowerPedestal);

  const concreteDeck = new THREE.Mesh(
    new THREE.BoxGeometry(13.1, 0.11, 10.1),
    mats.concretePaver
  );
  concreteDeck.position.set(0.15, -0.055, 0.4);
  concreteDeck.receiveShadow = true;
  siteGroup.add(concreteDeck);

  // Front Roadway (sunken slightly below raised sidewalk curb!)
  const frontRoad = new THREE.Mesh(
    new THREE.BoxGeometry(12.96, 0.02, 1.82),
    mats.roadAsphalt
  );
  frontRoad.position.set(0.15, 0.01, 4.35);
  frontRoad.receiveShadow = true;
  siteGroup.add(frontRoad);

  // Crisp Painted Road Lane Dashes
  for (let rx = -5.2; rx <= 5.4; rx += 1.35) {
    const dash = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.024, 0.065),
      mats.trimCrisp
    );
    dash.position.set(rx, 0.013, 4.35);
    siteGroup.add(dash);
  }

  // Raised Pedestrian Sidewalk & Concrete Curb Edge along the Front Street
  const sidewalkDeck = new THREE.Mesh(
    new THREE.BoxGeometry(12.96, 0.05, 0.58),
    mats.concretePaver
  );
  sidewalkDeck.position.set(0.15, 0.025, 3.16);
  sidewalkDeck.receiveShadow = true;
  siteGroup.add(sidewalkDeck);

  const streetCurb = new THREE.Mesh(
    new THREE.BoxGeometry(13.0, 0.062, 0.09),
    mats.concreteCurb
  );
  streetCurb.position.set(0.15, 0.031, 3.44);
  streetCurb.castShadow = true;
  streetCurb.receiveShadow = true;
  siteGroup.add(streetCurb);

  // Paved Entrance Forecourt & Two-Bay Garage Concrete Driveway Apron
  const entranceForecourt = new THREE.Mesh(
    new THREE.BoxGeometry(1.86, 0.046, 0.9),
    mats.concretePaver
  );
  entranceForecourt.position.set(0.01, 0.023, 2.52);
  entranceForecourt.receiveShadow = true;
  siteGroup.add(entranceForecourt);

  const garageApron = new THREE.Mesh(
    new THREE.BoxGeometry(3.26, 0.044, 0.88),
    mats.concretePaver
  );
  garageApron.position.set(-2.36, 0.022, 2.52);
  garageApron.receiveShadow = true;
  siteGroup.add(garageApron);

  // North Side Access Lane + Raised Curb + Noise-Textured Open Green Plot
  const northLane = new THREE.Mesh(
    new THREE.BoxGeometry(1.12, 0.022, 7.6),
    mats.roadAsphalt
  );
  northLane.position.set(4.84, 0.011, -0.35);
  northLane.receiveShadow = true;
  siteGroup.add(northLane);

  const northCurb = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.055, 7.6),
    mats.concreteCurb
  );
  northCurb.position.set(5.42, 0.028, -0.35);
  northCurb.castShadow = true;
  siteGroup.add(northCurb);

  const northTurf = new THREE.Mesh(
    new THREE.BoxGeometry(1.06, 0.042, 7.6),
    mats.grassTurf
  );
  northTurf.position.set(6.0, 0.021, -0.35);
  northTurf.receiveShadow = true;
  siteGroup.add(northTurf);

  // South & West Noise-Textured Turf Strips with Raised Garden Kerbs
  const southTurf = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.042, 7.6),
    mats.grassTurf
  );
  southTurf.position.set(-5.2, 0.021, -0.35);
  southTurf.receiveShadow = true;
  siteGroup.add(southTurf);

  const westTurf = new THREE.Mesh(
    new THREE.BoxGeometry(10.6, 0.042, 1.85),
    mats.grassTurf
  );
  westTurf.position.set(0.05, 0.021, -3.55);
  westTurf.receiveShadow = true;
  siteGroup.add(westTurf);

  // Front-Right Landscaped Planter Strip beside Unit A2
  const frontPlanter = new THREE.Mesh(
    new THREE.BoxGeometry(3.08, 0.068, 0.44),
    mats.grassTurf
  );
  frontPlanter.position.set(2.42, 0.034, 2.66);
  frontPlanter.receiveShadow = true;
  siteGroup.add(frontPlanter);

  const planterKerb = new THREE.Mesh(
    new THREE.BoxGeometry(3.16, 0.075, 0.06),
    mats.concreteCurb
  );
  planterKerb.position.set(2.42, 0.038, 2.89);
  siteGroup.add(planterKerb);

  // Tightly Fitted Foundation Footprint Contact Shadow (grounds the entire building!)
  const footprintAO = new THREE.Mesh(
    new THREE.PlaneGeometry(10.8, 7.4),
    mats.footprintShadow
  );
  footprintAO.rotation.x = -Math.PI / 2;
  footprintAO.position.set(0, 0.049, 0.22);
  footprintAO.userData.noShadow = true;
  siteGroup.add(footprintAO);

  // Stepped Building Foundation Plinth with crisp upper water-table drip molding
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(8.18, PLINTH_H, 4.58),
    mats.stonePlinth
  );
  plinth.position.set(0, PLINTH_H / 2, 0);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  siteGroup.add(plinth);

  const plinthCap = new THREE.Mesh(
    new THREE.BoxGeometry(8.24, 0.038, 4.64),
    mats.trimCrisp
  );
  plinthCap.position.set(0, PLINTH_H - 0.01, 0);
  plinthCap.receiveShadow = true;
  siteGroup.add(plinthCap);

  // Stylized Architectural Diorama Trees at Outer Corners
  const addCourtyardTree = (tx, tz, scale = 1) => {
    const tGroup = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048 * scale, 0.072 * scale, 0.6 * scale, 8),
      mats.treeTrunk
    );
    trunk.position.y = 0.3 * scale;
    trunk.castShadow = true;
    tGroup.add(trunk);

    const c1 = new THREE.Mesh(
      new THREE.SphereGeometry(0.38 * scale, 14, 12),
      mats.treeFoliageA
    );
    c1.position.y = 0.8 * scale;
    c1.scale.set(1, 1.12, 1);
    c1.castShadow = true;
    c1.receiveShadow = true;
    tGroup.add(c1);

    const c2 = new THREE.Mesh(
      new THREE.SphereGeometry(0.25 * scale, 12, 10),
      mats.treeFoliageB
    );
    c2.position.set(0.18 * scale, 0.98 * scale, 0.12 * scale);
    c2.castShadow = true;
    tGroup.add(c2);

    tGroup.position.set(tx, 0.03, tz);
    siteGroup.add(tGroup);
  };

  addCourtyardTree(-5.45, -2.95, 1.05);
  addCourtyardTree(-5.45, 2.25, 0.88);
  addCourtyardTree(6.05, -2.85, 1.0);
  addCourtyardTree(6.08, 2.25, 0.84);
  addCourtyardTree(-2.35, -3.65, 0.92);
  addCourtyardTree(2.55, -3.65, 0.95);

  rootGroup.add(siteGroup);

  // =========================================================================
  // 3. DYNAMIC FLOOR-BY-FLOOR & UNIT-BY-UNIT PBR ARCHITECTURE
  // =========================================================================
  const orderedBottomUp = stackFloors(floors).slice().reverse();
  const floorCount = orderedBottomUp.length;

  const neutralCoreStyle = {
    isDimmed: false,
    wallMat: mats.stairCore,
    trimMat: mats.trimCrisp,
    accentSlabMat: mats.slabSandstone,
    glassMat: mats.glassOccupiedPhysical,
    interiorBackMat: mats.interiorOccupiedBack,
  };

  orderedBottomUp.forEach((floor, storyIdx) => {
    const yFloor = PLINTH_H + storyIdx * STORY_H;
    const yMid = yFloor + (STORY_H - SLAB_THICK) * 0.54;
    const yVent = yFloor + (STORY_H - SLAB_THICK) * 0.68;

    const isGroundFloor = floor.id === 'A' || floor.floorNumber === 1;
    const isTwoUnitFloor = floor.units.length === 2 && !isGroundFloor;

    // Central Stairwell & Entrance Lobby Core
    const stairGroup = new THREE.Group();
    addBlockWithBand(stairGroup, -0.68, 0.70, -0.40, 2.08, yFloor, neutralCoreStyle);

    if (isGroundFloor) {
      // Open Ground-Floor Entrance Portico (`প্রধান প্রবেশপথ`)
      const step1 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.11, 0.44), mats.stonePlinth);
      step1.position.set(0.01, 0.055, 2.4);
      step1.receiveShadow = true;
      stairGroup.add(step1);

      const step2 = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.21, 0.3), mats.trimCrisp);
      step2.position.set(0.01, 0.105, 2.23);
      step2.receiveShadow = true;
      stairGroup.add(step2);

      // Portico Columns
      [-0.58, 0.6].forEach((px) => {
        const col = new THREE.Mesh(
          new THREE.BoxGeometry(0.115, STORY_H - 0.08, 0.115),
          mats.trimCrisp
        );
        col.position.set(px, yFloor + (STORY_H - 0.08) / 2, 2.48);
        col.castShadow = true;
        stairGroup.add(col);
      });

      // Entrance Canopy with Drip Edge + Satin Terracotta Fascia + Under-Canopy Crevice AO
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(1.54, 0.075, 0.58),
        mats.trimCrisp
      );
      canopy.position.set(0.01, yFloor + STORY_H - 0.05, 2.34);
      canopy.castShadow = true;
      stairGroup.add(canopy);

      const canopyAccent = new THREE.Mesh(
        new THREE.BoxGeometry(1.58, 0.036, 0.61),
        mats.terracottaSatin
      );
      canopyAccent.position.set(0.01, yFloor + STORY_H - 0.005, 2.34);
      canopyAccent.castShadow = true;
      stairGroup.add(canopyAccent);

      addUnderSlabAOStrip(
        stairGroup,
        0.01,
        yFloor + STORY_H - 0.085,
        2.08,
        1.36,
        0.24,
        1,
        mats.creviceAO
      );

      // Recessed Door Architrave + Beveled Horizontal-Slat Brown Main Entrance Gate!
      const doorArch = new THREE.Mesh(
        new THREE.BoxGeometry(1.0, 0.96, 0.07),
        mats.trimCrisp
      );
      doorArch.position.set(0.01, yFloor + 0.48, 2.09);
      stairGroup.add(doorArch);

      const mainDoor = new THREE.Mesh(
        new THREE.BoxGeometry(0.88, 0.89, 0.065),
        mats.entranceGateWood
      );
      mainDoor.position.set(0.01, yFloor + 0.45, 2.1);
      mainDoor.castShadow = true;
      mainDoor.receiveShadow = true;
      stairGroup.add(mainDoor);

      // Metallic brushed handles & kickplate on main entrance gate
      [-0.045, 0.065].forEach((hx) => {
        const handle = new THREE.Mesh(
          new THREE.BoxGeometry(0.02, 0.16, 0.085),
          mats.grilleMetallic
        );
        handle.position.set(hx, yFloor + 0.46, 2.11);
        stairGroup.add(handle);
      });
    } else {
      placeWallWindow(stairGroup, 'front', 0.01, yMid, {
        wallPos: 2.09,
        width: 0.58,
        height: 0.64,
        mats,
        style: neutralCoreStyle,
      });
    }
    rootGroup.add(stairGroup);

    // -----------------------------------------------------------------------
    // CASE A: GROUND FLOOR (`Floor A`: Corrugated 2-Bay Garage + Unit A1 + Unit A2)
    // -----------------------------------------------------------------------
    if (isGroundFloor) {
      // 1. Left Wing: 2-Bay Garage with Corrugated Metallic Black Rolling Shutters!
      const garageGroup = new THREE.Group();
      const garageStyle = {
        isDimmed: false,
        wallMat: mats.wallOwner,
        trimMat: mats.trimCrisp,
        accentSlabMat: mats.slabSandstone,
        glassMat: mats.glassVent,
        interiorBackMat: mats.interiorOccupiedBack,
      };
      addBlockWithBand(garageGroup, -4.0, -0.68, -2.2, 2.2, yFloor, garageStyle);

      [-3.12, -1.56].forEach((gx) => {
        // Raised plaster portal architrave + top lintel hood casting micro-shadow onto shutter
        const portalTop = new THREE.Mesh(
          new THREE.BoxGeometry(1.32, 0.085, 0.1),
          mats.trimCrisp
        );
        portalTop.position.set(gx, yFloor + 0.86, 2.22);
        portalTop.castShadow = true;
        garageGroup.add(portalTop);

        [-0.62, 0.62].forEach((jambX) => {
          const jamb = new THREE.Mesh(
            new THREE.BoxGeometry(0.075, 0.84, 0.085),
            mats.trimCrisp
          );
          jamb.position.set(gx + jambX, yFloor + 0.42, 2.215);
          jamb.castShadow = true;
          garageGroup.add(jamb);
        });

        // Corrugated/ribbed metallic black rolling garage shutter (normal-mapped!)
        const shutter = new THREE.Mesh(
          new THREE.BoxGeometry(1.17, 0.81, 0.045),
          mats.corrugatedShutterMetal
        );
        shutter.position.set(gx, yFloor + 0.41, 2.195);
        shutter.castShadow = true;
        shutter.receiveShadow = true;
        garageGroup.add(shutter);

        // Brushed metallic bottom lock rail
        const bottomBar = new THREE.Mesh(
          new THREE.BoxGeometry(1.17, 0.032, 0.06),
          mats.grilleMetallic
        );
        bottomBar.position.set(gx, yFloor + 0.03, 2.205);
        garageGroup.add(bottomBar);
      });

      [-1.35, -0.1, 1.15].forEach((gz) => {
        placeWallWindow(garageGroup, 'left', gz, yVent, {
          wallPos: -4.01,
          width: 0.74,
          height: 0.25,
          isVent: true,
          mats,
          style: garageStyle,
        });
      });
      rootGroup.add(garageGroup);

      // 2. Unit A1 (Back-Center + Back-Right 1-Bed Unit)
      const unitA1 = floor.units[0] || { id: 'A1', status: 'occupied' };
      const a1Style = pickUnitStyle(
        unitA1.status,
        {
          isHovered: hoveredUnitId === unitA1.id,
          isSelected: selectedUnitId === unitA1.id,
          onlyAvailable,
        },
        mats
      );
      const a1Grilles = a1Style.isDimmed ? grilleMatricesDimmed : grilleMatricesRegular;
      const a1Group = new THREE.Group();
      addBlockWithBand(a1Group, -0.68, 3.46, -2.2, -0.76, yFloor, a1Style);
      addBlockWithBand(a1Group, -0.68, 0.70, -0.76, -0.40, yFloor, a1Style);
      addBlockWithBand(a1Group, 3.46, 4.0, -1.56, -0.76, yFloor, a1Style);
      a1Group.add(
        createCornerRecessedVeranda({
          xMin: 3.46,
          xMax: 4.0,
          zMin: -2.2,
          zMax: -1.56,
          yFloor,
          outerXSide: 'right',
          style: a1Style,
          grilleQueue: a1Grilles,
        })
      );
      placeWallWindow(a1Group, 'back', 0.2, yMid, {
        wallPos: -2.21,
        width: 0.92,
        height: 0.5,
        mats,
        style: a1Style,
      });
      placeWallWindow(a1Group, 'back', 2.38, yMid, {
        wallPos: -2.21,
        width: 0.92,
        height: 0.5,
        mats,
        style: a1Style,
      });
      placeWallWindow(a1Group, 'right', -1.14, yVent, {
        wallPos: 4.01,
        width: 0.34,
        height: 0.24,
        isVent: true,
        mats,
        style: a1Style,
      });

      tagUnitSubtree(a1Group, { unitId: unitA1.id, floorNumber: floor.floorNumber }, mats);
      interactiveMeshes.push(a1Group);
      unitAnchors.push({
        unit: unitA1,
        floor,
        position: new THREE.Vector3(2.4, yFloor + 0.62, -2.28),
        viewDir: new THREE.Vector3(0.72, 0.38, -0.82).normalize(),
      });
      rootGroup.add(a1Group);

      // 3. Unit A2 (Front-Right 2-Bed Unit)
      const unitA2 = floor.units[1] || { id: 'A2', status: 'occupied' };
      const a2Style = pickUnitStyle(
        unitA2.status,
        {
          isHovered: hoveredUnitId === unitA2.id,
          isSelected: selectedUnitId === unitA2.id,
          onlyAvailable,
        },
        mats
      );
      const a2Grilles = a2Style.isDimmed ? grilleMatricesDimmed : grilleMatricesRegular;
      const a2Group = new THREE.Group();
      addBlockWithBand(a2Group, 0.70, 4.0, -0.76, 2.2, yFloor, a2Style);
      a2Group.add(
        createCantileveredVeranda({
          cx: 1.52,
          yFloor,
          width: 1.36,
          depth: 0.45,
          zBase: 2.2,
          style: a2Style,
          mats,
          grilleQueue: a2Grilles,
        })
      );
      addBlockWithBand(a2Group, 2.98, 3.84, 2.2, 2.62, yFloor, a2Style);
      placeWallWindow(a2Group, 'front', 3.41, yVent, {
        wallPos: 2.63,
        width: 0.38,
        height: 0.25,
        isVent: true,
        mats,
        style: a2Style,
      });
      placeWallWindow(a2Group, 'right', 1.35, yMid, {
        wallPos: 4.01,
        width: 0.98,
        height: 0.52,
        mats,
        style: a2Style,
      });
      placeWallWindow(a2Group, 'right', -0.25, yMid, {
        wallPos: 4.01,
        width: 0.84,
        height: 0.48,
        mats,
        style: a2Style,
      });

      tagUnitSubtree(a2Group, { unitId: unitA2.id, floorNumber: floor.floorNumber }, mats);
      interactiveMeshes.push(a2Group);
      unitAnchors.push({
        unit: unitA2,
        floor,
        position: new THREE.Vector3(3.65, yFloor + 0.65, 2.45),
        viewDir: new THREE.Vector3(0.78, 0.36, 0.82).normalize(),
      });
      rootGroup.add(a2Group);
      return;
    }

    // -----------------------------------------------------------------------
    // CASE B: UPPER FLOORS (`Floor B` 2nd, `Floor C` 3rd, `Floor D` 4th, `Floor E` 5th, 6th+)
    // -----------------------------------------------------------------------
    const leftUnit = floor.units[0];
    const midUnit = isTwoUnitFloor ? null : floor.units[1];
    const rightUnit = isTwoUnitFloor ? floor.units[1] : floor.units[2];

    // 1. LEFT / SOUTH WING (`B1`, `C1`, `D1`, `E1`)
    if (leftUnit) {
      const lStyle = pickUnitStyle(
        leftUnit.status,
        {
          isHovered: hoveredUnitId === leftUnit.id,
          isSelected: selectedUnitId === leftUnit.id,
          onlyAvailable,
        },
        mats
      );
      const lGrilles = lStyle.isDimmed ? grilleMatricesDimmed : grilleMatricesRegular;
      const lGroup = new THREE.Group();

      addBlockWithBand(lGroup, -4.0, -0.68, -0.76, 2.2, yFloor, lStyle);
      addBlockWithBand(lGroup, -3.42, -2.14, -2.2, -0.76, yFloor, lStyle);
      addBlockWithBand(lGroup, -4.0, -3.42, -1.54, -0.76, yFloor, lStyle);

      if (isTwoUnitFloor) {
        addBlockWithBand(lGroup, -2.14, 1.60, -2.2, -0.76, yFloor, lStyle);
        addBlockWithBand(lGroup, 1.60, 2.35, -1.78, -0.76, yFloor, lStyle);
        addBlockWithBand(lGroup, -0.68, 0.70, -0.76, -0.40, yFloor, lStyle);
        lGroup.add(
          createCornerRecessedVeranda({
            xMin: 1.60,
            xMax: 2.35,
            zMin: -2.2,
            zMax: -1.78,
            yFloor,
            outerXSide: 'right',
            style: lStyle,
            grilleQueue: lGrilles,
          })
        );
        placeWallWindow(lGroup, 'back', -1.15, yMid, {
          wallPos: -2.21,
          width: 0.94,
          height: 0.52,
          mats,
          style: lStyle,
        });
        placeWallWindow(lGroup, 'back', 0.65, yMid, {
          wallPos: -2.21,
          width: 0.94,
          height: 0.52,
          mats,
          style: lStyle,
        });
      }

      lGroup.add(
        createCornerRecessedVeranda({
          xMin: -4.0,
          xMax: -3.42,
          zMin: -2.2,
          zMax: -1.54,
          yFloor,
          outerXSide: 'left',
          style: lStyle,
          grilleQueue: lGrilles,
        })
      );

      [-3.17, -1.51].forEach((vx) => {
        lGroup.add(
          createCantileveredVeranda({
            cx: vx,
            yFloor,
            width: 1.36,
            depth: 0.45,
            zBase: 2.2,
            style: lStyle,
            mats,
            grilleQueue: lGrilles,
          })
        );
      });

      placeWallWindow(lGroup, 'left', -1.14, yVent, {
        wallPos: -4.01,
        width: 0.34,
        height: 0.23,
        isVent: true,
        mats,
        style: lStyle,
      });
      placeWallWindow(lGroup, 'left', -0.52, yMid, {
        wallPos: -4.01,
        width: 0.88,
        height: 0.52,
        mats,
        style: lStyle,
      });
      placeWallWindow(lGroup, 'left', 0.22, yVent, {
        wallPos: -4.01,
        width: 0.34,
        height: 0.23,
        isVent: true,
        mats,
        style: lStyle,
      });
      placeWallWindow(lGroup, 'left', 1.24, yMid, {
        wallPos: -4.01,
        width: 1.06,
        height: 0.55,
        mats,
        style: lStyle,
      });
      placeWallWindow(lGroup, 'back', -2.78, yMid, {
        wallPos: -2.21,
        width: 0.84,
        height: 0.5,
        mats,
        style: lStyle,
      });

      tagUnitSubtree(lGroup, { unitId: leftUnit.id, floorNumber: floor.floorNumber }, mats);
      interactiveMeshes.push(lGroup);
      unitAnchors.push({
        unit: leftUnit,
        floor,
        position: new THREE.Vector3(-3.35, yFloor + 0.65, 2.68),
        viewDir: new THREE.Vector3(-0.75, 0.35, 0.86).normalize(),
      });
      rootGroup.add(lGroup);
    }

    // 2. MIDDLE BACK WING (`D2`, `E2`)
    if (midUnit) {
      const mStyle = pickUnitStyle(
        midUnit.status,
        {
          isHovered: hoveredUnitId === midUnit.id,
          isSelected: selectedUnitId === midUnit.id,
          onlyAvailable,
        },
        mats
      );
      const mGrilles = mStyle.isDimmed ? grilleMatricesDimmed : grilleMatricesRegular;
      const mGroup = new THREE.Group();

      addBlockWithBand(mGroup, -1.60, 1.60, -2.2, -0.76, yFloor, mStyle);
      addBlockWithBand(mGroup, -2.14, -1.60, -1.76, -0.76, yFloor, mStyle);
      addBlockWithBand(mGroup, 1.60, 2.35, -1.78, -0.76, yFloor, mStyle);
      addBlockWithBand(mGroup, -0.68, 0.70, -0.76, -0.40, yFloor, mStyle);

      mGroup.add(
        createCornerRecessedVeranda({
          xMin: -2.14,
          xMax: -1.60,
          zMin: -2.2,
          zMax: -1.76,
          yFloor,
          outerXSide: 'left',
          style: mStyle,
          grilleQueue: mGrilles,
        })
      );
      mGroup.add(
        createCornerRecessedVeranda({
          xMin: 1.60,
          xMax: 2.35,
          zMin: -2.2,
          zMax: -1.78,
          yFloor,
          outerXSide: 'right',
          style: mStyle,
          grilleQueue: mGrilles,
        })
      );

      placeWallWindow(mGroup, 'back', -0.95, yMid, {
        wallPos: -2.21,
        width: 0.9,
        height: 0.5,
        mats,
        style: mStyle,
      });
      placeWallWindow(mGroup, 'back', 0.02, yVent, {
        wallPos: -2.21,
        width: 0.42,
        height: 0.25,
        isVent: true,
        mats,
        style: mStyle,
      });
      placeWallWindow(mGroup, 'back', 0.95, yMid, {
        wallPos: -2.21,
        width: 0.9,
        height: 0.5,
        mats,
        style: mStyle,
      });

      tagUnitSubtree(mGroup, { unitId: midUnit.id, floorNumber: floor.floorNumber }, mats);
      interactiveMeshes.push(mGroup);
      unitAnchors.push({
        unit: midUnit,
        floor,
        position: new THREE.Vector3(0.1, yFloor + 0.65, -2.32),
        viewDir: new THREE.Vector3(0.34, 0.38, -0.92).normalize(),
      });
      rootGroup.add(mGroup);
    }

    // 3. RIGHT / NORTH WING (`B2`, `C2`, `D3`, `E3` — Vacant Unit E3 on 5th Floor!)
    if (rightUnit) {
      const rStyle = pickUnitStyle(
        rightUnit.status,
        {
          isHovered: hoveredUnitId === rightUnit.id,
          isSelected: selectedUnitId === rightUnit.id,
          onlyAvailable,
        },
        mats
      );
      const rGrilles = rStyle.isDimmed ? grilleMatricesDimmed : grilleMatricesRegular;
      const rGroup = new THREE.Group();

      addBlockWithBand(rGroup, 0.70, 4.0, -0.76, 2.2, yFloor, rStyle);
      addBlockWithBand(rGroup, 2.35, 3.48, -2.2, -0.76, yFloor, rStyle);
      addBlockWithBand(rGroup, 3.48, 4.0, -1.58, -0.76, yFloor, rStyle);

      rGroup.add(
        createCornerRecessedVeranda({
          xMin: 3.48,
          xMax: 4.0,
          zMin: -2.2,
          zMax: -1.58,
          yFloor,
          outerXSide: 'right',
          style: rStyle,
          grilleQueue: rGrilles,
        })
      );

      [1.52, 3.16].forEach((vx) => {
        rGroup.add(
          createCantileveredVeranda({
            cx: vx,
            yFloor,
            width: 1.36,
            depth: 0.45,
            zBase: 2.2,
            style: rStyle,
            mats,
            grilleQueue: rGrilles,
          })
        );
      });

      placeWallWindow(rGroup, 'right', 1.34, yMid, {
        wallPos: 4.01,
        width: 1.04,
        height: 0.56,
        mats,
        style: rStyle,
      });
      placeWallWindow(rGroup, 'right', 0.54, yVent, {
        wallPos: 4.01,
        width: 0.34,
        height: 0.23,
        isVent: true,
        mats,
        style: rStyle,
      });
      placeWallWindow(rGroup, 'right', -0.32, yMid, {
        wallPos: 4.01,
        width: 0.9,
        height: 0.52,
        mats,
        style: rStyle,
      });
      placeWallWindow(rGroup, 'right', -1.14, yVent, {
        wallPos: 4.01,
        width: 0.34,
        height: 0.23,
        isVent: true,
        mats,
        style: rStyle,
      });
      placeWallWindow(rGroup, 'back', 2.91, yMid, {
        wallPos: -2.21,
        width: 0.82,
        height: 0.5,
        mats,
        style: rStyle,
      });

      tagUnitSubtree(rGroup, { unitId: rightUnit.id, floorNumber: floor.floorNumber }, mats);
      interactiveMeshes.push(rGroup);
      unitAnchors.push({
        unit: rightUnit,
        floor,
        position: new THREE.Vector3(3.85, yFloor + 0.68, 2.38),
        viewDir: new THREE.Vector3(0.78, 0.36, 0.82).normalize(),
      });
      rootGroup.add(rGroup);
    }
  });

  // =========================================================================
  // 4. EMIT INSTANCED METALLIC BALCONY SECURITY GRILLES (1–2 Draw Calls Total!)
  // =========================================================================
  const unitBarGeo = new THREE.BoxGeometry(1, 1, 1);

  if (grilleMatricesRegular.length > 0) {
    const instRegular = new THREE.InstancedMesh(
      unitBarGeo,
      mats.grilleMetallic,
      grilleMatricesRegular.length
    );
    grilleMatricesRegular.forEach((m, idx) => instRegular.setMatrixAt(idx, m));
    instRegular.instanceMatrix.needsUpdate = true;
    instRegular.castShadow = true;
    instRegular.receiveShadow = true;
    rootGroup.add(instRegular);
  }

  if (grilleMatricesDimmed.length > 0) {
    const instDimmed = new THREE.InstancedMesh(
      unitBarGeo,
      mats.grilleDimmed,
      grilleMatricesDimmed.length
    );
    grilleMatricesDimmed.forEach((m, idx) => instDimmed.setMatrixAt(idx, m));
    instDimmed.instanceMatrix.needsUpdate = true;
    rootGroup.add(instDimmed);
  }

  // Structural Corner Column Pilasters & Mid-Facade Reliefs (catch raking rim highlights!)
  const totalWallH = floorCount * STORY_H;
  const cornerColGeo = new THREE.BoxGeometry(0.11, totalWallH, 0.11);
  [
    [-3.98, 2.18],
    [3.98, 2.18],
    [-3.98, -2.18],
    [3.98, -2.18],
    [-0.69, 2.12],
    [0.71, 2.12],
  ].forEach(([cx, cz]) => {
    const col = new THREE.Mesh(cornerColGeo, mats.trimCrisp);
    col.position.set(cx, PLINTH_H + totalWallH / 2, cz);
    col.castShadow = true;
    col.receiveShadow = true;
    rootGroup.add(col);
  });

  const pilasterGeo = new THREE.BoxGeometry(0.085, totalWallH, 0.19);
  const northPilaster = new THREE.Mesh(pilasterGeo, mats.trimCrisp);
  northPilaster.position.set(4.02, PLINTH_H + totalWallH / 2, 0.14);
  northPilaster.castShadow = true;
  rootGroup.add(northPilaster);

  const southPilaster = new THREE.Mesh(pilasterGeo, mats.trimCrisp);
  southPilaster.position.set(-4.02, PLINTH_H + totalWallH / 2, -0.14);
  southPilaster.castShadow = true;
  rootGroup.add(southPilaster);

  // =========================================================================
  // 5. FINISHED ROOFTOP PARAPET (Drip-Edge Coping), STAIR-HOUSE & POLYMER TANK
  // =========================================================================
  const yRoof = PLINTH_H + floorCount * STORY_H;
  const roofGroup = new THREE.Group();

  const roofDeck = new THREE.Mesh(
    new THREE.BoxGeometry(8.08, 0.08, 4.48),
    mats.stonePlinth
  );
  roofDeck.position.set(0, yRoof + 0.04, 0);
  roofDeck.receiveShadow = true;
  roofGroup.add(roofDeck);

  const paraH = 0.44;
  const paraThick = 0.115;

  const addParapetSegment = (w, d, px, pz) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, paraH, d), mats.wallStucco);
    wall.position.set(px, yRoof + paraH / 2, pz);
    wall.castShadow = true;
    wall.receiveShadow = true;
    roofGroup.add(wall);

    // Overhanging parapet coping + underside drip-edge lip
    const coping = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.055, 0.046, d + 0.055),
      mats.trimCrisp
    );
    coping.position.set(px, yRoof + paraH + 0.022, pz);
    coping.castShadow = true;
    roofGroup.add(coping);

    const drip = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.072, 0.016, d + 0.072),
      mats.trimCrisp
    );
    drip.position.set(px, yRoof + paraH - 0.004, pz);
    roofGroup.add(drip);
  };

  addParapetSegment(8.08, paraThick, 0, -2.19);
  addParapetSegment(paraThick, 4.48, -3.99, 0);
  addParapetSegment(paraThick, 4.48, 3.99, 0);
  addParapetSegment(3.32, paraThick, -2.36, 2.19);
  addParapetSegment(3.32, paraThick, 2.36, 2.19);

  // Finished architectural corner piers with satin terracotta caps
  const pierGeo = new THREE.BoxGeometry(0.24, paraH + 0.14, 0.24);
  const pierCapGeo = new THREE.BoxGeometry(0.3, 0.052, 0.3);
  [
    [-3.97, -2.17],
    [-3.97, 2.17],
    [3.97, -2.17],
    [3.97, 2.17],
    [-0.72, 2.17],
    [0.72, 2.17],
  ].forEach(([cx, cz]) => {
    const pier = new THREE.Mesh(pierGeo, mats.trimCrisp);
    pier.position.set(cx, yRoof + (paraH + 0.14) / 2, cz);
    pier.castShadow = true;
    roofGroup.add(pier);

    const cap = new THREE.Mesh(pierCapGeo, mats.terracottaSatin);
    cap.position.set(cx, yRoof + paraH + 0.165, cz);
    cap.castShadow = true;
    roofGroup.add(cap);
  });

  // Central Rooftop Stairwell Headhouse (`সিঁড়ি ঘর`) with Overhanging Satin Terracotta Ledge + AO
  const stairHouseH = 1.08;
  const stairHouse = new THREE.Mesh(
    new THREE.BoxGeometry(1.48, stairHouseH, 2.28),
    mats.wallStucco
  );
  stairHouse.position.set(0.01, yRoof + stairHouseH / 2, 0.82);
  stairHouse.castShadow = true;
  stairHouse.receiveShadow = true;
  roofGroup.add(stairHouse);

  const stairRoofSoffit = new THREE.Mesh(
    new THREE.BoxGeometry(1.64, 0.032, 2.44),
    mats.trimCrisp
  );
  stairRoofSoffit.position.set(0.01, yRoof + stairHouseH + 0.016, 0.82);
  stairRoofSoffit.castShadow = true;
  roofGroup.add(stairRoofSoffit);

  const stairRoofCap = new THREE.Mesh(
    new THREE.BoxGeometry(1.72, 0.072, 2.52),
    mats.terracottaSatin
  );
  stairRoofCap.position.set(0.01, yRoof + stairHouseH + 0.066, 0.82);
  stairRoofCap.castShadow = true;
  roofGroup.add(stairRoofCap);

  // Under-ledge crevice AO beneath stairwell headhouse overhang (front & back)
  addUnderSlabAOStrip(roofGroup, 0.01, yRoof + stairHouseH, 1.96, 1.46, 0.24, 1, mats.creviceAO);
  addUnderSlabAOStrip(roofGroup, 0.01, yRoof + stairHouseH, -0.32, 1.46, 0.24, -1, mats.creviceAO);

  // Stairhouse roof access door
  const roofDoor = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.8, 0.055),
    mats.entranceGateWood
  );
  roofDoor.position.set(0.01, yRoof + 0.42, -0.33);
  roofGroup.add(roofDoor);

  // Molded Cylindrical Polymer Overhead Water Tank (`পানির ট্যাংক`, roughness 0.44 + ribbed normal map)
  const tankPedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.48, 0.08, 24),
    mats.stonePlinth
  );
  tankPedestal.position.set(0.01, yRoof + stairHouseH + 0.14, 0.64);
  tankPedestal.castShadow = true;
  roofGroup.add(tankPedestal);

  const waterTank = new THREE.Mesh(
    new THREE.CylinderGeometry(0.43, 0.43, 0.68, 28),
    mats.waterTankPolymer
  );
  waterTank.position.set(0.01, yRoof + stairHouseH + 0.51, 0.64);
  waterTank.castShadow = true;
  waterTank.receiveShadow = true;
  roofGroup.add(waterTank);

  [-0.12, 0.13].forEach((ty) => {
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(0.444, 0.444, 0.042, 28),
      mats.terracottaSatin
    );
    ring.position.set(0.01, yRoof + stairHouseH + 0.51 + ty, 0.64);
    roofGroup.add(ring);
  });

  const tankLid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.25, 0.085, 18),
    mats.windowFrameMetal
  );
  tankLid.position.set(0.01, yRoof + stairHouseH + 0.89, 0.64);
  tankLid.castShadow = true;
  roofGroup.add(tankLid);

  rootGroup.add(roofGroup);

  // =========================================================================
  // 6. COMPASS DIRECTION ANCHORS AROUND THE BUILDING BASE
  // =========================================================================
  const compassAnchors = [
    {
      id: 'east',
      labelBn: 'সামনের রাস্তা (পূর্ব)',
      pos: new THREE.Vector3(0, 0.14, 4.65),
      normal: new THREE.Vector3(0, 0, 1),
    },
    {
      id: 'north',
      labelBn: 'উত্তর • খোলা প্লট',
      pos: new THREE.Vector3(5.55, 0.14, 0.1),
      normal: new THREE.Vector3(1, 0, 0),
    },
    {
      id: 'south',
      labelBn: 'দক্ষিণা বাতাস (দক্ষিণ)',
      pos: new THREE.Vector3(-5.45, 0.14, 0.1),
      normal: new THREE.Vector3(-1, 0, 0),
    },
    {
      id: 'west',
      labelBn: 'নিজস্ব খালি জায়গা (পশ্চিম)',
      pos: new THREE.Vector3(0, 0.14, -3.85),
      normal: new THREE.Vector3(0, 0, -1),
    },
  ];

  /**
   * Mutate hovered/selected unit materials in-place in <0.05ms (ZERO geometry rebuilds!).
   */
  const updateHighlightState = ({ nextHoveredId = null, nextSelectedId = null, nextOnlyAvailable = onlyAvailable }) => {
    unitAnchors.forEach(({ unit }, idx) => {
      const group = interactiveMeshes[idx];
      if (!group) return;
      const st = pickUnitStyle(
        unit.status,
        {
          isHovered: nextHoveredId === unit.id,
          isSelected: nextSelectedId === unit.id,
          onlyAvailable: nextOnlyAvailable,
        },
        mats
      );
      group.traverse((child) => {
        if (!child.isMesh) return;
        if (child.userData.matRole === 'wall') {
          child.material = st.wallMat;
        } else if (child.userData.matRole === 'slab') {
          child.material = st.accentSlabMat;
        }
      });
    });
  };

  const dispose = () => {
    rootGroup.traverse((child) => {
      if ((child.isMesh || child.isInstancedMesh) && child.geometry) {
        child.geometry.dispose();
      }
    });
    // Dispose per-build materials (shared procedural textures stay cached in pbrTextures singleton!)
    disposables.forEach((d) => {
      if (d && typeof d.dispose === 'function') d.dispose();
    });
  };

  return {
    rootGroup,
    interactiveMeshes,
    unitAnchors,
    compassAnchors,
    roofHeight: yRoof,
    updateHighlightState,
    dispose,
  };
}
