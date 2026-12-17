# JavaScript standards (no TypeScript)

- ESM: `"type": "module"` in package.json; `import`/`export`; `node:` prefix for built-ins. Don't mix CJS and ESM in one package unless forced.
- Type safety without TS: add `// @ts-check` at the top of files (or `"checkJs": true` in `jsconfig.json`) and JSDoc types. VS Code then type-checks for free:
  ```js
  // @ts-check
  /** @typedef {{ id: string, amountMinor: number, currency: 'INR'|'USD' }} Refund */

  /**
   * @param {Refund} refund
   * @returns {Promise<void>}
   */
  export async function saveRefund(refund) { /* ... */ }
  ```
- Validate all external input with a schema library (zod / joi) — there is no compiler to protect you.
- `const` by default, `let` when reassigned, never `var`. `===` always.
- Classes for stateful services with injected dependencies (constructor params), plain functions for pure logic. Private state with `#field`.
- "Interfaces" in JS: document the contract with a JSDoc `@typedef` / `@interface` and keep one implementation per file; inject it so tests can pass a fake.
- Errors: extend `Error`, set `this.name`, pass `{ cause }`. Never `throw 'string'`.
- No floating promises: every promise is awaited, returned, or has `.catch`. Enable ESLint `no-floating-promises` via typescript-eslint type-aware rules with `allowJs`/`checkJs`, or at minimum `require-await` and `no-return-await` hygiene.
- `structuredClone` for deep copies; avoid `JSON.parse(JSON.stringify())` (loses Dates, Maps, undefined).
- Numbers: `Number.isSafeInteger` checks for minor-unit money; `BigInt` beyond 2^53−1.
- Don't mutate function arguments; return new objects.
