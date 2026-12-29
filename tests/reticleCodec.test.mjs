import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VERIFIED_GAME_SAMPLES,
  createDefaultReticle,
  encodeReticle,
  getEffectiveHex,
  hexToRgbTuple,
  parseReticle,
  rgbTupleToHex,
  setUnifiedColor,
  setUnifiedDot,
  setUnifiedWidth,
} from '../src/lib/reticleCodec.mjs';

function assertAlmostEqual(actual, expected, eps = 1e-9, msg = '') {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `${msg} expected ${expected}, got ${actual}`,
  );
}

test('round-trip parses and re-encodes all 6 verified game samples losslessly', () => {
  for (const sample of VERIFIED_GAME_SAMPLES) {
    const first = parseReticle(sample.code);
    assert.equal(first.ok, true, `${sample.name} should parse cleanly`);

    const encoded = encodeReticle(first.config);
    assert.equal(encoded.endsWith(';'), true, `${sample.name} must end with semicolon`);
    const segments = encoded.slice(0, -1).split(';');
    assert.equal(segments.length, 13, `${sample.name} must emit exactly 13 segments`);

    const second = parseReticle(encoded);
    assert.equal(second.ok, true, `${sample.name} re-encoded string must re-parse`);

    // Deep numerical fidelity across every single slot
    assert.equal(second.config.reticleType, first.config.reticleType, `${sample.name} type`);
    assert.equal(second.config.animation, first.config.animation, `${sample.name} animation`);
    assertAlmostEqual(second.config.length, first.config.length, 1e-9, `${sample.name} length`);
    assertAlmostEqual(second.config.angle, first.config.angle, 1e-9, `${sample.name} angle`);

    for (const key of [
      'widths',
      'opacities',
      'outlineWidths',
      'outlineOpacities',
      'blurs',
      'gaps',
      'visibilities',
      'colorPresets',
      'customRgb',
    ]) {
      assert.equal(second.config[key].length, first.config[key].length, `${sample.name} ${key} len`);
      for (let i = 0; i < first.config[key].length; i++) {
        assertAlmostEqual(
          second.config[key][i],
          first.config[key][i],
          1e-9,
          `${sample.name} ${key}[${i}]`,
        );
      }
    }

    // String idempotency on second pass
    assert.equal(encodeReticle(second.config), encoded, `${sample.name} encode must be idempotent`);
  }
});

test('accepts optional missing trailing semicolon and trims whitespace', () => {
  const sample = VERIFIED_GAME_SAMPLES[0].code;
  const noTrailing = `  ${sample.slice(0, -1)}  `;
  const parsed = parseReticle(noTrailing);
  assert.equal(parsed.ok, true);
  assert.equal(encodeReticle(parsed.config).endsWith(';'), true);
});

test('rejects malformed codes with friendly actionable errors', () => {
  const cases = [
    ['', 'Paste a semicolon'],
    ['2;0;8,8,8,8', 'Expected 13'],
    ['9;0;1,1,1,1;100,100,100,100;50,50,50,50;100,100,100,100;0,0,0,0;5,5,5,5;14;100,100,100,100;0;3,3,3,3;1,1,1;', 'Reticle type'],
    ['2;3;1,1,1,1;100,100,100,100;50,50,50,50;100,100,100,100;0,0,0,0;5,5,5,5;14;100,100,100,100;0;3,3,3,3;1,1,1;', 'Animation flag'],
    ['2;0;1,1,abc,1;100,100,100,100;50,50,50,50;100,100,100,100;0,0,0,0;5,5,5,5;14;100,100,100,100;0;3,3,3,3;1,1,1;', 'Line widths'],
    ['2;0;1,1,1,1;100,100,100,100;50,50,50,50;100,100,100,100;0,0,0,0;5,5,5,5;14;100,100,100,100;0;3,3,3,3;1,1;', 'Custom RGB'],
  ];

  for (const [bad, expectedFragment] of cases) {
    const res = parseReticle(bad);
    assert.equal(res.ok, false, `Expected failure for: ${bad}`);
    assert.match(res.error, new RegExp(expectedFragment, 'i'));
  }
});

test('color helpers and unified mutators update config cleanly', () => {
  const def = createDefaultReticle();
  assert.equal(encodeReticle(def).endsWith(';'), true);

  const cyan = setUnifiedColor(def, [0, 1, 1], 5);
  assert.equal(getEffectiveHex(cyan).toLowerCase(), '#00ffff');

  const thicker = setUnifiedWidth(cyan, 10);
  assert.equal(thicker.widths[1], 10);

  const noDot = setUnifiedDot(thicker, false, 0);
  assert.equal(noDot.widths[3], 0);
  assert.equal(noDot.opacities[3], 0);

  const withDot = setUnifiedDot(noDot, true, 9);
  assert.equal(withDot.widths[3], 9);
  assert.equal(withDot.opacities[3], 100);

  const rgb = hexToRgbTuple('#f59e0b');
  assert.equal(rgbTupleToHex(rgb).toLowerCase(), '#f59e0b');
});
