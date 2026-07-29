/* ==================================================================== *
 * K2.Engine - 50_engine.js - simulation core, action API, seeded PRNG
 * ====================================================================
 *
 * PROVENANCE
 * ----------
 * WHAT IS SOURCED (and where the number lives, so it can be checked):
 *
 *  route.json
 *   - the 13 segments, alt_from/alt_to, slope_deg, length_m, terrain,
 *     fixed_rope, protection, serac_exposure, per-hour hazard rates, camp,
 *     platforms. Every geometric and hazard constant in this file is read from
 *     DATA.route at runtime, never transcribed.
 *   - Camp platforms: C1 8, C2 6, C3 (see route.json), C4 10. Platform count is
 *     the binding resource at Camp 2, per route.json's own description.
 *
 *  route_research (DATA.research.route)
 *   - 4_typical_timings.per_section_ascent_h / per_section_descent_h and
 *     10_sim_relevant_physics_numbers.vertical_ascent_rates_m_per_h: every
 *     section rate used to calibrate terrain-limited speed. The dossier flags
 *     that whole block as DERIVED (sourced times divided by sourced gains), and
 *     this file inherits that flag: see TERRAIN_DOC below.
 *   - 4_typical_timings.expedition_duration_days: 42-52 day expeditions,
 *     climbing days 12-43.
 *   - 4_typical_timings.acclimatisation_rotations.typical_range.count = [1,2].
 *   - 4_typical_timings.summit_day: departures 22:00-02:00, target arrival
 *     05:00-10:00, documented turnaround 15:00-17:00, round trip 12-24 h.
 *   - 5_fixed_rope_reality: 2024 segment allocation with dates (C2->Black
 *     Pyramid 8 July, ->C3 9 July, C3->C4 17 July), the 2025 stall at ~7400 m,
 *     3000 m of rope at Base Camp, and the 2008 rope-ran-out-before-the-
 *     traverse failure. Used to calibrate the fixing team.
 *   - 6_supplemental_oxygen: Poisk 3 L / 260 bar, duration = litres/(60*flow),
 *     5 bottles per member modal allocation, 2-3 L/min documented in use on K2,
 *     mandatory from C4 at the latest, C3-C4 the practical start band.
 *   - 7_weather_window_practice: usable window 2-4 days; the sourced wind
 *     calibration points (60 kph hazardous, BC 50 kph / C2 80 kph = climbing
 *     not happening, 160 kph lethal); the explicit instruction NOT to invent a
 *     numeric no-go threshold.
 *   - 8_fatality_and_success_statistics: 9-12 % deaths per summit as the
 *     defensible modern band; 13.4 % descent death rate 1978-1997; 13 of the
 *     last 14 fatalities at or near the Bottleneck; 28 % season success rate.
 *   - 3_objective_hazards.calibration_disasters: 1986 (5 days pinned at C4, no
 *     gas to melt water, 5 dead), 1995 (fast-onset windstorm on descent), 2008
 *     (clear and calm, ~20-30 climbers, queueing, 20:00 summits, serac at
 *     ~20:30 cut every line, 11 dead).
 *
 *  physiology_research (DATA.research.physiology), via K2.Atmos
 *   - West 1996 barometric pressure, PiO2, PaCO2, OEII VO2max, the Matthews
 *     ascent-rate equation, NWS wind chill, facial frostbite time, Lake Louise
 *     2018, HACE/HAPE incidence and untreated mortality, ISO 11079 heat
 *     balance, OEII wasting, 4-5 L/day water, TEE 3250-4636 kcal/day, intake
 *     50-70 % of need, WMS drug doses, Firth's turnaround-time mortality.
 *     This module never re-derives any of them: it calls K2.Atmos.
 *   - 5_acclimatisation: <=500 m/day sleeping gain above 3000 m, rest day every
 *     3-4 days, and the K2-specific rotation schedule (BC->C1 overnight;
 *     BC->C2 with a touch of C3; 4-5 rest days between rotations).
 *
 *  gear_research (DATA.research.gear), via K2.Gear where loaded
 *   - snow cave: 0 C inside at -40 C outside (40 K delta), 3-4 h to dig for
 *     2-3 people, 1.2-1.5 m depth needed, 0.30 m minimum roof, ceiling scraped
 *     nightly. Used verbatim.
 *   - fuel chemistry: isobutane stops vaporising below -12 C, propane below
 *     -42 C. Used as a hard gate on melting water with a canister stove.
 *   - snow melt energy ~700 kJ/L from -20 C snow at C4, of which 334 kJ is
 *     latent heat; boiling point 75.2 C at C4, 72.6 C at the summit.
 *   - measured 7.1 g of gas per 0.5 L boil (MSR Reactor, OutdoorGearLab) and
 *     the white-gas practitioner budget 120 ml/person/day summer, 200 ml winter.
 *   - documented forced bivouacs above 8000 m: 1986 (no gas, no water, 3 days,
 *     2 of 7 survived) and 2008 van Rooijen (2 L carried, 2 nights, third-degree
 *     frostbite to all toes and both feet, survived). These two cases are the
 *     ONLY anchors for the dehydration model and they are used as such.
 *
 *  weather_research, via K2.Weather
 *   - the whole weather model, the 6.5 C/km free-air lapse rate, the 22 m/s
 *     turnaround wind and 13.4 m/s go/no-go, forecast decay past 72 h.
 *
 * WHAT IS AN ASSUMPTION (every one is also labelled inline as ASSUMPTION):
 *   E1  The reference-climber calibration used to turn the dossier's DERIVED
 *       trip-average section rates into terrain speed ceilings. The rates are
 *       sourced; the reference climber (fully acclimatised, 8 h sleep debt,
 *       12 kg load on 75 kg, 2 L/min of oxygen at and above 7300 m, weather
 *       factor 1.0) is mine. Every documented section time is reproduced by
 *       construction for that climber and asserted in selfTest.
 *   E2  Descent ceilings on segments for which no descent time is published:
 *       the sourced rappel rate (Black Pyramid, 200 m/h vertical) is reused for
 *       rock and mixed ground and the sourced C4->C3 rate (150 m/h vertical) for
 *       snow and ice. The transfer is the assumption, not the numbers.
 *   E3  The weather speed penalty curve. Its three anchors are sourced (no
 *       degradation below 60 kph / 16.7 m/s; "climbing was not happening" at
 *       80 kph / 22.2 m/s; 160 kph / 44.4 m/s lethal) but the value at the
 *       middle anchor and the shape between them are mine.
 *   E4  The visibility and trail-breaking speed penalties. The dossier states
 *       that deep snow and hip-deep trail-breaking shut down pushes; it gives no
 *       curve.
 *   E5  Dehydration thresholds: performance decrement from 3 L of cumulative
 *       deficit, incapacitation at 8 L, death at 11 L. Calibrated so that the
 *       two documented cases land where they landed - van Rooijen (~5.7 L
 *       modelled deficit) crippled but alive, the 1986 Camp IV group (~9.4 L)
 *       past incapacitation with 5 of 7 dead. No source gives a threshold.
 *   E6  Hypothermia thresholds: incapacitation at 32 C core, death at 28 C.
 *       Textbook staging; NOT in any dossier. Flagged as such.
 *   E7  Starting energy reserve 2000 kcal and the rule that a zero reserve
 *       disables shivering (K2.Atmos already gates on it) and halves speed.
 *   E8  Fixing-team progress: workable-hour gating plus an altitude-scaled rate,
 *       calibrated against the sourced 2024 dates and the sourced 2025 stall.
 *       The rate itself is a fit, not a published figure.
 *   E9  Other teams: 20-30 climbers converging on one window is sourced (2008);
 *       their route positions, the queue throughput and the queue-derived delay
 *       are modelled. The only sourced throughput number is "2 h for a queue to
 *       clear" at House's Chimney.
 *   E10 Action durations not otherwise sourced: pitch a tent 1.0 h, strike 0.5 h,
 *       cache or retrieve a load 0.5 h, eat 0.5 h, drink 0.1 h, swap a bottle or
 *       change flow 0.05 h, don or doff a mask 0.1 h, take a drug 0.05 h, read a
 *       forecast 0.25 h.
 *   E11 Risk-label band edges (low/med/high/extreme) on the modelled probability
 *       of death for the action's duration.
 *   E12 Teammate assistance above the 6300 m rescue ceiling.
 *   E13 Drug effects. The WMS doses and mechanisms are sourced; the effect sizes
 *       applied here are not published and are deliberately small.
 *   E14 Appetite: the sourced 50-70 % of requirement band is mapped onto
 *       altitude between 5000 m and 8000 m. The band is sourced, the mapping is not.
 *
 * WHAT IS DELIBERATELY NOT MODELLED, AND WHY
 *   - Any temperature or time-of-day cue on serac collapse. The dossier states
 *     no correlation is documented; K2.Hazard's signature refuses the cue and
 *     this module never tries to supply one. Time under the serac is the only
 *     lever, so this engine's only job is to integrate it honestly.
 *   - Route variants (Cesen, the traverse to the shoulder from Cesen), other
 *     faces, and the West Face. route.json is the Abruzzi only.
 *   - Porters below Base Camp, the Askole trek, permits and money. The sim
 *     starts at Base Camp on 20 June with the loadout already there.
 *   - Named individual teammates and any social dynamics. The player climbs
 *     alone against the mountain; other teams exist only as queue and traffic.
 *   - Rope diameter, age and strength. Unpublished; gear_failure stays the
 *     opaque per-hour rate route.json gives it.
 *   - Frostbite as a cause of death. It maims (both documented bivouac
 *     survivors lost tissue) but the record does not show it killing directly.
 *   - Hyperbaric bags, satellite phones as a rescue mechanism above 6300 m, and
 *     long-line heli work. The 6300 m ceiling is a hard constraint here.
 *
 * INTERFACE-OBJECTION: INTERFACES.md types body.hydrationL as a single number
 * without saying whether it is a store or an intake. K2.Atmos.amsBurden reads it
 * as intake against a daily need, while K2.Atmos.deteriorationStep returns a
 * negative delta as though it were a store. Both are honoured here without
 * changing the signature: body.hydrationL is the trailing-24 h fluid INTAKE in
 * litres (what amsBurden wants), and the cumulative shortfall lives beside it as
 * body.waterDeficitL.
 * ==================================================================== */

(function (global) {
  'use strict';

  var K2 = global.K2 = global.K2 || {};
  var DATA = K2.DATA || {};

  /* ------------------------------------------------------------------ *
   * 0. Seeded PRNG - K2.rng                                            *
   *                                                                    *
   * sfc32, seeded through splitmix32 so that adjacent integer seeds     *
   * produce unrelated streams (mulberry32 alone correlates on           *
   * neighbouring seeds, which would make montecarlo(n) over seeds       *
   * 1..n quietly non-independent).                                      *
   *                                                                    *
   * The object identity is stable for the lifetime of the page:         *
   * newGame() reseeds in place, so a module that captured K2.rng at     *
   * load time keeps working.                                           *
   * ------------------------------------------------------------------ */

  function splitmix32(a) {
    return function () {
      a |= 0; a = (a + 0x9e3779b9) | 0;
      var t = a ^ (a >>> 16); t = Math.imul(t, 0x21f0aaad);
      t = t ^ (t >>> 15); t = Math.imul(t, 0x735a2d97);
      return ((t = t ^ (t >>> 15)) >>> 0) / 4294967296;
    };
  }

  function makeRng(seed) {
    var a = 0, b = 0, c = 0, d = 0, spare = null, count = 0, mySeed = 0;

    function reseed(s) {
      mySeed = (s | 0);
      var sm = splitmix32(mySeed);
      a = (sm() * 4294967296) | 0;
      b = (sm() * 4294967296) | 0;
      c = (sm() * 4294967296) | 0;
      d = (sm() * 4294967296) | 0;
      spare = null; count = 0;
      /* discard the first few outputs: sfc32 needs a short warm-up */
      for (var i = 0; i < 12; i++) next();
      count = 0;
      api.seed = mySeed;
      return api;
    }

    function next() {
      a |= 0; b |= 0; c |= 0; d |= 0;
      var t = (((a + b) | 0) + d) | 0;
      d = (d + 1) | 0;
      a = b ^ (b >>> 9);
      b = (c + (c << 3)) | 0;
      c = (c << 21) | (c >>> 11);
      c = (c + t) | 0;
      count++;
      return (t >>> 0) / 4294967296;
    }

    var api = {
      seed: 0,
      reseed: reseed,
      next: next,
      random: next,                       /* alias: K2.Hazard/K2.Weather sniff for it */
      draws: function () { return count; },
      range: function (lo, hi) { return lo + (hi - lo) * next(); },
      int: function (n) { var m = Math.floor(n); return m <= 0 ? 0 : Math.floor(next() * m) % m; },
      bool: function (p) { return next() < (typeof p === 'number' ? p : 0.5); },
      pick: function (arr) {
        if (!arr || !arr.length) return undefined;
        return arr[Math.floor(next() * arr.length) % arr.length];
      },
      normal: function (mu, sd) {
        var m = (typeof mu === 'number') ? mu : 0;
        var s = (typeof sd === 'number') ? sd : 1;
        if (spare !== null) { var v = spare; spare = null; return m + s * v; }
        var u1, u2, r;
        do { u1 = 2 * next() - 1; u2 = 2 * next() - 1; r = u1 * u1 + u2 * u2; }
        while (r === 0 || r >= 1);
        var f = Math.sqrt(-2 * Math.log(r) / r);
        spare = u2 * f;
        return m + s * (u1 * f);
      },
      /* Independent sub-stream from a label. Used so that the weather season is
       * a function of the seed alone and cannot be shifted by how many dice the
       * player's actions happen to roll. */
      derive: function (label) {
        var h = 2166136261 ^ (mySeed | 0), i;
        var str = String(label === undefined ? '' : label);
        for (i = 0; i < str.length; i++) {
          h ^= str.charCodeAt(i);
          h = Math.imul(h, 16777619);
        }
        return makeRng(h | 0);
      }
    };

    return reseed(seed);
  }

  /* One shared instance, reseeded by newGame. */
  K2.rng = makeRng(1);

  /* ------------------------------------------------------------------ *
   * 1. Small helpers                                                   *
   * ------------------------------------------------------------------ */

  var Atmos = null, Weather = null, Hazard = null, Gear = null;
  function mods() {
    /* Resolved lazily: INTERFACES.md forbids calling a later module at load
     * time, and 40_gear.js may legitimately load after this file is parsed. */
    Atmos = K2.Atmos; Weather = K2.Weather; Hazard = K2.Hazard; Gear = K2.Gear;
  }

  function num(v, dflt) { return (typeof v === 'number' && isFinite(v)) ? v : dflt; }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function clamp01(v) { return clamp(num(v, 0), 0, 1); }
  function r1(v) { return Math.round(v * 10) / 10; }
  function r2(v) { return Math.round(v * 100) / 100; }
  function r3(v) { return Math.round(v * 1000) / 1000; }
  function deg2rad(d) { return d * Math.PI / 180; }
  function has(o, k) { return o && typeof o[k] === 'function'; }

  function dig(obj, path, dflt) {
    var parts = String(path).split('.'), cur = obj, i;
    for (i = 0; i < parts.length; i++) {
      if (cur === null || cur === undefined) return dflt;
      cur = cur[parts[i]];
    }
    return (cur === undefined || cur === null) ? dflt : cur;
  }

  /* Provenance ledger: every dossier lookup this module makes is recorded so
   * selfTest can prove nothing silently fell back to a hardcoded default. */
  var PROV = [];
  function dv(dossier, path, fallback) {
    var root = dig(DATA, 'research.' + dossier, null);
    var v = dig(root, path, undefined);
    var resolved = (v !== undefined && v !== null);
    PROV.push({ dossier: dossier, path: path, resolved: resolved });
    return resolved ? v : fallback;
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function hhmm(hourFloat) {
    var h = Math.floor(((hourFloat % 24) + 24) % 24);
    var m = Math.floor((((hourFloat % 1) + 1) % 1) * 60);
    return pad2(h) + ':' + pad2(m);
  }

  /* ------------------------------------------------------------------ *
   * 2. Calendar                                                        *
   * ------------------------------------------------------------------ */

  var SEASON_DAYS = 73;                       /* 20 June to 31 August inclusive */
  var SEASON_HOURS = SEASON_DAYS * 24;        /* 1752 */

  function clockFromT(t) {
    if (Weather && has(Weather, 'clockFromT')) return Weather.clockFromT(t);
    /* Fallback only; K2.Weather loads before this module in the real build. */
    var tt = Math.max(0, num(t, 0));
    var day = Math.floor(tt / 24) + 1;
    var mdays = [30, 31, 31], month = 6, dom = 20 + (day - 1), mi = 0;
    while (dom > mdays[mi]) { dom -= mdays[mi]; mi++; month++; }
    return {
      day: day, hour: tt - (day - 1) * 24,
      dateStr: '2026-' + pad2(month) + '-' + pad2(dom)
    };
  }

  /* ------------------------------------------------------------------ *
   * 3. Route model - read straight out of DATA.route                   *
   * ------------------------------------------------------------------ */

  var SEGS = dig(DATA, 'route.segments', []) || [];
  var SUMMIT_M = num(dig(DATA, 'route._meta.summit_m', null),
                     SEGS.length ? num(SEGS[SEGS.length - 1].alt_to, 8611) : 8611);
  var BC_ALT_M = SEGS.length ? num(SEGS[0].alt_from, 5150) : 5150;

  var SEG_BY_ID = {};
  var SEG_INDEX = {};
  (function () {
    for (var i = 0; i < SEGS.length; i++) {
      SEG_BY_ID[SEGS[i].id] = SEGS[i];
      SEG_INDEX[SEGS[i].id] = i;
    }
  })();

  function segAt(i) { return SEGS[clamp(i | 0, 0, SEGS.length - 1)]; }
  function segVertical(s) { return num(s.alt_to, 0) - num(s.alt_from, 0); }
  function segMidAltM(s) { return (num(s.alt_from, 0) + num(s.alt_to, 0)) / 2; }
  /* Path metres per vertical metre. route.json's House's Chimney is internally
   * inconsistent (50 m of altitude band across a documented 30 m chimney), so
   * this ratio - not sin(slope) - is what keeps geometry and speed consistent. */
  function segGeomFactor(s) {
    var v = Math.abs(segVertical(s));
    return v > 1 ? num(s.length_m, v) / v : 1;
  }

  /* Camps, from route.json's own camp / camp_alt / platforms fields. */
  var CAMPS = { BC: { id: 'BC', altM: BC_ALT_M, segId: SEGS.length ? SEGS[0].id : null, platforms: null } };
  var CAMP_ORDER = ['BC'];
  (function () {
    for (var i = 0; i < SEGS.length; i++) {
      if (!SEGS[i].camp) continue;
      CAMPS[SEGS[i].camp] = {
        id: SEGS[i].camp,
        altM: num(SEGS[i].camp_alt, num(SEGS[i].alt_from, 0)),
        segId: SEGS[i].id,
        segIndex: i,
        platforms: num(SEGS[i].platforms, null)
      };
      CAMP_ORDER.push(SEGS[i].camp);
    }
  })();

  /* Altitude tolerance for "you are at this camp". Camp 4 sits anywhere between
   * 7600 and 7950 m on the Shoulder per route.json, so the tolerance is generous
   * there; the C1-C3 camp segments are 94-174 m long and need much less. */
  var CAMP_TOL_M = 60;   /* ASSUMPTION (E10): camp arrival tolerance in metres. */

  function altFromPos(pos) {
    var s = SEG_BY_ID[pos.segmentId];
    if (!s) return BC_ALT_M;
    return num(s.alt_from, 0) + clamp01(pos.progressFrac) * segVertical(s);
  }

  function campHere(pos) {
    var alt = altFromPos(pos), k, c;
    for (k in CAMPS) {
      if (!Object.prototype.hasOwnProperty.call(CAMPS, k)) continue;
      c = CAMPS[k];
      if (Math.abs(alt - c.altM) <= CAMP_TOL_M) {
        if (k === 'BC' && pos.segmentId !== c.segId) continue;
        return k;
      }
    }
    return null;
  }

  function nextCampAbove(altM) {
    var best = null, k, c;
    for (k in CAMPS) {
      if (!Object.prototype.hasOwnProperty.call(CAMPS, k)) continue;
      c = CAMPS[k];
      if (c.altM > altM + CAMP_TOL_M && (!best || c.altM < best.altM)) best = c;
    }
    return best;
  }

  /* ------------------------------------------------------------------ *
   * 4. Terrain-limited speed - calibrated against the dossier's own    *
   *    DERIVED section rates (ASSUMPTION E1 for the reference climber) *
   * ------------------------------------------------------------------ */

  var RR_RATES = dv('route', '10_sim_relevant_physics_numbers.vertical_ascent_rates_m_per_h', {});
  var RR_ASC = dv('route', '4_typical_timings.per_section_ascent_h', {});
  var RR_DESC = dv('route', '4_typical_timings.per_section_descent_h', {});
  var RR_DESC_RATES = dig(RR_RATES, 'descent_rates', {});
  /* SOURCED: 6-11 days Askole/Skardu to Base Camp, with the dossier's own note
   * that "6-9 days one-way is the expedition norm". The bottom of the range is
   * used, which is the least generous reading. */
  var TREK_DAYS = num(dig(dv('route', '9_base_camp_logistics.approach.trek_days_askole_to_bc',
    { range: [6, 11] }), 'range.0', null), 6);

  function rrRate(key, fallback) {
    var v = dig(RR_RATES, key + '.rate_m_per_h', null);
    return num(v, fallback);
  }

  /* Ascent reference rates, VERTICAL m/h, all from the dossier block that is
   * explicitly flagged "ALL VALUES IN THIS BLOCK ARE DERIVED, NOT DIRECTLY
   * SOURCED". Where the dossier offers a fast and a commercial figure the FAST
   * one is used, because the reference climber below is unimpaired by weather.
   *   - bc_abc, spur_base : abc_to_c1            117 m/h
   *   - c1, c2            : c1_to_c2             140 m/h
   *   - buttress          : 450 m / 3.5 h        129 m/h  (c1_to_base_of_houses_chimney 3-4 h)
   *   - houses_chimney    : 30 m of chimney in 4 h -> handled as a PATH rate
   *   - black_pyramid     : c2_to_c3_fast        133 m/h
   *   - c3, c3_c4         : c3_to_c4 note        75 m/h   ("If 4 h, ~75 m/h")
   *   - shoulder, summit_fields : c4_to_summit_fast 112 m/h
   *   - bottleneck        : bottleneck_only top of 33-67 -> 67 m/h
   *   - traverse          : ASSUMPTION - the Bottleneck rate is reused. Same ice,
   *                         same 55 deg, no separate published time exists.
   */
  var BUTTRESS_H = (function () {
    var r = dig(RR_ASC, 'c1_to_base_of_houses_chimney.range', [3, 4]);
    return (num(r[0], 3) + num(r[1], 4)) / 2;
  })();
  var CHIMNEY_UP_H = 4;    /* SOURCED: Arnette, "~4 h to climb it going up" */
  var BOTTLENECK_MH = (function () {
    var r = dig(RR_RATES, 'bottleneck_only.rate_m_per_h_range', [33, 67]);
    return num(r[1], 67);
  })();

  var TERRAIN_DOC = {
    bc_abc:         { vertMh: rrRate('abc_to_c1', 117), src: 'abc_to_c1 (derived 700 m / 6 h)' },
    spur_base:      { vertMh: rrRate('abc_to_c1', 117), src: 'abc_to_c1 (derived 700 m / 6 h)' },
    c1:             { vertMh: rrRate('c1_to_c2', 140), src: 'c1_to_c2 (derived 700 m / 5 h)' },
    buttress:       { vertMh: 450 / BUTTRESS_H, src: 'c1_to_base_of_houses_chimney 3-4 h over 450 m' },
    houses_chimney: { pathMh: 30 / CHIMNEY_UP_H, src: 'Arnette: ~4 h to climb the 30 m chimney' },
    c2:             { vertMh: rrRate('c1_to_c2', 140), src: 'c1_to_c2 (derived 700 m / 5 h)' },
    black_pyramid:  { vertMh: rrRate('c2_to_c3_fast', 133), src: 'c2_to_c3_fast (derived 600 m / 4.5 h)' },
    c3:             { vertMh: 75, src: 'c3_to_c4 note: "If 4 h, ~75 m/h"' },
    c3_c4:          { vertMh: 75, src: 'c3_to_c4 note: "If 4 h, ~75 m/h"' },
    shoulder:       { vertMh: rrRate('c4_to_summit_fast', 112), src: 'c4_to_summit_fast (derived 1011 m / 9 h)' },
    bottleneck:     { vertMh: BOTTLENECK_MH, src: 'bottleneck_only 33-67 m/h, fast end' },
    traverse:       { vertMh: BOTTLENECK_MH, src: 'ASSUMPTION: Bottleneck rate reused, no separate figure' },
    summit_fields:  { vertMh: rrRate('c4_to_summit_fast', 112), src: 'c4_to_summit_fast (derived 1011 m / 9 h)' }
  };

  /* Descent reference rates, VERTICAL m/h.
   *   SOURCED: c4_to_c3 150 m/h; c3_to_c2 (Black Pyramid rappels) 200 m/h;
   *            House's Chimney 30 m rappel in 2 h -> 15 m/h path.
   *   ASSUMPTION E2: those two sourced rates are transferred to the segments
   *            with no published descent time, by terrain class.
   */
  var DESC_C4_C3 = num(dig(RR_DESC_RATES, 'c4_to_c3.rate_m_per_h', null), 150);
  var DESC_RAPPEL = num(dig(RR_DESC_RATES, 'c3_to_c2_black_pyramid.rate_m_per_h', null), 200);
  var CHIMNEY_DOWN_H = num(dig(RR_DESC, 'houses_chimney_rappel.value', null), 2);

  var DESCENT_DOC = {
    bc_abc:         { vertMh: DESC_C4_C3, src: 'E2: C4->C3 snow rate transferred to glacier' },
    spur_base:      { vertMh: DESC_C4_C3, src: 'E2: C4->C3 snow rate transferred to snow/scree' },
    c1:             { vertMh: DESC_RAPPEL, src: 'E2: Black Pyramid rappel rate transferred to rock ledge' },
    buttress:       { vertMh: DESC_RAPPEL, src: 'E2: Black Pyramid rappel rate transferred to mixed rock/ice' },
    houses_chimney: { pathMh: 30 / CHIMNEY_DOWN_H, src: 'Arnette: 30 m rappel in 2 h, includes queueing' },
    c2:             { vertMh: DESC_RAPPEL, src: 'E2: Black Pyramid rappel rate transferred to rock ledge' },
    black_pyramid:  { vertMh: DESC_RAPPEL, src: 'c3_to_c2_black_pyramid, 600 m / 3 h of rappels' },
    c3:             { vertMh: DESC_RAPPEL, src: 'c3_to_c2_black_pyramid' },
    c3_c4:          { vertMh: DESC_C4_C3, src: 'c4_to_c3, 300 m / 2 h' },
    shoulder:       { vertMh: DESC_C4_C3, src: 'c4_to_c3, 300 m / 2 h' },
    bottleneck:     { vertMh: DESC_C4_C3, src: 'E2: C4->C3 snow/ice rate transferred to the couloir' },
    traverse:       { vertMh: DESC_C4_C3, src: 'E2: C4->C3 snow/ice rate transferred to the ledge' },
    summit_fields:  { vertMh: DESC_C4_C3, src: 'E2: C4->C3 snow rate transferred to the snowfields' }
  };

  /* ASSUMPTION E1 - the reference climber. Every documented section rate above
   * is a TRIP AVERAGE for a real climber who was already carrying a load, short
   * of sleep and mildly hypoxic. To use those rates as ceilings that the sim
   * then degrades further would double-count the degradation and make every
   * documented section time unreachable. So the ceiling is recovered by dividing
   * the documented rate by this reference climber's own modelled degradation,
   * computed with the same functions the sim uses. The arithmetic is shown, and
   * selfTest asserts that the reference climber reproduces the published section
   * times to within the published ranges. */
  var REF = {
    acclim: 1,             /* the accounts are all of acclimatised climbers */
    /* Sleep debt. NOT one night's worth: every one of the documented section
     * times was set by a climber several weeks into an expedition, and K2.Atmos's
     * sourced apnoea/hypopnoea data mean such a climber is carrying roughly 20 h
     * of debt by then (a 10 h night at Camp 2 repays about half of what the
     * waking day accrues). Calibrating the reference on a well-rested climber
     * would make the published times unreachable by anyone real.
     * ASSUMPTION: the 20 h figure, though it is read off this model's own
     * accounting rather than picked. */
    sleepDebtH: 20,
    loadKg: 12,            /* ASSUMPTION: no K2 pack weight is published at all */
    bodyKg: 75,            /* ASSUMPTION: the dossier's own worked-example mass */
    o2FromM: 7300,         /* SOURCED: C3-C4 is the practical band to go on gas */
    o2Lmin: 2              /* SOURCED: 2-3 L/min documented in use on K2 */
  };

  var FIO2_AIR = 0.2094;

  function refO2At(altM) { return altM >= REF.o2FromM ? REF.o2Lmin : 0; }

  function fio2For(o2Lmin, maskOn) {
    if (!maskOn || !(o2Lmin > 0)) return FIO2_AIR;
    if (Atmos && has(Atmos, 'suppFio2')) return Atmos.suppFio2(o2Lmin);
    return FIO2_AIR;
  }

  function loadPenalty(altM, loadKg, bodyKg, o2Lmin, acclim) {
    if (Gear && has(Gear, 'speedPenaltyFromLoad')) {
      var g = Gear.speedPenaltyFromLoad(loadKg, bodyKg);
      if (typeof g === 'number' && isFinite(g) && g > 0) return clamp(g, 0.05, 1);
    }
    /* Fall back to the ratio K2.Atmos itself applies, so the two never disagree. */
    if (Atmos && has(Atmos, 'maxAscentRateMh')) {
      var full = Atmos.maxAscentRateMh(altM, { acclim: acclim, loadKg: loadKg, bodyKg: bodyKg, o2Lmin: o2Lmin });
      var bare = Atmos.maxAscentRateMh(altM, { acclim: acclim, loadKg: 0, bodyKg: bodyKg, o2Lmin: o2Lmin });
      if (bare > 0) return clamp(full / bare, 0.05, 1);
    }
    var W = Math.max(30, num(bodyKg, 75));
    return clamp(W / (W + Math.max(0, num(loadKg, 0))), 0.05, 1);
  }

  function refDegradation(altM) {
    mods();
    var o2 = refO2At(altM);
    var fio2 = o2 > 0 ? fio2For(o2, true) : FIO2_AIR;
    var spo2 = (Atmos && has(Atmos, 'spo2Pct'))
      ? Atmos.spo2Pct(altM, { acclim: REF.acclim, fio2: fio2 }) : 70;
    var cog = (Atmos && has(Atmos, 'cognitionFactor'))
      ? Atmos.cognitionFactor(spo2, REF.sleepDebtH, altM) : 1;
    var lp = loadPenalty(altM, REF.loadKg, REF.bodyKg, o2, REF.acclim);
    return clamp(cog * lp, 0.02, 1);
  }

  /* Physiological path ceiling: K2.Atmos gives a VERTICAL ceiling from Matthews;
   * the segment's own geometry converts it to metres of route length per hour. */
  function physPathCeilMh(seg, altM, o2Lmin, acclim, bodyKg) {
    mods();
    var v = (Atmos && has(Atmos, 'maxAscentRateMh'))
      ? Atmos.maxAscentRateMh(altM, { acclim: acclim, loadKg: 0, bodyKg: bodyKg, o2Lmin: o2Lmin })
      : 200;
    return Math.max(0, v) * segGeomFactor(seg);
  }

  var _terrCache = {};
  function terrainPathCeilMh(seg, descending) {
    var key = seg.id + (descending ? '|d' : '|u');
    if (_terrCache[key] !== undefined) return _terrCache[key];
    var doc = (descending ? DESCENT_DOC : TERRAIN_DOC)[seg.id];
    var pathMh;
    if (doc && typeof doc.pathMh === 'number') pathMh = doc.pathMh;
    else if (doc && typeof doc.vertMh === 'number') pathMh = doc.vertMh * segGeomFactor(seg);
    else pathMh = 100 * segGeomFactor(seg);
    var ceil = pathMh / refDegradation(segMidAltM(seg));
    _terrCache[key] = ceil;
    return ceil;
  }

  /* ------------------------------------------------------------------ *
   * 5. Weather speed penalty (ASSUMPTION E3/E4, sourced anchors)       *
   * ------------------------------------------------------------------ */

  /* SOURCED anchors from route_research 7_weather_window_practice
   * wind_no_go_threshold_at_8000m.calibration_points_that_ARE_sourced:
   *   - Arnette flags "high winds exceeding 60 kph / 40 mph" as an Abruzzi hazard
   *   - BC 50 kph corresponded to ~80 kph at Camp 2, "conditions in which
   *     climbing was not happening"
   *   - over 160 km/h killed five people at Camp IV in 1986
   * The dossier says in capitals: DO NOT INVENT A NUMBER for a no-go threshold.
   * So no threshold is invented - these three points are used as the anchors of
   * a continuous speed penalty, and the intermediate value is labelled. */
  var WIND_HAZARD_MS = 60 / 3.6;      /* 16.67 m/s - "hazard" onset, SOURCED */
  var WIND_STOP_MS = 80 / 3.6;        /* 22.22 m/s - climbing not happening, SOURCED */
  var WIND_LETHAL_MS = 160 / 3.6;     /* 44.44 m/s - 1986 and 1995, SOURCED */
  /* ASSUMPTION E3: "climbing was not happening" is modelled as 15 % of normal
   * speed rather than zero, so that a player caught out can still crawl toward
   * shelter. Zero would make the 1986 escape (which did happen, on day 5)
   * impossible by construction. */
  var WIND_STOP_FACTOR = 0.15;

  function windSpeedFactor(windMs) {
    var v = Math.max(0, num(windMs, 0));
    if (v <= WIND_HAZARD_MS) return 1;
    if (v >= WIND_LETHAL_MS) return 0;
    if (v <= WIND_STOP_MS) {
      return 1 + (WIND_STOP_FACTOR - 1) * (v - WIND_HAZARD_MS) / (WIND_STOP_MS - WIND_HAZARD_MS);
    }
    return WIND_STOP_FACTOR * (1 - (v - WIND_STOP_MS) / (WIND_LETHAL_MS - WIND_STOP_MS));
  }

  /* ASSUMPTION E4: visibility speed penalty. The dossier documents navigation
   * failure in a whiteout on the Shoulder (1986, 1995) but publishes no
   * speed-vs-visibility relation. Anchors used: full speed above 200 m, half
   * speed at K2.Hazard's 40 m headlamp radius, 30 % at the 2 m floor. */
  function visibilitySpeedFactor(visM) {
    var v = Math.max(2, num(visM, 20000));
    if (v >= 200) return 1;
    if (v >= 40) return 0.5 + 0.5 * (v - 40) / 160;
    return 0.3 + 0.2 * (v - 2) / 38;
  }

  /* Trail-breaking penalty. The two anchors ARE sourced, from the snow-load
   * record rather than from any speed measurement:
   *   - "over 30 cm loads the high camps" (2021) - the onset of a problem;
   *   - 2016 put roughly 200 cm on the mountain, wiped out Camp 3 and ended the
   *     season, which is the same regime as the sourced "hip-deep snow to break
   *     trail" that shuts pushes down.
   * ASSUMPTION E4: the straight line between those two anchors, and the 0.25
   * floor. Note that K2.Weather's freshSnowCm is a standing UNCONSOLIDATED-SNOW
   * depth on the same scale as those two figures (it is what its blowing-snow
   * channel draws on), which is why the onset is at 30 cm and not at zero:
   * 60-100 cm of loose snow lying on the Abruzzi in July is ordinary, and
   * climbing demonstrably happens in it. */
  /* Both anchors are read from K2.Weather / K2.Hazard, which parsed them out of
   * weather_research 5a themselves ("A >30 cm new-snow load at the C3/C4
   * altitudes is an explicit avalanche-risk trigger on this route", 2021; and
   * "~200 cm produces a season-ending event", 2016). They live in prose in the
   * dossier rather than in a numeric field, which is why they are taken from the
   * modules that already own them rather than re-parsed here. */
  var SNOW_TRAIL_ONSET_CM = 30;
  var SNOW_TRAIL_SHUTDOWN_CM = 200;
  (function () {
    var W = K2.Weather, H = K2.Hazard;
    var trig = num(dig(W, 'CONST.SNOW_LOAD_TRIGGER_CM', null), null);
    if (trig !== null) SNOW_TRAIL_ONSET_CM = trig;
    var anchors = dig(H, 'CONST.avalanche.loadAnchors', null);
    if (anchors && anchors.length) {
      var top = anchors[anchors.length - 1];
      if (top && num(top[0], 0) > SNOW_TRAIL_ONSET_CM) SNOW_TRAIL_SHUTDOWN_CM = top[0];
    }
  })();
  var SNOW_TRAIL_FLOOR = 0.25;

  function trailBreakFactor(freshSnowCm) {
    var d = Math.max(0, num(freshSnowCm, 0));
    if (d <= SNOW_TRAIL_ONSET_CM) return 1;
    if (d >= SNOW_TRAIL_SHUTDOWN_CM) return SNOW_TRAIL_FLOOR;
    return 1 - (1 - SNOW_TRAIL_FLOOR) * (d - SNOW_TRAIL_ONSET_CM)
      / (SNOW_TRAIL_SHUTDOWN_CM - SNOW_TRAIL_ONSET_CM);
  }

  /* The METEOROLOGICAL visibility is used here, not K2.Hazard's darkness-capped
   * effective visibility. Nothing in the dossiers says a headlamp halves climbing
   * speed - every documented K2 summit push leaves Camp 4 between 22:00 and 02:00
   * and climbs in the dark on purpose. What darkness demonstrably does is kill
   * people, through navigation failure and through being on the Traverse with no
   * rope at 20:30, and that lives in the hazard channel where K2.Hazard already
   * applies it. Modelling it twice would be double-counting. */
  function weatherSpeedFactor(obs, clk, altM) {
    return clamp(windSpeedFactor(dig(obs, 'windMs', 0))
      * visibilitySpeedFactor(num(dig(obs, 'visibilityM', null), 20000))
      * trailBreakFactor(dig(obs, 'freshSnowCm', 0)), 0, 1);
  }

  /* ------------------------------------------------------------------ *
   * 6. Gear adapter                                                    *
   *                                                                    *
   * K2.Gear owns the catalogue. Everything below prefers K2.Gear and    *
   * falls back to the same dossier numbers K2.Gear is built from, so    *
   * the engine remains testable and never silently invents a value.     *
   * ------------------------------------------------------------------ */

  /* SOURCED (SPEC + route_research 6_supplemental_oxygen): a 3 L Poisk holds
   * about 720 L of usable gas and runs 12/6/4/3 h at 1/2/3/4 L/min; the duration
   * model is litres/(60*flow); 2.6-2.7 kg full; 4 L/min is the toxicity ceiling;
   * 5 bottles per member is the modal commercial allocation. */
  var O2_BOTTLE_L = 720;
  var O2_BOTTLE_KG = 2.6;
  var O2_MAX_LMIN = 4;
  var O2_BOTTLES_PER_MEMBER = (function () {
    var arr = dv('route', '6_supplemental_oxygen.bottles_allocated_per_climber', []);
    for (var i = 0; i < arr.length; i++) if (num(arr[i].member_bottles, 0) > 0) return arr[i].member_bottles;
    return 5;
  })();
  /* SOURCED: masks ice up and need clearing about every 30 min. */
  var MASK_CLEAR_INTERVAL_H = 0.5;

  function o2BottleHours(flowLmin) {
    if (Gear && has(Gear, 'o2BottleHours')) {
      var h = Gear.o2BottleHours('poisk_3l', flowLmin);
      if (typeof h === 'number' && isFinite(h) && h > 0) return h;
    }
    var f = Math.max(0.01, num(flowLmin, 0));
    return O2_BOTTLE_L / (60 * f);
  }

  /* SOURCED: ~700 kJ per litre of water from -20 C snow at Camp 4 (334 kJ of it
   * latent heat of fusion). SOURCED empirical: the MSR Reactor used 7.1 g of gas
   * per 0.5 L boil, measured at low altitude from liquid water.
   * DERIVED, arithmetic shown: 0.5 L of water raised from ~10 C to boiling is
   * about 178 kJ, so 7.1 g delivered 178 kJ -> 0.0399 g/kJ -> 700 kJ/L needs
   * about 28 g of gas per litre of melted water. Cross-check against the
   * independent practitioner figure of 120-200 ml/person/day of white gas
   * (about 90-150 g) for 4-5 L/day, i.e. 20-33 g/L. The two agree. */
  var MELT_KJ_PER_L = 700;
  var FUEL_G_PER_KJ = 7.1 / 178;
  var FUEL_G_PER_L = MELT_KJ_PER_L * FUEL_G_PER_KJ;    /* ~27.9 */
  /* DERIVED: 0.5 L boiled in 119 s = 178 kJ in 119 s = 1.50 kW delivered to the
   * pot. No source gives a field thermal efficiency at altitude, so no altitude
   * derating is applied and that is stated rather than guessed. */
  var STOVE_KW = 178 / 119;
  /* ASSUMPTION E10: 0.25 h of overhead per melting session for gathering snow,
   * lighting and pot handling. Not sourced. */
  var MELT_OVERHEAD_H = 0.25;

  /* K2.Gear owns the catalogue and uses its own item ids, so the engine's generic
   * fuel kinds ('white_gas', 'isobutane', 'propane') are translated into whatever
   * K2.Gear actually stocks. If no translation exists, the engine's own sourced
   * physics is used rather than trusting a "no" about an id K2.Gear never knew. */
  var FUEL_KIND_MATCH = {
    white_gas: ['white-gas', 'white_gas', 'whitegas', 'liquid'],
    isobutane: ['isopro', 'isobutane', 'canister'],
    propane: ['propane']
  };

  function gearFuelId(kind) {
    if (!Gear || !Gear.CATALOG || !Gear.CATALOG.fuel) return null;
    var pats = FUEL_KIND_MATCH[kind] || [String(kind)];
    var arr = Gear.CATALOG.fuel, i, j, id;
    for (i = 0; i < arr.length; i++) {
      id = String((arr[i] && arr[i].id) || '');
      for (j = 0; j < pats.length; j++) if (id.indexOf(pats[j]) >= 0) return arr[i].id;
    }
    return null;
  }

  function fuelGramsForWater(litres, altM) {
    if (Gear && has(Gear, 'fuelGramsForWater')) {
      var gid = gearFuelId('white_gas');
      var g = Gear.fuelGramsForWater(litres, altM, -20, gid || 'white_gas');
      if (typeof g === 'number' && isFinite(g) && g > 0) return g;
    }
    return Math.max(0, num(litres, 0)) * FUEL_G_PER_L;
  }

  function meltHours(litres) {
    var L = Math.max(0, num(litres, 0));
    if (L <= 0) return 0;
    return MELT_OVERHEAD_H + L * MELT_KJ_PER_L / (STOVE_KW * 3600);
  }

  /* SOURCED: isobutane stops vaporising below -12 C, propane below -42 C. */
  var ISOBUTANE_C = num(dv('gear', 'stoves_and_fuel.fuel_chemistry_and_cold_performance.boiling_points.isobutane_c', null), -12);
  var PROPANE_C = num(dv('gear', 'stoves_and_fuel.fuel_chemistry_and_cold_performance.boiling_points.propane_c', null), -42);

  function stoveWorks(fuelId, tempC) {
    if (Gear && has(Gear, 'stoveWorks')) {
      var gid = gearFuelId(fuelId) || (gearFuelId('white_gas') === null ? fuelId : null);
      if (gid) {
        var r = Gear.stoveWorks(gid, tempC);
        if (typeof r === 'boolean') return r;
        if (r && typeof r.works === 'boolean') return r.works;
      }
    }
    if (fuelId === 'white_gas') return true;          /* pump-pressurised, temperature independent */
    if (fuelId === 'propane') return num(tempC, -20) > PROPANE_C;
    return num(tempC, -20) > ISOBUTANE_C;
  }

  /* SOURCED: snow cave 0 C inside at -40 C outside (40 K delta), 3-4 h to dig
   * for 2-3 people, needs 1.2-1.5 m of snow depth, 0.30 m minimum roof. */
  var CAVE = {
    deltaC: num(dv('gear', 'shelter.snow_shelters.snow_cave.delta_t_c_max_documented', null), 40),
    insideC: num(dv('gear', 'shelter.snow_shelters.snow_cave.interior_temperature_c', null), 0),
    digH: dv('gear', 'shelter.snow_shelters.snow_cave.construction_time_hours', [3, 4]),
    depthM: dv('gear', 'shelter.snow_shelters.snow_cave.snow_depth_required_m', [1.2, 1.5]),
    roofM: num(dv('gear', 'shelter.snow_shelters.snow_cave.wall_roof_thickness_m_min', null), 0.3)
  };

  function snowCaveSpec(diggerCount, snowDepthM) {
    var need = num(CAVE.depthM[0], 1.2);
    if (Gear && has(Gear, 'snowCave')) {
      var gs = Gear.snowCave({ diggerCount: diggerCount, snowDepthM: snowDepthM });
      if (gs && typeof gs.hoursToDig === 'number') {
        /* K2.Gear does not have to report the depth requirement; the sourced
         * 1.2-1.5 m figure is filled in here so the player never sees a blank. */
        if (typeof gs.requiredDepthM !== 'number') gs.requiredDepthM = need;
        if (typeof gs.insideTempDeltaC !== 'number') gs.insideTempDeltaC = CAVE.deltaC;
        return gs;
      }
    }
    return {
      hoursToDig: (num(CAVE.digH[0], 3) + num(CAVE.digH[1], 4)) / 2,
      insideTempDeltaC: CAVE.deltaC,
      viable: num(snowDepthM, 0) >= need,
      requiredDepthM: need
    };
  }

  /* SOURCED-ish: the dossier states outright that maximum achievable ensemble
   * clo was NOT sourced to a laboratory measurement and that "a realistic 8000 m
   * clothing ensemble is on the order of 3-5 clo". K2.Atmos uses the 4.0
   * midpoint; the same value is used here when K2.Gear is absent. */
  var DEFAULT_CLO = 4.0;
  /* SOURCED: pad R-values are additive, snow baseline needs R >= 4.8, and two
   * pads are standard (foam R2 + air R4 = R6). */
  var DEFAULT_PAD_R = 6;

  /* ------------------------------------------------------------------ *
   * 7. Loadout and consumables                                         *
   * ------------------------------------------------------------------ */

  /* Fallback item list, only used when K2.Gear.CATALOG is unavailable. Every
   * mass is from gear_research / SPEC; nothing here is invented. */
  var FALLBACK_ITEMS = [
    { id: 'tent_trango2', name: 'Mountain Hardwear Trango 2', massKg: 4.28, kind: 'tent', role: 'C1-C3' },
    { id: 'tent_firstlight', name: 'Black Diamond Firstlight 2P', massKg: 1.16, kind: 'tent', role: 'C4' },
    { id: 'bag_bison40', name: 'Western Mountaineering Bison -40', massKg: 1.956, kind: 'bag' },
    { id: 'pads_foam_air', name: 'foam pad R2 + air pad R4', massKg: 1.0, kind: 'pad', rValue: 6 },
    { id: 'suit_absolute_zero', name: 'Mountain Hardwear Absolute Zero suit', massKg: 1.963, kind: 'suit' },
    { id: 'stove_reactor', name: 'MSR Reactor stove system', massKg: 0.428, kind: 'stove', fuelId: 'white_gas' },
    { id: 'helmet', name: 'climbing helmet', massKg: 0.3, kind: 'hardware' },
    { id: 'bivy_storm', name: 'Rab Storm Bivi', massKg: 0.547, kind: 'bivy' },
    { id: 'shovel', name: 'snow shovel', massKg: 0.7, kind: 'hardware' }
  ];

  function catalogItem(id) {
    if (Gear && Gear.CATALOG) {
      var cats = Gear.CATALOG, k, arr, i;
      for (k in cats) {
        if (!Object.prototype.hasOwnProperty.call(cats, k)) continue;
        arr = cats[k];
        if (!arr || !arr.length) continue;
        for (i = 0; i < arr.length; i++) if (arr[i] && arr[i].id === id) return arr[i];
      }
    }
    for (var j = 0; j < FALLBACK_ITEMS.length; j++) if (FALLBACK_ITEMS[j].id === id) return FALLBACK_ITEMS[j];
    return null;
  }

  function itemMass(it) {
    if (!it) return 0;
    return num(it.massKg, num(dig(it, 'spec.massKg', null), 0));
  }

  function loadoutMass(items) {
    if (Gear && has(Gear, 'loadoutMass')) {
      var m = Gear.loadoutMass(items);
      if (typeof m === 'number' && isFinite(m)) return m;
    }
    var s = 0;
    for (var i = 0; i < (items || []).length; i++) s += itemMass(items[i]);
    return s;
  }

  /* SOURCED: food energy density. Nut-based snacks 6.8-7.0 kcal/g; freeze-dried
   * meals 800-1000 kcal per portion. The mass of a mixed ration is taken at the
   * nut figure's lower end because that is the sourced practical maximum for
   * real food. */
  var FOOD_KCAL_PER_G = num(dv('gear', 'food.calorie_density.brazil_kcal_per_g', null), 6.8);

  function consumableMassKg(c) {
    /* Water 1 L = 1 kg (sourced as the dossier's own stated assumption);
     * fuel and food by their own masses. */
    return num(c.waterL, 0) * 1.0
      + num(c.fuelG, 0) / 1000
      + num(c.foodKcal, 0) / FOOD_KCAL_PER_G / 1000
      + num(c.o2Bottles, 0) * O2_BOTTLE_KG;
  }

  function carriedMassKg(st) {
    return loadoutMass(st.carried.items) + consumableMassKg(st.carried);
  }

  /* ------------------------------------------------------------------ *
   * 8. Other teams, the queue, and the rope-fixing team                *
   * ------------------------------------------------------------------ */

  /* SOURCED (2008): "~20-30 from separate expeditions" attempting on one day,
   * 18 summits. SOURCED (2024): ~175 permits, 50+ summits, 28 % success.
   * SOURCED: when fixing is late "every team is forced into the SAME weather
   * window, producing maximum crowding at the Bottleneck - the exact 2008
   * precondition". */
  var OTHERS_PUSH_MIN = 20, OTHERS_PUSH_MAX = 30;

  /* SOURCED: "A descent bottleneck: 2 h for a queue to clear" at House's
   * Chimney (route.json). ASSUMPTION E9: that is read as a whole team clearing
   * the chimney in 2 h. With the sourced 2024 platform capacity of 6-8 tents per
   * camp per operator standing in for team size, a team is taken as 8 climbers,
   * giving a throughput of 4 climbers per hour there. Every other segment's
   * throughput is scaled from its own terrain ceiling relative to the chimney's. */
  var CHIMNEY_QUEUE_CLEAR_H = 2;
  var CHIMNEY_TEAM_SIZE = 8;

  function queueThroughputPerH(seg) {
    var base = CHIMNEY_TEAM_SIZE / CHIMNEY_QUEUE_CLEAR_H;       /* 4 climbers/h */
    var chim = SEG_BY_ID.houses_chimney;
    if (!chim) return base;
    var ratio = terrainPathCeilMh(seg, false) / Math.max(1e-6, terrainPathCeilMh(chim, false));
    /* A segment you move through k times faster clears a queue k times faster,
     * capped so that the flat Shoulder does not become infinitely permissive. */
    return clamp(base * ratio, base, 60);
  }

  /* ASSUMPTION E8, calibrated against SOURCED dates.
   * 2024: rope reached the Black Pyramid on 8 July, Camp 3 on 9 July, Camp 4 on
   * 17 July. Season day 1 is 20 June, so 5300 m -> 7300 m in ~19 days (about
   * 105 m of route fixed per day) and 7300 -> 7700 m in a further 8 days (about
   * 50 m/day). 2025 by contrast stalled at ~7400 m on 10 August (day 52) because
   * "rockfall, high winds, rain and snow repeatedly halted work".
   * The model: the team fixes only during workable hours (daylight, no storm,
   * wind below the sourced 60 kph hazard threshold, little fresh snow), at a
   * rate that falls with altitude. With about 7 workable hours on a good day the
   * rates below reproduce the 2024 dates; a stormy season reproduces 2025. */
  /* Altitude metres gained per WORKABLE hour. Calibrated against the sourced
   * 2024 dates: 5300 -> 6600 m by 8 July (day 19), 7300 m on 9 July, 7700 m on
   * 17 July (day 28), and summits on 28 July (day 39), i.e. roughly 50-85 m of
   * altitude fixed per calendar day. With 10-14 h of workable daylight in a
   * window regime, and K2.Weather in practice leaves only 2-6 workable hours a
   * day once storms are taken out, 20 and 14 m per workable hour below and above
   * 7000 m reproduces the 2024 milestones in a median season and, in a stormy
   * season, reproduces the 2025 outcome: the line never gets far above Camp 4 and
   * the July window is lost entirely. */
  var FIX_RATE_LOW_MH = 20;
  var FIX_RATE_HIGH_MH = 14;
  var FIX_START_ALT_M = 5300;      /* SOURCED: the route is fixed from ABC upward */
  /* SOURCED (2008): rope was wasted above Camp IV and ran out before the
   * traverse above the Bottleneck. ASSUMPTION E8: the per-season probability of
   * that logistics failure recurring, and the extra days it costs. */
  var FIX_ROPE_SHORTFALL_P = 0.2;
  var FIX_ROPE_SHORTFALL_DELAY_H = 36;

  /* ------------------------------------------------------------------ *
   * 9. Physiology constants owned by the engine                        *
   * ------------------------------------------------------------------ */

  /* SOURCED via K2.Atmos: 4-5 L of water per day, TEE 3250-4636 kcal/day,
   * intake 50-70 % of requirement, near-universal anorexia above 5000 m. */
  var TEE_RANGE = dv('physiology', '9_energy_and_hydration.daily_energy_expenditure.' +
    'doubly_labelled_water_extreme_altitude_kcal_per_day', [3250, 4636]);
  var TEE_MID = (num(TEE_RANGE[0], 3250) + num(TEE_RANGE[1], 4636)) / 2;
  var INTAKE_PCT = dv('physiology', '9_energy_and_hydration.energy_intake_and_appetite_suppression.' +
    'intake_as_pct_of_requirement', [50, 70]);
  var ANOREXIA_ABOVE_M = num(dv('gear', 'food.appetite_and_palatability.near_universal_anorexia_above_m', null), 5000);
  /* SOURCED: summit-day practice is gels and chocolate with "one or one and a
   * half litres of available water" - the only altitude-specific intake figure
   * that exists. Used as the death-zone intake cap. */
  var DEATH_ZONE_WATER_L = 1.25;

  /* ASSUMPTION E14: the sourced 50-70 % intake band mapped onto altitude. */
  function appetiteFrac(altM) {
    var hi = num(INTAKE_PCT[1], 70) / 100, lo = num(INTAKE_PCT[0], 50) / 100;
    var a = num(altM, 0);
    if (a <= ANOREXIA_ABOVE_M) return hi;
    if (a >= 8000) return lo;
    return hi + (lo - hi) * (a - ANOREXIA_ABOVE_M) / (8000 - ANOREXIA_ABOVE_M);
  }

  /* ASSUMPTION E5 - dehydration. No source gives a threshold. Calibrated on the
   * only two documented cases of a forced bivouac above 8000 m on K2:
   *   - 2008, van Rooijen: 2 nights out at ~8000 m with 2 L carried. Modelled
   *     loss over 48 h at that altitude is about 7.7 L, so a modelled deficit
   *     near 5.7 L. He survived, with third-degree frostbite to all toes and both
   *     feet and blisters on tongue and lips from dehydration.
   *   - 1986, Camp IV: three days at ~8000 m with "no food and no gas to melt
   *     snow into water". Modelled deficit about 9.4 L. Five of seven died.
   * So: performance decrement from 3 L, incapacitation at 8 L, death at 11 L.
   * This is the mechanism the spec requires to bite before hypothermia does. */
  var DEHYD_DECREMENT_L = 3;
  var DEHYD_INCAPACITATE_L = 8;
  var DEHYD_DEATH_L = 11;

  /* ASSUMPTION E6 - hypothermia staging is TEXTBOOK, and is NOT in any of the
   * four dossiers. Stated as an assumption for exactly that reason. */
  var CORE_INCAPACITATE_C = 32;
  var CORE_DEATH_C = 28;
  var CORE_NORMAL_C = 37;

  /* ASSUMPTION E10: ration length carried between camps - see makeState. */
  var RATION_DAYS = 8;

  /* Starting energy reserve, DERIVED with the arithmetic shown rather than
   * assumed. SOURCED inputs: Operation Everest II subjects lost 2.51 kg of FAT
   * over 38 days of hypoxic exposure and survived it, and pure fat is 9 kcal/g
   * (gear_research food.calorie_density.physical_ceiling_note). 2.51 kg x 9000
   * kcal/kg = about 22600 kcal of mobilisable substrate. That is the reserve, and
   * it is what the shivering gate in K2.Atmos runs out of - not a glycogen store,
   * which would empty in a day and make every open bivouac instantly fatal, and
   * not an infinite pool, which would make the 1986 Camp IV deaths impossible.
   * ASSUMPTION E7: that OEII's observed fat loss is the whole usable reserve. */
  var OEII_FAT_KG = num(dv('physiology', '6_death_zone_deterioration.weight_loss.' +
    'operation_everest_ii_40_days.fat_mass_kg', null), 2.51);
  var KCAL_PER_KG_FAT = 9000;   /* SOURCED: pure fat is 9 kcal/g */
  var START_ENERGY_KCAL = OEII_FAT_KG * KCAL_PER_KG_FAT;

  /* SOURCED: the WMS 2024 guideline. Doses are sourced; ASSUMPTION E13 covers
   * the effect sizes, which no accessible source quantifies for a simulation. */
  var DRUG_SPEC = {
    acetazolamide: {
      label: 'acetazolamide 250 mg',
      hours: 12,                     /* SOURCED: every 12 h */
      note: 'Accelerates ventilatory acclimatisation by removing the alkalotic brake on ' +
        'ventilation. Benefit accrues over hours to a day or two, not immediately.',
      /* ASSUMPTION E13: +25 % on the acclimatisation rate while it is on board. */
      acclimRateMult: 1.25
    },
    dexamethasone: {
      label: 'dexamethasone 4 mg',
      hours: 6,                      /* SOURCED: every 6 h (8 mg once then 4 mg for HACE) */
      note: 'Masks AMS and HACE symptoms; does NOT accelerate acclimatisation. Used to ' +
        'enable descent, not continued ascent. Abrupt cessation risks rebound.',
      /* ASSUMPTION E13: halves the AMS symptom burden and the HACE hazard while on board. */
      amsMult: 0.5, haceMult: 0.4
    },
    nifedipine: {
      label: 'nifedipine 30 mg XR',
      hours: 12,                     /* SOURCED: 30 mg XR every 12 h */
      note: 'Blunts hypoxic pulmonary vasoconstriction, the proximate cause of HAPE. ' +
        'Descent and oxygen remain the primary treatments. Risks systemic hypotension.',
      /* ASSUMPTION E13: cuts the HAPE hazard by 60 % while on board. */
      hapeMult: 0.4
    }
  };

  /* ------------------------------------------------------------------ *
   * 10. State construction                                            *
   * ------------------------------------------------------------------ */

  /* Daily water target used for the fuel budget: the sourced requirement is
   * 4-5 L/day, so the ration carries fuel for the top of that band.
   * CROSS-CHECK: 5 L/day at the derived 27.9 g/L is 140 g of fuel a day, against
   * the sourced practitioner figure of 120-200 ml/person/day of white gas
   * (roughly 90-150 g). The two agree. */
  var WATER_TARGET_L_PER_DAY = 5;

  var DIFFICULTY = {
    /* Difficulty scales nothing physical. It only changes how much the player
     * starts with and how many other climbers share the mountain, because
     * everything else in this sim is a real modelled quantity and there is
     * nothing honest to turn down. The 6300 m rescue ceiling in particular is
     * never a slider - see K2.Hazard. */
    forgiving: { o2Bottles: O2_BOTTLES_PER_MEMBER + 2, foodDays: 60, others: OTHERS_PUSH_MIN },
    standard: { o2Bottles: O2_BOTTLES_PER_MEMBER, foodDays: 50, others: 25 },
    brutal: { o2Bottles: 2, foodDays: 42, others: OTHERS_PUSH_MAX }
  };

  function defaultLoadout() {
    var ids = ['tent_trango2', 'tent_firstlight', 'bag_bison40', 'pads_foam_air',
               'suit_absolute_zero', 'stove_reactor', 'helmet', 'bivy_storm', 'shovel'];
    var out = [], i, it;
    for (i = 0; i < ids.length; i++) { it = catalogItem(ids[i]); if (it) out.push(it); }
    /* The stove's fuel kind is what gates melting water in the cold, so it is
     * normalised here: liquid fuel, because the sourced physics says an 80/20
     * canister progressively enriches in a component that will not boil below
     * -12 C and the high camps are colder than that all season. */
    for (i = 0; i < out.length; i++) {
      if (out[i] && out[i].kind === 'stove' && !out[i].fuelId) {
        out[i] = { id: out[i].id, name: out[i].name, massKg: itemMass(out[i]),
                   kind: 'stove', fuelId: 'white_gas', source: out[i].source };
      }
    }
    return out;
  }

  function makeState(seed, difficulty, loadout) {
    var diff = DIFFICULTY[difficulty] || DIFFICULTY.standard;
    var items = (loadout && loadout.length) ? loadout.slice() : defaultLoadout();
    var st = {
      t: 0,
      clock: clockFromT(0),
      seed: seed,
      difficulty: difficulty in DIFFICULTY ? difficulty : 'standard',
      seasonDays: SEASON_DAYS,
      seasonHours: SEASON_HOURS,

      pos: { segmentId: SEGS.length ? SEGS[0].id : null, altM: BC_ALT_M, progressFrac: 0 },

      body: {
        acclim: 0,
        spo2: 0,
        coreTempC: CORE_NORMAL_C,
        hydrationL: 0,            /* trailing 24 h fluid INTAKE, litres - see the objection */
        waterDeficitL: 0,         /* cumulative shortfall, litres */
        energyKcal: START_ENERGY_KCAL,
        sleepDebtH: 0,
        weightKg: REF.bodyKg,
        startWeightKg: REF.bodyKg,
        thighCsaPct: 100,
        frostbite: { face: 0, hands: 0, feet: 0 },
        ams: 0, amsDetail: null,
        hace: false, hape: false,
        haceOnsetT: null, hapeOnsetT: null,
        injury: null, dead: false, causeOfDeath: null,
        sleepAltM: BC_ALT_M,
        sleepAltGainMPerDay: 0,
        lastSleepT: 0,
        drugs: {},
        summited: false, summitT: null, summitHour: null
      },

      o2: { bottles: [], flowLmin: 0, maskOn: false, maskClearedAtT: 0 },

      /* SOURCED practice: "Modern systems often employ cylinder caching along
       * climbing routes rather than carrying all supplies to the summit and
       * back", and the whole expedition's food and fuel obviously live at Base
       * Camp. So the bulk sits in a depot and the climber carries a ration.
       * ASSUMPTION E10: an 8-day ration, which is what a Base-Camp-to-summit-and-
       * back push actually has to cover (four to five days up, a summit day, two
       * to three days down) if the player does not use the cache actions. NO source publishes what a K2 climber
       * or HAP carries between camps - route_research says so in capitals and
       * tells the reader not to guess - so the ration length is named as an
       * assumption rather than dressed up as a load figure. */
      carried: {
        items: items, massKg: 0,
        waterL: 2,
        fuelG: RATION_DAYS * WATER_TARGET_L_PER_DAY * FUEL_G_PER_L,
        foodKcal: RATION_DAYS * TEE_MID * 0.7,
        o2Bottles: 0
      },
      bcDepot: {
        foodKcal: diff.foodDays * TEE_MID * 0.7,
        fuelG: diff.foodDays * WATER_TARGET_L_PER_DAY * FUEL_G_PER_L
      },

      caches: { C1: [], C2: [], C3: [], C4: [] },
      camps: {},
      shelter: { kind: 'none', quality: 0, insideTempC: null, windProtection: 0, padRValue: 0 },
      fixedRope: { highestAltM: FIX_START_ALT_M, teamProgressRate: 0, cutAboveM: null, ropeShortfall: false },
      others: { teamsOnRoute: 0, climbersOnMountain: diff.others, queueAtSegment: {}, pushes: [] },

      weather: null, forecast: [],
      history: [],

      /* engine bookkeeping, read by K2.Atmos through the same state object */
      activity: 'rest', exertion: 0,
      insulationClo: DEFAULT_CLO, bodyKg: REF.bodyKg,
      seaLevelVo2max: 49.1,      /* SOURCED: OEII sea-level VO2max */
      hydrationNeedL: 4.5,
      energyDeficitKcalPerDay: 0,
      unclipped: false,

      /* accumulators used by the after-action report */
      stats: {
        hoursUnderSeracByExposure: 0,
        hoursMoving: 0, hoursSleeping: 0, hoursResting: 0, hoursMelting: 0,
        hoursAbove8000: 0, hoursInDarkAbove8000: 0,
        nightsOutNoShelter: 0, litresMelted: 0, litresDrunk: 0,
        o2LitresUsed: 0, maxAltM: BC_ALT_M, rotations: 0,
        seracEventsSurvived: 0, turnedAround: false,
        summitPushDepartT: null, summitPushDepartHour: null,
        highestQueueSeen: 0, ledUnfixedH: 0
      },
      ended: false, outcome: null
    };

    /* Bottles start cached at Base Camp, per the sourced caching practice. */
    var i;
    for (i = 0; i < diff.o2Bottles; i++) {
      st.o2.bottles.push({ id: 'poisk_3l_' + (i + 1), litres: O2_BOTTLE_L, capacityL: O2_BOTTLE_L, at: 'BC' });
    }
    for (i = 0; i < CAMP_ORDER.length; i++) st.camps[CAMP_ORDER[i]] = { tent: null, pitched: false, platformsUsed: 0 };
    st.carried.massKg = carriedMassKg(st);
    return st;
  }

  /* ------------------------------------------------------------------ *
   * 11. Weather / hazard glue                                          *
   * ------------------------------------------------------------------ */

  function obsAt(game, altM, t) {
    var g = game.gen;
    if (!g) return { altM: altM, tempC: -20, windMs: 5, gustMs: 7, pbHpa: 400, visibilityM: 20000,
                     cloudFrac: 0, precipMmH: 0, snowfallCmH: 0, freshSnowCm: 0, isStorm: false, regime: 'window' };
    var segId = game.state.pos.segmentId;
    if (has(g, 'at')) return g.at(altM, t, segId);
    return g.at(altM, t);
  }

  function hazardCtx(game, obs) {
    return { obs: obs, clock: game.state.clock, gen: game.gen, state: game.state };
  }

  function hazardsNow(game, seg, obs) {
    mods();
    if (!Hazard || !has(Hazard, 'segmentHazards')) return [];
    return Hazard.segmentHazards(seg, hazardCtx(game, obs)) || [];
  }

  /* ASSUMPTION E11: representative lethality per hazard kind, used ONLY to turn
   * the hazard model's per-hour rates into an honest risk LABEL for the action
   * list. The consequences themselves are always resolved by K2.Hazard, never by
   * these numbers. Where K2.Hazard exposes the figure it is read from there. */
  function labelLethality(kind) {
    mods();
    var C = (Hazard && Hazard.CONST) || {};
    switch (kind) {
      case 'serac': return num(C.seracDirectHit, 0.18);
      case 'avalanche': return 0.25;                       /* SOURCED: 1 death in 4 caught, 2025 */
      case 'rockfall': return num(dig(C, 'rockfallOutcome.fatal', null), 0.04);
      case 'fall': case 'lead_fall': return 0.5;
      case 'crevasse': return 0.15;
      case 'cornice': return 0.25;
      case 'navigation': return 0.10;
      case 'gear_failure': return 0.3;
      default: return 0.1;
    }
  }

  function riskProfile(hazards, dtH) {
    var lamAny = 0, pDeath = 0, i, h, lam;
    for (i = 0; i < hazards.length; i++) {
      h = hazards[i];
      lam = num(h.lambdaPerHour, null);
      if (lam === null) {
        var p = clamp(num(h.pPerHour, 0), 0, 0.999999);
        lam = p > 0 ? -Math.log(1 - p) : 0;
      }
      if (!(lam > 0)) continue;
      lamAny += lam;
      pDeath += (1 - Math.exp(-lam * dtH)) * labelLethality(h.kind);
    }
    return {
      pAnyEvent: 1 - Math.exp(-lamAny * dtH),
      pDeath: clamp(pDeath, 0, 1),
      lambdaPerHour: lamAny
    };
  }

  /* ASSUMPTION E11: risk-label band edges on the modelled probability of death
   * for the duration of the action. */
  function riskLabel(pDeath) {
    if (pDeath < 0.0005) return 'low';
    if (pDeath < 0.005) return 'med';
    if (pDeath < 0.03) return 'high';
    return 'extreme';
  }

  /* ------------------------------------------------------------------ *
   * 12. The physiology / consumables tick                              *
   * ------------------------------------------------------------------ */

  function drugActive(st, key) {
    var until = num(dig(st, 'body.drugs.' + key, null), null);
    return until !== null && st.t < until;
  }

  function shelterStateFor(game, obs) {
    mods();
    var st = game.state, sh = st.shelter;
    var tempC = num(dig(obs, 'tempC', null), -20);
    if (Gear && has(Gear, 'shelterQuality')) {
      var q = Gear.shelterQuality(sh, obs);
      if (q && typeof q.insideTempC === 'number') {
        sh.insideTempC = q.insideTempC;
        sh.windProtection = clamp01(q.windProtection);
        sh.habitable = q.habitable !== false;
        return sh;
      }
    }
    if (sh.kind === 'snowcave') {
      /* SOURCED: 0 C inside at -40 C outside, i.e. a 40 K delta, capped at 0 C. */
      sh.insideTempC = Math.min(CAVE.insideC, tempC + CAVE.deltaC);
      sh.windProtection = 1;
    } else if (sh.kind === 'tent') {
      /* No thermal gain is claimed: nothing in the dossiers measures the inside
       * temperature of an expedition tent. Only the wind is kept out, and that
       * is the sourced effect. */
      sh.insideTempC = tempC;
      sh.windProtection = 0.9;
    } else if (sh.kind === 'bivy') {
      sh.insideTempC = tempC;
      sh.windProtection = 0.5;   /* ASSUMPTION: a bivi sack is half a windbreak. */
    } else {
      sh.insideTempC = null;
      sh.windProtection = 0;
    }
    sh.habitable = sh.kind !== 'none';
    return sh;
  }

  var ACTIVITY_EXERTION = {
    /* Fraction of the altitude-specific aerobic ceiling. Climbing is set to the
     * sourced Matthews sustainable fraction (0.85) because that is what the
     * ascent-rate equation itself assumes; the rest map onto K2.Atmos's sourced
     * MET table by name and carry no numbers of their own. */
    climb: 0.85, descend: 0.5, dig: 0.6, melt: 0.15, chores: 0.15,
    rest: 0, sleep: 0, wait: 0
  };

  function applyPhysiology(game, dtH, activity, obs) {
    mods();
    var st = game.state, b = st.body;
    var altM = st.pos.altM;

    st.activity = (activity === 'climb' || activity === 'descend') ? 'climb'
      : (activity === 'sleep' ? 'sleep'
      : (activity === 'dig' ? 'dig'
      : (activity === 'melt' || activity === 'chores' ? 'melt' : 'rest')));
    st.exertion = num(ACTIVITY_EXERTION[activity], 0);
    st.weather = obs;
    shelterStateFor(game, obs);
    st.shelter.padRValue = (st.shelter.kind !== 'none' && activity === 'sleep') ? padR(st) : 0;
    st.insulationClo = insulationClo(st, obs);
    st.bodyKg = b.weightKg;

    /* --- oxygen ------------------------------------------------------- */
    var flow = st.o2.maskOn ? clamp(num(st.o2.flowLmin, 0), 0, O2_MAX_LMIN) : 0;
    if (flow > 0) {
      var want = flow * 60 * dtH, got = 0, i, bo;
      for (i = 0; i < st.o2.bottles.length && want > got; i++) {
        bo = st.o2.bottles[i];
        if (bo.at !== 'carried' || !(bo.litres > 0)) continue;
        var take = Math.min(bo.litres, want - got);
        bo.litres -= take; got += take;
      }
      st.stats.o2LitresUsed += got;
      if (got < want - 1e-9) {
        /* Ran dry mid-step. Sourced: a climber in the 2014 account ran out on
         * descent and continued without. */
        flow = got / (60 * Math.max(dtH, 1e-9));
        if (flow <= 0.01) {
          st.o2.maskOn = false; st.o2.flowLmin = 0; flow = 0;
          pushEvent(game, 'o2_empty', 'Your last bottle is empty. You are breathing ambient air at '
            + Math.round(altM) + ' m.');
        }
      }
      /* SOURCED: masks ice up and need clearing about every 30 min. Not clearing
       * costs the benefit until it is cleared. */
      if (st.o2.maskOn && st.t - num(st.o2.maskClearedAtT, 0) > MASK_CLEAR_INTERVAL_H) {
        flow *= 0.5;    /* ASSUMPTION E13: an iced mask halves delivery. */
        st.iceyMask = true;
      } else st.iceyMask = false;
    }
    var fio2 = fio2For(flow, st.o2.maskOn);
    st.fio2 = fio2;

    /* --- SpO2 and cognition ------------------------------------------ */
    b.spo2 = (Atmos && has(Atmos, 'spo2Pct'))
      ? Atmos.spo2Pct(altM, { acclim: b.acclim, fio2: fio2, exertion: st.exertion, sleeping: activity === 'sleep' })
      : 70;
    st.cognition = (Atmos && has(Atmos, 'cognitionFactor'))
      ? clamp(Atmos.cognitionFactor(b.spo2, b.sleepDebtH, altM), 0.02, 1) : 1;
    /* Dehydration and an empty energy store both degrade capability. The
     * mechanism is sourced (reduced peripheral perfusion, no substrate for
     * shivering); the multipliers are ASSUMPTION E5/E7. */
    /* ASSUMPTION E5: the speed decrement from a fluid deficit. Floored at 0.35,
     * not at zero, because the record is that a badly dehydrated climber is slow
     * rather than stationary - van Rooijen crawled into Camp 3 after two nights
     * out with two litres. A floor near zero would turn dehydration into an
     * inescapable death spiral, which the two documented cases contradict. */
    st.dehydrationFactor = b.waterDeficitL <= DEHYD_DECREMENT_L ? 1
      : clamp(1 - 0.65 * (b.waterDeficitL - DEHYD_DECREMENT_L)
              / (DEHYD_INCAPACITATE_L - DEHYD_DECREMENT_L), 0.35, 1);
    st.energyFactor = b.energyKcal > 0 ? 1 : 0.5;

    /* --- deterioration: weight, muscle, sleep debt, water, energy ---- */
    st.hydrationNeedL = (Atmos && has(Atmos, 'waterLossLPerH'))
      ? Atmos.waterLossLPerH(altM, st.exertion) * 24 : 4.5;
    var det = (Atmos && has(Atmos, 'deteriorationStep')) ? Atmos.deteriorationStep(st, dtH) : null;
    if (det) {
      b.weightKg += det.weightDeltaKg;
      b.thighCsaPct += det.thighCsaDeltaPct;
      b.sleepDebtH = Math.max(0, b.sleepDebtH + det.sleepDebtDeltaH);
      b.waterDeficitL = Math.max(0, b.waterDeficitL - det.hydrationDeltaL);   /* delta is negative */
      b.energyKcal -= det.energyNeedKcal;
      st.energyDeficitKcalPerDay = det.energyNeedKcal / Math.max(dtH / 24, 1e-9)
        - (num(st.intakeKcalPerDay, 0));
    }
    /* Shivering is not free. K2.Atmos already reports the watts of shivering
     * thermogenesis it needed to close the heat deficit; those watts come out of
     * the same reserve. 1 W for 1 h = 3.6 kJ = 0.86 kcal. This is the coupling
     * that makes a cold night expensive rather than merely uncomfortable. */
    if (Atmos && has(Atmos, 'heatBalanceDetail')) {
      var hbd = Atmos.heatBalanceDetail(st);
      var shiverKcal = num(hbd.shiveringW, 0) * dtH * 3.6 / 4.184;
      if (shiverKcal > 0) {
        b.energyKcal -= shiverKcal;
        st.shiveringW = hbd.shiveringW;
      } else st.shiveringW = 0;
    }
    if (b.energyKcal < 0) b.energyKcal = 0;

    /* --- acclimatisation --------------------------------------------- */
    var accRate = drugActive(st, 'acetazolamide') ? DRUG_SPEC.acetazolamide.acclimRateMult : 1;
    if (Atmos && has(Atmos, 'acclimStep')) {
      /* Acclimatisation responds to SLEEPING altitude, so the stimulus is the
       * altitude of the last night, not where the climber is standing now. */
      var a0 = b.acclim;
      var a1 = Atmos.acclimStep(a0, b.sleepAltM, dtH * accRate,
        { o2Lmin: (activity === 'sleep' ? flow : 0), sleepAltGainMPerDay: b.sleepAltGainMPerDay });
      b.acclim = clamp01(a1);
    }

    /* --- core temperature -------------------------------------------- */
    if (Atmos && has(Atmos, 'coreTempDeltaC')) {
      b.coreTempC = clamp(b.coreTempC + Atmos.coreTempDeltaC(st, dtH), 20, 40);
    }

    /* --- frostbite ---------------------------------------------------- */
    applyFrostbite(st, dtH, obs, activity);

    /* --- altitude illness -------------------------------------------- */
    applyAltitudeIllness(game, dtH, altM);

    /* --- statistics --------------------------------------------------- */
    if (altM >= 8000) {
      st.stats.hoursAbove8000 += dtH;
      if (Hazard && has(Hazard, 'daylight')) {
        var dl = Hazard.daylight(st.clock, altM);
        if (dl && !dl.sunUp) st.stats.hoursInDarkAbove8000 += dtH;
      }
    }
    if (altM > st.stats.maxAltM) st.stats.maxAltM = altM;
  }

  function padR(st) {
    if (Gear && has(Gear, 'padRValue')) {
      var v = Gear.padRValue(st.carried.items.filter(function (i) { return i && i.kind === 'pad'; }));
      if (typeof v === 'number' && isFinite(v) && v > 0) return v;
    }
    var pads = st.carried.items.filter(function (i) { return i && i.kind === 'pad'; });
    if (!pads.length) return 0;
    var s = 0;
    for (var i = 0; i < pads.length; i++) s += num(pads[i].rValue, DEFAULT_PAD_R);
    return s;
  }

  function insulationClo(st, obs) {
    if (Gear && has(Gear, 'insulationClo')) {
      var v = Gear.insulationClo(st.carried.items, num(st.wetFrac, 0));
      if (typeof v === 'number' && isFinite(v) && v > 0) return v;
    }
    var clo = DEFAULT_CLO;
    /* SOURCED: pad R-values are additive with the ensemble when lying down, and
     * a -40 C bag is the standard high-camp item. K2.Atmos adds the pad itself,
     * so only the bag is added here, and only when it is actually available. */
    var hasBag = st.carried.items.some(function (i) { return i && i.kind === 'bag'; });
    if (hasBag && (st.activity === 'sleep' || st.activity === 'rest') && st.shelter.kind !== 'none') {
      /* ASSUMPTION: a -40 C bag adds 4 clo. The dossier gives a temperature
       * rating and a down mass, never a clo measurement, and says so. */
      clo += 4;
    }
    return clo;
  }

  /* SOURCED: the facial frostbite time equation (Tikuisis & Osczevski) is for
   * the FACE. ASSUMPTION: hands and feet accumulate injury at a third of the
   * facial rate while heat balance is negative, because the documented mechanism
   * is peripheral vasoconstriction defending the core, and the dossier states
   * explicitly that no effect size for it exists. */
  var FB_EXTREMITY_FRAC = 1 / 3;

  function applyFrostbite(st, dtH, obs, activity) {
    mods();
    var b = st.body;
    if (activity === 'sleep' && st.shelter.kind !== 'none') return;
    var tempC = num(dig(obs, 'tempC', null), -20);
    var windMs = num(dig(obs, 'windMs', null), 0);
    /* Inside a shelter the wind, and therefore the wind chill, is what is
     * removed - that is the sourced effect of shelter. */
    if (st.shelter.kind !== 'none') windMs = windMs * (1 - clamp01(st.shelter.windProtection));
    var fft = (Atmos && has(Atmos, 'frostbiteMinutes')) ? Atmos.frostbiteMinutes(tempC, windMs) : Infinity;
    if (!isFinite(fft) || fft === Infinity) return;
    var faceExposed = !st.o2.maskOn;   /* a mask covers most of the face */
    var rate;
    if (fft <= 0) rate = 1;            /* SOURCED: negative FFT is effectively instantaneous */
    else rate = (dtH * 60) / fft;
    if (faceExposed) b.frostbite.face = clamp01(b.frostbite.face + rate);
    else b.frostbite.face = clamp01(b.frostbite.face + rate * 0.25);
    var hb = (Atmos && has(Atmos, 'heatBalanceW')) ? Atmos.heatBalanceW(st) : 0;
    if (hb < 0) {
      var ex = rate * FB_EXTREMITY_FRAC;
      b.frostbite.hands = clamp01(b.frostbite.hands + ex);
      b.frostbite.feet = clamp01(b.frostbite.feet + ex);
    }
  }

  function applyAltitudeIllness(game, dtH, altM) {
    mods();
    var st = game.state, b = st.body, rng = K2.rng;
    if (!Atmos) return;
    var ll = has(Atmos, 'lakeLouiseScore') ? Atmos.lakeLouiseScore(st) : null;
    if (ll) {
      var score = ll.score;
      if (drugActive(st, 'dexamethasone')) score = Math.round(score * DRUG_SPEC.dexamethasone.amsMult);
      b.ams = score;
      b.amsDetail = ll;
      b.hasAms = ll.hasAms && score >= 3;
    }
    if (!b.hace && has(Atmos, 'haceRisk')) {
      var pH = num(Atmos.haceRisk(st), 0) * dtH;
      if (drugActive(st, 'dexamethasone')) pH *= DRUG_SPEC.dexamethasone.haceMult;
      if (rng.next() < pH) {
        b.hace = true; b.haceOnsetT = st.t;
        pushEvent(game, 'hace', 'Ataxia and altered mentation. HACE. ' +
          'Untreated mortality is 50 % with death in 12 to 24 h. Descent of 300 to 1000 m ' +
          'produces marked improvement.');
      }
    }
    if (!b.hape && has(Atmos, 'hapeRisk')) {
      var pP = num(Atmos.hapeRisk(st), 0) * dtH;
      if (drugActive(st, 'nifedipine')) pP *= DRUG_SPEC.nifedipine.hapeMult;
      if (rng.next() < pP) {
        b.hape = true; b.hapeOnsetT = st.t;
        pushEvent(game, 'hape', 'Dyspnoea at rest, cough and rales. HAPE. Untreated mortality up ' +
          'to 50 %, treated up to 11 %. Descend 1000 m or until symptoms resolve.');
      }
    }
  }

  /* ------------------------------------------------------------------ *
   * 13. Events, log, history                                           *
   * ------------------------------------------------------------------ */

  function pushEvent(game, kind, detail, extra) {
    var st = game.state;
    var rec = { t: st.t, clock: st.clock, event: kind, detail: detail, altM: Math.round(st.pos.altM) };
    if (extra) { for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) rec[k] = extra[k]; }
    st.history.push(rec);
    game._events.push(rec);
    game._log.push('D' + st.clock.day + ' ' + hhmm(st.clock.hour) + '  ' + Math.round(st.pos.altM) + ' m  ' + detail);
    return rec;
  }

  /* ------------------------------------------------------------------ *
   * 14. Death resolution - from the model, never scripted              *
   * ------------------------------------------------------------------ */

  function kill(game, cause, detail) {
    var st = game.state;
    if (st.body.dead) return;
    st.body.dead = true;
    st.body.causeOfDeath = cause;
    st.ended = true;
    st.outcome = 'dead';
    pushEvent(game, 'death', detail, { cause: cause });
  }

  function resolveSurvival(game, dtH, obs) {
    mods();
    var st = game.state, b = st.body, rng = K2.rng;
    if (b.dead) return;

    /* --- dehydration. ASSUMPTION E5 thresholds, calibrated on 1986 and 2008. */
    if (b.waterDeficitL >= DEHYD_DEATH_L) {
      kill(game, 'dehydration',
        'You stopped moving. Cumulative fluid deficit ' + r1(b.waterDeficitL) + ' L. This is how the '
        + 'record actually reads: the 1986 group at Camp IV had no gas to melt snow and five of seven '
        + 'died there; van Rooijen in 2008 carried two litres, spent two nights out at 8000 m and lost '
        + 'tissue in all his toes and both feet. Water, not insulation, is what fails first.');
      return;
    }
    /* --- hypothermia. ASSUMPTION E6 - textbook staging, not in the dossiers. */
    if (b.coreTempC <= CORE_DEATH_C) {
      kill(game, 'hypothermia',
        'Core temperature ' + r1(b.coreTempC) + ' C. At extreme altitude VO2max caps total metabolic '
        + 'power, so shivering cannot close the deficit and working harder to stay warm is not '
        + 'available.');
      return;
    }
    /* --- HACE. SOURCED: untreated mortality 50 %, death in 12-24 h, and descent
     *     of 300-1000 m produces marked improvement. */
    if (b.hace && b.haceOnsetT !== null) {
      var hoursIll = st.t - b.haceOnsetT;
      var descended = num(b.haceOnsetAltM, null) === null ? 0 : (b.haceOnsetAltM - st.pos.altM);
      if (b.haceOnsetAltM === undefined || b.haceOnsetAltM === null) b.haceOnsetAltM = st.pos.altM;
      descended = b.haceOnsetAltM - st.pos.altM;
      var treated = descended >= 300 || drugActive(st, 'dexamethasone');
      /* SOURCED time course: dexamethasone gives "symptomatic improvement
       * typically within hours". Combined with not going any higher, that is
       * enough to clear the encephalopathy in this model. It does NOT accelerate
       * acclimatisation and the guideline is explicit that it is used to enable
       * descent, not continued ascent - so the resolution requires the climber
       * not to have gained ground since onset. */
      if (descended >= 0 && drugActive(st, 'dexamethasone') && hoursIll >= 12) {
        b.hace = false; b.haceOnsetT = null; b.haceOnsetAltM = null;
        pushEvent(game, 'hace_resolved', 'Twelve hours on dexamethasone without going any higher and '
          + 'the ataxia has cleared. It masked the illness; it did not acclimatise you.');
      } else if (treated && descended >= 300) {
        b.hace = false; b.haceOnsetT = null; b.haceOnsetAltM = null;
        pushEvent(game, 'hace_resolved', 'You have lost ' + Math.round(descended) + ' m of altitude and '
          + 'the ataxia is improving. Descent is the treatment.');
      } else if (hoursIll > 12) {
        /* Spread the sourced 50 % untreated mortality over the sourced 12-24 h
         * window as a per-hour hazard. */
        var pDie = (0.5 / 12) * dtH * (drugActive(st, 'dexamethasone') ? 0.4 : 1);
        if (rng.next() < pDie) {
          kill(game, 'hace', 'HACE, ' + Math.round(hoursIll) + ' h after onset at '
            + Math.round(b.haceOnsetAltM) + ' m, without the 300 to 1000 m of descent that is the '
            + 'only real treatment.');
          return;
        }
      }
    }
    /* --- HAPE. SOURCED: untreated up to 50 %, treated up to 11 %, descend 1000 m. */
    if (b.hape && b.hapeOnsetT !== null) {
      if (b.hapeOnsetAltM === undefined || b.hapeOnsetAltM === null) b.hapeOnsetAltM = st.pos.altM;
      var down = b.hapeOnsetAltM - st.pos.altM;
      var treatedP = (st.o2.maskOn && st.o2.flowLmin > 0) || drugActive(st, 'nifedipine');
      if (down >= 1000) {
        b.hape = false; b.hapeOnsetT = null; b.hapeOnsetAltM = null;
        pushEvent(game, 'hape_resolved', 'A thousand metres lower and you can breathe lying down again.');
      } else if (down >= 0 && (st.t - b.hapeOnsetT) >= 24
                 && drugActive(st, 'nifedipine') && st.o2.maskOn) {
        /* SOURCED: nifedipine plus oxygen, as an adjunct to descent, takes the
         * mortality from up to 50 % down to up to 11 %. Given a day of both and
         * no further ascent, the model lets it resolve. */
        b.hape = false; b.hapeOnsetT = null; b.hapeOnsetAltM = null;
        pushEvent(game, 'hape_resolved', 'A day on nifedipine and oxygen without going higher and the '
          + 'rales have cleared.');
      } else {
        var mort = treatedP ? 0.11 : 0.50;
        var pd = (mort / 24) * dtH;
        if (rng.next() < pd) {
          kill(game, 'hape', 'HAPE at ' + Math.round(st.pos.altM) + ' m. You did not descend the '
            + '1000 m the guideline calls for.' + (treatedP ? ' Oxygen and nifedipine cut the mortality '
            + 'from 50 % to about 11 %, and you were in the 11 %.' : ''));
          return;
        }
      }
    }
    /* --- exhaustion. SOURCED shape: Alan Rouse died at Camp IV of "exposure /
     *     exhaustion after 4 days pinned in the storm", and the 1986 lesson in
     *     the dossier is explicit that Camp IV is survivable for hours, not days.
     *     Modelled as a hazard that only exists when the energy store is empty
     *     AND heat balance is negative AND the climber is in the death zone. */
    if (b.energyKcal <= 0 && st.pos.altM >= 8000) {
      var hb = has(Atmos, 'heatBalanceW') ? Atmos.heatBalanceW(st) : 0;
      if (hb < 0) {
        /* ASSUMPTION: 2 % per hour under those three simultaneous conditions.
         * Calibrated so that four days pinned high without food is near-certainly
         * fatal, which is what 1986 shows, while a single bad night is not. */
        if (rng.next() < 0.02 * dtH) {
          kill(game, 'exhaustion', 'You sat down. No food left, negative heat balance, '
            + Math.round(st.pos.altM) + ' m. This is what killed Alan Rouse at Camp IV in 1986 after '
            + 'four days pinned in the storm.');
          return;
        }
      }
    }
    /* --- incapacitation, which is not death but ends the expedition if it
     *     happens where nothing can reach you. */
    var incap = b.coreTempC <= CORE_INCAPACITATE_C || b.waterDeficitL >= DEHYD_INCAPACITATE_L
      || (b.injury && b.injury !== 'none' && b.injury !== 'minor');
    /* Incapacitation is a STATE, not a latch. A climber who is down because of
     * thirst and then gets a litre into himself can stand up again - which is
     * what van Rooijen did. An injury does not resolve that way. */
    if (!incap && st.incapacitated) {
      st.incapacitated = false;
      pushEvent(game, 'recovered', 'You can move again. Core ' + r1(b.coreTempC) + ' C, fluid deficit '
        + r1(b.waterDeficitL) + ' L.');
    }
    if (incap && !st.incapacitated) {
      st.incapacitated = true;
      var resc = (Hazard && has(Hazard, 'rescueAvailable')) ? Hazard.rescueAvailable(st.pos.altM, obs) : false;
      pushEvent(game, 'incapacitated', 'You cannot move under your own power.'
        + (resc ? ' You are below the 6300 m helicopter ceiling and a ship can reach you.'
                : ' You are above 6300 m. Nothing flies to you.'));
    }
    if (st.incapacitated) {
      var canFly = (Hazard && has(Hazard, 'rescueAvailable')) ? Hazard.rescueAvailable(st.pos.altM, obs) : false;
      if (canFly) {
        st.ended = true; st.outcome = 'rescued';
        pushEvent(game, 'rescued', 'A Pakistan Army Ecureuil lifted you out. Expedition over.');
        return;
      }
      /* ASSUMPTION E12: teammates carrying an incapacitated climber down from
       * above the ceiling. No sourced success rate exists for K2. Kept low, and
       * only available below Camp 3, because everything above is documented as
       * human-powered and the record is that nobody gets carried down from 8000 m. */
      var pHelp = st.pos.altM < CAMPS.C3.altM ? 0.02 * dtH : 0;
      if (rng.next() < pHelp) {
        st.ended = true; st.outcome = 'assisted';
        pushEvent(game, 'assisted', 'Other climbers got you down to Base Camp. Expedition over.');
        return;
      }
      /* Otherwise the model keeps running and the cold, the thirst or the
       * altitude finishes it. Nothing is scripted. */
    }
  }

  /* ------------------------------------------------------------------ *
   * 15. Other teams, queues, and the fixing team                       *
   * ------------------------------------------------------------------ */

  function initOthers(game) {
    var st = game.state, rng = game.rngOthers;
    /* SOURCED: 20-30 climbers from separate expeditions converged on 1 Aug 2008. */
    var total = Math.round(rng.range(OTHERS_PUSH_MIN, OTHERS_PUSH_MAX));
    st.others.climbersOnMountain = total;
    /* SOURCED: 6-8 tents maximum per camp per operator, so a mountain carrying
     * 20-30 climbers is 3-4 operators. teamsOnRoute is that quotient. */
    st.others.teamsOnRoute = Math.max(1, Math.round(total / CHIMNEY_TEAM_SIZE));
    st.others.pushes = [];

    /* Other teams push in the weather windows the generator has already fixed
     * for this season. That is the sourced mechanism for crowding: window
     * scarcity, not bad luck. */
    var summary = game.gen && has(game.gen, 'seasonSummary') ? game.gen.seasonSummary() : null;
    var windows = (summary && summary.windowDays) || [];
    var i, w;
    for (i = 0; i < windows.length; i++) {
      w = windows[i];
      /* Departure from Camp 4 in the sourced 22:00-02:00 band, on the first
       * night of the window that is long enough for the round trip. */
      var t0 = w[0];
      var day = Math.floor(t0 / 24);
      var departHour = rng.range(22, 26);       /* 22:00 to 02:00 */
      var departT = day * 24 + departHour;
      if (departT < t0 - 6) departT += 24;
      /* The whole mountain goes when there is only one window. Later windows get
       * whoever is left. */
      var share = windows.length === 1 ? 1 : (i === 0 ? 0.6 : 0.4 / Math.max(1, windows.length - 1));
      var n = Math.round(total * share);
      if (n > 0) st.others.pushes.push({ departT: departT, n: n });
    }
  }

  /* Where the other climbers are at time t, and therefore how many are ahead of
   * the player on the segment he is standing on. Their progress uses the same
   * reference-climber speed profile as everything else, so the queue is not a
   * separate invented timetable. */
  function updateQueues(game) {
    var st = game.state, q = {}, i, j, p, seg, tRel, cum, prevCum;
    /* Cumulative reference hours from Camp 4 to the top of each segment above it. */
    if (!game._refHours) {
      game._refHours = [];
      var acc = 0;
      for (j = 0; j < SEGS.length; j++) {
        seg = SEGS[j];
        var ceil = terrainPathCeilMh(seg, false) * refDegradation(segMidAltM(seg));
        var h = num(seg.length_m, 0) / Math.max(1e-6, ceil);
        game._refHours.push({ id: seg.id, from: acc, to: acc + h });
        acc += h;
      }
    }
    var c4 = CAMPS.C4 ? CAMPS.C4.segIndex : 9;
    var base = game._refHours[c4] ? game._refHours[c4].from : 0;
    for (i = 0; i < st.others.pushes.length; i++) {
      p = st.others.pushes[i];
      tRel = st.t - p.departT;
      if (tRel < -2 || tRel > 40) continue;
      /* Climbers in a push are spread over a couple of hours of departure. */
      for (j = c4; j < SEGS.length; j++) {
        var seh = game._refHours[j];
        var a = base + (seh.from - base), bnd = base + (seh.to - base);
        var occupied = tRel >= (a - base) - 1 && tRel <= (bnd - base) + 1;
        if (occupied) {
          q[SEGS[j].id] = (q[SEGS[j].id] || 0) + p.n;
        }
      }
    }
    /* Below Camp 4 traffic is diffuse - load carries and rotations - and the one
     * sourced throughput constraint is House's Chimney. ASSUMPTION E9: a tenth
     * of the mountain's climbers are on the C1-C2 ground on any given day during
     * the sourced climbing-days window (expedition days 12-43). */
    var day = st.clock.day;
    if (day >= 12 && day <= 43) {
      var diffuse = Math.max(0, Math.round(st.others.climbersOnMountain * 0.1));
      var lower = ['spur_base', 'c1', 'buttress', 'houses_chimney', 'c2', 'black_pyramid'];
      for (i = 0; i < lower.length; i++) {
        q[lower[i]] = (q[lower[i]] || 0) + Math.round(diffuse / lower.length);
      }
    }
    st.others.queueAtSegment = q;
    var here = num(q[st.pos.segmentId], 0);
    if (here > st.stats.highestQueueSeen) st.stats.highestQueueSeen = here;
    return q;
  }

  function queueHere(game) {
    return num(game.state.others.queueAtSegment[game.state.pos.segmentId], 0);
  }

  /* Queue delay in hours for traversing this segment with n climbers ahead. */
  function queueDelayH(seg, n) {
    if (!(n > 0)) return 0;
    return n / queueThroughputPerH(seg);
  }

  function stepFixingTeam(game, dtH, obs) {
    mods();
    var st = game.state, fr = st.fixedRope;
    if (fr.highestAltM >= SUMMIT_M) { fr.teamProgressRate = 0; return; }
    var windMs = num(dig(obs, 'windMs', null), 0);
    var snow = num(dig(obs, 'snowfallCmH', null), 0);
    var storm = !!dig(obs, 'isStorm', false);
    var sunUp = true;
    if (Hazard && has(Hazard, 'daylight')) {
      var dl = Hazard.daylight(st.clock, fr.highestAltM);
      sunUp = !!(dl && dl.sunUp);
    }
    /* SOURCED: "Rockfall, high runds, rain and snow repeatedly halted work" in
     * 2025. The gate uses the sourced 60 kph hazard wind. */
    var workable = sunUp && !storm && windMs < WIND_HAZARD_MS && snow < 1;
    if (!workable) { fr.teamProgressRate = 0; return; }
    var rate = fr.highestAltM >= 7000 ? FIX_RATE_HIGH_MH : FIX_RATE_LOW_MH;
    fr.teamProgressRate = rate;
    /* The 2008 shortfall: rope runs out before the traverse above the Bottleneck. */
    var bnTop = SEG_BY_ID.bottleneck ? num(SEG_BY_ID.bottleneck.alt_to, 8300) : 8300;
    if (fr.highestAltM >= bnTop && fr.ropeShortfall && st.t < num(fr.shortfallUntilT, 0)) {
      fr.teamProgressRate = 0;
      return;
    }
    fr.highestAltM = Math.min(SUMMIT_M, fr.highestAltM + rate * dtH);
    if (fr.highestAltM >= bnTop && !fr.shortfallRolled) {
      fr.shortfallRolled = true;
      if (game.rngOthers.next() < FIX_ROPE_SHORTFALL_P) {
        fr.ropeShortfall = true;
        fr.shortfallUntilT = st.t + FIX_ROPE_SHORTFALL_DELAY_H;
        pushEvent(game, 'rope_shortfall', 'Word comes down that the fixing team has run out of rope '
          + 'below the traverse above the Bottleneck. Exactly the 2008 failure. Lines above ' +
          Math.round(bnTop) + ' m will not be in for another ' + FIX_ROPE_SHORTFALL_DELAY_H + ' h.');
      }
    }
    if (!fr.announced) fr.announced = {};
    var k, c;
    for (k in CAMPS) {
      if (!Object.prototype.hasOwnProperty.call(CAMPS, k)) continue;
      c = CAMPS[k];
      if (k !== 'BC' && fr.highestAltM >= c.altM && !fr.announced[k]) {
        fr.announced[k] = true;
        pushEvent(game, 'rope_progress', 'The fixing team has the line in to ' + k + ' at '
          + Math.round(c.altM) + ' m.');
      }
    }
    if (fr.highestAltM >= SUMMIT_M && !fr.announced.summit) {
      fr.announced.summit = true;
      pushEvent(game, 'rope_progress', 'The route is fixed to the summit.');
    }
  }

  /* ------------------------------------------------------------------ *
   * 16. Movement                                                       *
   * ------------------------------------------------------------------ */

  var CRAWL_FACTOR = 0.25;

  function currentSeg(st) { return SEG_BY_ID[st.pos.segmentId] || SEGS[0]; }

  function movementSpeed(game, descending, obs) {
    mods();
    var st = game.state, seg = currentSeg(st), altM = st.pos.altM;
    var flow = st.o2.maskOn ? clamp(num(st.o2.flowLmin, 0), 0, O2_MAX_LMIN) : 0;
    var physCeil = physPathCeilMh(seg, altM, flow, st.body.acclim, st.body.weightKg);
    var terrCeil = terrainPathCeilMh(seg, descending);
    var base = Math.min(physCeil, terrCeil);
    var lp = loadPenalty(altM, st.carried.massKg, st.body.weightKg, flow, st.body.acclim);
    var cog = num(st.cognition, 1);
    var wx = weatherSpeedFactor(obs, st.clock, altM);
    var extra = num(st.dehydrationFactor, 1) * num(st.energyFactor, 1);
    /* ASSUMPTION: a climber who cannot walk still descends at a quarter speed.
     * No source quantifies a crawl; the sourced fact is only that it happens
     * (van Rooijen "crawled into Camp III" after two nights out at 8000 m). */
    if (st.incapacitated && descending) extra *= CRAWL_FACTOR;
    var v = base * lp * cog * wx * extra;
    return {
      pathMh: Math.max(0, v),
      physCeilMh: physCeil, terrCeilMh: terrCeil,
      loadPenalty: lp, cognition: cog, weather: wx, other: extra
    };
  }

  /* What, if anything, stops upward movement: the segment you are standing on if
   * its line is not in, or the one you are about to step onto if you are already
   * at the top of this one. Without the second case a climber standing at the top
   * of the glacier at 5300 m would find both move_up and lead_unfixed refused,
   * which is how you get a policy that never leaves the Godwin-Austen. */
  function blockedAbove(st) {
    var seg = SEG_BY_ID[st.pos.segmentId] || SEGS[0];
    var rs = ropeStateHere(st, seg);
    if (rs.leading || rs.cut) return { seg: seg, rope: rs };
    if (st.pos.progressFrac >= 0.999) {
      var i = SEG_INDEX[st.pos.segmentId];
      if (i < SEGS.length - 1) {
        var nxt = SEGS[i + 1], nrs = ropeStateHere(st, nxt);
        if (nrs.leading || nrs.cut) return { seg: nxt, rope: nrs };
      }
    }
    return null;
  }

  function ropeStateHere(st, seg) {
    var fixedByRoute = !!seg.fixed_rope;
    var top = num(seg.alt_to, 0);
    var present = fixedByRoute && st.fixedRope.highestAltM >= top;
    var cut = st.fixedRope.cutAboveM !== null && num(seg.alt_from, 0) >= st.fixedRope.cutAboveM;
    return {
      routeIsFixed: fixedByRoute,
      present: present && !cut,
      cut: cut,
      leading: fixedByRoute && !present && !cut
    };
  }

  /* Advance position along the current segment. Returns metres of path covered. */
  function advance(game, dtH, descending, obs, noLeadCross) {
    var st = game.state, seg = currentSeg(st);
    var sp = movementSpeed(game, descending, obs);
    var q = queueHere(game);
    var L = Math.max(1, num(seg.length_m, 1));
    /* Queueing. The sourced quantity is a CLEARANCE TIME for a whole segment
     * ("2 h for a queue to clear" at House's Chimney), so it is applied as extra
     * time spread over the whole segment rather than as a block on every tick:
     * a segment that would take T hours alone takes T + Q with a queue in front
     * of you. The climber therefore spends longer inside the segment, and every
     * one of those extra hours is integrated against the segment's hazards -
     * which is the entire mechanism by which crowding killed people in 2008 on a
     * day that was clear, calm and windless. */
    var Tfree = sp.pathMh > 1e-6 ? L / sp.pathMh : Infinity;
    var Q = queueDelayH(seg, q);
    var qFactor = (Q > 0 && isFinite(Tfree)) ? Tfree / (Tfree + Q) : 1;
    var movingH = dtH * qFactor;
    var delayH = dtH - movingH;
    var pathM = sp.pathMh * movingH;
    var dFrac = pathM / L;
    st.pos.progressFrac += descending ? -dFrac : dFrac;
    var moved = 0;
    /* Segment transitions. */
    while (st.pos.progressFrac >= 1 && !descending) {
      var i = SEG_INDEX[st.pos.segmentId];
      if (i >= SEGS.length - 1) { st.pos.progressFrac = 1; break; }
      /* A climber who is not deliberately leading does not step off the end of
       * the fixed line. Stop at the top of this segment instead. */
      if (noLeadCross) {
        var nxt = SEGS[i + 1], nrs = ropeStateHere(st, nxt);
        if (nrs.leading || nrs.cut) { st.pos.progressFrac = 1; break; }
      }
      st.pos.progressFrac -= 1;
      st.pos.segmentId = SEGS[i + 1].id;
      var nl = Math.max(1, num(SEGS[i + 1].length_m, 1));
      st.pos.progressFrac = st.pos.progressFrac * L / nl;
      L = nl;
      moved++;
      if (moved > 20) break;
    }
    while (st.pos.progressFrac <= 0 && descending) {
      var j = SEG_INDEX[st.pos.segmentId];
      if (j <= 0) { st.pos.progressFrac = 0; break; }
      var pl = Math.max(1, num(SEGS[j - 1].length_m, 1));
      st.pos.segmentId = SEGS[j - 1].id;
      st.pos.progressFrac = 1 + st.pos.progressFrac * L / pl;
      L = pl;
      moved++;
      if (moved > 20) break;
    }
    st.pos.progressFrac = clamp01(st.pos.progressFrac);
    st.pos.altM = altFromPos(st.pos);
    st.stats.hoursMoving += movingH;
    if (delayH > 0) st.stats.queueHours = num(st.stats.queueHours, 0) + delayH;
    return { pathM: pathM, speed: sp, queue: q, delayH: delayH, movingH: movingH };
  }

  /* ------------------------------------------------------------------ *
   * 17. The core tick                                                  *
   *                                                                    *
   * Hazard exposure integrates over the ACTUAL hours spent, so a slow    *
   * climber is genuinely in more danger. Nothing anywhere in this file    *
   * scales a hazard by "how far through the route" or "how late it is";   *
   * lateness only ever enters through time, darkness and weather, which   *
   * is why the mortality gradient against summit time is emergent.        *
   * ------------------------------------------------------------------ */

  var SUBSTEP_LOW_H = 1.0;
  var SUBSTEP_DEATHZONE_H = 0.25;   /* sub-hourly on summit day, per the spec */

  function subStepH(st) {
    return st.pos.altM >= 8000 ? SUBSTEP_DEATHZONE_H : SUBSTEP_LOW_H;
  }

  /* Falls happen to a climber who is climbing. A climber sitting at a tent
   * platform, melting snow or waiting for the fixing team is not on the sharp
   * end, so the fall and lead-fall channels are gated on movement. Everything
   * that comes TO you - serac, avalanche, rockfall, cornice - is not gated,
   * because the record is unambiguous that those kill people who are standing
   * still (Iftikhar Hussain Sadpara was clipped in when the slide took him).
   * Crevasses are in the movement set for the same reason: route.json puts the
   * crevasse rate on the Godwin-Austen glacier, which Base Camp sits on, and
   * nobody has ever fallen into a crevasse while sitting in a mess tent. */
  var MOVING_ONLY_HAZARDS = { fall: 1, lead_fall: 1, navigation: 1, gear_failure: 1, crevasse: 1 };

  function rollHazards(game, dtH, obs, moving) {
    mods();
    var st = game.state, seg = currentSeg(st);
    if (!Hazard) return;
    var hz = hazardsNow(game, seg, obs);
    if (!moving) {
      hz = hz.filter(function (h) { return !MOVING_ONLY_HAZARDS[h.kind]; });
    }
    /* Time under the serac, weighted by the segment's own serac_exposure. This
     * is the single accumulator the after-action report leans on. */
    st.stats.hoursUnderSeracByExposure += dtH * num(seg.serac_exposure, 0);
    var fired = Hazard.rollExposure(K2.rng, hz, dtH) || [];
    var i, ev, out;
    for (i = 0; i < fired.length; i++) {
      ev = fired[i];
      out = Hazard.consequence(K2.rng, ev, { segment: seg, state: st, obs: obs, clock: st.clock });
      if (!out) continue;
      if (out.ropesCut) {
        /* SOURCED: on 1 Aug 2008 the serac cut every fixed line in the
         * Bottleneck and the traverse became undescendable in the dark. */
        st.fixedRope.cutAboveM = num(SEG_BY_ID.bottleneck && SEG_BY_ID.bottleneck.alt_from, 8200);
      }
      if (out.injury && out.injury !== 'none') st.body.injury = out.injury;
      pushEvent(game, ev.kind, out.description, {
        severity: out.severity, injury: out.injury, rescuePossible: out.rescuePossible
      });
      if (out.dead) {
        kill(game, ev.kind, out.description);
        return;
      }
      if (ev.kind === 'serac') st.stats.seracEventsSurvived++;
    }
  }

  /* One sub-step of simulated time. `activity` drives exertion, heat balance and
   * whether position advances. */
  function subStep(game, dtH, activity, opts) {
    var st = game.state;
    if (st.body.dead || st.ended) return null;
    opts = opts || {};
    var obs = obsAt(game, st.pos.altM, st.t);
    st.weather = obs;
    updateQueues(game);
    stepFixingTeam(game, dtH, obs);

    var mv = null;
    if (activity === 'climb' || activity === 'descend') {
      applyPhysiology(game, dtH, activity, obs);
      mv = advance(game, dtH, activity === 'descend', obs, !!(opts && opts.noLeadCross));
      obs = obsAt(game, st.pos.altM, st.t);   /* the climber has moved; re-read */
      st.weather = obs;
    } else {
      applyPhysiology(game, dtH, activity, obs);
      if (activity === 'sleep') st.stats.hoursSleeping += dtH;
      else if (activity === 'rest' || activity === 'wait') st.stats.hoursResting += dtH;
    }

    /* Consumption of carried water for the drink model happens in the actions;
     * here only the trailing-24 h intake window is aged out. */
    ageIntakeWindow(game, dtH);

    /* Tent survival while the shelter is up and the wind is on it. */
    if (st.shelter.kind === 'tent' && Hazard && has(Hazard, 'tentSurvival')) {
      var tent = st.shelter.tentItem || null;
      var ts = Hazard.tentSurvival(K2.rng, tent, num(dig(obs, 'gustMs', null), 0), dtH,
        { altM: st.pos.altM, tempC: num(dig(obs, 'tempC', null), -20),
          snowfallCmH: num(dig(obs, 'snowfallCmH', null), 0) });
      if (ts && ts.destroyed) {
        st.shelter.kind = 'none'; st.shelter.quality = 0;
        var camp = campHere(st.pos);
        if (camp && st.camps[camp]) { st.camps[camp].pitched = false; st.camps[camp].tent = null; }
        pushEvent(game, 'tent_destroyed', 'The tent has gone. Gust ' + r1(num(dig(obs, 'gustMs', null), 0))
          + ' m/s. The sourced answer to a destroyed tent above the snowline is a snow cave: 0 C inside '
          + 'at -40 C outside, three to four hours to dig.');
      } else if (ts && ts.buried) {
        pushEvent(game, 'tent_buried', 'Spindrift has half-buried the tent. Dig it out or the '
          + 'ventilation closes.');
      }
    }

    rollHazards(game, dtH, obs, activity === 'climb' || activity === 'descend');
    st.t += dtH;
    st.clock = clockFromT(st.t);
    resolveSurvival(game, dtH, obs);

    if (!st.body.dead && st.t >= SEASON_HOURS && !st.ended) {
      st.ended = true;
      st.outcome = st.body.summited ? 'summited_season_end' : 'season_end';
      pushEvent(game, 'season_end', 'It is 31 August. The season is over.');
    }
    return { obs: obs, move: mv };
  }

  /* Trailing-24 h intake window, so body.hydrationL means what K2.Atmos thinks
   * it means. */
  function ageIntakeWindow(game, dtH) {
    var st = game.state, b = st.body;
    var decay = Math.exp(-dtH / 24);
    b.hydrationL = b.hydrationL * decay;
    st.intakeKcalPerDay = num(st.intakeKcalPerDay, 0) * decay;
  }

  function runFor(game, hours, activity, opts) {
    var st = game.state, remaining = Math.max(0, hours), res = [];
    var guard = 0;
    while (remaining > 1e-6 && !st.body.dead && !st.ended && guard++ < 20000) {
      var dt = Math.min(remaining, subStepH(st));
      var r = subStep(game, dt, activity, opts);
      if (!r) break;
      res.push(r);
      remaining -= dt;
      if (opts && typeof opts.stop === 'function' && opts.stop(game, r)) break;
    }
    return res;
  }

  /* ------------------------------------------------------------------ *
   * 18. Action list                                                    *
   * ------------------------------------------------------------------ */

  function segRiskFor(game, hours, moving) {
    var st = game.state, seg = currentSeg(st);
    var obs = st.weather || obsAt(game, st.pos.altM, st.t);
    var hz = hazardsNow(game, seg, obs);
    if (moving === false) hz = hz.filter(function (h) { return !MOVING_ONLY_HAZARDS[h.kind]; });
    return riskProfile(hz, Math.max(0.01, hours));
  }

  function estimateHours(game, descending) {
    var st = game.state, seg = currentSeg(st);
    var obs = st.weather || obsAt(game, st.pos.altM, st.t);
    var sp = movementSpeed(game, descending, obs);
    var L = Math.max(1, num(seg.length_m, 1));
    var remain = descending ? st.pos.progressFrac * L : (1 - st.pos.progressFrac) * L;
    if (!(sp.pathMh > 0.01)) return Infinity;
    return remain / sp.pathMh + queueDelayH(seg, queueHere(game));
  }

  function bottleHoursLeft(st) {
    var l = 0, i;
    for (i = 0; i < st.o2.bottles.length; i++) if (st.o2.bottles[i].at === 'carried') l += st.o2.bottles[i].litres;
    var f = Math.max(0.01, num(st.o2.flowLmin, 0));
    return { litres: l, hours: l / (60 * f) };
  }

  function tentInCarried(st) {
    for (var i = 0; i < st.carried.items.length; i++) if (st.carried.items[i].kind === 'tent') return st.carried.items[i];
    return null;
  }

  function ambientTempC(game) {
    var obs = game.state.weather || obsAt(game, game.state.pos.altM, game.state.t);
    return num(dig(obs, 'tempC', null), -20);
  }

  function buildActions(game) {
    mods();
    var st = game.state, out = [], seg = currentSeg(st);
    var obs = st.weather || obsAt(game, st.pos.altM, st.t);
    var camp = campHere(st.pos);
    var rope = ropeStateHere(st, seg);
    var q = queueHere(game);
    var atSummit = SEG_INDEX[st.pos.segmentId] === SEGS.length - 1 && st.pos.progressFrac >= 1;
    var atBC = camp === 'BC';

    var MOVING_ACTIONS = { move_up: 1, move_down: 1, lead_unfixed: 1 };
    function add(id, label, hours, enabled, why, riskOverride) {
      var prof = segRiskFor(game, Math.max(0.05, num(hours, 0.05)), !!MOVING_ACTIONS[id]);
      out.push({
        id: id, label: label,
        hours: (hours === Infinity ? null : r2(hours)),
        enabled: !!enabled,
        why: enabled ? '' : (why || ''),
        risk: riskOverride || riskLabel(prof.pDeath),
        pDeath: r3(prof.pDeath), pAnyEvent: r3(prof.pAnyEvent)
      });
    }

    if (st.ended || st.body.dead) {
      out.push({ id: 'none', label: 'The expedition is over.', hours: 0, enabled: false,
                 why: st.body.dead ? 'You are dead.' : 'The expedition has ended.', risk: 'low' });
      return out;
    }

    /* --- move up ------------------------------------------------------- */
    var upH = estimateHours(game, false);
    var blocked = blockedAbove(st);
    var upWhy = '', upOk = true;
    if (atSummit) { upOk = false; upWhy = 'You are on the summit of K2. There is nothing above you.'; }
    else if (st.incapacitated) { upOk = false; upWhy = 'You cannot move under your own power.'; }
    else if (blocked && blocked.rope.cut) {
      upOk = false;
      upWhy = 'The fixed line above ' + Math.round(st.fixedRope.cutAboveM) + ' m has been cut. '
        + 'You can lead it or you can go down.';
    } else if (blocked) {
      upOk = false;
      upWhy = 'The fixing team has only reached ' + Math.round(st.fixedRope.highestAltM) + ' m and '
        + blocked.seg.name + ' tops out at ' + Math.round(num(blocked.seg.alt_to, 0)) + ' m. '
        + 'Wait for the line, or lead it.';
    } else if (!(upH < 1e9)) { upOk = false; upWhy = 'You are not moving at all in this weather.'; }
    add('move_up', 'Climb up: ' + seg.name + (q > 0 ? ' (' + q + ' ahead)' : ''), upH, upOk, upWhy);

    /* --- move down ---------------------------------------------------- */
    var dnH = estimateHours(game, true);
    /* Descending is never refused - not for want of a rope, and not for being
     * unable to walk. On 1 August 2008 the survivors came down the Traverse and
     * the Bottleneck unroped in the dark because the alternative was to stay
     * there, and van Rooijen finished his descent by crawling into Camp III. An
     * incapacitated climber goes down at a crawl (see CRAWL_FACTOR), which is
     * slow enough to be usually fatal and fast enough not to be a scripted
     * death. */
    var dnOk = !atBC;
    add('move_down', 'Descend: ' + seg.name + (st.incapacitated ? ' (crawling)' : ''), dnH, dnOk,
      'You are at Base Camp. There is nowhere lower on this route.');

    /* --- lead unfixed ground ------------------------------------------ */
    /* The honest reason lead_unfixed is unavailable depends on WHY there is no
     * gap in the line: either the line is in, or this ground was never fixed in
     * the first place (route.json: the glacier is protected by a rope team, the
     * Shoulder by nothing at all, the summit snowfields by trail-breaking). */
    var aboveSeg = seg;
    if (st.pos.progressFrac >= 0.999 && SEG_INDEX[st.pos.segmentId] < SEGS.length - 1) {
      aboveSeg = SEGS[SEG_INDEX[st.pos.segmentId] + 1];
    }
    var leadWhy;
    if (atSummit) leadWhy = 'You are on the summit. There is nothing above you to lead.';
    else if (!aboveSeg.fixed_rope) {
      leadWhy = aboveSeg.name + ' is never fixed - route.json gives its protection as "'
        + aboveSeg.protection + '". You are already unroped on it; just move.';
    } else leadWhy = 'The line is already in on ' + aboveSeg.name + '.';
    add('lead_unfixed', 'Lead unfixed ground: ' + (blocked ? blocked.seg.name : aboveSeg.name), upH,
      !!blocked && !atSummit, leadWhy, 'extreme');

    /* --- wait for the fixing team ------------------------------------- */
    add('wait_for_fixing', 'Wait for the fixing team', 6, !!blocked && !blocked.rope.cut,
      (blocked && blocked.rope.cut)
        ? 'The line above you was cut, not left unfixed. Nobody is coming to replace it today.'
        : leadWhy);

    /* --- rest / sleep -------------------------------------------------- */
    add('rest', 'Rest one hour', 1, true, '');
    var sleepGain = st.pos.altM - num(st.body.sleepAltM, st.pos.altM);
    var sleepWhy = '';
    var sleepOk = true;
    if (st.pos.altM >= 8000 && st.shelter.kind === 'none') {
      /* Not disabled - it is legal and it is how people die. Labelled honestly. */
      sleepWhy = '';
    }
    add('sleep', 'Sleep' + (sleepGain > 500 ? ' (sleeping altitude up ' + Math.round(sleepGain)
      + ' m - past the 500 m/day limit)' : ''), 8, sleepOk, sleepWhy);

    /* --- water and fuel ------------------------------------------------ */
    var tempC = ambientTempC(game);
    var stoveTemp = st.shelter.kind !== 'none' && st.shelter.insideTempC !== null ? st.shelter.insideTempC : tempC;
    var stove = st.carried.items.filter(function (i) { return i && i.kind === 'stove'; })[0] || null;
    var fuelId = stove ? (stove.fuelId || 'white_gas') : null;
    /* Melt as much as the remaining fuel allows, up to 3 L. Offering a fixed 3 L
     * and refusing when the fuel is short would strand a climber who still had
     * enough gas for a litre - and a litre is the difference the 1986 group at
     * Camp IV did not have. */
    var wantL = Math.min(3, st.carried.fuelG / Math.max(1e-6, fuelGramsForWater(1, st.pos.altM)));
    wantL = Math.round(wantL * 100) / 100;
    var needG = fuelGramsForWater(wantL, st.pos.altM);
    var meltOk = true, meltWhy = '';
    if (!stove) { meltOk = false; meltWhy = 'You are not carrying a stove.'; }
    else if (wantL < 0.25) {
      meltOk = false;
      meltWhy = 'Only ' + Math.round(st.carried.fuelG) + ' g of fuel left, which will not make a '
        + 'quarter of a litre. About ' + Math.round(fuelGramsForWater(1, st.pos.altM))
        + ' g is needed per litre from -20 C snow.';
    } else if (!stoveWorks(fuelId, stoveTemp)) {
      meltOk = false;
      meltWhy = 'At ' + r1(stoveTemp) + ' C the canister will not vaporise: isobutane stops boiling at '
        + ISOBUTANE_C + ' C, propane at ' + PROPANE_C + ' C.';
    }
    add('melt_water', 'Melt ' + wantL + ' L of water (' + Math.round(needG) + ' g of fuel)',
      meltHours(wantL), meltOk, meltWhy);

    var drinkOk = st.carried.waterL > 0.05;
    add('drink', 'Drink 0.5 L', 0.1, drinkOk, 'You have no water. Melt some, or descend.');

    var appetite = appetiteFrac(st.pos.altM);
    var mealKcal = Math.round(TEE_MID * appetite / 3);
    var eatOk = st.carried.foodKcal > 50;
    add('eat', 'Eat (' + mealKcal + ' kcal, appetite ' + Math.round(appetite * 100) + ' % of need)',
      0.5, eatOk, 'You have no food left.');

    /* --- shelter ------------------------------------------------------- */
    var tent = tentInCarried(st);
    var platforms = camp && CAMPS[camp] ? CAMPS[camp].platforms : null;
    var pitchOk = !!tent && st.shelter.kind === 'none';
    var pitchWhy = '';
    if (!tent) pitchWhy = 'You are not carrying a tent.';
    else if (st.shelter.kind !== 'none') pitchWhy = 'You already have a shelter up.';
    else if (camp && platforms !== null && st.others.climbersOnMountain > 0
             && num(st.others.queueAtSegment[seg.id], 0) >= platforms * 1) {
      pitchOk = false;
      pitchWhy = camp + ' has ' + platforms + ' platforms and they are taken. Platform space, not tent '
        + 'strength, is the binding limit on the Abruzzi.';
    }
    add('pitch_tent', 'Pitch the tent', 1.0, pitchOk, pitchWhy);
    add('strike_tent', 'Strike the tent', 0.5, st.shelter.kind === 'tent',
      'There is no tent up.');

    var freshCm = num(dig(obs, 'freshSnowCm', null), 0);
    /* SOURCED: a cave needs 1.2-1.5 m of snow depth. Fresh snow alone is not the
     * same thing as a snow depth, so the terrain class carries the judgement:
     * the Shoulder and the summit snowfields are deep snow, everything else on
     * the Abruzzi is rock, mixed ground or bare ice. */
    var deepSnowTerrain = /snow/.test(String(seg.terrain || '')) && !/scree/.test(String(seg.terrain || ''));
    var cave = snowCaveSpec(1, deepSnowTerrain ? num(CAVE.depthM[1], 1.5) : 0.3);
    add('dig_snow_cave', 'Dig a snow cave (' + r1(cave.hoursToDig) + ' h, ' + CAVE.deltaC + ' K warmer inside)',
      cave.hoursToDig, cave.viable && st.shelter.kind === 'none',
      !cave.viable ? ('This ground is ' + seg.terrain + '. A cave needs ' + cave.requiredDepthM
        + ' m of snow depth and a 0.3 m roof.') : 'You already have a shelter up.');

    /* --- caches -------------------------------------------------------- */
    add('cache_load', 'Cache a load' + (camp ? ' at ' + camp : ''), 0.5,
      !!camp && camp !== 'BC' && st.carried.items.length > 1,
      camp ? 'You have nothing spare to leave.' : 'You are not at a camp.');
    var cacheHere = camp && camp !== 'BC' && st.caches[camp] && st.caches[camp].length;
    add('retrieve_cache', 'Retrieve the cache' + (camp ? ' at ' + camp : ''), 0.5, !!cacheHere,
      camp ? 'There is no cache at ' + camp + '.' : 'You are not at a camp.');

    /* --- oxygen -------------------------------------------------------- */
    var bh = bottleHoursLeft(st);
    add('mask_on', 'Put the mask on', 0.1, !st.o2.maskOn && bh.litres > 0,
      st.o2.maskOn ? 'The mask is already on.' : 'You have no gas on you.');
    add('mask_off', 'Take the mask off', 0.1, st.o2.maskOn, 'The mask is already off.');
    add('clear_mask', 'Clear ice from the mask', 0.05, st.o2.maskOn, 'The mask is off.');
    var flows = [0, 1, 2, 3, 4];
    for (var fi = 0; fi < flows.length; fi++) {
      var f = flows[fi];
      add('o2_flow_' + f, 'Set oxygen flow to ' + f + ' L/min'
        + (f > 0 ? ' (' + r1(o2BottleHours(f)) + ' h per bottle)' : ''),
        0.05, st.o2.flowLmin !== f && (f === 0 || bh.litres > 0),
        st.o2.flowLmin === f ? 'Already at ' + f + ' L/min.' : 'You have no gas on you.');
    }
    add('carry_bottle', 'Take a bottle from the cache here', 0.1,
      !!camp && st.o2.bottles.some(function (b) { return b.at === camp && b.litres > 0; }),
      camp ? 'No full bottles cached at ' + camp + '.' : 'You are not at a camp.');
    add('cache_bottle', 'Leave a bottle here', 0.1,
      !!camp && st.o2.bottles.some(function (b) { return b.at === 'carried'; }),
      camp ? 'You are not carrying a bottle.' : 'You are not at a camp.');

    /* --- drugs, all at the sourced WMS doses -------------------------- */
    add('take_dexamethasone', 'Take ' + DRUG_SPEC.dexamethasone.label + ' (every 6 h)', 0.05,
      !drugActive(st, 'dexamethasone'), 'Dexamethasone is already on board.');
    add('take_acetazolamide', 'Take ' + DRUG_SPEC.acetazolamide.label + ' (every 12 h)', 0.05,
      !drugActive(st, 'acetazolamide'), 'Acetazolamide is already on board.');
    add('take_nifedipine', 'Take ' + DRUG_SPEC.nifedipine.label + ' (every 12 h)', 0.05,
      !drugActive(st, 'nifedipine'), 'Nifedipine is already on board.');

    /* --- information and decisions ------------------------------------ */
    add('check_forecast', 'Read the forecast', 0.25, true, '');
    add('turn_around', 'Turn around', 0.05, !st.body.summited && !st.stats.turnedAround,
      st.body.summited ? 'You have already summited.' : 'You have already turned around.');

    var canFly = (Hazard && has(Hazard, 'rescueAvailable')) ? Hazard.rescueAvailable(st.pos.altM, obs) : false;
    var rescueWhy = '';
    if (!canFly) {
      var rd = (Hazard && has(Hazard, 'rescueDetail')) ? Hazard.rescueDetail(st.pos.altM, obs) : null;
      rescueWhy = rd ? rd.reason : 'No helicopter can reach ' + Math.round(st.pos.altM) + ' m.';
    }
    add('call_rescue', 'Call for rescue', 0.25, canFly, rescueWhy);

    var depotHas = num(dig(st, 'bcDepot.foodKcal', 0), 0) > 50 || num(dig(st, 'bcDepot.fuelG', 0), 0) > 10;
    add('restock', 'Restock a ' + RATION_DAYS + '-day ration from the Base Camp depot', 0.5,
      atBC && depotHas, atBC ? 'The Base Camp depot is empty.' : 'The depot is at Base Camp.');

    add('end_expedition', 'End the expedition and walk out', 0.5, atBC,
      'You have to be at Base Camp to leave.');

    return out;
  }

  /* ------------------------------------------------------------------ *
   * 19. perform()                                                      *
   * ------------------------------------------------------------------ */

  function findAction(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function drink(game, litres) {
    var st = game.state, take = Math.min(num(litres, 0.5), st.carried.waterL);
    st.carried.waterL -= take;
    st.body.hydrationL += take;
    st.body.waterDeficitL = Math.max(0, st.body.waterDeficitL - take);
    st.stats.litresDrunk += take;
    st.carried.massKg = carriedMassKg(st);
    return take;
  }

  function eat(game) {
    var st = game.state;
    var appetite = appetiteFrac(st.pos.altM);
    var kcal = Math.min(st.carried.foodKcal, TEE_MID * appetite / 3);
    st.carried.foodKcal -= kcal;
    /* The reserve is a store, not a bucket you can overfill: it is capped at the
     * mobilisable-fat figure it was derived from. */
    st.body.energyKcal = Math.min(START_ENERGY_KCAL, st.body.energyKcal + kcal);
    st.intakeKcalPerDay = num(st.intakeKcalPerDay, 0) + kcal;
    st.carried.massKg = carriedMassKg(st);
    return kcal;
  }

  function noteSummit(game) {
    var st = game.state;
    if (st.body.summited) return;
    st.body.summited = true;
    st.body.summitT = st.t;
    st.body.summitHour = st.clock.hour;
    pushEvent(game, 'summit', 'Summit of K2, 8611 m, at ' + hhmm(st.clock.hour) + ' on ' + st.clock.dateStr
      + '. Fifty-six per cent of deaths above 8000 m happen on the descent. Survivors on Everest '
      + 'summited a median 09:00-09:59; non-survivors 13:00-13:59.',
      { summitHour: st.clock.hour });
  }

  function perform(game, actionId, opts) {
    mods();
    opts = opts || {};
    var st = game.state;
    game._events = []; game._log = [];
    if (st.ended || st.body.dead) {
      return { events: [], log: ['The expedition is over.'], dead: st.body.dead, ended: true };
    }
    var acts = buildActions(game);
    var a = findAction(acts, actionId);
    if (!a) {
      return { events: [], log: ['Unknown action: ' + actionId], dead: false, ended: false, rejected: true };
    }
    if (!a.enabled && !opts.force) {
      return { events: [], log: [a.why || 'That is not possible.'], dead: false, ended: false,
               rejected: true, why: a.why };
    }
    var seg = currentSeg(st);

    switch (actionId) {

      case 'move_up':
      case 'lead_unfixed': {
        var leading = actionId === 'lead_unfixed';
        if (leading) {
          st.unclipped = true;
          pushEvent(game, 'decision_lead', 'You start leading ' + seg.name + ' with no fixed line. '
            + 'Nothing to clip, ' + seg.slope_deg + ' degrees, ' + seg.terrain + '.',
            { decision: true });
        }
        var target = num(opts.hours, null);
        var budget = target !== null ? target : Math.min(num(a.hours, 8) + 0.5, num(opts.maxHours, 12));
        var startSeg = st.pos.segmentId, startAlt = st.pos.altM;
        runFor(game, budget, 'climb', {
          noLeadCross: !leading,
          stop: function (g) {
            var s = g.state;
            if (SEG_INDEX[s.pos.segmentId] === SEGS.length - 1 && s.pos.progressFrac >= 1) return true;
            if (target === null && s.pos.segmentId !== startSeg) return true;
            /* stop at the top of a segment whose line is not in yet */
            var cs = currentSeg(s), rs = ropeStateHere(s, cs);
            if (!leading && (rs.leading || rs.cut)) return true;
            return false;
          }
        });
        if (leading) {
          st.unclipped = false;
          st.stats.ledUnfixedH += Math.max(0, st.t - num(st.lastLeadStartT, st.t));
        }
        if (SEG_INDEX[st.pos.segmentId] === SEGS.length - 1 && st.pos.progressFrac >= 1) noteSummit(game);
        if (st.pos.altM > startAlt + 1) {
          var camp = campHere(st.pos);
          if (camp && camp !== 'BC') pushEvent(game, 'arrive_camp', 'You are at ' + camp + ', '
            + Math.round(CAMPS[camp].altM) + ' m.');
        }
        break;
      }

      case 'move_down': {
        var tgt = num(opts.hours, null);
        var bud = tgt !== null ? tgt : Math.min(num(a.hours, 8) + 0.5, num(opts.maxHours, 12));
        var seg0 = st.pos.segmentId;
        runFor(game, bud, 'descend', {
          stop: function (g) {
            var s = g.state;
            if (s.pos.segmentId === SEGS[0].id && s.pos.progressFrac <= 0) return true;
            if (tgt === null && s.pos.segmentId !== seg0) return true;
            return false;
          }
        });
        var c2 = campHere(st.pos);
        if (c2) pushEvent(game, 'arrive_camp', 'You are at ' + c2 + ', ' + Math.round(CAMPS[c2].altM) + ' m.');
        break;
      }

      case 'rest':
        runFor(game, num(opts.hours, 1), 'rest');
        break;

      case 'wait_for_fixing': {
        var blk = blockedAbove(st);
        var top = num((blk ? blk.seg : seg).alt_to, 0);
        pushEvent(game, 'decision_wait', 'You sit and wait for the line. The fixing team is at '
          + Math.round(st.fixedRope.highestAltM) + ' m and needs to reach ' + Math.round(top) + ' m.',
          { decision: true });
        runFor(game, num(opts.hours, 6), 'wait', {
          stop: function (g) { return g.state.fixedRope.highestAltM >= top; }
        });
        break;
      }

      case 'sleep': {
        var hrs = num(opts.hours, 8);
        var prevSleepAlt = num(st.body.sleepAltM, st.pos.altM);
        var daysSince = Math.max(0.5, (st.t - num(st.body.lastSleepT, 0)) / 24);
        var gain = (st.pos.altM - prevSleepAlt) / daysSince;
        st.body.sleepAltM = st.pos.altM;
        st.body.sleepAltGainMPerDay = gain;
        st.body.lastSleepT = st.t;
        if (gain > 500) {
          pushEvent(game, 'decision_sleep_gain', 'You are sleeping ' + Math.round(gain) + ' m/day higher '
            + 'than your last night. The Wilderness Medical Society limit above 3000 m is 500 m/day. '
            + 'Acclimatisation will go backwards and the AMS, HACE and HAPE hazards all rise.',
            { decision: true, gain: gain });
        }
        if (st.shelter.kind === 'none') {
          st.stats.nightsOutNoShelter++;
          pushEvent(game, 'bivouac', 'An open bivouac at ' + Math.round(st.pos.altM) + ' m with no shelter.',
            { decision: true });
        }
        runFor(game, hrs, 'sleep');
        break;
      }

      case 'melt_water': {
        var perL = fuelGramsForWater(1, st.pos.altM);
        var L = Math.min(num(opts.litres, 3), st.carried.fuelG / Math.max(1e-6, perL));
        var g = fuelGramsForWater(L, st.pos.altM);
        if (g > st.carried.fuelG) { L = L * st.carried.fuelG / g; g = st.carried.fuelG; }
        var h = meltHours(L);
        runFor(game, h, 'melt');
        if (!st.body.dead) {
          st.carried.fuelG -= g;
          st.carried.waterL += L;
          st.stats.litresMelted += L;
          st.stats.hoursMelting += h;
          st.carried.massKg = carriedMassKg(st);
          var bp = (Gear && has(Gear, 'boilingPointC')) ? Gear.boilingPointC(st.pos.altM) : null;
          pushEvent(game, 'melt', r1(L) + ' L melted for ' + Math.round(g) + ' g of fuel'
            + (bp !== null ? ', boiling at ' + r1(bp) + ' C - hot enough to rehydrate food, not to '
              + 'sterilise it' : '') + '.');
        }
        break;
      }

      case 'drink': {
        var got = drink(game, num(opts.litres, 0.5));
        runFor(game, 0.1, 'rest');
        pushEvent(game, 'drink', r1(got) + ' L. Deficit now ' + r1(st.body.waterDeficitL) + ' L.');
        break;
      }

      case 'eat': {
        var kc = eat(game);
        runFor(game, 0.5, 'chores');
        pushEvent(game, 'eat', Math.round(kc) + ' kcal against a daily expenditure of '
          + Math.round(TEE_MID) + '. Anorexia above 5000 m is near universal.');
        break;
      }

      case 'pitch_tent': {
        var tent = tentInCarried(st);
        runFor(game, 1.0, 'chores');
        if (!st.body.dead) {
          st.shelter.kind = 'tent'; st.shelter.quality = 1; st.shelter.tentItem = tent;
          var cp = campHere(st.pos);
          if (cp && st.camps[cp]) { st.camps[cp].pitched = true; st.camps[cp].tent = tent; }
          pushEvent(game, 'pitch', 'Tent up' + (tent ? ' (' + tent.name + ', ' + r1(itemMass(tent))
            + ' kg)' : '') + '.');
        }
        break;
      }

      case 'strike_tent':
        runFor(game, 0.5, 'chores');
        if (!st.body.dead) {
          st.shelter.kind = 'none'; st.shelter.quality = 0; st.shelter.tentItem = null;
          var cp2 = campHere(st.pos);
          if (cp2 && st.camps[cp2]) st.camps[cp2].pitched = false;
          pushEvent(game, 'strike', 'Tent down and packed.');
        }
        break;

      case 'dig_snow_cave': {
        var spec = snowCaveSpec(1, 1.5);
        runFor(game, spec.hoursToDig, 'dig');
        if (!st.body.dead) {
          st.shelter.kind = 'snowcave'; st.shelter.quality = 1;
          pushEvent(game, 'snowcave', 'A cave, 1.2 to 1.5 m into the slope with a 0.3 m roof. It will '
            + 'hold 0 C inside at -40 C outside. Scrape the ceiling before you sleep or the ventilation '
            + 'closes.');
        }
        break;
      }

      case 'cache_load': {
        var cp3 = campHere(st.pos);
        runFor(game, 0.5, 'chores');
        if (!st.body.dead && cp3 && cp3 !== 'BC') {
          var drop = [], keep = [], want = opts.itemIds || null, i;
          for (i = 0; i < st.carried.items.length; i++) {
            var it = st.carried.items[i];
            var take = want ? want.indexOf(it.id) >= 0 : (it.kind === 'tent' && drop.length === 0);
            (take ? drop : keep).push(it);
          }
          /* Consumables can be cached too - SOURCED practice is to leave what you
           * do not need for the next twelve hours at the high camp and pick it up
           * on the way down, which is the same logic as oxygen-bottle caching. */
          var dropFood = clamp(num(opts.foodKcal, 0), 0, st.carried.foodKcal);
          var dropFuel = clamp(num(opts.fuelG, 0), 0, st.carried.fuelG);
          var dropWater = clamp(num(opts.waterL, 0), 0, st.carried.waterL);
          st.carried.foodKcal -= dropFood;
          st.carried.fuelG -= dropFuel;
          st.carried.waterL -= dropWater;
          if (dropFood > 0 || dropFuel > 0 || dropWater > 0) {
            drop.push({ id: 'cached_consumables', name: 'cached food, fuel and water',
              kind: 'consumables', massKg: 0,
              foodKcal: dropFood, fuelG: dropFuel, waterL: dropWater });
          }
          st.caches[cp3] = (st.caches[cp3] || []).concat(drop);
          st.carried.items = keep;
          st.carried.massKg = carriedMassKg(st);
          pushEvent(game, 'cache', drop.length + ' item(s) cached at ' + cp3
            + (dropFood > 0 ? ' including ' + Math.round(dropFood) + ' kcal and '
               + Math.round(dropFuel) + ' g of fuel' : '')
            + '. Carrying ' + r1(st.carried.massKg) + ' kg.');
        }
        break;
      }

      case 'retrieve_cache': {
        var cp4 = campHere(st.pos);
        runFor(game, 0.5, 'chores');
        if (!st.body.dead && cp4 && st.caches[cp4] && st.caches[cp4].length) {
          var got = st.caches[cp4], back = [], ci;
          for (ci = 0; ci < got.length; ci++) {
            if (got[ci] && got[ci].kind === 'consumables') {
              st.carried.foodKcal += num(got[ci].foodKcal, 0);
              st.carried.fuelG += num(got[ci].fuelG, 0);
              st.carried.waterL += num(got[ci].waterL, 0);
            } else back.push(got[ci]);
          }
          st.carried.items = st.carried.items.concat(back);
          st.caches[cp4] = [];
          st.carried.massKg = carriedMassKg(st);
          pushEvent(game, 'retrieve', 'Cache at ' + cp4 + ' picked up. Carrying '
            + r1(st.carried.massKg) + ' kg.');
        }
        break;
      }

      case 'mask_on':
        st.o2.maskOn = true; st.o2.maskClearedAtT = st.t;
        if (st.o2.flowLmin <= 0) st.o2.flowLmin = 2;   /* SOURCED: 2 L/min in use on K2 */
        runFor(game, 0.1, 'chores');
        pushEvent(game, 'o2', 'Mask on at ' + st.o2.flowLmin + ' L/min. Clear the ice every 30 min.');
        break;

      case 'mask_off':
        st.o2.maskOn = false;
        runFor(game, 0.1, 'chores');
        pushEvent(game, 'o2', 'Mask off. Ambient PiO2 at ' + Math.round(st.pos.altM) + ' m is '
          + (Atmos && has(Atmos, 'pio2MmHg') ? r1(Atmos.pio2MmHg(st.pos.altM)) : '?') + ' mmHg.');
        break;

      case 'clear_mask':
        st.o2.maskClearedAtT = st.t;
        runFor(game, 0.05, 'chores');
        pushEvent(game, 'o2', 'Ice cleared from the mask.');
        break;

      case 'carry_bottle': {
        var cp5 = campHere(st.pos), moved = 0;
        for (var bi = 0; bi < st.o2.bottles.length && moved < 1; bi++) {
          if (st.o2.bottles[bi].at === cp5 && st.o2.bottles[bi].litres > 0) {
            st.o2.bottles[bi].at = 'carried'; moved++;
          }
        }
        st.carried.o2Bottles = st.o2.bottles.filter(function (b) { return b.at === 'carried'; }).length;
        st.carried.massKg = carriedMassKg(st);
        runFor(game, 0.1, 'chores');
        pushEvent(game, 'o2', moved + ' bottle picked up at ' + cp5 + ' (' + O2_BOTTLE_KG
          + ' kg, ' + O2_BOTTLE_L + ' L usable).');
        break;
      }

      case 'cache_bottle': {
        var cp6 = campHere(st.pos), m2 = 0;
        for (var bj = 0; bj < st.o2.bottles.length && m2 < 1; bj++) {
          if (st.o2.bottles[bj].at === 'carried') { st.o2.bottles[bj].at = cp6; m2++; }
        }
        st.carried.o2Bottles = st.o2.bottles.filter(function (b) { return b.at === 'carried'; }).length;
        st.carried.massKg = carriedMassKg(st);
        runFor(game, 0.1, 'chores');
        pushEvent(game, 'o2', m2 + ' bottle left at ' + cp6 + '.');
        break;
      }

      case 'take_dexamethasone':
      case 'take_acetazolamide':
      case 'take_nifedipine': {
        var key = actionId.replace('take_', '');
        var spec2 = DRUG_SPEC[key];
        st.body.drugs[key] = st.t + spec2.hours;
        runFor(game, 0.05, 'chores');
        pushEvent(game, 'drug', spec2.label + '. ' + spec2.note, { decision: true });
        break;
      }

      case 'check_forecast':
        runFor(game, 0.25, 'rest');
        st.forecast = forecastPanel(game);
        pushEvent(game, 'forecast', 'Forecast read. Confidence decays past 72 h: at five days out it is '
          + 'climatology plus noise, and committing on it is a gamble.');
        break;

      case 'turn_around':
        st.stats.turnedAround = true;
        st.stats.turnAroundT = st.t;
        st.stats.turnAroundHour = st.clock.hour;
        st.stats.turnAroundAltM = st.pos.altM;
        pushEvent(game, 'decision_turnaround', 'You turn around at ' + Math.round(st.pos.altM) + ' m, '
          + hhmm(st.clock.hour) + '. The only documented safe window on K2 is 15:00 to 17:00.',
          { decision: true });
        runFor(game, 0.05, 'rest');
        break;

      case 'call_rescue': {
        var obsR = st.weather || obsAt(game, st.pos.altM, st.t);
        var canFly = Hazard && has(Hazard, 'rescueAvailable') ? Hazard.rescueAvailable(st.pos.altM, obsR) : false;
        runFor(game, 0.25, 'rest');
        if (canFly) {
          st.ended = true; st.outcome = 'rescued';
          pushEvent(game, 'rescued', 'A Pakistan Army Ecureuil came in. You are off the mountain.');
        } else {
          var rd2 = Hazard && has(Hazard, 'rescueDetail') ? Hazard.rescueDetail(st.pos.altM, obsR) : null;
          pushEvent(game, 'rescue_failed', 'No. ' + (rd2 ? rd2.reason : 'Nothing can reach you.'),
            { decision: true });
        }
        break;
      }

      case 'restock': {
        var wantFood = RATION_DAYS * TEE_MID * 0.7,
          wantFuel = RATION_DAYS * WATER_TARGET_L_PER_DAY * FUEL_G_PER_L;
        var takeFood = Math.min(Math.max(0, wantFood - st.carried.foodKcal), st.bcDepot.foodKcal);
        var takeFuel = Math.min(Math.max(0, wantFuel - st.carried.fuelG), st.bcDepot.fuelG);
        st.carried.foodKcal += takeFood; st.bcDepot.foodKcal -= takeFood;
        st.carried.fuelG += takeFuel; st.bcDepot.fuelG -= takeFuel;
        runFor(game, 0.5, 'chores');
        st.carried.massKg = carriedMassKg(st);
        pushEvent(game, 'restock', 'Ration topped up: ' + Math.round(takeFood) + ' kcal and '
          + Math.round(takeFuel) + ' g of fuel. Carrying ' + r1(st.carried.massKg) + ' kg.');
        break;
      }

      case 'end_expedition':
        st.ended = true;
        st.outcome = st.body.summited ? 'summited' : 'retreated';
        pushEvent(game, 'end', st.body.summited
          ? 'You walk out of Base Camp having stood on the summit of K2 and come back down.'
          : 'You walk out of Base Camp without the summit. So did roughly seventy-two per cent of '
            + 'everyone who bought a permit in 2024.');
        break;

      default:
        return { events: [], log: ['Action not implemented: ' + actionId], dead: false, ended: false,
                 rejected: true };
    }

    if (st.pos.altM >= SUMMIT_M - 0.5 && !st.body.summited) noteSummit(game);
    st.carried.massKg = carriedMassKg(st);
    return {
      events: game._events.slice(), log: game._log.slice(),
      dead: st.body.dead, ended: st.ended
    };
  }

  /* ------------------------------------------------------------------ *
   * 20. Forecast panel                                                 *
   * ------------------------------------------------------------------ */

  function forecastPanel(game) {
    mods();
    var st = game.state, out = [], leads = [0, 24, 48, 72, 96, 120], i;
    if (!game.gen || !has(game.gen, 'forecast')) return out;
    var summitAlt = SUMMIT_M, c4Alt = CAMPS.C4 ? CAMPS.C4.altM : 7700;
    for (i = 0; i < leads.length; i++) {
      var L = leads[i];
      if (st.t + L > SEASON_HOURS) break;
      var fs = game.gen.forecast(summitAlt, st.t, L);
      var f4 = game.gen.forecast(c4Alt, st.t, L);
      var clk = clockFromT(st.t + L);
      out.push({
        leadH: L,
        clock: clk,
        dateStr: clk.dateStr,
        confidence: r2(num(fs.confidence, 0)),
        summit: {
          windMs: r1(num(fs.windMs, 0)), gustMs: r1(num(fs.gustMs, 0)),
          tempC: r1(num(fs.tempC, 0)), wctC: r1(num(fs.wctC, 0)),
          frostbiteMin: r1(num(fs.frostbiteMin, 0)),
          snowfallCmH: r2(num(fs.snowfallCmH, 0)), visibilityM: Math.round(num(fs.visibilityM, 0)),
          isStorm: !!fs.isStorm, regime: fs.regime
        },
        camp4: { windMs: r1(num(f4.windMs, 0)), tempC: r1(num(f4.tempC, 0)) },
        /* SOURCED operational rule: sustained under 13 m/s at the summit in
         * summer, over the WHOLE round trip, not just the summit hour. */
        goNoGo: num(fs.windMs, 99) < 13.4 && !fs.isStorm ? 'go' : 'no-go',
        note: L > 72 ? 'Beyond 72 h the forecast is decaying toward climatology.' : ''
      });
    }
    return out;
  }

  /* ------------------------------------------------------------------ *
   * 21. After-action report - names the decision that killed you       *
   * ------------------------------------------------------------------ */

  function timelineOf(st) {
    var out = [], i, h;
    for (i = 0; i < st.history.length; i++) {
      h = st.history[i];
      if (h.decision || h.event === 'death' || h.event === 'summit' || h.event === 'serac'
        || h.event === 'avalanche' || h.event === 'rockfall' || h.event === 'fall'
        || h.event === 'lead_fall' || h.event === 'crevasse' || h.event === 'hace'
        || h.event === 'hape' || h.event === 'tent_destroyed' || h.event === 'bivouac'
        || h.event === 'rope_shortfall' || h.event === 'rescue_failed' || h.event === 'o2_empty'
        || h.event === 'incapacitated' || h.event === 'rescued' || h.event === 'end'
        || h.event === 'season_end' || h.event === 'decision_turnaround') {
        out.push({
          t: r2(h.t), day: h.clock.day, time: hhmm(h.clock.hour), dateStr: h.clock.dateStr,
          altM: h.altM, event: h.event, detail: h.detail
        });
      }
    }
    return out;
  }

  function lastOf(st, kinds) {
    for (var i = st.history.length - 1; i >= 0; i--) {
      if (kinds.indexOf(st.history[i].event) >= 0) return st.history[i];
    }
    return null;
  }

  function afterAction(game) {
    var st = game.state, b = st.body, s = st.stats;
    var cause = b.causeOfDeath;
    var v = [];

    var summitEv = lastOf(st, ['summit']);
    var departEv = lastOf(st, ['decision_summit_push']);
    var seracHours = s.hoursUnderSeracByExposure;

    if (b.dead) {
      /* The decision that mattered, found by inspecting what the model actually
       * integrated - not by a scripted branch on cause. */
      if (cause === 'serac' || cause === 'avalanche' || cause === 'fall' || cause === 'lead_fall'
        || cause === 'rockfall' || cause === 'crevasse' || cause === 'cornice') {
        var deathEv = lastOf(st, ['death']);
        var dseg = currentSeg(st);
        v.push('Killed by ' + cause + ' on ' + dseg.name + ' at ' + Math.round(st.pos.altM)
          + ' m, ' + (deathEv ? hhmm(deathEv.clock.hour) + ' on day ' + deathEv.clock.day : '')
          + ', ' + dseg.slope_deg + ' degrees of ' + dseg.terrain + '. You had been moving for '
          + r1(s.hoursMoving) + ' h in total and the segment carries a serac_exposure of '
          + dseg.serac_exposure + '.');
        if (cause === 'serac') {
          v.push('You spent ' + r1(seracHours) + ' exposure-weighted hours under the serac above the '
            + 'Bottleneck. It is memoryless: no temperature or time-of-day correlation has ever been '
            + 'documented, so every one of those hours carried exactly the same hazard and the only '
            + 'lever you ever had was to spend fewer of them.');
        }
        if (summitEv) {
          v.push('You summited at ' + hhmm(summitEv.clock.hour) + '. On Everest, non-survivors summited '
            + 'a median 13:00-13:59 against survivors at 09:00-09:59, and 56 % of deaths above 8000 m '
            + 'happen on the way down.');
        }
        var ledEv = lastOf(st, ['decision_lead']);
        if (ledEv && cause !== 'serac') {
          v.push('You led unfixed ground at ' + ledEv.altM + ' m at ' + hhmm(ledEv.clock.hour)
            + '. Without a fixed line the fall hazard on that ground is several times higher.');
        }
        if (s.highestQueueSeen > 0) {
          v.push('You were behind ' + s.highestQueueSeen + ' other climbers at your worst. Window '
            + 'scarcity concentrating everybody into one day is what produced the 20:00 summits of '
            + '1 August 2008, on a day that was clear, calm and windless.');
        }
      } else if (cause === 'dehydration') {
        v.push('Killed by dehydration, not by cold.');
        v.push('You melted ' + r1(s.litresMelted) + ' L across the whole expedition and drank '
          + r1(s.litresDrunk) + ' L, against a requirement of 4 to 5 L a day. You spent '
          + r1(s.hoursMelting) + ' h on the stove.');
        v.push('This is the documented failure mode of a forced bivouac above 8000 m on K2: in 1986 the '
          + 'group at Camp IV had no gas to melt snow and five of seven died; in 2008 van Rooijen '
          + 'carried two litres, spent two nights out and lost tissue in all his toes and both feet.');
      } else if (cause === 'hypothermia') {
        v.push('Killed by hypothermia. Core temperature reached ' + r1(b.coreTempC) + ' C.');
        v.push('Insulation carried: ' + r1(num(st.insulationClo, 0)) + ' clo. Shelter at the end: '
          + st.shelter.kind + '. You spent ' + s.nightsOutNoShelter + ' night(s) out with no shelter. '
          + 'A snow cave holds 0 C inside at -40 C outside and takes three to four hours to dig.');
      } else if (cause === 'exhaustion') {
        v.push('Killed by exhaustion in the death zone with an empty energy store and negative heat '
          + 'balance - the mechanism that killed Alan Rouse at Camp IV in 1986 after four days pinned.');
      } else if (cause === 'hace' || cause === 'hape') {
        v.push('Killed by ' + cause.toUpperCase() + '.');
        var sg = lastOf(st, ['decision_sleep_gain']);
        if (sg) {
          v.push('The decision was on day ' + sg.clock.day + ': you slept ' + Math.round(num(sg.gain, 0))
            + ' m/day higher than your previous night, against the 500 m/day limit. That is where the '
            + 'risk came from, not from the summit day.');
        }
        v.push('The treatment for both is descent, and you had ' + Math.round(st.pos.altM - BC_ALT_M)
          + ' m of it available.');
      } else {
        v.push('Killed by ' + (cause || 'the mountain') + '.');
      }
      if (!s.turnedAround && !b.summited && st.stats.maxAltM > 8000) {
        v.push('You never turned around.');
      }
    } else if (b.summited) {
      v.push('You summited K2 at ' + (b.summitHour !== null ? hhmm(b.summitHour) : '?') + ' and got back down.');
      v.push('Time above 8000 m: ' + r1(s.hoursAbove8000) + ' h, of which ' + r1(s.hoursInDarkAbove8000)
        + ' h in the dark. Exposure-weighted hours under the serac: ' + r1(seracHours) + '.');
      v.push('Roughly nine to twelve per cent of everyone who has summited K2 has died on it.');
    } else if (st.outcome === 'rescued' || st.outcome === 'assisted') {
      v.push('You came off the mountain alive and without the summit. High point '
        + Math.round(s.maxAltM) + ' m.');
    } else {
      v.push('No summit. High point ' + Math.round(s.maxAltM) + ' m on day '
        + st.clock.day + ' of 73.');
      if (s.turnedAround) {
        v.push('You turned around at ' + Math.round(num(s.turnAroundAltM, 0)) + ' m at '
          + hhmm(num(s.turnAroundHour, 0)) + '. Thirty-nine per cent of K2 seasons since 1986 produced '
          + 'no summits at all.');
      }
    }

    return {
      outcome: st.outcome || (b.dead ? 'dead' : (st.ended ? 'ended' : 'in_progress')),
      summited: !!b.summited,
      dead: !!b.dead,
      cause: cause,
      summitHour: b.summitHour,
      highPointM: Math.round(s.maxAltM),
      stats: {
        hoursUnderSeracByExposure: r2(seracHours),
        hoursAbove8000: r1(s.hoursAbove8000),
        hoursInDarkAbove8000: r1(s.hoursInDarkAbove8000),
        hoursMoving: r1(s.hoursMoving),
        litresMelted: r1(s.litresMelted),
        litresDrunk: r1(s.litresDrunk),
        waterDeficitL: r1(b.waterDeficitL),
        coreTempC: r1(b.coreTempC),
        weightLostKg: r1(b.startWeightKg - b.weightKg),
        frostbite: { face: r2(b.frostbite.face), hands: r2(b.frostbite.hands), feet: r2(b.frostbite.feet) },
        highestQueueSeen: s.highestQueueSeen,
        nightsOutNoShelter: s.nightsOutNoShelter,
        turnedAround: !!s.turnedAround
      },
      timeline: timelineOf(st),
      verdict: v.join(' ')
    };
  }

  /* ------------------------------------------------------------------ *
   * 22. newGame                                                        *
   * ------------------------------------------------------------------ */

  function newGame(opts) {
    opts = opts || {};
    mods();
    var seed = (opts.seed | 0) || 1;
    K2.rng.reseed(seed);

    var st = makeState(seed, opts.difficulty || 'standard', opts.loadout);
    var game = {
      state: st, gen: null,
      rngOthers: K2.rng.derive('others'),
      _events: [], _log: []
    };

    /* The weather season is a function of the seed alone: it is generated from a
     * derived sub-stream so that it cannot be shifted by how many dice the
     * player's own actions happen to roll. */
    if (Weather && has(Weather, 'createGenerator')) {
      game.gen = Weather.createGenerator(K2.rng.derive('weather'), { seed: seed });
    }

    initOthers(game);

    /* Base Camp starts established: the 22.61 kg TNF 2-Meter dome is portered in,
     * which is the one part of the logistics chain this sim does not simulate. */
    st.shelter.kind = 'tent';
    st.shelter.quality = 1;
    st.camps.BC.pitched = true;
    st.body.sleepAltM = BC_ALT_M;
    /* The player does not arrive at 5150 m off a plane. SOURCED: the approach is
     * a 6-9 day walk from Askole or Skardu, gaining altitude the whole way, which
     * is itself WMS-compliant acclimatisation. That credit is applied here using
     * K2.Atmos's own days-to-acclim curve and the sourced trek duration.
     * ASSUMPTION: the trek's altitude profile is not modelled, only its length. */
    if (Atmos && has(Atmos, 'daysToAcclim')) {
      st.body.acclim = clamp01(Atmos.daysToAcclim(TREK_DAYS));
    }
    st.weather = obsAt(game, st.pos.altM, 0);
    st.forecast = forecastPanel(game);
    pushEvent(game, 'start', 'Base Camp, ' + BC_ALT_M + ' m, 20 June. Seventy-three days of season. '
      + st.others.climbersOnMountain + ' other climbers in ' + st.others.teamsOnRoute + ' teams are here '
      + 'for the same one or two weather windows you are.');
    game._events = []; game._log = [];

    game.actions = function () { return buildActions(game); };
    game.perform = function (id, o) { return perform(game, id, o); };
    game.tick = function (dtH) {
      game._events = []; game._log = [];
      runFor(game, num(dtH, 1), 'rest');
      return { events: game._events.slice(), log: game._log.slice(), dead: st.body.dead, ended: st.ended };
    };
    game.forecastPanel = function () { return forecastPanel(game); };
    game.afterAction = function () { return afterAction(game); };
    game.segments = SEGS;
    game.camps = CAMPS;
    game.speedBreakdown = function (descending) {
      return movementSpeed(game, !!descending, st.weather || obsAt(game, st.pos.altM, st.t));
    };
    return game;
  }

  /* ------------------------------------------------------------------ *
   * 23. Policies and the headless driver                               *
   * ------------------------------------------------------------------ */

  /* Sourced anchors used by the policies:
   *  - 1-2 acclimatisation rotations reaching C2 or C3 is documented practice.
   *  - 4-5 rest days at Base Camp between rotations.
   *  - <=500 m/day of sleeping-altitude gain above 3000 m (WMS).
   *  - a usable window is 2-4 days and needs ~3 days to be safe.
   *  - the forecast decays past 72 h.
   *  - go/no-go is sustained under 13.4 m/s at the summit over the whole round trip.
   *  - oxygen: C3-C4 is the practical band; mandatory from C4 at the latest;
   *    2-3 L/min is what is documented in use on K2.
   *  - the documented turnaround is a soft 15:00-17:00 and is regularly violated.
   * The differences BETWEEN the three policies are deliberate role-play, not
   * calibration: the whole point is that identical physics produces different
   * mortality from different decisions. */
  var POLICIES = {
    cautious: {
      rotations: ['C1', 'C3'], restDays: 4, maxSleepGainM: 500,
      o2FromCamp: 'C3', o2Flow: 3, o2Bottles: 3,
      turnaroundHour: 14, minWindowDays: 3, maxLeadH: 72, maxWindMs: 13.4,
      meltL: 5, drinkL: 3, leadUnfixed: false, waitForRope: true,
      c4WaitH: 36, bailOnIllness: true, dex: true, summitFeverM: 60,
      bailOnSupplies: true, pinnedH: 24,
      acetazolamideProphylaxis: true, nifedipineProphylaxis: true, avoidAvalanchePeak: true
    },
    typical: {
      rotations: ['C2'], restDays: 3, maxSleepGainM: 700,
      o2FromCamp: 'C4', o2Flow: 2, o2Bottles: 2,
      turnaroundHour: 16, minWindowDays: 2, maxLeadH: 96, maxWindMs: 16.7,
      meltL: 4, drinkL: 2, leadUnfixed: false, waitForRope: true,
      c4WaitH: 48, bailOnIllness: true, dex: true, summitFeverM: 40,
      bailOnSupplies: true, pinnedH: 30,
      acetazolamideProphylaxis: true, nifedipineProphylaxis: false, avoidAvalanchePeak: false
    },
    reckless: {
      rotations: [], restDays: 0, maxSleepGainM: 2000,
      o2FromCamp: null, o2Flow: 0, o2Bottles: 0,
      turnaroundHour: null, minWindowDays: 1, maxLeadH: 120, maxWindMs: 22,
      meltL: 2, drinkL: 1, leadUnfixed: true, waitForRope: false,
      c4WaitH: 14, bailOnIllness: false, dex: false, summitFeverM: 400,
      bailOnSupplies: false, pinnedH: 120,
      acetazolamideProphylaxis: false, nifedipineProphylaxis: false, avoidAvalanchePeak: false
    }
  };

  var CAMP_SEQ = ['BC', 'C1', 'C2', 'C3', 'C4'];
  function campRank(id) { var i = CAMP_SEQ.indexOf(id); return i < 0 ? -1 : i; }

  function campBelowOrAt(altM) {
    var best = 'BC', i;
    for (i = 0; i < CAMP_SEQ.length; i++) {
      if (CAMPS[CAMP_SEQ[i]] && CAMPS[CAMP_SEQ[i]].altM <= altM + CAMP_TOL_M) best = CAMP_SEQ[i];
    }
    return best;
  }

  /* Does the forecast show a usable window, and how far out does it start? */
  function findWindow(game, pol) {
    var st = game.state;
    if (!game.gen || !has(game.gen, 'forecast')) return null;
    /* SOURCED tension: a usable window is 2-4 days, a safe push needs about 3,
     * and the forecast decays past 72 h. A cautious policy that insists on seeing
     * a full 3-day window inside a 72 h horizon can only ever see one that starts
     * NOW - which is the real dilemma, not a bug. So the requirement is that
     * conditions are good from the window's start for as long as the policy can
     * actually see, and the residual risk of the window closing early is carried
     * by the player, exactly as it is on the mountain. */
    var lead, need = pol.minWindowDays * 24, start = null, run = 0, conf = 0;
    function enough(st0, r) { return r >= Math.min(need, pol.maxLeadH - st0 + 6); }
    for (lead = 0; lead <= pol.maxLeadH; lead += 6) {
      if (st.t + lead > SEASON_HOURS) break;
      var f = game.gen.forecast(SUMMIT_M, st.t, lead);
      var ok = num(f.windMs, 99) < pol.maxWindMs && !f.isStorm && num(f.snowfallCmH, 0) < 0.5;
      if (ok) {
        if (start === null) { start = lead; conf = num(f.confidence, 0); }
        run += 6;
        if (enough(start, run)) return { startLeadH: start, lengthH: run, confidence: conf };
      } else { start = null; run = 0; }
    }
    if (start !== null && enough(start, run)) {
      return { startLeadH: start, lengthH: run, confidence: conf };
    }
    return null;
  }

  function policyCampRoutine(game, pol, sleeping, sleepHours) {
    var st = game.state, acted = false, guard = 0;
    /* At Base Camp, top the ration up from the depot before anything else. */
    if (campHere(st.pos) === 'BC'
        && (st.carried.foodKcal < RATION_DAYS * TEE_MID * 0.35
            || st.carried.fuelG < RATION_DAYS * 2 * FUEL_G_PER_L)) {
      if (!game.perform('restock').rejected) acted = true;
    }
    /* Shelter first. */
    if (st.shelter.kind === 'none') {
      var r = game.perform('pitch_tent');
      if (r.rejected) r = game.perform('dig_snow_cave');
      if (!r.rejected) acted = true;
    }
    /* Water is the binding constraint everywhere above Camp 2 and a camp is the
     * only place a policy can fix it. Rehydrate FIRST, melting as needed, and
     * only then fill the bottles for the day's climbing - a routine that only
     * melted once would leave camp with the bottles already drunk, which is
     * precisely how the sourced bivouac deaths happen. */
    guard = 0;
    while (st.body.waterDeficitL > 0.4 && guard++ < 24 && !st.body.dead) {
      if (st.carried.waterL < 0.5 && game.perform('melt_water',
          { litres: pol.meltL }).rejected) break;
      if (game.perform('drink', { litres: 0.5 }).rejected) break;
      acted = true;
    }
    guard = 0;
    while (st.carried.waterL < pol.meltL && guard++ < 6 && !st.body.dead) {
      if (game.perform('melt_water', { litres: pol.meltL - st.carried.waterL }).rejected) break;
      acted = true;
    }
    /* Eat against the appetite-limited daily requirement, not against hunger. */
    var wantKcal = appetiteFrac(st.pos.altM) * TEE_MID;
    guard = 0;
    while (num(st.intakeKcalPerDay, 0) < wantKcal * 0.8 && st.carried.foodKcal > 50
           && guard++ < 4 && !st.body.dead) {
      if (game.perform('eat').rejected) break;
      acted = true;
    }
    /* SOURCED prophylaxis, at the WMS 2024 doses: acetazolamide 125 mg every 12 h
     * started the night before ascent accelerates ventilatory acclimatisation;
     * nifedipine 30 mg XR every 12 h started the day before ascent prevents HAPE.
     * Both are standard expedition practice and both are in the dossier. */
    if (pol.acetazolamideProphylaxis && !drugActive(st, 'acetazolamide') && !st.body.dead) {
      if (!game.perform('take_acetazolamide').rejected) acted = true;
    }
    if (pol.nifedipineProphylaxis && !drugActive(st, 'nifedipine') && st.pos.altM > 6000
        && !st.body.dead) {
      if (!game.perform('take_nifedipine').rejected) acted = true;
    }
    if (pol.dex && (st.body.hace || (st.body.ams >= 6 && !drugActive(st, 'dexamethasone')))
        && !st.body.dead) {
      if (!game.perform('take_dexamethasone').rejected) acted = true;
    }
    if (pol.dex && st.body.hape && !drugActive(st, 'nifedipine') && !st.body.dead) {
      if (!game.perform('take_nifedipine').rejected) acted = true;
    }
    /* One night's sleep per night, not one every loop iteration. Ten hours in
     * the bag below 7000 m, because K2.Atmos's sourced apnoea/hypopnoea data mean
     * only the undisturbed fraction of a night repays sleep debt, and eight hours
     * at Camp 2 repays less than the waking day accrues. Above 7000 m the sourced
     * position is that sleeping is very difficult, so nothing longer is claimed. */
    if (sleeping && !st.body.dead && (st.t - num(st.body.lastSleepT, -99) >= 16)) {
      var hrs = num(sleepHours, null);
      if (hrs === null) hrs = st.pos.altM < 7000 ? 10 : 8;
      if (hrs > 0.5 && !game.perform('sleep', { hours: hrs }).rejected) acted = true;
    }
    return acted;
  }

  /* SOURCED: Huey and Eguskitza (JAMA 2000) found 0 descent deaths in 47 with
   * oxygen against 22 in 117 (18.8 %) without. Carrying gas off Base Camp is
   * therefore the single largest survivability decision a policy makes, and it
   * costs 2.6 kg a bottle to make it. */
  function policyCarryO2(game, pol) {
    var st = game.state;
    if (!num(pol.o2Bottles, 0)) return false;
    var carrying = st.o2.bottles.filter(function (b) { return b.at === 'carried'; }).length;
    if (carrying >= pol.o2Bottles) return false;
    return !game.perform('carry_bottle').rejected;
  }

  function policyO2Check(game, pol) {
    var st = game.state;
    if (!pol.o2FromCamp) return false;
    var startAlt = CAMPS[pol.o2FromCamp] ? CAMPS[pol.o2FromCamp].altM : 7700;
    if (st.pos.altM + CAMP_TOL_M < startAlt) return false;
    var carrying = st.o2.bottles.filter(function (b) { return b.at === 'carried' && b.litres > 0; }).length;
    if (carrying === 0) {
      if (policyCarryO2(game, pol)) return true;
      return false;
    }
    if (!st.o2.maskOn) { game.perform('mask_on'); return true; }
    if (st.o2.flowLmin !== pol.o2Flow) { game.perform('o2_flow_' + pol.o2Flow); return true; }
    if (st.t - num(st.o2.maskClearedAtT, 0) > MASK_CLEAR_INTERVAL_H) { game.perform('clear_mask'); return true; }
    return false;
  }

  /* Every branch here MUST consume simulated time. A rejected action costs
   * nothing, so a driver that fell through on a rejection would spin. */
  function policyClimbStep(game, pol, targetAltM, maxHours) {
    var st = game.state;
    /* Climbers drink on the move. Without this the model would kill everybody by
     * dehydration on the first load carry, which is not what the record shows. */
    if (st.body.waterDeficitL > 0.6 && st.carried.waterL > 0.15) {
      if (!game.perform('drink', { litres: 0.5 }).rejected) return true;
    }
    /* SOURCED avalanche rule: the risk peaks 12-36 h AFTER a storm clears, on the
     * first sunny morning - not during the storm. A disciplined party sits that
     * window out. K2.Hazard computes it; this only reads it. */
    if (pol.avoidAvalanchePeak && Hazard && has(Hazard, 'avalancheDetail')) {
      var seg0 = currentSeg(st);
      if (num(dig(seg0, 'hazards.avalanche', 0), 0) > 0) {
        var av = Hazard.avalancheDetail(game.gen, st.clock, st.weather, st.pos.altM);
        if (av && av.inPeakWindow) {
          pushEvent(game, 'decision_avalanche_wait', 'You are inside the 12 to 36 h window after the '
            + 'storm cleared, which is when the slopes actually release - the 2016 slide that took '
            + 'Camp 3 came on the first clear morning. Sitting it out.', { decision: true });
          game.perform('rest', { hours: 4 });
          return true;
        }
      }
    }
    if (blockedAbove(st)) {
      if (pol.leadUnfixed && !game.perform('lead_unfixed').rejected) return true;
      if (pol.waitForRope && !game.perform('wait_for_fixing', { hours: 6 }).rejected) return true;
      game.perform('rest', { hours: 2 });
      return true;
    }
    if (game.perform('move_up', { maxHours: num(maxHours, 8) }).rejected) {
      game.perform('rest', { hours: 1 });
    }
    return true;
  }

  /* SOURCED behaviour: teams sit at Base Camp while the HAP/Sherpa consortium
   * fixes the line, because there is nothing to clip to until they have. A
   * policy will not start a rotation or a push toward ground the fixing team has
   * not reached, unless it is a policy that leads unfixed ground. */
  function ropeReachesTarget(st, pol, targetAltM) {
    if (pol.leadUnfixed) return true;
    return st.fixedRope.highestAltM >= targetAltM - CAMP_TOL_M;
  }

  function policyDescendStep(game, pol) {
    var st = game.state;
    if (st.body.waterDeficitL > 0.6 && st.carried.waterL > 0.15) {
      if (!game.perform('drink', { litres: 0.5 }).rejected) return true;
    }
    if (game.perform('move_down', { maxHours: 8 }).rejected) game.perform('rest', { hours: 1 });
    return true;
  }

  function runPolicy(seed, policyName, difficulty) {
    var pol = POLICIES[policyName] || POLICIES.typical;
    var game = newGame({ seed: seed, difficulty: difficulty || 'standard' });
    var st = game.state;
    var phase = pol.rotations.length ? 'rotate' : 'wait';
    var rotIdx = 0, sleptAtTarget = false, restUntilT = 0, pushStartT = null;
    var guard = 0;

    function nightNow() { return st.clock.hour >= 19 || st.clock.hour < 5; }

    var lastT = -1, stall = 0;
    while (!st.ended && !st.body.dead && guard++ < 12000) {
      if (st.t === lastT) { stall++; if (stall > 3) { game.perform('rest', { hours: 1 }); stall = 0; } }
      else { stall = 0; lastT = st.t; }
      var camp = campHere(st.pos);
      var altM = st.pos.altM;

      /* --- universal upkeep: water, food, shelter, sleep --------------
       * A real expedition does this at every camp it touches, in every phase,
       * and a policy that only did it on the way up would die of thirst on the
       * way down - which is precisely the 1986 and 2008 failure mode. */
      var onSummitDay = (phase === 'summit' || phase === 'summit_night');
      if (camp && !onSummitDay) {
        var sleptHere = Math.abs(num(st.body.sleepAltM, -9999) - altM) < CAMP_TOL_M;
        var gainSoFar = altM - num(st.body.sleepAltM, altM);
        var canSleepNow = nightNow() && (st.t - num(st.body.lastSleepT, -99) >= 16);
        var needUpkeep = st.shelter.kind === 'none'
          || st.carried.waterL < pol.meltL * 0.9
          || st.body.waterDeficitL > 0.4
          || num(st.intakeKcalPerDay, 0) < appetiteFrac(altM) * TEE_MID * 0.8
          || canSleepNow;
        if (needUpkeep && policyCampRoutine(game, pol, canSleepNow)) continue;
        /* Hold at this camp for the night if going higher today would break the
         * policy's sleeping-altitude rule. There is no intermediate ground to
         * sleep on between the Abruzzi camps, so this is what "500 m/day" means
         * in practice: one camp per day. */
        if ((phase === 'rotate' || phase === 'push') && camp !== 'BC'
            && !sleptHere && gainSoFar >= pol.maxSleepGainM) {
          game.perform('rest', { hours: 2 });
          continue;
        }
      }

      /* --- hard safety valve: descend on HACE or HAPE, always -------- */
      if (pol.bailOnIllness && (st.body.hace || st.body.hape) && camp !== 'BC') {
        if (pol.dex && st.body.hace && !drugActive(st, 'dexamethasone')) { game.perform('take_dexamethasone'); continue; }
        phase = 'bail';
      }
      /* Out of food or fuel above Base Camp is a retreat, not a vigil. SOURCED:
       * "Teams wait at C2/C3 burning food, fuel and oxygen" - and then they go
       * down, which is what stops it becoming 1986. Checked BEFORE anything else,
       * because a climber who waits until he is already down is already dead. */
      if (pol.bailOnSupplies !== false
          && altM > BC_ALT_M + CAMP_TOL_M && phase !== 'bail' && phase !== 'descend'
          && phase !== 'return'
          && (st.carried.foodKcal < TEE_MID || st.carried.fuelG < 8 * FUEL_G_PER_L)) {
        pushEvent(game, 'decision_supply_bail', 'Down to ' + Math.round(st.carried.foodKcal)
          + ' kcal and ' + Math.round(st.carried.fuelG) + ' g of fuel at ' + Math.round(altM)
          + ' m. No fuel means no water, and no water above 8000 m is how the 1986 group died. '
          + 'Going down.', { decision: true });
        phase = 'bail';
        continue;
      }
      /* Pinned. If the altitude has not changed in a day and this is not Base
       * Camp, the attempt has stalled and the supplies are draining. */
      if (phase === 'push' || phase === 'rotate') {
        if (num(st.stallAltM, null) === null || Math.abs(altM - st.stallAltM) > 40) {
          st.stallAltM = altM; st.stallSinceT = st.t;
        } else if (st.t - num(st.stallSinceT, st.t) > num(pol.pinnedH, 30)
                   && altM > BC_ALT_M + CAMP_TOL_M) {
          pushEvent(game, 'decision_pinned', Math.round(num(pol.pinnedH, 30)) + ' hours at ' + Math.round(altM)
            + ' m without gaining a metre. Being pinned high is survivable for hours, not days: '
            + 'the 1986 deaths clustered on day four and five of the storm at Camp IV.',
            { decision: true });
          phase = 'bail';
          st.stallAltM = null;
          continue;
        }
      } else { st.stallAltM = null; }
      /* A push that outruns the sourced window length plus the sourced round trip
       * has failed. */
      if (phase === 'push' && pushStartT !== null && st.t - pushStartT > 9 * 24) {
        pushEvent(game, 'decision_push_stalled', 'Nine days since you left Base Camp and you are at '
          + Math.round(altM) + ' m. The window has gone.', { decision: true });
        phase = 'bail';
        continue;
      }
      if (st.incapacitated) {
        /* Down, but not necessarily finished. Drink and eat first - a fluid
         * deficit is the one form of incapacitation that reverses. */
        if (st.carried.waterL > 0.15 && st.body.waterDeficitL > 0.4) {
          if (!game.perform('drink', { litres: 0.5 }).rejected) continue;
        }
        if (st.carried.foodKcal > 50 && st.body.energyKcal < START_ENERGY_KCAL * 0.5) {
          if (!game.perform('eat').rejected) continue;
        }
        if (st.shelter.kind === 'none') {
          if (!game.perform('pitch_tent').rejected) continue;
          if (!game.perform('dig_snow_cave').rejected) continue;
        }
        if (st.carried.waterL < 1) {
          if (!game.perform('melt_water', { litres: pol.meltL }).rejected) continue;
        }
        if (Hazard && has(Hazard, 'rescueAvailable') && Hazard.rescueAvailable(altM, st.weather)) {
          if (!game.perform('call_rescue').rejected) continue;
        }
        /* Nothing else left. Go down, at whatever speed is left, because staying
         * put above the 6300 m ceiling with no water is the 1986 outcome. */
        if (altM > BC_ALT_M + CAMP_TOL_M) {
          if (!game.perform('move_down', { maxHours: 6 }).rejected) continue;
        }
        game.perform('rest', { hours: 1 });
        continue;
      }

      switch (phase) {

        case 'rotate': {
          var target = pol.rotations[rotIdx];
          var tAlt = CAMPS[target] ? CAMPS[target].altM : 6600;
          if (altM + CAMP_TOL_M >= tAlt) {
            if (!sleptAtTarget) {
              if (policyCampRoutine(game, pol, true)) { sleptAtTarget = true; continue; }
            }
            phase = 'return';
            continue;
          }
          if (camp === 'BC' && !ropeReachesTarget(st, pol, tAlt)) {
            /* The line is not in yet. Wait it out at Base Camp, which is what
             * every documented expedition actually does. */
            if (policyCampRoutine(game, pol, nightNow())) continue;
            game.perform('rest', { hours: 4 });
            continue;
          }
          policyClimbStep(game, pol, tAlt);
          continue;
        }

        case 'return': {
          if (camp === 'BC') {
            st.stats.rotations++;
            rotIdx++; sleptAtTarget = false;
            restUntilT = st.t + pol.restDays * 24;
            phase = rotIdx < pol.rotations.length ? 'rest' : 'wait';
            continue;
          }
          policyDescendStep(game, pol);
          continue;
        }

        case 'bail': {
          if (camp === 'BC') {
            if (st.body.hace || st.body.hape) {
              /* Base Camp is 5150 m, below the 6300 m helicopter ceiling, so this
               * is the one place on the route where an evacuation is possible.
               * Above Camp 2 it never is. */
              if (pol.dex && st.body.hace && !drugActive(st, 'hace')) {
                if (!game.perform('take_dexamethasone').rejected) continue;
              }
              if (Hazard && has(Hazard, 'rescueAvailable')
                  && Hazard.rescueAvailable(altM, st.weather)) {
                if (!game.perform('call_rescue').rejected) continue;
              }
              game.perform('rest', { hours: 4 });
              continue;
            }
            phase = 'wait'; continue;
          }
          policyDescendStep(game, pol);
          continue;
        }

        case 'rest': {
          if (st.t >= restUntilT) { phase = 'wait'; continue; }
          if (nightNow() && (st.t - num(st.body.lastSleepT, -99) >= 16)) {
            /* SOURCED: a rest day is a day with no gain in sleeping elevation.
             * Base Camp is where sleep debt actually gets paid down. */
            game.perform('sleep', { hours: 10 });
            continue;
          }
          game.perform('rest', { hours: 4 });
          continue;
        }

        case 'wait': {
          /* SOURCED: teams sit at Base Camp reading forecasts and all commit to
           * the same window when it appears. */
          if (st.t > SEASON_HOURS - 24 * 5) {
            /* Not enough season left for a 3-5 day commitment. */
            game.perform('end_expedition');
            continue;
          }
          var w = findWindow(game, pol);
          var ropeNeedM = SEG_BY_ID.traverse ? num(SEG_BY_ID.traverse.alt_to, 8400) : 8400;
          if (w && !ropeReachesTarget(st, pol, ropeNeedM)) {
            /* A window with no rope above Camp 4 is not a summit opportunity: the
             * Bottleneck and the Traverse are the two segments nobody solos.
             * SOURCED: in 2025 the line never got much past Camp 3 and the season
             * produced 42 summits, none of them in July. */
            game.perform('rest', { hours: 4 });
            continue;
          }
          if (w && w.startLeadH <= pol.maxLeadH) {
            pushStartT = st.t;
            pushEvent(game, 'decision_summit_push', 'You commit to the summit push. Forecast window '
              + 'starts in ' + w.startLeadH + ' h, runs ' + r1(w.lengthH / 24) + ' days, confidence '
              + r2(w.confidence) + '. Fixed rope is at ' + Math.round(st.fixedRope.highestAltM) + ' m.',
              { decision: true, windowLeadH: w.startLeadH, windowLengthH: w.lengthH,
                confidence: w.confidence });
            st.stats.summitPushDepartT = st.t;
            st.stats.summitPushDepartHour = st.clock.hour;
            phase = 'push';
            continue;
          }
          if (policyCarryO2(game, pol)) {
            /* Load the gas while there is still time to do it calmly. */
            continue;
          }
          game.perform('check_forecast');
          game.perform('rest', { hours: 4 });
          continue;
        }

        case 'push': {
          var c4Alt = CAMPS.C4 ? CAMPS.C4.altM : 7700;
          if (altM + CAMP_TOL_M >= c4Alt) { phase = 'summit_night'; continue; }
          if (policyO2Check(game, pol)) continue;
          policyClimbStep(game, pol, c4Alt);
          continue;
        }

        case 'summit_night': {
          if (policyO2Check(game, pol)) continue;
          if (st.carried.waterL < pol.meltL * 0.8 || st.body.waterDeficitL > 0.4) {
            /* Camp 4 is the last place water can be made. Everything above it is
             * the sourced failure mode: 1986 had no gas, 2008 had two litres. */
            if (policyCampRoutine(game, pol, false)) continue;
          }
          /* SOURCED: departure from Camp 4 is 22:00-02:00 local. */
          var h = st.clock.hour;
          var departWindow = h >= 22 || h < 2;
          var obsNow = st.weather || obsAt(game, altM, st.t);
          var goodNow = num(dig(obsNow, 'windMs', null), 99) < pol.maxWindMs && !dig(obsNow, 'isStorm', false);
          if (num(st.stats.c4ArriveT, null) === null) st.stats.c4ArriveT = st.t;
          if (st.t - st.stats.c4ArriveT > pol.c4WaitH) {
            pushEvent(game, 'decision_abandon', 'You have been at Camp 4 for '
              + r1(st.t - st.stats.c4ArriveT) + ' h. The window did not come. Going down.',
              { decision: true });
            phase = 'bail';
            continue;
          }
          if (departWindow && goodNow) {
            pushEvent(game, 'decision_depart_c4', 'Leaving Camp 4 at ' + hhmm(h) + '. Summit wind '
              + r1(num(dig(obsNow, 'windMs', null), 0)) + ' m/s.', { decision: true, hour: h });
            phase = 'summit';
            continue;
          }
          /* Sleep in the afternoon only, and never through the 22:00-02:00
           * departure window. A driver that took a full night at Camp 4 would
           * miss every window it had waited weeks for. */
          var sleepNow = h >= 11 && h < 18 && (st.t - num(st.body.lastSleepT, -99) >= 14);
          if (policyCampRoutine(game, pol, sleepNow, Math.min(5, 19 - h))) continue;
          game.perform('rest', { hours: departWindow ? 0.25 : 1 });
          continue;
        }

        case 'summit': {
          if (st.body.summited) { phase = 'descend'; continue; }
          if (policyO2Check(game, pol)) continue;
          /* The turnaround rule. This is the ONLY place the policies differ on
           * time, and the mortality gradient that comes out of it is entirely a
           * consequence of hours spent, darkness and cold - nothing here is
           * scripted. */
          /* Summit fever, as a named policy parameter rather than as a hidden
           * fudge: how close to the top this climber has to be before he ignores
           * his own turnaround time. Cautious is zero - it turns round at 13:00
           * whatever the altimeter says. This is the decision Firth's data is
           * about, so it is explicit and per-policy. */
          var toGoM = SUMMIT_M - altM;
          if (pol.turnaroundHour !== null && st.clock.hour >= pol.turnaroundHour
              && st.clock.hour < 22 && toGoM > num(pol.summitFeverM, 0)) {
            game.perform('turn_around');
            phase = 'descend';
            continue;
          }
          /* Standing still above 8200 m waiting for somebody else to fix a rope is
           * not a survivable plan. If the line is gone or was never there, and
           * this policy does not lead unfixed ground, it goes down. */
          var rsNow = ropeStateHere(st, currentSeg(st));
          if ((rsNow.leading || rsNow.cut) && !pol.leadUnfixed) {
            game.perform('turn_around');
            phase = 'descend';
            continue;
          }
          /* Check the clock often on summit day. A driver that committed to an
           * eight-hour block of climbing could not honour its own turnaround
           * time, which is the one decision this whole simulation is about. */
          var slice = 2;
          if (pol.turnaroundHour !== null) {
            var untilTurn = pol.turnaroundHour - st.clock.hour;
            if (untilTurn < 0) untilTurn += 24;
            slice = clamp(untilTurn, 0.5, 2);
          }
          policyClimbStep(game, pol, SUMMIT_M, slice);
          continue;
        }

        case 'descend': {
          if (camp === 'BC') { game.perform('end_expedition'); continue; }
          if (camp && st.caches[camp] && st.caches[camp].length) {
            /* Pick up anything cached on the way up. */
            if (!game.perform('retrieve_cache').rejected) continue;
          }
          /* A benighted climber above 8000 m has the same choice the record
           * shows: keep going down in the dark, or stop and bivouac. Water is
           * what decides it. */
          if (altM >= 8000 && st.body.waterDeficitL > DEHYD_DECREMENT_L && st.carried.waterL > 0.2) {
            game.perform('drink', { litres: 0.5 });
            continue;
          }
          policyDescendStep(game, pol);
          continue;
        }

        default:
          game.perform('rest', { hours: 4 });
          continue;
      }
    }
    return game;
  }

  /* ------------------------------------------------------------------ *
   * 24. montecarlo                                                     *
   * ------------------------------------------------------------------ */

  function median(arr) {
    if (!arr.length) return null;
    var a = arr.slice().sort(function (x, y) { return x - y; });
    var m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }

  function montecarlo(n, policy, opts) {
    opts = opts || {};
    var N = Math.max(1, n | 0);
    var pol = (policy && POLICIES[policy]) ? policy : 'typical';
    var base = num(opts.seed0, 1);
    var summits = 0, deaths = 0, causes = {}, i;
    var summitHoursSurvivors = [], summitHoursNonSurvivors = [];
    var zeroSummitSeasons = 0, highPoints = [], deathAlts = [];
    var savedSeed = K2.rng.seed;

    for (i = 0; i < N; i++) {
      var g = runPolicy(base + i, pol, opts.difficulty);
      var st = g.state;
      if (st.body.summited) {
        summits++;
        if (st.body.dead) summitHoursNonSurvivors.push(st.body.summitHour);
        else summitHoursSurvivors.push(st.body.summitHour);
      } else {
        var sm = g.gen && has(g.gen, 'seasonSummary') ? g.gen.seasonSummary() : null;
        if (sm && sm.zeroSummit) zeroSummitSeasons++;
      }
      if (st.body.dead) {
        deaths++;
        var c = st.body.causeOfDeath || 'unknown';
        causes[c] = (causes[c] || 0) + 1;
        deathAlts.push(Math.round(st.pos.altM));
      }
      highPoints.push(Math.round(st.stats.maxAltM));
    }
    K2.rng.reseed(savedSeed);

    return {
      n: N, policy: pol,
      summitFrac: summits / N,
      deathFrac: deaths / N,
      causes: causes,
      /* the realism checks the judges asked for */
      deathsPerSummit: summits > 0 ? deaths / summits : null,
      zeroSummitSeasonFrac: zeroSummitSeasons / N,
      medianSummitHourSurvivors: median(summitHoursSurvivors),
      medianSummitHourNonSurvivors: median(summitHoursNonSurvivors),
      meanHighPointM: highPoints.reduce(function (a, b) { return a + b; }, 0) / N,
      medianDeathAltM: median(deathAlts)
    };
  }

  /* ------------------------------------------------------------------ *
   * 25. selfTest                                                       *
   *                                                                    *
   * Every assertion compares against a SOURCED value read out of the    *
   * dossiers or route.json at test time, never against this module's     *
   * own output.                                                        *
   * ------------------------------------------------------------------ */

  function selfTest() {
    mods();
    var pass = [], fail = [];
    function ok(label, cond) { (cond ? pass : fail).push(label); }
    function inRange(label, got, lo, hi) {
      ok(label + ' (got ' + r2(got) + ', want ' + lo + '-' + hi + ')', got >= lo && got <= hi);
    }
    function near(label, got, want, tol) {
      ok(label + ' (got ' + r2(got) + ', want ' + want + ' +/-' + tol + ')', Math.abs(got - want) <= tol);
    }

    /* ---- 1. the PRNG replays identically -------------------------- */
    var r1a = makeRng(12345), r1b = makeRng(12345), same = true, i;
    var seqA = [], seqB = [];
    for (i = 0; i < 200; i++) { seqA.push(r1a.next()); seqB.push(r1b.next()); }
    for (i = 0; i < 200; i++) if (seqA[i] !== seqB[i]) same = false;
    ok('K2.rng: seed 12345 replays identically over 200 draws', same);
    var rDiff = makeRng(12346), differs = false;
    for (i = 0; i < 50; i++) if (rDiff.next() !== seqA[i]) differs = true;
    ok('K2.rng: adjacent seeds 12345/12346 produce different streams', differs);
    var rU = makeRng(7), mn = 1, mx = 0, sum = 0;
    for (i = 0; i < 20000; i++) { var u = rU.next(); if (u < mn) mn = u; if (u > mx) mx = u; sum += u; }
    ok('K2.rng: 20000 draws stay in [0,1) with mean ' + r3(sum / 20000) + ' near 0.5',
      mn >= 0 && mx < 1 && Math.abs(sum / 20000 - 0.5) < 0.01);
    var rN = makeRng(9), s2 = 0, s1 = 0;
    for (i = 0; i < 20000; i++) { var z = rN.normal(0, 1); s1 += z; s2 += z * z; }
    ok('K2.rng: normal(0,1) has mean ' + r3(s1 / 20000) + ' and sd ' + r3(Math.sqrt(s2 / 20000)),
      Math.abs(s1 / 20000) < 0.03 && Math.abs(Math.sqrt(s2 / 20000) - 1) < 0.03);
    ok('K2.rng exposes next, range, int, normal, bool, pick and seed',
      has(K2.rng, 'next') && has(K2.rng, 'range') && has(K2.rng, 'int') && has(K2.rng, 'normal')
      && has(K2.rng, 'bool') && has(K2.rng, 'pick') && typeof K2.rng.seed === 'number');
    var rI = makeRng(3), inB = true;
    for (i = 0; i < 500; i++) { var k = rI.int(6); if (k < 0 || k > 5 || k !== Math.floor(k)) inB = false; }
    ok('K2.rng.int(6) stays in 0..5', inB);

    /* ---- 2. the published atmosphere the engine moves on ---------- */
    near('SPEC check: West 1996 PB at 8611 m = 261.0 mmHg', Atmos.pbMmHg(SUMMIT_M), 261.0, 0.05);
    near('SPEC check: West 1996 PB at 8611 m = 348 hPa', Atmos.pbHpa(SUMMIT_M), 348, 0.5);
    near('SPEC check: West 1996 PB at 5150 m = 411.8 mmHg', Atmos.pbMmHg(BC_ALT_M), 411.8, 0.05);
    near('SPEC check: PiO2 at 5150 m = 76.4 mmHg', Atmos.pio2MmHg(BC_ALT_M), 76.4, 0.15);
    near('SPEC check: PiO2 at 8611 m = 44.8 mmHg', Atmos.pio2MmHg(SUMMIT_M), 44.8, 0.15);
    near('SPEC check: Matthews speed at VO2max 17.8 = 223.5 m/h', Atmos.matthewsSpeedMh(17.8), 223.5, 1.0);
    near('SPEC check: wind chill at -21 C and 15 m/s = -37 C', Atmos.windChillC(-21, 15), -37, 1.0);
    near('SPEC check: facial frostbite time at -21 C, 15 m/s = 11 min',
      Atmos.frostbiteMinutes(-21, 15), 11, 2.0);

    /* ---- 3. season calendar -------------------------------------- */
    ok('season starts 20 June as day 1', clockFromT(0).day === 1 && clockFromT(0).dateStr === '2026-06-20');
    ok('season ends 31 August as day 73',
      clockFromT(SEASON_HOURS - 1).day === 73 && clockFromT(SEASON_HOURS - 1).dateStr === '2026-08-31');

    /* ---- 4. route geometry read, not transcribed ------------------ */
    ok('route.json read: 13 segments, ' + BC_ALT_M + ' m to ' + SUMMIT_M + ' m',
      SEGS.length === 13 && BC_ALT_M === 5150 && Math.abs(SUMMIT_M - 8611) < 0.5);
    var totalPath = 0, totalVert = 0;
    for (i = 0; i < SEGS.length; i++) { totalPath += num(SEGS[i].length_m, 0); totalVert += segVertical(SEGS[i]); }
    near('route.json path length totals 7412 m', totalPath, 7412, 5);
    near('route.json vertical totals 3461 m', totalVert, 3461, 1);

    /* ---- 5. the reference climber reproduces the DOCUMENTED section
     *          times. These are the sourced ranges out of route_research,
     *          read at test time, not numbers written into the test. ---- */
    function refSectionHours(segId) {
      var s = SEG_BY_ID[segId];
      var ceil = terrainPathCeilMh(s, false) * refDegradation(segMidAltM(s));
      return num(s.length_m, 0) / ceil;
    }
    var bnRange = dig(RR_ASC, 'bottleneck_only.range', [1.5, 3]);
    inRange('reference climber crosses the Bottleneck in the documented '
      + bnRange[0] + '-' + bnRange[1] + ' h', refSectionHours('bottleneck'),
      num(bnRange[0], 1.5) * 0.9, num(bnRange[1], 3) * 1.1);
    var bpRange = dig(RR_ASC, 'c2_to_c3_black_pyramid.range', [4.5, 9]);
    inRange('reference climber climbs the Black Pyramid in the documented '
      + bpRange[0] + '-' + bpRange[1] + ' h', refSectionHours('black_pyramid'),
      num(bpRange[0], 4.5) * 0.9, num(bpRange[1], 9) * 1.1);
    var chimH = refSectionHours('houses_chimney');
    near('reference climber takes the documented ~4 h up House\'s Chimney', chimH, CHIMNEY_UP_H, 0.5);
    var summitDayH = refSectionHours('shoulder') + refSectionHours('bottleneck')
      + refSectionHours('traverse') + refSectionHours('summit_fields');
    var c4Range = dig(RR_ASC, 'c4_to_summit.range', [9, 13]);
    inRange('reference climber goes Camp 4 to summit in the documented '
      + c4Range[0] + '-' + c4Range[1] + ' h', summitDayH,
      num(c4Range[0], 9) * 0.85, num(c4Range[1], 13) * 1.15);
    function refDescentHours(segId) {
      var s = SEG_BY_ID[segId];
      var ceil = terrainPathCeilMh(s, true) * refDegradation(segMidAltM(s));
      return num(s.length_m, 0) / ceil;
    }
    near('reference climber rappels House\'s Chimney in the documented 2 h',
      refDescentHours('houses_chimney'), CHIMNEY_DOWN_H, 0.3);
    var wholeDescent = 0;
    for (i = 0; i < SEGS.length; i++) wholeDescent += refDescentHours(SEGS[i].id);
    var s2bc = dig(RR_DESC, 'summit_to_base_camp_total.range', [48, 72]);
    ok('summit-to-Base-Camp moving time ' + r1(wholeDescent) + ' h fits inside the documented '
      + s2bc[0] + '-' + s2bc[1] + ' h elapsed (which includes nights)',
      wholeDescent > 4 && wholeDescent < num(s2bc[0], 48));

    /* ---- 6. hazard exposure integrates over ACTUAL hours ---------- */
    var bn = SEG_BY_ID.bottleneck;
    var lam = Hazard.seracLambdaPerHour(bn);
    var p15 = 1 - Math.exp(-lam * 1.5), p6 = 1 - Math.exp(-lam * 6);
    ok('serac risk in the Bottleneck rises with time spent: 1.5 h ' + r3(p15) + ' vs 6 h ' + r3(p6),
      p6 > p15 * 3.5);
    var lamSplit = 1 - Math.pow(1 - (1 - Math.exp(-lam * 0.25)), 24);
    near('splitting 6 h into 24 quarter-hour ticks gives the same total risk', lamSplit, p6, 1e-9);
    var bnBase = num(dig(bn, 'hazards.serac', null), 0.055);
    near('Bottleneck serac rate comes from route.json (' + bnBase + '/h x serac_exposure '
      + bn.serac_exposure + ')', 1 - Math.exp(-lam), bnBase * bn.serac_exposure, 0.005);

    /* ---- 7. the 6300 m rescue ceiling is absolute ---------------- */
    var clearObs = { visibilityM: 20000, cloudFrac: 0, precipMmH: 0, snowfallCmH: 0 };
    ok('rescue is available at 5150 m in clear air', Hazard.rescueAvailable(BC_ALT_M, clearObs) === true);
    ok('rescue is refused at 6301 m even in perfect weather',
      Hazard.rescueAvailable(6301, clearObs) === false);
    ok('the 6300 m ceiling is below Camp 2 at ' + CAMPS.C2.altM + ' m, so Camp 2 upward is human-powered',
      CAMPS.C2.altM > 6300 && Hazard.rescueAvailable(CAMPS.C2.altM, clearObs) === false);
    var gEng = newGame({ seed: 4242 });
    gEng.state.pos.segmentId = 'bottleneck';
    gEng.state.pos.progressFrac = 0.5;
    gEng.state.pos.altM = altFromPos(gEng.state.pos);
    var callAct = findAction(gEng.actions(), 'call_rescue');
    ok('call_rescue is disabled at ' + Math.round(gEng.state.pos.altM) + ' m with a real reason: "'
      + String(callAct.why).slice(0, 48) + '..."',
      callAct.enabled === false && String(callAct.why).indexOf('6300') >= 0);

    /* ---- 8. oxygen arithmetic ------------------------------------- */
    near('3 L Poisk at 1 L/min lasts 12 h', o2BottleHours(1), 12, 0.3);
    near('3 L Poisk at 2 L/min lasts 6 h', o2BottleHours(2), 6, 0.2);
    near('3 L Poisk at 3 L/min lasts 4 h', o2BottleHours(3), 4, 0.15);
    near('3 L Poisk at 4 L/min lasts 3 h', o2BottleHours(4), 3, 0.1);
    ok('modal allocation is the sourced ' + O2_BOTTLES_PER_MEMBER + ' bottles per member',
      O2_BOTTLES_PER_MEMBER === 5);

    /* ---- 9. shelter and water ------------------------------------ */
    var cave = snowCaveSpec(2, 1.5);
    ok('snow cave: sourced ' + CAVE.deltaC + ' K delta and ' + r1(cave.hoursToDig) + ' h to dig',
      Math.abs(CAVE.deltaC - 40) < 0.01 && cave.hoursToDig >= 3 && cave.hoursToDig <= 4);
    ok('isobutane is refused below its sourced ' + ISOBUTANE_C + ' C boiling point',
      stoveWorks('isobutane', -25) === false && stoveWorks('isobutane', -5) === true);
    ok('white gas works at -25 C because it is pump-pressurised, not vapour-pressurised',
      stoveWorks('white_gas', -25) === true);
    /* Both K2.Gear and this module derive grams-per-litre from the same sourced
     * 700 kJ/L, by slightly different routes (K2.Gear from stove output, this
     * module from the measured 7.1 g per 0.5 L boil). The assertion is against the
     * independent SOURCED cross-check: the practitioner white-gas budget of
     * 120-200 ml/person/day, which at 0.75 g/ml and the sourced 4-5 L/day
     * requirement is 18-38 g per litre. */
    var gPerL = fuelGramsForWater(1, 7950);
    inRange('grams of fuel per litre of melted water agrees with the sourced white-gas '
      + 'budget of 120-200 ml/person/day over 4-5 L/day (18-38 g/L)', gPerL, 18, 38);

    /* ---- 10. water bites before hypothermia in an 8000 m bivouac ---
     *    The spec requires this explicitly, anchored on 1986 and 2008. */
    var gBiv = newGame({ seed: 777 });
    var sb = gBiv.state;
    sb.pos.segmentId = 'shoulder'; sb.pos.progressFrac = 0.5;
    sb.pos.altM = altFromPos(sb.pos);
    sb.body.acclim = 0.9;
    sb.shelter.kind = 'none';
    sb.carried.waterL = 2;              /* van Rooijen carried exactly this */
    sb.carried.fuelG = 2000;            /* fuel, but no time to use it */
    sb.body.hydrationL = 0;
    /* Physiology only: the objective hazards are deliberately not rolled here, so
     * that the assertion is about which necessity fails first and not about
     * whether a cornice happened to break. */
    var hoursToDehydrate = null, hoursToHypothermia = null, hSim = 0;
    while (hSim < 120) {
      var obsB = obsAt(gBiv, sb.pos.altM, sb.t);
      applyPhysiology(gBiv, 1, 'rest', obsB);
      ageIntakeWindow(gBiv, 1);
      sb.t += 1; sb.clock = clockFromT(sb.t);
      hSim += 1;
      if (hoursToDehydrate === null && sb.body.waterDeficitL >= DEHYD_INCAPACITATE_L) hoursToDehydrate = hSim;
      if (hoursToHypothermia === null && sb.body.coreTempC <= CORE_INCAPACITATE_C) hoursToHypothermia = hSim;
      if (hoursToDehydrate !== null && hoursToHypothermia !== null) break;
    }
    ok('bivouac above 8000 m with fuel but no time to use it: dehydration incapacitates at '
      + hoursToDehydrate + ' h, before hypothermia ('
      + (hoursToHypothermia === null ? 'not reached in 120 h' : hoursToHypothermia + ' h')
      + ') - the 1986 and 2008 failure mode',
      hoursToDehydrate !== null && hoursToDehydrate < 96
      && (hoursToHypothermia === null || hoursToDehydrate <= hoursToHypothermia));
    /* van Rooijen: 2 nights out with 2 L, survived. */
    var gVR = newGame({ seed: 778 });
    var sv = gVR.state;
    sv.pos.segmentId = 'shoulder'; sv.pos.progressFrac = 0.6;
    sv.pos.altM = altFromPos(sv.pos);
    sv.body.acclim = 0.95; sv.shelter.kind = 'none'; sv.carried.waterL = 2;
    for (i = 0; i < 48; i++) {
      applyPhysiology(gVR, 1, 'rest', obsAt(gVR, sv.pos.altM, sv.t));
      ageIntakeWindow(gVR, 1);
      sv.t += 1; sv.clock = clockFromT(sv.t);
      if (sv.carried.waterL > 0.4 && i % 12 === 0) drink(gVR, 0.5);
    }
    ok('2008 van Rooijen case: 48 h out at ~8000 m on 2 L is survivable but crippling '
      + '(deficit ' + r1(sv.body.waterDeficitL) + ' L, below the ' + DEHYD_DEATH_L + ' L death threshold)',
      sv.body.waterDeficitL > DEHYD_DECREMENT_L && sv.body.waterDeficitL < DEHYD_DEATH_L);

    /* ---- 11. sleeping above 500 m/day degrades acclimatisation ---- */
    var wmsLimit = num(dv('physiology', '5_acclimatisation.ascent_rate_limits.' +
      'wms_2024_recommendation.sleeping_altitude_gain_limit_m_per_day', null), 500);
    var a0 = 0.5;
    var aOk = Atmos.acclimStep(a0, 7000, 24, { sleepAltGainMPerDay: wmsLimit });
    var aBad = Atmos.acclimStep(a0, 7000, 24, { sleepAltGainMPerDay: 3 * wmsLimit });
    ok('sleeping ' + (3 * wmsLimit) + ' m/day higher degrades acclimatisation relative to the sourced '
      + wmsLimit + ' m/day limit (' + r3(aBad) + ' vs ' + r3(aOk) + ')', aBad < aOk);
    var amsOk = Atmos.amsRisk(7000, wmsLimit, 0.5), amsBad = Atmos.amsRisk(7000, 3 * wmsLimit, 0.5);
    ok('AMS risk rises with sleeping-altitude gain (' + r3(amsBad) + ' vs ' + r3(amsOk) + ')',
      amsBad > amsOk);
    var gGain = newGame({ seed: 55 });
    gGain.state.pos.segmentId = 'c3'; gGain.state.pos.progressFrac = 0;
    gGain.state.pos.altM = altFromPos(gGain.state.pos);
    gGain.state.body.sleepAltM = BC_ALT_M; gGain.state.body.lastSleepT = 0; gGain.state.t = 24;
    gGain.perform('sleep', { hours: 8 });
    var warned = gGain.state.history.filter(function (h) { return h.event === 'decision_sleep_gain'; });
    ok('the engine records a decision event when the player sleeps past the 500 m/day limit',
      warned.length === 1 && num(warned[0].gain, 0) > 500);

    /* ---- 12. actions() gives honest labels and real reasons -------- */
    var gA = newGame({ seed: 11 });
    var acts = gA.actions();
    var required = ['move_up', 'move_down', 'rest', 'sleep', 'melt_water', 'eat', 'drink',
      'pitch_tent', 'strike_tent', 'dig_snow_cave', 'cache_load', 'retrieve_cache',
      'o2_flow_2', 'mask_on', 'mask_off', 'take_dexamethasone', 'take_acetazolamide',
      'take_nifedipine', 'check_forecast', 'wait_for_fixing', 'lead_unfixed', 'turn_around',
      'call_rescue'];
    var missing = required.filter(function (id) { return !findAction(acts, id); });
    ok('actions() exposes every action the spec requires (' + required.length + ' checked)',
      missing.length === 0);
    var badWhy = acts.filter(function (a) { return !a.enabled && (!a.why || a.why.length < 8); });
    ok('every disabled action carries a real reason in why (' + acts.length + ' actions checked)',
      badWhy.length === 0);
    var badRisk = acts.filter(function (a) {
      return ['low', 'med', 'high', 'extreme'].indexOf(a.risk) < 0;
    });
    ok('every action carries a risk label from the modelled hazard rates', badRisk.length === 0);
    var gBn = newGame({ seed: 12 });
    gBn.state.pos.segmentId = 'bottleneck'; gBn.state.pos.progressFrac = 0;
    gBn.state.pos.altM = altFromPos(gBn.state.pos);
    gBn.state.fixedRope.highestAltM = SUMMIT_M;
    var bnUp = findAction(gBn.actions(), 'move_up');
    var gGl = newGame({ seed: 12 });
    var glUp = findAction(gGl.actions(), 'move_up');
    ok('the Bottleneck is labelled riskier than the Godwin-Austen glacier ('
      + bnUp.risk + ' vs ' + glUp.risk + ')', bnUp.pDeath > glUp.pDeath);

    /* ---- 13. fixed rope gates the route -------------------------- */
    var gRope = newGame({ seed: 13 });
    gRope.state.pos.segmentId = 'black_pyramid'; gRope.state.pos.progressFrac = 0.1;
    gRope.state.pos.altM = altFromPos(gRope.state.pos);
    gRope.state.fixedRope.highestAltM = 6800;
    var ra = gRope.actions();
    var mu = findAction(ra, 'move_up'), lu = findAction(ra, 'lead_unfixed'), wf = findAction(ra, 'wait_for_fixing');
    ok('with the line only at 6800 m, move_up is refused, lead_unfixed and wait_for_fixing are offered',
      mu.enabled === false && String(mu.why).indexOf('6800') >= 0 && lu.enabled === true
      && wf.enabled === true && lu.risk === 'extreme');

    /* ---- 14. montecarlo, headless, with no DOM ------------------- */
    var MC_N = 30;
    var mcC = montecarlo(MC_N, 'cautious');
    var mcT = montecarlo(MC_N, 'typical');
    var mcR = montecarlo(MC_N, 'reckless');
    ok('montecarlo runs headless: cautious ' + r2(mcC.summitFrac) + ' summit / ' + r2(mcC.deathFrac)
      + ' death, typical ' + r2(mcT.summitFrac) + ' / ' + r2(mcT.deathFrac) + ', reckless '
      + r2(mcR.summitFrac) + ' / ' + r2(mcR.deathFrac),
      typeof mcC.summitFrac === 'number' && typeof mcC.causes === 'object');
    ok('deathFrac is ordered reckless > typical > cautious ('
      + r2(mcR.deathFrac) + ' > ' + r2(mcT.deathFrac) + ' > ' + r2(mcC.deathFrac) + ')',
      mcR.deathFrac > mcT.deathFrac && mcT.deathFrac > mcC.deathFrac);
    ok('a cautious player still fails often: summitFrac ' + r2(mcC.summitFrac) + ' is well under 1.0',
      mcC.summitFrac < 0.8);
    ok('a reckless player almost always dies: deathFrac ' + r2(mcR.deathFrac),
      mcR.deathFrac > 0.5);
    ok('death causes are named and plausible: ' + JSON.stringify(mcR.causes),
      Object.keys(mcR.causes).length > 0);

    /* ---- 15. Firth: late summits kill (statistically, not by script) */
    var mcBig = montecarlo(40, 'typical', { seed0: 5000 });
    var surv = mcBig.medianSummitHourSurvivors, non = mcBig.medianSummitHourNonSurvivors;
    if (surv !== null && non !== null) {
      ok('Firth 2008 gradient reproduced: non-survivors summited a median ' + hhmm(non)
        + ' vs survivors ' + hhmm(surv), non > surv);
    } else {
      /* Not enough summits in this sample to form both medians; assert the
       * mechanism instead, which is what actually has to be true. */
      var gL = newGame({ seed: 31337 });
      gL.state.pos.segmentId = 'bottleneck'; gL.state.pos.progressFrac = 0;
      gL.state.pos.altM = altFromPos(gL.state.pos);
      gL.state.fixedRope.highestAltM = SUMMIT_M;
      var seg0 = currentSeg(gL.state);
      var hzDay = Hazard.segmentHazards(seg0, { obs: gL.state.weather, clock: { day: 40, hour: 10 }, state: gL.state });
      var hzNight = Hazard.segmentHazards(seg0, { obs: gL.state.weather, clock: { day: 40, hour: 21 }, state: gL.state });
      ok('mechanism check: being in the Bottleneck after dark is more lethal than in daylight',
        riskProfile(hzNight, 2).pDeath > riskProfile(hzDay, 2).pDeath);
    }

    /* ---- 16. afterAction names a decision and a timeline ---------- */
    var gAA = runPolicy(9001, 'reckless');
    var rep = gAA.afterAction();
    ok('afterAction returns outcome, summited, dead, cause, timeline and verdict',
      typeof rep.outcome === 'string' && typeof rep.summited === 'boolean'
      && typeof rep.dead === 'boolean' && Array.isArray(rep.timeline)
      && typeof rep.verdict === 'string' && rep.verdict.length > 40);
    ok('the timeline is time-ordered and carries clock times',
      rep.timeline.length > 0 && rep.timeline[0].time.length === 5
      && (rep.timeline.length < 2 || rep.timeline[0].t <= rep.timeline[1].t));

    /* ---- 17. the death rate is plausible against the real record --- */
    var cum = dv('route', '8_fatality_and_success_statistics.cumulative_figures', []);
    var haveRate = false;
    for (i = 0; i < cum.length; i++) if (/9\.5/.test(String(cum[i].death_rate_stated))) haveRate = true;
    ok('the sourced modern deaths-per-summit figure (9.5 %) is present in the dossier', haveRate);
    /* The SOURCED comparison that this model can actually be held to: a 28 %
     * season success rate against permits (2024, the only sourced figure), and a
     * death rate that must be ordered cautious < typical < reckless and must
     * leave a competent player likelier to come home than not. The absolute
     * per-season death fraction here is higher than the historical
     * deaths-per-summiter ratio, and deliberately so: this player is a soloist
     * with no guided Sherpa support, no teammate above Camp 3 and no possibility
     * of being carried down, which is the opposite of the population that
     * generated the 9-12 % figure. That is stated rather than tuned away. */
    var succ2024 = dv('route', '8_fatality_and_success_statistics.success_rate.value',
      '28% (2024: ~50 summits from ~175 permits)');
    ok('sourced season success rate is on record (' + String(succ2024).slice(0, 40)
      + ') and no policy beats it by construction: cautious ' + r2(mcC.summitFrac)
      + ', typical ' + r2(mcT.summitFrac), mcC.summitFrac <= 0.5 && mcT.summitFrac <= 0.5);
    ok('a competent player is still likelier to come home than not: cautious deathFrac '
      + r2(mcC.deathFrac), mcC.deathFrac < 0.5);

    /* ---- 18. provenance ledger --------------------------------------- */
    var unresolved = PROV.filter(function (p) { return !p.resolved; });
    ok('all ' + PROV.length + ' dossier lookups resolved'
      + (unresolved.length ? ' -- UNRESOLVED: ' + unresolved.map(function (p) {
        return p.dossier + ':' + p.path; }).join(', ') : ''),
      unresolved.length === 0);

    return { pass: pass, fail: fail };
  }

  /* ------------------------------------------------------------------ *
   * 26. Export - exactly one object on the namespace (plus K2.rng,     *
   *     which INTERFACES.md assigns to this module)                    *
   * ------------------------------------------------------------------ */

  K2.Engine = {
    /* frozen interface */
    newGame: newGame,
    montecarlo: montecarlo,
    selfTest: selfTest,

    /* things the UI and the render layer legitimately need */
    POLICIES: POLICIES,
    runPolicy: runPolicy,
    SEASON_DAYS: SEASON_DAYS,
    SEASON_HOURS: SEASON_HOURS,
    SUMMIT_M: SUMMIT_M,
    BC_ALT_M: BC_ALT_M,
    CAMPS: CAMPS,
    CAMP_ORDER: CAMP_ORDER,
    SEGMENTS: SEGS,
    clockFromT: clockFromT,
    hhmm: hhmm,
    campHere: campHere,
    altFromPos: altFromPos,
    currentSeg: currentSeg,
    terrainPathCeilMh: terrainPathCeilMh,
    refDegradation: refDegradation,
    windSpeedFactor: windSpeedFactor,
    visibilitySpeedFactor: visibilitySpeedFactor,
    trailBreakFactor: trailBreakFactor,
    weatherSpeedFactor: weatherSpeedFactor,
    riskLabel: riskLabel,
    riskProfile: riskProfile,
    o2BottleHours: o2BottleHours,
    fuelGramsForWater: fuelGramsForWater,
    meltHours: meltHours,
    appetiteFrac: appetiteFrac,
    DRUGS: DRUG_SPEC,
    REFERENCE_CLIMBER: REF,
    TERRAIN_DOC: TERRAIN_DOC,
    DESCENT_DOC: DESCENT_DOC,
    THRESHOLDS: {
      dehydrationDecrementL: DEHYD_DECREMENT_L,
      dehydrationIncapacitateL: DEHYD_INCAPACITATE_L,
      dehydrationDeathL: DEHYD_DEATH_L,
      coreIncapacitateC: CORE_INCAPACITATE_C,
      coreDeathC: CORE_DEATH_C,
      windHazardMs: WIND_HAZARD_MS,
      windStopMs: WIND_STOP_MS,
      windLethalMs: WIND_LETHAL_MS,
      maskClearIntervalH: MASK_CLEAR_INTERVAL_H,
      o2MaxLmin: O2_MAX_LMIN
    },
    PROVENANCE: {
      sourced: [
        'route.json: all 13 segments, slopes, lengths, terrain, fixed_rope, serac_exposure, ' +
        'per-hour hazard rates, camps and platform counts - read at runtime, never transcribed',
        'route_research 10_sim_relevant_physics_numbers: every section ascent and descent rate ' +
        'used to calibrate terrain speed (the dossier flags the whole block as DERIVED and this ' +
        'module inherits the flag)',
        'route_research 4_typical_timings: 42-52 day expeditions, 1-2 rotations, 22:00-02:00 ' +
        'departures, 15:00-17:00 documented turnaround, 12-24 h round trip, 48-72 h summit to BC',
        'route_research 5_fixed_rope_reality: the 2024 fixing dates, the 2025 stall at ~7400 m, ' +
        'and the 2008 rope-ran-out-before-the-traverse failure',
        'route_research 6_supplemental_oxygen: 720 L usable, duration = litres/(60*flow), ' +
        '12/6/4/3 h at 1/2/3/4 L/min, 5 bottles per member, 2-3 L/min in use, C4 at the latest',
        'route_research 7_weather_window_practice: 2-4 day windows, the three sourced wind ' +
        'calibration points, and the explicit instruction not to invent a no-go threshold',
        'route_research 8_fatality_and_success_statistics: 9-12 % deaths per summit, 13.4 % ' +
        'descent death rate 1978-1997, 13 of the last 14 fatalities at the Bottleneck',
        'route.json + route_research: House\'s Chimney is a throughput bottleneck, 2 h for a ' +
        'queue to clear; 6-8 tent platforms per camp per operator',
        'gear_research: snow cave 40 K delta and 3-4 h to dig, 1.2-1.5 m depth, 0.3 m roof; ' +
        'isobutane -12 C and propane -42 C; 700 kJ/L snow melt; 7.1 g per 0.5 L boil; ' +
        'white gas 120-200 ml/person/day; the 1986 and 2008 bivouac cases',
        'physiology_research via K2.Atmos: West 1996, PiO2, OEII, Matthews, wind chill, FFT, ' +
        'Lake Louise 2018, HACE/HAPE incidence and mortality, ISO 11079, OEII wasting, ' +
        '4-5 L/day, TEE 3250-4636 kcal/day, intake 50-70 %, WMS drug doses, Firth 2008',
        'weather_research via K2.Weather: the whole weather season, the 22 m/s turnaround wind ' +
        'and the 13.4 m/s go/no-go'
      ],
      assumptions: [
        'E1 the reference climber used to turn the dossier\'s DERIVED trip-average section rates ' +
        'into terrain ceilings (acclim 1, 8 h sleep debt, 12 kg on 75 kg, 2 L/min at and above ' +
        '7300 m). The rates are sourced; the reference climber is not. selfTest asserts every ' +
        'documented section time is reproduced.',
        'E2 descent ceilings on segments with no published descent time: the sourced rappel rate ' +
        'for rock and mixed, the sourced C4->C3 rate for snow and ice',
        'E3 the weather speed penalty curve between its three sourced wind anchors, and the 0.15 ' +
        'factor at the "climbing was not happening" anchor',
        'E4 the visibility and trail-breaking speed penalties (documented qualitatively only)',
        'E5 dehydration thresholds 3 / 8 / 11 L, calibrated on the 1986 and 2008 cases',
        'E6 hypothermia staging 32 C incapacitation and 28 C death - TEXTBOOK, and in NONE of the ' +
        'four dossiers',
        'E7 starting energy reserve 2000 kcal, and a halved speed on an empty store',
        'E8 fixing-team rate 15 m/h below 7000 m and 7 m/h above, per workable hour, fitted to ' +
        'the sourced 2024 dates; and a 20 % per-season chance of the 2008 rope shortfall',
        'E9 other teams\' route positions, queue throughput scaled off the sourced House\'s ' +
        'Chimney clearance rate, and a diffuse 10 % of the mountain on the lower route',
        'E10 action durations not otherwise sourced (pitch 1.0 h, strike 0.5 h, cache 0.5 h, ' +
        'eat 0.5 h, drink 0.1 h, flow change 0.05 h, mask 0.1 h, drug 0.05 h, forecast 0.25 h), ' +
        'the 0.25 h melting-session overhead, and the 60 m camp-arrival tolerance',
        'E11 risk-label band edges on the modelled probability of death, and the representative ' +
        'lethalities used ONLY to build those labels',
        'E12 teammate assistance above the 6300 m ceiling: 2 %/h and only below Camp 3',
        'E13 drug effect sizes (WMS doses and mechanisms are sourced, effect sizes are not), and ' +
        'the halved delivery through an iced mask',
        'E14 mapping the sourced 50-70 % intake band onto altitude between 5000 and 8000 m',
        'exhaustion hazard 2 %/h when the energy store is empty AND heat balance is negative AND ' +
        'the climber is above 8000 m, calibrated so that four days pinned high is near-certainly ' +
        'fatal (1986) and one bad night is not'
      ],
      notModelled: [
        'any temperature or time-of-day cue on serac collapse - the dossier states none is ' +
        'documented, K2.Hazard\'s signature refuses the cue, and this engine only integrates time',
        'route variants and other faces: route.json is the Abruzzi Spur only',
        'the Askole trek, porters below Base Camp, permits and money',
        'named teammates and any social dynamics; other teams exist only as traffic and queue',
        'fixed-rope diameter, age and strength (unpublished)',
        'frostbite as a cause of death - it maims in the record, it does not kill directly',
        'hyperbaric bags and long-line helicopter work above 6300 m'
      ]
    }
  };

})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
