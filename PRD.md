# Product Requirements Document
## Lotto Rewind — "What would your numbers actually have done?"

**Version:** 0.8 (V1 scope narrowed — see the V1 SCOPE REVISION note below)
**Owner:** Chloe
**Last updated:** June 23, 2026
**Status:** Core tool built & verified. Powerball + Mega Millions run on **real live data** (data.ny.gov); Lotto 47 + Fantasy 5 await official Michigan history. **V1 = a single rewind page, 4 games (Powerball, Mega Millions, Lotto 47, Fantasy 5). Lotto America + Millionaire for Life deferred to V2.**

> ## ⚠️ NON-NEGOTIABLE REQUIREMENT: REAL DATA, REAL SITE
> The entire value of this product is showing **what actually happened**. Therefore:
> - **The live site MUST run on real, authoritative historical draw results for the past 5 years** for every supported game. The fake/sample data in the prototype is *scaffolding to prove the logic only* — it must **NEVER** ship to users in any form.
> - Every payout, count, frequency, biggest-win, net-position, and luck figure shown to a real user must be derived from **real historical draws**. A site that shows invented numbers while claiming to show history is worse than no site — it actively misleads.
> - **Data must be authoritative and current.** Use official / government open-data sources (see §10.1). Do **not** ship on an unverified, stale, or unknown-provenance third-party dataset; if a number is wrong, the tool lies. If a third-party source is used as a convenience, it must be validated against an official source and kept current.
> - **Do not launch publicly until real data is integrated and verified.** This gates launch, full stop. The website shell (§11) may be built in parallel, but it cannot go live with fake numbers behind it.
> - This requirement applies to **all site content**, not just the tool — any example results, screenshots, share images, or "how it works" walkthroughs shown on the site must use real data too, so nothing anywhere implies fabricated outcomes.

> ## 🔧 V1 SCOPE REVISION — June 23, 2026
> These decisions override the original scope where they conflict:
> - **V1 games = Powerball, Mega Millions, Classic Lotto 47, Fantasy 5** (the Michigan-relevant set). **Lotto America and Millionaire for Life are deferred to V2** — Lotto America isn't sold in MI, and Millionaire for Life only launched Feb 2026 with little history.
> - **V1 deliverable is a single page: the rewind tool itself.** The multi-page marketing site (§11) — separate landing / how-it-works / about / FAQ / responsible-gambling routes — is deferred. The one page still carries SEO basics and a compact disclaimer.
> - **No responsible-gambling page or helpline.** This is an informational entertainment tool, not a gambling operator (no wagers, no purchases, no real money), so the §9 helpline / RG-footer requirement is dropped for V1. Keep only a short disclaimer: entertainment, not prediction, and a match is not a prize claim. Revisit only if ads or an app-store build are added later.
> - **Distinct visual identity required.** The original "financial-tool feel" (§12) read as too close to a sibling fintech site (Plan My FIRE: green, sans-serif, calculator cards). V1 uses its own **"ticket-stub / receipt"** look — warm paper, near-black ink, a crimson accent, serif headlines, monospace figures — explicitly not a green fintech-card aesthetic.
> - **Unchanged:** the real-data requirement still gates launch; the frozen scoring engine (§7) and verified odds (§8) are untouched.

**Product name:** Lotto Rewind. *Suggested tagline:* "Rewind your numbers through 5 years of draws." (Name is intentionally tight; the tagline carries the explicit detail. Domain/trademark not yet verified — confirm `.com`/`.app` availability and clear the name before public launch.)

**What this product is:** a **public website** (not just a single shareable HTML page) whose centerpiece is the Lotto Rewind tool, **running on real historical lottery data**. The current prototype is the *core tool* — the interactive engine — built as one self-contained HTML file with placeholder data to prove the logic. The deliverable is a small multi-page site that wraps that tool with the context, trust, discoverability, and polish a real launched website needs (landing, about/how-it-works, responsible-gambling resources, SEO, analytics) — and, critically, real data behind every number. See §11 for the website architecture and §10 for the data requirement.

---

## 0. Handoff context — READ FIRST

> **Purpose of this section:** orient a new contributor (human or AI session) who has the prototype HTML file and this PRD but none of the prior conversation. Read this before touching anything.

### 0.1 What exists right now
The **core tool**, as a single self-contained file, `lotto-rewind.html` — pure client-side HTML/CSS/JS, no build step, no dependencies, no backend. Open it in a browser and it runs. It implements the full scoring/odds/luck engine for all six games, with one critical caveat (see 0.2).

This file is the *engine*, not the finished product. The goal (per §11) is a small **public website** that wraps this tool with a landing page, an about/how-it-works page, responsible-gambling resources, SEO, and analytics. The tool can either stay a single page within that site or be refactored into the site's framework — that's an implementation choice for whoever builds the site shell (see §11.4). Nothing about the website work requires changing the scoring engine.

### 0.2 What is REAL vs. PLACEHOLDER in the prototype
This distinction is the single most important thing to understand before building further.

| Element | Status | Notes |
|---|---|---|
| Game formats (pool sizes, pick counts) | **REAL** | Accurate to the actual games. |
| Odds math (hypergeometric per-draw probabilities, "1 in X", expected counts) | **REAL & verified** | Checked against published figures — Powerball jackpot computes to exactly 1 in 292,201,338; any-prize 1 in 24.87. Trust these. |
| Prize tier *structure* (which match levels pay, special-ball tiers) | **REAL, but unverified** | Sourced from results pages; **must be re-verified against official prize charts** before launch. |
| Prize *amounts* (dollar values per tier) | **MOSTLY REAL, some placeholder** | Lower fixed tiers reflect published values. Pari-mutuel tiers (jackpots, some 5-match) are flat placeholders. Millionaire for Life "for life" cash values ($2.2M / $18M) are explicit guesses. |
| **Draw history (the 5 years of past draws)** | **100% FAKE** | Generated by `generateDraws()` as deterministic random draws. **No real historical drawing is in the tool.** |
| Accumulated payout, biggest win, winning-draws count, frequency "appeared in N draws" | **FAKE** (computed correctly from fake draws) | These prove the logic works; the numbers themselves are meaningless until real data is loaded. |
| Monte Carlo luck percentile | **Distorted** | The simulation samples from real odds, but compares against the fake actual-total, so the percentile is not yet meaningful. |

**Plain summary:** the math and formats are real; the payouts and counts are fiction until real draw data replaces `generateDraws()`.

### 0.3 The single integration seam
All scoring, odds, and simulation logic is data-agnostic. The **only** thing that must change to make the tool real is the `generateDraws(game)` function. It currently returns an array of fake draws. Replace it with a function that loads the real historical draws for that game, keeping the per-draw return shape **exactly** identical:

```js
// per draw, per game:
{ white: Set<number>, special: number | null }
```

Everything downstream (`scoreGame`, `bestTierForDraw`, the hypergeometric/binomial/Monte Carlo functions, all rendering) works unchanged once the data shape is preserved. Do not refactor the scoring engine; just feed it real draws.

### 0.4 Immediate next task (what the owner wants next)
**Three workstreams. (1) REAL DATA is the top priority and gates launch. (2) cost/net is a quick correctness add. (3) the website shell turns it into the launched product.** Real data is #1 because the entire product is meaningless without it (see the ⚠️ requirement at top).

**(1) ‼️ TOP PRIORITY — Integrate real historical draw data, replacing `generateDraws()`.** This is the single most important task and a hard launch gate. Until it's done, every payout/count/luck number is fiction and the site cannot go live. Approach:
1. **Acquire authoritative 5-year history for each game** from official / open-data sources (§10.1): NY open-data portal (data.ny.gov) for Powerball & Mega Millions; Michigan Lottery historic-numbers pages for Classic Lotto 47 & Fantasy 5; state open-data / official sources for Lotto America; official source for Millionaire for Life (only months of history exist — it launched Feb 2026).
2. **Validate** each dataset: correct date range (full 5 years to present), no gaps/duplicates, values within each game's pools, format parsed correctly. Cross-check a few draws against a second source.
3. **Ship** the cleaned history as static JSON (per §0.3 shape), loaded at page init.
4. Replace `generateDraws(game)` (rename to `getDraws(game)`) to return the real array for that game. Nothing else in the engine changes.
5. Re-verify prize tiers/amounts AND ticket prices against official charts (§15) while in here.
6. **Keep it current:** define how new draws get appended after launch (manual periodic update or a small scheduled scraper) so the site doesn't go stale.
   - *Environment note for an AI session:* sandboxes may not reach state/open-data sites directly. If so, the owner downloads the official CSVs and uploads them for parsing/validation/integration. Do **not** substitute an unverified third-party dataset to work around access limits — authoritative data is a hard requirement, not a convenience.

**(2) Cost & net position (§7.7).** Each payout-mode game shows total cost (ticket price × number of draws) and net position (payout − cost). Add a `ticketPrice` field per `GAMES[]` entry (values in §0.6/§15) and compute. The cost side is real even before task (1); only the payout side depends on real data.

**(3) Build the website shell around the tool (§11).** The "real website, not just a shareable page" track: landing page, the tool page, an about/how-it-works page, a responsible-gambling page, SEO basics (meta tags, OG image, sitemap), privacy-respecting analytics, and deployment on a custom domain. Decide the stack per §11.4. The scoring engine does not change; it gets embedded or ported as-is. **All example content on the site (screenshots, share images, walkthroughs) must use real data too.**

**Sequence & launch gate:** (2) is a quick win anytime. (3) can proceed in parallel. But **(1) is mandatory before any public launch** — the site must never show fake numbers to a real user, and §9 honesty/safety requirements must be met. No exceptions.

### 0.5 Code structure map (within `lotto-rewind.html`)
- `GAMES[]` — the 6 game definitions: shape, pools, pick counts, special pool, `drawsPerYear`, `ticketPrice` (base play, for the cost/net feature), and `tiers[]` (each `{w, s, prize, pari?}`). **This is where game/prize/price facts live.**
- `whiteFloor(game, hasSpecial)` — computes the prize floor that decides payout vs. frequency mode; already handles the special-ball nuance (special-only tiers can make the floor 0).
- `generateDraws(game)` — **THE SEAM.** Fake data now; replace with real.
- `bestTierForDraw(game, draw, userWhite, userSpecial)` — credits a draw to its single highest qualifying tier (no within-draw stacking).
- `scoreGame(game, userWhite, userSpecial)` — orchestrates a game: picks mode, accumulates payout, computes per-tier odds/expected/luck, packages Monte Carlo inputs.
- Math helpers — `logGamma`, `logChoose`, `pExactWhite`, `pTierExact`, `pAtLeastTier` (hypergeometric); `binomialLuckPercentile` (single-tier luck); `monteCarloLuck` (total-haul luck). **All verified correct.**
- `run()` → `renderSummary()` → `renderGames()` → `runMonteCarloPass()` / `paintLuck()` — the UI flow. Monte Carlo runs after paint, staggered per game.

### 0.6 Verified facts (safe to rely on without re-checking)
- Powerball: 5 of 1–69 + PB 1–26. Jackpot odds 1 in 292,201,338; any-prize 1 in 24.87. **$2/play.** Draws Mon/Wed/Sat (~156/yr).
- Mega Millions: 5 of 1–70 + Mega Ball 1–24. **$5/play** (raised from $2 in the April 2025 restructuring; now includes a built-in multiplier). Draws Tue/Fri (~104/yr).
- Lotto America: 5 of 1–52 + Star Ball 1–10. Jackpot odds 1 in 25,989,600; nine prize tiers; lower tiers fixed, starting at $2 for the Star Ball alone. **$1/play.** Draws Mon/Wed/Sat (~156/yr). **National, NOT sold in Michigan.**
- Millionaire for Life: 5 of 1–58 + Millionaire Ball 1–5. Launched Feb 22, 2026, replacing Cash4Life and Lucky for Life (both retired). Tiny special pool (1–5) → special matches are frequent; expect this game's behavior to look distinctive (its luck distribution skews because typical players win the special tier often). **$5/play.** Drawn daily (~365/yr). Available in Michigan.
- Classic Lotto 47: 6 of 1–47. Michigan only. **6-match jackpot is unreachable in this tool** because the input form holds only 5 white slots — accepted limitation. **$1/play.** Draws Wed/Sat (~104/yr).
- Fantasy 5 (Michigan): 5 of 1–39. Overall odds ~1 in 9. Michigan only. **$1/play.** Drawn daily (~365/yr).
- **Ticket prices above are base play only** (no Power Play, Double Play, EZmatch, All Star Bonus, etc.). The cost/net feature (§7.7) uses base play. **Re-verify prices at build time** — Mega Millions' price already changed once; others can too.
- **Lucky for Life is retired — do NOT add it.** Some aggregators still list it out of habit.
- Michigan's complete 5+-ball draw-game set: Powerball, Mega Millions, Millionaire for Life, Lotto 47, Fantasy 5. (Daily 3/4, Keno, Poker Lotto use fewer than 5 balls and are out of scope.)

### 0.7 Things NOT to change (frozen decisions)
The scoring rules in §7 were iterated extensively and are locked. In particular, do not "improve" these without explicit owner sign-off: highest-tier-only scoring (one payout per draw, no within-draw stacking); the special-slot normalization for no-special games (fold the special into the white pool only if there's an open slot and it's not a duplicate; otherwise drop — and drop any out-of-range number; see §7.4); below-floor frequency counts the *full* combination appearing together; the fixed 5-white + 1-special input form. The three-shape game catalog is also deliberate.

---

## 1. Summary

Lotto Rewind is a **public website** whose centerpiece is a client-side tool that lets a person enter a set of lottery numbers once and instantly see what those exact numbers *would have done* over the past five years across every supported draw game. The tool treats partial matches as real wins, accumulates the payout across every historical draw, surfaces the single biggest win, shows what it would have cost to play and the resulting net position, and ranks the games against each other. For entries too small to win anything, it falls back to showing how often the numbers actually appeared. Two probability layers — exact odds and a Monte Carlo "luck score" — tell the user how hard their result was and whether they got lucky. The site wraps this tool with a landing page, how-it-works and about pages, and responsible-gambling resources (§11).

It is explicitly an **entertainment and curiosity tool**, not a prediction engine or a betting aid.

---

## 2. Problem & opportunity

Every official lottery site and most third-party checkers answer one narrow question: *"Did this full ticket line win a prize in a specific drawing?"* They check a complete ticket, against one game, and tell you yes/no.

Nobody does the thing people actually wonder about:

> "I've played these same numbers for years. If I'd treated them as a partial match every single draw, how much would they have racked up — and which game would have been kindest to me?"

The gap is a **partial-match, accumulated-over-time, cross-game** view. The novelty is the normalization layer that applies each game's own rules and prize tiers to one shared input and ranks the outcomes. Existing tools fragment this across single-game, single-line, single-draw checks.

This product owns that gap.

---

## 3. Goals & non-goals

### Goals
- Let a user enter numbers **once** and see results across all supported games.
- Score **partial matches** (any tier at or above each game's prize floor) as real wins.
- **Accumulate** the payout across 5 years of draws and show the **single biggest win**.
- Show **what it would have cost** to play and the resulting **net position** (the honest reality check).
- **Rank** games against each other so "which game would have paid most" is answered at a glance.
- Handle **any entry size** gracefully — from one lucky number to a full line — with a meaningful output in every case.
- Be honest: every probability shown is mathematically correct, and the tool never implies predictive power.
- **Run the entire live site on real, authoritative historical draw data** for the past 5 years — every number a user sees reflects what actually happened. (Hard requirement; gates launch.)
- Ship a **real, shareable public website** — discoverable (SEO), trustworthy (about/how-it-works/responsible-gambling pages), polished, and live on a custom domain — not just a single HTML file passed around.
- Run at **near-zero cost** (static hosting, client-side compute).

### Non-goals (v1)
- No ticket purchasing, account system, or login.
- No real-money anything.
- No "prediction," "hot/cold strategy," or "smart pick" framing that implies future edge.
- No games using fewer than 5 balls (Daily 3/4, Keno, Poker Lotto are out of scope).
- No scratch-offs or instant games.
- No server-side persistence of user numbers (privacy by design — nothing leaves the browser).
- No server runtime, backend, CMS, or user-generated content — the website is static even though it's multi-page.

---

## 4. Users

- **Primary:** Casual players who replay the same numbers (birthdays, anniversaries, "lucky" sets) and are curious what those numbers have done historically.
- **Secondary:** Lottery-curious people who want to *feel* the odds viscerally — seeing "0 wins in 5 years" lands harder than "1 in 292 million."
- **Tertiary:** Data-curious users who appreciate the exact-odds and luck-score layers.

---

## 5. Supported games (v1)

The catalog is deliberately restricted to **three structural shapes**, which keeps the input model uniform and eliminates ambiguous edge cases. Every game must fit one of these shapes.

| Game | Shape | White pool | White picks | Special pool | National / MI |
|---|---|---|---|---|---|
| **Powerball** | 5w + special | 1–69 | 5 | Powerball 1–26 | National + MI |
| **Mega Millions** | 5w + special | 1–70 | 5 | Mega Ball 1–24 | National + MI |
| **Lotto America** *(V2)* | 5w + special | 1–52 | 5 | Star Ball 1–10 | National (not MI) |
| **Millionaire for Life** *(V2)* | 5w + special | 1–58 | 5 | Millionaire Ball 1–5 | National + MI |
| **Classic Lotto 47** | 6w | 1–47 | 6 | — | MI only |
| **Fantasy 5 (MI)** | 5w | 1–39 | 5 | — | MI only |

**Notes**
- **V1 ships four games** — Powerball, Mega Millions, Classic Lotto 47, Fantasy 5. **Lotto America and Millionaire for Life are deferred to V2** (see the V1 scope revision note at the top).
- *Lotto America* is included for national completeness even though it is not sold in Michigan. **(Deferred to V2.)**
- *Millionaire for Life* launched February 22, 2026, replacing Cash4Life and Lucky for Life (both retired). Its special pool is unusually small (1–5), so special-ball matches occur far more often than in other games — expected behavior, not a bug.
- *Lucky for Life* is **excluded** (retired). Some aggregators still list it out of habit; do not include.
- *Classic Lotto 47* is the only 6-white game; because the input form holds at most 5 white slots, a user can never reach its 6-match jackpot tier in this tool. This is an accepted limitation (see §7.4).

---

## 6. Input model

A single fixed entry form:

- **5 white-ball slots** + **1 special-ball slot.**
- The user may fill any subset and leave the rest blank.
- Maximum possible entry: 5 white + 1 special.
- Because the form physically caps whites at 5, the "more whites than a game's pool" overflow case **cannot occur** for the white slots, so no combination enumeration is ever needed. The special slot *can* fold into the white pool for no-special games (§7.4), but only into an open slot — it can never push the white count past a game's capacity.

**Per-entry validation**
- White balls must be unique within the entry (a single line can't pick the same white twice).
- Range is **not** blocked at entry — the entry form accepts the broadest supported range, and per-game range fit (dropping out-of-range numbers) plus the special-slot fold/dedup are handled during per-game normalization at scoring time (§7.4).
- At least one white ball is required to run.

---

## 7. Scoring rules (frozen)

These rules were iterated and locked. They are the heart of the product.

### 7.1 Two output modes, chosen per game by the prize floor

Each game has a **floor** = the minimum number of white matches that earns any prize.

- **Entry ≥ floor → Payout mode.**
- **Entry < floor → Frequency mode.**

This guarantees every entry, for every game, produces a meaningful result — even a single number.

### 7.2 Payout mode

For each of the last 5 years of draws:

- Count the user's white matches and (where applicable) the special-ball match.
- Credit the draw to the **single highest-value prize tier it qualifies for**. A ticket wins exactly one prize per draw — the best one. Lower tiers contained inside a higher match are **not** also paid (no within-draw stacking).
- **Accumulated payout** = the sum of those single-tier prizes across all 5 years.
- **Biggest single win** = the highest-value tier hit in any one draw.

Across *different* draws, all qualifying tiers count (a 4-match in one draw and a 3-match in another are both counted). The "no stacking" rule applies only *within* a single draw.

### 7.3 Frequency mode

When the entry is below a game's floor, there is no payout. Instead:

- Count the draws in which the **full entered combination appeared together** (not "any one of them").
- Report: occurrence count, total draws, and the percentage.
- A single-number entry is just the one-number case of the same count.

### 7.4 Special-ball handling & input normalization

How the raw entry (up to 5 white + 1 special) is normalized **per game** before scoring. This runs independently for each game because the result depends on that game's shape, pool sizes, and ranges.

**Step 1 — Drop out-of-range numbers.** Any entered number outside a game's valid range is dropped for that game only. (E.g. a white `55` is valid for Powerball but dropped when scoring Fantasy 5, whose whites are 1–39. A special `9` is valid for Powerball but, when folded into a no-special game, must also pass that game's white range.)

**Step 2 — Handle the special slot by game type:**

- **Games WITH a special pool (the four 5w+special games):** the special slot matches against the special pool. White and special are **independent** — no fold, and the same value may legitimately appear as both a white and the special (separate pools in a real ticket). No cross-pool dedup.

- **Games WITHOUT a special pool (Lotto 47, Fantasy 5):** the special-slot entry is **folded into the white pool**, but only if it both *fits* and is *new*:
  - **Fold if there's an open white slot and the value isn't already a white.** Lotto 47 holds 6 whites; whites `1 2 3` + special `4` → treated as whites `1 2 3 4`.
  - **Drop if it duplicates an existing white (dedup).** Whites `1 2 3` + special `2` → the 2 is already present → drop the special → whites `1 2 3`.
  - **Drop if the white pool is already full (no capacity).** Fantasy 5 holds 5 whites; whites `1 2 3 4 5` + special `6` → no open slot → drop the special → whites `1 2 3 4 5`.

**Consequence of the fold:** folding gives the special-slot number a chance to count as a white, but it does **not** complete a full line. After folding `4` into Lotto 47, the user has 4 whites against a 6-white game, so they can match at most a 4-of-6 tier — never 5- or 6-match. The fold is about giving that number a matching chance, not about reaching top tiers.

**Worked normalization examples:**
| Raw entry | Game | Normalized whites | Why |
|---|---|---|---|
| W:`1 2 3` S:`4` | Lotto 47 (6w) | `1 2 3 4` | special folds in — room + new |
| W:`1 2 3` S:`2` | Lotto 47 (6w) | `1 2 3` | special dropped — duplicate |
| W:`1 2 3 4 5` S:`6` | Fantasy 5 (5w) | `1 2 3 4 5` | special dropped — pool full |
| W:`4 15 23` S:`9` | Powerball (5w+s) | whites `4 15 23`, special `9` | no fold — game has a special pool |
| W:`1 2 55` S:`4` | Fantasy 5 (5w) | `1 2 4` | `55` out of range (drop), special `4` folds into the freed conceptual room |

After normalization, the floor/mode decision (§7.1) and scoring (§7.2/§7.3) run on the normalized white set (and special, for special-pool games).

### 7.5 Cross-game ranking

- Payout-mode games are ranked first, by accumulated payout descending.
- Frequency-mode games follow, ranked by appearance percentage descending.
- The top payout game is flagged as the headline result.

### 7.6 Worked example

Entry: white `4, 15, 23`; special blank.

- **Powerball** (floor = 3 white): valid for payout mode. Scan 5 years; every draw where all three of {4,15,23} appear among the 5 white balls is a 3-white match (fixed $7). If that happened 9 times → $63 accumulated; biggest win = $7. The same numbers run against the other games with their own 3-match prizes and histories.
- If the user had instead entered only `4, 15` (2 numbers, below Powerball's floor of 3): Powerball flips to **frequency mode** → "both numbers appeared together in N of 780 draws (X%)."

### 7.7 Cost & net position (the reality check)

Accumulated payout alone is misleading — it shows winnings without the cost of having played. Every payout-mode game must therefore show **three distinct figures**: the accumulated payout (winnings), the **total cost** to have played, and the **net position** (payout − cost). All three are shown per game; cost is its own prominent line item, not merely an input to net.

- **Total cost** (shown as its own line per game) = ticket price per play × number of draws over the 5-year window.
  - The number of draws is the *same* draw set used to compute the accumulated payout (every draw in the 5 years). Cost and payout must share the same basis or the net is nonsensical.
  - Example: Fantasy 5 is daily at $1/play → ~1,825 draws → ~$1,825 cost. Powerball is $2/play, ~3 draws/week → ~780 draws → ~$1,560 cost. (Full per-game cost table in §15.)
- **Net position** = accumulated payout − total cost. Display it prominently and signed (e.g. "−$1,497"), colored to distinguish loss from the rare gain.
- **Display all three together** so the story is honest at a glance, e.g. "Won $328 · Cost $1,825 · Net −$1,497."
- **Assumption stated to the user:** this models faithfully playing the same numbers in *every* draw of that game for 5 years (one play per draw, no multipliers/add-ons like Power Play, Double Play, EZmatch, or All Star Bonus). Keep the assumption visible so the cost figure is honest about what it represents.
- **Ranking note:** the primary cross-game ranking (§7.5) stays on **accumulated payout** for consistency with the rest of the tool. Net position is shown per-game but is not (in v1) the ranking key. (Open question for later: offer a "rank by net" toggle — see §14.)
- **Multiplier/add-on costs are out of scope for v1.** Base play only. If add-ons are ever modeled, both their extra cost and their prize effect must be added together, never one without the other.

---

## 8. Probability layers

Two distinct questions, two distinct (and correctly chosen) tools.

### 8.1 Exact odds — hypergeometric (no simulation)

The probability of matching a given number of balls is a closed-form combinatorics problem (hypergeometric distribution). It is computed exactly and instantly. The tool shows, per payout-mode game:

- **Per-draw odds of winning anything** with the entered numbers (e.g. "1 in 25").
- **Expected number of winning draws** over 5 years (= per-draw probability × number of draws).
- **Per-tier exact odds** and **expected count** in the tier breakdown.

Monte Carlo is deliberately **not** used here — when an exact formula exists, the formula is faster and exact. (Verified against published odds: Powerball jackpot computes to exactly 1 in 292,201,338; any-prize to 1 in 24.87.)

### 8.2 Single-tier luck — binomial percentile (no simulation)

"Was my count on a single tier unusual?" The number of times a fixed set hits a given tier over N draws is a **binomial** process. The exact percentile of the user's actual count vs. expected is computed directly. Shown as a per-tier "luck percentile" (50th = dead average, higher = hit it more than typical). No simulation needed.

### 8.3 Total-haul luck — Monte Carlo (simulation, justified)

"Was my whole 5-year dollar haul lucky?" The **total accumulated payout across all tiers** is a weighted sum of dependent binomials (bound together by the highest-tier-only rule), whose full distribution is impractical to derive in closed form. This is the one case where Monte Carlo earns its place.

- Simulate thousands of independent 5-year histories (default: 4,000 per game) drawn from the game's true odds.
- Score each with the same engine rules.
- Place the user's actual total on the resulting distribution → a luck percentile and a plain-language verdict ("luckier than 87% of players").
- The simulation models the **game's mechanics**, not the historical data — so swapping in real historical draw data does not disturb this layer.

Run **after** the page paints (staggered per game) so the UI feels instant.

---

## 9. Honesty & safety requirements

These are non-negotiable for a product touching gambling.

- **No predictive framing.** Draws are independent; the tool must never imply that past frequency affects future draws. No "hot/cold strategy," no "smart picks," no "due numbers."
- **Prominent disclaimer** stating: this is hindsight entertainment; a match here is not a prize claim (only a real ticket from that specific drawing wins); pari-mutuel tiers (jackpots, some 5-match prizes) vary in real life and are shown as illustrative estimates.
- **Responsible-gambling helpline: not required for V1.** Lotto Rewind is an informational entertainment tool, not a gambling operator — no wagers, no purchases, no real money — so no helpline or RG footer is shipped. (Revisit only if the product later runs ads or ships to an app store, where lottery-themed content can be flagged.)
- **Visceral honesty as a feature.** Showing "$0 over 5 years / 0 wins" for typical entries is a truthful and valuable outcome, not a failure state.
- **Privacy by design.** Numbers are processed entirely in the browser; nothing is transmitted or stored server-side.

---

## 10. Data

> **Real, authoritative historical data is mandatory and gates launch (see ⚠️ at top).** The site must run on real past-5-year results for every game; the prototype's sample data must never ship. Every number a user sees comes from real draws.

### 10.1 Sources (authoritative, free)
Anchor on **official / government open-data** sources. These are accurate, free, and current:
- **Powerball & Mega Millions:** New York State open-data portal (data.ny.gov) publishes the complete official draw history as free CSVs, no login/API key. (Other states' open-data portals also carry these.)
- **Classic Lotto 47 & Fantasy 5 (Michigan):** Michigan Lottery official "Past/Historic Winning Numbers" pages, downloadable by year.
- **Lotto America:** state open-data portals / official MUSL-member sources.
- **Millionaire for Life:** official source. Note it launched Feb 22, 2026, so only a few months of history exist — that's expected; use whatever real history is available and let it grow.

**Sourcing rules (not optional):**
- Prefer official/government sources. A third-party/aggregator dataset may be used only as a *convenience*, and only if **validated against an official source** and kept current. Never ship on an unverified, stale, or unknown-provenance dataset — if a number is wrong, the tool lies, which destroys the product's entire premise.
- No paid feed (e.g. LotteryFeed ~$150/mo) is required for v1.
- Respect each source's terms; avoid scraping where a public CSV/download exists.

### 10.2 Validation (required before the data goes live)
Every dataset must be checked before it's wired in:
- **Coverage:** full trailing 5 years through the most recent draw; no missing date ranges.
- **Integrity:** no duplicate draws, no gaps where a scheduled draw is missing.
- **Range:** every white/special value falls within that game's defined pools (a value out of range signals a parse error or bad source).
- **Format:** dates and number columns parsed correctly into the §10.4 shape.
- **Cross-check:** spot-check several draws against a second independent source to confirm accuracy.

### 10.3 Freshness (keep it current after launch)
The site must not go stale. Define and implement an update path: either a small scheduled scraper/fetcher that appends new draws on each game's draw nights, or a documented manual refresh cadence. Whichever is chosen, document it so the data stays live. (Static hosting is fine — updating just means redeploying the JSON.)

### 10.4 Data model
Per draw, per game:
```
{ white: Set<number>, special: number | null }
```
Five years of all six games is only a few thousand rows total — small enough to ship to the browser as a static JSON file. Ticket price and draw cadence are **not** per-draw data — they live as static fields on each `GAMES[]` entry (`ticketPrice`, `drawsPerYear`) and feed the cost/net calculation (§7.7). The number of draws used for cost is the actual count of draws in the loaded history, so it stays exact once real data is in.

### 10.5 The ingestion seam
The prototype generates deterministic sample draw data via a single `generateDraws()` function — **this is scaffolding only and must be replaced before launch.** Replace it with ingestion of the real, validated history (§10.1–10.2), keep the per-draw data shape (§10.4) identical, and all scoring, odds, and luck logic works unchanged. (Cost/net needs no data change — it reads `ticketPrice` from `GAMES[]` and multiplies by the draw count already in hand.)

---

## 11. Website architecture

> **V1 note (June 23, 2026):** V1 ships **only the rewind tool, as a single page**. The multi-page site described in the rest of this section — separate landing / how-it-works / about / FAQ / responsible-gambling routes — is **deferred to a later version**. The single page still stays fully client-side and static, and still carries SEO basics, a compact disclaimer, and the distinct V1 visual identity (§12). The remainder of §11 describes the eventual multi-page site.

The deliverable is a small public website, not a single shared file. It stays **fully client-side and static** — no backend, no database, no auth — but it is structured as a real site with multiple pages, discoverability, and trust signals.

### 11.1 Site map (pages)

| Page | Path | Purpose |
|---|---|---|
| **Landing** | `/` | One-line value prop, the tagline, a prominent "Rewind my numbers" CTA into the tool, and a short honest framing (entertainment, not prediction). May embed the tool directly or link to it. |
| **The tool** | `/rewind` (or `/`) | The interactive engine — the current prototype. Where the user enters numbers and sees results. |
| **How it works** | `/how-it-works` | Plain-language explanation of what the tool does: partial-match accumulation, the two output modes, exact odds vs. Monte Carlo luck, and the cost/net reality check. Builds trust and aids SEO. |
| **About** | `/about` | What this is, why it was built, who made it. Short. Reinforces "this is a fun honest toy." |
| **Responsible gambling** | `/responsible-gambling` | Problem-gambling resources and helpline (e.g. 1-800-GAMBLER), a plain statement that lotteries are -EV and draws are independent. Required for a gambling-adjacent site (see §9). |
| **(Optional) FAQ / Methodology** | `/faq` | Where the data comes from, why numbers are illustrative, the "past performance ≠ future results" point, accuracy caveats. |

Landing and tool may be the **same page** if the team prefers a single-scroll experience (hero → tool); the other pages are genuinely separate routes. Keep the page count small — this is a focused utility site, not a content portal.

### 11.2 Stack

Static site, deployed to a CDN. Two acceptable approaches; the builder picks based on comfort (see §11.4):

- **Vanilla / minimal:** plain HTML/CSS/JS pages, the tool embedded as-is. A tiny static-site generator (Eleventy/Astro) or even hand-authored pages with a shared header/footer partial. Lowest complexity, fastest to ship, matches the prototype's spirit.
- **Framework:** Astro, Next.js (static export), SvelteKit, etc. Justified only if the team wants component reuse, MDX content pages, or plans to grow the site. The scoring engine ports in as a module or an embedded island.

**Constraint regardless of stack:** the result must deploy as static assets to a CDN. No server runtime is required or wanted for v1. The draw-history JSON (§10) ships as a static asset and loads in the browser.

### 11.3 Cross-cutting requirements

- **SEO:** per-page `<title>` and meta description; Open Graph + Twitter Card tags with a branded share image (the "what would your numbers have done" hook is the OG image's job); a `sitemap.xml` and `robots.txt`; semantic headings; descriptive, human-readable URLs. The how-it-works/FAQ pages exist partly to rank for queries like "did my lottery numbers ever win" / "check old lottery numbers."
- **Analytics:** privacy-respecting, cookieless (Plausible, Fathom, or Cloudflare Web Analytics) — consistent with the privacy-by-design stance (§9) and avoids a cookie-consent banner. Track the §13 metrics (tool runs, depth, shares). Never log the user's entered numbers.
- **Performance:** the site should be fast and light. The tool's draw-history JSON is the largest asset (still only a few thousand rows); lazy-load it on the tool page, not the landing page. Target a fast first paint; the Monte Carlo already runs after paint so it never blocks rendering.
- **Accessibility:** WCAG-minded — keyboard navigable, visible focus, sufficient contrast, reduced-motion respected, form inputs labeled. (Already largely true in the prototype.)
- **Responsive:** mobile-first; the tool's input form and result cards must work well on phones (a likely primary surface for a shareable curiosity).
- **Branding:** consistent name (Lotto Rewind), tagline, color/type system across pages. Restrained, data-forward, financial-tool feel — not a casino aesthetic (§12).
- **Legal/footer:** every page footer carries the entertainment-only disclaimer, a responsible-gambling link, and (for production) a privacy note and terms. Age-appropriate (18+/21+ depending on jurisdiction) framing where relevant.

### 11.4 Open implementation choice (for the site builder)
Whether to (a) keep the tool as one standalone HTML page and build the surrounding pages as separate static files sharing a header/footer, or (b) refactor everything into a single framework/SSG project. Either is fine. (a) is faster and lower-risk and keeps the verified engine untouched in one file; (b) is cleaner if the site will grow. **The scoring engine itself is not refactored in either case** — it is embedded or imported as-is. Decide based on how much the site is expected to expand.

### 11.5 Hosting & cost
- **Hosting:** static site on Cloudflare Pages / Netlify / GitHub Pages / Vercel free tier — $0/month, free HTTPS, global CDN. Any of these handles a multi-page static site natively.
- **Domain:** a custom domain is now expected (it's a real website) — ~$10–15/year. The free `*.pages.dev` / `*.netlify.app` subdomain is fine for staging but a real launch wants the custom domain.
- **Analytics:** free tiers (Cloudflare Web Analytics) or low cost (Plausible/Fathom ~$9/mo if self-hosting isn't chosen).
- **Realistic v1 total:** ~$10–15/year (domain) if using free hosting + free analytics; up to ~$10/mo if a paid analytics product is chosen.

Still essentially free to run: no user data to protect, a dataset small enough for the client, and math that runs instantly in-browser. A backend is only warranted later (e.g. many more state games balloon the dataset, or server-side share-image generation).

---

## 12. UX requirements

These describe the **tool page** specifically (the engine). Site-wide UX — navigation, page structure, SEO, accessibility, responsiveness, branding — is covered in §11.3.

- Tool page is a single uninterrupted flow: input form at top, results below — no pagination or step-wizard within the tool.
- Pre-filled example so the tool isn't empty on first load.
- Per-game result card showing: game name, format, mode badge, headline (accumulated payout *or* frequency), biggest win, **three distinct money figures — accumulated payout (won), total cost to have played, and net position (payout − cost) — shown together and signed** (e.g. "Won $328 · Cost $1,825 · Net −$1,497"), exact odds line, expandable tier breakdown (odds / expected / actual / luck), and the Monte Carlo luck meter.
- Net position should be unmistakable as the honest bottom line — most users will see a large negative number, and that is the intended, valuable takeaway (not a failure state). State the "played every draw, base play only" assumption near it.
- Responsive to mobile; visible keyboard focus; reduced-motion respected.
- **Distinct visual identity (V1): a "ticket-stub / receipt" look** — warm paper, near-black ink, a crimson accent, serif headlines, monospace figures, and perforated/dashed ticket edges. Restrained and data-forward, but **explicitly not** the green fintech-card "financial-tool" aesthetic (it read as too close to a sibling site), and not a casino aesthetic. The honesty of the numbers is still the point.

---

## 13. Success metrics (post-launch)

**Tool engagement**
- % of visitors who run at least one query; queries per session.
- Depth: % who expand a tier breakdown; % who try a second number set.
- Sharing: shares / referral traffic (the "0 in 5 years" reveal is inherently shareable).

**Site-level**
- Traffic and acquisition: visitors, sources, % organic (SEO working?).
- Landing → tool conversion: % of landing visitors who reach/use the tool.
- Reach of trust pages: how-it-works / responsible-gambling page views (signals the framing is being seen).
- Search ranking for target queries (e.g. "check old lottery numbers," "did my lottery numbers ever win").

**Qualitative**
- Does it read as honest and fun rather than as a gambling come-on?
- Do users come away understanding it's hindsight, not prediction?

---

## 14. Open questions / future

- **Real pari-mutuel amounts:** for "biggest win," pull the *actual* historical jackpot/5-match prize for each specific draw rather than a flat placeholder — that's where the biggest-win number gets most interesting.
- **Additional state games:** other states' 5+ ball games could be added, each mapped to one of the three shapes; large expansion may push data off the client.
- **Shareable result cards:** a generated image/summary for social.
- **Rank-by-net toggle:** cost & net position are now core (§7.7), shown per game, but ranking stays on accumulated payout in v1. A future toggle could let users re-rank games by net position (which game lost them the *least*) — arguably the more honest ranking.
- **Add-on modeling:** optionally let users include multipliers/add-ons (Power Play, Double Play, EZmatch, All Star Bonus). Must model both the extra per-play cost and the prize effect together.
- **Date-range control:** let the user narrow to 1/3/5 years (cost and payout both rescale to the chosen window since they share the draw set).

---

## 15. Appendix — prize tiers & prices used in the prototype

Fixed lower-tier prizes reflect each game's published structure; jackpot and some 5-match tiers are pari-mutuel and shown as illustrative estimates. (Values to be re-verified against official prize charts at build time.)

**Powerball** (5 of 1–69 + PB 1–26): floor 3 white. **$2/play, ~156 draws/yr.**
0+PB $4 · 1+PB $4 · 2+PB $7 · 3 $7 · 3+PB $100 · 4 $100 · 4+PB $50,000 · 5 $1,000,000* · 5+PB jackpot*

**Mega Millions** (5 of 1–70 + MB 1–24): floor 3 white. **$5/play, ~104 draws/yr.**
0+MB $2 · 1+MB $4 · 2+MB $10 · 3 $10 · 3+MB $200 · 4 $500 · 4+MB $10,000 · 5 $1,000,000* · 5+MB jackpot*

**Lotto America** (5 of 1–52 + Star 1–10): floor 3 white. Nine ways to win; lower tiers fixed; jackpot 1 in 25,989,600. **$1/play, ~156 draws/yr.**
0+Star $2 · 1+Star $2 · 2+Star $5 · 3 $5 · 3+Star $20 · 4 $100 · 4+Star $1,000 · 5 $20,000* · 5+Star jackpot*

**Millionaire for Life** (5 of 1–58 + Ball 1–5): top prize $1,000,000/yr for life. Small special pool (1–5) → frequent special matches. Tiers to be confirmed against official chart. **$5/play, ~365 draws/yr.**

**Classic Lotto 47** (6 of 1–47): floor 3. 3 $5 · 4 $100 · 5 $2,500* · 6 jackpot*. (6-match unreachable in this tool — form holds 5 whites.) **$1/play, ~104 draws/yr.**

**Fantasy 5** (5 of 1–39): floor 2. Overall odds ~1 in 9. 2 $1 · 3 $10 · 4 $100 · 5 jackpot*. **$1/play, ~365 draws/yr.**

*\* pari-mutuel — real amount varies by draw; illustrative in the tool.*

### Approximate 5-year cost (base play, every draw)
For the net-position feature (§7.7). Cost = price × draws/yr × 5. Re-verify prices at build (Mega Millions already changed once).

| Game | Price | Draws/yr | ~5-yr cost |
|---|---|---|---|
| Powerball | $2 | 156 | ~$1,560 |
| Mega Millions | $5 | 104 | ~$2,600 |
| Lotto America | $1 | 156 | ~$780 |
| Millionaire for Life | $5 | 365 | ~$9,125 |
| Classic Lotto 47 | $1 | 104 | ~$520 |
| Fantasy 5 | $1 | 365 | ~$1,825 |

These are the numbers the accumulated payout must be measured against. For nearly every entry, net position will be sharply negative — which is the honest point of the feature.
