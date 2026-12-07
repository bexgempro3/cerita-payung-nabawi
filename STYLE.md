# Style: Sun-Carved Marble & Kinetic Tensile Architecture

## 1. Medium & Render Pipeline
- **Medium:** Hybrid 3D + 2D — Vanilla Three.js WebGL2 (`THREE.WebGLRenderer`, `SRGBColorSpace`, `ACESFilmicToneMapping` exposure `1.08`, `PCFSoftShadowMap` 2048px shadow map) layered beneath a full-frame transparent HTML5 Canvas 2D architectural HUD, technical callout, title, and subtitle overlay (`1280x720`).
- **Render Passes:** WebGL2 HDR MSAA `WebGLRenderTarget` (`HalfFloatType`, `samples: 4`) -> `EffectComposer`: `RenderPass` -> `GTAOPass` (ground-truth ambient occlusion radius `0.85`, samples `16`) -> selective `UnrealBloomPass` (`threshold: 1.05`, `strength: 0.22`, `radius: 0.45`) -> `OutputPass`, composited under 2D crisp hairline annotations and typography.
- **Resolution & Frame Rate:** `1280x720` @ `24 fps`.
- **Visual Craft Standard:** Tactile architectural realism fused with Swiss-German engineering precision: real beveled multi-part mechanical linkages, woven PTFE membrane curvature with subtle subsurface glow, veined white marble courtyard tiles with metallic geometric inlays, genuine cast shadows shifting smoothly across populated scale planes, and razor-sharp editorial 2D drafting hairlines.

## 2. Color System
| Role | Hex | Usage & Coverage |
| :--- | :--- | :--- |
| Primary Background / Sky | `#D8B888` -> `#1C2A4A` | Desert noon haze (`#E9C795`) transitioning through warm amber dusk (`#D98A4E`) to deep twilight indigo (`#182442`) (~30% frame) |
| Shadow / Dark Anchor | `#1D1B22` | Deep bronze mechanical recesses, cast shadow cores, and wrought iron trims (~12% frame) |
| Midtone / Structure | `#F2ECE1` | Veined white marble plaza pavers (`#F2ECE1`), warm travertine stone arches (`#DEC9A4`), and cool slate shade wash (`#A9B8C8`) (~40% frame) |
| Hero Subject | `#E7D3AE` | Sand-toned PTFE tensile canopy membranes (`#E7D3AE`), mosaic column cladding (`#C8B594`), and brushed titanium-steel struts (`#6D747E`) (~25% frame) |
| Focal Accent / Light | `#C99A3B` & `#1D6B4B` | Burnished brass hydraulic rings & dome finials (`#C99A3B`) paired with deep emerald architectural dome patina (`#1D6B4B`) (~8% frame) |
| Typography / Caption | `#FFF9EE` on `rgba(18, 22, 32, 0.76)` | Warm ivory caption text with crisp `1px` gold hairline accent (`#D4AF63`) and soft pill backing for guaranteed contrast in both sunlit glare and twilight |

## 3. Surface, Material & Form Language
- **Geometry / Line Grammar:** Architectural elements follow strict octagonal and radial symmetry (`8`-fold canopy ribs, pointed horseshoe/trefoil arch colonnades, chamfered column bases via `ExtrudeGeometry` & `LatheGeometry`, mechanical arms via `RoundedBoxGeometry` & `TubeGeometry`). Canopy membranes use parametric catenary-sag radial meshes (`segments >= 24`) with raised radial ridge ribs and crisp edge tension cables—never flat cones or rigid pyramids.
- **Surface Finish & Texture:** Seeded 1024px/512px procedural offscreen `<canvas>` PBR maps (`map`, `roughnessMap`, `bumpMap`):
  - **Plaza Marble:** Fine directional calcite veins, subtle tile bevel grout lines, brass geometric eight-point star inlays, low roughness (`0.18–0.32`) with subtle `clearcoat: 0.25` catching sky reflections.
  - **PTFE Canopy Membrane:** Woven fiberglass micro-grid texture (`roughness: 0.58`), `sheen: 0.35`, warm `emissive` backlit transmittance modulated by sun elevation, `THREE.DoubleSide` only on the thin membrane sheet.
  - **Hydraulic & Structural Steel:** Brushed anisotropic-feel metallic finish (`metalness: 0.85`, `roughness: 0.28–0.40`) contrasted against glazed ceramic mosaic tile bands (`clearcoat: 0.65`, `roughness: 0.16`) and burnished brass rings (`#C99A3B`, `metalness: 0.9`, `roughness: 0.22`).
- **Scale & Detail Density:** Macro silhouettes read instantly against sky/marble; medium mechanical joints (collar sleeves, diagonal toggle linkages, rib knuckles) animate cleanly in close-up; micro details (brass corner medallions, misting nozzle grilles, stylized human crowd scale figures `~1.72m`, floating dust/mist particles) establish monumental 25-meter canopy scale.

## 4. Lighting, Value & Atmosphere
- **Key / Fill / Rim Setup:** One primary directional sun light (`2048x2048` `PCFSoftShadowMap`, tight frustum, `bias: -0.0004`, `normalBias: 0.025`) sweeping azimuth/elevation across the diurnal arc (`#FFF1D0` harsh midday -> `#FFB96E` golden hour -> `#8FA8D6` twilight moonlight), backed by a custom PMREM sky-dome + softbox IBL environment (`envMapIntensity: 0.85`) and `HemisphereLight` (`#F5E5C8` sky / `#8B7558` warm stone bounce). Selective warm column uplights (`#FFCA7A`) activate smoothly as dusk arrives.
- **Depth & Atmosphere:** Custom vertex/fragment gradient sky dome paired with matching `FogExp2` (`density: 0.0032` to `0.0055`) that separates foreground hero canopies from distant colonnades, dome, and minarets, plus animated additive/translucent mist plumes and sunlit dust motes.
- **Post-FX Restraint:** `GTAOPass` for crisp contact shadows at column bases and mechanical hinges; subtle `UnrealBloomPass` strictly above `threshold: 1.05` so only specular sun glints, brass rings, and twilight lanterns bloom softly without washing out marble texture.

## 5. Camera & Composition Grammar
- **Lens / Framing Set:** `24mm` sweeping architectural wide shots (plaza scale), `38mm` natural documentary tracking shots, `75–95mm` telephoto compression for rhythmic overlapping canopy arrays and mechanical X-ray close-ups. Camera `near: 0.1`, `far: 420`.
- **Motion Feel:** Architectural poise—smooth `cubic-bezier` / `smootherstep` crane arcs, deliberate orbital reveals around mechanical pivots, and crisp `0.45s` axial push-ins locked to narrative turns. No handheld jitter.

## 6. Typography & Subtitles
- **Fonts (Self-Hosted):** Display: `Cinzel` (`assets/fonts/Cinzel-SemiBold.ttf`) for monumental architectural titles; Body / Technical HUD / Subtitles: `Plus Jakarta Sans` (`assets/fonts/PlusJakartaSans-Medium.ttf`, `PlusJakartaSans-SemiBold.ttf`).
- **Title & Caption Layout:** Opening title centered in lower-left/upper-third safe margin with thin animated brass drafting rule (`1px`); technical callouts use crisp architectural leader lines (`45°` elbow + `2px` dot anchor) locked via 3D->2D screen projection; subtitles sit in the bottom safe zone (`y = 656px`, `max-width: 820px`) inside a dark translucent pill with soft gold edge rule, minimum `1.8s` dwell.

## 7. Acoustic Aesthetic
- **Spatial Character:** Expansive open marble courtyard transitioning to intimate mechanical interior acoustics during engineering cutaways (`room(size=0.68, mix=0.26, damp=0.45)` outdoors; `room(size=0.22, mix=0.14, damp=0.62)` for close hydraulic inspection).
- **Sonic Palette:** Authentic CC0 desert wind, distant courtyard crowd murmur, and pressurized mist hiss layered with bespoke Python `dsp.py` physical-modeling cues: damped heavy steel servo hydraulics (`sweep` + `bp(pink)`), resonant bronze latch clicks (`modal()`), deep 40-ton structural thrum, and crisp woven PTFE fabric tension snaps (`swept_bp` + tight noise burst).
