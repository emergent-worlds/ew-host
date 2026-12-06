# AGENTS.md

Guidance for any coding agent working in `ew-host`. Read [`ARCHITECTURE.md`](./ARCHITECTURE.md) first.

## Which line

`main` is contract 1.0, for the Emergence Engine 2 (command-center #689). The `0.3` branch is contract 0.3, for Build V2 on engine 1, and takes fixes only. Work for a consumer on engine 1 goes to `0.3`; everything new goes to `main`.

## Orientation

Before actionable company work, read the current published [company entry](https://github.com/emergent-worlds/command-center/blob/main/AGENTS.md),
[system map](https://github.com/emergent-worlds/command-center/blob/main/SYSTEM.md) and [operating manual](https://github.com/emergent-worlds/command-center/blob/main/docs/ticket-and-cycle-conventions.md).
The manual governs automatic ticket/folder registration, maintenance, completion
and authorized parent-goal continuation for all agents, including research,
audits, planning, reviews and delegated tasks. Use its actual ticket and owner
record for the current request, and preserve existing working branches and paths.

For work already registered to Build V2, follow its current owner record and
accepted plan through the manual's preserved-cycle registry. Escalation follows
[the company access and escalation rule](https://github.com/emergent-worlds/command-center/blob/main/docs/escalation-and-access.md).

## The record leads the code

The design record (the vision, the coverage index, the company matrix with its Section 12 policy values, the files and host contract page, the Emergence Engine matrix, the mechanism register, the journeys, the family matrices, and the Figma design record (https://www.figma.com/design/oOA6g5ly1Twzx18Mz9YSym), where every screen is drawn as Light, Dark and phone frames) is the authority. A change to the design goes into the record first, then into code. Where a screen's matrix row and its Figma frames differ, the matrix holds for what the screen does and the frames for how it looks, with a log line in the matrix when the screen is built; a difference is escalated only when it changes what a screen does. A value (a window, a limit, a rate, a price, a contact) comes from Section 12, never from code alone. Nothing is built that the record does not describe, and nothing is built unused (the tracing rule).

## Secrets

Secrets live in Google Secret Manager in `emergent-worlds-dev` only, named `ew2-...`. Never write a credential's value to a file, a log, a message, or a page; refer to it by name.

## Writing

Documents and comments are clear and academic: no em dashes and no en dashes, no rhetorical contrasts, no closing aphorisms, and never the word "world" for what the product calls a Reality. Example names are only Salt Harbor, Kestrel Yards, Orrery Nights, Mercer Press, @crowsfeather, @ironwrit, @ashen_quill, @salt_and_ash, @mercerpress.

## Decisions log

Technology and architecture decisions for this repository are appended to [`docs/decisions.md`](./docs/decisions.md), newest at the top, each with **Decision**, **Alternatives**, and **Rationale**.
