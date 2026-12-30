# cloudy-web

Web UI for Cloudy members: a member sees their own devices (on or off, jobs, earnings, prices and hours worked).

**This is a first page with made-up data.** It isn't connected to Cloudy yet: no code is checked, no email is sent, and the devices and money are invented.

## Try it

Open `web/index.html` in a browser. There is nothing to install or build.

| To see | Type |
|---|---|
| A member coming back | `FHKM RTWX` |
| The first time, with a new device | `NPWX HJKT`, then any email, then `482 913` |
| Blocking a lost device | Press "I lost my device", then any email, then `482 913`, then pick a device |

Five wrong codes lock the page. Load it again to start over.

## Files

| File | What it is |
|---|---|
| `web/index.html` | Every step and its words |
| `web/styles.css` | The look: colors, sizes, clouds, rain |
| `web/app.js` | Moves between steps and turns Cloudy's answers into plain words |
| `web/sample.js` | Stands in for Cloudy. Replace this file, and only this file, when the API contract is ready |

## Rules for the look

- A cloud is a device. Rain means it's working. A dotted outline means it's off. An outline with a lock means it's blocked. A drop is a finished job. Water is money earned.
- The picture carries the weather; the words stay plain. Say "device", "job" and "working", not "node", "workload" and "active".
- Yellow means "press here", and nothing else is yellow.
- No text is smaller than 18px, and color is never the only sign of anything.
- Nothing proprietary, and nothing from outside: no fonts, scripts, pictures or trackers from another company. The lettering is whatever the member's device already uses.

## Not here yet

- **A schedule.** Members will set when a device may work, such as only from 10 PM to 7 AM, in version 2. For now the page shows the hours a device has worked this month.
- **The parts of the price.** Cloudy prices each job by the power it uses, how long it runs and the member's margin, so the price for an hour is an estimate. Always say "about".

## Before it goes live

- Replace `sample.js`, and remove the "Sample page" line at the top of the page.
- Cloudy, not the page, must refuse to block or unblock a device unless the member has just typed an emailed number. A sign-in made with a code isn't enough: whoever has a stolen device can get a code, and could block the member's other devices with it.
- Cloudy must also refuse a blocked device's check-ins, job requests and new codes until it's unblocked. Signing out browsers isn't enough: a stolen device could keep earning, or keep making codes.
- Cloudy must give the same answer whether or not an email has an account.
- Tell browsers to check for new versions of these files (`Cache-Control: no-cache`). Otherwise, after an update, some members get the new page with the old script, and buttons stop working.
- Limits on wrong codes and numbers must be enforced by Cloudy, not by the page.

## License

AGPL-3.0-only. See [LICENSE](LICENSE).
