import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

import { DIMS, PALETTE, lerp } from "./palette.js";
import {
  createMarbleMaps,
  createPtfeMaps,
  createMosaicMaps,
  createSandstoneMaps,
  createParticleTexture,
} from "./textures.js";
import {
  createUmbrellaMaterials,
  createDetailedUmbrella,
  createPlazaUmbrellaField,
} from "./umbrella.js";
import { createEnvironment, buildDesertPMREM } from "./environment.js";
import { createWorshippers, createAtmosphereParticles } from "./crowd_fx.js";
import { createOverlay2D, parseVtt } from "./overlay2d.js";
import { DUR, EV, getShotState } from "./timeline.js";

const W = 1280;
const H = 720;

async function init() {
  await document.fonts.ready;

  let vttCues = [];
  try {
    const res = await fetch("./audio/subtitles.vtt");
    if (res.ok) vttCues = parseVtt(await res.text());
  } catch {
    vttCues = [];
  }

  const webglCanvas = document.getElementById("gl");
  const hudCanvas = document.getElementById("hud");

  const renderer = new THREE.WebGLRenderer({
    canvas: webglCanvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setSize(W, H, false);
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const fog = new THREE.FogExp2(PALETTE.skyNoonHorizon, 0.0034);
  scene.fog = fog;
  scene.environment = buildDesertPMREM(renderer);
  scene.environmentIntensity = 0.85;

  const camera = new THREE.PerspectiveCamera(48, W / H, 0.15, 400);

  // Lighting: 1 shadow-casting directional sun + hemisphere sky/marble bounce
  const hemi = new THREE.HemisphereLight("#F6E7CC", "#927C5E", 0.72);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight("#FFF3D6", 3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 220;
  sun.shadow.camera.left = -65;
  sun.shadow.camera.right = 65;
  sun.shadow.camera.top = 65;
  sun.shadow.camera.bottom = -65;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.025;
  scene.add(sun);
  scene.add(sun.target);

  // Procedural Textures (generated once)
  const maps = {
    marble: createMarbleMaps(),
    ptfe: createPtfeMaps(),
    mosaic: createMosaicMaps(),
    sandstone: createSandstoneMaps(),
    particle: createParticleTexture(),
  };

  // World & Architectural Landmarks
  const env = createEnvironment(maps);
  scene.add(env.root);

  // Umbrellas: Hero (0,0) + Neighbor (1,0) + Instanced 11x11 Plaza Field
  const uMats = createUmbrellaMaterials(maps);

  const hero = createDetailedUmbrella(uMats, { rimY: DIMS.openRimLow, cutawayCapable: true });
  hero.group.position.set(0, 0, 0);
  scene.add(hero.group);

  const neighbor = createDetailedUmbrella(uMats, { rimY: DIMS.openRimHigh, cutawayCapable: false });
  neighbor.group.position.set(DIMS.gridPitch, 0, 0);
  scene.add(neighbor.group);

  const field = createPlazaUmbrellaField(uMats, {
    skipCoords: [
      [0, 0],
      [1, 0],
    ],
  });
  scene.add(field.root);

  // Scale Worshippers & Mist/Dust FX
  const crowd = createWorshippers();
  scene.add(crowd.mesh);

  const fx = createAtmosphereParticles(maps.particle);
  scene.add(fx.group);

  // Post-Processing Pipeline (WebGL2 MSAA HalfFloat -> RenderPass -> GTAOPass -> UnrealBloomPass -> OutputPass)
  const rt = new THREE.WebGLRenderTarget(W, H, {
    type: THREE.HalfFloatType,
    samples: 4,
  });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));

  const gtao = new GTAOPass(scene, camera, W, H);
  gtao.output = GTAOPass.OUTPUT.Default;
  gtao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.6, thickness: 1.2, samples: 12 });
  composer.addPass(gtao);

  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.22, 0.45, 1.05);
  composer.addPass(bloom);

  composer.addPass(new OutputPass());

  const overlay = createOverlay2D(hudCanvas, vttCues);

  // Color scratch objects (zero per-frame allocations)
  const colNoonTop = new THREE.Color(PALETTE.skyNoonTop);
  const colNoonHor = new THREE.Color(PALETTE.skyNoonHorizon);
  const colGoldTop = new THREE.Color(PALETTE.skyGoldenTop);
  const colGoldHor = new THREE.Color(PALETTE.skyGoldenHorizon);
  const colNightTop = new THREE.Color(PALETTE.skyTwilightTop);
  const colNightHor = new THREE.Color(PALETTE.skyTwilightHorizon);

  const sunColNoon = new THREE.Color("#FFF4DA");
  const sunColGold = new THREE.Color("#FFB568");
  const sunColNight = new THREE.Color("#738EC2");

  const tmpTop = new THREE.Color();
  const tmpHor = new THREE.Color();
  const tmpSun = new THREE.Color();

  // Optional Look-Dev model-sheet query support (?mode=sheet)
  const params = new URLSearchParams(location.search);
  const sheetMode = params.get("mode") === "sheet";

  window.DUR = DUR;
  window.EV = EV;

  window.render = (tSec) => {
    const t = Number(tSec) || 0;
    const st = getShotState(t);

    if (sheetMode) {
      // Dedicated Look-Dev Hero Model Inspection Override
      const angle = (t / 10) * Math.PI * 0.6;
      camera.position.set(Math.sin(angle) * 26, 13.5, Math.cos(angle) * 26);
      camera.lookAt(0, 11.5, 0);
      camera.fov = 38;
      camera.updateProjectionMatrix();
      st.fadeAlpha = 0;
      hero.update({ openFrac: 0.72, cutaway: 0.85, breezeTime: t, backlit: 0.2 });
      neighbor.update({ openFrac: 0.85, cutaway: 0, breezeTime: t, backlit: 0.2 });
      field.updateField({ openFn: () => 0.0, breezeTime: t, backlit: 0.12 });
    } else {
      camera.position.set(st.camPos[0], st.camPos[1], st.camPos[2]);
      camera.lookAt(st.camTarget[0], st.camTarget[1], st.camTarget[2]);
      camera.fov = st.fov;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();

      hero.update({
        openFrac: st.heroOpen,
        cutaway: st.cutaway,
        breezeTime: t,
        backlit: st.ptfeBacklit,
        selectionGlow: st.pilot12Glow,
      });

      neighbor.update({
        openFrac: st.neighborOpen,
        cutaway: 0,
        breezeTime: t + 0.8,
        backlit: st.ptfeBacklit,
        selectionGlow: st.pilot12Glow,
      });

      field.updateField({
        openFn: st.ringOpen,
        breezeTime: t,
        backlit: st.ptfeBacklit,
        pilot12Glow: st.pilot12Glow,
      });
    }

    // Atmosphere & Sun update
    const sunDirX = Math.cos(st.sunAzim) * Math.cos(st.sunElev);
    const sunDirY = Math.sin(st.sunElev);
    const sunDirZ = Math.sin(st.sunAzim) * Math.cos(st.sunElev);
    sun.position.set(sunDirX * 95, sunDirY * 95, sunDirZ * 95);
    sun.target.position.set(0, 0, -10);
    sun.intensity = st.sunIntensity;

    tmpTop.copy(colNoonTop).lerp(colGoldTop, st.bloomMorning * 0.55 + st.duskMix * 0.6).lerp(colNightTop, st.nightMix);
    tmpHor.copy(colNoonHor).lerp(colGoldHor, st.bloomMorning * 0.45 + st.duskMix * 0.85).lerp(colNightHor, st.nightMix * 0.85);
    tmpSun.copy(sunColNoon).lerp(sunColGold, st.bloomMorning * 0.45 + st.duskMix * 0.9).lerp(sunColNight, st.nightMix * 0.85);

    sun.color.copy(tmpSun);
    env.skyUniforms.uTopColor.value.copy(tmpTop);
    env.skyUniforms.uHorizonColor.value.copy(tmpHor);
    env.skyUniforms.uSunDir.value.set(sunDirX, sunDirY, sunDirZ).normalize();
    env.skyUniforms.uSunColor.value.copy(tmpSun);
    env.skyUniforms.uSunGlow.value = lerp(0.55, 0.25, st.nightMix);
    fog.color.copy(tmpHor);
    fog.density = lerp(0.0031, 0.0042, st.nightMix);

    hemi.intensity = lerp(0.76, 0.44, st.nightMix);
    scene.environmentIntensity = lerp(0.88, 0.36, st.nightMix);

    // Twilight architectural illumination
    uMats.uplightMat.emissiveIntensity = st.lanternGlow * 2.2;
    env.lanternMat.emissiveIntensity = st.lanternGlow * 2.4;

    crowd.update({
      t,
      crowdDensity: st.crowdDensity,
      shadeSeek: st.crowdShade,
    });

    fx.update({
      t,
      mistIntensity: st.mistIntensity,
      dustOpacity: lerp(0.42, 0.18, st.nightMix),
    });

    composer.render();
    overlay.draw(st, camera);
  };

  // Render frame 0 cleanly so initial page ready state is populated
  window.render(0);
  window.READY = true;
}

init().catch((err) => {
  console.error(err);
  throw err;
});
