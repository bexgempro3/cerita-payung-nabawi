import * as THREE from "three";
import { PALETTE, clamp, lerp, smoothstep } from "./palette.js";

const W = 1280;
const H = 720;

export function parseVtt(text) {
  const blocks = String(text || "").replace(/\r/g, "").split(/\n\s*\n/);
  const cues = [];
  const toSec = (ts) => {
    const m = ts.trim().match(/(?:(\d+):)?(\d{2}):(\d{2})[.,](\d{3})/);
    if (!m) return 0;
    return Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000;
  };
  for (const b of blocks) {
    const lines = b.split("\n").map((s) => s.trim()).filter(Boolean);
    const arrow = lines.find((l) => l.includes("-->"));
    if (!arrow) continue;
    const [a, c] = arrow.split("-->");
    const txt = lines.slice(lines.indexOf(arrow) + 1).join(" ").trim();
    if (!txt) continue;
    cues.push({ start: toSec(a), end: toSec(c), text: txt });
  }
  return cues;
}

function projectPoint(worldVec, camera) {
  const v = worldVec.clone().project(camera);
  if (v.z > 1 || v.z < -1) return null;
  return {
    x: (v.x * 0.5 + 0.5) * W,
    y: (-v.y * 0.5 + 0.5) * H,
  };
}

function drawRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawCallout(ctx, anchor, label, sublabel, alpha, { offsetX = 76, offsetY = -44, accent = PALETTE.hudAccent } = {}) {
  if (!anchor || alpha <= 0.02) return;
  if (anchor.x < 40 || anchor.x > W - 40 || anchor.y < 40 || anchor.y > H - 110) return;

  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);

  const elbowX = clamp(anchor.x + offsetX * 0.45, 70, W - 210);
  const elbowY = clamp(anchor.y + offsetY, 55, H - 150);
  const endX = clamp(anchor.x + offsetX, 80, W - 220);

  // Anchor dot
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(anchor.x, anchor.y, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,249,238,0.85)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(anchor.x, anchor.y, 7.5, 0, Math.PI * 2);
  ctx.stroke();

  // 45deg architectural leader line
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(anchor.x, anchor.y);
  ctx.lineTo(elbowX, elbowY);
  ctx.lineTo(endX, elbowY);
  ctx.stroke();

  // Label badge
  ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
  const w1 = ctx.measureText(label).width;
  ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
  const w2 = sublabel ? ctx.measureText(sublabel).width : 0;
  const boxW = Math.max(w1, w2) + 22;
  const boxH = sublabel ? 44 : 28;
  const dirRight = offsetX >= 0;
  const bx = dirRight ? endX : endX - boxW;
  const by = elbowY - boxH * 0.5;

  drawRoundRect(ctx, bx, by, boxW, boxH, 5);
  ctx.fillStyle = PALETTE.hudBg;
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(label, bx + 11, by + 7);

  if (sublabel) {
    ctx.fillStyle = accent;
    ctx.font = '500 11.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(sublabel, bx + 11, by + 24);
  }
  ctx.restore();
}

export function createOverlay2D(canvas, vttCues) {
  const ctx = canvas.getContext("2d");
  const pTmp = new THREE.Vector3();

  function draw(state, camera) {
    const t = state.time;
    ctx.clearRect(0, 0, W, H);

    // Subtle architectural framing ticks at corners
    ctx.save();
    ctx.strokeStyle = "rgba(212, 175, 99, 0.34)";
    ctx.lineWidth = 1.25;
    const m = 28;
    const tick = 16;
    const corners = [
      [m, m, 1, 1],
      [W - m, m, -1, 1],
      [m, H - m, 1, -1],
      [W - m, H - m, -1, -1],
    ];
    for (const [cx, cy, sx, sy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx + sx * tick, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + sy * tick);
      ctx.stroke();
    }
    ctx.restore();

    // 1. Opening Title Card (0.45s .. 5.2s) in upper-left safe zone (zero collision with bottom subtitles)
    if (t >= 0.35 && t <= 5.5) {
      const aIn = smoothstep(0.35, 1.15, t);
      const aOut = 1.0 - smoothstep(4.3, 5.4, t);
      const alpha = aIn * aOut;
      if (alpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = alpha;
        // Soft localized backdrop scrim for guaranteed contrast against bright sky/marble
        const grad = ctx.createLinearGradient(44, 48, 560, 48);
        grad.addColorStop(0, "rgba(18, 22, 32, 0.72)");
        grad.addColorStop(0.8, "rgba(18, 22, 32, 0.42)");
        grad.addColorStop(1, "rgba(18, 22, 32, 0)");
        drawRoundRect(ctx, 48, 46, 510, 96, 6);
        ctx.fillStyle = grad;
        ctx.fill();

        ctx.fillStyle = PALETTE.hudAccent;
        ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.fillText("MASJID NABAWI  ·  MADINAH", 66, 60);

        const ruleW = 360 * smoothstep(0.5, 1.5, t);
        ctx.strokeStyle = PALETTE.hudAccent;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(66, 80);
        ctx.lineTo(66 + ruleW, 80);
        ctx.stroke();

        ctx.fillStyle = PALETTE.hudText;
        ctx.font = '600 28px "Cinzel", serif';
        ctx.fillText("DI BAWAH TEDUH 250 PAYUNG", 66, 90);
        ctx.restore();
      }
    }

    // 2. Context-Aware 3D->2D Engineering Callouts
    // S1-S2: Desert Marble Temperature 45.2°C
    if (t >= 2.2 && t <= 14.5) {
      const a = smoothstep(2.2, 3.0, t) * (1 - smoothstep(13.2, 14.5, t));
      pTmp.set(-2.5, 0.4, 2.5);
      drawCallout(ctx, projectPoint(pTmp, camera), "45.2°C+", "SUHU PELATARAN MARMER", a, {
        offsetX: 82,
        offsetY: -50,
        accent: PALETTE.hudWarm,
      });
    }

    // S3: 1992 Pilot (12) -> 2010 Expansion (250)
    if (t >= 18.2 && t <= 25.5) {
      const a = smoothstep(18.2, 19.0, t) * (1 - smoothstep(24.6, 25.5, t));
      const is250 = t >= 22.4;
      pTmp.set(0, 17.5, 0);
      drawCallout(
        ctx,
        projectPoint(pTmp, camera),
        is250 ? "2010  ·  250 PAYUNG" : "1992  ·  12 PAYUNG AWAL",
        is250 ? "CAKUPAN 143.000 m²" : "RANCANGAN BODO RASCH",
        a,
        { offsetX: -120, offsetY: -45 }
      );
    }

    // S4: Cutaway Mechanical Callouts (40 Ton + Liebherr Hydraulic + PTFE)
    if (t >= 27.6 && t <= 34.4) {
      const a = smoothstep(27.6, 28.4, t) * (1 - smoothstep(33.6, 34.4, t));
      pTmp.set(0.15, 9.8, 0.15);
      drawCallout(ctx, projectPoint(pTmp, camera), "40 TON BAJA", "AKTUATOR HIDROLIK LIEBHERR", a, {
        offsetX: 90,
        offsetY: 36,
      });
      pTmp.set(-1.6, 15.8, 1.5);
      drawCallout(ctx, projectPoint(pTmp, camera), "SERAT KACA PTFE", "MEMBRAN TEFLON TAHAN PANAS", a * smoothstep(29.8, 30.8, t), {
        offsetX: -125,
        offsetY: -36,
      });
    }

    // S5: Sand-Colored Anti-Glare Canopy Material
    if (t >= 36.2 && t <= 43.4) {
      const a = smoothstep(36.2, 37.0, t) * (1 - smoothstep(42.5, 43.4, t));
      pTmp.set(2.4, 14.2, -2.0);
      drawCallout(ctx, projectPoint(pTmp, camera), "KREM PASIR", "ANTI-SILAU · CAHAYA HANGAT", a, {
        offsetX: 85,
        offsetY: -28,
      });
    }

    // S6: Alternating 14.4m vs 15.3m Heights + Overlap Clearance
    if (t >= 45.0 && t <= 55.0) {
      const a = smoothstep(45.0, 45.7, t) * (1 - smoothstep(54.3, 55.0, t));
      pTmp.set(11.4, 14.45, 0);
      drawCallout(ctx, projectPoint(pTmp, camera), "14.4 METER", "TINGGI KELOPAK RENDAH", a, {
        offsetX: -145,
        offsetY: 44,
      });
      pTmp.set(13.1, 15.35, 0);
      drawCallout(ctx, projectPoint(pTmp, camera), "15.3 METER", "TINGGI KELOPAK ATAS · CELAH 0.9m", a * smoothstep(45.8, 46.6, t), {
        offsetX: 90,
        offsetY: -55,
      });
    }

    // S7: Morning Synchronized Bloom & 8°C Cooling Drop
    if (t >= 58.6 && t <= 64.4) {
      const a = smoothstep(58.6, 59.5, t) * (1 - smoothstep(63.6, 64.4, t));
      const coolU = smoothstep(59.6, 63.0, t);
      const deg = Math.round(lerp(45, 37, coolU));
      pTmp.set(0, 5.65, 0);
      drawCallout(ctx, projectPoint(pTmp, camera), `SUHU ${deg}°C  (-8°C)`, "MEKAR 3 MENIT · KABUT PENYEJUK", a, {
        offsetX: 95,
        offsetY: -45,
        accent: PALETTE.hudCool,
      });
    }

    // 3. VTT Subtitles in Bottom Safe Pill
    const activeCue = vttCues.find((c) => t >= c.start && t <= c.end + 0.12);
    if (activeCue) {
      const fadeInC = smoothstep(activeCue.start, activeCue.start + 0.12, t);
      const fadeOutC = 1.0 - smoothstep(activeCue.end - 0.05, activeCue.end + 0.12, t);
      const cAlpha = clamp(fadeInC * fadeOutC, 0, 1);

      ctx.save();
      ctx.globalAlpha = cAlpha;
      ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      // Word-wrap neatly within 820px max width
      const words = activeCue.text.split(/\s+/);
      const lines = [];
      let cur = "";
      for (const w of words) {
        const next = cur ? `${cur} ${w}` : w;
        if (ctx.measureText(next).width > 780 && cur) {
          lines.push(cur);
          cur = w;
        } else {
          cur = next;
        }
      }
      if (cur) lines.push(cur);

      const lineH = 28;
      const maxW = Math.max(...lines.map((l) => ctx.measureText(l).width));
      const padX = 24;
      const padY = 12;
      const boxW = maxW + padX * 2;
      const boxH = lines.length * lineH + padY * 1.4;
      const cx = W / 2;
      const cy = H - 48 - boxH / 2;

      drawRoundRect(ctx, cx - boxW / 2, cy - boxH / 2, boxW, boxH, 8);
      ctx.fillStyle = PALETTE.hudBg;
      ctx.fill();
      ctx.strokeStyle = PALETTE.hudBorder;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = PALETTE.hudText;
      const startY = cy - ((lines.length - 1) * lineH) / 2;
      lines.forEach((l, idx) => {
        ctx.fillText(l, cx, startY + idx * lineH);
      });
      ctx.restore();
    }

    // 4. Clean Fade In / Fade Out Veil
    if (state.fadeAlpha > 0.005) {
      ctx.save();
      ctx.fillStyle = `rgba(14, 16, 24, ${clamp(state.fadeAlpha, 0, 1)})`;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  return { draw };
}
