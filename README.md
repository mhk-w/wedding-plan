# Wedding Plan

A shared planning workspace for a Seoul wedding (November 2027), planned from San Francisco and Chicago.

**Live site:** https://mhk-w.github.io/wedding-plan/

## What's inside

| Page | What it does |
|---|---|
| Overview | Countdown, headline numbers, time-critical alerts, next milestones, recent changes. Widgets can be hidden and reordered. |
| Budget calculator | One choice per category across 30 customary categories (venue, meals, 스드메, snap, 예물, 한복, 예단, 청첩장, flights, honeymoon…). It shows the total, the low/high range, the estimate after 축의금, and who pays (couple, groom side, bride side, or split by each side's guests). Any option takes your own quote. |
| Scenarios & combos | Save named choice sets and compare them side by side. The combination explorer prices every combination of the options you tick and can filter by a budget cap. |
| Venues | SNU Research Park Wedding Hall vs. SaRang Church 언약채플: eligibility, booking windows, official prices, venue cost vs. guest count, and a tour checklist. |
| Groom's / Bride's guests | Separate lists that include parents' guests. A row can be a person or a block of people with an attendance probability. Supports CSV import/export, bulk paste and RSVP tracking. Expected attendance feeds the calculator. |
| Timeline & milestones | A Korean wedding checklist adapted for planning from abroad. Dates are relative to the wedding, so they move when the date changes. |
| Vendors, Payments | Shortlist with quotes and status; deposits and balances by payer. |
| Trips & abroad | Trips to Seoul, live clocks, and sourced notes on 혼인신고, visas and re-entry, flights, 본인인증, and paying from abroad. |
| Wedding day | A run-of-show that moves with the ceremony time, plus helper roles (축의대, 사회, 축가, 가방순이…). Printable. |
| Notes, History | Shared notes and decisions. Every save is a version you can open, compare with today and restore. |

Prices were researched on 2026-11-29 from the venues' official price lists, the Korea Consumer Agency's 참가격 wedding survey (Sept 2026), vendor pages and recent reviews. Every option shows its sources and a confidence tag.

## Sign-in, saving and sharing

- **The site code is public; your plan is not.** All plan data (guests, budget, notes) lives in one file, `plan.json`, in the **private** repo `mhk-w/wedding-plan-data`. The public site reads and writes that file through the GitHub API using each person's own token. Without a token, the site still works but saves only in that browser.
- **Sign in** (button at the top right): choose Groom, Bride or Family, then paste a token.
  - Groom (repo owner): [fine-grained token](https://github.com/settings/personal-access-tokens/new). Give it access to `mhk-w/wedding-plan-data` only, with the Contents permission set to read and write.
  - Bride: accept the collaborator invite to `wedding-plan-data`, then create a [classic token](https://github.com/settings/tokens/new?scopes=repo&description=Wedding%20plan) with the `repo` scope and an expiry date. GitHub's fine-grained tokens cannot yet reach a repo you are only a collaborator on.
  - The token is stored only in that browser's local storage. Sign out on shared computers.
- **Auto-save:** changes are saved to GitHub a few seconds after each edit and pulled when you return to the tab (every 3 minutes while it is open). Simultaneous edits merge row by row: the newer edit to the same row or setting wins, and different rows never overwrite each other. Every change records who made it.
- **History:** each save is a commit. On History & checkpoints you can:
  - name a checkpoint before a big change
  - open any earlier version, see how it differs from today, and restore it (a safety snapshot is kept first)
  
  The browser also keeps local snapshots (an auto-save every 20 minutes of editing).
- **Layout** (`Aa Layout`): theme, text size, density, page width, sidebar, and currency display (만원 or ₩, with or without USD). These are saved per device, as are folded cards and hidden table columns.

### One-time setup (groom)

1. Add the bride as a collaborator: `wedding-plan-data` → Settings → Collaborators → Add people.
2. Sign in on the site with your fine-grained token. The first sign-in uploads the starting plan.

## Updating researched prices

The catalog, sources, venue facts and starting templates are in [`js/defaults.js`](js/defaults.js). Each option has `low`, `typ` and `high` prices (KRW, or `cur: 'USD'`), a `unit`, `src` source keys and a `conf` tag. Template rows use fixed ids, so new template tasks reach existing plans without duplicating anything.

## Running locally

Plain static files with no build step:

```sh
python3 -m http.server 8000   # then open http://localhost:8000
```

## Files

```
index.html          shell and script order
css/styles.css      tokens (light + dark), layout, components
js/util.js          DOM helper, formatting (만원 / ₩ / USD), dates, CSV
js/defaults.js      researched catalog, sources, venues, templates
js/store.js         state, per-row merge, GitHub sync
js/history.js       shared versions, checkpoints, local snapshots, restore
js/calc.js          budget engine, 축의금 estimate, combinations
js/ui.js            dialogs, inputs, editable tables, charts
js/pages/*.js       one file per page
js/app.js           navigation, sign-in, layout preferences
```
