import defaultAds from '../config/ads.json';

export interface AdsConfig {
  enabled: boolean;
  provider: string;
  adsenseGate?: {
    minConsecutiveDays: number;
    minDailyRealUv: number;
    minTier1Share: number;
    day30EvalDate: string;
    day30MinRealUv: number;
    maxMuteUntil: string;
  };
  nativeBanner: {
    scriptUrl: string;
    containerId: string;
  };
  socialBar: {
    scriptUrl: string;
  };
  smartlink: {
    url: string;
  };
}

const localOverrides = import.meta.glob('../config/ads.local.json', { eager: true }) as Record<
  string,
  { default?: Partial<AdsConfig> }
>;

export function getAdsConfig(): AdsConfig {
  const base = defaultAds as AdsConfig;
  const localMod = Object.values(localOverrides)[0]?.default;
  if (!localMod) return base;
  return {
    ...base,
    ...localMod,
    nativeBanner: { ...base.nativeBanner, ...(localMod.nativeBanner || {}) },
    socialBar: { ...base.socialBar, ...(localMod.socialBar || {}) },
    smartlink: { ...base.smartlink, ...(localMod.smartlink || {}) },
  };
}
