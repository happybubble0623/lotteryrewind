# Draw data

**Lotto Rewind only ever shows real, authoritative draw history.** There is no fake-data path anywhere in the site.

## How each game gets its data

| Game | Source | Status |
|---|---|---|
| Powerball | Live from `data.ny.gov` (dataset `d6yy-54nr`) | ✅ automatic, always current |
| Mega Millions | Live from `data.ny.gov` (dataset `5xaw-6ayf`) | ✅ automatic, always current |
| Classic Lotto 47 | drop-in file `lotto_47.json` | ⏳ awaiting official history |
| Fantasy 5 (MI) | drop-in file `fantasy_5.json` | ⏳ awaiting official history |

*Lotto America and Millionaire for Life are **deferred to V2** and are not part of the current build.*

Powerball and Mega Millions need no file — the browser fetches the official open data live each visit, so they stay current on their own.

The other four have **no official feed a website can read directly**. Until you add a file here, those games are shown as *“awaiting official data”* — their odds and projected cost still display (pure math), but no payout/biggest-win/luck numbers are shown. This is deliberate: per the PRD, a site that shows invented numbers while claiming to show history is worse than no site.

## To switch a pending game on

1. Get the official 5-year history from an authoritative source (PRD §10.1) — e.g. the Michigan Lottery “Historic Winning Numbers” pages for Lotto 47 and Fantasy 5.
2. Convert it to a JSON file named exactly as in the table above, placed in this `data/` folder.
3. Redeploy. The game lights up automatically — no code changes.

### File format

An array of draws, newest or oldest order (the loader sorts and validates):

```json
[
  { "date": "2026-06-21", "white": [3, 11, 24, 38, 41], "special": 9 },
  { "date": "2026-06-20", "white": [7, 15, 22, 29, 33], "special": 2 }
]
```

- `white`: the white balls for that draw (5 numbers; 6 for Lotto 47).
- `special`: the special ball (Star Ball / Millionaire Ball), or `null` for games without one (Lotto 47, Fantasy 5).
- `date`: `YYYY-MM-DD`.

### Validation (done automatically on load)

The loader drops duplicate dates, rejects any draw with out-of-range values (a sign of a bad source), and warns if the most recent draw is more than ~3 weeks old. Cross-check a few draws against a second source before trusting a dataset (PRD §10.2).

### Keeping it fresh

Re-export and replace the file periodically (or script it). Powerball and Mega Millions need no maintenance — they’re always live.
