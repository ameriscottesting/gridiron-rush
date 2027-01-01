// Teams are a city and its colours. They are not official: no league or club
// names, logos or artwork. To change a uniform, change its colours here.
(function () {
  const SS = (globalThis.SS = globalThis.SS || {});

  // id, name, jersey, helmet, trousers, trim (stripe and numbers)
  SS.TEAMS = [
    ['arizona', 'Arizona', '#97233f', '#ffffff', '#ffffff', '#ffffff'],
    ['atlanta', 'Atlanta', '#1c1c1c', '#1c1c1c', '#ffffff', '#e0203c'],
    ['baltimore', 'Baltimore', '#3a2a8c', '#15151a', '#ffffff', '#d3a625'],
    ['buffalo', 'Buffalo', '#1450a8', '#ffffff', '#ffffff', '#e0203c'],
    ['carolina', 'Carolina', '#1295d8', '#b9c0c6', '#b9c0c6', '#111111'],
    ['chicago', 'Chicago', '#14213d', '#14213d', '#ffffff', '#f26522'],
    ['cincinnati', 'Cincinnati', '#fb5a1c', '#fb5a1c', '#ffffff', '#111111'],
    ['cleveland', 'Cleveland', '#4a2a14', '#ff4a10', '#ffffff', '#ffffff'],
    ['dallas', 'Dallas', '#123a7a', '#b4bcc6', '#b4bcc6', '#ffffff'],
    ['denver', 'Denver', '#fb4f14', '#16305c', '#ffffff', '#ffffff'],
    ['detroit', 'Detroit', '#0a7fc4', '#b0b7bc', '#b0b7bc', '#ffffff'],
    ['green-bay', 'Green Bay', '#20513f', '#ffb81c', '#ffb81c', '#ffffff'],
    ['houston', 'Houston', '#0d2440', '#0d2440', '#ffffff', '#c8102e'],
    ['indianapolis', 'Indianapolis', '#0a3f8c', '#ffffff', '#ffffff', '#ffffff'],
    ['jacksonville', 'Jacksonville', '#067a8c', '#151515', '#ffffff', '#d7a22a'],
    ['kansas-city', 'Kansas City', '#e31837', '#e31837', '#ffffff', '#ffb81c'],
    ['las-vegas', 'Las Vegas', '#161616', '#b6bcc0', '#b6bcc0', '#d9dde0'],
    ['los-angeles-gold', 'LA Gold', '#0f3fae', '#0f3fae', '#ffd100', '#ffd100'],
    ['los-angeles-sky', 'LA Sky', '#1c8fe0', '#ffffff', '#ffc20e', '#ffc20e'],
    ['miami', 'Miami', '#0a9aa4', '#ffffff', '#ffffff', '#fc6a14'],
    ['minnesota', 'Minnesota', '#54308f', '#54308f', '#ffffff', '#ffc62f'],
    ['new-england', 'New England', '#12284c', '#b0b7bc', '#b0b7bc', '#e0203c'],
    ['new-orleans', 'New Orleans', '#17171a', '#d3bc8d', '#d3bc8d', '#d3bc8d'],
    ['new-york-blue', 'NY Blue', '#1d3fa6', '#1d3fa6', '#ffffff', '#e0203c'],
    ['new-york-green', 'NY Green', '#13654a', '#13654a', '#ffffff', '#ffffff'],
    ['philadelphia', 'Philadelphia', '#06525a', '#06525a', '#ffffff', '#c3cacd'],
    ['pittsburgh', 'Pittsburgh', '#161616', '#161616', '#ffb612', '#ffb612'],
    ['san-francisco', 'San Francisco', '#b3090c', '#c0a368', '#c0a368', '#ffffff'],
    ['seattle', 'Seattle', '#14305a', '#14305a', '#14305a', '#69be28'],
    ['tampa-bay', 'Tampa Bay', '#d50a0a', '#6b655c', '#6b655c', '#ff8a1c'],
    ['tennessee', 'Tennessee', '#4b92db', '#12284c', '#ffffff', '#e0203c'],
    ['washington', 'Washington', '#64201f', '#64201f', '#ffb612', '#ffb612'],
  ].map(([id, name, jersey, helmet, pants, trim]) => ({ id, name, jersey, helmet, pants, trim }));

  SS.teamById = (id) => SS.TEAMS.find((t) => t.id === id) || null;

  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  SS.colorGap = (a, b) => {
    const [x, y] = [rgb(a), rgb(b)];
    return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
  };

  // Never your own team, and never the same opponent twice in a row.
  SS.opponentFor = function (level, seed, teamId) {
    const others = SS.TEAMS.filter((t) => t.id !== teamId);
    const season = Math.floor((level - 1) / others.length);
    const rng = SS.createRng(SS.hashSeed('season', seed));
    for (let i = others.length - 1; i > 0; i--) {
      const j = rng.int(0, i);
      [others[i], others[j]] = [others[j], others[i]];
    }
    const shift = (season * 7) % others.length;
    return others[(((level - 1) % others.length) + shift) % others.length];
  };

  // As in a real game, the visitors wear white when the jerseys look alike.
  SS.visitorKit = function (opponent, mine) {
    if (SS.colorGap(opponent.jersey, mine.jersey) >= 130) return opponent;
    return { ...opponent, jersey: '#f4f4f4', pants: opponent.jersey, trim: opponent.jersey };
  };
})();
