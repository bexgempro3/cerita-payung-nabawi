export const PALETTE = {
  skyNoonTop: "#9AB6D6",
  skyNoonHorizon: "#EAD4AC",
  skyGoldenTop: "#4B6A9C",
  skyGoldenHorizon: "#E89957",
  skyTwilightTop: "#131D3A",
  skyTwilightHorizon: "#B8663D",

  marbleBase: "#F2ECE1",
  marbleVein: "#D7CFC2",
  marbleBrassInlay: "#C99A3B",

  sandstone: "#DEC9A4",
  sandstoneDark: "#B9A079",
  emeraldDome: "#1D6B4B",
  emeraldHighlight: "#2F8A64",
  brassGold: "#C99A3B",
  brassBright: "#E7C16B",

  ptfeSand: "#E7D3AE",
  ptfeBacklit: "#FFE2AD",
  mosaicWarm: "#C8B594",
  mosaicAccent: "#9E7E4E",
  steelArm: "#6D747E",
  chromePiston: "#D8DFE8",
  darkAnchor: "#1D1B22",

  hudBg: "rgba(16, 20, 30, 0.78)",
  hudBorder: "rgba(212, 175, 99, 0.55)",
  hudText: "#FFF9EE",
  hudAccent: "#E2BA64",
  hudCool: "#8DD4E8",
  hudWarm: "#FF9F5A",
};

export const DIMS = {
  gridPitch: 24.5,
  openSpan: 25.5,
  halfSpan: 12.75,
  closedHeight: 21.7,
  openRimLow: 14.4,
  openRimHigh: 15.3,
  tierDelta: 0.9,
  plinthRadius: 1.62,
  plinthHeight: 1.05,
  mastRadius: 0.52,
  mastTopY: 17.6,
  plazaSize: 300,
  colonnadeZ: -58.0,
};

export function groundY(_x, _z) {
  return 0.0;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, u) => a + (b - a) * u;
export const smoothstep = (e0, e1, x) => {
  const u = clamp((x - e0) / Math.max(1e-6, e1 - e0), 0, 1);
  return u * u * (3 - 2 * u);
};
export const smootherstep = (e0, e1, x) => {
  const u = clamp((x - e0) / Math.max(1e-6, e1 - e0), 0, 1);
  return u * u * u * (u * (u * 6 - 15) + 10);
};
