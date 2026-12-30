# F-001 — Change / Reset Password
**Priority:** 🟢 P3 · **Status:** New

## Goal
Let users change their password, and recover the account if they forget it.

## Part A — Change password (logged in)
```
/settings → current + new + confirm → verify current → save new hash
```
- Server Action `changePassword` in `actions/auth.ts`, validated with Zod
- `AuthRepository.updatePassword(userId, passwordHash)`

## Part B — Reset forgotten password
```
/login → "Forgot password" → email link → set new password
```
- Needs an email provider (not in the current stack)
- Single-use token, stored hashed, with a short expiry
- Same response whether or not the email exists

## Open questions
- Is Part A enough for now?
- Should a password change sign out other devices? The current 90-day JWT can't be revoked without an extra check, such as `password_changed_at`.

## Done when
- The old password stops working and the new one works
- A wrong current password is rejected
