// Seeded random numbers: the same seed always gives the same level.
(function () {
  const SS = (globalThis.SS = globalThis.SS || {});

  SS.hashSeed = function (...parts) {
    let h = 2166136261;
    for (const ch of parts.join('|')) {
      h ^= ch.charCodeAt(0);
      h = Math.imul(h, 16777619);
    }
    h ^= h >>> 16;
    h = Math.imul(h, 2246822507);
    h ^= h >>> 13;
    return h >>> 0;
  };

  SS.createRng = function (seed) {
    let a = seed >>> 0;
    const next = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    return {
      next,
      range: (lo, hi) => lo + (hi - lo) * next(),
      int: (lo, hi) => lo + Math.floor((hi - lo + 1) * next()),
      chance: (p) => next() < p,
      pick: (list) => list[Math.floor(next() * list.length)],
    };
  };
})();
