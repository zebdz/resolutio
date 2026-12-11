# Documentation index

Start here to find current work and task-relevant documentation. Read linked documents as needed;
this index does not require loading every reference or historical plan.

## Poll sealing and verification

Implemented on `blockchain` and rehearsed locally on 2026-11-20. [Approved design](2026-09-11-poll-seal-and-anchor-design.md) · [Completed phases and evidence](../plans/archive/2026-09-15-poll-seal-and-anchor.md)

- [Browser verification, standalone verifier and Bitcoin checks](Poll-Seal-Verifier.md)
- [Rollout, monitoring and rollback](Poll-Seal-Rollout.md)
- [Visual walkthrough](poll-seal-and-anchor-flow.html)
- Voter guides in [English](how-your-vote-is-protected.html) and [Russian](how-your-vote-is-protected-ru.html)

## Berezka historical import

Native meetings with question files, organization reports, linked protocols and member access rehearsed on PostgreSQL 17. Production execution belongs to the operator. [Runbook](Berezka-Import.md) · [Approved mappings, verification and exceptions](../plans/archive/2026-11-22-berezka-import.md)

Members can view their voting eligibility. Organization administrators and superadmins manage it through an audited change in the member directory. [Voting eligibility](Berezka-Import.md#voting-eligibility)

## Reference documents

Current migration evidence: [Domain type completion audit](2026-11-10-domain-type-completion-audit.md).

These are entry points, not a claim that every document has been audited against the current code.
Verify commands and implementation details against the relevant source, tests and configuration.

| Topic                            | Start here                                                             |
| -------------------------------- | ---------------------------------------------------------------------- |
| Product overview and local setup | [Project README](../README.md)                                         |
| Repository conventions           | [AGENTS.md](../AGENTS.md)                                              |
| Testing                          | [Testing guide](Testing.md)                                            |
| Database changes                 | [Migrations and operator commands](Prisma-Migration-Workflow.md)       |
| Releases and deployment          | [Release commands and deployment](DEPLOYMENT-SUMMARY.md)               |
| Request limits                   | [Rate limiting](Rate-Limiting.md)                                      |
| Superadmin user directory        | [User management](2026-03-21-superadmin-users-page-design.md)          |
| OTP behavior                     | [OTP throttle](OTP-Throttle.md), [Russian version](OTP-Throttle-ru.md) |

## Designs and history

- Domain type migration: [completion audit](2026-11-10-domain-type-completion-audit.md),
  [assessment](2026-10-26-domain-type-migration-assessment.md),
  [archived plan](../plans/archive/2026-10-26-domain-type-migration.md). Complete 2026-11-10;
  4,267 unit / 25 database checks passed; committed as `96594bd`.

- Other feature designs are in this directory, usually named `YYYY-MM-DD-<feature>-design.md`.
  Find the relevant feature by filename first. A design records intended behavior; its presence
  does not establish that the feature shipped or still behaves exactly as described.
- [Active plans](../plans/) describe ongoing implementation work and review gates.
- [Archived plans](../plans/archive/) preserve historical proposals and reasoning. Their completion
  and currency are unverified unless explicitly documented. Read them when the task needs history;
  do not treat their instructions as current requirements.

## Keeping this index useful

Add active work with its design, plan and status. Update the entry when scope or status changes.
When work finishes, update its durable design/reference docs, record deviations and remaining
limitations, archive the plan, and move the entry out of active work. Archived plans stay historical;
new requirements belong in current documentation.
