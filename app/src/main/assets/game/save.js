// Saved progress. Anything damaged or missing falls back to a safe value.
(function () {
  const SS = (globalThis.SS = globalThis.SS || {});
  const KEY = 'gridiron-rush-save';
  const whole = (v, lo, hi, fallback) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.floor(v))) : fallback);

  // Every team has its own level, coins and upgrades, and starts from nothing.
  function cleanTeam(raw) {
    const t = raw && typeof raw === 'object' ? raw : {};
    const up = t.upgrades && typeof t.upgrades === 'object' ? t.upgrades : {};
    const upgrades = {};
    for (const id of Object.keys(SS.UPGRADES)) upgrades[id] = whole(up[id], 0, SS.UPGRADES[id].max, 0);
    return {
      level: whole(t.level, 1, Number.MAX_SAFE_INTEGER, 1),
      losses: whole(t.losses, 0, Number.MAX_SAFE_INTEGER, 0), // on this level
      coins: whole(t.coins, 0, Number.MAX_SAFE_INTEGER, 0),
      upgrades,
    };
  }

  // In older saves all teams shared their coins and upgrades, and before that also
  // the level. What was shared now belongs to the team that is chosen.
  function splitByTeam(s, chosen) {
    const levels = s.levels && typeof s.levels === 'object' ? s.levels : { [chosen]: s.level };
    const teams = {};
    for (const [id, level] of Object.entries(levels)) teams[id] = { level };
    teams[chosen] = { level: levels[chosen], coins: s.coins, upgrades: s.upgrades };
    return teams;
  }

  SS.cleanSave = function (raw, newSeed = 1) {
    const s = raw && typeof raw === 'object' ? raw : {};
    const team = SS.teamById(s.team) ? s.team : SS.DEFAULT_TEAM;
    const saved = s.teams && typeof s.teams === 'object' ? s.teams : splitByTeam(s, team);
    return {
      team,
      seed: whole(s.seed, 0, 4294967295, newSeed),
      muted: s.muted === true,
      teams: Object.fromEntries(SS.TEAMS.map(({ id }) => [id, cleanTeam(saved[id])])),
    };
  };

  SS.loadSave = function (storage, newSeed) {
    let raw = null;
    try { raw = JSON.parse(storage.getItem(KEY)); } catch (e) { /* start fresh */ }
    return SS.cleanSave(raw, newSeed);
  };

  SS.writeSave = function (storage, save) {
    try {
      storage.setItem(KEY, JSON.stringify(save));
      return true;
    } catch (e) {
      return false;
    }
  };

  // Winning moves your team on. Losing keeps it on the same level, with some coins.
  SS.finishLevel = function (save, game) {
    const mine = save.teams[save.team];
    const coins = SS.reward(game);
    mine.coins += coins;
    if (game.status === 'won') {
      mine.level++;
      mine.losses = 0;
    } else {
      mine.losses++;
    }
    return coins;
  };

  SS.buyUpgrade = function (save, id) {
    const mine = save.teams[save.team];
    const cost = SS.upgradeCost(id, mine.upgrades[id]);
    if (mine.coins < cost) return false;
    mine.coins -= cost;
    mine.upgrades[id]++;
    return true;
  };
})();
