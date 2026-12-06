/**
 * POST /api/receipts/verify: one-call check of a burgess-receipt-v1.
 *
 * The logic lives here, with its dependencies passed in, so it can be tested
 * without a network or a database. api/receipts/verify.ts wires it up.
 */

import { createHash } from 'crypto';
import { canonicalize } from '../iris-gate-person/canonical.js';
import { verifyBurgessReceipt, hashAction } from '../iris-gate-person/burgess-receipt.js';
import type { BurgessReceipt, NonceStore, NullReason } from '../iris-gate-person/burgess-receipt.js';
import type { ResolvedOrg } from './didweb.js';

export const MAX_BODY_BYTES = 32 * 1024;

export type EndpointReasonCode = NullReason['code'] | 'REPLAY_PROTECTION_UNAVAILABLE' | 'KEY_LOOKUP_FAILED';

export interface EndpointReason {
  code: EndpointReasonCode;
  message: string;
}

export interface VerifyDeps {
  resolveOrg: (did: string) => Promise<ResolvedOrg>;
  nonceStore: NonceStore | null;
  now?: () => Date;
  log?: (line: Record<string, unknown>) => void;
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '600',
};

function json(status: number, body: unknown, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...CORS_HEADERS, ...extra },
  });
}

/** A plain JSON error. It always carries result NULL so a careless client fails closed. */
function error(status: number, code: string, message: string, extra: Record<string, string> = {}): Response {
  return json(status, { result: 'NULL', error: { code, message } }, extra);
}

const HEX64 = /^[0-9a-f]{64}$/;

async function readLimited(request: Request, limit: number): Promise<string | null> {
  const declared = Number(request.headers.get('content-length') ?? '0');
  if (declared > limit) return null;
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export function handleOptions(): Response {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export function handleGet(deps: Pick<VerifyDeps, 'nonceStore'>): Response {
  return json(200, {
    service: 'burgess-receipt-v1 verify',
    method: 'POST',
    accepts: 'application/json',
    maxBodyBytes: MAX_BODY_BYTES,
    replayProtection: deps.nonceStore ? 'configured' : 'not configured',
    results: ['SOVEREIGN', 'NULL'],
  });
}

export function handleOther(): Response {
  return error(405, 'METHOD_NOT_ALLOWED', 'Use POST to check a receipt, or GET for a description.', { Allow: 'GET, POST, OPTIONS' });
}

export async function handlePost(request: Request, deps: VerifyDeps): Promise<Response> {
  const contentType = request.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().startsWith('application/json')) {
    return error(415, 'UNSUPPORTED_MEDIA_TYPE', 'Send the request as application/json.');
  }
  const text = await readLimited(request, MAX_BODY_BYTES);
  if (text === null) return error(413, 'BODY_TOO_LARGE', `The request body must be ${MAX_BODY_BYTES} bytes or fewer.`);

  let input: unknown;
  try {
    input = JSON.parse(text);
  } catch {
    return error(400, 'INVALID_JSON', 'The request body is not valid JSON.');
  }
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return error(400, 'INVALID_BODY', 'The request body must be a JSON object.');
  }
  const body = input as Record<string, unknown>;
  const receipt = body.receipt as BurgessReceipt | undefined;
  if (!receipt || typeof receipt !== 'object' || !receipt.body || typeof receipt.body !== 'object' || typeof receipt.body.org !== 'string') {
    return error(400, 'MISSING_RECEIPT', 'Include "receipt", a burgess-receipt-v1 object.');
  }
  if (body.instruction !== undefined && body.instructionHash !== undefined) {
    return error(400, 'AMBIGUOUS_ACTION', 'Send either "instruction" or "instructionHash", not both.');
  }
  if (body.instructionHash !== undefined && (typeof body.instructionHash !== 'string' || !HEX64.test(body.instructionHash))) {
    return error(400, 'INVALID_INSTRUCTION_HASH', '"instructionHash" must be a 64-character lower-case hex SHA-256.');
  }
  if (body.executedAt !== undefined && typeof body.executedAt !== 'string') {
    return error(400, 'INVALID_EXECUTED_AT', '"executedAt" must be an ISO-8601 time.');
  }

  let receiptHash: string;
  let actionHash: string | undefined;
  try {
    receiptHash = createHash('sha256').update(canonicalize(receipt)).digest('hex');
    actionHash = body.instruction !== undefined ? hashAction(body.instruction) : (body.instructionHash as string | undefined);
  } catch {
    return error(400, 'INVALID_BODY', 'The request contains values that are not plain JSON.');
  }

  const extra: EndpointReason[] = [];
  let org: ResolvedOrg = { keys: {}, passkeyOrigins: [] };
  try {
    org = await deps.resolveOrg(receipt.body.org);
  } catch {
    extra.push({ code: 'KEY_LOOKUP_FAILED', message: "The organisation's published keys (did:web) could not be fetched or read." });
  }

  const now = deps.now ? deps.now() : new Date();
  const actionBound = actionHash !== undefined || typeof receipt.body.actionHash === 'string';
  const useStore = actionBound ? deps.nonceStore : null;
  if (actionBound && !deps.nonceStore) {
    extra.push({ code: 'REPLAY_PROTECTION_UNAVAILABLE', message: 'This receipt authorises an action, and the single-use check is not configured on this service, so it cannot be shown to be unused.' });
  }

  let reasons: EndpointReason[];
  let receiptId: string | undefined;
  let verifiedAt = now.toISOString();
  try {
    const result = await verifyBurgessReceipt(receipt, {
      trustedKeys: org.keys,
      nonceStore: useStore ?? undefined,
      action: actionHash !== undefined ? { hash: actionHash, executedAt: (body.executedAt as string | undefined) ?? '' } : undefined,
      facts: body.facts,
      now,
      webauthn: org.passkeyOrigins.length > 0 ? { rpId: new URL(org.passkeyOrigins[0]).hostname, origins: org.passkeyOrigins } : undefined,
    });
    reasons = [...extra, ...result.reasons];
    receiptId = result.receiptId;
    verifiedAt = result.verifiedAt;
  } catch {
    // The only async dependency inside verify is the nonce store: fail closed.
    reasons = [...extra, { code: 'REPLAY_PROTECTION_UNAVAILABLE', message: 'The single-use check could not be completed.' }];
  }

  const result = reasons.length === 0 ? 'SOVEREIGN' : 'NULL';
  deps.log?.({ event: 'receipt_verify', receiptHash, result, reasons: reasons.map((r) => r.code) });
  return json(200, { result, reasons, receiptId, receiptHash, verifiedAt });
}
