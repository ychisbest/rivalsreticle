export const ALLOWED_EVENTS = new Set([
  'page_view',
  'primary_action',
  'first_result',
  'task_complete',
  'repeat_action',
  'validation_error',
  'recovery_success',
]);

const BOT_UA_RE =
  /bot|crawler|spider|headless|lighthouse|pagespeed|curl|wget|python-requests|go-http-client|bytespider|gptbot|claudebot|bingpreview|slurp|duckduckbot|yandex|baiduspider|semrush|ahrefs|mj12bot|dotbot|petalbot/i;

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

export interface RawEventInput {
  visitor_id?: unknown;
  event?: unknown;
  is_test?: unknown;
  is_default?: unknown;
  device?: unknown;
  path?: unknown;
  meta?: unknown;
}

export interface CleanEvent {
  ts_utc: string;
  visitor_id: string;
  event: string;
  is_bot: number;
  is_test: number;
  is_default: number;
  device: 'mobile' | 'desktop';
  path: string;
  meta_json: string;
}

export function isBotUserAgent(ua: string | null | undefined): boolean {
  if (!ua || ua.trim().length < 8) return true;
  return BOT_UA_RE.test(ua);
}

export function sanitizeString(val: unknown, maxLen = 80): string {
  if (typeof val !== 'string') return '';
  return val.replace(EMAIL_RE, '[redacted]').replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

export function sanitizeMeta(raw: unknown): Record<string, string | number | boolean> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const allowedKeys = new Set(['tab', 'action', 'reason', 'count']);
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!allowedKeys.has(k)) continue;
    if (typeof v === 'string') out[k] = sanitizeString(v, 64);
    else if (typeof v === 'number' && Number.isFinite(v)) out[k] = Math.round(v * 100) / 100;
    else if (typeof v === 'boolean') out[k] = v;
  }
  return out;
}

export function sanitizePath(raw: unknown): string {
  const s = sanitizeString(raw, 120);
  if (!s.startsWith('/')) return '/';
  const clean = s.split('?')[0].split('#')[0];
  return /^\/[a-z0-9/_-]*$/i.test(clean) ? clean : '/';
}

export function normalizeEvent(
  input: RawEventInput,
  ua: string | null | undefined,
  nowIso = new Date().toISOString(),
): CleanEvent | null {
  const event = typeof input.event === 'string' ? input.event.trim() : '';
  if (!ALLOWED_EVENTS.has(event)) return null;

  const vid = typeof input.visitor_id === 'string' ? input.visitor_id.trim() : '';
  if (!/^[a-zA-Z0-9_-]{8,48}$/.test(vid)) return null;

  const device = input.device === 'mobile' ? 'mobile' : 'desktop';
  const is_bot = isBotUserAgent(ua) ? 1 : 0;
  const is_test = input.is_test === true || input.is_test === 1 ? 1 : 0;
  const is_default = input.is_default === true || input.is_default === 1 ? 1 : 0;

  return {
    ts_utc: nowIso,
    visitor_id: vid,
    event,
    is_bot,
    is_test,
    is_default,
    device,
    path: sanitizePath(input.path),
    meta_json: JSON.stringify(sanitizeMeta(input.meta)),
  };
}
