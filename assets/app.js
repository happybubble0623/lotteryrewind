/* ============================================================================
 * Lotto Rewind — tool UI wiring (PRD §6, §7.5, §8, §12)
 * Reads the entry, scores every game against REAL draws, renders result cards,
 * ranks them, and runs the Monte Carlo luck pass after paint so the UI stays
 * instant. No number is shown for a game without real data.
 * ========================================================================== */
(function () {
  'use strict';
  var E = window.LottoEngine, D = window.LottoData;
  var GAMES = E.GAMES;

  // ---- formatting helpers ----
  function money(n) {
    var sign = n < 0 ? '-' : '';
    return sign + '$' + Math.abs(Math.round(n)).toLocaleString('en-US');
  }
  function signedMoney(n) { return (n > 0 ? '+' : n < 0 ? '-' : '') + '$' + Math.abs(Math.round(n)).toLocaleString('en-US'); }
  function odds(x) {
    if (!isFinite(x)) return '—';
    if (x >= 1000) return '1 in ' + Math.round(x).toLocaleString('en-US');
    if (x >= 100) return '1 in ' + Math.round(x).toLocaleString('en-US');
    return '1 in ' + x.toFixed(x < 10 ? 2 : 1);
  }
  function pct(x) { return (x).toFixed(x < 1 ? 2 : 1) + '%'; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }

  function fmtString(g) {
    var w = g.whitePicks + ' of 1–' + g.whiteMax;
    return g.specialMax ? (w + '  +  ' + g.specialName + ' 1–' + g.specialMax) : w;
  }
  function tierLabel(g, t) {
    if (t.s == null) return 'Match ' + t.w;
    return 'Match ' + t.w + (t.s === 1 ? ' + ' + g.specialName : '');
  }
  function gameById(id) { for (var i = 0; i < GAMES.length; i++) if (GAMES[i].id === id) return GAMES[i]; }

  // ---- per-draw record helpers (the collapsed "winning draws" list) ----
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function specialAbbr(g) { return g.id === 'mega_millions' ? 'MB' : 'PB'; }
  function tierShort(g, rec) { return rec.w + (rec.s === 1 ? '+' + specialAbbr(g) : ''); }
  function drawNums(g, rec) {
    var hits = rec.matchedWhite || [];
    var s = rec.drawWhite.map(function (n) {
      return '<span class="' + (hits.indexOf(n) !== -1 ? 'hit' : '') + '">' + pad(n) + '</span>';
    }).join(' ');
    if (g.specialMax && rec.drawSpecial != null) {
      s += ' <span class="sep">+</span> <span class="' + (rec.specialMatch ? 'hit' : '') + '">' + pad(rec.drawSpecial) + '</span>';
    }
    return s;
  }
  function recordsBlock(g, list, label, withPrize) {
    if (!list || !list.length) return '';
    var h = '<details class="records"><summary>' + label + ' (' + list.length + ')</summary>';
    h += '<div class="rec-scroll"><table class="rec-table"><thead><tr><th>Date</th><th>Winning draw</th>';
    if (withPrize) h += '<th>Hit</th><th>Prize</th>';
    h += '</tr></thead><tbody>';
    list.forEach(function (rec) {
      h += '<tr><td class="rdate">' + (rec.date || '—') + '</td><td class="rnums">' + drawNums(g, rec) + '</td>';
      if (withPrize) h += '<td>' + esc(tierShort(g, rec)) + '</td><td class="rprize">' + (rec.jackpot ? 'jackpot*' : money(rec.prize) + (rec.pari ? '*' : '')) + '</td>';
      h += '</tr>';
    });
    h += '</tbody></table></div></details>';
    return h;
  }

  // ---- read & validate entry (PRD §6) ----
  function readEntry() {
    var whites = [];
    for (var i = 0; i < 5; i++) {
      var v = document.getElementById('w' + i).value.trim();
      if (v !== '') whites.push(parseInt(v, 10));
    }
    var sv = document.getElementById('special').value.trim();
    var special = sv === '' ? null : parseInt(sv, 10);
    return { whites: whites, special: special };
  }
  function validate(raw) {
    var ws = raw.whites.filter(function (n) { return !isNaN(n); });
    if (raw.whites.some(function (n) { return isNaN(n) || n < 1; })) return 'White balls must be whole numbers of 1 or more.';
    if (raw.special != null && (isNaN(raw.special) || raw.special < 1)) return 'The special ball must be a whole number of 1 or more.';
    if (ws.length === 0) return 'Enter at least one white ball to run.';
    var seen = {};
    for (var i = 0; i < ws.length; i++) { if (seen[ws[i]]) return 'White balls must be different from each other.'; seen[ws[i]] = true; }
    return null;
  }

  // ---- odds projection for games without real data (data-independent math) ----
  function anyPrizeP(game, c, hasSpecial) {
    var N = game.whiteMax, K = game.whitePicks, S = game.specialMax;
    var sel = hasSpecial && !!S;
    var pSM = function (sm) { if (!S || !sel) return sm === 0 ? 1 : 0; return sm === 1 ? 1 / S : 1 - 1 / S; };
    var p = 0;
    for (var m = 0; m <= c; m++) {
      var pw = E.pExactWhite(N, K, c, m); if (!pw) continue;
      for (var sm = 0; sm <= 1; sm++) {
        var psm = pSM(sm); if (!psm) continue;
        if (E.bestTierForCounts(game, m, sm)) p += pw * psm;
      }
    }
    return p;
  }
  function project(game, raw) {
    var norm = E.normalizeEntry(raw, game);
    var hasSpecial = norm.special != null, c = norm.whites.size;
    var floor = E.whiteFloor(game, hasSpecial);
    var nDraws = game.drawsPerYear * D.YEARS;
    var base = { gameId: game.id, name: game.name, region: game.region,
      normalized: { whites: Array.from(norm.whites).sort(function (a, b) { return a - b; }), special: norm.special },
      projectedDraws: nDraws, ticketPrice: game.ticketPrice };
    if (c >= floor) {
      var p = anyPrizeP(game, c, hasSpecial);
      return Object.assign(base, { mode: 'payout', anyOdds: p > 0 ? 1 / p : Infinity,
        expectedWins: p * nDraws, projectedCost: game.ticketPrice * nDraws });
    }
    var pc = E.pExactWhite(game.whiteMax, game.whitePicks, c, c);
    return Object.assign(base, { mode: 'frequency', comboOdds: pc > 0 ? 1 / pc : Infinity, expectedAppearances: pc * nDraws });
  }

  // ---- render one normalized-entry chip ----
  function usingChip(g, norm) {
    var parts = norm.whites.join(' · ');
    if (norm.special != null) parts += '  + ' + g.specialName + ' ' + norm.special;
    return '<div class="fmt">Scored as: ' + (parts || '—') + '</div>';
  }

  // ---- render a real-data result card (PRD §12) ----
  function cardHTML(r, g, dataInfo, isHeadline) {
    var h = '';
    h += '<div class="card' + (isHeadline ? ' headline' : '') + '">';
    h += '<div class="card-top"><div>';
    h += '<h3>' + esc(g.name) + '</h3>';
    h += '<div class="fmt">' + esc(fmtString(g)) + ' · ' + esc(g.region) + '</div>';
    h += usingChip(g, r.normalized);
    h += '</div><div class="badges">';
    if (isHeadline) h += '<span class="badge headline-tag">Top payout</span>';
    h += '<span class="badge live">Live · ' + esc(dataInfo.source) + '</span>';
    h += '<span class="badge mode">' + (r.mode === 'payout' ? 'Payout' : 'Frequency') + '</span>';
    h += '</div></div>';

    if (r.mode === 'payout') {
      h += '<div class="headline-figure"><div class="big">' + money(r.accumulatedPayout) + '</div>';
      h += '<div class="lbl">won over ' + r.nDraws.toLocaleString() + ' real draws (' + r.winningDraws + ' winning)</div></div>';
      if (r.biggest) h += '<div class="biggest">Biggest single win: <b>' + money(r.biggest.prize) + '</b> (' + esc(tierLabel(g, r.biggest.tier)) + (r.biggest.tier.pari ? ', illustrative' : '') + ')</div>';
      else h += '<div class="biggest">No winning draws in this window.</div>';

      h += '<div class="money-row">';
      h += '<div class="money-cell"><div class="k">Won</div><div class="v">' + money(r.accumulatedPayout) + '</div></div>';
      h += '<div class="money-cell"><div class="k">Cost</div><div class="v">' + money(r.totalCost) + '</div></div>';
      h += '<div class="money-cell"><div class="k">Net</div><div class="v ' + (r.net >= 0 ? 'pos' : 'neg') + '">' + signedMoney(r.net) + '</div></div>';
      h += '</div>';
      h += '<div class="assumption">Models playing this line every draw for 5 years · base play only (no Power Play / multipliers).</div>';

      h += '<div class="odds-line">Odds of winning anything: <b>' + odds(r.anyOdds) + '</b> per draw · expected ~<b>' + r.expectedWinningDraws.toFixed(1) + '</b> winning draws</div>';

      // luck meter (filled after Monte Carlo)
      h += '<div class="luck computing" id="luck-' + r.gameId + '"><div class="lbl"><span>Total-haul luck</span><span class="pctl">…</span></div>';
      h += '<div class="track"><div class="fill"></div></div><div class="verdict">Simulating 4,000 five-year runs…</div></div>';

      // tier breakdown
      h += '<details class="tiers"><summary>Tier breakdown (odds · expected · actual · luck)</summary>';
      h += '<table class="tier-table"><thead><tr><th>Match</th><th>Prize</th><th>Odds/draw</th><th>Exp.</th><th>Actual</th><th>Luck</th></tr></thead><tbody>';
      r.tiers.forEach(function (t) {
        if (t.w > r.normalized.whites.length && !(t.s === 1 && r.normalized.special != null && t.w <= r.normalized.whites.length)) {
          // skip tiers that need more whites than entered (unreachable for this entry)
        }
        var reachable = t.w <= r.normalized.whites.length && (t.s !== 1 || r.normalized.special != null);
        if (!reachable) return;
        h += '<tr class="' + (t.actual > 0 ? 'hit' : '') + '">';
        h += '<td>' + esc(tierLabel(g, t)) + '</td>';
        h += '<td class="' + (t.pari ? 'pari' : '') + '">' + (t.jackpot ? 'jackpot*' : money(t.prize) + (t.pari ? '*' : '')) + '</td>';
        h += '<td>' + odds(t.perDrawOdds) + '</td>';
        h += '<td>' + t.expected.toFixed(t.expected < 1 ? 2 : 1) + '</td>';
        h += '<td>' + t.actual + '</td>';
        h += '<td>' + (t.luck == null ? '—' : Math.round(t.luck) + '%') + '</td>';
        h += '</tr>';
      });
      h += '</tbody></table><div class="assumption">* pari-mutuel / illustrative amount — real value varies by draw (PRD §9).</div></details>';
      // every individual winning draw, collapsed by default
      h += recordsBlock(g, r.wins, 'Winning draws', true);
    } else {
      // frequency mode (PRD §7.3)
      h += '<div class="headline-figure"><div class="big">' + r.appearances + ' / ' + r.nDraws.toLocaleString() + '</div>';
      h += '<div class="lbl">draws where your full combination appeared together (' + pct(r.pct) + ')</div></div>';
      h += '<div class="odds-line">Entry below this game’s prize floor (' + r.floor + ' whites), so there’s no payout — here’s how often the numbers actually showed up. Odds of the full set in one draw: <b>' + odds(r.comboOdds) + '</b>.</div>';
      var freqList = (r.appearancesList || []).map(function (a) {
        return { date: a.date, drawWhite: a.drawWhite, drawSpecial: a.drawSpecial, matchedWhite: r.normalized.whites, specialMatch: 0 };
      });
      h += recordsBlock(g, freqList, 'Draws where your combination appeared', false);
    }
    h += '</div>';
    return h;
  }

  // ---- render a pending (no real data) card ----
  function pendingCardHTML(p, g) {
    var h = '<div class="card">';
    h += '<div class="card-top"><div><h3>' + esc(g.name) + '</h3>';
    h += '<div class="fmt">' + esc(fmtString(g)) + ' · ' + esc(g.region) + '</div>';
    h += usingChip(g, p.normalized) + '</div>';
    h += '<div class="badges"><span class="badge pending">Awaiting official data</span></div></div>';
    if (p.mode === 'payout') {
      h += '<div class="odds-line" style="margin-top:14px">Odds of winning anything with this entry: <b>' + odds(p.anyOdds) + '</b> per draw.<br>Over ~' + p.projectedDraws.toLocaleString() + ' draws in 5 years you’d expect ~<b>' + p.expectedWins.toFixed(1) + '</b> wins, at a cost of <b>' + money(p.projectedCost) + '</b>.</div>';
    } else {
      h += '<div class="odds-line" style="margin-top:14px">Entry is below this game’s prize floor, so it would run in frequency mode. Odds of the full set appearing in one draw: <b>' + odds(p.comboOdds) + '</b>.</div>';
    }
    h += '<div class="pending-note">Payout, biggest win and luck need real draw history. ' + esc(g.data.note || '') + ' Drop official results into <code>data/' + esc(g.data.localFile) + '</code> to switch this game on.</div>';
    h += '</div>';
    return h;
  }

  function errorCardHTML(g, msg) {
    return '<div class="card"><div class="card-top"><div><h3>' + esc(g.name) + '</h3><div class="fmt">' + esc(fmtString(g)) + '</div></div>' +
      '<div class="badges"><span class="badge pending">Data unavailable</span></div></div>' +
      '<div class="pending-note">' + esc(msg) + ' No numbers are shown rather than risk showing anything unverified.</div></div>';
  }

  // ---- main run ----
  var resultsEl, runBtn;
  function run() {
    var raw = readEntry();
    var err = validate(raw);
    var errEl = document.getElementById('entry-error');
    errEl.textContent = err || '';
    if (err) return;

    resultsEl.innerHTML = '<div class="section-label">Reading real draw history…</div>';
    runBtn.disabled = true;

    Promise.all(GAMES.map(function (g) { return D.getDraws(g).then(function (d) { return { g: g, d: d }; }); }))
      .then(function (loaded) {
        runBtn.disabled = false;
        var real = [], pending = [], errored = [];
        loaded.forEach(function (x) {
          if ((x.d.status === 'live' || x.d.status === 'local') && x.d.count > 0) {
            var r = E.scoreGame(x.g, raw, x.d.draws);
            real.push({ r: r, g: x.g, d: x.d });
          } else if (x.d.status === 'error') {
            errored.push({ g: x.g, msg: x.d.error });
          } else {
            pending.push({ p: project(x.g, raw), g: x.g });
          }
        });

        var ranked = E.rankResults(real.map(function (o) { return o.r; }));
        var byId = {}; real.forEach(function (o) { byId[o.r.gameId] = o; });

        var html = '';
        // summary bar
        if (ranked.headline) {
          var hg = byId[ranked.headline.gameId];
          html += '<div class="summary-bar"><strong>On real data, ' + esc(ranked.headline.name) + ' would have paid the most:</strong> ';
          html += '<span class="headline-num">' + money(ranked.headline.accumulatedPayout) + '</span> won, net <span class="headline-num">' + signedMoney(ranked.headline.net) + '</span> ';
          html += '<small>over ' + ranked.headline.nDraws.toLocaleString() + ' draws since ' + esc(hg.d.oldest || '') + '</small></div>';
        } else if (real.length) {
          html += '<div class="summary-bar"><strong>No payouts at this entry size on the real-data games.</strong> <small>Below the prize floor — see how often the numbers appeared.</small></div>';
        }

        // real-data section
        if (real.length) {
          html += '<div class="section-label">Real historical data — Powerball &amp; Mega Millions</div><div class="cards">';
          ranked.ordered.forEach(function (r) {
            var o = byId[r.gameId];
            html += cardHTML(r, o.g, o.d, ranked.headline && r.gameId === ranked.headline.gameId);
          });
          html += '</div>';
        }

        // pending section
        if (pending.length || errored.length) {
          html += '<div class="section-label">Not yet on real data — official history required before these are scored</div><div class="cards">';
          pending.forEach(function (x) { html += pendingCardHTML(x.p, x.g); });
          errored.forEach(function (x) { html += errorCardHTML(x.g, x.msg); });
          html += '</div>';
        }

        // disclaimer (PRD §9)
        html += '<div class="disclaimer"><strong>This is hindsight entertainment, not a prediction.</strong> Lottery draws are independent; nothing here implies any future edge. A match shown here is not a prize claim — only a real ticket bought for that specific drawing can win. Jackpot and some 5-match prizes are pari-mutuel and shown as illustrative estimates. Your numbers never leave your browser.</div>';

        resultsEl.innerHTML = html;

        // Monte Carlo AFTER paint, staggered (PRD §8.3)
        var delay = 60;
        ranked.ordered.forEach(function (r) {
          if (r.mode !== 'payout') return;
          (function (res) {
            setTimeout(function () { paintLuck(res); }, delay);
          })(r);
          delay += 120;
        });
      })
      .catch(function (e) {
        runBtn.disabled = false;
        resultsEl.innerHTML = '<div class="disclaimer">Could not load draw data: ' + esc(e.message) + '. Please check your connection and try again.</div>';
      });
  }

  function paintLuck(res) {
    var g = gameById(res.gameId);
    var pctl = E.monteCarloLuck(g, res.mc.c, res.mc.hasSpecial, res.nDraws, res.accumulatedPayout, 4000);
    var box = document.getElementById('luck-' + res.gameId);
    if (!box) return;
    box.classList.remove('computing');
    box.querySelector('.pctl').textContent = Math.round(pctl) + 'th pctile';
    box.querySelector('.fill').style.width = Math.max(2, pctl) + '%';
    var verdict;
    if (pctl >= 45 && pctl <= 55) verdict = 'Right around average — about what a typical 5-year run of these numbers looks like.';
    else if (pctl > 55) verdict = 'Luckier than ' + Math.round(pctl) + '% of 4,000 simulated 5-year runs.';
    else verdict = 'Unluckier than ' + Math.round(100 - pctl) + '% of simulated runs — these numbers ran cold.';
    box.querySelector('.verdict').textContent = verdict;
  }

  // ---- nav toggle (mobile) ----
  function initNav() {
    var t = document.querySelector('.nav-toggle');
    if (t) t.addEventListener('click', function () { document.querySelector('.nav').classList.toggle('open'); });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initNav();
    resultsEl = document.getElementById('results');
    runBtn = document.getElementById('run-btn');
    if (!resultsEl) return; // not on the tool page

    document.getElementById('entry-form').addEventListener('submit', function (e) { e.preventDefault(); run(); });
    var clear = document.getElementById('clear-btn');
    if (clear) clear.addEventListener('click', function () {
      for (var i = 0; i < 5; i++) document.getElementById('w' + i).value = '';
      document.getElementById('special').value = '';
      document.getElementById('entry-error').textContent = '';
      resultsEl.innerHTML = '';
      document.getElementById('w0').focus();
    });

    run(); // run the prefilled example on load (PRD §12)
  });
})();
