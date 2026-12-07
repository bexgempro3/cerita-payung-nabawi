import * as THREE from "three";
import { mulberry32, PALETTE } from "./palette.js";

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")];
}

function finalizeTexture(canvas, { repeatX = 1, repeatY = 1, srgb = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createMarbleMaps() {
  const S = 1024;
  const rng = mulberry32(101);
  const [albedoC, aCtx] = makeCanvas(S, S);
  const [roughC, rCtx] = makeCanvas(S, S);
  const [bumpC, bCtx] = makeCanvas(S, S);

  aCtx.fillStyle = PALETTE.marbleBase;
  aCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = "#484848"; // ~0.28 roughness base
  rCtx.fillRect(0, 0, S, S);
  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, S, S);

  // Subtle multi-slab tonal modulation (4x4 tiles per 10m block)
  const tiles = 4;
  const step = S / tiles;
  for (let gy = 0; gy < tiles; gy++) {
    for (let gx = 0; gx < tiles; gx++) {
      const shade = Math.floor(238 + (rng() - 0.5) * 10);
      aCtx.fillStyle = `rgb(${shade}, ${shade - 4}, ${shade - 12})`;
      aCtx.fillRect(gx * step + 2, gy * step + 2, step - 4, step - 4);
      const rVal = Math.floor(58 + rng() * 24);
      rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      rCtx.fillRect(gx * step + 2, gy * step + 2, step - 4, step - 4);
    }
  }

  // Organic calcite veins
  for (let i = 0; i < 65; i++) {
    let x = rng() * S;
    let y = rng() * S;
    let ang = rng() * Math.PI * 2;
    aCtx.strokeStyle = `rgba(195, 184, 168, ${0.12 + rng() * 0.14})`;
    aCtx.lineWidth = 0.8 + rng() * 2.2;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    for (let s = 0; s < 14; s++) {
      ang += (rng() - 0.5) * 0.7;
      x += Math.cos(ang) * 18;
      y += Math.sin(ang) * 18;
      aCtx.lineTo(x, y);
    }
    aCtx.stroke();
  }

  // Tile grout seams + fine brass 8-point star inlays at intersections
  aCtx.strokeStyle = "#C9C0B0";
  aCtx.lineWidth = 3;
  rCtx.strokeStyle = "#C8C8C8";
  rCtx.lineWidth = 4;
  bCtx.strokeStyle = "#484848";
  bCtx.lineWidth = 4;

  for (let i = 0; i <= tiles; i++) {
    const p = i * step;
    for (const ctx of [aCtx, rCtx, bCtx]) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, S);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(S, p);
      ctx.stroke();
    }
  }

  // Geometric brass star medallions at tile centers
  for (let gy = 0; gy < tiles; gy++) {
    for (let gx = 0; gx < tiles; gx++) {
      if ((gx + gy) % 2 !== 0) continue;
      const cx = (gx + 0.5) * step;
      const cy = (gy + 0.5) * step;
      const rOut = 20;
      const rIn = 8;
      aCtx.save();
      aCtx.translate(cx, cy);
      aCtx.fillStyle = "#C9A14A";
      aCtx.strokeStyle = "#9C7830";
      aCtx.lineWidth = 1.5;
      aCtx.beginPath();
      for (let k = 0; k < 16; k++) {
        const rad = k % 2 === 0 ? rOut : rIn;
        const ang = (k * Math.PI) / 8;
        if (k === 0) aCtx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        else aCtx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      }
      aCtx.closePath();
      aCtx.fill();
      aCtx.stroke();
      aCtx.restore();

      rCtx.save();
      rCtx.translate(cx, cy);
      rCtx.fillStyle = "#343434";
      rCtx.beginPath();
      rCtx.arc(0, 0, rOut, 0, Math.PI * 2);
      rCtx.fill();
      rCtx.restore();
    }
  }

  return {
    map: finalizeTexture(albedoC, { repeatX: 28, repeatY: 28, srgb: true }),
    roughnessMap: finalizeTexture(roughC, { repeatX: 28, repeatY: 28, srgb: false }),
    bumpMap: finalizeTexture(bumpC, { repeatX: 28, repeatY: 28, srgb: false }),
  };
}

export function createPtfeMaps() {
  const S = 512;
  const rng = mulberry32(202);
  const [albedoC, aCtx] = makeCanvas(S, S);
  const [bumpC, bCtx] = makeCanvas(S, S);
  const [roughC, rCtx] = makeCanvas(S, S);

  aCtx.fillStyle = PALETTE.ptfeSand;
  aCtx.fillRect(0, 0, S, S);
  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = "#949494"; // ~0.58 roughness
  rCtx.fillRect(0, 0, S, S);

  // Subtle woven PTFE fiberglass cross-hatch
  aCtx.strokeStyle = "rgba(212, 189, 148, 0.28)";
  bCtx.strokeStyle = "rgba(150, 150, 150, 0.35)";
  aCtx.lineWidth = 1;
  bCtx.lineWidth = 1;
  for (let i = 0; i < S; i += 6) {
    aCtx.beginPath();
    aCtx.moveTo(i, 0);
    aCtx.lineTo(i, S);
    aCtx.stroke();
    aCtx.beginPath();
    aCtx.moveTo(0, i);
    aCtx.lineTo(S, i);
    aCtx.stroke();
    bCtx.beginPath();
    bCtx.moveTo(i, 0);
    bCtx.lineTo(i, S);
    bCtx.stroke();
  }

  // Welded structural panel seams & Islamic geometric inner emblem line
  aCtx.strokeStyle = "rgba(176, 150, 108, 0.48)";
  aCtx.lineWidth = 2.4;
  bCtx.strokeStyle = "#A8A8A8";
  bCtx.lineWidth = 3;
  for (let y = 64; y < S; y += 64) {
    aCtx.beginPath();
    aCtx.moveTo(0, y);
    aCtx.lineTo(S, y);
    aCtx.stroke();
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(S, y);
    bCtx.stroke();
  }

  // Subtle organic sand-tint variation
  for (let i = 0; i < 400; i++) {
    const x = rng() * S;
    const y = rng() * S;
    aCtx.fillStyle = rng() > 0.5 ? "rgba(255,244,224,0.08)" : "rgba(198,173,130,0.08)";
    aCtx.fillRect(x, y, 16, 16);
  }

  return {
    map: finalizeTexture(albedoC, { repeatX: 2, repeatY: 2, srgb: true }),
    bumpMap: finalizeTexture(bumpC, { repeatX: 2, repeatY: 2, srgb: false }),
    roughnessMap: finalizeTexture(roughC, { repeatX: 2, repeatY: 2, srgb: false }),
  };
}

export function createMosaicMaps() {
  const S = 512;
  const rng = mulberry32(303);
  const [albedoC, aCtx] = makeCanvas(S, S);
  const [bumpC, bCtx] = makeCanvas(S, S);
  const [roughC, rCtx] = makeCanvas(S, S);

  aCtx.fillStyle = "#BFA882";
  aCtx.fillRect(0, 0, S, S);
  bCtx.fillStyle = "#505050";
  bCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = "#303030";
  rCtx.fillRect(0, 0, S, S);

  const cell = 16;
  for (let y = 0; y < S; y += cell) {
    for (let x = 0; x < S; x += cell) {
      const band = Math.floor(y / 64) % 4;
      const isBorder = band === 0 || band === 3;
      const alt = ((x / cell + y / cell) & 1) === 0;
      let col = alt ? "#D6C5A7" : "#C5B08B";
      if (isBorder) col = alt ? "#C99A3B" : "#7F6235";
      if (band === 2 && (x / cell) % 4 === 0) col = "#256C4F";
      aCtx.fillStyle = col;
      aCtx.fillRect(x + 1, y + 1, cell - 2, cell - 2);

      bCtx.fillStyle = "#A0A0A0";
      bCtx.fillRect(x + 1, y + 1, cell - 2, cell - 2);

      const rv = isBorder ? 38 : Math.floor(42 + rng() * 18);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
    }
  }

  return {
    map: finalizeTexture(albedoC, { repeatX: 1, repeatY: 3, srgb: true }),
    bumpMap: finalizeTexture(bumpC, { repeatX: 1, repeatY: 3, srgb: false }),
    roughnessMap: finalizeTexture(roughC, { repeatX: 1, repeatY: 3, srgb: false }),
  };
}

export function createSandstoneMaps() {
  const S = 512;
  const rng = mulberry32(404);
  const [albedoC, aCtx] = makeCanvas(S, S);
  const [bumpC, bCtx] = makeCanvas(S, S);

  aCtx.fillStyle = PALETTE.sandstone;
  aCtx.fillRect(0, 0, S, S);
  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, S, S);

  const rowH = 32;
  for (let r = 0; r < S / rowH; r++) {
    const y = r * rowH;
    const offset = (r % 2) * 32;
    for (let x = -32; x < S; x += 64) {
      const tone = Math.floor(210 + (rng() - 0.5) * 18);
      aCtx.fillStyle = `rgb(${tone}, ${tone - 18}, ${tone - 44})`;
      aCtx.fillRect(x + offset + 1, y + 1, 62, rowH - 2);
      bCtx.fillStyle = "#909090";
      bCtx.fillRect(x + offset + 1, y + 1, 62, rowH - 2);
    }
  }

  for (let i = 0; i < 600; i++) {
    aCtx.fillStyle = rng() > 0.5 ? "rgba(255,248,230,0.09)" : "rgba(130,104,68,0.08)";
    aCtx.fillRect(rng() * S, rng() * S, 6 + rng() * 14, 2 + rng() * 4);
  }

  return {
    map: finalizeTexture(albedoC, { repeatX: 4, repeatY: 2, srgb: true }),
    bumpMap: finalizeTexture(bumpC, { repeatX: 4, repeatY: 2, srgb: false }),
  };
}

export function createParticleTexture() {
  const S = 128;
  const [c, ctx] = makeCanvas(S, S);
  const grad = ctx.createRadialGradient(S / 2, S / 2, 2, S / 2, S / 2, S / 2);
  grad.addColorStop(0, "rgba(255,255,255,0.95)");
  grad.addColorStop(0.35, "rgba(255,255,255,0.48)");
  grad.addColorStop(0.72, "rgba(255,255,255,0.12)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
