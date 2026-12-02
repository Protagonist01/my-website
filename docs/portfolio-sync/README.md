# Portfolio sync

Add a local registry by copying `projects.example.json` to `projects.local.json`. Use absolute source paths, a marker file relative to each project root, and `null` for unavailable optional fields. A monorepo package can add `gitPaths`, an array of repository-relative Git pathspecs covering the project and its shared dependencies. When omitted, the scope is the registered project directory.

In Codex, invoke `$portfolio-sync all` or `$portfolio-sync <project-id>`. In Claude Code, open this repository and invoke `/portfolio-sync all` or `/portfolio-sync <project-id>`. Both use the same workflow and the current session's permissions. If the current environment blocks a source path, request scoped read access. Keep writable roots limited to the portfolio.

```powershell
node scripts/portfolio-sync.mjs check all
node scripts/portfolio-sync.mjs check beautiful-md
```

A check can return `ready`, `unchanged`, `protected`, or `blocked`. The state under `docs/portfolio-sync/state/` records the scoped source revision, whether local changes were included, a source fingerprint, media status and hashes of the generated files. The CLI performs preflight and records verified work. The Codex skill performs the source analysis, writing, media review and integration.

Source references and diagrams are in the notes for [Beautiful MD](beautiful-md.md), [Olist Support Agent](olist-support.md), and [Revenue Integrity](revenue-integrity.md).
