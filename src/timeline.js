import { DIMS, PALETTE, clamp, lerp, smoothstep, smootherstep } from "./palette.js";

export const DUR = 77.5;

export const EV = [
  { t: 0.0, type: "scene_s1_heat", v: 0.8, pan: 0.0 },
  { t: 0.55, type: "title_in", v: 0.75, pan: -0.1 },
  { t: 8.2, type: "scene_s2_crowd", v: 0.85, pan: 0.0 },
  { t: 16.4, type: "scene_s3_1992", v: 0.8, pan: 0.0 },
  { t: 19.1, type: "pilot_12_open", v: 0.85, pan: -0.2 },
  { t: 22.8, type: "array_expand_250", v: 0.95, pan: 0.2 },
  { t: 26.2, type: "scene_s4_xray", v: 0.85, pan: 0.0 },
  { t: 27.6, type: "casing_open", v: 0.9, pan: 0.1 },
  { t: 29.8, type: "hydraulic_actuate", v: 0.95, pan: 0.08 },
  { t: 34.8, type: "scene_s5_ptfe", v: 0.8, pan: 0.0 },
  { t: 38.4, type: "fabric_tension", v: 0.88, pan: -0.15 },
  { t: 44.1, type: "scene_s6_heights", v: 0.85, pan: 0.0 },
  { t: 47.4, type: "canopy_lock", v: 0.88, pan: -0.25 },
  { t: 50.8, type: "overlap_pass", v: 0.92, pan: 0.25 },
  { t: 55.6, type: "scene_s7_bloom_wave", v: 1.0, pan: 0.0 },
  { t: 57.2, type: "bloom_wave_ring", v: 0.82, pan: -0.35 },
  { t: 59.0, type: "bloom_wave_ring", v: 0.86, pan: 0.35 },
  { t: 60.4, type: "mist_spray", v: 0.95, pan: 0.0 },
  { t: 62.0, type: "shade_wash", v: 0.85, pan: 0.1 },
  { t: 64.9, type: "scene_s8_twilight", v: 0.85, pan: 0.0 },
  { t: 67.6, type: "canopy_fold", v: 0.9, pan: 0.0 },
  { t: 70.8, type: "lantern_glow", v: 0.8, pan: 0.0 },
];

function lerpVec3(a, b, u) {
  return [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
}

export function getShotState(t) {
  const time = clamp(t, 0, DUR);

  // Camera & Framing across 8 VTT-locked shots
  let camPos = [-13, 2.5, 22];
  let camTarget = [0, 9.0, -18];
  let fov = 50;

  if (time < 8.2) {
    // S1: Low wide glare push along marble toward closed hero pillar
    const u = smootherstep(0, 8.2, time);
    camPos = lerpVec3([-14.5, 2.1, 22.5], [-8.5, 3.2, 16.5], u);
    camTarget = lerpVec3([0.5, 8.2, -16], [0, 9.5, -18], u);
    fov = lerp(52, 48, u);
  } else if (time < 16.4) {
    // S2: Elevated arc watching worshippers stream across bright stone
    const u = smootherstep(8.2, 16.4, time);
    camPos = lerpVec3([-8.5, 3.2, 16.5], [18.5, 7.8, 22.5], u);
    camTarget = lerpVec3([0, 6.5, -15], [-4.0, 3.2, -12], u);
    fov = lerp(46, 39, u);
  } else if (time < 26.2) {
    // S3: Crane up & pull back revealing 12 pilot units -> full 250-unit array
    const u = smootherstep(16.4, 26.2, time);
    camPos = lerpVec3([18.5, 7.8, 22.5], [34.0, 26.5, 58.0], u);
    camTarget = lerpVec3([-4.0, 5.5, -12], [0, 10.5, -8.0], u);
    fov = lerp(39, 36, u);
  } else if (time < 34.8) {
    // S4: Wider 38deg cutaway orbit showing internal piston + sliding collar + unfolding folding arms cleanly
    const u = smootherstep(26.2, 34.8, time);
    const ang = lerp(0.84, 0.28, u);
    const rad = lerp(21.5, 19.0, u);
    camPos = [Math.sin(ang) * rad, lerp(14.5, 13.0, u), Math.cos(ang) * rad];
    camTarget = [0, lerp(13.4, 13.8, u), 0];
    fov = 38;
  } else if (time < 44.1) {
    // S5: Low upward angle beneath translucent sand-toned PTFE canopy
    const u = smootherstep(34.8, 44.1, time);
    camPos = lerpVec3([6.4, 4.6, 10.8], [-5.4, 5.4, 11.6], u);
    camTarget = lerpVec3([0, 14.8, -1.2], [0.5, 14.2, -1.8], u);
    fov = 31;
  } else if (time < 55.2) {
    // S6: Unobstructed side-elevation framing BOTH Hero (14.4m) & Neighbor (15.3m) + overlapping seam + Green Dome
    const u = smootherstep(44.1, 55.2, time);
    camPos = lerpVec3([12.25, 13.4, 24.0], [12.25, 13.8, 22.0], u);
    camTarget = [12.25, 14.3, 0];
    fov = lerp(43, 40, u);
  } else if (time < 64.7) {
    // S7: SIGNATURE SHOT — Crane rise under & out past blooming vaults so crowds, mist plumes, shaded marble & canopy wave ALL read together!
    const u = smootherstep(55.2, 64.7, time);
    camPos = lerpVec3([-8.5, 2.2, 13.8], [-22.0, 9.2, 37.5], u);
    camTarget = lerpVec3([2.0, 8.5, -14.0], [-4.0, 10.6, -24.0], u);
    fov = lerp(49, 44, u);
  } else {
    // S8: Serene pull-back framing closed mosaic pillars + Green Dome against twilight
    const u = smootherstep(64.7, 77.5, time);
    camPos = lerpVec3([-22.0, 9.2, 37.5], [14.5, 11.8, 41.0], u);
    camTarget = lerpVec3([-4.0, 10.6, -24.0], [-10.0, 14.5, -45.0], u);
    fov = lerp(44, 38, u);
  }

  // Umbrella Actuation Choreography per Shot
  let heroOpen = 0;
  let neighborOpen = 0;
  let cutaway = 0;
  let pilot12Glow = 0;

  if (time < 16.4) {
    heroOpen = 0;
    neighborOpen = 0;
  } else if (time < 26.2) {
    // S3: Pilot 12 open gently at 19.1s, outer array follows softly at 22.8s
    const pOpen = smoothstep(19.0, 22.2, time) * 0.62;
    heroOpen = pOpen;
    neighborOpen = pOpen;
    pilot12Glow = Math.sin(smoothstep(18.6, 22.4, time) * Math.PI);
  } else if (time < 34.8) {
    // S4: Hero mast cutaway & hydraulic arm actuation (0.24 -> 0.78) so arms & toggle links visibly spread outside skirt
    cutaway = smoothstep(26.6, 28.0, time) * (1.0 - smoothstep(33.8, 34.8, time));
    heroOpen = lerp(0.24, 0.78, smootherstep(27.5, 33.6, time));
    neighborOpen = 0.0;
  } else if (time < 44.1) {
    // S5: Underside PTFE inspection (0.68 -> 0.92)
    heroOpen = lerp(0.68, 0.92, smootherstep(35.0, 41.0, time));
    neighborOpen = 0.18;
  } else if (time < 55.2) {
    // S6: Hero (14.4m) & Neighbor (15.3m) open fully to demonstrate 0.9m clear overlap
    heroOpen = lerp(0.45, 1.0, smootherstep(45.5, 51.5, time));
    neighborOpen = lerp(0.35, 1.0, smootherstep(46.2, 52.2, time));
  } else if (time < 64.7) {
    // S7: Signature synchronized bloom wave from dawn!
    heroOpen = smootherstep(55.8, 59.8, time);
    neighborOpen = smootherstep(56.2, 60.2, time);
  } else {
    // S8: Twilight / wind-sensor graceful fold back to 21.7m pillars
    const fold = 1.0 - smootherstep(67.2, 73.4, time);
    heroOpen = fold;
    neighborOpen = fold;
  }

  // Ring open curve for 11x11 Plaza Field (ring = 0..7)
  function ringOpen(ring) {
    if (time < 16.4) return 0;
    if (time < 26.2) {
      if (ring <= 1) return smoothstep(19.0, 22.2, time) * 0.62;
      return smoothstep(22.4 + (ring - 2) * 0.35, 25.0 + (ring - 2) * 0.35, time) * 0.45;
    }
    if (time < 44.1) {
      return 0.0;
    }
    if (time < 55.2) {
      // Keep foreground row closed in S6 so Hero & Neighbor silhouette cleanly
      return 0.0;
    }
    if (time < 64.7) {
      // Staggered synchronized morning bloom wave!
      const delay = ring * 0.42;
      return smootherstep(55.8 + delay, 59.8 + delay, time);
    }
    // S8 twilight fold wave (outer rings fold slightly ahead or together smoothly)
    const foldDelay = ring * 0.18;
    return 1.0 - smootherstep(67.0 + foldDelay, 73.2 + foldDelay, time);
  }

  // Diurnal Atmosphere Arc: Harsh Noon (0..44) -> Warm Morning Bloom (44..64) -> Twilight Indigo (64..77.5)
  const bloomMorning = smoothstep(54.5, 58.5, time) * (1.0 - smoothstep(63.5, 67.5, time));
  const duskMix = smoothstep(64.2, 69.5, time);
  const nightMix = smoothstep(67.5, 73.5, time);

  // Sun elevation & azimuth
  const sunElev = lerp(0.88, 0.42, bloomMorning) * (1.0 - duskMix * 0.65) + 0.08;
  const sunAzim = lerp(0.45, -0.35, smoothstep(45.0, 75.0, time));
  const sunIntensity = lerp(3.4, 2.35, bloomMorning) * (1.0 - nightMix * 0.84);

  const ptfeBacklit = lerp(0.08, 0.24, smoothstep(35.0, 42.0, time)) * (1.0 - nightMix * 0.75);
  const mistIntensity = smoothstep(59.6, 61.2, time) * (1.0 - smoothstep(64.5, 67.0, time));
  const lanternGlow = smoothstep(66.8, 71.2, time);
  const crowdDensity = lerp(0.30, 1.0, smoothstep(2.0, 12.5, time));
  const crowdShade = smoothstep(56.8, 63.5, time);
  const fadeOut = smoothstep(76.0, 77.5, time);
  const fadeIn = (1.0 - smoothstep(0.0, 0.75, time)) * 0.65;

  return {
    time,
    camPos,
    camTarget,
    fov,
    heroOpen,
    neighborOpen,
    cutaway,
    pilot12Glow,
    ringOpen,
    bloomMorning,
    duskMix,
    nightMix,
    sunElev,
    sunAzim,
    sunIntensity,
    ptfeBacklit,
    mistIntensity,
    lanternGlow,
    crowdDensity,
    crowdShade,
    fadeAlpha: Math.max(fadeIn, fadeOut),
  };
}
