// Draws the game: a football field in perspective, the two teams and the balls.
(function () {
  const SS = (globalThis.SS = globalThis.SS || {});
  const DEPTH = 21;
  // Day, late afternoon, snow, night and rain. They take turns by level.
  const THEMES = [
    { sky: ['#3f8fdc', '#cfe8fb'], grass: ['#4b9440', '#3f8536'], stand: '#5b6474', line: 'rgba(255,255,255,.85)', dark: 0, haze: '#d6ecff', edge: 0.35, blade: 'rgba(20,70,20,.35)' },
    { sky: ['#5b4a8a', '#ffb877'], grass: ['#5c8f3a', '#4f8032'], stand: '#5a4a5c', line: 'rgba(255,246,225,.85)', dark: 0.08, haze: '#ffc890', edge: 0.5, blade: 'rgba(40,60,10,.4)' },
    { sky: ['#9fb4c8', '#eef4f9'], grass: ['#dfe8ee', '#cfdbe3'], stand: '#6a7686', line: 'rgba(60,110,190,.6)', dark: 0, fall: 'snow', haze: '#f4f8fc', edge: 0.3, blade: 'rgba(70,110,80,.45)' },
    { sky: ['#070b1c', '#25335f'], grass: ['#2f7a3a', '#276c32'], stand: '#232a3e', line: 'rgba(255,255,255,.9)', dark: 0.1, haze: '#3c4d86', edge: 0.72, blade: 'rgba(5,35,10,.5)' },
    { sky: ['#4a5560', '#98a4ae'], grass: ['#3f7440', '#376838'], stand: '#454d58', line: 'rgba(240,245,250,.75)', dark: 0.12, fall: 'rain', haze: '#aab4bd', edge: 0.6, blade: 'rgba(15,45,15,.45)' },
  ];
  const SHEET = { runner: 'player-front', sprinter: 'player-front', brute: 'player-heavy', boss: 'player-heavy' };
  const FEET = 0.934; // where the feet are in a player image, from the top

  SS.gateLabel = function (s) {
    if (s.op === 'add') return s.value >= 0 ? `+${s.value}` : `\u2212${-s.value}`;
    if (s.op === 'mul') return s.value >= 1 ? `\u00d7${s.value}` : '\u00f72';
    return s.op === 'rate' ? 'FASTER' : 'STRONGER';
  };

  // A football flying away from us, in four steps of its spiral.
  function footballs(ball) {
    const s = document.createElement('canvas');
    s.width = 4 * 48;
    s.height = 64;
    const c = s.getContext('2d');
    for (let i = 0; i < 4; i++) {
      c.save();
      c.translate(i * 48 + 24, 32);
      const body = new Path2D('M0 -29 C15 -20 20 -8 20 0 C20 8 15 20 0 29 C-15 20 -20 8 -20 0 C-20 -8 -15 -20 0 -29 Z');
      c.clip(body);
      c.fillStyle = ball.color;
      c.fillRect(-24, -32, 48, 64);
      c.strokeStyle = ball.laces;
      c.lineWidth = 3;
      c.beginPath(); c.ellipse(0, -24, 20, 6, 0, 0, 3.15); c.stroke();
      c.beginPath(); c.ellipse(0, 10, 20, 6, 0, 0, 3.15); c.stroke();
      const x = [-14, -5, 5, 14][i];
      c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(x, -11); c.lineTo(x, 9);
      for (let y = -8; y <= 6; y += 4.6) { c.moveTo(x - 4, y); c.lineTo(x + 4, y); }
      c.stroke();
      const g = c.createRadialGradient(-7, -11, 1, 0, 0, 32);
      g.addColorStop(0, 'rgba(255,255,255,.75)');
      g.addColorStop(0.35, 'rgba(255,255,255,0)');
      g.addColorStop(1, 'rgba(0,0,0,.65)');
      c.fillStyle = g;
      c.fillRect(-24, -32, 48, 64);
      c.restore();
    }
    return s;
  }

  // One soft shadow, copied under everyone: much faster than drawing each.
  function makeShadow() {
    const s = document.createElement('canvas');
    s.width = 64;
    s.height = 32;
    const c = s.getContext('2d');
    c.scale(1, 0.5);
    const g = c.createRadialGradient(32, 32, 4, 32, 32, 31);
    g.addColorStop(0, 'rgba(0,0,0,.5)');
    g.addColorStop(0.6, 'rgba(0,0,0,.34)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    return s;
  }

  // Light is drawn from small ready-made pictures: a round glow and a streak
  // that fades out towards its tail (the bottom).
  function makeGlow(color) {
    const s = document.createElement('canvas');
    s.width = 64;
    s.height = 64;
    const c = s.getContext('2d');
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.25, color);
    g.addColorStop(1, `${color}00`);
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    return s;
  }

  function makeStreak(color) {
    const s = document.createElement('canvas');
    s.width = 16;
    s.height = 128;
    const c = s.getContext('2d');
    const along = c.createLinearGradient(0, 0, 0, 128);
    along.addColorStop(0, color);
    along.addColorStop(1, `${color}00`);
    c.fillStyle = along;
    c.fillRect(0, 0, 16, 128);
    c.globalCompositeOperation = 'destination-in';
    const across = c.createLinearGradient(0, 0, 16, 0);
    across.addColorStop(0, 'rgba(0,0,0,0)');
    across.addColorStop(0.5, '#000');
    across.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = across;
    c.fillRect(0, 0, 16, 128);
    return s;
  }

  const SEAT = 24; // pixels per field unit in a slice of the stands
  const FANS = 24;
  const MOST_SPARKS = 200;
  const MOST_BODIES = 36;
  const MOST_NUMBERS = 12;

  SS.createRenderer = function (canvas, images) {
    const shadow = makeShadow();
    const gold = makeGlow('#ffc52e');
    const flake = makeGlow('#eef6ff');
    const white = makeGlow('#fff3c4');
    const glows = SS.BALLS.map((b) => makeGlow(b.glow));
    const streaks = SS.BALLS.map((b) => makeStreak(b.glow));
    let board = null; // the scoreboard, redrawn when the teams change
    let endStand = null;
    let fans = [];
    let mist = null;
    let edges = null;
    let lit = null; // the theme that mist and edges were made for
    // What sits in each seat, worked out once.
    const seats = Array.from({ length: 4096 }, (_, i) => SS.hashSeed('seat', i));
    let mineGold = [];
    let sparks = []; // glowing bits
    let bodies = []; // defenders sent flying
    let rings = [];
    let golden = 0; // how long the squad still shines
    const totals = new Map(); // damage not shown yet, by target
    const c = canvas.getContext('2d');
    const balls = SS.BALLS.map(footballs);
    const held = SS.BALLS.map(() => null);
    let mine = [];
    let theirs = {};
    let myKit = null;
    let theirKit = null;
    let crowd = [];
    let myPicture = null;
    let accents = [];
    let ratio = 1;
    let sharpest = 2; // drawing pixels per screen pixel, at most
    let pace = 1 / 60; // the usual time between frames
    const jolt = { x: 0, y: 0 };
    let W = 0;
    let H = 0;
    let unit = 1;
    let horizon = 0;
    let base = 0;
    let scroll = 0;
    let clock = 0;
    let shake = 0;
    let parts = [];
    let texts = [];

    function setTeams(team, opponent, picture = null) {
      if (myKit !== team || myPicture !== picture) mine = [0, 1, 2, 3].map((v) => SS.dressPlayer(images, 'player-back', team, v, picture));
      if (myKit !== team || myPicture !== picture) mineGold = mine.map((m) => SS.whitened(m, 'rgba(255,205,50,.75)'));
      myKit = team;
      myPicture = picture;
      const kit = SS.visitorKit(opponent, team);
      if (!theirKit || kit.id !== theirKit.id || kit.jersey !== theirKit.jersey) {
        theirs = {};
        for (const name of ['player-front', 'player-heavy']) {
          const looks = [0, 1, 2].map((v) => SS.dressPlayer(images, name, kit, v));
          theirs[name] = { looks, flash: SS.whitened(looks[0]) };
        }
      }
      theirKit = kit;
      crowd = [team.jersey, team.jersey, team.helmet, '#d8d2c8', '#8d8a90', '#3c3f4a', kit.jersey, kit.number];
      fans = [-1, 1].map((side) => Array.from({ length: FANS }, (_, n) => makeFans(side, n)));
      board = scoreboard(team, opponent, kit);
      endStand = null;
      accents = [team.sleeve, team.number, team.helmet, '#ffffff'].filter((color) => SS.colorGap(color, team.jersey) > 90);
    }

    function picture(w, h, paint) {
      const s = document.createElement('canvas');
      s.width = w;
      s.height = h;
      paint(s.getContext('2d'));
      return s;
    }

    // One slice of the stands, eight rows high. Drawing ready-made slices is
    // many times faster than drawing every fan in every frame.
    function makeFans(side, n) {
      const wide = Math.round(SEAT * 7);
      const tall = Math.round(SEAT * 8.6);
      return picture(wide, tall, (b) => {
        for (let row = 7; row >= 0; row--) {
          const h = SS.hashSeed('fan', side, n, row);
          if (h % 9 === 0) continue;
          const x = (0.5 + row * 0.85) * SEAT;
          const at = side < 0 ? wide - x : x;
          const y = tall - (1.02 * row + 0.7 + (h % 5) * 0.03) * SEAT;
          b.fillStyle = crowd[h % crowd.length];
          b.fillRect(at - SEAT * 0.3, y, SEAT * 0.6, SEAT * 0.62);
          b.fillStyle = ['#c98d63', '#8a5636', '#e0a880'][h % 3];
          b.fillRect(at - SEAT * 0.15, y - SEAT * 0.3, SEAT * 0.3, SEAT * 0.32);
        }
      });
    }

    function scoreboard(team, opponent, kit) {
      return picture(480, 170, (b) => {
        b.fillStyle = '#0c0f16';
        b.fillRect(0, 0, 480, 170);
        b.strokeStyle = '#4b5364';
        b.lineWidth = 10;
        b.strokeRect(5, 5, 470, 160);
        b.textAlign = 'center';
        b.textBaseline = 'middle';
        [[team, team], [opponent, kit]].forEach(([who, colors], i) => {
          const y = 20 + i * 68;
          b.fillStyle = colors.jersey;
          b.fillRect(20, y, 440, 62);
          b.fillStyle = colors.number;
          b.font = '900 46px system-ui, Roboto, sans-serif';
          b.fillText(who.name.toUpperCase(), 240, y + 33, 420);
        });
      });
    }

    // The far end of the stadium, full of people.
    function makeEndStand(theme) {
      return picture(512, 128, (b) => {
        b.fillStyle = theme.stand;
        b.fillRect(0, 0, 512, 128);
        for (let y = 6; y < 124; y += 8) {
          for (let x = (y % 16) / 4; x < 512; x += 8) {
            const h = SS.hashSeed('end', x, y);
            if (h % 7 === 0) continue;
            b.fillStyle = crowd[h % crowd.length];
            b.fillRect(x, y, 6, 6);
            b.fillStyle = ['#c98d63', '#8a5636', '#e0a880'][h % 3];
            b.fillRect(x + 1.5, y - 3, 3, 3);
          }
        }
        const dim = b.createLinearGradient(0, 0, 0, 128);
        dim.addColorStop(0, 'rgba(8,12,24,.55)');
        dim.addColorStop(1, 'rgba(8,12,24,.15)');
        b.fillStyle = dim;
        b.fillRect(0, 0, 512, 128);
      });
    }

    function farEnd(theme) {
      endStand ||= makeEndStand(theme);
      const p = at(0, 95);
      const u = unit * p.s;
      c.drawImage(endStand, p.x - u * 16, p.y - u * 7, u * 32, u * 7.2);
      const w = u * 15;
      const h = (w * board.height) / board.width;
      c.fillStyle = '#2b303b';
      for (const side of [-1, 1]) c.fillRect(p.x + side * w * 0.32 - u * 0.3, p.y - u * 9, u * 0.6, u * 3);
      c.drawImage(board, p.x - w / 2, p.y - u * 8.4 - h, w, h);
    }

    // Haze in the distance and darker corners, which give the field depth.
    function makeAir(theme) {
      const far = at(0, 95).y;
      mist = picture(4, 128, (b) => {
        const g = b.createLinearGradient(0, 0, 0, 128);
        g.addColorStop(0, `${theme.haze}00`);
        g.addColorStop(0.3, `${theme.haze}99`);
        g.addColorStop(1, `${theme.haze}00`);
        b.fillStyle = g;
        b.fillRect(0, 0, 4, 128);
      });
      mist.top = far - H * 0.06;
      mist.tall = H * 0.3;
      edges = picture(64, 128, (b) => {
        const g = b.createRadialGradient(32, 76, 26, 32, 70, 84);
        g.addColorStop(0, 'rgba(0,0,10,0)');
        g.addColorStop(1, `rgba(0,0,10,${theme.edge})`);
        b.fillStyle = g;
        b.fillRect(0, 0, 64, 128);
      });
      lit = theme;
    }

    // Players waiting their turn along both sidelines.
    function sidelines() {
      const gap = 5.5;
      const first = Math.floor(scroll / gap);
      for (let i = 9; i >= -1; i--) {
        const id = first + i;
        const z = id * gap - scroll;
        for (const side of [-1, 1]) {
          const h = seats[(((id * 2 + (side > 0 ? 1 : 0)) % 4096) + 4096) % 4096];
          if (h % 4 === 0) continue;
          const looks = side < 0 ? mine : theirs['player-front'].looks;
          sprite(looks[h % looks.length], side * (6.35 + (h % 3) * 0.16), z + (h % 7) * 0.3, 0.95, (h >> 4) & 7);
        }
      }
    }

    // Blades of grass, yard by yard, so the field does not look painted on.
    function blades(theme) {
      c.strokeStyle = theme.blade;
      c.lineWidth = 1;
      c.beginPath();
      const first = Math.floor(scroll / 0.5);
      for (let i = 0; i < 56; i++) {
        const id = (((first + i) % 4096) + 4096) % 4096;
        const z = (first + i) * 0.5 - scroll - 5;
        for (let k = 0; k < 2; k++) {
          const h = seats[(id * 2 + k) % 4096];
          const p = at(((h % 1000) / 1000 - 0.5) * 10, z);
          const u = unit * p.s * 0.2;
          c.moveTo(p.x, p.y); c.lineTo(p.x + u * 0.4, p.y - u);
          c.moveTo(p.x + u, p.y); c.lineTo(p.x + u * 0.7, p.y - u * 0.9);
        }
      }
      c.stroke();
    }

    function beams(theme) {
      if (!theme.dark) return;
      c.globalCompositeOperation = 'lighter';
      for (const side of [-1, 1]) {
        const p = at(side * 15, 30);
        const u = unit * p.s;
        const y = p.y - u * 15;
        const g = c.createLinearGradient(p.x, y, W / 2 - side * W * 0.1, H * 0.7);
        g.addColorStop(0, 'rgba(255,248,215,.13)');
        g.addColorStop(1, 'rgba(255,248,215,0)');
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(p.x - u, y); c.lineTo(p.x + u, y);
        c.lineTo(W / 2 + side * W * 0.34, H * 0.72); c.lineTo(W / 2 - side * W * 0.5, H * 0.72);
        c.fill();
      }
      c.globalCompositeOperation = 'source-over';
    }

    // Camera flashes up in the stands.
    function flashes() {
      const beat = Math.floor(clock * 7);
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 2; i++) {
        const h = SS.hashSeed('flash', beat, i);
        const side = h % 2 ? 1 : -1;
        const row = (h >>> 3) % 7;
        const p = at(side * (8.3 + row * 0.85), 14 + ((h >>> 6) % 34));
        const r = unit * p.s * 0.6;
        c.drawImage(white, p.x - r, p.y - unit * p.s * (1.7 + row) - r, r * 2, r * 2);
      }
      c.globalCompositeOperation = 'source-over';
    }

    // A phone that cannot keep up gets a slightly softer picture instead of a
    // jerky one.
    function keepUp(dt) {
      if (dt <= 0) return;
      pace += (dt - pace) * 0.02;
      if (pace < 1 / 42 || sharpest <= 1) return;
      sharpest = Math.max(1, Math.min(sharpest, ratio) - 0.25);
      pace = 1 / 60;
      resize();
    }

    function resize() {
      lit = null;
      ratio = Math.min(sharpest, globalThis.devicePixelRatio || 1);
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      canvas.width = Math.round(W * ratio);
      canvas.height = Math.round(H * ratio);
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      unit = Math.min(W, H * 0.62) * 0.092;
      horizon = H * 0.1;
      base = H * 0.83;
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

    function stands(theme) {
      const near = -4;
      const far = 95;
      for (const side of [-1, 1]) {
        const a = at(side * 7.4, near); const b = at(side * 7.4, far);
        const a2 = at(side * 15, near); const b2 = at(side * 15, far);
        const top = (p) => p.y - unit * p.s * 9;
        c.fillStyle = theme.stand;
        c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineTo(b2.x, top(b2)); c.lineTo(a2.x, top(a2)); c.lineTo(a2.x, a2.y); c.fill();
        // The crowd: each seat keeps its colour as it scrolls past.
        const first = Math.floor(scroll / 1.5);
        for (let i = 42; i >= 0; i--) {
          const id = first + i;
          const z = id * 1.5 - scroll;
          if (z < near) continue;
          if (z > 40 && id % 2) continue;
          const p = at(side * 8.1, z);
          const u = unit * p.s;
          const fan = fans[side < 0 ? 0 : 1][seats[((id % 4096) + 4096) % 4096] % FANS];
          const w = u * (fan.width / SEAT);
          const x = p.x - u * 0.5;
          const left = side < 0 ? p.x + u * 0.5 - w : x;
          if (left > W || left + w < 0) continue;
          // They cheer in a wave that runs along the stands.
          const cheer = Math.max(0, Math.sin(clock * 4 + id * 0.5)) * 0.2;
          c.drawImage(fan, left, p.y - u * (fan.height / SEAT + 0.5 + cheer), w, u * (fan.height / SEAT));
        }
        // The padded wall in front of the seats wears your colours.
        const w = (p) => p.y - unit * p.s * 0.6;
        c.fillStyle = myKit.jersey;
        c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineTo(b.x, w(b)); c.lineTo(a.x, w(a)); c.fill();
        c.strokeStyle = accents[0];
        c.lineWidth = 2;
        c.beginPath(); c.moveTo(a.x, w(a)); c.lineTo(b.x, w(b)); c.stroke();
        if (theme.fall === 'snow') strip(side * 6.5, side * 7.5, near, far, '#f7fbff');
      }
    }

    function goalPosts(z) {
      const p = at(0, z);
      const u = unit * p.s;
      c.strokeStyle = '#ffd83a';
      c.lineWidth = Math.max(1.5, u * 0.22);
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(p.x, p.y); c.lineTo(p.x, p.y - u * 3.2);
      c.moveTo(p.x - u * 3, p.y - u * 9); c.lineTo(p.x - u * 3, p.y - u * 3.2); c.lineTo(p.x + u * 3, p.y - u * 3.2); c.lineTo(p.x + u * 3, p.y - u * 9);
      c.stroke();
    }

    function floodlights(theme) {
      for (const side of [-1, 1]) {
        for (const z of [70, 30]) {
          const p = at(side * 15, z);
          const u = unit * p.s;
          const y = p.y - u * 15;
          c.fillStyle = '#39404e';
          c.fillRect(p.x - u * 0.2, y, u * 0.4, u * 15);
          c.fillStyle = theme.dark ? '#fffbe2' : '#c8ced8';
          c.fillRect(p.x - u * 1.5, y - u, u * 3, u * 1.5);
          if (theme.dark) {
            const g = c.createRadialGradient(p.x, y, 0, p.x, y, u * 9);
            g.addColorStop(0, 'rgba(255,250,215,.55)');
            g.addColorStop(1, 'rgba(255,250,215,0)');
            c.fillStyle = g;
            c.fillRect(p.x - u * 9, y - u * 9, u * 18, u * 18);
          }
        }
      }
    }

    function field(theme) {
      const sky = c.createLinearGradient(0, 0, 0, at(0, 95).y);
      sky.addColorStop(0, theme.sky[0]);
      sky.addColorStop(1, theme.sky[1]);
      c.fillStyle = sky;
      c.fillRect(0, 0, W, at(0, 95).y + 1);
      farEnd(theme);
      floodlights(theme);
      const far = at(0, 95).y;
      c.fillStyle = theme.grass[0];
      c.fillRect(0, far, W, H - far);
      const five = 6; // field units between two yard lines
      const first = Math.floor(scroll / five);
      for (let i = 16; i >= -2; i--) {
        const id = first + i;
        const z = id * five - scroll;
        if (z + five < -6) continue;
        const z1 = Math.max(-6, z);
        if (id % 2) strip(-7.4, 7.4, z1, z + five, theme.grass[1]);
        if (z < -6) continue;
        strip(-5, 5, z, z + 0.22, theme.line);
        for (let k = 1; k < 5; k++) {
          const hash = z + (five * k) / 5;
          if (hash < 45) for (const x of [-4.85, -1.3, 1.3, 4.5]) strip(x, x + 0.35, hash, hash + 0.14, theme.line);
        }
        if (id % 2 === 0 && z < 60) {
          const ten = ((id / 2) % 10 + 10) % 10;
          const yard = ten <= 5 ? ten * 10 : (10 - ten) * 10;
          if (yard) {
            for (const x of [-3.2, 3.2]) {
              const p = at(x, z + 0.5);
              c.save();
              c.translate(p.x, p.y);
              c.transform(1, 0, ((W / 2 - p.x) / (p.y - horizon)) * -1, 0.5, 0, 0);
              c.font = `900 ${unit * p.s * 1.9}px Georgia, serif`;
              c.textAlign = 'center';
              c.textBaseline = 'alphabetic';
              c.fillStyle = theme.line;
              c.fillText(String(yard).split('').join(' '), 0, 0);
              c.restore();
            }
          }
        }
      }
      blades(theme);
      // Your own picture is painted on the 50 yard line.
      for (let i = 16; myPicture && i >= -2; i--) {
        const id = first + i;
        const z = id * five - scroll;
        if (((id % 20) + 20) % 20 !== 10 || z < -5 || z > 60) continue;
        const p = at(0, z);
        const top = at(0, z + 2.2).y;
        const low = at(0, Math.max(-6, z - 2.2)).y;
        const w = (unit * p.s * 4.4 * myPicture.width) / myPicture.height;
        c.globalAlpha = 0.8;
        c.drawImage(myPicture, p.x - w / 2, top, w, low - top);
        c.globalAlpha = 1;
      }
      strip(-5.7, -5, -6, 95, '#f5f5f5');
      strip(5, 5.7, -6, 95, '#f5f5f5');
      stands(theme);
      goalPosts(88);
      if (lit !== theme) { makeAir(theme); endStand = null; }
      c.drawImage(mist, 0, mist.top, W, mist.tall);
      c.drawImage(edges, 0, 0, W, H);
      beams(theme);
      flashes();
      sidelines();
    }

    function weather(theme) {
      if (!theme.fall) return;
      const snow = theme.fall === 'snow';
      c.strokeStyle = 'rgba(215,230,245,.45)';
      c.fillStyle = 'rgba(255,255,255,.9)';
      c.lineWidth = 1;
      c.beginPath();
      for (let i = 0; i < 110; i++) {
        const h = SS.hashSeed('w', i);
        const speed = snow ? 60 + (h % 50) : 700 + (h % 300);
        const x = ((h % 997) / 997) * W + (snow ? Math.sin(clock + i) * 12 : 0);
        const y = (((h >>> 10) % 991) / 991 * H + clock * speed) % H;
        const near = i % 6 === 0;
        if (snow && near) c.drawImage(flake, x - 7, y - 7, 14, 14);
        else if (snow) c.fillRect(x, y, 2 + (h % 2), 2 + (h % 2));
        else { c.moveTo(x, y); c.lineTo(x - 2, y + (near ? 26 : 14)); }
      }
      if (!snow) {
        for (let i = 0; i < 26; i++) { // drops landing on the field
          const h = SS.hashSeed('drop', i, Math.floor(clock * 5 + i * 0.37));
          const k = (clock * 5 + i * 0.37) % 1;
          const p = at(((h % 997) / 997 - 0.5) * 11, ((h >>> 10) % 30) - 3);
          const r = unit * p.s * 0.45 * k;
          c.moveTo(p.x + r, p.y);
          c.ellipse(p.x, p.y, r, r * 0.35, 0, 0, 6.28);
        }
      }
      c.stroke();
    }

    function sprite(img, x, z, size, frame, extra) {
      const p = at(x, z);
      const h = unit * p.s * size * 2.3;
      const fw = img.width / 8;
      const w = (h * fw) / img.height;
      c.drawImage(shadow, p.x - w * 0.3, p.y - h * 0.075, w * 1.05, h * 0.15);
      c.drawImage(img, (frame & 7) * fw, 0, fw, img.height, p.x - w / 2, p.y - h * FEET, w, h);
      if (extra) c.drawImage(extra, (frame & 7) * fw, 0, fw, img.height, p.x - w / 2, p.y - h * FEET, w, h);
      return { x: p.x, y: p.y - h * FEET, w, h };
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
        const tint = special ? '240,160,20' : good ? '30,120,240' : '225,40,50';
        c.fillStyle = `rgba(${tint},.55)`;
        c.fillRect(a.x, a.y - h, b.x - a.x, h);
        c.strokeStyle = `rgb(${tint})`;
        c.lineWidth = Math.max(1.5, unit * a.s * 0.16);
        c.strokeRect(a.x, a.y - h, b.x - a.x, h);
        label(SS.gateLabel(s), (a.x + b.x) / 2, a.y - h * 0.52, unit * a.s * (special ? 0.78 : 1.6), '#fff');
      });
    }

    // Plus cards turn from blue to purple to gold as you hit them.
    function drawCard(card) {
      if (card.z > 90) return;
      const inner = at(card.side * 0.45, card.z);
      const outer = at(card.side * 4.8, card.z);
      const x = Math.min(inner.x, outer.x);
      const w = Math.abs(outer.x - inner.x);
      const u = unit * inner.s;
      const h = u * 2.1;
      const raised = card.value - card.first;
      const tint = card.value >= card.limit ? '240,170,20' : raised > 0 ? '160,60,235' : '30,125,245';
      c.globalAlpha = Math.min(1, (clock - card.seen) * 3);
      c.fillStyle = `rgba(${tint},.72)`;
      c.fillRect(x, inner.y - h, w, h);
      c.fillStyle = 'rgba(255,255,255,.28)';
      c.fillRect(x, inner.y - h, w, h * 0.12);
      c.strokeStyle = `rgb(${tint})`;
      c.lineWidth = Math.max(1, u * 0.12);
      c.strokeRect(x, inner.y - h, w, h);
      if (card.z < 70) label(SS.gateLabel(card), x + w / 2, inner.y - h * 0.5, u * 1.5, '#fff');
      c.globalAlpha = 1;
    }

    // Orange pylons mark the middle of a split field. You can run between them.
    function drawPylon(z) {
      const p = at(0, z);
      const u = unit * p.s;
      c.fillStyle = '#ff7a1a';
      c.fillRect(p.x - u * 0.16, p.y - u * 0.95, u * 0.32, u * 0.95);
      c.fillStyle = '#ffb36b';
      c.fillRect(p.x - u * 0.16, p.y - u * 0.95, u * 0.12, u * 0.95);
      c.fillStyle = '#fff';
      c.fillRect(p.x - u * 0.16, p.y - u * 0.7, u * 0.32, u * 0.16);
    }

    function drawCrate(k, ball) {
      const p = at(k.x, k.z);
      const s = unit * p.s * 2.1;
      const next = Math.min(SS.BALLS.length - 1, ball + 1);
      const wood = c.createLinearGradient(p.x - s / 2, p.y - s, p.x + s / 2, p.y);
      wood.addColorStop(0, '#d49a57');
      wood.addColorStop(1, '#8a5526');
      c.fillStyle = 'rgba(0,0,0,.3)';
      c.beginPath(); c.ellipse(p.x, p.y, s * 0.62, s * 0.12, 0, 0, 7); c.fill();
      c.fillStyle = k.hit > 0 ? '#ffe9b8' : wood;
      c.fillRect(p.x - s / 2, p.y - s, s, s);
      c.strokeStyle = '#5d3917';
      c.lineWidth = Math.max(1, s * 0.05);
      c.beginPath();
      for (const row of [0.33, 0.66]) { c.moveTo(p.x - s / 2, p.y - s * row); c.lineTo(p.x + s / 2, p.y - s * row); }
      c.rect(p.x - s / 2, p.y - s, s, s);
      c.stroke();
      const bh = s * 0.95;
      c.drawImage(balls[next], Math.floor(clock * 6) % 4 * 48, 0, 48, 64, p.x - bh * 0.375, p.y - s * 1.9, bh * 0.75, bh);
      label(String(Math.ceil(k.hp)), p.x, p.y - s * 0.5, s * 0.46, '#fff');
    }

    function drawEnemy(e, time) {
      const kit = theirs[SHEET[e.kind]];
      const frame = Math.floor(time * e.speed * (e.kind === 'boss' ? 2.2 : 1.9) + e.id * 3);
      const r = sprite(e.hit > 0 ? kit.flash : kit.looks[e.id % 3], e.x, e.z, e.size * 1.32, frame);
      if (e.size > 1.2) {
        const w = r.w * 0.6;
        const h = Math.max(3, r.h * 0.03);
        c.fillStyle = '#0009'; c.fillRect(r.x - w / 2, r.y, w, h);
        c.fillStyle = '#ff4747'; c.fillRect(r.x - w / 2, r.y, w * Math.max(0, e.hp / e.maxHp), h);
        if (e.kind === 'boss') label(Math.ceil(e.hp).toLocaleString('en-US'), r.x, r.y - r.h * 0.07, Math.max(13, r.h * 0.15), '#fff', '#b3121f');
      }
    }

    function drawSquad(g) {
      const shown = Math.min(90, g.squad);
      const radius = SS.squadRadius(g.squad);
      held[g.ball] = held[g.ball] || SS.heldBall(images, SS.BALLS[g.ball].color);
      const spots = [];
      for (let i = 0; i < shown; i++) {
        const d = shown === 1 ? 0 : radius * 1.2 * Math.sqrt(i / (shown - 1));
        const a = i * 2.39996;
        spots.push({ x: g.x + Math.cos(a) * d * 0.9, z: Math.sin(a) * d * 1.35, i });
      }
      spots.sort((a, b) => b.z - a.z);
      if (golden > 0) {
        const p = at(g.x, 0);
        const r = unit * (radius + 3.2);
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = Math.min(1, golden * 3);
        c.drawImage(gold, p.x - r, p.y - unit - r * 0.8, r * 2, r * 1.6);
        c.globalAlpha = 1;
        c.globalCompositeOperation = 'source-over';
      }
      const shine = golden > 0.12;
      for (const s of spots) sprite((shine && (s.i * 7) % 3 === 0 ? mineGold : mine)[s.i % 4], s.x, s.z, 1.08, Math.floor(clock * 14 + s.i * 3), held[g.ball]);
      if (g.squad > 0) {
        const p = at(g.x, 0);
        label(String(g.squad), p.x, p.y - unit * (radius * 1.1 + 2.9), unit * 1.05, '#fff');
      }
    }

    function drawThrows(g) {
      for (const b of g.throws) {
        const p = at(b.x, b.z);
        const h = unit * p.s * (b.ball === 6 ? 1.05 : 0.8);
        const lift = unit * p.s * (1.1 + 0.9 * Math.sin((Math.min(b.z, 40) / 40) * Math.PI));
        const spin = Math.floor(clock * 24 + b.x * 5) & 3;
        const q = at(b.x - b.vx * 0.05, Math.max(0, b.z - 3 - b.ball * 0.7));
        const length = Math.max(h, q.y - p.y);
        const wide = h * (0.5 + b.ball * 0.05);
        c.setTransform(ratio, 0, (-(q.x - p.x) / length) * -ratio, ratio, (p.x + jolt.x) * ratio, (p.y - lift + jolt.y) * ratio);
        c.drawImage(streaks[b.ball], -wide / 2, 0, wide, length);
        c.setTransform(ratio, 0, 0, ratio, jolt.x * ratio, jolt.y * ratio);
        c.globalCompositeOperation = 'lighter';
        if (b.ball >= 3) c.drawImage(glows[b.ball], p.x - h * 0.7, p.y - lift - h * 0.7, h * 1.4, h * 1.4);
        c.globalCompositeOperation = 'source-over';
        c.drawImage(balls[b.ball], spin * 48, 0, 48, 64, p.x - h * 0.375, p.y - lift - h / 2, h * 0.75, h);
      }
    }

    function burst(x, y, colors, count, speed, size) {
      if (parts.length > 260) return;
      for (let i = 0; i < count; i++) {
        const a = Math.random() * 6.3;
        const v = speed * (0.3 + Math.random() * 0.7);
        parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.4, life: 0.45, color: colors[i % colors.length], size });
      }
    }

    function spark(x, y, image, count, speed, size) {
      for (let i = 0; i < count && sparks.length < MOST_SPARKS; i++) {
        const a = Math.random() * 6.3;
        const v = speed * (0.35 + Math.random() * 0.65);
        sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.3, life: 0.28 + Math.random() * 0.14, image, size });
      }
    }

    // Hits come many at a time, so each target shows one running total.
    function addUp(fx) {
      const sum = totals.get(fx.target) || { damage: 0, since: clock, size: fx.size };
      Object.assign(sum, { damage: sum.damage + fx.damage, x: fx.x, z: fx.z });
      totals.set(fx.target, sum);
    }

    function showTotals() {
      let shown = texts.filter((t) => t.hit).length;
      for (const [target, sum] of totals) {
        const big = sum.size > 1.1;
        if (big && target.hp > 0 && clock - sum.since < 0.22) continue;
        totals.delete(target);
        if (shown >= MOST_NUMBERS || sum.damage < 1 || (!big && Math.random() > 0.35)) continue;
        shown++;
        const p = at(sum.x, Math.max(0, sum.z));
        const u = unit * p.s;
        texts.push({
          x: p.x + (Math.random() - 0.5) * u * sum.size * 1.6,
          y: p.y - u * sum.size * 2,
          text: Math.round(sum.damage).toLocaleString('en-US'),
          color: big ? '#ffd23e' : '#ffffff',
          size: Math.max(0.5, big ? 0.85 : p.s * 0.85),
          life: 0.55,
          hit: true,
        });
      }
    }

    // A tackled defender spins through the air and off the field.
    function drawBodies(dt) {
      for (const b of bodies) {
        b.time += dt;
        b.x += b.vx * dt;
        b.z += b.vz * dt;
        b.up += b.vup * dt;
        b.vup -= 34 * dt;
        const p = at(b.x, Math.max(-3, b.z));
        const h = unit * p.s * b.size * 2.5;
        const w = (h * b.image.width) / 8 / b.image.height;
        c.globalAlpha = Math.max(0, Math.min(1, (b.life - b.time) * 4));
        c.save();
        c.translate(p.x, p.y - unit * p.s * (b.up + b.size));
        c.rotate(b.turn * b.time);
        c.drawImage(b.image, 0, 0, b.image.width / 8, b.image.height, -w / 2, -h / 2, w, h);
        c.restore();
      }
      c.globalAlpha = 1;
      bodies = bodies.filter((b) => b.time < b.life && b.up > -0.5);
    }

    function drawLights(dt) {
      c.globalCompositeOperation = 'lighter';
      for (const s of sparks) {
        s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += unit * 16 * dt;
        const r = s.size * Math.max(0, Math.min(1, s.life * 5));
        c.drawImage(s.image, s.x - r, s.y - r, r * 2, r * 2);
      }
      for (const r of rings) {
        r.time += dt;
        if (r.time < 0) continue; // it starts a little later
        const k = r.time / r.life;
        c.globalAlpha = Math.max(0, 1 - k);
        c.strokeStyle = r.color;
        c.lineWidth = Math.max(1, r.size * 0.16 * (1 - k));
        c.beginPath();
        c.ellipse(r.x, r.y, r.size * (0.3 + k), r.size * (0.3 + k) * 0.42, 0, 0, 7);
        c.stroke();
      }
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
      sparks = sparks.filter((s) => s.life > 0);
      rings = rings.filter((r) => r.time < r.life);
    }

    function on(fx, g) {
      const p = at(fx.x ?? g.x, Math.max(0, fx.z ?? 0));
      const u = unit * p.s;
      if (fx.type === 'hit') {
        addUp(fx);
        if (Math.random() < 0.5) spark(p.x, p.y - u * fx.size * 1.2, glows[g.ball], 1, u * 8, u * 0.45);
      }
      if (fx.type === 'tap' && Math.random() < 0.6) spark(p.x, p.y - u * 1.1, white, 1, u * 7, u * 0.4);
      if (fx.type === 'kill') {
        const boss = fx.kind === 'boss';
        if (bodies.length < MOST_BODIES) {
          const aside = (fx.x - g.x) * 0.4 + (Math.random() - 0.5) * 7;
          bodies.push({
            image: theirs[SHEET[fx.kind]].looks[fx.id % 3], x: fx.x, z: fx.z, up: 0, size: fx.size,
            vx: aside, vz: boss ? 4 : 5 + Math.random() * 7, vup: boss ? 13 : 7 + Math.random() * 6,
            turn: (aside < 0 ? -1 : 1) * (boss ? 3 : 6 + Math.random() * 7), time: 0, life: boss ? 1.1 : 0.7,
          });
        }
        spark(p.x, p.y - u * fx.size, glows[g.ball], boss ? 60 : 2, u * 8 * fx.size, u * 0.55);
        if (boss) {
          shake = 0.4;
          for (const delay of [0, 0.12, 0.24]) rings.push({ x: p.x, y: p.y, size: unit * 9, time: -delay, life: 0.7, color: '#ffd23e' });
        }
      }
      if (fx.type === 'boom') {
        spark(p.x, p.y - u, gold, 4, u * 10, u * 0.8);
        if (rings.length < 10) rings.push({ x: p.x, y: p.y, size: u * 2, time: 0, life: 0.3, color: '#ffd23e' });
      }
      if (fx.change > 0) {
        golden = 0.32;
        if (fx.type === 'gate') rings.push({ x: p.x, y: p.y, size: unit * 6, time: 0, life: 0.5, color: '#ffd23e' });
      }
      if (fx.type === 'ball') golden = 0.5;
      if (fx.type === 'kill') burst(p.x, p.y - u * fx.size, [theirKit.jersey, theirKit.helmet, '#79a85a'], fx.kind === 'boss' ? 50 : 3, u * 7 * fx.size, u * 0.2);
      if (fx.type === 'ball') burst(p.x, p.y - u, [SS.BALLS[fx.ball].color, '#fff', '#b9803f'], 24, u * 10, u * 0.25);
      if (fx.type === 'won') burst(W / 2, H * 0.35, [myKit.jersey, accents[0], '#ffcf2e'], 120, H * 0.5, unit * 0.3);
      if (fx.type === 'hurt') {
        shake = 0.25;
        texts.push({ x: p.x, y: p.y - unit * 2, text: `\u2212${fx.lost}`, color: '#ff6b6b', life: 0.9 });
      }
      if (fx.type === 'card' && fx.change) {
        burst(p.x, p.y - u, ['#ffe27a', '#8fd0ff', '#fff'], 5, u * 6, u * 0.16);
        texts.push({ x: p.x + (Math.random() - 0.5) * unit * 4, y: p.y - unit * (1.5 + Math.random() * 2), text: `+${fx.change}`, color: '#ffe14a', life: 0.7 });
      }
      if (fx.type === 'gate' && fx.change) {
        texts.push({ x: p.x, y: p.y - unit * 4.9, text: fx.change > 0 ? `+${fx.change}` : `\u2212${-fx.change}`, color: fx.good ? '#8fd0ff' : '#ff6b6b', life: 1 });
      }
    }

    function draw(g, dt) {
      keepUp(dt);
      if (canvas.clientWidth !== W || canvas.clientHeight !== H) resize();
      const theme = THEMES[g.level.theme];
      scroll += SS.CONFIG.scrollSpeed * dt;
      clock += dt;
      shake = Math.max(0, shake - dt);
      golden = Math.max(0, golden - dt);
      showTotals();
      c.save();
      jolt.x = shake > 0 ? (Math.random() - 0.5) * shake * 30 : 0;
      jolt.y = shake > 0 ? (Math.random() - 0.5) * shake * 30 : 0;
      c.translate(jolt.x, jolt.y);
      field(theme);
      for (const card of g.cards) { card.seen ??= clock; card.first ??= card.value; }
      const things = [
        ...g.cards.map((o) => ({ z: o.z, draw: () => drawCard(o) })),
        ...g.cards.map((o) => ({ z: o.z + 1.3, draw: () => drawPylon(o.z + 1.3) })),
        ...g.gates.map((o) => ({ z: o.z, draw: () => drawGate(o) })),
        ...g.crates.map((o) => ({ z: o.z, draw: () => drawCrate(o, g.ball) })),
        ...g.enemies.map((o) => ({ z: o.z, draw: () => drawEnemy(o, g.time) })),
      ].sort((a, b) => b.z - a.z);
      for (const t of things) t.draw();
      drawBodies(dt);
      drawThrows(g);
      drawSquad(g);
      drawLights(dt);
      weather(theme);
      for (const p of parts) {
        p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += unit * 22 * dt;
        c.globalAlpha = Math.max(0, p.life / 0.45);
        c.fillStyle = p.color;
        c.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      for (const t of texts) {
        t.life -= dt; t.y -= unit * 1.6 * dt;
        c.globalAlpha = Math.max(0, Math.min(1, t.life * 2));
        label(t.text, t.x, t.y, unit * 0.95 * (t.size || 1), t.color);
      }
      c.globalAlpha = 1;
      parts = parts.filter((p) => p.life > 0);
      texts = texts.filter((t) => t.life > 0);
      c.restore();
    }

    resize();
    return { draw, on, setTeams, recover: resize, unit: () => unit };
  };
})();
