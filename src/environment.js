import * as THREE from "three";
import { DIMS, PALETTE, clamp, lerp } from "./palette.js";

function createArchBayGeometry(bayW = 8.4, bayH = 12.6, depth = 1.6) {
  const shape = new THREE.Shape();
  const hw = bayW / 2;
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, bayH);
  shape.lineTo(-hw, bayH);
  shape.closePath();

  // Pointed Islamic arch cutout
  const arch = new THREE.Path();
  const aw = 2.75;
  const springY = 5.8;
  const peakY = 10.6;
  arch.moveTo(-aw, 0);
  arch.lineTo(-aw, springY);
  arch.quadraticCurveTo(-aw * 0.85, peakY - 1.2, 0, peakY);
  arch.quadraticCurveTo(aw * 0.85, peakY - 1.2, aw, springY);
  arch.lineTo(aw, 0);
  arch.closePath();
  shape.holes.push(arch);

  return new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
    curveSegments: 20,
  });
}

function createMinaret(sandstoneMat, emeraldMat, brassMat, lanternMat) {
  const g = new THREE.Group();

  // Square lower podium (y = 0 .. 15m)
  const base = new THREE.Mesh(new THREE.BoxGeometry(5.2, 15.0, 5.2), sandstoneMat);
  base.position.y = 7.5;
  base.castShadow = true;
  g.add(base);

  // First corbeled balcony at y = 15.2m
  const bal1 = new THREE.Mesh(new THREE.CylinderGeometry(3.7, 3.0, 1.4, 8), sandstoneMat);
  bal1.position.y = 15.4;
  g.add(bal1);

  // Octagonal middle shaft (y = 16 .. 31m)
  const mid = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.55, 15.0, 8), sandstoneMat);
  mid.position.y = 23.5;
  mid.castShadow = true;
  g.add(mid);

  // Second balcony + lantern ring
  const bal2 = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 2.5, 1.3, 8), sandstoneMat);
  bal2.position.y = 31.4;
  g.add(bal2);

  const lanternGlow = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 2.2, 8), lanternMat);
  lanternGlow.position.y = 33.4;
  g.add(lanternGlow);

  // Upper cylindrical spire (y = 34.5 .. 46m)
  const upper = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.78, 11.5, 16), sandstoneMat);
  upper.position.y = 40.2;
  g.add(upper);

  // Balcony 3 + emerald dome cap + gilded brass crescent spire
  const bal3 = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 1.75, 1.1, 16), brassMat);
  bal3.position.y = 46.2;
  g.add(bal3);

  const pts = [
    new THREE.Vector2(0.01, 7.6),
    new THREE.Vector2(0.45, 5.2),
    new THREE.Vector2(1.45, 2.6),
    new THREE.Vector2(1.85, 0.8),
    new THREE.Vector2(1.65, 0.0),
  ];
  const cap = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), emeraldMat);
  cap.position.y = 46.7;
  g.add(cap);

  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 3.8, 10), brassMat);
  spire.position.y = 55.6;
  g.add(spire);

  const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.08, 8, 16, Math.PI * 1.45), brassMat);
  crescent.position.y = 57.6;
  crescent.rotation.z = Math.PI * 0.28;
  g.add(crescent);

  return g;
}

function createGreenDome(sandstoneMat, emeraldMat, brassMat, lanternMat) {
  const g = new THREE.Group();

  // Sanctuary roof plinth (y = 0 .. 15.5m)
  const hall = new THREE.Mesh(new THREE.BoxGeometry(32, 15.5, 24), sandstoneMat);
  hall.position.y = 7.75;
  hall.castShadow = true;
  hall.receiveShadow = true;
  g.add(hall);

  // Stepped octagonal drum (y = 15.5 .. 23.5m)
  const drum1 = new THREE.Mesh(new THREE.CylinderGeometry(11.2, 12.0, 4.2, 8), sandstoneMat);
  drum1.position.y = 17.6;
  g.add(drum1);

  const drum2 = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 9.6, 4.2, 16), sandstoneMat);
  drum2.position.y = 21.6;
  g.add(drum2);

  // Decorative brass collar band at base of Green Dome
  const domeCollar = new THREE.Mesh(new THREE.CylinderGeometry(9.28, 9.38, 0.55, 24), brassMat);
  domeCollar.position.y = 23.6;
  g.add(domeCollar);

  // Glowing arched clerestory ring on upper drum
  const windowBand = new THREE.Mesh(new THREE.CylinderGeometry(9.32, 9.32, 1.3, 16), lanternMat);
  windowBand.position.y = 21.8;
  g.add(windowBand);

  // Iconic Qubbah al-Khadra (Green Dome) profile via LatheGeometry
  const domePts = [];
  for (let i = 0; i <= 20; i++) {
    const u = i / 20;
    const ang = u * Math.PI * 0.52;
    const r = Math.max(0.02, Math.cos(ang) * 9.0 * (1.0 - 0.12 * u * u));
    const y = Math.sin(ang) * 11.4 + u * u * 1.4;
    domePts.push(new THREE.Vector2(r, y));
  }
  const dome = new THREE.Mesh(new THREE.LatheGeometry(domePts, 32), emeraldMat);
  dome.position.y = 23.5;
  dome.castShadow = true;
  g.add(dome);

  // Gilded brass finial & crescent
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.25, 4.8, 12), brassMat);
  spire.position.y = 38.0;
  g.add(spire);

  const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.13, 8, 18, Math.PI * 1.45), brassMat);
  crescent.position.y = 40.6;
  crescent.rotation.z = Math.PI * 0.28;
  g.add(crescent);

  return g;
}

export function createEnvironment(maps) {
  const root = new THREE.Group();

  // 1. White Marble Plaza (groundY = 0)
  const marbleMat = new THREE.MeshPhysicalMaterial({
    map: maps.marble.map,
    roughnessMap: maps.marble.roughnessMap,
    bumpMap: maps.marble.bumpMap,
    bumpScale: 0.008,
    roughness: 0.34,
    metalness: 0.04,
    clearcoat: 0.22,
    clearcoatRoughness: 0.28,
  });
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(DIMS.plazaSize, DIMS.plazaSize), marbleMat);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0;
  plaza.receiveShadow = true;
  root.add(plaza);

  // 2. Masjid Nabawi Colonnade, Green Dome & Twin Minarets
  const sandstoneMat = new THREE.MeshStandardMaterial({
    map: maps.sandstone.map,
    bumpMap: maps.sandstone.bumpMap,
    bumpScale: 0.02,
    roughness: 0.72,
    metalness: 0.03,
  });

  const emeraldMat = new THREE.MeshPhysicalMaterial({
    color: PALETTE.emeraldDome,
    roughness: 0.32,
    metalness: 0.16,
    clearcoat: 0.42,
    clearcoatRoughness: 0.22,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: PALETTE.brassGold,
    metalness: 0.9,
    roughness: 0.22,
  });

  const lanternMat = new THREE.MeshStandardMaterial({
    color: "#FFEAC0",
    emissive: new THREE.Color("#FFA842"),
    emissiveIntensity: 0.0,
    roughness: 0.2,
  });

  const mosqueGroup = new THREE.Group();
  const bayW = 8.4;
  const bayGeo = createArchBayGeometry(bayW, 12.6, 1.5);
  const bayCount = 21;
  const baysInst = new THREE.InstancedMesh(bayGeo, sandstoneMat, bayCount);
  baysInst.castShadow = true;
  baysInst.receiveShadow = true;

  // Emerald architectural band above colonnade + gold parapet frieze
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(bayCount * bayW, 1.6, 2.2), sandstoneMat);
  cornice.position.set(0, 13.4, DIMS.colonnadeZ + 0.7);
  cornice.castShadow = true;
  mosqueGroup.add(cornice);

  const emeraldFrieze = new THREE.Mesh(new THREE.BoxGeometry(bayCount * bayW, 0.55, 2.28), emeraldMat);
  emeraldFrieze.position.set(0, 12.4, DIMS.colonnadeZ + 0.72);
  mosqueGroup.add(emeraldFrieze);

  // Brass cornice accent strip + rooftop Islamic merlon crenelations
  const brassTrim = new THREE.Mesh(new THREE.BoxGeometry(bayCount * bayW, 0.22, 2.34), brassMat);
  brassTrim.position.set(0, 14.1, DIMS.colonnadeZ + 0.72);
  mosqueGroup.add(brassTrim);

  const merlonCount = bayCount * 4;
  const merlonInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.95, 1.05, 0.75), sandstoneMat, merlonCount);
  const mDummy = new THREE.Object3D();
  for (let i = 0; i < merlonCount; i++) {
    const mx = (i - (merlonCount - 1) / 2) * (bayW / 4);
    mDummy.position.set(mx, 14.7, DIMS.colonnadeZ + 1.1);
    mDummy.updateMatrix();
    merlonInst.setMatrixAt(i, mDummy.matrix);
  }
  mosqueGroup.add(merlonInst);

  // Recessed warm arcade lanterns hanging inside colonnade arches (glow gently at dusk)
  const archLanterns = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.22, 0.72, 8), lanternMat, bayCount);
  for (let i = 0; i < bayCount; i++) {
    const lx = (i - (bayCount - 1) / 2) * bayW;
    mDummy.position.set(lx, 7.6, DIMS.colonnadeZ - 1.5);
    mDummy.updateMatrix();
    archLanterns.setMatrixAt(i, mDummy.matrix);
  }
  mosqueGroup.add(archLanterns);

  // Recessed dark warm corridor wall behind arches (-4m behind facade)
  const corridorBack = new THREE.Mesh(
    new THREE.BoxGeometry(bayCount * bayW, 13.2, 1.0),
    new THREE.MeshStandardMaterial({ color: "#5C4D3B", roughness: 0.85 })
  );
  corridorBack.position.set(0, 6.6, DIMS.colonnadeZ - 4.2);
  corridorBack.receiveShadow = true;
  mosqueGroup.add(corridorBack);

  const dummy = new THREE.Object3D();
  for (let i = 0; i < bayCount; i++) {
    const x = (i - (bayCount - 1) / 2) * bayW;
    dummy.position.set(x, 0, DIMS.colonnadeZ);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    baysInst.setMatrixAt(i, dummy.matrix);
  }
  mosqueGroup.add(baysInst);

  // Iconic Green Dome (Qubbah al-Khadra) rising above sanctuary behind colonnade
  const greenDome = createGreenDome(sandstoneMat, emeraldMat, brassMat, lanternMat);
  greenDome.position.set(-18, 0, DIMS.colonnadeZ - 22);
  mosqueGroup.add(greenDome);

  // Twin Medinan Minarets framing the horizon
  const minaretL = createMinaret(sandstoneMat, emeraldMat, brassMat, lanternMat);
  minaretL.position.set(-54, 0, DIMS.colonnadeZ - 11);
  mosqueGroup.add(minaretL);

  const minaretR = createMinaret(sandstoneMat, emeraldMat, brassMat, lanternMat);
  minaretR.position.set(38, 0, DIMS.colonnadeZ - 11);
  mosqueGroup.add(minaretR);

  root.add(mosqueGroup);

  // 3. Procedural Desert Gradient Sky Dome
  const skyUniforms = {
    uTopColor: { value: new THREE.Color(PALETTE.skyNoonTop) },
    uHorizonColor: { value: new THREE.Color(PALETTE.skyNoonHorizon) },
    uSunDir: { value: new THREE.Vector3(0.4, 0.8, -0.3).normalize() },
    uSunColor: { value: new THREE.Color("#FFF4D4") },
    uSunGlow: { value: 0.45 },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uSunGlow;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y * 1.35 + 0.08, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.62));
        float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
        col += uSunColor * (pow(sunAmt, 14.0) * 0.35 + pow(sunAmt, 140.0) * 1.15) * uSunGlow;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(260, 32, 20), skyMat);
  root.add(skyDome);

  return { root, skyUniforms, lanternMat };
}

/**
 * Procedural Studio/Desert IBL scene baked once via PMREMGenerator so steel, brass,
 * marble clearcoat, and emerald dome catch authentic highlights.
 */
export function buildDesertPMREM(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color("#C7B59A");

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(20, 16, 12),
    new THREE.MeshBasicMaterial({ color: "#DFC8A2", side: THREE.BackSide })
  );
  envScene.add(dome);

  const sunCard = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 8),
    new THREE.MeshBasicMaterial({ color: "#FFF6DD", side: THREE.DoubleSide })
  );
  sunCard.material.color.multiplyScalar(3.2);
  sunCard.position.set(10, 14, -8);
  sunCard.lookAt(0, 0, 0);
  envScene.add(sunCard);

  const skyBounce = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 18),
    new THREE.MeshBasicMaterial({ color: "#95B4D8", side: THREE.DoubleSide })
  );
  skyBounce.position.set(-8, 12, 8);
  skyBounce.lookAt(0, 0, 0);
  envScene.add(skyBounce);

  const tex = pmrem.fromScene(envScene, 0.04).texture;
  pmrem.dispose();
  return tex;
}
