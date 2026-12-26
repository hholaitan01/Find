// Minimal Paystack client. Amounts are naira in Find and kobo at Paystack.
export const PAYSTACK_KEY = Deno.env.get('PAYSTACK_SECRET_KEY');
export const FEE_RATE = Number(Deno.env.get('FIND_FEE_RATE') ?? '0.05');

/** Never throws: no answer within 20 seconds comes back as not ok, with status 0. */
export async function paystack<T = any>(path: string, init: { method?: string; body?: unknown } = {}): Promise<{ ok: boolean; data: T; message: string; status: number }> {
  let res: Response;
  try {
    res = await fetch(`https://api.paystack.co${path}`, {
      method: init.method ?? 'GET',
      headers: { Authorization: `Bearer ${PAYSTACK_KEY}`, 'Content-Type': 'application/json' },
      body: init.body ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(20_000),
    });
  } catch (e) {
    return { ok: false, data: undefined as T, message: `No answer from Paystack: ${e instanceof Error ? e.message : e}`, status: 0 };
  }
  const out = await res.json().catch(() => ({}));
  return { ok: res.ok && out.status !== false, data: out.data as T, message: out.message ?? '', status: res.status };
}

export function feeFor(amount: number) {
  return Math.round(amount * FEE_RATE);
}
