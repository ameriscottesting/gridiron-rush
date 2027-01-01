// Plays the game in a desktop browser: node scripts/serve.js
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '../app/src/main/assets/game');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const port = Number(process.env.PORT) || 8123;

http.createServer((req, res) => {
  const name = path.basename(new URL(req.url, 'http://localhost').pathname) || 'index.html';
  fs.readFile(path.join(root, name), (err, data) => {
    res.writeHead(err ? 404 : 200, { 'content-type': types[path.extname(name)] || 'text/plain', 'cache-control': 'no-store' });
    res.end(err ? 'Not found' : data);
  });
}).listen(port, '127.0.0.1', () => console.log(`Gridiron Rush: http://localhost:${port}`));
