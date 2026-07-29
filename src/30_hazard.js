/* ============================================================================
 * K2.Hazard - objective hazard model for the K2 Abruzzi Spur simulator
 * src/30_hazard.js   (plain ES2017 script, no modules, no imports)
 * ----------------------------------------------------------------------------
 * PROVENANCE
 * ----------------------------------------------------------------------------
 * Every per-hour BASE probability in this module comes from data/route.json
 * (segment.hazards) - I do not invent base rates. What this module supplies is
 * the MULTIPLIER structure, the consequence model, and the hard constraints.
 * Values read at runtime from window.K2.DATA are preferred over literals; each
 * literal fallback carries the same source in a comment.
 *
 * SOURCED (number or rule taken directly from route.json / the dossiers)
 * ---------------------------------------------------------------------
 *  - Per-hour base hazard probabilities per segment: data/route.json
 *    segments[].hazards  (serac 0.055/h Bottleneck, 0.075/h Traverse;
 *    rockfall 0.022/h First Rock Buttress, 0.018/h Black Pyramid, 0.015/h
 *    House's Chimney, 0.010/h Base of the Spur, 0.005/h C2, 0.004/h C1;
 *    avalanche 0.008/h C3, 0.007/h C3-C4, 0.006/h Base of the Spur;
 *    navigation 0.012/h Shoulder; cornice 0.004/h Shoulder, 0.006/h Summit
 *    Snowfields; fall 0.012/h Bottleneck, 0.016/h Traverse, 0.008/h Summit
 *    Snowfields; crevasse 0.010/h Godwin-Austen; gear_failure 0.004/h House's
 *    Chimney, 0.003/h Black Pyramid).  Also serac_exposure 0..1 per segment.
 *  - SERAC IS MEMORYLESS. weather_research 5c_serac_collapse... :
 *    "Model serac collapse as a genuinely memoryless Poisson process - a
 *    constant hazard rate per minute of exposure ... independent of weather,
 *    time of day and recent history ... Do NOT give the player a temperature
 *    or time-of-day cue". Source https://grokipedia.com/page/Bottleneck_(K2)
 *    plus route.json hazard_documentation.serac. Implemented as
 *    P(dt) = 1 - exp(-lambda*dt), lambda = -ln(1 - pBase) * serac_exposure.
 *    Exposure TIME is therefore the only lever, exactly as intended.
 *  - AVALANCHE PEAKS 12-36 H AFTER THE STORM CLEARS, on the first sunny
 *    morning. weather_research 5a MODEL_RULE, and the 2016 Camp 3 event:
 *    "~2 m accumulated around Camps 3 and 4 ... the avalanche came on 23 July:
 *    'when the weather cleared up, the first sunny morning, the sun hit that
 *    slope and caused ice from a cornice above to come down and trigger this
 *    massive crown'".
 *    https://www.nationalgeographic.com/adventure/article/k2-avalanche-no-summits
 *    Load anchors: >30 cm loads the high camps into a risk state (2021,
 *    https://www.alanarnette.com/blog/2021/07/21/k2-2021-summer-coverage-k2-summit-begins-soon/ );
 *    ~200 cm produced the season-ending 2016 event.
 *  - ROCKFALL: "low from ~22:00 to ~sunrise, rising sharply after sunrise,
 *    sustained through the day. Multiply by a dryness factor (higher when there
 *    has been no recent snow) and add a traffic term proportional to the number
 *    of climbers above you." weather_research 5b MODEL_RULE. Dry-season
 *    modulation: 2025 "dry this season" with "frequent rockfalls", "recent
 *    snowfalls ... improving rockfall safety".
 *    https://explorersweb.com/descent-of-horror-on-k2-rescuer-injured/
 *    Worst ground is the First Rock Buttress and the Black Pyramid - that is
 *    already encoded in route.json's base rates, which are the two highest.
 *    The 18 July 2025 fatality (Iftikhar Hussain Sadpara, HAP) was at ~14:30,
 *    ABC-C1 section, and the fixed rope he was clipped to was cut
 *    (route_research.json section 2, segment abc_c1 hazard_detail;
 *    https://www.alanarnette.com/blog/2025/07/18/k2-2025-coverage-death-reported-on-k2/ ).
 *    The dossier calls it an avalanche; Arnette's season wrap lists it among
 *    the season's rock/ice-fall deaths. It is used here only as the sourced
 *    anchor for an AFTERNOON solar-driven release peak, which both hazards
 *    share.
 *  - RESCUE CEILING 6300 M, HARD. gear_research medical
 *    .rescue_and_evacuation_reality_pakistan: Pakistan Army 5th Army Aviation
 *    Squadron, Ecureuil AS350/B3, maximum_operational_ceiling_m 6300,
 *    winch_equipped_ceiling_m 5000, "Helicopters cannot operate in cloud or
 *    poor visibility", "Large, firm landing pads required", two-ship policy.
 *    "The 6300 m ceiling sits below Camp 2 ... above 6300 m evacuation is by
 *    human effort only."
 *    https://www.ukclimbing.com/articles/features/helicopter_rescue_in_pakistan_-_the_past_present+future-11177
 *    rescueAvailable() returns boolean false above 6300 m unconditionally.
 *  - 2008 WAS CLEAR, CALM AND WINDLESS. weather_research 6 IMPORTANT_CORRECTION:
 *    "2008 was a CLEAR, WINDLESS, SUNNY day ... Visibility failure in 2008 was
 *    nightfall, not cloud." Sequence, queueing and 20:00 summits from
 *    route_research 3_objective_hazards.calibration_disasters.2008_08_01_to_02.
 *    Dusk anchor: "the sun was still up" at 20:00, "by 8:30, darkness had
 *    enveloped K2". https://en.wikipedia.org/wiki/2008_K2_disaster ,
 *    https://abcnews.com/Nightline/k2-deadliest-day/story?id=11358828
 *    See the SCENARIO 2008 block below for the exact reproduction recipe.
 *  - FALL CONSEQUENCE IS SEGMENT-DEPENDENT, from route.json descriptions:
 *    Traverse "A fall here is unarrestable" (the fall line runs over the SE
 *    face); Bottleneck "the fixed line is the only thing between a slip and
 *    the SE face" (rope-dependent); Shoulder "a broad, almost flat snow
 *    shoulder" at 12 deg (arrestable). Case evidence: Dren Mandic unclipped to
 *    pass and fell over 100 m; Jehan Baig "loses footing and does not
 *    self-arrest"; Wojciech Wroz 1986 rappelled off the end of a fixed rope.
 *  - 1986 CAMP IV: five days of zero visibility at ~8000 m, 7 trapped, 5 died,
 *    winds over 160 km/h = 44.4 m/s, tents buried under heavy snowfall.
 *    weather_research 6 documented_whiteout_and_visibility_events[0];
 *    route_research 3_objective_hazards.calibration_disasters.1986.
 *    https://en.wikipedia.org/wiki/1986_K2_disaster
 *  - Hilleberg label system: Kerlon 1800 tear strength 18 kg (Black Label),
 *    Kerlon 1200 = 12 kg, Kerlon 1000 = 8 kg.
 *    gear_research.shelter.hilleberg_label_system;
 *    https://ultralightoutdoorgear.co.uk/blog/the-hilleberg-label-system-explained/
 *    NO manufacturer publishes a numeric wind rating for any tent in the
 *    dossier (explicitly recorded as wind_rating_published: null for all ten).
 *  - Site latitude/longitude parsed from route.json _meta.summit_coords
 *    (35 deg 52'57"N, 76 deg 30'48"E) and used in the solar-position model.
 *  - Helmets in use are CE EN 12492 / UIAA certified (Petzl Sirocco,
 *    gear_research.hardware.helmets).
 *
 * ASSUMPTIONS - every one of these is labelled again inline as
 * "// ASSUMPTION: <what> - <why> - not sourced"
 * ---------------------------------------------------------------------
 *  A1  Avalanche post-clearing peak MAGNITUDE (x4.0 on the base rate). The
 *      12-36 h TIMING is sourced; no source quantifies how much the rate rises.
 *  A2  Avalanche during-storm factor (x1.2) and the settling decay horizon
 *      (120 h back to baseline). "Decays over several days" is sourced; the
 *      number of days is not.
 *  A3  Avalanche snow-load multiplier curve through the sourced anchors
 *      (0 cm -> 0.25, 30 cm -> 1.0, 200 cm -> 6.0). The anchors are sourced;
 *      the interpolation and the 0.25 settled-snow floor are not.
 *  A4  Avalanche night gate 0.2 and "strong insolation" reference solar
 *      elevation 35 deg. The solar-trigger MECHANISM is sourced; no source
 *      gives an insolation threshold.
 *  A5  Rockfall night factor 0.05, post-sunrise ramp length 2 h, afternoon
 *      peak factor 1.6 at 14:30, evening decay to the night floor by 22:00.
 *      The shape is sourced (MODEL_RULE); every number in it is not.
 *  A6  Rockfall dryness factor 1.5 (no fresh snow) to 0.5 (>= 30 cm fresh).
 *      Direction sourced, magnitude not.
 *  A7  Rockfall traffic term +0.12 per climber above you, capped at +1.5.
 *      Mechanism sourced (a dropped oxygen cylinder is a rockfall generator);
 *      magnitude not.
 *  A8  Rockfall outcome distribution given a strike (near miss 0.60, minor
 *      0.26, serious 0.10, fatal 0.04) and a 35 % reduction in the serious and
 *      fatal shares when a certified helmet is worn. No source gives a
 *      quantified outcome distribution for K2 rockfall.
 *  A9  Per-segment fall arrestability and unprotected-fall lethality table.
 *      Derived from the sourced slope, terrain, protection and prose
 *      description of each segment; the numbers themselves are mine.
 *  A10 Fixed-rope catch probability 0.95 when clipped to intact rope, a 0.5
 *      backup-point catch on a gear failure, and the unclipped fall multiplier
 *      x6, darkness multiplier x3, queue pass multiplier +0.25 per climber
 *      ahead (cap x2), cognition multiplier 1 + 2*(1 - cognitionFactor).
 *      Note that the unclipped multiplier is applied ONLY where route.json
 *      says a fixed line exists; on fixed_rope:false ground the published base
 *      rate already describes unroped travel.
 *  A11 Lead-fall base rate for unfixed ground: the sourced Bottleneck fall
 *      rate (0.012/h on 55 deg fixed ice) scaled linearly by slope and
 *      multiplied by 4.
 *  A12 Navigation base rate for unfixed segments other than the Shoulder:
 *      the Shoulder's sourced 0.012/h weighted by a featurelessness factor
 *      (Shoulder 1.0, Summit Snowfields 0.6, Godwin-Austen 0.6).
 *  A13 Visibility-to-navigation-risk curve (full risk below 100 m, negligible
 *      above 2000 m) and headlamp working radius 40 m at night.
 *  A14 THE WHOLE OF tentSurvival() IS AN ASSUMPTION. See the banner on that
 *      function. Anchored on Kerlon 1800 = 18 kg tear and calibrated so that a
 *      Black-Label-class tent at 8000 m in the sourced 1986 44 m/s storm is
 *      ~90 % destroyed over the sourced 5-day duration.
 *  A15 Helicopter go/no-go visibility threshold 3000 m and cloud fraction 0.7.
 *      The rule "cannot operate in cloud or poor visibility" is sourced; the
 *      numbers are not. No wind limit is modelled at all (see below).
 *  A16 Pakistan Standard Time = UTC+5 and the equation of time neglected in
 *      the solar model. Calendar/geography, not from the dossiers.
 *  A17 Crevasse: a roped team catches the fall with p 0.97, and an unroped fall
 *      kills with p 0.55. "the only ground on the route where a rope team ...
 *      is the protection" is sourced, and the sole documented K2 crevasse
 *      fatality (Casarotto, 16 July 1986) was a solo climber, so the direction
 *      is sourced; neither number is. No crevasse dimensions are modelled
 *      because the dossier records them as unknown.
 *  A18 Serac event: given an icefall event while under it, p(it hits you) 0.18
 *      and p(it severs every fixed line in the couloir) 0.25. Both are kept low
 *      deliberately, because route.json's 0.055-0.075/h is best read as an
 *      OBSERVED-ICEFALL rate - four climbers turned round on the morning of
 *      1 August 2008 "over timing and icefall exposure", so events at this rate
 *      are common and fatalities are not. In 2008 the collapse itself killed
 *      one man; the other ten died from what it left behind. Two confirmed
 *      collapses across ~800-960 summits is far too sparse to fit a rate, and
 *      the dossier says so explicitly.
 *  A19 Cornice: p(the failure takes you with it) 0.25, then the segment's fall
 *      lethality. route.json and route_research both record cornices as
 *      qualitative with no sourced locations or dimensions ("Do not fabricate"),
 *      so this is pure judgement, kept small on purpose so a hazard with no
 *      published physics cannot dominate the death toll.
 *  A20 Runout modulation of avalanche lethality, 1 + (segmentFallLethality -
 *      0.6), around the SOURCED one-in-four anchor.
 *  A21 The severity SCALE (none 0, minor 0.15, serious 0.6, critical 0.85,
 *      fatal 1.0). Ordinal markers for the engine and UI to rank outcomes by.
 *      No source grades K2 accidents on any scale.
 *  A22 The OUTCOME BANDS inside consequence(): the avalanche serious band 0.25
 *      and at-camp factor 0.6 and lethality clamp 0.05-0.6, the 0.5 chance a
 *      slide cuts the fixed rope, the fall critical band 0.35, the unroped
 *      crevasse lethality 0.55, 2-6 h to self-extract from a crevasse, 1-6 h
 *      lost after losing the route, and the x1-x3 visibility multiplier on the
 *      crevasse and cornice rates. Every one of these was a bare unlabelled
 *      literal until this review; none is sourced.
 *  A13a A second, softer immobilising criterion (visibility <= 20 m with wind
 *      >= 25 m/s) alongside the sourced 1986 pair, and the 15 m/s / 30 m/s
 *      breakpoints of the navigation wind term. Also bare literals until now.
 *  A23 Minimum tear strength 1 kg. A spec arriving with tear strength 0 or
 *      negative used to make the tent INDESTRUCTIBLE (qRef <= 0 -> lambda 0);
 *      the floor makes that case fail in the safe direction instead.
 *  A24 tentSurvival's altitude fallback. The frozen 4-argument signature
 *      carries no altitude, and air density drives the whole model, so when no
 *      caller supplies one the calibration altitude (1986 Camp IV, ~8000 m) is
 *      assumed and the return value says altitudeAssumed:true. The previous
 *      fallback was 0 m - sea level - which overstated Camp 4 destruction by
 *      roughly a factor of nineteen for any conforming 4-argument caller.
 *
 * CORRECTED IN THIS REVIEW (each was wrong, not merely unlabelled)
 * ---------------------------------------------------------------------
 *  - Civil twilight was computed as 6 deg PLUS the observer's horizon dip. The
 *    dip belongs in the SUNSET threshold (a geometric event) but not in civil
 *    twilight (a published illumination criterion with no height term). The
 *    error pushed full darkness at the summit out to ~20:00 PKT and so
 *    contradicted the sourced "by 8:30 [PKST], darkness had enveloped K2";
 *    worse, the self-test concealed it by dropping the +1 h 2008 DST correction
 *    from exactly the one assertion that would have caught it, while applying it
 *    in the three assertions either side. Both are fixed and both sourced
 *    observations now land within ten minutes.
 *  - airDensityKgM3 fell back to 1013.25*exp(-alt/8400) when K2.Atmos was
 *    absent. SPEC forbids substituting an approximation for a published
 *    formula; the fallback is now West (1996) itself.
 *  - The header claimed the horizon dip makes the summit "stay sunlit about 16
 *    minutes longer than the glacier". It is 16 min longer than SEA LEVEL and
 *    only about 4 min longer than Base Camp, which already has 2.30 deg of dip.
 *
 * NEWLY SOURCED IN REVISION (was an assumption, now anchored)
 *  - Avalanche lethality given that a slide catches you: 0.25, from the 18 July
 *    2025 event, which "killed HAP Iftikhar Hussain and caught four climbers" -
 *    one death in four caught. Corroborated by Waldemar Kowalewski, caught at
 *    ~6600 m on Broad Peak in the same weather and surviving with a broken leg,
 *    and by the 2016 Camp 3 slide, which destroyed the camp and killed nobody
 *    because the camp was empty. An earlier draft of this file wrongly reused
 *    the segment's FALL lethality for burial, which roughly tripled it.
 *
 * DELIBERATELY NOT MODELLED, and why
 * ---------------------------------------------------------------------
 *  - Any temperature or time-of-day cue on serac collapse. Sourced as
 *    undocumented; giving the player a cue would be a fabrication and would
 *    remove the only honest lever (exposure time).
 *  - Death by hypothermia, frostbite, exhaustion, HACE/HAPE. K2.Atmos owns the
 *    heat balance and deterioration. A navigation failure here returns lost
 *    time and exposure; the engine lets Atmos do the killing. That is how the
 *    1986 Camp IV deaths are reproduced - by being pinned, not by a script.
 *  - Cornice geometry. route_research: "NO source found gives cornice
 *    locations with altitudes or dimensions on the Abruzzi. Unknown. Do not
 *    fabricate." Only route.json's per-hour base rate and a visibility
 *    multiplier are used.
 *  - Crevasse widths, depths or a mapped field. Recorded as unknown.
 *  - An avalanche danger scale (1-5). There is no avalanche forecast service
 *    for the Karakoram and no published new-snow-to-danger function.
 *  - A helicopter wind limit. No sourced figure exists; in this model a wind
 *    strong enough to ground a helicopter always co-occurs with the sourced
 *    cloud/visibility veto, so nothing is gained by inventing one.
 *  - Fixed-rope diameter/strength. route_research: diameter "Not published in
 *    any source found. Unknown." gear_failure is kept as route.json's opaque
 *    per-hour rate rather than a fake mechanical model.
 *  - Serac size effects. The only dimensional estimate (91 m / 300 ft) is an
 *    eyeball estimate and the post-2008 geometry is explicitly unknown.
 *  - Icefall on segments where route.json gives no serac base rate, even
 *    though they carry a nonzero serac_exposure index. No source gives those
 *    rates; serac_exposure is used only to scale the two documented ones and
 *    is left to other modules as a general exposure index.
 * ==========================================================================*/

(function (global) {
  'use strict';

  var K2 = global.K2 = global.K2 || {};
  var DATA = K2.DATA || {};
  var RES = DATA.research || {};
  var ROUTE = DATA.route || { segments: [] };

  /* ---------------------------------------------------------------------- *
   * 0. small utilities
   * ---------------------------------------------------------------------- */

  function dig(obj, path, fallback) {
    var cur = obj, i, parts = path.split('.');
    for (i = 0; i < parts.length; i++) {
      if (cur === null || cur === undefined) return fallback;
      cur = cur[parts[i]];
    }
    return (cur === null || cur === undefined) ? fallback : cur;
  }
  function clamp(x, lo, hi) { return x < lo ? lo : (x > hi ? hi : x); }
  function num(x, d) { return (typeof x === 'number' && isFinite(x)) ? x : d; }
  function lerp(a, b, f) { return a + (b - a) * f; }
  var DEG = Math.PI / 180;

  /* Piecewise-linear interpolation through sourced anchors. */
  function pwl(x, pts) {
    var i;
    if (x <= pts[0][0]) return pts[0][1];
    for (i = 0; i < pts.length - 1; i++) {
      if (x <= pts[i + 1][0]) {
        return lerp(pts[i][1], pts[i + 1][1],
          (x - pts[i][0]) / (pts[i + 1][0] - pts[i][0]));
      }
    }
    return pts[pts.length - 1][1];
  }

  /* The engine supplies K2.rng. Accept a bare function, or an object with
   * .next()/.random(). Math.random() is never used anywhere in this file. */
  function unit(rng) {
    if (typeof rng === 'function') return rng();
    if (rng && typeof rng.next === 'function') return rng.next();
    if (rng && typeof rng.random === 'function') return rng.random();
    throw new Error('K2.Hazard: no usable seeded rng was supplied');
  }

  /* ASSUMPTION: ceiling on any single per-hour hazard probability. Nothing on
   * this route is a certainty within one hour, and leaving a rate at exactly
   * 1.0 would make lambda infinite. Not sourced; it is a numerical guard, and
   * no route.json base rate times any modelled multiplier comes near it. */
  var P_PER_HOUR_CAP = 0.95;

  /* Per-hour probability <-> Poisson rate. Used everywhere so that splitting a
   * 3 h exposure into three 1 h ticks gives exactly the same total risk. */
  function pToLambda(p) {
    var q = clamp(p, 0, 0.999999);
    return -Math.log(1 - q);
  }
  function lambdaToP(lambda, dtH) {
    if (!(lambda > 0) || !(dtH > 0)) return 0;
    return 1 - Math.exp(-lambda * dtH);
  }

  /* ---------------------------------------------------------------------- *
   * 1. sourced constants, read from DATA where possible
   * ---------------------------------------------------------------------- */

  var MED = dig(RES, 'gear.medical.rescue_and_evacuation_reality_pakistan', {});
  /* SOURCED: Pakistan Army 5th Army Aviation Squadron, Ecureuil AS350/B3.
   * gear_research.shelter... no - gear_research.medical
   * .rescue_and_evacuation_reality_pakistan.maximum_operational_ceiling_m = 6300
   * https://www.ukclimbing.com/articles/features/helicopter_rescue_in_pakistan_-_the_past_present+future-11177 */
  var RESCUE_CEILING_M = num(MED.maximum_operational_ceiling_m, 6300);
  /* SOURCED: winch_equipped_ceiling_m = 5000 (same source). */
  var RESCUE_WINCH_CEILING_M = num(MED.winch_equipped_ceiling_m, 5000);

  var HILL = dig(RES, 'gear.shelter.hilleberg_label_system', {});
  /* SOURCED: Kerlon 1800 tear strength 18 kg (Black Label), 1200 -> 12 kg,
   * 1000 -> 8 kg.
   * https://ultralightoutdoorgear.co.uk/blog/the-hilleberg-label-system-explained/ */
  var KERLON_TEAR_KG = {
    black: num(dig(HILL, 'black_label.tear_strength_kg', null), 18),
    red: num(dig(HILL, 'red_label.tear_strength_kg', null), 12),
    yellow: num(dig(HILL, 'yellow_label.tear_strength_kg', null), 8)
  };

  var DIS = dig(RES, 'route.3_objective_hazards.calibration_disasters', {});

  /* SOURCED calibration cases. Numbers that exist as numbers in the dossier are
   * read; the rest are quoted from prose in the same records. */
  var CAL = {
    /* 1986 August storm at Camp IV (~8000 m), 6-10 August.
     * weather_research 6: "'zero visibility' ... duration_days 5 ... Of 7
     * trapped at Camp IV, 5 died". route_research 1986: storm over 160 km/h,
     * heavy snowfall, sub-zero. https://en.wikipedia.org/wiki/1986_K2_disaster */
    y1986: {
      campIvAltM: 8000,
      stormWindMs: 44.4,                       // 160 km/h, sourced as "over 160 km/h"
      stormDurationDaysRoute: num(dig(DIS, '1986.storm_duration_days', null), 4),
      whiteoutDurationDays: 5,                 // weather_research duration_days
      trapped: 7,
      died: num(dig(DIS, '1986.deaths_in_the_august_storm', null), 5),
      visibilityM: 0
    },
    /* 2016 Camp 3 destruction, 23 July. ~2 m load, released on the first sunny
     * morning after the weather cleared.
     * https://www.nationalgeographic.com/adventure/article/k2-avalanche-no-summits */
    y2016: { c3AltM: 7300, loadCm: 200, hoursAfterClear: 24, releaseHourLocal: 9 },
    /* 2008: clear, calm, windless; 18 summits, many as late as 20:00; serac at
     * ~20:30 cut every fixed line; darkness by 20:30.
     * https://en.wikipedia.org/wiki/2008_K2_disaster */
    y2008: {
      deaths: num(dig(DIS, '2008_08_01_to_02.deaths', null), 11),
      summits: num(dig(DIS, '2008_08_01_to_02.summits_that_day', null), 18),
      dateSeasonDay: 43,                       // 20 June + 42 d = 1 August
      sunStillUpHourDst: 20.0,                 // "the sun was still up"
      darkByHourDst: 20.5,                     // "by 8:30, darkness had enveloped K2"
      dstOffsetH: 1                            // Pakistan observed DST in 2008 (see A16)
    },
    /* 18 July 2025, ABC-C1, ~14:30: HAP Iftikhar Hussain Sadpara killed, fixed
     * rope cut by the slide.
     * https://www.alanarnette.com/blog/2025/07/18/k2-2025-coverage-death-reported-on-k2/ */
    y2025: { hourLocal: 14.5, segmentId: 'spur_base' }
  };

  /* Site coordinates parsed from route.json _meta.summit_coords, which is
   * SOURCED: "35 deg 52'57\"N 76 deg 30'48\"E". */
  function parseCoords(s) {
    var m = /(\d+)\s*deg\s*(\d+)'(\d+)"\s*N\s+(\d+)\s*deg\s*(\d+)'(\d+)"\s*E/.exec(String(s || ''));
    if (!m) return { latDeg: 35.8825, lonDeg: 76.5133 };
    return {
      latDeg: (+m[1]) + (+m[2]) / 60 + (+m[3]) / 3600,
      lonDeg: (+m[4]) + (+m[5]) / 60 + (+m[6]) / 3600
    };
  }
  var SITE = parseCoords(dig(ROUTE, '_meta.summit_coords', ''));
  /* ASSUMPTION: Pakistan Standard Time = UTC+5, and the equation of time is
   * neglected (|EoT| <= ~6.5 min in July-August) - calendar/geography, not from
   * the dossiers. Note that Pakistan observed DST (UTC+6) in 2008, so the
   * sourced 2008 clock times are one hour ahead of this model's local time;
   * CAL.y2008.dstOffsetH carries that correction and selfTest applies it. */
  var TZ_OFFSET_H = 5;
  var EARTH_R_M = 6371000;                     // mean Earth radius, standard
  var REFRACTION_DEG = 0.833;                  // standard sunrise/sunset refraction + semidiameter

  /* Season start 20 June, per INTERFACES.md -> day-of-year 171 for day 1. */
  var SEASON_START_DOY = 171;

  /* ---------------------------------------------------------------------- *
   * 2. route access
   * ---------------------------------------------------------------------- */

  var SEGMENTS = (ROUTE.segments || []).slice();
  var SEG_BY_ID = {};
  (function () {
    var i;
    for (i = 0; i < SEGMENTS.length; i++) SEG_BY_ID[SEGMENTS[i].id] = SEGMENTS[i];
  })();

  function resolveSegment(seg) {
    if (!seg) return null;
    if (typeof seg === 'string') return SEG_BY_ID[seg] || null;
    if (seg.id && SEG_BY_ID[seg.id]) return SEG_BY_ID[seg.id];
    return seg;
  }
  function segMidAltM(segment) {
    if (!segment) return 0;
    return 0.5 * (num(segment.alt_from, 0) + num(segment.alt_to, 0));
  }
  function baseP(segment, kind) {
    return num(dig(segment, 'hazards.' + kind, null), 0);
  }

  /* ---------------------------------------------------------------------- *
   * 3. clock and solar position
   *
   * Needed because rockfall keys off sunrise and the 2008 disaster keys off
   * nightfall. Standard solar-position formulae (Cooper 1969 declination,
   * spherical hour-angle) with the SOURCED site latitude/longitude; the only
   * assumptions are A16 above.
   * ---------------------------------------------------------------------- */

  function clockFromT(t) {
    var day = Math.floor(t / 24) + 1;
    return { day: day, hour: t - (day - 1) * 24 };
  }
  function tFromClock(clock) {
    if (!clock) return 0;
    if (typeof clock.t === 'number') return clock.t;
    return (num(clock.day, 1) - 1) * 24 + num(clock.hour, 0);
  }

  /* Solar declination, Cooper (1969): dec = 23.45 * sin(360*(284+n)/365) deg. */
  function declinationDeg(clock) {
    var doy = SEASON_START_DOY + (num(dig(clock, 'day', 1), 1) - 1);
    return 23.45 * Math.sin(DEG * 360 * (284 + doy) / 365);
  }

  /* Depression of the true horizon seen from altitude h: acos(R/(R+h)). At the
   * summit (8611 m) this is 2.98 deg, which is why on 1 August the summit stays
   * sunlit about 16 minutes longer than SEA LEVEL. Base Camp at 5150 m already
   * gets 12 of those minutes (dip 2.30 deg), so the summit is only about 4
   * minutes later than the glacier, not 16 - an earlier revision of this
   * comment claimed 16 min over the glacier, which the module's own geometry
   * contradicts. selfTest now asserts both numbers. The 16 min over sea level
   * is what reconciles the model with the sourced 2008 sunset observation. */
  function horizonDipDeg(altM) {
    var h = Math.max(0, num(altM, 0));
    return Math.acos(EARTH_R_M / (EARTH_R_M + h)) / DEG;
  }

  function solarElevationDeg(clock, altM) {
    var dec = declinationDeg(clock) * DEG;
    var lat = SITE.latDeg * DEG;
    /* local solar time = clock time + longitude correction (EoT neglected, A16) */
    var lst = num(dig(clock, 'hour', 0), 0) + (SITE.lonDeg - 15 * TZ_OFFSET_H) / 15;
    var H = 15 * (lst - 12) * DEG;
    var sinEl = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H);
    return Math.asin(clamp(sinEl, -1, 1)) / DEG;
  }

  /* Sunrise / sunset local clock hour at a given altitude (horizon depressed
   * by the observer's height). Returns null for polar cases (never here). */
  function sunTimes(clock, altM) {
    var dec = declinationDeg(clock) * DEG;
    var lat = SITE.latDeg * DEG;
    var thr = -(REFRACTION_DEG + horizonDipDeg(altM)) * DEG;
    var cosH = (Math.sin(thr) - Math.sin(lat) * Math.sin(dec)) /
      (Math.cos(lat) * Math.cos(dec));
    if (cosH >= 1) return { sunriseH: null, sunsetH: null, dayLengthH: 0 };
    if (cosH <= -1) return { sunriseH: null, sunsetH: null, dayLengthH: 24 };
    var Hh = (Math.acos(cosH) / DEG) / 15;
    var noon = 12 - (SITE.lonDeg - 15 * TZ_OFFSET_H) / 15;
    return { sunriseH: noon - Hh, sunsetH: noon + Hh, dayLengthH: 2 * Hh };
  }

  /* Daylight state. isDark means "past the end of civil twilight" - the
   * condition the 2008 survivors were descending in.
   *
   * The two thresholds are NOT the same kind of quantity and must not be
   * treated as such:
   *   - SUNSET is a geometric event: the sun's upper limb touching the visible
   *     horizon, which for an observer 8611 m up is depressed by acos(R/(R+h)).
   *     The observer's height therefore belongs in this threshold, and it is
   *     what makes the summit stay sunlit ~16 min longer than the glacier.
   *   - CIVIL TWILIGHT is the published ILLUMINATION criterion: solar centre
   *     CIVIL_TWILIGHT_DEG = 6 deg below the horizontal. That definition
   *     contains no observer-height term, and adding one is not a published
   *     formula.
   * An earlier revision of this file added the horizon dip to the civil
   * twilight threshold too, which pushed full darkness at the summit out to
   * about 20:00 PKT and so CONTRADICTED the sourced 2008 observation that "by
   * 8:30 [PKST = 19:30 PKT], darkness had enveloped K2". With the published
   * -6 deg definition, civil twilight at the summit on 1 August ends at about
   * 19:21 PKT = 20:21 PKST, which matches that source to within ten minutes,
   * while sunset stays at 19:09 PKT = 20:09 PKST, matching "the sun was still
   * up" at 20:00 PKST. Both sourced observations now land; before, only one
   * did. selfTest asserts both, with the DST correction applied consistently. */
  var CIVIL_TWILIGHT_DEG = 6;          // published definition of civil twilight

  function daylight(clock, altM) {
    var el = solarElevationDeg(clock, altM);
    var dip = horizonDipDeg(altM);
    var st = sunTimes(clock, altM);
    var sunUp = el > -(REFRACTION_DEG + dip);
    /* `sunUp ||` only guards the degenerate case of an observer so high that
     * the dip exceeds 6 deg (above ~22 km); it keeps sunUp => civil. */
    var civil = sunUp || el > -CIVIL_TWILIGHT_DEG;
    return {
      elevationDeg: el,
      sunUp: sunUp,
      civilTwilight: civil && !sunUp,
      isDark: !civil,
      sunriseH: st.sunriseH,
      sunsetH: st.sunsetH,
      dayLengthH: st.dayLengthH,
      phase: sunUp ? 'day' : (civil ? 'twilight' : 'night')
    };
  }

  /* ---------------------------------------------------------------------- *
   * 4. context helpers
   * ---------------------------------------------------------------------- */

  function ctxClock(ctx) {
    if (!ctx) return { day: 1, hour: 12 };
    if (ctx.clock && typeof ctx.clock.hour === 'number') return ctx.clock;
    if (ctx.obs && ctx.obs.clock && typeof ctx.obs.clock.hour === 'number') return ctx.obs.clock;
    if (ctx.state && ctx.state.clock && typeof ctx.state.clock.hour === 'number') return ctx.state.clock;
    if (ctx.state && typeof ctx.state.t === 'number') return clockFromT(ctx.state.t);
    if (ctx.obs && typeof ctx.obs.t === 'number') return clockFromT(ctx.obs.t);
    return { day: 1, hour: 12 };
  }

  /* Fresh (unconsolidated) snow depth in cm. The weather generator publishes
   * this on every Obs as `freshSnowCm`. */
  function freshSnowCm(obs) { return Math.max(0, num(dig(obs, 'freshSnowCm', null), 0)); }
  function cloudFrac(obs) { return clamp(num(dig(obs, 'cloudFrac', null), 0), 0, 1); }

  /* Effective visibility. At night the sourced controlling factor is darkness
   * (2008), so effective visibility is capped at the headlamp radius. */
  var HEADLAMP_RADIUS_M = 40;   // ASSUMPTION (A13): headlamp working radius - no source

  function effectiveVisibilityM(obs, clock, altM) {
    var v = num(dig(obs, 'visibilityM', null), 20000);
    var dl = daylight(clock || ctxClock({ obs: obs }), num(altM, dig(obs, 'altM', 7700)));
    if (dl.isDark) v = Math.min(v, HEADLAMP_RADIUS_M);
    else if (dl.civilTwilight) v = Math.min(v, 500);   // ASSUMPTION (A13): twilight cap - no source
    return Math.max(0, v);
  }

  /* Whether the segment has an intact fixed rope the climber can be on.
   * INTERFACE-OBJECTION: game.state in INTERFACES.md carries
   * fixedRope:{highestAltM, teamProgressRate} but no flag for "the rope has
   * been cut" and none for "the climber is currently clipped". Both are needed
   * to reproduce 2008 at all. Implemented as specified plus two OPTIONAL
   * fields that the engine may set and that default to the safe reading:
   *   state.fixedRope.cutAboveM  - ropes destroyed above this altitude
   *   state.unclipped            - climber is deliberately off the line
   * consequence() returns ropesCut:true after a serac event so the engine can
   * set cutAboveM without this module mutating state. */
  function ropeState(segment, ctx) {
    var st = dig(ctx, 'state', null);
    var fixedByRoute = !!(segment && segment.fixed_rope);
    var highest = num(dig(st, 'fixedRope.highestAltM', null), null);
    var cutAbove = num(dig(st, 'fixedRope.cutAboveM', null), null);
    var top = num(segment && segment.alt_to, 0);
    var present = fixedByRoute;
    if (fixedByRoute && highest !== null) present = highest >= top;
    var cut = (cutAbove !== null) && (num(segment && segment.alt_from, 0) >= cutAbove);
    var unclipped = !!dig(st, 'unclipped', false);
    return {
      routeIsFixed: fixedByRoute,
      present: present && !cut,
      cut: cut,
      unclipped: unclipped,
      clipped: present && !cut && !unclipped,
      leading: fixedByRoute && !present && !cut     // ahead of the fixing team
    };
  }

  function hasHelmet(state) {
    var items = dig(state, 'carried.items', null), i, id;
    if (!items || !items.length) return false;
    for (i = 0; i < items.length; i++) {
      id = String((items[i] && (items[i].id || items[i].name)) || '').toLowerCase();
      if (id.indexOf('helmet') >= 0 || id.indexOf('sirocco') >= 0) return true;
    }
    return false;
  }

  /* Decision quality 0..1. Uses K2.Atmos when it is loaded (it is module 10,
   * this is module 30, so it is always available at call time - never at load
   * time). Falls back to 1.0. */
  function cognition(ctx) {
    var st = dig(ctx, 'state', null);
    if (!st) return 1;
    var A = K2.Atmos;
    if (A && typeof A.cognitionFactor === 'function') {
      try {
        return clamp(A.cognitionFactor(
          num(dig(st, 'body.spo2', null), 80),
          num(dig(st, 'body.sleepDebtH', null), 0),
          num(dig(st, 'pos.altM', null), 7000)), 0, 1);
      } catch (e) { /* fall through */ }
    }
    return 1;
  }

  function climbersAhead(segment, ctx) {
    var q = dig(ctx, 'state.others.queueAtSegment', null);
    if (q && segment && typeof q[segment.id] === 'number') return Math.max(0, q[segment.id]);
    if (ctx && typeof ctx.climbersAhead === 'number') return Math.max(0, ctx.climbersAhead);
    return 0;
  }

  /* ---------------------------------------------------------------------- *
   * 5. SERAC - memoryless, and that is the whole point
   *
   * SOURCED RULE (weather_research 5c MODEL_RULE): "Model serac collapse as a
   * genuinely memoryless Poisson process - a constant hazard rate per minute of
   * exposure in the Bottleneck and Traverse, independent of weather, time of
   * day and recent history ... the only lever is TIME SPENT UNDER THE SERAC ...
   * Do NOT give the player a temperature or time-of-day cue".
   *
   * lambda = -ln(1 - pBase) * serac_exposure, with pBase and serac_exposure
   * both from route.json. Nothing else enters. There is deliberately no obs,
   * no clock and no state argument: the signature itself refuses the cue.
   * ---------------------------------------------------------------------- */

  function seracLambdaPerHour(segment) {
    var s = resolveSegment(segment);
    if (!s) return 0;
    var p = baseP(s, 'serac');                 // SOURCED: route.json hazards.serac
    if (!(p > 0)) return 0;                    // no documented rate -> no invented rate
    var expo = clamp(num(s.serac_exposure, 0), 0, 1);   // SOURCED: route.json
    return pToLambda(p) * expo;
  }

  /* Probability of a collapse during dtH hours under the serac. Because this is
   * exp(-lambda*dt), three separate one-hour ticks give exactly the same total
   * as one three-hour tick, and P(collapse in the next hour | survived 10 h) is
   * identical to P(collapse in the first hour). Dawdling kills by the time
   * integral, nothing else. */
  function seracRisk(segment, dtH) {
    return lambdaToP(seracLambdaPerHour(segment), dtH);
  }

  /* ---------------------------------------------------------------------- *
   * 6. AVALANCHE - peaks 12-36 h AFTER the storm clears
   * ---------------------------------------------------------------------- */

  var AV = {
    /* SOURCED window (weather_research 5a MODEL_RULE, 2016 Camp 3 event). */
    peakStartH: 12,
    peakEndH: 36,
    /* ASSUMPTION (A1): peak magnitude x4.0 on the route.json base rate. The
     * 12-36 h timing is sourced; no source quantifies the rise. Calibrated so
     * that the sourced 2016 case (~2 m load, first sunny morning, Camp 3)
     * destroys the camp with probability > 0.6 over a 6 h morning. */
    peakFactor: 4.0,
    /* ASSUMPTION (A2): x1.2 while the storm is still running - elevated,
     * because loading is happening, but far below the post-clearing peak,
     * because the sources are explicit that it does NOT peak during the storm.
     * Not sourced. */
    duringStormFactor: 1.2,
    /* ASSUMPTION (A2): back to baseline 120 h (5 days) after clearing.
     * "decays over several days as the snow settles" is sourced; 5 days is not. */
    settleH: 120,
    /* ASSUMPTION (A4): night gate 0.2 - the release mechanism is solar, but a
     * loaded slope is not risk-free in the dark. Not sourced. */
    nightGate: 0.2,
    /* ASSUMPTION (A4): solar elevation at which insolation counts as "strong",
     * i.e. the gate saturates. 35 deg puts the plateau at roughly 08:00-16:00
     * in late July, which contains both the sourced 2016 "first sunny morning"
     * release and the sourced ~14:30 2025 release. Not sourced. */
    strongSolarElDeg: 35,
    /* Cloud attenuation of insolation. Matches the 0.75 coefficient used in
     * 20_weather.js solarPeakWm2 so the two modules agree. */
    cloudAtten: 0.75,
    /* ASSUMPTION (A3): load multiplier through the SOURCED anchors -
     * 0 cm settled = 0.25, 30 cm = 1.0 (2021 "well over a foot ... heightened
     * avalanche risk, particularly near Camp 3"), 200 cm = 6.0 (2016 Camp 3
     * destruction). The anchors are sourced; the curve between them is not. */
    loadAnchors: [[0, 0.25], [30, 1.0], [200, 6.0]]
  };

  function avalancheTimeFactor(hoursSinceClear, inStorm) {
    if (hoursSinceClear === null || hoursSinceClear === undefined) {
      return inStorm ? AV.duringStormFactor : 1.0;
    }
    var h = hoursSinceClear;
    if (h < 0) return AV.duringStormFactor;                 // storm still running
    if (h < AV.peakStartH) {
      return lerp(AV.duringStormFactor, AV.peakFactor, h / AV.peakStartH);
    }
    if (h <= AV.peakEndH) return AV.peakFactor;             // the sourced 12-36 h peak
    if (h <= AV.settleH) {
      return lerp(AV.peakFactor, 1.0, (h - AV.peakEndH) / (AV.settleH - AV.peakEndH));
    }
    return 1.0;
  }

  function avalancheSolarGate(clock, altM, obs) {
    var el = solarElevationDeg(clock, altM);
    if (el <= 0) return AV.nightGate;
    var f = clamp(Math.sin(el * DEG) / Math.sin(AV.strongSolarElDeg * DEG), 0, 1);
    var gate = AV.nightGate + (1 - AV.nightGate) * f;
    return gate * (1 - AV.cloudAtten * cloudFrac(obs));
  }

  function avalancheLoadFactor(snowCm) { return pwl(snowCm, AV.loadAnchors); }

  /* avalancheFactor(gen, clock) per INTERFACES.md. `obs` is an optional third
   * argument (additive, defaults are safe) so the cloud cover and fresh-snow
   * load can come straight off the Obs the engine already has. Returns a
   * dimensionless multiplier on the segment's route.json avalanche base rate. */
  function avalancheFactor(gen, clock, obs, altM) {
    return avalancheDetail(gen, clock, obs, altM).factor;
  }

  function avalancheDetail(gen, clock, obs, altM) {
    var clk = clock || ctxClock({ obs: obs });
    var t = tFromClock(clk);
    var alt = num(altM, num(dig(obs, 'altM', null), CAL.y2016.c3AltM));
    var syn = null;
    if (gen && typeof gen.synopticState === 'function') {
      try { syn = gen.synopticState(); } catch (e) { syn = null; }
    }
    var clearedAt = syn ? (typeof syn.stormClearedAtT === 'number' ? syn.stormClearedAtT : null) : null;
    var inStorm = syn ? (syn.regime === 'disturbed') : !!dig(obs, 'isStorm', false);
    var hoursSinceClear = (clearedAt === null) ? null : (t - clearedAt);
    if (hoursSinceClear !== null && inStorm) hoursSinceClear = null;  // a new storm has started

    var snowCm = freshSnowCm(obs);
    if (obs === null || obs === undefined) {
      /* Obs not supplied: ask the generator for the load at this altitude.
       * gen.at() is deterministic in 20_weather.js and does not consume rng. */
      if (gen && typeof gen.at === 'function') {
        try { snowCm = freshSnowCm(gen.at(alt, t)); } catch (e) { snowCm = 0; }
      }
    }

    var tf = avalancheTimeFactor(hoursSinceClear, inStorm);
    var sg = avalancheSolarGate(clk, alt, obs);
    var lf = avalancheLoadFactor(snowCm);
    return {
      factor: tf * sg * lf,
      timeFactor: tf,
      solarGate: sg,
      loadFactor: lf,
      freshSnowCm: snowCm,
      hoursSinceStormCleared: hoursSinceClear,
      inStorm: inStorm,
      inPeakWindow: (hoursSinceClear !== null &&
        hoursSinceClear >= AV.peakStartH && hoursSinceClear <= AV.peakEndH),
      note: 'avalanche peaks ' + AV.peakStartH + '-' + AV.peakEndH +
        ' h after the storm clears, on the first sunny morning (2016 Camp 3)'
    };
  }

  /* ---------------------------------------------------------------------- *
   * 7. ROCKFALL - near zero at night, rising from dawn
   * ---------------------------------------------------------------------- */

  var RF = {
    /* ASSUMPTION (A5): all four numbers. Shape sourced ("low from ~22:00 to
     * ~sunrise, rising sharply after sunrise, sustained through the day");
     * magnitudes not. The afternoon peak hour is anchored on the sourced
     * ~14:30 release on 18 July 2025. */
    nightFactor: 0.05,
    dawnRampH: 2,
    peakFactor: 1.6,
    peakHour: 14.5,
    nightResumesHour: 22,
    /* ASSUMPTION (A6): dryness anchors. Direction sourced (dry season worse,
     * fresh snow suppresses); 30 cm is the sourced high-camp load threshold. */
    dryAnchors: [[0, 1.5], [10, 1.0], [30, 0.5]],
    /* ASSUMPTION (A7): traffic term. Mechanism sourced (a dropped oxygen
     * cylinder came down "like a missile"); magnitude not. */
    trafficPerClimber: 0.12,
    trafficCap: 1.5
  };

  function rockfallDiurnal(clock, altM) {
    var h = ((num(dig(clock, 'hour', 12), 12) % 24) + 24) % 24;
    var st = sunTimes(clock, altM);
    var sr = (st.sunriseH === null) ? 5 : st.sunriseH;
    var ss = (st.sunsetH === null) ? 19 : st.sunsetH;
    if (h < sr || h >= RF.nightResumesHour) return RF.nightFactor;
    if (h < sr + RF.dawnRampH) {
      /* sharp rise after sunrise */
      return lerp(RF.nightFactor, 1.0, (h - sr) / RF.dawnRampH);
    }
    if (h <= RF.peakHour) {
      var a = sr + RF.dawnRampH;
      if (RF.peakHour <= a) return RF.peakFactor;
      return lerp(1.0, RF.peakFactor, (h - a) / (RF.peakHour - a));
    }
    if (h <= ss) return RF.peakFactor;                 // sustained through the day
    /* evening decay to the night floor by 22:00 */
    if (RF.nightResumesHour <= ss) return RF.nightFactor;
    return lerp(RF.peakFactor, RF.nightFactor, (h - ss) / (RF.nightResumesHour - ss));
  }

  /* rockfallFactor(clock, obs) per INTERFACES.md. `opts` is an optional third
   * argument: {altM, climbersAhead}. Returns a multiplier on the segment's
   * route.json rockfall base rate - the segment ranking (First Rock Buttress
   * 0.022/h and Black Pyramid 0.018/h are the two worst on the route) comes
   * from route.json, not from here. */
  function rockfallFactor(clock, obs, opts) {
    return rockfallDetail(clock, obs, opts).factor;
  }

  function rockfallDetail(clock, obs, opts) {
    var clk = clock || ctxClock({ obs: obs });
    var alt = num(dig(opts, 'altM', null), num(dig(obs, 'altM', null), 6700));
    var diurnal = rockfallDiurnal(clk, alt);
    var dry = pwl(freshSnowCm(obs), RF.dryAnchors);
    var nAbove = Math.max(0, num(dig(opts, 'climbersAhead', null), 0));
    var traffic = 1 + Math.min(RF.trafficCap, RF.trafficPerClimber * nAbove);
    return {
      factor: diurnal * dry * traffic,
      diurnal: diurnal,
      dryness: dry,
      traffic: traffic,
      freshSnowCm: freshSnowCm(obs),
      climbersAhead: nAbove,
      sunriseH: sunTimes(clk, alt).sunriseH,
      note: 'near zero at night, rises sharply from sunrise, peaks mid-afternoon'
    };
  }

  /* ---------------------------------------------------------------------- *
   * 8. VISIBILITY / NAVIGATION - the featureless Shoulder
   *
   * SOURCED: route.json Shoulder - "fully wind-exposed, featureless in a
   * whiteout, and there is nothing to clip to ... the most lethal ground on K2
   * for reasons that have nothing to do with difficulty", navigation base rate
   * 0.012/h, fixed_rope false, protection "none - unroped snow plateau".
   * 1986: five days of zero visibility at Camp IV, 7 trapped, 5 died, winds
   * over 160 km/h (44.4 m/s). The three visibility failure modes are kept as
   * separate variables, exactly as 20_weather.js publishes them
   * (visStormWhiteoutM, visCloudValleyM, visBlowingSnowM), plus DARKNESS,
   * which weather_research names as the actual 2008 killer.
   * ---------------------------------------------------------------------- */

  var NAV = {
    /* SOURCED: the Shoulder's own base rate, used as the anchor. */
    unroppedAnchorPerH: 0.012,
    /* ASSUMPTION (A12): featurelessness weights for the other two segments
     * with no fixed-rope handrail. Not sourced. */
    featureless: { shoulder: 1.0, summit_fields: 0.6, bc_abc: 0.6 },
    /* ASSUMPTION (A13): visibility response curve. Not sourced - the dossier
     * states outright that no whiteout frequency or duration statistic exists
     * for K2 or the Karakoram. */
    visAnchors: [[0, 1.0], [100, 1.0], [400, 0.6], [1000, 0.25], [2000, 0.05], [20000, 0.01]],
    /* ASSUMPTION (A13): blowing snow at 1986 storm strength is immobilising.
     * The 44.4 m/s figure and the "zero visibility" description are sourced. */
    immobilisingWindMs: CAL.y1986.stormWindMs,
    immobilisingVisM: 100,
    /* ASSUMPTION (A13a): a SECOND, softer immobilising criterion - literally
     * zero visibility (<= 20 m, i.e. inside your own headlamp beam) together
     * with a strong gale (>= 25 m/s), below the full 1986 storm strength. The
     * 1986 pair (0 m, 44.4 m/s) is sourced; this softer pair is NOT, and was
     * present as two bare literals in an earlier revision with no label at all.
     * It exists so that "immobilising" is not reachable only by exactly
     * reproducing one historical storm. */
    immobilisingVisHardM: 20,
    immobilisingWindGaleMs: 25,
    /* ASSUMPTION (A13): wind term on featureless ground - no effect at or below
     * refWindMs, doubling by refWindMs + spanMs. Direction is sourced (the
     * Shoulder is "fully wind-exposed" and tracks blow out); the two numbers
     * are not. They were bare literals in an earlier revision. */
    windRefMs: 15,
    windSpanMs: 30
  };

  function navBasePerHour(segment) {
    var documented = baseP(segment, 'navigation');
    if (documented > 0) return documented;                      // SOURCED (Shoulder)
    if (segment && segment.fixed_rope === false) {
      var w = NAV.featureless[segment.id];
      if (typeof w === 'number') return NAV.unroppedAnchorPerH * w;   // ASSUMPTION A12
    }
    return 0;   // a continuous fixed line is a handrail; no documented rate
  }

  /* visibilityRisk(obs, segment) -> per-hour probability (0..1) of losing the
   * route. Companion visibilityDetail() exposes the three sourced failure
   * modes separately plus darkness. */
  function visibilityRisk(obs, segment, clock) {
    return visibilityDetail(obs, segment, clock).pPerHour;
  }

  function visibilityDetail(obs, segment, clock) {
    var s = resolveSegment(segment);
    var alt = segMidAltM(s) || num(dig(obs, 'altM', null), 7700);
    var clk = clock || ctxClock({ obs: obs });
    var dl = daylight(clk, alt);

    /* three sourced modes, kept separate; fall back to the aggregate. */
    var agg = num(dig(obs, 'visibilityM', null), 20000);
    var vStorm = num(dig(obs, 'visStormWhiteoutM', null), agg);
    var vCloud = num(dig(obs, 'visCloudValleyM', null), agg);
    var vBlow = num(dig(obs, 'visBlowingSnowM', null), agg);
    var vDark = dl.isDark ? HEADLAMP_RADIUS_M : (dl.civilTwilight ? 500 : 20000);

    var modes = [
      { mode: 'storm_whiteout', visM: vStorm },
      { mode: 'cloud_in_valley', visM: vCloud },
      { mode: 'blowing_snow', visM: vBlow },
      { mode: 'darkness', visM: vDark }
    ];
    var worst = modes[0], i;
    for (i = 1; i < modes.length; i++) if (modes[i].visM < worst.visM) worst = modes[i];

    var effVis = Math.min(agg, worst.visM);
    var visFactor = pwl(effVis, NAV.visAnchors);
    var base = navBasePerHour(s);
    var windMs = num(dig(obs, 'windMs', null), 0);
    /* ASSUMPTION (A13): wind adds to route-loss risk on featureless ground by
     * erasing tracks and forcing a hood down. Direction sourced (the Shoulder
     * is "fully wind-exposed"); magnitude not. */
    var windMult = 1 + clamp((windMs - NAV.windRefMs) / NAV.windSpanMs, 0, 1);
    var p = clamp(base * visFactor * windMult, 0, P_PER_HOUR_CAP);

    var immobilising = (effVis <= NAV.immobilisingVisM && windMs >= NAV.immobilisingWindMs) ||
      (effVis <= NAV.immobilisingVisHardM && windMs >= NAV.immobilisingWindGaleMs);

    return {
      pPerHour: p,
      base: base,
      visFactor: visFactor,
      windMult: windMult,
      effectiveVisibilityM: effVis,
      dominantMode: worst.mode,
      modes: modes,
      isDark: dl.isDark,
      immobilising: immobilising,
      note: immobilising
        ? 'zero visibility plus 1986-strength wind: movement on the Shoulder is suicide, ' +
          '5 days of this trapped 7 at Camp IV and killed 5'
        : 'navigation failure on the featureless Shoulder scales with the worst visibility mode'
    };
  }

  /* ---------------------------------------------------------------------- *
   * 9. FALL - segment-dependent, rope-dependent, darkness-dependent
   * ---------------------------------------------------------------------- */

  /* ASSUMPTION (A9): arrestability (probability that an unroped slip is
   * self-arrested) and lethality (probability that an unarrested, unprotected
   * slip kills) per segment. Each row's slope, terrain, protection and prose
   * come from route.json; the two numbers are my reading of that prose and are
   * NOT sourced. The three rows the brief names explicitly are marked SOURCED
   * QUALITATIVELY, meaning the direction is documented and only the magnitude
   * is mine. */
  var FALL_TABLE = {
    bc_abc: { arrest: 0.90, lethal: 0.05, runout: 'glacier flat', why: '31 deg glacier; crevasse, not runout, is the danger here' },
    spur_base: { arrest: 0.60, lethal: 0.35, runout: 'scree and snow slope', why: '34 deg loose scree and snow' },
    c1: { arrest: 0.50, lethal: 0.40, runout: 'off the shelf', why: '29 deg but an exposed rocky shelf' },
    buttress: { arrest: 0.20, lethal: 0.70, runout: 'mixed rock steps', why: '45 deg 4th/low-5th mixed ground' },
    houses_chimney: { arrest: 0.00, lethal: 0.85, runout: 'down the chimney onto the buttress', why: '88 deg near-vertical rock; nothing to arrest on' },
    c2: { arrest: 0.50, lethal: 0.40, runout: 'off the ledges', why: '35 deg cramped rock and snow ledges' },
    black_pyramid: { arrest: 0.25, lethal: 0.70, runout: 'sustained mixed ground', why: '600 m of sustained class 4 to mid class 5' },
    c3: { arrest: 0.60, lethal: 0.40, runout: 'the C3 snowfield', why: '25-40 deg snowfield' },
    c3_c4: { arrest: 0.15, lethal: 0.80, runout: '400 m of 50 deg ice', why: '50 deg snow and ice' },
    /* SOURCED QUALITATIVELY: "a broad, almost flat snow shoulder", 12 deg. */
    shoulder: { arrest: 0.92, lethal: 0.35, runout: 'the edge of the Shoulder', why: 'ARRESTABLE: 12 deg broad snow plateau; the residual lethality is walking off the edge' },
    /* SOURCED QUALITATIVELY: "the fixed line is the only thing between a slip
     * and the SE face"; Dren Mandic unclipped and fell over 100 m; Jehan Baig
     * "loses footing and does not self-arrest". */
    bottleneck: { arrest: 0.05, lethal: 0.95, runout: '100 m down the couloir then the SE face', why: 'ROPE-DEPENDENT: 50-60 deg live ice, crampons skate, the fixed line is the only protection' },
    /* SOURCED QUALITATIVELY: "A fall here is unarrestable." */
    traverse: { arrest: 0.00, lethal: 1.00, runout: 'the SE face', why: 'UNARRESTABLE: hard ice on a ten-inch ledge, the fall line runs straight over the SE face' },
    summit_fields: { arrest: 0.70, lethal: 0.50, runout: 'the summit snowfields and their cornices', why: '20 deg deep snow but unprotected trail-breaking above 8400 m' }
  };

  function fallProfile(segment) {
    var s = resolveSegment(segment);
    if (!s) return { arrest: 0.5, lethal: 0.5, runout: 'unknown', why: 'unknown segment' };
    var row = FALL_TABLE[s.id];
    if (row) return row;
    /* Unknown segment id: derive from the sourced slope only, and say so. */
    var slope = clamp(num(s.slope_deg, 35), 0, 90);
    return {
      arrest: clamp(1 - slope / 60, 0, 0.9),
      lethal: clamp(slope / 70, 0.05, 0.95),
      runout: 'derived from slope only',
      why: 'ASSUMPTION: no table row; derived from the sourced slope of ' + slope + ' deg'
    };
  }

  var FALLMULT = {
    /* ASSUMPTION (A10): all of these. Mechanisms sourced, magnitudes not. */
    unclipped: 6.0,        // Dren Mandic unclipped to pass another climber and fell
    darkness: 3.0,         // 2008: forced to free-solo down in the dark
    twilight: 1.5,
    queuePerClimber: 0.25, // passing on a fixed line requires unclipping
    queueCap: 2.0,
    ropeCatch: 0.95        // p(an intact fixed line catches a slip when clipped)
  };
  /* ASSUMPTION (A11): lead-fall base rate for ground the fixing team has not
   * reached. Anchored on the SOURCED Bottleneck fall rate of 0.012/h on 55 deg
   * fixed ice, scaled linearly by slope, times 4 for leading unprotected.
   * The scaling and the factor 4 are not sourced. */
  var LEAD_FALL_ANCHOR_PER_H = 0.012;
  var LEAD_FALL_ANCHOR_SLOPE = 55;
  var LEAD_FALL_MULT = 4.0;

  function fallDetail(segment, ctx) {
    var s = resolveSegment(segment);
    var clk = ctxClock(ctx);
    var obs = dig(ctx, 'obs', null);
    var alt = segMidAltM(s);
    var rope = ropeState(s, ctx);
    var dl = daylight(clk, alt);
    var base = baseP(s, 'fall');               // SOURCED where route.json gives one
    var kind = 'fall';
    if (rope.leading) {
      /* leading unfixed ground: ASSUMPTION A11 */
      var lead = LEAD_FALL_ANCHOR_PER_H * (num(s.slope_deg, 35) / LEAD_FALL_ANCHOR_SLOPE) * LEAD_FALL_MULT;
      base = Math.max(base, lead);
      kind = 'lead_fall';
    }
    if (!(base > 0)) {
      return { pPerHour: 0, kind: kind, mult: 0, rope: rope, isDark: dl.isDark, base: 0 };
    }
    var mult = 1;
    /* The unclipped multiplier applies only where a fixed line EXISTS by design
     * and the climber is off it (Dren Mandic). On ground route.json marks
     * fixed_rope:false - the Shoulder, the Summit Snowfields, the glacier - the
     * published base rate already describes unroped travel, so multiplying
     * again would double-count it. */
    if (rope.routeIsFixed && !rope.clipped) mult *= FALLMULT.unclipped;
    if (dl.isDark) mult *= FALLMULT.darkness;
    else if (dl.civilTwilight) mult *= FALLMULT.twilight;
    var nAhead = climbersAhead(s, ctx);
    if (nAhead > 0 && rope.present) {
      mult *= 1 + Math.min(FALLMULT.queueCap, FALLMULT.queuePerClimber * nAhead);
    }
    var cog = cognition(ctx);
    mult *= 1 + 2 * (1 - cog);                 // ASSUMPTION A10
    return {
      pPerHour: clamp(base * mult, 0, P_PER_HOUR_CAP),
      kind: kind,
      base: base,
      mult: mult,
      rope: rope,
      cognition: cog,
      isDark: dl.isDark,
      climbersAhead: nAhead,
      profile: fallProfile(s)
    };
  }

  /* ---------------------------------------------------------------------- *
   * 10. segmentHazards / rollExposure
   * ---------------------------------------------------------------------- */

  var KINDS = ['serac', 'avalanche', 'rockfall', 'fall', 'lead_fall', 'crevasse',
    'cornice', 'navigation', 'gear_failure'];

  function segmentHazards(segment, ctx) {
    var s = resolveSegment(segment);
    if (!s) return [];
    ctx = ctx || {};
    var clk = ctxClock(ctx);
    var obs = dig(ctx, 'obs', null);
    var gen = dig(ctx, 'gen', null);
    var alt = segMidAltM(s);
    var out = [];
    var dl = daylight(clk, alt);

    /* --- serac: memoryless, no obs, no clock, no state --------------------- */
    var lam = seracLambdaPerHour(s);
    if (lam > 0) {
      out.push({
        kind: 'serac',
        pPerHour: lambdaToP(lam, 1),
        lambdaPerHour: lam,
        note: 'memoryless: ' + (100 * lambdaToP(lam, 1)).toFixed(1) +
          ' %/h under the serac, no weather or time-of-day cue exists. ' +
          'Exposure time is the only lever (serac_exposure ' + s.serac_exposure + ')'
      });
    }

    /* --- avalanche -------------------------------------------------------- */
    var avBase = baseP(s, 'avalanche');
    if (avBase > 0) {
      var av = avalancheDetail(gen, clk, obs, alt);
      out.push({
        kind: 'avalanche',
        pPerHour: clamp(avBase * av.factor, 0, P_PER_HOUR_CAP),
        note: 'x' + av.factor.toFixed(2) + ' (' +
          (av.hoursSinceStormCleared === null
            ? (av.inStorm ? 'storm running' : 'no recent storm')
            : av.hoursSinceStormCleared.toFixed(0) + ' h since the storm cleared') +
          ', load ' + av.freshSnowCm.toFixed(0) + ' cm, solar gate ' +
          av.solarGate.toFixed(2) + ')' + (av.inPeakWindow ? ' -- IN THE 12-36 H PEAK WINDOW' : ''),
        detail: av
      });
    }

    /* --- rockfall --------------------------------------------------------- */
    var rfBase = baseP(s, 'rockfall');
    if (rfBase > 0) {
      var rf = rockfallDetail(clk, obs, { altM: alt, climbersAhead: climbersAhead(s, ctx) });
      out.push({
        kind: 'rockfall',
        pPerHour: clamp(rfBase * rf.factor, 0, P_PER_HOUR_CAP),
        note: 'x' + rf.factor.toFixed(2) + ' (' + (dl.sunUp ? 'sun up' : 'dark') +
          ', diurnal ' + rf.diurnal.toFixed(2) + ', dryness ' + rf.dryness.toFixed(2) +
          ', traffic ' + rf.traffic.toFixed(2) + ')',
        detail: rf
      });
    }

    /* --- fall (and lead fall on unfixed ground) --------------------------- */
    var fd = fallDetail(s, ctx);
    if (fd.pPerHour > 0) {
      out.push({
        kind: fd.kind,
        pPerHour: fd.pPerHour,
        note: (fd.rope.clipped ? 'clipped to fixed rope' :
          (fd.rope.cut ? 'FIXED ROPE DESTROYED' :
            (fd.rope.leading ? 'leading ground the fixing team has not reached' : 'unroped'))) +
          (fd.isDark ? ', in the dark' : '') +
          (fd.climbersAhead ? ', ' + fd.climbersAhead + ' ahead in the queue' : '') +
          ' -- ' + fd.profile.why,
        detail: fd
      });
    }

    /* --- crevasse --------------------------------------------------------- */
    var cvBase = baseP(s, 'crevasse');
    if (cvBase > 0) {
      /* ASSUMPTION (A13 curve): poor visibility and darkness make an unseen
       * crevasse likelier; the dossier gives no dimensions or map, so nothing
       * more mechanical than that is modelled. */
      var vd = visibilityDetail(obs, s, clk);
      var cvMult = 1 + BAND.visibilityMultCoef * vd.visFactor;   /* ASSUMPTION A22 */
      out.push({
        kind: 'crevasse',
        pPerHour: clamp(cvBase * cvMult, 0, P_PER_HOUR_CAP),
        note: 'x' + cvMult.toFixed(2) + ' on visibility; roped travel is the protection here, ' +
          'not a fixed line (Casarotto died in a crevasse fall, 1986)'
      });
    }

    /* --- cornice ---------------------------------------------------------- */
    var coBase = baseP(s, 'cornice');
    if (coBase > 0) {
      /* Qualitative only: route.json hazard_documentation.cornice says
       * "Qualitative only - no sourced dimensions exist." Only visibility is
       * modelled (you cannot see the edge), nothing dimensional. */
      var vd2 = visibilityDetail(obs, s, clk);
      var coMult = 1 + BAND.visibilityMultCoef * vd2.visFactor;  /* ASSUMPTION A22 */
      out.push({
        kind: 'cornice',
        pPerHour: clamp(coBase * coMult, 0, P_PER_HOUR_CAP),
        note: 'x' + coMult.toFixed(2) + ' on visibility only; no sourced cornice dimensions exist'
      });
    }

    /* --- navigation ------------------------------------------------------- */
    var nav = visibilityDetail(obs, s, clk);
    if (nav.pPerHour > 0) {
      out.push({
        kind: 'navigation',
        pPerHour: nav.pPerHour,
        note: 'worst mode: ' + nav.dominantMode + ', effective visibility ' +
          Math.round(nav.effectiveVisibilityM) + ' m' +
          (nav.immobilising ? ' -- IMMOBILISING (1986 Camp IV conditions)' : ''),
        detail: nav
      });
    }

    /* --- gear failure ----------------------------------------------------- */
    var gfBase = baseP(s, 'gear_failure');
    if (gfBase > 0) {
      /* Kept as route.json's opaque rate. Rope diameter and strength are
       * recorded as unpublished, so no mechanical model is attempted.
       * Only load is modulated: more time hanging on old rope, more chances. */
      out.push({
        kind: 'gear_failure',
        pPerHour: gfBase,
        note: 'old fixed rope, anchor pull, ladder failure; rope diameter and ' +
          'strength are unpublished so no mechanical model is attempted'
      });
    }

    return out;
  }

  /* rollExposure(rng, hazards, dtH). Uses 1 - exp(-lambda*dt) per hazard so
   * that the total risk over a period is independent of how the engine chops
   * the period into ticks. This is what makes "dawdling in the Bottleneck"
   * lethal by pure time integration. */
  function rollExposure(rng, hazards, dtH) {
    var fired = [], i, h, lam, p;
    if (!hazards || !hazards.length || !(dtH > 0)) return fired;
    for (i = 0; i < hazards.length; i++) {
      h = hazards[i];
      if (!h) continue;
      lam = (typeof h.lambdaPerHour === 'number') ? h.lambdaPerHour : pToLambda(num(h.pPerHour, 0));
      if (!(lam > 0)) continue;
      p = lambdaToP(lam, dtH);
      if (unit(rng) < p) {
        fired.push({
          kind: h.kind,
          note: h.note,
          pPerHour: num(h.pPerHour, lambdaToP(lam, 1)),
          p: p,
          dtH: dtH,
          detail: h.detail || null
        });
      }
    }
    return fired;
  }

  /* ---------------------------------------------------------------------- *
   * 11. consequence
   * ---------------------------------------------------------------------- */

  /* ASSUMPTION (A21): the severity SCALE itself. These are ordinal markers on a
   * 0..1 axis for the engine and the UI to rank outcomes by, not measured
   * quantities, and no source grades K2 accidents on any scale. They were
   * unlabelled bare literals in an earlier revision. */
  var SEVERITY = { none: 0, minor: 0.15, serious: 0.6, critical: 0.85, fatal: 1.0 };

  /* ASSUMPTION (A22): the OUTCOME BANDS inside consequence() - i.e. given that
   * an event fired and did not kill you, how bad it was, and how many hours it
   * cost. Every one of these was a bare unlabelled literal in an earlier
   * revision of this file. No source quantifies any of them; they are hoisted
   * here so that they are auditable and so that no number in this module is
   * presented without provenance.
   *   avalancheSeriousBand - p(caught, survived, but injured and part-buried)
   *   avalancheCutsRopeP   - the 18 July 2025 slide DID cut the fixed rope, but
   *                          that is one case, so it is a coin flip here
   *   avalancheAtCampFactor- being inside a tent at a camp when the slope goes
   *                          is better than being caught in the open
   *   avalancheLethalFloor/Cap - bounds on the runout-modulated lethality,
   *                          around the SOURCED one-in-four anchor
   *   fallCriticalBand     - share of surviving falls that are crippling rather
   *                          than merely battering
   *   crevasseUnropedLethal- A17; Casarotto (16 July 1986) was solo
   *   crevasseExtractionH  - hours to self-extract from a crevasse, wedged
   *   routeLossH           - hours lost wandering after losing the route
   *   visibilityMultCoef   - crevasse and cornice per-hour rates rise by up to
   *                          this factor as visibility collapses (you cannot
   *                          see a snow bridge or a corniced edge) */
  var BAND = {
    avalancheSeriousBand: 0.25,
    avalancheCutsRopeP: 0.5,
    avalancheAtCampFactor: 0.6,
    avalancheLethalFloor: 0.05,
    avalancheLethalCap: 0.6,
    fallCriticalBand: 0.35,
    crevasseUnropedLethal: 0.55,
    crevasseExtractionH: [2, 6],
    routeLossH: [1, 6],
    visibilityMultCoef: 2
  };

  /* ASSUMPTION (A8): rockfall outcome shares given a strike. No source gives a
   * quantified distribution. Anchored loosely on the four documented 2021-2025
   * outcomes (one instant death, one serious helicopter evacuation, two minor
   * strikes) with the near-miss share added because the reported cases are
   * selected for severity. Helmet reduction: helmets on the route are CE EN
   * 12492 / UIAA certified, but no field-effectiveness statistic for
   * high-altitude rockfall exists, so the 35 % reduction is mine. */
  var ROCKFALL_OUTCOME = { none: 0.60, minor: 0.26, serious: 0.10, fatal: 0.04 };
  var HELMET_REDUCTION = 0.35;

  /* ASSUMPTION (A18): given a serac/icefall event while under it, p(it hits you)
   * and p(it severs every fixed line in the couloir). Both are deliberately
   * LOW, for a sourced reason: route.json's 0.055-0.075 per hour is best read as
   * the rate of an icefall event in the couloir, not the rate of a full serac
   * collapse. On the morning of 1 August 2008 four climbers - Meyer, Strang,
   * Klinke and Staleman - turned round "over timing and icefall exposure",
   * i.e. icefall in the Bottleneck was being actively observed that day, which
   * only makes sense if events at this rate are common and fatalities are not.
   * The historically correct shape is therefore a frequent event with a low
   * direct-hit share: in 2008 the collapse itself killed one man (Rolf Bae) and
   * the other ten died from what it left behind - no ropes, in the dark, above
   * 8200 m. The dossier states outright that a defensible base rate cannot be
   * fitted from two confirmed events across roughly 800-960 summits, so these
   * two numbers are mine. */
  var SERAC_DIRECT_HIT = 0.18;
  var SERAC_CUTS_ROPES = 0.25;

  /* ASSUMPTION (A17): roped-team crevasse catch probability. Set high because
   * the only documented crevasse fatality in the K2 record is Renato Casarotto,
   * 16 July 1986, who was climbing the Southwest Pillar approach SOLO. Roped
   * glacier travel across the Godwin-Austen is routine; the danger is crossing
   * it unroped. The number itself is not sourced. */
  var CREVASSE_ROPED_CATCH = 0.97;

  /* SOURCED lethality anchor for being caught in a slide on this route: the
   * 18 July 2025 avalanche on the ABC-C1 section "killed HAP Iftikhar Hussain
   * and caught four climbers" - one death in four caught.
   * https://www.alanarnette.com/blog/2025/07/18/k2-2025-coverage-death-reported-on-k2/
   * Corroborated in the same weather by Waldemar Kowalewski, caught at ~6600 m
   * on Broad Peak after heavy snowfall and surviving with a broken leg. The
   * 2016 Camp 3 slide destroyed the camp and killed nobody, only because the
   * camp was empty. So the honest reading is that a slide on the Abruzzi kills
   * roughly one in four of the people it catches - NOT the fall lethality of
   * the slope, which is what an earlier version of this file wrongly reused. */
  var AVALANCHE_CAUGHT_LETHAL = 0.25;
  /* ASSUMPTION (A20): the segment fall-lethality value about which the runout
   * modulation pivots, so that a segment of average runout reproduces the
   * SOURCED 0.25 exactly and only steeper or gentler ground moves off it. */
  var AVALANCHE_RUNOUT_PIVOT = 0.6;

  /* ASSUMPTION: probability that a cornice failure takes the climber with it
   * rather than dropping away beside them. route.json hazard_documentation says
   * cornices are "Qualitative only - no sourced dimensions exist", and
   * route_research says "NO source found gives cornice locations with altitudes
   * or dimensions on the Abruzzi. Unknown. Do not fabricate." This number is
   * therefore pure judgement and is deliberately kept small so that a hazard
   * with no sourced physics cannot dominate the death toll. */
  var CORNICE_TAKES_YOU = 0.25;

  function outcome(sev, injury, dead, description, extra) {
    var o = {
      severity: sev, injury: injury, dead: !!dead, description: description
    };
    if (extra) { for (var k in extra) if (extra.hasOwnProperty(k)) o[k] = extra[k]; }
    return o;
  }

  function consequence(rng, event, ctx) {
    ctx = ctx || {};
    var s = resolveSegment(ctx.segment);
    var st = ctx.state || null;
    var obs = ctx.obs || null;
    var clk = ctxClock({ obs: obs, state: st, clock: ctx.clock });
    var alt = s ? segMidAltM(s) : num(dig(st, 'pos.altM', null), 7000);
    var prof = fallProfile(s);
    var rope = ropeState(s, { state: st });
    var dl = daylight(clk, alt);
    var kind = event && event.kind;
    var r;

    /* Whether help could come at all. This is the hard 6300 m rule. */
    var resc = rescueDetail(alt, obs);

    function withRescue(o) {
      o.rescuePossible = resc.available;
      o.rescueNote = resc.reason;
      return o;
    }

    switch (kind) {

      /* ---- serac ---------------------------------------------------------- */
      case 'serac': {
        var hit = unit(rng) < SERAC_DIRECT_HIT;
        var cut = unit(rng) < SERAC_CUTS_ROPES;
        if (hit) {
          return withRescue(outcome(SEVERITY.fatal, 'severe_trauma', true,
            'The serac released above the Bottleneck and took you with it. There was no ' +
            'warning and there never is: no temperature or time-of-day correlation has ever ' +
            'been documented. The only thing that would have helped was less time underneath it.',
            { ropesCut: cut, kind: 'serac' }));
        }
        if (cut) {
          return withRescue(outcome(SEVERITY.serious, 'none', false,
            'Ice came down the couloir and cut every fixed line below you. You are above ' +
            '8200 m with no rope on the Traverse and the Bottleneck. This is exactly what ' +
            'happened at about 20:30 on 1 August 2008.',
            { ropesCut: true, kind: 'serac', strandedAboveM: 8200 }));
        }
        return withRescue(outcome(SEVERITY.minor, 'none', false,
          'Ice roared down the couloir a rope-length away. Nothing hit you and nothing was cut. ' +
          'The next hour under the serac carries exactly the same risk as this one did.',
          { ropesCut: false, kind: 'serac' }));
      }

      /* ---- avalanche ------------------------------------------------------ */
      case 'avalanche': {
        /* SOURCED base lethality: one death in four caught, 18 July 2025. The
         * segment's runout only modulates it - a slide on the 50 deg C3-C4 ice
         * is worse than one on the 34 deg scree of the spur base - and being
         * inside a tent at a camp is better than being caught in the open. The
         * rope is NOT protection against a slide: the 2025 victim was clipped
         * to the fixed rope and the slide cut it. */
        var atCamp = !!(s && s.camp && dig(st, 'shelter.kind', 'none') !== 'none');
        var runoutMod = 1 + (prof.lethal - AVALANCHE_RUNOUT_PIVOT);   /* ASSUMPTION A20 */
        var lethal = clamp(AVALANCHE_CAUGHT_LETHAL * runoutMod *
          (atCamp ? BAND.avalancheAtCampFactor : 1.0),
          BAND.avalancheLethalFloor, BAND.avalancheLethalCap);   /* ASSUMPTION A22 */
        r = unit(rng);
        var cutsRope = unit(rng) < BAND.avalancheCutsRopeP;   /* ASSUMPTION A22 */
        if (r < lethal) {
          return withRescue(outcome(SEVERITY.fatal, 'burial', true,
            'The slope released above you and you went with it' + (cutsRope
              ? '. The fixed rope you were clipped to was cut by the slide, exactly as it was ' +
                'for Iftikhar Hussain Sadpara on 18 July 2025.' : '.'),
            { buried: true, ropesCut: cutsRope, kind: 'avalanche' }));
        }
        if (r < lethal + BAND.avalancheSeriousBand) {          /* ASSUMPTION A22 */
          return withRescue(outcome(SEVERITY.serious, 'fracture', false,
            'Caught and carried, then stopped part-buried. You dug out, but something is broken ' +
            'and you are ' + Math.round(alt) + ' m up.',
            { buried: true, ropesCut: cutsRope, kind: 'avalanche' }));
        }
        return withRescue(outcome(atCamp ? SEVERITY.serious : SEVERITY.minor,
          'none', false,
          atCamp
            ? 'The slide missed you but flattened the camp. In 2016 about 2 m of load came off ' +
              'this slope on the first sunny morning after the storm and destroyed Camp 3 outright.'
            : 'A slab broke above and ran past you. Snow to the waist and nothing worse.',
          { buried: false, campDestroyed: atCamp, ropesCut: cutsRope, kind: 'avalanche' }));
      }

      /* ---- rockfall ------------------------------------------------------- */
      case 'rockfall': {
        var helmet = hasHelmet(st);
        var pFatal = ROCKFALL_OUTCOME.fatal * (helmet ? (1 - HELMET_REDUCTION) : 1);
        var pSerious = ROCKFALL_OUTCOME.serious * (helmet ? (1 - HELMET_REDUCTION) : 1);
        r = unit(rng);
        if (r < pFatal) {
          return withRescue(outcome(SEVERITY.fatal, 'head_injury', true,
            'A rock came out of the face above and killed you instantly, as one killed Guan Jing ' +
            'below Camp 1 on 12 August 2025. It was ' +
            (dl.sunUp ? 'daylight, when this face is loose.' : 'dark, which is normally the safe hour.'),
            { kind: 'rockfall', helmet: helmet }));
        }
        if (r < pFatal + pSerious) {
          return withRescue(outcome(SEVERITY.serious, 'fracture', false,
            'A rock hit you hard. Something is broken and you cannot carry properly.' +
            (helmet ? ' The helmet took part of it.' : ' You are not wearing a helmet.'),
            { kind: 'rockfall', helmet: helmet }));
        }
        if (r < pFatal + pSerious + ROCKFALL_OUTCOME.minor) {
          return withRescue(outcome(SEVERITY.minor, 'contusion', false,
            'Struck on the leg by a grapefruit-sized rock. Bruised, moving, shaken.',
            { kind: 'rockfall', helmet: helmet }));
        }
        return withRescue(outcome(SEVERITY.none, 'none', false,
          'Something came down the face and went past close enough to hear it. Nothing hit you.',
          { kind: 'rockfall', helmet: helmet }));
      }

      /* ---- fall / lead fall / gear failure -------------------------------- */
      case 'gear_failure':
      case 'lead_fall':
      case 'fall': {
        var caught = false;
        if (kind === 'gear_failure') {
          /* ASSUMPTION (A10): a failing anchor, frayed line or ladder rung is
           * caught by a backup point half the time. Mechanism is real - the
           * chimney carries both old rope and a cable ladder per route.json -
           * but the 0.5 is not sourced. Wojciech Wroz was not caught: he
           * rappelled off the end of a fixed rope in 1986. */
          caught = rope.present && unit(rng) < 0.5;
        } else if (rope.clipped) {
          caught = unit(rng) < FALLMULT.ropeCatch;    // ASSUMPTION A10
        }
        if (caught) {
          return withRescue(outcome(SEVERITY.minor, 'none', false,
            'You slipped and the fixed line held you. On ' + (s ? s.name : 'this ground') +
            ' that line is the difference between a scare and the SE face.',
            { kind: kind, arrested: true, byRope: true }));
        }
        var arrested = (prof.arrest > 0) && (unit(rng) < prof.arrest);
        if (arrested) {
          return withRescue(outcome(SEVERITY.minor, 'none', false,
            'You went down and got the axe in. Self-arrest worked: ' + prof.why,
            { kind: kind, arrested: true, byRope: false }));
        }
        r = unit(rng);
        if (r < prof.lethal) {
          return withRescue(outcome(SEVERITY.fatal, 'severe_trauma', true,
            'You fell on ' + (s ? s.name : 'the route') + ' and did not stop. Runout: ' +
            prof.runout + '. ' + prof.why +
            (kind === 'gear_failure' ? ' The anchor or the old rope failed.' : '') +
            (rope.cut ? ' There was no rope left to hold you.' : '') +
            (dl.isDark ? ' It was dark.' : ''),
            { kind: kind, arrested: false }));
        }
        if (r < prof.lethal + BAND.fallCriticalBand * (1 - prof.lethal)) {   /* ASSUMPTION A22 */
          return withRescue(outcome(SEVERITY.critical, 'fracture', false,
            'You fell and stopped badly injured on ' + (s ? s.name : 'the route') + '.',
            { kind: kind, arrested: false }));
        }
        return withRescue(outcome(SEVERITY.serious, 'sprain', false,
          'You fell, tumbled, and stopped. Battered but able to move slowly.',
          { kind: kind, arrested: false }));
      }

      /* ---- crevasse ------------------------------------------------------- */
      case 'crevasse': {
        var roped = dig(st, 'ropeTeam', null);
        if (roped === null) roped = (s && s.protection === 'rope team');
        if (roped && unit(rng) < CREVASSE_ROPED_CATCH) {
          return withRescue(outcome(SEVERITY.minor, 'none', false,
            'A lid went and you dropped in to the chest. The rope team held you and hauled you out. ' +
            'This is the only ground on the route where a rope team, not a fixed line, is the protection.',
            { kind: 'crevasse', arrested: true }));
        }
        r = unit(rng);
        /* ASSUMPTION: unroped crevasse fall lethality. No sourced crevasse
         * dimensions exist for the Godwin-Austen field; Renato Casarotto died
         * in one on 16 July 1986. */
        if (r < BAND.crevasseUnropedLethal) {            /* ASSUMPTION A17/A22 */
          return withRescue(outcome(SEVERITY.fatal, 'severe_trauma', true,
            'You went through a snow bridge unroped and did not stop. Renato Casarotto died this ' +
            'way on 16 July 1986.', { kind: 'crevasse' }));
        }
        return withRescue(outcome(SEVERITY.critical, 'fracture', false,
          'You went into a crevasse and wedged. You are alive, injured, and getting out will cost hours.',
          { kind: 'crevasse', extraHoursLost: lerp(BAND.crevasseExtractionH[0],
            BAND.crevasseExtractionH[1], unit(rng)) }));   /* ASSUMPTION A22 */
      }

      /* ---- cornice -------------------------------------------------------- */
      case 'cornice': {
        r = unit(rng);
        if (r < CORNICE_TAKES_YOU * prof.lethal) {
          return withRescue(outcome(SEVERITY.fatal, 'severe_trauma', true,
            'The edge you were walking on was not ground. It broke away under you.',
            { kind: 'cornice' }));
        }
        return withRescue(outcome(SEVERITY.serious, 'sprain', false,
          'A block of the ridge edge dropped away a step from your boot. You are still here.',
          { kind: 'cornice' }));
      }

      /* ---- navigation ----------------------------------------------------- */
      case 'navigation': {
        var nav = visibilityDetail(obs, s, clk);
        /* Losing the route does not kill directly. It costs hours, and the
         * hours kill through the heat balance and the clock - which K2.Atmos
         * and the engine own, not this module. That is exactly how the 1986
         * Camp IV deaths happened: five days pinned, then five dead. */
        var lostH = lerp(BAND.routeLossH[0], BAND.routeLossH[1], unit(rng));  /* ASSUMPTION A22 */
        if (nav.immobilising) {
          return withRescue(outcome(SEVERITY.serious, 'none', false,
            'Zero visibility and ' + Math.round(num(dig(obs, 'windMs', null), 0)) +
            ' m/s on the Shoulder. You cannot see your own tracks and there is nothing to clip ' +
            'to. Moving is worse than not moving. In August 1986 seven people were pinned here ' +
            'for five days in these conditions and five of them died.',
            { kind: 'navigation', lost: true, immobilised: true, extraHoursLost: lostH }));
        }
        /* Small chance the route loss walks you off the edge of the Shoulder. */
        if (unit(rng) < (1 - prof.arrest) * nav.visFactor) {
          return withRescue(outcome(SEVERITY.fatal, 'severe_trauma', true,
            'You lost the line in the whiteout on ground with no handrail and walked off ' +
            prof.runout + '.', { kind: 'navigation', lost: true }));
        }
        return withRescue(outcome(SEVERITY.minor, 'none', false,
          'You lost the route. ' + lostH.toFixed(1) + ' h wandering on ' +
          (s ? s.name : 'the route') + ' before you found a track again. Worst visibility mode: ' +
          nav.dominantMode + '.',
          { kind: 'navigation', lost: true, extraHoursLost: lostH }));
      }

      default:
        return withRescue(outcome(SEVERITY.none, 'none', false,
          'Nothing came of it.', { kind: kind || 'unknown' }));
    }
  }

  /* ---------------------------------------------------------------------- *
   * 12. tentSurvival
   *
   * ############# THIS ENTIRE FUNCTION IS AN ASSUMPTION (A14) #############
   *
   * NO manufacturer publishes a numeric wind rating for any expedition tent.
   * gear_research.shelter records wind_rating_published: null for all ten tents
   * in the catalogue, and route_research says explicitly: "NO manufacturer
   * publishes a wind rating in km/h for expedition tents ... Do not fabricate
   * wind ratings."
   *
   * The only SOURCED strength number available is Hilleberg's label system:
   * Kerlon 1800 = 18 kg tear strength (Black Label), Kerlon 1200 = 12 kg,
   * Kerlon 1000 = 8 kg. That is a fabric tear force, not a wind rating, and
   * converting one to the other is an invention. It is done here anyway,
   * because the player has to be able to lose a tent, and it is labelled as an
   * invention wherever it appears.
   *
   * The construction:
   *   - Wind loading is taken as dynamic pressure q = 0.5 * rho * V^2, with rho
   *     from the ideal gas law using West (1996) pressure via K2.Atmos. This
   *     part is real physics and it matters: at 8000 m the air is about 40 % as
   *     dense as at sea level, so the same wind speed loads the fabric far
   *     less. That is why Camp 4 tents survive speeds that would shred them at
   *     Base Camp.
   *   - Failure is a Poisson process with rate lambda = ln(2)/tHalf * (q/qRef)^n.
   *   - qRef is set proportional to tear strength, and the constant is
   *     CALIBRATED so that a Black-Label-class tent (18 kg) at the 1986 Camp IV
   *     altitude in the SOURCED 1986 storm (over 160 km/h = 44.4 m/s) is about
   *     90 % destroyed over the SOURCED 5-day duration of that storm. That is
   *     the one real event available to calibrate against.
   *   - n = 3 and the pitch-quality lever are inventions.
   * ######################################################################## */

  var TENT = {
    n: 3.0,                        // ASSUMPTION: superlinear load exponent - not sourced
    calAltM: CAL.y1986.campIvAltM, // SOURCED: 1986 Camp IV ~8000 m
    calTempC: -20,                 // ASSUMPTION: air temperature for the density calc at C4 - not sourced
    calWindMs: CAL.y1986.stormWindMs,      // SOURCED: over 160 km/h
    calHours: CAL.y1986.whiteoutDurationDays * 24,  // SOURCED: 5 days
    calPDestroy: 0.90,             // ASSUMPTION: "the camp was destroyed" read as 90 % - not sourced
    calTearKg: KERLON_TEAR_KG.black,       // SOURCED: Kerlon 1800 = 18 kg
    defaultTearKg: KERLON_TEAR_KG.red,     // ASSUMPTION: an unlabelled expedition tent is treated as Kerlon-1200 class
    /* ASSUMPTION: a single-wall assault tent has less sail area but no fly to
     * lose; a double-wall tunnel is stronger pitched end-on but is not
     * freestanding. Net effect taken as neutral, with a small penalty for a
     * separate fly that can be torn off. Not sourced. */
    doubleWallPenalty: 1.10,
    /* ASSUMPTION: snow walls and full guying double the effective strength;
     * a tent thrown up on a platform with no walls has half. Not sourced. */
    pitchRange: [0.5, 2.0],
    /* ASSUMPTION: burial. 1986 "tents buried under heavy snowfall". Rate scales
     * with snowfall; burial is damage requiring digging out, not destruction.
     * Not sourced. */
    burialPerCmH: 0.004
  };

  /* West (1996), the published equation, so that no code path in this file ever
   * uses a non-published atmosphere. h in km, result mmHg:
   *   PB = exp(6.63268 - 0.1112*h - 0.00149*h*h)
   * Checks: 5150 m -> 411.8 mmHg (549.0 hPa); 8611 m -> 261.0 mmHg (348 hPa).
   * An earlier revision fell back to 1013.25*exp(-alt/8400) when K2.Atmos was
   * absent - a scale-height approximation that is 3.4 % high at 8000 m, which
   * with the cubic load exponent below is a 10 % error in the tent failure
   * rate. SPEC forbids substituting an approximation for a published formula,
   * so the fallback is now West itself. */
  var MMHG_PER_HPA = 1013.25 / 760;            // exact unit conversion
  function westPbHpa(altM) {
    var h = num(altM, 0) / 1000;
    return Math.exp(6.63268 - 0.1112 * h - 0.00149 * h * h) * MMHG_PER_HPA;
  }
  /* Dry-air specific gas constant, 287.05 J/kg/K (standard). */
  var R_DRY_AIR = 287.05;
  function airDensityKgM3(altM, tempC) {
    var hpa;
    if (K2.Atmos && typeof K2.Atmos.pbHpa === 'function') hpa = K2.Atmos.pbHpa(altM);
    else hpa = westPbHpa(altM);
    if (!(hpa > 0)) hpa = westPbHpa(altM);
    var tK = num(tempC, -20) + 273.15;
    if (!(tK > 0)) tK = TENT.calTempC + 273.15;
    return (hpa * 100) / (R_DRY_AIR * tK);
  }

  /* ASSUMPTION: floor on tear strength. A spec that arrives with tear strength
   * 0 or negative used to drive qRef to 0 or below, which the qRef > 0 guard
   * then turned into lambda = 0 - i.e. a tent of zero fabric strength became
   * INDESTRUCTIBLE, the exact opposite of the physics. Anything at or below
   * this floor is treated as the weakest sourced Hilleberg fabric
   * (Kerlon 1000 = 8 kg) divided by 8, i.e. 1 kg: not sourced, but it fails in
   * the safe direction. */
  var MIN_TEAR_KG = 1;

  function tentTearKg(tentSpec) {
    var t = tentSpec || {};
    var v = num(dig(t, 'spec.tear_strength_kg', null),
      num(dig(t, 'tearKg', null),
        num(dig(t, 'spec.tearKg', null), null)));
    if (v !== null) return Math.max(MIN_TEAR_KG, v);
    var label = String(dig(t, 'label', dig(t, 'spec.label', '')) || '').toLowerCase();
    if (label.indexOf('black') >= 0) return KERLON_TEAR_KG.black;
    if (label.indexOf('red') >= 0) return KERLON_TEAR_KG.red;
    if (label.indexOf('yellow') >= 0) return KERLON_TEAR_KG.yellow;
    var fabric = String(dig(t, 'spec.outer_fabric', '') || dig(t, 'fabric', '') || '').toLowerCase();
    if (fabric.indexOf('1800') >= 0) return KERLON_TEAR_KG.black;
    if (fabric.indexOf('1200') >= 0) return KERLON_TEAR_KG.red;
    if (fabric.indexOf('1000') >= 0) return KERLON_TEAR_KG.yellow;
    return TENT.defaultTearKg;    // ASSUMPTION
  }

  /* qRef for the calibration tent, computed once from the sourced 1986 event. */
  var TENT_Q_REF_18KG = (function () {
    var rho = airDensityKgM3(TENT.calAltM, TENT.calTempC);
    return 0.5 * rho * TENT.calWindMs * TENT.calWindMs;
  })();
  /* lambda at exactly the calibration point, from the calibration target. */
  var TENT_LAMBDA_CAL = -Math.log(1 - TENT.calPDestroy) / TENT.calHours;

  function tentSurvival(rng, tentSpec, gustMs, dtH, opts) {
    opts = opts || {};
    /* INTERFACE-OBJECTION: the frozen signature in INTERFACES.md is
     * tentSurvival(rng, tentSpec, gustMs, dtH) with no altitude, but the load on
     * the fabric is 0.5*rho*V^2 and rho at Camp 4 is ~38 % of sea level, so the
     * same gust is ~2.7x the load at Base Camp and, with the cubic exponent,
     * ~19x the failure rate. Implemented as specified, with `opts` optional and
     * additive. An earlier revision defaulted the missing altitude to 0 m -
     * sea level - which made a conforming 4-argument caller destroy Camp 4
     * tents about nineteen times too often. There is no correct default, so the
     * fallback is now the altitude this model was CALIBRATED at (1986 Camp IV,
     * ~8000 m), and the return value carries altitudeAssumed:true to say so
     * out loud. The engine does pass altM; this only protects other callers. */
    var altKnown = (num(opts.altM, null) !== null) ||
      (num(dig(opts, 'obs.altM', null), null) !== null) ||
      (num(dig(tentSpec, 'altM', null), null) !== null);
    var altM = num(opts.altM,
      num(dig(opts, 'obs.altM', null),
        num(dig(tentSpec, 'altM', null), TENT.calAltM)));
    var tempC = num(opts.tempC, num(dig(opts, 'obs.tempC', null), TENT.calTempC));
    var snowfallCmH = Math.max(0, num(opts.snowfallCmH, num(dig(opts, 'obs.snowfallCmH', null), 0)));
    /* ASSUMPTION: pitch quality 0..1, default 0.5 = pitched, guyed, no snow walls. */
    var pitch = clamp(num(opts.pitchQuality, 0.5), 0, 1);
    var tearKg = tentTearKg(tentSpec);
    var isDouble = /double/i.test(String(dig(tentSpec, 'spec.wall_construction',
      dig(tentSpec, 'wall', '')) || ''));

    var rho = airDensityKgM3(altM, tempC);
    var q = 0.5 * rho * Math.max(0, num(gustMs, 0)) * Math.max(0, num(gustMs, 0));
    var qRef = TENT_Q_REF_18KG * (tearKg / TENT.calTearKg) *
      lerp(TENT.pitchRange[0], TENT.pitchRange[1], pitch) /
      (isDouble ? TENT.doubleWallPenalty : 1);

    var lamDestroy = (qRef > 0) ? TENT_LAMBDA_CAL * Math.pow(q / qRef, TENT.n) : 0;
    /* ASSUMPTION: damage (torn fly, bent pole, lost guy) is three times as
     * likely as destruction at any load. Not sourced. */
    var lamDamage = 3 * lamDestroy;
    var lamBury = TENT.burialPerCmH * snowfallCmH;

    var pDestroy = lambdaToP(lamDestroy, dtH);
    var pDamage = lambdaToP(lamDamage, dtH);
    var pBury = lambdaToP(lamBury, dtH);

    var destroyed = unit(rng) < pDestroy;
    var damaged = destroyed ? true : (unit(rng) < pDamage);
    var buried = unit(rng) < pBury;

    return {
      destroyed: destroyed,
      damaged: damaged,
      buried: buried,
      pDestroy: pDestroy,
      pDamage: pDamage,
      pBuried: pBury,
      dynamicPressurePa: q,
      referencePressurePa: qRef,
      airDensityKgM3: rho,
      tearKg: tearKg,
      altM: altM,
      altitudeAssumed: !altKnown,
      ASSUMPTION: 'Whole model is an assumption. No manufacturer publishes a numeric ' +
        'wind rating; anchored on Hilleberg Kerlon 1800 = 18 kg tear strength and ' +
        'calibrated to the 1986 Camp IV storm (44.4 m/s, 5 days, camp destroyed).'
    };
  }

  /* ---------------------------------------------------------------------- *
   * 13. rescueAvailable - HARD 6300 m CEILING
   *
   * SOURCED: Pakistan Army 5th Army Aviation Squadron is the sole provider;
   * Ecureuil AS350/B3; maximum operational ceiling 6300 m; 5000 m with a winch;
   * large firm landing pads required; two helicopters mandatory over glaciated
   * terrain; "Helicopters cannot operate in cloud or poor visibility". 6300 m
   * is BELOW Camp 2 (6600 m in route.json), so from Camp 2 upward everything is
   * human-powered.
   *
   * This is a constraint, not a difficulty setting. There is no probability, no
   * modifier and no override above 6300 m.
   * ---------------------------------------------------------------------- */

  /* ASSUMPTION (A15): the numeric cloud/visibility go-no-go thresholds. The
   * RULE is sourced; the numbers are not. No wind limit is modelled at all -
   * see the PROVENANCE block. */
  var HELI_MIN_VISIBILITY_M = 3000;
  var HELI_MAX_CLOUD_FRAC = 0.7;

  function rescueAvailable(altM, obs) {
    /* The hard rule first, and unconditionally. */
    if (!(num(altM, Infinity) <= RESCUE_CEILING_M)) return false;
    return rescueDetail(altM, obs).available;
  }

  function rescueDetail(altM, obs) {
    var a = num(altM, Infinity);
    if (!(a <= RESCUE_CEILING_M)) {
      return {
        available: false, mode: 'none', ceilingM: RESCUE_CEILING_M,
        reason: 'Above the ' + RESCUE_CEILING_M + ' m ceiling of the Pakistan Army Ecureuil. ' +
          'That is below Camp 2. Nothing flies to you. Everything from here is human-powered.'
      };
    }
    var vis = num(dig(obs, 'visibilityM', null), 20000);
    var cf = cloudFrac(obs);
    var precip = num(dig(obs, 'precipMmH', null), 0) + num(dig(obs, 'snowfallCmH', null), 0);
    if (vis < HELI_MIN_VISIBILITY_M || cf > HELI_MAX_CLOUD_FRAC || precip > 0) {
      return {
        available: false, mode: 'grounded', ceilingM: RESCUE_CEILING_M,
        visibilityM: vis, cloudFrac: cf,
        reason: 'Below the ceiling, but helicopters cannot operate in cloud or poor visibility. ' +
          'Visibility ' + Math.round(vis) + ' m, cloud ' + (100 * cf).toFixed(0) + ' %.'
      };
    }
    var mode = (a <= RESCUE_WINCH_CEILING_M) ? 'winch' : 'landing';
    return {
      available: true, mode: mode, ceilingM: RESCUE_CEILING_M,
      visibilityM: vis, cloudFrac: cf,
      reason: mode === 'winch'
        ? 'Within the ' + RESCUE_WINCH_CEILING_M + ' m winch ceiling; no landing pad needed. ' +
          'Two ships are mandatory over glaciated terrain.'
        : 'Within the ' + RESCUE_CEILING_M + ' m ceiling, but a landing needs a large firm pad. ' +
          'Two ships are mandatory over glaciated terrain.'
    };
  }

  /* ---------------------------------------------------------------------- *
   * 14. SCENARIO: 1 AUGUST 2008, WITH ZERO STORM
   *
   * HOW THE MODEL REPRODUCES THE 2008 DISASTER WITHOUT ANY BAD WEATHER
   * -----------------------------------------------------------------
   * The sourced facts: the day was clear, calm and windless ("no wind, the sun
   * was still up", "see so far into China"). Eleven died. Two blank months of
   * weather concentrated 20-30 climbers from separate expeditions into one day.
   * A fixed-rope logistics failure above Camp IV wasted rope and it ran out
   * before the Traverse. Queueing cost hours; 18 summited, many as late as
   * 20:00, against a documented safe window of 15:00-17:00. At about 20:30, in
   * the dark, the serac released, killed Rolf Bae and cut every fixed line in
   * the Bottleneck. The survivors had to descend the Traverse and the
   * Bottleneck unroped, in the dark.
   *
   * The model gets there with no storm and no script, in five steps:
   *
   *  1. WINDOW SCARCITY -> CROWDING. The engine puts other teams on the route
   *     (state.others.queueAtSegment). K2.Weather already produces the modal
   *     one-window-per-season behaviour, so everybody is forced onto the same
   *     day. Nothing here has to be told about 2008.
   *
   *  2. QUEUEING -> EXPOSURE TIME. The queue multiplies the hours spent on the
   *     Bottleneck and the Traverse. Because the serac is a memoryless Poisson
   *     process, that time integrates directly into deaths:
   *       seracRisk(bottleneck, 1.5) = 8.1 %      (fast team, sourced 90 min)
   *       seracRisk(bottleneck, 5.0) = 24.6 %     (queued, 2008-style)
   *     No temperature or clock cue is offered, because none is documented.
   *
   *  3. DELAY -> DARKNESS. daylight({day:43, hour:20.5}, 8400).isDark === true.
   *     Sunset at 8611 m on 1 August comes out at 19:09 local standard time and
   *     civil twilight ends at 19:21; adding the +1 h DST Pakistan observed in
   *     2008 gives 20:09 and 20:21, against the sourced "the sun was still up"
   *     at 20:00 and "by 8:30, darkness had enveloped K2" - both within about
   *     ten minutes. Effective visibility collapses to the headlamp radius.
   *
   *  4. SERAC -> ROPES CUT. consequence(rng, {kind:'serac'}, ...) returns
   *     ropesCut:true. The engine writes state.fixedRope.cutAboveM = 8200.
   *
   *  5. UNROPED TRAVERSE IN THE DARK -> DEATHS. ropeState() now reports cut,
   *     so the Traverse fall rate is 0.016/h x 6 (no rope) x 3 (dark) x the
   *     cognition penalty, and fallProfile('traverse') is arrest 0.00 /
   *     lethal 1.00 because route.json says "A fall here is unarrestable".
   *     Descending the Traverse then kills with near-certainty.
   *
   * avalancheFactor over the whole sequence stays at its floor, because there
   * was no storm to clear. The disaster needs no weather at all.
   *
   * scenario2008() below builds exactly that state so selfTest can assert it.
   * ---------------------------------------------------------------------- */

  function scenario2008(hourLocal) {
    var h = num(hourLocal, 20.5);
    var clock = { day: CAL.y2008.dateSeasonDay, hour: h, dateStr: '2026-08-01' };
    /* SOURCED: clear, calm, windless. Not a storm. */
    var obs = {
      altM: 8300, tempC: -21, windMs: 2, gustMs: 3, pbHpa: 348,
      precipMmH: 0, snowfallCmH: 0, freshSnowCm: 0,
      visibilityM: 20000, visStormWhiteoutM: 20000, visCloudValleyM: 20000,
      visBlowingSnowM: 20000, cloudFrac: 0.05,
      wctC: -37, frostbiteMin: 11, isStorm: false, regime: 'window', clock: clock
    };
    /* No storm has ever cleared, because there was no storm. */
    var gen = {
      synopticState: function () {
        return { regime: 'window', hoursInRegime: 200, stormClearedAtT: null };
      }
    };
    return { clock: clock, obs: obs, gen: gen };
  }

  /* ---------------------------------------------------------------------- *
   * 15. selfTest
   * ---------------------------------------------------------------------- */

  function makeTestRng(seed) {
    /* A local deterministic generator for the self-test only, so selfTest does
     * not depend on the engine having booted. Not Math.random(). */
    var s = (num(seed, 1) >>> 0) || 1;
    return function () {
      s ^= s << 13; s >>>= 0;
      s ^= s >>> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  }

  function selfTest() {
    var pass = [], fail = [];
    function ok(cond, msg) { (cond ? pass : fail).push(msg); }
    function near(a, b, tol, msg) {
      var d = Math.abs(a - b);
      (d <= tol ? pass : fail).push(msg + ' (got ' + a + ', want ' + b + ' +/- ' + tol + ')');
    }

    var bottleneck = SEG_BY_ID.bottleneck;
    var traverse = SEG_BY_ID.traverse;
    var shoulder = SEG_BY_ID.shoulder;
    var c3 = SEG_BY_ID.c3;
    var bp = SEG_BY_ID.black_pyramid;
    var but = SEG_BY_ID.buttress;
    var c2 = SEG_BY_ID.c2;

    /* ---- 1. RESCUE CEILING 6300 M, HARD -------------------------------- */
    var clearObs = {
      visibilityM: 20000, cloudFrac: 0.0, precipMmH: 0, snowfallCmH: 0,
      windMs: 3, tempC: -10
    };
    near(RESCUE_CEILING_M, 6300, 0,
      'rescue ceiling is the sourced 6300 m (Pakistan Army Ecureuil)');
    near(RESCUE_WINCH_CEILING_M, 5000, 0, 'winch ceiling is the sourced 5000 m');
    ok(rescueAvailable(6301, clearObs) === false,
      'rescueAvailable is exactly false 1 m above the ceiling, in perfect weather');
    ok(rescueAvailable(6600, clearObs) === false &&
      rescueAvailable(7300, clearObs) === false &&
      rescueAvailable(8611, clearObs) === false,
      'rescueAvailable is false at C2 6600, C3 7300 and the summit, unconditionally');
    ok(num(c2 && c2.alt_from, 0) > RESCUE_CEILING_M,
      'the 6300 m ceiling is genuinely below Camp 2 (' + (c2 && c2.alt_from) + ' m in route.json)');
    ok(rescueAvailable(5150, clearObs) === true,
      'rescue IS available at Base Camp 5150 m in clear weather');
    ok(rescueDetail(5150, clearObs).mode === 'landing',
      'Base Camp 5150 m is above the sourced 5000 m winch ceiling, so a rescue there needs ' +
      'a landing pad, not a winch');
    ok(rescueDetail(4980, clearObs).mode === 'winch',
      'the lower sourced Base Camp altitude of 4980 m is inside the 5000 m winch envelope');
    ok(rescueAvailable(5150, { visibilityM: 500, cloudFrac: 0.95, precipMmH: 2 }) === false,
      'nothing flies in cloud: rescue refused at Base Camp in a whiteout');
    ok(rescueAvailable(9000, null) === false && rescueAvailable(NaN, null) === false,
      'rescueAvailable degrades to false on nonsense altitude');

    /* ---- 2. SERAC IS MEMORYLESS ----------------------------------------- */
    near(baseP(bottleneck, 'serac'), 0.055, 1e-9,
      'Bottleneck serac base rate is route.json 0.055/h');
    near(baseP(traverse, 'serac'), 0.075, 1e-9,
      'Traverse serac base rate is route.json 0.075/h');
    near(seracRisk(bottleneck, 1), 0.055, 1e-9,
      'seracRisk over 1 h reproduces the route.json per-hour probability exactly ' +
      '(exposure 1.0)');
    var p1 = seracRisk(bottleneck, 1), p3 = seracRisk(bottleneck, 3);
    near(p3, 1 - Math.pow(1 - p1, 3), 1e-12,
      'P(3 h) = 1-(1-P(1 h))^3: splitting a tick cannot change total risk');
    /* memorylessness: conditional risk after surviving 10 h is unchanged */
    var pCond = (seracRisk(bottleneck, 11) - seracRisk(bottleneck, 10)) /
      (1 - seracRisk(bottleneck, 10));
    near(pCond, p1, 1e-12,
      'MEMORYLESS: P(collapse next hour | survived 10 h) equals P(first hour)');
    ok(seracRisk(traverse, 1) > seracRisk(bottleneck, 1),
      'the Traverse is the worse of the two, per route.json');
    /* the serac must not respond to time of day or temperature at all */
    var hzNight = segmentHazards(bottleneck, {
      clock: { day: 40, hour: 3 },
      obs: { altM: 8250, tempC: -35, windMs: 4, cloudFrac: 0, visibilityM: 20000, freshSnowCm: 0 }
    });
    var hzAfternoon = segmentHazards(bottleneck, {
      clock: { day: 40, hour: 15 },
      obs: { altM: 8250, tempC: -5, windMs: 4, cloudFrac: 0, visibilityM: 20000, freshSnowCm: 0 }
    });
    function findKind(arr, k) { for (var i = 0; i < arr.length; i++) if (arr[i].kind === k) return arr[i]; return null; }
    var sn = findKind(hzNight, 'serac'), sa = findKind(hzAfternoon, 'serac');
    ok(sn && sa && sn.pPerHour === sa.pPerHour,
      'serac rate is identical at 03:00 and -35 C and at 15:00 and -5 C: no cue is offered');

    /* ---- 3. DAWDLING UNDER THE SERAC KILLS MORE ------------------------- */
    (function () {
      var rngA = makeTestRng(20080801), rngB = makeTestRng(20080801);
      var hz = segmentHazards(bottleneck, {
        clock: { day: 43, hour: 6 },
        obs: { altM: 8250, tempC: -20, windMs: 5, cloudFrac: 0.05, visibilityM: 20000, freshSnowCm: 0 }
      });
      var hzS = [findKind(hz, 'serac')];
      var n = 4000, fast = 0, slow = 0, i;
      for (i = 0; i < n; i++) if (rollExposure(rngA, hzS, 1.5).length) fast++;
      for (i = 0; i < n; i++) if (rollExposure(rngB, hzS, 5.0).length) slow++;
      ok(slow > fast * 2,
        'a climber who spends 5 h in the Bottleneck instead of 1.5 h is hit far more often ' +
        '(' + slow + ' vs ' + fast + ' of ' + n + '), purely from the time integral');
      near(fast / n, seracRisk(bottleneck, 1.5), 0.02,
        'Monte Carlo hit rate over 1.5 h matches 1-exp(-lambda*dt)');
    })();

    /* ---- 4. AVALANCHE PEAKS 12-36 H AFTER THE STORM CLEARS -------------- */
    (function () {
      function genCleared(clearedAt, regime) {
        return {
          synopticState: function () {
            return { regime: regime || 'window', hoursInRegime: 10, stormClearedAtT: clearedAt };
          }
        };
      }
      var loadObs = function (cm, cloud) {
        return {
          altM: 7300, tempC: -18, windMs: 6, cloudFrac: num(cloud, 0.05),
          visibilityM: 20000, freshSnowCm: cm, isStorm: false, snowfallCmH: 0
        };
      };
      var tPeak = { day: 3, hour: 9 };                 // t = 57 h
      var tPeakT = tFromClock(tPeak);
      var fDuring = avalancheFactor(genCleared(null, 'disturbed'), tPeak, loadObs(200, 0.95));
      var f24 = avalancheFactor(genCleared(tPeakT - 24), tPeak, loadObs(200, 0.05));
      var f4 = avalancheFactor(genCleared(tPeakT - 4), tPeak, loadObs(200, 0.05));
      var f200 = avalancheFactor(genCleared(tPeakT - 200), tPeak, loadObs(200, 0.05));
      ok(f24 > fDuring * 3,
        'AVALANCHE DOES NOT PEAK DURING THE STORM: 24 h after clearing is far worse than ' +
        'mid-storm (' + f24.toFixed(2) + ' vs ' + fDuring.toFixed(2) + ')');
      ok(f24 > f4 && f24 > f200,
        'the peak sits inside the sourced 12-36 h window, not at 4 h and not at 200 h');
      var d12 = avalancheDetail(genCleared(tPeakT - 12), tPeak, loadObs(200, 0.05));
      var d36 = avalancheDetail(genCleared(tPeakT - 36), tPeak, loadObs(200, 0.05));
      ok(d12.inPeakWindow && d36.inPeakWindow,
        'both 12 h and 36 h after clearing report inPeakWindow, per the sourced window');
      /* first SUNNY morning: cloud suppresses the trigger */
      var fSunny = avalancheFactor(genCleared(tPeakT - 24), tPeak, loadObs(200, 0.0));
      var fCloudy = avalancheFactor(genCleared(tPeakT - 24), tPeak, loadObs(200, 1.0));
      ok(fSunny > fCloudy * 2,
        'the trigger is solar: a clear morning is much worse than an overcast one');
      /* night is much safer than the morning, same load and same storm history */
      var fNight = avalancheFactor(genCleared(tFromClock({ day: 3, hour: 2 }) - 24),
        { day: 3, hour: 2 }, loadObs(200, 0.05));
      ok(fSunny > fNight * 3, 'the same loaded slope is far safer at 02:00 than at 09:00');

      /* 2016 CALIBRATION: Camp 3, about 2 m of load, first sunny morning. */
      var av2016 = avalancheDetail(genCleared(tPeakT - CAL.y2016.hoursAfterClear),
        { day: 3, hour: CAL.y2016.releaseHourLocal },
        loadObs(CAL.y2016.loadCm, 0.05));
      var pHour2016 = baseP(c3, 'avalanche') * av2016.factor;
      var pMorning2016 = 1 - Math.pow(1 - pHour2016, 6);
      ok(pMorning2016 > 0.6,
        '2016 calibration: with the sourced ~2 m load at Camp 3 on the first sunny morning ' +
        '(24 h after clearing) a slide over a 6 h morning has p = ' +
        pMorning2016.toFixed(2) + ' -- the camp goes');
      /* settled snow, no storm: the same slope is quiet */
      var pQuiet = baseP(c3, 'avalanche') *
        avalancheFactor(genCleared(null), { day: 3, hour: 3 }, loadObs(0, 0.1));
      ok(pQuiet < 0.001,
        'settled snow, no recent storm, before dawn: Camp 3 avalanche rate is ' +
        pQuiet.toExponential(1) + '/h -- the danger is the sunny morning, not the mountain');
      near(avalancheLoadFactor(30), 1.0, 1e-9,
        'the sourced 30 cm high-camp threshold is the unit point of the load curve');
      near(avalancheLoadFactor(200), 6.0, 1e-9,
        'the sourced 2016 ~200 cm load sits at the top of the load curve');
    })();

    /* ---- 5. ROCKFALL: NEAR ZERO AT NIGHT, RISING FROM DAWN -------------- */
    (function () {
      var dryObs = { altM: 6700, tempC: -8, windMs: 5, cloudFrac: 0.1, visibilityM: 20000, freshSnowCm: 0 };
      var fNight = rockfallFactor({ day: 30, hour: 2 }, dryObs, { altM: 6700 });
      var fDawn = rockfallFactor({ day: 30, hour: 7 }, dryObs, { altM: 6700 });
      var fAfternoon = rockfallFactor({ day: 30, hour: CAL.y2025.hourLocal }, dryObs, { altM: 6700 });
      ok(fNight < 0.15 && fAfternoon > 10 * fNight,
        'rockfall is near zero at 02:00 (' + fNight.toFixed(3) + ') and an order of magnitude ' +
        'worse at 14:30 (' + fAfternoon.toFixed(2) + '), the hour of the sourced 18 July 2025 release');
      ok(fDawn > fNight * 3 && fAfternoon >= fDawn,
        'the rise begins at dawn and is sustained to the afternoon peak');
      var rd = rockfallDetail({ day: 30, hour: 12 }, dryObs, { altM: 6700 });
      ok(rd.sunriseH > 4 && rd.sunriseH < 6,
        'modelled sunrise in late July at 6700 m is ' + rd.sunriseH.toFixed(2) +
        ' h local, which is plausible for 35.88 N in July');
      /* dry season worse than after a snowfall */
      var fDry = rockfallFactor({ day: 30, hour: 12 }, dryObs, { altM: 6700 });
      var fSnowy = rockfallFactor({ day: 30, hour: 12 },
        { altM: 6700, freshSnowCm: 40, cloudFrac: 0.3, visibilityM: 5000, windMs: 5 }, { altM: 6700 });
      ok(fDry > fSnowy * 2,
        'a dry face is much worse than one under fresh snow, per the 2025 reporting');
      /* traffic above you generates rockfall */
      ok(rockfallFactor({ day: 30, hour: 12 }, dryObs, { altM: 6700, climbersAhead: 12 }) > fDry,
        'climbers above you are themselves a rockfall source');
      /* the two worst segments come from route.json, not from here */
      var ctxNoon = {
        clock: { day: 30, hour: 12 },
        obs: { altM: 6700, tempC: -8, windMs: 5, cloudFrac: 0.1, visibilityM: 20000, freshSnowCm: 0 }
      };
      function rockP(seg) {
        var h = findKind(segmentHazards(seg, ctxNoon), 'rockfall');
        return h ? h.pPerHour : 0;
      }
      var worst = [
        ['buttress', rockP(but)], ['black_pyramid', rockP(bp)],
        ['houses_chimney', rockP(SEG_BY_ID.houses_chimney)],
        ['spur_base', rockP(SEG_BY_ID.spur_base)],
        ['c2', rockP(c2)], ['c1', rockP(SEG_BY_ID.c1)]
      ].sort(function (a, b) { return b[1] - a[1]; });
      ok(worst[0][0] === 'buttress' && worst[1][0] === 'black_pyramid',
        'worst rockfall ground is the First Rock Buttress then the Black Pyramid, ' +
        'straight out of route.json');
    })();

    /* ---- 6. 1986: WHITEOUT ON THE SHOULDER, AND THE TENT ---------------- */
    (function () {
      var obs1986 = {
        altM: CAL.y1986.campIvAltM, tempC: -30, windMs: CAL.y1986.stormWindMs,
        gustMs: CAL.y1986.stormWindMs * 1.4, cloudFrac: 1.0,
        visibilityM: CAL.y1986.visibilityM,
        visStormWhiteoutM: 0, visCloudValleyM: 200, visBlowingSnowM: 5,
        snowfallCmH: 5, precipMmH: 0, freshSnowCm: 120, isStorm: true, regime: 'disturbed'
      };
      var vd = visibilityDetail(obs1986, shoulder, { day: 50, hour: 11 });
      ok(vd.immobilising === true,
        '1986 Camp IV conditions (zero visibility, 44.4 m/s) are flagged immobilising on ' +
        'the Shoulder -- 7 trapped, 5 died over 5 days');
      near(baseP(shoulder, 'navigation'), 0.012, 1e-9,
        'Shoulder navigation base rate is route.json 0.012/h');
      var vdClear = visibilityDetail(
        { altM: 7950, visibilityM: 20000, windMs: 5, cloudFrac: 0.0 },
        shoulder, { day: 50, hour: 11 });
      ok(vd.pPerHour > vdClear.pPerHour * 10,
        'route loss on the featureless Shoulder is at least an order of magnitude likelier ' +
        'in a whiteout than on a clear day');
      ok(visibilityDetail(obs1986, bp, { day: 50, hour: 11 }).pPerHour === 0,
        'a continuously fixed segment has no navigation rate: the rope is the handrail');
      ok(vd.dominantMode === 'storm_whiteout',
        'the three visibility modes are tracked separately and the storm whiteout dominates in 1986');
      /* tent: Black Label class at C4 in the 1986 storm over 5 days */
      near(KERLON_TEAR_KG.black, 18, 0,
        'tent model is anchored on the sourced Kerlon 1800 = 18 kg tear strength');
      var rngT = makeTestRng(1986), destroyed = 0, i, N = 2000;
      var spec18 = { id: 'nammatj2', label: 'Black Label', spec: { wall_construction: 'double wall tunnel' } };
      for (i = 0; i < N; i++) {
        if (tentSurvival(rngT, spec18, CAL.y1986.stormWindMs,
          CAL.y1986.whiteoutDurationDays * 24,
          { altM: CAL.y1986.campIvAltM, tempC: -30, pitchQuality: 0.5, snowfallCmH: 5 }).destroyed) destroyed++;
      }
      ok(destroyed / N > 0.7,
        'ASSUMED tent model calibrated to 1986: a Black-Label-class tent at Camp IV in the ' +
        'sourced 44.4 m/s storm for 5 days is destroyed ' + (100 * destroyed / N).toFixed(0) +
        ' % of the time');
      /* label ordering must follow the sourced tear strengths */
      var rngY = makeTestRng(7), yellow = 0;
      for (i = 0; i < N; i++) {
        if (tentSurvival(rngY, { label: 'Yellow Label' }, 30, 12,
          { altM: 7950, tempC: -20, pitchQuality: 0.5 }).destroyed) yellow++;
      }
      var rngB = makeTestRng(7), black = 0;
      for (i = 0; i < N; i++) {
        if (tentSurvival(rngB, { label: 'Black Label' }, 30, 12,
          { altM: 7950, tempC: -20, pitchQuality: 0.5 }).destroyed) black++;
      }
      ok(yellow > black,
        'Kerlon 1000 (8 kg) fails more often than Kerlon 1800 (18 kg): ' +
        yellow + ' vs ' + black + ' of ' + N);
      /* thin air genuinely reduces loading */
      var qBC = tentSurvival(makeTestRng(3), spec18, 30, 1, { altM: 5150, tempC: 0 });
      var qC4 = tentSurvival(makeTestRng(3), spec18, 30, 1, { altM: 7950, tempC: -20 });
      ok(qBC.pDestroy > qC4.pDestroy,
        'the same 30 m/s gust loads a tent harder at Base Camp than at Camp 4, because the ' +
        'air is denser (ideal gas from West 1996 pressure)');
    })();

    /* ---- 7. FALL CONSEQUENCE IS SEGMENT-DEPENDENT ----------------------- */
    (function () {
      near(fallProfile(traverse).arrest, 0, 1e-9,
        'UNARRESTABLE on the Traverse: route.json says so outright');
      near(fallProfile(traverse).lethal, 1, 1e-9,
        'the Traverse fall line runs over the SE face; an unroped fall there is fatal');
      ok(fallProfile(shoulder).arrest > 0.85,
        'ARRESTABLE on the Shoulder: 12 deg broad snow');
      ok(fallProfile(bottleneck).arrest < 0.1 && fallProfile(bottleneck).lethal > 0.9,
        'ROPE-DEPENDENT in the Bottleneck: crampons skate on live ice and the fixed line is ' +
        'the only protection');
      /* the same event, three segments, one rng seed */
      function dieRate(seg, ropeCut, hour, n) {
        var rng = makeTestRng(99), dead = 0, i, st = {
          pos: { altM: segMidAltM(resolveSegment(seg)) },
          fixedRope: { highestAltM: 8611, cutAboveM: ropeCut ? 8200 : null },
          body: { spo2: 70, sleepDebtH: 10 },
          carried: { items: [{ id: 'helmet_sirocco' }] }
        };
        for (i = 0; i < n; i++) {
          if (consequence(rng, { kind: 'fall' }, {
            segment: seg, state: st, obs: { altM: 8300, visibilityM: 20000, windMs: 3, cloudFrac: 0 },
            clock: { day: 43, hour: hour }
          }).dead) dead++;
        }
        return dead / n;
      }
      var dTrav = dieRate(traverse, true, 20.5, 3000);
      var dShoulder = dieRate(shoulder, true, 20.5, 3000);
      var dBottleRoped = dieRate(bottleneck, false, 20.5, 3000);
      var dBottleCut = dieRate(bottleneck, true, 20.5, 3000);
      ok(dTrav > 0.95, 'a fall on the unroped Traverse is essentially always fatal (' +
        dTrav.toFixed(3) + ')');
      ok(dShoulder < 0.1, 'a fall on the Shoulder usually is not (' + dShoulder.toFixed(3) + ')');
      ok(dBottleCut > dBottleRoped * 3,
        'the Bottleneck is rope-dependent: ' + dBottleCut.toFixed(3) + ' fatal with the lines ' +
        'cut vs ' + dBottleRoped.toFixed(3) + ' with them intact');
    })();

    /* ---- 8. THE 2008 DISASTER, WITH ZERO STORM ------------------------- */
    (function () {
      var sc = scenario2008(20.5);
      /* clear, calm, windless - assert the scenario really is that */
      ok(sc.obs.windMs <= 3 && sc.obs.isStorm === false && sc.obs.cloudFrac <= 0.1 &&
        sc.obs.visibilityM >= 20000,
        '2008 scenario is clear, calm and windless, as the sources insist');
      /* darkness, validated against the sourced 2008 sunset observations */
      var dlSummit = daylight({ day: CAL.y2008.dateSeasonDay, hour: CAL.y2008.sunStillUpHourDst - CAL.y2008.dstOffsetH }, 8611);
      ok(dlSummit.sunUp === true,
        'at the summit at 19:00 PKT on 1 August the sun is still up, matching the sourced ' +
        '"the sun was still up" at 20:00 on the DST clock Pakistan used in 2008 ' +
        '(modelled sunset ' + dlSummit.sunsetH.toFixed(2) + ' h)');
      /* Modelled summit sunset must land on the sourced observation. The source
       * says the sun was still up at 20:00 and darkness had fallen by 20:30, on
       * the DST clock Pakistan used in 2008; converted to the model's PKT that
       * is 19:00 and 19:30. Tolerance 0.5 h covers the neglected equation of
       * time and the fact that "darkness had enveloped K2" is a journalist's
       * word, not an astronomical definition. */
      near(dlSummit.sunsetH, CAL.y2008.sunStillUpHourDst - CAL.y2008.dstOffsetH, 0.5,
        'modelled summit sunset on 1 August matches the sourced "the sun was still up" at ' +
        '20:00 DST = 19:00 PKT');
      ok(daylight({ day: CAL.y2008.dateSeasonDay, hour: CAL.y2008.darkByHourDst - CAL.y2008.dstOffsetH }, 8611).sunUp === false,
        'the sun has set at the summit by 19:30 PKT (= the sourced 20:30 DST, when darkness ' +
        'had enveloped K2)');
      ok(daylight({ day: CAL.y2008.dateSeasonDay, hour: CAL.y2008.darkByHourDst }, 8611).isDark === true,
        'and it is fully past civil twilight within an hour of that, well before the survivors ' +
        'began their unroped descent');
      var dlTrav = daylight(sc.clock, 8400);
      ok(dlTrav.isDark === true, 'on the Traverse at 20:30 it is fully dark');
      /* no storm -> avalanche at its floor */
      var avf = avalancheFactor(sc.gen, sc.clock, sc.obs);
      ok(avf < 0.5,
        'with no storm at all the avalanche factor stays at its floor (' + avf.toFixed(3) +
        '): the 2008 disaster needs no weather');
      /* serac collapse cuts the ropes */
      var rng = makeTestRng(20080801), cuts = 0, kills = 0, stranded = 0, i;
      for (i = 0; i < 4000; i++) {
        var c = consequence(rng, { kind: 'serac' },
          { segment: bottleneck, state: { pos: { altM: 8250 } }, obs: sc.obs, clock: sc.clock });
        if (c.ropesCut) cuts++;
        if (c.dead) kills++;
        if (!c.dead && c.ropesCut) stranded++;
      }
      ok(cuts > 0 && kills > 0 && stranded > 0,
        'a serac event can hit you, can sever every fixed line, or both -- it did both on ' +
        '1 August 2008, killing Rolf Bae and cutting every rope in the Bottleneck');
      ok(kills / 4000 < 0.30 && stranded > kills * 0.5,
        'and the historically correct shape holds: a direct hit is the minority outcome ' +
        '(' + (100 * kills / 4000).toFixed(0) + ' %) while being left rope-less above 8200 m ' +
        'is at least as common -- in 2008 the collapse itself killed one man and the other ' +
        'ten died from what it left behind');
      /* queueing turns into exposure time turns into deaths */
      var fastP = seracRisk(bottleneck, 1.5) + seracRisk(traverse, 1.0);
      var queuedP = seracRisk(bottleneck, 5.0) + seracRisk(traverse, 3.0);
      ok(queuedP > fastP * 2,
        'queueing at the Bottleneck raises serac exposure from ' + fastP.toFixed(3) +
        ' to ' + queuedP.toFixed(3) + ' with no change in the weather');
      /* the resulting unroped descent of the Traverse in the dark */
      var stCut = {
        pos: { altM: 8350 }, fixedRope: { highestAltM: 8611, cutAboveM: 8200 },
        body: { spo2: 66, sleepDebtH: 20 }, others: { queueAtSegment: { traverse: 8 } }
      };
      var fdDarkCut = fallDetail(traverse, { state: stCut, obs: sc.obs, clock: sc.clock });
      var fdDayRoped = fallDetail(traverse, {
        state: { pos: { altM: 8350 }, fixedRope: { highestAltM: 8611 }, body: { spo2: 75, sleepDebtH: 4 } },
        obs: sc.obs, clock: { day: 43, hour: 10 }
      });
      ok(fdDarkCut.pPerHour > fdDayRoped.pPerHour * 5,
        'descending the Traverse unroped in the dark is ' +
        (fdDarkCut.pPerHour / Math.max(1e-9, fdDayRoped.pPerHour)).toFixed(1) +
        'x more lethal per hour than crossing it roped in daylight');
      ok(rescueAvailable(8300, sc.obs) === false,
        'and nobody is coming: 8300 m is 2000 m above the helicopter ceiling on a perfectly ' +
        'clear, calm day');
    })();

    /* ---- 9. CONSEQUENCE CALIBRATION AND THE TACTICAL LEVER -------------- */
    (function () {
      near(AVALANCHE_CAUGHT_LETHAL, 0.25, 1e-9,
        'avalanche lethality is anchored on the sourced 18 July 2025 event: four climbers ' +
        'caught, one killed');
      function mcDead(kind, seg, ctx, n) {
        var rng = makeTestRng(555), d = 0, i;
        for (i = 0; i < n; i++) if (consequence(rng, { kind: kind }, ctx).dead) d++;
        return d / n;
      }
      var openObs = { altM: 7500, visibilityM: 20000, windMs: 8, cloudFrac: 0.1, tempC: -18 };
      var ctxC3C4 = {
        segment: SEG_BY_ID.c3_c4, obs: openObs, clock: { day: 30, hour: 10 },
        state: { pos: { altM: 7525 }, shelter: { kind: 'none' }, fixedRope: { highestAltM: 8611 } }
      };
      var avLethal = mcDead('avalanche', SEG_BY_ID.c3_c4, ctxC3C4, 4000);
      ok(avLethal > 0.15 && avLethal < 0.5,
        'being caught in a slide on the 50 deg C3-C4 ice kills ' + (100 * avLethal).toFixed(0) +
        ' % of the time -- near the sourced one-in-four, worse for the steeper runout, and ' +
        'nothing like the lethality of a fall on the same slope');
      var coLethal = mcDead('cornice', shoulder, {
        segment: shoulder, obs: openObs, clock: { day: 30, hour: 10 },
        state: { pos: { altM: 7950 } }
      }, 4000);
      ok(coLethal < avLethal,
        'cornice collapse is less lethal than a slide (' + (100 * coLethal).toFixed(0) +
        ' %): route.json records cornices as qualitative only with no sourced dimensions, so ' +
        'a hazard with no published physics is not allowed to dominate the death toll');

      /* THE TACTICAL LEVER. Same route, same rng, same segments - only the
       * player's decisions differ. This is what makes the sim punish bad
       * tactics statistically rather than by script. */
      function legRisk(plan) {
        var total = 0;
        plan.forEach(function (p) {
          var seg = SEG_BY_ID[p.id];
          var mid = segMidAltM(seg);
          var obs = {
            altM: mid, tempC: -15, windMs: 8, gustMs: 13, cloudFrac: 0.1,
            visibilityM: 20000, visStormWhiteoutM: 20000, visCloudValleyM: 20000,
            visBlowingSnowM: 20000, freshSnowCm: p.fresh, snowfallCmH: 0,
            isStorm: false, regime: 'window'
          };
          var q = {}; q[p.id] = p.queue || 0;
          var st = {
            pos: { altM: mid },
            fixedRope: { highestAltM: 8611, cutAboveM: p.cut ? 8200 : null },
            body: { spo2: p.spo2, sleepDebtH: p.sleep }, others: { queueAtSegment: q },
            carried: { items: [{ id: 'helmet_sirocco' }] }, shelter: { kind: 'none' }
          };
          var clk = { day: 40, hour: p.hour };
          var g = {
            synopticState: function () {
              return { regime: 'window', hoursInRegime: 80, stormClearedAtT: p.cleared };
            }
          };
          segmentHazards(seg, { obs: obs, clock: clk, gen: g, state: st }).forEach(function (h) {
            var pr = lambdaToP(pToLambda(h.pPerHour), p.dt);
            total += pr * mcDead(h.kind, seg, {
              segment: seg, state: st, obs: obs, clock: clk
            }, 400);
          });
        });
        return total;
      }
      var order = ['bc_abc', 'spur_base', 'c1', 'buttress', 'houses_chimney', 'c2',
        'black_pyramid', 'c3', 'c3_c4', 'shoulder', 'bottleneck', 'traverse', 'summit_fields'];
      var dtH = {
        bc_abc: 6, spur_base: 6, c1: 1, buttress: 4, houses_chimney: 2, c2: 1,
        black_pyramid: 6, c3: 1, c3_c4: 4, shoulder: 5, bottleneck: 1.5,
        traverse: 1.0, summit_fields: 2.5
      };
      /* good: rock bands in the dark, settled snow, no storm to clear, no queue,
       * fast under the serac, rested and better oxygenated */
      var nightRock = { spur_base: 23, buttress: 2, houses_chimney: 4, black_pyramid: 1 };
      var good = order.map(function (id) {
        return {
          id: id, dt: dtH[id], hour: (nightRock[id] !== undefined ? nightRock[id] : 6),
          fresh: 0, spo2: 80, sleep: 4, queue: 0, cleared: null
        };
      });
      /* bad: midday on the loose rock, 60 cm of load 24 h after the storm
       * cleared, 20-deep queue, hypoxic and sleep-wrecked, three times as long
       * under the serac */
      var bad = order.map(function (id) {
        return {
          id: id, dt: dtH[id] * ((id === 'bottleneck' || id === 'traverse') ? 3 : 1),
          hour: 14, fresh: 60, spo2: 64, sleep: 24, queue: 20,
          cleared: (40 - 1) * 24 + 14 - 24
        };
      });
      var rGood = legRisk(good), rBad = legRisk(bad);
      ok(rGood < 0.10,
        'a competent one-way ascent - rock bands in the dark, settled snow, no queue, fast ' +
        'under the serac - carries p(death) = ' + rGood.toFixed(3) + ', which round-trips to ' +
        'roughly the real 9.5 % deaths-per-summit figure');
      ok(rBad > rGood * 3,
        'the same route with bad tactics is ' + (rBad / rGood).toFixed(1) + 'x more lethal (' +
        rBad.toFixed(3) + '): the model punishes decisions statistically, not by script');

      /* LATE TURNAROUND, punished statistically. Same ground, same climber, only
       * the hour and the state of the ropes differ. */
      function descentRisk(hour, spo2, sleep, cut) {
        return legRisk([
          { id: 'traverse', dt: 1.0, hour: hour, fresh: 0, spo2: spo2, sleep: sleep, queue: 6, cleared: null, cut: cut },
          { id: 'bottleneck', dt: 1.5, hour: hour + 1, fresh: 0, spo2: spo2, sleep: sleep, queue: 6, cleared: null, cut: cut }
        ]);
      }
      var earlyRoped = descentRisk(11, 74, 8, false);   // survivors summited 09:00-09:59
      var lateRoped = descentRisk(21, 66, 20, false);   // 2008: summits to 20:00, then dark
      var lateCut = descentRisk(21, 66, 20, true);      // 2008 proper: no ropes, in the dark
      var earlyCut = descentRisk(11, 74, 8, true);
      ok(lateRoped > earlyRoped,
        'a 21:00 descent of the Bottleneck and the Traverse is worse than an 11:00 one even ' +
        'with the ropes intact (' + lateRoped.toFixed(3) + ' vs ' + earlyRoped.toFixed(3) + ')');
      ok(lateRoped / earlyRoped < 2.5,
        'but only modestly so, and that is deliberate: while the fixed lines hold, the ' +
        'dominant killer on this ground is the serac, which is memoryless and therefore ' +
        'cannot be timed. Lateness costs you hours of exposure, not a worse hourly rate.');
      ok(lateCut > lateRoped * 2,
        'the real 2008 mechanism: once the serac has cut the lines, the same 21:00 descent is ' +
        (lateCut / lateRoped).toFixed(1) + 'x more lethal again (' + lateCut.toFixed(3) +
        ') -- unroped, in the dark, on ground route.json calls unarrestable');
      ok(lateCut > earlyCut * 1.5,
        'and darkness is what makes it so: the same rope-less descent in daylight is ' +
        earlyCut.toFixed(3) + '. Eleven people died of exactly this sequence on 1 August 2008, ' +
        'on a clear, calm, windless day.');
    })();

    /* ---- 10. STRUCTURE, DETERMINISM AND NO NaN ------------------------- */
    (function () {
      var gen = {
        synopticState: function () {
          return { regime: 'window', hoursInRegime: 30, stormClearedAtT: 400 };
        }
      };
      var bad = [], i, j, hz, allKindsSeen = {};
      for (i = 0; i < SEGMENTS.length; i++) {
        var seg = SEGMENTS[i];
        hz = segmentHazards(seg, {
          gen: gen, clock: { day: 20, hour: 13 },
          obs: {
            altM: segMidAltM(seg), tempC: -15, windMs: 12, gustMs: 20, cloudFrac: 0.4,
            visibilityM: 800, visStormWhiteoutM: 800, visCloudValleyM: 2000,
            visBlowingSnowM: 1500, freshSnowCm: 25, snowfallCmH: 1, isStorm: false
          },
          state: {
            pos: { altM: segMidAltM(seg) }, fixedRope: { highestAltM: 8611 },
            body: { spo2: 75, sleepDebtH: 6 }, others: { queueAtSegment: {} }
          }
        });
        for (j = 0; j < hz.length; j++) {
          allKindsSeen[hz[j].kind] = true;
          if (!isFinite(hz[j].pPerHour) || hz[j].pPerHour < 0 || hz[j].pPerHour > 1 ||
            typeof hz[j].note !== 'string' || !hz[j].note.length) bad.push(seg.id + '/' + hz[j].kind);
        }
      }
      ok(bad.length === 0,
        'all 13 segments produce well-formed hazards with finite 0..1 per-hour probabilities ' +
        'and a note' + (bad.length ? ': ' + bad.join(',') : ''));
      ok(allKindsSeen.serac && allKindsSeen.avalanche && allKindsSeen.rockfall &&
        allKindsSeen.fall && allKindsSeen.crevasse && allKindsSeen.cornice &&
        allKindsSeen.navigation && allKindsSeen.gear_failure,
        'every hazard kind documented in route.json is actually emitted somewhere on the route');
      /* determinism: same seed, same events */
      var hzB = segmentHazards(traverse, {
        gen: gen, clock: { day: 43, hour: 20.5 },
        obs: { altM: 8350, tempC: -21, windMs: 2, cloudFrac: 0.05, visibilityM: 20000, freshSnowCm: 0 },
        state: { pos: { altM: 8350 }, fixedRope: { highestAltM: 8611 }, body: { spo2: 66, sleepDebtH: 20 } }
      });
      var e1 = [], e2 = [];
      var r1 = makeTestRng(4242), r2 = makeTestRng(4242);
      for (i = 0; i < 300; i++) {
        e1.push(rollExposure(r1, hzB, 1).map(function (e) { return e.kind; }).join('+'));
        e2.push(rollExposure(r2, hzB, 1).map(function (e) { return e.kind; }).join('+'));
      }
      ok(e1.join('|') === e2.join('|'),
        'rollExposure is deterministic for a given seed: identical event streams');
      /* rollExposure over a split interval equals the closed form */
      var lam = seracLambdaPerHour(bottleneck);
      near(lambdaToP(lam, 2), 1 - (1 - lambdaToP(lam, 1)) * (1 - lambdaToP(lam, 1)), 1e-12,
        'hazard integration is exactly exponential, so tick size does not change total risk');
      /* no Math.random anywhere: rollExposure must refuse a missing rng */
      var threw = false;
      try { rollExposure(null, hzB, 1); } catch (e) { threw = true; }
      ok(threw, 'rollExposure refuses to run without a seeded rng rather than falling back');
    })();

    return { pass: pass, fail: fail };
  }

  /* ---------------------------------------------------------------------- *
   * 16. export - exactly one object on the namespace
   * ---------------------------------------------------------------------- */

  K2.Hazard = {
    /* frozen interface */
    segmentHazards: segmentHazards,
    rollExposure: rollExposure,
    consequence: consequence,
    avalancheFactor: avalancheFactor,
    rockfallFactor: rockfallFactor,
    seracLambdaPerHour: seracLambdaPerHour,
    visibilityRisk: visibilityRisk,
    tentSurvival: tentSurvival,
    rescueAvailable: rescueAvailable,
    selfTest: selfTest,

    /* companions that carry the reasoning the frozen signatures cannot return */
    avalancheDetail: avalancheDetail,
    rockfallDetail: rockfallDetail,
    visibilityDetail: visibilityDetail,
    rescueDetail: rescueDetail,
    fallDetail: fallDetail,
    fallProfile: fallProfile,
    seracRisk: seracRisk,

    /* shared helpers other modules may legitimately want */
    daylight: daylight,
    solarElevationDeg: solarElevationDeg,
    sunTimes: sunTimes,
    effectiveVisibilityM: effectiveVisibilityM,
    pToLambda: pToLambda,
    lambdaToP: lambdaToP,
    scenario2008: scenario2008,

    /* reference data, kept attached to its provenance */
    KINDS: KINDS,
    RESCUE_CEILING_M: RESCUE_CEILING_M,
    RESCUE_WINCH_CEILING_M: RESCUE_WINCH_CEILING_M,
    KERLON_TEAR_KG: KERLON_TEAR_KG,
    FALL_TABLE: FALL_TABLE,
    CAL: CAL,
    SITE: SITE,
    CONST: {
      avalanche: AV, rockfall: RF, nav: NAV, fall: FALLMULT, tent: TENT,
      seracDirectHit: SERAC_DIRECT_HIT, seracCutsRopes: SERAC_CUTS_ROPES,
      rockfallOutcome: ROCKFALL_OUTCOME, helmetReduction: HELMET_REDUCTION,
      heliMinVisibilityM: HELI_MIN_VISIBILITY_M, heliMaxCloudFrac: HELI_MAX_CLOUD_FRAC,
      headlampRadiusM: HEADLAMP_RADIUS_M,
      severity: SEVERITY, bands: BAND, pPerHourCap: P_PER_HOUR_CAP,
      civilTwilightDeg: CIVIL_TWILIGHT_DEG, refractionDeg: REFRACTION_DEG,
      minTearKg: MIN_TEAR_KG, avalancheCaughtLethal: AVALANCHE_CAUGHT_LETHAL,
      avalancheRunoutPivot: AVALANCHE_RUNOUT_PIVOT,
      creviceRopedCatch: CREVASSE_ROPED_CATCH, corniceTakesYou: CORNICE_TAKES_YOU,
      leadFall: {
        anchorPerH: LEAD_FALL_ANCHOR_PER_H, anchorSlopeDeg: LEAD_FALL_ANCHOR_SLOPE,
        mult: LEAD_FALL_MULT
      }
    },
    PROVENANCE: {
      sourced: [
        'route.json segments[].hazards per-hour base probabilities and serac_exposure',
        'serac is memoryless, no temperature or time-of-day correlation documented ' +
        '(weather_research 5c MODEL_RULE, grokipedia Bottleneck_(K2))',
        'avalanche peaks 12-36 h after the storm clears on the first sunny morning ' +
        '(weather_research 5a; 2016 Camp 3, ~2 m load, National Geographic)',
        'avalanche load anchors: >30 cm loads the high camps (2021), ~200 cm season-ending (2016)',
        'rockfall low 22:00-sunrise, rising sharply after sunrise, sustained through the day, ' +
        'worse in a dry season, plus a traffic term (weather_research 5b MODEL_RULE)',
        '18 July 2025 ~14:30 release, ABC-C1, fixed rope cut (route_research segment abc_c1)',
        'rescue ceiling 6300 m, winch 5000 m, no flying in cloud, landing pads required, ' +
        'two-ship policy (gear_research medical, UKClimbing)',
        '2008 was clear, calm and windless; 18 summits; some as late as 20:00; serac at ~20:30 ' +
        'cut every line; darkness by 20:30 (route_research 2008 sequence, weather_research 6)',
        '1986 Camp IV: 5 days zero visibility, over 160 km/h (44.4 m/s), 7 trapped, 5 died',
        'fall consequence per segment from route.json prose: Traverse unarrestable, Bottleneck ' +
        'rope-dependent, Shoulder arrestable',
        'Hilleberg Kerlon 1800/1200/1000 tear strengths 18/12/8 kg; no manufacturer publishes ' +
        'a numeric wind rating for any tent in the dossier',
        'site latitude/longitude parsed from route.json _meta.summit_coords'
      ],
      assumptions: [
        'A1 avalanche post-clearing peak magnitude x4.0 (timing sourced, magnitude not)',
        'A2 avalanche during-storm factor x1.2 and 120 h settling horizon',
        'A3 avalanche load curve shape between the sourced 0/30/200 cm anchors, and the 0.25 floor',
        'A4 avalanche night gate 0.2 and 35 deg strong-insolation reference elevation',
        'A5 rockfall night factor 0.05, 2 h dawn ramp, 1.6 peak at 14:30, night resumes 22:00',
        'A6 rockfall dryness factor 1.5 dry to 0.5 at 30 cm fresh',
        'A7 rockfall traffic term +0.12 per climber above, capped at +1.5',
        'A8 rockfall outcome shares 0.60/0.26/0.10/0.04 and a 35 % helmet reduction',
        'A9 per-segment fall arrestability and unprotected lethality table',
        'A10 fixed-rope catch 0.95, gear-failure backup catch 0.5, unclipped x6 (only where ' +
        'route.json says a line exists), darkness x3, queue +0.25/climber, ' +
        'cognition 1+2*(1-cognitionFactor)',
        'A11 lead-fall base rate: sourced 0.012/h Bottleneck rate scaled by slope, times 4',
        'A12 navigation base for unfixed segments other than the Shoulder: 0.012/h x 0.6',
        'A13 visibility-to-risk curve, 40 m headlamp radius, 500 m twilight cap, wind term',
        'A14 THE WHOLE OF tentSurvival(): tear strength to wind loading is an invention, ' +
        'calibrated to the 1986 Camp IV storm',
        'A15 helicopter go/no-go at 3000 m visibility and 0.7 cloud fraction; no wind limit modelled',
        'A16 Pakistan Standard Time UTC+5, equation of time neglected, 2008 DST +1 h noted',
        'A17 roped crevasse catch 0.97, unroped crevasse lethality 0.55',
        'A18 serac direct-hit 0.18 and rope-severing 0.25 given an icefall event, kept low ' +
        'because route.json rate reads as observed icefall, not full collapse',
        'A19 cornice takes-you-with-it 0.25 (no sourced dimensions exist at all)',
        'A20 runout modulation of avalanche lethality around the sourced one-in-four anchor',
        'A21 the severity scale itself (0 / 0.15 / 0.6 / 0.85 / 1.0) - ordinal markers, ' +
        'not measured quantities; no source grades K2 accidents on any scale',
        'A22 the outcome bands inside consequence(): avalanche serious band 0.25, at-camp ' +
        'factor 0.6, lethality clamp 0.05-0.6, p(slide cuts the rope) 0.5, fall critical ' +
        'band 0.35, unroped crevasse lethality 0.55, 2-6 h crevasse self-extraction, 1-6 h ' +
        'route-loss wandering, x1-x3 visibility multiplier on crevasse and cornice rates',
        'A13a second immobilising criterion (<=20 m visibility with >=25 m/s) beside the ' +
        'sourced 1986 pair, and the 15/30 m/s breakpoints of the navigation wind term',
        'A23 minimum tear strength 1 kg, so a zero-strength tent fails rather than becoming ' +
        'indestructible',
        'A24 tentSurvival altitude fallback = the calibration altitude (~8000 m) when the ' +
        'frozen 4-argument signature supplies none; flagged as altitudeAssumed in the result'
      ],
      correctedInReview: [
        'civil twilight had the observer horizon dip added to the published -6 deg ' +
        'illumination criterion, which contradicted the sourced "by 8:30 darkness had ' +
        'enveloped K2"; the dip belongs in the sunset threshold only',
        'the 2008 darkness assertion silently dropped the +1 h DST correction that the ' +
        'three assertions around it applied, which is what hid the twilight error',
        'airDensityKgM3 fell back to a scale-height exponential instead of West (1996)',
        'a tent spec with tear strength 0 or negative was indestructible',
        'tentSurvival assumed sea-level air density when called with the frozen ' +
        '4-argument signature, overstating Camp 4 destruction by about 19x',
        'the horizon-dip comment claimed 16 min of extra sunlight over the glacier; it is ' +
        '16 min over sea level and about 4 min over Base Camp'
      ],
      newlySourced: [
        'avalanche lethality 0.25 given that a slide catches you: 18 July 2025, four caught, ' +
        'one killed (previously and wrongly taken as the segment fall lethality)'
      ],
      notModelled: [
        'any temperature or time-of-day cue on serac collapse (sourced as undocumented)',
        'death by hypothermia, frostbite, exhaustion, HACE or HAPE (K2.Atmos owns those)',
        'cornice geometry (no sourced locations or dimensions exist)',
        'crevasse widths, depths or a mapped field (recorded as unknown)',
        'an avalanche danger scale (no Karakoram forecast service exists)',
        'a helicopter wind limit (no sourced figure; the cloud veto already covers it)',
        'fixed-rope diameter and strength (unpublished; gear_failure stays an opaque rate)',
        'serac size effects (the only dimensional estimate is an eyeball one and the ' +
        'post-2008 geometry is explicitly unknown)',
        'icefall on segments where route.json gives no serac base rate'
      ]
    }
  };

})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
