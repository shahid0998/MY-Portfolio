// Step 5: VOLUMETRIC MODE (desktop only, ≥768px).
// The right-hand panels slide away and each one becomes a thick 3D slab floating in the halftone room,
// at its own depth. Scroll, drag or use the arrow keys to move through them; hover tilts a slab;
// click (or Enter) opens it, which returns to flat mode and scrolls to that panel.
import * as THREE from 'three';

const GAP = 5.2; // depth between slabs
const SLAB_W = 4.4;
const SLAB_H = SLAB_W / 1.6;
const SLAB_D = 0.34; // thickness

interface Slab {
  mesh: THREE.Mesh;
  el: HTMLElement;
  base: THREE.Vector3;
  baseRotY: number;
  tilt: THREE.Vector2;
  mats: THREE.Material[];
}

// ---------- panel -> canvas texture ----------
function wrap(g: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (g.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
    if (lines.length === maxLines) break;
  }
  if (line && lines.length < maxLines) lines.push(line);
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) lines[maxLines - 1] += '…';
  return lines;
}
const txt = (el: Element | null | undefined) => (el as HTMLElement | null)?.innerText?.replace(/\s+\n/g, '\n').trim() || '';

function drawPanel(el: HTMLElement, i: number, total: number): THREE.CanvasTexture {
  const Wc = 1024, Hc = 640, pad = 56;
  const c = document.createElement('canvas');
  c.width = Wc; c.height = Hc;
  const g = c.getContext('2d')!;
  const dark = el.classList.contains('dark');
  const fg = dark ? '#f2f2ef' : '#282828';
  const mute = dark ? '#8e8e8a' : '#9c9c9c';
  g.fillStyle = dark ? '#343434' : '#ffffff';
  g.fillRect(0, 0, Wc, Hc);
  g.fillStyle = dark ? 'rgba(255,255,255,0.07)' : 'rgba(40,40,40,0.07)';
  for (let y = 4; y < Hc; y += 8) for (let x = 4; x < Wc; x += 8) g.fillRect(x, y, 1.5, 1.5);
  g.textBaseline = 'top';
  const mono = (px: number) => `400 ${px}px "IBM Plex Mono", ui-monospace, monospace`;
  const sans = (px: number) => `500 ${px}px "Inter Tight", system-ui, sans-serif`;

  // header row: counter + label
  g.font = mono(24);
  g.fillStyle = mute;
  g.fillText(`${i + 1}/${total}`, pad, pad);
  const label = txt(el.querySelector('h2.mono, .status, figcaption'));
  if (label) {
    g.textAlign = 'right';
    g.fillText(label.toUpperCase(), Wc - pad, pad);
    g.textAlign = 'left';
  }

  // optional image area for project cards (first loaded screenshot, else a dotted block)
  let y = pad + 64;
  if (el.querySelector('.carousel')) {
    const img = el.querySelector<HTMLImageElement>('.slide img');
    const bh = 250;
    if (img?.complete && img.naturalWidth) {
      const s = Math.max((Wc - pad * 2) / img.naturalWidth, bh / img.naturalHeight);
      g.save(); g.beginPath(); g.rect(pad, y, Wc - pad * 2, bh); g.clip();
      g.drawImage(img, pad, y, img.naturalWidth * s, img.naturalHeight * s); g.restore();
    } else {
      g.fillStyle = dark ? '#2c2c2c' : '#dcdcd9';
      g.fillRect(pad, y, Wc - pad * 2, bh);
      g.fillStyle = dark ? 'rgba(255,255,255,0.12)' : 'rgba(40,40,40,0.12)';
      for (let yy = y + 4; yy < y + bh; yy += 6) for (let xx = pad + 4; xx < Wc - pad; xx += 6) g.fillRect(xx, yy, 1.2, 1.2);
    }
    y += bh + 30;
  }

  // title
  const heads = [...el.querySelectorAll('h1, h2:not(.mono), h3')];
  const hasMain = el.querySelector('h1, h2:not(.mono)');
  let title = hasMain ? txt(hasMain) : heads.length > 1 ? heads.map(txt).join(' · ') : txt(heads[0]) || label || txt(el.querySelector('figcaption'));
  const big = y < 200 ? 104 : 64;
  g.font = sans(big);
  g.fillStyle = fg;
  (g as any).letterSpacing = `${-big * 0.045}px`;
  const tLines = title.split('\n').flatMap((t) => wrap(g, t, Wc - pad * 2, 2)).slice(0, 2);
  for (const l of tLines) { g.fillText(l, pad, y); y += big * 0.95; }
  (g as any).letterSpacing = '0px';

  // body: first paragraph, else list/table text
  const body = txt(el.querySelector('p:not(.mono)')) ||
    [...el.querySelectorAll('li, td:last-child')].slice(0, 5).map(txt).join(' · ');
  if (body) {
    g.font = `400 28px "Inter Tight", system-ui, sans-serif`;
    g.fillStyle = dark ? '#d8d8d4' : '#444';
    y += 14;
    for (const l of wrap(g, body.replace(/\n/g, ' '), Wc - pad * 2, y > 420 ? 2 : 3)) { g.fillText(l, pad, y); y += 36; }
  }

  // footer
  g.font = mono(22);
  g.fillStyle = mute;
  const tags = txt(el.querySelector('.tags'));
  if (tags) g.fillText(tags.replace(/\n/g, ' · ').toUpperCase().slice(0, 60), pad, Hc - pad - 22);
  g.textAlign = 'right';
  g.fillStyle = fg;
  g.fillText('CLICK TO OPEN →', Wc - pad, Hc - pad - 22);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createVolume(renderer: THREE.WebGLRenderer, wake: () => void) {
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2(9, 9);
  const root = document.documentElement;
  let slabs: Slab[] = [];
  let on = false;
  let blend = 0;
  let prog = 0, progTarget = 0;
  let hovered = -1;
  let drag: { x: number; y: number; moved: number } | null = null;

  const sideMat = (c: string) => new THREE.MeshBasicMaterial({ color: c, transparent: true });

  function clear() {
    for (const s of slabs) {
      scene.remove(s.mesh);
      s.mesh.geometry.dispose();
      s.mats.forEach((m) => { (m as THREE.MeshBasicMaterial).map?.dispose(); m.dispose(); });
      s.mesh.children.forEach((c) => { (c as THREE.LineSegments).geometry.dispose(); ((c as THREE.LineSegments).material as THREE.Material).dispose(); });
    }
    slabs = [];
  }

  async function build() {
    clear();
    await document.fonts.ready;
    const panels = [...document.querySelectorAll<HTMLElement>('.split-right > .panel')];
    const geo = new THREE.BoxGeometry(SLAB_W, SLAB_H, SLAB_D);
    slabs = panels.map((el, i) => {
      const dark = el.classList.contains('dark');
      const front = new THREE.MeshBasicMaterial({ map: drawPanel(el, i, panels.length), transparent: true });
      const edgeA = sideMat(dark ? '#232323' : '#bdbcb6');
      const edgeB = sideMat(dark ? '#2b2b2b' : '#d2d1cc');
      const back = sideMat(dark ? '#262626' : '#c9c8c2');
      const mats = [edgeA, edgeA, edgeB, edgeB, front, back];
      const mesh = new THREE.Mesh(i === 0 ? geo : geo.clone(), mats);
      const lines = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: '#282828', transparent: true, opacity: 0.6 }));
      mesh.add(lines);
      const side = i === 0 ? 0 : i % 2 ? 1 : -1;
      const base = new THREE.Vector3(side * 1.3, Math.sin(i * 1.9) * 0.55, -i * GAP);
      mesh.position.copy(base);
      scene.add(mesh);
      return { mesh, el, base, baseRotY: -side * 0.3, tilt: new THREE.Vector2(), mats: [...mats, lines.material as THREE.Material] };
    });
    progTarget = prog = 0;
  }

  function open(i: number) {
    const el = slabs[i]?.el;
    set(false);
    const flat = document.querySelector<HTMLInputElement>('input[name="view-mode"][value="flat"]');
    if (flat) flat.checked = true;
    if (el) window.dispatchEvent(new CustomEvent('vol:open', { detail: { el } }));
  }

  async function set(v: boolean) {
    if (v && innerWidth < 768) return;
    if (v === on) return;
    on = v;
    if (on) await build();
    root.classList.toggle('vol', on);
    window.dispatchEvent(new CustomEvent('vol:mode', { detail: { on } }));
    wake();
  }

  // ---------- input (only while volumetric) ----------
  const maxProg = () => Math.max(0, slabs.length - 1);
  const isUi = (t: EventTarget | null) => !!(t as Element)?.closest?.('.ui, .split-left > *, .hire, .menu-btn, .skip');
  addEventListener('wheel', (e) => {
    if (!on) return;
    e.preventDefault();
    progTarget = THREE.MathUtils.clamp(progTarget + e.deltaY * 0.0028, 0, maxProg());
    wake();
  }, { passive: false });
  addEventListener('pointerdown', (e) => {
    if (!on || isUi(e.target)) return;
    drag = { x: e.clientX, y: e.clientY, moved: 0 };
  });
  addEventListener('pointermove', (e) => {
    ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    if (!on) return;
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      progTarget = THREE.MathUtils.clamp(progTarget - (dy + dx) * 0.008, 0, maxProg());
      drag.x = e.clientX; drag.y = e.clientY;
    }
    wake();
  });
  addEventListener('pointerup', (e) => {
    if (!on) return;
    const click = drag && drag.moved < 6;
    drag = null;
    if (click && hovered >= 0 && !isUi(e.target)) open(hovered);
  });
  addEventListener('keydown', (e) => {
    if (!on || (e.target as Element)?.closest?.('input, textarea, select, .hire')) return;
    const n = Math.round(progTarget);
    if (['ArrowDown', 'ArrowRight', 'PageDown', 'j'].includes(e.key)) { e.preventDefault(); progTarget = Math.min(maxProg(), n + 1); }
    else if (['ArrowUp', 'ArrowLeft', 'PageUp', 'k'].includes(e.key)) { e.preventDefault(); progTarget = Math.max(0, n - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); open(Math.round(prog)); }
    else if (e.key === 'Escape') { set(false); const f = document.querySelector<HTMLInputElement>('input[name="view-mode"][value="flat"]'); if (f) f.checked = true; }
    wake();
  });
  document.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.name === 'view-mode') set(t.value === 'volumetric');
  });
  document.addEventListener('astro:before-preparation', () => { if (on) set(false); });
  addEventListener('resize', () => { if (on && innerWidth < 768) set(false); });

  // ---------- per frame ----------
  function update(dt: number, W: number, H: number) {
    blend += ((on ? 1 : 0) - blend) * Math.min(1, dt * 3);
    if (blend < 0.002 && !on) { if (slabs.length) clear(); return; }
    prog += (progTarget - prog) * Math.min(1, dt * 4);
    cam.aspect = W / H;
    cam.updateProjectionMatrix();
    // camera flies along z and drifts toward the slab it is approaching
    const i0 = Math.floor(prog), f = prog - i0;
    const a = slabs[i0]?.base, b = slabs[Math.min(i0 + 1, slabs.length - 1)]?.base;
    const cx = a && b ? THREE.MathUtils.lerp(a.x, b.x, f) * 0.55 : 0;
    const cy = a && b ? THREE.MathUtils.lerp(a.y, b.y, f) * 0.55 : 0;
    // while blending in/out the whole set pulls back from/into the distance
    const intro = (1 - blend) * 10;
    cam.position.set(cx, cy, 6.4 - prog * GAP + intro);
    cam.lookAt(cx * 0.6, cy * 0.6, cam.position.z - 10);

    ray.setFromCamera(ndc, cam);
    const hit = drag && drag.moved > 6 ? [] : ray.intersectObjects(slabs.map((s) => s.mesh), false);
    hovered = hit.length ? slabs.findIndex((s) => s.mesh === hit[0].object) : -1;
    document.body.style.cursor = on ? (hovered >= 0 ? 'pointer' : drag ? 'grabbing' : 'grab') : '';

    slabs.forEach((s, i) => {
      // hover tilt toward the cursor
      let tx = 0, ty = 0;
      if (i === hovered && hit[0].uv) {
        const uv = hit[0].uv;
        tx = -(uv.y - 0.5) * 0.45; ty = (uv.x - 0.5) * 0.6;
      }
      s.tilt.x += (tx - s.tilt.x) * Math.min(1, dt * 6);
      s.tilt.y += (ty - s.tilt.y) * Math.min(1, dt * 6);
      s.mesh.rotation.set(s.tilt.x + Math.sin(performance.now() * 0.0004 + i) * 0.02, s.baseRotY + s.tilt.y, 0);
      // fade slabs passing the camera and far in the fog
      const rel = cam.position.z - s.base.z;
      const alpha = THREE.MathUtils.clamp((rel - 2.6) / 2.4, 0, 1) * THREE.MathUtils.clamp((42 - rel) / 18, 0, 1) * blend;
      s.mesh.visible = alpha > 0.01;
      s.mats.forEach((m) => {
        m.opacity = m.type === 'LineBasicMaterial' ? alpha * 0.6 : alpha;
        m.transparent = alpha < 0.999; // opaque when fully in, so slabs behind never ghost through
      });
    });
  }

  function render() {
    if (blend < 0.002) return;
    const ac = renderer.autoClear;
    renderer.autoClear = false;
    renderer.render(scene, cam);
    renderer.autoClear = ac;
  }

  return {
    update,
    render,
    get blend() { return blend; },
    get active() { return on || blend > 0.002; },
    get progress() { return prog; },
  };
}
