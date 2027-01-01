// Shows how often the test bot wins, one worker per level.
// Usage: node scripts/balance.js [seeds]
const { Worker, isMainThread, workerData, parentPort } = require('node:worker_threads');

const seeds = Number(process.argv[2]) || 30;

if (isMainThread) {
  const levels = [1, 2, 3, 5, 10, 20, 40, 1000];
  Promise.all(levels.map((n) => new Promise((resolve, reject) => {
    new Worker(__filename, { workerData: { n, seeds } }).on('message', resolve).on('error', reject);
  }))).then((rows) => console.log(rows.join('\n')));
} else {
  const { playLevel } = require('../tests/helpers.js');
  const { n, seeds: count } = workerData;
  const row = [`level ${n}`.padEnd(11)];
  for (const u of [0, 5, 10, 15]) {
    let wins = 0;
    let left = 0;
    let time = 0;
    for (let s = 1; s <= count; s++) {
      const g = playLevel(n, s, { squad: u, damage: u, rate: u });
      if (g.status === 'won') { wins++; left += g.squad; time += g.time; }
    }
    const avg = (v) => Math.round(v / (wins || 1));
    row.push(`upgrades ${u}: ${Math.round((100 * wins) / count)}% won, ${avg(left)} left, ${avg(time)}s`);
  }
  parentPort.postMessage(row.join(' | '));
}
