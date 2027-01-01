// Renders the football players from a 3D model made of smooth shapes.
// Usage: node scripts/render-players.js   (writes the PNG files the game ships)
//
// Every image holds 8 running frames across and one row per layer: jersey,
// helmet, pants, trim, skin, gear, ball and shine. The layers are grey, and the
// game tints them, so one set of images can wear any team's colours.
const { Worker, isMainThread, workerData, parentPort } = require('node:worker_threads');
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const FRAMES = 8;
const LAYERS = 8;
const [JERSEY, HELMET, PANTS, TRIM, SKIN, GEAR, BALL, SHINE] = [0, 1, 2, 3, 4, 5, 6, 7];
const SHEETS = [
  { name: 'player-back', w: 192, h: 240, back: true, pose: 'throw', bulk: 1 },
  { name: 'player-front', w: 192, h: 240, back: false, pose: 'run', bulk: 1 },
  { name: 'player-heavy', w: 320, h: 400, back: false, pose: 'reach', bulk: 1.22 },
];
const scale = Number(process.env.SCALE) || 1; // below 1 for a quick look
for (const s of SHEETS) { s.w = Math.round(s.w * scale); s.h = Math.round(s.h * scale); }
const out = process.env.OUT || path.join(__dirname, '../app/src/main/assets/game');

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const norm = (v) => { const l = Math.hypot(...v); return v.map((c) => c / l); };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const along = (p, d, l) => p.map((v, i) => v + d[i] * l);
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

function limb(x, y, z, a, b, r1, r2, bulge = 0) {
  const bx = b[0] - a[0]; const by = b[1] - a[1]; const bz = b[2] - a[2];
  const px = x - a[0]; const py = y - a[1]; const pz = z - a[2];
  const h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1);
  const r = r1 + (r2 - r1) * h + bulge * Math.sin(Math.PI * Math.min(1, h * 1.5));
  return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - r;
}
function egg(x, y, z, cx, cy, cz, rx, ry, rz) {
  const px = x - cx; const py = y - cy; const pz = z - cz;
  const k0 = Math.hypot(px / rx, py / ry, pz / rz);
  const k1 = Math.hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
  return k1 === 0 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
}

// Where every joint is in one frame. The player faces +z with y up.
function makePose(sheet, frame) {
  const phase = (frame / FRAMES) * Math.PI * 2;
  const k = sheet.bulk;
  const pelvis = [0, 0.95 + 0.03 * Math.cos(phase * 2 + 0.6), 0];
  const legs = [1, -1].map((s) => {
    const f = phase + (s > 0 ? 0 : Math.PI);
    const hipAngle = 0.28 + 0.72 * Math.sin(f);
    const bend = 0.25 + 1.25 * Math.max(0, Math.cos(f)) + 0.2 * Math.max(0, -Math.sin(f));
    const shinAngle = hipAngle - bend;
    const hip = [s * 0.1 * k, pelvis[1] - 0.04, 0];
    const knee = along(hip, [s * 0.05, -Math.cos(hipAngle), Math.sin(hipAngle)], 0.44);
    const ankle = along(knee, [0, -Math.cos(shinAngle), Math.sin(shinAngle)], 0.43);
    const foot = shinAngle * 0.75;
    const toe = along(ankle, [s * 0.12, Math.sin(foot) - 0.12, Math.cos(foot)], 0.17);
    return { s, hip, knee, ankle, toe };
  });
  const arms = [1, -1].map((s) => {
    const swing = -0.85 * Math.sin(phase + (s > 0 ? 0 : Math.PI));
    let upper = [s * 0.32, -Math.cos(swing), Math.sin(swing)];
    let fore = [-s * 0.12, -Math.cos(swing + 1.65), Math.sin(swing + 1.65)];
    if (sheet.pose === 'reach') {
      upper = [s * 0.85, -0.35 + 0.15 * Math.sin(phase + s), 0.55];
      fore = [s * 0.12, 0.72 + 0.12 * Math.cos(phase + s), 0.62];
    }
    if (sheet.pose === 'throw' && s < 0) {
      const cock = [[-0.9, 0.12, -0.3], [-0.12, 0.95, -0.2]];
      const release = [[-0.5, 0.5, 0.7], [-0.05, 0.75, 0.65]];
      const follow = [[-0.25, -0.35, 0.9], [0.35, -0.5, 0.75]];
      const keys = [cock, cock, cock, [mix(cock[0], release[0], 0.5), mix(cock[1], release[1], 0.4)], release, follow, follow, [mix(follow[0], cock[0], 0.6), mix(follow[1], cock[1], 0.5)]];
      [upper, fore] = keys[frame];
    }
    upper = norm(upper);
    fore = norm(fore);
    const shoulder = [s * 0.235 * k, 0.49, 0];
    const elbow = along(shoulder, upper, 0.28);
    const wrist = along(elbow, fore, 0.25);
    const hand = along(wrist, fore, 0.06);
    return {
      s, shoulder, elbow, wrist, hand, upper,
      sleeve: along(shoulder, upper, 0.15),
      fingers: along(hand, fore, 0.07),
      bandA: along(wrist, fore, -0.045),
      bandB: along(wrist, fore, -0.01),
    };
  });
  const lean = sheet.pose === 'throw' ? 0.12 : 0.24;
  return {
    k, pelvis, legs, arms,
    hasBall: sheet.pose === 'throw' && frame <= 4,
    cosL: Math.cos(lean), sinL: Math.sin(lean),
    cosT: Math.cos(0.16 * Math.sin(phase)), sinT: Math.sin(0.16 * Math.sin(phase)),
  };
}

// Distance to the nearest surface. Fills `hit` with the material when asked.
function makeScene(pose) {
  const { k, pelvis, legs, arms, cosL, sinL, cosT, sinT } = pose;
  const tilt = 0.39;
  return function scene(x, y, z, hit) {
    let best = 9;
    let mat = GEAR;
    let tone = 1;
    let gloss = 0.1;
    const take = (d, m, t, g) => { if (d < best) { best = d; mat = m; tone = t; gloss = g; } };

    // Far away, a loose distance to the whole body is enough.
    const far = Math.hypot(x * 0.9, Math.max(0, Math.abs(y - 1) - 0.65), z * 0.9) - 0.75;
    if (far > 0.15) return far;

    // Legs: padded pants to just below the knee, then sock and cleat.
    let pants = egg(x, y, z, 0, pelvis[1] - 0.01, -0.02, 0.165 * k, 0.125, 0.14 * k);
    for (const l of legs) {
      pants = smin(pants, limb(x, y, z, l.hip, l.knee, 0.105 * k, 0.072 * k, 0.012), 0.06);
      pants = smin(pants, egg(x, y, z, l.knee[0], l.knee[1], l.knee[2] + 0.015, 0.072 * k, 0.085, 0.074 * k), 0.03);
      const shin = limb(x, y, z, l.knee, l.ankle, 0.056 * k, 0.04 * k, 0.014);
      take(shin, GEAR, 0.93, 0.05);
      const shoe = smin(limb(x, y, z, l.ankle, l.toe, 0.052 * k, 0.04 * k), egg(x, y, z, l.ankle[0], l.ankle[1] - 0.02, l.ankle[2], 0.05 * k, 0.06, 0.06), 0.04);
      take(shoe, GEAR, 0.13, 0.5);
    }
    const hipSide = Math.abs(x) > 0.152 * k + 0.03 * Math.max(0, pelvis[1] - y) && y < pelvis[1] + 0.05;
    take(pants, hipSide ? TRIM : PANTS, 1, 0.12);

    // Upper body, in its own leaning and twisting space.
    const dy = y - pelvis[1];
    const ly = dy * cosL + z * sinL;
    const lz0 = z * cosL - dy * sinL;
    const turn = clamp(ly / 0.45, 0, 1);
    const st = sinT * turn;
    const ct = turn === 1 ? cosT : Math.sqrt(1 - st * st);
    const lx = x * ct - lz0 * st;
    const lz = lz0 * ct + x * st;

    let shirt = egg(lx, ly, lz, 0, 0.16, 0, 0.145 * k, 0.2, 0.115 * k);
    shirt = smin(shirt, egg(lx, ly, lz, 0, 0.36, 0.01, 0.2 * k, 0.2, 0.145 * k), 0.08);
    for (const a of arms) {
      // Shoulder pads give the wide, squared-off football outline.
      shirt = smin(shirt, egg(lx, ly, lz, a.s * 0.17 * k, 0.505, 0, 0.15 * k, 0.085, 0.145 * k), 0.05);
      shirt = smin(shirt, egg(lx, ly, lz, a.s * 0.25 * k, 0.49, 0, 0.1 * k, 0.085, 0.115 * k), 0.04);
      shirt = smin(shirt, limb(lx, ly, lz, a.shoulder, a.sleeve, 0.085 * k, 0.078 * k), 0.05);
      let arm = limb(lx, ly, lz, a.shoulder, a.elbow, 0.058 * k, 0.046 * k, 0.014);
      arm = smin(arm, limb(lx, ly, lz, a.elbow, a.wrist, 0.05 * k, 0.032 * k, 0.008), 0.02);
      take(arm, SKIN, 1, 0.22);
      const band = limb(lx, ly, lz, a.bandA, a.bandB, 0.043 * k, 0.041 * k);
      take(band, TRIM, 1, 0.05);
      const glove = egg(lx, ly, lz, a.hand[0], a.hand[1], a.hand[2], 0.048 * k, 0.058 * k, 0.046 * k);
      take(smin(glove, limb(lx, ly, lz, a.hand, a.fingers, 0.034 * k, 0.02 * k), 0.03), GEAR, 0.88, 0.1);
      if (pose.hasBall && a.s < 0) {
        take(egg(lx, ly, lz, a.hand[0] + 0.01, a.hand[1] + 0.07, a.hand[2] + 0.02, 0.07, 0.07, 0.115), BALL, 1, 0.35);
      }
    }
    const belt = ly < 0.035;
    const inCuff = (a) => a.s * lx > 0.2
      && (lx - a.shoulder[0]) * a.upper[0] + (ly - a.shoulder[1]) * a.upper[1] + (lz - a.shoulder[2]) * a.upper[2] > 0.14;
    const cuff = hit && (inCuff(arms[0]) || inCuff(arms[1]));
    take(shirt, belt ? GEAR : cuff ? TRIM : JERSEY, belt ? 0.12 : 1, 0.08);
    take(limb(lx, ly, lz, [0, 0.5, 0], [0, 0.64, 0.01], 0.072 * k, 0.066 * k), SKIN, 1, 0.1);

    // Head: tipped back so that it looks up the field.
    const hy = (ly - 0.715) * 0.92 - (lz - 0.03) * tilt;
    const hz = (lz - 0.03) * 0.92 + (ly - 0.715) * tilt;
    if (Math.hypot(lx, hy, hz) < 0.45) {
      let shell = egg(lx, hy, hz, 0, 0.01, -0.01, 0.138, 0.152, 0.168);
      shell = smin(shell, egg(lx, hy, hz, 0, -0.06, -0.02, 0.125, 0.09, 0.125), 0.04);
      const opening = egg(lx, hy, hz, 0, -0.045, 0.175, 0.112, 0.092, 0.15);
      shell = Math.max(shell, -opening);
      const stripe = Math.abs(lx) < 0.021 && hy > 0;
      take(shell, stripe ? TRIM : HELMET, 1, 1);
      take(egg(lx, hy, hz, 0, -0.02, 0.01, 0.108, 0.13, 0.118), hy > -0.045 ? GEAR : SKIN, hy > -0.045 ? 0.05 : 1, hy > -0.045 ? 1 : 0.15);
      const ring = Math.hypot(lx * 1.02, hz * 0.88) - 0.15;
      if (hz > 0.02) {
        for (const at of [-0.035, -0.078, -0.12]) take(Math.hypot(ring, hy - at) - 0.0095, GEAR, 0.72, 0.6);
        for (const at of [-0.04, 0.04]) take(Math.max(Math.hypot(ring, lx - at) - 0.0085, hy + 0.03, -0.125 - hy), GEAR, 0.72, 0.6);
      }
    }
    if (hit) { hit.mat = mat; hit.tone = tone; hit.gloss = gloss; }
    return best * 0.85;
  };
}

// Returns grey+coverage for each layer of one frame.
function renderFrame(sheet, frame) {
  const { w, h } = sheet;
  const scene = makeScene(makePose(sheet, frame));
  const pitch = 0.36;
  const f = sheet.back ? -1 : 1;
  const right = [f, 0, 0];
  const up = [0, Math.cos(pitch), -f * Math.sin(pitch)];
  const toCam = [0, Math.sin(pitch), f * Math.cos(pitch)];
  const key = norm([-0.55 * f, 0.95, 0.75 * f]);
  const half = norm(key.map((v, i) => v + toCam[i]));
  const grey = new Float32Array(w * h * LAYERS);
  const cover = new Float32Array(w * h * LAYERS);
  const hit = { mat: 0, tone: 1, gloss: 0 };
  const AA = 2;

  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      for (let s = 0; s < AA * AA; s++) {
        const u = (((px + ((s % AA) + 0.5) / AA) / w) - 0.5) * 1.76;
        const v = (0.5 - (py + (Math.floor(s / AA) + 0.5) / AA) / h) * 2.2;
        const o = [0, 1, 2].map((i) => right[i] * u + up[i] * v + toCam[i] * 1.6 + (i === 1 ? 1.02 : 0));
        let t = 0;
        let d = 1;
        for (let i = 0; i < 90 && t < 3.2; i++) {
          d = scene(o[0] - toCam[0] * t, o[1] - toCam[1] * t, o[2] - toCam[2] * t);
          if (d < 0.0012) break;
          t += d;
        }
        if (d >= 0.004) continue;
        const x = o[0] - toCam[0] * t; const y = o[1] - toCam[1] * t; const z = o[2] - toCam[2] * t;
        scene(x, y, z, hit);
        const { mat, tone, gloss } = hit;
        const e = 0.0025;
        let n = norm([
          scene(x + e, y, z) - scene(x - e, y, z),
          scene(x, y + e, z) - scene(x, y - e, z),
          scene(x, y, z + e) - scene(x, y, z - e),
        ]);
        if (mat === JERSEY || mat === PANTS) { // creases in the cloth
          const a = mat === JERSEY ? 0.16 : 0.09;
          n = norm([
            n[0] + a * Math.sin(y * 46 + x * 31 + Math.sin(z * 23 + x * 17) * 1.6),
            n[1] + a * Math.sin(x * 37 - y * 24 + Math.sin(y * 29) * 1.4),
            n[2],
          ]);
        }
        const nk = n[0] * key[0] + n[1] * key[1] + n[2] * key[2];
        let shadow = 1;
        if (nk > 0) {
          for (let st = 0.03, i = 0; i < 18 && st < 0.7; i++) {
            const sd = scene(x + n[0] * 0.008 + key[0] * st, y + n[1] * 0.008 + key[1] * st, z + n[2] * 0.008 + key[2] * st);
            shadow = Math.min(shadow, (9 * sd) / st);
            if (shadow < 0.02) break;
            st += Math.max(0.018, sd);
          }
          shadow = clamp(shadow, 0, 1);
        }
        let open = 0;
        for (const r of [0.03, 0.08, 0.16]) open += Math.min(1, Math.max(0, scene(x + n[0] * r, y + n[1] * r, z + n[2] * r)) / (r * 0.85));
        open /= 3;
        const facing = Math.max(0, n[0] * toCam[0] + n[1] * toCam[1] + n[2] * toCam[2]);
        const sky = 0.5 + 0.5 * n[1];
        const light = (0.2 + 0.26 * sky) * (0.35 + 0.65 * open) + 0.66 * Math.max(0, nk) * shadow;
        const i = py * w + px;
        cover[mat * w * h + i] += 1;
        grey[mat * w * h + i] += clamp(tone * light, 0, 1);
        const nh = Math.max(0, n[0] * half[0] + n[1] * half[1] + n[2] * half[2]);
        const rim = Math.pow(1 - facing, 3) * sky * open;
        const shine = gloss * (0.75 * Math.pow(nh, 60) * shadow + 0.18 * Math.pow(nh, 9) * shadow) + 0.3 * rim;
        cover[SHINE * w * h + i] += clamp(shine, 0, 1);
        grey[SHINE * w * h + i] += clamp(shine, 0, 1);
      }
    }
  }
  const bytes = Buffer.alloc(w * h * LAYERS * 2);
  for (let i = 0; i < w * h * LAYERS; i++) {
    bytes[i * 2] = cover[i] > 0 ? Math.round((255 * grey[i]) / cover[i]) : 0;
    bytes[i * 2 + 1] = Math.round((255 * cover[i]) / (AA * AA));
  }
  return bytes;
}

// Minimal PNG writer for grey + transparency.
function png(width, height, pixels) {
  const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = table[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const size = Buffer.alloc(4); size.writeUInt32BE(data.length);
    const sum = Buffer.alloc(4); sum.writeUInt32BE(crc(body));
    return Buffer.concat([size, body, sum]);
  };
  const row = width * 2;
  const raw = Buffer.alloc((row + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (row + 1)] = 2; // each row stored as its difference from the one above
    for (let x = 0; x < row; x++) raw[y * (row + 1) + 1 + x] = pixels[y * row + x] - (y ? pixels[(y - 1) * row + x] : 0);
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4);
  head[8] = 8; head[9] = 4;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

if (!isMainThread) {
  for (const job of workerData) parentPort.postMessage({ ...job, bytes: renderFrame(SHEETS[job.sheet], job.frame) });
} else {
  const only = process.argv[2];
  const jobs = SHEETS.flatMap((s, sheet) => (only && !s.name.includes(only) ? [] : Array.from({ length: FRAMES }, (_, frame) => ({ sheet, frame }))));
  const count = Math.max(1, Math.min(6, os.cpus().length - 2));
  const sheets = SHEETS.map((s) => Buffer.alloc(s.w * FRAMES * s.h * LAYERS * 2));
  // Deal the big frames round so that every worker gets a fair share.
  Promise.all(Array.from({ length: count }, (_, n) => new Promise((resolve, reject) => {
    const mine = jobs.slice().reverse().filter((_, i) => i % count === n);
    new Worker(__filename, { workerData: mine }).on('error', reject).on('exit', resolve).on('message', ({ sheet, frame, bytes }) => {
      const { w, h } = SHEETS[sheet];
      for (let y = 0; y < h * LAYERS; y++) Buffer.from(bytes).copy(sheets[sheet], (y * w * FRAMES + frame * w) * 2, y * w * 2, (y + 1) * w * 2);
    });
  }))).then(() => {
    SHEETS.forEach((s, i) => {
      if (only && !s.name.includes(only)) return;
      const file = png(s.w * FRAMES, s.h * LAYERS, sheets[i]);
      fs.writeFileSync(path.join(out, `${s.name}.png`), file);
      console.log(`${s.name}.png ${Math.round(file.length / 1024)} KB`);
    });
  });
}
