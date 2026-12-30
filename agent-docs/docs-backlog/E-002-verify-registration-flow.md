# E-002 — Verify the Registration Flow
**Priority:** 🟡 P2 · **Status:** New

## Goal
Confirm the code matches `PLAN.md`. The original build steps said `register` creates a household, while the spec says the user chooses at onboarding.

## Expected flow
```
/register → /onboarding ─┬─ create household ─┬─→ /
                         └─ join with code  ──┘
```

## Checks
- [ ] `register` creates only the user, with no household
- [ ] A session without `householdId` is redirected to `/onboarding`
- [ ] Creating a household makes the user its owner
- [ ] Joining with a valid code adds the user as a member
- [ ] An expired or used code is rejected

## Done when
All checks pass. Any mismatch is logged as a bug in `backlog.md`.
