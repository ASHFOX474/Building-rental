import * as THREE from 'three';

/**
 * 100% Offline Procedural PBR Texture, Normal-Map, AO & Sky-IBL Suite for Moni Lodge 3D.
 *
 * Cached as a singleton atlas so textures are synthesized once (~15ms on startup)
 * and shared across hover/selection scene updates with zero GPU re-upload overhead.
 */

// ---------------------------------------------------------------------------
// Fast Deterministic 2D Value Noise & Fractal Brownian Motion (fBm)
// ---------------------------------------------------------------------------
function hash2D(ix, iy, seed = 101) {
  let n = ix * 374761393 + iy * 668265263 + seed * 1442695041;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function valueNoise2D(x, y, periodX = 256, periodY = 256, seed = 101) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;

  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);

  const x0 = ((xi % periodX) + periodX) % periodX;
  const x1 = (x0 + 1) % periodX;
  const y0 = ((yi % periodY) + periodY) % periodY;
  const y1 = (y0 + 1) % periodY;

  const n00 = hash2D(x0, y0, seed);
  const n10 = hash2D(x1, y0, seed);
  const n01 = hash2D(x0, y1, seed);
  const n11 = hash2D(x1, y1, seed);

  const nx0 = n00 + (n10 - n00) * u;
  const nx1 = n01 + (n11 - n01) * u;
  return nx0 + (nx1 - nx0) * v;
}

function fbmTileable(u, v, baseFreq = 8, octaves = 4, seed = 101) {
  let sum = 0;
  let amp = 0.5;
  let freq = baseFreq;
  let norm = 0;
  for (let o = 0; o < octaves; o += 1) {
    sum += amp * valueNoise2D(u * freq, v * freq, freq, freq, seed + o * 37);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

/**
 * Convert a single-channel [0..1] heightfield into a tangent-space RGBA DataTexture normal map.
 */
function heightFieldToNormalTexture(heights, width, height, strength = 2.0, repeatX = 1, repeatY = 1) {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    const ym = (y - 1 + height) % height;
    const yp = (y + 1) % height;
    for (let x = 0; x < width; x += 1) {
      const xm = (x - 1 + width) % width;
      const xp = (x + 1) % width;

      const hL = heights[y * width + xm];
      const hR = heights[y * width + xp];
      const hU = heights[ym * width + x];
      const hD = heights[yp * width + x];

      const dx = (hL - hR) * strength;
      const dy = (hU - hD) * strength;
      const dz = 1.0;
      const invLen = 1.0 / Math.hypot(dx, dy, dz);

      const idx = (y * width + x) * 4;
      data[idx] = Math.round((dx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------
// 1. Fine Stucco Plaster Albedo (with Under-Slab Rain-Streak Weathering) + Normal + Roughness
// ---------------------------------------------------------------------------
function buildStuccoMaps() {
  const W = 256;
  const H = 256;
  const heights = new Float32Array(W * H);
  const roughData = new Uint8Array(W * H * 4);

  const wallCanvas = document.createElement('canvas');
  wallCanvas.width = W;
  wallCanvas.height = H;
  const wCtx = wallCanvas.getContext('2d');
  const wImg = wCtx.createImageData(W, H);

  for (let y = 0; y < H; y += 1) {
    const v = y / H; // 0 = top under slab/ledge, 1 = bottom near floor slab
    for (let x = 0; x < W; x += 1) {
      const u = x / W;

      // Multi-scale plaster trowel undulation + fine mineral sand grain
      const macro = fbmTileable(u, v, 6, 3, 211);
      const micro = fbmTileable(u, v, 32, 3, 509);
      const grain = hash2D(x, y, 887);
      const hVal = macro * 0.48 + micro * 0.36 + grain * 0.16;
      heights[y * W + x] = hVal;

      // Vertical rain-streak weathering & ambient darkening directly under top slab/coping (v < 0.28)
      const streakNoise = fbmTileable(u * 3.5, v * 0.35, 12, 3, 977);
      const topEdgeAO = Math.pow(Math.max(0, 1 - v / 0.22), 1.85) * 0.13;
      const rainDrip =
        Math.pow(Math.max(0, 1 - v / 0.38), 1.5) *
        Math.max(0, streakNoise - 0.46) *
        0.24;
      const bottomCreviceAO = Math.pow(Math.max(0, (v - 0.86) / 0.14), 1.6) * 0.07;

      const weatherShade = 1.0 - topEdgeAO - rainDrip - bottomCreviceAO;
      const toneVar = 0.955 + (macro - 0.5) * 0.065 + (grain - 0.5) * 0.025;
      const mult = weatherShade * toneVar;

      // Warm off-white architectural stucco (#F3EDE2 base)
      const idx = (y * W + x) * 4;
      wImg.data[idx] = Math.min(255, Math.round(243 * mult));
      wImg.data[idx + 1] = Math.min(255, Math.round(237 * mult));
      wImg.data[idx + 2] = Math.min(255, Math.round(226 * mult));
      wImg.data[idx + 3] = 255;

      // Matte roughness (0.88 - 0.96 range)
      const rByte = Math.min(255, Math.max(222, Math.round((0.89 + (1 - hVal) * 0.07) * 255)));
      roughData[idx] = rByte;
      roughData[idx + 1] = rByte;
      roughData[idx + 2] = rByte;
      roughData[idx + 3] = 255;
    }
  }
  wCtx.putImageData(wImg, 0, 0);

  const stuccoAlbedo = new THREE.CanvasTexture(wallCanvas);
  stuccoAlbedo.colorSpace = THREE.SRGBColorSpace;
  stuccoAlbedo.wrapS = THREE.RepeatWrapping;
  stuccoAlbedo.wrapT = THREE.ClampToEdgeWrapping;
  stuccoAlbedo.repeat.set(2.5, 1);

  const stuccoNormal = heightFieldToNormalTexture(heights, W, H, 1.85, 3.5, 1.6);

  const stuccoRoughness = new THREE.DataTexture(roughData, W, H, THREE.RGBAFormat);
  stuccoRoughness.wrapS = THREE.RepeatWrapping;
  stuccoRoughness.wrapT = THREE.RepeatWrapping;
  stuccoRoughness.repeat.set(3.5, 1.6);
  stuccoRoughness.needsUpdate = true;

  return { stuccoAlbedo, stuccoNormal, stuccoRoughness };
}

// ---------------------------------------------------------------------------
// 2. Horizontal Corrugated / Ribbed Normal Map for Black Rolling Garage Shutters
// ---------------------------------------------------------------------------
function buildCorrugatedShutterNormal() {
  const W = 128;
  const H = 256;
  const heights = new Float32Array(W * H);
  const ribs = 22;

  for (let y = 0; y < H; y += 1) {
    const v = y / H;
    const wave = Math.sin(v * Math.PI * 2 * ribs);
    // Sharpened industrial shutter profile + fine brushed metal noise
    const ribProfile = Math.sign(wave) * Math.pow(Math.abs(wave), 0.68) * 0.5 + 0.5;
    for (let x = 0; x < W; x += 1) {
      const brush = (hash2D(x, y, 313) - 0.5) * 0.05;
      heights[y * W + x] = ribProfile + brush;
    }
  }

  return heightFieldToNormalTexture(heights, W, H, 3.2, 1, 1);
}

// ---------------------------------------------------------------------------
// 3. Brown Main Entrance Gate — Horizontal Beveled Wood Slats Albedo + Normal Map
// ---------------------------------------------------------------------------
function buildEntranceGateMaps() {
  const W = 128;
  const H = 256;
  const heights = new Float32Array(W * H);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, H);
  const slats = 12;

  for (let y = 0; y < H; y += 1) {
    const v = y / H;
    const slatPos = (v * slats) % 1;
    const slatIdx = Math.floor(v * slats);
    // Bevel profile at top/bottom of each horizontal wood slat
    const groove =
      slatPos < 0.09
        ? slatPos / 0.09
        : slatPos > 0.91
        ? (1 - slatPos) / 0.09
        : 1.0;
    const slatTint = 0.92 + hash2D(slatIdx, 7, 601) * 0.16;

    for (let x = 0; x < W; x += 1) {
      const u = x / W;
      // Center double-door seam
      const centerSeam = Math.abs(u - 0.5) < 0.014 ? 0.35 : 1.0;
      const woodGrain = fbmTileable(u * 0.5, v * 6, 8, 3, 733);
      const h = groove * centerSeam * (0.85 + woodGrain * 0.15);
      heights[y * W + x] = h;

      const shade = (0.55 + 0.45 * groove) * centerSeam * slatTint * (0.9 + woodGrain * 0.2);
      const idx = (y * W + x) * 4;
      img.data[idx] = Math.min(255, Math.round(108 * shade));
      img.data[idx + 1] = Math.min(255, Math.round(62 * shade));
      img.data[idx + 2] = Math.min(255, Math.round(41 * shade));
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const gateAlbedo = new THREE.CanvasTexture(canvas);
  gateAlbedo.colorSpace = THREE.SRGBColorSpace;
  const gateNormal = heightFieldToNormalTexture(heights, W, H, 2.6, 1, 1);
  return { gateAlbedo, gateNormal };
}

// ---------------------------------------------------------------------------
// 4. Rooftop Polymer Water Tank Ribbed Normal Map
// ---------------------------------------------------------------------------
function buildWaterTankNormal() {
  const W = 64;
  const H = 128;
  const heights = new Float32Array(W * H);
  for (let y = 0; y < H; y += 1) {
    const v = y / H;
    const rib = Math.pow(Math.max(0, Math.sin(v * Math.PI * 12)), 2) * 0.55;
    for (let x = 0; x < W; x += 1) {
      heights[y * W + x] = rib + hash2D(x, y, 419) * 0.04;
    }
  }
  return heightFieldToNormalTexture(heights, W, H, 1.8, 1, 1);
}

// ---------------------------------------------------------------------------
// 5. Interior Window Backing Textures:
//    (a) Vacant Unit E3: Warm Softly Lit Translucent Curtains & Blinds Glow
//    (b) Occupied Units: Subtle Dark Room Interior with Faint Blinds Depth
// ---------------------------------------------------------------------------
function buildInteriorWindowTextures() {
  const W = 128;
  const H = 128;

  // (A) Warm Lit Interior Curtain & Ceiling Glow (Vacant Unit E3)
  const litCanvas = document.createElement('canvas');
  litCanvas.width = W;
  litCanvas.height = H;
  const lCtx = litCanvas.getContext('2d');
  const lImg = lCtx.createImageData(W, H);

  // (B) Dark Occupied Room Depth with Subtle Venetian Blinds
  const darkCanvas = document.createElement('canvas');
  darkCanvas.width = W;
  darkCanvas.height = H;
  const dCtx = darkCanvas.getContext('2d');
  const dImg = dCtx.createImageData(W, H);

  for (let y = 0; y < H; y += 1) {
    const v = y / H; // 0 = top ceiling glow, 1 = window sill
    const blindWave = 0.92 + 0.08 * Math.sin(v * Math.PI * 2 * 16);
    // Soft warm ceiling fixture radial glow centered slightly above mid-room
    for (let x = 0; x < W; x += 1) {
      const u = x / W;
      const idx = (y * W + x) * 4;

      // Sheer curtain drapes framing left (u < 0.28) & right (u > 0.72) edges
      const leftDrape = u < 0.3 ? Math.cos((u / 0.3) * Math.PI * 0.5) : 0;
      const rightDrape = u > 0.7 ? Math.cos(((1 - u) / 0.3) * Math.PI * 0.5) : 0;
      const drapeMask = Math.max(leftDrape, rightDrape);
      const foldWave = 0.86 + 0.14 * Math.sin(u * Math.PI * 2 * 11);

      const radialDist = Math.hypot((u - 0.5) * 1.15, (v - 0.28) * 1.1);
      const lampFalloff = Math.max(0.28, 1.0 - radialDist * 0.78);

      const litIntensity =
        lampFalloff *
        blindWave *
        (1.0 - drapeMask * 0.24) *
        (drapeMask > 0.05 ? foldWave : 1.0);

      lImg.data[idx] = Math.min(255, Math.round(255 * Math.min(1.04, litIntensity * 1.06)));
      lImg.data[idx + 1] = Math.min(255, Math.round(218 * litIntensity));
      lImg.data[idx + 2] = Math.min(255, Math.round(146 * litIntensity));
      lImg.data[idx + 3] = 255;

      // Occupied interior: muted cool-warm shadowed room + subtle blinds/curtain silhouette
      const occTone = (0.32 + 0.28 * (1 - v)) * blindWave * (0.85 + 0.25 * drapeMask * foldWave);
      dImg.data[idx] = Math.round(46 * occTone);
      dImg.data[idx + 1] = Math.round(62 * occTone);
      dImg.data[idx + 2] = Math.round(78 * occTone);
      dImg.data[idx + 3] = 255;
    }
  }
  lCtx.putImageData(lImg, 0, 0);
  dCtx.putImageData(dImg, 0, 0);

  const warmCurtainTex = new THREE.CanvasTexture(litCanvas);
  warmCurtainTex.colorSpace = THREE.SRGBColorSpace;

  const occupiedInteriorTex = new THREE.CanvasTexture(darkCanvas);
  occupiedInteriorTex.colorSpace = THREE.SRGBColorSpace;

  return { warmCurtainTex, occupiedInteriorTex };
}

// ---------------------------------------------------------------------------
// 6. Architectural Diorama Plinth Textures:
//    (a) Concrete Paver / Expansion-Joint Sidewalk & Driveway + Normal
//    (b) Asphalt Street Texture
//    (c) Noise-Textured Turf Grass + Normal
// ---------------------------------------------------------------------------
function buildDioramaGroundMaps() {
  const W = 256;
  const H = 256;

  // (A) Concrete Paver / Expansion Joint Texture
  const pCanvas = document.createElement('canvas');
  pCanvas.width = W;
  pCanvas.height = H;
  const pCtx = pCanvas.getContext('2d');
  const pImg = pCtx.createImageData(W, H);
  const pHeights = new Float32Array(W * H);

  for (let y = 0; y < H; y += 1) {
    const v = y / H;
    const jointY = (y % 64) < 2 ? 0.72 : 1.0;
    for (let x = 0; x < W; x += 1) {
      const u = x / W;
      const jointX = (x % 64) < 2 ? 0.72 : 1.0;
      const joint = Math.min(jointX, jointY);
      const n = fbmTileable(u, v, 16, 3, 1201);
      const grain = hash2D(x, y, 1301);
      const h = joint * (0.75 + n * 0.18 + grain * 0.07);
      pHeights[y * W + x] = h;

      const mult = (0.86 + n * 0.1 + (grain - 0.5) * 0.04) * (0.78 + 0.22 * joint);
      const idx = (y * W + x) * 4;
      pImg.data[idx] = Math.min(255, Math.round(229 * mult));
      pImg.data[idx + 1] = Math.min(255, Math.round(221 * mult));
      pImg.data[idx + 2] = Math.min(255, Math.round(207 * mult));
      pImg.data[idx + 3] = 255;
    }
  }
  pCtx.putImageData(pImg, 0, 0);

  const concretePaverAlbedo = new THREE.CanvasTexture(pCanvas);
  concretePaverAlbedo.colorSpace = THREE.SRGBColorSpace;
  concretePaverAlbedo.wrapS = THREE.RepeatWrapping;
  concretePaverAlbedo.wrapT = THREE.RepeatWrapping;
  concretePaverAlbedo.repeat.set(4, 3);

  const concretePaverNormal = heightFieldToNormalTexture(pHeights, W, H, 1.4, 4, 3);

  // (B) Asphalt Street Surface Texture
  const aCanvas = document.createElement('canvas');
  aCanvas.width = W;
  aCanvas.height = H;
  const aCtx = aCanvas.getContext('2d');
  const aImg = aCtx.createImageData(W, H);
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const n = fbmTileable(x / W, y / H, 20, 3, 1451);
      const speckle = hash2D(x, y, 1511);
      const mult = 0.88 + n * 0.12 + (speckle - 0.5) * 0.08;
      const idx = (y * W + x) * 4;
      aImg.data[idx] = Math.round(188 * mult);
      aImg.data[idx + 1] = Math.round(180 * mult);
      aImg.data[idx + 2] = Math.round(168 * mult);
      aImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  const roadAsphaltAlbedo = new THREE.CanvasTexture(aCanvas);
  roadAsphaltAlbedo.colorSpace = THREE.SRGBColorSpace;
  roadAsphaltAlbedo.wrapS = THREE.RepeatWrapping;
  roadAsphaltAlbedo.wrapT = THREE.RepeatWrapping;
  roadAsphaltAlbedo.repeat.set(6, 1.5);

  // (C) Soft Architectural Turf Grass Texture + Normal
  const gCanvas = document.createElement('canvas');
  gCanvas.width = W;
  gCanvas.height = H;
  const gCtx = gCanvas.getContext('2d');
  const gImg = gCtx.createImageData(W, H);
  const gHeights = new Float32Array(W * H);

  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const u = x / W;
      const v = y / H;
      const patch = fbmTileable(u, v, 8, 3, 1709);
      const blades = hash2D(x, y, 1811);
      gHeights[y * W + x] = patch * 0.4 + blades * 0.6;

      const idx = (y * W + x) * 4;
      const r = 132 + (patch - 0.5) * 26 + (blades - 0.5) * 18;
      const g = 168 + (patch - 0.5) * 28 + (blades - 0.5) * 20;
      const b = 114 + (patch - 0.5) * 18 + (blades - 0.5) * 14;
      gImg.data[idx] = Math.min(255, Math.max(0, Math.round(r)));
      gImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(g)));
      gImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(b)));
      gImg.data[idx + 3] = 255;
    }
  }
  gCtx.putImageData(gImg, 0, 0);

  const grassAlbedo = new THREE.CanvasTexture(gCanvas);
  grassAlbedo.colorSpace = THREE.SRGBColorSpace;
  grassAlbedo.wrapS = THREE.RepeatWrapping;
  grassAlbedo.wrapT = THREE.RepeatWrapping;
  grassAlbedo.repeat.set(4, 4);

  const grassNormal = heightFieldToNormalTexture(gHeights, W, H, 1.35, 4, 4);

  return {
    concretePaverAlbedo,
    concretePaverNormal,
    roadAsphaltAlbedo,
    grassAlbedo,
    grassNormal,
  };
}

// ---------------------------------------------------------------------------
// 7. Architectural Contact Shadow & Crevice Ambient Occlusion Textures
// ---------------------------------------------------------------------------
function buildAmbientOcclusionTextures() {
  // (A) Tightly-fitted rectangular footprint contact shadow (grounded foundation AO!)
  const fw = 256;
  const fh = 256;
  const fCanvas = document.createElement('canvas');
  fCanvas.width = fw;
  fCanvas.height = fh;
  const fCtx = fCanvas.getContext('2d');
  fCtx.clearRect(0, 0, fw, fh);

  // Layered blurred rounded rectangles for rich contact-shadow penumbra around plinth footprint
  const layers = [
    { blur: 26, padX: 34, padY: 38, alpha: 0.22 },
    { blur: 13, padX: 44, padY: 48, alpha: 0.26 },
    { blur: 5, padX: 50, padY: 54, alpha: 0.32 },
  ];
  layers.forEach(({ blur, padX, padY, alpha }) => {
    fCtx.save();
    fCtx.filter = `blur(${blur}px)`;
    fCtx.fillStyle = `rgba(24, 28, 25, ${alpha})`;
    fCtx.beginPath();
    fCtx.roundRect(padX, padY, fw - padX * 2, fh - padY * 2, 16);
    fCtx.fill();
    fCtx.restore();
  });
  const footprintShadowTex = new THREE.CanvasTexture(fCanvas);

  // (B) Linear Crevice AO strip (dark at v=0 crease, fading smoothly to 0 at v=1)
  const cCanvas = document.createElement('canvas');
  cCanvas.width = 32;
  cCanvas.height = 64;
  const cCtx = cCanvas.getContext('2d');
  const grad = cCtx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, 'rgba(25, 28, 26, 0.34)');
  grad.addColorStop(0.38, 'rgba(25, 28, 26, 0.12)');
  grad.addColorStop(1, 'rgba(25, 28, 26, 0)');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, 32, 64);
  const creviceAOTex = new THREE.CanvasTexture(cCanvas);

  return { footprintShadowTex, creviceAOTex };
}

// ---------------------------------------------------------------------------
// 8. Singleton Cache Getter (Zero Redundant Generation Across Hover Rebuilds)
// ---------------------------------------------------------------------------
let cachedPBRAtlas = null;

export function getMoniLodgePBRTextures() {
  if (cachedPBRAtlas) return cachedPBRAtlas;
  if (typeof document === 'undefined') return null;

  cachedPBRAtlas = {
    ...buildStuccoMaps(),
    shutterNormal: buildCorrugatedShutterNormal(),
    ...buildEntranceGateMaps(),
    waterTankNormal: buildWaterTankNormal(),
    ...buildInteriorWindowTextures(),
    ...buildDioramaGroundMaps(),
    ...buildAmbientOcclusionTextures(),
  };

  return cachedPBRAtlas;
}

// ---------------------------------------------------------------------------
// 9. Procedural Late-Afternoon Sky & Ground-Bounce PMREM Environment Map (IBL)
//    Produces authentic Fresnel sky reflections on glass & metallic highlights on grilles!
// ---------------------------------------------------------------------------
export function createProceduralSkyPMREM(renderer) {
  const W = 512;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Vertical sky-to-horizon-to-ground equirectangular gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
  skyGrad.addColorStop(0.0, '#6a97cc'); // Crisp upper sky blue (gives realistic blue Fresnel tint on glass)
  skyGrad.addColorStop(0.26, '#9dc0e6'); // Mid sky
  skyGrad.addColorStop(0.47, '#f7e6ce'); // Warm late-afternoon golden horizon glow
  skyGrad.addColorStop(0.505, '#efe0c9'); // Horizon line
  skyGrad.addColorStop(0.55, '#b8b2a2'); // Muted warm concrete/grass ground bounce
  skyGrad.addColorStop(0.75, '#8f9682'); // Soft olive-stone bounce under balconies
  skyGrad.addColorStop(1.0, '#6e6a61'); // Nadir ground shadow
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, H);

  // Soft late-afternoon solar bloom positioned at front-right (~38° elevation)
  const sunX = W * 0.64;
  const sunY = H * 0.31;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 3, sunX, sunY, 96);
  sunGlow.addColorStop(0.0, 'rgba(255, 250, 232, 0.98)');
  sunGlow.addColorStop(0.18, 'rgba(255, 234, 192, 0.65)');
  sunGlow.addColorStop(0.5, 'rgba(255, 214, 160, 0.2)');
  sunGlow.addColorStop(1.0, 'rgba(255, 210, 155, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, W, H);

  // Soft distant cloud wisps for natural broken reflections across glass panes
  ctx.fillStyle = 'rgba(255, 251, 244, 0.16)';
  [
    [95, 72, 65, 11],
    [220, 62, 84, 13],
    [410, 76, 70, 12],
    [150, 96, 55, 9],
  ].forEach(([cx, cy, rx, ry]) => {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  const equirectTex = new THREE.CanvasTexture(canvas);
  equirectTex.mapping = THREE.EquirectangularReflectionMapping;
  equirectTex.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(equirectTex);

  equirectTex.dispose();
  pmrem.dispose();

  return envRT;
}
