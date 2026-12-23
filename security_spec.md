# MZ HOSIERY – Firestore Security Specification

## 1. Data Invariants

1. **Tenant / Owner Isolation (PII Protection)**: Every customer, order, payment, invoice, expense, and settings document resides strictly under `/users/{userId}/...`. Only the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`) may read, list, create, update, or delete records.
2. **Identity Integrity**: Every document contains `ownerId == request.auth.uid`, immutable after creation.
3. **Referential Integrity on Create**: Creating an `order`, `payment`, or `invoice` requires that `/users/{userId}/customers/$(incoming().customerId)` exists.
4. **Temporal Integrity**: `createdAt == request.time` on create; `updatedAt == request.time` on create and update; `createdAt` is immutable on update.
5. **Bounded Payloads & Strict Schemas**: No arbitrary shadow fields (`hasOnly` on create, `affectedKeys().hasOnly(...)` on update). All strings enforce `.size()` bounds. Arrays (`items` on orders/invoices) are bounded to `<= 50` entries and checked for map element type.
6. **Valid IDs**: Path document IDs on single-document operations (`get`, `create`, `update`, `delete`) must match `^[a-zA-Z0-9_\-]+$` and be `<= 128` chars.
7. **Numeric Integrity**: Amounts, quantities, and sequences are strictly validated numeric types with non-negative bounds where applicable.
8. **Enum Safety**: Order status, payment method, and expense category must match their exact allowlists.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Cross-Tenant Read**: User B attempts `get /users/userA/customers/cust1` -> DENIED.
2. **Cross-Tenant List**: User B attempts `list /users/userA/orders` -> DENIED.
3. **Identity Spoofing on Create**: User A creates a customer with `ownerId: "userB"` -> DENIED.
4. **Shadow Field Injection on Create**: User A creates a customer with extra field `isAdmin: true` -> DENIED.
5. **Shadow Field Injection on Update**: User A updates an order adding `secretFlag: true` -> DENIED.
6. **Unverified Email Write**: User A with `email_verified: false` creates an expense -> DENIED.
7. **Orphan Order Create**: User A creates an order referencing nonexistent `customerId: "ghost999"` -> DENIED.
8. **Invalid Order Status**: User A creates or updates an order with `status: "Hacked"` -> DENIED.
9. **Oversized String Poisoning**: User A sets customer `notes` to a 5,000-character string -> DENIED.
10. **Unbounded Line Item Array**: User A creates an order with 60 items (> 50) -> DENIED.
11. **Immortal Field Tampering**: User A updates a payment changing `createdAt` or `ownerId` -> DENIED.
12. **Client Timestamp Forgery**: User A creates an invoice with a fake past `createdAt` instead of `request.time` -> DENIED.

## 3. Rule Verification Plan

Rules are authored in `DRAFT_firestore.rules`, linted with `@firebase/eslint-plugin-security-rules`, audited against all 12 adversarial payloads above, finalized to `firestore.rules`, and deployed via `fax.DeployRules`.
