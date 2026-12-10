import * as THREE from 'three';

const waterUniforms = { uTime: { value: 0 } };
let cachedBrickPBR: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } | null = null;
let cachedWoodPBR: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } | null = null;
let cachedMetalPBR: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } | null = null;
let cachedMarblePBR: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } | null = null;
let cachedMossyStonePBR: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } | null = null;
let cachedCrackedStonePBR: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } | null = null;
let cachedFabricBump: THREE.CanvasTexture | null = null;
let cachedGrassTex: THREE.CanvasTexture | null = null;
let cachedGrassBump: THREE.CanvasTexture | null = null;
let cachedInkOutlineMat: THREE.MeshBasicMaterial | null = null;

export interface SkyDomeUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTopColor: { value: THREE.Color };
  uMidColor: { value: THREE.Color };
  uHorizonColor: { value: THREE.Color };
  uSunDir: { value: THREE.Vector3 };
}

export function updateWaterTime(t: number) {
  waterUniforms.uTime.value = t;
}

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/**
 * AAA Mobile Stylized Realism Material
 * Uses full MeshPhysicalMaterial / MeshStandardMaterial PBR lighting, real-time shadows,
 * RoomEnvironment reflections, bumpMap relief, and subtle atmospheric Fresnel rim highlight.
 */
export function createStylizedMaterial(
  color: THREE.ColorRepresentation,
  options?: {
    roughness?: number;
    metalness?: number;
    clearcoat?: number;
    clearcoatRoughness?: number;
    emissive?: THREE.ColorRepresentation;
    emissiveIntensity?: number;
    vertexColors?: boolean;
    transparent?: boolean;
    opacity?: number;
    side?: THREE.Side;
    map?: THREE.Texture | null;
    bumpMap?: THREE.Texture | null;
    bumpScale?: number;
    rimStrength?: number;
    toonStrength?: number;
    envMapIntensity?: number;
  }
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    color,
    roughness: options?.roughness ?? 0.44,
    metalness: options?.metalness ?? 0.08,
    clearcoat: options?.clearcoat ?? 0.0,
    clearcoatRoughness: options?.clearcoatRoughness ?? 0.2,
    emissive: options?.emissive ?? 0x000000,
    emissiveIntensity: options?.emissiveIntensity ?? 0,
    vertexColors: options?.vertexColors ?? false,
    transparent: options?.transparent ?? false,
    opacity: options?.opacity ?? 1,
    side: options?.side ?? THREE.FrontSide,
    map: options?.map ?? null,
    bumpMap: options?.bumpMap ?? null,
    bumpScale: options?.bumpScale ?? 0.04,
    envMapIntensity: options?.envMapIntensity ?? 1.25,
  });

  const rimAmt = options?.rimStrength ?? 0.16;
  const toonAmt = options?.toonStrength ?? 0.14;
  if (rimAmt > 0.01 || toonAmt > 0.01) {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uRimAmt = { value: rimAmt };
      shader.uniforms.uToonAmt = { value: toonAmt };
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uRimAmt;
           uniform float uToonAmt;`
        )
        .replace(
          '#include <dithering_fragment>',
          `
           float lumBoom = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
           float celQuant = floor(lumBoom * 4.2 + 0.35) / 4.2;
           float celScale = lumBoom > 0.002 ? mix(1.0, celQuant / lumBoom, uToonAmt) : 1.0;
           gl_FragColor.rgb *= clamp(celScale, 0.72, 1.32);
           vec3 viewDirAAA = normalize(vViewPosition);
           float fresnel = pow(1.0 - clamp(dot(normal, viewDirAAA), 0.0, 1.0), 3.0);
           gl_FragColor.rgb += vec3(0.45, 0.85, 1.0) * fresnel * max(normal.y * 0.5 + 0.5, 0.2) * uRimAmt;
           #include <dithering_fragment>
          `
        );
    };
    mat.customProgramCacheKey = () => `boom_v4_${rimAmt.toFixed(2)}_${toonAmt.toFixed(2)}`;
  }

  return mat;
}

export function getInkOutlineMaterial(): THREE.MeshBasicMaterial {
  if (!cachedInkOutlineMat) {
    cachedInkOutlineMat = new THREE.MeshBasicMaterial({
      color: '#0A0A0A',
      side: THREE.BackSide,
    });
    cachedInkOutlineMat.userData.__sharedResource = true;
  }
  return cachedInkOutlineMat;
}

export function addInkOutline(mesh: THREE.Mesh, scale = 1.045): THREE.Mesh {
  const outline = new THREE.Mesh(mesh.geometry, getInkOutlineMaterial());
  outline.scale.setScalar(scale);
  outline.castShadow = false;
  outline.receiveShadow = false;
  mesh.add(outline);
  return outline;
}

export function createStylizedMesh(
  geometry: THREE.BufferGeometry,
  color: THREE.ColorRepresentation,
  options?: {
    roughness?: number;
    metalness?: number;
    clearcoat?: number;
    clearcoatRoughness?: number;
    emissive?: THREE.ColorRepresentation;
    emissiveIntensity?: number;
    castShadow?: boolean;
    receiveShadow?: boolean;
    rimStrength?: number;
    toonStrength?: number;
    map?: THREE.Texture | null;
    bumpMap?: THREE.Texture | null;
    bumpScale?: number;
    transparent?: boolean;
    opacity?: number;
    side?: THREE.Side;
    envMapIntensity?: number;
    outline?: boolean;
    outlineScale?: number;
  }
): THREE.Mesh {
  const mat = createStylizedMaterial(color, options);
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.castShadow = options?.castShadow ?? true;
  mesh.receiveShadow = options?.receiveShadow ?? true;
  if (options?.outline) {
    addInkOutline(mesh, options.outlineScale ?? 1.045);
  }
  return mesh;
}

export function createBrickPBR(maxAnisotropy = 4): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  if (cachedBrickPBR) return cachedBrickPBR;
  const w = 256;
  const h = 256;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = w;
  cCanvas.height = h;
  const ctx = cCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = w;
  bCanvas.height = h;
  const bCtx = bCanvas.getContext('2d')!;

  ctx.fillStyle = '#B8BDC4'; // deep mortar
  ctx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#282828'; // recessed mortar
  bCtx.fillRect(0, 0, w, h);

  const tones = ['#9E2A2B', '#B23A2D', '#8C2323', '#A63E28'];
  const rows = 8;
  const cols = 4;
  const rh = h / rows;
  const cw = w / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * cw + offset + 3;
      const by = r * rh + 3;
      const bw = cw - 6;
      const bh = rh - 6;
      ctx.fillStyle = tones[(r * 7 + c * 3 + 16) % tones.length];
      ctx.fillRect(bx, by, bw, bh);
      // Brick speckle & bevel highlight
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(bx, by, bw, 3);
      ctx.fillStyle = 'rgba(0,0,0,0.15)';
      ctx.fillRect(bx, by + bh - 3, bw, 3);

      bCtx.fillStyle = '#DCDCDC';
      bCtx.fillRect(bx, by, bw, bh);
      bCtx.fillStyle = '#AAAAAA';
      bCtx.fillRect(bx + 4, by + 4, bw - 8, bh - 8);

      // Subtle brick micro-cracks
      if ((r + c) % 3 === 0) {
        ctx.strokeStyle = 'rgba(20, 12, 10, 0.42)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(bx + bw * 0.25, by + 2);
        ctx.lineTo(bx + bw * 0.35, by + bh * 0.55);
        ctx.lineTo(bx + bw * 0.3, by + bh - 2);
        ctx.stroke();

        bCtx.strokeStyle = '#303030';
        bCtx.lineWidth = 1.5;
        bCtx.beginPath();
        bCtx.moveTo(bx + bw * 0.25, by + 2);
        bCtx.lineTo(bx + bw * 0.35, by + bh * 0.55);
        bCtx.lineTo(bx + bw * 0.3, by + bh - 2);
        bCtx.stroke();
      }
    }
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 5);

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.anisotropy = maxAnisotropy;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 5);

  map.userData.__sharedResource = true;
  bumpMap.userData.__sharedResource = true;
  cachedBrickPBR = { map, bumpMap };
  return cachedBrickPBR;
}

export function createBrickTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  return createBrickPBR(maxAnisotropy).map;
}

export function createWoodPBR(maxAnisotropy = 4): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  if (cachedWoodPBR) return cachedWoodPBR;
  const w = 256;
  const h = 256;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = w;
  cCanvas.height = h;
  const ctx = cCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = w;
  bCanvas.height = h;
  const bCtx = bCanvas.getContext('2d')!;

  ctx.fillStyle = '#7C4D2B';
  ctx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#999999';
  bCtx.fillRect(0, 0, w, h);

  const plankH = 32;
  const plankColors = ['#8D5B34', '#7B4C29', '#9A653C', '#704322'];
  for (let y = 0; y < h; y += plankH) {
    const idx = Math.floor(y / plankH);
    ctx.fillStyle = plankColors[idx % plankColors.length];
    ctx.fillRect(0, y + 1, w, plankH - 2);
    // Plank seam
    ctx.fillStyle = '#3A2110';
    ctx.fillRect(0, y + plankH - 2, w, 2);
    bCtx.fillStyle = '#202020';
    bCtx.fillRect(0, y + plankH - 2, w, 2);

    // Organic wood grain lines
    for (let g = 0; g < 6; g++) {
      const gy = y + 4 + g * 4.2;
      ctx.strokeStyle = g % 2 === 0 ? 'rgba(42, 22, 10, 0.25)' : 'rgba(235, 185, 130, 0.14)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(85, gy + Math.sin(idx + g) * 4, 170, gy - Math.cos(idx + g) * 4, w, gy);
      ctx.stroke();

      bCtx.strokeStyle = g % 2 === 0 ? '#707070' : '#BDBDBD';
      bCtx.lineWidth = 1.2;
      bCtx.beginPath();
      bCtx.moveTo(0, gy);
      bCtx.bezierCurveTo(85, gy + Math.sin(idx + g) * 4, 170, gy - Math.cos(idx + g) * 4, w, gy);
      bCtx.stroke();
    }
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.anisotropy = maxAnisotropy;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  map.userData.__sharedResource = true;
  bumpMap.userData.__sharedResource = true;
  cachedWoodPBR = { map, bumpMap };
  return cachedWoodPBR;
}

export function createMetalPBR(maxAnisotropy = 4): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  if (cachedMetalPBR) return cachedMetalPBR;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(0, 0, 256, 256);

  const bCanvas = document.createElement('canvas');
  bCanvas.width = 256;
  bCanvas.height = 256;
  const bCtx = bCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 2) {
    const alpha = (Math.sin(y * 0.7) * 0.5 + 0.5) * 0.08;
    ctx.fillStyle = y % 4 === 0 ? `rgba(255,255,255,${alpha})` : `rgba(15,23,42,${alpha})`;
    ctx.fillRect(0, y, 256, 1);
    bCtx.fillStyle = y % 4 === 0 ? '#969696' : '#6A6A6A';
    bCtx.fillRect(0, y, 256, 1);
  }
  // Brushed metal scratches & panel seams
  for (let s = 0; s < 36; s++) {
    const sx = ((s * 73) % 240) + 8;
    const sy = ((s * 41) % 240) + 8;
    const dx = 18 + (s % 5) * 9;
    const dy = ((s % 3) - 1) * 7;
    ctx.strokeStyle = s % 2 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(15,23,42,0.22)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + dx, sy + dy);
    ctx.stroke();

    bCtx.strokeStyle = s % 2 === 0 ? '#ACACAC' : '#3C3C3C';
    bCtx.lineWidth = 1.3;
    bCtx.beginPath();
    bCtx.moveTo(sx, sy);
    bCtx.lineTo(sx + dx, sy + dy);
    bCtx.stroke();
  }
  ctx.strokeStyle = 'rgba(15,23,42,0.26)';
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, 252, 252);
  bCtx.strokeStyle = '#303030';
  bCtx.lineWidth = 3;
  bCtx.strokeRect(2, 2, 252, 252);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.anisotropy = maxAnisotropy;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  map.userData.__sharedResource = true;
  bumpMap.userData.__sharedResource = true;
  cachedMetalPBR = { map, bumpMap };
  return cachedMetalPBR;
}

export function createBrushedMetalTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  return createMetalPBR(maxAnisotropy).map;
}

export function createMarblePBR(maxAnisotropy = 4): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  if (cachedMarblePBR) return cachedMarblePBR;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = 512;
  bCanvas.height = 512;
  const bCtx = bCanvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#E2E8F0');
  grad.addColorStop(0.5, '#CBD5E1');
  grad.addColorStop(1, '#F1F5F9');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  bCtx.fillStyle = '#C8C8C8';
  bCtx.fillRect(0, 0, 512, 512);

  // Elegant grey & subtle gold marble veins
  for (let v = 0; v < 18; v++) {
    ctx.strokeStyle = v % 5 === 0 ? 'rgba(180, 140, 60, 0.25)' : 'rgba(71, 85, 105, 0.26)';
    ctx.lineWidth = 1 + (v % 3) * 1.1;
    ctx.beginPath();
    let x = (v * 53) % 512;
    let y = 0;
    ctx.moveTo(x, y);
    for (let step = 1; step <= 8; step++) {
      x += Math.sin(v * 2.1 + step * 1.4) * 48;
      y = step * 64;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Polished tile grid seams
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.22)';
  ctx.lineWidth = 2;
  bCtx.strokeStyle = '#555555';
  bCtx.lineWidth = 2;
  for (let g = 0; g <= 512; g += 128) {
    ctx.beginPath();
    ctx.moveTo(g, 0);
    ctx.lineTo(g, 512);
    ctx.moveTo(0, g);
    ctx.lineTo(512, g);
    ctx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(g, 0);
    bCtx.lineTo(g, 512);
    bCtx.moveTo(0, g);
    bCtx.lineTo(512, g);
    bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.anisotropy = maxAnisotropy;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  map.userData.__sharedResource = true;
  bumpMap.userData.__sharedResource = true;
  cachedMarblePBR = { map, bumpMap };
  return cachedMarblePBR;
}

export function createMossyStonePBR(maxAnisotropy = 4): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  if (cachedMossyStonePBR) return cachedMossyStonePBR;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = 256;
  b.height = 256;
  const bCtx = b.getContext('2d')!;

  ctx.fillStyle = '#64748B';
  ctx.fillRect(0, 0, 256, 256);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 240; i++) {
    const px = (Math.sin(i * 41.3) * 0.5 + 0.5) * 240;
    const py = (Math.cos(i * 73.7) * 0.5 + 0.5) * 240;
    const r = 6 + (i % 5) * 3;
    ctx.fillStyle = i % 4 === 0 ? 'rgba(61, 220, 0, 0.34)' : i % 2 === 0 ? 'rgba(148, 163, 184, 0.3)' : 'rgba(30, 41, 59, 0.32)';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();

    bCtx.fillStyle = i % 2 === 0 ? '#B5B5B5' : '#4E4E4E';
    bCtx.beginPath();
    bCtx.arc(px, py, r * 0.9, 0, Math.PI * 2);
    bCtx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.anisotropy = maxAnisotropy;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  map.userData.__sharedResource = true;
  bumpMap.userData.__sharedResource = true;
  cachedMossyStonePBR = { map, bumpMap };
  return cachedMossyStonePBR;
}

export function createCrackedStonePBR(maxAnisotropy = 4): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  if (cachedCrackedStonePBR) return cachedCrackedStonePBR;
  const w = 256;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = w;
  b.height = h;
  const bCtx = b.getContext('2d')!;

  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#2A2A2A';
  bCtx.fillRect(0, 0, w, h);

  const stoneTones = ['#94A3B8', '#CBD5E1', '#8592A6', '#A1AEBF'];
  const rows = 6;
  const cols = 4;
  const rh = h / rows;
  const cw = w / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.48);
    for (let col = -1; col <= cols; col++) {
      const bx = col * cw + off + 3;
      const by = r * rh + 3;
      const bw = cw - 6;
      const bh = rh - 6;
      ctx.fillStyle = stoneTones[(r * 5 + col * 3 + 12) % stoneTones.length];
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(bx, by, bw, 3);
      ctx.fillStyle = 'rgba(15,23,42,0.22)';
      ctx.fillRect(bx, by + bh - 3, bw, 3);

      bCtx.fillStyle = '#D4D4D4';
      bCtx.fillRect(bx, by, bw, bh);
      bCtx.fillStyle = '#9C9C9C';
      bCtx.fillRect(bx + 4, by + 4, bw - 8, bh - 8);

      // Deep realistic stone cracks
      if ((r + col * 2) % 2 === 0) {
        ctx.strokeStyle = 'rgba(15,23,42,0.58)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(bx + bw * 0.2, by + 2);
        ctx.lineTo(bx + bw * 0.42, by + bh * 0.45);
        ctx.lineTo(bx + bw * 0.31, by + bh * 0.72);
        ctx.lineTo(bx + bw * 0.52, by + bh - 2);
        ctx.stroke();

        bCtx.strokeStyle = '#181818';
        bCtx.lineWidth = 2.0;
        bCtx.beginPath();
        bCtx.moveTo(bx + bw * 0.2, by + 2);
        bCtx.lineTo(bx + bw * 0.42, by + bh * 0.45);
        bCtx.lineTo(bx + bw * 0.31, by + bh * 0.72);
        bCtx.lineTo(bx + bw * 0.52, by + bh - 2);
        bCtx.stroke();
      }
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.anisotropy = maxAnisotropy;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 3);

  map.userData.__sharedResource = true;
  bumpMap.userData.__sharedResource = true;
  cachedCrackedStonePBR = { map, bumpMap };
  return cachedCrackedStonePBR;
}

export function createFabricFoldBump(): THREE.CanvasTexture {
  if (cachedFabricBump) return cachedFabricBump;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);
  // Subtle fabric weave, stitching seams & diagonal tension folds
  for (let i = 0; i < 128; i += 4) {
    ctx.fillStyle = i % 8 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.14)';
    ctx.fillRect(0, i, 128, 2);
  }
  ctx.strokeStyle = '#4B4B4B';
  ctx.lineWidth = 2;
  for (let f = 0; f < 5; f++) {
    ctx.beginPath();
    ctx.moveTo(10, 18 + f * 22);
    ctx.quadraticCurveTo(64, 28 + f * 22, 118, 14 + f * 22);
    ctx.stroke();
  }
  ctx.setLineDash([4, 3]);
  ctx.strokeStyle = '#CFCFCF';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(8, 8, 112, 112);
  ctx.setLineDash([]);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.userData.__sharedResource = true;
  cachedFabricBump = tex;
  return tex;
}

export function createTwoToneGrassPBR(maxAnisotropy = 4): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  if (cachedGrassTex && cachedGrassBump) return { map: cachedGrassTex, bumpMap: cachedGrassBump };

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#EFEFEF'; // Multiplied by #3DDC00 2-tone vertex colors
  ctx.fillRect(0, 0, 256, 256);

  const b = document.createElement('canvas');
  b.width = 256;
  b.height = 256;
  const bCtx = b.getContext('2d')!;
  bCtx.fillStyle = '#7A7A7A';
  bCtx.fillRect(0, 0, 256, 256);

  // 2-tone grass tufts & blades
  for (let i = 0; i < 720; i++) {
    const gx = (Math.sin(i * 91.7) * 0.5 + 0.5) * 256;
    const gy = (Math.cos(i * 47.3) * 0.5 + 0.5) * 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(15,65,12,0.2)';
    ctx.fillRect(gx, gy, 3, 7);
    bCtx.fillStyle = i % 2 === 0 ? '#DCDCDC' : '#424242';
    bCtx.fillRect(gx, gy, 3, 6);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(110, 110);

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.anisotropy = maxAnisotropy;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(110, 110);

  map.userData.__sharedResource = true;
  bumpMap.userData.__sharedResource = true;
  cachedGrassTex = map;
  cachedGrassBump = bumpMap;
  return { map, bumpMap };
}

export function createAnimatedWaterMaterial(): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    color: '#00B4D8',
    roughness: 0.05,
    metalness: 0.25,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.9,
    envMapIntensity: 2.1,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uTime;
         varying vec3 vWorldWaterPos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float waveA = sin(position.x * 0.042 + uTime * 2.2) * 0.30;
         float waveB = cos(position.z * 0.052 + uTime * 1.7) * 0.24;
         float ripple = sin((position.x + position.z) * 0.14 - uTime * 3.1) * 0.09;
         transformed.y += waveA + waveB + ripple;
         vWorldWaterPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uTime;
         varying vec3 vWorldWaterPos;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         float wavePattern = sin(vWorldWaterPos.x * 0.12 + uTime * 2.4) * cos(vWorldWaterPos.z * 0.13 - uTime * 1.9);
         float shimmer = pow(max(0.0, sin(vWorldWaterPos.x * 0.28 - uTime * 3.2) * cos(vWorldWaterPos.z * 0.24 + uTime * 2.5)), 4.0);
         float radialDist = length(vWorldWaterPos.xz);
         vec3 shallowCol = vec3(0.05, 0.78, 0.92);
         vec3 deepCol = vec3(0.01, 0.35, 0.65);
         diffuseColor.rgb = mix(shallowCol, deepCol, smoothstep(650.0, 1480.0, radialDist));
         float foam = smoothstep(0.58, 0.92, wavePattern);
         diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.98, 1.0), foam * 0.42);
         diffuseColor.rgb += vec3(1.0, 0.98, 0.88) * shimmer * 0.28;`
      )
      .replace(
        '#include <dithering_fragment>',
        `vec3 viewDirW = normalize(vViewPosition);
         float waterFresnel = pow(1.0 - clamp(dot(normal, viewDirW), 0.0, 1.0), 3.2);
         gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.68, 0.92, 1.0), waterFresnel * 0.48);
         #include <dithering_fragment>`
      );
  };
  mat.customProgramCacheKey = () => 'aaa_animated_water_v4';
  return mat;
}

export function createSkyDomeRig(): { mesh: THREE.Mesh; uniforms: SkyDomeUniforms } {
  const geo = new THREE.SphereGeometry(4200, 32, 20);
  const uniforms: SkyDomeUniforms = {
    uTopColor: { value: new THREE.Color('#0369A1') },
    uMidColor: { value: new THREE.Color('#0EA5E9') },
    uHorizonColor: { value: new THREE.Color('#BAE6FD') },
    uSunDir: { value: new THREE.Vector3(0.55, 0.62, 0.45).normalize() },
  };
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: `
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      varying vec3 vLocalPos;
      void main() {
        float h = clamp(vLocalPos.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.38, h));
        col = mix(col, uTopColor, smoothstep(0.38, 0.92, h));
        float sunDot = max(dot(normalize(vLocalPos), uSunDir), 0.0);
        col += vec3(1.0, 0.95, 0.72) * pow(sunDot, 48.0) * 1.25;
        col += vec3(1.0, 0.88, 0.56) * pow(sunDot, 8.0) * 0.28;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return { mesh: new THREE.Mesh(geo, mat), uniforms };
}

export function createSkyDome(): THREE.Mesh {
  return createSkyDomeRig().mesh;
}

export function createProceduralBuildTexture(kind: 'wood' | 'stone' | 'metal', maxAnisotropy = 4): THREE.CanvasTexture {
  if (kind === 'wood') {
    return createWoodPBR(maxAnisotropy).map;
  }
  if (kind === 'metal') {
    return createMetalPBR(maxAnisotropy).map;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#64748B';
  ctx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 4; row++) {
    const y = row * 64;
    const offset = (row % 2) * 42;
    for (let col = -1; col < 4; col++) {
      const x = col * 85 + offset;
      ctx.fillStyle = (row + col) % 2 === 0 ? '#94A3B8' : '#788598';
      ctx.fillRect(x + 3, y + 3, 79, 58);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 2, y + 2, 81, 60);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
