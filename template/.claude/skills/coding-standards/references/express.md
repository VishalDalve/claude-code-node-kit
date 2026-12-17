# Express standards

## Version
- **Express 5**: rejected promises / thrown errors in async handlers are forwarded to error middleware automatically. Path syntax changed (`/*splat` named wildcards, no `?` optional chars — use `{/:param}`), `req.query` is a getter (read-only). Check the version in package.json before writing routes.
- **Express 4**: async handlers must forward errors explicitly — wrap them:
  ```ts
  export const ah = <T extends RequestHandler>(fn: T): RequestHandler =>
    (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
  ```

## Structure
```
src/app.ts          build the app (middleware, routes, error handler) — no listen()
src/server.ts       listen(), graceful shutdown, process handlers
src/modules/<f>/<f>.routes.ts      Router: path + validate + controller
src/modules/<f>/<f>.controller.ts  HTTP ↔ service mapping only
src/modules/<f>/<f>.service.ts     business rules
src/modules/<f>/<f>.repository.ts  DB access
src/common/middleware/             requestId, auth, validate, errorHandler
```
Exporting the app without `listen()` lets supertest run it in tests.

## Middleware order
1. `app.disable('x-powered-by')`; `app.set('trust proxy', <hop count or subnet>)` only if behind a proxy (never `true` blindly — it lets clients spoof IPs for rate limiting)
2. request ID + logger (pino-http)
3. `helmet()`; `cors({ origin: allowList, credentials })`
4. `express.json({ limit: '100kb' })` / `express.urlencoded({ extended: false, limit })`
5. rate limiting (express-rate-limit) on auth & expensive routes
6. routes
7. 404 handler
8. error handler (4 args, last)

## Validation
A `validate(schema)` middleware parses `body`/`params`/`query` with zod and puts the parsed value on `res.locals` (or `req.body` for body). In Express 5 don't assign to `req.query`. Reject unknown keys (`.strict()`).

## Error handler
```ts
export const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  const appErr = err instanceof AppError ? err : null;
  const status = appErr?.httpStatus ?? 500;
  if (status >= 500) req.log.error({ err }, 'unhandled error'); else req.log.warn({ err }, appErr?.code);
  res.status(status).json({
    error: { code: appErr?.code ?? 'INTERNAL', message: status >= 500 ? 'Internal server error' : appErr!.message, requestId: req.id },
  });
};
```

## Graceful shutdown
On `SIGTERM`/`SIGINT`: `server.close()` (stop new connections), wait for in-flight requests with a timeout, close DB pools / Mongoose connection, flush logger, `process.exit(0)`. Set `server.keepAliveTimeout` above the load balancer idle timeout.

## Don'ts
- No business logic in routes. No `res.send` from services.
- Never pass `req.body`/`req.query` directly into a DB query, `res.render`, or `Object.assign` onto a model (mass assignment).
- Don't use `body-parser` separately (built in since 4.16).
