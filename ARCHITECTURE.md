# RepairOS Architecture

RepairOS is a local-first repair-workshop application. The current product
implementation is the Expo/React Native client in [`mobile/`](mobile/README.md);
the Python prototype is separate and is not the mobile app's server or database.
This document describes the implemented architecture, not planned integrations.

```mermaid
flowchart TB
    USER["Workshop operator"] --> UI["Expo Router screens"]
    UI --> REPO["Repositories"]
    REPO --> DOMAIN["Domain rules"]
    REPO --> DB[("On-device SQLite")]
    DB --> REPO
    REPO --> UI
    DOMAIN --> REPO
    DOCS["Policies, schema reference, and migrations"] -. guide .-> DOMAIN
    DOCS -. guide .-> DB
```

## Layers and ownership

| Layer | Location | Responsibility |
|---|---|---|
| Presentation | `mobile/app/` | Navigation and user interaction; no business rules or direct SQL |
| Repositories | `mobile/src/repositories/` | Local queries and transactions; the application-facing entry point for data changes |
| Domain | `mobile/src/domain/` | Typed business rules that can be tested independently of the UI and SQLite |
| Persistence | `mobile/src/db/database.ts` | Database initialization, versioned migrations, constraints, triggers, and local invariants |
| Reference docs | `mobile/docs/` | Data dictionary, migration policy, privacy boundaries, and operational requirements |

SQLite on the device is the source of truth. There is currently no API, remote
sync, account authentication, analytics, or external AI service. Local operator
profiles support attribution and in-app workflow; they are not authentication
or a security boundary against someone with access to the device or database.

## Data change path

1. A screen invokes a repository operation rather than issuing SQL.
2. The repository applies the relevant domain rule and performs related writes
   in a database transaction.
3. SQLite constraints and triggers enforce invariants that must hold regardless
   of which repository operation made the change.
4. The repository returns the resulting data for presentation.

Keep business decisions in the domain or repository, not in screen components.
Keep database-specific behavior in repositories and the database layer, not in
domain rules. Use the existing repository for a data context before adding a
new abstraction.

## Updating persisted data

- Treat `mobile/src/db/database.ts` as the authoritative schema and migration
  implementation; the SQL under `mobile/docs/` is a reference/read-model aid.
- Never edit a released migration to change an existing installation. Add a
  higher `PRAGMA user_version` migration and make it transactional.
- Preserve existing identifiers, relationships, and user data during upgrades.
  Verify upgrades from the previous supported schema, not only fresh installs.
- Keep measurements, approvals, ticket events, audit entries, and stock
  movements append-only. Correct them with a linked record rather than
  overwriting history.
- Do not delete repair tickets; archive them. Route ticket status changes
  through the workflow transition rule and record the actor and event.
- Keep datasheet references separate from technician measurements. Derived
  insights must retain their source and uncertainty and must not silently
  change operational records.
- Treat imported files and backups as untrusted input. Validate their schema,
  identifiers, and relationships before writing anything.

The database and any future JSON backup are unencrypted in this version. Do not
store passwords or secrets in them, and do not send customer or measurement
data outside the device. Any change to these boundaries requires an explicit
product and privacy decision.

## Extending the architecture

Add a capability at the narrowest existing layer that owns it. Introduce a new
integration or persistence boundary only when a concrete use case requires it;
document the data flow, privacy impact, failure behavior, and migration or
compatibility plan before implementation. A future backend or synchronization
service is not part of the current architecture and must not be assumed by
clients or documentation.
