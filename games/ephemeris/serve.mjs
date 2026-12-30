// Serves the site's public/, where the game's page is (web/ here is a link to it).
//   node serve.mjs [port] [host]
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const files = fileURLToPath(new URL('../../public/', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const [port = 4180, host = '127.0.0.1'] = process.argv.slice(2);
createServer((req, res) => {
  const { pathname, search } = new URL(req.url, 'http://x'), path = normalize(decodeURIComponent(pathname));
  const file = join(files, path.endsWith('/') ? `${path}index.html` : path);
  let size;
  try {
    if (!file.startsWith(files)) throw 0;
    const found = statSync(file);
    if (found.isDirectory()) return void res.writeHead(301, { location: `${pathname}/${search}` }).end();
    size = found.size;
  } catch {
    res.writeHead(404).end('not found');
    return;
  }
  const headers = { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache', 'accept-ranges': 'bytes' };
  const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '');
  if (range) {
    const from = Number(range[1]), to = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    res.writeHead(206, { ...headers, 'content-range': `bytes ${from}-${to}/${size}`, 'content-length': to - from + 1 });
    createReadStream(file, { start: from, end: to }).pipe(res);
  } else {
    res.writeHead(200, { ...headers, 'content-length': size });
    createReadStream(file).pipe(res);
  }
}).listen(Number(port), host, function () { console.log(`http://${host}:${this.address().port}/arcade/ephemeris/`); });
