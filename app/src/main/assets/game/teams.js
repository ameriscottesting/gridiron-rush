// Teams are a city and its colours. They are not official: no league or club
// names, logos or artwork. Colours follow the 2026 home and away uniforms, with
// colour codes from Wikipedia's team pages (checked January 2027).
(function () {
  const SS = (globalThis.SS = globalThis.SS || {});
  const W = '#ffffff';
  const K = '#101012'; // black, a touch lighter so that folds still show

  // helmet: shell, centre stripe (null: none), face mask
  // home and away: jersey, number, sleeve trim, pants, pants stripe, socks
  const team = (id, name, helmet, home, away) => {
    const kit = ([jersey, number, sleeve, pants, side, socks]) => ({
      id, name, helmet: helmet[0], stripe: helmet[1], mask: helmet[2], tiger: helmet[3] === 'tiger', jersey, number, sleeve, pants, side, socks,
    });
    return { ...kit(home), away: kit(away) };
  };

  SS.DEFAULT_TEAM = 'new-england';
  SS.TEAMS = [
    team('arizona', 'Arizona', [W, null, '#a5acaf'],
      ['#97233f', W, W, '#97233f', '#97233f', '#97233f'],
      [W, '#97233f', '#97233f', W, '#97233f', W]),
    team('atlanta', 'Atlanta', [K, null, '#a5acaf'],
      ['#a71930', W, K, W, K, '#a71930'],
      [W, '#a71930', K, K, W, W]),
    team('baltimore', 'Baltimore', [K, '#3b1f94', K],
      ['#2f1a78', W, K, W, '#2f1a78', W],
      [W, '#2f1a78', '#2f1a78', '#2f1a78', K, W]),
    team('buffalo', 'Buffalo', [W, '#c60c30', W],
      ['#00338d', W, W, W, '#c60c30', '#00338d'],
      [W, '#00338d', '#c60c30', '#00338d', '#c60c30', W]),
    team('carolina', 'Carolina', ['#bfc0bf', K, K],
      [K, W, '#0085ca', W, '#0085ca', K],
      [W, K, '#0085ca', '#bfc0bf', '#0085ca', W]),
    team('chicago', 'Chicago', ['#0b162a', null, '#0b162a'],
      ['#0b162a', W, '#e64100', W, '#e64100', '#0b162a'],
      [W, '#0b162a', '#e64100', '#0b162a', '#e64100', W]),
    team('cincinnati', 'Cincinnati', ['#fb4f14', K, K, 'tiger'],
      [K, W, '#fb4f14', W, '#fb4f14', '#fb4f14'],
      [W, K, K, K, '#fb4f14', W]),
    team('cleveland', 'Cleveland', ['#ff3c00', W, W],
      ['#3a2208', W, '#ff3c00', '#ff3c00', '#3a2208', W],
      [W, '#3a2208', '#3a2208', '#ff3c00', '#3a2208', W]),
    team('dallas', 'Dallas', ['#b0b7bc', '#002244', '#b0b7bc'],
      ['#002a5c', W, '#b0b7bc', '#b0b7bc', '#002244', '#002244'],
      [W, '#00338d', '#00338d', '#a9bcbf', '#00338d', '#00338d']),
    team('denver', 'Denver', ['#0a2343', '#fc4c02', '#0a2343'],
      ['#fc4c02', W, '#0a2343', W, '#0a2343', '#fc4c02'],
      [W, '#0a2343', '#fc4c02', '#fc4c02', '#0a2343', W]),
    team('detroit', 'Detroit', ['#b0b7bc', '#0076b6', '#0076b6'],
      ['#0076b6', W, '#b0b7bc', '#0076b6', '#0076b6', '#0076b6'],
      [W, '#0076b6', '#0076b6', W, W, W]),
    team('green-bay', 'Green Bay', ['#ffb612', '#203731', '#203731'],
      ['#203731', W, '#ffb612', '#ffb612', '#203731', '#203731'],
      [W, '#203731', '#ffb612', '#ffb612', '#203731', W]),
    team('houston', 'Houston', ['#06182c', null, '#06182c'],
      ['#06182c', W, '#eb0028', W, '#eb0028', '#06182c'],
      [W, '#06182c', '#eb0028', '#06182c', '#eb0028', W]),
    team('indianapolis', 'Indianapolis', [W, '#013369', '#a5acaf'],
      ['#013369', W, W, W, '#013369', '#013369'],
      [W, '#013369', '#013369', W, '#013369', W]),
    team('jacksonville', 'Jacksonville', [K, null, K],
      ['#006778', W, K, W, '#006778', '#006778'],
      [W, K, K, '#006778', '#006778', K]),
    team('kansas-city', 'Kansas City', ['#e31837', null, W],
      ['#e31837', W, '#ffb612', W, '#ffb612', '#e31837'],
      [W, '#e31837', '#ffb612', '#e31837', '#ffb612', W]),
    team('las-vegas', 'Las Vegas', ['#c8c7c7', K, '#a5acaf'],
      [K, '#c8c7c7', K, '#c8c7c7', K, K],
      [W, K, K, '#c8c7c7', K, K]),
    team('los-angeles-gold', 'LA Gold', ['#003594', '#ffd100', '#003594'],
      ['#003594', '#ffd100', '#ffd100', '#ffd100', '#003594', '#003594'],
      [W, '#003594', '#ffd100', W, '#ffd100', W]),
    team('los-angeles-sky', 'LA Sky', [W, '#ffc20e', '#ffc20e'],
      ['#0080c6', W, '#ffc20e', W, '#ffc20e', '#0080c6'],
      [W, '#0080c6', '#ffc20e', '#0080c6', '#ffc20e', W]),
    team('miami', 'Miami', [W, '#008e97', W],
      ['#008e97', W, '#fc4c02', W, '#fc4c02', '#008e97'],
      [W, '#008e97', '#fc4c02', '#008e97', '#fc4c02', '#008e97']),
    team('minnesota', 'Minnesota', ['#4f2683', null, K],
      ['#4f2683', W, '#ffc62f', W, '#ffc62f', '#4f2683'],
      [W, '#4f2683', '#ffc62f', '#4f2683', '#ffc62f', W]),
    team('new-england', 'New England', ['#b0b7bc', null, '#c60c30'],
      ['#002244', W, '#c60c30', '#b0b7bc', '#c60c30', '#002244'],
      [W, '#002244', '#c60c30', '#b0b7bc', '#c60c30', W]),
    team('new-orleans', 'New Orleans', ['#d3bc8d', K, K],
      [K, '#d3bc8d', '#d3bc8d', K, K, K],
      [W, K, K, '#d3bc8d', K, K]),
    team('new-york-blue', 'NY Blue', ['#0b2a80', '#a71930', '#a5acaf'],
      ['#0b2a80', W, '#0b2a80', W, '#a71930', '#0b2a80'],
      [W, '#a71930', '#a71930', W, '#a71930', '#a71930']),
    team('new-york-green', 'NY Green', ['#115740', null, '#115740'],
      ['#115740', W, W, '#115740', W, '#115740'],
      [W, '#115740', '#115740', W, '#115740', W]),
    team('philadelphia', 'Philadelphia', ['#004851', null, K],
      ['#004851', W, K, W, '#004851', W],
      [W, '#004851', K, '#004851', K, W]),
    team('pittsburgh', 'Pittsburgh', [K, '#ffb612', K],
      [K, W, '#ffb612', '#ffb612', K, K],
      [W, K, '#ffb612', '#ffb612', K, K]),
    team('san-francisco', 'San Francisco', ['#b3995d', '#aa0000', '#c9ccd0'],
      ['#aa0000', W, W, '#b3995d', '#aa0000', '#aa0000'],
      [W, '#aa0000', '#aa0000', '#b3995d', '#aa0000', '#aa0000']),
    team('seattle', 'Seattle', ['#002244', null, '#002244'],
      ['#002244', '#a5acaf', '#69be28', '#a5acaf', '#002244', '#002244'],
      [W, '#002244', '#69be28', '#002244', '#69be28', W]),
    team('tampa-bay', 'Tampa Bay', ['#3a3632', null, K],
      ['#a71930', W, K, W, '#dc4405', K],
      [W, '#a71930', K, '#3a3632', '#dc4405', K]),
    team('tennessee', 'Tennessee', [W, '#4495d2', W],
      ['#4495d2', W, '#001532', W, '#d50a0a', '#4495d2'],
      [W, '#4495d2', '#d50a0a', '#4495d2', '#d50a0a', W]),
    team('washington', 'Washington', ['#5a1414', '#ffb612', '#ffb612'],
      ['#5a1414', W, '#ffb612', W, '#ffb612', '#5a1414'],
      [W, '#5a1414', '#ffb612', '#5a1414', '#ffb612', W]),
  ];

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

  // The visitors wear white when the two jerseys look alike.
  SS.visitorKit = (opponent, mine) => (SS.colorGap(opponent.jersey, mine.jersey) >= 110 ? opponent : opponent.away);
})();
