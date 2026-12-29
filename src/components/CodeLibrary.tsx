import { useMemo, useRef, useState } from 'preact/hooks';
import { CROSSHAIR_PRESETS, type CrosshairPreset } from '../data/presets';
import { trackEvent } from '../lib/telemetry';
import ReticleThumb from './ReticleThumb';

const CATEGORIES = ['All', 'Pro Styles', 'Hitscan', 'Projectile', 'Spread', 'Minimal', 'Creative'] as const;

export default function CodeLibrary() {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyCountRef = useRef(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CROSSHAIR_PRESETS.filter((item) => {
      if (category !== 'All' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [category, query]);

  const handleCopy = async (preset: CrosshairPreset) => {
    try {
      await navigator.clipboard.writeText(preset.code);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = preset.code;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        /* ignore */
      }
      ta.remove();
    }
    setCopiedId(preset.id);
    setTimeout(() => setCopiedId((cur) => (cur === preset.id ? null : cur)), 1800);
    copyCountRef.current += 1;
    if (copyCountRef.current === 1) {
      trackEvent('primary_action', { action: 'library_copy' });
      trackEvent('first_result', { action: 'library_copy' });
      trackEvent('task_complete', { action: 'library_copy' });
    } else {
      trackEvent('repeat_action', { action: 'library_copy', count: copyCountRef.current });
    }
  };

  return (
    <div>
      <div class="library-toolbar">
        <div class="pill-row" style={{ marginBottom: 0 }}>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              class={`pill-btn${category === cat ? ' is-active' : ''}`}
              onClick={() => setCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
        <input
          type="search"
          class="search-input"
          placeholder="Search dot, cross, cyan, sniper..."
          value={query}
          onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
          aria-label="Search crosshair codes"
        />
      </div>

      <div class="honest-note">
        Native game geometry only: Marvel Rivals supports straight bars, circles, dots, and rotation angles. Curved heart overlays are not supported by the engine, so diamond and star presets below use honest 45-degree geometric approximations.
      </div>

      {filtered.length === 0 ? (
        <div class="empty-state">
          <p style={{ margin: '0 0 10px' }}>No presets matched your search.</p>
          <button
            type="button"
            class="btn btn-secondary"
            onClick={() => {
              setCategory('All');
              setQuery('');
            }}
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div class="catalog-grid">
          {filtered.map((preset, idx) => (
            <article key={preset.id} class="catalog-card">
              <div class="thumb-box-lg">
                <ReticleThumb code={preset.code} size={96} scale={0.96} />
              </div>

              <div class="card-top">
                <h2 class="card-title">{preset.name}</h2>
                <span class="role-pill">{preset.category}</span>
              </div>

              <p class="card-desc">{preset.description}</p>

              <div class="tag-row">
                {preset.tags.map((tag) => (
                  <span key={tag} class="tag-chip">{tag}</span>
                ))}
              </div>

              <code class="code-preview" title={preset.code}>
                {preset.code}
              </code>

              <div class="card-actions">
                <button
                  type="button"
                  class="btn btn-primary"
                  data-primary={idx === 0 ? 'true' : undefined}
                  onClick={() => handleCopy(preset)}
                >
                  {copiedId === preset.id ? 'Copied!' : 'Copy Code'}
                </button>
                <a
                  href={`/?code=${encodeURIComponent(preset.code)}&preset=${encodeURIComponent(preset.id)}`}
                  class="btn btn-secondary"
                >
                  Open in editor
                </a>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
