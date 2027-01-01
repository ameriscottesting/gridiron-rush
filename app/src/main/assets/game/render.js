// Draws the game on a canvas with a simple perspective road.
(function () {
  const SS = (globalThis.SS = globalThis.SS || {});
  const DEPTH = 13;
  const THEMES = [
    { sky: ['#5fb7ff', '#d9f1ff'], ground: '#6bbf59', ground2: '#62b350', road: '#70757f', edge: '#f4f4f4', prop: 'tree' },
    { sky: ['#ff9d5c', '#ffe3ae'], ground: '#dba65c', ground2: '#d29b50', road: '#93775a', edge: '#ffe9c0', prop: 'cactus' },
    { sky: ['#8fb7dd', '#f2f8ff'], ground: '#e6eef7', ground2: '#d8e4f0', road: '#8795a8', edge: '#ffffff', prop: 'pine' },
    { sky: ['#1b1d4a', '#7a3f8f'], ground: '#2c2a50', ground2: '#272547', road: '#45456a', edge: '#ff6ad5', prop: 'tower' },
    { sky: ['#3a1410', '#d8552b'], ground: '#4a2a26', ground2: '#42241f', road: '#5f4a47', edge: '#ffae57', prop: 'rock' },
  ];
  const SKIN = { runner: '#7ecb4f', sprinter: '#e9c83d', brute: '#b8553f', boss: '#8b3fc4' };
  const SHIRT = { runner: '#8c4a3c', sprinter: '#4b5a8c', brute: '#3d3434', boss: '#2b1740' };

  const sheet = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  };
  const box = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  const disc = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };

  // Sprites are drawn once into small images: 4 running frames each, 64x80.
  function figure(draw) {
    const s = sheet(64 * 4 * 2, 80 * 2);
    const c = s.getContext('2d');
    c.scale(2, 2);
    for (let f = 0; f < 4; f++) {
      c.save();
      c.translate(f * 64, 0);
      draw(c, [5, 0, -5, 0][f]);
      c.restore();
    }
    return s;
  }
  function whitened(src) {
    const s = sheet(src.width, src.height);
    const c = s.getContext('2d');
    c.drawImage(src, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = 'rgba(255,255,255,.75)';
    c.fillRect(0, 0, s.width, s.height);
    return s;
  }
  const soldier = () => figure((c, k) => {
    c.fillStyle = '#22315c';
    box(c, 22, 52 + k / 2, 9, 22 - k / 2, 4);
    box(c, 33, 52 - k / 2, 9, 22 + k / 2, 4);
    c.fillStyle = '#2f6fe0'; box(c, 17, 28, 30, 30, 9);
    c.fillStyle = '#1d4796'; box(c, 22, 32, 20, 18, 5);
    c.fillStyle = '#23262e'; box(c, 42, 10, 7, 34, 3);
    c.fillStyle = '#f0bd94'; disc(c, 46, 38, 5);
    c.fillStyle = '#3f86ff'; disc(c, 32, 19, 13);
    c.fillStyle = '#2a63c9'; box(c, 18, 20, 28, 6, 3);
  });
  const monster = (kind) => figure((c, k) => {
    c.fillStyle = '#2b2b33';
    box(c, 21, 52 + k / 2, 10, 22 - k / 2, 4);
    box(c, 33, 52 - k / 2, 10, 22 + k / 2, 4);
    c.fillStyle = SHIRT[kind]; box(c, 16, 28, 32, 30, 9);
    c.fillStyle = SKIN[kind];
    box(c, 7, 30 + k / 2, 11, 24, 5);
    box(c, 46, 30 - k / 2, 11, 24, 5);
    disc(c, 32, 19, 15);
    if (kind === 'boss' || kind === 'brute') {
      c.fillStyle = '#f1e6cf';
      for (const d of [-1, 1]) { c.beginPath(); c.moveTo(32 + d * 7, 8); c.lineTo(32 + d * 17, 0); c.lineTo(32 + d * 14, 13); c.fill(); }
    }
    c.fillStyle = '#fff'; disc(c, 26, 18, 4.2); disc(c, 38, 18, 4.2);
    c.fillStyle = '#c4161c'; disc(c, 26, 19, 2.1); disc(c, 38, 19, 2.1);
    c.fillStyle = '#3a0f12'; box(c, 25, 25, 14, 5, 2);
  });

  SS.gateLabel = function (s) {
    if (s.op === 'add') return s.value >= 0 ? `+${s.value}` : `\u2212${-s.value}`;
    if (s.op === 'mul') return s.value >= 1 ? `\u00d7${s.value}` : '\u00f72';
    return s.op === 'rate' ? 'SPEED' : 'POWER';
  };

  SS.createRenderer = function (canvas) {
    const c = canvas.getContext('2d');
    const sprites = { soldier: soldier() };
    const flash = {};
    for (const k of Object.keys(SKIN)) { sprites[k] = monster(k); flash[k] = whitened(sprites[k]); }
    let W = 0;
    let H = 0;
    let unit = 1;
    let horizon = 0;
    let base = 0;
    let scroll = 0;
    let shake = 0;
    let parts = [];
    let texts = [];

    function resize() {
      const ratio = Math.min(2, globalThis.devicePixelRatio || 1);
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      canvas.width = Math.round(W * ratio);
      canvas.height = Math.round(H * ratio);
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      unit = Math.min(W, H * 0.62) * 0.092;
      horizon = H * 0.2;
      base = H * 0.8;
    }

    const at = (x, z) => {
      const s = DEPTH / (DEPTH + z);
      return { x: W / 2 + x * unit * s, y: horizon + (base - horizon) * s, s };
    };

    function strip(x1, x2, z1, z2, color) {
      const a = at(x1, z1); const b = at(x2, z1); const d = at(x2, z2); const e = at(x1, z2);
      c.fillStyle = color;
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineTo(d.x, d.y); c.lineTo(e.x, e.y); c.fill();
    }

    function prop(kind, x, z, tall) {
      const p = at(x, z);
      const u = unit * p.s * tall;
      const fill = (color) => { c.fillStyle = color; };
      if (kind === 'tree') {
        fill('#7a5230'); c.fillRect(p.x - u * 0.15, p.y - u, u * 0.3, u);
        fill('#3f9142'); disc(c, p.x, p.y - u * 1.6, u * 0.85);
        fill('#54ad52'); disc(c, p.x - u * 0.25, p.y - u * 1.85, u * 0.5);
      } else if (kind === 'pine') {
        fill('#6a4b33'); c.fillRect(p.x - u * 0.12, p.y - u * 0.5, u * 0.24, u * 0.5);
        for (let i = 0; i < 3; i++) {
          fill(i === 2 ? '#f4f9ff' : '#39705f');
          const y = p.y - u * (0.4 + i * 0.7); const w = u * (0.9 - i * 0.22);
          c.beginPath(); c.moveTo(p.x - w, y); c.lineTo(p.x + w, y); c.lineTo(p.x, y - u * 1.1); c.fill();
        }
      } else if (kind === 'cactus') {
        fill('#4f8a4a');
        box(c, p.x - u * 0.2, p.y - u * 2, u * 0.4, u * 2, u * 0.2);
        box(c, p.x - u * 0.7, p.y - u * 1.5, u * 0.28, u * 0.8, u * 0.14);
        box(c, p.x + u * 0.42, p.y - u * 1.7, u * 0.28, u * 0.9, u * 0.14);
        c.fillRect(p.x - u * 0.6, p.y - u * 0.95, u * 1.2, u * 0.25);
      } else if (kind === 'tower') {
        fill('#191736'); c.fillRect(p.x - u * 0.8, p.y - u * 3.4, u * 1.6, u * 3.4);
        fill('#ffd76a');
        for (let i = 0; i < 8; i++) if ((i * 7 + Math.round(tall * 10)) % 3) c.fillRect(p.x - u * 0.5 + (i % 2) * u * 0.6, p.y - u * (3 - Math.floor(i / 2) * 0.75), u * 0.32, u * 0.32);
      } else {
        fill('#2e1a18');
        c.beginPath(); c.moveTo(p.x - u, p.y); c.lineTo(p.x - u * 0.4, p.y - u * 1.3); c.lineTo(p.x + u * 0.4, p.y - u * 0.9); c.lineTo(p.x + u, p.y); c.fill();
      }
    }

    function scenery(theme) {
      const sky = c.createLinearGradient(0, 0, 0, horizon * 1.4);
      sky.addColorStop(0, theme.sky[0]);
      sky.addColorStop(1, theme.sky[1]);
      c.fillStyle = sky; c.fillRect(0, 0, W, horizon * 1.5);
      const far = at(0, 90).y;
      c.fillStyle = theme.ground; c.fillRect(0, far, W, H - far);
      const gap = 6;
      const shift = scroll % (gap * 2);
      for (let z = 84 - shift; z > -8; z -= gap * 2) strip(-60, 60, Math.max(-7.5, z), z + gap, theme.ground2);
      strip(-5.25, 5.25, -7.5, 90, theme.edge);
      strip(-5, 5, -7.5, 90, theme.road);
      for (let z = 84 - shift; z > -8; z -= gap) strip(-0.08, 0.08, Math.max(-7.5, z), z + 2.6, 'rgba(255,255,255,.35)');
      const space = 9;
      const first = Math.floor(scroll / space);
      for (let i = 9; i >= 0; i--) {
        const id = first + i;
        const z = id * space - scroll;
        if (z < -4) continue;
        for (const side of [-1, 1]) {
          const r = (SS.hashSeed(id, side) % 100) / 100;
          prop(theme.prop, side * (7.2 + r * 3.5), z + r * 3, 1.1 + r * 0.8);
        }
      }
    }

    function sprite(img, x, z, size, frame) {
      const p = at(x, z);
      const h = unit * p.s * size * 1.9;
      const w = h * 0.8;
      c.fillStyle = 'rgba(0,0,0,.25)';
      c.beginPath(); c.ellipse(p.x, p.y, w * 0.36, h * 0.07, 0, 0, 7); c.fill();
      c.drawImage(img, (frame & 3) * 128, 0, 128, 160, p.x - w / 2, p.y - h * 0.95, w, h);
      return { x: p.x, y: p.y - h, w, h };
    }

    function label(text, x, y, size, color, outline = 'rgba(0,0,0,.75)') {
      c.font = `900 ${size}px system-ui, Roboto, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineJoin = 'round';
      c.lineWidth = size * 0.2;
      c.strokeStyle = outline;
      c.strokeText(text, x, y);
      c.fillStyle = color;
      c.fillText(text, x, y);
    }

    function drawGate(gate) {
      gate.sides.forEach((s, i) => {
        const a = at(i ? 0.1 : -4.95, gate.z);
        const b = at(i ? 4.95 : -0.1, gate.z);
        const h = unit * a.s * 3;
        const good = SS.isGoodGate(s);
        const special = s.op === 'rate' || s.op === 'power';
        const tint = special ? '255,176,32' : good ? '45,140,255' : '235,50,60';
        c.fillStyle = `rgba(${tint},.5)`;
        c.fillRect(a.x, a.y - h, b.x - a.x, h);
        c.strokeStyle = `rgb(${tint})`;
        c.lineWidth = Math.max(1.5, unit * a.s * 0.16);
        c.strokeRect(a.x, a.y - h, b.x - a.x, h);
        const big = unit * a.s * (special ? 1.05 : 1.6);
        label(SS.gateLabel(s), (a.x + b.x) / 2, a.y - h * 0.52, big, '#fff');
      });
    }

    function drawCrate(k, weapon) {
      const p = at(k.x, k.z);
      const s = unit * p.s * 2.1;
      c.fillStyle = k.hit > 0 ? '#ffe9b8' : '#b87a35';
      box(c, p.x - s / 2, p.y - s, s, s, s * 0.1);
      c.strokeStyle = '#6d4218';
      c.lineWidth = s * 0.08;
      c.strokeRect(p.x - s * 0.44, p.y - s * 0.94, s * 0.88, s * 0.88);
      label(String(Math.ceil(k.hp)), p.x, p.y - s * 0.5, s * 0.42, '#fff');
      const next = SS.WEAPONS[weapon + 1];
      label(next ? next.name : 'POWER', p.x, p.y - s * 1.25, s * 0.4, '#ffe27a');
    }

    function drawEnemy(e, time) {
      const frame = Math.floor(time * e.speed * 1.3 + e.id);
      const r = sprite(e.hit > 0 ? flash[e.kind] : sprites[e.kind], e.x, e.z, e.size, frame);
      if (e.size > 1.2) {
        const w = r.w * 0.9;
        const h = Math.max(3, r.h * 0.05);
        c.fillStyle = '#0009'; c.fillRect(r.x - w / 2, r.y - h * 2, w, h);
        c.fillStyle = '#ff4747'; c.fillRect(r.x - w / 2, r.y - h * 2, w * Math.max(0, e.hp / e.maxHp), h);
      }
    }

    function drawSquad(g) {
      const shown = Math.min(70, g.squad);
      const radius = SS.squadRadius(g.squad);
      const spots = [];
      for (let i = 0; i < shown; i++) {
        const d = shown === 1 ? 0 : radius * Math.sqrt(i / (shown - 1));
        const a = i * 2.39996;
        spots.push({ x: g.x + Math.cos(a) * d, z: Math.sin(a) * d * 0.8, i });
      }
      spots.sort((a, b) => b.z - a.z);
      for (const s of spots) sprite(sprites.soldier, s.x, s.z, 0.8, Math.floor(g.time * 10 + s.i));
      if (g.squad > 0) {
        const p = at(g.x, 0);
        label(String(g.squad), p.x, p.y - unit * (radius * 0.9 + 2.3), unit * 1.05, '#fff', '#1b4fae');
      }
    }

    function drawBullets(g) {
      c.lineCap = 'round';
      for (const b of g.bullets) {
        const w = SS.WEAPONS[b.weapon];
        const p = at(b.x, b.z);
        const q = at(b.x, b.z + (b.weapon === 5 ? 3 : 1.1));
        const lift = unit * 0.9;
        c.strokeStyle = w.color;
        c.lineWidth = Math.max(1.5, unit * p.s * (b.splash ? 0.34 : 0.17));
        c.beginPath(); c.moveTo(p.x, p.y - lift * p.s); c.lineTo(q.x, q.y - lift * q.s); c.stroke();
      }
    }

    function burst(x, y, color, count, speed, size) {
      if (parts.length > 260) return;
      for (let i = 0; i < count; i++) {
        const a = Math.random() * 6.3;
        const v = speed * (0.3 + Math.random() * 0.7);
        parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.4, life: 0.45, color, size });
      }
    }

    function on(fx, g) {
      const p = at(fx.x ?? g.x, Math.max(0, fx.z ?? 0));
      const u = unit * p.s;
      if (fx.type === 'kill') burst(p.x, p.y - u * fx.size, SKIN[fx.kind], fx.kind === 'boss' ? 50 : 5, u * 7 * fx.size, u * 0.24);
      if (fx.type === 'boom') burst(p.x, p.y - u, '#ffb347', 5, u * 9, u * 0.3);
      if (fx.type === 'weapon') burst(p.x, p.y - u, '#ffe27a', 22, u * 10, u * 0.25);
      if (fx.type === 'hurt') {
        shake = 0.25;
        texts.push({ x: p.x, y: p.y - unit * 2, text: `\u2212${fx.lost}`, color: '#ff6b6b', life: 0.9 });
      }
      if (fx.type === 'gate' && fx.change) {
        texts.push({ x: p.x, y: p.y - unit * 4.4, text: fx.change > 0 ? `+${fx.change}` : `\u2212${-fx.change}`, color: fx.good ? '#8fd0ff' : '#ff6b6b', life: 1 });
      }
    }

    function draw(g, dt) {
      if (canvas.clientWidth !== W || canvas.clientHeight !== H) resize();
      scroll += SS.CONFIG.scrollSpeed * dt;
      shake = Math.max(0, shake - dt);
      c.save();
      if (shake > 0) c.translate((Math.random() - 0.5) * shake * 30, (Math.random() - 0.5) * shake * 30);
      scenery(THEMES[g.level.theme]);
      const things = [
        ...g.gates.map((o) => ({ z: o.z, draw: () => drawGate(o) })),
        ...g.crates.map((o) => ({ z: o.z, draw: () => drawCrate(o, g.weapon) })),
        ...g.enemies.map((o) => ({ z: o.z, draw: () => drawEnemy(o, g.time) })),
      ].sort((a, b) => b.z - a.z);
      for (const t of things) t.draw();
      drawBullets(g);
      drawSquad(g);
      for (const p of parts) {
        p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += unit * 22 * dt;
        c.globalAlpha = Math.max(0, p.life / 0.45);
        c.fillStyle = p.color;
        c.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      for (const t of texts) {
        t.life -= dt; t.y -= unit * 1.6 * dt;
        c.globalAlpha = Math.max(0, Math.min(1, t.life * 2));
        label(t.text, t.x, t.y, unit * 0.95, t.color);
      }
      c.globalAlpha = 1;
      parts = parts.filter((p) => p.life > 0);
      texts = texts.filter((t) => t.life > 0);
      c.restore();
    }

    resize();
    return { draw, on, unit: () => unit };
  };
})();
