/**
 * @iris-gate/person – burgess-receipt-v1.
 *
 * A receipt that a named person signs when they approve one specific case,
 * invoice or decision. Anyone holding the receipt can check it and get one of
 * two answers: SOVEREIGN (a named human with authority reviewed these exact
 * facts before the action) or NULL (anything else, with the reasons).
 *
 * This module never moves money and never initiates a payment. An optional
 * action binding (for example the hash of a payment instruction) lets the
 * organisation's own system refuse to release an action unless a SOVEREIGN
 * receipt covers exactly that action.
 *
 * Reuses the repository's existing primitives: RFC 8785-style canonical JSON
 * ({@link canonicalize}), SHA-256 ({@link sha256}) and Ed25519
 * ({@link signMessage} / {@link verifySignature}).
 */

import { createHash, createPublicKey, verify as cryptoVerify } from 'crypto';
import { canonicalize } from './canonical.js';
import { sha256, signMessage, verifySignature, randomHex } from './crypto.js';
import { normaliseEd25519PublicKey } from './issuer.js';
import type { KeyPair } from './types.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export const BURGESS_RECEIPT_VERSION = 'burgess-receipt-v1' as const;

/** Domain-separation prefix for everything signed under this format. */
export const BURGESS_RECEIPT_CONTEXT = 'burgess-receipt-v1\n';

/** The binary test. There is no third answer. */
export type SovereignResult = 'SOVEREIGN' | 'NULL';

/** The named human who reviewed the case. */
export interface NamedReviewer {
  /** Full name of the person. */
  name: string;
  /** Their role, e.g. "Finance Manager". */
  role: string;
  /** Optional plain description of their authority, e.g. "Approves supplier payments up to GBP 10,000". */
  authority?: string;
}

/** What the review was about. */
export interface ReceiptSubject {
  /** Kind of item, e.g. "invoice_payment", "case_decision". */
  kind: string;
  /** The organisation's own reference, e.g. "INV-0042". */
  ref: string;
}

/** The signed body of a burgess-receipt-v1. */
export interface BurgessReceiptBody {
  v: typeof BURGESS_RECEIPT_VERSION;
  /** Unique id for this receipt. */
  receiptId: string;
  /** The organisation, as a did:web identifier. */
  org: string;
  /** The named human reviewer. */
  reviewer: NamedReviewer;
  /** The reviewer's key id, a did:web URL with a fragment, e.g. "did:web:example.co.uk#jane-doe". */
  keyId: string;
  subject: ReceiptSubject;
  /** SHA-256 (hex) of the canonical JSON of the facts the reviewer was shown. */
  factsHash: string;
  /** Optional SHA-256 (hex) of the canonical JSON of the action this receipt authorises. */
  actionHash?: string;
  /** Random hex nonce. Single use. */
  nonce: string;
  /** When the reviewer approved (ISO-8601). */
  reviewedAt: string;
  /** When the receipt was made (ISO-8601). */
  issuedAt: string;
  /** After this time the receipt cannot authorise anything (ISO-8601). */
  expiresAt: string;
}

/** WebAuthn assertion fields, base64url encoded, as returned by navigator.credentials.get(). */
export interface WebAuthnAssertion {
  credentialId: string;
  authenticatorData: string;
  clientDataJSON: string;
  signature: string;
}

/** Signature over a receipt body. */
export type ReceiptSignature =
  | { alg: 'Ed25519'; keyId: string; value: string }
  | { alg: 'WebAuthn-ES256'; keyId: string; assertion: WebAuthnAssertion };

export interface BurgessReceipt {
  body: BurgessReceiptBody;
  signature: ReceiptSignature;
}

/**
 * Anything that can sign a receipt: an Ed25519 key held by a service, or a
 * passkey on the reviewer's phone. The signer receives the exact bytes to
 * sign; a WebAuthn signer uses SHA-256 of those bytes as its challenge.
 */
export interface ReceiptSigner {
  readonly keyId: string;
  sign(message: Buffer): ReceiptSignature | Promise<ReceiptSignature>;
}

/** A key the verifier trusts, keyed by keyId. */
export interface TrustedReceiptKey {
  alg: 'Ed25519' | 'WebAuthn-ES256';
  /** Ed25519: SPKI DER hex or raw 32-byte hex. WebAuthn-ES256: SPKI DER hex of the P-256 key. */
  publicKey: string;
  /** For WebAuthn: the credential id (base64url) enrolled for this person. */
  credentialId?: string;
}

/** Pluggable single-use store. Must be atomic in production (e.g. a database unique key). */
export interface NonceStore {
  /** Record the key. Return true if it was new, false if it had been seen before. */
  checkAndRemember(key: string, expiresAt: string): boolean | Promise<boolean>;
}

/** Simple in-memory store, for tests and single-process use. */
export class InMemoryNonceStore implements NonceStore {
  private readonly seen = new Map<string, string>();
  checkAndRemember(key: string, expiresAt: string): boolean {
    if (this.seen.has(key)) return false;
    this.seen.set(key, expiresAt);
    return true;
  }
}

export type NullReasonCode =
  | 'MALFORMED'
  | 'MISSING_NAMED_HUMAN'
  | 'UNKNOWN_KEY'
  | 'BAD_SIGNATURE'
  | 'USER_NOT_VERIFIED'
  | 'NOT_YET_VALID'
  | 'EXPIRED'
  | 'FACTS_MISMATCH'
  | 'ACTION_NOT_SUPPLIED'
  | 'ACTION_NOT_BOUND'
  | 'ACTION_HASH_MISMATCH'
  | 'REVIEW_AFTER_ACTION'
  | 'NONCE_REPLAY';

export interface NullReason {
  code: NullReasonCode;
  message: string;
}

export interface BurgessVerifyResult {
  result: SovereignResult;
  reasons: NullReason[];
  receiptId?: string;
  verifiedAt: string;
}

export interface BurgessVerifyOptions {
  /** Keys the verifier trusts, by keyId. A keyId not listed here gives NULL. */
  trustedKeys: Record<string, TrustedReceiptKey>;
  /** Single-use store. Strongly recommended whenever a receipt authorises an action. */
  nonceStore?: NonceStore;
  /** The action actually being taken, and when it was (or will be) executed. */
  action?: { hash: string; executedAt: string };
  /** Optional: the facts, to re-check the facts hash. */
  facts?: unknown;
  /** Clock for expiry checks. Defaults to now. */
  now?: Date;
  /** Required for WebAuthn receipts. */
  webauthn?: { rpId: string; origins: string[] };
}

// ---------------------------------------------------------------------------
// Hashing
// ---------------------------------------------------------------------------

/** SHA-256 (hex) of the canonical JSON of the facts the reviewer was shown. */
export function hashFacts(facts: unknown): string {
  return sha256(canonicalize(facts));
}

/** SHA-256 (hex) of the canonical JSON of an action, e.g. a payment instruction. */
export function hashAction(action: unknown): string {
  return sha256(canonicalize(action));
}

/** The exact bytes that are signed for a receipt body. */
export function receiptSigningMessage(body: BurgessReceiptBody): Buffer {
  return Buffer.from(BURGESS_RECEIPT_CONTEXT + canonicalize(body), 'utf8');
}

/** The WebAuthn challenge for a receipt body: SHA-256 of the signing message. */
export function receiptChallenge(body: BurgessReceiptBody): Buffer {
  return createHash('sha256').update(receiptSigningMessage(body)).digest();
}

// ---------------------------------------------------------------------------
// Signers
// ---------------------------------------------------------------------------

/** Ed25519 signer using the repository's existing key format. */
export function ed25519Signer(keyId: string, keyPair: KeyPair): ReceiptSigner {
  return {
    keyId,
    sign(message: Buffer): ReceiptSignature {
      return { alg: 'Ed25519', keyId, value: signMessage(message, keyPair.privateKey) };
    },
  };
}

/**
 * Passkey signer. `getAssertion` is supplied by the browser app: it calls
 * navigator.credentials.get({ publicKey: { challenge, userVerification: 'required', ... } })
 * and returns the assertion fields base64url encoded.
 */
export function webAuthnSigner(
  keyId: string,
  getAssertion: (challenge: Buffer) => WebAuthnAssertion | Promise<WebAuthnAssertion>,
): ReceiptSigner {
  return {
    keyId,
    async sign(message: Buffer): Promise<ReceiptSignature> {
      const challenge = createHash('sha256').update(message).digest();
      const assertion = await getAssertion(challenge);
      return { alg: 'WebAuthn-ES256', keyId, assertion };
    },
  };
}

// ---------------------------------------------------------------------------
// createReceipt
// ---------------------------------------------------------------------------

export interface CreateReceiptOptions {
  org: string;
  reviewer: NamedReviewer;
  subject: ReceiptSubject;
  /** The facts shown to the reviewer (hashed here), or a precomputed facts hash. */
  facts?: unknown;
  factsHash?: string;
  /** Optional action this receipt authorises (hashed here), or a precomputed hash. */
  action?: unknown;
  actionHash?: string;
  signer: ReceiptSigner;
  reviewedAt?: string;
  issuedAt?: string;
  /** Defaults to 4 hours after issuedAt. */
  expiresAt?: string;
  nonce?: string;
  receiptId?: string;
}

const HEX64 = /^[0-9a-f]{64}$/;

function hasNamedHuman(r: NamedReviewer | undefined): boolean {
  return !!r && typeof r.name === 'string' && r.name.trim().length > 0 && typeof r.role === 'string' && r.role.trim().length > 0;
}

/** Sign a prepared body. Low-level: prefer {@link createReceipt}. */
export async function signReceiptBody(body: BurgessReceiptBody, signer: ReceiptSigner): Promise<BurgessReceipt> {
  const signature = await signer.sign(receiptSigningMessage(body));
  return { body, signature };
}

/**
 * Create and sign a burgess-receipt-v1. Throws if there is no named human,
 * because a receipt without one could only ever be NULL.
 */
export async function createReceipt(opts: CreateReceiptOptions): Promise<BurgessReceipt> {
  if (!hasNamedHuman(opts.reviewer)) {
    throw new Error('A burgess-receipt-v1 needs a named reviewer with a role.');
  }
  if (typeof opts.org !== 'string' || !opts.org.startsWith('did:web:')) {
    throw new Error('org must be a did:web identifier.');
  }
  if (!opts.signer.keyId.startsWith(`${opts.org}#`)) {
    throw new Error('The signer keyId must belong to the org (did:web:...#fragment).');
  }
  const factsHash = opts.factsHash ?? (opts.facts !== undefined ? hashFacts(opts.facts) : undefined);
  if (!factsHash || !HEX64.test(factsHash)) {
    throw new Error('Provide the facts that were reviewed, or a 64-character hex facts hash.');
  }
  const actionHash = opts.actionHash ?? (opts.action !== undefined ? hashAction(opts.action) : undefined);
  if (actionHash !== undefined && !HEX64.test(actionHash)) {
    throw new Error('actionHash must be a 64-character hex SHA-256.');
  }

  const issuedAt = opts.issuedAt ?? new Date().toISOString();
  const reviewedAt = opts.reviewedAt ?? issuedAt;
  const expiresAt = opts.expiresAt ?? new Date(Date.parse(issuedAt) + 4 * 60 * 60 * 1000).toISOString();

  const body: BurgessReceiptBody = {
    v: BURGESS_RECEIPT_VERSION,
    receiptId: opts.receiptId ?? `br_${randomHex(12)}`,
    org: opts.org,
    reviewer: { ...opts.reviewer },
    keyId: opts.signer.keyId,
    subject: { ...opts.subject },
    factsHash,
    ...(actionHash !== undefined ? { actionHash } : {}),
    nonce: opts.nonce ?? randomHex(32),
    reviewedAt,
    issuedAt,
    expiresAt,
  };
  return signReceiptBody(body, opts.signer);
}

// ---------------------------------------------------------------------------
// WebAuthn assertion check
// ---------------------------------------------------------------------------

const FLAG_UP = 0x01;
const FLAG_UV = 0x04;

/**
 * Check a WebAuthn assertion against the receipt challenge. Returns
 * 'OK', 'BAD_SIGNATURE' or 'USER_NOT_VERIFIED'.
 */
export function checkWebAuthnAssertion(
  assertion: WebAuthnAssertion,
  expectedChallenge: Buffer,
  key: TrustedReceiptKey,
  rp: { rpId: string; origins: string[] },
): 'OK' | 'BAD_SIGNATURE' | 'USER_NOT_VERIFIED' {
  try {
    if (key.credentialId && key.credentialId !== assertion.credentialId) return 'BAD_SIGNATURE';
    const authData = Buffer.from(assertion.authenticatorData, 'base64url');
    const clientDataRaw = Buffer.from(assertion.clientDataJSON, 'base64url');
    const clientData = JSON.parse(clientDataRaw.toString('utf8')) as Record<string, unknown>;
    if (clientData.type !== 'webauthn.get') return 'BAD_SIGNATURE';
    if (clientData.challenge !== expectedChallenge.toString('base64url')) return 'BAD_SIGNATURE';
    if (typeof clientData.origin !== 'string' || !rp.origins.includes(clientData.origin)) return 'BAD_SIGNATURE';
    if (authData.length < 37) return 'BAD_SIGNATURE';
    const rpIdHash = createHash('sha256').update(rp.rpId).digest();
    if (!authData.subarray(0, 32).equals(rpIdHash)) return 'BAD_SIGNATURE';
    const signed = Buffer.concat([authData, createHash('sha256').update(clientDataRaw).digest()]);
    const publicKey = createPublicKey({ key: Buffer.from(key.publicKey, 'hex'), format: 'der', type: 'spki' });
    const ok = cryptoVerify('sha256', signed, publicKey, Buffer.from(assertion.signature, 'base64url'));
    if (!ok) return 'BAD_SIGNATURE';
    const flags = authData[32];
    if ((flags & FLAG_UP) === 0 || (flags & FLAG_UV) === 0) return 'USER_NOT_VERIFIED';
    return 'OK';
  } catch {
    return 'BAD_SIGNATURE';
  }
}

// ---------------------------------------------------------------------------
// verify
// ---------------------------------------------------------------------------

function isIso(s: unknown): s is string {
  return typeof s === 'string' && !Number.isNaN(Date.parse(s));
}

/**
 * Check a burgess-receipt-v1. Returns SOVEREIGN only when every check passes.
 * Anything missing, unclear or unprovable returns NULL with plain-English
 * reasons. The nonce is only consumed when every other check has passed.
 */
export async function verifyBurgessReceipt(
  receipt: BurgessReceipt,
  opts: BurgessVerifyOptions,
): Promise<BurgessVerifyResult> {
  const now = opts.now ?? new Date();
  const verifiedAt = now.toISOString();
  const reasons: NullReason[] = [];
  const nul = (code: NullReasonCode, message: string) => reasons.push({ code, message });

  const body = receipt?.body;
  if (
    !body ||
    body.v !== BURGESS_RECEIPT_VERSION ||
    typeof body.keyId !== 'string' ||
    typeof body.org !== 'string' ||
    typeof body.nonce !== 'string' ||
    body.nonce.length === 0 ||
    typeof body.factsHash !== 'string' ||
    !HEX64.test(body.factsHash) ||
    !isIso(body.reviewedAt) ||
    !isIso(body.issuedAt) ||
    !isIso(body.expiresAt) ||
    !receipt.signature
  ) {
    nul('MALFORMED', 'This is not a complete burgess-receipt-v1.');
    return { result: 'NULL', reasons, receiptId: body?.receiptId, verifiedAt };
  }

  if (!hasNamedHuman(body.reviewer)) {
    nul('MISSING_NAMED_HUMAN', 'No named person with a role is recorded as the reviewer.');
  }

  // Key: must be trusted, belong to the org, and match the signature's keyId.
  const key = Object.prototype.hasOwnProperty.call(opts.trustedKeys, body.keyId) ? opts.trustedKeys[body.keyId] : undefined;
  if (!key || !body.keyId.startsWith(`${body.org}#`) || receipt.signature.keyId !== body.keyId || key.alg !== receipt.signature.alg) {
    nul('UNKNOWN_KEY', 'The signing key is not one the checker trusts for this organisation.');
  } else if (receipt.signature.alg === 'Ed25519') {
    const pub = normaliseEd25519PublicKey(key.publicKey);
    if (!pub || !verifySignature(receiptSigningMessage(body), receipt.signature.value, pub)) {
      nul('BAD_SIGNATURE', 'The signature does not match this receipt. It may have been changed.');
    }
  } else {
    if (!opts.webauthn) {
      nul('BAD_SIGNATURE', 'Passkey receipts need the expected site details to be checked.');
    } else {
      const outcome = checkWebAuthnAssertion(receipt.signature.assertion, receiptChallenge(body), key, opts.webauthn);
      if (outcome === 'BAD_SIGNATURE') nul('BAD_SIGNATURE', 'The passkey signature does not match this receipt.');
      if (outcome === 'USER_NOT_VERIFIED') nul('USER_NOT_VERIFIED', 'The passkey was used without a face, fingerprint or PIN check.');
    }
  }

  // Time.
  const reviewedAt = Date.parse(body.reviewedAt);
  const issuedAt = Date.parse(body.issuedAt);
  const expiresAt = Date.parse(body.expiresAt);
  if (issuedAt > now.getTime() || reviewedAt > issuedAt) {
    nul('NOT_YET_VALID', 'The receipt is dated in the future, or the review is dated after the receipt.');
  }
  if (now.getTime() > expiresAt) {
    nul('EXPIRED', 'The receipt has expired.');
  }

  // Facts.
  if (opts.facts !== undefined && hashFacts(opts.facts) !== body.factsHash) {
    nul('FACTS_MISMATCH', 'The facts supplied are not the facts the reviewer was shown.');
  }

  // Action binding.
  if (opts.action) {
    if (body.actionHash === undefined) {
      nul('ACTION_NOT_BOUND', 'This receipt does not cover any specific action.');
    } else if (opts.action.hash !== body.actionHash) {
      nul('ACTION_HASH_MISMATCH', 'The action being taken is not the one that was approved.');
    }
    const executedAt = Date.parse(opts.action.executedAt);
    if (Number.isNaN(executedAt) || reviewedAt >= executedAt) {
      nul('REVIEW_AFTER_ACTION', 'The review is not shown to have happened before the action.');
    } else if (executedAt > expiresAt) {
      nul('EXPIRED', 'The action happened after the receipt expired.');
    }
  } else if (body.actionHash !== undefined) {
    nul('ACTION_NOT_SUPPLIED', 'This receipt covers a specific action, but no action was given to check it against.');
  }

  // Single use, only once everything else passes.
  if (reasons.length === 0 && opts.nonceStore) {
    const fresh = await opts.nonceStore.checkAndRemember(`${body.org}|${body.nonce}`, body.expiresAt);
    if (!fresh) nul('NONCE_REPLAY', 'This receipt has already been used.');
  }

  return { result: reasons.length === 0 ? 'SOVEREIGN' : 'NULL', reasons, receiptId: body.receiptId, verifiedAt };
}

/** Short alias: verify(receipt, opts). */
export const verify = verifyBurgessReceipt;
