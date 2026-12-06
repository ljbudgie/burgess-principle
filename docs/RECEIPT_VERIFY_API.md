# Receipt verify API: `POST /api/receipts/verify`

One call to check a burgess-receipt-v1 and get one of two answers: **SOVEREIGN** or **NULL**.

Status: draft. Not live on any production domain yet.

## What it is for

1. Jane Doe, Finance Manager at Example Ltd, reads invoice INV-0042 and taps her passkey to approve it.
2. That makes a burgess-receipt-v1: who approved it, in what role, a fingerprint of the facts she saw, and the exact payment it allows.
3. Before the payment run sends the money, Example Ltd's own system sends the receipt, the payment instruction and the time to this endpoint.
4. The answer is SOVEREIGN only if a named person with a role reviewed these exact facts and this exact payment before it happened, and the receipt has not been used before. Anything else is NULL, with plain-English reasons.

This service never moves money and never starts a payment. It only answers the question.

## Request

`Content-Type: application/json`, at most 32 KB.

| Field | Required | Meaning |
| --- | --- | --- |
| `receipt` | yes | The burgess-receipt-v1 object (`body` and `signature`). |
| `instruction` | one of these two, if the receipt covers an action | The action being taken, for example the payment instruction. It is hashed with SHA-256 over canonical JSON. |
| `instructionHash` | | Or the 64-character hex hash of the instruction, if you would rather not send it. |
| `executedAt` | with an action | When the action happened or will happen (ISO-8601). The review must be before this. |
| `facts` | no | The facts the reviewer was shown, to re-check the fingerprint. |

## Try it

The example file [`examples/receipt-verify-request.json`](./examples/receipt-verify-request.json) holds a real signed receipt made with a throwaway example key.

```bash
curl -s -X POST https://<deployment>/api/receipts/verify \
  -H 'Content-Type: application/json' \
  --data @docs/examples/receipt-verify-request.json
```

Because `example.co.uk` does not publish that key, the honest answer is NULL:

```json
{
  "result": "NULL",
  "reasons": [
    { "code": "KEY_LOOKUP_FAILED", "message": "The organisation's published keys (did:web) could not be fetched or read." },
    { "code": "REPLAY_PROTECTION_UNAVAILABLE", "message": "This receipt authorises an action, and the single-use check is not configured on this service, so it cannot be shown to be unused." },
    { "code": "UNKNOWN_KEY", "message": "The signing key is not one the checker trusts for this organisation." }
  ],
  "receiptId": "br_7f3a9c0d1e2f3a4b5c6d7e8f",
  "receiptHash": "<sha-256 of the receipt>",
  "verifiedAt": "<time of the check>"
}
```

When the organisation publishes the key and the single-use store is switched on, the same call returns `"result": "SOVEREIGN"` with an empty `reasons` list.

`GET /api/receipts/verify` returns a short description, including whether replay protection is configured.

## Where the keys come from

The receipt names its organisation as a did:web identifier, for example `did:web:example.co.uk`. The endpoint fetches `https://example.co.uk/.well-known/did.json` over HTTPS, with a 3 second timeout, a 64 KB limit, no redirects and a 5 minute cache. IP addresses, ports and local names are refused. Only these fields are read: `id`, `verificationMethod` (`id`, `controller`, `publicKeyMultibase`, `publicKeyJwk`), `assertionMethod` and `service` entries of type `BurgessReceiptPasskeySite`.

- Ed25519 keys: `publicKeyMultibase` or a JWK with `crv: Ed25519`.
- Passkeys: a JWK with `kty: EC, crv: P-256`, plus a `BurgessReceiptPasskeySite` service naming the site (for example `https://approve.example.co.uk`) where reviewers use their passkeys.

If the document cannot be fetched or read, the answer is NULL with `KEY_LOOKUP_FAILED`.

## Single use (replay protection)

A receipt that authorises an action can only be used once. That needs a store that lasts between calls.

There is no store attached to this project yet, so the endpoint ships with the check switched **off** and fails closed: any receipt bound to an action gets NULL with `REPLAY_PROTECTION_UNAVAILABLE`. It never quietly skips the check. Receipts that record a decision without authorising an action are not affected.

To switch it on, connect an Upstash Redis database (Vercel marketplace) to the project. The adapter reads either `KV_REST_API_URL` and `KV_REST_API_TOKEN`, or `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`. It stores only a hash of each nonce, with `SET NX EX`, until the receipt expires. If the store errors or times out, the answer is NULL.

## Reasons you may see

| Code | Plain meaning |
| --- | --- |
| `MALFORMED` | Not a complete burgess-receipt-v1. |
| `MISSING_NAMED_HUMAN` | No named person with a role. |
| `UNKNOWN_KEY` | The key is not published by the organisation. |
| `KEY_LOOKUP_FAILED` | The organisation's did:web document could not be fetched or read. |
| `BAD_SIGNATURE` | The receipt was changed, or the signature is wrong. |
| `USER_NOT_VERIFIED` | A passkey was used without a face, fingerprint or PIN check. |
| `NOT_YET_VALID` | Dated in the future, or the review is dated after the receipt. |
| `EXPIRED` | The receipt had expired. |
| `FACTS_MISMATCH` | The facts sent are not the facts the reviewer saw. |
| `ACTION_NOT_SUPPLIED` | The receipt covers an action, but none was sent to check against. |
| `ACTION_NOT_BOUND` | The receipt covers no action, but one was sent. |
| `ACTION_HASH_MISMATCH` | The action is not the one approved. |
| `REVIEW_AFTER_ACTION` | The review is not shown to be before the action. |
| `NONCE_REPLAY` | The receipt has already been used. |
| `REPLAY_PROTECTION_UNAVAILABLE` | The single-use check is not configured or did not complete. |

## Errors

Bad requests get a plain JSON error with a matching status (400, 405, 413 or 415). Every error also says `"result": "NULL"`, so a client that only reads `result` fails safe.

```json
{ "result": "NULL", "error": { "code": "INVALID_JSON", "message": "The request body is not valid JSON." } }
```

## Privacy and CORS

- Logs hold only a SHA-256 of the receipt, the result and the reason codes. No names, facts or nonces.
- CORS allows any origin for `GET` and `POST` (and the `OPTIONS` preflight), with no cookies.

## Code

- Endpoint: [`api/receipts/verify.ts`](../api/receipts/verify.ts), logic in [`api/_lib/receipts/`](../api/_lib/receipts/).
- Receipt library: a pinned copy of iris-gate-person in [`api/_lib/iris-gate-person/`](../api/_lib/iris-gate-person/VENDORED.md).
- Tests: `node --experimental-strip-types --import ./tests/receipts/register.mjs --test tests/receipts/verify-endpoint.test.ts`
