/* ============================================================================
 * Lotto Rewind — real draw-data loader (the single ingestion seam, PRD §10.5)
 * ----------------------------------------------------------------------------
 * HARD REQUIREMENT (PRD ⚠️ / §10): every number a user sees must come from
 * real, authoritative draws. So this loader ONLY ever returns:
 *   • REAL live data fetched from official open-data portals, or
 *   • REAL data the owner dropped into /data/<game>.json, or
 *   • a "pending" status (no draws) — and the UI then shows NO payout numbers.
 * It never invents draws. There is no fake-data path.
 *
 * Live sources (official, free, CORS-enabled, current):
 *   • Powerball     — data.ny.gov dataset d6yy-54nr
 *   • Mega Millions — data.ny.gov dataset 5xaw-6ayf
 * The other four games have no authoritative client-fetchable source, so they
 * load from an optional local /data/<game>.json (official history the owner
 * supplies) or report "pending". See /data/README.md.
 *
 * Per-draw shape handed to the engine (PRD §0.3 / §10.4):
 *     { white: Set<number>, special: number | null, date: 'YYYY-MM-DD' }
 * ========================================================================== */
(function (root) {
  'use strict';

  var YEARS = 5;
  var PORTAL = 'https://data.ny.gov/resource/';
  var cache = {}; // gameId -> Promise<result>

  function cutoffISO() {
    var d = new Date();
    d.setFullYear(d.getFullYear() - YEARS);
    return d.toISOString().slice(0, 10) + 'T00:00:00';
  }

  function socrataURL(dataset) {
    var where = "draw_date >= '" + cutoffISO() + "'";
    return PORTAL + dataset + '.json'
      + '?$where=' + encodeURIComponent(where)
      + '&$order=' + encodeURIComponent('draw_date DESC')
      + '&$limit=5000';
  }

  // ---- Parsers: official portal row -> per-draw shape --------------------
  function parsePowerball(row) {
    if (!row.winning_numbers) return null;
    var n = row.winning_numbers.trim().split(/\s+/).map(Number);
    if (n.length < 6 || n.some(isNaN)) return null;
    return { white: new Set(n.slice(0, 5)), special: n[5], date: (row.draw_date || '').slice(0, 10) };
  }
  function parseMega(row) {
    if (!row.winning_numbers || row.mega_ball == null) return null;
    var n = row.winning_numbers.trim().split(/\s+/).map(Number);
    if (n.length < 5 || n.some(isNaN)) return null;
    return { white: new Set(n.slice(0, 5)), special: Number(row.mega_ball), date: (row.draw_date || '').slice(0, 10) };
  }
  var PARSERS = { powerball: parsePowerball, mega_millions: parseMega };

  // ---- Validation (PRD §10.2): range, dupes, coverage --------------------
  function validate(game, draws) {
    var warnings = [], seen = {}, clean = [];
    for (var i = 0; i < draws.length; i++) {
      var d = draws[i];
      if (!d) continue;
      if (seen[d.date]) { continue; } // drop duplicate draw dates
      var whites = Array.from(d.white);
      var okCount = whites.length === game.whitePicks ||
        (game.specialMax && whites.length === 5); // fetched special-games carry 5 whites
      var inRange = whites.every(function (x) { return x >= 1 && x <= game.whiteMax; });
      var specialOk = game.specialMax
        ? (d.special >= 1 && d.special <= game.specialMax)
        : true;
      if (!okCount || !inRange || !specialOk) {
        warnings.push('Out-of-range/parse issue on ' + d.date); // signals a bad source (PRD §10.2)
        continue;
      }
      seen[d.date] = true;
      clean.push(d);
    }
    clean.sort(function (a, b) { return a.date < b.date ? 1 : -1; }); // newest first
    var latest = clean.length ? clean[0].date : null;
    var oldest = clean.length ? clean[clean.length - 1].date : null;
    // coverage sanity: should reach close to today and span ~5 years
    var daysStale = latest ? (Date.now() - new Date(latest).getTime()) / 86400000 : Infinity;
    if (daysStale > 21) warnings.push('Latest draw is ' + Math.round(daysStale) + ' days old — data may be stale.');
    return { draws: clean, latest: latest, oldest: oldest, warnings: warnings };
  }

  // ---- Local official drop-in (/data/<game>.json) ------------------------
  // Accepts [{date, white:[...], special:n|null}, ...].
  function loadLocal(game) {
    return fetch('data/' + game.data.localFile, { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('no local file'); return r.json(); })
      .then(function (rows) {
        if (!Array.isArray(rows) || !rows.length) throw new Error('empty local file');
        var draws = rows.map(function (row) {
          return {
            white: new Set((row.white || []).map(Number)),
            special: row.special == null ? null : Number(row.special),
            date: String(row.date || '').slice(0, 10)
          };
        });
        var v = validate(game, draws);
        return { status: 'local', source: 'Official history (local file)', game: game.id,
                 draws: v.draws, count: v.draws.length, latest: v.latest, oldest: v.oldest, warnings: v.warnings };
      });
  }

  // ---- Live official portal fetch ----------------------------------------
  function loadLive(game) {
    var parse = PARSERS[game.id];
    return fetch(socrataURL(game.data.dataset), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('portal HTTP ' + r.status); return r.json(); })
      .then(function (rows) {
        var draws = rows.map(parse).filter(Boolean);
        if (!draws.length) throw new Error('no rows parsed');
        var v = validate(game, draws);
        return { status: 'live', source: game.data.portal + ' (official)', dataset: game.data.dataset,
                 game: game.id, draws: v.draws, count: v.draws.length,
                 latest: v.latest, oldest: v.oldest, warnings: v.warnings };
      });
  }

  // ---- Public: getDraws(game) -> Promise<result> -------------------------
  // result.status: 'live' | 'local' | 'pending' | 'error'
  function getDraws(game) {
    if (cache[game.id]) return cache[game.id];
    var p;
    if (game.data.mode === 'live') {
      // live first; fall back to a local official snapshot if the portal is unreachable
      p = loadLive(game).catch(function (liveErr) {
        return loadLocal(game).catch(function () {
          return { status: 'error', game: game.id, draws: [], count: 0,
                   error: 'Official data unavailable: ' + liveErr.message };
        });
      });
    } else {
      // pending games: local official file only, else pending (never fabricated)
      p = loadLocal(game).catch(function () {
        return { status: 'pending', game: game.id, draws: [], count: 0,
                 note: game.data.note || 'Official history not yet connected.' };
      });
    }
    cache[game.id] = p;
    return p;
  }

  var API = { getDraws: getDraws, YEARS: YEARS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.LottoData = API;
})(typeof self !== 'undefined' ? self : this);
