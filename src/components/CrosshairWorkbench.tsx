import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { CROSSHAIR_PRESETS, type CrosshairPreset } from '../data/presets';
import type { ReticleConfig } from '../lib/reticleCodec';
import {
  COLOR_SWATCHES,
  RETICLE_TYPES,
  cloneReticle,
  createDefaultReticle,
  encodeReticle,
  getEffectiveHex,
  getReticleSummary,
  hexToRgbTuple,
  parseReticle,
  setUnifiedColor,
  setUnifiedDot,
  setUnifiedWidth,
} from '../lib/reticleCodec';
import { trackEvent } from '../lib/telemetry';
import RangeCanvas, { type ArenaBackdrop } from './RangeCanvas';
import ReticleThumb from './ReticleThumb';

const STYLE_FILTERS = ['All Styles', 'Hitscan', 'Projectile', 'Spread', 'Minimal', 'Creative'] as const;
type StyleFilter = (typeof STYLE_FILTERS)[number];

const SEGMENT_TYPES = [
  { id: 2, label: 'Crosshair' },
  { id: 3, label: 'Dot' },
  { id: 1, label: 'Circle' },
  { id: 4, label: 'Hybrid' },
];

export default function CrosshairWorkbench() {
  const [config, setConfig] = useState<ReticleConfig>(() => createDefaultReticle());
  const [codeInput, setCodeInput] = useState<string>(() => encodeReticle(createDefaultReticle()));
  const [activePresetId, setActivePresetId] = useState<string>('amber-pro-cross');
  const [styleFilter, setStyleFilter] = useState<StyleFilter>('All Styles');
  const [backdrop, setBackdrop] = useState<ArenaBackdrop>('dark');
  const [movingTargets, setMovingTargets] = useState<boolean>(false);
  const [lockedCenter, setLockedCenter] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  // Denoised funnel flags so defaults never inflate primary_action
  const funnelRef = useRef({
    primarySent: false,
    firstResultSent: false,
    copyCount: 0,
    hadError: false,
  });

  const markPrimary = useCallback((action: string) => {
    if (!funnelRef.current.primarySent) {
      funnelRef.current.primarySent = true;
      trackEvent('primary_action', { action });
    }
  }, []);

  const markFirstResult = useCallback((action: string) => {
    if (!funnelRef.current.firstResultSent) {
      funnelRef.current.firstResultSent = true;
      trackEvent('first_result', { action });
    }
  }, []);

  // Load preset or code from URL query (?code=...&preset=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const presetParam = params.get('preset');
    const codeParam = params.get('code');

    if (codeParam) {
      const parsed = parseReticle(codeParam);
      if (parsed.ok) {
        setConfig(parsed.config);
        setCodeInput(encodeReticle(parsed.config));
        setActivePresetId(presetParam || 'custom');
        setStatusMsg({ kind: 'ok', text: 'Loaded reticle code into the firing range.' });
      }
    } else if (presetParam) {
      const match = CROSSHAIR_PRESETS.find((p) => p.id === presetParam);
      if (match) {
        const parsed = parseReticle(match.code);
        if (parsed.ok) {
          setConfig(parsed.config);
          setCodeInput(encodeReticle(parsed.config));
          setActivePresetId(match.id);
        }
      }
    }
  }, []);

  const encodedCode = useMemo(() => encodeReticle(config), [config]);
  const activeHex = useMemo(() => getEffectiveHex(config).toLowerCase(), [config]);
  const dotEnabled =
    config.reticleType === 3 ||
    (config.widths[3] > 0 && config.opacities[3] > 0 && config.visibilities[3] > 0);

  const applyConfig = useCallback(
    (next: ReticleConfig, action: string, presetId = 'custom') => {
      setConfig(next);
      setCodeInput(encodeReticle(next));
      setActivePresetId(presetId);
      setStatusMsg(null);
      markPrimary(action);
      markFirstResult(action);
      if (funnelRef.current.hadError) {
        funnelRef.current.hadError = false;
        trackEvent('recovery_success', { action });
      }
    },
    [markPrimary, markFirstResult],
  );

  const handleLoadPreset = (preset: CrosshairPreset) => {
    const parsed = parseReticle(preset.code);
    if (!parsed.ok) return;
    applyConfig(parsed.config, 'preset_load', preset.id);
    if (funnelRef.current.primarySent) {
      trackEvent('repeat_action', { action: 'preset_load' });
    }
    setStatusMsg({ kind: 'ok', text: `Loaded ${preset.name}.` });
  };

  const handlePasteImport = (raw?: string) => {
    const text = (raw ?? codeInput).trim();
    const parsed = parseReticle(text);
    if (!parsed.ok) {
      funnelRef.current.hadError = true;
      setStatusMsg({ kind: 'error', text: parsed.error });
      trackEvent('validation_error', { reason: 'invalid_code' });
      return;
    }
    const normalized = encodeReticle(parsed.config);
    setConfig(parsed.config);
    setCodeInput(normalized);
    setActivePresetId('custom');
    setStatusMsg({ kind: 'ok', text: 'Import code decoded. Every slider is now synced.' });
    markPrimary('code_import');
    markFirstResult('code_import');
    if (funnelRef.current.hadError) {
      funnelRef.current.hadError = false;
      trackEvent('recovery_success', { action: 'code_import' });
    }
  };

  const handlePasteButton = async () => {
    const typed = codeInput.trim();
    // If the user already typed or pasted a new string in the box, decode it directly.
    if (typed && typed !== encodedCode) {
      handlePasteImport(typed);
      return;
    }
    try {
      if (navigator.clipboard?.readText) {
        const clip = await navigator.clipboard.readText();
        if (clip && clip.trim()) {
          setCodeInput(clip.trim());
          handlePasteImport(clip.trim());
          return;
        }
      }
    } catch {
      /* fallback to current textarea input */
    }
    handlePasteImport(typed);
  };

  const handleCopy = async () => {
    const value = encodedCode;
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      const ta = document.createElement('textarea');
      ta.value = value;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        ok = document.execCommand('copy');
      } catch {
        ok = false;
      }
      ta.remove();
    }

    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
    setStatusMsg({
      kind: 'ok',
      text: ok ? 'Code copied. Paste inside Marvel Rivals Reticle Import Save.' : 'Select the code box and press Ctrl/Cmd+C.',
    });
    markPrimary('code_copy');
    markFirstResult('code_copy');
    funnelRef.current.copyCount += 1;
    if (funnelRef.current.copyCount === 1) {
      trackEvent('task_complete', { action: 'code_copy' });
    } else {
      trackEvent('repeat_action', { action: 'code_copy', count: funnelRef.current.copyCount });
    }
  };

  const handleReset = () => {
    const def = createDefaultReticle();
    setConfig(def);
    setCodeInput(encodeReticle(def));
    setActivePresetId('amber-pro-cross');
    setStatusMsg({ kind: 'ok', text: 'Reset to Amber Gold Pro defaults.' });
    if (funnelRef.current.hadError) {
      funnelRef.current.hadError = false;
      trackEvent('recovery_success', { action: 'reset' });
    }
  };

  const visibleStripPresets = useMemo(() => {
    if (styleFilter === 'All Styles') {
      return CROSSHAIR_PRESETS.filter((p) => p.featured).slice(0, 4);
    }
    return CROSSHAIR_PRESETS.filter((p) => p.category === styleFilter).slice(0, 4);
  }, [styleFilter]);

  const sliderPct = (value: number, min: number, max: number) =>
    `${Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100))}%`;

  const currentTypeLabel =
    RETICLE_TYPES.find((t) => t.id === config.reticleType)?.shortLabel ?? 'Crosshair';

  const handleFirstFire = useCallback(() => {
    markPrimary('fire_test');
    markFirstResult('fire_test');
  }, [markPrimary, markFirstResult]);

  return (
    <div>
      {/* Filter pill bar mirroring Concept D */}
      <div class="pill-row" role="tablist" aria-label="Reticle style filter">
        {STYLE_FILTERS.map((filter) => (
          <button
            key={filter}
            type="button"
            class={`pill-btn${styleFilter === filter ? ' is-active' : ''}`}
            onClick={() => setStyleFilter(filter)}
            role="tab"
            aria-selected={styleFilter === filter}
          >
            {filter}
          </button>
        ))}
        <a href="/crosshair-codes/" class="pill-btn">
          All 18 Codes →
        </a>
      </div>

      {/* Main Split Workbench */}
      <div class="workbench-grid">
        {/* Left: Live 60FPS Firing Range Preview */}
        <section class="panel" aria-label="Interactive firing range">
          <div class="panel-header">
            <h2 class="panel-title">Interactive Range Preview</h2>
            <div class="panel-controls-inline">
              <button
                type="button"
                class={`mini-toggle${movingTargets ? ' is-active' : ''}`}
                onClick={() => {
                  setMovingTargets((v) => !v);
                  markPrimary('range_switch');
                }}
                aria-pressed={movingTargets}
              >
                {movingTargets ? 'Moving Targets' : 'Static Target'}
              </button>
              <button
                type="button"
                class={`mini-toggle${lockedCenter ? ' is-active' : ''}`}
                onClick={() => {
                  setLockedCenter((v) => !v);
                  markPrimary('range_switch');
                }}
                aria-pressed={lockedCenter}
              >
                {lockedCenter ? 'Center Locked' : 'Free Aim'}
              </button>
            </div>
          </div>

          <RangeCanvas
            config={config}
            backdrop={backdrop}
            movingTargets={movingTargets}
            lockedCenter={lockedCenter}
            onBackdropChange={(next) => {
              setBackdrop(next);
              markPrimary('range_switch');
            }}
            onFirstFire={handleFirstFire}
          />

          {/* Compact mobile Copy Code bar directly under range canvas so [data-primary] sits above 375x667 fold */}
          <div class="mobile-quick-copy">
            <span class="tag-chip" style={{ fontFamily: 'var(--font-mono)' }}>
              {getReticleSummary(config)}
            </span>
            <button
              type="button"
              class="btn btn-primary"
              data-primary="true"
              onClick={handleCopy}
            >
              {copied ? 'Copied!' : 'Copy Code'}
            </button>
          </div>

          <div class="range-hint">
            <span>Move mouse to aim · Left-click or hold to test firing spread</span>
            <span>
              Preset: <strong style={{ color: 'var(--text-primary)' }}>{currentTypeLabel}</strong> ·{' '}
              {config.animation >= 0.5 ? 'Dynamic bloom' : 'Static reticle'}
            </span>
          </div>
        </section>

        {/* Right: Pro Reticle Tuning Panel */}
        <section class="panel tuning-panel" aria-label="Pro reticle tuning">
          <div class="panel-header" style={{ marginBottom: '2px' }}>
            <h2 class="panel-title">Pro Reticle Tuning</h2>
            <button
              type="button"
              class="mini-toggle"
              onClick={() => {
                const next = cloneReticle(config);
                next.animation = next.animation >= 0.5 ? 0 : 1;
                applyConfig(next, 'toggle_animation');
              }}
              aria-pressed={config.animation >= 0.5}
            >
              {config.animation >= 0.5 ? 'Dynamic: On' : 'Dynamic: Off'}
            </button>
          </div>

          <div class="segment-control" role="group" aria-label="Reticle type">
            {SEGMENT_TYPES.map((seg) => (
              <button
                key={seg.id}
                type="button"
                class={`segment-btn${config.reticleType === seg.id ? ' is-active' : ''}`}
                onClick={() => {
                  const next = cloneReticle(config);
                  next.reticleType = seg.id;
                  if (seg.id === 3) {
                    next.widths[3] = Math.max(8, next.widths[3] || 10);
                    next.opacities[3] = 100;
                    next.visibilities[3] = 100;
                  }
                  applyConfig(next, 'change_type');
                }}
                aria-pressed={config.reticleType === seg.id}
              >
                {seg.label}
              </button>
            ))}
          </div>

          <div class="control-group">
            <label class="slider-row">
              <span class="slider-label">Width</span>
              <input
                type="range"
                class="gold-slider"
                min="0"
                max="24"
                step="0.5"
                value={config.reticleType === 3 ? config.widths[3] : config.widths[1]}
                style={{
                  '--pct': sliderPct(
                    config.reticleType === 3 ? config.widths[3] : config.widths[1],
                    0,
                    24,
                  ),
                }}
                onInput={(e) => {
                  const val = Number((e.target as HTMLInputElement).value);
                  applyConfig(setUnifiedWidth(config, val), 'tune_width');
                }}
              />
              <span class="slider-value">
                {(config.reticleType === 3 ? config.widths[3] : config.widths[1]).toFixed(1)}
              </span>
            </label>

            <label class="slider-row">
              <span class="slider-label">Length</span>
              <input
                type="range"
                class="gold-slider"
                min="0"
                max="40"
                step="1"
                value={config.length}
                style={{ '--pct': sliderPct(config.length, 0, 40) }}
                onInput={(e) => {
                  const next = cloneReticle(config);
                  next.length = Number((e.target as HTMLInputElement).value);
                  applyConfig(next, 'tune_length');
                }}
              />
              <span class="slider-value">{config.length.toFixed(1)}</span>
            </label>

            <label class="slider-row">
              <span class="slider-label">Center Gap</span>
              <input
                type="range"
                class="gold-slider"
                min="0"
                max="40"
                step="1"
                value={config.gaps[1]}
                style={{ '--pct': sliderPct(config.gaps[1], 0, 40) }}
                onInput={(e) => {
                  const val = Number((e.target as HTMLInputElement).value);
                  const next = cloneReticle(config);
                  next.gaps[0] = val;
                  next.gaps[1] = val;
                  next.gaps[2] = Math.max(val + 6, Math.round(val * 1.4));
                  applyConfig(next, 'tune_gap');
                }}
              />
              <span class="slider-value">{config.gaps[1].toFixed(1)}</span>
            </label>

            <label class="slider-row">
              <span class="slider-label">Opacity</span>
              <input
                type="range"
                class="gold-slider"
                min="10"
                max="100"
                step="1"
                value={config.opacities[1]}
                style={{ '--pct': sliderPct(config.opacities[1], 10, 100) }}
                onInput={(e) => {
                  const val = Number((e.target as HTMLInputElement).value);
                  const next = cloneReticle(config);
                  next.opacities = [val, val, val, next.opacities[3] > 0 ? val : 0];
                  applyConfig(next, 'tune_opacity');
                }}
              />
              <span class="slider-value">{Math.round(config.opacities[1])}%</span>
            </label>

            <label class="slider-row">
              <span class="slider-label">Outline</span>
              <input
                type="range"
                class="gold-slider"
                min="0"
                max="100"
                step="1"
                value={config.outlineWidths[1]}
                style={{ '--pct': sliderPct(config.outlineWidths[1], 0, 100) }}
                onInput={(e) => {
                  const val = Number((e.target as HTMLInputElement).value);
                  const next = cloneReticle(config);
                  next.outlineWidths = [val, val, val, val];
                  next.outlineOpacities = val > 0 ? [100, 100, 100, 100] : [0, 0, 0, 0];
                  applyConfig(next, 'tune_outline');
                }}
              />
              <span class="slider-value">{Math.round(config.outlineWidths[1])}</span>
            </label>

            <label class="slider-row">
              <span class="slider-label">Angle</span>
              <input
                type="range"
                class="gold-slider"
                min="0"
                max="90"
                step="1"
                value={config.angle}
                style={{ '--pct': sliderPct(config.angle, 0, 90) }}
                onInput={(e) => {
                  const next = cloneReticle(config);
                  next.angle = Number((e.target as HTMLInputElement).value);
                  applyConfig(next, 'tune_angle');
                }}
              />
              <span class="slider-value">{Math.round(config.angle)}°</span>
            </label>

            <div class="toggle-line">
              <span class="slider-label">Center Dot</span>
              <button
                type="button"
                class={`mini-toggle${dotEnabled ? ' is-active' : ''}`}
                onClick={() => applyConfig(setUnifiedDot(config, !dotEnabled, 8), 'toggle_dot')}
                aria-pressed={dotEnabled}
              >
                {dotEnabled ? 'Dot On' : 'Dot Off'}
              </button>
              <span class="slider-label">Blur</span>
              <button
                type="button"
                class={`mini-toggle${config.blurs[1] > 0 ? ' is-active' : ''}`}
                onClick={() => {
                  const next = cloneReticle(config);
                  const b = next.blurs[1] > 0 ? 0 : 18;
                  next.blurs = [b, b, b, b];
                  applyConfig(next, 'toggle_blur');
                }}
                aria-pressed={config.blurs[1] > 0}
              >
                {config.blurs[1] > 0 ? 'Soft' : 'Crisp'}
              </button>
            </div>
          </div>

          <div class="swatch-row">
            <span class="slider-label">Color Palette</span>
            <div class="swatches">
              {COLOR_SWATCHES.map((swatch) => (
                <button
                  key={swatch.id}
                  type="button"
                  class={`swatch-btn${activeHex === swatch.hex.toLowerCase() ? ' is-active' : ''}`}
                  style={{ '--swatch': swatch.hex }}
                  title={swatch.label}
                  aria-label={`Set color to ${swatch.label}`}
                  onClick={() =>
                    applyConfig(setUnifiedColor(config, swatch.rgb, swatch.presetIdx), 'tune_color')
                  }
                />
              ))}
              <label class="color-picker-wrap" title="Custom color picker" aria-label="Custom color">
                +
                <input
                  type="color"
                  value={activeHex}
                  onInput={(e) => {
                    const hex = (e.target as HTMLInputElement).value;
                    applyConfig(setUnifiedColor(config, hexToRgbTuple(hex), 5), 'tune_color');
                  }}
                />
              </label>
            </div>
          </div>

          <div class="code-box-wrap">
            <div class="code-label-row">
              <label for="reticle-import-code">13-segment import code</label>
              <span>Live two-way sync</span>
            </div>
            <textarea
              id="reticle-import-code"
              class={`code-input${statusMsg?.kind === 'error' ? ' is-error' : ''}`}
              rows={3}
              value={codeInput}
              spellcheck={false}
              onInput={(e) => {
                const raw = (e.target as HTMLTextAreaElement).value;
                setCodeInput(raw);
                if (raw.trim().split(';').length >= 13) {
                  handlePasteImport(raw);
                }
              }}
              onPaste={(e) => {
                const pasted = e.clipboardData?.getData('text');
                if (pasted) {
                  e.preventDefault();
                  setCodeInput(pasted.trim());
                  handlePasteImport(pasted.trim());
                }
              }}
              aria-label="Marvel Rivals crosshair import code"
            />
            {statusMsg && (
              <p class={`status-msg ${statusMsg.kind === 'error' ? 'is-error' : 'is-ok'}`} role="status">
                {statusMsg.text}
              </p>
            )}

            <div class="action-row">
              <button type="button" class="btn btn-secondary" onClick={handlePasteButton}>
                Paste to Import
              </button>
              <button
                type="button"
                class="btn btn-primary desktop-only-primary"
                data-primary="true"
                onClick={handleCopy}
              >
                {copied ? 'Copied!' : 'Copy Code'}
              </button>
              <button type="button" class="btn btn-ghost" onClick={handleReset}>
                Reset
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Bottom Pro Crosshair Presets Strip */}
      <section class="preset-strip-section" aria-label="Quick crosshair presets">
        <div class="section-bar">
          <h2 class="section-kicker">Pro Crosshair Presets</h2>
          <a href="/hero-presets/" class="mini-toggle">
            Browse Hero Presets →
          </a>
        </div>
        <div class="preset-strip-grid">
          {visibleStripPresets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              class={`preset-quick-card${activePresetId === preset.id ? ' is-active' : ''}`}
              onClick={() => handleLoadPreset(preset)}
            >
              <span class="thumb-box">
                <ReticleThumb code={preset.code} size={46} scale={0.62} />
              </span>
              <span class="preset-meta">
                <span class="preset-name" style={{ display: 'block' }}>{preset.name}</span>
                <span class="preset-sub" style={{ display: 'block' }}>{preset.subtitle}</span>
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
