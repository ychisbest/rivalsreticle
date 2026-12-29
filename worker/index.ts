import { normalizeEvent } from '../src/lib/analyticsCore';

export interface Env {
  ASSETS: Fetcher;
  DB?: D1Database;
  ANALYTICS_READ_TOKEN?: string;
}

const ipHits = new Map<string, { count: number; resetAt: number }>();
let schemaReady = false;

function checkRateLimit(ip: string, limit = 90, windowMs = 60_000): boolean {
  const now = Date.now();
  const entry = ipHits.get(ip);
  if (!entry || entry.resetAt <= now) {
    ipHits.set(ip, { count: 1, resetAt: now + windowMs });
    if (ipHits.size > 4000) ipHits.clear();
    return true;
  }
  if (entry.count >= limit) return false;
  entry.count += 1;
  return true;
}

async function ensureSchema(db: D1Database): Promise<void> {
  if (schemaReady) return;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS site_review_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ts_utc TEXT NOT NULL,
      visitor_id TEXT NOT NULL,
      event TEXT NOT NULL,
      is_bot INTEGER NOT NULL DEFAULT 0,
      is_test INTEGER NOT NULL DEFAULT 0,
      is_default INTEGER NOT NULL DEFAULT 0,
      device TEXT NOT NULL DEFAULT 'desktop',
      path TEXT NOT NULL DEFAULT '/',
      meta_json TEXT NOT NULL DEFAULT '{}'
    )`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_site_review_events_ts ON site_review_events (ts_utc)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS analytics_daily_snapshots (
      day_utc TEXT PRIMARY KEY,
      payload_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`),
  ]);
  schemaReady = true;
}

function jsonResponse(data: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

function utcDayOffset(daysAgo: number): string {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

async function computeDayRollup(db: D1Database, dayUtc: string) {
  const start = `${dayUtc}T00:00:00.000Z`;
  const nextDate = new Date(`${dayUtc}T00:00:00.000Z`);
  nextDate.setUTCDate(nextDate.getUTCDate() + 1);
  const end = nextDate.toISOString();

  const row = await db
    .prepare(
      `WITH clean AS (
        SELECT visitor_id, event, device FROM site_review_events
        WHERE ts_utc >= ?1 AND ts_utc < ?2
          AND is_bot = 0 AND is_test = 0 AND is_default = 0
          AND visitor_id IS NOT NULL AND visitor_id <> ''
      ), people AS (
        SELECT visitor_id,
          MAX(event = 'page_view') AS seen,
          MAX(event = 'primary_action') AS acted,
          MAX(event = 'first_result') AS result,
          MAX(event = 'task_complete') AS complete,
          MAX(event = 'repeat_action') AS repeated,
          MAX(event = 'validation_error') AS errors,
          MAX(event = 'recovery_success') AS recovered
        FROM clean GROUP BY visitor_id
      )
      SELECT COUNT(*) AS users,
        COALESCE(SUM(acted), 0) AS "primary",
        COALESCE(SUM(result), 0) AS result,
        COALESCE(SUM(complete), 0) AS complete,
        COALESCE(SUM(repeated), 0) AS repeat,
        COALESCE(SUM(errors), 0) AS errors,
        COALESCE(SUM(recovered), 0) AS recovered
      FROM people WHERE seen = 1`,
    )
    .bind(start, end)
    .first<Record<string, number>>();

  const byDevice = await db
    .prepare(
      `WITH clean AS (
        SELECT visitor_id, event, device FROM site_review_events
        WHERE ts_utc >= ?1 AND ts_utc < ?2
          AND is_bot = 0 AND is_test = 0 AND is_default = 0
          AND visitor_id IS NOT NULL AND visitor_id <> ''
      ), people AS (
        SELECT device, visitor_id,
          MAX(event = 'page_view') AS seen,
          MAX(event = 'task_complete') AS complete
        FROM clean GROUP BY device, visitor_id
      )
      SELECT device, COUNT(*) AS users, COALESCE(SUM(complete), 0) AS complete
      FROM people WHERE seen = 1 GROUP BY device`,
    )
    .bind(start, end)
    .all<{ device: string; users: number; complete: number }>();

  return {
    day_utc: dayUtc,
    funnel: row ?? { users: 0, primary: 0, result: 0, complete: 0, repeat: 0, errors: 0, recovered: 0 },
    by_device: byDevice.results ?? [],
  };
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    // Non-D1 routes execute strictly BEFORE ensureSchema
    if (url.pathname === '/api/health') {
      return jsonResponse({ ok: true, service: 'rivalsreticle', ts: new Date().toISOString() });
    }

    if (url.pathname === '/api/ev' && request.method === 'POST') {
      if (!env.DB) return jsonResponse({ ok: false, error: 'db_unavailable' }, 503);
      const ip = request.headers.get('cf-connecting-ip') || 'unknown';
      if (!checkRateLimit(ip)) return jsonResponse({ ok: false, error: 'rate_limited' }, 429);

      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ ok: false, error: 'invalid_json' }, 400);
      }

      const clean = normalizeEvent((body ?? {}) as Record<string, unknown>, request.headers.get('user-agent'));
      if (!clean) return jsonResponse({ ok: false, error: 'invalid_event' }, 400);

      try {
        await ensureSchema(env.DB);
        await env.DB.prepare(
          `INSERT INTO site_review_events
           (ts_utc, visitor_id, event, is_bot, is_test, is_default, device, path, meta_json)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)`,
        )
          .bind(
            clean.ts_utc,
            clean.visitor_id,
            clean.event,
            clean.is_bot,
            clean.is_test,
            clean.is_default,
            clean.device,
            clean.path,
            clean.meta_json,
          )
          .run();
        return jsonResponse({ ok: true });
      } catch {
        return jsonResponse({ ok: false, error: 'storage_unavailable' }, 503);
      }
    }

    if (url.pathname === '/api/analytics/summary' && request.method === 'GET') {
      const auth = request.headers.get('authorization') || '';
      const expected = env.ANALYTICS_READ_TOKEN ? `Bearer ${env.ANALYTICS_READ_TOKEN}` : '';
      if (!expected || auth !== expected) {
        return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
      }
      if (!env.DB) return jsonResponse({ ok: false, error: 'db_unavailable' }, 503);

      const days = Math.min(30, Math.max(1, Number(url.searchParams.get('days') || '7') || 7));
      const fresh = url.searchParams.get('fresh') === '1';
      const cacheKey = new Request(`https://cache.rivalsreticle.com/summary?days=${days}`);
      const edgeCache = (caches as unknown as { default: Cache }).default;

      if (!fresh) {
        const cached = await edgeCache.match(cacheKey);
        if (cached) return cached;
      }

      try {
        await ensureSchema(env.DB);
        const todayUtc = utcDayOffset(0);
        const daily = [];
        for (let i = days - 1; i >= 0; i--) {
          const day = utcDayOffset(i);
          if (day < todayUtc) {
            const snap = await env.DB.prepare(
              `SELECT payload_json FROM analytics_daily_snapshots WHERE day_utc = ?1`,
            )
              .bind(day)
              .first<{ payload_json: string }>();
            if (snap?.payload_json) {
              daily.push(JSON.parse(snap.payload_json));
              continue;
            }
          }
          const computed = await computeDayRollup(env.DB, day);
          if (day < todayUtc) {
            ctx.waitUntil(
              env.DB.prepare(
                `INSERT OR REPLACE INTO analytics_daily_snapshots (day_utc, payload_json, updated_at) VALUES (?1, ?2, ?3)`,
              )
                .bind(day, JSON.stringify(computed), new Date().toISOString())
                .run(),
            );
          }
          daily.push(computed);
        }

        const resp = new Response(
          JSON.stringify({
            ok: true,
            days,
            dedup_scope: 'anonymous_localStorage_browser_id (excludes bots, tests, defaults)',
            generated_at: new Date().toISOString(),
            daily,
          }),
          {
            status: 200,
            headers: {
              'Content-Type': 'application/json; charset=utf-8',
              'Cache-Control': 'public, max-age=600',
            },
          },
        );
        ctx.waitUntil(edgeCache.put(cacheKey, resp.clone()));
        return resp;
      } catch {
        return jsonResponse({ ok: false, error: 'query_unavailable' }, 503);
      }
    }

    return env.ASSETS.fetch(request);
  },
};
