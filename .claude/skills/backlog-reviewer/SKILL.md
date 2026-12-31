---
name: backlog-reviewer
description: Review BACKLOG.md, list the open features, bugs, enhancements and ideas by priority for the user to choose from, then implement the chosen item from its spec file in agent-docs/docs-backlog. Use whenever the user mentions the backlog, asks what to work on next or what is still open, or asks to implement a backlog ID such as F-001, B-002 or E-001.
---

# Backlog Reviewer

## 1. Read the backlog
Read `BACKLOG.md` from the project root (if it is not there, look in `agent-docs/`). If it can't be found, say so and stop.

## 2. List the open items
Include every row whose status is not `Done` or `Dropped`, and skip the Archive. Sort by:
1. Priority: P1, P2, P3
2. Status: `In progress`, `Planned`, `New`
3. Type: bugs, features, enhancements, ideas

```
1. 🔴 P1 · B-002 · Bug · In progress — <description>
2. 🟡 P2 · E-001 · Enhancement · New — <description>
```

Ask which one to work on, then **stop and wait**. Skip the list if the user already named an ID. If nothing is open, say so.

## 3. Load the spec
- Open `./agent-docs/docs-backlog/<ID>-*.md` for the chosen item.
- If there is no spec file, draft a short one (Goal, Flow, Proposal, Done when) and wait for approval.
- Read `PLAN.md` for the project structure and conventions.
- If the spec has open questions that affect the implementation, ask them before writing code.

## 4. Implement
- Check the existing code first; part of the item may already be done.
- State a short plan, then make focused changes within the spec's scope.
- Never read or print secret values. Ask the user to do dashboard steps and production migrations.

## 5. Verify and report
- Run `npm run build`, `npm run lint` and `npm test`.
- Go through the spec's "Done when" list and say what was and wasn't verified.
- Ask whether to update the item's status. Edit `BACKLOG.md` only after the user agrees; `Done` items move to the Archive.
