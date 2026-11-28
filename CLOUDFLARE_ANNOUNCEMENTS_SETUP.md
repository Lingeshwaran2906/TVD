# TVD shared announcements — Cloudflare Pages setup

The announcement feature now uses Cloudflare Pages Functions + D1. Browser localStorage is no longer the source of truth, so admin changes are shared by every visitor and device.

## 1. Create the D1 database

1. Open Cloudflare Dashboard → Workers & Pages → D1 SQL Database.
2. Create a database named `tvd-announcements`.
3. Open the database → **Migrations** (or Console) and apply `migrations/0001_announcements.sql` from this repository.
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
- Publish an announcement, then open the public site on another device/browser. It should appear there after the next refresh/poll (within about 15 seconds).
- Delete a test announcement and confirm it disappears from the other browser too.

## Security notes

- Admin sessions are signed server-side, stored in an HttpOnly, Secure, SameSite=Strict cookie, and expire after 8 hours.
- Only authenticated admin sessions can create or delete announcements.
- The public API is read-only.
- The existing client-side demo passcodes are intentionally removed. Configure the new Cloudflare secret before expecting admin login to work.
