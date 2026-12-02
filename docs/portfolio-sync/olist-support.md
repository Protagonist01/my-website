# Olist Support Agent evidence

The application is the `projects/olist-support` package inside a larger Git worktree. Deployment, harness and application documentation live outside the package.

- Package and API evidence in `projects/olist-support/pyproject.toml` and `projects/olist-support/src/olist_support/console_api.py`.
- Workflow and write evidence in `projects/olist-support/src/olist_support/workflow.py`, `workflow_postgres.py` and `business.py` within the package.
- Operational and deployed behavior in `docs/olist-console.md`, `docs/olist-workflow.md`, `docs/olist-azure-staging.md` and `olist_azure_staging.py`.
- Hosted routing is restricted to built-in fictional requests. The case study describes an application-controlled simulated refund flow.

## System architecture

```mermaid
flowchart LR
    Desk["Customer and reviewer desk"] --> API["FastAPI console"]
    API --> Router["Bounded intent router with hosted Nemotron"]
    API --> Graph["LangGraph and policy"]
    Graph --> DB[(PostgreSQL workflow and simulation ledger)]
```

## Request and action flow

```mermaid
flowchart TD
    Request["Fictional request"] --> Route["Intent proposal"]
    Route --> Facts["Scoped order evidence and policy"]
    Facts -->|status question| Read["Return order status"]
    Facts -->|eligible refund| Review["Exact-action review where required"]
    Review --> Confirm["Customer confirms action and amount"]
    Confirm --> Receipt["Guarded SIM receipt and readback"]
```

## Schema

Selected foreign keys from `business.sql`, `console.sql` and `customer_intent.sql` in the package. Order and case relationships use tenant-scoped identifiers.

```mermaid
erDiagram
    ORDERS ||--o{ REFUNDS : backs
    ACCOUNTS ||--o{ SESSIONS : owns
    CASES ||--o{ EVENTS : records
    CASES ||--o{ CHALLENGES : receives
```

## Media

The title card and fictional refund-review frame come from the existing four-case demo. The source recording includes a sign-in scene, so the gallery uses the reviewed stills. The local service was unavailable and the hosted demo requires sign-in.

The case study's demo video is the project's full narrated demo (1:39, with sound), re-encoded to H.264 at 1080p with English captions converted from its subtitle file. It was reviewed frame by frame before publishing: it shows the system diagrams, the hosted desk with built-in fictional requests (status, operator review, one cent over the refund limit, a rule-skipping request), customer confirmation of a fictional $37.25 refund and the ledger receipt. It contains no sign-in screen or credentials.
