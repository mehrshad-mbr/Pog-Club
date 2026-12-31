// Pog Club online: hands out the game's files. Node 18 or newer, no packages to install.
//   PORT (8080)   PUBLIC_DIR (../public)
// Files ending in .br are packed already; the browser unpacks them. Every file is asked for again with its check number, so an update shows at once and nothing is downloaded twice.
import http from 'node:http'; import path from 'node:path'; import { createReadStream, readdirSync, readFileSync, statSync } from 'node:fs'; import { createHash } from 'node:crypto'; import { createBrotliDecompress } from 'node:zlib'; import { fileURLToPath } from 'node:url';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.webp': 'image/webp', '.bin': 'application/octet-stream', '.mp3': 'audio/mpeg', '.txt': 'text/plain; charset=utf-8' };
export async function start({ port = +process.env.PORT || 8080, dir = process.env.PUBLIC_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), '../public'), log = console.log } = {}) {
  // The first upload lies on GitHub as part-1 ... part-4, each with its own public folder. Updates go into the public folder at the top, which counts more
  const files = new Map(), top = path.dirname(dir), parts = readdirSync(top).filter(n => /^part-\d+$/.test(n)).sort((a, b) => a.slice(5) - b.slice(5)).map(n => path.join(top, n, 'public')), there = d => { try { return statSync(d).isDirectory(); } catch { return false; } };
  for (const dir_ of [...parts, dir].filter(there)) for (const f of readdirSync(dir_, { recursive: true })) {
    const at = path.join(dir_, f), s = statSync(at); if (!s.isFile()) continue;
    const br = f.endsWith('.br'), url = '/' + (br ? f.slice(0, -3) : f).replaceAll('\\', '/'), type = TYPES[path.extname(url)];
    if (type) files.set(url, { at, br, type, size: s.size, tag: '"' + createHash('sha256').update(readFileSync(at)).digest('base64url').slice(0, 22) + '"' });
  }
  const count = files.size; if (!files.has('/index.html')) throw new Error('The game is not here: ' + dir); files.set('/', files.get('/index.html'));
  const server = http.createServer((q, r) => {
    r.setHeader('X-Content-Type-Options', 'nosniff'); let u; try { u = decodeURIComponent(q.url.split('?')[0]); } catch { u = ''; }
    if (q.method !== 'GET' && q.method !== 'HEAD') { r.writeHead(405, { Allow: 'GET, HEAD' }); return r.end(); }
    if (u === '/health') { r.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); return r.end(JSON.stringify({ ok: true, game: 'pog-club', files: count, up: Math.round(process.uptime()) })); }
    const f = files.get(u); if (!f) { r.writeHead(404, { 'Content-Type': 'text/plain' }); return r.end('Not here'); }
    const h = { 'Cache-Control': 'no-cache', ETag: f.tag, Vary: 'Accept-Encoding' };
    if ((q.headers['if-none-match'] || '').replaceAll('W/', '').split(/\s*,\s*/).includes(f.tag)) { r.writeHead(304, h); return r.end(); }
    const packed = f.br && /\bbr\b/.test(q.headers['accept-encoding'] || ''); h['Content-Type'] = f.type; if (packed) h['Content-Encoding'] = 'br'; if (packed || !f.br) h['Content-Length'] = f.size;
    r.writeHead(200, h); if (q.method === 'HEAD') return r.end();
    const s = createReadStream(f.at), gone = () => r.destroy(); s.on('error', gone); r.on('close', () => s.destroy());
    if (f.br && !packed) s.pipe(createBrotliDecompress().on('error', gone)).pipe(r); else s.pipe(r);
  });
  await new Promise((a, b) => { server.once('error', b); server.listen(port, '0.0.0.0', a); }); log(`Pog Club is up on port ${server.address().port}, ${count} files`);
  return { port: server.address().port, close: () => new Promise(d => { server.close(d); server.closeIdleConnections?.(); }) };
}
