# PIBRISA — Pisos Brillantes (CCG)

Aplicación web progresiva (PWA) multi-página para la gestión operativa, de inventario, recursos humanos, bienestar, supervisión y reportería de **PIBRISA (Pisos Brillantes)** en CCG.

Diseñada con **rutas 100% relativas** (`./`, `../`) para funcionar tanto en **GitHub Pages (`/CCG/`)** como en el servidor local **Node.js / Express (`/`)**.

---

## Estructura de carpetas

La organización coincide en orden alfabético con el menú principal (`index.html`):

```text
/
├── Control de Inventario/            # Inventario general, insumos, PEPS, químicos, equipos, aspiradoras y requisiciones
├── Gestión de Empleados & Disciplina/# RRHH, Gestión de Empleados (submódulos en pages/), evaluaciones, disciplina y Lista de Asistencia
├── Gestión y Bienestar/              # Buzón, permisos, carnets, encuestas y cumpleaños (incluye cumpleaños.mp3)
├── Imágenes/                         # Recursos gráficos optimizados (mantener nombres exactos: usados por Google Sheets)
├── Otros/                            # Historial de incidentes
├── Presentaciones/                   # Material de capacitación en PDF (leído desde Pag - Presentaciones.html)
├── Primeros Pasos/                   # Actualización de datos y fotos, grupos de WhatsApp y presentaciones
├── Reportería/                       # Hub de reportería CCG y 8 submódulos:
│   ├── Gastos de Insumos/
│   ├── Gestión de Exámenes/
│   ├── Gestión de Residuos/
│   ├── Liberación de Responsabilidad/
│   ├── Máquinas/
│   ├── Pruebas Microbiológicas/
│   ├── Reporte de Actividades/
│   └── Supervisión/
├── Revisión & Rutinas/               # Rutinas de limpieza, desglose y revisión de bitácoras
├── css/                              # Estilos compartidos (menu-page.css)
├── js/                               # Módulos compartidos (auth-config.js, endpoints.js, pibrisa-core.js)
├── scripts/                          # Validador automático (validate.js)
├── index.html                        # Menú principal
├── login.html                        # Inicio de sesión
├── 404.html                          # Página 404 con redirecciones automáticas para enlaces/QR antiguos
├── offline.html                      # Pantalla amigable cuando se abre sin señal una página no cacheada
├── Control de Llaves.html            # Acceso directo raíz
├── QR.html                           # Acceso rápido QR
├── Registro de Participación.html    # Acceso directo raíz
├── manifest.json                     # Manifiesto PWA (start_url y scope relativos)
├── sw-index.js                       # Service Worker para caché y soporte offline
└── server.js                         # Servidor Express local (puerto 3000, compresión gzip y alias /CCG)
```

Los módulos más extensos mantienen sus estilos y scripts separados en subcarpetas `css/` y `js/` junto a su HTML para facilitar la lectura y mejorar el caché del navegador.

---

## Desarrollo local

Requisitos: Node.js 18 o superior.

```bash
npm install
npm run dev
```

El servidor Express inicia en `http://localhost:3000` (también responde bajo el prefijo `/CCG/` para simular GitHub Pages), habilita compresión `gzip`, sirve `404.html` en rutas inexistentes y bloquea el acceso público a archivos internos (`server.js`, `package.json`, `scripts/`, `.env*`, etc.).

---

## Validación automática

Antes de subir cambios a GitHub, ejecuta:

```bash
npm run validate
```

*(Equivalente a `npm run build` y `npm run lint`.)*

El script `scripts/validate.js` verifica:
- Que no existan enlaces locales rotos (`href` / `src` en HTML).
- Sintaxis JavaScript válida en todos los archivos `.js` y bloques `<script>` inline.
- Que `manifest.json` (incluyendo íconos y accesos directos), `js/endpoints.js` y `js/auth-config.js` (incluyendo rutas permitidas) sean válidos.
- Que no existan URLs literales de `script.google.com` fuera de `js/endpoints.js`.
- Que todas las redirecciones de `404.html` apunten a archivos existentes.
- Consistencia de versiones CDN (`Font Awesome` y `jspdf-autotable`).

También se ejecuta automáticamente en cada `push` / `pull_request` mediante `.github/workflows/validate.yml`.

---

## Control de acceso y modo colaboradores (`js/auth-config.js`)

El sistema maneja dos roles:
- **Modo Administrador / Maestro**: las 5 identidades maestras (guardadas como doble hash `[h1, h2]` en `MASTER_IDENTITY_HASHES` para no exponerlas en texto plano) tienen acceso completo a todos los menús y campos editables.
- **Modo Colaborador (Google Sheets)**: autentica al personal activo contra `PIBRISA_ENDPOINTS.AUTH_COLABORADORES` (primer ingreso con datos personales y creación de contraseña, inicio de sesión con contraseña y validación silenciosa de sesión en segundo plano).

### Activar o desactivar el acceso de colaboradores
1. Abre `js/auth-config.js`.
2. Cambia la línea del interruptor principal:
   ```js
   ALLOW_COLLABORATOR_LOGIN: false, // Cambia a true para habilitar colaboradores
   ```
3. Personaliza las páginas visibles para colaboradores editando el arreglo `COLLABORATOR_ALLOWED_PATHS` (cualquier ruta que no esté en esa lista se oculta automáticamente en los menús y bloquea el acceso directo).
4. Si deseas agregar una nueva identidad maestra, abre la consola del navegador en la app, ejecuta `window.PibrisaAuth.hashIdentidad('0000-0000-00000')` y agrega el par `[h1, h2]` a `MASTER_IDENTITY_HASHES`.
5. Sube el cambio e incrementa la versión en `sw-index.js` para que los teléfonos actualicen la copia local.

---

## Cómo actualizar URLs de Google Apps Script (`js/endpoints.js`)

Los **43 endpoints** de Google Apps Script están centralizados en un único archivo:

```text
js/endpoints.js  →  window.PIBRISA_ENDPOINTS
```

Cuando vuelvas a implementar (redeploy) un Apps Script con una nueva URL:
1. Abre `js/endpoints.js`.
2. Reemplaza únicamente la URL de la clave correspondiente (ordenadas de la A a la Z).
3. Ejecuta `npm run validate` y sube el cambio.

---

## Cómo actualizar la versión de caché (`sw-index.js`)

Si modificas `index.html`, `login.html`, `js/auth-config.js`, `js/endpoints.js`, `js/pibrisa-core.js` o `css/menu-page.css` y necesitas que los teléfonos actualicen la copia guardada:

1. Abre `sw-index.js`.
2. Incrementa el número en la línea:
   ```js
   const CACHE_NAME_INDEX = 'pibrisa-index-v1.6.0';
   ```
   *(Por ejemplo, a `v1.6.1` o `v1.7.0`.)*

Al recargar, el Service Worker eliminará las versiones anteriores del shell automáticamente.

---

## Redirecciones de enlaces antiguos (`404.html`)

Tras la reorganización de carpetas y el renombrado de `Descarga de Formatos.html` → `Lista de Asistencia.html`, **`404.html`** intercepta URLs anteriores (incluidos códigos QR impresos y enlaces compartidos por WhatsApp) y redirige automáticamente a la ubicación actual, conservando parámetros (`?query`) y anclas (`#hash`). Funciona tanto en GitHub Pages (`/CCG/...`) como en raíz (`/...`).

> **Nota sobre archivos multimedia:** No cambies el nombre de los archivos dentro de `Imágenes/` ni de `Presentaciones/`, ya que son referenciados directamente desde hojas de cálculo de Google Sheets y por el visor de presentaciones.

---

## Utilidades compartidas (`js/pibrisa-core.js`)

- **`PibrisaAuth`**: manejo de sesión en IndexedDB con respaldo en `localStorage` y `requireSession()` para proteger los menús y módulos internos (dejando públicos los accesos de QR y autogestión).
- **`PibrisaDate`**: manejo de fechas nativo en hora de Honduras (`America/Tegucigalpa`, UTC-6) sin librerías externas.
- **`PibrisaNet`**: timeout automático (`AbortController`: 25 s en `GET`, 60 s en `POST`) en llamadas a Google Apps Script para evitar pantallas de carga congeladas en mala señal.
- **`PibrisaCache`**: caché *stale-while-revalidate* (`fetchJSON`) para consultas `GET` de solo lectura a Apps Script.
- **`PibrisaSec`**: sanitización `escapeHtml` y `safeUrl` para prevenir inyección XSS al mostrar texto proveniente de Google Sheets.
- **`PibrisaDraft`**: autoguardado temporal de borradores locales en formularios largos con recuperación al volver a abrir la página.

### Nota de seguridad

El inicio de sesión se mantiene del lado del cliente para conservar la compatibilidad directa y gratuita con **GitHub Pages** (sitio estático sin backend). Si en el futuro necesitas control de acceso estricto por usuario/rol desde servidor, se recomienda validar tokens directamente en cada Google Apps Script o migrar la autenticación a un servicio dedicado (por ejemplo, Firebase Authentication).
