import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { DIMS, clamp, lerp, PALETTE } from "./palette.js";

const SECTORS = 8;
const RINGS = 10;
const SUB_ARC = 6; // subdivisions per 45deg sector

function getArmDirection(sectorIndex) {
  const angle = (sectorIndex * Math.PI) / 4; // 0 = +X, pi/4 = +X/+Z corner
  const isCorner = sectorIndex % 2 === 1;
  const openRadius = isCorner ? DIMS.halfSpan * Math.SQRT2 : DIMS.halfSpan;
  return { angle, isCorner, openRadius };
}

function createCanopyGeometry() {
  const cols = SECTORS * SUB_ARC + 1;
  const rows = RINGS + 1;
  const vertCount = cols * rows;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices = [];

  for (let r = 0; r < rows; r++) {
    const v = r / RINGS;
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      uvs[idx * 2] = c / (cols - 1);
      uvs[idx * 2 + 1] = v;
    }
  }
  for (let r = 0; r < RINGS; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, d, b, b, d, e);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geom.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  return { geom, cols, rows };
}

function armTipPosition(sectorIndex, openFrac, rimY) {
  const { angle, isCorner, openRadius } = getArmDirection(sectorIndex);
  const foldedR = isCorner ? 0.38 : 0.34;
  // Closed tips fold straight UP inside the tapered sleeve (y=20.8m); open tips spread to rimY (14.4m / 15.3m)
  const foldedY = DIMS.closedHeight - 0.85;
  const openTipY = isCorner ? rimY + 0.12 : rimY - 0.34;
  const spread = Math.sin(openFrac * Math.PI * 0.5);
  const r = lerp(foldedR, openRadius, spread);
  const arcLift = Math.sin(openFrac * Math.PI) * 1.15;
  const y = lerp(foldedY, openTipY, openFrac * openFrac * (3 - 2 * openFrac)) + arcLift;
  return {
    r,
    y,
    x: Math.cos(angle) * r,
    z: Math.sin(angle) * r,
    angle,
    isCorner,
  };
}

function updateCanopyVertices(geom, openFrac, rimY, breezeTime, breezeAmp) {
  const posAttr = geom.getAttribute("position");
  const cols = SECTORS * SUB_ARC + 1;
  const rows = RINGS + 1;

  // True inverted-tulip kinematics:
  // Closed (o=0): center hub sits at mosaic mast collar (14.4m), outer rim tips gather high into brass finial (21.1m) -> sleek vertical column!
  // Open (o=1): center hub rises to 16.75m/17.65m while outer tips unfold down/out to 14.4m/15.3m!
  const oSmooth = openFrac * openFrac * (3 - 2 * openFrac);
  const crownY = lerp(14.35, rimY + 2.35, oSmooth);
  const crownR = lerp(0.68, 0.86, oSmooth);

  const tips = [];
  for (let s = 0; s < SECTORS; s++) {
    tips.push(armTipPosition(s, openFrac, rimY));
  }

  for (let r = 0; r < rows; r++) {
    const u = r / RINGS; // 0 = mast hub collar, 1 = outer perimeter cable at arm tips
    for (let c = 0; c < cols; c++) {
      const s = Math.min(SECTORS - 1, Math.floor(c / SUB_ARC));
      const localFrac = (c - s * SUB_ARC) / SUB_ARC;
      const tipA = tips[s];
      const tipB = tips[(s + 1) % SECTORS];

      // Closed outer rim wraps neatly around top finial (r ~ 0.52m, y ~ 21.0m) without hanging below arms
      const wrapScale = 1.0 + (1.0 - openFrac) * 0.35;
      const outerX = lerp(tipA.x, tipB.x, localFrac) * wrapScale;
      const outerZ = lerp(tipA.z, tipB.z, localFrac) * wrapScale;
      const edgeArch = Math.sin(localFrac * Math.PI);
      const outerY = lerp(tipA.y, tipB.y, localFrac) + (1.0 - openFrac) * 0.25 - edgeArch * lerp(0.03, 0.42, openFrac);

      const ang = lerp(tipA.angle, tipA.angle + Math.PI / 4, localFrac);
      const innerX = Math.cos(ang) * crownR;
      const innerZ = Math.sin(ang) * crownR;

      const radCurve = Math.pow(u, lerp(0.92, 0.94, openFrac));
      let x = lerp(innerX, outerX, radCurve);
      let z = lerp(innerZ, outerZ, radCurve);

      // Gentle outward pleat curve when folded so closed sheath strictly encases folded steel arms
      const sheathBulge = Math.sin(u * Math.PI) * (1.0 - openFrac) * 0.18;
      const pleat = Math.sin(localFrac * Math.PI) * (1.0 - openFrac) * Math.sin(u * Math.PI) * 0.12;
      x += Math.cos(ang) * (sheathBulge + pleat);
      z += Math.sin(ang) * (sheathBulge + pleat);

      const chaliceDip = Math.sin(u * Math.PI) * lerp(0.0, 1.38, oSmooth);
      const flutter =
        breezeAmp *
        openFrac *
        u *
        edgeArch *
        Math.sin(breezeTime * 2.4 + s * 1.1 + u * 3.0) *
        0.10;

      const clothClearance = Math.sin(u * Math.PI) * oSmooth * 0.24;
      const y = lerp(crownY, outerY, Math.pow(u, lerp(1.0, 1.12, oSmooth))) - chaliceDip + clothClearance + flutter;

      posAttr.setXYZ(r * cols + c, x, y, z);
    }
  }
  posAttr.needsUpdate = true;
  geom.computeVertexNormals();
}

function orientSegment(mesh, pA, pB, thicknessScale = 1) {
  const dx = pB.x - pA.x;
  const dy = pB.y - pA.y;
  const dz = pB.z - pA.z;
  const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (len < 1e-4) return;
  mesh.position.set((pA.x + pB.x) * 0.5, (pA.y + pB.y) * 0.5, (pA.z + pB.z) * 0.5);
  mesh.scale.set(thicknessScale, len, thicknessScale);
  const dir = new THREE.Vector3(dx / len, dy / len, dz / len);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
}

export function createUmbrellaMaterials(maps) {
  const mosaic = new THREE.MeshPhysicalMaterial({
    map: maps.mosaic.map,
    bumpMap: maps.mosaic.bumpMap,
    bumpScale: 0.015,
    roughnessMap: maps.mosaic.roughnessMap,
    roughness: 0.25,
    metalness: 0.08,
    clearcoat: 0.65,
    clearcoatRoughness: 0.18,
  });

  const brass = new THREE.MeshStandardMaterial({
    color: PALETTE.brassGold,
    metalness: 0.88,
    roughness: 0.24,
  });

  const steel = new THREE.MeshStandardMaterial({
    color: PALETTE.steelArm,
    metalness: 0.84,
    roughness: 0.32,
  });

  const chrome = new THREE.MeshStandardMaterial({
    color: PALETTE.chromePiston,
    metalness: 0.94,
    roughness: 0.14,
  });

  const ptfe = new THREE.MeshPhysicalMaterial({
    map: maps.ptfe.map,
    bumpMap: maps.ptfe.bumpMap,
    bumpScale: 0.01,
    roughnessMap: maps.ptfe.roughnessMap,
    roughness: 0.58,
    metalness: 0.02,
    sheen: 0.4,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color("#FFF2D8"),
    emissive: new THREE.Color("#8B6428"),
    emissiveIntensity: 0.08,
    side: THREE.DoubleSide,
  });

  const uplightMat = new THREE.MeshStandardMaterial({
    color: "#FFF1C8",
    emissive: new THREE.Color("#FFB84D"),
    emissiveIntensity: 0.0,
    roughness: 0.2,
  });

  return { mosaic, brass, steel, chrome, ptfe, uplightMat };
}

/**
 * High-detail articulated Hero/Showcase Umbrella supporting cutaway mosaic doors,
 * genuine 2-segment Liebherr folding arms, sliding hydraulic collar, and dynamic PTFE canopy.
 */
export function createDetailedUmbrella(mats, { rimY = DIMS.openRimLow, cutawayCapable = false } = {}) {
  const group = new THREE.Group();

  // 1. Octagonal Marble/Mosaic Plinth (y = 0 .. 1.05m)
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(DIMS.plinthRadius * 0.92, DIMS.plinthRadius, DIMS.plinthHeight, 8), mats.mosaic);
  plinth.position.y = DIMS.plinthHeight * 0.5;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const plinthBrass = new THREE.Mesh(new THREE.CylinderGeometry(DIMS.plinthRadius * 0.94, DIMS.plinthRadius * 0.96, 0.14, 8), mats.brass);
  plinthBrass.position.y = DIMS.plinthHeight + 0.05;
  group.add(plinthBrass);

  // 2. Lower Mosaic Column Base (y = 1.05 .. 6.2m)
  const lowerMast = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.72, 5.2, 8), mats.mosaic);
  lowerMast.position.y = 3.65;
  lowerMast.castShadow = true;
  lowerMast.receiveShadow = true;
  group.add(lowerMast);

  // Misting grille ring & uplight halo at y = 5.6m
  const mistRing = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.36, 8), mats.brass);
  mistRing.position.y = 5.65;
  group.add(mistRing);

  const uplightBand = new THREE.Mesh(new THREE.CylinderGeometry(0.70, 0.70, 0.22, 8), mats.uplightMat);
  uplightBand.position.y = 6.08;
  group.add(uplightBand);

  // 3. Internal Hydraulic Core (sleeker radius 0.22m so folded arms clear cleanly outside!)
  const innerCore = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 9.6, 16), mats.steel);
  innerCore.position.y = 10.8;
  group.add(innerCore);

  const pistonRod = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 6.2, 16), mats.chrome);
  pistonRod.position.y = 10.2;
  group.add(pistonRod);

  const actuatorCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.78, 8), mats.brass);
  actuatorCollar.position.y = 11.4;
  group.add(actuatorCollar);

  const upperCrown = new THREE.Mesh(new THREE.ConeGeometry(0.56, 1.8, 8), mats.brass);
  upperCrown.position.y = DIMS.closedHeight - 0.1;
  group.add(upperCrown);

  // Solid gilded ceiling boss sealing the canopy center hub cleanly from underneath (S5)
  const hubBoss = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 0.68, 0.46, 8), mats.brass);
  hubBoss.position.y = rimY + 2.2;
  group.add(hubBoss);

  // 4. Cutaway Octagonal Mosaic Casing Panels (y = 6.2 .. 15.2m)
  const casingPanels = [];
  if (cutawayCapable) {
    const panelGeo = new RoundedBoxGeometry(0.54, 8.8, 0.14, 2, 0.03);
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4 + Math.PI / 8;
      const p = new THREE.Mesh(panelGeo, mats.mosaic);
      p.castShadow = true;
      p.receiveShadow = true;
      p.userData.ang = ang;
      // Front-facing quadrants hinge/slide cleanly aside during cutaway so no ghost streaks appear
      p.userData.isFrontDoor = Math.cos(ang - 0.5) > 0.15;
      p.position.set(Math.cos(ang) * 0.62, 10.6, Math.sin(ang) * 0.62);
      p.rotation.y = -ang + Math.PI / 2;
      group.add(p);
      casingPanels.push(p);
    }
  } else {
    const upperMast = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.64, 9.2, 8), mats.mosaic);
    upperMast.position.y = 10.8;
    upperMast.castShadow = true;
    upperMast.receiveShadow = true;
    group.add(upperMast);
  }

  // 5. 8 Articulated Liebherr Arm Assemblies (Primary Arm + Knuckle Extension + Hydraulic Toggle Strut)
  const unitBoxGeo = new RoundedBoxGeometry(0.16, 1.0, 0.22, 2, 0.03);
  const strutGeo = new THREE.CylinderGeometry(0.075, 0.075, 1.0, 8);
  const jointGeo = new THREE.SphereGeometry(0.16, 10, 10);

  const armParts = [];
  for (let s = 0; s < SECTORS; s++) {
    const primary = new THREE.Mesh(unitBoxGeo, mats.steel);
    const secondary = new THREE.Mesh(unitBoxGeo, mats.steel);
    const pushStrut = new THREE.Mesh(strutGeo, mats.chrome);
    const elbowJoint = new THREE.Mesh(jointGeo, mats.brass);
    primary.castShadow = true;
    secondary.castShadow = true;
    pushStrut.castShadow = true;
    group.add(primary, secondary, pushStrut, elbowJoint);
    armParts.push({ primary, secondary, pushStrut, elbowJoint, ...getArmDirection(s) });
  }

  // 6. Dynamic Deforming PTFE Canopy
  const { geom: canopyGeom } = createCanopyGeometry();
  const canopyMat = mats.ptfe.clone();
  const canopyMesh = new THREE.Mesh(canopyGeom, canopyMat);
  canopyMesh.castShadow = true;
  canopyMesh.receiveShadow = true;
  group.add(canopyMesh);

  // State updater (pure function of t / params!)
  function update({ openFrac = 0, cutaway = 0, breezeTime = 0, backlit = 0.08, selectionGlow = 0 }) {
    const o = clamp(openFrac, 0, 1);
    const cut = clamp(cutaway, 0, 1);

    // Sliding actuator collar drops downward as arms push open
    const collarY = lerp(12.3, 8.1, o);
    actuatorCollar.position.y = collarY;
    pistonRod.position.y = collarY - 1.2;

    const oSmooth = o * o * (3 - 2 * o);
    const crownY = lerp(14.35, rimY + 2.35, oSmooth);
    upperCrown.position.y = lerp(DIMS.closedHeight - 0.1, rimY + 3.05, oSmooth);
    hubBoss.position.y = crownY - 0.14;
    hubBoss.visible = o > 0.15;

    // Front cutaway mosaic inspection doors slide smoothly down & open aside (solid opaque, zero ghostly streaks!)
    if (cutawayCapable && casingPanels.length) {
      for (let i = 0; i < casingPanels.length; i++) {
        const p = casingPanels[i];
        if (p.userData.isFrontDoor) {
          const slide = cut * 4.4;
          p.position.set(Math.cos(p.userData.ang) * (0.62 + cut * 0.35), 10.6 - slide, Math.sin(p.userData.ang) * (0.62 + cut * 0.35));
          p.scale.set(1, Math.max(0.05, 1.0 - cut * 0.55), 1);
          p.visible = cut < 0.96;
        } else {
          p.position.set(Math.cos(p.userData.ang) * 0.62, 10.6, Math.sin(p.userData.ang) * 0.62);
          p.scale.set(1, 1, 1);
          p.visible = true;
        }
      }
    }

    // Update 8 articulated folding arms + elbow joints + toggle struts (tucked strictly UNDERNEATH PTFE sheet!)
    const shoulderY = rimY - 0.85;
    for (let s = 0; s < SECTORS; s++) {
      const part = armParts[s];
      const tip = armTipPosition(s, o, rimY);
      const cosA = Math.cos(part.angle);
      const sinA = Math.sin(part.angle);

      const shoulder = new THREE.Vector3(cosA * 0.34, shoulderY, sinA * 0.34);
      const elbowR = lerp(0.42, tip.r * 0.56, Math.sin(o * Math.PI * 0.5));
      const elbowY = lerp(shoulderY + 3.2, lerp(shoulderY, tip.y, 0.44) - 0.68, o);
      const elbow = new THREE.Vector3(cosA * elbowR, elbowY, sinA * elbowR);
      const tipV = new THREE.Vector3(tip.x, tip.y - o * 0.24, tip.z);
      const collarAttach = new THREE.Vector3(cosA * 0.44, collarY, sinA * 0.44);

      orientSegment(part.primary, shoulder, elbow, 1.0);
      orientSegment(part.secondary, elbow, tipV, 0.84);
      orientSegment(part.pushStrut, collarAttach, elbow, 1.0);
      part.elbowJoint.position.copy(elbow);
    }

    // Update dynamic PTFE membrane geometry
    updateCanopyVertices(canopyGeom, o, rimY, breezeTime, 0.85);
    canopyMat.emissiveIntensity = backlit + selectionGlow * 0.45;
  }

  // Initialize closed state
  update({ openFrac: 0, cutaway: 0, breezeTime: 0 });

  return { group, update, canopyMesh, actuatorCollar, rimY };
}

/**
 * Instanced Plaza Array representing the 250-umbrella field in < 22 draw calls.
 * Groups plaza columns into 8 wave rings so canopies bloom sequentially across the courtyard!
 */
export function createPlazaUmbrellaField(mats, { skipCoords = [] } = {}) {
  const root = new THREE.Group();
  const skipSet = new Set(skipCoords.map(([ix, iz]) => `${ix},${iz}`));

  // 11 x 11 architectural courtyard grid (-5..+5 in X, -1..+6? Wait: colonnade is at z=-58m, so z in [-1, 0, 1, 2, 3, 4, 5])
  // Wait: z = -1 is z = -24.5m (33.5m clear in front of colonnade at -58m!), z = -2 is z = -49m (9m clear!).
  const items = [];
  for (let iz = -2; iz <= 6; iz++) {
    for (let ix = -5; ix <= 5; ix++) {
      if (skipSet.has(`${ix},${iz}`)) continue;
      const x = ix * DIMS.gridPitch;
      const z = iz * DIMS.gridPitch;
      const isHigh = Math.abs(ix + iz) % 2 === 1;
      const ring = Math.min(7, Math.floor(Math.hypot(ix, iz) * 1.1));
      items.push({ ix, iz, x, z, isHigh, ring });
    }
  }

  // Shared static columns (1 InstancedMesh for plinths, 1 for masts, 1 for brass rings, 1 for uplights)
  const count = items.length;
  const plinthMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(DIMS.plinthRadius * 0.92, DIMS.plinthRadius, DIMS.plinthHeight, 8),
    mats.mosaic,
    count
  );
  const mastMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.58, 0.70, 14.2, 8),
    mats.mosaic,
    count
  );
  const collarMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.72, 0.72, 0.36, 8),
    mats.brass,
    count
  );
  const uplightMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.70, 0.70, 0.22, 8),
    mats.uplightMat,
    count
  );

  plinthMesh.castShadow = true;
  plinthMesh.receiveShadow = true;
  mastMesh.castShadow = true;
  mastMesh.receiveShadow = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const it = items[i];
    dummy.position.set(it.x, DIMS.plinthHeight * 0.5, it.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    plinthMesh.setMatrixAt(i, dummy.matrix);

    dummy.position.set(it.x, 8.15, it.z);
    dummy.updateMatrix();
    mastMesh.setMatrixAt(i, dummy.matrix);

    dummy.position.set(it.x, 5.65, it.z);
    dummy.updateMatrix();
    collarMesh.setMatrixAt(i, dummy.matrix);

    dummy.position.set(it.x, 6.08, it.z);
    dummy.updateMatrix();
    uplightMesh.setMatrixAt(i, dummy.matrix);
  }
  root.add(plinthMesh, mastMesh, collarMesh, uplightMesh);

  // 8 Wave Rings for animated canopy & radial rib spider instances
  const ringGroups = [];
  for (let r = 0; r < 8; r++) {
    const ringItems = items.filter((it) => it.ring === r);
    if (!ringItems.length) {
      ringGroups.push(null);
      continue;
    }

    const { geom: canopyGeom } = createCanopyGeometry();
    const canopyMat = mats.ptfe.clone();
    const canopyInst = new THREE.InstancedMesh(canopyGeom, canopyMat, ringItems.length);
    canopyInst.castShadow = true;
    canopyInst.receiveShadow = true;

    // 8 arms per instance combined into 1 simplified spider mesh per instance
    const armInst = new THREE.InstancedMesh(
      new RoundedBoxGeometry(0.14, 1.0, 0.16, 1, 0.02),
      mats.steel,
      ringItems.length * SECTORS
    );
    armInst.castShadow = true;

    root.add(canopyInst, armInst);
    ringGroups.push({ ring: r, items: ringItems, canopyGeom, canopyMat, canopyInst, armInst });
  }

  function updateField({ openFn, breezeTime = 0, backlit = 0.08, pilot12Glow = 0 }) {
    for (const rg of ringGroups) {
      if (!rg) continue;
      const o = clamp(openFn(rg.ring), 0, 1);
      // Base geometry updated at low rim height (14.4m); high-tier instances shift +0.9m * o vertically!
      updateCanopyVertices(rg.canopyGeom, o, DIMS.openRimLow, breezeTime, 0.35);

      const isPilot = rg.ring <= 1;
      rg.canopyMat.emissiveIntensity = backlit + (isPilot ? pilot12Glow * 0.45 : 0);

      for (let idx = 0; idx < rg.items.length; idx++) {
        const it = rg.items[idx];
        const yOff = it.isHigh ? DIMS.tierDelta * o : 0;
        dummy.position.set(it.x, yOff, it.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        rg.canopyInst.setMatrixAt(idx, dummy.matrix);

        // Update 8 radial arms tucked underneath canopy surface
        const shoulderY = DIMS.openRimLow - 0.95 + yOff;
        for (let s = 0; s < SECTORS; s++) {
          const tip = armTipPosition(s, o, DIMS.openRimLow);
          const cosA = Math.cos(tip.angle);
          const sinA = Math.sin(tip.angle);
          const pA = new THREE.Vector3(it.x + cosA * 0.45, shoulderY, it.z + sinA * 0.45);
          const pB = new THREE.Vector3(it.x + tip.x, tip.y - o * 0.24 + yOff, it.z + tip.z);
          const dx = pB.x - pA.x;
          const dy = pB.y - pA.y;
          const dz = pB.z - pA.z;
          const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
          dummy.position.set((pA.x + pB.x) * 0.5, (pA.y + pB.y) * 0.5, (pA.z + pB.z) * 0.5);
          dummy.scale.set(1, Math.max(0.01, len), 1);
          dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, dy / len, dz / len));
          dummy.updateMatrix();
          rg.armInst.setMatrixAt(idx * SECTORS + s, dummy.matrix);
        }
      }
      rg.canopyInst.instanceMatrix.needsUpdate = true;
      rg.armInst.instanceMatrix.needsUpdate = true;
    }
  }

  return { root, items, updateField };
}
