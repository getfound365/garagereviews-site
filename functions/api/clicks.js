// Click report for the dashboard (GET /api/clicks).
//
// ARCHITECTURE (rewritten Dec 28, 2026 — the old version died with
// "Too many API requests by single Worker invocation"):
// The old report read EVERY raw event in CLICK_KV with one KV get per
// event. Once stored events passed ~1,000, that exceeded the per-
// invocation subrequest limit and the endpoint 500'd permanently.
// New design: POST /api/click (click.js) maintains per-day aggregate
// keys (agg:<YYYY-MM-DD>) as events arrive, and this report only reads
// those few dozen aggregate keys and merges them. Raw events written
// before aggregates existed are folded in by a one-time backfill mode:
//   GET /api/clicks?backfill=1&prefix=c:&cursor=<c>&slice=<n>
// processes up to 300 raw keys per call into agg-bf:<day>:<slice> keys
// (only events older than BACKFILL_CUTOFF_MS, so live aggregates never
// double-count). This report merges agg: and agg-bf: keys.
//
// CTR definition (unchanged): per page = that page's clicks / that
// page's views; per link = the link's clicks / views of the pages
// where the link was clicked (denominator shown in the response).
// If CLICK_KV is not bound yet, answers {ok:false, error:"storage_not_bound"}.

const BACKFILL_CUTOFF_MS = 1798488600000; // Dec 28, 2026 20:10 UTC — deploy time of aggregate-maintaining click.js; events before this are backfill-only, events after it are in live agg: keys.

function emptyAgg() {
  return { views: 0, clicks: 0, byPage: {}, byLink: {}, byRetailer: {} };
}

function addEventToAgg(agg, e) {
  const p = e.p || '(unknown)';
  if (!agg.byPage[p]) agg.byPage[p] = { views: 0, clicks: 0 };
  if (e.t === 'v') {
    agg.views++;
    agg.byPage[p].views++;
  } else if (e.t === 'c') {
    agg.clicks++;
    agg.byPage[p].clicks++;
    const r = e.r || 'Other';
    if (!agg.byRetailer[r]) agg.byRetailer[r] = { clicks: 0 };
    agg.byRetailer[r].clicks++;
    const u = e.u || '(unknown)';
    if (!agg.byLink[u]) agg.byLink[u] = { retailer: r, clicks: 0, pages: {} };
    agg.byLink[u].clicks++;
    agg.byLink[u].pages[p] = (agg.byLink[u].pages[p] || 0) + 1;
  }
}

function mergeAgg(dst, src) {
  if (!src) return;
  dst.views += src.views || 0;
  dst.clicks += src.clicks || 0;
  for (const [p, v] of Object.entries(src.byPage || {})) {
    if (!dst.byPage[p]) dst.byPage[p] = { views: 0, clicks: 0 };
    dst.byPage[p].views += v.views || 0;
    dst.byPage[p].clicks += v.clicks || 0;
  }
  for (const [r, v] of Object.entries(src.byRetailer || {})) {
    if (!dst.byRetailer[r]) dst.byRetailer[r] = { clicks: 0 };
    dst.byRetailer[r].clicks += v.clicks || 0;
  }
  for (const [u, v] of Object.entries(src.byLink || {})) {
    if (!dst.byLink[u]) dst.byLink[u] = { retailer: v.retailer || 'Other', clicks: 0, pages: {} };
    dst.byLink[u].clicks += v.clicks || 0;
    for (const [p, n] of Object.entries(v.pages || {})) {
      dst.byLink[u].pages[p] = (dst.byLink[u].pages[p] || 0) + (n || 0);
    }
  }
}

async function readAggKey(kv, name) {
  try {
    const raw = await kv.get(name);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

async function listAllKeys(kv, prefix, limit) {
  const names = [];
  let cursor = undefined;
  let guard = 0;
  while (guard < 10) {
    guard++;
    const page = await kv.list({ prefix, limit: 1000, cursor });
    for (const k of page.keys) names.push(k.name);
    if (limit && names.length >= limit) break;
    if (page.list_complete || !page.cursor) break;
    cursor = page.cursor;
  }
  return names;
}

async function handleBackfill(kv, url) {
  const prefix = url.searchParams.get('prefix') === 'v:' ? 'v:' : 'c:';
  const slice = (url.searchParams.get('slice') || '0').replace(/[^0-9]/g, '') || '0';
  const startCursor = url.searchParams.get('cursor') || undefined;
  const BATCH = 300;
  const page = await kv.list({ prefix, limit: BATCH, cursor: startCursor });
  const perDay = {}; // day -> agg
  let processed = 0;
  let skippedNew = 0;
  for (let i = 0; i < page.keys.length; i += 100) {
    const chunk = page.keys.slice(i, i + 100);
    const vals = await Promise.all(chunk.map(async (k) => {
      try {
        const raw = await kv.get(k.name);
        return raw ? JSON.parse(raw) : null;
      } catch (e) {
        return null;
      }
    }));
    for (const v of vals) {
      if (!v || (v.t !== 'c' && v.t !== 'v')) continue;
      const ts = Number(v.ts);
      if (!Number.isFinite(ts)) continue;
      if (ts >= BACKFILL_CUTOFF_MS) { skippedNew++; continue; }
      const day = new Date(ts).toISOString().slice(0, 10);
      if (!perDay[day]) perDay[day] = emptyAgg();
      addEventToAgg(perDay[day], v);
      processed++;
    }
  }
  const written = [];
  for (const [day, agg] of Object.entries(perDay)) {
    const key = 'agg-bf:' + day + ':' + prefix.replace(':', '') + slice;
    await kv.put(key, JSON.stringify(agg));
    written.push(key);
  }
  return {
    ok: true, mode: 'backfill', prefix, slice,
    keysSeen: page.keys.length, processed, skippedNew,
    written,
    nextCursor: page.list_complete ? null : page.cursor,
    listComplete: !!page.list_complete,
  };
}

async function handleReport(kv) {
  const dayAggs = {}; // day -> agg (live agg: and backfill agg-bf: merged)
  const aggNames = [
    ...(await listAllKeys(kv, 'agg:')),
    ...(await listAllKeys(kv, 'agg-bf:')),
  ];
  for (const name of aggNames) {
    const m = name.match(/^agg(?:-bf)?:(\d{4}-\d{2}-\d{2})/);
    if (!m) continue;
    const day = m[1];
    if (!dayAggs[day]) dayAggs[day] = emptyAgg();
    mergeAgg(dayAggs[day], await readAggKey(kv, name));
  }

  const total = emptyAgg();
  for (const agg of Object.values(dayAggs)) mergeAgg(total, agg);

  const now = Date.now();
  const dayMs = 86400000;
  const startOfToday = new Date(); startOfToday.setHours(0, 0, 0, 0);
  const todayStart = startOfToday.getTime();
  const sumDays = (fromTs) => {
    let views = 0, clicks = 0;
    for (const [day, agg] of Object.entries(dayAggs)) {
      const dayStart = Date.parse(day + 'T00:00:00Z');
      if (Number.isFinite(dayStart) && dayStart + dayMs > fromTs) { views += agg.views; clicks += agg.clicks; }
    }
    return { views, clicks };
  };
  const clicksToday = sumDays(todayStart).clicks;
  const clicks7d = sumDays(now - 7 * dayMs).clicks;
  const clicks30d = sumDays(now - 30 * dayMs).clicks;

  const days = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now - i * dayMs);
    const k = d.toISOString().slice(0, 10);
    const row = dayAggs[k] || { views: 0, clicks: 0 };
    days.push({ date: k, views: row.views, clicks: row.clicks });
  }

  const byPage = total.byPage;
  const pageRows = Object.entries(byPage).map(([path, v]) => ({
    page: path, views: v.views, clicks: v.clicks,
    ctr: v.views ? +(v.clicks / v.views).toFixed(4) : null,
  })).sort((a, b) => b.clicks - a.clicks || b.views - a.views);

  const linkRows = Object.entries(total.byLink).map(([url, v]) => {
    const pages = Object.keys(v.pages);
    const denomViews = pages.reduce((sum, p) => sum + (byPage[p] ? byPage[p].views : 0), 0);
    return {
      url, retailer: v.retailer, clicks: v.clicks, pages,
      viewsOnPages: denomViews,
      ctr: denomViews ? +(v.clicks / denomViews).toFixed(4) : null,
    };
  }).sort((a, b) => b.clicks - a.clicks);

  const retailerRows = Object.entries(total.byRetailer).map(([retailer, v]) => ({ retailer, clicks: v.clicks }))
    .sort((a, b) => b.clicks - a.clicks);

  return {
    ok: true,
    generatedAt: new Date(now).toISOString(),
    eventsRead: total.views + total.clicks,
    totals: {
      clicks: total.clicks, views: total.views,
      ctr: total.views ? +(total.clicks / total.views).toFixed(4) : null,
      clicksToday, clicks7d, clicks30d,
    },
    byRetailer: retailerRows,
    byPage: pageRows,
    byLink: linkRows,
    byDay: days,
  };
}

export async function onRequest(context) {
  const { request, env } = context;
  const json = (obj, status) => new Response(JSON.stringify(obj), { status: status || 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  try {
    if (request.method !== 'GET') return json({ ok: false, error: 'method_not_allowed' }, 405);
    if (!env.CLICK_KV) return json({ ok: false, error: 'storage_not_bound' }, 200);
    const url = new URL(request.url);
    if (url.searchParams.get('backfill') === '1') {
      return json(await handleBackfill(env.CLICK_KV, url));
    }
    return json(await handleReport(env.CLICK_KV));
  } catch (e) {
    return json({ ok: false, error: 'exception', detail: String((e && e.message) || e) }, 200);
  }
}
