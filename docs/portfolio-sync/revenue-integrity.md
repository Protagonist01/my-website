# Revenue Integrity evidence

The registry uses the Git worktree root because the walkthrough CLI, its interface and its Azure deploy scripts are top-level files. The installable backend package is `projects/revenue-integrity`.

- Local walkthrough evidence in `revenue_demo_cli.py`, `revenue_demo.py`, `revenue_demo_web.py`, `docs/revenue-walkthrough.md` and `docs/revenue-reconciliation.md`.
- Hosted assessment evidence in `revenue_demo_model.py` and `docs/revenue-azure-demo.md`. Hosted OpenRouter/Nemotron assessment is restricted to registered fictional agreements and has a PostgreSQL-backed attempt budget.
- Transaction and schema evidence in `projects/revenue-integrity/src/revenue_integrity/operations.py`, `operations.sql` and `console.sql`.
- The walkthrough demonstrates review and idempotent correction in a fictional scenario. Customer billing qualification remains pending.

## System architecture

```mermaid
flowchart LR
    UI["Operator and reviewer interface"] --> API["FastAPI walkthrough"]
    API --> Assess["Deterministic parser locally or hosted model"]
    API --> Reconcile["Reconciliation and approval rules"]
    Reconcile --> DB[(PostgreSQL operations and ledger)]
```

## Correction flow

```mermaid
flowchart TD
    Agreement["Pinned agreement and citation"] --> Check["Validate source facts"]
    Invoice["Versioned invoice facts"] --> Compare["Exact amount comparison"]
    Check --> Compare
    Compare --> Proposal["Approval digest for the exact correction"]
    Proposal --> Review["Separate reviewer"]
    Review --> Store["Transactional correction and receipt"]
    Store --> Replay["Duplicate delivery returns stored receipt"]
```

## Schema

The arrows describe application-level associations between `revenue.records`, `revenue.proposals` and `revenue.ledger`. The account-to-session link is defined in the web authentication schema.

```mermaid
flowchart LR
    Records["Records · tenant, resource, invoice version"] --> Proposals["Proposals · tenant, operation, proposed action"]
    Proposals --> Ledger["Ledger · unique receipt and original operation"]
    Accounts["Console accounts"] --> Sessions["Console sessions"]
```

## Media

The source repository includes an animated local walkthrough with fictional billing data. The local endpoint was unavailable and the hosted walkthrough requires sign-in.

The case study's demo video is the project's full narrated demo (2:07, with sound), re-encoded to H.264 at 1080p with English captions converted from its subtitle file. It was reviewed frame by frame before publishing: it shows the system diagrams, the hosted walkthrough on fictional SIM invoices (an overbilled subscription corrected from 35.00 to 30.00 after a second reviewer approves the exact change, a repeated delivery returning the same receipt, and a missing-price case that proposes nothing) and Azure delivery. It contains no sign-in screen or credentials. The narration's sampled-review step is described as a future direction, not current behaviour. The uncommitted source change at this sync adds a walkthrough badge stating whether the Nemotron cross-check matched the cited lines; it does not change any case-study claim.
