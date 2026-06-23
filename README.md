# Lotto Rewind (V1)

*Rewind your numbers through 5 years of real draws.*

A single-page, fully static site: enter one set of lottery numbers and see what they would have done over the past five years — partial-match payouts accumulated over time, the biggest single win, the cost-and-net reality check, exact odds, a Monte Carlo luck score, and a collapsible list of every individual winning draw. Built to [`PRD.md`](PRD.md) (v0.8).

It is **hindsight entertainment, not a prediction tool**, and it is **not a gambling site** — no wagers, no purchases, no real money.

## V1 scope

- **Four games:** Powerball, Mega Millions, Classic Lotto 47, Fantasy 5. (Lotto America and Millionaire for Life are deferred to **V2**.)
- **One page** — the rewind tool. No separate marketing/how-it-works/about pages.
- **"Ticket-stub" visual identity** — warm paper, crimson accent, serif headlines, monospace figures. Deliberately distinct from the green fintech look of Plan My FIRE.
- **No responsible-gambling page or helpline** (not a gambling operator). Just a short "entertainment, not prediction, not a prize claim" disclaimer.

## ✅ Real data

Every number shown comes from real draws — nothing is fabricated.

- **Powerball** and **Mega Millions** load **live** from New York State's official open-data portal (`data.ny.gov`), so they're always current — confirmed **772** Powerball and **521** Mega Millions real draws over the trailing 5 years.
- **Classic Lotto 47** and **Fantasy 5** are Michigan games with **no official public data feed**, so they show as *"awaiting official data"* (odds + projected cost still display). Drop an official history file into `data/<game>.json` and they switch on automatically — see `data/README.md`.

## Run it locally

```bash
cd lotto-rewind
python3 -m http.server 8000   # then open http://localhost:8000
```

(Use a local server, not `file://`, so the live data fetch works.)

## Deploy (free)

It's static files — drag the `lotto-rewind/` folder onto **app.netlify.com/drop** for an instant free HTTPS URL, or push to **Cloudflare Pages / GitHub Pages / Vercel**. No backend, no build step. Then point a custom domain at it and replace the placeholder `https://lottorewind.example/` URLs in `index.html` and `sitemap.xml`.

## Files

```
lotto-rewind/
├── index.html            The single rewind page
├── assets/
│   ├── engine.js         Scoring + odds engine (data-agnostic, verified)
│   ├── data.js           Real-data loader (live data.ny.gov + drop-in seam)
│   ├── app.js            Tool UI, winning-draw records, Monte Carlo
│   ├── styles.css        Ticket-stub theme
│   ├── favicon.svg
│   └── og-image.svg/.png Branded share image
├── data/README.md        How to add official history for the 2 MI games
├── sitemap.xml
└── robots.txt
```

## Verified

- **Engine (30 checks):** 4-game catalog; Powerball jackpot = exactly 1 in 292,201,338, any-prize 1 in 24.87; all §7.4 normalization examples; highest-tier-only scoring; per-draw win records match the totals; frequency counting; Monte Carlo bounds.
- **Live data:** `data.ny.gov` query returns the full 5-year history through the present for both live games.
- **UI (13 checks):** headless render confirms result cards, live badges, Won/Cost/Net, ranking summary, tier breakdown, the collapsed winning-draws list, the pending-games section, the disclaimer, and the Monte Carlo meter.

## Before launch

- Re-verify prize tiers/amounts and ticket prices against official charts (pari-mutuel/jackpot amounts are illustrative, flagged with `*`).
- Optionally connect official Michigan data for Lotto 47 + Fantasy 5 (or launch on the two live games and add them when data lands).
- Swap the placeholder domain and add cookieless analytics if desired.
