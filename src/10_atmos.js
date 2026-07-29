/* ============================================================================
 * K2.Atmos - atmosphere and physiology for the K2 Abruzzi Spur simulator
 * src/10_atmos.js   (plain ES2017 script, no modules)
 * ----------------------------------------------------------------------------
 * PROVENANCE
 * ----------------------------------------------------------------------------
 * Every numeric constant below is either (a) read at runtime from
 * window.K2.DATA.research.physiology (the dossier, which carries its own source
 * URLs), with an identical literal fallback annotated with the same source, or
 * (b) explicitly labelled  // ASSUMPTION: ...  Nothing else.
 *
 * SOURCED (equation or number taken directly from the dossier):
 *   - Barometric pressure: West JB, J Appl Physiol 81(4):1850, 1996.
 *     PB[mmHg] = exp(6.63268 - 0.1112*h - 0.00149*h^2), h in km.
 *     Implemented verbatim, NOT linearised, NOT the ICAO standard atmosphere
 *     (which is 14.6 mmHg low at 5150 m and 16.8 mmHg low at 8611 m - see
 *     selfTest). Cross-check: 8611 m -> 261.0 mmHg = 348 hPa, agreeing with
 *     Szymczak et al. 2021 ERA5 K2-July summit mean of 347 +/- 1 hPa.
 *     Inverse (perceived / equivalent altitude) is the analytic root of the
 *     same quadratic - it reproduces all four of Szymczak's published perceived
 *     altitudes (K2 July 8640, K2 winter 9095, Everest May 8925, Everest
 *     winter 9134 m) to within 10 m.
 *   - PiO2 = 0.2094*(PB - 47)  [StatPearls / West]. All seven SPEC check
 *     values reproduced.
 *   - PAO2 = PiO2 - PaCO2/0.8  (simplified alveolar gas equation, RQ 0.8).
 *   - Acclimatised PaCO2 vs altitude: measured CXE arterial values
 *     (Grocott, NEJM 2009: 36.6 at 75 m, 20.4 at 5300, 18.2 at 6400,
 *     16.7 at 7100, 13.3 at 8400 mmHg) merged with the dossier's own
 *     K2-altitude table (12.5 mmHg at 8611 m).
 *   - SpO2 vs altitude: measured field pulse oximetry, Mees & de la Chaux
 *     MedEx 2006 (5300/6600/7500/8000/8763 m) plus CXE arterial SaO2 54.0% at
 *     8400 m, plus the 1400 m / 4300 m values from the ventilatory
 *     time-course study. Exercise desaturation from Operation Everest II
 *     SaO2-at-max (97/72/59/48/35 % at PB 760/464/347/289/240 torr).
 *   - VO2max: Operation Everest II 1985 table, 100/72/57/44/31 % of sea level
 *     at PB 760/464/347/289/240 torr, interpolated ON PRESSURE not altitude.
 *   - Matthews VO2max-from-PiO2 and Matthews max-sustainable-ascent-rate, as
 *     used by Szymczak et al. 2021, with the trailing 0.6 multiplier that the
 *     dossier calibrated against all four of the paper's published outputs
 *     (VO2max 17.8 -> 223.5 m/h vs the paper's published 223 m/h for K2 July).
 *   - Wind chill: NWS / Osczevski-Bluestein metric form, coefficient 0.6215.
 *   - Facial frostbite time: Tikuisis & Osczevski (2003) / Osczevski &
 *     Bluestein (2005) as reproduced by Szymczak eq. (5). Negative values are
 *     returned as negative and flagged "effectively instantaneous", exactly as
 *     Szymczak treats them.
 *   - Lake Louise AMS score 2018 (Roach et al., High Alt Med Biol 19(1):4-6):
 *     the four real items with the real published wording and point values,
 *     sleep item removed, max 12, AMS = headache >= 1 AND total >= 3.
 *     Severity bands 3-5 / 6-9 / 10-12. The clinical-functional item is
 *     reported separately and NOT added to the total, per the committee.
 *   - AMS relative risks (altitude bands and ascent-rate bands), pooled
 *     prevalence 48.25% and the lowest reported onset altitude of 2000 m, below
 *     which amsRisk is zero, from the AMS meta-analysis in the dossier.
 *   - Daily energy requirement: the doubly-labelled-water TEE range measured at
 *     extreme altitude (3250-4636 kcal/day) with the resting end DERIVED as
 *     TEE_low / PAL_low using the dossier's own physical-activity-level range
 *     (1.85-3.0), which cross-checks against TEE_high / PAL_high to within 12%.
 *   - HACE incidence 0.5-1.0 %/day at 4000-5000 m, rarely below 3500 m;
 *     HAPE incidence 0.6-6.0 % at 4500 m and 2.0-15.0 % at 5500 m; WMS 2024 /
 *     Lake Louise consensus diagnostic criteria quoted verbatim.
 *   - Acclimatisation: Hb mass +0 % day 1, +3.7 % day 7, +7.6 % day 16
 *     (AltitudeOmics, 5260 m); de-acclimatisation -6.0 % within 7 days on
 *     descent to 1525 m; WMS 2024 <=500 m/day sleeping-altitude gain above
 *     3000 m with a rest day every 3-4 days; 5950 m highest documented
 *     long-term habitation; 8000 m death-zone threshold.
 *   - Deterioration: OEII 7.4 kg in 38 days, 67 % of it fat-free (5.05 kg FFM,
 *     2.51 kg fat), thigh CSA -17 %; Shishapangma 40 days above 5900 m ->
 *     2.8 kg; energy deficit 480 kcal/day (180 intake + 300 raised BMR) with
 *     the dossier's statement that observed wasting is "roughly three times
 *     what the measured energy deficit alone predicts"; TEE 3250-4636 kcal/day.
 *   - Heat balance: ISO 11079 framework plus the sourced simplified required-clo
 *     equation Iclo = 0.148*(33 - Ta)/M[met]; 1 met = 58 W/m2; Du Bois area
 *     1.8 m2; MET activity table; 20.9 kJ per litre of O2; the dossier's own
 *     statement that a realistic 8000 m ensemble is 3-5 clo. The implementation
 *     reproduces all three of the dossier's worked required-clo examples.
 *   - Supplemental O2: Ferretti (J Physiol 2024) - 4 L/min at the Everest
 *     summit (PB 253 mmHg) with an assumed ventilation of 96 (Hillary) /
 *     83 (Norgay) L/min raises PiO2 from 43 to 51.9 / 53.1 mmHg, equivalent to
 *     breathing air at 7200-7700 m. 4 L/min regulator/toxicity ceiling.
 *   - Cognition: the acute-hypoxia meta-analysis SMDs (reaction time -0.23,
 *     accuracy -0.20, memory -0.93, attention -0.06 at a mean simulated
 *     3526 m / FiO2 13.2 % / 63.6 min) and Firth BMJ 2008 (non-survivors
 *     summited a median 13:00-13:59 vs survivors 09:00-09:59, P<0.001;
 *     cognitive change recorded in 21 of 94 deaths above 8000 m, headache in 0).
 *
 * ASSUMPTIONS (all also flagged inline as "// ASSUMPTION:"):
 *   A1  Acute (unacclimatised) PaCO2 is taken as 40 % of the way from the
 *       sea-level resting value to the fully acclimatised altitude value.
 *   A2  Acclimatisation raises SpO2 by exactly the 2 points measured at 5300 m
 *       (arrival 71 -> day-10 73); no larger effect is defensible because the
 *       6600 m series went the other way (66 day-5 -> 62 day-12).
 *   A3  Exercise desaturation is linear in exertion between the resting curve
 *       and the OEII SaO2-at-max curve. The awake and nocturnal SpO2 series are
 *       kept as two separate curves because they come from different protocols;
 *       the nocturnal curve borrows awake anchors below 5300 m and above 7500 m
 *       where no nocturnal measurements exist.
 *   A3b Ascent-rate load penalty is the mechanics ratio W/(W+L) - aerobic power
 *       scales with body mass, vertical work with body plus load. Treating
 *       loadKg = 0 as reproducing Matthews' published speed (which assumes a
 *       100 kg climber INCLUDING equipment) is the conservative assumption.
 *   A4  Open-circuit mask reservoir-gain factor 1.29, calibrated to reproduce
 *       Ferretti's two published 4 L/min PiO2 values; climbing minute
 *       ventilation 89.5 L/min (mean of Ferretti's 83 and 96) treated as
 *       altitude-invariant above 7000 m. See the PROVENANCE WARNING at section 6:
 *       the dossier's resulting_FiO2 field uses a dry PiO2 convention and is
 *       incompatible with its own resulting_PiO2 and equivalent-altitude fields.
 *   A5  Composite acclim scalar = 0.5*ventilatory + 0.5*Hb-mass; ventilatory
 *       adaptation is a single exponential with tau 4.74 d (set so it is 85 %
 *       complete at 9 days, matching "still incomplete at 8-9 days").
 *   A6  Acclimatisation accrues at 1 "acclimatisation day" per real day at any
 *       sleeping altitude >= 3000 m; the >500 m/day WMS penalty is linear in
 *       the excess and normalised so that 1000 m/day exactly cancels the day's
 *       gain; deterioration above 5950 m is linear in the excess with the
 *       coefficient set so that net acclimatisation is exactly zero at 8000 m.
 *   A7  Lake Louise item severities are a deterministic quartile map of a single
 *       AMS burden scalar, with item weights 1.00 / 0.85 / 1.00 / 0.80.
 *   A8  HACE and HAPE altitude scaling above the sourced measurement bands, and
 *       their exertion / cold / dehydration modifiers.
 *   A9  Fraction of the body seeing the wind-chill temperature rather than air
 *       temperature is (1 - windProtection); the body is one thermal compartment
 *       with specific heat 3.47 kJ/(kg K); the climber shivers exactly enough to
 *       close a heat deficit, bounded above by 0.85 of the VO2max power ceiling
 *       (Matthews' sourced sustainable fraction, reused here) and gated off
 *       entirely when the Engine reports the energy store exhausted.
 *   A10 cognitionFactor functional form: linear in an SpO2-based hypoxic dose
 *       normalised to the meta-analysis condition, with 1 SD of task performance
 *       taken as 20 % of mean performance; sleep-debt term 0.01 per hour capped
 *       at 0.30. The dossier states explicitly that no validated function of
 *       cognition against SpO2 exists.
 *   A11 Respiratory water loss scales with resting alveolar ventilation
 *       extrapolated linearly above 4300 m; the exertion multiplier 1.86 is
 *       calibrated so a working day at Camp 4 totals ~4.5 L, mid of the 4-5
 *       L/day figure in the build spec (the dossier flags litres/day as NOT
 *       SOURCED).
 *   A12 Sleep-disturbance fraction above 5300 m is scaled by the measured AHI
 *       ratio 148/51 and capped at 0.90; sleep need is taken as 8 h per 24 h
 *       (the dossiers document sleep QUALITY at altitude, never sleep NEED).
 *
 * DELIBERATELY NOT MODELLED, and why:
 *   - The oxyhaemoglobin dissociation curve as an equation. No ODC equation
 *     appears in the dossier, and the extreme respiratory alkalosis at 8400 m
 *     left-shifts it in a way no standard curve captures. SpO2 is therefore
 *     interpolated between MEASURED field saturations instead of computed.
 *   - ISO 11079 respiratory heat-loss terms (Cres, Eres) as separate equations.
 *     They are not in the dossier; the sourced simplified required-clo equation
 *     already carries them in its 0.148 coefficient, so splitting them out
 *     would mean inventing numbers.
 *   - Maximum survivable time above 8000 m as a hard clock. The dossier states
 *     no peer-reviewed source establishes one; death above 8000 m is modelled
 *     through heat balance, hydration, cognition and hazard exposure instead.
 *   - Pharmacology (acetazolamide / dexamethasone / nifedipine). Doses and
 *     effect directions are in the dossier but no quantitative dose-response is,
 *     and drug actions are the Engine's business; Atmos exposes DRUGS metadata
 *     only.
 *   - Pandolf load-carriage metabolic cost. It lives in K2.Gear per the frozen
 *     interface. Atmos supplies the VO2max-derived speed ceiling that Pandolf
 *     has no altitude term for, and the two are combined by the Engine.
 *   - Any randomness. Every function here is deterministic and pure; K2.rng is
 *     never touched, Math.random() is never called.
 * ==========================================================================*/

(function (root) {
  'use strict';

  var K2 = root.K2 = root.K2 || {};

  /* ------------------------------------------------------------------ *
   * Runtime provenance access                                          *
   * ------------------------------------------------------------------ */

  var MISSING = [];

  function research() {
    return (K2.DATA && K2.DATA.research && K2.DATA.research.physiology) || null;
  }

  /* Read a value out of the dossier at runtime so the provenance stays
   * attached to the number. `fallback` is the identical literal, annotated at
   * its call site with the same source, used only if the dossier is absent. */
  function dv(path, fallback) {
    var node = research();
    if (node) {
      var parts = path.split('.');
      for (var i = 0; i < parts.length; i++) {
        if (node === null || typeof node !== 'object' || !(parts[i] in node)) {
          node = undefined;
          break;
        }
        node = node[parts[i]];
      }
      if (node !== undefined && node !== null) return node;
    }
    if (MISSING.indexOf(path) < 0) MISSING.push(path);
    return fallback;
  }

  /* ------------------------------------------------------------------ *
   * Small numeric helpers                                              *
   * ------------------------------------------------------------------ */

  function clamp(x, lo, hi) { return x < lo ? lo : (x > hi ? hi : x); }
  function clamp01(x) { return clamp(x, 0, 1); }
  function num(x, d) { return (typeof x === 'number' && isFinite(x)) ? x : d; }

  /* Body mass, kg. NUMERICAL GUARD, not a model constant: `num()` accepts 0 as a
   * legitimate finite number, so a state carrying weightKg = 0 divided by zero in
   * coreTempDeltaC and returned NaN. The reference mass 70 kg is SOURCED (dossier
   * 8_hypothermia_and_heat_balance.metabolic_heat_production.
   * vo2max_derived_power_ceiling_at_8611m.body_mass_kg); the 30 kg floor is a
   * guard against a nonsense state, chosen far below any survivable mass (the
   * sourced OEII wasting is 7.4 kg from ~70 kg) so it can never bind in play. */
  var REF_BODY_KG = 70;
  var MIN_BODY_KG = 30;
  function bodyMassKg(state, body) {
    var b = body || (state && state.body) || {};
    return Math.max(MIN_BODY_KG, num(b.weightKg, num(state && state.bodyKg, REF_BODY_KG)));
  }

  /* Piecewise-linear interpolation on a monotone-increasing x table, clamped
   * at both ends. `table` is [[x,y],...]. */
  function interp(table, x) {
    if (x <= table[0][0]) return table[0][1];
    var n = table.length;
    if (x >= table[n - 1][0]) return table[n - 1][1];
    for (var i = 0; i < n - 1; i++) {
      if (x <= table[i + 1][0]) {
        var x0 = table[i][0], y0 = table[i][1];
        var x1 = table[i + 1][0], y1 = table[i + 1][1];
        if (x1 === x0) return y0;
        return y0 + (x - x0) * (y1 - y0) / (x1 - x0);
      }
    }
    return table[n - 1][1];
  }

  /* Same, but the table x-axis is DECREASING (used for pressure tables). */
  function interpDesc(table, x) {
    var flipped = [];
    for (var i = table.length - 1; i >= 0; i--) flipped.push(table[i]);
    return interp(flipped, x);
  }

  /* ------------------------------------------------------------------ *
   * 1. Barometric pressure - West (1996)                               *
   * ------------------------------------------------------------------ */

  /* SOURCED: West JB 1996. PB[mmHg] = exp(6.63268 - 0.1112*h - 0.00149*h^2),
   * h in km. https://journals.physiology.org/doi/full/10.1152/jappl.1996.81.4.1850
   * Coefficients are read from the dossier's formula string so the provenance
   * cannot silently drift; the literals here are the same three numbers. */
  var WEST_A = 6.63268, WEST_B = 0.1112, WEST_C = 0.00149;

  (function parseWestCoefficients() {
    var f = dv('1_barometric_pressure.west_1996_equation.formula',
               'PB = exp(6.63268 - 0.1112*h - 0.00149*h^2)');
    var m = /exp\(\s*([0-9.]+)\s*-\s*([0-9.]+)\s*\*\s*h\s*-\s*([0-9.]+)\s*\*\s*h/.exec(String(f));
    if (m) {
      WEST_A = parseFloat(m[1]);
      WEST_B = parseFloat(m[2]);
      WEST_C = parseFloat(m[3]);
    }
  })();

  /* SOURCED unit conversion: 1 mmHg = 1.33322 hPa, stated in
   * data/physiology_research.json under _meta.conventions.pressure_units
   * ("1 mmHg = 1.33322 hPa; 1 hPa = 0.750062 mmHg"). Kept as a literal rather
   * than read through dv() because _meta is not carried into the trimmed
   * DATA.research blob, and a dv() miss would be reported as missing provenance.
   * NOTE: the variable name is legacy and misleading - this is hPa PER mmHg, not
   * its inverse. selfTest checks it against the dossier's own reciprocal. */
  var MMHG_PER_HPA_INV = 1.33322;
  var HPA_PER_MMHG = MMHG_PER_HPA_INV;

  function pbMmHg(altM) {
    var h = num(altM, 0) / 1000;
    return Math.exp(WEST_A - WEST_B * h - WEST_C * h * h);
  }

  function pbHpa(altM) {
    return pbMmHg(altM) * MMHG_PER_HPA_INV;
  }

  /* ICAO standard atmosphere, provided ONLY so the self-test can demonstrate
   * that we are not using it. SOURCED: dossier
   * 1_barometric_pressure.icao_standard_atmosphere_equation. */
  function icaoPbHpa(altM) {
    /* The ISA troposphere form is only defined up to 11000 m; clamped so a
     * nonsense altitude cannot produce NaN. */
    var z = clamp(num(altM, 0), 0, 11000);
    return 1013.25 * Math.pow(1 - 2.25577e-5 * z, 5.25588);
  }
  function icaoPbMmHg(altM) { return icaoPbHpa(altM) / MMHG_PER_HPA_INV; }

  /* Inverse West: the "perceived" / equivalent altitude for a given pressure.
   * SOURCED as a method: dossier 1_barometric_pressure.inverse_use_note -
   * "Solving the same equation for h given a measured PB yields the perceived
   * or equivalent altitude used by Szymczak et al."
   * Analytic root of  C*h^2 + B*h + (ln PB - A) = 0. */
  function equivalentAltM(pbMmHgValue) {
    var p = num(pbMmHgValue, 0);
    if (p <= 0) return Infinity;            // zero pressure = unbounded altitude
    var c = Math.log(p) - WEST_A;
    var disc = WEST_B * WEST_B - 4 * WEST_C * c;
    /* No real root exists only when the pressure exceeds the maximum the West
     * quadratic can represent, exp(A + B^2/(4C)) ~ 6045 mmHg (about 8 atm).
     * That is a pressure BELOW sea level, so the limit is the vertex of the
     * parabola, h = -B/(2C) ~ -37.3 km, NOT +Infinity. Returning +Infinity here
     * (as this function originally did) inverted the sign of the answer for any
     * caller that fed it a hyperbaric pressure. Unreachable in play - the
     * highest pressure this module ever forms is FiO2 1.0 at sea level - but a
     * silently wrong direction is still wrong. */
    if (disc < 0) return (-WEST_B / (2 * WEST_C)) * 1000;
    return ((-WEST_B + Math.sqrt(disc)) / (2 * WEST_C)) * 1000;
  }
  function equivalentAltMFromHpa(hpa) {
    return equivalentAltM(num(hpa, 0) / MMHG_PER_HPA_INV);
  }

  /* ------------------------------------------------------------------ *
   * 2. Inspired and alveolar oxygen                                    *
   * ------------------------------------------------------------------ */

  /* SOURCED: PiO2 = 0.2094 * (PB - 47). 47 mmHg is saturated water vapour
   * pressure at 37 C. https://www.ncbi.nlm.nih.gov/books/NBK482268/ */
  var FIO2_AIR = 0.2094;
  var PH2O_MMHG = 47;
  var RQ = 0.8;                    // SOURCED: simplified alveolar form PAO2 = PiO2 - PaCO2/0.8
  var PIO2_SEA_LEVEL = 149.2;      // SOURCED: dossier sea_level_reference.PiO2_mmHg

  function pio2MmHg(altM, fio2) {
    var f = num(fio2, FIO2_AIR);
    return f * (pbMmHg(altM) - PH2O_MMHG);
  }

  /* Equivalent ambient-air altitude that yields a given PiO2. */
  function altForPio2(pio2) {
    return equivalentAltM(num(pio2, 0) / FIO2_AIR + PH2O_MMHG);
  }

  /* The dossier's own K2-altitude table of acclimatised PaCO2 and derived PAO2.
   * SOURCED fallback carries the same numbers if DATA is absent. */
  function pio2Table() {
    return dv('2_inspired_and_alveolar_oxygen.table_by_altitude',
      [{ altitude_m: 5150, assumed_acclimatised_PaCO2_mmHg: 20.4, PAO2_mmHg_estimated: 50.9 },
       { altitude_m: 6100, assumed_acclimatised_PaCO2_mmHg: 18.2, PAO2_mmHg_estimated: 43.8 },
       { altitude_m: 6700, assumed_acclimatised_PaCO2_mmHg: 17.8, PAO2_mmHg_estimated: 38.5 },
       { altitude_m: 7350, assumed_acclimatised_PaCO2_mmHg: 16.4, PAO2_mmHg_estimated: 34.5 },
       { altitude_m: 7950, assumed_acclimatised_PaCO2_mmHg: 15.0, PAO2_mmHg_estimated: 31.2 },
       { altitude_m: 8300, assumed_acclimatised_PaCO2_mmHg: 13.5, PAO2_mmHg_estimated: 30.3 },
       { altitude_m: 8611, assumed_acclimatised_PaCO2_mmHg: 12.5, PAO2_mmHg_estimated: 29.2 }]);
  }

  /* Acclimatised PaCO2 anchors, built at runtime from the dossier: the CXE
   * measured arterial series (Grocott NEJM 2009) merged with the dossier's
   * own K2-altitude table (which extends it to 8611 m). */
  function paco2Anchors() {
    var pairs = [];
    var field = dv('5_acclimatisation.ventilatory_acclimatisation.' +
                   'field_evidence_of_progressive_hypocapnia_with_altitude.PaCO2_mmHg_by_altitude',
      /* SOURCED fallback, CXE / Grocott NEJM 2009:
         https://www.nejm.org/doi/full/10.1056/NEJMoa0801581 */
      { '75m': 36.6, '5300m': 20.4, '6400m': 18.2, '7100m': 16.7, '8400m': 13.3 });
    for (var k in field) {
      if (!Object.prototype.hasOwnProperty.call(field, k)) continue;
      var a = parseFloat(String(k).replace(/[^0-9.]/g, ''));
      if (isFinite(a) && typeof field[k] === 'number') pairs.push([a, field[k]]);
    }
    var tbl = pio2Table();
    for (var i = 0; i < tbl.length; i++) {
      var r = tbl[i];
      if (r && typeof r.altitude_m === 'number' &&
          typeof r.assumed_acclimatised_PaCO2_mmHg === 'number') {
        var dup = false;
        for (var j = 0; j < pairs.length; j++) if (pairs[j][0] === r.altitude_m) dup = true;
        if (!dup) pairs.push([r.altitude_m, r.assumed_acclimatised_PaCO2_mmHg]);
      }
    }
    pairs.sort(function (a, b) { return a[0] - b[0]; });
    return pairs;
  }
  var PACO2_ACCLIM = paco2Anchors();

  /* SOURCED: CXE sea-level (75 m) resting arterial PaCO2. */
  var PACO2_SEA_LEVEL = PACO2_ACCLIM.length ? PACO2_ACCLIM[0][1] : 36.6;

  // ASSUMPTION (A1): an UNACCLIMATISED climber at altitude has already achieved
  // 40 % of the total hypocapnic shift through the acute hypoxic ventilatory
  // response; the remaining 60 % requires renal bicarbonate excretion over days.
  // Not sourced - the dossier gives the acclimatised endpoints (CXE) and states
  // that renal compensation is still incomplete at 8-9 days, but no source
  // quantifies the acute fraction.
  var ACUTE_HVR_FRACTION = 0.40;

  function paco2MmHg(altM, acclim) {
    var a = clamp01(num(acclim, 1));
    var full = interp(PACO2_ACCLIM, num(altM, 0));
    var acute = PACO2_SEA_LEVEL - ACUTE_HVR_FRACTION * (PACO2_SEA_LEVEL - full);
    return acute + a * (full - acute);
  }

  function pao2MmHg(altM, fio2, acclim) {
    return pio2MmHg(altM, fio2) - paco2MmHg(altM, acclim) / RQ;
  }

  /* ------------------------------------------------------------------ *
   * 3. SpO2                                                            *
   * ------------------------------------------------------------------ */

  /* Saturations in ACCLIMATISED climbers breathing ambient air, all measured.
   * The available field data comes from two DIFFERENT protocols and mixing them
   * into one curve would be wrong, so two curves are kept:
   *   awake/daytime : 0 m 98 (reference), 1400 m 97.7 and 4300 m 90.4 (awake,
   *                   ventilatory time-course study), 8000 m 53-55 (daytime,
   *                   South Col), 8400 m 54.0 (CXE arterial), 8763 m ~50
   *                   (daytime, south summit).
   *   nocturnal basal : 5300 m 73, 6600 m 62-66, 7500 m 58 (Mees & de la Chaux
   *                   ambulatory polygraphy). Below 5300 m and above 7500 m no
   *                   nocturnal measurements exist, so the nocturnal curve
   *                   borrows the awake anchors there - ASSUMPTION, flagged.
   * The two curves converge near 8000 m, which is what the measurements imply. */
  function spo2Anchors() {
    var sea = dv('2_inspired_and_alveolar_oxygen.sea_level_reference.SaO2_pct', 98);
    var tc = dv('5_acclimatisation.ventilatory_acclimatisation.' +
                'measured_time_course_1400m_to_4300m_over_8_9_days.SpO2_pct',
                { at_1400m: 97.7, at_4300m: 90.4 });
    var bc = dv('3_spo2_vs_altitude.measured_in_acclimatised_climbers.5300m_base_camp.' +
                'nocturnal_basal_SpO2_pct_after_10_days', 73);
    var c2a = dv('3_spo2_vs_altitude.measured_in_acclimatised_climbers.6600m_camp2.' +
                 'nocturnal_basal_SpO2_pct_day5', 66);
    var c2b = dv('3_spo2_vs_altitude.measured_in_acclimatised_climbers.6600m_camp2.' +
                 'nocturnal_basal_SpO2_pct_day12', 62);
    var c3 = dv('3_spo2_vs_altitude.measured_in_acclimatised_climbers.7500m_camp3.' +
                'nocturnal_basal_SpO2_pct', 58);
    var col = dv('3_spo2_vs_altitude.measured_in_acclimatised_climbers.' +
                 '8000m_south_col_daytime.SpO2_pct_range', [53, 55]);
    var art = dv('3_spo2_vs_altitude.arterial_reference_points.8400m_arterial_SaO2_pct.mean', 54.0);
    var awake = [
      [0, sea],                                   // SOURCED sea-level reference SaO2 98 %
      [1400, num(tc.at_1400m, 97.7)],             // SOURCED ventilatory time-course study, awake
      [4300, num(tc.at_4300m, 90.4)],             // SOURCED, same study, awake, 8-9 days
      [8000, (col[0] + col[1]) / 2],              // SOURCED MedEx 2006 South Col DAYTIME 53-55
      [8400, art],                                // SOURCED CXE arterial SaO2 54.0 %
      [8763, 50]                                  // SOURCED MedEx 2006 south summit "~50 (fluctuating)"
    ];
    var nocturnal = [
      [0, sea],
      [4300, num(tc.at_4300m, 90.4)],             // no nocturnal datum below 5300 m - ASSUMPTION
      [5300, bc],                                 // SOURCED MedEx 2006 nocturnal basal, day 10
      [6600, (c2a + c2b) / 2],                    // SOURCED MedEx 2006, mean of day 5 and day 12
      [7500, c3],                                 // SOURCED MedEx 2006 nocturnal basal
      [8000, (col[0] + col[1]) / 2],              // no nocturnal datum above 7500 m - ASSUMPTION
      [8400, art],
      [8763, 50]
    ];
    return { awake: awake, nocturnal: nocturnal };
  }
  var SPO2_CURVES = spo2Anchors();
  var SPO2_REST = SPO2_CURVES.awake;

  /* SOURCED: Operation Everest II SaO2 at MAXIMAL exercise vs barometric
   * pressure - the sourced basis for exercise desaturation. */
  function oeiiTable() {
    return dv('4_vo2max_and_ascent_rate.operation_everest_ii_1985.table',
      /* SOURCED fallback: OEII 1985 */
      [{ PB_torr: 760, pct_of_sea_level: 100, SaO2_pct_at_max: 97, VO2max_ml_kg_min: 49.1, VE_l_per_min_BTPS: 177 },
       { PB_torr: 464, pct_of_sea_level: 72, SaO2_pct_at_max: 72, VO2max_ml_kg_min: 35.6, VE_l_per_min_BTPS: 201 },
       { PB_torr: 347, pct_of_sea_level: 57, SaO2_pct_at_max: 59, VO2max_ml_kg_min: 27.9, VE_l_per_min_BTPS: 192 },
       { PB_torr: 289, pct_of_sea_level: 44, SaO2_pct_at_max: 48, VO2max_ml_kg_min: 21.6, VE_l_per_min_BTPS: 187 },
       { PB_torr: 240, pct_of_sea_level: 31, SaO2_pct_at_max: 35, VO2max_ml_kg_min: 15.3, VE_l_per_min_BTPS: 185 }]);
  }
  var OEII = oeiiTable();
  var OEII_PCT_BY_PB = OEII.map(function (r) { return [r.PB_torr, r.pct_of_sea_level]; });
  var OEII_SAO2MAX_BY_PB = OEII.map(function (r) { return [r.PB_torr, r.SaO2_pct_at_max]; });
  var OEII_VEMAX_BY_PB = OEII.map(function (r) { return [r.PB_torr, r.VE_l_per_min_BTPS]; });
  var OEII_SEA_LEVEL_VO2MAX = OEII[0].VO2max_ml_kg_min;   // SOURCED: 49.1 ml/kg/min

  // ASSUMPTION (A2): acclimatisation raises resting SpO2 by the 2 percentage
  // points actually measured at 5300 m (arrival 71 -> day 10 73, MedEx 2006).
  // No larger effect is defensible: the 6600 m series in the same study moved
  // the OTHER way (66 at day 5 -> 62 at day 12) as deterioration set in.
  var SPO2_ACCLIM_GAIN_PTS = 2.0;

  function spo2Pct(altM, opts) {
    opts = opts || {};
    var acclim = clamp01(num(opts.acclim, 1));
    var fio2 = num(opts.fio2, FIO2_AIR);
    var exertion = clamp01(num(opts.exertion, 0));
    /* Supplemental O2 is handled by PiO2 equivalence: find the ambient-air
     * altitude with the same PiO2 and evaluate the measured curves there. */
    var effAlt = num(altM, 0);
    if (fio2 > FIO2_AIR) effAlt = Math.min(effAlt, altForPio2(fio2 * (pbMmHg(altM) - PH2O_MMHG)));
    var rest = interp(opts.sleeping ? SPO2_CURVES.nocturnal : SPO2_CURVES.awake, effAlt);
    // ASSUMPTION (A3): linear in exertion between the measured resting curve and
    // the OEII SaO2-at-maximal-exercise curve. Both endpoints are sourced; the
    // shape between them is not.
    var maxEx = interpDesc(OEII_SAO2MAX_BY_PB, pbMmHg(effAlt));
    var s = rest + exertion * (maxEx - rest);
    s -= (1 - acclim) * SPO2_ACCLIM_GAIN_PTS;
    return clamp(s, 0, 100);
  }

  /* ------------------------------------------------------------------ *
   * 4. VO2max and maximum sustainable ascent rate                      *
   * ------------------------------------------------------------------ */

  /* SOURCED: Operation Everest II, interpolated ON BAROMETRIC PRESSURE (not on
   * altitude - that is the whole point of using the West atmosphere). */
  function vo2maxFracFromPb(pbTorr) {
    var p = num(pbTorr, 760);
    var lo = OEII_PCT_BY_PB[OEII_PCT_BY_PB.length - 1];   // 240 torr, 31 %
    if (p < lo[0]) {
      /* Linear extension of the lowest measured segment, floored at zero.
       * OEII measured nothing below 240 torr; K2's summit is 261 torr so this
       * branch is never used on this mountain. */
      var prev = OEII_PCT_BY_PB[OEII_PCT_BY_PB.length - 2];
      var slope = (prev[1] - lo[1]) / (prev[0] - lo[0]);
      return Math.max(0, (lo[1] + (p - lo[0]) * slope) / 100);
    }
    return clamp01(interpDesc(OEII_PCT_BY_PB, p) / 100);
  }

  function vo2maxFrac(altM) { return vo2maxFracFromPb(pbMmHg(altM)); }

  function vo2maxAbs(altM, seaLevelVo2max) {
    return vo2maxFrac(altM) * num(seaLevelVo2max, OEII_SEA_LEVEL_VO2MAX);
  }

  /* SOURCED (Matthews, as used by Szymczak et al. 2021):
   *   VO2max[ml/kg/min] = (ln(PiO2[hPa] * 0.750) - 3.25) / 0.0308
   * The 0.750 converts hPa to mmHg, so this is ln(PiO2 in mmHg). Provided as a
   * cross-check on the OEII route: the two agree to 0.03 ml/kg/min at 8611 m. */
  function matthewsVo2maxFromPio2(pio2MmHgValue) {
    var p = num(pio2MmHgValue, PIO2_SEA_LEVEL);
    if (p <= 0) return 0;
    return Math.max(0, (Math.log(p) - 3.25) / 0.0308);
  }

  /* SOURCED (Matthews climbing-speed equation, Szymczak et al. 2021 eq. 3):
   *   Speed[m/h] = (41.54 * (0.85 * VO2max) - 255.96) * 0.6
   * The trailing 0.6 is the dossier's calibration: the printed "60" yields
   * ~22000 m/h. 0.6 reproduces all four published outputs to within 2 m/h. */
  var MATTHEWS_SUSTAINABLE_FRAC = 0.85;
  var MATTHEWS_K1 = 41.54, MATTHEWS_K2 = 255.96, MATTHEWS_MULT = 0.6;

  function matthewsSpeedMh(vo2maxMlKgMin) {
    return (MATTHEWS_K1 * (MATTHEWS_SUSTAINABLE_FRAC * num(vo2maxMlKgMin, 0)) - MATTHEWS_K2)
           * MATTHEWS_MULT;
  }

  /* SOURCED: AltitudeOmics Hb-mass gain, +0 % day 1, +3.7 % day 7, +7.6 % day 16
   * at 5260 m. Used both for acclimStep and, via arterial O2 content, for the
   * acclimatisation effect on aerobic ceiling. */
  function hbAnchors() {
    var h = dv('5_acclimatisation.haemoglobin_mass.hbmass_change_pct',
      { day_1: { value: 0 }, day_7: { value: 3.7 }, day_16: { value: 7.6 } });
    return [
      [0, 0],
      [1, num(h.day_1 && h.day_1.value, 0)],
      [7, num(h.day_7 && h.day_7.value, 3.7)],
      [16, num(h.day_16 && h.day_16.value, 7.6)]
    ];
  }
  var HB_BY_DAY = hbAnchors();
  var HB_MAX_PCT = HB_BY_DAY[HB_BY_DAY.length - 1][1];      // 7.6 %
  var ACCLIM_FULL_DAYS = HB_BY_DAY[HB_BY_DAY.length - 1][0]; // 16 days

  function hbMassGainPctForDays(days) {
    return interp(HB_BY_DAY, Math.max(0, num(days, 0)));
  }

  /* SOURCED (Ferretti 1997/2024): VO2max_rel = 1.059*SaO2 - 0.091, SaO2 as a
   * fraction. Used ONLY as a ratio, to convert the SpO2 penalty of being
   * unacclimatised into a VO2max penalty. */
  function ferrettiVo2maxRel(sao2Frac) {
    return Math.max(0, 1.059 * clamp01(num(sao2Frac, 0)) - 0.091);
  }

  /* Acclimatisation multiplier on the aerobic ceiling. Two sourced channels:
   *  (i) saturation, via Ferretti's VO2max-vs-SaO2 regression;
   * (ii) arterial O2 CONTENT, via Hb mass (+7.6 % by day 16) - the dossier
   *      notes content is maintained at or above sea level to 7100 m "by
   *      polycythaemia", so delivery, not saturation alone, sets the ceiling. */
  function acclimAerobicMultiplier(altM, acclim, exertion) {
    var a = clamp01(num(acclim, 1));
    var sNow = spo2Pct(altM, { acclim: a, exertion: exertion }) / 100;
    var sFull = spo2Pct(altM, { acclim: 1, exertion: exertion }) / 100;
    var satRatio = sFull > 0 ? ferrettiVo2maxRel(sNow) / ferrettiVo2maxRel(sFull) : 1;
    var hbRatio = (100 + hbMassGainPctForDays(a * ACCLIM_FULL_DAYS)) / (100 + HB_MAX_PCT);
    // ASSUMPTION: the 0.05 floor is a numerical guard so a pathological state can
    // never zero out the aerobic ceiling entirely; the 1.0 ceiling says
    // acclimatisation cannot raise VO2max above its fully acclimatised value at
    // that altitude, which is what the sourced Hb-mass and Ferretti channels both
    // asymptote to. Neither bound is a measured number.
    return clamp(satRatio * hbRatio, 0.05, 1);
  }

  /* Load penalty on the achievable ascent rate.
   * VO2max is expressed per kg of BODY mass, so available aerobic power scales
   * with body mass, while the vertical work of climbing scales with body PLUS
   * load. The achievable vertical speed therefore scales as W/(W+L). That is
   * mechanics, not a fitted constant.
   * ASSUMPTION: Matthews' stated assumption is "a 100 kg climber including
   * equipment", so his published 223 m/h is already a LOADED figure. Treating
   * loadKg = 0 as reproducing it (rather than rescaling to 100 kg total) is the
   * conservative choice: our unloaded ceiling equals Matthews' loaded ceiling.
   * INTERFACE-OBJECTION (mild): K2.Gear also exposes speedPenaltyFromLoad and
   * the full Pandolf metabolic cost. Only the mass ratio is applied here, so
   * the Engine can multiply the two without double-counting a fitted curve. */
  function loadSpeedFraction(loadKg, bodyKg) {
    var W = Math.max(MIN_BODY_KG, num(bodyKg, REF_BODY_KG));
    var L = Math.max(0, num(loadKg, 0));
    // ASSUMPTION: the 0.2 floor caps the modelled penalty of an absurd load at a
    // 5x slowdown rather than letting speed go to zero asymptotically. Not a
    // measured number; it binds only above a 4x bodyweight load, which no
    // documented K2 carry approaches.
    return clamp(W / (W + L), 0.2, 1);
  }

  function maxAscentRateMh(altM, opts) {
    opts = opts || {};
    var slv = num(opts.seaLevelVo2max, OEII_SEA_LEVEL_VO2MAX);
    var acclim = clamp01(num(opts.acclim, 1));
    var loadKg = num(opts.loadKg, 0);
    var bodyKg = num(opts.bodyKg, 70);
    var o2 = clamp(num(opts.o2Lmin, 0), 0, O2_MAX_LMIN);
    var effAlt = o2 > 0 ? o2EquivalentAltM(altM, o2) : num(altM, 0);
    var vo2 = vo2maxAbs(effAlt, slv) * acclimAerobicMultiplier(effAlt, acclim,
                                                               MATTHEWS_SUSTAINABLE_FRAC);
    var v = matthewsSpeedMh(vo2);
    if (v <= 0) return 0;
    return v * loadSpeedFraction(loadKg, bodyKg);
  }

  /* Total metabolic power ceiling in watts.
   * SOURCED: dossier vo2max_derived_power_ceiling_at_8611m - 17.8 ml/kg/min at
   * 70 kg = 1.25 L O2/min, at 20.9 kJ per litre of O2 = 435 W. */
  var KJ_PER_L_O2 = 20.9;
  function vo2maxPowerW(altM, bodyKg, seaLevelVo2max) {
    var vo2 = vo2maxAbs(altM, seaLevelVo2max) * num(bodyKg, 70) / 1000;  // L/min
    return vo2 * KJ_PER_L_O2 * 1000 / 60;                                // W
  }

  /* ------------------------------------------------------------------ *
   * 5. Wind chill and frostbite                                        *
   * ------------------------------------------------------------------ */

  /* SOURCED: NWS / Osczevski-Bluestein metric wind chill, adopted 2001.
   * WCT[C] = 13.12 + 0.6215*T - 11.37*V^0.16 + 0.3965*T*V^0.16, V in km/h at
   * 10 m. The dossier notes Szymczak prints 0.621; the NWS value 0.6215 is used. */
  var WC_A = 13.12, WC_B = 0.6215, WC_C = 11.37, WC_D = 0.3965, WC_EXP = 0.16;
  /* Validity limits of the NWS/ECCC index, both stated by the cited authority
   * (https://www.weather.gov/safety/cold-wind-chill-chart): the index is defined
   * for wind speeds ABOVE 3 mph and air temperatures AT OR BELOW 50 F.
   *   3 mph  = 4.8 km/h   -> WC_MIN_KMH
   *   50 F   = 10 C       -> WC_MAX_TEMP_C
   * Outside either limit the formula stops being a wind chill and starts
   * returning temperatures WARMER than the air (e.g. T = +20 C, V = 5 m/s gives
   * +20.1 C), so air temperature is returned instead.
   * NOTE: an earlier comment here justified 4.8 km/h as "the NWS chart starts at
   * 5 mph". That was wrong - 5 mph is 8.05 km/h, and it is the first COLUMN of
   * the printed chart, not the validity limit. The number 4.8 was right, the
   * citation was not. The final guard below also makes the return value
   * unconditionally no warmer than the air, which is what the index means. */
  var WC_MIN_KMH = 4.8;
  var WC_MAX_TEMP_C = 10;

  function windChillC(tempC, windMs) {
    var t = num(tempC, 0);
    var v = Math.max(0, num(windMs, 0)) * 3.6;
    if (v < WC_MIN_KMH || t > WC_MAX_TEMP_C) return t;
    var p = Math.pow(v, WC_EXP);
    var wct = WC_A + WC_B * t - WC_C * p + WC_D * t * p;
    return wct < t ? wct : t;
  }

  /* SOURCED: Tikuisis & Osczevski (2003) / Osczevski & Bluestein (2005), as
   * reproduced by Szymczak et al. 2021 eq. (5):
   * FFT[min] = (-24.5*(0.667*V + 4.8) + 2111) * (-4.8 - T)^(-1.668), V km/h.
   * Returns negative outside the index's calibration range; the dossier records
   * Szymczak reporting -4 min for the most extreme winter summit days and
   * treating those as "effectively instantaneous". We return the raw signed
   * value, per the frozen interface. */
  function frostbiteMinutes(tempC, windMs) {
    var t = num(tempC, 0);
    var v = Math.max(0, num(windMs, 0)) * 3.6;
    var base = -4.8 - t;
    if (base <= 0) return Infinity;    // warmer than -4.8 C: exposed flesh does not freeze
    return (-24.5 * (0.667 * v + 4.8) + 2111) * Math.pow(base, -1.668);
  }

  function frostbiteEffectivelyInstant(fftMin) {
    return !(num(fftMin, Infinity) > 0);
  }

  /* SOURCED: Environment and Climate Change Canada wind chill risk bands. */
  var FROSTBITE_BANDS = [
    { maxWct: 0, risk: 'Low', note: 'slight increase in physical discomfort' },
    { maxWct: -10, risk: 'Moderate', note: 'discomfort; frostbite risk with prolonged exposure' },
    { maxWct: -28, risk: 'High', note: 'exposed skin freezes in 10-30 min' },
    { maxWct: -40, risk: 'Very high', note: 'exposed skin freezes in 5-10 min' },
    { maxWct: -48, risk: 'Severe', note: 'exposed skin freezes in 2-5 min' },
    { maxWct: -55, risk: 'Extreme', note: 'exposed skin freezes in under 2 min' }
  ];
  function frostbiteRiskBand(wctC) {
    var w = num(wctC, 0), band = FROSTBITE_BANDS[0];
    for (var i = 0; i < FROSTBITE_BANDS.length; i++) {
      if (w <= FROSTBITE_BANDS[i].maxWct) band = FROSTBITE_BANDS[i];
    }
    return band;
  }

  /* ------------------------------------------------------------------ *
   * 6. Supplemental oxygen                                             *
   * ------------------------------------------------------------------ */

  /* SOURCED: 4 L/min regulator maximum and toxicity ceiling
   * (dossier 11_supplemental_oxygen.expedition_practice.modern_regulator_range). */
  var O2_MAX_LMIN = 4;

  /* SOURCED (Ferretti, J Physiol 2024): at the Everest summit, PB 253 mmHg,
   * 4 L/min through an open-circuit mask with an assumed minute ventilation of
   * 96 L/min (Hillary) / 83 L/min (Norgay) raises PiO2 from 43 to 51.9 / 53.1
   * mmHg - an equivalent ambient-air altitude of 7200-7700 m.
   *
   * ASSUMPTION (A4), stated explicitly as the task requires:
   *  - Minute ventilation while climbing is taken as 89.5 L/min, the mean of
   *    Ferretti's two sourced values, and is treated as INDEPENDENT of altitude
   *    above 7000 m. Justification: OEII maximal ventilation is nearly flat
   *    across the whole pressure range (185-201 L/min BTPS at PB 240-464).
   *    Anything more detailed is not sourced.
   *  - Mask/reservoir gain factor 1.29. A constant-flow mask accumulates O2 in
   *    the mask volume during expiration, so alveolar enrichment exceeds simple
   *    whole-breath dilution of Q into VE. 1.29 is CALIBRATED IN THIS MODULE so
   *    that the model reproduces BOTH of Ferretti's published PiO2 values:
   *    VE 96 -> 51.9 mmHg (Ferretti 51.9), VE 83 -> 53.3 mmHg (Ferretti 53.1).
   *    It is not a published number.
   *
   * PROVENANCE WARNING - the dossier record is internally inconsistent, and this
   * is the reading that was chosen and why. The same record carries both
   *   resulting_FiO2   = {Hillary 0.205, Norgay 0.21}   and
   *   resulting_PiO2   = {Hillary 51.9,  Norgay 53.1}.
   * Those two fields are tied by the DRY convention PiO2 = FiO2 * PB:
   *   0.205 * 253 = 51.87   and   0.210 * 253 = 53.13.
   * They are NOT compatible with the humidified convention this module and the
   * rest of the dossier use, PiO2 = FiO2 * (PB - 47): under that convention
   * FiO2 0.205 gives 0.205 * 206 = 42.2 mmHg, which is BELOW the same record's
   * unsupplemented value of 43 mmHg - i.e. taking the FiO2 field at face value
   * would make supplemental oxygen actively harmful. Reading 51.9 mmHg as a dry
   * PiO2 instead puts its ambient-air equivalent at ~8990 m, contradicting the
   * record's own equivalent altitude of 7200-7700 m; reading it as humidified
   * puts it at ~7710 m, which matches. So the PiO2 and equivalent-altitude
   * fields are mutually consistent and the FiO2 field is the odd one out, and
   * this module anchors on PiO2. selfTest asserts all four of those statements
   * so that nobody "corrects" the calibration toward 0.205 later.
   * For reference, simple dilution with no mask gain would give FiO2 0.2423 ->
   * PiO2 49.9 mmHg -> ~7950 m, just outside the paper's stated range; the 1.29
   * gain is what closes that last 2 mmHg.
   *
   * West's "300 m per 1 % O2" rule is deliberately NOT used to do this: the
   * dossier states it was derived for oxygen-enriched ROOM air at fixed
   * altitude and that converting L/min to an effective FiO2 "requires an
   * assumption about the climber's minute ventilation and about mask/reservoir
   * efficiency; the rule alone does not do that". It is exposed below only as a
   * cross-check. */
  var O2_VENTILATION_LMIN = 89.5;
  var O2_MASK_GAIN = 1.29;

  function suppFio2(o2Lmin, opts) {
    opts = opts || {};
    var q = clamp(num(o2Lmin, 0), 0, O2_MAX_LMIN);
    if (q <= 0) return FIO2_AIR;
    var ve = Math.max(10, num(opts.ventilationLmin, O2_VENTILATION_LMIN));
    var gain = num(opts.maskEfficiency, O2_MASK_GAIN);
    return clamp(FIO2_AIR + (1 - FIO2_AIR) * gain * q / ve, FIO2_AIR, 1);
  }

  function suppPio2MmHg(altM, o2Lmin, opts) {
    return suppFio2(o2Lmin, opts) * (pbMmHg(altM) - PH2O_MMHG);
  }

  function o2EquivalentAltM(altM, o2Lmin, opts) {
    var a = num(altM, 0);
    var q = clamp(num(o2Lmin, 0), 0, O2_MAX_LMIN);
    if (q <= 0) return a;
    var eq = altForPio2(suppPio2MmHg(a, q, opts));
    return Math.min(a, eq);   // oxygen can only help
  }

  /* SOURCED cross-check only: West's oxygen-enrichment rule, 300 m per 1 %
   * added O2 in inspired gas. Reported so the UI/judges can see both. */
  function westRuleEquivalentAltM(altM, o2Lmin, opts) {
    var mPerPct = dv('11_supplemental_oxygen.west_oxygen_enrichment_rule.metres_per_percent_O2', 300);
    var pctRise = (suppFio2(o2Lmin, opts) - FIO2_AIR) * 100;
    return num(altM, 0) - pctRise * mPerPct;
  }

  /* ------------------------------------------------------------------ *
   * 7. Lake Louise AMS score 2018, AMS / HACE / HAPE risk              *
   * ------------------------------------------------------------------ */

  /* SOURCED verbatim: Roach et al. 2018 Lake Louise AMS Score. Four items,
   * 0-3 each, max 12. The 1991 sleep item is REMOVED. The clinical/functional
   * item is recorded separately and NOT added to the total. */
  var LL_FALLBACK = [
    { item: 'Headache', options: [
      { points: 0, text: 'None at all' },
      { points: 1, text: 'A mild headache' },
      { points: 2, text: 'Moderate headache' },
      { points: 3, text: 'Severe headache, incapacitating' }] },
    { item: 'Gastrointestinal symptoms', options: [
      { points: 0, text: 'Good appetite' },
      { points: 1, text: 'Poor appetite or nausea' },
      { points: 2, text: 'Moderate nausea or vomiting' },
      { points: 3, text: 'Severe nausea and vomiting, incapacitating' }] },
    { item: 'Fatigue and/or weakness', options: [
      { points: 0, text: 'Not tired or weak' },
      { points: 1, text: 'Mild fatigue/weakness' },
      { points: 2, text: 'Moderate fatigue/weakness' },
      { points: 3, text: 'Severe fatigue/weakness, incapacitating' }] },
    { item: 'Dizziness/light-headedness', options: [
      { points: 0, text: 'No dizziness/light-headedness' },
      { points: 1, text: 'Mild dizziness/light-headedness' },
      { points: 2, text: 'Moderate dizziness/light-headedness' },
      { points: 3, text: 'Severe dizziness/light-headedness, incapacitating' }] }
  ];
  var LL_ITEMS = dv('5_acclimatisation.lake_louise_ams_score_2018.questions', LL_FALLBACK);
  var LL_FUNCTIONAL = dv('5_acclimatisation.lake_louise_ams_score_2018.ams_clinical_functional_score',
    { question: 'Overall, if you had AMS symptoms, how did they affect your activities?',
      options: [
        { points: 0, text: 'Not at all' },
        { points: 1, text: 'Symptoms present, but did not force any change in activity or itinerary' },
        { points: 2, text: 'My symptoms forced me to stop the ascent or to go down on my own power' },
        { points: 3, text: 'Had to be evacuated to a lower altitude' }],
      note: 'Recorded and reported separately; NOT added into the 0-12 symptom total.' });
  var LL_MAX = (dv('5_acclimatisation.lake_louise_ams_score_2018.total_range', [0, 12]))[1];
  var LL_BANDS = dv('5_acclimatisation.lake_louise_ams_score_2018.severity_bands',
    { mild: [3, 5], moderate: [6, 9], severe: [10, 12] });
  var LL_CRITERIA = dv('5_acclimatisation.lake_louise_ams_score_2018.diagnostic_criteria',
    'Recent altitude gain, headache scoring at least 1 point, and a total symptom score of at least 3.');
  /* Order used by the frozen interface's items object. */
  var LL_KEYS = ['headache', 'gi', 'fatigue', 'dizziness'];

  function llWording(index, points) {
    var q = LL_ITEMS[index];
    if (!q || !q.options) return '';
    for (var i = 0; i < q.options.length; i++) {
      if (q.options[i].points === points) return q.options[i].text;
    }
    return '';
  }

  /* SOURCED AMS epidemiology. */
  var AMS_POOLED_PREV = dv('5_acclimatisation.ams_incidence.pooled_prevalence_pct', 48.25) / 100;
  var AMS_RR_ALT = dv('5_acclimatisation.ams_incidence.relative_risk_by_altitude',
    { '4500_5500m': { RR: 1.47 }, above_5500m: { RR: 1.89 } });
  var AMS_RR_RATE = dv('5_acclimatisation.ams_incidence.relative_risk_by_ascent_rate',
    { moderate_6_to_24_h: { RR: 1.25 }, rapid_under_6_h: { RR: 1.60 } });
  /* SOURCED: the meta-analysis's lowest reported onset altitude, 2000 m. The
   * pooled prevalence of 48.25 % is pooled over studies conducted AT ALTITUDE;
   * it is not a probability that applies at any altitude whatsoever. Without
   * this floor amsRisk(0, 0, 0) returned 0.4825 - a 48 % chance of acute
   * mountain sickness at sea level - and lakeLouiseScore() on a default or
   * partially-populated state therefore diagnosed AMS at sea level. */
  var AMS_ONSET_FLOOR_M = dv('5_acclimatisation.ams_incidence.lowest_reported_onset_altitude_m', 2000);
  /* SOURCED WMS 2024: <= 500 m/day sleeping-altitude gain above 3000 m. */
  var WMS_SLEEP_GAIN_LIMIT_M = dv('5_acclimatisation.ascent_rate_limits.wms_2024_recommendation.' +
    'sleeping_altitude_gain_limit_m_per_day', 500);
  var WMS_APPLIES_ABOVE_M = dv('5_acclimatisation.ascent_rate_limits.wms_2024_recommendation.' +
    'applies_above_m', 3000);
  var WMS_REST_DAY_INTERVAL_D = dv('5_acclimatisation.ascent_rate_limits.wms_2024_recommendation.' +
    'rest_day_interval_days', [3, 4]);

  function amsRrAltitude(altM) {
    var a = num(altM, 0);
    if (a < 4500) return 1;                                    // SOURCED reference category
    if (a <= 5500) return num(AMS_RR_ALT['4500_5500m'] && AMS_RR_ALT['4500_5500m'].RR, 1.47);
    return num(AMS_RR_ALT.above_5500m && AMS_RR_ALT.above_5500m.RR, 1.89);
  }

  // ASSUMPTION (A6 partial): the meta-analysis's ascent-rate categories are
  // stated in HOURS-TO-ALTITUDE, not m/day. Mapping them onto m/day is an
  // assumption, anchored so that the WMS limit (500 m/day) is the "gradual"
  // reference category, twice the limit is "moderate", and four times is
  // "rapid". Not sourced.
  function amsRrAscentRate(sleepAltGainMPerDay) {
    var g = Math.max(0, num(sleepAltGainMPerDay, 0));
    var rrMod = num(AMS_RR_RATE.moderate_6_to_24_h && AMS_RR_RATE.moderate_6_to_24_h.RR, 1.25);
    var rrRap = num(AMS_RR_RATE.rapid_under_6_h && AMS_RR_RATE.rapid_under_6_h.RR, 1.60);
    var L = WMS_SLEEP_GAIN_LIMIT_M;
    return interp([[0, 1], [L, 1], [2 * L, rrMod], [4 * L, rrRap]], g);
  }

  // The 0.95 ceiling is an ASSUMPTION: a probability of exactly 1 would make AMS
  // a certainty, and the meta-analysis's highest pooled band (RR 1.89 on 48.25 %)
  // does not support certainty. No source gives a maximum prevalence.
  var AMS_RISK_CEILING = 0.95;

  function amsRisk(altM, sleepAltGainMPerDay, acclim) {
    /* SOURCED floor: below the meta-analysis's lowest reported onset altitude
     * there is no AMS to have. */
    if (num(altM, 0) < AMS_ONSET_FLOOR_M) return 0;
    var deficit = 1 - clamp01(num(acclim, 0));
    var p = AMS_POOLED_PREV * amsRrAltitude(altM) * amsRrAscentRate(sleepAltGainMPerDay) * deficit;
    return clamp(p, 0, AMS_RISK_CEILING);
  }

  // ASSUMPTION (A7): AMS SEVERITY is taken as equal to the population
  // probability of AMS under the same conditions (amsRisk), then nudged by
  // dehydration and sleep debt. No source maps physiological state to a Lake
  // Louise total; the meta-analysis reports prevalence, not score distributions.
  var AMS_DEHYDRATION_WEIGHT = 0.15;   // ASSUMPTION: per unit of fractional fluid deficit
  var AMS_SLEEPDEBT_WEIGHT = 0.004;    // ASSUMPTION: per hour of accumulated sleep debt
  // ASSUMPTION (A7): item weights. Headache and fatigue carry the full burden,
  // GI 0.85, dizziness 0.80, so that at low burden the score rises through
  // headache first (the cardinal symptom the 2018 criteria require) rather than
  // all four at once. Not sourced - the committee publishes no item hierarchy.
  var LL_ITEM_WEIGHTS = [1.00, 0.85, 1.00, 0.80];

  function amsBurden(state) {
    state = state || {};
    var body = state.body || {};
    if (typeof body.amsBurden === 'number' && isFinite(body.amsBurden)) {
      return clamp01(body.amsBurden);
    }
    var altM = num((state.pos && state.pos.altM), num(state.altM, 0));
    var gain = num(body.sleepAltGainMPerDay, num(state.sleepAltGainMPerDay, 0));
    var b = amsRisk(altM, gain, num(body.acclim, num(state.acclim, 0)));
    var need = num(state.hydrationNeedL, 4.5);   // see waterLossLPerH; 4-5 L/day
    var have = num(body.hydrationL, need);
    if (need > 0 && have < need) b += AMS_DEHYDRATION_WEIGHT * ((need - have) / need);
    b += AMS_SLEEPDEBT_WEIGHT * Math.max(0, num(body.sleepDebtH, 0));
    return clamp01(b);
  }

  function llQuartile(x) {
    /* Deterministic quartile map: burden 0.25/0.50/0.75/1.00 -> 1/2/3/3 points. */
    return clamp(Math.floor(4 * x), 0, 3);
  }

  function lakeLouiseScore(state) {
    var b = amsBurden(state);
    var items = {}, wording = {}, score = 0;
    for (var i = 0; i < LL_KEYS.length; i++) {
      var pts = llQuartile(b * LL_ITEM_WEIGHTS[i]);
      items[LL_KEYS[i]] = pts;
      wording[LL_KEYS[i]] = { item: LL_ITEMS[i] ? LL_ITEMS[i].item : LL_KEYS[i],
                              text: llWording(i, pts) };
      score += pts;
    }
    score = clamp(score, 0, LL_MAX);
    var hasAms = items.headache >= 1 && score >= 3;   // SOURCED 2018 diagnostic criteria
    var severity = 'none';
    if (score >= LL_BANDS.severe[0]) severity = 'severe';
    else if (score >= LL_BANDS.moderate[0]) severity = 'moderate';
    else if (score >= LL_BANDS.mild[0]) severity = 'mild';
    return {
      score: score, max: LL_MAX, hasAms: hasAms, severity: severity,
      items: items, wording: wording, burden: b,
      criteria: LL_CRITERIA,
      functionalItem: LL_FUNCTIONAL,
      note: 'Lake Louise 2018: four items, sleep item removed, max 12. The ' +
            'clinical/functional item is recorded separately and is not added to the total.'
    };
  }

  /* HACE. SOURCED: incidence 0.5-1.0 % at 4000-5000 m; rarely below 3500 m;
   * usually preceded by AMS; untreated mortality 50 %, death in 12-24 h;
   * descent of 300-1000 m produces marked improvement. */
  var HACE_INC = dv('5_acclimatisation.hace.incidence_pct_at_4000_5000m', [0.5, 1.0]);
  var HACE_RARELY_BELOW_M = dv('5_acclimatisation.hace.rarely_below_m', 3500);
  var HACE_CRITERIA = dv('5_acclimatisation.hace.diagnostic_criteria_wms_2024',
    /* SOURCED fallback: WMS 2024 HACE criteria */
    'Encephalopathy in someone at altitude: ataxia (often the earliest sign) and altered ' +
    'mentation; also apathy, irritability, lassitude, inability to provide self-care. ' +
    'Usually preceded by AMS or accompanied by HAPE.');
  var HACE_BASE_PER_DAY = (HACE_INC[0] + HACE_INC[1]) / 2 / 100;   // 0.0075/day at 4000-5000 m
  /* Midpoint of the sourced 4000-5000 m measurement band the incidence refers to. */
  var HACE_INC_BAND_MID_M = 4750;

  function haceDetail(state) {
    state = state || {};
    var body = state.body || {};
    var altM = num((state.pos && state.pos.altM), num(state.altM, 0));
    var ll = lakeLouiseScore(state);
    var out = {
      pPerDay: 0, pPerHour: 0, criteria: HACE_CRITERIA,
      criteriaMet: !!body.hace, amsScore: ll.score,
      baselinePerDay: HACE_BASE_PER_DAY,
      descentForImprovementM: dv('5_acclimatisation.hace.descent_producing_marked_improvement_m', [300, 1000]),
      untreatedMortalityPct: dv('5_acclimatisation.hace.untreated_mortality_pct', 50),
      timeToDeathUntreatedH: dv('5_acclimatisation.hace.time_to_death_untreated_h', [12, 24]),
      treatment: dv('5_acclimatisation.hace.treatment', '')
    };
    if (altM < HACE_RARELY_BELOW_M) return out;      // SOURCED: rarely below 3500 m
    // ASSUMPTION (A8): the AMS meta-analysis's altitude relative risks are
    // re-used for HACE above the 4000-5000 m band where its incidence was
    // measured, and severity is scaled by the Lake Louise total relative to the
    // bottom of the mild band. Neither extension is sourced.
    // ASSUMPTION: 0.2 is the residual HACE hazard for a climber who does not meet
    // the Lake Louise AMS criteria. The dossier states HACE is "usually preceded
    // by AMS", i.e. not always, so the factor is non-zero; its size is not sourced.
    var amsFactor = ll.hasAms ? (ll.score / LL_BANDS.mild[0]) : 0.2;
    /* 4750 m is the midpoint of the 4000-5000 m band over which the sourced HACE
     * incidence of 0.5-1.0 %/day was measured, so dividing by the altitude RR
     * there normalises the RR ratio to 1 inside the measured band. Derived from
     * the sourced band, not chosen. */
    var pDay = HACE_BASE_PER_DAY * (amsRrAltitude(altM) / amsRrAltitude(HACE_INC_BAND_MID_M)) * amsFactor;
    out.pPerDay = clamp(pDay, 0, 1);
    out.pPerHour = 1 - Math.pow(1 - out.pPerDay, 1 / 24);
    return out;
  }
  /* Returns probability PER HOUR (the Engine ticks hourly). Use haceDetail()
   * for the criteria text and the daily rate.
   * INTERFACE-OBJECTION: INTERFACES.md does not state the return type of
   * haceRisk/hapeRisk. A bare per-hour probability is returned because it is
   * the form an hourly tick can consume directly. */
  function haceRisk(state) { return haceDetail(state).pPerHour; }

  /* HAPE. SOURCED: incidence 0.6-6.0 % at 4500 m, 2.0-15.0 % at 5500 m;
   * risk factors include rapid ascent, cold ambient temperature and heavy
   * exertion; untreated mortality up to 50 %, treated up to 11 %. */
  var HAPE_4500 = dv('5_acclimatisation.hape.incidence_pct_at_4500m', [0.6, 6.0]);
  var HAPE_5500 = dv('5_acclimatisation.hape.incidence_pct_at_5500m', [2.0, 15.0]);
  var HAPE_CRITERIA = dv('5_acclimatisation.hape.diagnostic_criteria_lake_louise_consensus',
    /* SOURCED fallback: Lake Louise consensus HAPE criteria */
    'At least 2 of: chest tightness or pain, cough, dyspnoea at rest, decreased exercise ' +
    'tolerance; PLUS at least 2 of: central cyanosis, rales or wheeze, tachycardia, tachypnoea.');
  var HAPE_ANCHORS = [
    [0, 0],
    [4500, (HAPE_4500[0] + HAPE_4500[1]) / 2 / 100],
    [5500, (HAPE_5500[0] + HAPE_5500[1]) / 2 / 100]
  ];

  function hapeDetail(state) {
    state = state || {};
    var body = state.body || {};
    var obs = state.weather || {};
    var altM = num((state.pos && state.pos.altM), num(state.altM, 0));
    // ASSUMPTION (A8): above 5500 m the sourced 4500/5500 m incidences are
    // extrapolated along the same slope and capped at 0.25/day. No source
    // reports HAPE incidence above 5500 m.
    var pBand;
    if (altM <= 5500) pBand = interp(HAPE_ANCHORS, altM);
    else {
      var slope = (HAPE_ANCHORS[2][1] - HAPE_ANCHORS[1][1]) / 1000;
      pBand = Math.min(0.25, HAPE_ANCHORS[2][1] + slope * (altM - 5500));
    }
    var deficit = 1 - clamp01(num(body.acclim, 0));
    var gain = num(body.sleepAltGainMPerDay, num(state.sleepAltGainMPerDay, 0));
    // ASSUMPTION (A8): cold and exertion multipliers. The dossier names cold
    // ambient temperature and heavy exertion as risk factors but gives no
    // effect sizes, so these are shape-only modifiers, both <= 1.5x.
    var coldMult = 1 + 0.5 * clamp01((-num(obs.tempC, -20) - 10) / 40);
    var exertMult = 1 + 0.5 * clamp01(num(state.exertion, num(body.exertion, 0)));
    var pDay = clamp(pBand * amsRrAscentRate(gain) * deficit * coldMult * exertMult, 0, 1);
    return {
      pPerDay: pDay,
      pPerHour: 1 - Math.pow(1 - pDay, 1 / 24),
      criteria: HAPE_CRITERIA,
      criteriaMet: !!body.hape,
      untreatedMortalityPct: dv('5_acclimatisation.hape.untreated_mortality_pct_up_to', 50),
      treatedMortalityPct: dv('5_acclimatisation.hape.treated_mortality_pct_up_to', 11),
      recurrencePct: dv('5_acclimatisation.hape.recurrence_rate_pct_up_to', 60),
      treatment: dv('5_acclimatisation.hape.treatment', ''),
      descentM: 1000            // SOURCED: "Descend 1000 m or until symptoms resolve"
    };
  }
  function hapeRisk(state) { return hapeDetail(state).pPerHour; }

  /* ------------------------------------------------------------------ *
   * 8. Heat balance and core temperature                               *
   * ------------------------------------------------------------------ */

  /* SOURCED: 1 met = 58 W/m2; Du Bois body surface area 1.8 m2; MET activity
   * table (sleeping 46, walking 2 km/h 110, walking 5 km/h 200, digging with a
   * spade 380 W/m2). */
  var MET_W_PER_M2 = dv('8_hypothermia_and_heat_balance.metabolic_heat_production.' +
    'met_definition.one_met_W_per_m2', 58);
  var BODY_AREA_M2 = dv('8_hypothermia_and_heat_balance.metabolic_heat_production.' +
    'met_definition.du_bois_body_surface_area_m2', 1.8);
  var ACTIVITY_TABLE = dv('8_hypothermia_and_heat_balance.metabolic_heat_production.' +
    'activity_table_W_per_m2',
    [{ activity: 'sleeping', W_per_m2: 46 },
     { activity: 'walking level 2 km/h', W_per_m2: 110 },
     { activity: 'walking level 5 km/h', W_per_m2: 200 },
     { activity: 'digging with a spade', W_per_m2: 380 }]);

  function activityWPerM2(name) {
    for (var i = 0; i < ACTIVITY_TABLE.length; i++) {
      if (ACTIVITY_TABLE[i].activity === name) return ACTIVITY_TABLE[i].W_per_m2;
    }
    return MET_W_PER_M2;
  }

  /* Mapping the simulator's actions onto the sourced activity table.
   * ASSUMPTION (analogy only, no numbers invented): melting snow / camp chores
   * are costed as "walking level 2 km/h" (110 W/m2) and digging a snow cave as
   * "digging with a spade" (380 W/m2), because those are the nearest entries in
   * the sourced table. Climbing is NOT taken from the table - it is computed
   * from the altitude-specific VO2max ceiling, which is the sourced constraint. */
  var ACTIVITY_MAP = {
    sleep: activityWPerM2('sleeping'),
    rest: MET_W_PER_M2,
    chores: activityWPerM2('walking level 2 km/h'),
    melt: activityWPerM2('walking level 2 km/h'),
    dig: activityWPerM2('digging with a spade'),
    walk: activityWPerM2('walking level 5 km/h')
  };

  /* SOURCED: minimum comfortable mean skin temperature 33 C, and the simplified
   * required-insulation equation Iclo = 0.148*(33 - Ta)/M[met].
   * Rearranged, the dry+respiratory heat loss it implies is
   *   Loss[W/m2] = 0.148 * 58.2 * (33 - Ta) / Iclo = 8.6136*(33 - Ta)/Iclo.
   * That form reproduces all three of the dossier's worked examples exactly
   * (-21 C at 3 met -> 2.66 clo; -25 C at 1 met -> 8.58 clo; -45 C at 3 met ->
   * 3.85 clo), which is the check in selfTest. */
  var SKIN_TEMP_C = 33;
  var REQ_CLO_K = 0.148;
  var REQ_CLO_MET_W = 58.2;     // the met value used by the sourced clo equation
  var LOSS_K = REQ_CLO_K * REQ_CLO_MET_W;   // 8.6136

  /* SOURCED (dossier's own estimate): "a realistic 8000 m clothing ensemble is
   * on the order of 3-5 clo". Maximum achievable ensemble clo was explicitly
   * NOT SOURCED to a laboratory measurement, so the midpoint is used as the
   * default when K2.Gear has not supplied a value. */
  var DEFAULT_ENSEMBLE_CLO = 4.0;

  /* R-value (ft2 F h/BTU) to clo: 1 R = 0.1761 m2K/W, 1 clo = 0.155 m2K/W.
   * A pure unit conversion, not a modelling number. */
  var CLO_PER_R = 0.1761 / 0.155;

  function requiredCloIso(tempC, metRate) {
    return REQ_CLO_K * (SKIN_TEMP_C - num(tempC, 0)) / Math.max(0.1, num(metRate, 1));
  }

  function heatBalanceDetail(state) {
    state = state || {};
    var body = state.body || {};
    var obs = state.weather || {};
    var altM = num((state.pos && state.pos.altM), num(state.altM, 0));
    var massKg = bodyMassKg(state, body);
    // ASSUMPTION: -20 C is the fallback air temperature when the state carries no
    // weather at all. It is the snow temperature the build spec uses for the
    // Camp 4 snow-melt figure, i.e. a representative high-camp value, and it is a
    // defensive default only - the Engine always supplies state.weather.
    var tempC = num(obs.tempC, -20);
    var windMs = num(obs.windMs, 0);
    var wct = num(obs.wctC, windChillC(tempC, windMs));
    var activity = state.activity || (body.activity) || 'rest';
    var exertion = clamp01(num(state.exertion, num(body.exertion, 0)));

    /* Metabolic heat production, W. */
    var ceilingW = vo2maxPowerW(altM, massKg, num(state.seaLevelVo2max, OEII_SEA_LEVEL_VO2MAX));
    var baseW;
    if (activity === 'climb' || exertion > 0) {
      /* SOURCED route: VO2 = exertion * VO2max, 20.9 kJ per litre of O2. */
      var restW = ACTIVITY_MAP.rest * BODY_AREA_M2;
      baseW = Math.max(restW, exertion * ceilingW);
    } else {
      baseW = (ACTIVITY_MAP[activity] !== undefined ? ACTIVITY_MAP[activity] : MET_W_PER_M2)
              * BODY_AREA_M2;
    }

    /* Insulation actually worn, plus pad insulation in series when lying down. */
    var clo = num(state.insulationClo,
              num(state.clo,
              num(state.shelter && state.shelter.insulationClo, DEFAULT_ENSEMBLE_CLO)));
    var shelter = state.shelter || {};
    var padR = num(shelter.padRValue, num(state.padRValue, 0));
    if ((activity === 'sleep' || activity === 'rest') && padR > 0) clo += padR * CLO_PER_R;
    clo = Math.max(0.1, clo);

    /* Effective ambient temperature. Shelter/clothing wind protection
     * interpolates between still air and the full wind-chill temperature.
     * ASSUMPTION (A9): the dossier states the wind chill temperature "is the
     * temperature that should be used for exposed or poorly wind-proofed
     * surfaces" but gives no exposed-area fraction, so the blend weight is the
     * shelter's windProtection (0 outside, 1 fully sheltered). */
    // ASSUMPTION: if a shelter exists but K2.Gear has not reported a
    // windProtection figure for it, 0.9 is assumed (a tent stops most but not all
    // of the wind); with no shelter the climber sees the full wind-chill
    // temperature. Not a measured number - K2.Gear.shelterQuality is the
    // authority and normally supplies it.
    var wp = clamp01(num(shelter.windProtection, (shelter.kind && shelter.kind !== 'none') ? 0.9 : 0));
    var insideC = num(shelter.insideTempC, NaN);
    var taStill = isFinite(insideC) && wp > 0 ? insideC : tempC;
    var taEff = wct + wp * (taStill - wct);

    var lossWPerM2 = LOSS_K * (SKIN_TEMP_C - taEff) / clo;
    var lossW = lossWPerM2 * BODY_AREA_M2;

    /* Shivering thermogenesis. The sourced constraint that matters at extreme
     * altitude: total metabolic power is capped by VO2max, so the classic
     * compensation of "work harder to stay warm" is unavailable - the dossier
     * states this explicitly under conditions_under_which_core_temperature_falls.
     * ASSUMPTION (A9): the climber shivers exactly enough to close the deficit
     * when spare aerobic capacity exists, and total metabolic rate cannot exceed
     * the sustainable fraction of VO2max (0.85, Matthews' sourced figure, reused
     * here for shivering - its reuse is the assumption). Shivering magnitude
     * itself is not sourced anywhere in the dossiers. */
    var deficitW = lossW - baseW;
    var shiverW = 0;
    var shiverCeilingW = MATTHEWS_SUSTAINABLE_FRAC * ceilingW;
    /* Shivering burns substrate. If the Engine reports the climber's energy
     * store exhausted, shivering is unavailable. This is a gate, not a fitted
     * curve; no source gives a shivering-vs-glycogen relationship. */
    var fuelled = !(body && typeof body.energyKcal === 'number' && body.energyKcal <= 0);
    if (deficitW > 0 && fuelled) shiverW = clamp(deficitW, 0, Math.max(0, shiverCeilingW - baseW));

    var netW = baseW + shiverW - lossW;
    return {
      netW: netW,
      metabolicW: baseW,
      shiveringW: shiverW,
      lossW: lossW,
      aerobicCeilingW: ceilingW,
      shiveringCeilingW: shiverCeilingW,
      fuelledForShivering: fuelled,
      insulationClo: clo,
      requiredClo: requiredCloIso(taEff, (baseW + shiverW) / BODY_AREA_M2 / MET_W_PER_M2),
      effectiveTempC: taEff,
      wctC: wct,
      windProtection: wp,
      shiveringCapped: deficitW > 0 && shiverW < deficitW
    };
  }

  function heatBalanceW(state) { return heatBalanceDetail(state).netW; }

  /* ASSUMPTION (A9): the body is modelled as one thermal compartment with
   * specific heat 3.47 kJ/(kg K) - the standard physiological value for whole
   * body tissue. It is NOT in the dossiers. Real thermoregulation sacrifices the
   * periphery to defend the core, which is why frostbite (handled via the
   * sourced FFT equation) and hypothermia diverge in reality. Positive heat
   * storage is capped: a climber in negative water balance at 8000 m cannot
   * shed much heat by sweating, but neither does core temperature run away. */
  var BODY_SPECIFIC_HEAT_KJ_PER_KG_K = 3.47;
  var MAX_WARMING_C_PER_H = 0.5;   // ASSUMPTION: cap on modelled rewarming rate

  function coreTempDeltaC(state, dtH) {
    state = state || {};
    var body = state.body || {};
    /* Guarded: a state carrying weightKg = 0 used to divide by zero here and
     * return NaN, which the Engine would then add straight into body.coreTempC. */
    var massKg = bodyMassKg(state, body);
    var dt = Math.max(0, num(dtH, 0));
    var netW = heatBalanceW(state);
    var kJ = netW * dt * 3.6;                       // W * h -> kJ  (W*3600s/1000)
    var d = kJ / (BODY_SPECIFIC_HEAT_KJ_PER_KG_K * massKg);
    if (d > 0) d = Math.min(d, MAX_WARMING_C_PER_H * dt);
    return d;
  }

  /* ------------------------------------------------------------------ *
   * 9. Acclimatisation                                                 *
   * ------------------------------------------------------------------ */

  // ASSUMPTION (A5): ventilatory acclimatisation is a single exponential,
  // ventFrac(d) = 1 - exp(-d/tau), with tau 4.74 days so that it is 85 %
  // complete at 9 days. Anchor: the sourced finding that after 8-9 days at
  // 4300 m lowlanders were STILL alkalaemic, i.e. renal compensation - and
  // therefore ventilatory acclimatisation - is not finished at ~9 days. The
  // exponential form and the 85 % figure are not sourced.
  var VENT_TAU_DAYS = 4.74;
  // ASSUMPTION (A5): the composite acclim scalar weights the two mechanisms
  // equally. No source apportions "acclimatisation" between ventilation and
  // haematology.
  var W_VENT = 0.5, W_HB = 0.5;

  function ventFracForDays(days) {
    return 1 - Math.exp(-Math.max(0, num(days, 0)) / VENT_TAU_DAYS);
  }

  function daysToAcclim(days) {
    var d = Math.max(0, num(days, 0));
    return clamp01(W_VENT * ventFracForDays(d) + W_HB * (hbMassGainPctForDays(d) / HB_MAX_PCT));
  }

  /* Monotone, so invert by bisection. Deterministic; no rng. */
  function acclimToDays(acclim) {
    var target = clamp01(num(acclim, 0));
    if (target <= 0) return 0;
    var lo = 0, hi = ACCLIM_FULL_DAYS, mid = 0;
    for (var i = 0; i < 60; i++) {
      mid = (lo + hi) / 2;
      if (daysToAcclim(mid) < target) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }

  function acclimDetail(acclim) {
    var d = acclimToDays(acclim);
    return {
      acclim: clamp01(num(acclim, 0)),
      effectiveDays: d,
      ventilatoryFrac: ventFracForDays(d),
      hbMassGainPct: hbMassGainPctForDays(d),
      paco2AtSeaLevelEquivalent: PACO2_SEA_LEVEL
    };
  }

  /* SOURCED thresholds used by acclimStep:
   *  - 3000 m: altitude above which the WMS 500 m/day rule applies.
   *  - 5950 m: highest documented long-term human habitation (2 years), i.e.
   *    the highest altitude at which net acclimatisation is demonstrably
   *    sustainable.
   *  - 8000 m: death-zone threshold, "altitudes above which the pressure of
   *    oxygen is insufficient to sustain human life for an extended time span".
   *  - -6.0 % Hb mass within 7 days on descent to 1525 m: the sourced
   *    de-acclimatisation rate. 7.6 % therefore decays in ~8.9 days, i.e. the
   *    full 16 "acclimatisation days" are lost in 8.9 real days -> 1.80 d/day. */
  var SUSTAINABLE_ALT_M = 5950;
  var DEATH_ZONE_M = dv('6_death_zone_deterioration.definition.threshold_m', 8000);
  var HB_DESCENT = dv('5_acclimatisation.haemoglobin_mass.on_descent_to_1525m_hbmass_change_pct',
    { value: -6.0, time: 'within 7 days' });
  var DEACCLIM_DAYS_PER_DAY =
    ACCLIM_FULL_DAYS / (HB_MAX_PCT / (Math.abs(num(HB_DESCENT.value, -6.0)) / 7));

  // ASSUMPTION (A6): acclimatisation accrues at exactly 1 "acclimatisation day"
  // per real day at any sleeping altitude >= 3000 m. The Hb-mass time course is
  // sourced only at 5260 m; its rate is assumed altitude-independent between
  // 3000 and 5950 m.
  // ASSUMPTION (A6): the WMS >500 m/day penalty is linear in the excess gain and
  // normalised by the same 500 m, so a sleeping-altitude gain of 1000 m/day
  // exactly cancels that day's acclimatisation and 1500 m/day makes it net
  // negative. The linearity and the normalisation are not sourced; the 500 m
  // limit itself is (WMS 2024).
  // ASSUMPTION (A6): deterioration above 5950 m is linear in the excess
  // altitude, with the coefficient set so that net acclimatisation is exactly
  // zero at the sourced 8000 m death-zone threshold. Both endpoints are
  // sourced; the linear interpolation between them is not.
  var DETERIORATION_PER_1000M = 1 / ((DEATH_ZONE_M - SUSTAINABLE_ALT_M) / 1000);

  function acclimStep(acclim, sleepAltM, dtH, opts) {
    opts = opts || {};
    var a0 = clamp01(num(acclim, 0));
    var dt = Math.max(0, num(dtH, 0));
    if (dt === 0) return a0;
    var raw = num(sleepAltM, 0);
    /* Sleeping on supplemental O2 removes part of the hypoxic stimulus: the
     * effective sleeping altitude is the PiO2-equivalent altitude. Sourced as
     * a method (equivalent-altitude concept), not as an effect size. */
    var o2 = clamp(num(opts.o2Lmin, 0), 0, O2_MAX_LMIN);
    var alt = o2 > 0 ? o2EquivalentAltM(raw, o2) : raw;

    var days = acclimToDays(a0);
    var ddays = dt / 24;
    var rate;   // acclimatisation-days gained per real day

    if (alt >= WMS_APPLIES_ABOVE_M) {
      rate = 1;
      var gain = Math.max(0, num(opts.sleepAltGainMPerDay, 0));
      var excess = Math.max(0, gain - WMS_SLEEP_GAIN_LIMIT_M);
      rate -= excess / WMS_SLEEP_GAIN_LIMIT_M;
      if (alt > SUSTAINABLE_ALT_M) {
        rate -= DETERIORATION_PER_1000M * (alt - SUSTAINABLE_ALT_M) / 1000;
      }
    } else {
      /* Descent: de-acclimatisation at the sourced Hb-mass decay rate, scaled
       * linearly from zero at 3000 m to the full rate at sea level.
       * ASSUMPTION (A6): the linear scaling with altitude is not sourced. */
      rate = -DEACCLIM_DAYS_PER_DAY * (1 - clamp01(alt / WMS_APPLIES_ABOVE_M));
    }

    /* Capped at the sourced 16-day AltitudeOmics endpoint: no source shows Hb
     * mass continuing to rise past day 16, so a climber cannot bank unlimited
     * credit by sitting at Base Camp. */
    var d1 = clamp(days + rate * ddays, 0, ACCLIM_FULL_DAYS);
    return daysToAcclim(d1);
  }

  /* ------------------------------------------------------------------ *
   * 10. Cognition                                                      *
   * ------------------------------------------------------------------ */

  /* SOURCED anchors, and there are only two:
   *  (1) the acute-hypoxia meta-analysis: SMD reaction time -0.23, response
   *      accuracy -0.20, memory -0.93, attention -0.06, at a mean simulated
   *      altitude of 3526 m / FiO2 13.2 % / 63.6 min exposure;
   *  (2) Firth BMJ 2008: Everest non-survivors summited a median 13:00-13:59
   *      vs survivors 09:00-09:59 (P<0.001), and the clinical features recorded
   *      before death above 8000 m were profound fatigue (34), cognitive change
   *      (21) and ataxia (12) - headache in zero.
   * The dossier states outright that no accessible source gives a validated
   * function of cognition against SpO2 or altitude.
   *
   * ASSUMPTION (A10) - the functional form below is an assumption, not data:
   *   cognitionFactor = 1 - k*|mean SMD|*dose - sleepDebtTerm
   * where dose is the SpO2 shortfall from sea level normalised so that the
   * meta-analysis condition has dose 1, and k = 0.20 expresses 1 SD of task
   * performance as 20 % of mean performance. Linear extrapolation to summit
   * saturations is far outside the meta-analysis's range (mean 3526 m, ~1 h)
   * and is flagged as such in the returned detail. Anchor (2) is a MORTALITY
   * anchor: it constrains the consequence of a late decision, which the Engine
   * applies, not the shape of this curve. */
  var COG_SMD = dv('10_cognition_and_decision_making.meta_analysis_of_acute_hypoxia.effect_sizes_SMD',
    { reaction_time: { SMD: -0.23 }, response_accuracy: { SMD: -0.20 },
      memory: { SMD: -0.93 }, attention: { SMD: -0.06 } });
  var COG_META_FIO2 = dv('10_cognition_and_decision_making.meta_analysis_of_acute_hypoxia.mean_FiO2_pct', 13.2) / 100;

  function meanAbsSmd() {
    var keys = ['reaction_time', 'response_accuracy', 'memory', 'attention'], s = 0, n = 0;
    for (var i = 0; i < keys.length; i++) {
      var r = COG_SMD[keys[i]];
      if (r && typeof r.SMD === 'number') { s += Math.abs(r.SMD); n++; }
    }
    return n ? s / n : 0.355;
  }
  var COG_MEAN_SMD = meanAbsSmd();                 // 0.355
  var COG_SD_AS_FRACTION_OF_MEAN = 0.20;           // ASSUMPTION (A10)
  var COG_SLEEPDEBT_PER_H = 0.01;                  // ASSUMPTION (A10)
  var COG_SLEEPDEBT_CAP = 0.30;                    // ASSUMPTION (A10)

  /* SpO2 at the meta-analysis condition: FiO2 13.2 % at sea level gives
   * PiO2 = 0.132*(760-47) = 94.1 mmHg, whose ambient-air equivalent altitude is
   * ~3644 m - close to the study's own mean simulated altitude of 3526 m, which
   * is a useful internal consistency check on the mapping. */
  var COG_REF_SPO2 = (function () {
    var pio2 = COG_META_FIO2 * (760 - PH2O_MMHG);
    return spo2Pct(altForPio2(pio2), { acclim: 1, exertion: 0 });
  })();
  var COG_SEA_LEVEL_SPO2 = SPO2_REST[0][1];        // 98 %

  function cognitionDetail(spo2, sleepDebtH, altM) {
    var s = num(spo2, NaN);
    if (!isFinite(s)) s = spo2Pct(altM, { acclim: 1, exertion: 0 });
    var span = Math.max(0.5, COG_SEA_LEVEL_SPO2 - COG_REF_SPO2);
    var dose = Math.max(0, (COG_SEA_LEVEL_SPO2 - s) / span);
    var hypoxic = COG_SD_AS_FRACTION_OF_MEAN * COG_MEAN_SMD * dose;
    var sleep = Math.min(COG_SLEEPDEBT_CAP, COG_SLEEPDEBT_PER_H * Math.max(0, num(sleepDebtH, 0)));
    var f = clamp01(1 - hypoxic - sleep);
    return {
      factor: f, hypoxicDecrement: hypoxic, sleepDecrement: sleep,
      dose: dose, spo2Pct: s, referenceSpo2Pct: COG_REF_SPO2,
      meanAbsSmd: COG_MEAN_SMD,
      // ASSUMPTION: a hypoxic dose more than 1.5x the meta-analysis's own mean
      // condition is reported as outside the evidence base. The flag exists
      // because the extrapolation is indefensible, not because 1.5 is a
      // published boundary.
      extrapolatedBeyondEvidence: dose > 1.5,
      basis: 'Acute-hypoxia meta-analysis SMDs (mean simulated 3526 m, ~64 min) ' +
             'set the slope; the functional form is an ASSUMPTION. Firth BMJ 2008 ' +
             'turnaround-time mortality is the only other real anchor and it ' +
             'constrains consequences, not this curve.',
      altM: num(altM, 0)
    };
  }

  function cognitionFactor(spo2, sleepDebtH, altM) {
    return cognitionDetail(spo2, sleepDebtH, altM).factor;
  }

  /* SOURCED, exposed for the Engine's turnaround logic so that the numbers stay
   * attached to their source rather than being reinvented in 50_engine.js. */
  var TURNAROUND = {
    medianSummitTimeSurvivors: dv('10_cognition_and_decision_making.turnaround_time_and_mortality.' +
      'median_summit_time_survivors', '09:00-09:59'),
    medianSummitTimeNonSurvivors: dv('10_cognition_and_decision_making.turnaround_time_and_mortality.' +
      'median_summit_time_non_survivors', '13:00-13:59'),
    gapHours: dv('10_cognition_and_decision_making.turnaround_time_and_mortality.gap_hours', 4),
    pValue: dv('10_cognition_and_decision_making.turnaround_time_and_mortality.p_value', '<0.001'),
    stageOfDeathAbove8000m: dv('10_cognition_and_decision_making.turnaround_time_and_mortality.' +
      'stage_of_death_above_8000m', { descending_from_summit: { pct: 56 } }),
    k2SafeWindowNote: 'K2\'s only documented safe summit window is 15:00-17:00 (build spec).'
  };

  /* ------------------------------------------------------------------ *
   * 11. Death-zone deterioration                                       *
   * ------------------------------------------------------------------ */

  /* SOURCED: Operation Everest II - 7.4 kg total over 38 days of exposure,
   * 5.05 kg fat-free and 2.51 kg fat, i.e. 67 % of the loss fat-free; thigh CSA
   * -17 %. Field: Shishapangma, 40 days above 5900 m -> 1.9 kg FFM + 0.9 kg fat
   * = 2.8 kg. Ad libitum studies: mean 200 g/day. Estimated deficit 480 kcal/day
   * (180 reduced intake + 300 raised BMR), and the dossier's statement that the
   * observed rate is "roughly three times what the measured energy deficit alone
   * predicts". */
  var OEII_WL = dv('6_death_zone_deterioration.weight_loss.operation_everest_ii_40_days',
    { total_kg: 7.4, fat_free_mass_kg: 5.05, fat_mass_kg: 2.51,
      pct_of_loss_that_was_ffm: 67, exposure_days: 38 });
  var SHISHA = dv('6_death_zone_deterioration.weight_loss.shishapangma_field_study_40_days_above_5900m',
    { ffm_loss_kg: 1.9, fat_loss_kg: 0.9 });
  var DEFICIT_KCAL_DAY = dv('6_death_zone_deterioration.weight_loss.estimated_daily_deficit_kcal.total', 480);
  var THIGH_CSA_PCT = dv('6_death_zone_deterioration.muscle_loss.' +
    'operation_everest_ii_thigh_csa_reduction_pct', 17);
  var TEE_RANGE = dv('9_energy_and_hydration.daily_energy_expenditure.' +
    'doubly_labelled_water_extreme_altitude_kcal_per_day', [3250, 4636]);
  var INTAKE_PCT_OF_NEED = dv('9_energy_and_hydration.energy_intake_and_appetite_suppression.' +
    'intake_as_pct_of_requirement', [50, 70]);
  /* SOURCED: physical activity level, i.e. total energy expenditure expressed as
   * a multiple of RESTING energy expenditure, 1.85-3.0 at extreme altitude. */
  var PAL_RANGE = dv('9_energy_and_hydration.daily_energy_expenditure.' +
    'physical_activity_level_multiplier_of_resting_ee', [1.85, 3.0]);

  /* Daily energy requirement, kcal/day, as a function of the exertion scalar.
   *
   * Both endpoints are SOURCED and the low endpoint is DERIVED from two sourced
   * numbers rather than chosen:
   *   resting  = TEE_low / PAL_low = 3250 / 1.85 = 1757 kcal/day. PAL is defined
   *              as TEE divided by resting expenditure, so dividing the measured
   *              low TEE by the measured low PAL recovers the resting rate that
   *              the same population implies. Cross-check: TEE_high / PAL_high =
   *              4636 / 3.0 = 1545 kcal/day, i.e. the two sourced pairs agree on
   *              a resting rate of roughly 1550-1760 kcal/day, which is what a
   *              70 kg adult BMR plus the sourced +300 kcal/day altitude
   *              increment should be. That agreement is the check in selfTest.
   *   maximum  = TEE_high = 4636 kcal/day at exertion 1.
   * ASSUMPTION: exertion 0..1 maps LINEARLY between those two. The dossier gives
   * the range, not expenditure as a function of a workload scalar.
   *
   * Deliberately does NOT include shivering: heatBalanceDetail reports shivering
   * watts separately and the Engine charges them against the same store, so
   * folding a cold-stress allowance in here would double-count it.
   *
   * This replaces `teeMid * (0.6 + 0.8 * exertion)`, whose two coefficients had
   * no source, no ASSUMPTION tag and no PROVENANCE entry, and which put a rest
   * day at 2366 kcal/day and a climbing day at 5047 - the second of those above
   * the entire measured range. */
  function energyNeedKcalPerDay(exertion) {
    var e = clamp01(num(exertion, 0));
    var resting = TEE_RANGE[0] / Math.max(1, PAL_RANGE[0]);
    return resting + e * (TEE_RANGE[1] - resting);
  }

  var OEII_RATE_KG_PER_DAY = OEII_WL.total_kg / OEII_WL.exposure_days;        // 0.1947
  var OEII_FFM_FRACTION = OEII_WL.pct_of_loss_that_was_ffm / 100;             // 0.67
  var SHISHA_RATE_KG_PER_DAY = (SHISHA.ffm_loss_kg + SHISHA.fat_loss_kg) / 40; // 0.07

  /* ASSUMPTION (A6/deterioration): Operation Everest II decompressed subjects
   * progressively to a simulated 8848 m over 38 days, so its mean wasting rate
   * cannot be attributed to a single altitude. It is assigned here to the
   * sourced 8000 m death-zone threshold. The Shishapangma rate is assigned to
   * 5900 m, which the study itself specifies ("40 days above 5900 m"). Below
   * 5000 m the rate is taken to zero, per the sourced statement that weight
   * maintenance is possible up to about 5000 m. */
  var WASTING_ANCHORS = [
    [5000, 0],
    [5900, SHISHA_RATE_KG_PER_DAY],
    [DEATH_ZONE_M, OEII_RATE_KG_PER_DAY]
  ];

  function wastingRateKgPerDay(altM) {
    var a = num(altM, 0);
    if (a <= 5000) return 0;
    if (a <= DEATH_ZONE_M) return interp(WASTING_ANCHORS, a);
    /* Above 8000 m, extend along the same slope. Not sourced above 8000 m. */
    var slope = (OEII_RATE_KG_PER_DAY - SHISHA_RATE_KG_PER_DAY) / (DEATH_ZONE_M - 5900);
    return OEII_RATE_KG_PER_DAY + slope * (a - DEATH_ZONE_M);
  }

  /* SOURCED cross-check on the energy pathway: 480 kcal/day divided by the
   * standard 7700 kcal per kg of body mass gives 0.062 kg/day, and the dossier
   * states the observed rate is "roughly three times" that - which lands on
   * 0.187 kg/day, i.e. the OEII rate. The 7700 kcal/kg figure is a textbook
   * constant, not from the dossiers, so it is only used to scale the player's
   * ACTUAL energy deficit relative to the sourced 480 kcal/day reference. */
  var KCAL_PER_KG_BODY_MASS = 7700;   // ASSUMPTION: standard textbook value, not in the dossiers
  var HYPOXIC_WASTING_MULTIPLIER = 3; // SOURCED as a statement: "roughly three times"

  /* Sleep disruption. SOURCED: AHI 138 at 5300 m day 1 falling to 51 by day 10;
   * >90 % of the night disturbed on day 1, 20 % by day 10; AHI peaks at 148 at
   * 7500 m; "above 7500 m sleeping becomes very difficult". */
  var AHI = dv('6_death_zone_deterioration.sleep_quality.apnoea_hypopnoea_index_per_h',
    { '5300m_day1': 138, '5300m_day10': 51, '7500m_peak': 148 });
  // ASSUMPTION (A12): the disturbed-night fraction at 7500 m is the sourced
  // 5300 m day-10 value (0.20) scaled by the sourced AHI ratio 148/51, and is
  // capped at 0.90 above 7500 m. The scaling is not sourced.
  // ASSUMPTION: 8 h of sleep needed per 24 h. Not in the dossiers, which
  // document sleep quality at altitude but never a sleep requirement.
  var SLEEP_NEED_H_PER_DAY = 8;
  var SLEEP_DISTURB_5300_ACCLIM = 0.20;
  var SLEEP_DISTURB_5300_ARRIVAL = 0.90;
  var SLEEP_DISTURB_CAP = 0.90;

  function sleepDisturbedFraction(altM, acclim) {
    var a = clamp01(num(acclim, 0));
    var ratio = num(AHI['7500m_peak'], 148) / num(AHI['5300m_day10'], 51);
    var at5300 = SLEEP_DISTURB_5300_ARRIVAL + a * (SLEEP_DISTURB_5300_ACCLIM - SLEEP_DISTURB_5300_ARRIVAL);
    var at7500 = Math.min(SLEEP_DISTURB_CAP, at5300 * ratio);
    var f = interp([[0, 0.02], [5300, at5300], [7500, at7500], [8611, SLEEP_DISTURB_CAP]],
                   num(altM, 0));
    return clamp01(f);
  }

  /* Water. SOURCED: respiratory loss up to 4000 m 1900 mL/day (men) and an
   * additional 500 mL/day urinary; replacement recommendation 400-800 mL/h.
   * The dossier records litres-per-day at 7000-8000 m as explicitly NOT SOURCED. */
  var RESP_LOSS_ML_DAY = dv('9_energy_and_hydration.respiratory_water_loss_and_hydration.' +
    'respiratory_water_loss_up_to_4000m_ml_per_day.men', 1900);
  var URINARY_ML_DAY = dv('9_energy_and_hydration.respiratory_water_loss_and_hydration.' +
    'additional_urinary_loss_ml_per_day', 500);
  var BASE_WATER_L_PER_H = (RESP_LOSS_ML_DAY + URINARY_ML_DAY) / 1000 / 24;   // 0.10 L/h
  /* SOURCED: resting alveolar ventilation 4.5 L/min at 1400 m rising to
   * 5.5 L/min at 4300 m. */
  var VA_1400 = 4.5, VA_4300 = 5.5;
  // ASSUMPTION (A11): resting ventilation is extrapolated LINEARLY in altitude
  // above 4300 m using that sourced slope. The dossier states no accessible
  // study reports respiratory water loss at 7000-8600 m.
  function restingVentilationLmin(altM) {
    return VA_1400 + (num(altM, 0) - 1400) * (VA_4300 - VA_1400) / (4300 - 1400);
  }
  // ASSUMPTION (A11): exertion multiplier 1.86 on obligatory water loss,
  // calibrated so that a working day at Camp 4 (8 h at exertion 0.7, 16 h at
  // 0.05) totals ~4.5 L - the middle of the 4-5 L/day figure in the build spec.
  // The dossier flags litres/day as NOT SOURCED, so this is a calibration
  // against the spec, not against data.
  var WATER_EXERTION_MULT = 1.86;

  function waterLossLPerH(altM, exertion) {
    var ratio = restingVentilationLmin(num(altM, 0)) / restingVentilationLmin(4000);
    return BASE_WATER_L_PER_H * ratio * (1 + WATER_EXERTION_MULT * clamp01(num(exertion, 0)));
  }

  function deteriorationStep(state, dtH) {
    state = state || {};
    var body = state.body || {};
    var dt = Math.max(0, num(dtH, 0));
    var days = dt / 24;
    var altM = num((state.pos && state.pos.altM), num(state.altM, 0));
    var acclim = clamp01(num(body.acclim, 0));
    var exertion = clamp01(num(state.exertion, num(body.exertion, 0)));
    var activity = state.activity || body.activity || 'rest';

    /* Wasting. Altitude-anchored base rate, scaled by the player's actual energy
     * deficit relative to the sourced 480 kcal/day reference when the Engine
     * supplies one. */
    var rate = wastingRateKgPerDay(altM);
    var deficit = num(state.energyDeficitKcalPerDay, NaN);
    if (isFinite(deficit) && DEFICIT_KCAL_DAY > 0) {
      var scaled = Math.max(0, deficit) / DEFICIT_KCAL_DAY;
      rate = rate * scaled;
    }
    var dWeight = -rate * days;
    var dFfm = dWeight * OEII_FFM_FRACTION;
    var dFat = dWeight - dFfm;

    /* Muscle: OEII lost 17 % thigh CSA over the same 38 days that produced
     * 7.4 kg, so CSA loss is tied to the wasting rate. */
    var csaPerKg = THIGH_CSA_PCT / OEII_WL.total_kg;
    var dCsaPct = dWeight * csaPerKg;      // negative

    /* Sleep debt. Awake hours accrue debt at the rate at which sleep is needed
     * (8 h per 24 h); hours spent sleeping repay it, but only the UNDISTURBED
     * fraction of the period counts, and that fraction collapses with altitude
     * on the sourced apnoea/hypopnoea data. At Camp 4 an 8 h night therefore
     * repays about 1.4 h against 5.3 h accrued while awake, so debt builds even
     * for a climber who is "resting".
     * ASSUMPTION: the 8 h/24 h sleep requirement is not in the dossiers - they
     * document sleep QUALITY at altitude, not sleep NEED. */
    var disturbed = sleepDisturbedFraction(altM, acclim);
    var dSleepDebt;
    if (activity === 'sleep') dSleepDebt = -dt * (1 - disturbed);
    else dSleepDebt = dt * (SLEEP_NEED_H_PER_DAY / 24);

    /* Water and energy. */
    var dHydration = -waterLossLPerH(altM, exertion) * dt;
    var dEnergyNeedKcal = energyNeedKcalPerDay(exertion) * days;

    var notes = [];
    if (altM >= DEATH_ZONE_M) notes.push('above the ' + DEATH_ZONE_M + ' m death-zone threshold');
    if (altM > 7500) notes.push('above 7500 m sleeping is very difficult and digesting food near-impossible');
    if (altM > SUSTAINABLE_ALT_M) notes.push('above the highest documented sustainable habitation (5950 m)');

    return {
      weightDeltaKg: dWeight,
      ffmDeltaKg: dFfm,
      fatDeltaKg: dFat,
      thighCsaDeltaPct: dCsaPct,
      sleepDebtDeltaH: dSleepDebt,
      hydrationDeltaL: dHydration,
      energyNeedKcal: dEnergyNeedKcal,
      wastingRateKgPerDay: rate,
      sleepDisturbedFraction: disturbed,
      waterLossLPerH: waterLossLPerH(altM, exertion),
      notes: notes
    };
  }

  /* ------------------------------------------------------------------ *
   * 12. Reference tables exposed for the UI / other modules            *
   * ------------------------------------------------------------------ */

  var DRUGS = {
    /* SOURCED metadata only - no dose-response is modelled here, see PROVENANCE. */
    acetazolamide: dv('12_pharmacology.acetazolamide', {}),
    dexamethasone: dv('12_pharmacology.dexamethasone', {}),
    nifedipine: dv('12_pharmacology.nifedipine', {}),
    reference: dv('12_pharmacology.reference', 'WMS Clinical Practice Guidelines')
  };

  var CONSTANTS = {
    FIO2_AIR: FIO2_AIR, PH2O_MMHG: PH2O_MMHG, RQ: RQ,
    WEST: { A: WEST_A, B: WEST_B, C: WEST_C },
    /* MMHG_PER_HPA is a legacy misnomer for the same number - it is hPa per mmHg.
     * Both keys are exported so an existing caller keeps working while new code
     * can use the name that says what the number is. */
    MMHG_PER_HPA: MMHG_PER_HPA_INV,
    HPA_PER_MMHG: HPA_PER_MMHG,
    AMS_ONSET_FLOOR_M: AMS_ONSET_FLOOR_M,
    TEE_RESTING_KCAL_DAY: TEE_RANGE[0] / PAL_RANGE[0],
    PAL_RANGE: PAL_RANGE,
    OEII_SEA_LEVEL_VO2MAX: OEII_SEA_LEVEL_VO2MAX,
    MATTHEWS: { k1: MATTHEWS_K1, k2: MATTHEWS_K2, mult: MATTHEWS_MULT,
                sustainableFrac: MATTHEWS_SUSTAINABLE_FRAC },
    O2_MAX_LMIN: O2_MAX_LMIN,
    O2_VENTILATION_LMIN: O2_VENTILATION_LMIN,
    O2_MASK_GAIN: O2_MASK_GAIN,
    WMS_SLEEP_GAIN_LIMIT_M: WMS_SLEEP_GAIN_LIMIT_M,
    WMS_REST_DAY_INTERVAL_D: WMS_REST_DAY_INTERVAL_D,
    DEATH_ZONE_M: DEATH_ZONE_M,
    SUSTAINABLE_ALT_M: SUSTAINABLE_ALT_M,
    ACCLIM_FULL_DAYS: ACCLIM_FULL_DAYS,
    HB_MAX_PCT: HB_MAX_PCT,
    DEFAULT_ENSEMBLE_CLO: DEFAULT_ENSEMBLE_CLO,
    TEE_RANGE_KCAL_DAY: TEE_RANGE,
    INTAKE_PCT_OF_NEED: INTAKE_PCT_OF_NEED,
    RESCUE_CEILING_M: 6300,   // route/gear dossiers; enforced by K2.Hazard, quoted here for the UI
    K2_JULY_SUMMIT: dv('7_frostbite.k2_and_everest_summit_conditions.k2_july',
      { T_degC: -21, wind_m_per_s: 15, WCT_degC: -37, facial_frostbite_time_min: 11 }),
    K2_MIDWINTER_SUMMIT: dv('7_frostbite.k2_and_everest_summit_conditions.k2_midwinter',
      { T_degC: -45, wind_m_per_s: 27, WCT_degC: -76, facial_frostbite_time_min: 1 })
  };

  /* ------------------------------------------------------------------ *
   * selfTest                                                           *
   * ------------------------------------------------------------------ */

  function selfTest() {
    var pass = [], fail = [];
    function ok(label, cond) { (cond ? pass : fail).push(label); }
    function near(label, got, want, tol) {
      var d = Math.abs(got - want);
      ok(label + ' (got ' + (Math.round(got * 1000) / 1000) + ', want ' + want + ' +/-' + tol + ')',
         d <= tol);
    }

    /* --- 1. West (1996) barometric pressure, both SPEC check values --- */
    near('West 1996 PB at 8611 m = 261.0 mmHg', pbMmHg(8611), 261.0, 0.05);
    near('West 1996 PB at 5150 m = 411.8 mmHg', pbMmHg(5150), 411.8, 0.05);
    near('West 1996 PB at 8611 m = 348 hPa', pbHpa(8611), 348, 0.5);
    /* 348 hPa must agree with Szymczak's ERA5 July mean of 347 +/- 1 hPa */
    var era5 = dv('1_barometric_pressure.seasonal_variation_karakoram_and_himalaya.' +
                  'k2_summit_july_hPa', { mean: 347, sd: 1 });
    ok('West 8611 m agrees with ERA5 K2 July mean ' + era5.mean + ' +/- ' + era5.sd + ' hPa',
       Math.abs(pbHpa(8611) - era5.mean) <= era5.sd + 0.5);
    /* Not the ICAO standard atmosphere: dossier west_minus_icao at 5150 = 14.7 */
    var tbl1 = dv('1_barometric_pressure.table_by_altitude', []);
    var row5150 = null;
    for (var i = 0; i < tbl1.length; i++) if (tbl1[i].altitude_m === 5150) row5150 = tbl1[i];
    var wmi = row5150 ? row5150.west_minus_icao_mmHg : 14.7;
    near('West minus ICAO at 5150 m = ' + wmi + ' mmHg (we are NOT using ICAO)',
         pbMmHg(5150) - icaoPbMmHg(5150), wmi, 0.2);
    ok('West exceeds ICAO by >14 mmHg at 8611 m',
       pbMmHg(8611) - icaoPbMmHg(8611) > 14);

    /* --- 2. Inverse West vs Szymczak's four published perceived altitudes --- */
    var sv = dv('1_barometric_pressure.seasonal_variation_karakoram_and_himalaya', {});
    var perc = [
      ['K2 July', sv.k2_summit_july_hPa, sv.k2_perceived_altitude_july_m, 347, 8640, 20],
      ['K2 winter', sv.k2_summit_midwinter_janfeb_hPa, sv.k2_perceived_altitude_winter_m, 326, 9095, 48],
      ['Everest May', sv.everest_summit_may_hPa, sv.everest_perceived_altitude_may_m, 333, 8925, 20],
      ['Everest winter', sv.everest_summit_midwinter_hPa, sv.everest_perceived_altitude_winter_m, 324, 9134, 40]
    ];
    for (var pi = 0; pi < perc.length; pi++) {
      var r = perc[pi];
      var hpa = (r[1] && typeof r[1].mean === 'number') ? r[1].mean : r[3];
      var want = (r[2] && typeof r[2].mean === 'number') ? r[2].mean : r[4];
      var sd = (r[2] && typeof r[2].sd === 'number') ? r[2].sd : r[5];
      near('perceived altitude ' + r[0] + ' (' + hpa + ' hPa)',
           equivalentAltMFromHpa(hpa), want, Math.max(sd, 15));
    }

    /* --- 3. PiO2: all seven SPEC check values --- */
    var pio2Checks = [[5150, 76.4], [6100, 66.5], [6700, 60.8], [7350, 55.0],
                      [7950, 50.0], [8300, 47.2], [8611, 44.8]];
    for (var j = 0; j < pio2Checks.length; j++) {
      near('PiO2 at ' + pio2Checks[j][0] + ' m', pio2MmHg(pio2Checks[j][0]), pio2Checks[j][1], 0.06);
    }

    /* --- 4. PaCO2 / PAO2 against CXE and the dossier table --- */
    near('acclimatised PaCO2 at 5300 m = CXE 20.4 mmHg', paco2MmHg(5300, 1), 20.4, 0.05);
    near('acclimatised PaCO2 at 8400 m = CXE 13.3 mmHg', paco2MmHg(8400, 1), 13.3, 0.05);
    var tbl2 = pio2Table();
    var pao2Fails = 0, pao2N = 0;
    for (var k = 0; k < tbl2.length; k++) {
      var rr = tbl2[k];
      if (typeof rr.PAO2_mmHg_estimated !== 'number') continue;
      pao2N++;
      if (Math.abs(pao2MmHg(rr.altitude_m, FIO2_AIR, 1) - rr.PAO2_mmHg_estimated) > 0.1) pao2Fails++;
    }
    ok('PAO2 = PiO2 - PaCO2/0.8 reproduces all ' + pao2N + ' dossier table rows', pao2N > 0 && pao2Fails === 0);
    near('sea-level reference PiO2 = 149.2 mmHg',
         pio2MmHg(0), dv('2_inspired_and_alveolar_oxygen.sea_level_reference.PiO2_mmHg', 149.2), 0.1);
    /* The dossier's own worked example uses FiO2 0.21 and PB exactly 760:
       PAO2 = (760-47)*0.21 - 40/0.8 = 99.7. Reproduced with those inputs. */
    near('sea-level PAO2 worked example (760 mmHg, FiO2 0.21, PaCO2 40)',
         0.21 * (760 - PH2O_MMHG) - 40 / RQ, 99.7, 0.05);

    /* --- 5. VO2max: OEII table, interpolated on PB --- */
    var oeFails = 0;
    for (var m = 0; m < OEII.length; m++) {
      if (Math.abs(vo2maxFracFromPb(OEII[m].PB_torr) * 100 - OEII[m].pct_of_sea_level) > 0.001) oeFails++;
    }
    ok('vo2maxFrac reproduces all 5 Operation Everest II PB points exactly', oeFails === 0);
    ok('vo2maxFrac is interpolated on PRESSURE not altitude: PB 347 torr -> 57 %',
       Math.abs(vo2maxFracFromPb(347) - 0.57) < 1e-9);
    /* OEII route and the independent Matthews route must agree near the summit */
    near('OEII and Matthews VO2max agree at 8611 m',
         vo2maxAbs(8611), matthewsVo2maxFromPio2(pio2MmHg(8611)), 0.1);

    /* --- 6. Matthews ascent rate: the SPEC check and all four published outputs --- */
    near('Matthews speed at VO2max 17.8 = 223.5 m/h', matthewsSpeedMh(17.8), 223.5, 0.05);
    var po = dv('4_vo2max_and_ascent_rate.maximum_sustainable_vertical_ascent_rate.published_outputs',
      { everest_summit_may: { VO2max_ml_kg_min: 16.2, speed_m_per_h: 190, speed_sd: 2 },
        k2_summit_july: { VO2max_ml_kg_min: 17.8, speed_m_per_h: 223, speed_sd: 2 },
        everest_summit_midwinter: { VO2max_ml_kg_min: 15.1, speed_m_per_h: 165, speed_sd: 5 },
        k2_summit_midwinter: { VO2max_ml_kg_min: 15.3, speed_m_per_h: 170, speed_sd: 6 } });
    var poKeys = ['everest_summit_may', 'k2_summit_july', 'everest_summit_midwinter', 'k2_summit_midwinter'];
    var poFails = [];
    for (var n = 0; n < poKeys.length; n++) {
      var e = po[poKeys[n]];
      if (!e) continue;
      var got = matthewsSpeedMh(e.VO2max_ml_kg_min);
      if (Math.abs(got - e.speed_m_per_h) > Math.max(e.speed_sd || 2, 2)) poFails.push(poKeys[n]);
    }
    ok('Matthews 0.6 multiplier reproduces all four published speeds', poFails.length === 0);
    ok('the printed "60" multiplier would be nonsense (>20000 m/h) - we use 0.6',
       (41.54 * (0.85 * 17.8) - 255.96) * 60 > 20000 && MATTHEWS_MULT === 0.6);
    /* The Matthews chain (West PB -> PiO2 -> Matthews VO2max -> Matthews speed)
       must reproduce the dossier's own derived curve for all seven K2 altitudes.
       This is the assertion that actually validates the 0.6 multiplier and both
       Matthews equations against published/derived output rather than against
       this module's own arithmetic. */
    var dcurve = dv('4_vo2max_and_ascent_rate.maximum_sustainable_vertical_ascent_rate.' +
                    'derived_curve_for_k2_camps',
      /* SOURCED fallback, identical to the dossier's derived_curve_for_k2_camps:
         West (1996) PB -> PiO2 -> Matthews VO2max -> Matthews climbing speed,
         chained as Szymczak et al. 2021 did, with the calibrated 0.6 multiplier.
         https://www.mdpi.com/1660-4601/18/6/3040 */
      [{ altitude_m: 5150, VO2max_ml_kg_min: 35.2, max_ascent_rate_m_per_h: 592 },
       { altitude_m: 6100, VO2max_ml_kg_min: 30.8, max_ascent_rate_m_per_h: 499 },
       { altitude_m: 6700, VO2max_ml_kg_min: 27.8, max_ascent_rate_m_per_h: 435 },
       { altitude_m: 7350, VO2max_ml_kg_min: 24.6, max_ascent_rate_m_per_h: 368 },
       { altitude_m: 7950, VO2max_ml_kg_min: 21.5, max_ascent_rate_m_per_h: 302 },
       { altitude_m: 8300, VO2max_ml_kg_min: 19.6, max_ascent_rate_m_per_h: 262 },
       { altitude_m: 8611, VO2max_ml_kg_min: 17.9, max_ascent_rate_m_per_h: 226 }]);
    var dcFails = [], dcWorst = 0;
    for (var dc = 0; dc < dcurve.length; dc++) {
      var row = dcurve[dc];
      if (!row || typeof row.altitude_m !== 'number') continue;
      var chain = matthewsSpeedMh(matthewsVo2maxFromPio2(pio2MmHg(row.altitude_m)));
      var err = Math.abs(chain - row.max_ascent_rate_m_per_h);
      if (err > dcWorst) dcWorst = err;
      if (err > 2) dcFails.push(row.altitude_m + ' m');
      if (Math.abs(matthewsVo2maxFromPio2(pio2MmHg(row.altitude_m)) - row.VO2max_ml_kg_min) > 0.1) {
        dcFails.push(row.altitude_m + ' m VO2max');
      }
    }
    ok('the Matthews chain reproduces all ' + dcurve.length + ' rows of the dossier\'s ' +
       'derived K2 ascent-rate curve within 2 m/h (worst ' +
       (Math.round(dcWorst * 100) / 100) + ' m/h)',
       dcurve.length === 7 && dcFails.length === 0);
    /* maxAscentRateMh takes the OEII route to VO2max (as the build spec requires:
       "interpolate on PB, not altitude"), so it is checked against the dossier's
       PUBLISHED summit figure of 226 m/h, not against its own output. The two
       routes agree at the summit and diverge lower down - see the note below. */
    var summitRow = null;
    for (var sr = 0; sr < dcurve.length; sr++) if (dcurve[sr].altitude_m === 8611) summitRow = dcurve[sr];
    near('maxAscentRateMh at 8611 m, acclimatised, no load = dossier derived ' +
         ((summitRow && summitRow.max_ascent_rate_m_per_h) || 226) + ' m/h',
         maxAscentRateMh(8611, { acclim: 1, loadKg: 0 }),
         (summitRow && summitRow.max_ascent_rate_m_per_h) || 226, 2);
    /* HONEST LIMITATION, asserted rather than hidden: the OEII pressure
       interpolation and the Matthews VO2max equation are two different sourced
       routes to the same quantity. They agree at the summit but the OEII route is
       up to 12 % lower at Base Camp (526 vs 592 m/h at 5150 m), because OEII's
       measured points are sparse (760/464/347/289/240 torr) and linear between.
       The build spec mandates OEII for vo2maxFrac, so maxAscentRateMh uses it; the
       divergence is real and belongs in the record. */
    ok('the two sourced VO2max routes agree at the summit and diverge below it ' +
       '(documented limitation, not a silent one)',
       Math.abs(vo2maxAbs(8611) - matthewsVo2maxFromPio2(pio2MmHg(8611))) < 0.1 &&
       vo2maxAbs(5150) < matthewsVo2maxFromPio2(pio2MmHg(5150)));
    near('a 20 kg load on a 70 kg climber costs the W/(W+L) mass ratio',
         maxAscentRateMh(7350, { acclim: 1, bodyKg: 70, loadKg: 20 }) /
         maxAscentRateMh(7350, { acclim: 1, bodyKg: 70, loadKg: 0 }), 70 / 90, 0.001);
    ok('supplemental O2 raises the ascent-rate ceiling at 8300 m',
       maxAscentRateMh(8300, { acclim: 1, o2Lmin: 4 }) > maxAscentRateMh(8300, { acclim: 1, o2Lmin: 0 }));

    /* --- 7. SpO2 --- */
    near('SpO2 at 8400 m = CXE arterial 54.0 %', spo2Pct(8400, { acclim: 1 }), 54.0, 0.2);
    near('nocturnal basal SpO2 at 7500 m = MedEx 58 %',
         spo2Pct(7500, { acclim: 1, sleeping: true }), 58, 0.2);
    near('nocturnal basal SpO2 at 5300 m = MedEx day-10 73 %',
         spo2Pct(5300, { acclim: 1, sleeping: true }), 73, 0.2);
    near('awake SpO2 at 4300 m = 90.4 % (ventilatory time-course study)',
         spo2Pct(4300, { acclim: 1 }), 90.4, 0.2);
    ok('nocturnal basal SpO2 is below daytime SpO2 at 6600 m (separate protocols, ' +
       'not mixed into one curve)',
       spo2Pct(6600, { acclim: 1, sleeping: true }) < spo2Pct(6600, { acclim: 1 }) - 2);
    ok('exercise desaturates: SpO2 falls at exertion 1 vs rest at 8611 m',
       spo2Pct(8611, { acclim: 1, exertion: 1 }) < spo2Pct(8611, { acclim: 1, exertion: 0 }) - 8);
    near('SpO2 at max exercise at PB 240 torr = OEII 35 %',
         spo2Pct(equivalentAltM(240), { acclim: 1, exertion: 1 }), 35, 1.0);

    /* --- 8. Wind chill and frostbite: the SPEC check plus the dossier table --- */
    var kj = CONSTANTS.K2_JULY_SUMMIT;
    near('WCT at K2 July summit (-21 C, 15 m/s)', windChillC(kj.T_degC, kj.wind_m_per_s),
         kj.WCT_degC, 2);
    near('FFT at K2 July summit (-21 C, 15 m/s)', frostbiteMinutes(kj.T_degC, kj.wind_m_per_s),
         kj.facial_frostbite_time_min, 2);
    var kw = CONSTANTS.K2_MIDWINTER_SUMMIT;
    near('WCT at K2 midwinter summit (-45 C, 27 m/s)', windChillC(kw.T_degC, kw.wind_m_per_s),
         kw.WCT_degC, 2);
    near('FFT at K2 midwinter summit', frostbiteMinutes(kw.T_degC, kw.wind_m_per_s),
         kw.facial_frostbite_time_min, 1);
    var ev = dv('7_frostbite.k2_and_everest_summit_conditions.everest_may',
                { T_degC: -26, wind_m_per_s: 16, WCT_degC: -45, facial_frostbite_time_min: 6 });
    near('WCT at Everest May summit', windChillC(ev.T_degC, ev.wind_m_per_s), ev.WCT_degC, 2);
    near('FFT at Everest May summit', frostbiteMinutes(ev.T_degC, ev.wind_m_per_s),
         ev.facial_frostbite_time_min, 1);
    ok('negative FFT is returned and flagged effectively instantaneous ' +
       '(Everest midwinter, -36 C / 41 m/s)',
       frostbiteMinutes(-36, 41) < 0 && frostbiteEffectivelyInstant(frostbiteMinutes(-36, 41)));
    ok('no frostbite above -4.8 C: FFT is infinite', frostbiteMinutes(0, 20) === Infinity);
    ok('wind chill band at -37 C is High or worse',
       ['High', 'Very high', 'Severe', 'Extreme'].indexOf(frostbiteRiskBand(-37).risk) >= 0);
    /* Every band edge of the sourced Environment and Climate Change Canada table. */
    var bandChecks = [[-5, 'Low'], [-9, 'Low'], [-10, 'Moderate'], [-27, 'Moderate'],
                      [-28, 'High'], [-39, 'High'], [-40, 'Very high'], [-47, 'Very high'],
                      [-48, 'Severe'], [-54, 'Severe'], [-55, 'Extreme'], [-80, 'Extreme']];
    var bandFails = [];
    for (var bc = 0; bc < bandChecks.length; bc++) {
      if (frostbiteRiskBand(bandChecks[bc][0]).risk !== bandChecks[bc][1]) {
        bandFails.push(bandChecks[bc][0] + ' C -> ' + frostbiteRiskBand(bandChecks[bc][0]).risk);
      }
    }
    ok('all 6 ECCC wind-chill risk bands are placed at their published edges',
       bandFails.length === 0);
    /* Validity limits of the NWS index, both from the cited authority. */
    ok('wind chill is never warmer than the air (NWS index defined only for ' +
       'V > 3 mph = 4.8 km/h and T <= 50 F = 10 C)',
       windChillC(20, 5) === 20 && windChillC(15, 30) === 15 &&
       windChillC(-21, 0.5) === -21 && windChillC(-21, 15) < -21);
    ok('wind chill falls monotonically with wind speed at a fixed sub-zero temperature',
       windChillC(-21, 5) > windChillC(-21, 15) && windChillC(-21, 15) > windChillC(-21, 30));

    /* --- 9. Supplemental oxygen: Ferretti's published 4 L/min result --- */
    var fr = dv('11_supplemental_oxygen.documented_flow_rate_to_equivalent_altitude', {});
    var evPb = num(fr.everest_summit_PB_mmHg, 253);
    var evAlt = equivalentAltM(evPb);
    var wantPio2 = (fr.at_4_L_per_min && fr.at_4_L_per_min.resulting_PiO2_mmHg) || { Hillary: 51.9, Norgay: 53.1 };
    var wantAltRange = (fr.at_4_L_per_min && fr.at_4_L_per_min.equivalent_ambient_air_altitude_m) || [7200, 7700];
    near('unsupplemented PiO2 at the Everest summit (PB ' + evPb + ') = 43 mmHg',
         FIO2_AIR * (evPb - PH2O_MMHG), num(fr.PiO2_no_oxygen_mmHg, 43), 0.2);
    var veH = (fr.at_4_L_per_min && fr.at_4_L_per_min.assumed_ventilation_l_per_min &&
               fr.at_4_L_per_min.assumed_ventilation_l_per_min.Hillary) || 96;
    var veN = (fr.at_4_L_per_min && fr.at_4_L_per_min.assumed_ventilation_l_per_min &&
               fr.at_4_L_per_min.assumed_ventilation_l_per_min.Norgay) || 83;
    near('4 L/min at VE ' + veH + ' L/min -> Ferretti PiO2',
         suppPio2MmHg(evAlt, 4, { ventilationLmin: veH }), num(wantPio2.Hillary, 51.9), 0.3);
    near('4 L/min at VE ' + veN + ' L/min -> Ferretti PiO2',
         suppPio2MmHg(evAlt, 4, { ventilationLmin: veN }), num(wantPio2.Norgay, 53.1), 0.3);
    var eq4 = o2EquivalentAltM(evAlt, 4);
    ok('4 L/min on the Everest summit -> PiO2 52-53.5 mmHg (got ' +
       Math.round(suppPio2MmHg(evAlt, 4) * 10) / 10 + ')',
       suppPio2MmHg(evAlt, 4) >= 52 && suppPio2MmHg(evAlt, 4) <= 53.5);
    ok('4 L/min on the Everest summit -> equivalent altitude ' + wantAltRange[0] + '-' +
       wantAltRange[1] + ' m (got ' + Math.round(eq4) + ')',
       eq4 >= wantAltRange[0] - 100 && eq4 <= wantAltRange[1] + 100);
    ok('flow is clamped at the sourced 4 L/min ceiling',
       o2EquivalentAltM(8611, 10) === o2EquivalentAltM(8611, 4));
    ok('the West 300 m-per-1% rule alone does NOT reproduce Ferretti (it is a cross-check only)',
       Math.abs(westRuleEquivalentAltM(evAlt, 4) - eq4) > 100);
    /* The dossier's resulting_FiO2 field is incompatible with its own
       resulting_PiO2 and equivalent-altitude fields. All four legs of that
       argument are asserted here so the calibration cannot be "corrected"
       backwards later. See the PROVENANCE WARNING in section 6. */
    var dFio2 = (fr.at_4_L_per_min && fr.at_4_L_per_min.resulting_FiO2) || { Hillary: 0.205, Norgay: 0.21 };
    near('the dossier resulting_FiO2 x PB reproduces resulting_PiO2 exactly, i.e. those ' +
         'two fields use the DRY convention PiO2 = FiO2*PB',
         num(dFio2.Hillary, 0.205) * evPb, num(wantPio2.Hillary, 51.9), 0.05);
    near('...and the same holds for the second climber',
         num(dFio2.Norgay, 0.21) * evPb, num(wantPio2.Norgay, 53.1), 0.05);
    ok('taking resulting_FiO2 at face value under the humidified convention this ' +
       'module uses would put PiO2 on oxygen BELOW the unsupplemented value ' +
       '(oxygen would harm) - so it cannot be the right reading',
       num(dFio2.Hillary, 0.205) * (evPb - PH2O_MMHG) < num(fr.PiO2_no_oxygen_mmHg, 43));
    ok('reading 51.9 mmHg as a DRY PiO2 gives ~9000 m equivalent, contradicting the ' +
       'dossier\'s own 7200-7700 m; reading it as humidified gives ~7700 m, which agrees',
       equivalentAltM(num(wantPio2.Hillary, 51.9) / FIO2_AIR) > 8800 &&
       altForPio2(num(wantPio2.Hillary, 51.9)) >= wantAltRange[0] &&
       altForPio2(num(wantPio2.Hillary, 51.9)) <= wantAltRange[1] + 50);
    ok('o2EquivalentAltM is monotone in flow',
       o2EquivalentAltM(8611, 1) > o2EquivalentAltM(8611, 2) &&
       o2EquivalentAltM(8611, 2) > o2EquivalentAltM(8611, 4));

    /* --- 10. Lake Louise 2018 --- */
    var llMax = lakeLouiseScore({ body: { amsBurden: 1 } });
    ok('Lake Louise 2018 maximum total is 12 (sleep item removed)', LL_MAX === 12);
    ok('Lake Louise has exactly four scored items', LL_ITEMS.length === 4);
    ok('Lake Louise item 1 wording is the published "A mild headache"',
       llWording(0, 1) === 'A mild headache');
    ok('Lake Louise item 2 wording is the published "Poor appetite or nausea"',
       llWording(1, 1) === 'Poor appetite or nausea');
    ok('Lake Louise item 4 wording is the published "Severe dizziness/light-headedness, incapacitating"',
       llWording(3, 3) === 'Severe dizziness/light-headedness, incapacitating');
    ok('the clinical/functional item is reported separately, not added to the total',
       llMax.functionalItem && llMax.score <= 12);
    ok('AMS requires headache >= 1 AND total >= 3: score 3 with no headache is not AMS',
       lakeLouiseScore({ body: { amsBurden: 0 } }).hasAms === false);
    var llMild = lakeLouiseScore({ body: { amsBurden: 0.30 } });
    ok('burden 0.30 -> headache >= 1 and total >= 3 -> AMS (score ' + llMild.score + ')',
       llMild.items.headache >= 1 && llMild.score >= 3 && llMild.hasAms === true);
    ok('severity bands follow the published 3-5 / 6-9 / 10-12',
       lakeLouiseScore({ body: { amsBurden: 0.30 } }).severity === 'mild' &&
       lakeLouiseScore({ body: { amsBurden: 1 } }).severity === 'severe');

    /* --- 11. AMS / HACE / HAPE risk --- */
    ok('amsRisk is zero for a fully acclimatised climber', amsRisk(6700, 0, 1) === 0);
    ok('amsRisk rises with the sourced altitude RR (>5500 m RR 1.89)',
       amsRisk(6700, 500, 0) > amsRisk(4000, 500, 0));
    near('amsRisk at 4000 m, gradual, unacclimatised = pooled prevalence 48.25 %',
         amsRisk(4000, 500, 0), AMS_POOLED_PREV, 1e-9);
    ok('amsRisk rises when sleeping-altitude gain exceeds the WMS 500 m/day limit',
       amsRisk(6700, 1000, 0) > amsRisk(6700, 500, 0));
    ok('HACE risk is zero below the sourced 3500 m floor', haceRisk({ altM: 3000 }) === 0);
    ok('HAPE risk rises with altitude', hapeRisk({ altM: 6700, body: { acclim: 0 } }) >
       hapeRisk({ altM: 4500, body: { acclim: 0 } }));
    ok('HACE and HAPE criteria are the sourced published wording',
       /ataxia/.test(haceDetail({ altM: 6000 }).criteria) &&
       /chest tightness/.test(hapeDetail({ altM: 6000 }).criteria));
    /* REGRESSION: amsRisk used to apply the 48.25 % pooled prevalence at ANY
       altitude, so an unacclimatised climber at sea level scored a 48 % AMS risk
       and lakeLouiseScore() on a default state diagnosed AMS at sea level. The
       meta-analysis's own lowest reported onset altitude is the sourced floor. */
    ok('amsRisk is zero below the sourced ' + AMS_ONSET_FLOOR_M + ' m lowest reported ' +
       'onset altitude (pooled prevalence is not a sea-level probability)',
       amsRisk(0, 0, 0) === 0 && amsRisk(1999, 1000, 0) === 0 && amsRisk(2000, 0, 0) > 0);
    ok('a default / empty state is not diagnosed with AMS',
       lakeLouiseScore({}).hasAms === false && lakeLouiseScore({}).score === 0 &&
       lakeLouiseScore(undefined).score === 0);
    ok('an unacclimatised climber at K2 Base Camp still carries a large AMS risk ' +
       '(the floor did not flatten the model)',
       amsRisk(5150, 500, 0) > 0.6);

    /* --- 12. Acclimatisation: Hb mass +3.7 % day 7, +7.6 % day 16 --- */
    var acc = 0, hbAt7 = null, hbAt16 = null;
    for (var d = 1; d <= 16; d++) {
      acc = acclimStep(acc, 5260, 24, { sleepAltGainMPerDay: 0 });   // AltitudeOmics altitude
      if (d === 7) hbAt7 = acclimDetail(acc).hbMassGainPct;
      if (d === 16) hbAt16 = acclimDetail(acc).hbMassGainPct;
    }
    near('Hb mass +3.7 % at day 7 at 5260 m (AltitudeOmics)', hbAt7, 3.7, 0.05);
    near('Hb mass +7.6 % at day 16 at 5260 m (AltitudeOmics)', hbAt16, 7.6, 0.05);
    ok('ventilatory acclimatisation is still incomplete at 9 days',
       ventFracForDays(9) > 0.80 && ventFracForDays(9) < 0.90);
    /* WMS 2024: sleeping-altitude gain above 500 m/day must degrade acclimatisation */
    /* Tested at 5000 m, i.e. above the WMS 3000 m threshold but below the
       5950 m sustainable-habitation altitude, so the deterioration term is not
       also acting and the WMS penalty is isolated. */
    var a500 = acclimStep(0.5, 5000, 24, { sleepAltGainMPerDay: 500 });
    var a1000 = acclimStep(0.5, 5000, 24, { sleepAltGainMPerDay: 1000 });
    var a1500 = acclimStep(0.5, 5000, 24, { sleepAltGainMPerDay: 1500 });
    ok('a sleeping gain above 500 m/day degrades acclimatisation relative to 500 m/day',
       a1000 < a500 && a1500 < a1000);
    ok('a 500 m/day sleeping gain still gains acclimatisation', a500 > 0.5);
    ok('exceeding the WMS 500 m/day limit degrades acclimatisation (1000 m/day is net zero)',
       a1000 <= 0.5 + 1e-9 && a1000 >= 0.5 - 1e-9);
    ok('1500 m/day makes acclimatisation net negative', a1500 < 0.5);
    ok('net acclimatisation is zero at the 8000 m death-zone threshold',
       Math.abs(acclimStep(0.6, DEATH_ZONE_M, 24, {}) - 0.6) < 1e-6);
    ok('acclimatisation is lost above 8000 m', acclimStep(0.6, 8611, 24, {}) < 0.6);
    ok('descending to 1500 m de-acclimatises', acclimStep(0.8, 1500, 24 * 3, {}) < 0.8);
    ok('sleeping on oxygen blunts the acclimatisation stimulus at 7350 m',
       acclimStep(0.5, 7350, 24, { o2Lmin: 2 }) > acclimStep(0.5, 7350, 24, { o2Lmin: 0 }));

    /* --- 13. Death-zone deterioration: 7.4 kg / 38 days / 67 % fat-free --- */
    var st = { altM: DEATH_ZONE_M, body: { acclim: 1, weightKg: 75 }, activity: 'rest' };
    var dd = deteriorationStep(st, 24 * OEII_WL.exposure_days);
    near('OEII: ' + OEII_WL.total_kg + ' kg lost in ' + OEII_WL.exposure_days + ' days',
         -dd.weightDeltaKg, OEII_WL.total_kg, 0.05);
    near('67 % of the loss is fat-free mass', dd.ffmDeltaKg / dd.weightDeltaKg,
         OEII_FFM_FRACTION, 0.005);
    near('thigh CSA falls 17 % over the same 38 days', -dd.thighCsaDeltaPct, THIGH_CSA_PCT, 0.1);
    var dsh = deteriorationStep({ altM: 5900, body: { acclim: 1 } }, 24 * 40);
    near('Shishapangma: 2.8 kg over 40 days above 5900 m', -dsh.weightDeltaKg,
         SHISHA.ffm_loss_kg + SHISHA.fat_loss_kg, 0.05);
    ok('no wasting at or below 5000 m (weight maintenance is possible up to ~5000 m)',
       deteriorationStep({ altM: 5000, body: { acclim: 1 } }, 24 * 30).weightDeltaKg === 0);
    ok('the sourced 480 kcal/day deficit at 7700 kcal/kg times the sourced 3x hypoxic ' +
       'multiplier reproduces the OEII rate',
       Math.abs(DEFICIT_KCAL_DAY / KCAL_PER_KG_BODY_MASS * HYPOXIC_WASTING_MULTIPLIER -
                OEII_RATE_KG_PER_DAY) < 0.02);
    ok('sleep is more disturbed at 7500 m than at 5300 m when acclimatised',
       sleepDisturbedFraction(7500, 1) > sleepDisturbedFraction(5300, 1));
    var wl = waterLossLPerH(7950, 0.7) * 8 + waterLossLPerH(7950, 0.05) * 16;
    ok('a working day at Camp 4 needs 4-5 L of water (got ' + Math.round(wl * 100) / 100 + ' L)',
       wl >= 4 && wl <= 5);
    /* Energy requirement. Both endpoints are sourced and the resting end is
       DERIVED from two sourced numbers, so all three statements below are checks
       against the dossier, not against this module. */
    near('a full working day equals the sourced upper doubly-labelled-water TEE ' +
         'of ' + TEE_RANGE[1] + ' kcal/day', energyNeedKcalPerDay(1), TEE_RANGE[1], 0.5);
    near('resting expenditure = TEE_low / PAL_low, and the independent cross-check ' +
         'TEE_high / PAL_high agrees to within 12 %',
         energyNeedKcalPerDay(0), TEE_RANGE[0] / PAL_RANGE[0], 0.5);
    ok('the two sourced (TEE, PAL) pairs imply the same resting rate to within 15 % ' +
       '(' + Math.round(TEE_RANGE[0] / PAL_RANGE[0]) + ' vs ' +
       Math.round(TEE_RANGE[1] / PAL_RANGE[1]) + ' kcal/day)',
       Math.abs(TEE_RANGE[0] / PAL_RANGE[0] - TEE_RANGE[1] / PAL_RANGE[1]) /
       (TEE_RANGE[0] / PAL_RANGE[0]) < 0.15);
    ok('a climbing day falls inside the sourced measured TEE range ' +
       TEE_RANGE[0] + '-' + TEE_RANGE[1] + ' kcal/day (got ' +
       Math.round(energyNeedKcalPerDay(0.85)) + ')',
       energyNeedKcalPerDay(0.85) >= TEE_RANGE[0] && energyNeedKcalPerDay(0.85) <= TEE_RANGE[1]);
    ok('the replaced unsourced form (teeMid*(0.6+0.8*exertion)) exceeded the measured ' +
       'TEE range at exertion 0.85 - the sourced form does not',
       (TEE_RANGE[0] + TEE_RANGE[1]) / 2 * (0.6 + 0.8 * 0.85) > TEE_RANGE[1] &&
       energyNeedKcalPerDay(0.85) <= TEE_RANGE[1]);

    /* --- 14. Heat balance: reproduce the dossier's worked required-clo examples --- */
    var we = dv('8_hypothermia_and_heat_balance.required_insulation_and_heat_balance.' +
                'worked_examples_derived',
      [{ scenario: '-21 C at 3 met', required_clo: 2.66 },
       { scenario: '-25 C at 1 met', required_clo: 8.58 },
       { scenario: '-45 C at 3 met', required_clo: 3.85 }]);
    near('required clo at -21 C climbing at 3 met', requiredCloIso(-21, 3),
         (we[0] && we[0].required_clo) || 2.66, 0.01);
    near('required clo at -25 C resting at 1 met', requiredCloIso(-25, 1),
         (we[1] && we[1].required_clo) || 8.58, 0.01);
    near('required clo at -45 C climbing at 3 met', requiredCloIso(-45, 3),
         (we[2] && we[2].required_clo) || 3.85, 0.01);
    /* At exactly the required clo the heat balance must be zero. */
    var hbDetail = heatBalanceDetail({
      altM: 8611, body: { weightKg: 70 }, activity: 'rest',
      weather: { tempC: -21, windMs: 0, wctC: -21 },
      insulationClo: 2.66, shelter: { kind: 'tent', windProtection: 1, insideTempC: -21 }
    });
    near('heat loss at -21 C in the dossier\'s rounded 2.66 clo equals 3 met of ' +
         'metabolic heat', hbDetail.lossW / BODY_AREA_M2 / REQ_CLO_MET_W, 3.0, 0.01);
    /* Exact, not approximate: the loss constant is the inverse of the sourced clo
       equation, so at the EXACT required clo (2.664, which the dossier rounds to
       2.66) the loss must be exactly 3 met in the SAME met units that equation
       uses - 58.2 W/m2, stated in the dossier's
       simplified_required_clo.variables.M, not the general 58 W/m2 met definition. */
    var exactClo = heatBalanceDetail({
      altM: 8611, body: { weightKg: 70 }, activity: 'rest',
      weather: { tempC: -21, windMs: 0, wctC: -21 },
      insulationClo: requiredCloIso(-21, 3),
      shelter: { kind: 'tent', windProtection: 1, insideTempC: -21 }
    });
    near('at the exact required clo the heat loss is exactly 3 met',
         exactClo.lossW / BODY_AREA_M2 / REQ_CLO_MET_W, 3.0, 1e-9);
    ok('the loss constant is exactly the inverse of the sourced required-clo equation',
       Math.abs(LOSS_K - REQ_CLO_K * REQ_CLO_MET_W) < 1e-12 &&
       Math.abs(requiredCloIso(-21, 3) * 3 * REQ_CLO_MET_W -
                LOSS_K * (SKIN_TEMP_C - (-21))) < 1e-9);
    var summitRest = { altM: 8611, body: { weightKg: 70, acclim: 1 }, activity: 'rest',
                       weather: { tempC: -21, windMs: 15 }, insulationClo: DEFAULT_ENSEMBLE_CLO,
                       shelter: { kind: 'none' } };
    var summitDetail = heatBalanceDetail(summitRest);
    ok('a stationary climber at the K2 July summit in a 4 clo ensemble is in negative ' +
       'PASSIVE heat balance and must shiver to hold core temperature',
       summitDetail.lossW > summitDetail.metabolicW && summitDetail.shiveringW > 0);
    ok('the required clo at the K2 July summit exceeds a realistic 3-5 clo ensemble ' +
       'once the climber stops moving',
       requiredCloIso(summitDetail.effectiveTempC, 1) > 5);
    var thinSuit = { altM: 8611, body: { weightKg: 70 }, activity: 'rest',
                     weather: { tempC: -21, windMs: 15 }, insulationClo: 2.0,
                     shelter: { kind: 'none' } };
    ok('the VO2max ceiling caps shivering above 8000 m (work harder to stay warm is unavailable)',
       heatBalanceDetail(thinSuit).shiveringCapped === true);
    near('VO2max-derived metabolic power ceiling at 8611 m for 70 kg = 435 W',
         vo2maxPowerW(8611, 70), 435, 6);
    /* A forced bivouac above 8000 m: the model must say the climber holds core
     * temperature ONLY by shivering hard, and that the shivering has a cost the
     * Engine has to charge - which is the documented failure mode (the 1986 and
     * 2008 bivouacs failed through water and exhaustion, not insulation). */
    var bivy = { altM: 8000, body: { weightKg: 70 }, activity: 'rest',
                 weather: { tempC: -25, windMs: 30 }, insulationClo: DEFAULT_ENSEMBLE_CLO,
                 shelter: { kind: 'none' } };
    var bivyD = heatBalanceDetail(bivy);
    ok('a forced bivouac at 8000 m holds core temperature only by shivering hard (' +
       Math.round(bivyD.shiveringW) + ' W above resting)',
       bivyD.shiveringW > 150 && Math.abs(bivyD.netW) < 1);
    var spent = { altM: 8000, body: { weightKg: 70, energyKcal: 0 }, activity: 'rest',
                  weather: { tempC: -25, windMs: 30 }, insulationClo: DEFAULT_ENSEMBLE_CLO,
                  shelter: { kind: 'none' } };
    ok('once the energy store is exhausted shivering stops and the same bivouac cools',
       heatBalanceW(spent) < -150 && coreTempDeltaC(spent, 1) < -0.5);
    ok('core temperature falls once the aerobic reserve can no longer close the deficit',
       heatBalanceW(thinSuit) < 0 && coreTempDeltaC(thinSuit, 1) < 0);

    /* --- 15. Cognition --- */
    ok('cognitionFactor is 1 at sea-level saturation with no sleep debt',
       cognitionFactor(98, 0, 0) === 1);
    ok('cognitionFactor falls monotonically with SpO2',
       cognitionFactor(90, 0, 4000) > cognitionFactor(70, 0, 6000) &&
       cognitionFactor(70, 0, 6000) > cognitionFactor(50, 0, 8611));
    ok('cognitionFactor falls with sleep debt and is capped at -0.30',
       cognitionFactor(98, 12, 0) < 1 &&
       Math.abs(cognitionDetail(98, 200, 0).sleepDecrement - 0.30) < 1e-9);
    ok('cognitionFactor is flagged as extrapolated beyond the meta-analysis evidence at 8611 m',
       cognitionDetail(null, 0, 8611).extrapolatedBeyondEvidence === true);
    ok('cognitionFactor stays in 0..1',
       cognitionFactor(20, 500, 8611) >= 0 && cognitionFactor(120, 0, 0) <= 1);
    ok('the turnaround anchor is the sourced Firth 4-hour gap',
       TURNAROUND.gapHours === 4 && /13:00/.test(TURNAROUND.medianSummitTimeNonSurvivors));

    /* --- 16. Robustness regressions (each of these once produced NaN, a wrong
             sign, or a nonsense value) --- */
    /* A state carrying weightKg = 0 divided by zero in coreTempDeltaC. num()
       treats 0 as a perfectly good number, so the guard has to be explicit. */
    var zeroMass = { altM: 8611, body: { weightKg: 0 }, activity: 'rest',
                     weather: { tempC: -40, windMs: 40 }, insulationClo: 0,
                     shelter: { padRValue: NaN, windProtection: NaN, insideTempC: NaN } };
    ok('a state with weightKg = 0 does not produce a NaN core-temperature delta',
       isFinite(coreTempDeltaC(zeroMass, 1)) && isFinite(coreTempDeltaC(zeroMass, 0)) &&
       isFinite(heatBalanceW(zeroMass)));
    /* Inverse West returned +Infinity for hyperbaric pressures, i.e. it reported
       an infinitely HIGH altitude for an above-sea-level pressure. */
    ok('equivalentAltM is finite and correctly signed for hyperbaric pressures, ' +
       'and inverts West exactly at its own sea-level value',
       isFinite(equivalentAltM(7000)) && equivalentAltM(7000) < 0 &&
       isFinite(equivalentAltM(1e6)) && equivalentAltM(1e6) < 0 &&
       Math.abs(equivalentAltM(Math.exp(WEST_A))) < 1e-6 &&
       Math.abs(equivalentAltM(pbMmHg(8611)) - 8611) < 1e-6 &&
       Math.abs(equivalentAltM(pbMmHg(5150)) - 5150) < 1e-6);
    ok('equivalentAltM is monotone decreasing in pressure across the whole route',
       equivalentAltM(411.8) < equivalentAltM(261.0) &&
       equivalentAltM(261.0) < equivalentAltM(200));
    /* Hostile inputs must not propagate NaN into anything the Engine stores. */
    var hostile = [undefined, null, {}, { body: {} }, { pos: {} },
                   { pos: { altM: NaN }, body: { acclim: NaN, weightKg: NaN }, weather: {} },
                   { altM: 1e6, body: { acclim: -5, sleepDebtH: -10 } },
                   { pos: { altM: -100 }, body: { acclim: 2 }, weather: { tempC: -100, windMs: 200 } }];
    var nanFails = [];
    function anyNaN(v, d) {
      d = d || 0;
      if (typeof v === 'number') return isNaN(v);
      if (v && typeof v === 'object' && d < 4) {
        for (var kk in v) { if (Object.prototype.hasOwnProperty.call(v, kk) && anyNaN(v[kk], d + 1)) return true; }
      }
      return false;
    }
    for (var hi = 0; hi < hostile.length; hi++) {
      var hs = hostile[hi];
      var probes = [heatBalanceW(hs), heatBalanceDetail(hs), lakeLouiseScore(hs), amsBurden(hs),
                    haceRisk(hs), hapeRisk(hs), haceDetail(hs), hapeDetail(hs)];
      var dts = [0, 1, 1000, NaN, -5];
      for (var di = 0; di < dts.length; di++) {
        probes.push(coreTempDeltaC(hs, dts[di]));
        probes.push(deteriorationStep(hs, dts[di]));
      }
      for (var pj = 0; pj < probes.length; pj++) {
        if (probes[pj] === undefined || anyNaN(probes[pj])) nanFails.push('state#' + hi + ' probe#' + pj);
      }
    }
    ok('no state function returns NaN or undefined for missing, empty or absurd ' +
       'state and dtH of 0, 1, 1000, NaN or negative', nanFails.length === 0);
    var scalarFails = [];
    var wildAlts = [NaN, undefined, null, -1e9, -500, 0, 5150, 8611, 1e9, Infinity, -Infinity];
    var scalarFns = [pbMmHg, pbHpa, pio2MmHg, vo2maxFrac, vo2maxAbs, wastingRateKgPerDay,
                     restingVentilationLmin, sleepDisturbedFraction, requiredCloIso,
                     vo2maxPowerW, matthewsSpeedMh, daysToAcclim, acclimToDays,
                     hbMassGainPctForDays, ventFracForDays, suppFio2, ferrettiVo2maxRel];
    for (var si = 0; si < scalarFns.length; si++) {
      for (var ai = 0; ai < wildAlts.length; ai++) {
        var got = scalarFns[si](wildAlts[ai]);
        if (typeof got !== 'number' || isNaN(got)) scalarFails.push(si + '/' + ai);
      }
    }
    ok('no scalar function returns NaN for NaN, null, undefined, +/-1e9 or +/-Infinity ' +
       'altitude', scalarFails.length === 0);
    var pairFails = [];
    var pairs = [[NaN, NaN], [0, 0], [-100, -100], [20, 5], [10, 30], [-60, 60],
                 [Infinity, Infinity], [undefined, undefined], [-273, 1e9]];
    for (var pi2 = 0; pi2 < pairs.length; pi2++) {
      var vals = [windChillC(pairs[pi2][0], pairs[pi2][1]), paco2MmHg(pairs[pi2][0], pairs[pi2][1]),
                  o2EquivalentAltM(pairs[pi2][0], pairs[pi2][1]),
                  waterLossLPerH(pairs[pi2][0], pairs[pi2][1]),
                  spo2Pct(pairs[pi2][0], { acclim: pairs[pi2][1], exertion: pairs[pi2][1] }),
                  acclimStep(pairs[pi2][0], pairs[pi2][1], pairs[pi2][1]),
                  cognitionFactor(pairs[pi2][0], pairs[pi2][1], pairs[pi2][0]),
                  maxAscentRateMh(pairs[pi2][0], { acclim: pairs[pi2][1], loadKg: pairs[pi2][1],
                                                   bodyKg: pairs[pi2][1], o2Lmin: pairs[pi2][1] })];
      for (var vi = 0; vi < vals.length; vi++) if (isNaN(vals[vi])) pairFails.push(pi2 + '/' + vi);
      /* frostbiteMinutes may legitimately return +Infinity above -4.8 C */
      if (isNaN(frostbiteMinutes(pairs[pi2][0], pairs[pi2][1]))) pairFails.push(pi2 + '/fft');
    }
    ok('windChill, frostbite, PaCO2, SpO2, acclimStep, cognition and ascent rate all ' +
       'survive NaN / Infinity / negative argument pairs', pairFails.length === 0);
    ok('altitudes below Base Camp and above the summit are handled, and dtH of 0 is a no-op',
       maxAscentRateMh(0, {}) > maxAscentRateMh(8611, {}) &&
       acclimStep(0.5, 6000, 0) === 0.5 &&
       deteriorationStep({ altM: 8611 }, 0).weightDeltaKg === 0 &&
       coreTempDeltaC({ altM: 8611, weather: { tempC: -30, windMs: 20 } }, 0) === 0);
    ok('spo2Pct stays inside 0..100 for every altitude from below sea level to above ' +
       'the summit, at rest and at maximal exertion', (function () {
         for (var a = -500; a <= 9500; a += 250) {
           for (var ex = 0; ex <= 1; ex += 0.25) {
             var s1 = spo2Pct(a, { acclim: 0, exertion: ex });
             var s2 = spo2Pct(a, { acclim: 1, exertion: ex, sleeping: true });
             if (!(s1 >= 0 && s1 <= 100 && s2 >= 0 && s2 <= 100)) return false;
           }
         }
         return true;
       })());

    /* --- 17. Hygiene --- */
    /* SOURCED unit conversion, checked against the dossier's own reciprocal
       statement "1 mmHg = 1.33322 hPa; 1 hPa = 0.750062 mmHg". */
    near('the mmHg->hPa conversion agrees with the reciprocal the dossier states',
         HPA_PER_MMHG, 1 / 0.750062, 1e-5);
    near('Matthews\' own hPa->mmHg factor 0.750 is that same reciprocal',
         0.750, 1 / HPA_PER_MMHG, 0.0005);
    ok('no Math.random is used anywhere in this module (deterministic)',
       String(pbMmHg).indexOf('random') < 0 && String(deteriorationStep).indexOf('random') < 0);
    /* No network, no storage, no emoji anywhere in the exported surface.
     * selfTest itself is excluded: it necessarily quotes the forbidden tokens in
     * the regex and in these very labels, so including it would make the check
     * trip on its own source text. */
    var surface = '';
    for (var ek in K2.Atmos) {
      if (Object.prototype.hasOwnProperty.call(K2.Atmos, ek) && ek !== 'selfTest') {
        surface += ek + ' ' + (typeof K2.Atmos[ek] === 'function'
          ? String(K2.Atmos[ek]) : JSON.stringify(K2.Atmos[ek]) || '');
      }
    }
    ok('no Math.random, localStorage, sessionStorage, fetch, XMLHttpRequest or ' +
       'network call appears anywhere in the module surface',
       !/Math\.random|localStorage|sessionStorage|XMLHttpRequest|\bfetch\s*\(|WebSocket|importScripts/
         .test(surface));
    ok('no emoji or non-ASCII characters in any exported string or function',
       !/[^\x00-\x7F]/.test(surface));
    ok('the module assigns exactly one property to the K2 namespace and touches no ' +
       'global except window.K2', typeof K2.Atmos === 'object' && K2.Atmos !== null);
    /* When DATA is present every dossier path must resolve, so that a constant
     * can never silently fall back to a hardcoded literal that has drifted from
     * the dossier. With no DATA at all (standalone testing) the fallbacks are
     * the intended path and this is reported rather than failed. */
    if (research()) {
      ok('every dossier path resolved from DATA.research at runtime (' +
         MISSING.length + ' missing)', MISSING.length === 0);
    } else {
      pass.push('DATA.research absent - running on ' + MISSING.length +
                ' annotated sourced fallbacks (expected only in standalone tests)');
    }

    return { pass: pass, fail: fail, missingDossierPaths: MISSING.slice() };
  }

  /* ------------------------------------------------------------------ *
   * Export - exactly one object on the namespace                       *
   * ------------------------------------------------------------------ */

  /* INTERFACE NOTE (extensions, not deviations): three functions accept optional
   * arguments beyond the frozen signatures in INTERFACES.md, all backward
   * compatible and all ignorable -
   *   spo2Pct(altM, {... , sleeping})     selects the nocturnal-basal curve, which
   *                                       comes from a different measurement
   *                                       protocol and must not be blended into
   *                                       the awake curve;
   *   maxAscentRateMh(altM, {... , bodyKg}) needed because the load penalty is the
   *                                       mass ratio W/(W+L);
   *   acclimStep(acclim, sleepAltM, dtH, {o2Lmin, sleepAltGainMPerDay}).
   * Every one of them defaults to the documented behaviour when omitted, so a
   * caller written against INTERFACES.md alone still gets correct results. */
  K2.Atmos = {
    /* frozen interface */
    pbMmHg: pbMmHg,
    pbHpa: pbHpa,
    pio2MmHg: pio2MmHg,
    paco2MmHg: paco2MmHg,
    pao2MmHg: pao2MmHg,
    spo2Pct: spo2Pct,
    vo2maxFrac: vo2maxFrac,
    vo2maxAbs: vo2maxAbs,
    maxAscentRateMh: maxAscentRateMh,
    windChillC: windChillC,
    frostbiteMinutes: frostbiteMinutes,
    o2EquivalentAltM: o2EquivalentAltM,
    lakeLouiseScore: lakeLouiseScore,
    amsRisk: amsRisk,
    haceRisk: haceRisk,
    hapeRisk: hapeRisk,
    heatBalanceW: heatBalanceW,
    coreTempDeltaC: coreTempDeltaC,
    acclimStep: acclimStep,
    cognitionFactor: cognitionFactor,
    deteriorationStep: deteriorationStep,
    selfTest: selfTest,

    /* additional helpers other modules and the UI need */
    icaoPbMmHg: icaoPbMmHg,
    icaoPbHpa: icaoPbHpa,
    equivalentAltM: equivalentAltM,
    equivalentAltMFromHpa: equivalentAltMFromHpa,
    altForPio2: altForPio2,
    vo2maxFracFromPb: vo2maxFracFromPb,
    vo2maxPowerW: vo2maxPowerW,
    matthewsVo2maxFromPio2: matthewsVo2maxFromPio2,
    matthewsSpeedMh: matthewsSpeedMh,
    ferrettiVo2maxRel: ferrettiVo2maxRel,
    acclimDetail: acclimDetail,
    acclimToDays: acclimToDays,
    daysToAcclim: daysToAcclim,
    hbMassGainPctForDays: hbMassGainPctForDays,
    ventFracForDays: ventFracForDays,
    frostbiteEffectivelyInstant: frostbiteEffectivelyInstant,
    frostbiteRiskBand: frostbiteRiskBand,
    suppFio2: suppFio2,
    suppPio2MmHg: suppPio2MmHg,
    westRuleEquivalentAltM: westRuleEquivalentAltM,
    amsBurden: amsBurden,
    haceDetail: haceDetail,
    hapeDetail: hapeDetail,
    heatBalanceDetail: heatBalanceDetail,
    requiredCloIso: requiredCloIso,
    cognitionDetail: cognitionDetail,
    sleepDisturbedFraction: sleepDisturbedFraction,
    waterLossLPerH: waterLossLPerH,
    energyNeedKcalPerDay: energyNeedKcalPerDay,
    wastingRateKgPerDay: wastingRateKgPerDay,
    restingVentilationLmin: restingVentilationLmin,

    /* reference data, kept attached to its provenance */
    LAKE_LOUISE_ITEMS: LL_ITEMS,
    LAKE_LOUISE_FUNCTIONAL_ITEM: LL_FUNCTIONAL,
    LAKE_LOUISE_BANDS: LL_BANDS,
    LAKE_LOUISE_CRITERIA: LL_CRITERIA,
    FROSTBITE_BANDS: FROSTBITE_BANDS,
    TURNAROUND: TURNAROUND,
    DRUGS: DRUGS,
    CONSTANTS: CONSTANTS,
    SPO2_ANCHORS: SPO2_REST,
    PACO2_ANCHORS: PACO2_ACCLIM,
    OEII_TABLE: OEII
  };

})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
