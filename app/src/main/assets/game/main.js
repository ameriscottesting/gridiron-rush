// Connects the rules, the drawing, touch input and the menus.
(async function () {
  const SS = globalThis.SS;
  const $ = (id) => document.getElementById(id);
  const STEP = 1 / 60;
  const randomSeed = () => Math.floor(Math.random() * 4294967296);

  const save = SS.loadSave(localStorage, randomSeed());
  const view = SS.createRenderer($('view'), await SS.loadPlayers());
  const audio = SS.createAudio();
  audio.setMuted(save.muted);

  let mode = 'menu'; // teams, menu, playing, paused, result
  let game = null;
  let targetX = 0;
  let spare = 0;
  let last = 0;
  const keys = {};

  const store = () => SS.writeSave(localStorage, save);

  const myTeam = () => SS.teamById(save.team);
  const mine = () => save.teams[save.team]; // its level, coins and upgrades
  const pictures = SS.loadPictures(localStorage);
  const opened = {}; // pictures ready to draw, by team
  for (const id of Object.keys(pictures)) opened[id] = await SS.openPicture(pictures[id]).catch(() => null);
  const opponent = () => SS.opponentFor(mine().level, save.seed, myTeam().id);

  function newGame() {
    view.setTeams(myTeam(), opponent(), opened[save.team]);
    return SS.createGame(SS.generateLevel(mine().level, SS.hashSeed(save.team, save.seed), mine().losses), mine().upgrades);
  }

  // Behind the menu, your squad warms up for the next level.
  function idleGame() {
    const g = newGame();
    g.status = 'idle';
    return g;
  }

  function show(next) {
    mode = next;
    console.log(`Gridiron Rush: ${next}`);
    $('teams').hidden = next !== 'teams';
    $('menu').hidden = next !== 'menu';
    $('paused').hidden = next !== 'paused';
    $('result').hidden = next !== 'result';
    $('hud').hidden = next !== 'playing' && next !== 'paused';
    $('ball').hidden = next !== 'playing';
  }

  function drawMenu() {
    document.querySelector('[data-coins]').textContent = mine().coins.toLocaleString();
    $('play').textContent = `Play level ${mine().level}`;
    $('next').textContent = `Next opponent: ${opponent().name}`;
    $('team-name').textContent = myTeam().name;
    SS.drawHelmet($('team-helmet'), myTeam(), opened[save.team]);
    $('picture').textContent = opened[save.team] ? 'Remove helmet picture' : 'Add helmet picture';
    $('sound').textContent = save.muted ? 'Sound: off' : 'Sound: on';
    $('upgrades').replaceChildren(...Object.entries(SS.UPGRADES).map(([id, u]) => {
      const level = mine().upgrades[id];
      const cost = SS.upgradeCost(id, level);
      const button = document.createElement('button');
      const text = document.createElement('span');
      const name = document.createElement('b');
      const detail = document.createElement('small');
      const price = document.createElement('span');
      button.className = 'upgrade';
      button.disabled = mine().coins < cost;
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

  function openTeams() {
    game = idleGame();
    $('team-grid').replaceChildren(...SS.TEAMS.map((team) => {
      const button = document.createElement('button');
      const helmet = document.createElement('canvas');
      helmet.width = 120;
      helmet.height = 120;
      SS.drawHelmet(helmet, team, opened[team.id]);
      button.className = team.id === save.team ? 'team chosen' : 'team';
      const level = document.createElement('small');
      level.textContent = `Level ${save.teams[team.id].level}`;
      button.append(helmet, team.name, level);
      button.onclick = () => {
        save.team = team.id;
        store();
        openMenu();
      };
      return button;
    }));
    show('teams');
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
    game = newGame();
    audio.on({ type: 'whistle' });
    targetX = 0;
    spare = 0;
    $('hud-level').textContent = `Level ${mine().level}`;
    show('playing');
    banner(`vs ${opponent().name}`);
  }

  function finish() {
    const won = game.status === 'won';
    const level = mine().level;
    const coins = SS.finishLevel(save, game);
    store();
    $('result-title').textContent = won ? 'Touchdown!' : 'Sacked!';
    $('result-text').textContent = won
      ? `You cleared level ${level} with ${game.squad} players standing.`
      : `You took down ${game.kills} defenders. You stay on level ${level}, so spend your coins and try again.`;
    $('result-coins').textContent = coins;
    $('again').textContent = won ? `Play level ${mine().level}` : 'Try again';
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
    const all = game.fx.splice(0); // emptied first, so nothing is shown twice
    for (const fx of all) {
      view.on(fx, game);
      audio.on(fx);
      if (fx.type === 'boss') banner('Here comes the big guy!');
      if (fx.type === 'ball') banner(`${SS.BALLS[fx.ball].name} football!`);
      if (fx.type === 'gate' && fx.op === 'rate') banner('Faster throws!');
      if (fx.type === 'gate' && fx.op === 'power') banner('Stronger throws!');
    }
  }

  function frame(now) {
    requestAnimationFrame(frame); // first, so that no mistake below can stop the game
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
      $('ball').textContent = `${SS.BALLS[game.ball].name} football`;
      if (game.status !== 'playing') finish();
    }
    try {
      view.draw(game, mode === 'paused' ? 0 : dt);
    } catch (e) {
      console.error(`Gridiron Rush: could not draw: ${e.message}`);
      view.recover();
    }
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
  $('team').onclick = openTeams;
  $('picture').onclick = () => {
    if (!opened[save.team]) {
      $('picture-file').click();
      return;
    }
    delete pictures[save.team];
    delete opened[save.team];
    SS.writePictures(localStorage, pictures);
    openMenu();
  };
  $('picture-file').onchange = (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (file) usePicture(file);
  };
  async function usePicture(file) {
    const team = save.team;
    try {
      const url = await SS.preparePicture(file);
      const picture = await SS.openPicture(url);
      pictures[team] = url;
      if (!SS.writePictures(localStorage, pictures)) throw new Error('No space');
      opened[team] = picture;
      console.log('Gridiron Rush: picture');
    } catch (err) {
      if (!opened[team]) delete pictures[team];
      banner('That picture did not work');
    }
    globalThis.gridironApp?.pictureDone();
    if (mode === 'menu') openMenu();
  }
  // The Android app leaves the chosen picture in pickedPicture and calls this. It
  // keeps the picture until pictureDone, because Android can restart the screen.
  globalThis.gridironPicture = function () {
    const picked = globalThis.pickedPicture;
    globalThis.pickedPicture = null;
    if (picked) usePicture(new Blob([Uint8Array.from(atob(picked), (ch) => ch.charCodeAt(0))], { type: 'image/*' }));
  };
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
  globalThis.gridironBack = function () {
    if (mode === 'menu') return false;
    if (mode === 'playing') pause();
    else if (mode === 'paused') resume();
    else openMenu();
    return true;
  };
  globalThis.gridiron = { get game() { return game; }, get mode() { return mode; }, aim: (x) => { targetX = x; } };

  store();
  openMenu();
  globalThis.gridironPicture();
  requestAnimationFrame(frame);
})();
