# E-001 — Rate Limiting on Login and Invite Codes
**Priority:** 🟡 P2 · **Status:** New

## Goal
Stop repeated guessing of passwords and invite codes.

## Flow
```
request → too many failures? ─ yes → reject ("try again later")
                             └ no  → check → record failure if wrong
```

## Proposal
- `login`: 5 failures per email + IP in 15 minutes
- `joinHousehold`: 5 failures per user in 15 minutes
- Store attempts in a Neon table (`shopping` schema). In-memory counters are not reliable on Vercel serverless.
- Access it through `AuthRepository`
- Error message in Hebrew

## Done when
- The attempt after the limit is rejected, even with correct input
- Access returns after the time window
