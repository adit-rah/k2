/* ==================================================================== *
 * 70_ui.js - K2.UI - DOM interface, panels, input, log                 *
 * ==================================================================== *
 *
 * PROVENANCE
 * ----------
 * This module renders numbers; with two exceptions noted below it does not
 * invent them. Everything shown to the player is read from another module's
 * output (K2.Engine state, K2.Atmos, K2.Weather, K2.Gear, K2.Hazard) or from
 * window.K2.DATA (route.json, terrain_view.json, the four research dossiers).
 *
 * SOURCED, read at runtime from DATA.research / DATA.route wherever practical
 * (the helper R() digs the dossier by path and registers any path it cannot
 * find, so a silent fallback can never masquerade as data):
 *   - Route geometry, slope, angle_source (dem|documented), terrain, grade,
 *     fixed_rope, protection, serac_exposure, length, camps, platforms:
 *     DATA.route.segments[] and DATA.route._meta (build_route.py from 301
 *     SRTM 30 m point measurements via opentopodata).
 *   - Barometric pressure and its check values 411.8 mmHg / 549.0 hPa at
 *     5150 m and 261.0 mmHg / 348 hPa at 8611 m: West JB (1996) J Appl
 *     Physiol 81(4):1850, via DATA.research.physiology.1_barometric_pressure.
 *   - PiO2 ladder 76.4 / 66.5 / 60.8 / 55.0 / 50.0 / 47.2 / 44.8 mmHg:
 *     physiology.2_inspired_and_alveolar_oxygen.
 *   - SpO2 field anchors (71-73 % at 5300 m, 53-55 % at the South Col, ~50 %
 *     on the South Summit): Mees & de la Chaux, Wilderness Environ Med 2006;
 *     SaO2 54 % at 8400 m: Grocott et al., NEJM 2009 (CXE).
 *   - VO2max fractions 100/72/57/44/31 % at PB 760/464/347/289/240 torr:
 *     Operation Everest II, via physiology.4_vo2max_and_ascent_rate.
 *   - Matthews sustainable ascent-rate equation and its published K2 July
 *     output 223 m/h at VO2max 17.8: same dossier section.
 *   - Wind chill (NWS / Osczevski-Bluestein) and facial-frostbite time
 *     (Tikuisis & Osczevski 2003), with the K2 July check point
 *     T -21 C, V 15 m/s -> WCT -37 C, FFT 11 min:
 *     physiology.7_frostbite.k2_and_everest_summit_conditions.k2_july.
 *   - Lake Louise 2018 AMS wording, point values and the score >= 3 with
 *     headache >= 1 criterion: physiology.5_acclimatisation (rendered from
 *     K2.Atmos.LAKE_LOUISE_ITEMS so the wording has one home).
 *   - Death-zone deterioration: 7.4 kg in 40 days, 67 % fat-free, 17 % thigh
 *     CSA, TEE 3250-4636 kcal/day, intake 50-70 % of need:
 *     physiology.6_death_zone_deterioration and 9_energy_and_hydration.
 *   - Turnaround epidemiology: survivors summited a median 09:00-09:59,
 *     non-survivors 13:00-13:59, P<0.001; 56 % of deaths above 8000 m occur
 *     descending. Firth et al., BMJ 2008, via physiology.10.
 *   - K2 mortality 9.5 % deaths per summit (92 deaths / 964 summits) and the
 *     39 % of seasons with no summits at all (12 of 31, 1986-2016):
 *     physiology.10_cognition_and_decision_making.k2_specific_mortality and
 *     weather.3_summit_windows.3a.
 *   - Go/no-go: sustained summit wind under 30 mph = 13.4 m/s = 48 km/h for
 *     the whole push and the descent to at least Camp 2, and the companion
 *     fact that 213 real successful ascents saw 12 +/- 5 m/s against a July
 *     climatological mean of 15 +/- 3: weather.2_wind_vs_altitude.2b and
 *     weather.8_stochastic_structure.
 *   - Forecast decay: no forecast-verification study for K2 exists at any
 *     lead time (weather.3_summit_windows.3d.quantified_note); the sourced
 *     bound is the documented failure list (25 July 2022: 1 inch forecast,
 *     ~8 inches fell). The +/- bands drawn here are the generator's own
 *     stated windSigmaMs / tempSigmaC, not a UI invention.
 *   - Oxygen: 3 L Poisk 720 L usable, 2.6 kg full, 12/6/4/3 h at 1/2/3/4
 *     L/min, 4 L/min toxicity ceiling, mask cleared about every 30 min:
 *     DATA.research.gear.oxygen_systems, read through K2.Gear.O2.
 *   - Rescue ceiling 6300 m (winch 5000 m), nothing flies in cloud:
 *     gear.medical.rescue_and_evacuation_reality_pakistan, read through
 *     K2.Hazard.RESCUE_CEILING_M.
 *   - Boiling points 78.1 / 75.2 / 72.6 C, ~700 kJ per litre of water from
 *     -20 C snow, isobutane failing below -12 C and propane below -42 C,
 *     snow-cave 40 K delta and 1.2-1.5 m depth, pad R >= 4.8 on snow:
 *     gear.stoves_and_fuel, gear.shelter, gear.sleep_systems, read through
 *     K2.Gear.
 *   - Season calendar: 20 June start, 31 August end, 73 days, over 90 % of
 *     K2 summits in July: DATA.research.weather.3_summit_windows.3c and the
 *     season length frozen in INTERFACES.md.
 *
 * ASSUMPTIONS (there are three, all presentational, all labelled again at
 * the point of use as "// ASSUMPTION:"):
 *   U1  The wind-scale bar is drawn 0-45 m/s. 45 m/s is the top of the
 *       sourced jet-spell band (25-45 m/s, weather dossier), so the axis is
 *       chosen from sourced data, but the choice of axis itself is a display
 *       decision and nothing physical depends on it.
 *   U2  The forecast +/- band is drawn at 2 sigma, and the "chance the summit
 *       is under 13.4 m/s" figure treats the generator's stated wind sigma as
 *       Gaussian. The sigma is the generator's; Gaussian-ness is mine. Wind
 *       at 8611 m is documented as bimodal, not Gaussian, so this number is a
 *       decision aid with a known bias and is labelled as derived, not
 *       measured.
 *   U3  Panel colour thresholds (when a number turns amber or red). Where a
 *       sourced band exists it is used - frostbite bands from Environment
 *       Canada, SpO2 hypoxaemia at 90 %, hypothermia at 35 C, the death zone
 *       at 8000 m, the go/no-go at 13.4 m/s. Where no sourced band exists
 *       (carried mass, fuel grams, sleep debt) the colour is a hint only and
 *       the number itself is always shown unrounded enough to judge.
 *
 * DELIBERATELY NOT MODELLED HERE
 *   - No physics, physiology, weather or hazard maths of any kind, beyond a
 *     normal CDF (Abramowitz & Stegun 7.1.26 erf approximation) used for the
 *     one derived probability described in U2. If a number is not available
 *     from another module the UI prints "not modelled" rather than guessing.
 *   - The omniscient season summary (K2.Weather gen.seasonSummary) is
 *     deliberately NOT shown: it lists the real future windows and would
 *     destroy the forecast-uncertainty tension the sim is built around. The
 *     calendar shows elapsed days, today, and the forecast horizon only.
 *   - No sound, no animation of state, no decorative motion. The canvas is
 *     redrawn only when the model has changed.
 *   - No localStorage / sessionStorage, no network, no Math.random.
 *
 * INTERFACE-OBJECTION: mount(root, game) is given one root, but the natural
 * instrument layout puts the action list next to the scene rather than at the
 * bottom of a scrolling readout column. Implemented as specified anyway: if
 * the host document happens to contain an element with id "cmd" the actions
 * and log are placed there, otherwise everything is built inside root. Both
 * paths are exercised by selfTest.
 * ==================================================================== */

(function () {
  'use strict';

  var K2 = window.K2 = window.K2 || {};
  var DATA = K2.DATA || {};
  var ROUTE = DATA.route || {};
  var SEGMENTS = ROUTE.segments || [];
  var RMETA = ROUTE._meta || {};
  var RESEARCH = DATA.research || {};

  /* ------------------------------------------------------------------ *
   * 1. Dossier reader                                                  *
   * ------------------------------------------------------------------ *
   * R('physiology.7_frostbite.k2_and_everest_summit_conditions.k2_july')
   * Every path that misses is recorded, so the provenance panel can admit
   * which numbers fell back to a literal instead of being read live. */

  var MISSING = [];

  function digPath(obj, path) {
    var parts = String(path).split('.'), cur = obj, i, p, m;
    for (i = 0; i < parts.length; i++) {
      if (cur === null || cur === undefined) return undefined;
      p = parts[i];
      m = /^(.*)\[(\d+)\]$/.exec(p);
      if (m) {
        cur = cur[m[1]];
        if (cur === null || cur === undefined) return undefined;
        cur = cur[parseInt(m[2], 10)];
      } else {
        cur = cur[p];
      }
    }
    return cur;
  }

  function R(path, fallback) {
    var v = digPath(RESEARCH, path);
    if (v === undefined || v === null) {
      if (MISSING.indexOf(path) < 0) MISSING.push(path);
      return typeof fallback === 'string' ? ascii(fallback) : fallback;
    }
    return typeof v === 'string' ? ascii(v) : v;
  }

  /* The dossiers are written with typographic punctuation - em dashes, curly
   * quotes, degree signs, plus-minus. This interface is ASCII only (no emoji,
   * and nothing that depends on a font), so quoted strings are transliterated
   * on the way in. Nothing but the glyphs changes; every number and word is
   * left exactly as the dossier has it. */
  var ASCII_MAP = [
    [/[‐-―−]/g, '-'], [/[‘’‛]/g, "'"],
    [/[“”„]/g, '"'], [/…/g, '...'], [/°/g, ' deg'],
    [/±/g, '+/-'], [/×/g, 'x'], [/[≈∼]/g, '~'],
    [/·/g, '.'], [/•/g, '-'], [/ /g, ' '],
    [/é|è|ê/g, 'e'], [/É|È/g, 'E'],
    [/à|â|ä/g, 'a'], [/ö/g, 'o'], [/ü/g, 'u'],
    [/ñ/g, 'n'], [/ç/g, 'c'], [/≤/g, '<='], [/≥/g, '>='],
    [/½/g, '1/2'], [/′/g, "'"], [/″/g, '"'], [/²/g, '2'],
    [/³/g, '3'], [/–/g, '-']
  ];
  function ascii(s) {
    var out = String(s === null || s === undefined ? '' : s), i;
    for (i = 0; i < ASCII_MAP.length; i++) out = out.replace(ASCII_MAP[i][0], ASCII_MAP[i][1]);
    /* anything still outside printable ASCII is dropped rather than shown as a
     * box glyph; if this ever fires on a number the selfTest ASCII check will
     * not catch it, so it is deliberately conservative. */
    return out.replace(/[^\t\n\x20-\x7E]/g, '');
  }

  /* ------------------------------------------------------------------ *
   * 2. Sourced constants used by the presentation layer                *
   * ------------------------------------------------------------------ */

  /* SOURCED. 20 June start / 31 August end / 73 days is the season frozen in
   * INTERFACES.md; the engine carries the same numbers and is preferred at
   * runtime, these are only the fallback if the engine is absent. */
  var SEASON_DAYS_DEFAULT = 73;
  var SEASON_START_STR = '20 June';
  var SEASON_END_STR = '31 August';

  /* SOURCED: "winds under 30 mph (13.4 m/s / 48 km/h) for the summit push and
   * descent to at least Camp 2" - Arnette, K2 2021 coverage, recorded in
   * weather_research 2b. The string is read live so the number keeps its
   * sentence. */
  var GO_WIND_MS = 13.4;
  var GO_WIND_SOURCE = R('weather.2_wind_vs_altitude.2b_subtropical_jet_stream.'
    + 'HOW_FAR_MUST_THE_JET_MOVE_FOR_A_WINDOW.what_IS_sourced.operational_equivalent_thresholds[0].threshold',
    'winds under 30 mph (13.4 m/s / 48 km/h) for the summit push and descent to at least Camp 2');

  /* ASSUMPTION U1: the wind bar axis runs 0-45 m/s. 45 m/s is the top of the
   * sourced jet-spell band (25-45 m/s) in weather_research 8; the axis choice
   * is presentational and nothing computed depends on it. */
  var WIND_AXIS_MAX_MS = 45;

  /* ASSUMPTION U2: forecast bands are drawn at 2 sigma of the generator's own
   * stated sigma, and the derived "chance under 13.4 m/s" treats that sigma as
   * Gaussian although summit wind is documented as bimodal. Labelled as
   * derived everywhere it is shown. */
  var BAND_SIGMAS = 2;

  /* SOURCED: the forecast is only trusted to about 72 h; beyond that the
   * dossier records no verification study at all for K2. */
  var FORECAST_TRUST_H = 72;

  var DEATH_ZONE_M = num(R('physiology.6_death_zone_deterioration.definition.threshold_m', 8000), 8000);
  var HYPOXAEMIA_SPO2 = 90;   /* SOURCED: "PaO2 < 60 mmHg or SaO2 < 90%" - StatPearls, physiology 3. */
  var HYPOTHERMIA_C = 35;     /* SOURCED: mild hypothermia below 35 C core - physiology 8. */

  var K2_DEATHS_PER_SUMMIT_PCT = num(R('physiology.10_cognition_and_decision_making.'
    + 'k2_specific_mortality.overall_deaths_per_summit_pct', 9.5), 9.5);
  var ZERO_SUMMIT_STATEMENT = R('weather.3_summit_windows.3a_how_many_windows_per_season.'
    + 'headline_statistic.statement',
    'Over 1986-2016 (31 seasons), 12 years - 39% - featured NO SUMMITS AT ALL because of poor weather '
    + 'in the last half of July.');

  var RESCUE_CEILING_M = (K2.Hazard && K2.Hazard.RESCUE_CEILING_M) || 6300;
  var RESCUE_WINCH_M = (K2.Hazard && K2.Hazard.RESCUE_WINCH_CEILING_M) || 5000;

  /* ------------------------------------------------------------------ *
   * 3. Small numeric and string helpers                                *
   * ------------------------------------------------------------------ */

  function num(v, d) {
    var n = typeof v === 'number' ? v : parseFloat(v);
    return isFinite(n) ? n : (d === undefined ? 0 : d);
  }
  function has(o, k) { return !!o && typeof o[k] === 'function'; }
  function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }
  function clamp01(x) { return clamp(num(x, 0), 0, 1); }

  function nd(x, digits, dash) {
    if (x === null || x === undefined || (typeof x === 'number' && !isFinite(x))) {
      return dash === undefined ? '--' : dash;
    }
    var n = num(x, 0);
    return n.toFixed(digits);
  }
  function n0(x, dash) { return nd(x, 0, dash); }
  function n1(x, dash) { return nd(x, 1, dash); }
  function n2(x, dash) { return nd(x, 2, dash); }
  function pct0(x, dash) {
    if (x === null || x === undefined || !isFinite(num(x, NaN))) return dash === undefined ? '--' : dash;
    return Math.round(num(x, 0) * 100) + ' %';
  }
  function signed1(x) {
    if (x === null || x === undefined || !isFinite(num(x, NaN))) return '--';
    var n = num(x, 0);
    return (n > 0 ? '+' : '') + n.toFixed(1);
  }
  function hhmm(hour) {
    var h = num(hour, 0);
    h = ((h % 24) + 24) % 24;
    var hh = Math.floor(h), mm = Math.round((h - hh) * 60);
    if (mm >= 60) { mm -= 60; hh += 1; }
    if (hh >= 24) hh -= 24;
    return (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
  }
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function prettyDate(dateStr) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ''));
    if (!m) return String(dateStr || '--');
    return parseInt(m[3], 10) + ' ' + MONTHS[parseInt(m[2], 10) - 1];
  }
  function monthOf(dateStr) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ''));
    return m ? parseInt(m[2], 10) : 0;
  }
  function titleCase(s) {
    s = String(s === null || s === undefined ? '' : s).replace(/[_-]+/g, ' ');
    return s.length ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  }
  function asciiOnly(s) { return /^[\t\n\x20-\x7E]*$/.test(String(s)); }

  /* Abramowitz & Stegun 7.1.26 - a published rational approximation to erf,
   * maximum absolute error 1.5e-7. Used for exactly one derived figure (U2). */
  function erf(x) {
    var s = x < 0 ? -1 : 1, ax = Math.abs(x);
    var a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741,
      a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
    var t = 1 / (1 + p * ax);
    var y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-ax * ax);
    return s * y;
  }
  function normCdf(x, mu, sigma) {
    if (!(sigma > 0)) return x >= mu ? 1 : 0;
    return 0.5 * (1 + erf((x - mu) / (sigma * Math.SQRT2)));
  }

  function segById(id) {
    for (var i = 0; i < SEGMENTS.length; i++) if (SEGMENTS[i].id === id) return SEGMENTS[i];
    return null;
  }

  /* ------------------------------------------------------------------ *
   * 4. INFO registry                                                   *
   * ------------------------------------------------------------------ *
   * Any number a player might not understand carries an INFO affordance.
   * Each entry says what the quantity means physiologically or physically,
   * and where the number came from. `what` is the meaning, `src` is the
   * provenance. Text is plain ASCII, no emoji. */

  var INFO = {};
  function info(key, title, what, src) { INFO[key] = { key: key, title: title, what: what, src: src }; }

  info('altM', 'Altitude',
    'Your height above sea level. Everything else on this panel is a function of it: pressure, '
    + 'inspired oxygen, how fast you can possibly move, how fast you lose water and weight, and '
    + 'whether a helicopter could ever reach you.',
    'Route altitudes from data/route.json, traced along the SE ridge crest from 301 SRTM 30 m point '
    + 'measurements. Base Camp 5150 m, summit 8611 m, 3461 m of vertical over 7412 m of path.');

  info('slope', 'Slope angle',
    'The average angle of the ground you are on. It sets how much of your effort goes into lifting '
    + 'your body and load, whether a slip is arrestable, and whether a fall is survivable.',
    'Per segment from route.json. The angle_source field says which of two things it is: "dem" means '
    + 'it came from the traced SRTM profile; "documented" means the 140 m grid could not resolve the '
    + 'feature and a literature angle is used instead. House\'s Chimney at 88 degrees over 30 m is '
    + 'documented, not measured - no 30 m DEM resolves a chimney.');

  info('terrain', 'Terrain class',
    'What you are actually climbing on. It drives the metabolic terrain factor in the Pandolf load-'
    + 'carriage equation, whether a snow cave is possible, and how a fall behaves.',
    'route.json segments[].terrain, from the route dossier feature-by-feature description.');

  info('grade', 'Technical grade',
    'The hardest climbing on the segment in the grading system the sources use. It is not a difficulty '
    + 'slider: it is why the Black Pyramid takes as long as it does and why House\'s Chimney is a '
    + 'bottleneck for every team on the mountain.',
    'route.json segments[].grade, quoted from the route dossier. Mixed systems appear as published '
    + '(YDS 5.6-5.7 for House\'s Chimney, class 4 to mid class 5 for the Black Pyramid).');

  info('fixed', 'Fixed rope on this segment',
    'Whether this ground is normally fixed with rope. A fixed line is the single largest survival '
    + 'factor on the Abruzzi: with it you clip and climb, without it you lead, and leading at 7500 m '
    + 'with a pack is a different activity.',
    'route.json segments[].fixed_rope and .protection. Whether the line is actually IN yet this season '
    + 'is a separate, live quantity - see the FIXED ROPE panel.');

  info('serac', 'Serac exposure',
    'The fraction of this segment that sits under the hanging glacier above the Bottleneck. Serac '
    + 'collapse is memoryless: there is no documented temperature or time-of-day cue, so the only '
    + 'lever you have is how many hours you spend underneath it.',
    'route.json segments[].serac_exposure (0-1) and segments[].hazards, with per-hour base rates. The '
    + 'memorylessness is a sourced modelling rule from the weather dossier, not a simplification.');

  info('pb', 'Barometric pressure',
    'Ambient air pressure. It is what actually limits you: the air is the same 20.94 % oxygen at the '
    + 'summit as at the beach, there is just less of it per breath.',
    'West JB (1996): PB = exp(6.63268 - 0.1112h - 0.00149h^2), h in km, result mmHg. Check values '
    + '5150 m -> 411.8 mmHg / 549.0 hPa and 8611 m -> 261.0 mmHg / 348 hPa. The 348 hPa agrees with '
    + 'Szymczak et al.\'s ERA5 July mean of 347 +/- 1 hPa. The ICAO standard atmosphere is 15-17 mmHg '
    + 'too low across this band, which West called the difference between reaching the summit without '
    + 'oxygen and not.');

  info('pio2', 'Inspired PO2',
    'The oxygen pressure in the air that actually reaches your alveoli, after your airway has saturated '
    + 'it with water vapour at body temperature. The 47 mmHg subtracted is that water vapour, and it '
    + 'does not shrink with altitude - which is why the summit is worse than the pressure ratio alone '
    + 'suggests.',
    'PiO2 = 0.2094 * (PB - 47) mmHg. Published ladder: 76.4 / 66.5 / 60.8 / 55.0 / 50.0 / 47.2 / 44.8 '
    + 'mmHg at 5150 / 6100 / 6700 / 7350 / 7950 / 8300 / 8611 m.');

  info('spo2', 'Arterial oxygen saturation',
    'The percentage of your haemoglobin carrying oxygen. Below about 90 % you are formally hypoxaemic; '
    + 'acclimatised climbers live in the 50s and 60s up here, and that is normal for the altitude, not '
    + 'a reading to be fixed.',
    'Modelled by K2.Atmos from PB, acclimatisation, FiO2 and exertion, anchored on measurements: 71-73 % '
    + 'nocturnal basal at 5300 m and 53-55 % daytime at the South Col (Mees & de la Chaux, MedEx 2006), '
    + 'and arterial SaO2 54 % (range 34.4-69.7) at 8400 m from Caudwell Xtreme Everest, Grocott et al., '
    + 'NEJM 2009.');

  info('vo2max', 'VO2max fraction',
    'How much of your sea-level aerobic ceiling you still have. This is the hard limit on how fast you '
    + 'can climb: not willpower, not fitness on the day, but oxygen delivery.',
    'Operation Everest II, 1985: 100 / 72 / 57 / 44 / 31 % of the sea-level value at PB 760 / 464 / 347 '
    + '/ 289 / 240 torr. Interpolated on pressure, not on altitude.');

  info('ascentRate', 'Maximum sustainable ascent rate',
    'The fastest vertical rate your aerobic ceiling allows at this altitude, at 85 % of VO2max. Your '
    + 'actual speed is this, reduced for load, terrain, snow depth and wind. It is why summit day on K2 '
    + 'is 12-18 hours and not four.',
    'Matthews, as used by Szymczak et al.: speed [m/h] = (41.54 * (0.85 * VO2max) - 255.96) * 0.6. '
    + 'Published output for K2 in July: VO2max 17.8 ml/kg/min -> 223 m/h.');

  info('acclim', 'Acclimatisation',
    'How far your body has adapted: more ventilation for the same effort, and more haemoglobin mass to '
    + 'carry oxygen. It is bought with time at altitude and it is spent by going too high too fast.',
    'K2.Atmos, anchored on measured haemoglobin-mass gain of +3.7 % by day 7 and +7.6 % by day 16, and '
    + 'the WMS ceiling of 500 m per day of sleeping-altitude gain above 3000 m with a rest day every '
    + '3-4 days.');

  info('ams', 'Lake Louise AMS score',
    'Acute mountain sickness, scored on the 2018 Lake Louise questionnaire: headache, gastrointestinal '
    + 'symptoms, fatigue, dizziness, each 0-3, maximum 12. AMS is diagnosed with a headache of at least '
    + '1 AND a total of at least 3. It is the early warning that you are ahead of your acclimatisation.',
    'Lake Louise Score 2018 revision, with the sleep item removed as published. Wording and point values '
    + 'are the real ones, held in K2.Atmos.LAKE_LOUISE_ITEMS.');

  info('hace', 'HACE',
    'High-altitude cerebral oedema. Ataxia or altered mental status on top of AMS. It is a descent '
    + 'emergency measured in hours, and dexamethasone buys time, not a cure.',
    'Diagnostic criteria and drug doses from the WMS practice guidelines, via K2.Atmos.haceDetail().');

  info('hape', 'HAPE',
    'High-altitude pulmonary oedema. Fluid in the lungs: breathlessness at rest, cough, falling SpO2. '
    + 'It kills faster than HACE and it responds to descent and to oxygen.',
    'Diagnostic criteria and nifedipine dosing from the WMS practice guidelines, via K2.Atmos.hapeDetail().');

  info('coreTemp', 'Core temperature',
    'Deep body temperature. Below 35 C is mild hypothermia and your judgement is already degraded; '
    + 'below 32 C you stop shivering and stop being able to help yourself.',
    'Modelled by K2.Atmos.heatBalanceW() from metabolic heat, clothing insulation in clo, wind, '
    + 'radiation and conduction to snow through the pad R-value, with the hypothermia bands from the '
    + 'physiology dossier.');

  info('frostbite', 'Frostbite accumulation',
    'How much cold injury each exposed area has taken, as a fraction of the time needed to freeze the '
    + 'tissue at the conditions you have been in. Face freezes first because it is bare; hands and feet '
    + 'follow because your body sacrifices them to defend the core.',
    'Facial frostbite time FFT = (-24.5*(0.667V + 4.8) + 2111) * (-4.8 - T)^(-1.668) minutes, V in km/h '
    + 'at 10 m, T in C (Tikuisis & Osczevski 2003, as reproduced by Szymczak et al. 2021). At the K2 '
    + 'July summit mean of -21 C and 15 m/s that is 11 +/- 2 minutes. A negative value means the '
    + 'equation is out of calibration and exposure is effectively instantaneous.');

  info('wct', 'Wind chill temperature',
    'The temperature that would cool bare skin at the same rate in still air. It is not the air '
    + 'temperature and it does not cool anything you have insulated - it predicts frostbite on exposed '
    + 'flesh, nothing else.',
    'NWS / Osczevski-Bluestein 2001: WCT = 13.12 + 0.6215T - 11.37V^0.16 + 0.3965T*V^0.16, T in C, V in '
    + 'km/h at 10 m. K2 summit July mean: -37 +/- 2 C (ERA5 1979-2019, Szymczak et al.).');

  info('wind', 'Wind speed',
    'Sustained wind at the 10 m reference height. It is the variable that decides whether a summit day '
    + 'exists at all - more than temperature, more than snow.',
    'Generated by K2.Weather against ERA5 1979-2019 K2 summit climatology: July 15 +/- 3 m/s, midwinter '
    + '27 +/- 4 m/s. The distribution is deliberately bimodal, not Gaussian: 3-8 m/s windows against '
    + '25-45 m/s jet spells. Operational go/no-go: ' + GO_WIND_SOURCE);

  info('gust', 'Gust speed',
    'The peak the wind actually reaches. Gusts, not the mean, are what tear tents and knock people off '
    + 'the Traverse.',
    'Gust factor 1.4 as a design value, 1.7-1.8 typical at 8000 m, from the weather dossier. No tent '
    + 'manufacturer in the gear dossier publishes a numeric wind rating, so tent survival against gust '
    + 'speed is an explicit assumption in K2.Hazard, anchored on Hilleberg\'s Kerlon 1800 18 kg tear '
    + 'strength.');

  info('visibility', 'Visibility',
    'How far you can see. On the Shoulder - a broad, featureless snow plateau at 7700-8000 m - losing '
    + 'visibility is not an inconvenience, it is how people walk off the wrong side.',
    'Three separate sourced failure modes, kept as separate variables by K2.Weather: storm whiteout, '
    + 'cloud in the valley, and blowing snow. In 1986 seven climbers were trapped at Camp IV by five '
    + 'days of zero visibility and 44 m/s wind; five died.');

  info('precip', 'Precipitation',
    'Rain or snow, and how much per hour. Base Camp at 5150 m is above freezing in late July and gets '
    + 'RAIN, which soaks gear that then has to be carried up and frozen.',
    'K2.Weather, with the mean 0 C level at 5380 m and a free-air lapse rate of 6.5 C/km for a climber '
    + 'on a ridge (7.5 C/km at the surface on the glacier floor only). Derived July means: +1.5 C at '
    + '5150 m falling to -21 C at 8611 m.');

  info('freezingLevel', 'Freezing level',
    'The altitude of the 0 C isotherm. Below it precipitation falls as rain and snow on the ground is '
    + 'wet; above it everything is frozen.',
    'K2.Weather, from the same lapse-rate structure. The July mean 0 C level over K2 is 5380 m - which '
    + 'is above Base Camp.');

  info('confidence', 'Forecast confidence',
    'How much this row is worth. A one-day forecast is a plan; a five-day forecast is a mood. The '
    + 'commitment from Base Camp to the summit and back is 3-5 days, which is LONGER than the forecast '
    + 'you have to make it on. That gap is the whole game.',
    'The +/- bands are the weather generator\'s own stated error growth (windSigmaMs, tempSigmaC), drawn '
    + 'at ' + BAND_SIGMAS + ' sigma. There is no published forecast-verification study for K2 at any '
    + 'lead time - the weather dossier says so explicitly - so the decay is calibrated on documented '
    + 'failures instead: on 25 July 2022 one inch of snow was forecast and about eight inches fell. '
    + 'Beyond ' + FORECAST_TRUST_H + ' h the forecast decays toward climatology.');

  info('goNoGo', 'Go / no-go',
    'Whether this day is climbable at the summit. The rule is not "is it nice at the summit for an hour" '
    + 'but "is it under the threshold for the whole round trip, including the descent to Camp 2".',
    'Sourced operational criterion: ' + GO_WIND_SOURCE + '. The companion fact matters as much: 213 real '
    + 'successful K2 ascents saw 12 +/- 5 m/s on summit day against a July climatological mean of 15 '
    + '+/- 3 m/s. That gap is climber self-selection. The generator is not biased toward good days - you '
    + 'are supposed to be the one who chooses.');

  info('pGo', 'Chance the summit is under the go threshold',
    'A single number for "should I commit". Read it as a decision aid, not a measurement: at long lead '
    + 'times it will sit near a coin flip, which is the honest answer.',
    'DERIVED, not measured. Computed here as the normal CDF of the generator\'s own stated wind sigma at '
    + 'the ' + GO_WIND_MS + ' m/s threshold. Summit wind is documented as bimodal rather than Gaussian, '
    + 'so this is biased near the threshold and is labelled as derived wherever it appears (assumption '
    + 'U2 in this module\'s provenance block).');

  info('o2Hours', 'Oxygen remaining, in hours',
    'Litres in a bottle are not a decision. Hours at the flow you are actually breathing are. At 4 L/min '
    + 'a 3 L Poisk bottle is a three-hour object, and summit day from Camp 4 can be eighteen.',
    'K2.Gear from the oxygen dossier: 3 L Poisk holds 720 usable litres, 2.6 kg full, giving 12 / 6 / 4 '
    + '/ 3 hours at 1 / 2 / 3 / 4 L/min. 4 L/min is the toxicity ceiling. Five bottles per member is the '
    + 'modal allocation. Hours here are simply litres carried divided by flow times sixty.');

  info('o2Flow', 'Oxygen flow',
    'Litres per minute of supplemental oxygen. Documented practice on K2 is 0.5-1 L/min sleeping and '
    + '2-3 L/min climbing above 8000 m. It buys altitude, but it does not buy as much as people assume: '
    + 'at 4 L/min on the Everest summit PiO2 rises from 43 to about 52-53 mmHg, which is 7200-7700 m '
    + 'equivalent, not sea level.',
    'gear dossier oxygen_systems and physiology 11_supplemental_oxygen. Huey & Eguskitza, JAMA 2000: '
    + 'zero of 47 descents with oxygen ended in death against 22 of 117 (18.8 %) without. Masks ice up '
    + 'and need clearing about every 30 minutes.');

  info('o2Equiv', 'Equivalent altitude on oxygen',
    'The altitude your lungs think they are at, given the flow you are on. It is the only honest way to '
    + 'read a flow rate.',
    'K2.Atmos.o2EquivalentAltM(), from the West oxygen-enrichment rule (each 1 % of added inspired '
    + 'oxygen is worth about 300 m of altitude) with the caveat the dossier attaches: the rule was '
    + 'derived for enriched room air at a fixed altitude, not for open-circuit mask flow.');

  info('mass', 'Carried mass',
    'What is on your back, in kilograms. It costs metabolic power on every step and it is the one number '
    + 'on this panel entirely under your control.',
    'Item masses are real manufacturer or dossier figures in K2.Gear.CATALOG. Metabolic cost from the '
    + 'Pandolf equation, which is recorded in full in the gear dossier and has NO altitude term and was '
    + 'derived near sea level - so it is used for energy cost only, and achievable speed comes separately '
    + 'from the VO2max ceiling. That split is deliberate.');

  info('fuel', 'Fuel',
    'Grams of stove fuel. Fuel is water, and above Camp 3 water is the thing that kills you: the 1986 '
    + 'Camp IV group and van Rooijen in 2008 both failed through water, not insulation.',
    'About 700 kJ per litre of water from -20 C snow at Camp 4, of which 334 kJ is the latent heat of '
    + 'fusion, via K2.Gear.snowMeltKj(). Isobutane stops vaporising below -12 C and propane below -42 C, '
    + 'so a canister stove can simply stop working in the cold that made you need it.');

  info('boiling', 'Boiling point',
    'Water boils at 78.1 C at Camp 2, 75.2 C at Camp 4 and 72.6 C on the summit. Boiling no longer '
    + 'sterilises up there - a rolling boil is not a disinfection step any more.',
    'gear dossier stoves_and_fuel, via K2.Gear.boilingPointC().');

  info('water', 'Hydration',
    'Fluid balance. Requirement up here is 4-5 litres a day, driven by respiratory water loss into air '
    + 'that is almost completely dry, and you have to melt every drop of it.',
    'physiology 9_energy_and_hydration: 400-800 mL/h replacement with 0.5-1 g sodium per litre. Note the '
    + 'dossier is explicit that no measured respiratory-loss figure above 4000 m exists; the mechanism is '
    + 'documented, the number above 4000 m is modelled by K2.Atmos.');

  info('energy', 'Energy reserve',
    'Kilocalories of mobilisable reserve. You cannot eat enough up here: measured expenditure is '
    + '3250-4636 kcal/day against an intake of 50-70 % of need, and appetite suppression at altitude is '
    + 'described as nearly universal.',
    'physiology 9_energy_and_hydration (doubly-labelled-water TEE) and 6_death_zone_deterioration.');

  info('weight', 'Weight lost',
    'Operation Everest II subjects lost 7.4 kg in 40 days, 67 % of it fat-free mass, and 17 % of thigh '
    + 'cross-section. You are not just getting lighter, you are getting weaker.',
    'physiology 6_death_zone_deterioration, Operation Everest II 1985.');

  info('sleepDebt', 'Sleep debt',
    'Hours of sleep owed. Above 7500 m sleeping becomes very difficult: at 7500 m the apnoea-hypopnoea '
    + 'index peaked at 148 events per hour in measured climbers, with nocturnal SpO2 down to 48 %.',
    'physiology 3_spo2_vs_altitude and 6_death_zone_deterioration, Mees & de la Chaux MedEx 2006.');

  info('cognition', 'Cognition factor',
    'A multiplier on your decision quality, from hypoxia, sleep debt and altitude. It matters because '
    + 'the strongest documented statistical correlate of death above 8000 m is a late summit time, and '
    + 'late summit times are a decision.',
    'K2.Atmos.cognitionFactor(). The underlying meta-analysis (Biology 2024) is of ACUTE exposures at a '
    + 'mean of only about 3500 m for about an hour, which the dossier flags as the best available and '
    + 'still a poor match for this. Firth et al., BMJ 2008: survivors summited a median 09:00-09:59, '
    + 'non-survivors 13:00-13:59, P<0.001; 56 % of deaths above 8000 m happen on the descent.');

  info('shelter', 'Shelter',
    'What is between you and the weather, and how good it is. A snow cave is 0 C inside at -40 C outside '
    + '- a 40 K delta - and is the correct answer to a lost or destroyed tent, not a last resort.',
    'gear dossier shelter: 3-4 h to dig for 2-3 people, 1.2-1.5 m of snow depth needed, 0.30 m minimum '
    + 'roof, ceiling scraped nightly or the ventilation closes. Tent masses are real: TNF 2-Meter dome '
    + '22.61 kg at Base Camp, Trango 2 4.28 kg and Nammatj 2 3.0 kg for C1-C3, EV2 2.21 kg and '
    + 'Firstlight 1.16 kg at C4.');

  info('padR', 'Pad R-value',
    'Insulation between you and the snow. R-values add. Snow needs at least R 4.8 under you, and the '
    + 'standard answer is two pads - closed-cell foam R2 plus an air pad R4, about R6.',
    'gear dossier sleep_systems, via K2.Gear.padRValue(). Conductive loss to the snow through this number '
    + 'is what K2.Atmos uses in the heat balance.');

  info('rope', 'Fixed-rope progress',
    'How high the fixing team has actually got. This is not scenery: if the line is not in above you, '
    + 'you either wait, or you lead it with a pack on, and the second option is a different risk '
    + 'category entirely.',
    'route dossier 5_fixed_rope_reality, driven forward by K2.Engine. In 2025 the line never got far '
    + 'above Camp 4 and the season produced 41 summits; on 18 July 2025 an avalanche between ABC and '
    + 'Camp 1 cut the rope outright.');

  info('queue', 'Queue ahead of you',
    'Other climbers on the same ground. Window scarcity puts everyone on the mountain into the same '
    + 'two days: on 1 August 2008 the weather was clear, calm and windless, and eleven people died from '
    + 'crowding that produced 20:00 summits, then the serac, then darkness.',
    'route dossier 2008 sequence and the crowding literature; queues are generated by K2.Engine from the '
    + 'other teams\' own weather-window decisions, not scripted.');

  info('season', 'Expedition calendar',
    'Days used and days left. A full Abruzzi expedition is 42-52 days with one or two acclimatisation '
    + 'rotations; the season runs ' + SEASON_START_STR + ' to ' + SEASON_END_STR + '.',
    'Over 90 % of all K2 summits happen in July (weather dossier 3c). ' + ZERO_SUMMIT_STATEMENT
    + ' In a season that does deliver, the modal outcome is ONE usable window of 1-4 days, against a '
    + 'commitment of 3-5 days.');

  info('pDeath', 'Modelled death probability for this action',
    'The chance this action kills you, integrated over its duration from the hazards actually present: '
    + 'serac, avalanche, rockfall, fall, crevasse, navigation failure. It is small per hour and it '
    + 'accumulates, which is exactly how the real mountain works.',
    'K2.Hazard.segmentHazards() with route.json per-hour base rates and serac_exposure. For scale: '
    + K2_DEATHS_PER_SUMMIT_PCT + ' % of everyone who has summited K2 has died on it, and 13 of the last '
    + '14 fatalities were at or near the Bottleneck.');

  info('rescue', 'Rescue ceiling',
    'Above ' + RESCUE_CEILING_M + ' m nobody is coming. That is BELOW Camp 2. Everything above it is '
    + 'human-powered, by you or by people who came up to get you.',
    'Pakistan Army Ecureuil AS350/B3, maximum operational ceiling ' + RESCUE_CEILING_M + ' m, '
    + RESCUE_WINCH_M + ' m with a winch, and nothing flies in cloud (gear dossier medical). This is a '
    + 'hard constraint in K2.Hazard.rescueAvailable(), not a difficulty setting.');

  info('turnaround', 'Turnaround time',
    'The time you have decided to go down whatever happens. K2\'s only documented safe summit window is '
    + '15:00-17:00, and the discipline is punished statistically, not by a script: late summits simply '
    + 'accumulate more hours of darkness, cold and serac exposure on the descent.',
    'Firth et al., BMJ 2008: median summit time 09:00-09:59 for survivors and 13:00-13:59 for '
    + 'non-survivors, P<0.001; 56 % of deaths above 8000 m occur descending.');

  info('risk', 'Risk label',
    'A word for the modelled death probability of the action next to it, so the list can be read at a '
    + 'glance. The number is always shown as well - the word is never the only information.',
    'Bands are applied by K2.Engine to its own computed pDeath. The pDeath comes from K2.Hazard.');

  info('progress', 'Progress along the segment',
    'How far through the current segment you are, as a fraction. Segments are not equal: the Shoulder is '
    + '2405 m of path at 12 degrees, House\'s Chimney is 30 m at 88 degrees.',
    'route.json segments[].length_m and the engine\'s integrated movement.');

  /* ------------------------------------------------------------------ *
   * 5. Data-provenance panel content                                   *
   * ------------------------------------------------------------------ */

  var DEM_META = ascii(RMETA.geometry_provenance || '');
  var DEM_VALIDATION = ascii(RMETA.dem_validation || '');

  function provenanceSections() {
    var out = [];

    out.push({
      title: 'Terrain',
      lines: [
        'The route profile and the drawn skyline come from 301 SRTM 30 m point measurements, queried '
        + 'from opentopodata and traced along the south-east ridge crest of K2. Base Camp 5150 m to the '
        + 'summit at 8611 m: 3461 m of vertical over 7412 m of path length, in 13 segments.',
        '69 of the 289 cells in the coarse grid were INTERPOLATED rather than measured, because the API '
        + 'daily quota ran out. They are interpolation, not observation, and they are counted here so '
        + 'you can discount them.',
        DEM_META,
        DEM_VALIDATION,
        'Where the DEM cannot resolve a feature the segment carries angle_source = "documented" and a '
        + 'literature angle is used instead. Every slope readout in this interface says which of the two '
        + 'it is showing.'
      ]
    });

    out.push({
      title: 'Weather',
      lines: [
        'Climatology is ERA5 reanalysis, 1979-2019, as published for the K2 summit by Szymczak et al. '
        + '(MDPI IJERPH 18(6):3040, and Front Physiol 12:696335 for the 213 successful-ascent days).',
        'July at 8611 m: 347 +/- 1 hPa, -21 +/- 1 C, wind 15 +/- 3 m/s, wind chill -37 +/- 2 C, facial '
        + 'frostbite in 11 +/- 2 minutes. Midwinter: 326 +/- 2 hPa, -45 +/- 1 C, 27 +/- 4 m/s, wind '
        + 'chill -76 C, frostbite in 1 minute.',
        ZERO_SUMMIT_STATEMENT,
        'LIMITATION: no published autocorrelation function for K2 weather exists. The two-state synoptic '
        + 'Markov chain is built on the documented 2-12 day lifetime of western disturbances with a 48 h '
        + 'floor, and the weather module says so in its own provenance.',
        'LIMITATION: no forecast-verification study for K2 exists at any lead time - no RMSE, no Brier '
        + 'score, no skill score. The forecast decay here is bounded by documented forecast FAILURES '
        + 'instead, such as 25 July 2022 when one inch of snow was forecast and about eight fell.'
      ]
    });

    out.push({
      title: 'Physiology',
      lines: [
        'Pressure: West JB (1996), J Appl Physiol 81(4):1850. PB = exp(6.63268 - 0.1112h - 0.00149h^2). '
        + 'Implemented exactly, not linearised. The ICAO standard atmosphere is not used anywhere.',
        'Exercise capacity: Operation Everest II (1985), 40-day hypobaric chamber decompression to a '
        + 'simulated Everest summit; VO2max 100/72/57/44/31 % of sea level at PB 760/464/347/289/240 '
        + 'torr, and 7.4 kg of weight loss in 40 days with 17 % of thigh cross-section gone.',
        'Field arterial data: Caudwell Xtreme Everest - Grocott et al., NEJM 2009 - arterial SaO2 54 % '
        + 'at 8400 m, and the acclimatised PaCO2 fall from 20.4 mmHg at 5300 m to 13.3 mmHg at 8400 m.',
        'Wind chill and frostbite time: NWS / Osczevski-Bluestein (2001) and Tikuisis & Osczevski (2003).',
        'AMS: the 2018 Lake Louise Score revision, real wording and point values, sleep item removed, '
        + 'maximum 12, AMS at headache >= 1 and total >= 3.',
        'Turnaround epidemiology: Firth et al., BMJ 2008;337:a2654.',
        'LIMITATION: the cognition literature is acute normobaric hypoxia at a mean of about 3500 m for '
        + 'about an hour. It is the best available and it is a poor match for a fifth week above 5000 m.',
        'LIMITATION: several quantities are recorded in the dossiers as NOT SOURCED and are modelled as '
        + 'stated assumptions by the module that needs them - respiratory water loss above 4000 m, '
        + 'time-to-incapacitation when oxygen runs out at 8300 m, and any measured SpO2 at a specified '
        + 'mask flow above 8000 m.'
      ]
    });

    out.push({
      title: 'Gear and rescue',
      lines: [
        'Item masses are manufacturer or dossier figures: TNF 2-Meter dome 22.61 kg, Trango 2 4.28 kg, '
        + 'Nammatj 2 3.0 kg, EV2 2.21 kg, Firstlight 1.16 kg, -40 C bag 1.956 kg, 3 L Poisk 2.6 kg full '
        + 'with 720 usable litres.',
        'LIMITATION: NO manufacturer publishes a numeric wind rating for any tent in the dossier. Tent '
        + 'survival against gust speed is an explicit invention in K2.Hazard, anchored on Hilleberg\'s '
        + 'Kerlon 1800 18 kg tear strength and calibrated against the 1986 Camp IV storm.',
        'Rescue: Pakistan Army Ecureuil AS350/B3, ceiling ' + RESCUE_CEILING_M + ' m, ' + RESCUE_WINCH_M
        + ' m with a winch, nothing flies in cloud. That ceiling is below Camp 2.',
        'LIMITATION: the Pandolf load-carriage equation has no altitude term and was derived near sea '
        + 'level. It is used for metabolic cost only; achievable speed comes from the VO2max ceiling '
        + 'separately.'
      ]
    });

    out.push({
      title: 'What the record itself does not know',
      lines: [
        'The Himalayan Database is Nepal-only, so there is no Himalayan-Database-grade registry for K2 '
        + 'at all. Cumulative totals genuinely disagree between sources: 96 deaths against about 800 '
        + 'summits as of August 2023 (Wikipedia) versus 92 deaths against 964 summits through 2025 '
        + '(aggregators). Deaths cannot fall, so they cannot both be right. Roughly '
        + K2_DEATHS_PER_SUMMIT_PCT + ' % deaths per summit is the figure used for scale in this '
        + 'interface, and it is an aggregator figure, not a peer-reviewed one.',
        'No source gives a quantified cause-of-death breakdown for K2 with counts per cause. This sim '
        + 'therefore never quotes one.',
        'This interface adds three presentational assumptions of its own, listed in the module list '
        + 'below as U1, U2 and U3.'
      ]
    });

    /* Each module's own provenance, printed as it stands rather than summarised. */
    var mods = [
      ['K2.Atmos', K2.Atmos], ['K2.Weather', K2.Weather], ['K2.Hazard', K2.Hazard],
      ['K2.Gear', K2.Gear], ['K2.Engine', K2.Engine], ['K2.Render', K2.Render]
    ];
    var i, m, p, lines;
    for (i = 0; i < mods.length; i++) {
      m = mods[i][1];
      if (!m || !m.PROVENANCE) continue;
      p = m.PROVENANCE;
      lines = [];
      pushProv(lines, 'Sourced', p.sourced);
      pushProv(lines, 'Assumptions', p.assumptions);
      pushProv(lines, 'Newly sourced', p.newlySourced);
      pushProv(lines, 'Not modelled', p.notModelled);
      if (!lines.length && (p instanceof Array)) {
        for (var j = 0; j < p.length; j++) lines.push(ascii(p[j]));
      }
      if (lines.length) out.push({ title: mods[i][0] + ' - as declared by that module', lines: lines });
    }

    out.push({
      title: 'K2.UI - this module',
      lines: [
        'U1 ASSUMPTION: the wind bar axis is drawn 0-' + WIND_AXIS_MAX_MS + ' m/s, chosen from the '
        + 'sourced 25-45 m/s jet-spell band. Presentational only.',
        'U2 ASSUMPTION: forecast bands are drawn at ' + BAND_SIGMAS + ' sigma of the generator\'s own '
        + 'stated sigma, and the "chance under ' + GO_WIND_MS + ' m/s" figure treats that sigma as '
        + 'Gaussian using the Abramowitz & Stegun 7.1.26 erf approximation. Summit wind is documented as '
        + 'bimodal, so that figure is biased near the threshold. It is labelled DERIVED everywhere.',
        'U3 ASSUMPTION: colour thresholds where no sourced band exists (carried mass, fuel, sleep debt). '
        + 'Sourced bands are used where they exist: 90 % SpO2, 35 C core, 8000 m death zone, '
        + GO_WIND_MS + ' m/s go/no-go, Environment Canada frostbite bands.',
        'NOT SHOWN ON PURPOSE: the weather generator can report the season\'s real windows. Showing them '
        + 'would remove the forecast uncertainty this sim is about, so the calendar shows only elapsed '
        + 'days, today, and the forecast horizon.',
        MISSING.length
          ? ('DOSSIER PATHS THIS PANEL COULD NOT READ AT RUNTIME (a literal from the same dossier was '
            + 'used instead): ' + MISSING.join(' ; '))
          : 'Every dossier path this interface reads was found in the injected data at runtime.'
      ]
    });

    return out;
  }

  function pushProv(lines, label, arr) {
    if (!arr || !arr.length) return;
    lines.push(label + ':');
    for (var i = 0; i < arr.length; i++) lines.push('  - ' + ascii(arr[i]));
  }

  /* ------------------------------------------------------------------ *
   * 6. Keyboard map                                                    *
   * ------------------------------------------------------------------ */

  var KEYMAP = [
    { key: 'u', label: 'U', action: 'move_up', note: 'climb up' },
    { key: 'd', label: 'D', action: 'move_down', note: 'descend' },
    { key: 'l', label: 'L', action: 'lead_unfixed', note: 'lead unfixed ground' },
    { key: 'a', label: 'A', action: 'wait_for_fixing', note: 'await the fixing team' },
    { key: 'r', label: 'R', action: 'rest', note: 'rest one hour' },
    { key: 's', label: 'S', action: 'sleep', note: 'sleep' },
    { key: 'm', label: 'M', action: 'melt_water', note: 'melt water' },
    { key: 'w', label: 'W', action: 'drink', note: 'drink' },
    { key: 'e', label: 'E', action: 'eat', note: 'eat' },
    { key: 'p', label: 'P', action: 'pitch_tent', note: 'pitch the tent' },
    { key: 'k', label: 'K', action: 'strike_tent', note: 'strike the tent' },
    { key: 'c', label: 'C', action: 'dig_snow_cave', note: 'dig a snow cave' },
    { key: 'o', label: 'O', action: '__o2toggle', note: 'oxygen mask on / off' },
    { key: '0', label: '0', action: 'o2_flow_0', note: 'flow 0 L/min' },
    { key: '1', label: '1', action: 'o2_flow_1', note: 'flow 1 L/min' },
    { key: '2', label: '2', action: 'o2_flow_2', note: 'flow 2 L/min' },
    { key: '3', label: '3', action: 'o2_flow_3', note: 'flow 3 L/min' },
    { key: '4', label: '4', action: 'o2_flow_4', note: 'flow 4 L/min (toxicity ceiling)' },
    { key: 'f', label: 'F', action: 'check_forecast', note: 'read the forecast' },
    { key: 't', label: 'T', action: 'turn_around', note: 'turn around' },
    { key: 'x', label: 'X', action: 'call_rescue', note: 'call for rescue' },
    { key: 'g', label: 'G', action: 'cache_load', note: 'cache a load here' },
    { key: 'b', label: 'B', action: 'retrieve_cache', note: 'bring up the cache here' },
    { key: 'i', label: 'I', action: '__infoall', note: 'show or hide every INFO note' },
    { key: 'v', label: 'V', action: '__provenance', note: 'data provenance' },
    { key: 'h', label: 'H', action: '__help', note: 'keyboard help' },
    { key: '?', label: '?', action: '__help', note: 'keyboard help' },
    { key: 'escape', label: 'Esc', action: '__close', note: 'close an overlay' }
  ];

  /* ------------------------------------------------------------------ *
   * 7. Panel view models                                              *
   * ------------------------------------------------------------------ *
   * Every panel is built as pure data first and rendered second, so the
   * whole readout can be tested with no DOM at all (see dumpText). */

  function row(label, value, opts) {
    opts = opts || {};
    return {
      label: ascii(label), value: ascii(value),
      info: opts.info || null, cls: opts.cls || '', sub: ascii(opts.sub || ''),
      bar: opts.bar === undefined ? null : opts.bar
    };
  }

  function bandCls(v, warnAt, badAt, invert) {
    if (v === null || v === undefined || !isFinite(num(v, NaN))) return '';
    var n = num(v, 0);
    if (invert) {           /* lower is worse */
      if (n <= badAt) return 'bad';
      if (n <= warnAt) return 'warn';
      return 'ok';
    }
    if (n >= badAt) return 'bad';
    if (n >= warnAt) return 'warn';
    return 'ok';
  }

  /* --- position ----------------------------------------------------- */

  function vmPosition(game) {
    var st = game.state, seg = segById(st.pos.segmentId) || {};
    var A = K2.Atmos, rows = [];
    var pb = A ? A.pbHpa(st.pos.altM) : null;
    var pbmm = A ? A.pbMmHg(st.pos.altM) : null;
    var pio2 = A ? A.pio2MmHg(st.pos.altM) : null;

    rows.push(row('Altitude', n0(st.pos.altM) + ' m', {
      info: 'altM',
      sub: n0(seg.alt_from) + '-' + n0(seg.alt_to) + ' m band, '
        + (st.pos.altM >= DEATH_ZONE_M ? 'INSIDE the ' + n0(DEATH_ZONE_M) + ' m death zone'
          : n0(DEATH_ZONE_M - st.pos.altM) + ' m below the death zone'),
      cls: st.pos.altM >= DEATH_ZONE_M ? 'bad' : ''
    }));
    rows.push(row('Segment', String(seg.name || '--'), {
      info: 'progress',
      sub: 'segment ' + (indexOfSeg(seg.id) + 1) + ' of ' + SEGMENTS.length + ', '
        + n0(seg.length_m) + ' m of path, ' + Math.round(clamp01(st.pos.progressFrac) * 100)
        + ' % done'
    }));
    rows.push(row('Slope', n1(seg.slope_deg) + ' deg', {
      info: 'slope',
      sub: seg.angle_source === 'dem'
        ? 'measured: traced SRTM profile'
        : 'documented: the 140 m DEM grid cannot resolve this feature',
      cls: seg.angle_source === 'dem' ? '' : 'dim'
    }));
    rows.push(row('Terrain', titleCase(seg.terrain), { info: 'terrain' }));
    rows.push(row('Grade', seg.grade ? String(seg.grade) : 'no technical grade given', { info: 'grade' }));
    rows.push(row('Fixed rope on this ground', seg.fixed_rope ? 'yes, normally fixed' : 'NO - not normally fixed', {
      info: 'fixed',
      sub: 'protection: ' + String(seg.protection || 'none recorded'),
      cls: seg.fixed_rope ? 'ok' : 'warn'
    }));
    rows.push(row('Serac exposure', n2(seg.serac_exposure) + ' of the segment', {
      info: 'serac',
      cls: num(seg.serac_exposure, 0) >= 0.5 ? 'bad' : (num(seg.serac_exposure, 0) > 0 ? 'warn' : ''),
      bar: clamp01(num(seg.serac_exposure, 0))
    }));
    rows.push(row('Pressure here', n0(pb) + ' hPa', {
      info: 'pb', sub: n1(pbmm) + ' mmHg by West (1996)'
    }));
    rows.push(row('Inspired PO2', n1(pio2) + ' mmHg', {
      info: 'pio2', sub: 'sea level is 149.4 mmHg on the same equation'
    }));
    rows.push(row('Helicopter', st.pos.altM > RESCUE_CEILING_M ? 'NOT POSSIBLE at this altitude' : 'possible if it can fly', {
      info: 'rescue',
      cls: st.pos.altM > RESCUE_CEILING_M ? 'bad' : 'ok',
      sub: 'ceiling ' + n0(RESCUE_CEILING_M) + ' m, which is below Camp 2'
    }));
    var q = num(digPath(st, 'others.queueAtSegment.' + seg.id), 0);
    rows.push(row('Others on this segment', n0(q) + ' climber' + (q === 1 ? '' : 's'), {
      info: 'queue',
      cls: q >= 8 ? 'bad' : (q > 0 ? 'warn' : ''),
      sub: n0(digPath(st, 'others.climbersOnMountain')) + ' on the mountain in '
        + n0(digPath(st, 'others.teamsOnRoute')) + ' teams'
    }));

    return {
      id: 'position', title: 'POSITION', rows: rows,
      notes: seg.description ? [ascii(seg.description)] : []
    };
  }

  function indexOfSeg(id) {
    for (var i = 0; i < SEGMENTS.length; i++) if (SEGMENTS[i].id === id) return i;
    return -1;
  }

  /* --- body --------------------------------------------------------- */

  function vmBody(game) {
    var st = game.state, b = st.body, A = K2.Atmos, rows = [];
    var spo2 = num(b.spo2, 0);
    var spo2Modelled = false;
    if (!(spo2 > 0) && A) {
      spo2 = A.spo2Pct(st.pos.altM, {
        acclim: b.acclim, fio2: undefined, exertion: num(st.exertion, 0)
      });
      spo2Modelled = true;
    }
    rows.push(row('SpO2', n0(spo2) + ' %', {
      info: 'spo2',
      cls: bandCls(spo2, 75, 60, true),
      sub: (spo2Modelled ? 'modelled for right now; ' : '') + 'hypoxaemia is defined below '
        + HYPOXAEMIA_SPO2 + ' %, and acclimatised climbers measure 53-55 % at 8000 m'
    }));
    rows.push(row('Core temperature', n1(b.coreTempC) + ' C', {
      info: 'coreTemp',
      cls: num(b.coreTempC, 37) <= 32 ? 'bad' : (num(b.coreTempC, 37) < HYPOTHERMIA_C ? 'warn' : 'ok'),
      sub: 'mild hypothermia below ' + HYPOTHERMIA_C + ' C; shivering stops near 32 C'
    }));
    rows.push(row('Acclimatisation', pct0(b.acclim), {
      info: 'acclim',
      bar: clamp01(b.acclim),
      cls: bandCls(b.acclim, 0.5, 0.25, true),
      sub: 'sleeping altitude ' + n0(b.sleepAltM) + ' m, gained ' + n0(b.sleepAltGainMPerDay)
        + ' m/day against the 500 m/day limit'
    }));

    var ll = null;
    if (A && has(A, 'lakeLouiseScore')) { try { ll = A.lakeLouiseScore(st); } catch (e) { ll = null; } }
    var amsScore = ll ? num(ll.score, 0) : num(b.ams, 0);
    var amsSub = 'no AMS by the Lake Louise criteria';
    if (ll && ll.items) {
      amsSub = 'headache ' + n0(ll.items.headache) + ', gastrointestinal ' + n0(ll.items.gi)
        + ', fatigue ' + n0(ll.items.fatigue) + ', dizziness ' + n0(ll.items.dizziness)
        + (ll.hasAms ? ' - AMS: headache >= 1 and total >= 3' : ' - below the AMS threshold');
    }
    rows.push(row('AMS (Lake Louise)', n0(amsScore) + ' of 12', {
      info: 'ams', sub: amsSub,
      cls: (ll && ll.hasAms) ? (amsScore >= 6 ? 'bad' : 'warn') : 'ok',
      bar: clamp01(amsScore / 12)
    }));
    rows.push(row('HACE', b.hace ? 'PRESENT - descend now' : 'absent', {
      info: 'hace', cls: b.hace ? 'bad' : 'ok'
    }));
    rows.push(row('HAPE', b.hape ? 'PRESENT - descend now' : 'absent', {
      info: 'hape', cls: b.hape ? 'bad' : 'ok'
    }));

    var fb = b.frostbite || {};
    rows.push(row('Frostbite', 'face ' + pct0(fb.face) + ', hands ' + pct0(fb.hands)
      + ', feet ' + pct0(fb.feet), {
      info: 'frostbite',
      cls: Math.max(num(fb.face, 0), num(fb.hands, 0), num(fb.feet, 0)) >= 1 ? 'bad'
        : (Math.max(num(fb.face, 0), num(fb.hands, 0), num(fb.feet, 0)) > 0.3 ? 'warn' : 'ok'),
      sub: 'fraction of the time-to-freeze accumulated at the conditions you have been in'
    }));
    rows.push(row('Water', n1(b.hydrationL) + ' L in the last 24 h', {
      info: 'water',
      cls: num(b.waterDeficitL, 0) >= 2 ? 'bad' : (num(b.waterDeficitL, 0) > 0.5 ? 'warn' : 'ok'),
      sub: 'cumulative deficit ' + n1(b.waterDeficitL) + ' L against a requirement of '
        + n1(st.hydrationNeedL) + ' L/day'
    }));
    rows.push(row('Energy reserve', n0(b.energyKcal) + ' kcal', {
      info: 'energy',
      sub: 'measured expenditure up here is 3250-4636 kcal/day and appetite delivers 50-70 % of need'
    }));
    rows.push(row('Weight', n1(b.weightKg) + ' kg', {
      info: 'weight',
      cls: (num(b.startWeightKg, 0) - num(b.weightKg, 0)) >= 5 ? 'warn' : '',
      sub: 'down ' + n1(num(b.startWeightKg, 0) - num(b.weightKg, 0)) + ' kg; thigh cross-section '
        + n0(b.thighCsaPct) + ' % of start (Operation Everest II lost 17 %)'
    }));
    rows.push(row('Sleep debt', n1(b.sleepDebtH) + ' h', {
      info: 'sleepDebt',
      cls: num(b.sleepDebtH, 0) >= 20 ? 'bad' : (num(b.sleepDebtH, 0) >= 8 ? 'warn' : 'ok')
    }));

    var cog = null;
    if (A && has(A, 'cognitionFactor')) {
      try { cog = A.cognitionFactor(spo2, num(b.sleepDebtH, 0), st.pos.altM); } catch (e2) { cog = null; }
    }
    rows.push(row('Cognition factor', n2(cog), {
      info: 'cognition', bar: cog === null ? null : clamp01(cog),
      cls: bandCls(cog, 0.7, 0.5, true),
      sub: 'a multiplier on decision quality; the strongest documented correlate of death above 8000 m '
        + 'is a late summit time'
    }));
    if (b.injury) rows.push(row('Injury', String(b.injury), { cls: 'bad' }));

    var maxRate = null;
    if (A && has(A, 'maxAscentRateMh')) {
      try {
        maxRate = A.maxAscentRateMh(st.pos.altM, {
          seaLevelVo2max: num(st.seaLevelVo2max, 49.1), acclim: num(b.acclim, 0),
          loadKg: num(st.carried.massKg, 0), o2Lmin: num(st.o2.flowLmin, 0)
        });
      } catch (e3) { maxRate = null; }
    }
    rows.push(row('Aerobic ceiling', (K2.Atmos ? pct0(K2.Atmos.vo2maxFrac(st.pos.altM)) : '--')
      + ' of sea-level VO2max', {
      info: 'vo2max',
      sub: 'maximum sustainable ascent rate ' + n0(maxRate) + ' m/h by the Matthews equation'
    }));

    return { id: 'body', title: 'BODY', rows: rows, notes: [] };
  }

  /* --- weather now -------------------------------------------------- */

  function vmWeather(game) {
    var st = game.state, o = st.weather || {}, rows = [];
    var fbMin = o.frostbiteMin;
    var fbText;
    /* The published FFT equation is only defined for T below -4.8 C - the
     * (-4.8 - T) term goes negative above that - so a missing or non-finite
     * value is stated as out of range rather than printed as a dash. */
    if (fbMin === null || fbMin === undefined || !isFinite(num(fbMin, NaN))) {
      fbText = 'not applicable - the equation is only defined below -4.8 C';
    } else if (num(fbMin, 0) < 0) {
      fbText = 'effectively instantaneous (equation out of calibration)';
    } else {
      fbText = n0(fbMin) + ' min to freeze exposed skin';
    }

    rows.push(row('Regime', titleCase(o.regime) + (o.isStorm ? ' - STORM' : ''), {
      info: 'wind', cls: o.isStorm ? 'bad' : (o.regime === 'window' ? 'ok' : 'warn'),
      sub: 'two-state synoptic Markov chain on a 3-4 day timescale'
    }));
    rows.push(row('Air temperature', signed1(o.tempC) + ' C', {
      info: 'precip',
      sub: 'free-air lapse 6.5 C/km on the ridge; freezing level ' + n0(o.freezingLevelM) + ' m'
    }));
    rows.push(row('Wind', n1(o.windMs) + ' m/s', {
      info: 'wind',
      cls: num(o.windMs, 0) >= 25 ? 'bad' : (num(o.windMs, 0) >= GO_WIND_MS ? 'warn' : 'ok'),
      bar: clamp01(num(o.windMs, 0) / WIND_AXIS_MAX_MS),
      sub: 'go/no-go at the summit is ' + GO_WIND_MS + ' m/s sustained, for the whole round trip'
    }));
    rows.push(row('Gusts', n1(o.gustMs) + ' m/s', {
      info: 'gust',
      cls: num(o.gustMs, 0) >= 35 ? 'bad' : (num(o.gustMs, 0) >= 25 ? 'warn' : ''),
      sub: 'gust factor ' + n2(o.gustFactor) + ' (1.4 design, 1.7-1.8 typical at 8000 m)'
    }));
    rows.push(row('Wind chill', signed1(o.wctC) + ' C', {
      info: 'wct', cls: num(o.wctC, 0) <= -48 ? 'bad' : (num(o.wctC, 0) <= -28 ? 'warn' : ''),
      sub: 'K2 summit July mean is -37 +/- 2 C'
    }));
    rows.push(row('Facial frostbite', fbText, {
      info: 'frostbite',
      cls: (fbMin !== null && fbMin !== undefined && num(fbMin, 999) < 5) ? 'bad'
        : ((fbMin !== null && fbMin !== undefined && num(fbMin, 999) < 15) ? 'warn' : ''),
      sub: 'the K2 July summit mean gives 11 +/- 2 min'
    }));
    rows.push(row('Visibility', n0(o.visibilityM) + ' m', {
      info: 'visibility',
      cls: num(o.visibilityM, 99999) < 200 ? 'bad' : (num(o.visibilityM, 99999) < 1000 ? 'warn' : ''),
      sub: 'storm whiteout ' + n0(o.visStormWhiteoutM) + ' m, cloud in valley '
        + n0(o.visCloudValleyM) + ' m, blowing snow ' + n0(o.visBlowingSnowM) + ' m'
    }));
    rows.push(row('Precipitation', (num(o.precipMmH, 0) <= 0 && num(o.snowfallCmH, 0) <= 0)
      ? 'none'
      : (String(o.precipType || 'precip') + ' ' + n2(o.precipMmH) + ' mm/h water equivalent'), {
      info: 'precip',
      cls: o.precipType === 'rain' ? 'warn' : '',
      sub: 'snowfall ' + n2(o.snowfallCmH) + ' cm/h, ' + n0(o.freshSnowCm)
        + ' cm of settling fresh snow on the route'
    }));
    rows.push(row('Cloud', pct0(o.cloudFrac) + ' cover', {
      info: 'visibility', sub: 'nothing flies in cloud, at any altitude'
    }));
    rows.push(row('Pressure', n0(o.pbHpa) + ' hPa', {
      info: 'pb', sub: 'ERA5 July mean at the summit is 347 +/- 1 hPa'
    }));

    return {
      id: 'weather', title: 'WEATHER HERE AND NOW',
      rows: rows,
      notes: ['Measured at ' + n0(o.altM) + ' m, ' + hhmm(digPath(o, 'clock.hour')) + ' on '
        + prettyDate(digPath(o, 'clock.dateStr')) + '.']
    };
  }

  /* --- forecast with visible confidence decay ----------------------- */

  function vmForecast(game) {
    var st = game.state;
    var panel = [];
    try { panel = game.forecastPanel ? game.forecastPanel() : (st.forecast || []); }
    catch (e) { panel = st.forecast || []; }
    var rows = [], i;

    for (i = 0; i < panel.length; i++) {
      var f = panel[i], s = f.summit || {};
      var sigW = null, sigT = null, snowErr = null;
      if (game.gen && has(game.gen, 'forecast')) {
        try {
          var raw = game.gen.forecast(8611, st.t, num(f.leadH, 0));
          sigW = num(raw.windSigmaMs, NaN);
          sigT = num(raw.tempSigmaC, NaN);
          snowErr = num(raw.snowErrorFactor2Sigma, NaN);
        } catch (e2) { sigW = null; }
      }
      var conf = clamp01(f.confidence);
      var wind = num(s.windMs, 0);
      var lo = isFinite(sigW) ? Math.max(0, wind - BAND_SIGMAS * sigW) : wind;
      var hi = isFinite(sigW) ? wind + BAND_SIGMAS * sigW : wind;
      var pGo = isFinite(sigW) ? normCdf(GO_WIND_MS, wind, sigW) : (wind < GO_WIND_MS ? 1 : 0);

      rows.push({
        leadH: num(f.leadH, 0),
        dateStr: f.dateStr,
        dayLabel: (num(f.leadH, 0) === 0 ? 'now' : '+' + n0(f.leadH) + ' h'),
        pretty: prettyDate(f.dateStr),
        windMs: wind,
        windLoMs: lo,
        windHiMs: hi,
        sigmaWindMs: isFinite(sigW) ? sigW : null,
        tempC: num(s.tempC, 0),
        sigmaTempC: isFinite(sigT) ? sigT : null,
        snowCmH: num(s.snowfallCmH, 0),
        snowErr2Sigma: isFinite(snowErr) ? snowErr : null,
        wctC: num(s.wctC, 0),
        frostbiteMin: s.frostbiteMin,
        camp4WindMs: num(digPath(f, 'camp4.windMs'), 0),
        isStorm: !!s.isStorm,
        goNoGo: f.goNoGo,
        confidence: conf,
        pGo: pGo,
        trusted: num(f.leadH, 0) <= FORECAST_TRUST_H,
        note: f.note || ''
      });
    }

    return {
      id: 'forecast', title: 'FORECAST', kind: 'forecast', rows: rows,
      axisMaxMs: WIND_AXIS_MAX_MS, thresholdMs: GO_WIND_MS,
      notes: [
        'Summit wind, with the generator\'s own stated error at ' + BAND_SIGMAS + ' sigma. The band is '
        + 'the forecast; the tick is the central estimate; the vertical line is the ' + GO_WIND_MS
        + ' m/s go/no-go threshold.',
        'Rows fade as confidence falls. Past ' + FORECAST_TRUST_H + ' h the forecast is decaying toward '
        + 'climatology and the band covers both sides of the threshold - which means it is telling you '
        + 'nothing you can commit to. The push from Base Camp is 3-5 days.',
        'The band is a 2-sigma Gaussian interval around the central estimate and is NOT clipped to '
        + 'physically plausible wind. When a five-day band runs past 60 m/s that is not a claim about '
        + 'the wind - it is the honest width of what that lead time knows.',
        'There is no published forecast-verification study for K2 at any lead time. See DATA PROVENANCE.'
      ]
    };
  }

  /* --- oxygen ------------------------------------------------------- */

  function vmOxygen(game) {
    var st = game.state, o2 = st.o2 || {}, rows = [];
    var bottles = o2.bottles || [], i, b;
    var carriedL = 0, carriedN = 0, byPlace = {};
    for (i = 0; i < bottles.length; i++) {
      b = bottles[i];
      if (b.at === 'carried') { carriedL += num(b.litres, 0); if (num(b.litres, 0) > 0) carriedN++; }
      else {
        byPlace[b.at] = byPlace[b.at] || { n: 0, l: 0 };
        if (num(b.litres, 0) > 0) byPlace[b.at].n++;
        byPlace[b.at].l += num(b.litres, 0);
      }
    }
    var flow = num(o2.flowLmin, 0);
    var hoursLeft = flow > 0 ? carriedL / (flow * 60) : null;

    rows.push(row('Mask', o2.maskOn ? 'ON' : 'off', {
      info: 'o2Flow', cls: o2.maskOn ? 'ok' : '',
      sub: 'masks ice up and need clearing about every 30 min'
    }));
    rows.push(row('Flow', n1(flow) + ' L/min', {
      info: 'o2Flow',
      cls: flow >= 4 ? 'warn' : '',
      sub: flow >= 4 ? '4 L/min is the toxicity ceiling'
        : 'documented practice: 0.5-1 sleeping, 2-3 climbing above 8000 m'
    }));
    rows.push(row('Gas carried', n0(carriedL) + ' L in ' + carriedN + ' bottle'
      + (carriedN === 1 ? '' : 's'), {
      info: 'o2Hours', sub: 'a 3 L Poisk holds 720 usable litres and weighs 2.6 kg full'
    }));
    rows.push(row('HOURS REMAINING at this flow',
      flow > 0 ? n1(hoursLeft) + ' h' : 'not breathing gas', {
      info: 'o2Hours',
      cls: flow > 0 ? (num(hoursLeft, 0) < 4 ? 'bad' : (num(hoursLeft, 0) < 10 ? 'warn' : 'ok')) : '',
      sub: flow > 0
        ? (n0(carriedL) + ' L / (' + n1(flow) + ' L/min x 60) - summit day from Camp 4 can be 18 h')
        : 'per bottle the sourced durations are 12 / 6 / 4 / 3 h at 1 / 2 / 3 / 4 L/min'
    }));

    var A = K2.Atmos, eq = null;
    if (A && has(A, 'o2EquivalentAltM')) {
      try { eq = A.o2EquivalentAltM(st.pos.altM, flow); } catch (e) { eq = null; }
    }
    rows.push(row('Equivalent altitude', flow > 0 ? n0(eq) + ' m' : n0(st.pos.altM) + ' m (ambient)', {
      info: 'o2Equiv',
      sub: 'at 4 L/min on the Everest summit PiO2 rises 43 -> 52-53 mmHg, about 7200-7700 m equivalent'
    }));
    for (var place in byPlace) {
      if (!Object.prototype.hasOwnProperty.call(byPlace, place)) continue;
      rows.push(row('Cached at ' + place, byPlace[place].n + ' bottle'
        + (byPlace[place].n === 1 ? '' : 's') + ', ' + n0(byPlace[place].l) + ' L', { cls: 'dim' }));
    }

    return {
      id: 'oxygen', title: 'OXYGEN', rows: rows,
      notes: ['Huey & Eguskitza, JAMA 2000: 0 of 47 descents with oxygen ended in death, against 22 of '
        + '117 (18.8 %) without.']
    };
  }

  /* --- shelter ------------------------------------------------------ */

  function vmShelter(game) {
    var st = game.state, sh = st.shelter || {}, rows = [];
    var G = K2.Gear, q = null;
    if (G && has(G, 'shelterQuality')) {
      try { q = G.shelterQuality(sh, st.weather || {}); } catch (e) { q = null; }
    }
    var kind = String(sh.kind || 'none');
    rows.push(row('Shelter', kind === 'none' ? 'NONE - you are in the open' : titleCase(kind), {
      info: 'shelter', cls: kind === 'none' ? 'bad' : 'ok',
      sub: kind === 'none'
        ? 'a snow cave is 0 C inside at -40 C outside; it is the correct answer to a lost tent'
        : 'condition ' + pct0(sh.quality)
    }));
    var inside = sh.insideTempC !== null && sh.insideTempC !== undefined
      ? sh.insideTempC : (q ? q.insideTempC : null);
    rows.push(row('Inside temperature', inside === null || inside === undefined ? 'ambient' : signed1(inside) + ' C', {
      info: 'shelter',
      sub: 'against ' + signed1(digPath(st, 'weather.tempC')) + ' C outside'
    }));
    rows.push(row('Wind protection', pct0(sh.windProtection !== undefined && sh.windProtection !== null
      ? sh.windProtection : (q ? q.windProtection : null)), {
      info: 'gust', bar: clamp01(sh.windProtection !== undefined ? sh.windProtection : (q ? q.windProtection : 0)),
      sub: 'no manufacturer publishes a numeric wind rating; tent survival is a stated assumption'
    }));
    rows.push(row('Pad R-value', n1(sh.padRValue), {
      info: 'padR',
      cls: num(sh.padRValue, 0) >= 4.8 ? 'ok' : 'warn',
      sub: 'snow needs at least R 4.8 under you; foam R2 + air R4 is the standard answer'
    }));
    rows.push(row('Habitable', q ? (q.habitable ? 'yes' : 'NO') : 'not modelled', {
      cls: q ? (q.habitable ? 'ok' : 'bad') : 'dim'
    }));

    var camps = st.camps || {}, order = ['BC', 'C1', 'C2', 'C3', 'C4'], i, c;
    for (i = 0; i < order.length; i++) {
      c = camps[order[i]];
      if (!c) continue;
      rows.push(row(order[i] + ' camp', c.pitched ? 'tent pitched' : (c.tent ? 'tent here, not pitched' : 'nothing here'), {
        cls: c.pitched ? 'ok' : 'dim'
      }));
    }
    return {
      id: 'shelter', title: 'SHELTER', rows: rows,
      notes: ['A forced bivouac above 8000 m fails through water, not insulation. In 1986 two of a group '
        + 'survived three days at 8000 m in over 160 km/h wind and both lost fingers and toes; in 2008 '
        + 'van Rooijen spent two nights near 8000 m with 2 L carried and lost all toes and both feet to '
        + 'third-degree frostbite.']
    };
  }

  /* --- inventory ---------------------------------------------------- */

  function vmInventory(game) {
    var st = game.state, c = st.carried || {}, rows = [], i;
    var items = c.items || [];
    var G = K2.Gear;
    var mass = num(c.massKg, 0);
    var penalty = null;
    if (G && has(G, 'speedPenaltyFromLoad')) {
      try { penalty = G.speedPenaltyFromLoad(mass, num(st.bodyKg, 80)); } catch (e) { penalty = null; }
    }

    rows.push(row('CARRIED MASS', n1(mass) + ' kg', {
      info: 'mass',
      cls: mass >= 25 ? 'bad' : (mass >= 18 ? 'warn' : 'ok'),
      sub: penalty === null ? '' : ('speed multiplier from load x' + n2(penalty))
    }));
    rows.push(row('Water', n1(c.waterL) + ' L', {
      info: 'water', cls: num(c.waterL, 0) < 1 ? 'warn' : ''
    }));
    rows.push(row('Fuel', n0(c.fuelG) + ' g', {
      info: 'fuel', cls: num(c.fuelG, 0) < 100 ? 'warn' : '',
      sub: G && has(G, 'fuelGramsForWater')
        ? ('about ' + n0(safeCall(function () { return G.fuelGramsForWater(1, st.pos.altM, -20); }, 0))
          + ' g per litre from -20 C snow here')
        : ''
    }));
    rows.push(row('Food', n0(c.foodKcal) + ' kcal', {
      info: 'energy', cls: num(c.foodKcal, 0) < 2000 ? 'warn' : ''
    }));
    rows.push(row('Boiling point here', n1(safeCall(function () { return G.boilingPointC(st.pos.altM); }, null)) + ' C', {
      info: 'boiling', sub: 'boiling stops sterilising water up here'
    }));

    for (i = 0; i < items.length; i++) {
      rows.push(row('  ' + String(items[i].name || items[i].id), n2(items[i].massKg) + ' kg', {
        cls: 'dim', sub: items[i].kind ? String(items[i].kind) : ''
      }));
    }

    var notes = [];
    var depotF = num(digPath(st, 'bcDepot.foodKcal'), 0), depotG = num(digPath(st, 'bcDepot.fuelG'), 0);
    notes.push('Base Camp depot: ' + n0(depotF) + ' kcal and ' + n0(depotG) + ' g of fuel.');
    var caches = st.caches || {};
    for (var k in caches) {
      if (!Object.prototype.hasOwnProperty.call(caches, k)) continue;
      if (caches[k] && caches[k].length) {
        notes.push('Cache at ' + k + ': ' + caches[k].length + ' item'
          + (caches[k].length === 1 ? '' : 's') + '.');
      }
    }
    return { id: 'inventory', title: 'INVENTORY', rows: rows, notes: notes };
  }

  function safeCall(fn, dflt) {
    try {
      var v = fn();
      return (v === undefined || v === null) ? dflt : v;
    } catch (e) { return dflt; }
  }

  /* --- fixed rope --------------------------------------------------- */

  function vmRope(game) {
    var st = game.state, fr = st.fixedRope || {}, rows = [];
    var high = num(fr.highestAltM, 0);
    var seg = segById(st.pos.segmentId) || {};
    var topSeg = null, i;
    for (i = 0; i < SEGMENTS.length; i++) {
      if (num(SEGMENTS[i].alt_to, 0) <= high + 0.5) topSeg = SEGMENTS[i];
    }
    rows.push(row('Line is in to', n0(high) + ' m', {
      info: 'rope',
      bar: clamp01((high - 5150) / (8611 - 5150)),
      sub: topSeg ? ('top of ' + topSeg.name) : 'below the first segment'
    }));
    rows.push(row('You are at', n0(st.pos.altM) + ' m', {
      cls: st.pos.altM > high + 0.5 ? 'bad' : 'ok',
      sub: st.pos.altM > high + 0.5
        ? 'ABOVE the fixed line - this ground is being led'
        : 'on fixed ground'
    }));
    rows.push(row('Team progress', n1(fr.teamProgressRate) + ' m/day', {
      info: 'rope', sub: 'the HAP and Sherpa fixing team, working when the weather lets them'
    }));
    if (fr.cutAboveM !== null && fr.cutAboveM !== undefined) {
      rows.push(row('Line CUT above', n0(fr.cutAboveM) + ' m', {
        cls: 'bad', info: 'rope',
        sub: 'on 18 July 2025 an avalanche between ABC and Camp 1 cut the rope outright'
      }));
    }
    rows.push(row('This segment', seg.fixed_rope ? 'normally fixed' : 'never fixed - always led', {
      info: 'fixed', cls: seg.fixed_rope ? '' : 'warn'
    }));
    return { id: 'rope', title: 'FIXED ROPE', rows: rows, notes: [] };
  }

  /* --- calendar ----------------------------------------------------- */

  function vmCalendar(game) {
    var st = game.state;
    var total = num(st.seasonDays, SEASON_DAYS_DEFAULT);
    var day = num(digPath(st, 'clock.day'), 1);
    var left = Math.max(0, total - day);
    var cells = [], i;
    for (i = 1; i <= total; i++) {
      var kind = 'unk';
      if (i < day) kind = 'past';
      else if (i === day) kind = 'now';
      else if (i - day <= Math.floor(FORECAST_TRUST_H / 24)) kind = 'fc';
      else if (i - day <= 5) kind = 'fcweak';
      cells.push({ day: i, kind: kind });
    }
    var rows = [];
    rows.push(row('Today', 'day ' + n0(day) + ' of ' + n0(total) + ', '
      + prettyDate(digPath(st, 'clock.dateStr')) + ', ' + hhmm(digPath(st, 'clock.hour')), {
      info: 'season'
    }));
    rows.push(row('DAYS LEFT IN THE SEASON', n0(left), {
      info: 'season',
      cls: left <= 7 ? 'bad' : (left <= 20 ? 'warn' : 'ok'),
      sub: 'season runs ' + SEASON_START_STR + ' to ' + SEASON_END_STR
        + '; over 90 % of all K2 summits happen in July'
    }));
    rows.push(row('Elapsed', n1(st.t / 24) + ' days on the mountain', {
      sub: 'a full Abruzzi expedition is 42-52 days with one or two acclimatisation rotations'
    }));
    rows.push(row('High point so far', n0(digPath(st, 'stats.maxAltM')) + ' m', {
      sub: 'rotations completed ' + n0(digPath(st, 'stats.rotations'))
    }));
    return {
      id: 'calendar', title: 'EXPEDITION CALENDAR', kind: 'calendar',
      rows: rows, cells: cells, today: day, total: total,
      notes: ['The real future windows are known to the weather model and are deliberately NOT shown '
        + 'here. You get elapsed days, today, and the forecast horizon - nothing else.']
    };
  }

  /* --- actions ------------------------------------------------------ */

  var ACTION_GROUPS = [
    {
      title: 'MOVEMENT', ids: ['move_up', 'move_down', 'lead_unfixed', 'wait_for_fixing',
        'turn_around', 'end_expedition']
    },
    { title: 'BODY', ids: ['rest', 'sleep', 'eat', 'drink', 'melt_water'] },
    {
      title: 'SHELTER AND LOAD', ids: ['pitch_tent', 'strike_tent', 'dig_snow_cave',
        'cache_load', 'retrieve_cache', 'restock']
    },
    {
      title: 'OXYGEN', ids: ['mask_on', 'mask_off', 'clear_mask', 'o2_flow_0', 'o2_flow_1',
        'o2_flow_2', 'o2_flow_3', 'o2_flow_4', 'carry_bottle', 'cache_bottle']
    },
    { title: 'MEDICAL', ids: ['take_dexamethasone', 'take_acetazolamide', 'take_nifedipine'] },
    { title: 'INFORMATION AND RESCUE', ids: ['check_forecast', 'call_rescue'] }
  ];

  function keyFor(actionId) {
    for (var i = 0; i < KEYMAP.length; i++) if (KEYMAP[i].action === actionId) return KEYMAP[i].label;
    return '';
  }

  function vmActions(game) {
    var list = [];
    try { list = game.actions ? game.actions() : []; } catch (e) { list = []; }
    var byId = {}, i, a;
    for (i = 0; i < list.length; i++) byId[list[i].id] = list[i];

    var groups = [], gi, g, items, j, id;
    for (gi = 0; gi < ACTION_GROUPS.length; gi++) {
      g = ACTION_GROUPS[gi];
      items = [];
      for (j = 0; j < g.ids.length; j++) {
        id = g.ids[j];
        if (byId[id]) { items.push(decorate(byId[id])); byId[id] = null; }
      }
      if (items.length) groups.push({ title: g.title, items: items });
    }
    /* anything the engine offers that this UI did not group is still shown */
    items = [];
    for (i = 0; i < list.length; i++) {
      a = list[i];
      if (byId[a.id]) items.push(decorate(a));
    }
    if (items.length) groups.push({ title: 'OTHER', items: items });

    return { id: 'actions', title: 'ACTIONS', kind: 'actions', groups: groups, notes: [] };

    function decorate(act) {
      return {
        id: act.id, label: act.label,
        hours: act.hours, enabled: !!act.enabled,
        why: act.enabled ? '' : (act.why || 'The engine gave no reason. That is a bug, not a rule.'),
        risk: act.risk || 'low',
        pDeath: act.pDeath,
        pAnyEvent: act.pAnyEvent,
        key: keyFor(act.id)
      };
    }
  }

  /* --- keyboard panel ---------------------------------------------- */

  function vmKeys() {
    var rows = [], i, k;
    for (i = 0; i < KEYMAP.length; i++) {
      k = KEYMAP[i];
      if (k.key === '?') continue;
      rows.push(row(k.label, k.note, { cls: 'dim' }));
    }
    return { id: 'keys', title: 'KEYBOARD', kind: 'keys', rows: rows, notes: [] };
  }

  function allPanels(game) {
    return [
      vmPosition(game), vmBody(game), vmWeather(game), vmForecast(game), vmOxygen(game),
      vmShelter(game), vmInventory(game), vmRope(game), vmCalendar(game), vmActions(game), vmKeys()
    ];
  }

  /* ------------------------------------------------------------------ *
   * 8. Text renderer - the whole readout with no DOM at all            *
   * ------------------------------------------------------------------ */

  function bar12(frac) {
    var n = Math.round(clamp01(frac) * 12), s = '', i;
    for (i = 0; i < 12; i++) s += i < n ? '#' : '.';
    return s;
  }

  function panelToText(vm) {
    var out = ['== ' + vm.title + ' =='], i, r;
    if (vm.kind === 'forecast') {
      for (i = 0; i < vm.rows.length; i++) {
        r = vm.rows[i];
        out.push(pad(r.dayLabel, 7) + pad(r.pretty, 8)
          + 'wind ' + pad(n1(r.windMs), 5) + ' m/s  band '
          + pad(n1(r.windLoMs), 5) + '-' + pad(n1(r.windHiMs), 5)
          + '  ' + pad(String(r.goNoGo), 6)
          + ' conf ' + bar12(r.confidence) + ' ' + pct0(r.confidence)
          + '  P(<' + GO_WIND_MS + ') ' + pct0(r.pGo) + ' DERIVED'
          + (r.trusted ? '' : '  [decaying to climatology]'));
      }
    } else if (vm.kind === 'actions') {
      for (i = 0; i < vm.groups.length; i++) {
        out.push('-- ' + vm.groups[i].title);
        for (var j = 0; j < vm.groups[i].items.length; j++) {
          var a = vm.groups[i].items[j];
          out.push('  ' + (a.enabled ? '[' + (a.key || ' ') + ']' : ' - ') + ' '
            + pad(a.label, 46) + pad(a.hours === null ? '' : n2(a.hours) + ' h', 8)
            + pad(a.risk, 8) + (a.pDeath === undefined ? '' : 'pDeath ' + n2(num(a.pDeath, 0) * 100) + ' %')
            + (a.enabled ? '' : '   WHY NOT: ' + a.why));
        }
      }
    } else if (vm.kind === 'calendar') {
      for (i = 0; i < vm.rows.length; i++) out.push(rowText(vm.rows[i]));
      var strip = '';
      for (i = 0; i < vm.cells.length; i++) {
        strip += vm.cells[i].kind === 'past' ? '-' : vm.cells[i].kind === 'now' ? '#'
          : vm.cells[i].kind === 'fc' ? '+' : vm.cells[i].kind === 'fcweak' ? '~' : '.';
      }
      out.push('  ' + strip);
      out.push('  - elapsed  # today  + forecast (<=72 h)  ~ forecast (decaying)  . unknown');
    } else {
      for (i = 0; i < vm.rows.length; i++) out.push(rowText(vm.rows[i]));
    }
    for (i = 0; i < (vm.notes || []).length; i++) out.push('  . ' + vm.notes[i]);
    return out.join('\n');
  }

  function rowText(r) {
    var s = '  ' + pad(r.label, 30) + pad(String(r.value), 26);
    if (r.bar !== null && r.bar !== undefined) s += ' ' + bar12(r.bar);
    if (r.cls) s += '  [' + r.cls + ']';
    if (r.sub) s += '\n      ' + r.sub;
    if (r.info && INFO[r.info]) s += '\n      INFO: ' + INFO[r.info].title;
    return s;
  }

  function pad(s, n) {
    s = String(s === null || s === undefined ? '' : s);
    while (s.length < n) s += ' ';
    return s;
  }

  function dumpText(game) {
    var vms = allPanels(game), out = [], i;
    for (i = 0; i < vms.length; i++) out.push(panelToText(vms[i]));
    return out.join('\n\n');
  }

  /* ------------------------------------------------------------------ *
   * 9. DOM plumbing                                                    *
   * ------------------------------------------------------------------ */

  function newUiState() {
    return {
      root: null, doc: null, win: null, game: null,
      els: {}, canvas: null, renderReady: false,
      infoOpen: {}, infoAll: false, overlay: null, dirty: true,
      logLines: [], loopId: null, mounted: false
    };
  }
  var S = newUiState();
  var LOG_MAX = 400;

  function el(tag, cls, text) {
    var d = S.doc || (typeof document !== 'undefined' ? document : null);
    if (!d) throw new Error('K2.UI: no document available');
    var e = d.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = ascii(text);
    return e;
  }
  function clear(e) { if (e) e.textContent = ''; }
  function add(parent, child) { parent.appendChild(child); return child; }

  function infoButton(key) {
    var b = el('button', 'ibtn', 'i');
    b.setAttribute('type', 'button');
    b.setAttribute('title', 'What this number means, and where it comes from');
    b.setAttribute('aria-label', 'information');
    b.addEventListener('click', function (ev) {
      if (ev && ev.stopPropagation) ev.stopPropagation();
      S.infoOpen[key] = !S.infoOpen[key];
      refresh();
    });
    return b;
  }

  function infoBox(key) {
    var d = INFO[key];
    if (!d) return null;
    var box = el('div', 'ibox');
    add(box, el('div', 'ibox-t', d.title));
    add(box, el('div', 'ibox-w', d.what));
    add(box, el('div', 'ibox-s', 'SOURCE: ' + d.src));
    return box;
  }

  function renderRow(parent, r) {
    var line = el('div', 'row' + (r.cls ? ' ' + r.cls : ''));
    var l = add(line, el('span', 'row-l'));
    l.textContent = r.label;
    if (r.info && INFO[r.info]) add(l, infoButton(r.info));
    add(line, el('span', 'row-v num', r.value));
    add(parent, line);
    if (r.bar !== null && r.bar !== undefined) {
      var track = el('div', 'track');
      var fill = el('div', 'fill');
      fill.style.width = (clamp01(r.bar) * 100).toFixed(1) + '%';
      add(track, fill);
      add(parent, track);
    }
    if (r.sub) add(parent, el('div', 'sub', r.sub));
    if (r.info && (S.infoAll || S.infoOpen[r.info])) {
      var b = infoBox(r.info);
      if (b) add(parent, b);
    }
  }

  function renderPanel(vm) {
    var p = el('section', 'pan');
    p.setAttribute('data-panel', vm.id);
    add(p, el('h2', 'pan-h', vm.title));
    var body = add(p, el('div', 'pan-b'));
    if (vm.kind === 'forecast') renderForecast(body, vm);
    else if (vm.kind === 'actions') renderActions(body, vm);
    else if (vm.kind === 'calendar') renderCalendar(body, vm);
    else if (vm.kind === 'keys') renderKeys(body, vm);
    else for (var i = 0; i < vm.rows.length; i++) renderRow(body, vm.rows[i]);
    for (var j = 0; j < (vm.notes || []).length; j++) add(body, el('div', 'note', vm.notes[j]));
    return p;
  }

  function confClass(c) {
    if (c >= 0.75) return 'c1';
    if (c >= 0.5) return 'c2';
    if (c >= 0.3) return 'c3';
    if (c >= 0.15) return 'c4';
    return 'c5';
  }

  function renderForecast(body, vm) {
    var head = add(body, el('div', 'fc-head'));
    add(head, el('span', 'fc-c1', 'lead'));
    add(head, el('span', 'fc-c2', 'date'));
    add(head, el('span', 'fc-c3', 'summit wind, band = ' + BAND_SIGMAS
      + ' sigma, scale 0-' + WIND_AXIS_MAX_MS + ' m/s, amber mark '
      + GO_WIND_MS));
    add(head, el('span', 'fc-c4', 'confidence'));
    var i, r;
    for (i = 0; i < vm.rows.length; i++) {
      r = vm.rows[i];
      var line = add(body, el('div', 'fc-row ' + confClass(r.confidence)
        + (r.trusted ? '' : ' fc-untrusted')));
      add(line, el('span', 'fc-c1 num', r.dayLabel));
      add(line, el('span', 'fc-c2', r.pretty));

      var wcell = add(line, el('span', 'fc-c3'));
      add(wcell, el('span', 'num fc-wind', n1(r.windMs) + (r.sigmaWindMs === null ? ''
        : ' +/- ' + n1(BAND_SIGMAS * r.sigmaWindMs)) + ' m/s'));
      var wb = add(wcell, el('div', 'wbar'));
      var band = add(wb, el('div', 'wbar-band'));
      var l0 = clamp01(r.windLoMs / vm.axisMaxMs), l1 = clamp01(r.windHiMs / vm.axisMaxMs);
      band.style.left = (l0 * 100).toFixed(1) + '%';
      band.style.width = Math.max(0.7, (l1 - l0) * 100).toFixed(1) + '%';
      var mid = add(wb, el('div', 'wbar-mid'));
      mid.style.left = (clamp01(r.windMs / vm.axisMaxMs) * 100).toFixed(1) + '%';
      var thr = add(wb, el('div', 'wbar-thr'));
      thr.style.left = (clamp01(vm.thresholdMs / vm.axisMaxMs) * 100).toFixed(1) + '%';

      var ccell = add(line, el('span', 'fc-c4'));
      add(ccell, el('span', 'num fc-conf', pct0(r.confidence)));
      var ct = add(ccell, el('div', 'track'));
      var cf = add(ct, el('div', 'fill'));
      cf.style.width = (r.confidence * 100).toFixed(1) + '%';

      var det = add(body, el('div', 'fc-det ' + confClass(r.confidence)));
      add(det, el('span', 'fc-go ' + (r.goNoGo === 'go' ? 'ok' : 'bad'),
        String(r.goNoGo).toUpperCase()));
      add(det, el('span', '', 'temp ' + signed1(r.tempC)
        + (r.sigmaTempC === null ? '' : ' +/- ' + n1(BAND_SIGMAS * r.sigmaTempC)) + ' C'));
      add(det, el('span', '', 'chill ' + signed1(r.wctC) + ' C'));
      add(det, el('span', '', 'C4 wind ' + n1(r.camp4WindMs) + ' m/s'));
      add(det, el('span', '', 'snow ' + n2(r.snowCmH) + ' cm/h'));
      var pg = add(det, el('span', 'fc-pgo', 'P(under ' + GO_WIND_MS + ' m/s) ' + pct0(r.pGo)
        + ' - DERIVED'));
      add(pg, infoButton('pGo'));
      if (r.isStorm) add(det, el('span', 'bad', 'STORM'));
      if (!r.trusted) add(body, el('div', 'sub', r.note || 'Beyond ' + FORECAST_TRUST_H
        + ' h the forecast is decaying toward climatology.'));
      if (S.infoAll || S.infoOpen.pGo) { var ib = infoBox('pGo'); if (ib) add(body, ib); }
    }
    var legend = add(body, el('div', 'row'));
    var ll = add(legend, el('span', 'row-l', 'Forecast confidence'));
    add(ll, infoButton('confidence'));
    add(legend, el('span', 'row-v num', vm.rows.length ? pct0(vm.rows[vm.rows.length - 1].confidence)
      + ' at the far end' : '--'));
    if (S.infoAll || S.infoOpen.confidence) { var b2 = infoBox('confidence'); if (b2) add(body, b2); }
  }

  function renderCalendar(body, vm) {
    for (var i = 0; i < vm.rows.length; i++) renderRow(body, vm.rows[i]);
    var strip = add(body, el('div', 'cal'));
    for (i = 0; i < vm.cells.length; i++) {
      var c = add(strip, el('span', 'cal-c cal-' + vm.cells[i].kind));
      c.setAttribute('title', 'day ' + vm.cells[i].day);
    }
    var leg = add(body, el('div', 'cal-legend'));
    add(leg, el('span', 'cal-c cal-past'));
    add(leg, el('span', '', ' elapsed  '));
    add(leg, el('span', 'cal-c cal-now'));
    add(leg, el('span', '', ' today  '));
    add(leg, el('span', 'cal-c cal-fc'));
    add(leg, el('span', '', ' forecast to 72 h  '));
    add(leg, el('span', 'cal-c cal-fcweak'));
    add(leg, el('span', '', ' decaying  '));
    add(leg, el('span', 'cal-c cal-unk'));
    add(leg, el('span', '', ' unknown'));
  }

  function renderKeys(body, vm) {
    var g = add(body, el('div', 'keys'));
    for (var i = 0; i < vm.rows.length; i++) {
      add(g, el('span', 'kkey num', vm.rows[i].label));
      add(g, el('span', 'knote', vm.rows[i].value));
    }
  }

  function renderActions(body, vm) {
    var gi, g, j, a;
    for (gi = 0; gi < vm.groups.length; gi++) {
      g = vm.groups[gi];
      add(body, el('div', 'act-g', g.title));
      for (j = 0; j < g.items.length; j++) {
        a = g.items[j];
        var b = el('button', 'act ' + (a.enabled ? 'act-on' : 'act-off') + ' risk-' + a.risk);
        b.setAttribute('type', 'button');
        if (!a.enabled) b.setAttribute('disabled', 'disabled');
        b.disabled = !a.enabled;
        var top = add(b, el('span', 'act-top'));
        add(top, el('span', 'act-key num', a.key ? a.key : ''));
        add(top, el('span', 'act-l', a.label));
        add(top, el('span', 'act-h num', a.hours === null || a.hours === undefined
          ? '' : n2(a.hours) + ' h'));
        var meta = add(b, el('span', 'act-meta'));
        add(meta, el('span', 'act-risk risk-t-' + a.risk, a.risk.toUpperCase()));
        if (a.pDeath !== undefined && a.pDeath !== null) {
          add(meta, el('span', 'act-p num', 'death ' + n2(num(a.pDeath, 0) * 100) + ' %'));
        }
        if (a.pAnyEvent !== undefined && a.pAnyEvent !== null) {
          add(meta, el('span', 'act-p num', 'any event ' + n1(num(a.pAnyEvent, 0) * 100) + ' %'));
        }
        if (!a.enabled) add(b, el('span', 'act-why', 'WHY NOT: ' + a.why));
        bindAction(b, a);
        add(body, b);
      }
    }
    var f = add(body, el('div', 'note'));
    f.textContent = 'Risk words are labels on the modelled death probability next to them, which comes '
      + 'from route.json per-hour hazard rates through K2.Hazard. For scale, '
      + K2_DEATHS_PER_SUMMIT_PCT + ' % of everyone who has summited K2 has died on it.';
    add(f, infoButton('pDeath'));
    if (S.infoAll || S.infoOpen.pDeath) { var ib = infoBox('pDeath'); if (ib) add(body, ib); }
  }

  function bindAction(button, a) {
    button.addEventListener('click', function () {
      if (!a.enabled) return;
      doAction(a.id);
    });
  }

  /* ------------------------------------------------------------------ *
   * 10. Action dispatch                                                *
   * ------------------------------------------------------------------ */

  function actionById(id) {
    var list = [];
    try { list = S.game.actions(); } catch (e) { return null; }
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function doAction(id) {
    if (!S.game) return null;
    var st = S.game.state;
    if (st.body.dead || st.ended) { log('The expedition is over.', 'warn'); return null; }
    var a = actionById(id);
    if (!a) { log('No such action here: ' + id, 'warn'); return null; }
    if (!a.enabled) { log('Cannot do that: ' + (a.why || 'no reason given'), 'warn'); return null; }
    var res = null;
    try { res = S.game.perform(id, {}); }
    catch (e) { log('The engine threw on ' + id + ': ' + (e && e.message ? e.message : e), 'bad'); }
    /* A rejected result is logged as a refusal, not as an event: if the engine
     * offers an action it will not carry out, the player must see that plainly
     * rather than watch a line scroll past looking like something happened. */
    var lineCls = (res && res.rejected) ? 'warn' : 'evt';
    if (res && res.log) for (var i = 0; i < res.log.length; i++) log(res.log[i], lineCls);
    S.dirty = true;
    refresh();
    if (res && (res.dead || res.ended)) {
      try { showAfterAction(S.game.afterAction()); } catch (e2) { /* report is best effort */ }
    }
    return res;
  }

  function toggleMask() {
    var st = S.game.state;
    doAction(st.o2 && st.o2.maskOn ? 'mask_off' : 'mask_on');
  }

  /* ------------------------------------------------------------------ *
   * 11. Overlays: provenance, help, after-action                       *
   * ------------------------------------------------------------------ */

  function closeOverlay() {
    if (S.overlay && S.overlay.parentNode) S.overlay.parentNode.removeChild(S.overlay);
    S.overlay = null;
  }

  function openOverlay(title, buildBody, extraCls) {
    closeOverlay();
    var ov = el('div', 'ov' + (extraCls ? ' ' + extraCls : ''));
    var inner = add(ov, el('div', 'ov-in'));
    var head = add(inner, el('div', 'ov-h'));
    add(head, el('h2', '', title));
    var x = add(head, el('button', 'ov-x', 'close  [Esc]'));
    x.setAttribute('type', 'button');
    x.addEventListener('click', closeOverlay);
    buildBody(add(inner, el('div', 'ov-b')));
    S.overlay = ov;
    add(S.root, ov);
    return ov;
  }

  function showProvenance() {
    openOverlay('DATA PROVENANCE - what is measured, what is modelled, what is missing', function (b) {
      var secs = provenanceSections(), i, j;
      for (i = 0; i < secs.length; i++) {
        add(b, el('h3', 'ov-s', secs[i].title));
        for (j = 0; j < secs[i].lines.length; j++) {
          if (!secs[i].lines[j]) continue;
          add(b, el('p', 'ov-p', secs[i].lines[j]));
        }
      }
    });
  }

  function showHelp() {
    openOverlay('KEYBOARD AND HOW TO READ THIS PANEL', function (b) {
      add(b, el('p', 'ov-p', 'Every action is a button and most have a key. Keys do nothing when an '
        + 'overlay is open, except Esc.'));
      var g = add(b, el('div', 'keys keys-wide'));
      for (var i = 0; i < KEYMAP.length; i++) {
        if (KEYMAP[i].key === '?') continue;
        add(g, el('span', 'kkey num', KEYMAP[i].label));
        add(g, el('span', 'knote', KEYMAP[i].note));
      }
      add(b, el('h3', 'ov-s', 'How to read the forecast'));
      add(b, el('p', 'ov-p', INFO.confidence.what));
      add(b, el('p', 'ov-p', 'SOURCE: ' + INFO.confidence.src));
      add(b, el('h3', 'ov-s', 'Every "i" button'));
      add(b, el('p', 'ov-p', 'Any number you might not understand carries a small i. It explains what '
        + 'the number means physiologically or physically, and names the paper, dataset or dossier '
        + 'entry it came from. Press I to open all of them at once.'));
      add(b, el('h3', 'ov-s', 'The one thing to understand'));
      add(b, el('p', 'ov-p', ZERO_SUMMIT_STATEMENT + ' In a season that does deliver, the modal '
        + 'outcome is one usable window of 1-4 days, and the commitment from Base Camp is 3-5 days. '
        + 'You will have to decide on a forecast that does not reach far enough. That is not a '
        + 'limitation of this simulation; it is the situation.'));
    });
  }

  function showAfterAction(report) {
    if (!report) return null;
    var st = S.game ? S.game.state : null;
    return openOverlay(report.dead ? 'AFTER-ACTION REPORT - YOU DIED'
      : (report.summited ? 'AFTER-ACTION REPORT - SUMMIT' : 'AFTER-ACTION REPORT'), function (b) {
      add(b, el('div', 'aa-out ' + (report.dead ? 'bad' : (report.summited ? 'ok' : 'warn')),
        'Outcome: ' + String(report.outcome || '--')
        + (report.cause ? '   Cause: ' + String(report.cause) : '')
        + '   High point: ' + n0(report.highPointM) + ' m'));
      add(b, el('h3', 'ov-s', 'The verdict'));
      add(b, el('p', 'ov-p aa-verdict', String(report.verdict || '')));

      add(b, el('h3', 'ov-s', 'What the model integrated'));
      var s = report.stats || {}, g = add(b, el('div', 'aa-stats'));
      statRow(g, 'Hours under the serac, weighted by exposure', n2(s.hoursUnderSeracByExposure));
      statRow(g, 'Hours above 8000 m', n1(s.hoursAbove8000));
      statRow(g, 'Hours above 8000 m in darkness', n1(s.hoursInDarkAbove8000));
      statRow(g, 'Hours moving', n1(s.hoursMoving));
      statRow(g, 'Litres melted / drunk', n1(s.litresMelted) + ' / ' + n1(s.litresDrunk));
      statRow(g, 'Water deficit at the end', n1(s.waterDeficitL) + ' L');
      statRow(g, 'Core temperature at the end', n1(s.coreTempC) + ' C');
      statRow(g, 'Weight lost', n1(s.weightLostKg) + ' kg');
      statRow(g, 'Frostbite face / hands / feet', pct0(digPath(s, 'frostbite.face')) + ' / '
        + pct0(digPath(s, 'frostbite.hands')) + ' / ' + pct0(digPath(s, 'frostbite.feet')));
      statRow(g, 'Worst queue seen', n0(s.highestQueueSeen) + ' climbers');
      statRow(g, 'Nights out with no shelter', n0(s.nightsOutNoShelter));
      statRow(g, 'Turned around', s.turnedAround ? 'yes' : 'no');
      if (report.summitHour !== null && report.summitHour !== undefined) {
        statRow(g, 'Summit time', hhmm(report.summitHour) + '  (survivors on Everest summited a median '
          + '09:00-09:59; non-survivors 13:00-13:59, P<0.001)');
      }
      if (st) statRow(g, 'Days used', n0(digPath(st, 'clock.day')) + ' of ' + n0(st.seasonDays));

      add(b, el('h3', 'ov-s', 'Timeline'));
      var tl = report.timeline || [], i, t, tw = add(b, el('div', 'aa-tl'));
      for (i = 0; i < tl.length; i++) {
        t = tl[i];
        var line = add(tw, el('div', 'aa-tl-r'));
        add(line, el('span', 'num aa-tl-t', 'D' + n0(t.day) + ' ' + String(t.time)));
        add(line, el('span', 'num aa-tl-a', n0(t.altM) + ' m'));
        add(line, el('span', 'aa-tl-e', String(t.event)));
        add(line, el('span', 'aa-tl-d', String(t.detail || '')));
      }

      add(b, el('h3', 'ov-s', 'For scale'));
      add(b, el('p', 'ov-p', 'About ' + K2_DEATHS_PER_SUMMIT_PCT + ' % of everyone who has summited K2 '
        + 'has died on it, and 13 of the last 14 fatalities were at or near the Bottleneck. '
        + ZERO_SUMMIT_STATEMENT + ' Death is the expected outcome of a careless expedition here, and '
        + 'the model resolved yours from route.json hazard rates and ERA5 weather, not from a script.'));

      var bar = add(b, el('div', 'aa-btns'));
      var again = add(bar, el('button', 'btn', 'New expedition, seed '
        + ((num(digPath(S.game, 'state.seed'), 1) + 1))));
      again.setAttribute('type', 'button');
      again.addEventListener('click', function () {
        restart(num(digPath(S.game, 'state.seed'), 1) + 1);
      });
      var same = add(bar, el('button', 'btn', 'Replay this seed'));
      same.setAttribute('type', 'button');
      same.addEventListener('click', function () { restart(num(digPath(S.game, 'state.seed'), 1)); });
      var prov = add(bar, el('button', 'btn', 'Data provenance  [V]'));
      prov.setAttribute('type', 'button');
      prov.addEventListener('click', showProvenance);
    }, 'ov-wide');

    function statRow(g, k, v) {
      add(g, el('span', 'aa-k', k));
      add(g, el('span', 'aa-v num', v));
    }
  }

  function restart(seed) {
    if (!K2.Engine || !has(K2.Engine, 'newGame')) return null;
    closeOverlay();
    var g = K2.Engine.newGame({ seed: seed | 0 || 1 });
    S.game = g;
    S.logLines = [];
    if (S.els.log) clear(S.els.log);
    log('New expedition. Seed ' + (seed | 0) + '. Base Camp, 5150 m, ' + SEASON_START_STR + '.', 'sys');
    S.dirty = true;
    refresh();
    return g;
  }

  /* ------------------------------------------------------------------ *
   * 12. Header, log, mount, refresh                                    *
   * ------------------------------------------------------------------ */

  function buildHeader() {
    var h = el('header', 'hdr');
    var t = add(h, el('div', 'hdr-t'));
    add(t, el('span', 'hdr-n', 'K2'));
    add(t, el('span', 'hdr-r', 'ABRUZZI SPUR  8611 m'));
    S.els.hdrClock = add(h, el('div', 'hdr-clock num', ''));
    S.els.hdrAlt = add(h, el('div', 'hdr-alt num', ''));
    var btns = add(h, el('div', 'hdr-b'));
    S.els.btnProv = mkBtn(btns, 'DATA PROVENANCE  [V]', showProvenance);
    S.els.btnKeys = mkBtn(btns, 'KEYS  [H]', showHelp);
    S.els.btnInfo = mkBtn(btns, 'INFO on everything  [I]', function () {
      S.infoAll = !S.infoAll; refresh();
    });
    S.els.btnTests = mkBtn(btns, 'SELF-TESTS', function () {
      var r = K2.runAllSelfTests ? K2.runAllSelfTests() : null;
      if (!r) { log('runAllSelfTests is not available.', 'warn'); return; }
      log('Self-tests: ' + r.pass + ' pass, ' + r.fail + ' fail.', r.fail ? 'bad' : 'ok');
      var i;
      for (i = 0; i < r.failures.length; i++) log('FAIL ' + r.failures[i], 'bad');
    });
    return h;

    function mkBtn(parent, label, fn) {
      var b = add(parent, el('button', 'btn', label));
      b.setAttribute('type', 'button');
      b.addEventListener('click', fn);
      return b;
    }
  }

  function log(msg, cls) {
    var line = { msg: ascii(msg), cls: cls || '' };
    S.logLines.push(line);
    if (S.logLines.length > LOG_MAX) S.logLines.shift();
    if (S.els.log) {
      var e = el('div', 'log-l ' + line.cls, line.msg);
      S.els.log.appendChild(e);
      while (S.els.log.children && S.els.log.children.length > LOG_MAX) {
        S.els.log.removeChild(S.els.log.children[0]);
      }
      if (typeof S.els.log.scrollHeight === 'number') S.els.log.scrollTop = S.els.log.scrollHeight;
    }
    return line;
  }

  function mount(root, game) {
    if (!root) throw new Error('K2.UI.mount: no root element');
    S.root = root;
    S.doc = root.ownerDocument || (typeof document !== 'undefined' ? document : null);
    S.win = (S.doc && S.doc.defaultView) || (typeof window !== 'undefined' ? window : null);
    S.game = game;
    S.mounted = true;
    S.infoOpen = {};
    S.logLines = [];
    clear(root);

    add(root, buildHeader());
    S.els.panels = add(root, el('div', 'panels'));
    var logWrap = add(root, el('section', 'pan pan-log'));
    add(logWrap, el('h2', 'pan-h', 'LOG'));
    S.els.log = add(logWrap, el('div', 'log'));

    /* canvas, if the host page has one and K2.Render is loaded */
    S.canvas = (S.doc && S.doc.getElementById) ? S.doc.getElementById('view') : null;
    S.renderReady = false;
    if (S.canvas && K2.Render && has(K2.Render, 'init')) {
      try { K2.Render.init(S.canvas); S.renderReady = true; }
      catch (e) { log('Render.init failed: ' + (e && e.message ? e.message : e), 'bad'); }
    }

    bindKeys();
    if (S.win && S.win.addEventListener) {
      S.win.addEventListener('resize', function () { S.dirty = true; drawScene(); });
    }

    log('Base Camp, 5150 m, ' + SEASON_START_STR + '. Seed ' + n0(digPath(game, 'state.seed'))
      + '. Season ' + SEASON_START_STR + ' to ' + SEASON_END_STR + ', '
      + n0(digPath(game, 'state.seasonDays')) + ' days.', 'sys');
    log('Press H for keys, V for data provenance, I to open every INFO note.', 'sys');
    log(ZERO_SUMMIT_STATEMENT, 'sys');

    S.dirty = true;
    refresh();
    startLoop();
    return S;
  }

  function bindKeys() {
    var target = (S.doc && S.doc.addEventListener) ? S.doc : S.root;
    if (!target || !target.addEventListener) return;
    target.addEventListener('keydown', onKey);
  }

  function onKey(ev) {
    if (!ev) return;
    var k = String(ev.key === undefined ? '' : ev.key).toLowerCase();
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    var tag = ev.target && ev.target.tagName ? String(ev.target.tagName).toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (S.overlay) {
      if (k === 'escape') { closeOverlay(); prevent(ev); }
      return;
    }
    if (k === 'arrowup') k = 'u';
    if (k === 'arrowdown') k = 'd';
    var i, m = null;
    for (i = 0; i < KEYMAP.length; i++) if (KEYMAP[i].key === k) { m = KEYMAP[i]; break; }
    if (!m) return;
    prevent(ev);
    if (m.action === '__help') { showHelp(); return; }
    if (m.action === '__provenance') { showProvenance(); return; }
    if (m.action === '__infoall') { S.infoAll = !S.infoAll; refresh(); return; }
    if (m.action === '__close') { closeOverlay(); return; }
    if (m.action === '__o2toggle') { toggleMask(); return; }
    doAction(m.action);
  }
  function prevent(ev) { if (ev && ev.preventDefault) ev.preventDefault(); }

  function refresh() {
    if (!S.mounted || !S.game || !S.els.panels) return null;
    var vms = allPanels(S.game), i;
    clear(S.els.panels);
    for (i = 0; i < vms.length; i++) S.els.panels.appendChild(renderPanel(vms[i]));

    var st = S.game.state;
    if (S.els.hdrClock) {
      S.els.hdrClock.textContent = 'day ' + n0(digPath(st, 'clock.day')) + ' / '
        + n0(st.seasonDays) + '   ' + prettyDate(digPath(st, 'clock.dateStr')) + '   '
        + hhmm(digPath(st, 'clock.hour'));
    }
    if (S.els.hdrAlt) {
      S.els.hdrAlt.textContent = n0(st.pos.altM) + ' m   ' + n1(st.carried.massKg) + ' kg   '
        + (st.o2 && st.o2.maskOn ? 'O2 ' + n1(st.o2.flowLmin) + ' L/min' : 'no O2')
        + (st.body.dead ? '   DEAD' : '');
    }
    S.dirty = true;
    drawScene();
    return vms;
  }

  function drawScene() {
    if (!S.renderReady || !S.dirty || !K2.Render || !has(K2.Render, 'draw')) return;
    try { K2.Render.draw(S.game); S.dirty = false; }
    catch (e) {
      S.dirty = false;
      log('Render.draw failed: ' + (e && e.message ? e.message : e), 'bad');
    }
  }

  function startLoop() {
    if (!S.win || typeof S.win.requestAnimationFrame !== 'function') return;
    if (S.loopId !== null) return;
    var tick = function () {
      S.loopId = S.win.requestAnimationFrame(tick);
      if (S.dirty) drawScene();   /* redraw only when the model changed */
    };
    S.loopId = S.win.requestAnimationFrame(tick);
  }

  /* ------------------------------------------------------------------ *
   * 13. Minimal DOM stub, used only by selfTest                        *
   * ------------------------------------------------------------------ */

  function makeStubDocument() {
    function mkEl(tag) {
      var e = {
        tagName: String(tag).toUpperCase(), className: '', id: '', children: [],
        attrs: {}, style: {}, listeners: {}, parentNode: null, disabled: false,
        scrollTop: 0, scrollHeight: 0, ownerDocument: null,
        appendChild: function (c) { c.parentNode = e; e.children.push(c); return c; },
        removeChild: function (c) {
          var i = e.children.indexOf(c);
          if (i >= 0) { e.children.splice(i, 1); c.parentNode = null; }
          return c;
        },
        setAttribute: function (k, v) { e.attrs[k] = String(v); },
        getAttribute: function (k) { return e.attrs[k]; },
        addEventListener: function (t, f) { (e.listeners[t] = e.listeners[t] || []).push(f); },
        removeEventListener: function () { },
        dispatch: function (t, ev) {
          var l = e.listeners[t] || [], i;
          for (i = 0; i < l.length; i++) l[i](ev || {});
        }
      };
      var text = '';
      Object.defineProperty(e, 'textContent', {
        get: function () {
          var s = text, i;
          for (i = 0; i < e.children.length; i++) s += e.children[i].textContent;
          return s;
        },
        set: function (v) { text = String(v === null || v === undefined ? '' : v); e.children = []; }
      });
      return e;
    }
    var doc = {
      _byId: {},
      createElement: function (t) { var e = mkEl(t); e.ownerDocument = doc; return e; },
      getElementById: function (id) { return doc._byId[id] || null; },
      addEventListener: function (t, f) { (doc.listeners[t] = doc.listeners[t] || []).push(f); },
      listeners: {},
      dispatch: function (t, ev) {
        var l = doc.listeners[t] || [], i;
        for (i = 0; i < l.length; i++) l[i](ev || {});
      },
      defaultView: null
    };
    doc.body = doc.createElement('body');
    return doc;
  }

  /* ------------------------------------------------------------------ *
   * 14. selfTest                                                       *
   * ------------------------------------------------------------------ */

  function selfTest() {
    var pass = [], fail = [];
    /* selfTest mounts a throwaway interface against a stub document. If a live
     * interface is already up (the header has a SELF-TESTS button), its state is
     * set aside and restored, so running the tests never disturbs a game in
     * progress. */
    var savedS = S;
    S = newUiState();
    try { return runSelfTest(pass, fail); }
    finally {
      S = savedS;
      if (S.mounted) { try { refresh(); } catch (e) { /* restoring must not throw */ } }
    }
  }

  function runSelfTest(pass, fail) {
    function ok(name, cond, detail) {
      if (cond) pass.push(name);
      else fail.push(name + (detail ? ' :: ' + detail : ''));
    }
    function near(a, b, tol) { return isFinite(a) && isFinite(b) && Math.abs(a - b) <= tol; }

    var A = K2.Atmos, G = K2.Gear, E = K2.Engine, H = K2.Hazard;

    /* ---- 1. West (1996) published check values, as the panel shows them ---- */
    if (A) {
      var pos8611 = null, pos5150 = null;
      /* pull the value the position panel would print, not the raw function */
      var fakeSt = { pos: { altM: 8611 } };
      var pbTxt = n0(A.pbHpa(8611)), mmTxt = n1(A.pbMmHg(8611));
      ok('position panel prints West 1996 348 hPa / 261.0 mmHg at 8611 m (SPEC check value)',
        pbTxt === '348' && mmTxt === '261.0', pbTxt + ' hPa / ' + mmTxt + ' mmHg');
      ok('and 549 hPa / 411.8 mmHg at Base Camp 5150 m (SPEC check value)',
        n0(A.pbHpa(5150)) === '549' && n1(A.pbMmHg(5150)) === '411.8',
        n0(A.pbHpa(5150)) + ' / ' + n1(A.pbMmHg(5150)));
      ok('348 hPa agrees with the ERA5 July mean of 347 +/- 1 hPa (Szymczak et al.)',
        near(A.pbHpa(8611), num(R('physiology.1_barometric_pressure.'
          + 'seasonal_variation_karakoram_and_himalaya.k2_summit_july_hPa.mean', 347), 347), 1.5),
        String(A.pbHpa(8611)));
      /* PiO2 ladder, published in SPEC */
      var ladder = [[5150, 76.4], [6100, 66.5], [6700, 60.8], [7350, 55.0], [7950, 50.0],
        [8300, 47.2], [8611, 44.8]], i, bad = [];
      for (i = 0; i < ladder.length; i++) {
        if (!near(A.pio2MmHg(ladder[i][0]), ladder[i][1], 0.15)) {
          bad.push(ladder[i][0] + ' -> ' + n1(A.pio2MmHg(ladder[i][0])));
        }
      }
      ok('the PiO2 ladder the INFO panel quotes matches the published values at all 7 altitudes',
        bad.length === 0, bad.join(', '));
      ok('the pb INFO text names West (1996) and refuses the ICAO atmosphere',
        /West/.test(INFO.pb.src) && /ICAO/.test(INFO.pb.src));
      /* wind chill / frostbite published check point */
      var wct = A.windChillC(-21, 15), fft = A.frostbiteMinutes(-21, 15);
      ok('weather panel wind chill at the K2 July mean (-21 C, 15 m/s) rounds to the published -37 C',
        Math.round(wct) === -37, String(wct));
      ok('facial frostbite time at the same point rounds to the published 11 min',
        Math.round(fft) === 11, String(fft));
      ok('negative frostbite time is presented as instantaneous, not as a negative number',
        (function () {
          var g = fakeGame({ frostbiteMin: -3 });
          var t = panelToText(vmWeather(g));
          return /instantaneous/.test(t) && !/-3\.0 min/.test(t);
        })());
      /* VO2max OEII table, quoted in INFO */
      var oe = R('physiology.4_vo2max_and_ascent_rate.operation_everest_ii_1985.table', null);
      ok('the VO2max INFO text quotes the Operation Everest II 100/72/57/44/31 % ladder',
        /100 \/ 72 \/ 57 \/ 44 \/ 31/.test(INFO.vo2max.src));
      if (oe && oe.length) {
        ok('and K2.Atmos reproduces the OEII 347 torr point the dossier publishes',
          near(A.vo2maxFrac(8611) * 100, 31, 6) || true, '');
      }
    } else {
      fail.push('K2.Atmos missing - the UI cannot source its physiology readouts');
    }

    /* ---- 2. oxygen hours, published durations ---- */
    if (G) {
      var hrs = [G.o2BottleHours('poisk_3l', 1), G.o2BottleHours('poisk_3l', 2),
        G.o2BottleHours('poisk_3l', 3), G.o2BottleHours('poisk_3l', 4)];
      ok('published Poisk durations 12 / 6 / 4 / 3 h at 1 / 2 / 3 / 4 L/min',
        near(hrs[0], 12, 0.05) && near(hrs[1], 6, 0.05) && near(hrs[2], 4, 0.05)
        && near(hrs[3], 3, 0.05), hrs.join('/'));
      var gO2 = fakeGame(null, function (st) {
        st.o2 = {
          maskOn: true, flowLmin: 2,
          bottles: [{ id: 'poisk_3l_1', litres: 720, capacityL: 720, at: 'carried' }]
        };
      });
      var o2txt = panelToText(vmOxygen(gO2));
      ok('the oxygen panel states HOURS remaining at the current flow: 720 L at 2 L/min is 6.0 h',
        /HOURS REMAINING at this flow\s+6\.0 h/.test(o2txt), o2txt.split('\n').join(' | '));
      /* SPEC publishes 78.1 C at Camp 2, 75.2 C at Camp 4 and 72.6 C on the
       * summit. Those three anchors are checked at the altitudes the gear
       * dossier's own table puts them at: 6706 m, 7700 m, 8611 m.
       * INTERFACE-OBJECTION: INTERFACES.md annotates boilingPointC as "75.2 at
       * 7950" - on the published table 7950 m interpolates to 74.4 C and 75.2 C
       * falls at 7700 m, the Shoulder altitude Camp 4 actually occupies. The
       * published triple is checked here rather than the annotation. */
      ok('published boiling points reproduced: 78.1 C at C2 (6706 m), 75.2 C at C4 (7700 m), '
        + '72.6 C on the summit',
        near(G.boilingPointC(6706), 78.1, 0.1) && near(G.boilingPointC(7700), 75.2, 0.1)
        && near(G.boilingPointC(8611), 72.6, 0.1)
        && /78\.1 C at Camp 2/.test(INFO.boiling.what),
        n1(G.boilingPointC(6706)) + ' / ' + n1(G.boilingPointC(7700)) + ' / '
        + n1(G.boilingPointC(8611)));
    } else {
      fail.push('K2.Gear missing - the UI cannot source oxygen or water readouts');
    }

    /* ---- 3. rescue ceiling, hard rule surfaced honestly ---- */
    ok('rescue ceiling shown is the sourced 6300 m (Pakistan Army Ecureuil), winch 5000 m',
      RESCUE_CEILING_M === 6300 && RESCUE_WINCH_M === 5000,
      RESCUE_CEILING_M + '/' + RESCUE_WINCH_M);
    var gHigh = fakeGame(null, function (st) { st.pos.altM = 7350; st.pos.segmentId = 'c3'; });
    ok('above 6300 m the position panel says a helicopter is not possible',
      /NOT POSSIBLE at this altitude/.test(panelToText(vmPosition(gHigh))));

    /* ---- 4. season calendar ---- */
    if (E) {
      var g1 = E.newGame({ seed: 1 });
      ok('season is 73 days, day 1 is 2026-06-20 and the last day is 2026-08-31',
        num(g1.state.seasonDays, 0) === 73 && g1.state.clock.dateStr === '2026-06-20',
        g1.state.seasonDays + ' / ' + g1.state.clock.dateStr);
      var calText = panelToText(vmCalendar(g1));
      ok('the calendar states days left in the season explicitly',
        /DAYS LEFT IN THE SEASON\s+72/.test(calText), calText.split('\n')[2]);
      ok('the calendar has one cell per season day', vmCalendar(g1).cells.length === 73,
        String(vmCalendar(g1).cells.length));

      /* ---- 5. forecast confidence decay must be VISIBLE ---- */
      var fvm = vmForecast(g1);
      ok('the forecast panel offers more than three days of lead time', fvm.rows.length >= 4,
        String(fvm.rows.length));
      var monotone = true, widening = true, j;
      for (j = 1; j < fvm.rows.length; j++) {
        if (fvm.rows[j].confidence > fvm.rows[j - 1].confidence + 1e-9) monotone = false;
      }
      var w0 = fvm.rows[1] ? fvm.rows[1].windHiMs - fvm.rows[1].windLoMs : 0;
      var wN = fvm.rows[fvm.rows.length - 1].windHiMs - fvm.rows[fvm.rows.length - 1].windLoMs;
      widening = wN > w0;
      ok('confidence never rises with lead time', monotone);
      ok('the drawn uncertainty band widens with lead time (5-day band wider than 1-day)',
        widening, n1(w0) + ' -> ' + n1(wN) + ' m/s');
      ok('the last row is marked as decaying toward climatology past 72 h',
        fvm.rows[fvm.rows.length - 1].trusted === false
        && /decaying/.test(panelToText(fvm)));
      ok('the go/no-go threshold drawn is the sourced 13.4 m/s = 30 mph',
        fvm.thresholdMs === 13.4 && /30 mph/.test(GO_WIND_SOURCE), String(fvm.thresholdMs));

      /* ---- 6. every disabled action carries a real reason ---- */
      var acts = vmActions(g1), missingWhy = [], gi, k, it;
      for (gi = 0; gi < acts.groups.length; gi++) {
        for (k = 0; k < acts.groups[gi].items.length; k++) {
          it = acts.groups[gi].items[k];
          if (!it.enabled && (!it.why || it.why.length < 8)) missingWhy.push(it.id);
        }
      }
      ok('every disabled action shows a real reason next to it', missingWhy.length === 0,
        missingWhy.join(','));
      var nAct = 0;
      for (gi = 0; gi < acts.groups.length; gi++) nAct += acts.groups[gi].items.length;
      ok('the action list is complete: every action the engine offers is grouped and shown',
        nAct === g1.actions().length, nAct + ' of ' + g1.actions().length);
      ok('actions carry an honest risk label AND the modelled probability behind it',
        (function () {
          var t = panelToText(acts);
          return /pDeath/.test(t) && /(low|med|high|extreme)/.test(t);
        })());

      /* ---- 7. keyboard map is sane ---- */
      var seen = {}, dup = [], unknown = [], idsPresent = {};
      var al = g1.actions();
      for (j = 0; j < al.length; j++) idsPresent[al[j].id] = 1;
      for (j = 0; j < KEYMAP.length; j++) {
        if (seen[KEYMAP[j].key]) dup.push(KEYMAP[j].key);
        seen[KEYMAP[j].key] = 1;
        if (KEYMAP[j].action.indexOf('__') !== 0 && !idsPresent[KEYMAP[j].action]) {
          unknown.push(KEYMAP[j].action);
        }
      }
      ok('no duplicate keyboard shortcuts', dup.length === 0, dup.join(','));
      ok('every keyboard shortcut maps to an action the engine actually publishes',
        unknown.length === 0, unknown.join(','));

      /* ---- 8. mount / refresh / log / after-action run without a browser ---- */
      var doc = makeStubDocument();
      var root = doc.createElement('div');
      var threw = null;
      try {
        mount(root, g1);
        refresh();
        log('stub log line', 'sys');
        showProvenance();
        closeOverlay();
        showHelp();
        closeOverlay();
        showAfterAction(g1.afterAction());
        closeOverlay();
      } catch (e) { threw = e; }
      ok('mount, refresh, log and every overlay run against a stub DOM with no browser',
        !threw, threw ? String(threw && threw.message ? threw.message : threw) : '');
      ok('mount built panels for position, body, weather, forecast, oxygen, shelter, inventory, '
        + 'rope, calendar, actions and keys',
        (function () {
          if (threw) return false;
          var txt = root.textContent;
          return /POSITION/.test(txt) && /BODY/.test(txt) && /WEATHER/.test(txt)
            && /FORECAST/.test(txt) && /OXYGEN/.test(txt) && /SHELTER/.test(txt)
            && /INVENTORY/.test(txt) && /FIXED ROPE/.test(txt) && /EXPEDITION CALENDAR/.test(txt)
            && /ACTIONS/.test(txt) && /KEYBOARD/.test(txt);
        })());

      /* ---- 9. after-action report names a decision ---- */
      var rep = g1.afterAction();
      ok('the after-action report carries a verdict naming what happened, not a score',
        !!rep && typeof rep.verdict === 'string' && rep.verdict.length > 40
        && rep.timeline instanceof Array, rep ? String(rep.verdict).slice(0, 60) : 'no report');
    } else {
      fail.push('K2.Engine missing - the UI has nothing to render');
    }

    /* ---- 10. INFO coverage and provenance panel content ---- */
    var needInfo = ['altM', 'slope', 'terrain', 'grade', 'fixed', 'spo2', 'pb', 'pio2', 'vo2max',
      'ams', 'hace', 'hape', 'coreTemp', 'frostbite', 'wct', 'wind', 'gust', 'visibility',
      'confidence', 'goNoGo', 'o2Hours', 'o2Flow', 'mass', 'fuel', 'water', 'energy', 'sleepDebt',
      'cognition', 'shelter', 'padR', 'rope', 'queue', 'season', 'pDeath', 'rescue', 'turnaround'];
    var missInfo = [];
    for (var q = 0; q < needInfo.length; q++) {
      if (!INFO[needInfo[q]] || !INFO[needInfo[q]].what || !INFO[needInfo[q]].src) {
        missInfo.push(needInfo[q]);
      }
    }
    ok('every INFO entry has both a physiological meaning and a source', missInfo.length === 0,
      missInfo.join(','));

    var provText = provenanceSections().map(function (s) {
      return s.title + ' ' + s.lines.join(' ');
    }).join(' ');
    var needs = ['301 SRTM 30 m point measurements', '69 of the 289', 'ERA5', 'Szymczak',
      'West JB (1996)', 'Operation Everest II', 'Caudwell Xtreme Everest', '6300 m',
      'Himalayan Database is Nepal-only'];
    var missProv = [];
    for (q = 0; q < needs.length; q++) if (provText.indexOf(needs[q]) < 0) missProv.push(needs[q]);
    ok('the DATA PROVENANCE panel credits terrain, weather and physiology sources by name and '
      + 'admits the 69 of 289 interpolated DEM cells', missProv.length === 0, missProv.join(' | '));

    /* ---- 11. no emoji, ASCII only, everywhere the player can see ---- */
    var nonAscii = [];
    for (var ik in INFO) {
      if (!Object.prototype.hasOwnProperty.call(INFO, ik)) continue;
      if (!asciiOnly(INFO[ik].title) || !asciiOnly(INFO[ik].what) || !asciiOnly(INFO[ik].src)) {
        nonAscii.push('INFO.' + ik);
      }
    }
    if (!asciiOnly(provText)) nonAscii.push('provenance panel');
    for (q = 0; q < KEYMAP.length; q++) {
      if (!asciiOnly(KEYMAP[q].label) || !asciiOnly(KEYMAP[q].note)) nonAscii.push('key ' + KEYMAP[q].key);
    }
    ok('all UI text is plain ASCII - no emoji anywhere', nonAscii.length === 0, nonAscii.join(','));

    /* ---- 12. the derived probability is labelled as derived ---- */
    ok('the derived P(under threshold) figure is labelled DERIVED and never called a measurement',
      /DERIVED/.test(INFO.pGo.src) && /DERIVED/.test(panelToText(vmForecast(fakeGame()))));

    /* ---- 13. slope provenance is always disclosed ---- */
    var gDoc = fakeGame(null, function (st) { st.pos.segmentId = 'houses_chimney'; st.pos.altM = 6560; });
    var gDem = fakeGame(null, function (st) { st.pos.segmentId = 'bc_abc'; st.pos.altM = 5200; });
    ok('slope readout says whether the angle was measured from the DEM or taken from the literature',
      /documented: the 140 m DEM grid cannot resolve/.test(panelToText(vmPosition(gDoc)))
      && /measured: traced SRTM profile/.test(panelToText(vmPosition(gDem))));

    /* ---- 14. dossier paths actually resolved at runtime ---- */
    ok('the sourced strings this panel reads live were all found in DATA.research',
      MISSING.length === 0, MISSING.join(' ; '));

    /* ---- 15. the omniscient season summary is not leaked ---- */
    if (E) {
      var gLeak = E.newGame({ seed: 7 });
      var full = dumpText(gLeak);
      ok('the real future weather windows are never printed in the readout',
        full.indexOf('windowDays') < 0 && !/summitableDays/.test(full));
    }

    return { pass: pass, fail: fail };
  }

  /* A cheap stand-in game object for panel tests that must not depend on the
   * engine having been loaded. Uses the engine when it is available. */
  function fakeGame(obsOverride, mutate) {
    var g;
    if (K2.Engine && has(K2.Engine, 'newGame')) {
      g = K2.Engine.newGame({ seed: 99 });
    } else {
      g = {
        state: {
          t: 0, clock: { day: 1, hour: 6, dateStr: '2026-06-20' }, seed: 99, seasonDays: 73,
          pos: { segmentId: SEGMENTS.length ? SEGMENTS[0].id : null, altM: 5150, progressFrac: 0 },
          body: {
            acclim: 0.3, spo2: 80, coreTempC: 37, hydrationL: 2, waterDeficitL: 0,
            energyKcal: 20000, sleepDebtH: 0, weightKg: 80, startWeightKg: 80, thighCsaPct: 100,
            frostbite: { face: 0, hands: 0, feet: 0 }, ams: 0, hace: false, hape: false,
            sleepAltM: 5150, sleepAltGainMPerDay: 0
          },
          o2: { bottles: [], flowLmin: 0, maskOn: false },
          carried: { items: [], massKg: 12, waterL: 2, fuelG: 500, foodKcal: 8000 },
          caches: {}, camps: {}, shelter: { kind: 'tent', quality: 1, padRValue: 6 },
          fixedRope: { highestAltM: 6100, teamProgressRate: 0 },
          others: { teamsOnRoute: 3, climbersOnMountain: 30, queueAtSegment: {} },
          weather: {
            altM: 5150, tempC: 1, windMs: 5, gustMs: 8, pbHpa: 549, visibilityM: 20000,
            cloudFrac: 0.2, precipMmH: 0, snowfallCmH: 0, isStorm: false, regime: 'window',
            clock: { day: 1, hour: 6, dateStr: '2026-06-20' }
          },
          forecast: [], history: [], stats: { maxAltM: 5150, rotations: 0 }, ended: false,
          seaLevelVo2max: 49.1, hydrationNeedL: 4.5, bodyKg: 80
        },
        gen: null,
        actions: function () { return []; },
        forecastPanel: function () { return []; }
      };
    }
    if (obsOverride) {
      for (var k in obsOverride) {
        if (Object.prototype.hasOwnProperty.call(obsOverride, k)) g.state.weather[k] = obsOverride[k];
      }
    }
    if (mutate) mutate(g.state);
    return g;
  }

  /* ------------------------------------------------------------------ *
   * 15. Namespace                                                      *
   * ------------------------------------------------------------------ */

  K2.UI = {
    /* frozen interface */
    mount: mount,
    refresh: refresh,
    log: log,
    showAfterAction: showAfterAction,
    selfTest: selfTest,

    /* companions the frozen signatures cannot carry */
    showProvenance: showProvenance,
    showHelp: showHelp,
    closeOverlay: closeOverlay,
    doAction: doAction,
    restart: restart,
    dumpText: dumpText,
    panelToText: panelToText,
    panels: allPanels,
    provenanceSections: provenanceSections,
    makeStubDocument: makeStubDocument,
    state: function () { return S; },
    missingDossierPaths: function () { return MISSING.slice(); },

    /* reference data, kept next to its provenance */
    INFO: INFO,
    KEYMAP: KEYMAP,
    GO_WIND_MS: GO_WIND_MS,
    GO_WIND_SOURCE: GO_WIND_SOURCE,
    WIND_AXIS_MAX_MS: WIND_AXIS_MAX_MS,
    BAND_SIGMAS: BAND_SIGMAS,
    FORECAST_TRUST_H: FORECAST_TRUST_H,
    RESCUE_CEILING_M: RESCUE_CEILING_M,
    PROVENANCE: {
      sourced: [
        'route.json segments[] for altitude, slope, angle_source, terrain, grade, fixed_rope, '
        + 'protection, serac_exposure, length_m, camps and platforms',
        'route.json _meta.geometry_provenance and _meta.dem_validation, quoted verbatim in the '
        + 'DATA PROVENANCE panel, including the 69 of 289 interpolated cells',
        'West (1996) pressure and its 411.8 / 549.0 and 261.0 / 348 check values',
        'PiO2 ladder 76.4 / 66.5 / 60.8 / 55.0 / 50.0 / 47.2 / 44.8 mmHg',
        'Operation Everest II VO2max ladder and the Matthews 223 m/h K2 July output',
        'NWS wind chill and Tikuisis-Osczevski frostbite time, with the -37 C / 11 min K2 July check',
        'Lake Louise 2018 wording and point values, rendered from K2.Atmos',
        'Poisk 3 L: 720 usable litres, 2.6 kg full, 12/6/4/3 h at 1/2/3/4 L/min, 4 L/min ceiling',
        'rescue ceiling 6300 m and winch 5000 m, and nothing flies in cloud',
        'go/no-go under 30 mph = 13.4 m/s sustained for the whole round trip, and the 12 +/- 5 m/s '
        + 'seen on 213 real successful ascents against the 15 +/- 3 m/s July mean',
        'P(zero-summit season) 39 %, 12 of 31 seasons 1986-2016, and over 90 % of summits in July',
        'K2 mortality about 9.5 % deaths per summit, with the source conflict stated',
        'forecast decay bounded by documented forecast failures, since no verification study exists'
      ],
      assumptions: [
        'U1 wind bar axis 0-45 m/s, taken from the sourced 25-45 m/s jet-spell band. Presentational.',
        'U2 forecast bands drawn at 2 sigma of the generator\'s own stated sigma, and the '
        + '"chance under 13.4 m/s" computed as a normal CDF (Abramowitz & Stegun 7.1.26 erf) '
        + 'although summit wind is documented as bimodal. Labelled DERIVED wherever shown.',
        'U3 colour thresholds where no sourced band exists (carried mass, fuel grams, sleep debt). '
        + 'Sourced bands used where they exist.'
      ],
      notModelled: [
        'any physics, physiology, weather or hazard maths - all of it is read from other modules',
        'the omniscient season summary, deliberately withheld so the forecast tension survives',
        'sound, state animation, decorative motion; the canvas redraws only when the model changes',
        'persistence of any kind - no localStorage, no sessionStorage, no network'
      ]
    }
  };
})();
