---
name: write-tests
description: Write Jest unit, integration and e2e tests for Node.js backends in TypeScript or JavaScript (Express, NestJS, PostgreSQL, MongoDB, EJS views) mapped to acceptance criteria, with correct mocking boundaries, fixtures, coverage gates and no flaky patterns. Use when adding or changing code, when asked to write/fix/improve tests, raise coverage, or verify ACCEPTANCE.md criteria.
argument-hint: "[file, module or AC ids]"
---

# write-tests

## 0. Detect the setup (don't assume)
- Read `package.json` (jest version, `ts-jest` / `@swc/jest` / `babel-jest`, `"type": "module"`), `jest.config.*`, and one existing test to copy its conventions.
- No Jest config yet? Propose `templates/jest.config.ts` (TS) or `templates/jest.config.mjs` (JS) from this skill folder and ask before adding dependencies.
- ESM JavaScript under Jest needs `node --experimental-vm-modules node_modules/jest/bin/jest.js`; and `jest.mock` hoisting doesn't apply to ESM — use `jest.unstable_mockModule` + dynamic `import()`. Prefer dependency injection so you rarely need module mocks.

## 1. Decide what to test (from ACCEPTANCE.md first)
| Layer | Test type | Real or fake |
|---|---|---|
| Domain/service logic | unit | fake repositories/clients via injected interfaces |
| Repository / queries / migrations | integration | **real DB**: Testcontainers (`@testcontainers/postgresql`, `@testcontainers/mongodb`) or `mongodb-memory-server` (use its replica-set mode for transactions) |
| HTTP routes, validation, auth, error mapping | integration/e2e | `supertest` against the exported app (no `listen()`); real DB or faked service per test intent |
| EJS views | render test | `ejs.renderFile` with a view-model; assert escaping of `<script>` input and key content |
| External APIs | contract at the adapter | `nock` / `msw` for HTTP; never call real third-party services |

Name tests after the AC they prove: `it('AC2: returns original response for a repeated Idempotency-Key', …)`.

## 2. Rules for good tests
- **AAA** (Arrange, Act, Assert), one behaviour per test, test name = expected behaviour.
- Test behaviour through public APIs, not private methods or call order. Only assert on mocks for side effects that *are* the behaviour (e.g. "gateway.refund called once with X").
- Mock at process boundaries only (network, clock, randomness, filesystem). Don't mock the thing under test or your own pure functions.
- Every FR gets happy path + at least one negative case: validation error, unauthorized/forbidden, not found, conflict/duplicate, dependency failure/timeout.
- Money, dates, boundaries: test 0, 1, max, max+1, negative, rounding, time-zone edges.
- Deterministic: `jest.useFakeTimers()` / `jest.setSystemTime()` for time; seed or inject random/UUID generators; no `setTimeout` sleeps — await the condition.
- Isolated: each test builds its own data via factories (`buildRefund({ amountMinor: 400 })`); no ordering dependencies; clean DB state per test (truncate/transaction rollback) or per file with unique tenant IDs.
- Async errors: `await expect(promise).rejects.toThrow(ConflictError)` — never a `try/catch` without `expect.assertions(n)`.
- Snapshots only for stable serialized output (e.g. an error body shape), never for large objects that change often.
- Never `test.skip`/`.only` in committed code; never loosen an assertion to make it pass.

## 3. Config defaults (in jest config)
`clearMocks: true`, `restoreMocks: true`, `testEnvironment: 'node'`, `coverageProvider: 'v8'`, `collectCoverageFrom: ['src/**/*.{ts,js}', '!src/**/*.d.ts', '!src/**/index.{ts,js}', '!src/main.{ts,js}']`, `coverageThreshold.global` ≥ 80 lines/branches/functions/statements (raise per project). Separate `jest.integration.config` or `--selectProjects` for DB tests; run DB tests with `--runInBand` if they share one database.

## 4. Framework specifics
- **NestJS:** `Test.createTestingModule({ providers: [Svc, { provide: TOKEN, useValue: fake }] }).compile()`; e2e: create the app, apply the same `configureApp()` as `main.ts`, `await app.init()`, `request(app.getHttpServer())`, `await app.close()` in `afterAll`.
- **Express:** `request(app)`; build the app via a factory that accepts dependencies so tests can pass fakes.
- **Mongoose:** connect once in `beforeAll`, `deleteMany({})` per collection in `afterEach` (test DB only), `disconnect()` + stop server in `afterAll`.
- **pg:** run migrations once against the container; wrap each test in `BEGIN … ROLLBACK` or truncate tables; `pool.end()` in `afterAll`.

## 5. Finish
Run the tests you wrote **and** the full suite. Show the summary line and coverage for changed files. Detect open handles with `--detectOpenHandles` if Jest doesn't exit. Update the Evidence column in ACCEPTANCE.md.
