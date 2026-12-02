---
name: portfolio-sync
description: Sync one project or all registered projects into this portfolio, including case studies, architecture diagrams, and safe demo media.
argument-hint: "[all or project-id]"
---

From the portfolio repository root, read `.agents/skills/portfolio-sync/SKILL.md` and follow its workflow. Use `$ARGUMENTS` as the registry target. If the target is missing, ask whether to sync all projects or one registry ID.

Use this Claude Code session's permissions for cross-directory reads. If a source path is blocked, request only the access needed to read it and keep processing accessible projects. Write all output inside the portfolio repository.
