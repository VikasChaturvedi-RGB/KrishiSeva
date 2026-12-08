// Compact builders for almanac crop records (same shape as backend/src/data/crop-variety-almanac.json).
export const d = (nameHi, type, remedyHi) => ({ nameHi, type, remedyHi });

export const v = (name, releasedBy, durationDays, yieldQtlPerAcre, traits, states, noteHi, releaseYear = null, altNames = []) =>
  ({ name, releasedBy, durationDays, yieldQtlPerAcre, traits, states, noteHi, releaseYear, altNames });

export function crop(o) {
  return {
    cropNameHi: o.hi, cropNameEn: o.en, botanicalName: o.bot, seasons: o.seasons,
    seedRatePerAcre: o.seed, sowingWindowHi: o.winHi, sowingWindowEn: o.winEn,
    soilFit: o.soil, phRange: o.ph, waterNeed: o.water, droughtBand: o.drought,
    rotationAdviceHi: o.rotHi,
    agronomy: { npkKgPerAcre: o.npk, fertiliserPlanHi: o.fertHi, mineralsHi: o.minHi, waterHi: o.waterHi, keyDiseases: o.dis },
    varieties: o.vars,
    category: o.cat || undefined
  };
}
