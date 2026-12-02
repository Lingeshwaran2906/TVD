# TVD shared announcements — Cloudflare Pages setup

The announcement feature now uses Cloudflare Pages Functions + D1. Browser localStorage is no longer the source of truth, so admin changes are shared by every visitor and device.

## 1. Create the D1 database

1. Open Cloudflare Dashboard → Workers & Pages → D1 SQL Database.
2. Create a database named `tvd-announcements`.
3. Open the database → **Migrations** (or Console) and apply all migrations in order: `migrations/0001_announcements.sql`, `migrations/0002_donation_pledges.sql`, then `migrations/0003_request_rate_limits.sql`.
4. In Workers & Pages → your TVD Pages project → Settings → Functions → **D1 database bindings**, add:
   - Variable name: `TVD_DB`
   - D1 database: `tvd-announcements`
5. Save and redeploy the Pages project after adding the binding.

## 2. Configure server-side secrets

In the same Pages project, open Settings → Variables and Secrets. Add these as **encrypted secrets** for Production (and Preview too, if you test preview deployments):

- `TVD_ADMIN_PASSWORD`: choose a new, strong administrator password. Do not reuse the old demo passcodes.
- `TVD_SESSION_SECRET`: generate a random secret with at least 32 bytes, for example with PowerShell:
  `[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))`

Save and redeploy. These values must remain server-side; do not put them in Vite variables or source code.

## 3. Deploy and verify

After the deployment finishes:

- Open `/api/announcements` in a private browser window. It should return the shared announcement list.
- Log in through the TVD admin page using the new `TVD_ADMIN_PASSWORD`.
- Publish, deactivate, and delete an announcement; confirm inactive announcements are hidden from public pages.
- Submit an offering pledge. Confirm it appears in the admin **Offering Pledges** tab with a reference code. A pledge is an expression of intent only; it is not a payment or donation receipt.
- Delete a test announcement and confirm it disappears from the other browser too.

## Security notes

- Admin sessions are signed server-side, stored in an HttpOnly, Secure, SameSite=Strict cookie, and expire after 8 hours.
- Admin login is limited to 5 attempts per client IP per 15-minute window; offering pledge submission is limited to 3 requests per client IP per hour. Limits are shared in D1 and store HMAC-hashed client identifiers, not raw IP addresses.
- The pledge endpoint requires a same-origin JSON POST and uses a honeypot field as an additional anti-spam check.
- Only authenticated admin sessions can create, update, deactivate, and delete announcements.
- Public visitors can submit an offering-intent pledge, but only authenticated administrators can list or update pledge records.
- The public API is read-only.
- The existing client-side demo passcodes are intentionally removed. Configure the new Cloudflare secret before expecting admin login to work.


## Donation pledge data

The public pledge form stores an offering-intent record in D1. The administrator-only `GET /api/pledges` endpoint exposes these records to the authenticated dashboard; public visitors cannot list donor details. The `PATCH /api/pledges` endpoint lets the administrator mark a request as pending, reviewed, or closed.

**No payment gateway is connected.** Do not collect money or represent a pledge as a completed donation until the required legal/statutory approvals and a verified payment provider are in place.


## Rate-limit migration

Apply `migrations/0003_request_rate_limits.sql` after the announcement and donation pledge migrations. This creates the D1 table used for shared login and pledge throttling. If this migration is missing, the corresponding endpoints fail closed with a temporary-unavailable response rather than accepting unlimited traffic.
