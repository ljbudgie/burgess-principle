// Test-only loader: lets Node run the TypeScript API files directly.
// The API files import './x.js' (needed by Vercel); here we map that to './x.ts'.
import { register } from 'node:module';

register(
  'data:text/javascript,' +
    encodeURIComponent(`
      import { existsSync } from 'node:fs';
      import { fileURLToPath } from 'node:url';
      export async function resolve(specifier, context, next) {
        if ((specifier.startsWith('./') || specifier.startsWith('../')) && specifier.endsWith('.js') && context.parentURL) {
          const tsUrl = new URL(specifier.slice(0, -3) + '.ts', context.parentURL);
          const jsUrl = new URL(specifier, context.parentURL);
          if (!existsSync(fileURLToPath(jsUrl)) && existsSync(fileURLToPath(tsUrl))) {
            return next(tsUrl.href, context);
          }
        }
        return next(specifier, context);
      }
    `),
  import.meta.url,
);
