// Dresses the grey player images (made by scripts/render-players.js) in team
// colours, skin tones and numbers. Each picture has one row per layer.
(function () {
  const SS = (globalThis.SS = globalThis.SS || {});
  const FRAMES = 8;
  const [JERSEY, HELMET, PANTS, TRIM, SKIN, GEAR, BALL, SHINE] = [0, 1, 2, 3, 4, 5, 6, 7];
  const TONES = ['#8a5636', '#e0a880', '#5f3a24', '#c98d63'];
  const NUMBERS = {
    'player-back': ['12', '7', '4', '18'],
    'player-front': ['54', '24', '88', '31'],
    'player-heavy': ['77', '92', '65', '99'],
  };
  // Where the middle of the number sits, as a share of the frame.
  const CHEST = { 'player-back': [0.5, 0.36], 'player-front': [0.5, 0.415], 'player-heavy': [0.5, 0.415] };

  const sheet = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  };

  SS.PLAYER_IMAGES = Object.keys(NUMBERS);

  SS.loadPlayers = function () {
    const load = (name) => new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve([name, img]);
      img.onerror = () => reject(new Error(`Could not load ${name}`));
      img.src = `${name}.png`;
    });
    return Promise.all(SS.PLAYER_IMAGES.map(load)).then(Object.fromEntries);
  };

  // One layer in one colour, keeping its light and shade.
  function tinted(img, layer, color) {
    const h = img.height / 8;
    const s = sheet(img.width, h);
    const c = s.getContext('2d');
    c.drawImage(img, 0, layer * h, img.width, h, 0, 0, img.width, h);
    if (color) {
      c.globalCompositeOperation = 'multiply';
      c.fillStyle = color;
      c.fillRect(0, 0, s.width, h);
      c.globalCompositeOperation = 'destination-in';
      c.drawImage(img, 0, layer * h, img.width, h, 0, 0, img.width, h);
      c.globalCompositeOperation = 'source-over';
    }
    return s;
  }

  function addNumbers(s, name, number, color) {
    const c = s.getContext('2d');
    const w = s.width / FRAMES;
    const [cx, cy] = CHEST[name];
    const shade = sheet(s.width, s.height);
    const t = shade.getContext('2d');
    t.font = `900 ${s.height * 0.145}px Roboto, system-ui, sans-serif`;
    t.textAlign = 'center';
    t.textBaseline = 'middle';
    t.fillStyle = color;
    for (let f = 0; f < FRAMES; f++) {
      const bob = -0.012 * Math.cos((f / FRAMES) * Math.PI * 4 + 0.6);
      t.fillText(number, (f + cx) * w, (cy + bob) * s.height);
    }
    // Only where the jersey shows, so arms stay in front of the number.
    t.globalCompositeOperation = 'destination-in';
    t.drawImage(s, 0, 0);
    c.globalAlpha = 0.92;
    c.drawImage(shade, 0, 0);
    c.globalAlpha = 1;
  }

  // Returns an image with all frames side by side for one player.
  SS.dressPlayer = function (images, name, kit, variant) {
    const img = images[name];
    const jersey = tinted(img, JERSEY, kit.jersey);
    addNumbers(jersey, name, NUMBERS[name][variant % 4], kit.trim);
    const s = sheet(img.width, img.height / 8);
    const c = s.getContext('2d');
    c.globalCompositeOperation = 'lighter'; // layers meet without seams
    c.drawImage(jersey, 0, 0);
    c.drawImage(tinted(img, HELMET, kit.helmet), 0, 0);
    c.drawImage(tinted(img, PANTS, kit.pants), 0, 0);
    c.drawImage(tinted(img, TRIM, kit.trim), 0, 0);
    c.drawImage(tinted(img, SKIN, TONES[variant % 4]), 0, 0);
    c.drawImage(tinted(img, GEAR), 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.drawImage(tinted(img, SHINE), 0, 0);
    return s;
  };

  SS.heldBall = (images, color) => tinted(images['player-back'], BALL, color);

  SS.whitened = function (src) {
    const s = sheet(src.width, src.height);
    const c = s.getContext('2d');
    c.drawImage(src, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = 'rgba(255,255,255,.6)';
    c.fillRect(0, 0, s.width, s.height);
    return s;
  };

  // A helmet seen from the side, for the team picker.
  SS.drawHelmet = function (canvas, kit) {
    const c = canvas.getContext('2d');
    const k = canvas.width / 100;
    c.setTransform(k, 0, 0, k, 0, 0);
    c.clearRect(0, 0, 100, 100);
    const shell = new Path2D('M14 56 C10 24 34 10 54 11 C78 12 90 30 88 48 L62 50 C58 52 58 58 61 66 L58 80 C46 86 30 84 22 78 C17 72 15 64 14 56 Z');
    c.fillStyle = '#20242c';
    c.fill(new Path2D('M56 48 L86 47 L80 74 L58 78 Z'));
    c.fillStyle = kit.helmet;
    c.fill(shell);
    c.save();
    c.clip(shell);
    c.strokeStyle = kit.trim === kit.helmet ? kit.jersey : kit.trim;
    c.lineWidth = 8;
    c.stroke(new Path2D('M10 50 C12 22 34 13 54 14 C76 15 86 28 90 44'));
    const light = c.createRadialGradient(42, 26, 2, 46, 46, 56);
    light.addColorStop(0, 'rgba(255,255,255,.6)');
    light.addColorStop(0.3, 'rgba(255,255,255,.08)');
    light.addColorStop(1, 'rgba(0,0,0,.5)');
    c.fillStyle = light;
    c.fillRect(0, 0, 100, 100);
    c.restore();
    c.strokeStyle = 'rgba(255,255,255,.35)';
    c.lineWidth = 1.2;
    c.stroke(shell);
    c.fillStyle = 'rgba(0,0,0,.55)';
    c.beginPath(); c.arc(43, 58, 4.5, 0, 7); c.fill();
    c.strokeStyle = '#c9ced6';
    c.lineWidth = 4;
    c.lineCap = 'round';
    c.stroke(new Path2D('M60 58 L93 56 M60 69 L92 68 M93 50 C96 60 95 72 88 82 L62 80'));
  };
})();
