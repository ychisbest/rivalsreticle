import { useMemo, useRef, useState } from 'preact/hooks';
import { HERO_PRESETS, type HeroPreset } from '../data/presets';
import { trackEvent } from '../lib/telemetry';
import ReticleThumb from './ReticleThumb';

const ROLES = ['All roles', 'Duelist', 'Vanguard', 'Strategist'] as const;
const WEAPONS = ['All weapons', 'Hitscan', 'Projectile', 'Shotgun', 'Beam', 'Melee'] as const;

export default function HeroPresets() {
  const [role, setRole] = useState<(typeof ROLES)[number]>('All roles');
  const [weapon, setWeapon] = useState<(typeof WEAPONS)[number]>('All weapons');
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyCountRef = useRef(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return HERO_PRESETS.filter((item) => {
      if (role !== 'All roles' && item.role !== role) return false;
      if (weapon !== 'All weapons' && item.weaponType !== weapon) return false;
      if (!q) return true;
      return (
        item.hero.toLowerCase().includes(q) ||
        item.role.toLowerCase().includes(q) ||
        item.weaponType.toLowerCase().includes(q) ||
        item.note.toLowerCase().includes(q)
      );
    });
  }, [role, weapon, query]);

  const handleCopy = async (preset: HeroPreset) => {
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
      trackEvent('primary_action', { action: 'hero_copy' });
      trackEvent('first_result', { action: 'hero_copy' });
      trackEvent('task_complete', { action: 'hero_copy' });
    } else {
      trackEvent('repeat_action', { action: 'hero_copy', count: copyCountRef.current });
    }
  };

  return (
    <div>
      <div class="library-toolbar">
        <div class="pill-row" style={{ marginBottom: 0 }}>
          {ROLES.map((r) => (
            <button
              key={r}
              type="button"
              class={`pill-btn${role === r ? ' is-active' : ''}`}
              onClick={() => setRole(r)}
            >
              {r}
            </button>
          ))}
        </div>

        <input
          type="search"
          class="search-input"
          placeholder="Search hero or weapon..."
          value={query}
          onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
          aria-label="Search hero presets"
        />
      </div>

      <div class="pill-row" style={{ marginBottom: '16px' }}>
        {WEAPONS.map((w) => (
          <button
            key={w}
            type="button"
            class={`mini-toggle${weapon === w ? ' is-active' : ''}`}
            onClick={() => setWeapon(w)}
          >
            {w}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div class="empty-state">
          <p style={{ margin: '0 0 10px' }}>No hero presets matched those filters.</p>
          <button
            type="button"
            class="btn btn-secondary"
            onClick={() => {
              setRole('All roles');
              setWeapon('All weapons');
              setQuery('');
            }}
          >
            Show all heroes
          </button>
        </div>
      ) : (
        <div class="catalog-grid">
          {filtered.map((item, idx) => (
            <article key={item.id} class="catalog-card">
              <div class="card-top">
                <div class="hero-badge-group">
                  <span class="monogram-badge" aria-hidden="true">{item.monogram}</span>
                  <div>
                    <h2 class="card-title">{item.hero}</h2>
                    <span class="preset-sub">{item.weaponType} · {item.difficulty}</span>
                  </div>
                </div>
                <span class={`role-pill role-${item.role.toLowerCase()}`}>{item.role}</span>
              </div>

              <div class="thumb-box-lg">
                <ReticleThumb code={item.code} size={96} scale={0.96} />
              </div>

              <p class="card-desc">{item.note}</p>

              <code class="code-preview" title={item.code}>
                {item.code}
              </code>

              <div class="card-actions">
                <button
                  type="button"
                  class="btn btn-primary"
                  data-primary={idx === 0 ? 'true' : undefined}
                  onClick={() => handleCopy(item)}
                >
                  {copiedId === item.id ? 'Copied!' : 'Copy Code'}
                </button>
                <a
                  href={`/?code=${encodeURIComponent(item.code)}&preset=${encodeURIComponent(item.id)}`}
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
