// Every tuning number lives here. Distances are in road units: the road is
// 10 wide (x from -5 to 5) and z is how far ahead of the squad something is.
(function () {
  const SS = (globalThis.SS = globalThis.SS || {});

  SS.CONFIG = {
    roadHalf: 5,
    spawnZ: 55,
    cardGap: 3.6, // between two plus cards in a row
    crowdSpeed: 5.5,
    scrollSpeed: 9,
    throwSpeed: 60,
    throwRange: 30,
    maxStreams: 10,
    maxSquad: 999,
    moveSpeed: 20,
    startSquad: 1,
  };

  // Footballs are ordered: each crate you break gives you the next one.
  SS.BALLS = [
    { id: 'leather', name: 'Old leather', rate: 3, damage: 1, count: 1, pierce: 0, splash: 0, color: '#8a5a34', laces: '#e8d5b5', glow: '#c98a4e' },
    { id: 'pro', name: 'Pro', rate: 4.5, damage: 1, count: 1, pierce: 0, splash: 0, color: '#b5502a', laces: '#ffffff', glow: '#ff8a4a' },
    { id: 'green', name: 'Green', rate: 5, damage: 1.2, count: 1, pierce: 0, splash: 0, color: '#35d04f', laces: '#ffffff', glow: '#4dff6e' },
    { id: 'blue', name: 'Blue', rate: 2.6, damage: 1, count: 3, pierce: 0, splash: 0, color: '#2f8bff', laces: '#ffffff', glow: '#4aa3ff' },
    { id: 'purple', name: 'Purple', rate: 10, damage: 0.95, count: 1, pierce: 0, splash: 0, color: '#b455ff', laces: '#ffffff', glow: '#c874ff' },
    { id: 'red', name: 'Red', rate: 6.5, damage: 1.5, count: 1, pierce: 2, splash: 0, color: '#ff3b3b', laces: '#ffffff', glow: '#ff5040' },
    { id: 'gold', name: 'Gold', rate: 3, damage: 3.4, count: 1, pierce: 0, splash: 1.6, color: '#ffcf2e', laces: '#fffbe0', glow: '#ffc52e' },
  ];
  SS.ballDps = (b) => b.rate * b.damage * b.count;

  SS.ENEMIES = {
    runner: { hp: 1, speed: 7, radius: 0.55, power: 1, size: 1 },
    sprinter: { hp: 0.6, speed: 10.5, radius: 0.5, power: 1, size: 0.85 },
    brute: { hp: 5, speed: 5.6, radius: 0.9, power: 4, size: 1.7 },
    boss: { hp: 1, speed: 3.4, radius: 1.7, power: 9999, size: 3.2 },
  };

  SS.UPGRADES = {
    squad: { name: 'Starting players', max: 15, base: 40, growth: 1.4, describe: (l) => `Start with ${SS.CONFIG.startSquad + l}` },
    damage: { name: 'Arm strength', max: 15, base: 50, growth: 1.4, describe: (l) => `+${l * 8}% damage` },
    rate: { name: 'Quick release', max: 15, base: 50, growth: 1.4, describe: (l) => `+${l * 5}% speed` },
  };
  SS.upgradeCost = (id, level) => {
    const u = SS.UPGRADES[id];
    return level >= u.max ? Infinity : Math.round(u.base * Math.pow(u.growth, level));
  };
})();
