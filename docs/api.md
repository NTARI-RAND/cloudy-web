# Cloudy member API for cloudy-web v1

**Status: DRAFT for review, 2026-12-29. Not frozen.** For Jodson Graves and Calvin Secrest.

`openapi.yaml` beside this file is the exact contract: every route, field and error. This doc explains the rules and the reasons, and does not repeat the fields.

## What this is

The agreement between Cloudy (the backend) and cloudy-web (the members' page). The page asks only for what is listed here, and Cloudy answers only in these shapes. As long as the contract holds, anyone can rebuild or reskin the page without touching Cloudy.

Agreed so far:
- cloudy-web is its own website and repo. It is not part of the February deadline (option B, agreed by text 2026-12-29).
- v1 shows a member's devices. The only changes it can make are blocking and unblocking a device.
- Emails, accounts and sessions stay in Cloudy and never go to SoHoLINK.

## Try it without the backend

A stand-in server can run straight from `openapi.yaml`:

```bash
npx @stoplight/prism-cli mock openapi.yaml
```

It answers on `http://127.0.0.1:4010` with example data. To see an error answer, send a `Prefer: code=403` header (or another code). Checked on 2026-12-29: the file validates as OpenAPI 3.1, and Prism serves it.

## From sample.js to the routes

The page's `web/sample.js` (cloudy-web PR #1) has seven functions. Each maps to one route:

| sample.js | Route |
|---|---|
| `signIn(code)` | `POST /api/pair/claim` |
| `sendNumber(email, why)` | `POST /api/auth/email/send` (`purpose`: new, lost, found) |
| `checkNumber(number)` | `POST /api/auth/email/verify` (send the email again with the number) |
| `signOut()` | `POST /api/auth/logout` |
| `block(id)` | `POST /api/devices/{id}/block` |
| `unblock(id)` | `POST /api/devices/{id}/unblock` |
| `myDevices()` | `GET /api/devices` |

Field changes from the sample:
- Money is a dollar string (`"14.35"`), not cents (`earnedCents`). Pilot payments are far smaller than a cent, and rounding happens once, at payment (decision 0003).
- `price` gives the parts of the price and an estimate, not one flat `centsPerHour`.
- Each device has `kind` and `schedule`.
- Jobs report `run_seconds`, not whole hours.

## How signing in works

**A device that already has an owner**
1. The device asks Cloudy for a code (`POST /api/pair/request`, signed with its node key) and shows it.
2. The member types the code into the page (`POST /api/pair/claim`).
3. Cloudy signs the browser in as the device's owner.

**A new device**
1. The same first two steps, but Cloudy answers `needs_email`.
2. The member gives an email, and Cloudy sends a 6-digit number (`purpose: new`).
3. The member types the number. Cloudy records the email for the new account.
4. On its next check-in (`GET /api/pair/status`), the device learns the account ID and signs an `OwnerClaim` for it (`POST /paid/owners`, Cloudy PR #59). That claim is what lets the account set offers and get paid.

**A lost device**
The member presses "I lost my device", gives the email, and types the number (`purpose: lost`). They're signed in without any device.

## The rules

**Who can see what**
- A member sees only their own devices. A device that isn't theirs, or doesn't exist, gets the same 404. Never a 403, so strangers can't tell a device exists.
- v1 closes today's open read paths, where data can be read with only a member's ID.

**Codes and numbers**
- A pairing code is 8 letters with no look-alikes, works once, lasts 5 minutes, and is tied to the device that asked for it.
- A device must sign its code request with its node key (`X-Cloudy-Node-Auth`), so nobody can request codes for someone else's device.
- An emailed number is 6 digits, works once, and lasts 10 minutes.
- "Send a number" gives the same answer whether or not the email has an account.
- Cloudy enforces every limit on wrong tries. A limit in the page protects nothing.

**Blocking**
- Blocking and unblocking need a number checked in the last 10 minutes. A sign-in made with a device code isn't enough, because whoever has a stolen device can get a code.
- Blocking signs out every browser that signed in with that device's codes, and Cloudy refuses the device's check-ins, job requests and new codes until it's unblocked. Pay already earned stays the member's.

**Sessions and requests**
- The session cookie is HttpOnly, Secure and SameSite=Strict. The page never reads it, and the browser stores no keys.
- Every POST must send `Content-Type: application/json` and `X-Requested-With: cloudy-web`. Cloudy sends no CORS headers, so other websites can't call the API from a browser.
- Serve the page's files with `Cache-Control: no-cache` (from cloudy-web's README).

## Proposed limits (to confirm)

| What | Limit |
|---|---|
| Wrong codes | 5 per browser per 15 minutes, then locked |
| Wrong numbers | 5 per email, then a new number must be sent |
| Numbers sent | 3 per email per hour |
| Code requests | 6 per device per hour |
| "Just checked a number" | lasts 10 minutes |

## Still open (for 2027-01-06)

1. **The look.** cloudy-web's light "sky" style or soholink.org's colors.
2. **Price display.** This contract sends the parts plus an estimate. The page would show "about $X an hour when it's working hard."
3. **Schedule.** This contract includes it, read-only. Can v1 show it, or does it wait?
4. **Mail sender** for the 6-digit numbers. server1 has none, and mail sent straight from a home line lands in spam.
5. **Where this contract lives** (cloudy-web, Cloudy or both), and who builds which part in Cloudy.
6. **The limits** in the table above.
7. **Rounding.** Money is exact here. The rounding rule at payment is still open (decision 0003).
