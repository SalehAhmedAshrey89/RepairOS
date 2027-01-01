# RepairOS Mobile V3 Architecture

RepairOS is an Android-first, Arabic RTL repair-workshop application. The
implemented product is `mobile/`; this repository does not contain a web
backend, API gateway, cloud database, authentication service, message broker, or
external integrations.

## Runtime shape

```mermaid
flowchart TB
    TECH["Technician / Manager / Owner / Auditor"]
    UI["Expo Router screens<br/>mobile/app/"]
    REPO["Local repositories<br/>mobile/src/repositories/"]
    DOMAIN["Domain rules<br/>mobile/src/domain/"]
    SQLITE[("SQLite on device<br/>expo-sqlite")]
    FILES["Optional local attachment URIs"]

    TECH --> UI
    UI --> REPO
    REPO --> DOMAIN
    REPO --> SQLITE
    UI --> FILES
```

The application is hybrid offline-first and single-device/single-user. SQLite
is the only workshop-data store and source of truth. Supabase Auth may be added
only as an optional identity provider: it must not be required for local use,
and no fault, measurement, part, or repair-history data may be synchronized or
sent to Supabase. Analytics and external AI are not part of the current runtime.

## Code boundaries

| Area | Responsibility |
|---|---|
| `mobile/app/` | Arabic RTL screens and Expo Router navigation; no SQL or domain policy |
| `mobile/src/components/` | Reusable presentation components |
| `mobile/src/domain/` | Pure workflow, risk, measurement, BoardView, inventory, and similarity rules |
| `mobile/src/repositories/` | Local queries and transactional use cases |
| `mobile/src/db/database.ts` | SQLite connection, V1→V3 migrations, constraints, triggers, and read models |
| `mobile/docs/` | Operating procedures, data dictionary, setup, migration policy, and acceptance tests |

The UI calls repositories; repositories apply domain rules and transact with
SQLite. Database constraints independently guard critical invariants such as
authorized repair, manager-controlled release, required QC, append-only
measurements, immutable events, and stock-ledger balance.

## Main work path

Implementation order: `Risk → Case Lab → BoardView → Donor DNA → Learning`. These
are now working, local-data-backed screens, supported by ticket intake and the
guarded authorization/QC/release workflow.

Work path: `intake → risk review → Case Lab / measurements → authorized repair → QC → manager release → delivery → learning`.

Risk is an explainable, evidence-backed priority aid, not a diagnosis. Case
similarity is local workshop history, not proof. BoardView only compares
verified-good samples with the exact model, board revision, test point, mode,
board state, and unit; fewer than five matching samples is insufficient for a
field reference. Donor boards and harvested parts retain provenance.

## Local data and trust boundaries

- SQLite is private to the application installation and has no synchronization.
  Supabase Auth is an optional future identity boundary, not a repair-data
  synchronization service; local use remains fully available without a login.
- Operator profiles organize workflow and accountability; they are not login
  credentials or a security boundary against the device owner.
- SQLite and local backup files are not encrypted in this release. Do not enter
  real customer information until device protection and backup handling have
  been approved.
- Attachment records retain local URIs; they do not upload files.
- The database schema is at version 3. Schema changes require a new numbered,
  transactional migration; existing V1/V2 migrations must not be rewritten.

## Delivery and known boundaries

`mobile/` is the single application package. `npm run start` launches its Expo
development server; a handset can connect with Expo Go and a computer can use
the Android emulator. A physical-device acceptance run is still required before
production use. See [the Arabic setup guide](mobile/docs/SETUP_GUIDE.md) and
[the final acceptance plan](mobile/docs/FINAL_TEST_PLAN.md).

Work-cell assignment, full purchasing workflows, JSON backup and restore,
encryption, and physical Android acceptance remain explicit follow-up work. Do
not represent these as implemented capabilities.
