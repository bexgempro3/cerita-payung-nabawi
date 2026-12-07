import * as THREE from "three";
import { DIMS, mulberry32, clamp, lerp, smoothstep } from "./palette.js";

function isClearOfColumns(x, z) {
  if (z < DIMS.colonnadeZ + 3.5) return false;
  const gx = Math.round(x / DIMS.gridPitch) * DIMS.gridPitch;
  const gz = Math.round(z / DIMS.gridPitch) * DIMS.gridPitch;
  const d = Math.hypot(x - gx, z - gz);
  return d >= 2.75;
}

export function createWorshippers() {
  const rng = mulberry32(909);

  // Stylized dignified standing/walking figure (1.72m tall, base y=0)
  const pts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.24, 0.02),
    new THREE.Vector2(0.21, 0.55),
    new THREE.Vector2(0.20, 1.05),
    new THREE.Vector2(0.24, 1.32),
    new THREE.Vector2(0.14, 1.44),
    new THREE.Vector2(0.11, 1.50),
    new THREE.Vector2(0.14, 1.62),
    new THREE.Vector2(0.10, 1.71),
    new THREE.Vector2(0.01, 1.73),
  ];
  const geo = new THREE.LatheGeometry(pts, 12);
  const mat = new THREE.MeshStandardMaterial({
    color: "#F6F1E7",
    roughness: 0.85,
    metalness: 0.02,
  });

  const COUNT = 280;
  const inst = new THREE.InstancedMesh(geo, mat, COUNT);
  inst.castShadow = true;
  inst.receiveShadow = true;

  const people = [];
  const color = new THREE.Color();
  const robeHexes = ["#F7F3EB", "#EDE5D7", "#E4DAC7", "#F2ECE0", "#D9CBB5", "#353B45"];

  for (let i = 0; i < COUNT; i++) {
    // Pick shaded destination under one of the inner plaza umbrellas
    const ix = Math.floor((rng() - 0.5) * 5);
    const iz = Math.floor(rng() * 3.2 - 1.2);
    let sx = ix * DIMS.gridPitch + (rng() - 0.5) * 18.0;
    let sz = iz * DIMS.gridPitch + (rng() - 0.5) * 18.0;
    if (!isClearOfColumns(sx, sz)) {
      sx = ix * DIMS.gridPitch + 4.8;
      sz = iz * DIMS.gridPitch + 4.8;
    }

    // Sunlit / perimeter start position (along outer courtyard or colonnade edge, clear of S1 camera zone)
    const nearWall = i < 95;
    let hx = nearWall ? (rng() - 0.5) * 85 : sx + (rng() - 0.5) * 28;
    let hz = nearWall ? DIMS.colonnadeZ + 3.8 + rng() * 5.0 : sz + (rng() - 0.5) * 28;
    if (hx < -5 && hz > 10) {
      hx = Math.abs(hx) + 4;
    }
    if (!isClearOfColumns(hx, hz)) {
      hx = (rng() - 0.5) * 65;
      hz = -18.0 + rng() * 24.0;
    }

    const scaleY = 0.92 + rng() * 0.14;
    const scaleXZ = 0.92 + rng() * 0.16;
    const phase = rng() * Math.PI * 2;
    const speed = 0.65 + rng() * 0.55;
    const hex = robeHexes[Math.floor(rng() * robeHexes.length)];
    color.set(hex);
    inst.setColorAt(i, color);

    people.push({ hx, hz, sx, sz, scaleY, scaleXZ, phase, speed, appearAt: rng() * 0.7 });
  }
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;

  const dummy = new THREE.Object3D();

  function update({ t, crowdDensity = 1.0, shadeSeek = 0.0 }) {
    const k = clamp(shadeSeek, 0, 1);
    for (let i = 0; i < COUNT; i++) {
      const p = people[i];
      if (p.appearAt > crowdDensity) {
        dummy.position.set(0, -10, 0);
        dummy.scale.set(0.001, 0.001, 0.001);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
        continue;
      }

      const moveK = smoothstep(0.05, 0.92, k);
      const wanderX = Math.sin(t * 0.55 * p.speed + p.phase) * (1.2 - 0.8 * moveK);
      const wanderZ = Math.cos(t * 0.45 * p.speed + p.phase * 1.3) * (1.2 - 0.8 * moveK);
      let x = lerp(p.hx, p.sx, moveK) + wanderX;
      let z = lerp(p.hz, p.sz, moveK) + wanderZ;

      // Soft column push-out so figures never clip plinths
      const gx = Math.round(x / DIMS.gridPitch) * DIMS.gridPitch;
      const gz = Math.round(z / DIMS.gridPitch) * DIMS.gridPitch;
      const dx = x - gx;
      const dz = z - gz;
      const dist = Math.hypot(dx, dz);
      if (dist < 2.55) {
        const push = (2.55 - dist) / Math.max(0.01, dist);
        x += dx * push;
        z += dz * push;
      }

      const walking = moveK > 0.02 && moveK < 0.96 ? Math.abs(Math.sin(t * 6.5 * p.speed + p.phase)) * 0.05 : 0;
      dummy.position.set(x, walking, z);
      dummy.rotation.set(0, p.phase + Math.sin(t * 0.4 + p.phase) * 0.25, 0);
      dummy.scale.set(p.scaleXZ, p.scaleY, p.scaleXZ);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  }

  return { mesh: inst, update };
}

export function createAtmosphereParticles(particleTex) {
  const rng = mulberry32(777);
  const group = new THREE.Group();

  // 1. Sunlit Desert Dust Motes
  const DUST_N = 420;
  const dustPos = new Float32Array(DUST_N * 3);
  const dustBase = [];
  for (let i = 0; i < DUST_N; i++) {
    const bx = (rng() - 0.5) * 95;
    const by = 0.8 + rng() * 17.5;
    const bz = -42 + rng() * 88;
    dustBase.push({ bx, by, bz, sx: 0.4 + rng() * 0.9, ph: rng() * Math.PI * 2 });
    dustPos[i * 3] = bx;
    dustPos[i * 3 + 1] = by;
    dustPos[i * 3 + 2] = bz;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    map: particleTex,
    color: "#FFE8BE",
    size: 0.34,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  group.add(dustPoints);

  // 2. Column Collar Cooling Mist Plumes
  const MIST_N = 480;
  const mistPos = new Float32Array(MIST_N * 3);
  const mistSeeds = [];
  const emitters = [
    [0, 0],
    [24.5, 0],
    [-24.5, 0],
    [0, 24.5],
    [24.5, -24.5],
    [-24.5, -24.5],
    [0, -24.5],
    [-24.5, 24.5],
  ];
  for (let i = 0; i < MIST_N; i++) {
    const em = emitters[i % emitters.length];
    mistSeeds.push({
      cx: em[0],
      cz: em[1],
      ang: rng() * Math.PI * 2,
      phase: rng(),
      speed: 0.32 + rng() * 0.25,
      spread: 1.0 + rng() * 4.8,
    });
  }
  const mistGeo = new THREE.BufferGeometry();
  mistGeo.setAttribute("position", new THREE.BufferAttribute(mistPos, 3));
  const mistMat = new THREE.PointsMaterial({
    map: particleTex,
    color: "#E8F7FC",
    size: 1.95,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const mistPoints = new THREE.Points(mistGeo, mistMat);
  group.add(mistPoints);

  function update({ t, mistIntensity = 0.0, dustOpacity = 0.4 }) {
    const dAttr = dustGeo.getAttribute("position");
    for (let i = 0; i < DUST_N; i++) {
      const b = dustBase[i];
      const x = b.bx + Math.sin(t * 0.32 * b.sx + b.ph) * 2.4;
      const y = b.by + Math.cos(t * 0.28 + b.ph * 1.4) * 0.65;
      const z = b.bz + Math.cos(t * 0.22 * b.sx + b.ph) * 1.8;
      dAttr.setXYZ(i, x, y, z);
    }
    dAttr.needsUpdate = true;
    dustMat.opacity = dustOpacity;

    const mInt = clamp(mistIntensity, 0, 1);
    mistPoints.visible = mInt > 0.01;
    mistMat.opacity = mInt * 0.48;
    if (mistPoints.visible) {
      const mAttr = mistGeo.getAttribute("position");
      for (let i = 0; i < MIST_N; i++) {
        const m = mistSeeds[i];
        const age = (t * m.speed + m.phase) % 1.0;
        const r = 0.85 + age * m.spread;
        const y = 5.65 - age * 4.5 + Math.sin(age * Math.PI) * 0.45;
        const swirl = m.ang + age * 0.6;
        mAttr.setXYZ(i, m.cx + Math.cos(swirl) * r, y, m.cz + Math.sin(swirl) * r);
      }
      mAttr.needsUpdate = true;
    }
  }

  return { group, update };
}
