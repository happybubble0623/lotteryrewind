/* ============================================================================
 * Lotto Rewind — scoring & odds engine
 * ----------------------------------------------------------------------------
 * Pure, data-agnostic logic. No DOM, no fetch — so it can be unit-tested in
 * Node and reused unchanged in the browser. Feed it real draws (see data.js)
 * and every number it returns reflects what actually happened.
 *
 * Per-draw data shape (the single integration seam, PRD §0.3 / §10.4):
 *     { white: Set<number>, special: number | null }
 *
 * Frozen scoring rules live in PRD §7; probability layers in §8. Do not
 * "improve" the rules without owner sign-off (PRD §0.7).
 * ========================================================================== */
(function (root) {
  'use strict';

  /* --- Game catalog (PRD §5, §15, §0.6) ----------------------------------
   * tiers[] are ordered DESCENDING by white count then special, so that the
   * highest-value qualifying tier is found first (no within-draw stacking,
   * PRD §7.2). prize values: fixed lower tiers reflect published structure;
   * `pari:true` marks pari-mutuel / illustrative amounts (jackpots, some
   * 5-matches) that vary in real life (PRD §9, §15). `jackpot:true` marks the
   * top tier. Amounts to be re-verified against official charts at build time.
   */
  var ILLUSTRATIVE = true; // every pari amount below is illustrative, per §15

  var GAMES = [
    {
      id: 'powerball', name: 'Powerball', shape: '5w+s',
      whiteMax: 69, whitePicks: 5, specialMax: 26, specialName: 'Powerball',
      ticketPrice: 2, drawsPerYear: 156, region: 'National + MI',
      data: { mode: 'live', portal: 'data.ny.gov', dataset: 'd6yy-54nr', localFile: 'powerball.json' },
      tiers: [
        { w: 5, s: 1, prize: 20000000, pari: true, jackpot: true },
        { w: 5, s: 0, prize: 1000000, pari: true },
        { w: 4, s: 1, prize: 50000 },
        { w: 4, s: 0, prize: 100 },
        { w: 3, s: 1, prize: 100 },
        { w: 3, s: 0, prize: 7 },
        { w: 2, s: 1, prize: 7 },
        { w: 1, s: 1, prize: 4 },
        { w: 0, s: 1, prize: 4 }
      ]
    },
    {
      id: 'mega_millions', name: 'Mega Millions', shape: '5w+s',
      whiteMax: 70, whitePicks: 5, specialMax: 24, specialName: 'Mega Ball',
      ticketPrice: 5, drawsPerYear: 104, region: 'National + MI',
      data: { mode: 'live', portal: 'data.ny.gov', dataset: '5xaw-6ayf', localFile: 'mega_millions.json' },
      tiers: [
        { w: 5, s: 1, prize: 20000000, pari: true, jackpot: true },
        { w: 5, s: 0, prize: 1000000, pari: true },
        { w: 4, s: 1, prize: 10000 },
        { w: 4, s: 0, prize: 500 },
        { w: 3, s: 1, prize: 200 },
        { w: 3, s: 0, prize: 10 },
        { w: 2, s: 1, prize: 10 },
        { w: 1, s: 1, prize: 4 },
        { w: 0, s: 1, prize: 2 }
      ]
    },
    // Lotto America & Millionaire for Life — deferred to V2 (see PRD V1 scope revision, June 23 2026).
    {
      id: 'lotto_47', name: 'Classic Lotto 47', shape: '6w',
      whiteMax: 47, whitePicks: 6, specialMax: null, specialName: null,
      ticketPrice: 1, drawsPerYear: 104, region: 'MI only',
      note: '6-match jackpot is unreachable here — the form holds only 5 whites (PRD §7.4, accepted).',
      data: { mode: 'pending', localFile: 'lotto_47.json',
              note: 'Michigan Lottery has no public API; supply official history (PRD §10.1).' },
      tiers: [
        { w: 6, s: null, prize: 1000000, pari: true, jackpot: true },
        { w: 5, s: null, prize: 2500, pari: true },
        { w: 4, s: null, prize: 100 },
        { w: 3, s: null, prize: 5 }
      ]
    },
    {
      id: 'fantasy_5', name: 'Fantasy 5 (MI)', shape: '5w',
      whiteMax: 39, whitePicks: 5, specialMax: null, specialName: null,
      ticketPrice: 1, drawsPerYear: 365, region: 'MI only',
      data: { mode: 'pending', localFile: 'fantasy_5.json',
              note: 'Michigan Lottery has no public API; supply official history (PRD §10.1).' },
      tiers: [
        { w: 5, s: null, prize: 100000, pari: true, jackpot: true },
        { w: 4, s: null, prize: 100 },
        { w: 3, s: null, prize: 10 },
        { w: 2, s: null, prize: 1 }
      ]
    }
  ];

  /* --- Math helpers (PRD §8.1) -------------------------------------------- */

  // Lanczos approximation of ln Γ(x); underpins exact combinatorics via logs
  // so big binomials never overflow.
  var G = 7;
  var LANCZOS = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7
  ];
  function logGamma(x) {
    if (x < 0.5) {
      // reflection: Γ(x)Γ(1-x) = π / sin(πx)
      return Math.log(Math.PI / Math.sin(Math.PI * x)) - logGamma(1 - x);
    }
    x -= 1;
    var a = LANCZOS[0];
    var t = x + G + 0.5;
    for (var i = 1; i < G + 2; i++) a += LANCZOS[i] / (x + i);
    return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
  }
  function logChoose(n, k) {
    if (k < 0 || k > n || n < 0) return -Infinity;
    return logGamma(n + 1) - logGamma(k + 1) - logGamma(n - k + 1);
  }
  function choose(n, k) { return Math.round(Math.exp(logChoose(n, k))); }

  // P(exactly m of the user's c selected whites are among the K drawn from N)
  // — hypergeometric.
  function pExactWhite(N, K, c, m) {
    if (m < 0 || m > c || m > K || (K - m) > (N - c)) return 0;
    return Math.exp(logChoose(c, m) + logChoose(N - c, K - m) - logChoose(N, K));
  }

  /* --- Tier selection (PRD §7.2: single highest qualifying tier) ---------- */

  // Best (highest-prize) tier for an exact (whiteMatches, specialMatch) result.
  // Returns the tier object or null (no prize). Strict ">" + descending tier
  // order means ties resolve to the higher-white tier, preserving exact-combo
  // semantics even when two tiers share a prize.
  function bestTierForCounts(game, wm, sm) {
    var best = null;
    for (var i = 0; i < game.tiers.length; i++) {
      var t = game.tiers[i];
      var sOk = (t.s == null) ? true : (t.s <= sm);
      if (t.w <= wm && sOk) {
        if (!best || t.prize > best.prize) best = t;
      }
    }
    return best;
  }
  function bestTierForDraw(game, draw, whites, special) {
    var wm = 0;
    whites.forEach(function (n) { if (draw.white.has(n)) wm++; });
    var sm = (special != null && draw.special != null && special === draw.special) ? 1 : 0;
    return bestTierForCounts(game, wm, sm);
  }

  /* --- Input normalization (PRD §7.4) ------------------------------------- */
  // raw: { whites: number[], special: number|null }. Runs per game.
  function normalizeEntry(raw, game) {
    var rawWhites = (raw.whites || []).filter(function (n) {
      return Number.isInteger(n) && n >= 1 && n <= game.whiteMax;        // step 1: drop out-of-range
    });
    var whites = [];
    rawWhites.forEach(function (n) { if (whites.indexOf(n) === -1) whites.push(n); }); // unique
    var rawSpecial = raw.special;
    var special = null;

    if (game.specialMax) {
      // game WITH a special pool: white & special independent, no fold/dedup.
      if (rawSpecial != null && rawSpecial >= 1 && rawSpecial <= game.specialMax) special = rawSpecial;
      if (whites.length > game.whitePicks) whites = whites.slice(0, game.whitePicks);
    } else {
      // game WITHOUT a special pool: fold special into whites if it fits & is new.
      var fits = rawSpecial != null && rawSpecial >= 1 && rawSpecial <= game.whiteMax;
      var isNew = whites.indexOf(rawSpecial) === -1;
      var room = whites.length < game.whitePicks;
      if (fits && isNew && room) whites.push(rawSpecial);
      special = null;
    }
    return { whites: new Set(whites), special: special };
  }

  /* --- Floor → output mode (PRD §7.1) ------------------------------------- */
  // Minimum white matches that earns any prize, given whether a special is in
  // play. With a special, special-only tiers can drop the floor to 0.
  function whiteFloor(game, hasSpecial) {
    var floor = Infinity;
    for (var i = 0; i < game.tiers.length; i++) {
      var t = game.tiers[i];
      var reachable = (t.s == null) ? true : (hasSpecial || t.s === 0);
      if (reachable) floor = Math.min(floor, t.w);
    }
    return floor === Infinity ? game.whitePicks : floor;
  }

  /* --- Probability layers (PRD §8.2, §8.3) -------------------------------- */
  function binomPmf(n, p, k) {
    if (p <= 0) return k === 0 ? 1 : 0;
    if (p >= 1) return k === n ? 1 : 0;
    return Math.exp(logChoose(n, k) + k * Math.log(p) + (n - k) * Math.log(1 - p));
  }
  // Percentile of an actual single-tier count vs. a Binomial(n,p) expectation.
  // mid-p: 50 = dead average, higher = hit more than typical.
  function binomialLuckPercentile(n, p, actual) {
    if (p <= 0) return actual > 0 ? 100 : 50;
    var cum = 0, atA = 0;
    for (var k = 0; k <= actual; k++) {
      var pk = binomPmf(n, p, k);
      if (k < actual) cum += pk; else atA = pk;
    }
    return Math.min(100, Math.max(0, (cum + 0.5 * atA) * 100));
  }

  // Total-haul luck via Monte Carlo (PRD §8.3). Samples white-match counts
  // from the exact hypergeometric pmf (O(1) per draw) rather than re-drawing
  // balls, so thousands of 5-year histories run fast. Models the game's
  // mechanics, NOT the historical data — so real data never disturbs it.
  function monteCarloLuck(game, c, hasSpecial, nDraws, actualTotal, sims) {
    sims = sims || 4000;
    var N = game.whiteMax, K = game.whitePicks, S = game.specialMax;
    // cumulative pmf of white matches m = 0..c
    var cdf = [], acc = 0;
    for (var m = 0; m <= c; m++) { acc += pExactWhite(N, K, c, m); cdf[m] = acc; }
    cdf[c] = 1; // guard rounding
    var pSpecial = (S && hasSpecial) ? 1 / S : 0;
    // prize grid: prizeGrid[m][sm]
    var grid = [];
    for (var mm = 0; mm <= c; mm++) {
      var t0 = bestTierForCounts(game, mm, 0), t1 = bestTierForCounts(game, mm, 1);
      grid[mm] = [t0 ? t0.prize : 0, t1 ? t1.prize : 0];
    }
    var lower = 0, equal = 0;
    for (var i = 0; i < sims; i++) {
      var total = 0;
      for (var d = 0; d < nDraws; d++) {
        var r = Math.random(), wm = 0;
        while (wm < c && r > cdf[wm]) wm++;
        var sm = (pSpecial && Math.random() < pSpecial) ? 1 : 0;
        total += grid[wm][sm];
      }
      if (total < actualTotal) lower++;
      else if (total === actualTotal) equal++;
    }
    return Math.min(100, Math.max(0, (lower + 0.5 * equal) / sims * 100));
  }

  /* --- Orchestration (PRD §7) --------------------------------------------- */
  // scoreGame returns everything the UI needs for one game.
  function scoreGame(game, raw, draws) {
    var norm = normalizeEntry(raw, game);
    var hasSpecial = norm.special != null;
    var c = norm.whites.size;
    var floor = whiteFloor(game, hasSpecial);
    var nDraws = draws ? draws.length : 0;
    var costAllDraws = game.ticketPrice * nDraws;

    var base = {
      gameId: game.id, name: game.name, region: game.region,
      shape: game.shape, ticketPrice: game.ticketPrice,
      normalized: { whites: Array.from(norm.whites).sort(function (a, b) { return a - b; }), special: norm.special },
      floor: floor, nDraws: nDraws, hasSpecial: hasSpecial
    };

    if (c === 0 && !hasSpecial) {
      return Object.assign(base, { mode: 'empty' });
    }

    if (c >= floor) {
      // ---- Payout mode (PRD §7.2) ----
      var N = game.whiteMax, K = game.whitePicks, S = game.specialMax;
      var specialSel = hasSpecial && !!S;
      var pSM = function (sm) {
        if (!S || !specialSel) return sm === 0 ? 1 : 0;
        return sm === 1 ? 1 / S : 1 - 1 / S;
      };
      // per-tier probability via the exact (m, sm) grid → robust to tie/gaps
      var tierStat = game.tiers.map(function (t) { return { tier: t, p: 0, expected: 0, actual: 0 }; });
      var findStat = function (t) { for (var i = 0; i < tierStat.length; i++) if (tierStat[i].tier === t) return tierStat[i]; };
      var pAny = 0;
      for (var m = 0; m <= c; m++) {
        var pw = pExactWhite(N, K, c, m);
        if (pw === 0) continue;
        for (var smi = 0; smi <= 1; smi++) {
          var psm = pSM(smi);
          if (psm === 0) continue;
          var t = bestTierForCounts(game, m, smi);
          if (t) { var cell = pw * psm; pAny += cell; findStat(t).p += cell; }
        }
      }
      tierStat.forEach(function (ts) { ts.expected = ts.p * nDraws; });

      // tally actuals against the real draws, keeping every winning draw on record
      var total = 0, winningDraws = 0, biggest = null, biggestCount = 0, wins = [];
      for (var di = 0; di < nDraws; di++) {
        var d = draws[di];
        var bt = bestTierForDraw(game, d, norm.whites, norm.special);
        if (bt) {
          total += bt.prize; winningDraws++;
          findStat(bt).actual++;
          if (!biggest || bt.prize > biggest.prize) { biggest = bt; biggestCount = 1; }
          else if (biggest && bt.prize === biggest.prize) biggestCount++;
          var matched = [];
          norm.whites.forEach(function (n) { if (d.white.has(n)) matched.push(n); });
          wins.push({
            date: d.date || null,
            drawWhite: Array.from(d.white).sort(function (a, b) { return a - b; }),
            drawSpecial: (d.special == null ? null : d.special),
            matchedWhite: matched.sort(function (a, b) { return a - b; }),
            specialMatch: (norm.special != null && d.special != null && norm.special === d.special) ? 1 : 0,
            prize: bt.prize, w: bt.w, s: bt.s, pari: !!bt.pari, jackpot: !!bt.jackpot
          });
        }
      }
      // biggest prize first, then most recent
      wins.sort(function (a, b) { return (b.prize - a.prize) || (a.date < b.date ? 1 : a.date > b.date ? -1 : 0); });
      // single-tier luck percentile per tier
      tierStat.forEach(function (ts) {
        ts.luck = nDraws > 0 ? binomialLuckPercentile(nDraws, ts.p, ts.actual) : null;
      });

      var result = Object.assign(base, {
        mode: 'payout',
        accumulatedPayout: total,
        winningDraws: winningDraws,
        wins: wins,
        biggest: biggest ? { prize: biggest.prize, tier: biggest, count: biggestCount } : null,
        totalCost: costAllDraws,
        net: total - costAllDraws,
        anyOdds: pAny > 0 ? 1 / pAny : Infinity,    // "1 in X" per draw
        pAny: pAny,
        expectedWinningDraws: pAny * nDraws,
        tiers: tierStat.map(function (ts) {
          return {
            w: ts.tier.w, s: ts.tier.s, prize: ts.tier.prize, pari: !!ts.tier.pari,
            jackpot: !!ts.tier.jackpot, perDrawOdds: ts.p > 0 ? 1 / ts.p : Infinity,
            expected: ts.expected, actual: ts.actual, luck: ts.luck
          };
        }),
        // inputs the UI uses to run Monte Carlo after paint
        mc: { c: c, hasSpecial: specialSel }
      });
      return result;
    }

    // ---- Frequency mode (PRD §7.3) ----
    var appear = 0, appearList = [];
    for (var fi = 0; fi < nDraws; fi++) {
      var fd = draws[fi], all = true;
      norm.whites.forEach(function (n) { if (!fd.white.has(n)) all = false; });
      if (all) {
        appear++;
        appearList.push({
          date: fd.date || null,
          drawWhite: Array.from(fd.white).sort(function (a, b) { return a - b; }),
          drawSpecial: (fd.special == null ? null : fd.special)
        });
      }
    }
    appearList.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
    // exact odds of the whole combination co-occurring in one draw
    var pCombo = pExactWhite(game.whiteMax, game.whitePicks, c, c);
    return Object.assign(base, {
      mode: 'frequency',
      appearances: appear,
      appearancesList: appearList,
      pct: nDraws > 0 ? (appear / nDraws) * 100 : 0,
      comboOdds: pCombo > 0 ? 1 / pCombo : Infinity,
      expectedAppearances: pCombo * nDraws
    });
  }

  // Cross-game ranking (PRD §7.5): payout games by accumulated payout desc,
  // then frequency games by appearance % desc. Top payout is the headline.
  function rankResults(results) {
    var payout = results.filter(function (r) { return r.mode === 'payout'; })
      .sort(function (a, b) { return b.accumulatedPayout - a.accumulatedPayout; });
    var freq = results.filter(function (r) { return r.mode === 'frequency'; })
      .sort(function (a, b) { return b.pct - a.pct; });
    var ordered = payout.concat(freq);
    return { ordered: ordered, headline: payout.length ? payout[0] : null };
  }

  var API = {
    GAMES: GAMES,
    logGamma: logGamma, logChoose: logChoose, choose: choose,
    pExactWhite: pExactWhite,
    bestTierForCounts: bestTierForCounts, bestTierForDraw: bestTierForDraw,
    normalizeEntry: normalizeEntry, whiteFloor: whiteFloor,
    binomialLuckPercentile: binomialLuckPercentile, monteCarloLuck: monteCarloLuck,
    scoreGame: scoreGame, rankResults: rankResults
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.LottoEngine = API;
})(typeof self !== 'undefined' ? self : this);
