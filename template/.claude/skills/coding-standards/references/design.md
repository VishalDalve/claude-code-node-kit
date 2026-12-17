# Design: SOLID, hierarchy, patterns — pragmatic edition

Use these to keep code changeable, not as a checklist to add layers. **The simplest design that keeps business rules testable wins.**

## SOLID in a Node backend
| Principle | What it means here | Smell that you broke it |
|---|---|---|
| **S**ingle responsibility | A class/module has one reason to change: controller (HTTP), service (rules), repository (persistence), client (external API). | A service that builds SQL *and* sends emails *and* formats HTTP responses. |
| **O**pen/closed | Add behaviour by adding a new implementation (strategy), not editing a growing `switch`. | `if (provider === 'stripe') … else if (provider === 'razorpay')` repeated in several places. |
| **L**iskov substitution | Every implementation of an interface honours the same contract (inputs, errors, side effects). | A fake repository that never throws `NotFound` while the real one does — tests lie. |
| **I**nterface segregation | Small role interfaces: `RefundReader`, `RefundWriter`, not one 30-method `Repository`. | Classes implementing methods with `throw new Error('not implemented')`. |
| **D**ependency inversion | Services depend on interfaces they own (`PaymentGateway`); infrastructure implements them; wiring happens in the composition root. | `new StripeClient()` inside a service; tests need `jest.mock('stripe')`. |

## Hierarchy rules
- Interfaces (ports) live next to the code that **uses** them (service/domain), implementations (adapters) in infrastructure.
- Prefer composition: inject collaborators. Inheritance only for: error hierarchy, framework base classes, a genuine template method.
- Max depth of 2 for app class hierarchies.
- Entities with invariants are classes with private state and intention-revealing methods (`order.refund(amount)` throws if over balance). Plain data crossing boundaries are types/DTOs.

## Patterns that pay for themselves
- **Repository** for persistence boundaries.
- **Strategy** for provider/algorithm selection (payment providers, pricing rules) + a small factory/registry.
- **Adapter** for every third-party SDK, so its types don't leak.
- **Outbox** for "write to DB and publish an event/call an API" consistency.
- **Idempotency key** for any retryable write.
- **Result/Either** only if the codebase already uses it; otherwise typed exceptions.

## YAGNI guardrails
- No interface with one implementation *unless* it's an I/O boundary you need to fake in tests.
- No generic base service/repository until three concrete ones share real code.
- No event bus, CQRS or microservice split without an NFR in the PLAN that requires it.
