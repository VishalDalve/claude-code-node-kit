# EJS standards

- `<%= value %>` HTML-escapes — use it for **all** data. `<%- %>` outputs raw HTML — use only for `include()` and HTML you generated and sanitized server-side (e.g. DOMPurify / sanitize-html on markdown output).
- Includes: `<%- include('partials/header', { title }) %>` — pass explicit locals.
- **Never pass request objects to `res.render`** (`res.render('page', req.query)` or `{ ...req.body }`): EJS treats some locals keys as render options, which has led to RCE (CVE-2022-29078 and later option-injection issues). Build a plain view-model object with only the fields the view needs. Keep EJS on the latest patched version.
- No business logic or DB calls in templates. Compute in the controller/view-model; templates only loop, branch on flags, and format.
- Escaping is context-specific: `<%= %>` is safe in element bodies and quoted attributes, **not** inside `<script>`, `href="javascript:…"`, `style`, or event handlers. To pass data to client JS, serialize safely: `<script id="data" type="application/json"><%- JSON.stringify(data).replace(/</g, '\\u003c') %></script>` and read it with `JSON.parse(el.textContent)`.
- Validate/allow-list URLs before putting them in `href`/`src` (only `https:` / relative).
- CSP via helmet; avoid inline scripts (or use nonces: generate per request, pass to `res.locals.cspNonce`, render `nonce="<%= cspNonce %>"`).
- CSRF protection for every state-changing form (synchronizer token or double-submit cookie; cookies `SameSite=Lax`/`Strict`, `HttpOnly`, `Secure`).
- Layout: `views/layouts`, `views/partials`, `views/pages/<feature>/`. Set `app.set('view cache', true)` in production (default when `NODE_ENV=production`).
- Format dates/money in the view-model with `Intl.DateTimeFormat` / `Intl.NumberFormat`, not ad-hoc string math.
