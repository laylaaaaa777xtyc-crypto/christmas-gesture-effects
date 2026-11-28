// Santa Tell Me · 手势圣诞夜
// MediaPipe 手势识别 + 人脸关键点（戴帽子） + Canvas 粒子光效 + WebAudio 节拍律动

const MP_VER = '0.10.14';
const CDN = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VER}`;
const REMOTE_MODELS = {
  gesture: 'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task',
  face: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
};

// ---------- DOM ----------
const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const video = document.getElementById('cam');
const audio = document.getElementById('music');
const $status = document.getElementById('status');
const $intro = document.getElementById('intro');
const $start = document.getElementById('start');
const $file = document.getElementById('file');
const $musicName = document.getElementById('musicName');
const $gestureNow = document.getElementById('gestureNow');
const $hud = document.getElementById('hud');

let W = 0, H = 0, DPR = 1;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = W * DPR; canvas.height = H * DPR;
}
window.addEventListener('resize', resize);
resize();

// ---------- utils ----------
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const easeOutBack = (t) => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

const GOLD = '#ffcf5a', RED = '#ff3b4e', GREEN = '#3dff8a', WHITE = '#ffffff', ICE = '#8fd8ff', PINK = '#ff6fa8';
const FESTIVE = [GOLD, RED, GREEN, WHITE, GOLD, RED];

// ---------- sprites ----------
function mk(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  return c;
}
const glowCache = {};
function glow(color) {
  if (glowCache[color]) return glowCache[color];
  return (glowCache[color] = mk(64, (g, s) => {
    const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.18, color);
    gr.addColorStop(0.45, color + '55');
    gr.addColorStop(1, color + '00');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
  }));
}
const SNOWFLAKE = mk(64, (g, s) => {
  g.translate(s / 2, s / 2);
  g.strokeStyle = '#fff'; g.lineWidth = 2.4; g.lineCap = 'round';
  g.shadowColor = '#bfe8ff'; g.shadowBlur = 8;
  for (let i = 0; i < 6; i++) {
    g.rotate(Math.PI / 3);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -24);
    g.moveTo(0, -10); g.lineTo(-7, -17); g.moveTo(0, -10); g.lineTo(7, -17);
    g.moveTo(0, -18); g.lineTo(-4, -22); g.moveTo(0, -18); g.lineTo(4, -22);
    g.stroke();
  }
});
function starPath(g, cx, cy, R, r, n = 5) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    const rr = i % 2 ? r : R;
    g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  g.closePath();
}
const starCache = {};
function star(color) {
  if (starCache[color]) return starCache[color];
  return (starCache[color] = mk(64, (g, s) => {
    g.shadowColor = color; g.shadowBlur = 14;
    g.fillStyle = color; starPath(g, s / 2, s / 2, 22, 9); g.fill();
    g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,.85)'; starPath(g, s / 2, s / 2, 10, 4); g.fill();
  }));
}
const HEART = mk(64, (g, s) => {
  g.translate(s / 2, s / 2 + 3);
  g.shadowColor = PINK; g.shadowBlur = 14;
  const gr = g.createLinearGradient(0, -20, 0, 20);
  gr.addColorStop(0, '#ff9ac4'); gr.addColorStop(1, '#ff2f6d');
  g.fillStyle = gr;
  g.beginPath(); g.moveTo(0, 18);
  g.bezierCurveTo(-26, 0, -18, -22, 0, -10);
  g.bezierCurveTo(18, -22, 26, 0, 0, 18);
  g.fill();
});
function gift(box, ribbon) {
  return mk(64, (g) => {
    g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 6; g.shadowOffsetY = 3;
    g.fillStyle = box; g.fillRect(12, 24, 40, 32);
    g.fillStyle = box; g.fillRect(9, 17, 46, 10);
    g.shadowBlur = 0; g.shadowOffsetY = 0;
    g.fillStyle = ribbon; g.fillRect(28, 17, 8, 39); g.fillRect(9, 20, 46, 5);
    g.beginPath(); g.ellipse(25, 13, 8, 5, -0.5, 0, Math.PI * 2); g.ellipse(39, 13, 8, 5, 0.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(12, 27, 14, 4);
  });
}
const GIFTS = [gift('#e3192f', '#ffd35e'), gift('#1f9f4a', '#ff4457'), gift('#2f63d8', '#ffffff'), gift('#ffd35e', '#e3192f')];
const CANDY = mk(64, (g) => {
  const path = () => { g.beginPath(); g.moveTo(36, 58); g.lineTo(36, 22); g.arc(26, 22, 10, 0, Math.PI, true); g.lineTo(16, 28); };
  g.lineCap = 'round'; g.lineWidth = 9;
  g.strokeStyle = '#fff'; path(); g.stroke();
  g.strokeStyle = '#e3192f'; g.setLineDash([6, 6]); path(); g.stroke();
});
const SPRITES = { snow: SNOWFLAKE, heart: HEART, candy: CANDY };

// ---------- particles ----------
const MAX_P = 2600;
const parts = [];
function emit(o) {
  if (parts.length >= MAX_P) parts.shift();
  const life = o.life ?? 60;
  parts.push({
    x: o.x, y: o.y, vx: o.vx ?? 0, vy: o.vy ?? 0, life, max: life,
    size: o.size ?? 10, spr: o.spr ?? glow(GOLD), rot: o.rot ?? 0, vr: o.vr ?? 0,
    drag: o.drag ?? 0.98, g: o.g ?? 0, add: o.add ?? true, shrink: o.shrink ?? true,
    wob: o.wob ?? 0, ph: Math.random() * 6.28, crackle: o.crackle ?? false, target: o.target ?? null,
  });
}
function sparkle(x, y, n = 1, opts = {}) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, sp = rand(0.3, opts.speed ?? 2);
    emit({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(25, 55), size: rand(4, opts.size ?? 12),
      spr: glow(opts.color ?? pick(FESTIVE)), g: opts.g ?? 0.02, drag: 0.96 });
  }
}
const shocks = [];
let flash = 0;
function firework(x, y, power = 1) {
  const n = Math.round(140 + 260 * power);
  const palette = pick([[RED, GOLD, WHITE], [GREEN, GOLD, WHITE], [RED, GREEN, GOLD], [ICE, WHITE, GOLD]]);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, sp = rand(2, 7 + 9 * power) * (Math.random() < 0.2 ? 0.5 : 1);
    emit({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(50, 100), size: rand(6, 16),
      spr: glow(pick(palette)), g: 0.07, drag: 0.965, crackle: Math.random() < 0.06 });
  }
  for (let i = 0; i < 26 * power + 8; i++) {
    const a = Math.random() * 6.28, sp = rand(2, 8);
    emit({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(60, 110), size: rand(14, 24),
      spr: pick([SNOWFLAKE, star(GOLD)]), vr: rand(-0.1, 0.1), g: 0.04, drag: 0.97 });
  }
  shocks.push({ x, y, r: 10, life: 40, max: 40, w: 6 + 10 * power });
  flash = Math.max(flash, 0.25 + 0.35 * power);
}

function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    if (p.target) {
      const dx = p.target.x - p.x, dy = p.target.y - p.y, d = Math.hypot(dx, dy) || 1;
      p.vx += (dx / d) * 1.1 * dt; p.vy += (dy / d) * 1.1 * dt;
      if (d < 14) p.life = 0;
    }
    const dr = Math.pow(p.drag, dt);
    p.vx *= dr; p.vy = p.vy * dr + p.g * dt;
    p.x += (p.vx + (p.wob ? Math.sin(p.ph + p.life * 0.08) * p.wob : 0)) * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    p.life -= dt;
    if (p.life <= 0 || p.y > H + 80) {
      if (p.crackle && p.life <= 0) sparkle(p.x, p.y, 8, { speed: 3, color: pick([GOLD, WHITE]), size: 8 });
      parts.splice(i, 1);
    }
  }
}
function drawParts() {
  for (const p of parts) {
    const t = p.life / p.max;
    const a = clamp(Math.min(t * 2, (1 - t) * 8 + 0.2), 0, 1);
    const s = p.shrink ? p.size * (0.35 + 0.65 * t) : p.size;
    ctx.globalCompositeOperation = p.add ? 'lighter' : 'source-over';
    ctx.globalAlpha = a;
    if (p.rot) {
      const c = Math.cos(p.rot) * DPR, sn = Math.sin(p.rot) * DPR;
      ctx.setTransform(c, sn, -sn, c, p.x * DPR, p.y * DPR);
      ctx.drawImage(p.spr, -s / 2, -s / 2, s, s);
    } else {
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.drawImage(p.spr, p.x - s / 2, p.y - s / 2, s, s);
    }
  }
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}

// ---------- ambient: snow, bokeh, string lights ----------
const flakes = Array.from({ length: 170 }, () => newFlake(true));
function newFlake(anyY) {
  const z = Math.random();
  return { x: Math.random() * W, y: anyY ? Math.random() * H : -20, z, s: 2 + z * 6, vy: 0.4 + z * 1.4, ph: Math.random() * 6.28, sprite: z > 0.75 };
}
const bokeh = Array.from({ length: 28 }, () => ({
  x: Math.random() * W, y: Math.random() * H, r: rand(20, 70), c: pick([GOLD, RED, GREEN, GOLD, ICE]),
  vx: rand(-0.15, 0.15), vy: rand(-0.25, -0.05), ph: Math.random() * 6.28,
}));
const BULB_COLORS = [RED, GOLD, GREEN, ICE, PINK];

function drawAmbient(dt, t) {
  // bokeh
  ctx.globalCompositeOperation = 'lighter';
  for (const b of bokeh) {
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.y < -80) { b.y = H + 80; b.x = Math.random() * W; }
    const a = 0.08 + 0.06 * Math.sin(t * 0.001 + b.ph) + beat * 0.1;
    ctx.globalAlpha = a;
    const r = b.r * (1 + beat * 0.15);
    ctx.drawImage(glow(b.c), b.x - r, b.y - r, r * 2, r * 2);
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';

  // snow
  const speed = 1 + energy * 1.5;
  for (let i = 0; i < flakes.length; i++) {
    const f = flakes[i];
    f.y += f.vy * speed * dt;
    f.x += Math.sin(t * 0.001 + f.ph) * 0.4 * dt;
    if (f.y > H + 20) flakes[i] = newFlake(false);
    ctx.globalAlpha = 0.35 + f.z * 0.55;
    if (f.sprite) ctx.drawImage(SNOWFLAKE, f.x - f.s * 1.6, f.y - f.s * 1.6, f.s * 3.2, f.s * 3.2);
    else { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(f.x, f.y, f.s * 0.4, 0, 6.28); ctx.fill(); }
  }
  ctx.globalAlpha = 1;

  // string lights (3 swags across top)
  const swags = 3, sag = Math.min(70, H * 0.08);
  ctx.strokeStyle = 'rgba(30,60,30,.9)'; ctx.lineWidth = 2;
  ctx.beginPath();
  for (let s = 0; s < swags; s++) {
    const x0 = (W / swags) * s, x1 = (W / swags) * (s + 1);
    ctx.moveTo(x0, 4); ctx.quadraticCurveTo((x0 + x1) / 2, 4 + sag * 2, x1, 4);
  }
  ctx.stroke();
  const perSwag = Math.max(6, Math.round(W / swags / 55));
  let idx = 0;
  for (let s = 0; s < swags; s++) {
    const x0 = (W / swags) * s, x1 = (W / swags) * (s + 1);
    for (let k = 1; k < perSwag; k++, idx++) {
      const u = k / perSwag;
      const x = lerp(x0, x1, u), y = 4 + 2 * u * (1 - u) * sag * 2;
      const col = BULB_COLORS[(idx + beatCount) % BULB_COLORS.length];
      const on = 0.55 + 0.45 * Math.sin(t * 0.004 + idx * 1.3) * (1 - beat) + beat * 0.45;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(on, 0.2, 1);
      const r = 18 + beat * 10;
      ctx.drawImage(glow(col), x - r, y + 6 - r, r * 2, r * 2);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y + 7, 4, 6, 0, 0, 6.28); ctx.fill();
    }
  }
}

// ---------- audio ----------
let actx = null, analyser = null, freq = null;
let energy = 0, bass = 0, bassAvg = 0.2, beat = 0, beatCount = 0, lastBeat = 0;
let musicURL = null;
$file.addEventListener('change', () => {
  const f = $file.files[0];
  if (!f) return;
  if (musicURL) URL.revokeObjectURL(musicURL);
  musicURL = URL.createObjectURL(f);
  audio.src = musicURL;
  $musicName.textContent = '🎶 ' + f.name;
});
function setupAudio() {
  if (actx) return;
  actx = new (window.AudioContext || window.webkitAudioContext)();
  const src = actx.createMediaElementSource(audio);
  analyser = actx.createAnalyser();
  analyser.fftSize = 1024; analyser.smoothingTimeConstant = 0.6;
  freq = new Uint8Array(analyser.frequencyBinCount);
  src.connect(analyser); analyser.connect(actx.destination);
}
function analyse(now, dt) {
  beat = Math.max(0, beat - 0.06 * dt);
  if (!analyser || audio.paused) { energy = lerp(energy, 0, 0.05); return; }
  analyser.getByteFrequencyData(freq);
  let b = 0, e = 0;
  for (let i = 1; i < 10; i++) b += freq[i];
  for (let i = 0; i < 200; i++) e += freq[i];
  bass = b / 9 / 255; energy = lerp(energy, e / 200 / 255, 0.2);
  bassAvg = lerp(bassAvg, bass, 0.03);
  if (bass > bassAvg * 1.18 && bass > 0.45 && now - lastBeat > 300) {
    lastBeat = now; beat = 1; beatCount++;
    onBeat();
  }
}
function onBeat() {
  for (const f of faces) if (f.seen) {
    const tip = hatLocalToScreen(f, 0.45, -0.95);
    sparkle(tip.x, tip.y, 10, { speed: 3, color: pick([GOLD, WHITE]) });
  }
}

// ---------- coordinate mapping (mirrored, object-fit: cover) ----------
let vMap = { s: 1, vw: 1280, vh: 720, ox: 0, oy: 0 };
function updateMap() {
  const vw = video.videoWidth || 1280, vh = video.videoHeight || 720;
  const s = Math.max(W / vw, H / vh);
  vMap = { s, vw, vh, ox: (W - vw * s) / 2, oy: (H - vh * s) / 2 };
}
const toScreen = (p) => ({ x: W - (p.x * vMap.vw * vMap.s + vMap.ox), y: p.y * vMap.vh * vMap.s + vMap.oy });

// 背景亮度：右下角滑块调节，记在 localStorage；URL ?bright=1.2 也可指定
let BG_BRIGHT = parseFloat(new URLSearchParams(location.search).get('bright')) || parseFloat(localStorage.getItem('santa-bright')) || 1.0;
{
  const $b = document.getElementById('bright'), $bv = document.getElementById('brightVal');
  const show = () => ($bv.textContent = Math.round(BG_BRIGHT * 100) + '%');
  $b.value = BG_BRIGHT; show();
  $b.addEventListener('input', () => { BG_BRIGHT = parseFloat($b.value); localStorage.setItem('santa-bright', BG_BRIGHT); show(); });
}
function drawBackground(t) {
  if (camReady) {
    updateMap();
    ctx.save();
    ctx.translate(W, 0); ctx.scale(-1, 1);
    ctx.filter = `brightness(${BG_BRIGHT}) contrast(1.06) saturate(1.2)`;
    ctx.drawImage(video, vMap.ox, vMap.oy, vMap.vw * vMap.s, vMap.vh * vMap.s);
    ctx.filter = 'none';
    ctx.restore();
    // 暖色节日光晕（screen 混合只提亮不压暗）
    const warm = ctx.createRadialGradient(W / 2, H * 0.35, 0, W / 2, H * 0.35, Math.max(W, H) * 0.7);
    const wk = clamp((BG_BRIGHT - 0.6) / 0.8, 0, 1);
    warm.addColorStop(0, `rgba(255,190,120,${0.12 * wk})`); warm.addColorStop(1, `rgba(255,90,90,${0.05 * wk})`);
    ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = warm; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0a1440'); g.addColorStop(1, '#03040c');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.5, W / 2, H / 2, Math.max(W, H) * 0.8);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(0,0,10,${camReady ? 0.22 : 0.65})`);
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}

// ---------- hats ----------
const HATS = [
  { name: '经典圣诞帽', main: '#e3192f', dark: '#86091a', fur: '#ffffff', furDark: '#d9dbe6', tip: 'pom', glitter: GOLD },
  { name: '小精灵帽', main: '#22a84f', dark: '#0a4d22', fur: '#e3192f', furDark: '#8e0b18', tip: 'bell', glitter: GREEN },
  { name: '金色星光帽', main: '#ffe08a', dark: '#b07812', fur: '#ffffff', furDark: '#e8dcc0', tip: 'star', glitter: GOLD, extra: 3 },
  { name: '冰雪奇缘帽', main: '#d6f1ff', dark: '#3a86c8', fur: '#ffffff', furDark: '#cfe6f7', tip: 'flake', glitter: ICE },
  { name: '拐杖糖帽', main: '#ffffff', dark: '#e6dede', stripes: '#e3192f', fur: '#ffffff', furDark: '#dcdce6', tip: 'pom', pom: '#3fcf6a', glitter: RED },
  { name: '驯鹿角', type: 'antler', glitter: GOLD },
];
let hatIdx = 0, hatPop = 1, lastHatChange = 0;
function nextHat(now = performance.now()) {
  if (now - lastHatChange < 900) return;
  lastHatChange = now;
  hatIdx = (hatIdx + 1) % HATS.length;
  hatPop = 0;
  showLabel('🎩 ' + HATS[hatIdx].name);
  for (const f of faces) if (f.seen) {
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * 6.28, sp = rand(2, 7);
      const c = hatLocalToScreen(f, 0, -0.45);
      emit({ x: c.x, y: c.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(40, 70), size: rand(12, 22),
        spr: i % 3 ? glow(pick(FESTIVE)) : star(GOLD), vr: rand(-0.15, 0.15), g: 0.03, drag: 0.95 });
    }
  }
}

const faces = [0, 1].map(() => ({ seen: false, x: 0, y: 0, a: 0, w: 0, sway: 0, swayV: 0, nose: { x: 0, y: 0 }, lastX: 0 }));
function hatScale(f) { return f.w * 1.05 * easeOutBack(clamp(hatPop, 0, 1)) * (1 + beat * 0.035); }
function hatLocalToScreen(f, lx, ly) {
  const s = hatScale(f), c = Math.cos(f.a), sn = Math.sin(f.a);
  return { x: f.x + (lx * c - ly * sn) * s, y: f.y + (lx * sn + ly * c) * s };
}

function updateFaces(res, dt) {
  const list = res?.faceLandmarks ?? [];
  for (let i = 0; i < faces.length; i++) {
    const f = faces[i], lm = list[i];
    if (!lm) { f.seen = false; continue; }
    const top = toScreen(lm[10]), l = toScreen(lm[234]), r = toScreen(lm[454]);
    let e1 = toScreen(lm[33]), e2 = toScreen(lm[263]);
    if (e1.x > e2.x) [e1, e2] = [e2, e1];
    const a = Math.atan2(e2.y - e1.y, e2.x - e1.x);
    const w = dist(l, r);
    const ax = top.x + Math.sin(a) * w * 0.06, ay = top.y - Math.cos(a) * w * 0.06;
    const k = f.seen ? 0.55 : 1;
    f.x = lerp(f.x, ax, k); f.y = lerp(f.y, ay, k);
    f.a = lerp(f.a, a, f.seen ? 0.4 : 1); f.w = lerp(f.w, w, f.seen ? 0.3 : 1);
    const n = toScreen(lm[1]); f.nose.x = lerp(f.nose.x, n.x, k); f.nose.y = lerp(f.nose.y, n.y, k);
    // floppy tip physics
    const vx = (f.x - f.lastX) / Math.max(dt, 0.5); f.lastX = f.x;
    const target = clamp(-vx * 0.03, -0.6, 0.6) + f.a * 0.6;
    f.swayV += (target - f.sway) * 0.12 * dt; f.swayV *= Math.pow(0.86, dt); f.sway += f.swayV * dt;
    f.seen = true;
  }
}

function conePath(c, tipX, tipY) {
  c.beginPath();
  c.moveTo(-0.54, -0.08);
  c.quadraticCurveTo(-0.36, -0.92, tipX, tipY);
  c.quadraticCurveTo(0.26, -0.5, 0.54, -0.08);
  c.closePath();
}
function fluffy(c, x, y, r, col, dark) {
  const g = c.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  g.addColorStop(0, col); g.addColorStop(1, dark);
  c.fillStyle = g;
  c.beginPath(); c.arc(x, y, r, 0, 6.28); c.fill();
}
function drawConeHat(c, h, f, t) {
  const sway = f.sway;
  const tipX = 0.4 + sway * 0.55, tipY = -1.02 + Math.min(0.3, Math.abs(sway) * 0.35);
  // cone body
  conePath(c, tipX, tipY);
  const g = c.createLinearGradient(-0.5, -0.6, 0.55, -0.1);
  g.addColorStop(0, h.main); g.addColorStop(1, h.dark);
  c.fillStyle = g; c.fill();
  if (h.stripes) {
    c.save(); conePath(c, tipX, tipY); c.clip();
    c.rotate(-0.7); c.fillStyle = h.stripes;
    for (let k = -8; k <= 8; k++) c.fillRect(k * 0.2, -2, 0.085, 4);
    c.restore();
  }
  if (h.tip === 'star') { // glitter dots on gold hat
    c.save(); conePath(c, tipX, tipY); c.clip();
    for (let i = 0; i < 26; i++) {
      const px = ((i * 37) % 100) / 100 - 0.5, py = -((i * 53) % 90) / 100 - 0.1;
      c.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 0.004 + i));
      c.fillStyle = '#fff'; c.beginPath(); c.arc(px, py, 0.018, 0, 6.28); c.fill();
    }
    c.restore(); c.globalAlpha = 1;
  }
  c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 0.04; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-0.38, -0.16); c.quadraticCurveTo(-0.26, -0.75, tipX - 0.12, tipY + 0.08); c.stroke();

  // brim (fluffy band)
  c.fillStyle = h.fur;
  for (let i = 0; i <= 14; i++) {
    const x = -0.6 + i * (1.2 / 14);
    fluffy(c, x, -0.15 + Math.sin(i * 2.1) * 0.012, 0.07, h.fur, h.furDark);
    fluffy(c, x, 0.07 + Math.cos(i * 1.7) * 0.012, 0.06, h.fur, h.furDark);
  }
  const bg = c.createLinearGradient(0, -0.17, 0, 0.1);
  bg.addColorStop(0, h.fur); bg.addColorStop(1, h.furDark);
  c.fillStyle = bg;
  c.beginPath(); c.roundRect(-0.62, -0.17, 1.24, 0.26, 0.12); c.fill();

  // tip decoration
  if (h.tip === 'pom') {
    const col = h.pom ?? h.fur, dk = h.pom ? '#17803a' : h.furDark;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * 6.28;
      fluffy(c, tipX + Math.cos(a) * 0.07, tipY + Math.sin(a) * 0.07, 0.08, col, dk);
    }
    fluffy(c, tipX, tipY, 0.11, col, dk);
  } else if (h.tip === 'bell') {
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.6 + beat * 0.4;
    c.drawImage(glow(GOLD), tipX - 0.3, tipY - 0.3, 0.6, 0.6);
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    const bgr = c.createRadialGradient(tipX - 0.04, tipY - 0.04, 0.01, tipX, tipY, 0.12);
    bgr.addColorStop(0, '#fff6c8'); bgr.addColorStop(0.5, '#ffcc33'); bgr.addColorStop(1, '#a06a00');
    c.fillStyle = bgr; c.beginPath(); c.arc(tipX, tipY + 0.02, 0.11, 0, 6.28); c.fill();
    c.strokeStyle = '#6b4400'; c.lineWidth = 0.02;
    c.beginPath(); c.moveTo(tipX - 0.07, tipY + 0.06); c.lineTo(tipX + 0.07, tipY + 0.06); c.stroke();
  } else if (h.tip === 'star' || h.tip === 'flake') {
    const spr = h.tip === 'star' ? star(GOLD) : SNOWFLAKE;
    const s = 0.5 + beat * 0.15;
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.9;
    c.drawImage(glow(h.tip === 'star' ? GOLD : ICE), tipX - s, tipY - s, s * 2, s * 2);
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    c.save(); c.translate(tipX, tipY); c.rotate(t * 0.0015);
    c.drawImage(spr, -s / 2, -s / 2, s, s); c.restore();
  }
}
function drawAntlers(c) {
  const branch = (side) => {
    c.save(); c.scale(side, 1);
    const paths = () => {
      c.beginPath();
      c.moveTo(0.3, -0.12); c.quadraticCurveTo(0.42, -0.6, 0.62, -0.98);
      c.moveTo(0.38, -0.42); c.quadraticCurveTo(0.22, -0.55, 0.2, -0.75);
      c.moveTo(0.5, -0.66); c.quadraticCurveTo(0.68, -0.7, 0.84, -0.86);
      c.moveTo(0.57, -0.84); c.quadraticCurveTo(0.48, -0.95, 0.42, -1.08);
    };
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = '#6e4220'; c.lineWidth = 0.1; paths(); c.stroke();
    c.strokeStyle = '#b07a45'; c.lineWidth = 0.045; paths(); c.stroke();
    c.restore();
  };
  branch(1); branch(-1);
  c.strokeStyle = '#7a1020'; c.lineWidth = 0.08;
  c.beginPath(); c.arc(0, 0.62, 0.66, Math.PI * 1.18, Math.PI * 1.82); c.stroke();
  // holly
  for (const s of [-1, 1]) {
    c.save(); c.translate(0.08 * s, -0.06); c.rotate(0.6 * s);
    c.fillStyle = '#1f8a3e'; c.beginPath(); c.ellipse(0.1 * s, 0, 0.12, 0.05, 0, 0, 6.28); c.fill();
    c.restore();
  }
  for (const [x, y] of [[-0.035, -0.08], [0.035, -0.08], [0, -0.03]]) fluffy(c, x, y, 0.04, '#ff4a5a', '#a00b1c');
}
function drawHats(t) {
  for (const f of faces) {
    if (!f.seen) continue;
    const h = HATS[hatIdx], s = hatScale(f);
    if (s < 1) continue;
    ctx.save();
    ctx.translate(f.x, f.y); ctx.rotate(f.a); ctx.scale(s, s);
    ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 12;
    if (h.type === 'antler') drawAntlers(ctx); else drawConeHat(ctx, h, f, t);
    ctx.restore();
    if (h.type === 'antler') { // Rudolph glowing nose
      const r = f.w * (0.07 + beat * 0.025);
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.9;
      ctx.drawImage(glow(RED), f.nose.x - r * 3, f.nose.y - r * 3, r * 6, r * 6);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      fluffy(ctx, f.nose.x, f.nose.y, r, '#ff5a64', '#b0081a');
    }
    // glitter
    const n = (h.extra ?? 1) * (Math.random() < 0.6 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const u = Math.random();
      const p = hatLocalToScreen(f, lerp(rand(-0.5, 0.5), 0.4, u), lerp(-0.1, -1.0, u));
      emit({ x: p.x, y: p.y, vx: rand(-0.4, 0.4), vy: rand(-1, 0.2), life: rand(25, 45), size: rand(4, 10), spr: glow(h.glitter), g: 0.02 });
    }
  }
}

// ---------- hands & gestures ----------
const GESTURE_LABEL = {
  Open_Palm: '🖐 雪花魔法阵', Closed_Fist: '✊ 蓄力中…', Pointing_Up: '☝️ 星光画笔', Victory: '✌️ 换帽子！',
  Thumb_Up: '👍 Merry Christmas!', ILoveYou: '🤟 爱心飘飘', TwoPalms: '🙌 圣诞树降临',
};
const hands = new Map(); // key: handedness
const trails = new Map();
let treeAmt = 0, bannerAmt = 0;

function showLabel(text) {
  $gestureNow.textContent = text;
  $gestureNow.style.opacity = 1;
  clearTimeout(showLabel.t);
  showLabel.t = setTimeout(() => ($gestureNow.style.opacity = 0), 1400);
}

function updateHands(res, now, dt) {
  const seen = new Set();
  const n = res?.landmarks?.length ?? 0;
  for (let i = 0; i < n; i++) {
    let key = res.handedness?.[i]?.[0]?.categoryName ?? 'H';
    if (seen.has(key)) key += i;
    seen.add(key);
    const lm = res.landmarks[i].map(toScreen);
    const g = res.gestures?.[i]?.[0];
    const raw = g && g.score > 0.55 ? g.categoryName : 'None';
    let h = hands.get(key);
    if (!h) { h = { lm, cand: raw, cnt: 0, stable: 'None', charge: 0, palmAmt: 0, pos: { x: 0, y: 0 }, size: 50 }; hands.set(key, h); }
    else h.lm = h.lm.map((p, j) => ({ x: lerp(p.x, lm[j].x, 0.6), y: lerp(p.y, lm[j].y, 0.6) }));
    h.lastSeen = now;
    const P = h.lm;
    h.pos.x = (P[0].x + P[5].x + P[9].x + P[13].x + P[17].x) / 5;
    h.pos.y = (P[0].y + P[5].y + P[9].y + P[13].y + P[17].y) / 5;
    h.size = dist(P[0], P[9]);
    if (raw === h.cand) h.cnt++; else { h.cand = raw; h.cnt = 1; }
    if (h.cnt >= 3 && h.stable !== h.cand) onGestureChange(h, h.stable, h.cand, now);
  }
  for (const [key, h] of hands) {
    if (!seen.has(key) && now - h.lastSeen > 250) {
      if (h.charge > 0.25) firework(h.pos.x, h.pos.y, h.charge);
      hands.delete(key);
    }
  }
}
function onGestureChange(h, from, to, now) {
  h.stable = to;
  if (from === 'Closed_Fist' && h.charge > 0.2) { firework(h.pos.x, h.pos.y, h.charge); h.charge = 0; }
  if (to === 'Victory') nextHat(now);
  if (to !== 'None' && GESTURE_LABEL[to]) showLabel(GESTURE_LABEL[to]);
  if (to === 'Open_Palm') sparkle(h.pos.x, h.pos.y, 30, { speed: 5, color: ICE });
}

function runHandEffects(dt, now, t) {
  const active = new Set();
  const palms = [];
  for (const [key, h] of hands) {
    const P = h.lm, g = h.stable;
    if (g !== 'None') active.add(g);
    // fingertip glow
    ctx.globalCompositeOperation = 'lighter';
    for (const j of [4, 8, 12, 16, 20]) {
      const r = h.size * (0.22 + beat * 0.12);
      ctx.globalAlpha = 0.7;
      ctx.drawImage(glow(GOLD), P[j].x - r, P[j].y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';

    h.palmAmt = lerp(h.palmAmt, g === 'Open_Palm' ? 1 : 0, 0.15 * dt);
    if (g === 'Open_Palm') palms.push(h);
    if (h.palmAmt > 0.02) drawMagicCircle(h, t);

    if (g === 'Open_Palm' && Math.random() < 0.7 * dt) {
      const a = Math.random() * 6.28, sp = rand(1.5, 4.5);
      emit({ x: h.pos.x, y: h.pos.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(50, 90), size: rand(12, 26),
        spr: SNOWFLAKE, vr: rand(-0.06, 0.06), drag: 0.97, g: 0.01 });
    }
    if (g === 'Closed_Fist') {
      h.charge = Math.min(1, h.charge + 0.012 * dt);
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * 6.28, r = h.size * rand(2.5, 4);
        emit({ x: h.pos.x + Math.cos(a) * r, y: h.pos.y + Math.sin(a) * r, vx: -Math.sin(a) * 2, vy: Math.cos(a) * 2,
          life: 60, size: rand(5, 11), spr: glow(pick([GOLD, RED, GREEN, WHITE])), drag: 0.9, target: h.pos, shrink: false });
      }
      const r = h.size * (0.6 + h.charge * 1.8) * (1 + Math.sin(t * 0.03) * 0.06 * h.charge);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.5 + h.charge * 0.5;
      ctx.drawImage(glow(h.charge > 0.8 ? WHITE : GOLD), h.pos.x - r, h.pos.y - r, r * 2, r * 2);
      ctx.globalAlpha = 0.6;
      ctx.drawImage(glow(RED), h.pos.x - r * 1.5, h.pos.y - r * 1.5, r * 3, r * 3);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      if (h.charge > 0.98 && Math.random() < 0.3) sparkle(h.pos.x, h.pos.y, 3, { speed: 6, color: WHITE });
    }
    if (g === 'Pointing_Up') {
      const tip = P[8];
      let tr = trails.get(key);
      if (!tr) trails.set(key, (tr = []));
      tr.push({ x: tip.x, y: tip.y, t: now });
      for (let i = 0; i < 3; i++)
        emit({ x: tip.x + rand(-4, 4), y: tip.y + rand(-4, 4), vx: rand(-0.6, 0.6), vy: rand(-0.6, 0.8), life: rand(40, 80),
          size: rand(4, 11), spr: Math.random() < 0.15 ? star(GOLD) : glow(pick([GOLD, GOLD, WHITE, RED])), g: 0.03, drag: 0.97 });
    }
    if (g === 'Thumb_Up' && Math.random() < 0.35 * dt) {
      const spr = pick([...GIFTS, CANDY, CANDY, star(GOLD)]);
      emit({ x: rand(0, W), y: -30, vx: rand(-0.8, 0.8), vy: rand(1, 3), life: 400, size: rand(36, 60), spr, add: false,
        shrink: false, rot: rand(0, 6.28), vr: rand(-0.05, 0.05), g: 0.06, drag: 0.995 });
    }
    if (g === 'ILoveYou' && Math.random() < 0.6 * dt) {
      emit({ x: h.pos.x + rand(-20, 20), y: h.pos.y, vx: rand(-1, 1), vy: rand(-3, -1.5), life: rand(70, 120), size: rand(18, 40),
        spr: HEART, wob: 1.2, drag: 0.99, g: -0.01, add: false, shrink: false });
      if (Math.random() < 0.5) sparkle(h.pos.x, h.pos.y, 2, { color: PINK });
    }
    if (g !== 'Closed_Fist') h.charge = Math.max(0, h.charge - 0.02 * dt);
  }

  // two palms → Christmas tree
  const twoPalms = palms.length >= 2;
  if (twoPalms) active.add('TwoPalms');
  if (twoPalms && !runHandEffects.wasTree) showLabel(GESTURE_LABEL.TwoPalms);
  runHandEffects.wasTree = twoPalms;
  treeAmt = lerp(treeAmt, twoPalms ? 1 : 0, (twoPalms ? 0.03 : 0.08) * dt);
  if (twoPalms) runHandEffects.treeHands = [palms[0].pos, palms[1].pos];
  if (treeAmt > 0.01 && runHandEffects.treeHands) drawTree(runHandEffects.treeHands, t);

  bannerAmt = lerp(bannerAmt, active.has('Thumb_Up') ? 1 : 0, 0.08 * dt);
  if (bannerAmt > 0.01) drawBanner(t);

  updateHeart(dt, now, t, active);
  drawTrails(now);
  for (const el of $hud.children) el.classList.toggle('on', active.has(el.dataset.g));
}

function drawMagicCircle(h, t) {
  const R = h.size * 1.5 * (0.6 + 0.4 * h.palmAmt) * (1 + beat * 0.08);
  ctx.save();
  ctx.translate(h.pos.x, h.pos.y);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = h.palmAmt * 0.6;
  ctx.drawImage(glow(ICE), -R * 1.3, -R * 1.3, R * 2.6, R * 2.6);
  ctx.globalAlpha = h.palmAmt;
  ctx.strokeStyle = '#bfe8ff'; ctx.shadowColor = ICE; ctx.shadowBlur = 16;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, R, 0, 6.28); ctx.stroke();
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(0, 0, R * 0.82, 0, 6.28); ctx.stroke();
  ctx.rotate(t * 0.0012);
  ctx.strokeStyle = GOLD; ctx.shadowColor = GOLD; ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) { // hexagram
    const a = (i / 6) * 6.28, b = ((i + 2) / 6) * 6.28;
    ctx.moveTo(Math.cos(a) * R * 0.8, Math.sin(a) * R * 0.8); ctx.lineTo(Math.cos(b) * R * 0.8, Math.sin(b) * R * 0.8);
  }
  ctx.stroke();
  ctx.rotate(-t * 0.0026);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.28;
    const s = R * 0.22;
    ctx.drawImage(i % 2 ? SNOWFLAKE : star(GOLD), Math.cos(a) * R * 1.0 - s / 2, Math.sin(a) * R * 1.0 - s / 2, s, s);
  }
  ctx.restore();
}

function drawTrails(now) {
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [key, tr] of trails) {
    while (tr.length && now - tr[0].t > 1400) tr.shift();
    if (!tr.length) { trails.delete(key); continue; }
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 1; i < tr.length; i++) {
        const a = tr[i - 1], b = tr[i];
        if (b.t - a.t > 120) continue;
        const life = 1 - (now - b.t) / 1400;
        ctx.globalAlpha = life * (pass ? 1 : 0.35);
        ctx.strokeStyle = pass ? '#fff3c4' : GOLD;
        ctx.lineWidth = (pass ? 3 : 14) * life + 1;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}

function drawTree([p1, p2], t) {
  const cx = (p1.x + p2.x) / 2, cy = (p1.y + p2.y) / 2;
  const span = Math.abs(p1.x - p2.x);
  const h = clamp(span * 1.15, 180, H * 0.85);
  const baseY = Math.min(H - 20, cy + h * 0.45), topY = baseY - h;
  const N = 240;
  ctx.globalCompositeOperation = 'lighter';
  for (let lane = 0; lane < 2; lane++) {
    for (let i = 0; i < N; i++) {
      const u = i / N;
      if (u > treeAmt * 1.05) break;
      const y = topY + u * h;
      const r = u * h * 0.4;
      const ang = u * Math.PI * 14 + t * 0.0016 + lane * Math.PI;
      const z = Math.sin(ang);
      const x = cx + Math.cos(ang) * r;
      const ornament = i % 16 === 0;
      const col = ornament ? pick([RED, GOLD]) : lane ? GOLD : (i % 3 ? GREEN : WHITE);
      const s = (ornament ? 22 : 9) * (0.6 + 0.4 * (z + 1) / 2) * (1 + beat * 0.4);
      ctx.globalAlpha = treeAmt * (0.35 + 0.65 * (z + 1) / 2) * (ornament ? 1 : 0.6 + 0.4 * Math.sin(t * 0.01 + i));
      ctx.drawImage(glow(col), x - s, y - s, s * 2, s * 2);
    }
  }
  // star on top
  const ss = h * 0.14 * (1 + beat * 0.2) * treeAmt;
  ctx.globalAlpha = treeAmt;
  ctx.drawImage(glow(GOLD), cx - ss * 1.5, topY - ss * 1.5, ss * 3, ss * 3);
  ctx.save(); ctx.translate(cx, topY); ctx.rotate(Math.sin(t * 0.002) * 0.2);
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(star(GOLD), -ss / 2, -ss / 2, ss, ss);
  ctx.restore();
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  if (treeAmt > 0.8 && Math.random() < 0.5) sparkle(cx, topY, 2, { color: pick([GOLD, WHITE]), speed: 2.5 });
}

function drawBanner(t) {
  const size = Math.min(W * 0.09, 96);
  ctx.save();
  ctx.globalAlpha = bannerAmt;
  ctx.font = `italic 800 ${size}px Georgia, "Times New Roman", serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const y = H * 0.2 - (1 - bannerAmt) * 30;
  const g = ctx.createLinearGradient(W / 2 - size * 4, 0, W / 2 + size * 4, 0);
  const sh = (t * 0.0004) % 1;
  g.addColorStop(0, '#ffcf5a'); g.addColorStop(clamp(sh, 0.01, 0.99), '#fff8e0'); g.addColorStop(1, '#ff4458');
  ctx.shadowColor = '#ffb84a'; ctx.shadowBlur = 30 + beat * 30;
  ctx.fillStyle = g;
  ctx.fillText('Merry Christmas', W / 2, y);
  ctx.restore();
}

// ---------- 双手比心 → 驯鹿拉着圣诞老人飞过 ----------
let heartFrames = 0, heartAmt = 0, heartPos = { x: 0, y: 0, size: 100 }, lastSleigh = -1e9, sleighDir = -1;
let sleigh = null;
function detectHeart() {
  if (hands.size < 2) return null;
  const [a, b] = [...hands.values()];
  const A = a.lm, B = b.lm, s = (a.size + b.size) / 2;
  const thumbs = dist(A[4], B[4]);
  let idx = Infinity; // 食指指尖或第二指节相碰都算
  for (const i of [6, 7, 8]) for (const j of [6, 7, 8]) idx = Math.min(idx, dist(A[i], B[j]));
  const top = (A[8].y + B[8].y) / 2, bottom = (A[4].y + B[4].y) / 2;
  if (thumbs < s * 0.9 && idx < s * 0.9 && bottom - top > s * 0.35)
    return { x: (A[4].x + B[4].x + A[8].x + B[8].x) / 4, y: (top + bottom) / 2, size: bottom - top };
  return null;
}
function updateHeart(dt, now, t, active) {
  const hp = detectHeart();
  if (hp) {
    heartFrames++; active.add('Heart');
    heartPos.x = lerp(heartPos.x || hp.x, hp.x, 0.5); heartPos.y = lerp(heartPos.y || hp.y, hp.y, 0.5);
    heartPos.size = lerp(heartPos.size, hp.size, 0.3);
    if (heartFrames === 4) showLabel('🫶 圣诞老人来啦！');
    if (heartFrames >= 4 && !sleigh && now - lastSleigh > 4000) startSleigh(now);
    if (Math.random() < 0.5 * dt) sparkle(heartPos.x, heartPos.y, 2, { color: pick([PINK, GOLD, WHITE]), speed: 2.5 });
  } else heartFrames = 0;
  heartAmt = lerp(heartAmt, hp ? 1 : 0, 0.15 * dt);
  if (heartAmt > 0.02) {
    const r = heartPos.size * 1.1 * (1 + beat * 0.15 + Math.sin(t * 0.008) * 0.05);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = heartAmt * 0.7; ctx.drawImage(glow(PINK), heartPos.x - r * 1.4, heartPos.y - r * 1.4, r * 2.8, r * 2.8);
    ctx.globalAlpha = heartAmt; ctx.drawImage(HEART, heartPos.x - r / 2, heartPos.y - r / 2, r, r);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
}
function startSleigh(now) {
  lastSleigh = now; sleighDir = -sleighDir;
  const k = clamp(H / 800, 0.6, 1.5);
  const front = 430 * k, back = 110 * k;
  sleigh = { t0: now, dur: 6500, dir: sleighDir, k,
    x0: sleighDir > 0 ? -front : W + front, x1: sleighDir > 0 ? W + back : -back, y: H * rand(0.2, 0.3) };
}
function drawReindeer(x, ph, leader) {
  const c = ctx;
  const leg = (lx, o, front) => {
    const a = Math.sin(ph + o) * 0.7 + (front ? -0.25 : 0.25);
    const kx = lx + Math.sin(a) * 16, ky = -30 + Math.cos(a) * 16;
    const a2 = a + (front ? 0.6 : -0.6) * (0.5 + 0.5 * Math.sin(ph + o + 1));
    c.beginPath(); c.moveTo(lx, -38); c.lineTo(kx, ky); c.lineTo(kx + Math.sin(a2) * 15, ky + Math.cos(a2) * 15); c.stroke();
  };
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = '#4a2b12'; c.lineWidth = 5;
  leg(x - 24, 0, false); leg(x + 22, 2.2, true);
  // tail
  c.fillStyle = '#f3e6d6'; c.beginPath(); c.ellipse(x - 40, -50, 7, 4, -0.6, 0, 6.28); c.fill();
  // body
  const g = c.createLinearGradient(0, -60, 0, -26);
  g.addColorStop(0, '#a8703a'); g.addColorStop(1, '#5e3a1a');
  c.fillStyle = g; c.beginPath(); c.ellipse(x, -44, 38, 15, -0.05, 0, 6.28); c.fill();
  c.fillStyle = '#e8d4b8'; c.beginPath(); c.ellipse(x + 4, -34, 24, 5, 0, 0, 6.28); c.fill();
  // neck + head
  c.fillStyle = '#8f5d2e';
  c.beginPath(); c.moveTo(x + 22, -55); c.quadraticCurveTo(x + 36, -64, x + 40, -80); c.lineTo(x + 50, -74); c.quadraticCurveTo(x + 44, -56, x + 34, -40); c.closePath(); c.fill();
  c.beginPath(); c.ellipse(x + 48, -80, 13, 8.5, 0.25, 0, 6.28); c.fill();
  c.beginPath(); c.ellipse(x + 59, -75, 7, 5.5, 0.3, 0, 6.28); c.fill();
  c.fillStyle = '#5e3a1a'; c.beginPath(); c.ellipse(x + 40, -88, 6, 3, -0.8, 0, 6.28); c.fill(); // ear
  c.fillStyle = '#1a0d05'; c.beginPath(); c.arc(x + 50, -83, 1.8, 0, 6.28); c.fill(); // eye
  // antlers
  c.strokeStyle = '#d9b98c'; c.lineWidth = 3;
  c.beginPath();
  c.moveTo(x + 44, -87); c.quadraticCurveTo(x + 38, -104, x + 46, -116);
  c.moveTo(x + 41, -100); c.lineTo(x + 32, -108);
  c.moveTo(x + 44, -110); c.lineTo(x + 54, -116);
  c.moveTo(x + 49, -88); c.quadraticCurveTo(x + 52, -102, x + 62, -110);
  c.moveTo(x + 53, -100); c.lineTo(x + 62, -100);
  c.stroke();
  // harness + bells
  c.strokeStyle = '#c4162a'; c.lineWidth = 6;
  c.beginPath(); c.moveTo(x + 16, -58); c.lineTo(x + 20, -32); c.stroke();
  c.strokeStyle = '#c4162a'; c.lineWidth = 4;
  c.beginPath(); c.moveTo(x + 32, -64); c.quadraticCurveTo(x + 40, -56, x + 46, -66); c.stroke();
  for (const [bx, by] of [[x + 17, -52], [x + 19, -42], [x + 39, -60]]) fluffy(c, bx, by, 3.2, '#fff2a8', '#c08a00');
  // nose
  if (leader) {
    const r = 5 + beat * 2;
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.9;
    c.drawImage(glow(RED), x + 65 - r * 5, -76 - r * 5, r * 10, r * 10);
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    fluffy(c, x + 65, -76, r, '#ff6a72', '#b0081a');
  } else { c.fillStyle = '#2a160a'; c.beginPath(); c.arc(x + 65, -76, 3, 0, 6.28); c.fill(); }
}
function drawSantaSleigh(t) {
  const c = ctx;
  // gift sack + gifts
  c.drawImage(GIFTS[0], -88, -132, 34, 34); c.drawImage(GIFTS[2], -66, -140, 30, 30);
  fluffy(c, -62, -88, 30, '#a5703f', '#5e3a1a');
  c.strokeStyle = '#d9b98c'; c.lineWidth = 3; c.beginPath(); c.moveTo(-76, -112); c.lineTo(-50, -114); c.stroke();
  // santa
  fluffy(c, -16, -80, 27, '#e3192f', '#86091a');
  c.fillStyle = '#1b1b1b'; c.fillRect(-42, -78, 52, 8); c.fillStyle = '#ffd35e'; c.fillRect(-20, -79, 10, 10);
  const wave = Math.sin(t * 0.012) * 0.5;
  c.save(); c.translate(0, -92); c.rotate(-1.0 + wave);
  c.fillStyle = '#e3192f'; c.beginPath(); c.roundRect(-5, -32, 11, 34, 5); c.fill();
  c.fillStyle = '#fff'; c.fillRect(-6, -34, 13, 5);
  c.fillStyle = '#1f2a1f'; c.beginPath(); c.arc(0.5, -38, 6.5, 0, 6.28); c.fill();
  c.restore();
  c.fillStyle = '#f6c9a6'; c.beginPath(); c.arc(-10, -116, 13, 0, 6.28); c.fill();
  fluffy(c, -8, -104, 14, '#ffffff', '#d9dbe6');
  fluffy(c, -2, -110, 7, '#ffffff', '#d9dbe6');
  c.fillStyle = '#ff9c8a'; c.beginPath(); c.arc(-1, -116, 4, 0, 6.28); c.fill();
  c.fillStyle = '#222'; c.beginPath(); c.arc(-5, -121, 1.8, 0, 6.28); c.fill();
  c.fillStyle = '#e3192f';
  c.beginPath(); c.moveTo(-25, -124); c.quadraticCurveTo(-18, -150, -40, -150); c.lineTo(-44, -146); c.quadraticCurveTo(-30, -140, 4, -124); c.closePath(); c.fill();
  fluffy(c, -43, -147, 6, '#ffffff', '#d9dbe6');
  c.fillStyle = '#fff'; c.beginPath(); c.roundRect(-27, -129, 34, 8, 4); c.fill();
  // sleigh body
  const g = c.createLinearGradient(0, -80, 0, -15);
  g.addColorStop(0, '#ff3448'); g.addColorStop(1, '#8a0a19');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(-82, -18); c.quadraticCurveTo(-100, -60, -92, -86); c.quadraticCurveTo(-80, -98, -76, -80);
  c.quadraticCurveTo(-74, -60, -50, -56); c.lineTo(42, -52);
  c.quadraticCurveTo(70, -56, 74, -78); c.quadraticCurveTo(90, -84, 88, -64);
  c.quadraticCurveTo(84, -30, 58, -18); c.closePath(); c.fill();
  c.strokeStyle = '#ffd35e'; c.lineWidth = 3.5; c.stroke();
  c.strokeStyle = 'rgba(255,211,94,.8)'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(-60, -36); c.quadraticCurveTo(-5, -26, 50, -36); c.stroke();
  // runner
  c.strokeStyle = '#ffcf5a'; c.lineWidth = 5; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-60, -18); c.lineTo(-56, -4); c.moveTo(30, -18); c.lineTo(34, -4); c.stroke();
  c.beginPath(); c.moveTo(-96, -4); c.lineTo(72, -4); c.quadraticCurveTo(100, -4, 102, -24); c.quadraticCurveTo(102, -36, 92, -32); c.stroke();
}
function drawSleigh(now, t, dt) {
  if (!sleigh) return;
  const S = sleigh, p = (now - S.t0) / S.dur;
  if (p >= 1) { sleigh = null; return; }
  const k = S.k, dir = S.dir;
  const x = lerp(S.x0, S.x1, p);
  const y = S.y + Math.sin(p * Math.PI * 2) * H * 0.04;
  const pitch = -Math.cos(p * Math.PI * 2) * 0.12 * dir;
  const toWorld = (lx, ly) => {
    const X = lx * dir * k, Y = ly * k, c = Math.cos(pitch), s = Math.sin(pitch);
    return { x: x + X * c - Y * s, y: y + X * s + Y * c };
  };
  // golden trail behind
  for (let i = 0; i < 4; i++) {
    const q = toWorld(rand(-100, -60), rand(-10, 0));
    emit({ x: q.x, y: q.y, vx: -dir * rand(0.5, 2), vy: rand(-0.3, 0.6), life: rand(50, 90), size: rand(5, 14),
      spr: Math.random() < 0.15 ? star(GOLD) : glow(pick([GOLD, GOLD, WHITE, RED, GREEN])), g: 0.02, drag: 0.97 });
  }
  for (let r = 0; r < 3; r++) {
    const q = toWorld(150 + r * 110 - 20, -30);
    if (Math.random() < 0.4) emit({ x: q.x, y: q.y, vx: -dir * 1, vy: rand(0, 0.5), life: 40, size: rand(4, 9), spr: glow(pick([GOLD, WHITE])), g: 0.02 });
  }
  if (Math.random() < 0.035 * dt) { // 掉礼物
    const q = toWorld(-60, -40);
    emit({ x: q.x, y: q.y, vx: dir * rand(0.5, 2), vy: rand(-1, 0.5), life: 300, size: rand(30, 46), spr: pick([...GIFTS, CANDY]),
      add: false, shrink: false, rot: rand(0, 6.28), vr: rand(-0.06, 0.06), g: 0.06, drag: 0.995 });
  }
  ctx.save();
  ctx.translate(x, y); ctx.rotate(pitch); ctx.scale(dir * k, k);
  ctx.shadowColor = 'rgba(255,200,120,.55)'; ctx.shadowBlur = 18;
  // reins
  ctx.strokeStyle = '#ffd35e'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-2, -90);
  ctx.quadraticCurveTo(60, -70, 100, -52);
  for (let r = 0; r < 3; r++) ctx.lineTo(150 + r * 110 + 18, -50);
  ctx.stroke();
  for (let r = 2; r >= 0; r--) drawReindeer(150 + r * 110, t * 0.018 + r * 1.3, r === 2);
  drawSantaSleigh(t);
  ctx.restore();
}

// ---------- shocks & flash ----------
function drawShocks(dt) {
  ctx.globalCompositeOperation = 'lighter';
  for (let i = shocks.length - 1; i >= 0; i--) {
    const s = shocks[i];
    s.life -= dt; s.r += (14 * s.life) / s.max * dt + 2 * dt;
    if (s.life <= 0) { shocks.splice(i, 1); continue; }
    ctx.globalAlpha = s.life / s.max;
    ctx.strokeStyle = '#ffe9b0'; ctx.lineWidth = s.w * (s.life / s.max);
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.28); ctx.stroke();
  }
  if (flash > 0.01) {
    ctx.globalAlpha = flash; ctx.fillStyle = '#fff1d0'; ctx.fillRect(0, 0, W, H);
    flash *= Math.pow(0.85, dt);
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}

// ---------- MediaPipe ----------
let gestureRec = null, faceLm = null, camReady = false;
let visionPromise = null;

// 复用同一个加载任务（幂等），预加载和正式调用共用一份结果
function loadVision() {
  if (!visionPromise) visionPromise = loadVisionCore().catch((e) => { visionPromise = null; throw e; });
  return visionPromise;
}

// 带进度下载，返回 ArrayBuffer
async function fetchWithProgress(url, onProgress) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(url + ' -> ' + res.status);
  const total = Number(res.headers.get('Content-Length')) || 0;
  if (!res.body || !total) { onProgress && onProgress(1, 1); return res.arrayBuffer(); }
  const reader = res.body.getReader();
  const chunks = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    onProgress && onProgress(received, total);
  }
  const buf = new Uint8Array(received);
  let off = 0;
  for (const c of chunks) { buf.set(c, off); off += c.length; }
  return buf.buffer;
}

async function loadVisionCore() {
  $status.textContent = '正在加载识别引擎…';
  let mod, wasmBase;
  try { mod = await import('./vendor/vision_bundle.mjs'); wasmBase = new URL('./vendor/wasm', location.href).href; }
  catch { mod = await import(`${CDN}/vision_bundle.mjs`); wasmBase = `${CDN}/wasm`; }
  const { FilesetResolver, GestureRecognizer, FaceLandmarker } = mod;

  // 识别引擎（wasm）只解析一次，两个模型共用
  let fs = null;
  for (const base of [...new Set([wasmBase, `${CDN}/wasm`])]) {
    try { fs = await FilesetResolver.forVisionTasks(base); break; }
    catch (e) { console.warn('wasm load failed', base, e); }
  }
  if (!fs) throw new Error('识别引擎加载失败');

  // 两个模型文件并行下载，并显示整体进度
  const models = [
    { name: '手势模型', local: './models/gesture_recognizer.task', remote: REMOTE_MODELS.gesture, bytes: 8373440 },
    { name: '人脸模型', local: './models/face_landmarker.task', remote: REMOTE_MODELS.face, bytes: 3758596 },
  ];
  const totalBytes = models[0].bytes + models[1].bytes;
  const got = [0, 0];
  const paint = () => {
    const p = (got[0] * models[0].bytes + got[1] * models[1].bytes) / totalBytes;
    $status.textContent = p >= 1 ? '识别模型已就绪' : '正在加载识别模型… ' + Math.round(p * 100) + '%';
  };
  const fetchModel = async (m, i) => {
    for (const url of [m.local, m.remote]) {
      try {
        const buf = await fetchWithProgress(url, (r, t) => { got[i] = t ? r / t : 1; paint(); });
        return new Uint8Array(buf);
      } catch (e) { console.warn('fetch model failed', url, e); }
    }
    throw new Error(m.name + ' 下载失败');
  };
  const [gBuf, fBuf] = await Promise.all([fetchModel(models[0], 0), fetchModel(models[1], 1)]);

  // 并行初始化两个识别器（GPU 优先，失败回退 CPU / 路径加载）
  const make = async (Cls, buf, path, extra) => {
    for (const delegate of ['GPU', 'CPU']) {
      try {
        return await Cls.createFromOptions(fs, { baseOptions: { modelAssetBuffer: buf, delegate }, runningMode: 'VIDEO', ...extra });
      } catch (e) { console.warn('create failed', delegate, e); }
    }
    return Cls.createFromOptions(fs, { baseOptions: { modelAssetPath: path, delegate: 'CPU' }, runningMode: 'VIDEO', ...extra });
  };
  const [g, f] = await Promise.all([
    make(GestureRecognizer, gBuf, './models/gesture_recognizer.task', { numHands: 2 }),
    make(FaceLandmarker, fBuf, './models/face_landmarker.task', { numFaces: 2 }),
  ]);
  gestureRec = g; faceLm = f;
}

async function startCamera() {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' }, audio: false });
  video.srcObject = stream;
  await video.play();
  camReady = true;
}

async function startMusic() {
  if (!audio.src) {
    try {
      const r = await fetch('./santa-tell-me.mp3', { method: 'HEAD' });
      if (r.ok) audio.src = './santa-tell-me.mp3';
    } catch {}
  }
  if (!audio.src) return;
  setupAudio();
  await actx.resume();
  try { await audio.play(); } catch (e) { console.warn(e); }
}

$start.addEventListener('click', async () => {
  $start.disabled = true;
  const cam = startCamera().catch((e) => {
    $status.textContent = '摄像头不可用：' + e.message + '（仍可用鼠标体验：移动=星光，点击=烟花，H=换帽）';
  });
  startMusic();
  try {
    await Promise.all([cam, loadVision()]);
  } catch (e) {
    console.error(e);
    $status.textContent = '识别模型加载失败，请检查网络后刷新：' + e.message;
    $start.disabled = false;
    return;
  }
  $intro.classList.add('hide');
});

document.getElementById('btnMusic').onclick = () => {
  if (!audio.src) { $file.click(); return; }
  setupAudio(); actx.resume();
  audio.paused ? audio.play() : audio.pause();
};
$file.addEventListener('change', () => { if (!$intro.classList.contains('hide')) return; startMusic(); });
document.getElementById('btnHud').onclick = () => ($hud.style.opacity = $hud.style.opacity === '0' ? 1 : 0);

// mouse / keyboard fallback
let mouse = null;
window.addEventListener('mousemove', (e) => (mouse = { x: e.clientX, y: e.clientY }));
canvas.addEventListener('click', (e) => firework(e.clientX, e.clientY, 0.8));
window.addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'h') nextHat(); });

// ---------- main loop ----------
let last = performance.now(), lastVideoTime = -1, frame = 0;
let handRes = null, faceRes = null;
function loop(now) {
  const dt = Math.min(3, (now - last) / 16.67);
  last = now; frame++;

  if (camReady && gestureRec && video.readyState >= 2 && video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    try { handRes = gestureRec.recognizeForVideo(video, now); } catch (e) { console.warn(e); }
    if (faceLm && frame % 2 === 0) { try { faceRes = faceLm.detectForVideo(video, now); } catch (e) { console.warn(e); } }
  }
  updateMap();
  analyse(now, dt);
  updateHands(handRes, now, dt);
  updateFaces(faceRes, dt);
  hatPop = Math.min(1, hatPop + 0.045 * dt);
  if (now - lastHatChange > 10000) nextHat(now); // 帽子自动变换

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawBackground(now);
  drawAmbient(dt, now);
  drawHats(now);
  runHandEffects(dt, now, now);
  drawSleigh(now, now, dt);
  updateParts(dt);
  drawParts();
  drawShocks(dt);

  if (mouse && hands.size === 0 && Math.random() < 0.6) sparkle(mouse.x, mouse.y, 1, { color: pick([GOLD, WHITE]), speed: 1 });
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// 页面打开即后台预加载模型，用户点「开始」时基本已就绪，感知上秒开
loadVision().catch(() => {});
