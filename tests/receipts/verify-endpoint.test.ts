/**
 * Tests for POST /api/receipts/verify.
 * Run: node --experimental-strip-types --import ./tests/receipts/register.mjs --test tests/receipts/verify-endpoint.test.ts
 * All data is made up (Jane Doe, Example Ltd, INV-0042).
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, sign as cryptoSign } from 'node:crypto';
import { handlePost, handleGet, handleOptions, handleOther, MAX_BODY_BYTES } from '../../api/_lib/receipts/handler.js';
import { createDidWebResolver, keysFromDidDocument, assertPublicDidWeb } from '../../api/_lib/receipts/didweb.js';
import { UpstashNonceStore, nonceStoreFromEnv } from '../../api/_lib/receipts/nonce-store.js';
import { generateKeyPair } from '../../api/_lib/iris-gate-person/crypto.js';
import {
  createReceipt,
  signReceiptBody,
  ed25519Signer,
  webAuthnSigner,
  hashAction,
  InMemoryNonceStore,
} from '../../api/_lib/iris-gate-person/burgess-receipt.js';
import type { BurgessReceipt, BurgessReceiptBody, WebAuthnAssertion, NonceStore } from '../../api/_lib/iris-gate-person/burgess-receipt.js';

const ORG = 'did:web:example.co.uk';
const KEY_ID = `${ORG}#jane-doe`;
const reviewer = { name: 'Jane Doe', role: 'Finance Manager', authority: 'Approves supplier payments up to GBP 10,000' };
const subject = { kind: 'invoice_payment', ref: 'INV-0042' };
const facts = { invoice: 'INV-0042', supplier: 'Example Supplies Ltd', buyer: 'Example Ltd', amount: '4800.00', currency: 'GBP' };
const instruction = { amount: '4800.00', currency: 'GBP', payeeAccountEnding: '1234', reference: 'INV-0042' };
const issuedAt = '2027-01-12T14:02:11.000Z';
const reviewedAt = '2027-01-12T14:02:00.000Z';
const expiresAt = '2027-01-12T18:02:11.000Z';
const executedAt = '2027-01-12T14:05:40.000Z';
const NOW = new Date('2027-01-12T14:05:00.000Z');

const keys = generateKeyPair();
const rawEd = keys.publicKey.slice(-64);

const BASE58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function base58btcEncode(bytes: Uint8Array): string {
  const digits = [0];
  for (const byte of bytes) {
    let carry = byte;
    for (let i = 0; i < digits.length; i++) {
      carry += digits[i] << 8;
      digits[i] = carry % 58;
      carry = (carry / 58) | 0;
    }
    while (carry > 0) {
      digits.push(carry % 58);
      carry = (carry / 58) | 0;
    }
  }
  let out = '';
  for (const byte of bytes) {
    if (byte !== 0) break;
    out += '1';
  }
  for (let i = digits.length - 1; i >= 0; i--) out += BASE58[digits[i]];
  return out;
}

function didDoc(extraMethods: Record<string, unknown>[] = [], extra: Record<string, unknown> = {}) {
  return {
    '@context': ['https://www.w3.org/ns/did/v1'],
    id: ORG,
    verificationMethod: [
      { id: '#jane-doe', type: 'Multikey', controller: ORG, publicKeyMultibase: 'z' + base58btcEncode(Uint8Array.from([0xed, 0x01, ...Buffer.from(rawEd, 'hex')])) },
      ...extraMethods,
    ],
    assertionMethod: ['#jane-doe', ...extraMethods.map((m) => m.id as string)],
    privateNotes: 'this field is not on the allowlist and is ignored',
    ...extra,
  };
}

function fakeFetch(doc: unknown, status = 200) {
  const calls: string[] = [];
  const fn = async (url: string) => {
    calls.push(url);
    return new Response(JSON.stringify(doc), { status, headers: { 'Content-Type': 'application/json' } });
  };
  return { fn, calls };
}

function depsWith(opts: { doc?: unknown; store?: NonceStore | null; resolveFails?: boolean } = {}) {
  const logs: Record<string, unknown>[] = [];
  const { fn } = fakeFetch(opts.doc ?? didDoc());
  const resolver = createDidWebResolver({ fetch: fn as never });
  return {
    logs,
    deps: {
      resolveOrg: opts.resolveFails ? async () => { throw new Error('down'); } : resolver,
      nonceStore: opts.store === undefined ? new InMemoryNonceStore() : opts.store,
      now: () => NOW,
      log: (l: Record<string, unknown>) => logs.push(l),
    },
  };
}

async function receipt(over: Record<string, unknown> = {}): Promise<BurgessReceipt> {
  return createReceipt({ org: ORG, reviewer, subject, facts, action: instruction, signer: ed25519Signer(KEY_ID, keys), reviewedAt, issuedAt, expiresAt, ...over });
}

function post(body: unknown, headers: Record<string, string> = {}) {
  return new Request('https://example.test/api/receipts/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

async function call(body: unknown, deps = depsWith().deps) {
  const res = await handlePost(post(body), deps);
  return { status: res.status, json: (await res.json()) as { result: string; reasons: { code: string }[]; error?: { code: string } }, res };
}
const codes = (j: { reasons: { code: string }[] }) => j.reasons.map((r) => r.code);

// ── Happy path ──────────────────────────────────────────────────────────────

test('SOVEREIGN: named reviewer, trusted did:web key, matching instruction, reviewed before execution', async () => {
  const { deps, logs } = depsWith();
  const r = await receipt();
  const { status, json, res } = await call({ receipt: r, instruction, executedAt, facts }, deps);
  assert.equal(status, 200);
  assert.equal(json.result, 'SOVEREIGN');
  assert.deepEqual(json.reasons, []);
  assert.equal(res.headers.get('access-control-allow-origin'), '*');
  // Logs carry only a hash, the result and reason codes.
  assert.equal(logs.length, 1);
  const line = JSON.stringify(logs[0]);
  assert.ok(!line.includes('Jane Doe') && !line.includes('INV-0042') && !line.includes(r.body.nonce));
  assert.match(String(logs[0].receiptHash), /^[0-9a-f]{64}$/);
});

test('SOVEREIGN: the instruction can be sent as its hash', async () => {
  const { json } = await call({ receipt: await receipt(), instructionHash: hashAction(instruction), executedAt });
  assert.equal(json.result, 'SOVEREIGN');
});

test('SOVEREIGN: a decision-only receipt does not need the replay store', async () => {
  const { json } = await call({ receipt: await receipt({ action: undefined }) }, depsWith({ store: null }).deps);
  assert.equal(json.result, 'SOVEREIGN');
});

// ── NULL paths ──────────────────────────────────────────────────────────────

test('NULL: bad signature (receipt changed after signing)', async () => {
  const r = await receipt();
  const tampered = { ...r, body: { ...r.body, subject: { kind: 'invoice_payment', ref: 'INV-0099' } } };
  const { json } = await call({ receipt: tampered, instruction, executedAt });
  assert.equal(json.result, 'NULL');
  assert.ok(codes(json).includes('BAD_SIGNATURE'));
});

test('NULL: unknown key (not published in the did:web document)', async () => {
  const other = generateKeyPair();
  const body: BurgessReceiptBody = { ...(await receipt()).body, keyId: `${ORG}#someone-else` };
  const r = await signReceiptBody(body, ed25519Signer(`${ORG}#someone-else`, other));
  const { json } = await call({ receipt: r, instruction, executedAt });
  assert.equal(json.result, 'NULL');
  assert.ok(codes(json).includes('UNKNOWN_KEY'));
});

test('NULL: expired', async () => {
  const deps = { ...depsWith().deps, now: () => new Date('2027-01-12T19:00:00.000Z') };
  const { json } = await call({ receipt: await receipt(), instruction, executedAt: '2027-01-12T18:59:00.000Z' }, deps);
  assert.ok(codes(json).includes('EXPIRED'));
});

test('NULL: replay (the same receipt used twice)', async () => {
  const { deps } = depsWith();
  const r = await receipt();
  assert.equal((await call({ receipt: r, instruction, executedAt }, deps)).json.result, 'SOVEREIGN');
  const second = await call({ receipt: r, instruction, executedAt }, deps);
  assert.equal(second.json.result, 'NULL');
  assert.deepEqual(codes(second.json), ['NONCE_REPLAY']);
});

test('NULL: action hash mismatch (a different amount)', async () => {
  const { json } = await call({ receipt: await receipt(), instruction: { ...instruction, amount: '8400.00' }, executedAt });
  assert.ok(codes(json).includes('ACTION_HASH_MISMATCH'));
});

test('NULL: review after the action', async () => {
  const { json } = await call({ receipt: await receipt(), instruction, executedAt: '2027-01-12T09:10:00.000Z' });
  assert.ok(codes(json).includes('REVIEW_AFTER_ACTION'));
});

test('NULL: action time missing', async () => {
  const { json } = await call({ receipt: await receipt(), instruction });
  assert.ok(codes(json).includes('REVIEW_AFTER_ACTION'));
});

test('NULL: action-bound receipt checked without the action', async () => {
  const { json } = await call({ receipt: await receipt() });
  assert.ok(codes(json).includes('ACTION_NOT_SUPPLIED'));
});

test('NULL: decision-only receipt used to release an action', async () => {
  const { json } = await call({ receipt: await receipt({ action: undefined }), instruction, executedAt });
  assert.ok(codes(json).includes('ACTION_NOT_BOUND'));
});

test('NULL: missing named human', async () => {
  const body: BurgessReceiptBody = { ...(await receipt()).body, reviewer: { name: '', role: '' } };
  const r = await signReceiptBody(body, ed25519Signer(KEY_ID, keys));
  const { json } = await call({ receipt: r, instruction, executedAt });
  assert.ok(codes(json).includes('MISSING_NAMED_HUMAN'));
});

test('NULL: facts that do not match what was shown', async () => {
  const { json } = await call({ receipt: await receipt(), instruction, executedAt, facts: { ...facts, buyer: 'Someone Else Ltd' } });
  assert.ok(codes(json).includes('FACTS_MISMATCH'));
});

test('NULL: no replay store configured gives REPLAY_PROTECTION_UNAVAILABLE for action-bound receipts', async () => {
  const { json } = await call({ receipt: await receipt(), instruction, executedAt }, depsWith({ store: null }).deps);
  assert.equal(json.result, 'NULL');
  assert.deepEqual(codes(json), ['REPLAY_PROTECTION_UNAVAILABLE']);
});

test('NULL: a failing replay store fails closed', async () => {
  const broken: NonceStore = { checkAndRemember: async () => { throw new Error('store down'); } };
  const { json } = await call({ receipt: await receipt(), instruction, executedAt }, depsWith({ store: broken }).deps);
  assert.equal(json.result, 'NULL');
  assert.ok(codes(json).includes('REPLAY_PROTECTION_UNAVAILABLE'));
});

test('NULL: did:web failure gives KEY_LOOKUP_FAILED', async () => {
  const { json } = await call({ receipt: await receipt(), instruction, executedAt }, depsWith({ resolveFails: true }).deps);
  assert.equal(json.result, 'NULL');
  assert.ok(codes(json).includes('KEY_LOOKUP_FAILED'));
  assert.ok(codes(json).includes('UNKNOWN_KEY'));
});

test('NULL: did:web document with the wrong id gives KEY_LOOKUP_FAILED', async () => {
  const { json } = await call({ receipt: await receipt(), instruction, executedAt }, depsWith({ doc: { ...didDoc(), id: 'did:web:attacker.example' } }).deps);
  assert.ok(codes(json).includes('KEY_LOOKUP_FAILED'));
});

test('NULL: did:web server error gives KEY_LOOKUP_FAILED', async () => {
  const { fn } = fakeFetch({}, 500);
  const deps = { ...depsWith().deps, resolveOrg: createDidWebResolver({ fetch: fn as never }) };
  const { json } = await call({ receipt: await receipt(), instruction, executedAt }, deps);
  assert.ok(codes(json).includes('KEY_LOOKUP_FAILED'));
});

test('NULL: did:web timeout gives KEY_LOOKUP_FAILED', async () => {
  const hang = (_u: string, init?: RequestInit) =>
    new Promise<Response>((_res, rej) => init?.signal?.addEventListener('abort', () => rej(new Error('aborted'))));
  const deps = { ...depsWith().deps, resolveOrg: createDidWebResolver({ fetch: hang as never, timeoutMs: 20 }) };
  const { json } = await call({ receipt: await receipt(), instruction, executedAt }, deps);
  assert.ok(codes(json).includes('KEY_LOOKUP_FAILED'));
});

// ── Passkey receipts via did:web ────────────────────────────────────────────

test('SOVEREIGN and NULL for passkey receipts, keys and site from did:web', async () => {
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const jwk = publicKey.export({ format: 'jwk' }) as { x: string; y: string };
  const rpId = 'approve.example.co.uk';
  const origin = `https://${rpId}`;
  const doc = didDoc(
    [{ id: '#jane-doe-phone', type: 'JsonWebKey2020', controller: ORG, publicKeyJwk: { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y } }],
    { service: [{ id: '#passkeys', type: 'BurgessReceiptPasskeySite', serviceEndpoint: origin }] },
  );
  const assertFor = (uv: boolean) => (challenge: Buffer): WebAuthnAssertion => {
    const authData = Buffer.concat([createHash('sha256').update(rpId).digest(), Buffer.from([0x01 | (uv ? 0x04 : 0)]), Buffer.from([0, 0, 0, 1])]);
    const clientDataJSON = Buffer.from(JSON.stringify({ type: 'webauthn.get', challenge: challenge.toString('base64url'), origin }));
    const sig = cryptoSign('sha256', Buffer.concat([authData, createHash('sha256').update(clientDataJSON).digest()]), privateKey);
    return { credentialId: 'cred', authenticatorData: authData.toString('base64url'), clientDataJSON: clientDataJSON.toString('base64url'), signature: sig.toString('base64url') };
  };
  const good = await receipt({ signer: webAuthnSigner(`${ORG}#jane-doe-phone`, assertFor(true)) });
  const ok = await call({ receipt: good, instruction, executedAt }, depsWith({ doc }).deps);
  assert.equal(ok.json.result, 'SOVEREIGN');
  const noUv = await receipt({ signer: webAuthnSigner(`${ORG}#jane-doe-phone`, assertFor(false)) });
  const bad = await call({ receipt: noUv, instruction, executedAt }, depsWith({ doc }).deps);
  assert.ok(codes(bad.json).includes('USER_NOT_VERIFIED'));
});

// ── Bad requests ────────────────────────────────────────────────────────────

test('400: invalid JSON', async () => {
  const { status, json } = await call('{not json');
  assert.equal(status, 400);
  assert.equal(json.result, 'NULL');
  assert.equal(json.error?.code, 'INVALID_JSON');
});

test('400: body is not an object, or has no receipt', async () => {
  assert.equal((await call([1, 2])).json.error?.code, 'INVALID_BODY');
  assert.equal((await call({ instruction })).json.error?.code, 'MISSING_RECEIPT');
});

test('400: both instruction and instructionHash, or a malformed hash', async () => {
  const r = await receipt();
  assert.equal((await call({ receipt: r, instruction, instructionHash: hashAction(instruction), executedAt })).json.error?.code, 'AMBIGUOUS_ACTION');
  assert.equal((await call({ receipt: r, instructionHash: 'abc', executedAt })).json.error?.code, 'INVALID_INSTRUCTION_HASH');
});

test('413: body too large', async () => {
  const { status, json } = await call({ receipt: await receipt(), padding: 'x'.repeat(MAX_BODY_BYTES) });
  assert.equal(status, 413);
  assert.equal(json.error?.code, 'BODY_TOO_LARGE');
});

test('415: wrong content type', async () => {
  const res = await handlePost(post('{}', { 'Content-Type': 'text/plain' }), depsWith().deps);
  assert.equal(res.status, 415);
});

test('GET, OPTIONS and other methods', async () => {
  const g = handleGet({ nonceStore: null });
  assert.equal(g.status, 200);
  assert.equal(((await g.json()) as { replayProtection: string }).replayProtection, 'not configured');
  const o = handleOptions();
  assert.equal(o.status, 204);
  assert.equal(o.headers.get('access-control-allow-methods'), 'GET, POST, OPTIONS');
  assert.equal(handleOther().status, 405);
});

// ── did:web and store units ─────────────────────────────────────────────────

test('did:web: rejects IPs, ports and local hosts; caches documents', async () => {
  assert.throws(() => assertPublicDidWeb('did:web:127.0.0.1'));
  assert.throws(() => assertPublicDidWeb('did:web:localhost'));
  assert.throws(() => assertPublicDidWeb('did:web:example.co.uk%3A8443'));
  assert.equal(assertPublicDidWeb(ORG), 'https://example.co.uk/.well-known/did.json');
  const { fn, calls } = fakeFetch(didDoc());
  const resolve = createDidWebResolver({ fetch: fn as never });
  await resolve(ORG);
  await resolve(ORG);
  assert.equal(calls.length, 1);
  const org = keysFromDidDocument(ORG, didDoc());
  assert.deepEqual(Object.keys(org.keys), [KEY_ID]);
});

test('did:web: ignores keys controlled by another DID', () => {
  const doc = didDoc([{ id: '#intruder', type: 'Multikey', controller: 'did:web:attacker.example', publicKeyMultibase: 'z' + base58btcEncode(Uint8Array.from([0xed, 0x01, ...Buffer.alloc(32, 1)])) }]);
  assert.deepEqual(Object.keys(keysFromDidDocument(ORG, doc).keys), [KEY_ID]);
});

test('nonce store: off until configured; Upstash adapter uses SET NX EX', async () => {
  assert.equal(nonceStoreFromEnv({}), null);
  assert.equal(nonceStoreFromEnv({ KV_REST_API_URL: 'http://insecure.example', KV_REST_API_TOKEN: 't' }), null);
  assert.ok(nonceStoreFromEnv({ UPSTASH_REDIS_REST_URL: 'https://example.upstash.io', UPSTASH_REDIS_REST_TOKEN: 'example-token' }));
  const seen = new Set<string>();
  const sent: unknown[] = [];
  const fakeRedis = async (_url: string, init?: RequestInit) => {
    const cmd = JSON.parse(String(init?.body)) as string[];
    sent.push(cmd);
    const fresh = !seen.has(cmd[1]);
    seen.add(cmd[1]);
    return new Response(JSON.stringify({ result: fresh ? 'OK' : null }), { status: 200 });
  };
  const store = new UpstashNonceStore({ url: 'https://example.upstash.io', token: 'example-token', fetch: fakeRedis as never });
  assert.equal(await store.checkAndRemember('did:web:example.co.uk|abc', expiresAt), true);
  assert.equal(await store.checkAndRemember('did:web:example.co.uk|abc', expiresAt), false);
  const first = sent[0] as string[];
  assert.equal(first[0], 'SET');
  assert.equal(first[3], 'NX');
  assert.ok(!first[1].includes('abc'), 'the stored key is a hash, not the nonce');
});
