# Authentication & session standards

Use a maintained library or identity provider where you can. When you do build auth yourself, these rules apply.

## Passwords
- Hash with **argon2id** (`argon2` package), or **bcrypt** with cost ≥ 10 (`bcrypt`). bcrypt only uses the first 72 bytes of input, so enforce a max length or pre-hash.
- Never log, return, or store plaintext passwords. Compare with the library's `verify`/`compare`, never `===`.
- Check new passwords against length (≥ 12) and a breached-password list rather than composition rules.

## Access tokens (JWT)
- Short-lived: 5–15 min. Claims: `sub`, `exp`, `iat`, `jti`, `iss`, `aud`, plus a role/scope if needed. No PII.
- Verify with an explicit algorithm allow-list, issuer and audience:
  `jwt.verify(token, key, { algorithms: ['HS256'], issuer, audience })`. Never accept `alg: none` or let the token choose the algorithm.
- HS256 secret ≥ 256 bits, from the secret manager. When several services verify tokens, use asymmetric keys (RS256/ES256/EdDSA) so only the issuer holds the private key.
- Logout before expiry: delete the session/refresh token. If immediate access-token revocation is required, keep a denylist keyed by `jti` with TTL = `exp − now` (e.g. in Redis).

## Refresh tokens / sessions
- Opaque random value: `crypto.randomBytes(32).toString('base64url')`. Store only its **SHA-256 hash** server-side, with `userId`, `sessionId`, `familyId`, `expiresAt`.
- **Rotate on every use**: issue a new refresh token, invalidate the old one.
- **Reuse detection**: if an already-used refresh token is presented, revoke the whole token family (likely theft) and force re-login.
- Browsers: send it in an `HttpOnly; Secure; SameSite=Strict` (or `Lax`) cookie scoped to the refresh path. Never in `localStorage`.
- "Log out everywhere" = delete all sessions for the user.

## One-time tokens (password reset, email verification, magic links)
- 32 random bytes; store the SHA-256 hash only; include `type`, `userId`, `expiresAt` (reset ≤ 1 h, verify ≤ 24 h), `usedAt`.
- Consume atomically so it can be used only once:
  `UPDATE auth_tokens SET used_at = now() WHERE token_hash = $1 AND type = $2 AND used_at IS NULL AND expires_at > now() RETURNING user_id`.
- Issuing a new token of a type invalidates the user's previous unused ones of that type.
- After a successful password reset or change: revoke all of the user's sessions/refresh tokens and notify the user.
- Clean up expired tokens with a scheduled job, and index `expires_at` for it.

## Account enumeration & brute force
- Login, forgot-password and resend-verification return the same response (and similar timing) whether or not the account exists, e.g. "If that email is registered, we've sent a link."
- Rate-limit login/reset/verify per account **and** per IP, with backoff or temporary lockout. Log and alert on spikes.
- Compare secrets with `crypto.timingSafeEqual` (equal-length buffers), never `===`.

## Authorization
- Check permissions in the service layer on every resource access: role/scope **and** ownership/tenant (`WHERE tenant_id = $ctx.tenantId`).
- Return 404 rather than 403 for resources in another tenant, so their existence doesn't leak.
- Admin/ops endpoints (health details, logs, metrics) need separate credentials or network restrictions. Require MFA for admin users.

## Never
- Log tokens, cookies, Authorization headers, OTPs or reset links. Redact them in the logger config.
- Put tokens in URLs except one-time links, which must then be single-use and short-lived.
- Roll your own crypto primitives.
