/**
 * Trusted-key lookup for burgess-receipt-v1 by did:web.
 *
 * The organisation named in a receipt (for example did:web:example.co.uk)
 * publishes a DID document at https://example.co.uk/.well-known/did.json.
 * We fetch it over HTTPS with a timeout and a size cap, keep only an
 * allowlist of fields, and turn its assertion keys into trusted keys by id.
 *
 * Supported keys:
 *   - Ed25519: publicKeyMultibase (z + base58btc(0xed01 || key)) or JWK { kty: OKP, crv: Ed25519, x }
 *   - P-256 passkeys: JWK { kty: EC, crv: P-256, x, y }, trusted as WebAuthn-ES256
 *
 * Passkey sites: a service entry { type: "BurgessReceiptPasskeySite", serviceEndpoint: "https://..." }
 * names the origin(s) where the organisation's reviewers use their passkeys.
 */

import { createPublicKey } from 'crypto';
import { didWebToUrl } from '../iris-gate-person/issuer.js';
import type { TrustedReceiptKey } from '../iris-gate-person/burgess-receipt.js';

type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

export interface ResolvedOrg {
  keys: Record<string, TrustedReceiptKey>;
  passkeyOrigins: string[];
}

export class DidWebError extends Error {}

const MAX_DOC_BYTES = 64 * 1024;
const BASE58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

function base58btcDecode(input: string): Uint8Array {
  const bytes: number[] = [0];
  for (const char of input) {
    const value = BASE58.indexOf(char);
    if (value < 0) throw new Error('Invalid base58btc character.');
    let carry = value;
    for (let i = 0; i < bytes.length; i++) {
      carry += bytes[i] * 58;
      bytes[i] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }
  for (const char of input) {
    if (char !== '1') break;
    bytes.push(0);
  }
  return Uint8Array.from(bytes.reverse());
}

/** Reject hosts that are not ordinary public domain names (SSRF guard). */
export function assertPublicDidWeb(did: string): string {
  const url = didWebToUrl(did); // validates shape
  const host = new URL(url).host;
  if (host.includes(':')) throw new DidWebError('did:web with a port is not accepted.');
  if (/^\d+(\.\d+){3}$/.test(host) || host.startsWith('[')) throw new DidWebError('did:web with an IP address is not accepted.');
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal') || !host.includes('.')) {
    throw new DidWebError('did:web host is not a public domain.');
  }
  return url;
}

function str(v: unknown, max = 512): string | undefined {
  return typeof v === 'string' && v.length > 0 && v.length <= max ? v : undefined;
}

/** Keep only the fields we use. Everything else in the document is ignored. */
export function keysFromDidDocument(did: string, doc: unknown): ResolvedOrg {
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) throw new DidWebError('DID document is not an object.');
  const d = doc as Record<string, unknown>;
  if (d.id !== did) throw new DidWebError('DID document id does not match the organisation.');

  const methods = Array.isArray(d.verificationMethod) ? d.verificationMethod.slice(0, 50) : [];
  const assertion = Array.isArray(d.assertionMethod) ? d.assertionMethod.slice(0, 50) : null;
  const absolute = (id: string) => (id.startsWith('#') ? `${did}${id}` : id);

  const byId = new Map<string, Record<string, unknown>>();
  for (const vm of methods) {
    if (vm && typeof vm === 'object' && str((vm as Record<string, unknown>).id)) {
      byId.set(absolute((vm as Record<string, unknown>).id as string), vm as Record<string, unknown>);
    }
  }
  const candidates: Record<string, unknown>[] = [];
  if (assertion) {
    for (const entry of assertion) {
      if (typeof entry === 'string') {
        const vm = byId.get(absolute(entry));
        if (vm) candidates.push(vm);
      } else if (entry && typeof entry === 'object' && str((entry as Record<string, unknown>).id)) {
        candidates.push(entry as Record<string, unknown>);
      }
    }
  } else {
    candidates.push(...byId.values());
  }

  const keys: Record<string, TrustedReceiptKey> = {};
  for (const vm of candidates) {
    const id = absolute(vm.id as string);
    if (!id.startsWith(`${did}#`)) continue; // keys must belong to this organisation
    const controller = str(vm.controller);
    if (controller && controller !== did) continue;
    const jwk = vm.publicKeyJwk && typeof vm.publicKeyJwk === 'object' ? (vm.publicKeyJwk as Record<string, unknown>) : undefined;
    try {
      const mb = str(vm.publicKeyMultibase);
      if (mb && mb.startsWith('z')) {
        const raw = base58btcDecode(mb.slice(1));
        if (raw.length === 34 && raw[0] === 0xed && raw[1] === 0x01) {
          keys[id] = { alg: 'Ed25519', publicKey: Buffer.from(raw.slice(2)).toString('hex') };
        }
      } else if (jwk && jwk.kty === 'OKP' && jwk.crv === 'Ed25519' && str(jwk.x)) {
        const raw = Buffer.from(jwk.x as string, 'base64url');
        if (raw.length === 32) keys[id] = { alg: 'Ed25519', publicKey: raw.toString('hex') };
      } else if (jwk && jwk.kty === 'EC' && jwk.crv === 'P-256' && str(jwk.x) && str(jwk.y)) {
        const pub = createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: jwk.x as string, y: jwk.y as string }, format: 'jwk' });
        keys[id] = { alg: 'WebAuthn-ES256', publicKey: (pub.export({ type: 'spki', format: 'der' }) as Buffer).toString('hex') };
      }
    } catch {
      // Skip keys that do not parse.
    }
  }

  const passkeyOrigins: string[] = [];
  const services = Array.isArray(d.service) ? d.service.slice(0, 20) : [];
  for (const s of services) {
    if (!s || typeof s !== 'object') continue;
    const svc = s as Record<string, unknown>;
    if (svc.type !== 'BurgessReceiptPasskeySite') continue;
    const endpoints = Array.isArray(svc.serviceEndpoint) ? svc.serviceEndpoint : [svc.serviceEndpoint];
    for (const e of endpoints) {
      const origin = str(e, 256);
      if (origin && /^https:\/\/[a-z0-9.-]+$/i.test(origin)) passkeyOrigins.push(origin.toLowerCase());
    }
  }
  return { keys, passkeyOrigins };
}

export interface DidWebResolverOptions {
  fetch?: FetchFn;
  timeoutMs?: number;
  cacheTtlMs?: number;
  now?: () => number;
}

/** did:web resolver with a timeout, a size cap and a small in-memory cache. */
export function createDidWebResolver(opts: DidWebResolverOptions = {}) {
  const fetchFn: FetchFn = opts.fetch ?? ((i: string, init?: RequestInit) => fetch(i, init));
  const timeoutMs = opts.timeoutMs ?? 3000;
  const ttl = opts.cacheTtlMs ?? 5 * 60 * 1000;
  const now = opts.now ?? (() => Date.now());
  const cache = new Map<string, { at: number; value: ResolvedOrg }>();

  return async function resolve(did: string): Promise<ResolvedOrg> {
    const hit = cache.get(did);
    if (hit && now() - hit.at < ttl) return hit.value;

    const url = assertPublicDidWeb(did);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let text: string;
    try {
      const res = await fetchFn(url, { signal: controller.signal, redirect: 'error', headers: { Accept: 'application/did+json, application/json' } });
      if (!res.ok) throw new DidWebError(`DID document fetch failed with status ${res.status}.`);
      const declared = Number(res.headers.get('content-length') ?? '0');
      if (declared > MAX_DOC_BYTES) throw new DidWebError('DID document is too large.');
      text = await res.text();
      if (Buffer.byteLength(text, 'utf8') > MAX_DOC_BYTES) throw new DidWebError('DID document is too large.');
    } catch (err) {
      if (err instanceof DidWebError) throw err;
      throw new DidWebError(controller.signal.aborted ? 'DID document fetch timed out.' : 'DID document could not be fetched.');
    } finally {
      clearTimeout(timer);
    }
    let doc: unknown;
    try {
      doc = JSON.parse(text);
    } catch {
      throw new DidWebError('DID document is not valid JSON.');
    }
    const value = keysFromDidDocument(did, doc);
    if (cache.size > 500) cache.clear();
    cache.set(did, { at: now(), value });
    return value;
  };
}
