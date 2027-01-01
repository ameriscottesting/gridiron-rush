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
    return {
      level: whole(s.level, 1, Number.MAX_SAFE_INTEGER, 1),
      coins: whole(s.coins, 0, Number.MAX_SAFE_INTEGER, 0),
      seed: whole(s.seed, 0, 4294967295, newSeed),
      muted: s.muted === true,
      team: SS.teamById(s.team) ? s.team : null, // null: not chosen yet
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

  // Winning moves you on. Losing keeps you on the same level, with some coins.
  SS.finishLevel = function (save, game) {
    const coins = SS.reward(game);
    save.coins += coins;
    if (game.status === 'won') save.level++;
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
