// One WebGL stage for the whole site. The <canvas id="stage"> is persisted across page changes
// (transition:persist), so this module runs once and switches scenes on astro:page-load.
//
// Step 3: inner pages show a halftone "room" in their left half, and every page change morphs
// the canvas (dissolve + fly-through) instead of cutting.
//
// Step 2: home scene = blurred portrait + rotating wireframe box; inside the box the portrait
// becomes a halftone of dots and crosses that break off at the edges and avoid the cursor.
import * as THREE from 'three';
import { createVolume } from './volume';

const INK = new THREE.Color('#282828');
const BG = new THREE.Color('#E8E8E6');

// ---------- shaders ----------
const pointsVert = /* glsl */ `
  uniform sampler2D uTex;
  uniform sampler2D uMask;
  uniform float uTime, uDpr, uSize, uFade;
  uniform vec2 uMouse, uBoxC;
  attribute vec2 aUv;
  attribute float aSeed;
  varying float vA;
  varying float vCross;

  void main() {
    vec4 tex = texture2D(uTex, aUv);
    float lum = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
    lum = smoothstep(0.08, 0.82, lum); // stretch mid-tones so faces read clearly
    float dark = (1.0 - lum) * tex.a * smoothstep(0.0, 0.22, aUv.y);

    vec3 p = position;
    // where this grid point lands on screen -> how deep inside the projected box it is
    vec4 clip0 = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    float m = texture2D(uMask, clip0.xy / clip0.w * 0.5 + 0.5).r;

    // edge particles break off and drift outward, fading as they go
    float edge = smoothstep(0.85, 0.12, m) * step(0.04, m);
    float breaks = step(0.45, fract(aSeed * 13.7));
    float life = fract(uTime * 0.07 + aSeed * 7.13);
    vec2 dir = normalize(p.xy - uBoxC + vec2(1e-4));
    vec2 wander = vec2(sin(uTime * 0.9 + aSeed * 40.0), cos(uTime * 0.7 + aSeed * 31.0)) * 0.08;
    p.xy += (dir * life * 1.4 + wander) * edge * breaks;

    // page change: particles scatter as the home scene fades
    float scatter = 1.0 - uFade;
    p.xy += vec2(fract(aSeed * 17.31) - 0.5, fract(aSeed * 29.17) - 0.5) * scatter * scatter * 9.0;

    // cursor pushes particles away
    vec2 d = p.xy - uMouse;
    float dl = length(d);
    p.xy += normalize(d + vec2(1e-4)) * smoothstep(1.3, 0.0, dl) * 0.55;
    p.z += sin(aSeed * 50.0 + uTime * 1.3) * 0.03;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);

    float fade = mix(1.0, 1.0 - life, edge * breaks);
    vA = step(0.04, m) * fade * uFade;
    vCross = step(0.86, fract(aSeed * 91.3));
    float sz = uSize * pow(dark, 0.85) * (vCross > 0.5 ? 1.35 : 1.0);
    gl_PointSize = (dark < 0.06 || vA < 0.01) ? 0.0 : sz * uDpr;
  }
`;

const pointsFrag = /* glsl */ `
  uniform vec3 uInk;
  varying float vA;
  varying float vCross;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float a;
    if (vCross > 0.5) {
      float t = 0.11;
      a = ((abs(c.x) < t && abs(c.y) < 0.45) || (abs(c.y) < t && abs(c.x) < 0.45)) ? 1.0 : 0.0;
    } else {
      a = smoothstep(0.5, 0.38, length(c));
    }
    a *= vA;
    if (a < 0.01) discard;
    gl_FragColor = vec4(uInk, a);
  }
`;

const planeVert = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

const planeFrag = /* glsl */ `
  uniform sampler2D uTex;
  uniform sampler2D uMask;
  uniform vec2 uRes;
  uniform vec3 uBg;
  uniform float uFade;
  varying vec2 vUv;
  void main() {
    vec4 t = texture2D(uTex, vUv, 4.5);            // high mip bias = soft blur
    float l = dot(t.rgb, vec3(0.299, 0.587, 0.114));
    vec3 col = mix(uBg, vec3(l * 0.9), 0.6);        // muted grey, no colour
    float m = texture2D(uMask, gl_FragCoord.xy / uRes).r;
    float bottom = smoothstep(0.0, 0.22, vUv.y);           // fade out the cut-off bottom edge
    gl_FragColor = vec4(col, t.a * bottom * (1.0 - m * 0.85) * uFade * 0.9);
  }
`;

// Halftone "room": nested rectangles receding to a vanishing point, drawn as a dot screen.
// A light travels through the depth, so the dot sizes slowly change.
const roomVert = /* glsl */ `
  void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const roomFrag = /* glsl */ `
  uniform vec2 uRes;      // drawing buffer px
  uniform float uDpr, uTime, uRoom, uFly, uCell;
  uniform vec4 uRect;     // x0, y0, x1, y1 in CSS px from the top-left
  uniform vec2 uVP;       // vanishing point offset, -1..1
  uniform vec3 uInk;

  float softBox(vec2 p, vec2 a, vec2 b) {
    vec2 d = max(a - p, p - b);
    return 1.0 - smoothstep(0.0, 40.0, max(d.x, d.y));
  }

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

  // darkness of the room (0 = paper, 1 = ink) at a point in rect space (-1..1)
  float room(vec2 uv) {
    vec2 q = uv - uVP * 0.25;
    float n = max(abs(q.x), abs(q.y));
    float z = 1.0 / max(n, 0.07);                     // depth: 1 at the frame, grows inward
    // which surface: floor, ceiling or walls
    float floorF = step(abs(q.x), -q.y);
    float ceilF = step(abs(q.x), q.y);
    float base = mix(0.2, 0.1, floorF);
    base = mix(base, 0.3, ceilF);
    // nested rectangles every 0.9 of depth, drifting when pages change
    float k = (z - 1.0 + uFly) / 0.9;
    float line = 1.0 - smoothstep(0.0, 0.07 * z, abs(fract(k + 0.5) - 0.5) * z * 0.9);
    // travelling light
    float lz = 1.6 + 4.5 * (0.5 + 0.5 * sin(uTime * 0.22));
    float light = exp(-pow((z - lz) * 0.8, 2.0));
    // fog toward the back wall
    float fog = smoothstep(3.5, 13.0, z);
    float d = base + line * 0.3 - light * 0.18 + fog * 0.28;
    return clamp(d, 0.0, 1.0);
  }

  void main() {
    vec2 css = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr;
    if (css.x < uRect.x || css.x > uRect.z || css.y < uRect.y || css.y > uRect.w) discard;

    vec2 cellId = floor(css / uCell);
    vec2 center = (cellId + 0.5) * uCell;
    vec2 size = uRect.zw - uRect.xy;
    vec2 uv = (center - uRect.xy) / size * 2.0 - 1.0;
    uv.y = -uv.y;

    float dark = room(uv) * 0.8;
    // keep the fixed UI readable: thin the dots behind the top-left and bottom-left controls
    float ui = max(softBox(center, vec2(0.0), vec2(310.0, 230.0)), softBox(center, vec2(0.0, uRect.w - 190.0), vec2(300.0, uRect.w)));
    dark *= 1.0 - 0.8 * ui;
    // soft edges of the region
    vec2 e = min(center - uRect.xy, uRect.zw - center);
    dark *= smoothstep(0.0, 48.0, min(e.x, e.y));
    // morph: cells appear/disappear in a noisy dissolve
    float h = hash(cellId);
    dark *= smoothstep(h - 0.15, h + 0.15, uRoom * 1.3 - 0.15);

    float r = uCell * 0.5 * sqrt(dark) * 1.05;
    float dist = length(css - center);
    float a = 1.0 - smoothstep(r - 0.6, r + 0.6, dist);
    if (a < 0.01) discard;
    gl_FragColor = vec4(uInk, a * 0.7);
  }
`;

// ---------- placeholder portrait (until public/portrait.png exists) ----------
function placeholderPortrait(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 800;
  c.height = 1000;
  const g = c.getContext('2d')!;
  const shade = (x: number, y: number, r: number) => {
    const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r * 1.1);
    gr.addColorStop(0, '#d6d6d6');
    gr.addColorStop(0.55, '#7a7a7a');
    gr.addColorStop(1, '#1e1e1e');
    return gr;
  };
  g.fillStyle = shade(400, 860, 360);
  g.beginPath();
  g.moveTo(60, 1000);
  g.bezierCurveTo(80, 780, 240, 700, 400, 700);
  g.bezierCurveTo(560, 700, 720, 780, 740, 1000);
  g.fill();
  g.fillStyle = '#4a4a4a';
  g.fillRect(335, 560, 130, 170);
  g.fillStyle = shade(400, 400, 200);
  g.beginPath();
  g.ellipse(400, 400, 150, 192, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#1a1a1a';
  g.beginPath();
  g.ellipse(400, 290, 162, 118, 0, Math.PI, 0);
  g.fill();
  return c;
}

// ---------- stage ----------
let started = false;

export function initStage() {
  if (started) return;
  started = true;

  const canvas = document.getElementById('stage') as HTMLCanvasElement | null;
  if (!canvas) return;
  const root = document.documentElement;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch {
    root.classList.add('no-webgl');
    return;
  }
  root.classList.add('webgl');
  renderer.setClearColor(0x000000, 0);

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0, 10);
  const scene = new THREE.Scene();
  const maskScene = new THREE.Scene();
  const maskRT = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });

  const U = {
    uTex: { value: null as THREE.Texture | null },
    uMask: { value: maskRT.texture },
    uTime: { value: 0 },
    uDpr: { value: 1 },
    uSize: { value: 6 },
    uFade: { value: 0 },
    uMouse: { value: new THREE.Vector2(999, 999) },
    uBoxC: { value: new THREE.Vector2() },
    uRes: { value: new THREE.Vector2(1, 1) },
    uInk: { value: INK },
    uBg: { value: BG },
    uRoom: { value: 0 },
    uFly: { value: 0 },
    uCell: { value: 8 },
    uRect: { value: new THREE.Vector4(0, 0, 1, 1) },
    uVP: { value: new THREE.Vector2(0, 0) },
  };

  // halftone room (full-screen quad, clipped to the left half of inner pages)
  const room = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({ uniforms: U, vertexShader: roomVert, fragmentShader: roomFrag, transparent: true, depthTest: false, depthWrite: false }),
  );
  room.frustumCulled = false;
  room.renderOrder = -1;
  scene.add(room);

  // blurred portrait plane
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({ uniforms: U, vertexShader: planeVert, fragmentShader: planeFrag, transparent: true, depthTest: false }),
  );
  plane.renderOrder = 0;
  scene.add(plane);

  // halftone particles (geometry rebuilt on resize)
  const pointsMat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: pointsVert, fragmentShader: pointsFrag, transparent: true, depthTest: false });
  const points = new THREE.Points(new THREE.BufferGeometry(), pointsMat);
  points.renderOrder = 1;
  points.frustumCulled = false;
  scene.add(points);

  // wireframe box + solid twin that draws the mask
  const box = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
    new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0 }),
  );
  box.renderOrder = 2;
  scene.add(box);
  const boxSolid = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  maskScene.add(boxSolid);

  let imgAspect = 0.8;
  let W = 0, H = 0, k = 1; // k = world units per CSS pixel

  function buildPoints(pw: number, ph: number, spacing: number) {
    const cols = Math.floor(pw / spacing), rows = Math.floor(ph / spacing);
    const n = cols * rows;
    const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), seed = new Float32Array(n);
    let i = 0;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++, i++) {
      const u = (x + 0.5) / cols, v = (y + 0.5) / rows;
      pos[i * 3] = (u - 0.5) * pw * k;
      pos[i * 3 + 1] = (v - 0.5) * ph * k;
      uv[i * 2] = u;
      uv[i * 2 + 1] = v;
      seed[i] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aUv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    points.geometry.dispose();
    points.geometry = g;
  }

  let bw = 1, bh = 1;
  const tag = document.getElementById('box-tag');
  const corner = new THREE.Vector3();
  function layout() {
    W = innerWidth; H = innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    const visH = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
    k = visH / H;
    const mobile = W < 768;
    // portrait larger than the box: the blurred copy spills out around it, the halftone fills it
    const ph = mobile ? Math.min(H * 0.7, (W * 0.95) / imgAspect) : Math.min(H * 1.15, (W * 0.7) / imgAspect);
    const pw = ph * imgAspect;
    plane.scale.set(pw * k, ph * k, 1);
    const spacing = mobile ? 7 : 6;
    U.uSize.value = spacing * 1.15;
    U.uCell.value = mobile ? 10 : 8;
    U.uDpr.value = dpr;
    buildPoints(pw, ph, spacing);
    // wide, shallow box seen face-on; its front face sits at z=0 so it matches the CSS px size
    bw = mobile ? W * 0.86 : Math.min(W * 0.5, H * 1.15);
    bh = mobile ? H * 0.42 : H * 0.62;
    const bd = bh * 0.55;
    box.scale.set(bw * k, bh * k, bd * k);
    boxSolid.scale.copy(box.scale);
    const cy = mobile ? -H * 0.02 : -H * 0.03; // box centre (CSS px, up = +)
    box.position.set(0, cy * k, -bd * 0.5 * k);
    boxSolid.position.copy(box.position);
    // put the face in the box: the photo has a lot of hair above the eyes, so lift it
    const py = cy * k + ph * 0.17 * k;
    plane.position.set(0, py, 0);
    points.position.set(0, py, 0);
    U.uBoxC.value.set(0, cy * k);
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    U.uRes.value.copy(size);
    maskRT.setSize(Math.max(4, Math.round(size.x / 6)), Math.max(4, Math.round(size.y / 6)));
  }

  function setTexture(src: TexImageSource | HTMLCanvasElement, aspect: number) {
    const tex = src instanceof HTMLCanvasElement ? new THREE.CanvasTexture(src) : new THREE.Texture(src as HTMLImageElement);
    tex.needsUpdate = true;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    U.uTex.value?.dispose();
    U.uTex.value = tex;
    imgAspect = aspect;
    layout();
  }

  // load the portrait, fall back to the drawn silhouette
  const ph = placeholderPortrait();
  setTexture(ph, ph.width / ph.height);
  const img = new Image();
  img.onload = () => setTexture(img, img.naturalWidth / img.naturalHeight);
  img.src = canvas.dataset.portrait || '/portrait.png';

  // input
  const mouseNdc = new THREE.Vector2(0, 0);
  const tilt = new THREE.Vector2(0, 0);
  addEventListener('pointermove', (e) => {
    mouseNdc.set((e.clientX / W) * 2 - 1, -(e.clientY / H) * 2 + 1);
    U.uMouse.value.set((e.clientX - W / 2) * k, -(e.clientY - H / 2) * k);
  });
  document.addEventListener('pointerleave', () => U.uMouse.value.set(999, 999));
  addEventListener('resize', layout);

  // scene mode per page
  // Each inner page sits at its own depth and vanishing point in the room, so moving between
  // them flies through the rectangles instead of cutting.
  const ROOMS: Record<string, { fly: number; vp: [number, number] }> = {
    projects: { fly: 0, vp: [0.15, 0.1] },
    about: { fly: 1.8, vp: [-0.2, 0.15] },
    contact: { fly: 3.6, vp: [0.05, -0.2] },
  };
  let target = 0; // home scene: 1 on home, 0 elsewhere
  let roomTarget = 0; // room: 1 on inner pages
  const flyTarget = new THREE.Vector3(0, 0, 0); // x,y = vanishing point, z = depth
  const flyNow = new THREE.Vector3(0, 0, 0);
  // wait for the preloader before fading the scene in
  let ready = !document.getElementById('preloader') || root.classList.contains('ready');
  addEventListener('site:ready', () => { ready = true; setMode(); });
  // ClientRouter swaps <html> attributes on navigation: keep the webgl flag
  document.addEventListener('astro:after-swap', () => root.classList.add('webgl'));

  const setMode = () => {
    const page = root.dataset.page || 'home';
    target = page === 'home' && ready ? 1 : 0;
    roomTarget = page !== 'home' && ready ? 1 : 0;
    const r = ROOMS[page];
    if (r) flyTarget.set(r.vp[0], r.vp[1], r.fly);
    wake();
  };
  // start the outgoing morph as soon as navigation begins, not after the new page loads
  document.addEventListener('astro:before-preparation', (e) => {
    const to = (e as any).to as URL | undefined;
    const path = to?.pathname.replace(/\/$/, '') || '/';
    if (path === '/') { roomTarget = 0; target = 1; }
    else { target = 0; roomTarget = 1; const r = ROOMS[path.slice(1)]; if (r) flyTarget.set(r.vp[0], r.vp[1], r.fly); }
    wake();
  });

  // region the room is drawn in (CSS px)
  function roomRect() {
    if (W < 768) {
      const h = Math.max(0, H * 0.48 - scrollY);
      U.uRect.value.set(0, 0, W, h);
    } else U.uRect.value.set(0, 0, W / 2 + (W / 2) * vol.blend, H); // volumetric: room fills the screen
  }

  // loop: pauses in hidden tabs and when nothing is visible
  const clock = new THREE.Clock();
  let raf = 0;
  let spin = 0;
  const vol = createVolume(renderer, () => wake());
  function frame() {
    raf = 0;
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!reduce) { U.uTime.value += dt; spin += dt * 0.18; }
    U.uFade.value += (target - U.uFade.value) * Math.min(1, dt * 4);
    (box.material as THREE.LineBasicMaterial).opacity = U.uFade.value * 0.4;
    U.uRoom.value += (roomTarget - U.uRoom.value) * Math.min(1, dt * 2.2);
    flyNow.lerp(flyTarget, Math.min(1, dt * 1.6));
    vol.update(dt, W, H);
    U.uFly.value = flyNow.z + vol.progress * 1.1 * vol.blend; // the room flies with the slabs
    U.uVP.value.set(flyNow.x, flyNow.y);
    roomRect();
    room.visible = U.uRoom.value > 0.002;
    points.visible = plane.visible = box.visible = U.uFade.value > 0.002;

    tilt.lerp(mouseNdc, Math.min(1, dt * 3));
    // face-on, leaning a little toward the cursor and breathing slowly
    box.rotation.set(tilt.y * -0.1 + Math.sin(spin * 0.7) * 0.025, tilt.x * 0.16 + Math.sin(spin) * 0.04, 0);
    boxSolid.rotation.copy(box.rotation);
    if (tag) {
      // pin the name tag to the front-top-left corner
      box.updateMatrixWorld(); camera.updateMatrixWorld();
      corner.set(-0.5, 0.5, 0.5);
      box.localToWorld(corner).project(camera);
      tag.style.transform = `translate(${(corner.x * 0.5 + 0.5) * W}px, ${(-corner.y * 0.5 + 0.5) * H}px) translateY(-100%)`;
      tag.style.opacity = String(U.uFade.value);
    }

    if (points.visible) {
      renderer.setRenderTarget(maskRT);
      renderer.setClearColor(0x000000, 1);
      renderer.clear();
      renderer.render(maskScene, camera);
      renderer.setRenderTarget(null);
    }
    renderer.setClearColor(0x000000, 0);
    renderer.render(scene, camera);
    vol.render();

    const idle = target === 0 && U.uFade.value < 0.002 && roomTarget === 0 && U.uRoom.value < 0.002 && !vol.active;
    if (idle) renderer.clear();
    if (!document.hidden && !idle) raf = requestAnimationFrame(frame);
  }
  function wake() {
    if (!raf && !document.hidden) { clock.getDelta(); raf = requestAnimationFrame(frame); }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
  layout();
  document.addEventListener('astro:page-load', setMode);
  setMode();
}
