/**
 * Durable single-use (nonce) stores for the receipt verify endpoint.
 *
 * The endpoint needs a store that lasts between calls, or a receipt that
 * authorises an action could be replayed on another serverless instance.
 *
 * Adapter shipped here: Upstash Redis over its REST API (also what Vercel's
 * Upstash / KV marketplace integration provides). It is OFF until both
 * environment variables are set on the Vercel project:
 *
 *   KV_REST_API_URL   and KV_REST_API_TOKEN      (names set by the Vercel integration), or
 *   UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN
 *
 * With no store configured, the endpoint returns NULL with reason
 * REPLAY_PROTECTION_UNAVAILABLE for any receipt bound to an action. It never
 * silently skips the single-use check.
 */

import { createHash } from 'crypto';
import type { NonceStore } from '../iris-gate-person/burgess-receipt.js';

type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

const KEY_PREFIX = 'burgess-receipt-v1:nonce:';

/** Upstash Redis REST adapter. Uses SET key 1 NX EX ttl, which is atomic. */
export class UpstashNonceStore implements NonceStore {
  private readonly url: string;
  private readonly token: string;
  private readonly fetchFn: FetchFn;
  private readonly timeoutMs: number;

  constructor(opts: { url: string; token: string; fetch?: FetchFn; timeoutMs?: number }) {
    this.url = opts.url.replace(/\/+$/, '');
    this.token = opts.token;
    this.fetchFn = opts.fetch ?? ((i: string, init?: RequestInit) => fetch(i, init));
    this.timeoutMs = opts.timeoutMs ?? 2000;
  }

  async checkAndRemember(key: string, expiresAt: string): Promise<boolean> {
    const hashed = KEY_PREFIX + createHash('sha256').update(key).digest('hex');
    const expiresMs = Date.parse(expiresAt);
    // Keep the nonce until the receipt has expired, plus 10 minutes for clock skew.
    const ttl = Math.max(60, Math.ceil(((Number.isNaN(expiresMs) ? Date.now() : expiresMs) - Date.now()) / 1000) + 600);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const res = await this.fetchFn(this.url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${this.token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(['SET', hashed, '1', 'NX', 'EX', String(ttl)]),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`Nonce store responded ${res.status}`);
      const data = (await res.json()) as { result?: unknown; error?: unknown };
      if (data.error) throw new Error('Nonce store returned an error');
      return data.result === 'OK';
    } finally {
      clearTimeout(timer);
    }
  }
}

/** Build the configured store from environment variables, or null if none is configured. */
export function nonceStoreFromEnv(env: Record<string, string | undefined> = process.env): NonceStore | null {
  const url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token || !url.startsWith('https://')) return null;
  return new UpstashNonceStore({ url, token });
}
