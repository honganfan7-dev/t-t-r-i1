import * as THREE from 'three';

export interface ProceduralTexturePack {
  grassMap: THREE.CanvasTexture;
  forestFloorMap: THREE.CanvasTexture;
  dirtTrailMap: THREE.CanvasTexture;
  cobbleMap: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  caveStoneMap: THREE.CanvasTexture;
  bumpNoiseMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function hash01(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function paintTileableBlob(
  ctx: CanvasRenderingContext2D,
  size: number,
  x: number,
  y: number,
  radius: number,
  innerColor: string,
  outerColor: string
): void {
  const offsetsX = x < radius ? [0, size] : x > size - radius ? [0, -size] : [0];
  const offsetsY = y < radius ? [0, size] : y > size - radius ? [0, -size] : [0];
  for (const ox of offsetsX) {
    for (const oy of offsetsY) {
      const cx = x + ox;
      const cy = y + oy;
      const g = ctx.createRadialGradient(cx, cy, radius * 0.12, cx, cy, radius);
      g.addColorStop(0, innerColor);
      g.addColorStop(1, outerColor);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function configureColorTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  maxAniso: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTexturePack(maxAnisotropy: number): ProceduralTexturePack {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  // 1. Painterly Meadow Grass (Haven Village) - 512x512 seamless
  const [grassC, gCtx] = makeCanvas(512);
  gCtx.fillStyle = '#5fa362';
  gCtx.fillRect(0, 0, 512, 512);
  const grassBlobs = [
    ['rgba(74, 138, 79, 0.34)', 'rgba(74, 138, 79, 0)'],
    ['rgba(116, 189, 108, 0.32)', 'rgba(116, 189, 108, 0)'],
    ['rgba(134, 198, 114, 0.24)', 'rgba(134, 198, 114, 0)'],
    ['rgba(82, 150, 88, 0.28)', 'rgba(82, 150, 88, 0)'],
  ] as const;
  for (let i = 0; i < 160; i++) {
    const px = hash01(i * 1.13 + 3) * 512;
    const py = hash01(i * 2.41 + 9) * 512;
    const rad = 22 + hash01(i * 3.77) * 44;
    const [inner, outer] = grassBlobs[i % grassBlobs.length];
    paintTileableBlob(gCtx, 512, px, py, rad, inner, outer);
  }
  // Soft grass blade tufts & tiny clover dots
  gCtx.lineCap = 'round';
  for (let i = 0; i < 520; i++) {
    const px = hash01(i * 4.31 + 17) * 512;
    const py = hash01(i * 5.91 + 29) * 512;
    const h = 4 + hash01(i * 2.13) * 6;
    const lean = (hash01(i * 7.11) - 0.5) * 4;
    gCtx.strokeStyle = i % 3 === 0 ? 'rgba(148, 212, 128, 0.42)' : 'rgba(63, 122, 68, 0.38)';
    gCtx.lineWidth = 1.4;
    gCtx.beginPath();
    gCtx.moveTo(px, py);
    gCtx.quadraticCurveTo(px + lean * 0.5, py - h * 0.6, px + lean, py - h);
    gCtx.stroke();
  }
  const grassMap = configureColorTexture(grassC, 12, 12, aniso);

  // 2. Mossy Forest Floor (Whispering Forest) - 512x512 seamless
  const [forestC, fCtx] = makeCanvas(512);
  fCtx.fillStyle = '#3b734f';
  fCtx.fillRect(0, 0, 512, 512);
  const forestBlobs = [
    ['rgba(40, 86, 58, 0.38)', 'rgba(40, 86, 58, 0)'],
    ['rgba(78, 142, 93, 0.30)', 'rgba(78, 142, 93, 0)'],
    ['rgba(94, 152, 96, 0.22)', 'rgba(94, 152, 96, 0)'],
    ['rgba(52, 102, 72, 0.30)', 'rgba(52, 102, 72, 0)'],
  ] as const;
  for (let i = 0; i < 180; i++) {
    const px = hash01(i * 1.71 + 11) * 512;
    const py = hash01(i * 3.19 + 5) * 512;
    const rad = 24 + hash01(i * 4.53) * 46;
    const [inner, outer] = forestBlobs[i % forestBlobs.length];
    paintTileableBlob(fCtx, 512, px, py, rad, inner, outer);
  }
  for (let i = 0; i < 420; i++) {
    const px = hash01(i * 6.13 + 7) * 512;
    const py = hash01(i * 8.47 + 19) * 512;
    fCtx.fillStyle =
      i % 7 === 0
        ? 'rgba(136, 178, 104, 0.32)'
        : i % 5 === 0
        ? 'rgba(116, 98, 68, 0.24)'
        : 'rgba(34, 72, 48, 0.32)';
    fCtx.beginPath();
    fCtx.ellipse(px, py, 2.5 + (i % 4), 1.4 + (i % 3), (i % 6) * 0.5, 0, Math.PI * 2);
    fCtx.fill();
  }
  const forestFloorMap = configureColorTexture(forestC, 14, 14, aniso);

  // 3. Soft Forest Dirt Trail - 512x512 seamless
  const [dirtC, dCtx] = makeCanvas(512);
  dCtx.fillStyle = '#9c8362';
  dCtx.fillRect(0, 0, 512, 512);
  const dirtBlobs = [
    ['rgba(176, 150, 114, 0.34)', 'rgba(176, 150, 114, 0)'],
    ['rgba(130, 106, 76, 0.34)', 'rgba(130, 106, 76, 0)'],
    ['rgba(146, 126, 94, 0.26)', 'rgba(146, 126, 94, 0)'],
  ] as const;
  for (let i = 0; i < 150; i++) {
    const px = hash01(i * 2.27 + 4) * 512;
    const py = hash01(i * 3.83 + 12) * 512;
    const rad = 20 + hash01(i * 5.17) * 40;
    const [inner, outer] = dirtBlobs[i % dirtBlobs.length];
    paintTileableBlob(dCtx, 512, px, py, rad, inner, outer);
  }
  for (let i = 0; i < 240; i++) {
    const px = hash01(i * 7.41 + 2) * 512;
    const py = hash01(i * 9.13 + 8) * 512;
    dCtx.fillStyle = i % 3 === 0 ? 'rgba(196, 178, 148, 0.36)' : 'rgba(114, 94, 70, 0.32)';
    dCtx.beginPath();
    dCtx.ellipse(px, py, 2 + (i % 4), 1.5 + (i % 3), (i % 5) * 0.4, 0, Math.PI * 2);
    dCtx.fill();
  }
  const dirtTrailMap = configureColorTexture(dirtC, 8, 2, aniso);

  // 4. Sculpted Warm Cream & Sandstone Cobblestone - 512x512
  const [cobbleC, cCtx] = makeCanvas(512);
  cCtx.fillStyle = '#8e7d67';
  cCtx.fillRect(0, 0, 512, 512);
  const stonePalette = ['#dfd2bc', '#d3c2a6', '#c8b698', '#e6dcc9'];
  const rows = 8;
  const cols = 8;
  const cellW = 512 / cols;
  const cellH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cellW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const idx = r * cols + c + 10;
      const sx = c * cellW + offset + 4;
      const sy = r * cellH + 4;
      const sw = cellW - 8;
      const sh = cellH - 8;
      // Soft mortar bevel shadow
      cCtx.fillStyle = 'rgba(64, 52, 38, 0.28)';
      cCtx.beginPath();
      cCtx.roundRect(sx + 1.5, sy + 2.5, sw, sh, 12);
      cCtx.fill();
      // Main rounded flagstone
      cCtx.fillStyle = stonePalette[Math.abs(idx) % stonePalette.length];
      cCtx.beginPath();
      cCtx.roundRect(sx, sy, sw, sh, 12);
      cCtx.fill();
      // Subtle top highlight
      cCtx.strokeStyle = 'rgba(255, 250, 238, 0.38)';
      cCtx.lineWidth = 2;
      cCtx.beginPath();
      cCtx.roundRect(sx + 2, sy + 2, sw - 4, sh - 4, 10);
      cCtx.stroke();
    }
  }
  const cobbleMap = configureColorTexture(cobbleC, 4, 4, aniso);

  // 5. Stylized Wood Grain
  const [woodC, wCtx] = makeCanvas(256);
  wCtx.fillStyle = '#8b5e3c';
  wCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    wCtx.fillStyle = y % 64 === 0 ? '#7d5333' : '#966743';
    wCtx.fillRect(0, y, 256, 30);
    wCtx.fillStyle = '#5e3c23';
    wCtx.fillRect(0, y + 30, 256, 2);
  }
  const woodMap = configureColorTexture(woodC, 2, 2, aniso);

  // 6. Bioluminescent Cavern Stone (Crystal Cave) - 512x512 seamless
  const [caveC, cvCtx] = makeCanvas(512);
  cvCtx.fillStyle = '#2d3c52';
  cvCtx.fillRect(0, 0, 512, 512);
  const caveBlobs = [
    ['rgba(34, 46, 65, 0.42)', 'rgba(34, 46, 65, 0)'],
    ['rgba(62, 82, 110, 0.34)', 'rgba(62, 82, 110, 0)'],
    ['rgba(52, 92, 122, 0.24)', 'rgba(52, 92, 122, 0)'],
    ['rgba(78, 178, 214, 0.13)', 'rgba(78, 178, 214, 0)'],
  ] as const;
  for (let i = 0; i < 165; i++) {
    const px = hash01(i * 1.91 + 13) * 512;
    const py = hash01(i * 2.83 + 21) * 512;
    const rad = 24 + hash01(i * 4.07) * 50;
    const [inner, outer] = caveBlobs[i % caveBlobs.length];
    paintTileableBlob(cvCtx, 512, px, py, rad, inner, outer);
  }
  // Subtle mineral hairline veins & crystal speckles
  cvCtx.lineCap = 'round';
  for (let i = 0; i < 65; i++) {
    const sx = hash01(i * 3.31 + 1) * 512;
    const sy = hash01(i * 5.71 + 6) * 512;
    const ang = hash01(i * 2.11) * Math.PI * 2;
    const len = 18 + hash01(i * 4.77) * 30;
    cvCtx.strokeStyle =
      i % 4 === 0 ? 'rgba(116, 224, 255, 0.22)' : 'rgba(26, 35, 50, 0.28)';
    cvCtx.lineWidth = i % 4 === 0 ? 1.5 : 1.2;
    cvCtx.beginPath();
    cvCtx.moveTo(sx, sy);
    cvCtx.quadraticCurveTo(
      sx + Math.cos(ang + 0.3) * len * 0.5,
      sy + Math.sin(ang + 0.3) * len * 0.5,
      sx + Math.cos(ang) * len,
      sy + Math.sin(ang) * len
    );
    cvCtx.stroke();
  }
  const caveStoneMap = configureColorTexture(caveC, 9, 9, aniso);

  // 7. Smooth Linear Bump Relief Map (never SRGBColorSpace)
  const [bumpC, bCtx] = makeCanvas(256);
  const imgData = bCtx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    const u = (y / 256) * Math.PI * 2;
    for (let x = 0; x < 256; x++) {
      const v = (x / 256) * Math.PI * 2;
      // Tileable smooth multi-octave wave height
      const w1 = Math.sin(u * 3 + Math.cos(v * 2)) * 0.45;
      const w2 = Math.cos(v * 5 - Math.sin(u * 4)) * 0.3;
      const w3 = Math.sin((u + v) * 8) * 0.15;
      const n = Math.round(128 + (w1 + w2 + w3) * 26);
      const idx = (y * 256 + x) * 4;
      imgData.data[idx] = n;
      imgData.data[idx + 1] = n;
      imgData.data[idx + 2] = n;
      imgData.data[idx + 3] = 255;
    }
  }
  bCtx.putImageData(imgData, 0, 0);
  const bumpNoiseMap = new THREE.CanvasTexture(bumpC);
  bumpNoiseMap.colorSpace = THREE.NoColorSpace;
  bumpNoiseMap.wrapS = THREE.RepeatWrapping;
  bumpNoiseMap.wrapT = THREE.RepeatWrapping;
  bumpNoiseMap.repeat.set(8, 8);
  bumpNoiseMap.anisotropy = aniso;
  bumpNoiseMap.needsUpdate = true;

  // 8. Radial Soft Contact Shadow Map
  const [shadowC, sCtx] = makeCanvas(128);
  const grad = sCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(12, 22, 16, 0.55)');
  grad.addColorStop(0.55, 'rgba(12, 22, 16, 0.22)');
  grad.addColorStop(1, 'rgba(12, 22, 16, 0)');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(shadowC);
  contactShadowMap.needsUpdate = true;

  return {
    grassMap,
    forestFloorMap,
    dirtTrailMap,
    cobbleMap,
    woodMap,
    caveStoneMap,
    bumpNoiseMap,
    contactShadowMap,
    dispose: () => {
      grassMap.dispose();
      forestFloorMap.dispose();
      dirtTrailMap.dispose();
      cobbleMap.dispose();
      woodMap.dispose();
      caveStoneMap.dispose();
      bumpNoiseMap.dispose();
      contactShadowMap.dispose();
    },
  };
}
