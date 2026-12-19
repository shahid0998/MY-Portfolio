// Step 4: preloader, smooth scroll, scroll-in text, link scramble, nav tilt and the About wireframes.
// Runs once (the module is bundled), and re-binds per page on astro:page-load.
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;
const EASE = 'power3.out';

// ---------- preloader: ring + 0–100% counter, then dissolves into dots ----------
let siteReady = false;
function runPreloader() {
  const pre = document.getElementById('preloader');
  const done = () => {
    siteReady = true;
    document.documentElement.classList.add('ready');
    window.dispatchEvent(new Event('site:ready'));
  };
  if (!pre) return done();
  if (reduce) { pre.remove(); return done(); }

  const ring = pre.querySelector<SVGCircleElement>('.pre-ring circle:last-child')!;
  const num = pre.querySelector<HTMLElement>('.pre-num')!;
  const len = ring.getTotalLength();
  ring.style.strokeDasharray = `${len}`;

  // real progress: fonts, portrait, window load (each a third)
  let progress = 0;
  const bump = () => { progress = Math.min(1, progress + 1 / 3); };
  document.fonts.ready.then(bump);
  const img = new Image();
  img.onload = img.onerror = bump;
  img.src = (document.getElementById('stage') as HTMLElement | null)?.dataset.portrait || '/portrait.png';
  if (document.readyState === 'complete') bump(); else addEventListener('load', bump, { once: true });
  setTimeout(() => { progress = 1; }, 4000); // never trap visitors behind a stuck asset

  const shown = { v: 0 };
  const start = performance.now();
  let last = start;
  const tick = () => {
    // ease toward real progress (time-based, so it is frame-rate independent), never faster than ~1.2s
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const cap = Math.min(1, (now - start) / 1200);
    shown.v += (Math.min(progress, cap) - shown.v) * (1 - Math.exp(-dt * 7));
    if (progress >= 1 && cap >= 1 && shown.v > 0.97) shown.v = 1;
    const pct = Math.round(shown.v * 100);
    num.textContent = `${pct}%`;
    ring.style.strokeDashoffset = `${len * (1 - shown.v)}`;
    if (pct >= 100) {
      pre.classList.add('out'); // CSS: the overlay breaks into shrinking dots
      done();
      setTimeout(() => pre.remove(), 1000);
    } else requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// ---------- smooth scroll ----------
let lenis: Lenis | null = null;
function initLenis() {
  if (reduce) return;
  lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 0.9 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis?.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

// ---------- text fades up line by line from 10% opacity ----------
function wrapWords(el: HTMLElement): HTMLElement[] {
  const words: HTMLElement[] = [];
  const walk = (node: Node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === Node.TEXT_NODE) {
        const parts = (child.textContent || '').split(/(\s+)/);
        const frag = document.createDocumentFragment();
        for (const p of parts) {
          if (!p) continue;
          if (/^\s+$/.test(p)) { frag.append(p); continue; }
          const s = document.createElement('span');
          s.className = 'wd';
          s.textContent = p;
          frag.append(s);
          words.push(s);
        }
        child.replaceWith(frag);
      } else if (child.nodeType === Node.ELEMENT_NODE && !(child as Element).matches('br, svg, img, .blink')) {
        walk(child);
      }
    }
  };
  walk(el);
  return words;
}

function textIn() {
  const lineEls = document.querySelectorAll<HTMLElement>(
    '.split-right h1, .split-right h2:not(.mono), .split-right h3, .split-right p',
  );
  lineEls.forEach((el) => {
    if (el.dataset.split) return;
    el.dataset.split = '1';
    const words = wrapWords(el);
    // group words into visual lines by their top offset
    const tops = [...new Set(words.map((w) => w.offsetTop))].sort((a, b) => a - b);
    words.forEach((w) => { w.dataset.line = String(tops.indexOf(w.offsetTop)); });
    gsap.set(words, { opacity: 0.1, y: 14 });
    ScrollTrigger.create({
      trigger: el,
      start: 'top 92%',
      once: true,
      onEnter: () => gsap.to(words, {
        opacity: 1, y: 0, duration: 0.9, ease: EASE,
        delay: (i) => Number(words[i].dataset.line) * 0.09,
      }),
    });
  });
  // list rows and slides fade up as whole blocks
  gsap.utils.toArray<HTMLElement>('.split-right li, .split-right tr, .slide, .facts > div').forEach((el) => {
    gsap.from(el, { opacity: 0.1, y: 16, duration: 0.8, ease: EASE, scrollTrigger: { trigger: el, start: 'top 95%', once: true } });
  });
}

// ---------- mono links scramble on hover ----------
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+=/<>';
const SCRAMBLE = 'a.mono, .mono a, button.mono, .ul-link, .ui-nav a, .mono label';
function scramble(el: HTMLElement) {
  if (el.dataset.scrambling) return;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.textContent?.trim() ? 1 : 2) });
  const node = walker.nextNode() as Text | null;
  if (!node) return;
  const original = node.textContent || '';
  el.dataset.scrambling = '1';
  const dur = 420;
  const start = performance.now();
  const step = (now: number) => {
    const p = Math.min(1, (now - start) / dur);
    const fixed = Math.floor(p * original.length);
    let out = original.slice(0, fixed);
    for (let i = fixed; i < original.length; i++) {
      out += /\s/.test(original[i]) ? original[i] : GLYPHS[(Math.random() * GLYPHS.length) | 0];
    }
    node.textContent = out;
    if (p < 1) requestAnimationFrame(step);
    else { node.textContent = original; delete el.dataset.scrambling; }
  };
  requestAnimationFrame(step);
}
function initScramble() {
  if (reduce || !fine) return;
  document.addEventListener('pointerover', (e) => {
    const el = (e.target as Element).closest<HTMLElement>(SCRAMBLE);
    if (el && !el.contains(e.relatedTarget as Node)) scramble(el);
  });
}

// ---------- nav blocks tilt in 3D ----------
function initTilt() {
  if (reduce || !fine) return;
  document.addEventListener('pointermove', (e) => {
    const a = (e.target as Element).closest<HTMLElement>('.ui-nav a');
    if (!a) return;
    const r = a.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    gsap.to(a, { rotateY: x * 24, rotateX: -y * 30, z: 10, duration: 0.5, ease: EASE, transformPerspective: 500 });
  });
  document.addEventListener('pointerout', (e) => {
    const a = (e.target as Element).closest<HTMLElement>('.ui-nav a');
    if (a && !a.contains(e.relatedTarget as Node)) gsap.to(a, { rotateY: 0, rotateX: 0, z: 0, duration: 0.9, ease: 'expo.out' });
  });
}

// ---------- About: rotating wireframe shapes (tiny 2D projections, no extra WebGL contexts) ----------
const PHI = (1 + Math.sqrt(5)) / 2;
const SHAPES: Record<string, number[][]> = {
  cube: [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => [x, y, z]))),
  octahedron: [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]],
  icosahedron: [-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [[0, a, b * PHI], [a, b * PHI, 0], [b * PHI, 0, a]])),
};
function edgesOf(v: number[][]) {
  const d = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  let min = Infinity;
  for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) min = Math.min(min, d(v[i], v[j]));
  const e: [number, number][] = [];
  for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) if (d(v[i], v[j]) < min * 1.01) e.push([i, j]);
  return e;
}
function initShapes() {
  document.querySelectorAll<HTMLElement>('.shape[data-shape]').forEach((box) => {
    const verts = SHAPES[box.dataset.shape || 'cube'];
    if (!verts || box.querySelector('canvas')) return;
    const edges = edgesOf(verts);
    const r = Math.max(...verts.map((p) => Math.hypot(p[0], p[1], p[2])));
    const cv = document.createElement('canvas');
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const S = box.clientWidth || 120;
    cv.width = cv.height = S * dpr;
    cv.style.width = cv.style.height = '100%';
    box.textContent = '';
    box.append(cv);
    const g = cv.getContext('2d')!;
    const color = getComputedStyle(box).color;
    let a = Math.random() * 6, visible = false, raf = 0;
    const draw = () => {
      raf = 0;
      if (!reduce) a += 0.008;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, S, S);
      g.strokeStyle = color;
      g.lineWidth = 1;
      const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(a * 0.7 + 0.5), sb = Math.sin(a * 0.7 + 0.5);
      const pts = verts.map(([x, y, z]) => {
        const x1 = x * ca + z * sa, z1 = -x * sa + z * ca;
        const y2 = y * cb - z1 * sb, z2 = y * sb + z1 * cb;
        const f = 3.2 / (3.2 + z2 / r);
        return [S / 2 + (x1 / r) * S * 0.34 * f, S / 2 + (y2 / r) * S * 0.34 * f];
      });
      g.beginPath();
      for (const [i, j] of edges) { g.moveTo(pts[i][0], pts[i][1]); g.lineTo(pts[j][0], pts[j][1]); }
      g.stroke();
      if (visible && !reduce) raf = requestAnimationFrame(draw);
    };
    new IntersectionObserver(([en]) => {
      visible = en.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(draw);
    }).observe(box);
    draw();
  });
}

// ---------- HIRE ME thumbnail cycles its images ----------
let thumbTimer = 0;
function initThumbs() {
  clearInterval(thumbTimer);
  const imgs = document.querySelectorAll<HTMLImageElement>('.hire-thumb img');
  if (imgs.length < 2 || reduce) return;
  let i = 0;
  thumbTimer = window.setInterval(() => {
    imgs[i].style.opacity = '0';
    i = (i + 1) % imgs.length;
    imgs[i].style.opacity = '1';
  }, 1400);
}

// ---------- wiring ----------
export function initMotion() {
  runPreloader();
  initLenis();
  initScramble();
  initTilt();

  // ClientRouter swaps <html> attributes on navigation: keep our state classes
  document.addEventListener('astro:after-swap', () => {
    if (siteReady) document.documentElement.classList.add('ready');
    document.getElementById('preloader')?.remove();
  });
  // volumetric mode: freeze page scroll while the slabs are up, then scroll to an opened panel
  window.addEventListener('vol:mode', (e) => {
    const on = (e as CustomEvent).detail.on;
    if (on) lenis?.stop(); else lenis?.start();
  });
  window.addEventListener('vol:open', (e) => {
    const el = (e as CustomEvent).detail.el as HTMLElement;
    setTimeout(() => {
      if (lenis) lenis.scrollTo(el, { offset: -10, duration: 1.2 });
      else el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
      gsap.fromTo(el, { outlineColor: 'rgba(40,40,40,0)' }, { outline: '1px solid rgba(40,40,40,0.6)', outlineOffset: 4, duration: 0.4, yoyo: true, repeat: 1, delay: 1 });
    }, 700);
  });
  document.addEventListener('astro:before-swap', () => {
    ScrollTrigger.getAll().forEach((t) => t.kill());
  });
  document.addEventListener('astro:page-load', () => {
    lenis?.scrollTo(0, { immediate: true });
    initShapes();
    initThumbs();
    if (!reduce) textIn();
    requestAnimationFrame(() => ScrollTrigger.refresh());
  });
}
