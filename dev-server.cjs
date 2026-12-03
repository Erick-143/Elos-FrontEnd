// Elos: servidor HTTP de desenvolvimento local, sem dependências externas.
// Coloque este arquivo na raiz de Elos-FrontEnd e execute: node dev-server.cjs
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PORT = 5173;
const FRONT_ORIGIN = `http://localhost:${PORT}`;
const API_HOST = '127.0.0.1';
const API_PORT = 8080;
const ROOT = __dirname;
const STATIC_DIRS = new Set(['pages', 'css', 'js', 'assets']);
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.gif': 'image/gif', '.ico': 'image/x-icon',
  '.ttf': 'font/ttf', '.woff': 'font/woff', '.woff2': 'font/woff2'
};
const HOP_HEADERS = ['connection', 'keep-alive', 'proxy-authenticate',
  'proxy-authorization', 'te', 'trailer', 'transfer-encoding', 'upgrade'];

function fail(res, status, mensagem) {
  if (res.headersSent) return res.destroy();
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ status, mensagem }));
}

function cleanHeaders(original) {
  const headers = { ...original };
  for (const key of String(headers.connection || '').split(',')) {
    delete headers[key.trim().toLowerCase()];
  }
  for (const key of HOP_HEADERS) delete headers[key];
  return headers;
}

function serveStatic(req, res, pathname) {
  if (!['GET', 'HEAD'].includes(req.method)) return fail(res, 405, 'Método não permitido.');
  const file = path.resolve(ROOT, '.' + pathname);
  const relative = path.relative(ROOT, file);
  if (!relative || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) {
    return fail(res, 403, 'Caminho não permitido.');
  }
  const type = MIME[path.extname(file).toLowerCase()];
  if (!type) return fail(res, 404, 'Arquivo não encontrado.');
  fs.stat(file, (err, stat) => {
    if (err || !stat.isFile()) return fail(res, 404, 'Arquivo não encontrado.');
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': stat.size, 'Cache-Control': 'no-store' });
    if (req.method === 'HEAD') return res.end();
    const stream = fs.createReadStream(file);
    stream.on('error', () => res.destroy());
    stream.pipe(res);
  });
}

function proxy(req, res, url) {
  const headers = cleanHeaders(req.headers);
  // O navegador conversa com a mesma origem. O segundo trecho é servidor-servidor.
  delete headers.origin;
  delete headers.referer;
  delete headers.cookie;
  headers.host = `localhost:${API_PORT}`;
  const upstream = http.request({
    hostname: API_HOST, port: API_PORT, method: req.method,
    path: url.pathname + url.search, headers, timeout: 60000
  }, (reply) => {
    const responseHeaders = cleanHeaders(reply.headers);
    delete responseHeaders['set-cookie'];
    res.writeHead(reply.statusCode || 502, responseHeaders);
    reply.on('error', () => res.destroy());
    reply.pipe(res);
  });
  upstream.on('timeout', () => upstream.destroy(new Error('Timeout')));
  upstream.on('error', () => fail(res, 502, 'Não foi possível comunicar com o Gateway local.'));
  req.on('aborted', () => upstream.destroy());
  req.pipe(upstream);
}

const server = http.createServer((req, res) => {
  // Acesso somente pelo endereço local previsto, sem liberar CORS a outros sites.
  if (req.headers.host !== `localhost:${PORT}` ||
      (req.headers.origin && req.headers.origin !== FRONT_ORIGIN) ||
      req.headers['sec-fetch-site'] === 'cross-site') {
    return fail(res, 403, 'Origem não permitida.');
  }
  if (!req.url || !req.url.startsWith('/') || req.url.startsWith('//') || req.url.includes('\\')) {
    return fail(res, 400, 'URL inválida.');
  }
  let url, pathname;
  try {
    url = new URL(req.url, FRONT_ORIGIN);
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return fail(res, 400, 'URL inválida.');
  }
  if (url.origin !== FRONT_ORIGIN || pathname.includes('\\') || pathname.includes('\0') ||
      pathname.split('/').some(segment => segment.startsWith('.'))) {
    return fail(res, 403, 'Caminho não permitido.');
  }
  if (pathname === '/') pathname = '/index.html';
  if (pathname === '/index.html' || STATIC_DIRS.has(pathname.split('/')[1])) {
    return serveStatic(req, res, pathname);
  }
  // As rotas HTTP restantes são encaminhadas somente ao Gateway fixo.
  proxy(req, res, url);
});

server.on('error', (err) => {
  console.error('Não foi possível iniciar o servidor local:', err.message);
  process.exitCode = 1;
});
server.listen(PORT, 'localhost', () => {
  console.log(`Elos: ${FRONT_ORIGIN}/index.html`);
  console.log(`Proxy HTTP -> http://localhost:${API_PORT}`);
  console.log('Ctrl+C para encerrar. Mantenha o Docker em execução.');
});
