// Saved progress. Anything damaged or missing falls back to a safe value.
(function () {
  const SS = (globalThis.SS = globalThis.SS || {});
  const KEY = 'gridiron-rush-save';
  const whole = (v, lo, hi, fallback) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.floor(v))) : fallback);

  SS.cleanSave = function (raw, newSeed = 1) {
    const s = raw && typeof raw === 'object' ? raw : {};
    const up = s.upgrades && typeof s.upgrades === 'object' ? s.upgrades : {};
    const upgrades = {};
    for (const id of Object.keys(SS.UPGRADES)) upgrades[id] = whole(up[id], 0, SS.UPGRADES[id].max, 0);
    const team = SS.teamById(s.team) ? s.team : SS.DEFAULT_TEAM;
    // Older saves had one level for everyone: it belongs to the team chosen then.
    const old = s.levels && typeof s.levels === 'object' ? s.levels : { [team]: s.level };
    const levels = {}; // only the teams that have got past level 1
    for (const { id } of SS.TEAMS) {
      const level = whole(old[id], 1, Number.MAX_SAFE_INTEGER, 1);
      if (level > 1) levels[id] = level;
    }
    return {
      levels,
      coins: whole(s.coins, 0, Number.MAX_SAFE_INTEGER, 0),
      seed: whole(s.seed, 0, 4294967295, newSeed),
      muted: s.muted === true,
      team,
      upgrades,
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

  // Every team has its own level, and starts at level 1.
  SS.levelOf = (save, team = save.team) => save.levels[team] || 1;

  // Winning moves your team on. Losing keeps it on the same level, with some coins.
  SS.finishLevel = function (save, game) {
    const coins = SS.reward(game);
    save.coins += coins;
    if (game.status === 'won') save.levels[save.team] = SS.levelOf(save) + 1;
    return coins;
  };

  SS.buyUpgrade = function (save, id) {
    const cost = SS.upgradeCost(id, save.upgrades[id]);
    if (save.coins < cost) return false;
    save.coins -= cost;
    save.upgrades[id]++;
    return true;
  };
})();
