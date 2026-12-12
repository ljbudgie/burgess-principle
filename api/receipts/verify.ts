/**
 * POST /api/receipts/verify
 *
 * Check a burgess-receipt-v1 and get SOVEREIGN or NULL with reasons.
 * See docs/RECEIPT_VERIFY_API.md. GET returns a short description.
 */

import { handleGet, handleOptions, handleOther, handlePost } from '../_lib/receipts/handler.js';
import { createDidWebResolver } from '../_lib/receipts/didweb.js';
import { nonceStoreFromEnv } from '../_lib/receipts/nonce-store.js';

const resolveOrg = createDidWebResolver();
const nonceStore = nonceStoreFromEnv();

// Logs carry only a hash of the receipt, the result and the reason codes.
const log = (line: Record<string, unknown>) => console.log(JSON.stringify(line));

export function GET(): Response {
  return handleGet({ nonceStore });
}

export function POST(request: Request): Promise<Response> {
  return handlePost(request, { resolveOrg, nonceStore, log });
}

export function OPTIONS(): Response {
  return handleOptions();
}

export function PUT(): Response {
  return handleOther();
}

export function PATCH(): Response {
  return handleOther();
}

export function DELETE(): Response {
  return handleOther();
}
