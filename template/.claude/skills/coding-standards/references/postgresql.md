# PostgreSQL standards

## Queries
- Parameterized only: `pool.query('SELECT … WHERE id = $1', [id])`. Dynamic identifiers (sort column) come from an allow-list, never from input directly.
- Select explicit columns, not `SELECT *`, in application code.
- Paginate with keyset (`WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT $3`) for large tables; `OFFSET` gets slower with depth.
- Avoid N+1: batch with `WHERE id = ANY($1::uuid[])` or a join.
- Check new queries with `EXPLAIN (ANALYZE, BUFFERS)` on realistic data when they hit big tables.

## Connections & transactions (node-postgres)
```ts
const client = await pool.connect();
try {
  await client.query('BEGIN');
  // … work using client, not pool …
  await client.query('COMMIT');
} catch (err) {
  await client.query('ROLLBACK');
  throw err;
} finally {
  client.release();
}
```
- One shared `Pool` per process, sized for (DB max_connections / instances). Set `statement_timeout` and `idle_in_transaction_session_timeout`.
- Keep transactions short; never call external HTTP inside one.
- Concurrency: `SELECT … FOR UPDATE` on rows you read-then-write, or `UPDATE … WHERE version = $n` optimistic locking. Use `SERIALIZABLE` only with a retry loop on `40001`.
- Idempotency: a unique constraint on `(tenant_id, idempotency_key)` + `INSERT … ON CONFLICT DO NOTHING RETURNING`.

## Schema
- Types: `uuid` or `bigint` identity PKs; `timestamptz` (never `timestamp`); `numeric(p,s)` or `bigint` minor units for money; `text` + `CHECK` over `varchar(n)` unless the limit is a real rule; `jsonb` only for genuinely schemaless data.
- Constraints in the DB, not just in code: `NOT NULL`, `CHECK`, `UNIQUE`, `FOREIGN KEY` with an explicit `ON DELETE`.
- Index every FK used in joins and every column in frequent `WHERE`/`ORDER BY`; partial indexes for hot subsets (`WHERE status = 'pending'`).
- `created_at`/`updated_at timestamptz NOT NULL DEFAULT now()`.

## Migrations
- Versioned, committed, reviewed, run by a tool (node-pg-migrate, Knex, Prisma Migrate, TypeORM migrations) — never `synchronize: true` outside throwaway local dev.
- Every migration has a tested down/rollback, or is explicitly marked irreversible with a reason.
- Zero-downtime on big tables:
  - `CREATE INDEX CONCURRENTLY` (cannot run inside a transaction block — configure the tool accordingly).
  - Add `NOT NULL` via `CHECK (col IS NOT NULL) NOT VALID` → `VALIDATE CONSTRAINT` → `SET NOT NULL`.
  - Adding a column with a constant default is metadata-only on PG 11+; volatile defaults rewrite the table.
  - Renames/drops: expand → deploy code that handles both → backfill in batches → contract.
- Set `lock_timeout` in migrations so they fail fast instead of queueing behind long transactions.
