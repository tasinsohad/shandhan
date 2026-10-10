# Philippines paid version — design (Part 1)

Date: 2026-10-10. Status: built.

## Goal

Run a paid version of Sandhan for the Philippines from the same site, database and admin panel as the free Bangladesh version. Users sign up, pay the owner directly, and the owner switches their subscription on in the admin panel.

## Decisions

| Question | Decision |
|---|---|
| One site or two | One site. The server detects the visitor's country. |
| Free tier | Account required. 3 searches per day (Philippine time), 3 results per search, the rest counted and locked. |
| Subscriber-only | Unlimited search and results, match scores, CV builder, saved jobs, email alerts. |
| Circulars | Hidden in the Philippines version until Philippine sources exist (Part 3). |
| Job sources | International and remote boards only. Bangladesh boards are excluded. |
| Subscription length | Chosen at grant time: 1, 3, 6, 12 months or a custom end date. Expires automatically. |
| Payment | Manual. Upgrade page shows admin-edited prices and instructions; the user submits a payment reference; the admin approves or rejects. |
| Where the result lock runs | In the browser for now. Search count and subscription status are enforced on the server. |

## How it works

**Version.** `middleware.ts` writes a `sandhan-region` cookie (`ph` or `bd`) from Vercel's `x-vercel-ip-country` header. On a local dev host, `?region=ph` or `?region=bd` sets it for testing. `app/layout.tsx` copies it to `<html data-region>` before first paint; `.bd-only` / `.ph-only` CSS classes hide version-specific UI.

**Account version.** `members(user_id, region)` fixes an account's version the first time the server sees it (in practice at sign-up). After that the account decides the version, so a VPN cannot move a Philippines account to the free version. The admin can change it.

**Membership API.**
- `GET /api/me` — version, subscribed, expiry, searches left today, pending payment request.
- `POST /api/search/start` — called before every search in the Philippines version. Subscribers pass; free accounts spend one search via the atomic SQL function `use_search(user, limit)`.
- `GET/POST /api/upgrade` — plans and instructions; submit an "I've paid" request (one pending request per user).
- `GET/POST /api/admin/subscriptions` — list requests and subscribers; `approve`, `reject`, `grant`, `cancel`, `set_region`, `save_settings`.

**Tables** (RLS on, no policies; server-only): `members`, `subscriptions(user_id, expires_at, plan, note, granted_by)`, `search_usage(user_id, day, count)`, `payment_requests`, `app_settings` (key `ph_upgrade`).

**Client.** `lib/membership.tsx` provides `useMembership()` (`isPH`, `subscribed`, `locked`, `searchesLeft`). The search page caps the list at `FREE_RESULTS` and shows the locked count; the CV builder, saved jobs, match scores and the alerts toggle check `locked`.

**Admin.** New Subscriptions tab (payments to check, subscribers, prices and instructions). The Users tab shows each account's version and subscription, with grant / extend / cancel and a version switch.

## Known limits

- The 3-result cap is applied in the browser, so the full result list still reaches a free user's browser. Moving search to the server closes this; `searchJobsProgressive` already takes the source list as a parameter.
- Country detection can be bypassed before sign-up with a VPN (the visitor then gets the free Bangladesh version).
- Email alerts are gated in the UI only; the alert sender does not yet check subscription status.

## Not built yet

- Part 2: Philippine job portals (needs research into which have usable, permitted feeds).
- Part 3: Philippine circular sources.
- Automatic online payment.
