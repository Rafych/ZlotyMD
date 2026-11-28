/* Złoty MD — Service Worker (offline support)
 * Локальные файлы и CDN-ресурсы (marked, KaTeX, Mermaid, highlight.js, jsPDF, html2canvas, svg2pdf.js, HarfBuzz, шрифты) кэшируются
 * (docx для экспорта в DOCX, mammoth/fflate/pdf.js для открытия DOCX и PDF — с jsDelivr при первом использовании)
 * при установке и при использовании, поэтому редактор работает без сети.
 * При изменении файлов приложения увеличьте CACHE_VERSION. */
const CACHE_VERSION = 'zmd-v84';
const CACHE = CACHE_VERSION;

const LOCAL_ASSETS = [
  './',
  'ZlotyMD.html',
  'index.html',
  'css/styles.css',
  'js/render.js',
  'js/ai-prompt.js',
  'js/app.js',
  'js/export-formats.js',
  'js/import-formats.js',
  'js/encoding.js',
  'js/pdf-export.js',
  'js/pwa.js',
  // Языковые файлы (английский встроен в app.js). Новый язык: добавьте сюда lang/<код>.json и lang/<код>.js
  'lang/ru.json',
  'lang/ru.js',
  'lang/ja.json',
  'lang/ja.js',
  'lang/de.json',
  'lang/de.js',
  'lang/pl.json',
  'lang/pl.js',
  'lang/el.json',
  'lang/el.js',
  'lang/fr.json',
  'lang/fr.js',
  'lang/it.json',
  'lang/it.js',
  'lang/pt.json',
  'lang/pt.js',
  'lang/es.json',
  'lang/es.js',
  'lang/ro.json',
  'lang/ro.js',
  'lang/ko.json',
  'lang/ko.js',
  'lang/nl.json',
  'lang/nl.js',
  'lang/cs.json',
  'lang/cs.js',
  'lang/tr.json',
  'lang/tr.js',
  'lang/uk.json',
  'lang/uk.js',
  'lang/id.json',
  'lang/id.js',
  'lang/la.json',
  'lang/la.js',
  'manifest.webmanifest',
  'assets/favicon.svg',
  'assets/logo-wide.svg',
  'assets/logo-square.svg',
  'assets/square-icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png'
];

const CDN_SCRIPTS = [
  'https://cdnjs.cloudflare.com/ajax/libs/marked/9.1.6/marked.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/mermaid/10.6.1/mermaid.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.11.1/highlight.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.11.1/languages/latex.min.js',
  'https://cdn.jsdelivr.net/npm/@twemoji/api@17.0.3/dist/twemoji.min.js',
  // Экспорт в PDF (загружаются внутри скрытого iframe при создании PDF)
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/4.2.1/jspdf.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
  'https://cdn.jsdelivr.net/npm/svg2pdf.js@2.9.0/dist/svg2pdf.umd.min.js',
  'https://cdn.jsdelivr.net/npm/harfbuzzjs@0.4.12/hb.js',
  'https://cdn.jsdelivr.net/npm/harfbuzzjs@0.4.12/hbjs.js',
  'https://cdn.jsdelivr.net/npm/harfbuzzjs@0.4.12/hb.wasm'
];

// CSS, из которого дополнительно кэшируются файлы шрифтов (url(...))
const CDN_STYLES = [
  'https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.css',
  'https://fonts.googleapis.com/css2?family=Google+Sans:ital,opsz,wght@0,17..18,400..700;1,17..18,400..700&display=swap',
  'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&display=swap'
];
// CSS, который кэшируется без файлов шрифтов: у Noto Sans JP ~100 поднаборов глифов,
// они кэшируются по мере использования (fonts.gstatic.com — в CACHEABLE_HOSTS)
const CDN_STYLES_LAZY = [
  'https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400..700&display=swap',
  'https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400..700&display=swap'
];

const CACHEABLE_HOSTS = [
  'cdnjs.cloudflare.com',
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'cdn.jsdelivr.net' // TikZJax (~6 МБ) и circuitikz (~1,2 МБ) — кэшируются при первом использовании, не при установке
];

async function putSafe(cache, url, response) {
  if (response && (response.ok || response.type === 'opaque')) {
    await cache.put(url, response);
  }
}

async function precacheStyle(cache, cssUrl) {
  const res = await fetch(cssUrl);
  if (!res.ok) return;
  const text = await res.clone().text();
  await cache.put(cssUrl, res);
  // Файлы шрифтов: берём только woff2 (его выбирают все современные браузеры)
  const urls = new Set();
  const re = /url\(\s*['"]?([^'")]+)['"]?\s*\)/g;
  let m;
  while ((m = re.exec(text))) {
    const abs = new URL(m[1], cssUrl).href;
    if (/\.woff2(\?|#|$)/.test(abs) || abs.startsWith('https://fonts.gstatic.com/')) urls.add(abs);
  }
  await Promise.allSettled([...urls].map(async u => {
    const r = await fetch(u);
    await putSafe(cache, u, r);
  }));
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Локальные файлы обязательны
    await cache.addAll(LOCAL_ASSETS.map(u => new Request(u, { cache: 'reload' })));
    // Внешние ресурсы — по возможности (ошибка не отменяет установку)
    await Promise.allSettled([
      ...CDN_SCRIPTS.map(async u => putSafe(cache, u, await fetch(u))),
      ...CDN_STYLES.map(u => precacheStyle(cache, u)),
      ...CDN_STYLES_LAZY.map(async u => putSafe(cache, u, await fetch(u)))
    ]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('zmd-') && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  if (!sameOrigin && !CACHEABLE_HOSTS.includes(url.hostname)) return; // API ИИ и пр. — напрямую в сеть

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);

    // Страницы и файлы приложения: сначала сеть, при офлайне — кэш.
    // (Раньше был stale-while-revalidate: после обновления новая страница могла получить старый
    // styles.css из кэша, и раскладка ломалась — например, логотип выводился в исходном размере.)
    if (req.mode === 'navigate') {
      try {
        const res = await fetch(req, { cache: 'no-cache' });
        await putSafe(cache, req, res.clone());
        return res;
      } catch (e) {
        return (await cache.match(req, { ignoreSearch: true })) || (await cache.match('ZlotyMD.html')) || Response.error();
      }
    }

    // Версионированные CDN-ресурсы и шрифты: cache-first
    if (!sameOrigin) {
      const hit = await cache.match(req, { ignoreVary: true });
      if (hit) return hit;
      try {
        const res = await fetch(req);
        await putSafe(cache, req, res.clone());
        return res;
      } catch (e) {
        return Response.error();
      }
    }

    // Языковые файлы: сначала сеть (чтобы новые ключи перевода не отставали от кэша), при офлайне — кэш
    if (url.pathname.includes('/lang/')) {
      try {
        const res = await fetch(req, { cache: 'no-cache' });
        await putSafe(cache, req, res.clone());
        return res;
      } catch (e) {
        return (await cache.match(req, { ignoreSearch: true })) || Response.error();
      }
    }

    // Локальные файлы: сначала сеть (версии HTML, CSS и JS всегда совпадают), при офлайне — кэш
    try {
      const res = await fetch(req, { cache: 'no-cache' });
      await putSafe(cache, req, res.clone());
      return res;
    } catch (e) {
      return (await cache.match(req, { ignoreSearch: true })) || Response.error();
    }
  })());
});
