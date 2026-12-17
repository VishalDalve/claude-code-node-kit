# NestJS standards

## Structure
One feature module per bounded area: `refunds.module.ts`, `refunds.controller.ts`, `refunds.service.ts`, `refunds.repository.ts`, `dto/*.dto.ts`, `*.spec.ts`. Use the Nest CLI (`nest g resource`) to keep naming consistent.

## Bootstrap (main.ts)
```ts
const app = await NestFactory.create(AppModule, { bufferLogs: true });
app.useLogger(app.get(Logger));            // nestjs-pino
app.use(helmet());
app.enableCors({ origin: config.corsOrigins });
app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
app.enableShutdownHooks();                 // OnModuleDestroy / beforeApplicationShutdown run on SIGTERM
app.enableVersioning({ type: VersioningType.URI });
await app.listen(config.port);
```

## Rules
- Controllers: routing, DTO validation, auth decorators, mapping to response DTOs. No business logic, no repository calls.
- Services: business rules; inject repositories/clients through **interfaces + tokens** so tests can swap them:
  ```ts
  export const PAYMENT_GATEWAY = Symbol('PAYMENT_GATEWAY');
  export interface PaymentGateway { refund(input: RefundInput): Promise<RefundResult>; }
  // module: { provide: PAYMENT_GATEWAY, useClass: StripeGateway }
  // service: constructor(@Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway) {}
  ```
- DTOs: `class-validator` + `class-transformer` decorators; separate Create/Update/Response DTOs (`PartialType`, `PickType` from `@nestjs/mapped-types` or `@nestjs/swagger`). Never return entities/documents directly — map to response DTOs to avoid leaking fields.
- Config: `@nestjs/config` with a validation schema (zod/Joi) so the app fails fast on bad env. Inject typed config, don't read `process.env` in services.
- Errors: throw domain errors from services; one global `ExceptionFilter` maps them to HTTP. Use Nest's `HttpException` subclasses only in controllers/filters.
- Guards for authn/authz (`@UseGuards`), interceptors for cross-cutting response shaping/timeouts, pipes for validation. Don't do auth in interceptors.
- Avoid `forwardRef` — a circular dependency means a missing module or a misplaced responsibility.
- Default provider scope (singleton). Request-scoped providers cascade and cost performance; use `AsyncLocalStorage` (e.g. nestjs-cls) for request context instead.
- Transactions: pass the transaction/entity manager explicitly or use a CLS-based transactional helper; never hold a transaction across an external HTTP call.
- Swagger: `@nestjs/swagger` decorators on DTOs/controllers so the contract matches PLAN §6.3.

## Testing
`Test.createTestingModule({ providers: [Service, { provide: TOKEN, useValue: fake }] }).compile()`. E2E with `app.getHttpServer()` + supertest, global pipes applied the same as `main.ts` (extract a `configureApp(app)` function and call it in both).
