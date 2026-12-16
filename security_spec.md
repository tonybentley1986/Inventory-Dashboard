# Security Specification — Bentley Dockside Inventory Management Dashboard

## 1. Data Invariants

1. **Ownership & Admin Isolation**: Every private inventory document (`/listings/{listingId}`) and broker settings record (`/brokerageSettings/{userId}`) requires a verified authenticated owner or verified administrator (`tony@tonybentley.ca` with `email_verified == true` or explicit `/admins/{uid}` entry).
2. **Public Projection Isolation**: Public website embeds only have read-only access to PII-free published projections (`/publicCatalog/{listingId}` where `showInGrid == true`, `/publicPages/{listingId}` where `isPublished == true`, and `/publicSiteConfig/default`).
3. **Document ID Hardening**: Every single-document path variable (`listingId`, `userId`, `configId`) must satisfy `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars). Singleton `publicSiteConfig` requires `configId == 'default'`.
4. **Immutable Ownership & Temporal Integrity**: `id`, `ownerId`, and `createdAt` cannot be mutated after creation; `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
5. **Strict Schema & Volumetric Bounds**: All documents validate required/allowed keys (`hasAll`/`hasOnly` on create, `affectedKeys().hasOnly(...)` on update), bounded string lengths, and capped array lengths.
