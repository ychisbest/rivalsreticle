const STORAGE_KEY = 'site_vid_v1';

function getVisitorId(): string {
  try {
    let vid = localStorage.getItem(STORAGE_KEY);
    if (!vid || !/^[a-zA-Z0-9_-]{8,48}$/.test(vid)) {
      const bytes = new Uint8Array(12);
      crypto.getRandomValues(bytes);
      vid = 'v_' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      localStorage.setItem(STORAGE_KEY, vid);
    }
    return vid;
  } catch {
    return 'v_ephemeral_0000';
  }
}

function isTestVisit(): boolean {
  if (typeof window === 'undefined') return true;
  const h = window.location.hostname;
  if (h === '127.0.0.1' || h === 'localhost' || h === '::1') return true;
  if (navigator.webdriver) return true;
  try {
    const q = new URLSearchParams(window.location.search);
    if (q.get('test') === '1' || q.get('qa') === '1') return true;
  } catch {
    /* ignore */
  }
  return false;
}

export function trackEvent(
  event:
    | 'page_view'
    | 'primary_action'
    | 'first_result'
    | 'task_complete'
    | 'repeat_action'
    | 'validation_error'
    | 'recovery_success',
  meta: Record<string, string | number | boolean> = {},
  isDefault = false,
): void {
  if (typeof window === 'undefined') return;
  const visitor = getVisitorId();
  if (visitor === 'v_ephemeral_0000') return;
  const payload = JSON.stringify({
    visitor_id: visitor,
    event,
    is_test: isTestVisit(),
    is_default: isDefault,
    device: window.innerWidth < 768 ? 'mobile' : 'desktop',
    path: window.location.pathname || '/',
    meta,
  });

  try {
    if (navigator.sendBeacon) {
      const blob = new Blob([payload], { type: 'application/json' });
      navigator.sendBeacon('/api/ev', blob);
      return;
    }
  } catch {
    /* fall through */
  }

  fetch('/api/ev', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: payload,
    keepalive: true,
  }).catch(() => {});
}
