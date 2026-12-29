// Marvel Rivals 13-segment semicolon reticle import/export codec.
// Structure:
// [0]ReticleType ; [1]Animation ; [2]Widths(4) ; [3]Opacities(4) ; [4]OutlineWidths(4) ;
// [5]OutlineOpacities(4) ; [6]Blur(4) ; [7]Radii/CenterGap(4) ; [8]CrosshairLength(1) ;
// [9]CrosshairOpacity/Vis(4) ; [10]CrosshairAngle(1) ; [11]ColorPresetIdx(4) ; [12]CustomRGB(3) ;
//
// 4-tuple component slot ordering observed across verified in-game exports:
// [0] Global / Default, [1] Crosshair lines, [2] Circle ring, [3] Center dot.

export const RETICLE_TYPES = [
  { id: 0, label: 'Default', shortLabel: 'Default' },
  { id: 1, label: 'Circle', shortLabel: 'Circle' },
  { id: 2, label: 'Crosshairs', shortLabel: 'Crosshair' },
  { id: 3, label: 'Dot', shortLabel: 'Dot' },
  { id: 4, label: 'Circle & Crosshairs', shortLabel: 'Hybrid' },
];

export const COLOR_SWATCHES = [
  { id: 'amber', label: 'Amber Gold', hex: '#F59E0B', rgb: [0.96, 0.62, 0.04], presetIdx: 5 },
  { id: 'white', label: 'Pure White', hex: '#FFFFFF', rgb: [1.0, 1.0, 1.0], presetIdx: 0 },
  { id: 'cyan', label: 'High-Vis Cyan', hex: '#22D3EE', rgb: [0.0, 1.0, 1.0], presetIdx: 5 },
  { id: 'lime', label: 'Neon Lime', hex: '#4ADE80', rgb: [0.15, 1.0, 0.35], presetIdx: 5 },
  { id: 'red', label: 'Signal Red', hex: '#EF4444', rgb: [0.94, 0.27, 0.27], presetIdx: 5 },
  { id: 'magenta', label: 'Vivid Magenta', hex: '#D946EF', rgb: [0.85, 0.27, 0.94], presetIdx: 5 },
];

// Game preset color index -> fallback RGB when presetIdx !== 5
export const PRESET_INDEX_COLORS = {
  0: [1.0, 1.0, 1.0], // White
  1: [1.0, 0.2, 0.2], // Red
  2: [1.0, 0.85, 0.1], // Yellow
  3: [0.22, 0.95, 0.4], // Green
  4: [0.18, 0.72, 1.0], // Blue / Cyan
};

export const VERIFIED_GAME_SAMPLES = [
  {
    name: 'Simple Clean Center Dot',
    code: '3;0;10.0,10.0,10.0,10.0;100.0,100.0,100.0,100.0;50.0,50.0,50.0,50.0;100.0,100.0,100.0,100.0;0.0,0.0,0.0,0.0;0.0,0.0,0.0,0.0;30.0;100.0,100.0,100.0,100.0;0.0;3,3,3,3;1.0,1.0,1.0;',
  },
  {
    name: 'Hela Cyan Pinpoint Dot',
    code: '3;0.0;0.0,0.0,0.0,12.0;100.0,0.0,0.0,100.0;50.0,50.0,50.0,50.0;100.0,100.0,100.0,100.0;0.0,0.0,0.0,0.0;0.0,0.0,0.0,0.0;0.0;100.0,0.0,0.0,100.0;0.0;5,5,5,5;0,1,1;',
  },
  {
    name: 'Punisher Tight Rifle Cross',
    code: '2;0;8.0,8.0,0.0,0.0;100.0,100.0,0.0,0.0;50.0,50.0,50.0,50.0;95.0,95.0,95.0,95.0;0.0,0.0,0.0,0.0;10.0,10.0,10.0,10.0;14.0;100.0,100.0,0.0,0.0;0.0;3,3,3,3;0.15,1,0.35;',
  },
  {
    name: 'Necros Style Clean Crosshair',
    code: '2;0;10.0,10.0,10.0,10.0;100.0,100.0,100.0,0.0;55.0,76.0,55.0,0.0;99.0,100.0,99.0,0.0;0.0,0.0,0.0,0.0;6.0,3.0,6.0,6.0;14.000000000000002;100.0,100.0,100.0,0.0;0.0;3.0,3.0,3.0,3.0;1.0,1.0,1.0;',
  },
  {
    name: 'Blue Crosshair with Center Dot',
    code: '2;0.0;4.0,4.0,4.0,9.0;100.0,100.0,100.0,100.0;55.0,55.0,55.0,55.0;100.0,100.0,100.0,100.0;0.0,0.0,0.0,0.0;33.0,3.0,50.0,33.0;15.0;100.0,100.0,100.0,100.0;0.0;4,4,4,4;1.0,1.0,1.0;',
  },
  {
    name: 'Star-Lord Spread Ring Hybrid',
    code: '4;0.0;8.0,8.0,8.0,8.0;90.0,90.0,90.0,100.0;45.0,45.0,45.0,45.0;90.0,90.0,90.0,90.0;0.0,0.0,0.0,0.0;17.0,17.0,17.0,17.0;18.0;100.0,100.0,100.0,0.0;0.0;4,4,4,4;1.0,1.0,1.0;',
  },
];

function clamp(value, min, max) {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function round1(value) {
  return Math.round(value * 10) / 10;
}

function round3(value) {
  return Math.round(value * 1000) / 1000;
}

function fmtFloat(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '0.0';
  if (Number.isInteger(n)) return `${n}.0`;
  return String(n);
}

function fmtIntOrFloat(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '0';
  return Number.isInteger(n) ? String(n) : String(n);
}

function parseNumberStrict(token) {
  const trimmed = String(token ?? '').trim();
  if (!trimmed || !/^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(trimmed)) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

function parseTuple(segment, expectedLen) {
  const parts = String(segment ?? '').split(',');
  if (parts.length !== expectedLen) return null;
  const out = [];
  for (const part of parts) {
    const n = parseNumberStrict(part);
    if (n === null) return null;
    out.push(n);
  }
  return out;
}

export function createDefaultReticle() {
  return {
    reticleType: 2, // Crosshairs
    animation: 0, // 0 static, 1 dynamic bloom
    widths: [7.0, 7.0, 6.0, 6.0],
    opacities: [100.0, 100.0, 100.0, 100.0],
    outlineWidths: [68.0, 68.0, 68.0, 68.0],
    outlineOpacities: [100.0, 100.0, 100.0, 100.0],
    blurs: [0.0, 0.0, 0.0, 0.0],
    gaps: [14.0, 8.0, 20.0, 0.0],
    length: 22.0,
    visibilities: [100.0, 100.0, 100.0, 100.0],
    angle: 0.0,
    colorPresets: [5, 5, 5, 5],
    customRgb: [0.96, 0.62, 0.04], // Obsidian Gold accent default
  };
}

export function cloneReticle(cfg) {
  return {
    reticleType: cfg.reticleType,
    animation: cfg.animation,
    widths: [...cfg.widths],
    opacities: [...cfg.opacities],
    outlineWidths: [...cfg.outlineWidths],
    outlineOpacities: [...cfg.outlineOpacities],
    blurs: [...cfg.blurs],
    gaps: [...cfg.gaps],
    length: cfg.length,
    visibilities: [...cfg.visibilities],
    angle: cfg.angle,
    colorPresets: [...cfg.colorPresets],
    customRgb: [...cfg.customRgb],
  };
}

export function parseReticle(rawCode) {
  const input = String(rawCode ?? '').trim();
  if (!input) {
    return { ok: false, error: 'Paste a semicolon-separated import code to load it.' };
  }

  // Allow optional missing trailing semicolon while normalizing output
  const trimmed = input.endsWith(';') ? input.slice(0, -1) : input;
  const parts = trimmed.split(';').map((s) => s.trim());
  if (parts.length !== 13) {
    return {
      ok: false,
      error: `Expected 13 semicolon-separated segments, found ${parts.length}. Copy the full code string from game settings.`,
    };
  }

  const reticleType = parseNumberStrict(parts[0]);
  if (reticleType === null || !Number.isInteger(reticleType) || reticleType < 0 || reticleType > 4) {
    return {
      ok: false,
      error: 'Reticle type (segment 1) must be a whole number between 0 and 4.',
    };
  }

  const animation = parseNumberStrict(parts[1]);
  if (animation === null || animation < 0 || animation > 1) {
    return {
      ok: false,
      error: 'Animation flag (segment 2) must be 0 (static) or 1 (dynamic).',
    };
  }

  const widths = parseTuple(parts[2], 4);
  const opacities = parseTuple(parts[3], 4);
  const outlineWidths = parseTuple(parts[4], 4);
  const outlineOpacities = parseTuple(parts[5], 4);
  const blurs = parseTuple(parts[6], 4);
  const gaps = parseTuple(parts[7], 4);
  const length = parseNumberStrict(parts[8]);
  const visibilities = parseTuple(parts[9], 4);
  const angle = parseNumberStrict(parts[10]);
  const colorPresets = parseTuple(parts[11], 4);
  const customRgb = parseTuple(parts[12], 3);

  const checks = [
    [widths, 'Line widths (segment 3) require 4 numbers.'],
    [opacities, 'Opacities (segment 4) require 4 numbers.'],
    [outlineWidths, 'Outline widths (segment 5) require 4 numbers.'],
    [outlineOpacities, 'Outline opacities (segment 6) require 4 numbers.'],
    [blurs, 'Blur values (segment 7) require 4 numbers.'],
    [gaps, 'Center gap / radius values (segment 8) require 4 numbers.'],
    [length !== null ? true : null, 'Crosshair length (segment 9) must be a number.'],
    [visibilities, 'Visibility values (segment 10) require 4 numbers.'],
    [angle !== null ? true : null, 'Crosshair angle (segment 11) must be a number.'],
    [colorPresets, 'Color preset indexes (segment 12) require 4 numbers.'],
    [customRgb, 'Custom RGB color (segment 13) requires 3 numbers between 0 and 1.'],
  ];

  for (const [val, message] of checks) {
    if (!val) return { ok: false, error: message };
  }

  return {
    ok: true,
    config: {
      reticleType,
      animation,
      widths: widths.map((v) => clamp(v, 0, 100)),
      opacities: opacities.map((v) => clamp(v, 0, 100)),
      outlineWidths: outlineWidths.map((v) => clamp(v, 0, 100)),
      outlineOpacities: outlineOpacities.map((v) => clamp(v, 0, 100)),
      blurs: blurs.map((v) => clamp(v, 0, 100)),
      gaps: gaps.map((v) => clamp(v, 0, 100)),
      length: clamp(length, 0, 100),
      visibilities: visibilities.map((v) => clamp(v, 0, 100)),
      angle: clamp(angle, 0, 90),
      colorPresets: colorPresets.map((v) => clamp(v, 0, 5)),
      customRgb: customRgb.map((v) => clamp(v, 0, 1)),
    },
  };
}

export function encodeReticle(cfg) {
  const typeInt = Math.round(clamp(cfg.reticleType, 0, 4));
  const animInt = cfg.animation >= 0.5 ? 1 : 0;
  const seg = [
    String(typeInt),
    String(animInt),
    cfg.widths.map((v) => fmtFloat(clamp(v, 0, 100))).join(','),
    cfg.opacities.map((v) => fmtFloat(clamp(v, 0, 100))).join(','),
    cfg.outlineWidths.map((v) => fmtFloat(clamp(v, 0, 100))).join(','),
    cfg.outlineOpacities.map((v) => fmtFloat(clamp(v, 0, 100))).join(','),
    cfg.blurs.map((v) => fmtFloat(clamp(v, 0, 100))).join(','),
    cfg.gaps.map((v) => fmtFloat(clamp(v, 0, 100))).join(','),
    fmtFloat(clamp(cfg.length, 0, 100)),
    cfg.visibilities.map((v) => fmtFloat(clamp(v, 0, 100))).join(','),
    fmtFloat(clamp(cfg.angle, 0, 90)),
    cfg.colorPresets.map((v) => fmtIntOrFloat(clamp(v, 0, 5))).join(','),
    cfg.customRgb.map((v) => fmtIntOrFloat(clamp(v, 0, 1))).join(','),
  ];
  return `${seg.join(';')};`;
}

export function rgbTupleToHex(rgb) {
  const toHex = (c) =>
    Math.round(clamp(c, 0, 1) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(rgb[0])}${toHex(rgb[1])}${toHex(rgb[2])}`;
}

export function hexToRgbTuple(hex) {
  const clean = String(hex ?? '').replace('#', '').trim();
  if (!/^[0-9a-f]{6}$/i.test(clean)) return [1, 1, 1];
  return [
    round3(parseInt(clean.slice(0, 2), 16) / 255),
    round3(parseInt(clean.slice(2, 4), 16) / 255),
    round3(parseInt(clean.slice(4, 6), 16) / 255),
  ];
}

export function getEffectiveRgb(cfg) {
  const idx = Math.round(cfg.colorPresets[1] ?? cfg.colorPresets[0] ?? 5);
  if (idx === 5) return cfg.customRgb;
  return PRESET_INDEX_COLORS[idx] ?? cfg.customRgb;
}

export function getEffectiveHex(cfg) {
  return rgbTupleToHex(getEffectiveRgb(cfg));
}

export function setUnifiedColor(cfg, rgb, presetIdx = 5) {
  const next = cloneReticle(cfg);
  next.colorPresets = [presetIdx, presetIdx, presetIdx, presetIdx];
  next.customRgb = [round3(rgb[0]), round3(rgb[1]), round3(rgb[2])];
  return next;
}

export function setUnifiedWidth(cfg, widthVal) {
  const w = round1(clamp(widthVal, 0, 40));
  const next = cloneReticle(cfg);
  next.widths = [w, w, Math.max(2, round1(w * 0.9)), Math.max(0, next.widths[3] > 0 ? round1(Math.max(w, next.widths[3])) : 0)];
  if (next.reticleType === 3) {
    next.widths[3] = Math.max(2, w);
  }
  return next;
}

export function setUnifiedDot(cfg, enabled, sizeVal) {
  const next = cloneReticle(cfg);
  const sz = round1(clamp(sizeVal, 0, 30));
  if (enabled) {
    next.widths[3] = Math.max(2, sz);
    next.opacities[3] = Math.max(80, next.opacities[1] || 100);
    next.visibilities[3] = 100.0;
  } else {
    next.widths[3] = 0.0;
    next.opacities[3] = 0.0;
    next.visibilities[3] = 0.0;
  }
  return next;
}

export function drawReticle(ctx, cx, cy, cfg, options = {}) {
  const scale = options.scale ?? 1;
  const bloom = options.bloom ?? 0; // dynamic firing spread in px
  const showTargetHint = false;

  const rgb = getEffectiveRgb(cfg);
  const r = Math.round(clamp(rgb[0], 0, 1) * 255);
  const g = Math.round(clamp(rgb[1], 0, 1) * 255);
  const b = Math.round(clamp(rgb[2], 0, 1) * 255);

  const mainOpacity = clamp((cfg.opacities[1] || cfg.opacities[0] || 100) / 100, 0.05, 1);
  const outlineOpacity = clamp((cfg.outlineOpacities[1] || cfg.outlineOpacities[0] || 0) / 100, 0, 1);
  const outlineThickness = clamp((cfg.outlineWidths[1] || cfg.outlineWidths[0] || 0) / 28, 0, 3.2) * scale;
  const blurPx = clamp((cfg.blurs[1] || cfg.blurs[0] || 0) / 12, 0, 4) * scale;

  const type = Math.round(cfg.reticleType);
  const drawCross = type === 0 || type === 2 || type === 4;
  const drawCircle = type === 1 || type === 4;
  const dotEnabled =
    type === 3 || (cfg.widths[3] > 0 && cfg.opacities[3] > 0 && cfg.visibilities[3] > 0);

  const lineWidth = clamp(((cfg.widths[1] || cfg.widths[0] || 6) / 3.4) * scale, 1.2 * scale, 10 * scale);
  const lineLen = clamp(((cfg.length || 14) / 1.35) * scale, 2 * scale, 48 * scale);
  const gap = (clamp(cfg.gaps[1] ?? cfg.gaps[0] ?? 8, 0, 60) * 0.52 + bloom) * scale;
  const angleRad = ((cfg.angle || 0) * Math.PI) / 180;
  const circleRadius = (clamp(cfg.gaps[2] ?? cfg.gaps[0] ?? 18, 6, 80) * 0.85 + bloom * 0.9) * scale;
  const circleStroke = clamp(((cfg.widths[2] || cfg.widths[0] || 6) / 3.8) * scale, 1.2 * scale, 7 * scale);
  const dotRadius = clamp(((cfg.widths[3] || cfg.widths[0] || 8) / 3.2) * scale, 1.5 * scale, 9 * scale);
  const dotOpacity = type === 3 ? clamp((cfg.opacities[3] || cfg.opacities[0] || 100) / 100, 0.1, 1) : clamp(cfg.opacities[3] / 100, 0, 1);

  ctx.save();
  ctx.translate(cx, cy);
  if (blurPx > 0.1) {
    ctx.shadowColor = `rgba(${r},${g},${b},${mainOpacity * 0.85})`;
    ctx.shadowBlur = blurPx * 2.5;
  }

  // Circle ring
  if (drawCircle) {
    if (outlineThickness > 0.2 && outlineOpacity > 0.02) {
      ctx.beginPath();
      ctx.arc(0, 0, circleRadius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(0,0,0,${outlineOpacity * 0.88})`;
      ctx.lineWidth = circleStroke + outlineThickness * 2;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, circleRadius, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(${r},${g},${b},${clamp((cfg.opacities[2] || mainOpacity * 100) / 100, 0.1, 1)})`;
    ctx.lineWidth = circleStroke;
    ctx.stroke();
  }

  // Crosshair arms
  if (drawCross && lineLen > 0.5) {
    ctx.save();
    ctx.rotate(angleRad);
    const arms = [
      [gap, -lineWidth / 2, lineLen, lineWidth],
      [-(gap + lineLen), -lineWidth / 2, lineLen, lineWidth],
      [-lineWidth / 2, gap, lineWidth, lineLen],
      [-lineWidth / 2, -(gap + lineLen), lineWidth, lineLen],
    ];
    if (outlineThickness > 0.2 && outlineOpacity > 0.02) {
      ctx.fillStyle = `rgba(0,0,0,${outlineOpacity * 0.92})`;
      for (const [x, y, w, h] of arms) {
        ctx.fillRect(
          x - outlineThickness,
          y - outlineThickness,
          w + outlineThickness * 2,
          h + outlineThickness * 2,
        );
      }
    }
    ctx.fillStyle = `rgba(${r},${g},${b},${mainOpacity})`;
    for (const [x, y, w, h] of arms) {
      ctx.fillRect(x, y, w, h);
    }
    ctx.restore();
  }

  // Center dot
  if (dotEnabled && dotOpacity > 0.02) {
    if (outlineThickness > 0.2 && outlineOpacity > 0.02) {
      ctx.beginPath();
      ctx.arc(0, 0, dotRadius + outlineThickness * 0.85, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(0,0,0,${outlineOpacity * 0.92})`;
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, dotRadius, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${r},${g},${b},${dotOpacity})`;
    ctx.fill();
  }

  if (showTargetHint) {
    ctx.strokeStyle = 'rgba(245,158,11,0.35)';
    ctx.strokeRect(-2, -2, 4, 4);
  }

  ctx.restore();
}

export function getReticleSummary(cfg) {
  const typeObj = RETICLE_TYPES.find((t) => t.id === Math.round(cfg.reticleType)) ?? RETICLE_TYPES[2];
  const w = Math.round(cfg.widths[1] ?? cfg.widths[0] ?? 0);
  const l = Math.round(cfg.length ?? 0);
  const g = Math.round(cfg.gaps[1] ?? cfg.gaps[0] ?? 0);
  return `${typeObj.shortLabel} · ${w}-${l}-${g}`;
}
