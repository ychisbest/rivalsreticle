import * as codec from './reticleCodec.mjs';

export interface ReticleConfig {
  reticleType: number;
  animation: number;
  widths: [number, number, number, number];
  opacities: [number, number, number, number];
  outlineWidths: [number, number, number, number];
  outlineOpacities: [number, number, number, number];
  blurs: [number, number, number, number];
  gaps: [number, number, number, number];
  length: number;
  visibilities: [number, number, number, number];
  angle: number;
  colorPresets: [number, number, number, number];
  customRgb: [number, number, number];
}

export interface ReticleTypeOption {
  id: number;
  label: string;
  shortLabel: string;
}

export interface ColorSwatch {
  id: string;
  label: string;
  hex: string;
  rgb: [number, number, number];
  presetIdx: number;
}

export const RETICLE_TYPES = codec.RETICLE_TYPES as ReticleTypeOption[];
export const COLOR_SWATCHES = codec.COLOR_SWATCHES as unknown as ColorSwatch[];
export const PRESET_INDEX_COLORS = codec.PRESET_INDEX_COLORS as unknown as Record<
  number,
  [number, number, number]
>;
export const VERIFIED_GAME_SAMPLES = codec.VERIFIED_GAME_SAMPLES as Array<{
  name: string;
  code: string;
}>;

export const createDefaultReticle = codec.createDefaultReticle as () => ReticleConfig;
export const cloneReticle = codec.cloneReticle as (cfg: ReticleConfig) => ReticleConfig;
export const parseReticle = codec.parseReticle as (
  rawCode: string,
) => { ok: true; config: ReticleConfig } | { ok: false; error: string };
export const encodeReticle = codec.encodeReticle as (cfg: ReticleConfig) => string;
export const rgbTupleToHex = codec.rgbTupleToHex as (rgb: [number, number, number]) => string;
export const hexToRgbTuple = codec.hexToRgbTuple as (hex: string) => [number, number, number];
export const getEffectiveRgb = codec.getEffectiveRgb as (
  cfg: ReticleConfig,
) => [number, number, number];
export const getEffectiveHex = codec.getEffectiveHex as (cfg: ReticleConfig) => string;
export const setUnifiedColor = codec.setUnifiedColor as (
  cfg: ReticleConfig,
  rgb: [number, number, number],
  presetIdx?: number,
) => ReticleConfig;
export const setUnifiedWidth = codec.setUnifiedWidth as (
  cfg: ReticleConfig,
  widthVal: number,
) => ReticleConfig;
export const setUnifiedDot = codec.setUnifiedDot as (
  cfg: ReticleConfig,
  enabled: boolean,
  sizeVal: number,
) => ReticleConfig;
export const drawReticle = codec.drawReticle as (
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  cfg: ReticleConfig,
  options?: { scale?: number; bloom?: number },
) => void;
export const getReticleSummary = codec.getReticleSummary as (cfg: ReticleConfig) => string;
