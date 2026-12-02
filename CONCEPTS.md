# Concept answers - candidate review required

These are AI-generated study notes. Read the code, verify the statements, and rewrite them in your own words before submission. Each answer has four short lines.

## 1. Authentication and authorization

Authentication establishes who is making a request; login checks a salted password hash.
The server signs a JWT and `/auth/me` resolves its subject to a database user.
Authorization decides which actions that user can perform on a particular resource.
REST role/ownership checks and tracking-order checks enforce it; mobile guards improve navigation.

## 2. JWT and safe storage

A JWT has a header, payload and signature; its payload is readable, not encrypted.
The server verifies HS256, signature, issuer, subject and expiry before trusting a session.
This native app keeps the token in SecureStore; AsyncStorage is plain storage and unsuitable here.
Memory loses sessions on restart; browser localStorage risks XSS, while secure cookies need CSRF handling.

## 3. WebSocket instead of repeated REST polling

A WebSocket keeps a connection open so new coordinates and statuses can be pushed promptly.
Polling repeatedly opens request/response work even when the agent has not moved.
The app sends an initial authentication frame and receives the latest point plus subsequent changes.
Persistent connections still need authorization, reconnection, expiry handling and lifecycle cleanup.

## 4. SQL, MongoDB and SQLite

Users, orders and payments have strong relationships and benefit from SQL constraints and transactions.
Location histories can grow rapidly; MongoDB is one option for flexible time-series documents and TTL expiry.
It is not required for Track D: this app stores only the latest point on the SQLite order row.
SQLite suits a small local mock and isolated tests; larger multi-instance services may need PostgreSQL.

## 5. Trustworthy payment verification

The server reads the saved order price and creates a Stripe test PaymentIntent with its order metadata.
PaymentSheet handles card collection; the mobile success result alone does not mark an order paid.
The server retrieves the intent and checks succeeded, test mode, amount, currency and association.
The conditional CREATED-to-PAID update is repeatable and does not undo assignment or delivery.

## 6. Three security risks and mitigations

Broken access control is addressed by role and ownership checks on REST and tracking subscriptions.
SQL injection is addressed by binding query values rather than concatenating input into SQL.
Credential theft is reduced with salted scrypt password hashes, expiring JWTs and SecureStore.
These controls are not complete production hardening; TLS, rate limiting and token revocation remain follow-up work.

## 7. Microservices

A microservice owns a focused capability and communicates with other services through defined APIs.
It can be deployed or scaled independently, such as scaling tracking separately from authentication.
The tradeoff is more network failures, deployment complexity and cross-service data coordination.
This assignment uses one Express service because a small monolith is easier to build and explain in 48 hours.

## 8. Three AWS services

ECS could run the API container and manage its deployment and scaling.
RDS PostgreSQL could hold relational users, orders and payment associations after replacing local SQLite.
Secrets Manager could provide JWT and Stripe secrets without putting them in source control.
This is a proposal only; no AWS resources or deployment were created for this assignment.

## 9. Unit and integration tests

A unit test isolates one small operation; `core.test.ts` checks password/JWT and movement functions.
An integration test checks cooperating parts; `routes.test.ts` runs Express with an in-memory SQLite database.
`tracking.test.ts` exercises real message handlers with an in-process socket double, not TCP transport.
`app.test.ts` is the separate HTTP/WebSocket transport suite and could not pass in the restricted environment.

## 10. Unnecessary React re-renders

Inline row callbacks and rendering every record can cause extra work as lists grow.
OrderList uses FlatList to virtualize rows, React.memo for the row and useCallback for rendering/navigation.
Stable order IDs identify rows; paginated API reads avoid loading all orders at once.
LiveMap is memoized so unrelated detail-screen changes can skip it; a new coordinate still updates the map.

## 11. AI-generated code reviewed or optimized

The generated tracking flow was revised to compare a new point with the last successfully sent point.
It discards stale async GPS results, prevents overlapping reads and closes timers/sockets on focus/app changes.
The actual filter accepted 1 of 30 synthetic stationary samples versus 30 without filtering.
This is an AI-assisted implementation and measured logical result; candidate review and Android verification remain necessary.
