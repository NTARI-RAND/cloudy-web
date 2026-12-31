# Cloudy member API for cloudy-web v1

**Status: DRAFT, revision 2 (2026-12-31), answering Jodson's review of cloudy-web PR #3. Not frozen.**

`openapi.yaml` beside this file is the exact contract: every route, field and error. This doc explains the rules and the reasons, and doesn't repeat the fields.

## What this is

The agreement between Cloudy (the backend) and cloudy-web (the members' page). The page asks only for what's listed here, and Cloudy answers only in these shapes. As long as the contract holds, anyone can rebuild or reskin the page without touching Cloudy.

Agreed:
- cloudy-web is its own website and repo, and not part of the February deadline (option B, 2026-12-29).
- This contract lives here in cloudy-web, in one copy, with a link from Cloudy. Calvin builds the Cloudy side, and Jodson builds the page (2026-12-31).
- The page keeps its light "sky" style (2026-12-31).
- v1 shows a member's devices. The only changes it can make are blocking, unblocking and releasing a device.
- Emails, accounts and sessions stay in Cloudy and never go to SoHoLINK.
- The member's schedule ("only work 10 PM to 7 AM") comes in v2. Adding it later breaks nothing.

## Try it without the backend

```bash
npx @stoplight/prism-cli mock docs/openapi.yaml
```

It answers on `http://127.0.0.1:4010` with example data. To see an error answer, send a `Prefer: code=403` header (or another code). Checked 2026-12-31: the file validates as OpenAPI 3.1, and Prism serves every route.

## From sample.js to the routes

| sample.js | Route |
|---|---|
| `signIn(code)` | `POST /api/pair/claim` |
| `sendNumber(email, why)` | `POST /api/auth/email/send` (`purpose`: new, lost, found) |
| `checkNumber(number)` | `POST /api/auth/email/verify` (send the email again with the number) |
| `signOut()` | `POST /api/auth/logout` |
| `block(id)` | `POST /api/devices/{id}/block` |
| `unblock(id)` | `POST /api/devices/{id}/unblock` |
| `myDevices()` | `GET /api/devices` |
| (new) | `POST /api/devices/{id}/release`: the owner gives up a device |

Field changes from the sample:
- Money is an exact dollar string (`"14.35"`), not cents.
- `price` gives the parts of the price and an estimate, not one flat `centsPerHour`. It's `null` until the owner sets prices.
- Each device has a `kind`.
- Jobs report `run_seconds`, not whole hours.

## Money

Every money field a member sees (`earned`, `earned_this_month`, `on_its_way`, `paid`, `estimate_per_hour`) is the **owner's share after the platform fee**: 90% under the current signed fee schedule. Months are calendar months in UTC. Cloudy rounds to the cent once, at payment (decision 0003). Only the direction of rounding is still open, and the page doesn't depend on it.

## Devices and owners

**How a device joins (two steps in Cloudy, one contract)**
- The device program makes a device key at setup. If it doesn't yet know its owner's account, it also makes a **member key**.
- It introduces itself with `POST /api/pair/request`: its ID, public key, name and kind, plus the member public key if it made one. The whole body is signed with the device key, because today's `X-Cloudy-Node-Auth` header signs only the method, path and time.
- **Step 1 (now):** Cloudy accepts only devices already in cloudyd's `-nodes` file, and the key in the body must match the file. The operator still adds devices by hand.
- **Step 2 (later):** Cloudy also accepts devices it doesn't know yet and records them with no owner. A device with no owner gets no jobs and earns nothing, so a fake device gains nothing.
- After a successful request, the device is known to Cloudy, and its other calls use the usual header.

**Where the member's key comes from**
An account ID is made from the member's public key, and Cloudy accepts an owner claim only for an account with a registered key. The browser holds no key, so the key comes from the device: the program makes it at setup and sends its public half. When the email typed for a new device has no account yet, Cloudy makes the account from that key and ties the email to it.

**A second device with the same email** joins the same account. Cloudy ignores the second device's member key.

**The yes on the device**
When someone proves an email for a new device, the device learns the account and sees that email, partly hidden (for example `ca•••@ex•••.com`). It asks the person in front of it for a yes, and only then signs the `OwnerClaim` and sends it to `POST /paid/owners`. On a no, it cancels, and the device stays unowned. That way, whoever types the code first can't quietly become the owner.

**Changing owners**
- Once a device has an owner, Cloudy refuses any owner claim that would replace them, however new the claim. Today `POST /paid/owners` accepts any newer claim signed by the device's key, so whoever holds a stolen device could name their own account. That has to change in Cloudy.
- The only way to a new owner is the current owner's OK: `release`, with a freshly checked number. After release, the device goes through the new-device path again.
- A blocked device can't name an owner at all, and can't be released until it's unblocked.

## Signing in

- **A device code** signs the browser in as the device's owner. That sign-in can view the owner's devices, but it can't block, unblock or release anything.
- **A right emailed number always starts a new sign-in** for the account of that email, replacing whatever sign-in the browser had. It never only marks the current sign-in. So someone signed in with a stolen device's code can't check a number from their own email and then block the owner's other devices.
- **Block, unblock and release** need a number checked in the last 10 minutes.
- **Each number is tied to the browser that asked for it**, so a stranger can't use up the owner's tries.
- **"Send a number"** gives the same answer whether or not the email has an account.
- **A sign-in** ends after 12 hours without use, and after 7 days at most.

## Who can see what

- A member sees only their own devices. A device that isn't theirs, or doesn't exist, gets the same 404. Never a 403, so strangers can't tell a device exists.
- **v1 closes these open reads.** Today each one answers anyone who knows an ID:

| Route | What it shows today |
|---|---|
| `GET /paid/accounts/{id}` | An account's details |
| `GET /paid/jobs/{id}` | A job's details |
| `GET /paid/offers/{node}` | A device's prices, and its owner's account ID |
| `GET /api/v1/credit/accounts/{id}/balance` | An account's balance |
| `GET /api/v1/credit/accounts/{id}/history` | An account's history |

  After v1, each one needs either a signed request from the account or a member sign-in for that account. The page uses none of them.

## Limits (proposed, Cloudy enforces all of them)

| What | Limit |
|---|---|
| Wrong codes | 10 per network address per 15 minutes, and 200 in total per 15 minutes across Cloudy |
| Wrong tries on one number | 5, then that number stops working |
| Numbers sent | 5 per network address per hour first, then 10 per email per hour |
| Wrong numbers per email | 20 per day in total. That's at most 20 guesses a day at a 6-digit number, about 1 in 50,000 |
| New devices (step 2) | 5 per network address per day |
| Code requests | 6 per device per hour |
| "Just checked a number" | lasts 10 minutes |
| A sign-in | 12 hours without use, 7 days at most |

A limit in the page protects nothing, so the page's own limit is only for show.

## Before it goes live

- Owners, emails, blocks and step-2 devices must be **saved on disk**. Today cloudyd forgets owners when it restarts, and a forgotten block would let a stolen device back in.
- `POST /paid/owners` refuses a claim that would replace an owner without a release, and any claim from a blocked device.
- The open reads above are closed.
- The session cookie is HttpOnly, Secure and SameSite=Strict. Every POST sends `Content-Type: application/json` and `X-Requested-With: cloudy-web`, and Cloudy sends no CORS headers.
- The page's files are served with `Cache-Control: no-cache`.

## Still open

1. **Mail sender** for the 6-digit numbers. server1 has none, and mail sent straight from a home line lands in spam. It doesn't hold up the contract.
2. **The limits** in the table: the numbers are proposals.
3. **Using the member key from a second device** (to set prices there). In v1 only the device that made the key holds it.
