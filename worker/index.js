// www.amalficoastboatguide.com -> amalficoastboatguide.com (301), /api/viator/* -> Viator Partner API, everything else from ./site
const VIATOR = 'https://api.viator.com/partner';
const LANGS = { en: 'en-US', it: 'it-IT', es: 'es-ES', de: 'de-DE', fr: 'fr-FR' };
// Only the searches the site itself uses, so the endpoint cannot be used as an open proxy.
const QUERIES = new Set([
  'Capri boat tour from Positano', 'Capri boat tour from Amalfi', 'Capri boat tour from Sorrento',
  'Amalfi Coast boat tour from Sorrento', 'private boat tour Capri', 'private boat tour Amalfi Coast',
  'Positano sunset boat tour', 'Capri island boat tour Blue Grotto', 'Amalfi Coast yacht charter',
]);
const DAY = 86400;

function json(data, status = 200, maxAge = 0) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'X-Robots-Tag': 'noindex', 'Cache-Control': maxAge ? `public, max-age=${maxAge}` : 'no-store' },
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

// Real traveller reviews for one Viator tour that matches the card's search.
// Viator rules: reviews are Viator unique content, so they must not be indexed (robots.txt disallows /api/,
// responses carry X-Robots-Tag: noindex, the page loads them with JS only), and the provider must always be named.
// The rating summary comes from search (all access levels); review texts need /reviews/product (Full access):
// if Viator refuses it we still return the rating and an empty list.
function clip(t, n) {
  t = String(t || '').replace(/\s+/g, ' ').trim();
  if (t.length <= n) return t;
  const c = t.slice(0, n);
  return c.slice(0, Math.max(c.lastIndexOf(' '), n - 20)).replace(/[\s,.;:!-]+$/, '') + '…';
}

function viatorPost(env, path, lang, body) {
  return fetch(`${VIATOR}${path}`, {
    method: 'POST',
    headers: {
      'exp-api-key': env.VIATOR_API_KEY,
      Accept: 'application/json;version=2.0',
      'Accept-Language': LANGS[lang] || 'en-US',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
}

async function viatorReviews(request, env, url, ctx) {
  const q = url.searchParams.get('q') || '';
  const lang = LANGS[url.searchParams.get('lang')] ? url.searchParams.get('lang') : 'en';
  if (!QUERIES.has(q)) return json({ error: 'unknown query' }, 400);
  if (!env.VIATOR_API_KEY) return json({ product: null, reviews: [] }, 200, 600);
  const cache = caches.default;
  const key = new Request(`https://cache.internal/viator-reviews-v2?q=${encodeURIComponent(q)}&lang=${lang}`);
  const hit = await cache.match(key);
  if (hit) return hit;
  const r = await viatorSearch(env, q, lang, 5);
  if (!r.ok) return json({ product: null, reviews: [], status: r.status }, 200, 600);
  const data = await r.json();
  const products = ((data.products && data.products.results) || []).filter((p) => p.reviews && p.reviews.totalReviews > 0);
  // Of the 5 most relevant tours, the one with the most reviews.
  const p = products.slice().sort((a, b) => b.reviews.totalReviews - a.reviews.totalReviews)[0];
  if (!p) {
    const res = json({ product: null, reviews: [] }, 200, DAY);
    ctx.waitUntil(cache.put(key, res.clone()));
    return res;
  }
  const providers = [...new Set((p.reviews.sources || []).filter((x) => x.totalCount > 0).map((x) => x.provider))];
  const product = {
    title: p.title || '', url: p.productUrl || '',
    rating: Math.round((p.reviews.combinedAverageRating || 0) * 10) / 10,
    count: p.reviews.totalReviews, providers: providers.length ? providers : ['VIATOR'],
  };
  let reviews = [];
  let rstatus = 0;
  if (p.productCode) {
    const base = { productCode: p.productCode, count: 10, start: 1, provider: 'ALL', reviewsForNonPrimaryLocale: true, showMachineTranslated: true };
    let rr = await viatorPost(env, '/reviews/product', lang, { ...base, sortBy: 'MOST_HELPFUL_PER_LANGUAGE' });
    if (rr.status === 400) rr = await viatorPost(env, '/reviews/product', lang, { ...base, sortBy: 'MOST_RECENT' });
    rstatus = rr.status;
    if (rr.ok) {
      const rd = await rr.json();
      reviews = (rd.reviews || [])
        .filter((x) => x && x.text && x.rating)
        .slice(0, 3)
        .map((x) => ({
          name: clip(x.userName || '', 40), rating: x.rating, title: clip(x.title || '', 80), text: clip(x.text, 260),
          date: String(x.publishedDate || x.submissionDate || '').slice(0, 10), provider: x.provider || 'VIATOR',
          translated: !!x.machineTranslated,
        }));
    }
  }
  // Short cache while review texts are refused (e.g. Basic API access), so an upgrade shows up within the hour.
  const res = json({ product, reviews, rstatus }, 200, rstatus === 200 ? DAY : 3600);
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
      if (url.pathname === '/api/viator/reviews') return await viatorReviews(request, env, url, ctx);
      if (url.pathname === '/api/viator/status') return await viatorStatus(env);
    } catch (e) {
      return json({ photos: [], reviews: [], error: 'upstream' }, 200, 300);
    }
    return env.ASSETS.fetch(request);
  },
};
