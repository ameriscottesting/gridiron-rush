// Connects the rules, the drawing, touch input and the menus.
(function () {
  const SS = globalThis.SS;
  const $ = (id) => document.getElementById(id);
  const STEP = 1 / 60;
  const randomSeed = () => Math.floor(Math.random() * 4294967296);

  const save = SS.loadSave(localStorage, randomSeed());
  const view = SS.createRenderer($('view'));
  const audio = SS.createAudio();
  audio.setMuted(save.muted);

  let mode = 'menu'; // menu, playing, paused, result
  let game = null;
  let targetX = 0;
  let spare = 0;
  let last = 0;
  const keys = {};

  const store = () => SS.writeSave(localStorage, save);

  // Behind the menu, an idle squad stands on the next level's road.
  function idleGame() {
    const g = SS.createGame(SS.generateLevel(save.level, save.seed), save.upgrades);
    g.status = 'idle';
    return g;
  }

  function show(next) {
    mode = next;
    console.log(`Squad Surge: ${next}`);
    $('menu').hidden = next !== 'menu';
    $('paused').hidden = next !== 'paused';
    $('result').hidden = next !== 'result';
    $('hud').hidden = next === 'menu' || next === 'result';
    $('weapon').hidden = next !== 'playing';
  }

  function drawMenu() {
    document.querySelector('[data-coins]').textContent = save.coins.toLocaleString();
    $('play').textContent = `Play level ${save.level}`;
    $('sound').textContent = save.muted ? 'Sound: off' : 'Sound: on';
    $('upgrades').replaceChildren(...Object.entries(SS.UPGRADES).map(([id, u]) => {
      const level = save.upgrades[id];
      const cost = SS.upgradeCost(id, level);
      const button = document.createElement('button');
      const text = document.createElement('span');
      const name = document.createElement('b');
      const detail = document.createElement('small');
      const price = document.createElement('span');
      button.className = 'upgrade';
      button.disabled = save.coins < cost;
      name.textContent = u.name;
      detail.textContent = level < u.max ? `${u.describe(level)} \u2192 ${u.describe(level + 1)}` : u.describe(level);
      price.className = 'cost';
      price.textContent = Number.isFinite(cost) ? cost.toLocaleString() : 'MAX';
      text.append(name, detail);
      button.append(text, price);
      button.onclick = () => {
        if (!SS.buyUpgrade(save, id)) return;
        store();
        openMenu();
      };
      return button;
    }));
  }

  function openMenu() {
    game = idleGame();
    drawMenu();
    show('menu');
  }

  function banner(text) {
    const b = $('banner');
    b.textContent = text;
    b.classList.remove('show');
    void b.offsetWidth; // restart the animation
    b.classList.add('show');
  }

  function start() {
    audio.unlock();
    game = SS.createGame(SS.generateLevel(save.level, save.seed), save.upgrades);
    targetX = 0;
    spare = 0;
    $('hud-level').textContent = `Level ${save.level}`;
    show('playing');
    banner(`Level ${save.level}`);
  }

  function finish() {
    const won = game.status === 'won';
    const coins = SS.reward(game);
    save.coins += coins;
    if (won) save.level++;
    store();
    $('result-title').textContent = won ? 'Level cleared!' : 'Overrun!';
    $('result-text').textContent = won
      ? `${game.squad} soldiers made it, with ${game.kills} enemies down.`
      : `You took down ${game.kills} enemies. Spend your coins on upgrades and try again.`;
    $('result-coins').textContent = coins;
    $('again').textContent = won ? `Play level ${save.level}` : 'Try again';
    show('result');
  }

  function pause() {
    if (mode !== 'playing') return;
    show('paused');
    audio.suspend();
  }
  function resume() {
    audio.unlock();
    show('playing');
  }

  function handleFx() {
    for (const fx of game.fx) {
      view.on(fx, game);
      audio.on(fx);
      if (fx.type === 'boss') banner('BOSS!');
      if (fx.type === 'weapon') banner(`${SS.WEAPONS[fx.weapon].name}!`);
      if (fx.type === 'gate' && fx.op === 'rate') banner('Faster shooting!');
      if (fx.type === 'gate' && fx.op === 'power') banner('Stronger shots!');
    }
    game.fx.length = 0;
  }

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000 || 0);
    last = now;
    if (mode === 'playing') {
      if (keys.ArrowLeft) targetX = game.x - 1;
      if (keys.ArrowRight) targetX = game.x + 1;
      spare += dt;
      while (spare >= STEP && game.status === 'playing') {
        SS.stepGame(game, STEP, targetX);
        spare -= STEP;
      }
      handleFx();
      $('bar-fill').style.width = `${SS.progress(game) * 100}%`;
      $('weapon').textContent = SS.WEAPONS[game.weapon].name;
      if (game.status !== 'playing') finish();
    }
    view.draw(game, mode === 'paused' ? 0 : dt);
    requestAnimationFrame(frame);
  }

  // Drag anywhere: the squad moves by as much as the finger does.
  let finger = null;
  const canvas = $('view');
  canvas.addEventListener('pointerdown', (e) => {
    finger = { id: e.pointerId, x: e.clientX };
    targetX = game.x;
  });
  addEventListener('pointermove', (e) => {
    if (!finger || e.pointerId !== finger.id || mode !== 'playing') return;
    const edge = SS.CONFIG.roadHalf;
    targetX = Math.max(-edge, Math.min(edge, targetX + ((e.clientX - finger.x) / view.unit()) * 1.2));
    finger.x = e.clientX;
  });
  for (const type of ['pointerup', 'pointercancel']) {
    addEventListener(type, (e) => { if (finger && e.pointerId === finger.id) finger = null; });
  }
  addEventListener('keydown', (e) => { keys[e.key] = true; });
  addEventListener('keyup', (e) => {
    keys[e.key] = false;
    if (e.key.startsWith('Arrow') && game) targetX = game.x;
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  $('play').onclick = start;
  $('again').onclick = start;
  $('pause').onclick = pause;
  $('resume').onclick = resume;
  $('quit').onclick = openMenu;
  $('to-menu').onclick = openMenu;
  $('sound').onclick = () => {
    save.muted = !save.muted;
    audio.setMuted(save.muted);
    store();
    drawMenu();
  };
  $('shuffle').onclick = () => {
    save.seed = randomSeed();
    store();
    openMenu();
    banner('New layout!');
  };

  // The Android back button calls this. False means "leave the app".
  globalThis.squadSurgeBack = function () {
    if (mode === 'menu') return false;
    if (mode === 'playing') pause();
    else if (mode === 'paused') resume();
    else openMenu();
    return true;
  };
  globalThis.squadSurge = { get game() { return game; }, get mode() { return mode; }, aim: (x) => { targetX = x; } };

  store();
  openMenu();
  requestAnimationFrame(frame);
})();
