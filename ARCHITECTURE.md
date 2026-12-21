# Project Architecture Overview

This architecture organizes the project into clear layers, separates dependencies
through stable interfaces, and exposes integration points that support growth
and independent development.

```mermaid
flowchart TB
    subgraph Clients["Presentation & Client Layer"]
        WEB["Web Application"]
        MOBILE["Mobile Application"]
        ADMIN["Administration Portal"]
    end

    subgraph Edge["Delivery & Integration Edge"]
        CDN["CDN"]
        GW["API Gateway"]
        AUTH["Identity & Access"]
    end

    subgraph Application["Application Layer"]
        API["API/Application Services"]
        WORKFLOW["Workflow & Background Jobs"]
        DOMAIN["Domain & Business Rules"]
    end

    subgraph Integration["Integration & Dependency Layer"]
        MQ["Message Broker"]
        SEARCH["Search Service"]
        PAY["Payment Provider"]
        MAIL["Email Provider"]
        EXT["External APIs"]
    end

    subgraph Data["Data & Platform Layer"]
        DB[("Primary Database")]
        CACHE[("Cache")]
        OBJECT[("Object Storage")]
        OBS["Observability"]
        CI["CI/CD & Infrastructure"]
    end

    USERS["Users"] --> WEB
    USERS --> MOBILE
    USERS --> ADMIN

    WEB --> CDN
    MOBILE --> GW
    ADMIN --> GW
    CDN --> GW

    GW --> AUTH
    GW --> API
    API --> DOMAIN
    DOMAIN --> DB
    DOMAIN --> CACHE
    API --> MQ
    API --> OBJECT

    WORKFLOW --> MQ
    WORKFLOW --> DOMAIN
    WORKFLOW --> SEARCH
    WORKFLOW --> PAY
    WORKFLOW --> MAIL
    API --> EXT

    API --> OBS
    WORKFLOW --> OBS
    DB --> OBS
    CI --> API
    CI --> WEB
    CI --> MOBILE
```

## Layer Responsibilities

| Layer | Responsibility | Extension guideline |
|---|---|---|
| Presentation | User interfaces and client-side experiences | Keep backend assumptions out of UI components |
| Delivery edge | Routing, authentication, TLS, and request limits | Add new clients through the gateway without exposing internal services |
| Application | API orchestration and business use cases | Add bounded services behind stable interfaces |
| Integration | External systems and asynchronous dependencies | Use adapters and queues to isolate provider failures |
| Data/platform | Persistence, caching, storage, deployment, and monitoring | Scale and replace components independently |

## Dependency and Integration Boundaries

- Presentation layers depend on the API gateway, not directly on data stores.
- Application services depend on domain interfaces and integration abstractions.
- External providers are accessed through adapters that define retries, timeouts,
  and fallback behavior.
- Asynchronous work uses the message broker to reduce coupling between services.
- Shared data contracts, schema migrations, and API versions are managed through
  explicit compatibility policies.
