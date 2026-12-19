#!/usr/bin/env node
/**
 * Validador automático para el repositorio PIBRISA (CCG).
 * Verifica:
 *  1. Sintaxis JS en todos los archivos .js y en todos los <script> embebidos en .html
 *  2. JSON válido en manifest.json y package.json
 *  3. Enlaces y recursos locales (href, src, data-url, location.href) existentes en disco
 *  4. Ausencia de rutas absolutas a /CCG/ o URLs obsoletas de raw.githubusercontent.com
 *  5. Consistencia de versión de Font Awesome y PWA (theme-color, apple-touch-icon)
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const IGNORE_DIRS = new Set(['node_modules', '.git', '.github', 'scripts', 'public', '.aistudio', 'scripts-google-privados', 'gestion-bienestar-privado', 'ccglite-privado', 'supervision-privado']);

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const errors = [];
const warnings = [];
const allFiles = walk(ROOT);
const htmlFiles = allFiles.filter((f) => f.endsWith('.html'));
const jsFiles = allFiles.filter((f) => f.endsWith('.js'));

// 1. Validar JSON clave
for (const jsonRel of ['manifest.json', 'package.json']) {
  const full = path.join(ROOT, jsonRel);
  if (!fs.existsSync(full)) continue;
  try {
    const parsed = JSON.parse(fs.readFileSync(full, 'utf8'));
    if (jsonRel === 'manifest.json') {
      if (String(parsed.start_url || '').startsWith('/CCG/')) {
        errors.push(`manifest.json: start_url usa /CCG/ absoluto en lugar de "./"`);
      }
      if (String(parsed.scope || '').startsWith('/CCG/')) {
        errors.push(`manifest.json: scope usa /CCG/ absoluto en lugar de "./"`);
      }
      const checkManifestAsset = (raw, label) => {
        if (!raw || /^https?:\/\//i.test(raw)) return;
        const clean = decodeURIComponent(String(raw).split(/[?#]/)[0]).replace(/^\.?\//, '');
        if (!fs.existsSync(path.join(ROOT, clean))) {
          errors.push(`manifest.json: ${label} no existe -> "${raw}"`);
        }
      };
      (parsed.icons || []).forEach((ic, idx) => checkManifestAsset(ic && ic.src, `icons[${idx}].src`));
      (parsed.shortcuts || []).forEach((sc, idx) => {
        checkManifestAsset(sc && sc.url, `shortcuts[${idx}].url`);
        ((sc && sc.icons) || []).forEach((ic, j) => checkManifestAsset(ic && ic.src, `shortcuts[${idx}].icons[${j}].src`));
      });
    }
  } catch (err) {
    errors.push(`${jsonRel}: JSON inválido (${err.message})`);
  }
}

// 1b. Validar js/endpoints.js y que no existan URLs literales de Apps Script fuera de él
const endpointsPath = path.join(ROOT, 'js', 'endpoints.js');
if (fs.existsSync(endpointsPath)) {
  try {
    const sandbox = { window: {} };
    sandbox.window = sandbox;
    vm.runInNewContext(fs.readFileSync(endpointsPath, 'utf8'), sandbox);
    const eps = sandbox.PIBRISA_ENDPOINTS || {};
    const keys = Object.keys(eps);
    if (keys.length === 0) {
      errors.push('js/endpoints.js: no exportó claves en window.PIBRISA_ENDPOINTS');
    }
    for (const k of keys) {
      if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(String(eps[k]))) {
        errors.push(`js/endpoints.js: URL inválida para ${k}`);
      }
    }
  } catch (err) {
    errors.push(`js/endpoints.js: error al evaluar (${err.message})`);
  }
}

for (const file of [...htmlFiles, ...jsFiles]) {
  if (path.resolve(file) === path.resolve(endpointsPath)) continue;
  const rel = path.relative(ROOT, file);
  const txt = fs.readFileSync(file, 'utf8');
  if (/https?:\/\/script\.google\.com\/macros\/s\//i.test(txt)) {
    errors.push(`${rel}: URL literal de Google Apps Script encontrada fuera de js/endpoints.js`);
  }
}

// 1c. Validar que todos los destinos de REDIRECTS en 404.html existan en disco
const path404 = path.join(ROOT, '404.html');
if (fs.existsSync(path404)) {
  const html404 = fs.readFileSync(path404, 'utf8');
  const rm = html404.match(/REDIRECTS\s*=\s*(\{[\s\S]*?\n\s*\})/);
  if (!rm) {
    warnings.push('404.html: no se pudo analizar el mapa REDIRECTS');
  } else {
    try {
      const redirObj = vm.runInNewContext('(' + rm[1] + ')');
      for (const [from, to] of Object.entries(redirObj)) {
        const clean = String(to).split(/[?#]/)[0].replace(/^\.?\//, '');
        if (!fs.existsSync(path.join(ROOT, clean))) {
          errors.push(`404.html: destino de redirección inexistente "${from}" -> "${to}"`);
        }
      }
    } catch (err) {
      errors.push(`404.html: mapa REDIRECTS inválido (${err.message})`);
    }
  }
}

// 1d. Validar js/auth-config.js (interruptor, hashes maestros y rutas permitidas existentes)
const authConfigPath = path.join(ROOT, 'js', 'auth-config.js');
if (fs.existsSync(authConfigPath)) {
  try {
    const sandbox = { window: {} };
    sandbox.window = sandbox;
    vm.runInNewContext(fs.readFileSync(authConfigPath, 'utf8'), sandbox);
    const cfg = sandbox.PIBRISA_AUTH_CONFIG;
    if (!cfg || typeof cfg.ALLOW_COLLABORATOR_LOGIN !== 'boolean') {
      errors.push('js/auth-config.js: falta ALLOW_COLLABORATOR_LOGIN booleano');
    }
    if (!cfg || !Array.isArray(cfg.MASTER_IDENTITY_HASHES) || cfg.MASTER_IDENTITY_HASHES.length === 0) {
      errors.push('js/auth-config.js: MASTER_IDENTITY_HASHES debe contener al menos una identidad');
    } else {
      cfg.MASTER_IDENTITY_HASHES.forEach((pair, idx) => {
        if (!Array.isArray(pair) || pair.length !== 2 || typeof pair[0] !== 'number' || typeof pair[1] !== 'number') {
          errors.push(`js/auth-config.js: hash maestro inválido en índice ${idx}`);
        }
      });
    }
    if (!cfg || !Array.isArray(cfg.COLLABORATOR_ALLOWED_PATHS)) {
      errors.push('js/auth-config.js: COLLABORATOR_ALLOWED_PATHS debe ser un arreglo');
    } else {
      for (const relRoute of cfg.COLLABORATOR_ALLOWED_PATHS) {
        const clean = String(relRoute || '').replace(/^\.?\//, '');
        if (!clean || !fs.existsSync(path.join(ROOT, clean))) {
          errors.push(`js/auth-config.js: ruta permitida inexistente -> "${relRoute}"`);
        }
      }
    }
  } catch (err) {
    errors.push(`js/auth-config.js: error al evaluar (${err.message})`);
  }
}

// 2. Validar sintaxis de todos los archivos .js
for (const file of jsFiles) {
  const rel = path.relative(ROOT, file);
  try {
    const code = fs.readFileSync(file, 'utf8').replace(/^#!.*\r?\n/, '');
    new vm.Script(code, { filename: rel });
  } catch (err) {
    errors.push(`JS sintaxis inválida en ${rel}: ${err.message}`);
  }
}

// 3. Validar cada archivo .html
const faVersions = new Set();
const autoTableVersions = new Set();
const localAttrRe = /(?:href|src|data-url)\s*=\s*(["'])([^"']+)\1/gi;
const locHrefRe = /location\.href\s*=\s*(["'])([^"']+\.html?(?:[?#][^"']*)?)\1/gi;
const inlineScriptRe = /<script(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script>/gi;

function checkLocalRef(htmlFile, rawTarget) {
  const relHtml = path.relative(ROOT, htmlFile);
  const trimmed = rawTarget.trim();
  if (
    !trimmed ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('tel:') ||
    trimmed.startsWith('javascript:') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('about:') ||
    trimmed.includes('${') ||
    trimmed.includes('{{')
  ) {
    return;
  }

  if (trimmed.startsWith('/CCG/')) {
    errors.push(`${relHtml}: ruta absoluta /CCG/ encontrada (${trimmed})`);
    return;
  }

  const cleanPath = trimmed.split(/[?#]/)[0];
  if (!cleanPath) return;

  let decoded = cleanPath;
  try {
    decoded = decodeURIComponent(cleanPath);
  } catch {}

  const resolved = decoded.startsWith('/')
    ? path.join(ROOT, decoded.slice(1))
    : path.resolve(path.dirname(htmlFile), decoded);

  if (!fs.existsSync(resolved)) {
    errors.push(`${relHtml}: recurso/enlace roto -> "${trimmed}"`);
  }
}

for (const file of htmlFiles) {
  const rel = path.relative(ROOT, file);
  const content = fs.readFileSync(file, 'utf8');

  // 3a. Sintaxis de <script> embebidos
  let m;
  let scriptIdx = 0;
  inlineScriptRe.lastIndex = 0;
  while ((m = inlineScriptRe.exec(content)) !== null) {
    scriptIdx++;
    if (/type\s*=\s*['"]application\/(ld\+)?json/i.test(m[0].slice(0, 80))) continue;
    const code = m[1].trim();
    if (!code) continue;
    try {
      new vm.Script(code, { filename: `${rel}#script${scriptIdx}` });
    } catch (err) {
      errors.push(`JS embebido inválido en ${rel}#script${scriptIdx}: ${err.message}`);
    }
  }

  // 3b. Enlaces y recursos locales (solo fuera de <script> para evitar falsos positivos en strings JS)
  const htmlWithoutScripts = content.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  localAttrRe.lastIndex = 0;
  while ((m = localAttrRe.exec(htmlWithoutScripts)) !== null) {
    checkLocalRef(file, m[2]);
  }
  locHrefRe.lastIndex = 0;
  while ((m = locHrefRe.exec(content)) !== null) {
    checkLocalRef(file, m[2]);
  }

  // 3c. Font Awesome consistente y sin duplicados en <head>
  const headMatch = content.match(/<head\b[^>]*>[\s\S]*?<\/head>/i);
  if (headMatch) {
    const head = headMatch[0];
    const faLinks = head.match(/<link[^>]*font-awesome[^>]*>/gi) || [];
    if (faLinks.length > 1) {
      warnings.push(`${rel}: contiene ${faLinks.length} enlaces a Font Awesome en <head>`);
    }
    for (const fm of head.matchAll(/font-awesome\/([0-9][^/"']+)/g)) {
      faVersions.add(fm[1]);
    }
    if (!/name=["']theme-color["']/i.test(head)) {
      warnings.push(`${rel}: falta <meta name="theme-color">`);
    }
    if (!/rel=["']apple-touch-icon["']/i.test(head)) {
      warnings.push(`${rel}: falta <link rel="apple-touch-icon">`);
    }
  }

  // 3d. Referencias residuales a raw.githubusercontent.com del mismo repo
  if (content.includes('raw.githubusercontent.com/jeancarlozelaya/CCG/')) {
    warnings.push(`${rel}: referencia externa a raw.githubusercontent.com (usar ruta local relativa)`);
  }

  for (const am of content.matchAll(/jspdf-autotable\/([0-9][^/"']+)/g)) {
    autoTableVersions.add(am[1]);
  }
}

if (faVersions.size > 1) {
  warnings.push(`Múltiples versiones de Font Awesome detectadas: ${[...faVersions].join(', ')}`);
}
if (autoTableVersions.size > 1) {
  warnings.push(`Múltiples versiones de jspdf-autotable detectadas: ${[...autoTableVersions].join(', ')}`);
}

console.log(`Validados ${htmlFiles.length} HTML y ${jsFiles.length} JS.`);
if (warnings.length > 0) {
  console.log(`\n⚠️ Advertencias (${warnings.length}):`);
  warnings.forEach((w) => console.log('  -', w));
}
if (errors.length > 0) {
  console.error(`\n❌ Errores (${errors.length}):`);
  errors.forEach((e) => console.error('  -', e));
  process.exit(1);
}
console.log('✅ Validación completada sin errores.');
