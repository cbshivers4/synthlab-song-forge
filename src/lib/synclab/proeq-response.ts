/** Pro EQ band maths shared by the full editor and the compact device-strip display. */
export type ProEqBand = {
  n: number;
  on: boolean;
  type: number;
  freq: number;
  gain: number;
  q: number;
};

export const PRO_EQ_BANDS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

/** Reads the eight bands through a parameter getter (missing ids fall back to a flat bell). */
export const readProEqBands = (get: (id: string) => number | undefined): ProEqBand[] =>
  PRO_EQ_BANDS.map((n) => {
    const v = (id: string, d: number) => get(`b${n}${id}`) ?? d;
    return {
      n,
      on: v("on", 0) >= 0.5,
      type: Math.round(v("type", 2)),
      freq: Math.max(1, v("freq", 1000)),
      gain: v("gain", 0),
      q: Math.max(0.05, v("q", 1)),
    };
  });

/** Analogue-matched magnitude response of one band at a frequency, in dB. */
export function proEqBandResponse(b: ProEqBand, f: number): number {
  const w = f / b.freq;
  switch (b.type) {
    case 1: {
      // low cut, 12 dB/oct
      const r = Math.pow(w, 2) / Math.sqrt(Math.pow(1 - w * w, 2) + Math.pow(w / b.q, 2));
      return 20 * Math.log10(Math.max(1e-6, r));
    }
    case 5: {
      const r = 1 / Math.sqrt(Math.pow(1 - w * w, 2) + Math.pow(w / b.q, 2));
      return 20 * Math.log10(Math.max(1e-6, r));
    }
    case 3: {
      const r = Math.abs(1 - w * w) / Math.sqrt(Math.pow(1 - w * w, 2) + Math.pow(w / b.q, 2));
      return 20 * Math.log10(Math.max(1e-6, r));
    }
    case 0:
    case 4: {
      // shelves: smooth transition around the corner frequency
      const t = 1 / (1 + Math.pow(w, b.type === 0 ? 2 * b.q * 2 : -2 * b.q * 2));
      return b.gain * t;
    }
    default: {
      // bell
      const bw = Math.pow(w - 1 / w, 2) * b.q * b.q;
      return b.gain / (1 + bw);
    }
  }
}

/** Combined response of every enabled band, in dB. */
export const proEqCurveDb = (bands: ProEqBand[], f: number) =>
  bands.reduce((sum, b) => (b.on ? sum + proEqBandResponse(b, f) : sum), 0);
