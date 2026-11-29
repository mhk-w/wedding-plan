# Wedding Plan

A shared planning workspace for our Seoul wedding (November 2027), planned from San Francisco and Chicago.

**Site:** https://mhk-w.github.io/wedding-plan/

## Pages

| | Page | What it's for |
|---|---|---|
| 🏠 | Overview | Countdown, time-critical alerts, headline numbers, what's next |
| 💰 | Budget | One line per category (30 customary categories). Click a line to see the options, sources and your own quote. Shows the total, the range, the estimate after 축의금, and who pays |
| ⚖️ | Scenarios | Saved versions of the budget side by side, plus an explorer that prices every combination of the options you pick |
| 🏛️ | Venues | SNU Research Park vs SaRang 언약채플: eligibility, booking windows, prices, cost vs guest count, tour checklist |
| 🤵 👰 | Guests | One list per side, parents' guests included. Table, by-RSVP board, **RSVP responses** (from the public invite link) and summary views |
| 🤝 | Families & 상견례 | 상견례 planner (details, topics to agree, prep list), traditions to keep/simplify/skip, 청첩장 모임 dinners |
| 🗓️ | Timeline | Checklist as a month board, list or calendar. Dates follow the wedding date |
| 🛍️ 💳 | Vendors, Payments | Vendor pipeline (idea → booked) and a payment ledger with a due-date calendar |
| 🧭 | Travel timeline | Gantt chart of trips to Seoul, the wedding, the honeymoon and travel deadlines; notes on 혼인신고, visas, phones and money |
| 🌴 | Honeymoon | Italy & Switzerland: interactive map (route, Hyatt hotels, bistecca, spas, outlets; grey/OSM/terrain/satellite basemaps), day-by-day itinerary, flights on Flying Blue / Virgin, points meters, cash budget in €/CHF/$/₩ |
| 💐 | Wedding day | Run of show (moves with the ceremony time) and helper roles |
| 📝 🕘 ⚙️ | Notes, History, Settings | Shared notes, every saved version (restorable), people & logins |

Prices were collected on 2026-11-29 from official venue price lists, the Korea Consumer Agency's 참가격 survey (Sept 2026), vendor pages and recent reviews. Each option shows its sources and a confidence dot: green = verified, yellow = one source, red = estimate.

## Signing in

- Sign in with a **username and password**, in any browser. Edits save automatically and reach the other person's open page within about 15 seconds. Every change records who made it.
- **The admin** (repo owner) adds people, resets passwords and removes access under **Settings → People & logins**.
- Anyone can change their own password. If they aren't the admin, the change takes effect the next time the admin opens the site.
- **Layout** (`Aa` in the top bar) sets theme, text size, density, width and money format per device.

### How it works without a server

- The plan is one file, `plan.json`, in the **private** repo `mhk-w/wedding-plan-data`. Only signed-in people can read it.
- `auth.json` in this repo holds one encrypted entry per person:
  - The entry ID is a SHA-256 hash of the username, so usernames aren't readable.
  - The contents are encrypted with AES-GCM, using a key derived from that person's password (PBKDF2-SHA256, 600,000 iterations).
  - Decrypting an entry gives that browser:
    - a *data key*: a fine-grained token that can only read and write `wedding-plan-data`
    - for the admin only, an *admin key* that can only write this repo's contents, which is how the site updates `auth.json`
- Simultaneous edits merge row by row (the newer edit to the same row wins). Deletions and restores propagate.
- Every save is a commit, so History can open, compare and restore any version. A safety copy is kept before each restore.

### First-time setup (admin, once)

1. Create two [fine-grained tokens](https://github.com/settings/personal-access-tokens/new), each with an expiry after the wedding:
   - **Data key:** repository `wedding-plan-data` only → Contents: Read and write.
   - **Admin key:** repository `wedding-plan` only → Contents: Read and write.
2. Open the site. It offers **Create the admin account**: enter your name, username, password and both keys.
3. Under Settings → People & logins, **Add person** for your partner and send them the generated username and password.

When the data key expires, use **Replace shared key** in the same panel. Everyone gets a new password.

## Invitation & RSVP

The admin designs the mobile invitation on **Invitation & RSVP** (greeting, families, venue and map, directions, gift accounts, deadline, fields and custom questions, colour) with a live phone preview, then presses **Publish**, which writes the public `rsvp.json`. Guests open `rsvp.html?side=groom` or `?side=bride` (Korean/English, no login).

Replies are encrypted in the guest's browser (RSA-OAEP + AES-GCM) with a key pair created on the Setup tab and stored in a Firebase Firestore collection through its REST API. The private key lives only in the private plan, so the database holds unreadable data; the rules allow create (fixed shape) and read, never update or delete. The guest pages' **RSVP responses** tab decrypts them and adds or updates guests automatically; replies received by phone can be logged by hand.

Short links (after the `mhk-w.github.io` repo exists): https://mhk-w.github.io (overview), https://mhk-w.github.io/g and /b (invitations). Also https://is.gd/Kadvj3.

## Updating prices

The catalog, sources, venue facts and starting templates are in [`js/defaults.js`](js/defaults.js). Each option has `low`, `typ` and `high` prices (KRW, or `cur: 'USD'`), a `unit`, source keys in `src` and a `conf` tag. Template rows use fixed ids, so new ones reach existing plans without duplicates.

## Running locally

Plain static files with no build step: `python3 -m http.server 8000`, then open http://localhost:8000.

## Files

```
index.html        script order
css/styles.css    light + dark tokens, grid / board / calendar / drawer styles
js/util.js        DOM helper, 만원/₩/USD formatting, dates, CSV
js/defaults.js    researched catalog, sources, venues, templates
js/options.js     shared select options and tag colours
js/store.js       state, per-row merge, GitHub sync, live polling
js/history.js     versions, checkpoints, local snapshots, restore
js/calc.js        budget engine, 축의금 estimate, combinations
js/ui.js          grid, board, calendar, record drawer, pills, checklists, charts
js/auth.js        encrypted username/password entries (auth.json)
js/signin.js      sign-in, admin setup, People & logins
js/pages/*.js     one file per page
js/app.js         navigation, routing, layout, live updates
```
