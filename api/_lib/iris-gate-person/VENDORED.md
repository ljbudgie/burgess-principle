# Vendored copy of @iris-gate/person (burgess-receipt-v1)

These five files are copied from
[ljbudgie/iris-gate-person](https://github.com/ljbudgie/iris-gate-person)
at commit `65a94f4246d586c504504612f59826701665de92`
(branch `feat/burgess-receipt-v1`, draft PR #6).

The only change is that relative imports end in `.js` (for example
`'./canonical'` became `'./canonical.js'`). This project's `package.json`
sets `"type": "module"`, and Node ES modules need the file extension.
Do not edit these files by hand. Change them upstream and copy them again.

Files: `canonical.ts`, `crypto.ts`, `issuer.ts`, `types.ts`, `burgess-receipt.ts`.

## How this will be pinned once PR #6 merges

1. Merge PR #6 in iris-gate-person and tag a release (for example `v1.1.0`).
2. Either publish `@iris-gate/person@1.1.0` to npm, or add a `prepare`
   script upstream so a Git dependency builds its `dist` on install.
3. Replace this folder with a pinned dependency, for example
   `"@iris-gate/person": "1.1.0"` or
   `"@iris-gate/person": "github:ljbudgie/iris-gate-person#v1.1.0"`,
   and change the imports in `api/_lib/receipts/` to `'@iris-gate/person'`.

Until then this copy is the pin: it is fixed to the commit above.
