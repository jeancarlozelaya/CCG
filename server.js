const express = require('express');
const compression = require('compression');
const path = require('path');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const ROOT_DIR = __dirname;

const BLOCKED_PREFIXES = ['/node_modules', '/.git', '/.github', '/.env', '/scripts', '/scripts-google-privados', '/public', '/.aistudio'];
const BLOCKED_FILES = new Set([
  '/server.js',
  '/package.json',
  '/package-lock.json',
  '/metadata.json',
  '/readme.md',
  '/.env',
  '/.env.example',
  '/.gitignore',
]);

// Enable gzip/deflate compression for HTML, CSS, JS, JSON, and SVG
app.use(compression({ threshold: 1024 }));

app.use((req, res, next) => {
  let decodedPath = req.path;
  try {
    decodedPath = decodeURIComponent(req.path);
  } catch {
    return res.status(400).send('Bad Request');
  }

  const normalized = path.posix.normalize(decodedPath);
  const effectivePath = normalized === '/CCG'
    ? '/'
    : normalized.startsWith('/CCG/')
      ? normalized.slice(4)
      : normalized;

  const effectiveLower = effectivePath.toLowerCase();
  if (
    BLOCKED_FILES.has(effectiveLower) ||
    BLOCKED_PREFIXES.some((prefix) => effectiveLower === prefix || effectiveLower.startsWith(`${prefix}/`))
  ) {
    return res.status(404).send('Not Found');
  }

  // Basic HTTP security headers (keep X-Frame-Options unset for AI Studio iframe preview)
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(self), payment=()');
  res.removeHeader('X-Frame-Options');
  next();
});

const LONG_CACHE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.ico', '.svg', '.mp3', '.pdf', '.woff2', '.woff']);
const ASSET_CACHE_EXTS = new Set(['.css', '.js']);

const staticOptions = {
  index: 'index.html',
  dotfiles: 'ignore',
  etag: true,
  lastModified: true,
  setHeaders: (res, filePath) => {
    const base = path.basename(filePath).toLowerCase();
    const ext = path.extname(filePath).toLowerCase();

    if (base === 'sw-index.js' || base === 'manifest.json' || base === 'auth-config.js' || base === 'endpoints.js' || ext === '.html') {
      // Revalidate via ETag/Last-Modified so updates appear immediately
      res.setHeader('Cache-Control', 'no-cache');
    } else if (LONG_CACHE_EXTS.has(ext)) {
      // Cache media & PDFs for 7 days
      res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=2592000');
    } else if (ASSET_CACHE_EXTS.has(ext)) {
      // Cache shared JS/CSS for 1 day with background revalidation
      res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
    }
  },
};

// Serve static assets from root and preserve legacy /CCG base path compatibility
app.use('/CCG', express.static(ROOT_DIR, staticOptions));
app.use('/', express.static(ROOT_DIR, staticOptions));

app.get('/', (req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(ROOT_DIR, 'index.html'));
});

app.use((req, res) => {
  res.status(404);
  if (req.accepts('html')) {
    res.setHeader('Cache-Control', 'no-cache');
    return res.sendFile(path.join(ROOT_DIR, '404.html'));
  }
  return res.send('Not Found');
});

app.listen(PORT, HOST, () => {
  console.log(`PIBRISA server running at http://${HOST}:${PORT}`);
});
