// Every tuning number lives here. Distances are in road units: the road is
// 10 wide (x from -5 to 5) and z is how far ahead of the squad something is.
(function () {
  const SS = (globalThis.SS = globalThis.SS || {});

  SS.CONFIG = {
    roadHalf: 5,
    spawnZ: 55,
    scrollSpeed: 9,
    bulletSpeed: 60,
    bulletRange: 46,
    maxStreams: 10,
    maxSquad: 999,
    moveSpeed: 20,
    startSquad: 4,
  };

  // Weapons are ordered: each crate you break gives you the next one.
  SS.WEAPONS = [
    { id: 'pistol', name: 'Pistol', rate: 3, damage: 1, pellets: 1, pierce: 0, splash: 0, color: '#ffe27a' },
    { id: 'smg', name: 'SMG', rate: 6, damage: 0.75, pellets: 1, pierce: 0, splash: 0, color: '#ffd24a' },
    { id: 'rifle', name: 'Rifle', rate: 5, damage: 1.2, pellets: 1, pierce: 0, splash: 0, color: '#ffb13d' },
    { id: 'shotgun', name: 'Shotgun', rate: 2.6, damage: 1, pellets: 3, pierce: 0, splash: 0, color: '#ff8c4a' },
    { id: 'minigun', name: 'Minigun', rate: 10, damage: 0.95, pellets: 1, pierce: 0, splash: 0, color: '#ff6a5a' },
    { id: 'laser', name: 'Laser', rate: 6.5, damage: 1.5, pellets: 1, pierce: 2, splash: 0, color: '#6affea' },
    { id: 'rocket', name: 'Rockets', rate: 3, damage: 3.4, pellets: 1, pierce: 0, splash: 1.6, color: '#ff7af0' },
  ];
  SS.weaponDps = (w) => w.rate * w.damage * w.pellets;

  SS.ENEMIES = {
    runner: { hp: 1, speed: 7, radius: 0.55, power: 1, size: 1 },
    sprinter: { hp: 0.6, speed: 10.5, radius: 0.5, power: 1, size: 0.85 },
    brute: { hp: 5, speed: 5.6, radius: 0.9, power: 4, size: 1.7 },
    boss: { hp: 1, speed: 3.4, radius: 1.7, power: 9999, size: 3.2 },
  };

  SS.UPGRADES = {
    squad: { name: 'Starting soldiers', max: 15, base: 40, growth: 1.4, describe: (l) => `Start with ${SS.CONFIG.startSquad + l}` },
    damage: { name: 'Firepower', max: 15, base: 50, growth: 1.4, describe: (l) => `+${l * 8}% damage` },
    rate: { name: 'Fire rate', max: 15, base: 50, growth: 1.4, describe: (l) => `+${l * 5}% speed` },
  };
  SS.upgradeCost = (id, level) => {
    const u = SS.UPGRADES[id];
    return level >= u.max ? Infinity : Math.round(u.base * Math.pow(u.growth, level));
  };
})();
