// www.amalficoastboatguide.com -> amalficoastboatguide.com (301), /api/viator/* -> Viator Partner API, everything else from ./site
const VIATOR = 'https://api.viator.com/partner';
const LANGS = { en: 'en-US', it: 'it-IT', es: 'es-ES', de: 'de-DE', fr: 'fr-FR' };
// Only the searches the site itself uses, so the endpoint cannot be used as an open proxy.
const QUERIES = new Set([
  'Capri boat tour from Positano', 'Capri boat tour from Amalfi', 'Capri boat tour from Sorrento',
  'Amalfi Coast boat tour from Sorrento', 'private boat tour Capri', 'private boat tour Amalfi Coast',
  'Positano sunset boat tour', 'Capri island boat tour Blue Grotto',
]);
const DAY = 86400;

function json(data, status = 200, maxAge = 0) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': maxAge ? `public, max-age=${maxAge}` : 'no-store' },
  });
}

async function viatorSearch(env, q, lang, count) {
  return fetch(`${VIATOR}/search/freetext`, {
    method: 'POST',
    headers: {
      'exp-api-key': env.VIATOR_API_KEY,
      Accept: 'application/json;version=2.0',
      'Accept-Language': LANGS[lang] || 'en-US',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      searchTerm: q, currency: 'EUR',
      searchTypes: [{ searchType: 'PRODUCTS', pagination: { start: 1, count } }],
    }),
  });
}

function pickImage(img) {
  const v = (img && img.variants) || [];
  const fit = v.filter((x) => x.width >= 480 && x.width <= 1200).sort((a, b) => b.width - a.width)[0];
  return fit || v.sort((a, b) => b.width - a.width)[0] || null;
}

async function viatorPhotos(request, env, url, ctx) {
  const q = url.searchParams.get('q') || '';
  const lang = LANGS[url.searchParams.get('lang')] ? url.searchParams.get('lang') : 'en';
  if (!QUERIES.has(q)) return json({ error: 'unknown query' }, 400);
  if (!env.VIATOR_API_KEY) return json({ photos: [] }, 200, 600);
  const cache = caches.default;
  const key = new Request(`https://cache.internal/viator?q=${encodeURIComponent(q)}&lang=${lang}`);
  const hit = await cache.match(key);
  if (hit) return hit;
  const r = await viatorSearch(env, q, lang, 6);
  if (!r.ok) return json({ photos: [], status: r.status }, 200, 600);
  const data = await r.json();
  const products = ((data.products && data.products.results) || []);
  const photos = [];
  for (const p of products) {
    const imgs = (p.images || []).filter((i) => !i.isCover).concat((p.images || []).filter((i) => i.isCover));
    for (const i of imgs.slice(0, 2)) {
      const v = pickImage(i);
      if (v && v.url) photos.push({ src: v.url, w: v.width, h: v.height, url: p.productUrl || '', title: p.title || '' });
    }
    if (photos.length >= 6) break;
  }
  const res = json({ photos: photos.slice(0, 6) }, 200, DAY);
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

async function viatorStatus(env) {
  if (!env.VIATOR_API_KEY) return json({ ok: false, reason: 'no key' });
  const r = await viatorSearch(env, 'Capri boat tour from Positano', 'en', 1);
  return json({ ok: r.ok, status: r.status });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.hostname === 'www.amalficoastboatguide.com') {
      url.hostname = 'amalficoastboatguide.com';
      url.protocol = 'https:';
      return Response.redirect(url.toString(), 301);
    }
    try {
      if (url.pathname === '/api/viator/photos') return await viatorPhotos(request, env, url, ctx);
      if (url.pathname === '/api/viator/status') return await viatorStatus(env);
    } catch (e) {
      return json({ photos: [], error: 'upstream' }, 200, 300);
    }
    return env.ASSETS.fetch(request);
  },
};
