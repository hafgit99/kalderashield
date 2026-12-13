#!/usr/bin/env node
'use strict';

/**
 * KalderaShield v2 — Zero-Dependency Local Preview Server
 * Serves kalderashield-website-v2/ with strict CSP headers and HTTP Range support for MP4 video.
 * Usage: node kalderashield-website-v2/preview.cjs
 */

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT_DIR = __dirname;
const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 4173);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.vtt': 'text/vtt; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.sh': 'text/plain; charset=utf-8',
};

const STRICT_HEADERS = {
  'Content-Security-Policy':
    "default-src 'self'; base-uri 'self'; form-action 'none'; object-src 'none'; frame-ancestors 'none'; style-src 'self'; script-src 'self'; img-src 'self' data:; font-src 'self'; media-src 'self'; connect-src 'none'",
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'credentialless',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
};

/**
 * Every servable path, resolved once at startup.
 *
 * The server used to turn `req.url` into a filesystem path and then check that
 * the result stayed inside ROOT_DIR. That check is the kind of thing a future
 * edit can weaken without a test noticing, and CodeQL refused to accept the
 * `startsWith` guard as a sanitiser: the request string still reached `fs`.
 *
 * An index inverts the flow. `req.url` is only ever a *map key*; the values are
 * paths discovered by walking the directory we already trust, so a request can
 * select a file but can never compose one. It also makes traversal a plain
 * miss (`/../../etc/passwd` normalises to `/etc/passwd`, which is not a key)
 * rather than a check that has to be right.
 *
 * The index is a snapshot: this previews a build, and a build is generated
 * before the server starts. Add a file and you restart the preview, which is
 * what `npm run preview` already does.
 */
function buildFileIndex(directory) {
  const index = new Map();

  function walk(current) {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        const urlPath = '/' + path.relative(ROOT_DIR, full).split(path.sep).join('/');
        index.set(urlPath, full);
      }
    }
  }

  walk(directory);
  return index;
}

const FILE_INDEX = buildFileIndex(ROOT_DIR);

function resolveFilePath(rawUrl) {
  let reqPath;
  try {
    reqPath = decodeURIComponent((rawUrl || '/').split('?')[0]);
  } catch (_err) {
    return null;
  }

  const normalized = path.posix.normalize(reqPath);
  const withIndex = normalized.endsWith('/') ? `${normalized}index.html` : `${normalized}/index.html`;
  return FILE_INDEX.get(normalized) || FILE_INDEX.get(withIndex) || null;
}

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { ...STRICT_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  const filePath = resolveFilePath(req.url);
  if (!filePath) {
    const notFoundPage = path.join(ROOT_DIR, '404.html');
    if (fs.existsSync(notFoundPage)) {
      const html = fs.readFileSync(notFoundPage);
      res.writeHead(404, {
        ...STRICT_HEADERS,
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Length': String(html.length),
      });
      res.end(req.method === 'HEAD' ? undefined : html);
      return;
    }
    res.writeHead(404, { ...STRICT_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const stat = fs.statSync(filePath);
  const total = stat.size;
  const range = req.headers.range;

  if (range && ext === '.mp4') {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match) {
      res.writeHead(416, { ...STRICT_HEADERS, 'Content-Range': `bytes */${total}` });
      res.end();
      return;
    }
    const start = match[1] ? parseInt(match[1], 10) : 0;
    const end = match[2] ? Math.min(parseInt(match[2], 10), total - 1) : total - 1;
    if (start >= total || start > end) {
      res.writeHead(416, { ...STRICT_HEADERS, 'Content-Range': `bytes */${total}` });
      res.end();
      return;
    }
    res.writeHead(206, {
      ...STRICT_HEADERS,
      'Content-Type': contentType,
      'Content-Range': `bytes ${start}-${end}/${total}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': String(end - start + 1),
      'Cache-Control': 'no-cache',
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(filePath, { start, end }).pipe(res);
    return;
  }

  res.writeHead(200, {
    ...STRICT_HEADERS,
    'Content-Type': contentType,
    'Content-Length': String(total),
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-cache',
  });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, HOST, () => {
  console.log(`KalderaShield v2 preview ready:`);
  console.log(`  EN (default): http://${HOST}:${PORT}/`);
  console.log(`  TR:           http://${HOST}:${PORT}/tr/`);
});
