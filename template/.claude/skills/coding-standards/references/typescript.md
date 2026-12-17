# TypeScript standards

## Compiler
`tsconfig.json` must have at least:
```jsonc
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "noFallthroughCasesInSwitch": true,
    "noImplicitReturns": true,
    "forceConsistentCasingInFileNames": true,
    "useUnknownInCatchVariables": true,   // included in strict; listed for clarity
    "skipLibCheck": true
  }
}
```
- Node ESM projects: `"module": "NodeNext"`, `"moduleResolution": "NodeNext"`, relative imports with `.js` extensions.
- NestJS (CommonJS + decorators): keep Nest CLI defaults (`experimentalDecorators`, `emitDecoratorMetadata`), add the strict flags above.
- Never relax compiler flags to make an error go away.

## Types
- `unknown` over `any`. Narrow with type guards or schema parsing (zod `parse` gives you the type).
- `any` / `as` casts / non-null `!` need a one-line justification comment. Prefer `satisfies` to check a literal against a type without widening.
- Model states with **discriminated unions**, not optional-field soup:
  ```ts
  type Payment =
    | { status: 'pending'; id: string }
    | { status: 'captured'; id: string; capturedAt: Date }
    | { status: 'failed'; id: string; reason: string };
  ```
  and make `switch` exhaustive with a `never` check.
- Constants: `as const` objects + derived union types. Avoid `enum` in new code (runtime cost, not erasable under `--erasableSyntaxOnly`); NestJS DTOs that need `@IsEnum` may use them.
- Brand IDs that must not be mixed: `type UserId = string & { readonly __brand: 'UserId' }`.
- Use `readonly` for properties and `ReadonlyArray<T>` for inputs you don't mutate.
- Explicit return types on exported functions and public methods.

## interface vs type vs class vs abstract class
| Use | When |
|---|---|
| `interface` | Object contracts a class implements, or that are extended (ports: `PaymentGateway`, `UserRepository`). |
| `type` | Unions, intersections, mapped/conditional types, function types, tuples. |
| `class` | Something with behaviour + state + injected dependencies (services, repositories, domain entities with invariants). |
| `abstract class` | Shared *implementation* among subclasses (template method). Also needed in Nest when you want an injection token without `@Inject('TOKEN')`. |

Prefer composition over inheritance; max one level of `extends` for app code. Domain errors are the main justified hierarchy: `AppError → NotFoundError | ConflictError | ValidationError | ForbiddenError`.

## Errors
```ts
export class AppError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly httpStatus: number,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = new.target.name;
  }
}
export class NotFoundError extends AppError {
  constructor(entity: string, id: string) {
    super(`${entity} ${id} not found`, 'NOT_FOUND', 404);
  }
}
```
In `catch (err)`, `err` is `unknown` — narrow with `instanceof` before use.

## Async
- Enable `@typescript-eslint/no-floating-promises` and `no-misused-promises`.
- `AbortSignal.timeout(ms)` for outbound `fetch`. Every outbound call has a timeout.

## Imports & modules
- `import type { X }` for type-only imports (`verbatimModuleSyntax` if the project uses it).
- No default exports in app code (named exports refactor and grep better), except where a framework requires them.
- `node:` prefix for built-ins: `import { readFile } from 'node:fs/promises'`.
