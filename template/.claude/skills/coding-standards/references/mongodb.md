# MongoDB / Mongoose standards

## Schema
- Define a Mongoose schema for every collection with types, `required`, `enum`, `min/max`, and `{ timestamps: true }`. `strict` mode on (default) so unknown fields are dropped.
- Model for access patterns: embed data read together and bounded in size; reference when it grows without bound or is shared. **No unbounded arrays** in a document (16 MB limit, slow updates).
- Money: `Decimal128` or integer minor units (`Number` safe-integer / `Long`). Never plain `Number` with fractions.
- Declare indexes in the schema (`schema.index({ tenantId: 1, createdAt: -1 })`), compound in ESR order (Equality, Sort, Range). Turn `autoIndex` off in production and build indexes via migration/deploy step.
- Unique business keys get a unique index (e.g. `{ tenantId: 1, idempotencyKey: 1 }, { unique: true }`).

## Queries
- **NoSQL injection:** never pass `req.body`/`req.query` objects straight into a filter — `{ email: req.body.email }` becomes `{ email: { $ne: null } }` if the client sends an object. Validate types with a schema first, and enable `mongoose.set('sanitizeFilter', true)` as defence in depth.
- Avoid `$where` and `$function` (server-side JS).
- `.lean()` for read-only queries; project only needed fields (`.select('a b c')`).
- Paginate with range queries on an indexed field (`_id` or `createdAt` + `_id`), not large `skip()`.
- Atomic updates with operators (`$inc`, `$set`, `$push` with `$slice`) and conditions in the filter (`{ _id, version }` / `{ _id, balance: { $gte: amt } }`) instead of read-modify-save.
- `findOneAndUpdate(..., { new: true, runValidators: true })` — validators don't run on updates unless asked.
- Check slow queries with `.explain('executionStats')`; a `COLLSCAN` on a hot path is a bug.
- ObjectId validation: `Types.ObjectId.isValid()` accepts any 12-character string; use `/^[a-f\d]{24}$/i` for request params.

## Transactions
- Multi-document transactions need a replica set (use a single-node replica set locally). Use `session.withTransaction()` which retries on transient errors; pass `{ session }` to every operation inside.
- Prefer single-document atomic designs; use transactions only when an invariant really spans documents.

## Connections
- One connection per process at startup; set `serverSelectionTimeoutMS`, `maxPoolSize`; listen to connection events and log them; close on shutdown.
- Never `dropDatabase()`/`deleteMany({})` in app code outside test setup.
