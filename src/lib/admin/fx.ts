/**
 * FX rates for proposal currency conversion.
 *
 * Live rates come from frankfurter.dev — free, no API key, daily ECB
 * reference rates, CORS-enabled for browser calls. If the fetch fails
 * (offline, API down, unsupported code) we fall back to the static table
 * below, which should be refreshed occasionally.
 *
 * NOTE: rates here are units of `code` per 1 USD.
 */
export const FALLBACK_FX_VS_USD: Record<string, number> = {
  USD: 1,
  EUR: 0.92,
  AUD: 1.52,
  GBP: 0.79,
  SGD: 1.35,
  IDR: 16_000,
};

export interface FxResult {
  rate: number;
  /** "live" = fresh ECB rate, "fallback" = static built-in table */
  source: "live" | "fallback";
  /** ISO date of the ECB fix when live */
  date?: string;
}

/** Exchange rate for 1 unit of `from` expressed in `to`. */
export async function fxRate(from: string, to: string): Promise<FxResult> {
  if (from === to) return { rate: 1, source: "fallback" };
  try {
    const res = await fetch(
      `https://api.frankfurter.dev/v1/latest?base=${from}&symbols=${to}`,
      { signal: AbortSignal.timeout(5000) },
    );
    if (res.ok) {
      const data = (await res.json()) as { rates?: Record<string, number>; date?: string };
      const r = data.rates?.[to];
      if (typeof r === "number" && r > 0) return { rate: r, source: "live", date: data.date };
    }
  } catch {
    // fall through to the static table
  }
  const f = FALLBACK_FX_VS_USD[from];
  const t = FALLBACK_FX_VS_USD[to];
  if (f && t) return { rate: t / f, source: "fallback" };
  throw new Error(`No exchange rate available for ${from} → ${to}`);
}
