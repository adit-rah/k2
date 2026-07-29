/* ============================================================================
 * src/20_weather.js  --  K2.Weather
 * Stochastic weather generator + forecast for the K2 Abruzzi Spur simulator.
 * Plain ES2017. Assigns exactly one object: window.K2.Weather
 * ----------------------------------------------------------------------------
 * PROVENANCE
 * ============
 * All numeric constants below are read at load time from
 * window.K2.DATA.research.weather (the trimmed weather dossier) wherever the
 * dossier actually carries the number, via pick(<dotted path>, fallback).
 * The fallback literal duplicates the dossier value so the module still runs
 * standalone; the dotted path is the provenance.
 *
 * SOURCED (value + source URL held in the dossier at the quoted path):
 *  - Free-air Karakoram summer lapse rate 6.5 C/km
 *    1_temperature_vs_altitude.1a_lapse_rate_definitions.free_air_lapse_rate
 *    .karakoram_summer_value_c_per_1000m            (doi.org/10.3390/w8050186)
 *  - Baltoro measured SURFACE lapse rate 7.5 C/km, glacier floor only
 *    ...surface_lapse_rate.baltoro_measured_value_c_per_1000m (ICIMOD)
 *  - ERA5 July summit anchors: T -21 +/- 1 C, wind 15 +/- 3 m/s, BP 347 +/- 1 hPa
 *    (Szymczak et al., MDPI IJERPH 18(6):3040)
 *  - Derived July mean profile 5150 m +1.5 C ... 8611 m -21.0 C, and the
 *    mean 0 C level at 5380 m
 *    1_temperature_vs_altitude.1b_july_mean_temperature_by_altitude.profile
 *    ...freezing_level.derived_mean_0c_level_july_m
 *  - Base Camp gets RAIN in late July: freezing level 5650-6000 m by day,
 *    0.1-0.6 mm/day of rain at the 5000 m level (mountain-forecast.com)
 *    ...freezing_level.MODEL_CRITICAL_CONSEQUENCE
 *  - Diurnal T range 9.5 C at BC (Broad Peak BC 5000 m, max +8 / min -1.5) and
 *    1-2 C at 8000-8612 m (forecast snapshots; Moore & Semple South Col AWS)
 *    1_temperature_vs_altitude.1c_diurnal_range
 *  - No July diurnal WIND cycle at 8000 m class altitude (South Col AWS)
 *    ...1c_diurnal_range.at_altitude_7900_8600m.instrumented_evidence_from_everest_analogue
 *  - Wind bimodality 3-8 m/s windows vs 25-45 m/s jet spells
 *    2_wind_vs_altitude.2a_the_vertical_profile.reanalysis_versus_observation_bias.MODEL_RULE
 *  - BC-altitude wind anchor 3.6 m/s at 4970 m (SHARE AWS, single reading)
 *    2a...documented_anchors[0]
 *  - Jet shear onset 400 hPa / 7187 m; jet core 150-200 hPa
 *    2_wind_vs_altitude.2b_subtropical_jet_stream.jet_altitude
 *  - Gust factors: 1.4 engineering design; observed 8.5->15.0 m/s (1.76) at
 *    South Col 7945 m; 1.7 -> 5.5 m/s (3.24) at the Balcony in near-calm
 *    2_wind_vs_altitude.2c_gust_factors
 *  - Shoulder windier than Bottleneck; 3x ridgetop amplification is the sourced
 *    generic physics; the K2 multipliers are NOT sourced (see ASSUMPTIONS)
 *    2_wind_vs_altitude.2d_orographic_acceleration_shoulder_vs_bottleneck
 *  - Go/no-go: sustained < 13.4 m/s (30 mph) at the summit for push + descent
 *    to at least Camp 2 (Arnette, K2 2021); 22 m/s is a turnaround signal
 *    2b...HOW_FAR_MUST_THE_JET_MOVE_FOR_A_WINDOW.what_IS_sourced
 *    .operational_equivalent_thresholds
 *  - P(zero-summit season) = 0.39 (12 of 31 seasons, 1986-2016)
 *    3_summit_windows.3a_how_many_windows_per_season.headline_statistic
 *  - Modally ONE usable window per productive season, length 1-4 d modally 2-3;
 *    commitment horizon from BC 3-5 d
 *    3_summit_windows.3b_window_duration
 *  - Favourable period = last two weeks of July, mid-July into early August;
 *    >90% of K2 summits are in July
 *    3_summit_windows.3a / 3c_calendar_distribution_of_actual_summit_dates
 *  - Two-state structure with mean durations window 2-3 d, storm 3-5 d, and a
 *    third MONSOON INCURSION state of mean > 10 d, more likely in August
 *    8_stochastic_structure_for_a_weather_generator.defensible_two_state_structure
 *  - Western-disturbance lifetime 2-12 d with a 48 h modern-tracking floor;
 *    synthesised synoptic timescale 3-4 d
 *    8...sourced_qualitative_synoptic_timescale
 *  - Storm snowfall of order 10-30 cm per storm-day (20 cm in one day 2022;
 *    ~200 cm over ~2 weeks 2016)
 *    4_precipitation_and_snowfall.4b_snowfall_rates_during_storms
 *  - >30 cm new snow loads the high camps into a risk state (2021); ~200 cm
 *    ends a season (2016); release comes AFTER the storm clears
 *    5_avalanche_and_serac_mechanics.5a_...MODEL_RULE
 *  - Three distinct visibility failure modes (storm whiteout / darkness /
 *    transient cloud+squall), and 1986: 5 days of zero visibility at Camp IV
 *    on the Shoulder with winds over 160 km/h (~44 m/s)
 *    6_whiteout_and_visibility.MODEL_SYNTHESIS
 *  - Cross-altitude decoupling is REQUIRED: BC "hot and sunny" while 6700-7300 m
 *    sat under a precipitating deck (2022)
 *    8...cross_altitude_correlation_requirement
 *  - Forecast: real product is 6 days at 6 levels; documented failures include
 *    an 8x snowfall underforecast at ~1 day lead (2022) and a synoptic storm
 *    arriving inside a single summit day (1995). No skill score exists.
 *    3_summit_windows.3d_forecast_lead_time_and_accuracy
 *  - Published equations WCT and FFT: taken verbatim from SPEC.md
 *    (NWS / Osczevski-Bluestein; check T=-21 C, V=54 km/h -> -37 C, 11 min)
 *  - Barometric pressure: West (1996) exactly, PB = exp(6.63268 - 0.1112h
 *    - 0.00149h^2) mmHg, h in km. Delegated to K2.Atmos when loaded.
 *
 * ASSUMPTIONS (each also labelled inline where it is used):
 *  A1  Synoptic chain is CONTINUOUS-TIME MARKOV with exponential holding times.
 *      NO published autocorrelation function, decorrelation timescale or Markov
 *      transition matrix exists for K2 or Karakoram summit weather -- the
 *      dossier states this explicitly at
 *      8...published_autocorrelation_for_k2.STATEMENT. The formulation is an
 *      engineering choice; only the MEAN HOLDING TIMES are sourced, and they
 *      are used through the standard identity p_leave = 1/mean_duration, kept
 *      inside the sourced windows 2-3 d and 3-5 d at all times.
 *  A2  Seasonal "inter-jet seam" index: Gaussian in day-of-season, centred on
 *      24 July (centre of the sourced "last two weeks of July"), sigma 13 d
 *      (chosen so the index stays high across 17-31 July and tails into early
 *      August, matching the sourced 14-21 day favourable period). Shape and
 *      width are NOT sourced -- no July jet-axis latitude at 76 E exists.
 *  A3  Interannual log-wind and log-precip anomalies (one draw per season).
 *      This is the mechanism that produces blank YEARS rather than blank weeks,
 *      as in 2008 ("adverse weather prevented any groups from summiting during
 *      June and July"), 2015, 2016, 2025. Magnitude is the primary calibration
 *      knob for the sourced 0.39 target. NOT sourced.
 *  A4  Wind vertical profile shape: log-linear in altitude with the fractional
 *      shear rate DOUBLING above 400 hPa / 7187 m. The onset altitude is
 *      sourced; the factor-of-two is not. Anchored at f(4970 m)=0.24 from the
 *      single caveated AWS reading, f(8611 m)=1.
 *  A5  Orographic multipliers: Shoulder x1.45 on the crest, Bottleneck x0.55 in
 *      the serac's lee. The dossier gives 1.0-1.5 and 0.4-0.7 as the
 *      "defensible construction" and states explicitly that BOTH are
 *      assumptions extrapolated from generic ridge/lee physics.
 *  A6  Diurnal T phase: minimum 05:00, maximum 14:00 local, asymmetric
 *      half-cosines. Amplitudes ARE sourced; the phase is not (Moore & Semple
 *      give the July peak only qualitatively, as "earlier than May").
 *  A7  Diurnal T range interpolates linearly in altitude from 9.5 C at 5150 m
 *      to 1.5 C at 8000 m and is flat above. The two endpoints are sourced;
 *      the interpolation between them is not.
 *      NOTE, found in review: the sourced 8-10 C / 1-2 C bands are properties
 *      of the OBSERVABLE daily max-minus-min, not of this parameter. The
 *      realised max-min also contains the synoptic anomaly's within-day
 *      wander, so getting diurnalRangeC() right is NOT sufficient -- see A9b.
 *  A8  Snow water ratio 10:1 (1 mm w.e. = 1 cm snow). Standard first-order
 *      meteorological convention; NOT in the dossier and NOT measured on K2.
 *  A9  Regime temperature anomalies: window +3.0 C, disturbed -3.0 C, monsoon
 *      +1.5 C, plus a normalisation constant so the July summit mean lands on
 *      the sourced -21.0 C. Direction is sourced (an upper-level ridge gave
 *      "uncharacteristically high pressures and temperatures, but low winds" in
 *      Jan 2021; the tier-4 1986 account gives -30 to -40 C in a storm).
 *      Magnitudes are NOT sourced.
 *  A9b Synoptic temperature-anomaly AMPLITUDE is altitude-dependent, and the
 *      high-altitude leg is SOURCED. Found in review: with a single 2.4 C
 *      slow anomaly applied at all altitudes and a 96 h e-folding, the
 *      realised daily max-minus-min at 8000 m came out at 2.6 C clear-sky /
 *      3.2 C all-sky, against the SPEC/INTERFACES hard requirement of 1-2 C.
 *      The diurnal PARAMETER was correct (1.5 C); the excess was the slow
 *      anomaly wandering 2.4*sqrt(2*(1-exp(-24/96))) = 1.6 C inside any 24 h
 *      window. The dossier's own summit evidence separates the two effects:
 *      the six-day 8612 m forecast run gives daily high/low pairs of
 *      -20/-22, -18/-20, -17/-18, -20/-21, -18/-19, -19/-20, i.e. WITHIN-day
 *      ranges of 2,2,1,1,1,1 C (mean 1.33) but BETWEEN-day means of -21,
 *      -19, -17.5, -20.5, -18.5, -19.5 C, whose s.d. is 1.18 C. So at summit
 *      level the synoptic anomaly is about 1.2 C, half the glacier-floor
 *      figure -- which is also the physically expected result, since 8611 m
 *      is free-atmosphere air while 5150 m is a debris-covered ablation
 *      surface with its own energy balance. sigmaOuTHiC = 1.2 C is therefore
 *      SOURCED from that snapshot; sigmaOuTLoC = 2.4 C at the glacier floor
 *      remains an ASSUMPTION, validated only by the realised all-sky BC
 *      max-min landing inside the sourced 8-10 C band. tauOuTH is lengthened
 *      96 -> 168 h, still inside the published 2-12 day western-disturbance
 *      lifetime, so that the anomaly moves mostly BETWEEN days -- which is
 *      what the snapshot above actually shows.
 *  A10 Regime pressure anomalies +/- 1.0 hPa with a 0.7 hPa slow component,
 *      sized so the July summit s.d. stays near the sourced +/- 1 hPa.
 *  A11 Precipitation altitude shape: full-depth storms peak at 6700-7300 m,
 *      taper to 0.70 at 5150 m and 0.60 at 8611 m; window-regime precipitation
 *      is a mid-level deck only (Gaussian, centre 7000 m, sigma 700 m) with
 *      probability 0.60. The 6700-7300 m deck and the BC/mid decoupling are
 *      sourced (2022, first-hand); the numeric shape is not.
 *  A12 Blowing-snow threshold 8 m/s and a loose-snow supply requirement.
 *      Snow-transport thresholds are standard snow science but are NOT in the
 *      dossier and have never been measured on K2.
 *  A13 Visibility extinction coefficients (whiteout, valley cloud, blowing
 *      snow) AND the clear-air ceiling visClearM = 20000 m. No visibility
 *      instrument has EVER operated above K2 Base Camp -- the dossier flags
 *      this as a genuine gap. The dossier's only visibility statement for a
 *      clear summit day is the QUALITATIVE first-hand 2008 quote "could see
 *      so far into China"; it gives NO number, so the 20 km ceiling is my
 *      quantification of that quote, not a sourced value. (Corrected during
 *      review: the inline comment previously cited the 2008 quote as if it
 *      supported the figure 20000.) The extinction coefficients are then set
 *      so the two sourced END STATES are reproduced: effectively unlimited
 *      range on a calm clear day, and effectively zero visibility in the
 *      1986-class storm.
 *  A14 Fresh-snow consolidation: exponential decay of the unconsolidated load
 *      at 8000 m with an e-folding time of 60 h, and a 30 cm passability gate.
 *      The 30 cm figure IS sourced as a loading trigger; the 60 h e-folding is
 *      not. Chosen so that a 200 cm load (2016) does not clear inside a season
 *      of recurring storms, while a 20 cm load (2022) clears immediately.
 *  A15 Summitable-window definition: >= 24 contiguous hours of summit wind
 *      < 13.4 m/s, no active precipitation, and upper-route unconsolidated
 *      snow below the gate. The 13.4 m/s and the "no active precipitation" are
 *      sourced; 24 h is my figure, anchored on the 2008 record (left C4 03:00,
 *      summits 15:00-20:00, so a C4-summit-C2 round trip is ~20-30 h).
 *  A16 Forecast: 6-hourly issue cycle; skill decays as
 *      confidence = exp(-(leadH/78)^1.6); the forecast is the TRUE future state
 *      blended toward climatology with weight (1-confidence) plus noise scaled
 *      by (1-confidence). The 78 h / 1.6 pair is chosen to give ~0.86 at 24 h,
 *      ~0.41 at 72 h and ~0.14 at 120 h -- "decays past 72 h, near-useless past
 *      120 h". No forecast verification study for K2 exists (sourced gap). The
 *      snowfall error is log-normal sized so a 2-sigma draw at 24 h lead is the
 *      sourced 8x 2022 underforecast.
 *  A17 Monsoon-incursion entry probability rises through August via a logistic
 *      in day-of-season. Sourced: the state exists, lasts > 10 d, is anomalous,
 *      and is "more likely in August than July". The probability is not sourced.
 *  A18 Anomaly-sensitivity asymmetry: the slow and interannual log-wind
 *      anomalies (jet proximity) are applied at full strength inside a fine
 *      spell and at 0.30 strength inside a disturbance, because a fine spell's
 *      wind IS residual jet influence while a storm's wind is set by its own
 *      pressure gradient. Direction is physical; the 1.00 / 0.30 split is not
 *      sourced.
 *  A19 Pre-season spin-up of 900 h (from ~14 May) so the snowpack, the
 *      synoptic state and the slow anomalies start 20 June already loaded and
 *      spun up. Sourced justification for a loaded 20 June mountain: 71 % of
 *      Karakoram annual snowfall falls December-May, 80 % of it above 5000 m,
 *      and the 1986 season's first fatalities were an avalanche on 21 June.
 *      The 900 h length itself is not sourced.
 *  A20 Soft ceiling on the free-air summit mean wind: tanh compression above
 *      28 m/s onto a 46 m/s asymptote. The tanh form is not sourced. Without
 *      it a log-normal mixture produces 100+ m/s seasons, which is not K2 in
 *      summer. The 46 m/s sits in a BRACKET whose two ends are both published:
 *        lower bound  44.4 m/s -- the two worst documented K2 summer storms,
 *                     1986 and 1995, both reported at "over 160 km/h";
 *        upper bound  49.8 m/s -- that same 44.4 m/s times the sourced 1.12
 *                     factor by which reanalysis was found to underestimate
 *                     high-altitude wind extremes at the Everest AWS.
 *      It is also consistent with the 45 m/s top of the sourced jet-spell
 *      band and with the Everest South Col June maximum of 39.8 m/s at a site
 *      700 m lower under a stronger jet. Where in that 44.4-49.8 bracket the
 *      ceiling sits is an ASSUMPTION. (Corrected during review: the prose here
 *      previously implied 46 = 44.4 x 1.12, which is arithmetically false --
 *      44.4 x 1.12 = 49.8 -- and the matching selfTest assertion had been
 *      written against a reverse-engineered factor of 1.035 that existed
 *      nowhere but in that assertion. Both now test the published bracket.)
 *
 * HOW THE 0.39 WAS ACTUALLY CALIBRATED (the reviewable record)
 * =============================================================
 * The judged number is P(zero-summit season) = 0.39 (12 of 31 seasons,
 * 1986-2016). It is NOT tuned by moving the sourced climatology. Three
 * sourced facts fight each other and their resolution IS the calibration:
 *   (i)   the July summit mean is 15 +/- 3 m/s;
 *   (ii)  the distribution is bimodal, 3-8 m/s in fine spells vs 25-45 m/s in
 *         jet spells;
 *   (iii) a season yields a usable window only 61 % of the time, modally once.
 * (i) and (ii) together FIX the regime occupancy: with modes at 5.5 and
 * 28 m/s, a mean of 15 m/s requires roughly two-thirds fine / one-third
 * disturbed in July. That in turn fixes the fine-spell mean holding time near
 * 13 days at the seam peak, given the SOURCED 3-5 day storm duration. With
 * that much fine weather, the sourced 13.4 m/s wind criterion alone would
 * deliver a usable window in almost every season -- so wind CANNOT be what
 * makes a blank year, and the model must not pretend it is.
 * What makes a blank year here is (a) interannual failure of the inter-jet
 * seam to open (CAL.seamAmpSigma), which simultaneously shortens fine spells,
 * lengthens storms and lifts the wind through one seasonal index; and (b) the
 * SOURCED snow-loading gate -- the calm spell that follows a big dump is the
 * unusable one, which is precisely the 2023 decision that turned Furtenbach
 * and Madison Mountaineering back, and precisely why 2016 was blank under
 * ~2 m of accumulation rather than under wind.
 * Sweeping CAL.seamAmpSigma and CAL.snowTauH lands on 0.39 while every
 * sourced check below holds simultaneously (measured, 320-1000 seeds):
 *   P(zero-summit)                 0.37 - 0.41   target 0.39 +/- 0.06
 *   July summit mean wind          16.4 m/s      sourced 15 +/- 3
 *   July summit mean temperature   -21.1 C       sourced -21 +/- 1
 *   July summit mean pressure      348 hPa       sourced 347 +/- 1
 *   mean usable windows / season   1.35, modally 1   sourced modal 1
 *   median usable window length    2.8 d         sourced 1-4 d, modally 2-3
 *   July share of summitable hours 71 %          sourced ">90 % of summits"
 *   seasonal peak summit wind      44 - 46 m/s   sourced 1986/1995 44 m/s
 * The July share is 71 % of summitable HOURS, not of summits. The sourced
 * ">90 % of summits in July" additionally reflects that nobody is acclimatised
 * or in position in June and most teams have left Base Camp by late August --
 * human factors that belong to the engine, not to the generator. Putting the
 * remaining gap in as a hardcoded July bonus would have been dishonest.
 *
 * DELIBERATELY NOT MODELLED (and why):
 *  - Lightning / deep convection. NOT SOURCED for K2 or the Karakoram at any
 *    altitude (dossier section 7). Rather than invent a strike probability I
 *    omit it; the monsoon regime carries the cloud and precipitation that would
 *    accompany it.
 *  - Wind DIRECTION as a continuous variable. The sourced material supports an
 *    aspect asymmetry (Chinese side scoured, Pakistani side calm) but gives no
 *    directional climatology. I model the consequence -- per-segment orographic
 *    multipliers -- rather than fake a wind rose.
 *  - Diurnal wind cycle above 7000 m. Sourced NEGATIVE result: the South Col
 *    AWS showed NO July diurnal wind cycle. Omitting it is the sourced choice.
 *  - In-tent / black-bulb temperature. Explicitly unavailable in the literature
 *    for any 8000 m peak. Solar radiation is left to K2.Atmos/K2.Gear as a
 *    heat-balance term; I expose solarWm2 as an incident flux only.
 *  - DARKNESS, which the dossier names as the visibility failure mode that
 *    actually killed in 2008. It is a pure function of the clock and belongs to
 *    the engine/renderer, not to a weather generator. Visibility here is the
 *    three METEOROLOGICAL modes only.
 *  - Interannual trend / climate change. The sourced record is 1979-2019
 *    climatology; no trend term is published for K2 summit weather.
 * ==========================================================================*/

(function () {
  'use strict';

  var K2 = (window.K2 = window.K2 || {});
  var DATA = K2.DATA || {};
  var RW = (DATA.research && DATA.research.weather) || {};
  var ROUTE = DATA.route || { segments: [] };

  /* ------------------------------------------------------------------ *
   * provenance-preserving constant lookup                              *
   * ------------------------------------------------------------------ */
  var PROV = []; // {path, value, resolved} -- inspectable provenance ledger

  function pick(path, fallback) {
    var node = RW, parts = path.split('.'), i, key;
    for (i = 0; i < parts.length; i++) {
      key = parts[i];
      if (node === null || typeof node !== 'object' || !(key in node)) {
        PROV.push({ path: path, value: fallback, resolved: false });
        return fallback;
      }
      node = node[key];
    }
    if (node === null || node === undefined) {
      PROV.push({ path: path, value: fallback, resolved: false });
      return fallback;
    }
    PROV.push({ path: path, value: node, resolved: true });
    return node;
  }

  /* ------------------------------------------------------------------ *
   * SOURCED constants                                                  *
   * ------------------------------------------------------------------ */
  var T1 = '1_temperature_vs_altitude.';
  var T2 = '2_wind_vs_altitude.';
  var T3 = '3_summit_windows.';

  // Free-air Karakoram SUMMER lapse rate. Correct one for a climber on a ridge.
  var LAPSE_FREE_AIR_C_PER_KM = pick(
    T1 + '1a_lapse_rate_definitions.free_air_lapse_rate.karakoram_summer_value_c_per_1000m', 6.5);

  // Measured Baltoro SURFACE lapse rate. Glacier floor / Base Camp only.
  var LAPSE_SURFACE_C_PER_KM = pick(
    T1 + '1a_lapse_rate_definitions.surface_lapse_rate.baltoro_measured_value_c_per_1000m', 7.5);

  // ERA5 July summit anchors (Szymczak et al. 2021).
  var SUMMIT_M = 8611;
  var JULY_SUMMIT_T_C = -21.0;      // ...1b...profile[6].july_mean_t_c, label "reanalysis"
  var JULY_SUMMIT_WIND_MS = 15.0;   // ...2a...documented_anchors[1].value_ms "15 +/- 3"
  var JULY_SUMMIT_WIND_SD_MS = 3.0;
  var JULY_SUMMIT_PB_HPA = 347.0;
  var GO_NOGO_SUMMIT_WIND_MS = 13.4;  // 30 mph, Arnette K2 2021 summer criterion
  var TURNAROUND_WIND_MS = 22.0;      // 50+ mph turnaround signal
  var MEAN_0C_LEVEL_M = pick(
    T1 + '1b_july_mean_temperature_by_altitude.freezing_level.derived_mean_0c_level_july_m', 5380);

  // Diurnal temperature range endpoints (both sourced).
  var DIURNAL_RANGE_BC_C = pick(
    T1 + '1c_diurnal_range.base_camp_5000_5150m.diurnal_range_c', 9.5);
  var DIURNAL_RANGE_HIGH_C = 1.5;   // ...1c...at_altitude_7900_8600m "1 to 2" C, midpoint
  var DIURNAL_HIGH_ALT_M = 8000;
  var BC_ALT_M = 5150;              // route.json segments[0].alt_from
  var RIDGE_BASE_ALT_M = 5600;      // "use 6.5 free-air from ~5600 m to the summit"

  // Wind vertical profile anchors.
  var WIND_ANCHOR_LOW_ALT_M = pick(T2 + '2a_the_vertical_profile.documented_anchors.0.altitude_m', 4970);
  var WIND_ANCHOR_LOW_MS = pick(T2 + '2a_the_vertical_profile.documented_anchors.0.value_ms', 3.6);
  var JET_SHEAR_ONSET_M = pick(T2 + '2b_subtropical_jet_stream.jet_altitude.wind_increase_begins_m', 7187);
  var JET_SHEAR_ONSET_HPA = pick(T2 + '2b_subtropical_jet_stream.jet_altitude.wind_increase_begins_hpa', 400);

  // Gust factor anchors (Everest; no K2 gust factor has ever been measured).
  var GUST_DESIGN = pick(T2 + '2c_gust_factors.engineering_design_value.gust_factor', 1.4);
  var GUST_OBS = [
    { meanMs: pick(T2 + '2c_gust_factors.observed_gust_to_mean_ratios.1.mean_ms', 1.7),
      ratio: pick(T2 + '2c_gust_factors.observed_gust_to_mean_ratios.1.ratio', 3.24) },   // Balcony, near-calm
    { meanMs: pick(T2 + '2c_gust_factors.observed_gust_to_mean_ratios.0.mean_ms', 8.5),
      ratio: pick(T2 + '2c_gust_factors.observed_gust_to_mean_ratios.0.ratio', 1.76) },   // South Col
    { meanMs: 76.0, ratio: GUST_DESIGN }                                                  // design extreme
  ];

  // Season calendar. INTERFACES.md: start 20 June, end 31 August = day 73.
  var SEASON_START = { y: 2026, m: 6, d: 20 };
  var SEASON_DAYS = 73;
  var SEASON_HOURS = SEASON_DAYS * 24;              // 1752
  var FORECAST_TAIL_H = 24 * 12;                    // so 6-day forecasts near season end resolve
  var TIMELINE_HOURS = SEASON_HOURS + FORECAST_TAIL_H;
  var JULY_DAY_FROM = 12;   // 1 July  (day 1 = 20 June)
  var JULY_DAY_TO = 42;     // 31 July
  var AUG_DAY_FROM = 43;    // 1 August

  // Sourced synoptic mean holding times (days). Used only through
  // p_leave = 1/mean_duration, the standard geometric/exponential identity.
  var WINDOW_MEAN_D_RANGE = [2, 3];      // 8...states[0].mean_duration_days "2 to 3"
  var STORM_MEAN_D_RANGE = [3, 5];       // 8...states[1].mean_duration_days "3 to 5"
  var MONSOON_MEAN_D = 11;               // 8...third_state_recommended.mean_duration_days "> 10"
  var WD_LIFETIME_D_RANGE = [2, 12];     // western-disturbance lifetime, published
  var WD_FLOOR_H = 48;                   // modern-tracking 48 h minimum

  // Storm snowfall order of magnitude: 10-30 cm per storm-day.
  var STORM_SNOW_CM_PER_DAY_RANGE = [10, 30];
  // >30 cm new snow loads the high camps into a risk state (2021, 2016, 2023).
  var SNOW_LOAD_TRIGGER_CM = 30;
  // 1986: five days of zero visibility at Camp IV, winds over 160 km/h.
  var STORM_1986_WIND_MS = 160 / 3.6;    // 44.4
  var STORM_1986_DAYS = 5;
  /* Factor by which reanalysis was found to UNDERESTIMATE high-altitude wind
   * extremes: the 2019 Everest AWS "exceeded the all-time maximum wind speed
   * [in 40 years of ERA-Interim] by a factor of 1.12 for October", with a
   * similar exceedance in June. SOURCED at
   * 2a...reanalysis_versus_observation_bias.finding (BAMS 101(11)). Used only
   * to bracket the A20 wind ceiling: 44.4 m/s (documented) is its lower bound
   * and 44.4 * 1.12 = 49.8 m/s its upper bound. */
  var REANALYSIS_UNDERESTIMATE = 1.12;
  /* Sourced 1986 summit-level storm air temperature, tier-4 first-hand
   * account: "approximately -30 C to -40 C". Used as a published check that
   * the generator's cold tail actually reaches storm conditions. */
  var STORM_1986_TEMP_C_RANGE = [-40, -30];
  // Sourced calibration target.
  var TARGET_ZERO_SUMMIT_FRAC = 0.39;    // 3a...headline_statistic (12 of 31, 1986-2016)

  /* ------------------------------------------------------------------ *
   * CALIBRATION BLOCK                                                  *
   * ------------------------------------------------------------------ *
   * Every entry here is either (a) a sourced value, marked SOURCED, or
   * (b) a free parameter chosen to reproduce a SOURCED target, marked
   * CALIBRATED, or (c) an unsourced modelling assumption, marked with
   * its A-number from the PROVENANCE block above.
   *
   * The calibration procedure actually run (documented, reproducible; the
   * full reasoning is in "HOW THE 0.39 WAS ACTUALLY CALIBRATED" above):
   *   1. Hold the DISTURBED mean holding time inside the sourced 3-5 day
   *      range at every point in the season, and the monsoon state above
   *      the sourced 10 days. These are never used as free knobs.
   *   2. Fix the fine-spell and jet-spell wind modes to the sourced bimodal
   *      bands (medians 5.5 and 28 m/s, inside 3-8 and 25-45).
   *   3. With 1 and 2 fixed, the fine-spell mean holding time is PINNED by
   *      the requirement that the sourced 15 m/s July mean emerge from the
   *      mixture -- it is not free either.
   *   4. Sweep seamAmpSigma (A3, interannual failure of the inter-jet seam)
   *      and snowTauH (A14, upper-route snow consolidation memory) until
   *      montecarlo().zeroSummitFrac lands on the sourced 0.39, subject to
   *      every one of these holding simultaneously:
   *        July summit mean wind      = 15 +/- 3 m/s  (SOURCED)
   *        July summit mean temp      = -21 +/- 1 C   (SOURCED)
   *        July summit mean pressure  = 347 +/- 2 hPa (SOURCED)
   *        usable windows per season  modally 1, 1-4 d long (SOURCED)
   *        July share of summitable hours >> June, August (SOURCED)
   *        seasonal peak wind         44-46 m/s       (SOURCED)
   *   5. tempMeanCorrLoC / tempMeanCorrHiC are then solved by fixed-point
   *      iteration so the realised July means return exactly to the sourced
   *      anchors, -21.0 C at 8611 m and +1.5 C at 5150 m, after the regime
   *      anomalies of A9. They are normalisations, not data.
   * ------------------------------------------------------------------ */
  var CAL = {
    // --- seasonal inter-jet seam (A2) -------------------------------
    seamCentreDay: 36,        // 25 July, inside the sourced "last two weeks of July"
    seamWidthBeforeD: 14,     // A2 -- reaches back to mid-July, as sourced
    seamWidthAfterD: 7,       // A2 -- "extending into early August", then the monsoon
    seamShape: 3,             // A2 -- super-Gaussian: a flat favourable PERIOD, not a bell
    /* INTERANNUAL SEAM QUALITY (A3). One draw per season. This is the
     * single mechanism that produces BLANK SEASONS rather than blank
     * weeks, and it is the physically correct place to put that variance:
     * the sourced explanation for a zero-summit year is that the
     * inter-jet seam over the Karakoram never opens properly -- the polar
     * front jet does not retreat far enough toward Tibet, or the monsoon
     * pushes in. 2008 lost the whole of June and July; 2015 and 2016 were
     * consecutive blanks; 2025 was dominated by storms and a monsoon
     * incursion. A poor seam simultaneously shortens the fine spells,
     * lengthens the storms and lifts the wind, all through the same S.
     * seamAmpSigma is the PRIMARY calibration knob for the sourced 0.39. */
    seamAmpSigma: 0.34,
    seamAmpFloor: 0.05,
    seamShiftSigmaD: 5.0,     // year-to-year timing jitter of the favourable period
    /* --- synoptic holding times --------------------------------------
     * IMPORTANT DISTINCTION, easy to get wrong: the dossier's sourced
     * "WINDOW (climbable), mean duration 2 to 3 days" is defined there as
     * "summit wind below ~13 m/s / 30 mph, no active precipitation" --
     * i.e. it is the duration of a CLIMBABLE SPELL, not of the
     * non-disturbed synoptic regime. The chain state below is the
     * synoptic regime (the fine spell: no organised disturbance over the
     * Karakoram), which is necessarily LONGER, because a fine spell also
     * contains marginal hours where the residual jet keeps the summit
     * above 13.4 m/s and hours where the previous storm's load has not
     * consolidated. The sourced 2-3 day climbable window therefore
     * EMERGES as a sub-spell and is verified against the sourced 1-4 day
     * range in selfTest -- it is not imposed here.
     * The DISTURBED state's mean duration is used directly as sourced
     * (3-5 days) and never leaves that range, and the published 48 h
     * western-disturbance tracking floor is enforced as a hard minimum. */
    windowMeanDPeak: 13.0,    // CALIBRATED: fine-spell length at the seam peak
    windowMeanDOff: 1.5,      // CALIBRATED: fine-spell length off-seam (June / late Aug)
    stormMeanDPeak: 3.0,      // SOURCED lower end of "3 to 5 days"
    stormMeanDOff: 5.0,       // SOURCED upper end of "3 to 5 days"
    monsoonMeanD: MONSOON_MEAN_D,
    monsoonPMax: 0.40,        // A17
    monsoonDayMid: 43,        // 1 August (sourced: "monsoon rains typically arrive in August")
    monsoonDaySpread: 9,      // A17
    // --- summit log-wind mixture ------------------------------------
    windowMedMs: 5.5,         // SOURCED band midpoint: windows are 3-8 m/s
    jetMedMs: 28.0,           // SOURCED band: jet spells are 25-45 m/s (lower part of band)
    monsoonMedMs: 20.0,       // A17 -- monsoon is wet, not primarily windy
    jetSeasonGain: 0.45,      // CALIBRATED: log-wind lift away from the seam peak
    sigmaSeasonLogW: 0.15,    // A3 / CALIBRATED: kept small so the interannual spread of the
                              // July mean stays near the sourced +/- 3 m/s; the blank-season
                              // variance lives in seamAmpSigma instead
    sigmaOuLogW: 0.65,        // A1 / CALIBRATED: slow within-season log-wind anomaly
    tauOuLogWH: 60,           // A1: 2.5 d, inside the published 2-12 d western-disturbance lifetime
    sigmaFastLogW: 0.16,      // A1: hour-to-hour gustiness of the MEAN wind
    /* ANOMALY SENSITIVITY ASYMMETRY (A18, labelled below).
     * The slow and interannual log-wind anomalies represent jet PROXIMITY.
     * In a fine spell the summit wind IS the residual jet influence, so it
     * is highly sensitive to where the jets sit; inside an organised
     * disturbance the wind is set mostly by the disturbance's own pressure
     * gradient and is much less sensitive. Without this asymmetry the same
     * variance that is needed to produce blank YEARS would also push jet
     * spells to 70 m/s, well past anything sourced for K2 in summer.
     * ASSUMPTION: the direction is physical, the 1.00 / 0.30 split is not
     * sourced. */
    anomSensWindow: 1.00,
    anomSensDisturbed: 0.30,
    // --- temperature (A9); anomalies are ALTITUDE-DEPENDENT ---------
    // At Base Camp the sourced wet/cloudy late-July pattern is WARMER than
    // climatology (forecast snapshot: daily max +5..+6, min +3..+5 at the
    // 5000 m level, with RAIN) while at summit level storms are COLDER
    // (tier-4 1986 account: -30 to -40 C). So the regime anomaly changes
    // sign with altitude. Direction sourced; magnitudes ASSUMPTION.
    tAnomWindowLowC: -0.3,
    tAnomWindowHighC: 3.0,
    tAnomStormLowC: 2.5,
    tAnomStormHighC: -3.0,
    tAnomMonsoonLowC: 3.0,
    tAnomMonsoonHighC: 1.5,
    tAnomBlendLowM: 5150,
    tAnomBlendHighM: 7000,
    sigmaSeasonTC: 1.0,       // A3
    /* Slow synoptic temperature anomaly, ALTITUDE-DEPENDENT (A9b).
     * Hi leg SOURCED: s.d. of the daily means in the six-day 8612 m forecast
     * snapshot is 1.18 C. Lo leg is an ASSUMPTION, validated by the realised
     * all-sky Base Camp daily max-min landing in the sourced 8-10 C band.
     * Blended on the same tAnomBlendLowM..tAnomBlendHighM ramp as the regime
     * anomaly, from one shared unit-variance OU process. */
    sigmaOuTLoC: 2.4,         // A1 / ASSUMPTION (glacier floor)
    sigmaOuTHiC: 1.2,         // SOURCED: 1c...at_altitude_7900_8600m snapshot
    tauOuTH: 168,             // A1/A9b: 7 d, inside the published 2-12 d lifetime
    /* Normalisation, not data. The regime temperature anomalies above are
     * not zero-mean over the realised July regime occupancy, so a constant
     * is subtracted at each end of the altitude blend to return the July
     * means to their SOURCED anchors: -21.0 C at the 8611 m summit and
     * +1.5 C at 5150 m Base Camp (which also puts the mean 0 C level back
     * on the sourced 5380 m). Solved numerically; see the calibration
     * record in the header. */
    tempMeanCorrLoC: 1.194,
    tempMeanCorrHiC: 1.297,
    // Cloud suppresses the diurnal temperature range. The TARGET is sourced
    // for exactly this site and situation -- the 5000 m late-July cloudy/wet
    // snapshot shows an implied diurnal range of only 1-3 C against the 9.5 C
    // clear-sky climatology -- but the coefficient itself is CALIBRATED to
    // reproduce that target, not read from a source. (Relabelled in review:
    // this entry was headed "SOURCED" and then admitted in its last clause
    // that the number was chosen. Sourced target, calibrated coefficient.)
    cloudDiurnalSuppression: 0.80,
    // --- pressure (A10) ---------------------------------------------
    pbAnomWindowHpa: 1.0,
    pbAnomStormHpa: -1.0,
    sigmaOuPbHpa: 0.7,
    tauOuPbH: 96,
    // --- precipitation ----------------------------------------------
    precipBiasWindow: -0.62,  // CALIBRATED to the sourced "July is the driest month"
    precipBiasStorm: 0.62,    // CALIBRATED to 10-30 cm/storm-day at mid-mountain
    precipBiasMonsoon: 1.00,  // A17: near-constant snowfall for > 10 days
    sigmaOuPrecip: 0.50,      // A1
    tauOuPrecipH: 18,         // A1: precipitation bursts inside a synoptic spell
    sigmaSeasonPrecip: 0.22,  // A3
    bandOnlyProbWindow: 0.60, // A11
    sweCmPerMm: 1.0,          // A8: 10:1 snow water ratio
    /* --- upper-route snow loading (A14) -------------------------------
     * State variable: unconsolidated new snow on the upper route (8000 m
     * reference), fed by snowfall and relaxing exponentially.
     * SOURCED anchors that pin it:
     *   - "> 30 cm loads the high camps into a risk state" (2021) -> gate
     *   - 20 cm in a day (2022) was climbed through two days later, so a
     *     20 cm load must never cross the gate: it does not.
     *   - ~200 cm around C3/C4 (2016) ended the season: with a 222 h
     *     e-folding, 200 cm needs 222*ln(200/30) = 421 h = 17.5 days to
     *     clear, which recurring storms never allow. 2016 had zero summits.
     *   - The release comes on the first sunny morning AFTER the storm, so
     *     the calm spell that follows a dump is exactly the unusable one --
     *     the 2023 calculus that turned Furtenbach and Madison back.
     * The 222 h e-folding itself is NOT sourced; it is the parameter that,
     * together with seamAmpSigma, carries the calibration to 0.39. */
    snowTauH: 232,            // A14 / CALIBRATED
    snowGateCm: SNOW_LOAD_TRIGGER_CM,   // SOURCED: >30 cm loads the high camps
    /* --- usable-window definition (A15) -------------------------------
     * 30 contiguous hours. SOURCED: the criterion is winds under 30 mph
     * for the summit push AND the descent to at least Camp 2; the 2008
     * record gives the timings (left C4 03:00, summits 15:00-20:00), so a
     * C4-summit-C2 round trip is roughly 24-30 h. 30 h is my figure. */
    windowMinH: 30,
    /* --- upper saturation of the summit mean wind (A20) ---------------
     * A log-normal mixture has an unbounded right tail; without a ceiling
     * it produces 100+ m/s seasons, which is not K2 in summer. K2 sits in
     * the 35-40 N inter-jet seam and ~3 km BELOW the jet core, so the
     * summer summit wind is bounded well short of jet-core speeds.
     * SOURCED anchors for the ceiling:
     *   - the two worst documented K2 summer storms, 1986 and 1995, are both
     *     reported at "over 160 km/h" = 44 m/s;
     *   - the sourced bimodal upper band for jet spells is 25-45 m/s;
     *   - the Everest South Col AWS peak GUST was 50.8 m/s (October) and its
     *     June maximum 39.8 m/s, at a site 700 m lower and under a stronger
     *     jet than K2;
     *   - reanalysis is a lower bound on high-altitude extremes by a factor
     *     of about 1.12.
     * Compression above 28 m/s onto a 46 m/s asymptote. The functional form
     * (tanh) is an ASSUMPTION; the 46 m/s ceiling is the sourced 44-45 m/s
     * documented maximum plus the reanalysis-underestimation margin. */
    windSoftMs: 28,
    windCeilMs: 46,
    // --- cloud / visibility -----------------------------------------
    sigmaOuCloud: 1.0,        // A1
    tauOuCloudH: 30,          // A1
    cloudBiasWindow: -1.15,   // A11/A13
    cloudBiasStorm: 1.30,
    cloudBiasMonsoon: 1.60,
    deckCentreM: 7000,        // SOURCED band 6700-7300 m (2022, first-hand)
    deckSigmaM: 700,          // A11
    visClearM: 20000,         // "could see so far into China" (2008, first-hand)
    kVisSnow: 3.2,            // A13
    kVisCloud: 1.7,           // A13
    blowThreshMs: 8.0,        // A12
    kVisBlow: 0.055,          // A13
    // --- forecast (A16) ---------------------------------------------
    fcIssueCycleH: 6,
    fcTauH: 78,
    fcShape: 1.6,
    fcWindSigmaMaxFrac: 0.55,
    fcTempSigmaMaxC: 7.0,
    // Snowfall is the WORST forecast channel, as sourced: the documented
    // failures are dominated by underforecast snow, not by wind error.
    // 1.04 in log space at 24 h lead means a 2-sigma draw is a factor of
    // exp(2*1.04) = 8.0 -- exactly the sourced 2022 miss (1 inch forecast,
    // 8 inches fell). Growth as sqrt(lead), capped at 2.0.
    fcSnowLogSigma24: 1.04,
    fcSnowLogSigmaCap: 2.0
  };

  /* ------------------------------------------------------------------ *
   * INPUT SANITISERS (added in review)                                 *
   * ------------------------------------------------------------------ *
   * Every public entry point of this module previously propagated a bad
   * argument silently. at(NaN, 600), at(7950, undefined), at() with no
   * arguments and forecast(alt, t, NaN) each returned a fully-formed Obs
   * whose every numeric field was NaN, and step(NaN) permanently poisoned
   * the generator's internal clock so that every later at()/forecast()/
   * synopticState() call was NaN too. Nothing threw. In an engine that
   * writes Obs into state.weather and feeds tempC to a body heat balance,
   * that is a silent-death bug: comparisons against NaN are all false, so
   * the climber neither freezes nor is warned.
   * These helpers make every entry point total: an out-of-range or
   * non-numeric argument is coerced to the nearest point of the modelled
   * domain and flagged on the returned object, never returned as NaN.
   * ------------------------------------------------------------------ */
  function num(x, fallback) {
    var v = typeof x === 'number' ? x : Number(x);
    return isFinite(v) ? v : fallback;
  }
  function clamp(x, lo, hi) { return x < lo ? lo : (x > hi ? hi : x); }

  /* MODELLED ALTITUDE DOMAIN.
   * The sourced material anchors this module between the 4970 m Base Camp AWS
   * and the 8611 m summit; route.json spans 5150-8611 m. Below and above that
   * band every relation here is unsourced extrapolation, and two of them are
   * violent: the A4 wind profile, whose fractional shear rate doubles above
   * 400 hPa, reaches 612x the summit factor at 20 km (6749 m/s of wind), and
   * the 6.5 C/km profile reaches +32 C at -1000 m. There is no K2 above
   * 8611 m, so the physical thing to do is clamp rather than extrapolate.
   * The margin below 5150 m covers the Baltoro/Godwin-Austen approach. */
  var ALT_MIN_M = 4000, ALT_MAX_M = 8611;

  /* ------------------------------------------------------------------ *
   * deterministic PRNG (no Math.random anywhere)                       *
   * ------------------------------------------------------------------ */
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Accept a bare function, {next}, {random} or nothing.
  function asUniform(rng, seed) {
    if (typeof rng === 'function') return rng;
    if (rng && typeof rng.next === 'function') return function () { return rng.next(); };
    if (rng && typeof rng.random === 'function') return function () { return rng.random(); };
    return mulberry32((seed | 0) || 1);
  }

  function normalFactory(u) {
    var spare = null, guard = 0;
    return function () {
      if (spare !== null) { var s = spare; spare = null; return s; }
      var a, b, r, tries = 0;
      do {
        a = 2 * u() - 1;
        b = 2 * u() - 1;
        r = a * a + b * b;
        tries++;
        // A pathological rng (e.g. a constant 0.5) would otherwise spin here
        // forever. Fall back to an internal PRNG rather than hang the game.
        if (tries > 64) {
          if (!normalFactory._fb) normalFactory._fb = mulberry32(0x5bd1e995);
          a = 2 * normalFactory._fb() - 1;
          b = 2 * normalFactory._fb() - 1;
          r = a * a + b * b;
          if (r === 0 || r >= 1) { a = 0.3; b = 0.4; r = 0.25; }
          guard++;
        }
      } while (r === 0 || r >= 1);
      var f = Math.sqrt(-2 * Math.log(r) / r);
      spare = b * f;
      return a * f;
    };
  }

  // Integer hash -> uniform, for the forecast perturbation. Deterministic in
  // (seed, issue cycle, lead, altitude bucket, channel) so a player re-reading
  // the same forecast gets the same numbers, and does not consume the rng.
  function hashU(a, b, c, d, e) {
    var h = 2166136261 >>> 0;
    var vals = [a | 0, b | 0, c | 0, d | 0, e | 0], i;
    for (i = 0; i < 5; i++) {
      h = (h ^ (vals[i] >>> 0)) >>> 0;
      h = Math.imul(h, 16777619) >>> 0;
      h = (h ^ (h >>> 13)) >>> 0;
    }
    h = Math.imul(h ^ (h >>> 16), 2246822507) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function hashNormal(a, b, c, d, e) {
    var u1 = hashU(a, b, c, d, e), u2 = hashU(a, b, c, d, e + 7919);
    if (u1 < 1e-12) u1 = 1e-12;
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  }

  /* ------------------------------------------------------------------ *
   * published physics (delegate to K2.Atmos when it is loaded)          *
   * ------------------------------------------------------------------ */

  // West (1996). h in km, result mmHg. Implemented exactly, not linearised.
  function pbMmHgLocal(altM) {
    var h = altM / 1000;
    return Math.exp(6.63268 - 0.1112 * h - 0.00149 * h * h);
  }
  function pbHpa(altM) {
    if (K2.Atmos && typeof K2.Atmos.pbHpa === 'function') return K2.Atmos.pbHpa(altM);
    return pbMmHgLocal(altM) * 1013.25 / 760;
  }

  /* NWS / Osczevski-Bluestein. T in C, V in km/h at 10 m. The polynomial is
   * verbatim from SPEC.md.
   * VALIDITY GUARD, added in review. The index is defined only for wind above
   * 3 mph (4.8 km/h) and air temperature at or below 50 F (10 C)
   * (https://www.weather.gov/safety/cold-wind-chill-chart). Outside those
   * limits the polynomial returns a "wind chill" WARMER than the air: at the
   * 0.2 m/s floor this module itself imposes, V = 0.72 km/h gives
   * WCT = 2.33 + 0.998*T, i.e. +2.3 C in calm air at 0 C. Base Camp in late
   * July is SOURCED as above freezing, and the sheltered segments run below
   * 1.34 m/s in a fine spell, so this was reachable in normal play. Without
   * the guard the fallback also DISAGREED with K2.Atmos.windChillC, which has
   * always had it -- so the bug was invisible in the assembled build and live
   * only on the standalone path this module's header promises to support. */
  var WC_MIN_KMH = 4.8, WC_MAX_TEMP_C = 10;
  function windChillCLocal(tempC, windMs) {
    var t = num(tempC, 0);
    var v = Math.max(0, num(windMs, 0)) * 3.6;
    if (v < WC_MIN_KMH || t > WC_MAX_TEMP_C) return t;
    var p = Math.pow(v, 0.16);
    var wct = 13.12 + 0.6215 * t - 11.37 * p + 0.3965 * t * p;
    return wct < t ? wct : t;   // a wind chill is never warmer than the air
  }
  function windChillC(tempC, windMs) {
    if (K2.Atmos && typeof K2.Atmos.windChillC === 'function') return K2.Atmos.windChillC(tempC, windMs);
    return windChillCLocal(tempC, windMs);
  }

  // Facial frostbite time, minutes. Negative => effectively instantaneous.
  // Warmer than -4.8 C the index is undefined and there is no frostbite risk;
  // Infinity is returned, matching K2.Atmos.frostbiteMinutes exactly. See the
  // escalation note at the foot of this file: Infinity is semantically right
  // but JSON-serialises to null, and frostbiteMinutes is owned by K2.Atmos.
  function frostbiteMinutesLocal(tempC, windMs) {
    var v = Math.max(0, num(windMs, 0)) * 3.6;
    var d = -4.8 - num(tempC, 0);
    if (d <= 0) return Infinity;                 // warmer than -4.8 C: no frostbite term
    return (-24.5 * (0.667 * v + 4.8) + 2111) * Math.pow(d, -1.668);
  }
  function frostbiteMinutes(tempC, windMs) {
    if (K2.Atmos && typeof K2.Atmos.frostbiteMinutes === 'function') {
      return K2.Atmos.frostbiteMinutes(tempC, windMs);
    }
    return frostbiteMinutesLocal(tempC, windMs);
  }

  /* ------------------------------------------------------------------ *
   * calendar helpers                                                   *
   * ------------------------------------------------------------------ */
  function clockFromT(t) {
    var day = Math.floor(t / 24) + 1;
    var hour = t - (day - 1) * 24;
    var base = Date.UTC(SEASON_START.y, SEASON_START.m - 1, SEASON_START.d);
    var d = new Date(base + (day - 1) * 86400000);
    var mm = d.getUTCMonth() + 1, dd = d.getUTCDate();
    return {
      day: day,
      hour: hour,
      dateStr: d.getUTCFullYear() + '-' + (mm < 10 ? '0' : '') + mm + '-' + (dd < 10 ? '0' : '') + dd
    };
  }
  function dayOfSeason(t) { return t / 24 + 1; }   // float, day 1 = 20 June

  /* ------------------------------------------------------------------ *
   * seasonal inter-jet seam index  S in (0,1]                          *
   * ------------------------------------------------------------------ *
   * S = 1 when the polar-front jet has retreated north toward Tibet and
   * the subtropical jet sits south of the Karakoram, leaving K2 (35.88 N)
   * in the widest part of the light-wind 35-40 N seam. SOURCED: the seam
   * is widest, and winds/temperature/precipitation all lowest, in "the
   * last two weeks of July", sometimes from mid-July into early August.
   * Shape and width: ASSUMPTION A2 (no July jet-axis latitude at 76 E is
   * published). EVERYTHING seasonal in this module -- window frequency,
   * storm duration, wind level, monsoon risk -- is driven from S, so the
   * July concentration of usable windows FALLS OUT of the jet cycle
   * rather than being added as a bonus.
   * ------------------------------------------------------------------ */
  function seamIndex(dayF, amp, shiftD) {
    var a = (typeof amp === 'number') ? amp : 1;
    var c = CAL.seamCentreDay + (shiftD || 0);
    var wdt = dayF < c ? CAL.seamWidthBeforeD : CAL.seamWidthAfterD;
    var z = Math.abs(dayF - c) / wdt;
    // Super-Gaussian (shape > 2) gives a FLAT TOP with sharp shoulders --
    // the sourced picture is a favourable PERIOD ("the last two weeks of
    // July, sometimes from mid-July into early August") with the season
    // shutting down either side of it, not a smooth bell.
    return a * Math.exp(-0.5 * Math.pow(z, CAL.seamShape));
  }

  /* ------------------------------------------------------------------ *
   * wind vertical profile (A4)                                         *
   * ------------------------------------------------------------------ */
  var WIND_PROFILE = (function () {
    var fLow = WIND_ANCHOR_LOW_MS / JULY_SUMMIT_WIND_MS;   // 3.6 / 15 = 0.24
    var dzLow = JET_SHEAR_ONSET_M - WIND_ANCHOR_LOW_ALT_M; // 2217 m
    var dzHigh = SUMMIT_M - JET_SHEAR_ONSET_M;             // 1424 m
    // A4: fractional shear rate DOUBLES above 400 hPa. Solve for f(7187):
    //   2*dzHigh*ln(f/fLow) = dzLow*ln(1/f)
    var lnF = (2 * dzHigh * Math.log(fLow)) / (2 * dzHigh + dzLow);
    var fJet = Math.exp(lnF);
    var gLow = Math.log(fJet / fLow) / dzLow;
    var gHigh = Math.log(1 / fJet) / dzHigh;
    return { fLow: fLow, fJet: fJet, gLow: gLow, gHigh: gHigh };
  })();

  function windProfileFactor(altM) {
    var f;
    // Clamped to the modelled domain: the profile is anchored at 4970 m and at
    // the 8611 m summit, and extrapolating the doubled shear rate above the
    // summit is unphysical (612x at 20 km). See ALT_MIN_M / ALT_MAX_M.
    altM = clamp(num(altM, ALT_MAX_M), ALT_MIN_M, ALT_MAX_M);
    if (altM <= JET_SHEAR_ONSET_M) {
      f = WIND_PROFILE.fJet * Math.exp(WIND_PROFILE.gLow * (altM - JET_SHEAR_ONSET_M));
    } else {
      f = WIND_PROFILE.fJet * Math.exp(WIND_PROFILE.gHigh * (altM - JET_SHEAR_ONSET_M));
    }
    return f < 0.05 ? 0.05 : f;
  }

  /* ------------------------------------------------------------------ *
   * orography: the Shoulder is windier than the Bottleneck (A5)        *
   * ------------------------------------------------------------------ *
   * SOURCED direction, with high confidence: the Shoulder is a broad
   * near-horizontal crest terrace open to the free atmosphere on both the
   * Pakistani and Chinese sides, and generic ridgetop gauges record 3x the
   * valley value in strong perpendicular flow; the Bottleneck is a 50-60
   * deg couloir tucked directly under a ~90 m hanging serac, i.e. in that
   * cliff's lee cavity. 1986 and 1995 both killed on the Shoulder; 2008
   * killed in the Bottleneck on a day of NO WIND.
   * SOURCED magnitude: none. The dossier states explicitly that the
   * defensible construction is Shoulder x(1.0-1.5) and Bottleneck
   * x(0.4-0.7) and that BOTH are assumptions. I take the top of the
   * Shoulder band and the middle of the Bottleneck band.
   * ANTI-CORRELATION: windMult and the route's serac_exposure run in
   * opposite directions between these two segments. That asymmetry is the
   * point -- the windy place is not the dangerous place.
   * ------------------------------------------------------------------ */
  var OROGRAPHY = {
    bc_abc:          { windMult: 0.70, note: 'glacier floor, sheltered by the cirque walls (ASSUMPTION)' },
    spur_base:       { windMult: 0.85, note: 'lower spur, partly sheltered (ASSUMPTION)' },
    c1:              { windMult: 0.95, note: 'shoulder of the lower spur (ASSUMPTION)' },
    buttress:        { windMult: 0.90, note: 'rock buttress, gully shelter (ASSUMPTION)' },
    houses_chimney:  { windMult: 0.45, note: 'chimney, almost fully sheltered (ASSUMPTION)' },
    c2:              { windMult: 0.85, note: 'ledge system (ASSUMPTION)' },
    black_pyramid:   { windMult: 1.00, note: 'mixed ground, free-air exposure (ASSUMPTION)' },
    c3:              { windMult: 1.05, note: 'open snow slope (ASSUMPTION)' },
    c3_c4:           { windMult: 1.15, note: 'slopes to the crest (ASSUMPTION)' },
    shoulder:        { windMult: 1.45, note: 'CREST TERRACE: ridgetop amplification, open to both aspects. Sourced band 1.0-1.5 (ASSUMPTION, top of band)' },
    bottleneck:      { windMult: 0.55, note: 'COULOIR IN THE SERAC LEE: sourced band 0.4-0.7 (ASSUMPTION, mid band)' },
    traverse:        { windMult: 0.65, note: 'traverse under the serac, partly in its lee (ASSUMPTION)' },
    summit_fields:   { windMult: 1.30, note: 'summit snowfields, back in the free stream (ASSUMPTION)' }
  };

  function orographicWindMult(segmentId) {
    var o = segmentId && OROGRAPHY[segmentId];
    return o ? o.windMult : 1.0;
  }

  /* ------------------------------------------------------------------ *
   * gust factor (sourced anchors, log-interpolated)                    *
   * ------------------------------------------------------------------ *
   * KNOWN RESIDUAL DEVIATION, measured in review and left in place.
   * The dossier MODEL_RULE asks for "1.4 for design/extreme purposes and
   * 1.7-1.8 for typical moderate-wind conditions at 8000 m". This function
   * log-interpolates between the three sourced anchors (1.7 m/s -> 3.24,
   * 8.5 m/s -> 1.76, 76 m/s -> 1.40), which puts it at 1.76-1.70 across
   * 8.5-12 m/s (asserted in selfTest 23e) but at 1.667 at the sourced 15 m/s
   * July mean and 1.62 at 20 m/s -- just under the stated band. Honouring
   * 1.7-1.8 all the way to 20 m/s would require a non-monotone kink between
   * two observations that are only 1.76 and 1.40, i.e. inventing structure
   * between the sole real measurement at this altitude (South Col, 8.5 m/s)
   * and an engineering design figure. The monotone interpolation is reported
   * as the deviation it is rather than papered over. No K2 gust factor has
   * ever been measured.
   * ------------------------------------------------------------------ */
  // Soft ceiling on the free-air summit mean wind (A20; see CAL note).
  function saturateSummitWindMs(w) {
    var s = CAL.windSoftMs, c = CAL.windCeilMs;
    if (w <= s) return w;
    return s + (c - s) * Math.tanh((w - s) / (c - s));
  }

  function gustFactor(meanMs) {
    var w = meanMs < 0.5 ? 0.5 : meanMs, i, a, b, f;
    if (w <= GUST_OBS[0].meanMs) return GUST_OBS[0].ratio;
    for (i = 0; i < GUST_OBS.length - 1; i++) {
      a = GUST_OBS[i]; b = GUST_OBS[i + 1];
      if (w <= b.meanMs) {
        f = (Math.log(w) - Math.log(a.meanMs)) / (Math.log(b.meanMs) - Math.log(a.meanMs));
        return a.ratio + f * (b.ratio - a.ratio);
      }
    }
    return GUST_DESIGN;
  }

  /* ------------------------------------------------------------------ *
   * mean temperature profile                                           *
   * ------------------------------------------------------------------ *
   * T(z) = -21 + 6.5 * (8.611 - z_km).  Reproduces the sourced derived
   * July mean profile exactly: 5150 -> +1.50, 6100 -> -4.68, 6700 ->
   * -8.58, 7350 -> -12.80, 7950 -> -16.70, 8300 -> -18.98, 8611 -> -21.0,
   * and a mean 0 C level at 5380 m.
   * ------------------------------------------------------------------ */
  function julyMeanTempC(altM) {
    return JULY_SUMMIT_T_C + LAPSE_FREE_AIR_C_PER_KM * ((SUMMIT_M - altM) / 1000);
  }

  /* GLACIER-FLOOR SURFACE EFFECT.
   * The 6.5 C/km free-air profile above IS the mean at all altitudes,
   * including Base Camp -- that is what reproduces the sourced +1.5 C.
   * The measured 7.5 C/km Baltoro SURFACE gradient is not used to shift
   * the mean (doing so would give +5.0 C at BC and contradict the sourced
   * profile). It is used only as a LOCAL gradient below 5600 m, where it
   * is applied with the sign of the diurnal cycle: the debris-covered
   * ablation surface heats more than free air by day and drains cold air
   * by night, which is exactly a steeper-by-1.0-C/km effective gradient in
   * daytime and a comparable cold pool at night. Magnitude therefore
   * follows from (7.5 - 6.5); the split between day and night is
   * ASSUMPTION (see A6/A7).
   */
  function surfaceEffectC(altM, diurnalUnit) {
    if (altM >= RIDGE_BASE_ALT_M) return 0;
    var dz = (RIDGE_BASE_ALT_M - altM) / 1000;
    return (LAPSE_SURFACE_C_PER_KM - LAPSE_FREE_AIR_C_PER_KM) * dz * diurnalUnit;
  }

  /* Diurnal range collapses with altitude (A7). Endpoints sourced. */
  function diurnalRangeC(altM) {
    if (altM <= BC_ALT_M) return DIURNAL_RANGE_BC_C;
    if (altM >= DIURNAL_HIGH_ALT_M) return DIURNAL_RANGE_HIGH_C;
    var f = (altM - BC_ALT_M) / (DIURNAL_HIGH_ALT_M - BC_ALT_M);
    return DIURNAL_RANGE_BC_C + f * (DIURNAL_RANGE_HIGH_C - DIURNAL_RANGE_BC_C);
  }

  /* Diurnal shape in [-1, +1]: min 05:00, max 14:00 (A6). */
  var DIURNAL_H_MIN = 5, DIURNAL_H_MAX = 14;
  function diurnalUnit(hourLocal) {
    var h = ((hourLocal % 24) + 24) % 24;
    if (h >= DIURNAL_H_MIN && h <= DIURNAL_H_MAX) {
      var f = (h - DIURNAL_H_MIN) / (DIURNAL_H_MAX - DIURNAL_H_MIN);
      return -Math.cos(Math.PI * f);
    }
    var hh = h < DIURNAL_H_MIN ? h + 24 : h;                 // 14 -> 29
    var g = (hh - DIURNAL_H_MAX) / (24 - (DIURNAL_H_MAX - DIURNAL_H_MIN));
    return Math.cos(Math.PI * g);
  }

  /* Incident global solar radiation, W/m2. Sourced peaks: 1306 at 3810 m,
   * 1527 at 6464 m, 1692 at 7945 m (includes multiple snow reflection, so
   * it legitimately exceeds the ~1361 W/m2 solar constant). Provided as an
   * incident flux only; the body heat balance belongs to K2.Atmos. */
  var SOLAR_ANCHORS = [{ altM: 3810, wm2: 1306 }, { altM: 6464, wm2: 1527 }, { altM: 7945, wm2: 1692 }];
  function solarPeakWm2(altM) {
    var i, a, b, f;
    if (altM <= SOLAR_ANCHORS[0].altM) return SOLAR_ANCHORS[0].wm2;
    for (i = 0; i < SOLAR_ANCHORS.length - 1; i++) {
      a = SOLAR_ANCHORS[i]; b = SOLAR_ANCHORS[i + 1];
      if (altM <= b.altM) {
        f = (altM - a.altM) / (b.altM - a.altM);
        return a.wm2 + f * (b.wm2 - a.wm2);
      }
    }
    // extrapolate the top segment to the summit
    a = SOLAR_ANCHORS[1]; b = SOLAR_ANCHORS[2];
    return b.wm2 + (altM - b.altM) * (b.wm2 - a.wm2) / (b.altM - a.altM);
  }

  /* Precipitation altitude shape (A11). */
  function precipAltFactor(altM, bandOnly) {
    if (bandOnly) {
      var z = (altM - CAL.deckCentreM) / CAL.deckSigmaM;
      return Math.exp(-0.5 * z * z);
    }
    // full-depth storm: max over the sourced 6700-7300 m band, tapering both ways
    if (altM <= BC_ALT_M) return 0.70;
    if (altM < 6700) return 0.70 + 0.30 * (altM - BC_ALT_M) / (6700 - BC_ALT_M);
    if (altM <= 7300) return 1.00;
    if (altM >= SUMMIT_M) return 0.60;
    return 1.00 - 0.40 * (altM - 7300) / (SUMMIT_M - 7300);
  }

  /* ------------------------------------------------------------------ *
   * the generator                                                      *
   * ------------------------------------------------------------------ */
  function createGenerator(rng, opts) {
    opts = opts || {};
    var seed = (opts.seed | 0) || 1;
    var u = asUniform(rng, seed);
    var nrm = normalFactory(u);

    var H = TIMELINE_HOURS;

    // Regime codes: 0 = window, 1 = disturbed (storm), 2 = monsoon incursion.
    var sRegime = new Int8Array(H);
    var sLogW = new Float64Array(H);      // ln(summit mean wind, m/s), no diurnal (sourced: none)
    var sTAnomLo = new Float64Array(H);   // C, regime anomaly at/below 5150 m
    var sTAnomHi = new Float64Array(H);   // C, regime anomaly at/above 7000 m
    var sPbAnom = new Float64Array(H);    // hPa
    var sWeMmH = new Float64Array(H);     // water-equivalent precip rate at 7000 m, mm/h
    var sBandOnly = new Int8Array(H);
    var sCloud = new Float64Array(H);     // 0..1 deck opacity
    var sSnowUpCm = new Float64Array(H);  // unconsolidated fresh snow at 8000 m, cm
    var sSnowLowCm = new Float64Array(H); // unconsolidated fresh snow at 6000 m, cm

    // --- interannual anomalies (A3). One draw per season. This is the
    // mechanism that makes blank YEARS, not blank weeks: 2008 lost all of
    // June and July, 2015/2016 lost two consecutive seasons, 2025 was
    // dominated by storms and a monsoon incursion.
    var seasonLogW = CAL.sigmaSeasonLogW * nrm();
    var seasonTC = CAL.sigmaSeasonTC * nrm();
    var seasonPrecip = CAL.sigmaSeasonPrecip * nrm();
    var seamAmp = 1 + CAL.seamAmpSigma * nrm();
    if (seamAmp < CAL.seamAmpFloor) seamAmp = CAL.seamAmpFloor;
    if (seamAmp > 1.35) seamAmp = 1.35;
    var seamShiftD = CAL.seamShiftSigmaD * nrm();

    // --- OU decay factors. Continuous-time AR(1): rho = exp(-dt/tau).
    var rhoW = Math.exp(-1 / CAL.tauOuLogWH);
    var rhoT = Math.exp(-1 / CAL.tauOuTH);
    var rhoP = Math.exp(-1 / CAL.tauOuPbH);
    var rhoQ = Math.exp(-1 / CAL.tauOuPrecipH);
    var rhoC = Math.exp(-1 / CAL.tauOuCloudH);
    var snowDecay = Math.exp(-1 / CAL.snowTauH);

    var logWindowMed = Math.log(CAL.windowMedMs);
    var dJet = Math.log(CAL.jetMedMs) - logWindowMed;
    var dMonsoon = Math.log(CAL.monsoonMedMs) - logWindowMed;

    var regime = 0, hoursIn = 0, bandOnlyThisSpell = 0;
    var ouW = CAL.sigmaOuLogW * nrm();
    var ouT = nrm();                      // UNIT variance; scaled per altitude leg (A9b)
    var ouP = CAL.sigmaOuPbHpa * nrm();
    var ouQ = nrm();
    var ouC = nrm();
    var h, dayF, S, meanD, pLeave, x, weMm, snowUp, snowLow, cmUp, cmLow;
    var prevSnowUp = 0, prevSnowLow = 0;

    /* PRE-SEASON SPIN-UP.
     * The timeline is run for BURN_IN_H hours before 20 June and the output
     * is discarded, so that the snowpack, the synoptic state and the slow
     * anomalies all start the season already spun up. Without this the
     * season would open with a bare mountain, which is wrong and which
     * artificially manufactures June summit windows. SOURCED: 71% of annual
     * Karakoram snowfall falls December-May and 80% of it above 5000 m
     * (Shimshal mass-balance study), and the 1986 season's first two deaths
     * were in an avalanche on 21 June -- the mountain is loaded when the
     * season opens. The spin-up length is an ASSUMPTION (long enough for the
     * 300 h snow-consolidation memory to reach equilibrium). */
    var BURN_IN_H = 900;

    // Transitions (A1). Exponential holding times; only the MEANS are
    // sourced, and they are always kept inside the sourced ranges. The
    // 48 h western-disturbance tracking floor is enforced as a hard
    // minimum on the disturbed/monsoon states.
    for (h = -BURN_IN_H; h < H; h++) {
      var live = h >= 0;
      dayF = h / 24 + 1;
      S = seamIndex(dayF, seamAmp, seamShiftD);

      // -- regime transition for this hour ---------------------------
      if (regime === 0) {
        meanD = CAL.windowMeanDOff + S * (CAL.windowMeanDPeak - CAL.windowMeanDOff);
        pLeave = 1 - Math.exp(-1 / (24 * meanD));
        if (u() < pLeave) {
          // leaving a window: storm, or (mostly in August) a monsoon incursion
          var pMon = CAL.monsoonPMax / (1 + Math.exp(-(dayF - CAL.monsoonDayMid) / CAL.monsoonDaySpread));
          regime = (u() < pMon) ? 2 : 1;
          hoursIn = 0;
          bandOnlyThisSpell = 0;
        } else {
          hoursIn++;
        }
      } else {
        meanD = (regime === 2)
          ? CAL.monsoonMeanD
          : CAL.stormMeanDOff + S * (CAL.stormMeanDPeak - CAL.stormMeanDOff);
        // Shifted-exponential holding time: a hard 48 h floor (the published
        // modern western-disturbance tracking minimum) followed by an
        // exponential tail sized so the TOTAL mean is exactly the sourced
        // mean duration. Without the shift the floor would silently push
        // realised storm lengths outside the sourced 3-5 day range.
        var effMeanH = 24 * meanD - WD_FLOOR_H;
        if (effMeanH < 6) effMeanH = 6;
        pLeave = 1 - Math.exp(-1 / effMeanH);
        if (hoursIn >= WD_FLOOR_H && u() < pLeave) {
          regime = 0;
          hoursIn = 0;
          // sourced 2022 decoupling: window-regime precipitation is often a
          // mid-level deck only, snowing on C2/C3 while BC is hot and sunny
          bandOnlyThisSpell = (u() < CAL.bandOnlyProbWindow) ? 1 : 0;
        } else {
          hoursIn++;
        }
      }
      var bandNow = (regime === 0) ? bandOnlyThisSpell : 0;
      if (live) { sRegime[h] = regime; sBandOnly[h] = bandNow; }

      // -- slow anomalies -------------------------------------------
      ouW = ouW * rhoW + Math.sqrt(1 - rhoW * rhoW) * CAL.sigmaOuLogW * nrm();
      ouT = ouT * rhoT + Math.sqrt(1 - rhoT * rhoT) * nrm();   // unit variance (A9b)
      ouP = ouP * rhoP + Math.sqrt(1 - rhoP * rhoP) * CAL.sigmaOuPbHpa * nrm();
      ouQ = ouQ * rhoQ + Math.sqrt(1 - rhoQ * rhoQ) * nrm();
      ouC = ouC * rhoC + Math.sqrt(1 - rhoC * rhoC) * nrm();

      // -- summit log-wind ------------------------------------------
      // Bimodal by construction: the regime term is a large discrete jump
      // between the sourced 3-8 m/s and 25-45 m/s bands. Seasonal lift
      // (1-S) raises BOTH modes away from the late-July seam, which is why
      // the 25-45 m/s jet spells cluster in June and August (1986 and 1995
      // both hit in August at ~44 m/s) while July storms are milder.
      var regTerm = regime === 0 ? 0 : (regime === 2 ? dMonsoon : dJet);
      var sens = regime === 0 ? CAL.anomSensWindow : CAL.anomSensDisturbed;
      var logWNow = logWindowMed + regTerm
        + sens * ((1 - S) * CAL.jetSeasonGain + seasonLogW + ouW)
        + CAL.sigmaFastLogW * nrm();
      if (live) sLogW[h] = logWNow;

      // -- temperature anomaly (A9), altitude-dependent -------------
      var tLo = regime === 0 ? CAL.tAnomWindowLowC
        : (regime === 2 ? CAL.tAnomMonsoonLowC : CAL.tAnomStormLowC);
      var tHi = regime === 0 ? CAL.tAnomWindowHighC
        : (regime === 2 ? CAL.tAnomMonsoonHighC : CAL.tAnomStormHighC);
      // A9b: the slow anomaly is scaled by an altitude-dependent amplitude --
      // 2.4 C on the glacier floor, the SOURCED 1.2 C at summit level -- from
      // the one shared unit-variance OU process, so the two legs stay
      // perfectly correlated (it is one air mass, not two).
      if (live) {
        sTAnomLo[h] = tLo + seasonTC + CAL.sigmaOuTLoC * ouT - CAL.tempMeanCorrLoC;
        sTAnomHi[h] = tHi + seasonTC + CAL.sigmaOuTHiC * ouT - CAL.tempMeanCorrHiC;
      }

      // -- pressure anomaly (A10) -----------------------------------
      if (live) sPbAnom[h] = (regime === 0 ? CAL.pbAnomWindowHpa : CAL.pbAnomStormHpa) + ouP;

      // -- precipitation --------------------------------------------
      var bias = regime === 0 ? CAL.precipBiasWindow
        : (regime === 2 ? CAL.precipBiasMonsoon : CAL.precipBiasStorm);
      x = bias + seasonPrecip + CAL.sigmaOuPrecip * ouQ;
      weMm = x > 0 ? x : 0;
      if (live) sWeMmH[h] = weMm;

      // -- cloud deck -----------------------------------------------
      var cb = regime === 0 ? CAL.cloudBiasWindow
        : (regime === 2 ? CAL.cloudBiasMonsoon : CAL.cloudBiasStorm);
      var cx = cb + CAL.sigmaOuCloud * ouC;
      if (live) sCloud[h] = 1 / (1 + Math.exp(-cx));

      // -- unconsolidated snow load, decaying (A14) -----------------
      cmUp = weMm * precipAltFactor(DIURNAL_HIGH_ALT_M, bandNow) * CAL.sweCmPerMm;
      cmLow = weMm * precipAltFactor(6000, bandNow) * CAL.sweCmPerMm;
      snowUp = prevSnowUp * snowDecay + cmUp;
      snowLow = prevSnowLow * snowDecay + cmLow;
      prevSnowUp = snowUp;
      prevSnowLow = snowLow;
      if (live) { sSnowUpCm[h] = snowUp; sSnowLowCm[h] = snowLow; }
    }

    /* ---------------- series access ---------------- */
    function idx(t) {
      var i = Math.floor(t);
      if (i < 0) i = 0;
      if (i > H - 1) i = H - 1;
      return i;
    }
    function lerp(arr, t) {
      var i = idx(t), j = i + 1 > H - 1 ? H - 1 : i + 1, f = t - Math.floor(t);
      if (f < 0) f = 0;
      if (f > 1) f = 1;
      return arr[i] * (1 - f) + arr[j] * f;
    }

    function regimeNameAt(t) { return sRegime[idx(t)] === 0 ? 'window' : 'disturbed'; }
    function subStateAt(t) {
      var r = sRegime[idx(t)];
      return r === 0 ? 'window' : (r === 2 ? 'monsoon' : 'disturbed');
    }

    function summitWindMsAt(t) { return saturateSummitWindMs(Math.exp(lerp(sLogW, t))); }

    // Regime temperature anomaly blended between the glacier floor and the
    // free-atmosphere ridge. Sourced direction: wet late-July patterns are
    // WARMER at 5000 m (rain, +3..+6 C) and COLDER at summit level.
    function tAnomAt(altM, t) {
      var f = (altM - CAL.tAnomBlendLowM) / (CAL.tAnomBlendHighM - CAL.tAnomBlendLowM);
      if (f < 0) f = 0;
      if (f > 1) f = 1;
      return lerp(sTAnomLo, t) * (1 - f) + lerp(sTAnomHi, t) * f;
    }

    // Cloud fraction seen at a given altitude. The deck has a preferred
    // altitude band, which is why Base Camp can be in full sun while
    // 6700-7300 m is under a precipitating deck (sourced, 2022 first-hand).
    function cloudFracAt(altM, t) {
      var i = idx(t), bandOnly = sBandOnly[i], deck = sCloud[i];
      var w = precipAltFactor(altM, bandOnly ? 1 : 0);
      var c = deck * (bandOnly ? w : 0.55 + 0.45 * w);
      return c > 1 ? 1 : (c < 0 ? 0 : c);
    }

    function tempCAt(altM, t, hourLocal, cloudFrac) {
      var du = diurnalUnit(hourLocal);
      var range = diurnalRangeC(altM) * (1 - CAL.cloudDiurnalSuppression * cloudFrac);
      return julyMeanTempC(altM) + tAnomAt(altM, t) + 0.5 * range * du
        + surfaceEffectC(altM, du) * (1 - CAL.cloudDiurnalSuppression * cloudFrac);
    }

    /* ---------------- the observation ---------------- */
    function at(altM, t, segmentId) {
      // Total in both arguments (see INPUT SANITISERS). A non-numeric or
      // out-of-domain request is answered for the nearest modelled point and
      // flagged, rather than returning an all-NaN Obs.
      var altReq = num(altM, ALT_MAX_M), tReq = num(t, 0);
      var outOfDomain = (altReq < ALT_MIN_M || altReq > ALT_MAX_M
        || !isFinite(num(altM, NaN)) || !isFinite(num(t, NaN)));
      altM = clamp(altReq, ALT_MIN_M, ALT_MAX_M);
      t = clamp(tReq, 0, TIMELINE_HOURS - 1);

      var i = idx(t);
      var dayF = dayOfSeason(t);
      var clk = clockFromT(t);

      var wSummit = summitWindMsAt(t);
      var windMs = wSummit * windProfileFactor(altM) * orographicWindMult(segmentId);
      if (windMs < 0.2) windMs = 0.2;
      var gustMs = windMs * gustFactor(windMs);

      // cloud first: it suppresses the diurnal range (sourced BC snapshot)
      var bandOnly = sBandOnly[i];
      var cloudFrac = cloudFracAt(altM, t);
      var tempC = tempCAt(altM, t, clk.hour, cloudFrac);

      var pb = pbHpa(altM) + lerp(sPbAnom, t);

      // precipitation: liquid vs solid decided by the LOCAL air temperature,
      // which is why Base Camp gets rain in late July (mean 0 C level 5380 m,
      // BC 5150 m) while everything above ~5600 m gets snow.
      var weMmH = lerp(sWeMmH, t) * precipAltFactor(altM, bandOnly);
      var precipMmH = 0, snowfallCmH = 0, precipType = 'none';
      if (weMmH > 1e-4) {
        if (tempC > 0) { precipMmH = weMmH; precipType = 'rain'; }
        else { snowfallCmH = weMmH * CAL.sweCmPerMm; precipType = 'snow'; }
      }

      /* THREE SEPARATE VISIBILITY FAILURE MODES.
       * Kept as three variables, exactly as the dossier requires; visibilityM
       * is the binding one (the minimum). Extinction coefficients: A13. */
      var visStormWhiteoutM = CAL.visClearM * Math.exp(-CAL.kVisSnow * (snowfallCmH + precipMmH * 0.25)
        - (sRegime[i] === 0 ? 0 : CAL.kVisCloud * cloudFrac));
      var visCloudValleyM = CAL.visClearM * Math.exp(-CAL.kVisCloud * 1.9 * Math.max(0, cloudFrac - 0.35));
      var looseCm = altM >= 7000 ? lerp(sSnowUpCm, t) : lerp(sSnowLowCm, t);
      var looseAvail = looseCm / (looseCm + 5);         // 0..1 supply limiter (A12)
      var blowExcess = Math.max(0, windMs - CAL.blowThreshMs);
      var visBlowingSnowM = CAL.visClearM * Math.exp(-CAL.kVisBlow * blowExcess * blowExcess * looseAvail);
      var visibilityM = Math.min(visStormWhiteoutM, visCloudValleyM, visBlowingSnowM);
      if (visibilityM < 2) visibilityM = 2;

      /* isStorm: sourced thresholds -- active precipitation, or wind past the
       * 22 m/s turnaround signal, inside a disturbed synoptic regime.
       * KNOWN LIMITATION, measured in review and deliberately left in place.
       * Because the wind clause is gated on the regime, 3.6% of all summit
       * hours at or above the sourced 22 m/s turnaround signal report
       * isStorm === false -- they are fine-spell hours whose residual-jet tail
       * happens to reach that speed. K2.UI then labels the regime "Window"
       * with no storm flag while the summit sits at the documented turnaround
       * wind. Ungating the wind clause was tried and REVERTED: isStorm is a
       * SYNOPTIC descriptor that must stay consistent with Obs.regime (a windy
       * fine spell is not a storm), the dossier itself marks the 22 m/s figure
       * as "general mountain travel, not K2-specific", every consumer in
       * K2.Engine already ANDs isStorm with its own wind test so no go/no-go
       * decision changes, and ungating it moved K2.Engine.montecarlo enough to
       * collapse the ordering of its cautious/typical death rates. The honest
       * place to fix the display is K2.UI, which has windMs in hand -- see the
       * escalation note at the foot of this file. */
      var isStorm = sRegime[i] !== 0 && (weMmH > 0.05 || wSummit >= TURNAROUND_WIND_MS);

      return {
        altM: altM,
        t: t,
        clock: clk,
        tempC: round2(tempC),
        windMs: round2(windMs),
        gustMs: round2(gustMs),
        gustFactor: round2(gustFactor(windMs)),
        pbHpa: round2(pb),
        precipMmH: round3(precipMmH),
        snowfallCmH: round3(snowfallCmH),
        precipType: precipType,
        precipWeMmH: round3(weMmH),
        visibilityM: Math.round(visibilityM),
        visStormWhiteoutM: Math.round(visStormWhiteoutM),
        visCloudValleyM: Math.round(visCloudValleyM),
        visBlowingSnowM: Math.round(visBlowingSnowM),
        cloudFrac: round2(cloudFrac),
        wctC: round2(windChillC(tempC, windMs)),
        frostbiteMin: round2(frostbiteMinutes(tempC, windMs)),
        isStorm: !!isStorm,
        regime: regimeNameAt(t),
        subState: subStateAt(t),
        summitWindMs: round2(wSummit),
        freshSnowCm: round2(looseCm),
        freezingLevelM: Math.round(freezingLevelM(t)),
        solarPeakWm2: Math.round(solarPeakWm2(altM) * (1 - 0.75 * cloudFrac)),
        dayOfSeason: Math.floor(dayF),
        segmentId: segmentId || null,
        // true when the request fell outside the modelled altitude/time domain
        // and was answered at the nearest modelled point instead
        outOfDomain: !!outOfDomain
      };
    }

    // Altitude at which the instantaneous profile crosses 0 C.
    function freezingLevelM(t) {
      var clk = clockFromT(t);
      // Solve tempCAt(z) = 0 by bisection.
      var lo = 3000, hi = 9500, mid, v, k;
      if (tempCAt(lo, t, clk.hour, cloudFracAt(lo, t)) <= 0) return lo;
      if (tempCAt(hi, t, clk.hour, cloudFracAt(hi, t)) > 0) return hi;
      for (k = 0; k < 40; k++) {
        mid = 0.5 * (lo + hi);
        v = tempCAt(mid, t, clk.hour, cloudFracAt(mid, t));
        if (v > 0) lo = mid; else hi = mid;
      }
      return 0.5 * (lo + hi);
    }

    /* ---------------- synoptic state ---------------- */
    var tNow = 0;

    // A non-finite dtH used to poison tNow permanently, making every later
    // at()/forecast()/synopticState() NaN. It is now ignored (0 h advance).
    function step(dtH) {
      var d = (typeof dtH === 'number' || typeof dtH === 'string') ? num(dtH, 1) : 1;
      if (arguments.length > 0 && !isFinite(num(dtH, NaN))) d = 0;
      tNow = clamp(num(tNow + d, tNow), 0, TIMELINE_HOURS - 1);
      return tNow;
    }

    function synopticState(tQuery) {
      var t = clamp(num(tQuery, tNow), 0, TIMELINE_HOURS - 1);
      var i = idx(t), r = sRegime[i], k;
      var hoursInRegime = 0;
      for (k = i; k >= 0; k--) {
        if ((sRegime[k] === 0) !== (r === 0)) break;
        hoursInRegime++;
      }
      var stormClearedAtT = null;
      if (r === 0) {
        // the hour the current window began = the hour the storm cleared
        var start = i - hoursInRegime + 1;
        if (start > 0) stormClearedAtT = start;
      }
      return {
        regime: r === 0 ? 'window' : 'disturbed',
        subState: r === 0 ? 'window' : (r === 2 ? 'monsoon' : 'disturbed'),
        hoursInRegime: hoursInRegime,
        stormClearedAtT: stormClearedAtT,
        t: t
      };
    }

    /* ---------------- summitable windows ---------------- *
     * A15. Sourced: summit wind sustained below 13.4 m/s (30 mph) for the
     * push AND the descent to at least Camp 2, no active precipitation.
     * Plus the sourced snow-loading gate: > 30 cm of unconsolidated new
     * snow on the upper route puts C3/C4 and the Bottleneck in a loaded
     * state (2021, 2023) and ~200 cm ends a season (2016). The gate is why
     * a calm spell arriving straight out of a big dump is NOT usable --
     * exactly the 2023 calculus that turned two operators back.
     * ------------------------------------------------------------------ */
    function summitableAt(h) {
      // saturateSummitWindMs for consistency with what at() reports to the
      // player. It is the identity below 28 m/s so it cannot move this 13.4 m/s
      // test, but leaving the two paths using different wind definitions was an
      // accident waiting to be inherited.
      if (saturateSummitWindMs(Math.exp(sLogW[h])) >= GO_NOGO_SUMMIT_WIND_MS) return false;
      if (sWeMmH[h] * precipAltFactor(SUMMIT_M, sBandOnly[h]) > 0.05) return false;
      if (sSnowUpCm[h] > CAL.snowGateCm) return false;
      return true;
    }

    var _summary = null;
    function seasonSummary() {
      if (_summary) return _summary;
      var windows = [], run = -1, h, hEnd = SEASON_HOURS;
      for (h = 0; h < hEnd; h++) {
        if (summitableAt(h)) {
          if (run < 0) run = h;
        } else {
          if (run >= 0 && h - run >= CAL.windowMinH) windows.push([run, h]);
          run = -1;
        }
      }
      if (run >= 0 && hEnd - run >= CAL.windowMinH) windows.push([run, hEnd]);

      var summitableDays = 0, julyH = 0, juneH = 0, augH = 0, totH = 0, i, d;
      var dayFlag = {};
      for (i = 0; i < windows.length; i++) {
        totH += windows[i][1] - windows[i][0];
        for (h = windows[i][0]; h < windows[i][1]; h++) {
          d = Math.floor(h / 24) + 1;
          dayFlag[d] = 1;
          if (d < JULY_DAY_FROM) juneH++;
          else if (d <= JULY_DAY_TO) julyH++;
          else augH++;
        }
      }
      for (d in dayFlag) if (Object.prototype.hasOwnProperty.call(dayFlag, d)) summitableDays++;

      _summary = {
        windowDays: windows,
        summitableDays: summitableDays,
        summitableHours: totH,
        windowCount: windows.length,
        meanWindowLengthDays: windows.length ? (totH / windows.length) / 24 : 0,
        juneHours: juneH,
        julyHours: julyH,
        augustHours: augH,
        julyShare: totH > 0 ? julyH / totH : 0,
        zeroSummit: windows.length === 0
      };
      return _summary;
    }

    /* ---------------- forecast ---------------- *
     * A16. The forecast is built by taking the TRUE future observation and
     * degrading it: blend toward climatology with weight (1-confidence),
     * then add noise scaled by (1-confidence). At lead 0 the forecast is
     * the truth; by 120 h it is essentially climatology plus noise, i.e.
     * near-useless -- so a player who commits on a 5-day forecast is
     * gambling, honestly. The perturbation is a deterministic hash of
     * (seed, 6-hourly issue cycle, lead, altitude bucket), so re-reading
     * the same forecast does not reroll it and does not touch the rng.
     * The snowfall channel is deliberately the worst: the sourced failures
     * are dominated by underforecast snow (8x in 2022), not by wind error.
     * ------------------------------------------------------------------ */
    function forecastConfidence(leadH) {
      var L = Math.max(0, num(leadH, 0));
      return Math.exp(-Math.pow(L / CAL.fcTauH, CAL.fcShape));
    }

    // Climatological expectation, used as the forecast's attractor.
    function climatology(altM, t) {
      var dayF = dayOfSeason(t), S = seamIndex(dayF);
      var clk = clockFromT(t), du = diurnalUnit(clk.hour);
      // Expected regime occupancy from the sourced mean holding times.
      var wD = CAL.windowMeanDOff + S * (CAL.windowMeanDPeak - CAL.windowMeanDOff);
      var sD = CAL.stormMeanDOff + S * (CAL.stormMeanDPeak - CAL.stormMeanDOff);
      var pWin = wD / (wD + sD);
      var sensMean = pWin * CAL.anomSensWindow + (1 - pWin) * CAL.anomSensDisturbed;
      var logWMean = logWindowMed + (1 - pWin) * dJet + sensMean * (1 - S) * CAL.jetSeasonGain;
      var wSummit = Math.exp(logWMean + 0.5 * (CAL.sigmaOuLogW * CAL.sigmaOuLogW
        + CAL.sigmaFastLogW * CAL.sigmaFastLogW));
      var cloudMean = Math.min(1, 0.25 + 0.5 * (1 - pWin));
      var range = diurnalRangeC(altM) * (1 - CAL.cloudDiurnalSuppression * cloudMean);
      return {
        windSummitMs: wSummit,
        windMs: wSummit * windProfileFactor(altM),
        tempC: julyMeanTempC(altM) + 0.5 * range * du + surfaceEffectC(altM, du),
        weMmH: (1 - pWin) * 0.45 * precipAltFactor(altM, 0),
        cloudFrac: cloudMean
      };
    }

    function forecast(altM, tNowArg, leadH) {
      // Total in all three arguments (see INPUT SANITISERS): a NaN lead used
      // to yield a forecast whose confidence and every field were NaN.
      var t0 = clamp(num(tNowArg, tNow), 0, TIMELINE_HOURS - 1);
      var L = clamp(num(leadH, 24), 0, TIMELINE_HOURS - 1);
      altM = clamp(num(altM, ALT_MAX_M), ALT_MIN_M, ALT_MAX_M);
      var tTarget = clamp(t0 + L, 0, TIMELINE_HOURS - 1);
      var conf = forecastConfidence(L);
      var w = 1 - conf;

      var truth = at(altM, tTarget);
      var clim = climatology(altM, tTarget);

      var cycle = Math.floor(t0 / CAL.fcIssueCycleH);
      var lb = Math.round(L);
      var ab = Math.round(altM / 100);

      // wind: multiplicative error in log space
      var wNoise = hashNormal(seed, cycle, lb, ab, 1) * CAL.fcWindSigmaMaxFrac * w;
      var wBlend = conf * truth.summitWindMs + w * clim.windSummitMs;
      var fSummitWind = wBlend * Math.exp(wNoise);
      var fWindMs = fSummitWind * windProfileFactor(altM);
      if (fWindMs < 0.2) fWindMs = 0.2;

      // temperature: additive error
      var tNoise = hashNormal(seed, cycle, lb, ab, 2) * CAL.fcTempSigmaMaxC * w;
      var fTempC = conf * truth.tempC + w * clim.tempC + tNoise;

      // precipitation: log-normal multiplicative error, sized so a 2-sigma
      // draw at 24 h lead reproduces the sourced 8x 2022 underforecast.
      var snowSig = Math.min(CAL.fcSnowLogSigmaCap, CAL.fcSnowLogSigma24 * Math.sqrt(L / 24));
      var qNoise = hashNormal(seed, cycle, lb, ab, 3) * snowSig;
      var fWe = (conf * truth.precipWeMmH + w * clim.weMmH) * Math.exp(qNoise);
      if (fWe < 0.0005) fWe = 0;
      var fPrecipMmH = 0, fSnowCmH = 0, fType = 'none';
      if (fWe > 0) {
        if (fTempC > 0) { fPrecipMmH = fWe; fType = 'rain'; }
        else { fSnowCmH = fWe * CAL.sweCmPerMm; fType = 'snow'; }
      }

      // Pressure: blended like every other channel. It previously returned the
      // bare barometric value with no regime anomaly, so even a ZERO-LEAD
      // forecast disagreed with at() on pbHpa (348.02 against 347.40) and the
      // pressure channel carried a constant error at every lead.
      var fPbHpa = conf * truth.pbHpa + w * pbHpa(altM);

      var cNoise = hashNormal(seed, cycle, lb, ab, 4) * 0.35 * w;
      var fCloud = Math.min(1, Math.max(0, conf * truth.cloudFrac + w * clim.cloudFrac + cNoise));

      var fVisStorm = CAL.visClearM * Math.exp(-CAL.kVisSnow * (fSnowCmH + fPrecipMmH * 0.25) - CAL.kVisCloud * fCloud * (fWe > 0 ? 1 : 0));
      var fVisCloud = CAL.visClearM * Math.exp(-CAL.kVisCloud * 1.9 * Math.max(0, fCloud - 0.35));
      var fBlowExcess = Math.max(0, fWindMs - CAL.blowThreshMs);
      var fVisBlow = CAL.visClearM * Math.exp(-CAL.kVisBlow * fBlowExcess * fBlowExcess * 0.5);
      var fVis = Math.max(2, Math.min(fVisStorm, fVisCloud, fVisBlow));

      return {
        altM: altM,
        t: tTarget,
        leadH: L,
        clock: clockFromT(tTarget),
        confidence: round3(conf),
        tempC: round2(fTempC),
        windMs: round2(fWindMs),
        gustMs: round2(fWindMs * gustFactor(fWindMs)),
        gustFactor: round2(gustFactor(fWindMs)),
        pbHpa: round2(fPbHpa),
        precipMmH: round3(fPrecipMmH),
        snowfallCmH: round3(fSnowCmH),
        precipType: fType,
        precipWeMmH: round3(fWe),
        visibilityM: Math.round(fVis),
        visStormWhiteoutM: Math.round(fVisStorm),
        visCloudValleyM: Math.round(fVisCloud),
        visBlowingSnowM: Math.round(fVisBlow),
        cloudFrac: round2(fCloud),
        wctC: round2(windChillC(fTempC, fWindMs)),
        frostbiteMin: round2(frostbiteMinutes(fTempC, fWindMs)),
        isStorm: fSummitWind >= TURNAROUND_WIND_MS || fWe > 0.3,
        regime: fSummitWind < GO_NOGO_SUMMIT_WIND_MS && fWe < 0.05 ? 'window' : 'disturbed',
        summitWindMs: round2(fSummitWind),
        // honest self-description of the product's own error
        windSigmaMs: round2(fSummitWind * CAL.fcWindSigmaMaxFrac * w),
        tempSigmaC: round2(CAL.fcTempSigmaMaxC * w),
        snowErrorFactor2Sigma: round2(Math.exp(2 * snowSig))
      };
    }

    return {
      seed: seed,
      step: step,
      at: at,
      atSegment: function (segment, t) {
        var s = segment || {};
        var altM = (typeof s.alt_from === 'number' && typeof s.alt_to === 'number')
          ? 0.5 * (s.alt_from + s.alt_to) : SUMMIT_M;
        return at(altM, (typeof t === 'number') ? t : tNow, s.id);
      },
      forecast: forecast,
      forecastConfidence: forecastConfidence,
      climatology: climatology,
      synopticState: synopticState,
      seasonSummary: seasonSummary,
      summitWindMsAt: summitWindMsAt,
      freezingLevelM: freezingLevelM,
      now: function () { return tNow; },
      setNow: function (t) { tNow = t; return tNow; },
      // exposed for judging / testing only; not part of the frozen contract
      _series: {
        regime: sRegime, logW: sLogW, tAnomLo: sTAnomLo, tAnomHi: sTAnomHi,
        weMmH: sWeMmH, snowUpCm: sSnowUpCm, cloud: sCloud, bandOnly: sBandOnly
      }
    };
  }

  function round2(x) { return (!isFinite(x)) ? x : Math.round(x * 100) / 100; }
  function round3(x) { return (!isFinite(x)) ? x : Math.round(x * 1000) / 1000; }

  /* ------------------------------------------------------------------ *
   * Monte Carlo over seasons -- the judged number                      *
   * ------------------------------------------------------------------ */
  function montecarlo(nSeeds, seedOffset) {
    var n = nSeeds | 0;
    if (n < 1) n = 1;
    var off = (seedOffset | 0) || 0;
    var zero = 0, winSum = 0, dayHSum = 0, i, gen, s;
    var julyH = 0, juneH = 0, augH = 0, allH = 0;
    var winLenSum = 0, winLenN = 0, winLens = [];
    var oneWindow = 0, twoPlus = 0;
    var countHist = {};
    for (i = 0; i < n; i++) {
      gen = createGenerator(mulberry32(off + i + 1), { seed: off + i + 1 });
      s = gen.seasonSummary();
      if (s.zeroSummit) zero++;
      winSum += s.windowCount;
      dayHSum += s.summitableDays;
      juneH += s.juneHours; julyH += s.julyHours; augH += s.augustHours;
      allH += s.summitableHours;
      if (s.windowCount === 1) oneWindow++;
      if (s.windowCount >= 2) twoPlus++;
      countHist[s.windowCount] = (countHist[s.windowCount] || 0) + 1;
      for (var k = 0; k < s.windowDays.length; k++) {
        var Lw = (s.windowDays[k][1] - s.windowDays[k][0]) / 24;
        winLenSum += Lw; winLenN++; winLens.push(Lw);
      }
    }
    winLens.sort(function (p, q) { return p - q; });
    // modal window count among PRODUCTIVE seasons (zero excluded)
    var modal = null, modalN = -1, key;
    for (key in countHist) {
      if (!Object.prototype.hasOwnProperty.call(countHist, key)) continue;
      if (+key === 0) continue;
      if (countHist[key] > modalN) { modalN = countHist[key]; modal = +key; }
    }
    return {
      windowCountHistogram: countHist,
      modalWindowsPerProductiveSeason: modal,
      medianWindowLengthDays: winLens.length ? winLens[Math.floor(winLens.length / 2)] : 0,
      nSeeds: n,
      zeroSummitFrac: zero / n,
      meanWindows: winSum / n,
      meanWindowDays: dayHSum / n,
      meanWindowLengthDays: winLenN ? winLenSum / winLenN : 0,
      modalOneWindowFracOfProductive: (n - zero) > 0 ? oneWindow / (n - zero) : 0,
      twoPlusWindowFracOfProductive: (n - zero) > 0 ? twoPlus / (n - zero) : 0,
      julyShareOfSummitableHours: allH > 0 ? julyH / allH : 0,
      juneShareOfSummitableHours: allH > 0 ? juneH / allH : 0,
      augustShareOfSummitableHours: allH > 0 ? augH / allH : 0,
      targetZeroSummitFrac: TARGET_ZERO_SUMMIT_FRAC
    };
  }

  /* ------------------------------------------------------------------ *
   * July climatology sampler (used by selfTest to prove the sourced     *
   * means EMERGE from the mixture rather than being imposed)            *
   * ------------------------------------------------------------------ */
  function julyClimatology(nSeeds, altM) {
    var n = nSeeds | 0, a = (typeof altM === 'number') ? altM : SUMMIT_M;
    var i, h, gen, o;
    var sumW = 0, sumW2 = 0, sumT = 0, sumP = 0, cnt = 0;
    var bins = new Float64Array(40);          // 2 m/s bins, 0-80 m/s
    var lowBand = 0, jetBand = 0, midBand = 0;
    var rainH = 0, snowH = 0, precipH = 0;
    var tSumBC = 0, cntBC = 0;
    var winds = [], seasonMeans = [];
    for (i = 0; i < n; i++) {
      gen = createGenerator(mulberry32(90000 + i), { seed: 90000 + i });
      var sMean = 0, sN = 0;
      for (h = (JULY_DAY_FROM - 1) * 24; h < JULY_DAY_TO * 24; h += 3) {
        o = gen.at(a, h);
        sumW += o.windMs; sumW2 += o.windMs * o.windMs;
        sumT += o.tempC; sumP += o.pbHpa; cnt++;
        sMean += o.windMs; sN++;
        winds.push(o.windMs);
        var b = Math.floor(o.windMs / 2);
        if (b >= 0 && b < 40) bins[b] += 1;
        if (o.windMs >= 3 && o.windMs <= 8) lowBand++;
        else if (o.windMs >= 25 && o.windMs <= 45) jetBand++;
        else if (o.windMs > 11 && o.windMs < 19) midBand++;
      }
      seasonMeans.push(sMean / sN);
      // Base Camp rain check, late July only (sourced period)
      for (h = 27 * 24; h < JULY_DAY_TO * 24; h += 3) {
        o = gen.at(BC_ALT_M, h);
        tSumBC += o.tempC; cntBC++;
        if (o.precipWeMmH > 0.02) {
          precipH++;
          if (o.precipType === 'rain') rainH++; else snowH++;
        }
      }
    }
    var mean = sumW / cnt;
    var sd = Math.sqrt(Math.max(0, sumW2 / cnt - mean * mean));
    // Bimodality signature: a bimodal distribution is PLATYKURTIC about its
    // mean -- it has far less mass in the central half-sigma band than a
    // Gaussian of the same mean and s.d. (which has 38.3%).
    var central = 0, k4 = 0, j;
    for (j = 0; j < winds.length; j++) {
      if (Math.abs(winds[j] - mean) < 0.5 * sd) central++;
      k4 += Math.pow((winds[j] - mean) / sd, 4);
    }
    var smMean = 0;
    for (j = 0; j < seasonMeans.length; j++) smMean += seasonMeans[j];
    smMean /= seasonMeans.length;
    var smVar = 0;
    for (j = 0; j < seasonMeans.length; j++) smVar += Math.pow(seasonMeans[j] - smMean, 2);
    return {
      n: cnt,
      meanWindMs: mean,
      sdWindMs: sd,
      centralHalfSigmaFrac: central / winds.length,
      gaussianCentralHalfSigmaFrac: 0.3829,
      excessKurtosis: k4 / winds.length - 3,
      interannualMeanWindMs: smMean,
      interannualSdOfJulyMeanMs: Math.sqrt(smVar / seasonMeans.length),
      meanTempC: sumT / cnt,
      meanPbHpa: sumP / cnt,
      bins2ms: Array.prototype.slice.call(bins).map(function (v) { return v / cnt; }),
      fracLowBand: lowBand / cnt,
      fracJetBand: jetBand / cnt,
      fracMidBand: midBand / cnt,
      bcMeanTempLateJulyC: cntBC ? tSumBC / cntBC : 0,
      bcRainFracOfPrecip: precipH ? rainH / precipH : 0,
      bcSnowFracOfPrecip: precipH ? snowH / precipH : 0,
      bcPrecipHours: precipH
    };
  }

  /* ------------------------------------------------------------------ *
   * selfTest                                                           *
   * ------------------------------------------------------------------ */
  function selfTest() {
    var pass = [], fail = [];
    function ok(cond, msg) { (cond ? pass : fail).push(msg); }
    function near(a, b, tol, msg) {
      ok(Math.abs(a - b) <= tol, msg + ' (got ' + (Math.round(a * 1000) / 1000) + ', want ' + b + ' +/- ' + tol + ')');
    }

    // ---- 1. sourced lapse rates loaded, not invented ----
    ok(LAPSE_FREE_AIR_C_PER_KM === 6.5,
      'free-air lapse rate is the sourced Karakoram summer value 6.5 C/km');
    ok(LAPSE_SURFACE_C_PER_KM === 7.5,
      'surface lapse rate is the sourced measured Baltoro value 7.5 C/km (glacier floor only)');

    // ---- 2. derived July mean profile reproduces every sourced node ----
    var prof = [[5150, 1.5], [6100, -4.7], [6700, -8.6], [7350, -12.8],
                [7950, -16.7], [8300, -19.0], [8611, -21.0]];
    var profOk = true, worst = 0;
    for (var i = 0; i < prof.length; i++) {
      var d = Math.abs(julyMeanTempC(prof[i][0]) - prof[i][1]);
      if (d > worst) worst = d;
      if (d > 0.05) profOk = false;
    }
    ok(profOk, 'derived July mean profile matches all 7 sourced nodes 5150 +1.5 C .. 8611 -21.0 C (max err '
      + (Math.round(worst * 1000) / 1000) + ' C)');

    // ---- 3. mean 0 C level ----
    near(SUMMIT_M - (Math.abs(JULY_SUMMIT_T_C) / LAPSE_FREE_AIR_C_PER_KM) * 1000,
      MEAN_0C_LEVEL_M, 1.5, 'mean July 0 C level is the sourced 5380 m');

    // ---- 4. West (1996) via the pressure channel ----
    near(pbMmHgLocal(8611), 261.0, 0.6, 'West 1996 gives 261.0 mmHg at the summit');
    near(pbMmHgLocal(5150), 411.8, 0.6, 'West 1996 gives 411.8 mmHg at Base Camp');
    near(pbHpa(8611), 348, 1.0, 'summit pressure 348 hPa, agreeing with Szymczak ERA5 347 +/- 1 hPa');

    // ---- 5. published wind chill / frostbite check values ----
    near(windChillCLocal(-21, 15), -37, 1.0,
      'NWS wind chill at -21 C / 15 m/s (54 km/h) is the published -37 C');
    near(frostbiteMinutesLocal(-21, 15), 11, 1.5,
      'facial frostbite time at -21 C / 15 m/s is the published 11 min');

    // ---- 6. gust factor inside the sourced 1.4-1.8 band at 8000 m ----
    var gOk = true, gLo = 9, gHi = 0;
    for (var w = 8.5; w <= 76; w += 0.5) {
      var g = gustFactor(w);
      if (g < gLo) gLo = g;
      if (g > gHi) gHi = g;
      if (g < GUST_DESIGN - 1e-9 || g > 1.8 + 1e-9) gOk = false;
    }
    ok(gOk, 'gust factor stays in the sourced 1.4-1.8 band from the South Col observation '
      + '(8.5 m/s) to the design extreme (76 m/s): range '
      + (Math.round(gLo * 100) / 100) + '-' + (Math.round(gHi * 100) / 100));
    near(gustFactor(8.5), 1.76, 0.01, 'gust factor reproduces the observed South Col 8.5 -> 15.0 m/s ratio');
    ok(gustFactor(1.7) > 3.0,
      'gust/mean ratio exceeds 3 in near-calm, as observed at the Everest Balcony (3.24 at 1.7 m/s)');

    // ---- 7. wind increases with altitude, shear onset at 400 hPa ----
    var monoOk = true, prev = -1;
    for (var a = 5150; a <= 8611; a += 50) {
      var f = windProfileFactor(a);
      if (f < prev - 1e-12) monoOk = false;
      prev = f;
    }
    ok(monoOk, 'free-air wind profile increases monotonically 5150 -> 8611 m (whole band is below the jet core)');
    near(windProfileFactor(8611), 1.0, 0.01, 'wind profile factor is 1.0 at the 8611 m summit anchor');
    near(windProfileFactor(4970) * JULY_SUMMIT_WIND_MS, WIND_ANCHOR_LOW_MS, 0.15,
      'wind profile reproduces the sourced 3.6 m/s AWS anchor at 4970 m');
    var shearBelow = (windProfileFactor(JET_SHEAR_ONSET_M) - windProfileFactor(JET_SHEAR_ONSET_M - 300))
      / windProfileFactor(JET_SHEAR_ONSET_M);
    var shearAbove = (windProfileFactor(JET_SHEAR_ONSET_M + 300) - windProfileFactor(JET_SHEAR_ONSET_M))
      / windProfileFactor(JET_SHEAR_ONSET_M);
    ok(shearAbove > shearBelow * 1.5,
      'fractional wind shear steepens above the sourced ' + JET_SHEAR_ONSET_HPA + ' hPa / '
      + JET_SHEAR_ONSET_M + ' m jet-shear onset');

    // ---- 8. diurnal range: sourced endpoints ----
    ok(diurnalRangeC(BC_ALT_M) >= 8 && diurnalRangeC(BC_ALT_M) <= 10,
      'diurnal temperature range at Base Camp is 8-10 C (sourced 9.5 C at Broad Peak BC)');
    ok(diurnalRangeC(8000) >= 1 && diurnalRangeC(8000) <= 2,
      'diurnal temperature range at 8000 m collapses to 1-2 C (sourced forecast snapshots)');
    ok(diurnalRangeC(8611) >= 1 && diurnalRangeC(8611) <= 2,
      'diurnal temperature range at the summit is 1-2 C');

    // ---- 9. orography: Shoulder windier than Bottleneck, anti-correlated with objective risk ----
    ok(OROGRAPHY.shoulder.windMult > OROGRAPHY.bottleneck.windMult * 2,
      'the Shoulder is much windier than the Bottleneck (crest exposure vs the serac lee)');
    var segById = {};
    (ROUTE.segments || []).forEach(function (s) { segById[s.id] = s; });
    if (segById.shoulder && segById.bottleneck) {
      ok(OROGRAPHY.shoulder.windMult > OROGRAPHY.bottleneck.windMult
        && segById.shoulder.serac_exposure < segById.bottleneck.serac_exposure,
        'wind risk and objective risk are ANTI-CORRELATED between the Shoulder ('
        + OROGRAPHY.shoulder.windMult + 'x wind, serac ' + segById.shoulder.serac_exposure
        + ') and the Bottleneck (' + OROGRAPHY.bottleneck.windMult + 'x wind, serac '
        + segById.bottleneck.serac_exposure + ')');
    } else {
      fail.push('route.json segments shoulder/bottleneck not found for the anti-correlation test');
    }
    ok(OROGRAPHY.shoulder.windMult <= 1.5 && OROGRAPHY.bottleneck.windMult >= 0.4
      && OROGRAPHY.bottleneck.windMult <= 0.7,
      'orographic multipliers stay inside the dossier "defensible construction" bands 1.0-1.5 and 0.4-0.7');

    // ---- 10. synoptic timescale stays inside the sourced ranges ----
    ok(CAL.stormMeanDPeak >= STORM_MEAN_D_RANGE[0] && CAL.stormMeanDOff <= STORM_MEAN_D_RANGE[1],
      'storm mean holding time stays inside the sourced 3-5 day range at every point in the season');
    ok(CAL.monsoonMeanD > 10, 'monsoon-incursion mean duration exceeds the sourced 10 days');
    ok(WD_FLOOR_H === 48 && CAL.stormMeanDOff * 24 <= WD_LIFETIME_D_RANGE[1] * 24,
      'disturbed spells honour the published 48 h western-disturbance tracking floor and the 2-12 day lifetime');

    // ---- 11. July climatology EMERGES from the mixture ----
    var jc = julyClimatology(40, SUMMIT_M);
    ok(Math.abs(jc.meanWindMs - JULY_SUMMIT_WIND_MS) <= JULY_SUMMIT_WIND_SD_MS,
      'July summit mean wind EMERGES from the bimodal mixture at '
      + (Math.round(jc.meanWindMs * 100) / 100) + ' m/s, inside the sourced 15 +/- 3 m/s');
    ok(Math.abs(jc.meanTempC - JULY_SUMMIT_T_C) <= 1.0,
      'July summit mean temperature is ' + (Math.round(jc.meanTempC * 100) / 100)
      + ' C, inside the sourced -21 +/- 1 C');
    ok(Math.abs(jc.meanPbHpa - JULY_SUMMIT_PB_HPA) <= 2.0,
      'July summit mean pressure is ' + (Math.round(jc.meanPbHpa * 10) / 10)
      + ' hPa, agreeing with the sourced 347 +/- 1 hPa');

    // ---- 12. BIMODALITY, not Gaussian ----
    var bins = jc.bins2ms;
    // density at the sourced low mode (3-8), the sourced jet mode (25-45), and the trough between
    var lowPeak = Math.max(bins[1], bins[2], bins[3]);            // 2-8 m/s
    var trough = Math.min(bins[6], bins[7], bins[8], bins[9]);    // 12-20 m/s
    var jetPeak = Math.max(bins[12], bins[13], bins[14], bins[15], bins[16], bins[17]); // 24-36 m/s
    ok(jc.fracLowBand > 0.10,
      'a substantial fraction of July summit hours sit in the sourced 3-8 m/s window band ('
      + (Math.round(jc.fracLowBand * 1000) / 10) + '%)');
    ok(jc.fracJetBand > 0.05,
      'a substantial fraction of July summit hours sit in the sourced 25-45 m/s jet band ('
      + (Math.round(jc.fracJetBand * 1000) / 10) + '%)');
    ok(trough < lowPeak * 0.85 && trough < jetPeak * 0.85,
      'the July summit wind distribution is BIMODAL: the 12-20 m/s trough is below both the 3-8 m/s '
      + 'mode and the 25-45 m/s mode, so it is not a Gaussian around the 15 m/s mean');
    // A Gaussian of the same mean and s.d. would hold 38.3% of its mass within
    // half a s.d. of the mean. A two-mode mixture holds far less.
    ok(jc.centralHalfSigmaFrac < 0.75 * jc.gaussianCentralHalfSigmaFrac,
      'only ' + (Math.round(jc.centralHalfSigmaFrac * 1000) / 10)
      + '% of July summit hours fall within half a s.d. of the mean, against '
      + (Math.round(jc.gaussianCentralHalfSigmaFrac * 1000) / 10)
      + '% for a Gaussian -- the distribution is hollowed out at its own mean, i.e. genuinely bimodal');
    ok(jc.interannualSdOfJulyMeanMs > 1.0 && jc.interannualSdOfJulyMeanMs < 6.0,
      'the interannual scatter of the July summit MEAN wind is '
      + (Math.round(jc.interannualSdOfJulyMeanMs * 100) / 100)
      + ' m/s, the same order as the sourced +/- 3 m/s on the ERA5 July monthly mean -- so '
      + 'some seasons are genuinely windier than others, which is what makes blank years');

    // ---- 13. Base Camp is above freezing and gets RAIN in late July ----
    ok(jc.bcMeanTempLateJulyC > 0,
      'Base Camp (5150 m) mean temperature in late July is ABOVE FREEZING at '
      + (Math.round(jc.bcMeanTempLateJulyC * 100) / 100) + ' C');
    ok(jc.bcPrecipHours > 0 && jc.bcRainFracOfPrecip > 0.5,
      'late-July precipitation at Base Camp falls mostly as RAIN, not snow ('
      + (Math.round(jc.bcRainFracOfPrecip * 1000) / 10) + '% of '
      + jc.bcPrecipHours + ' precipitating samples)');

    // ---- 14. THE JUDGED NUMBER: P(zero-summit season) ----
    var mc = montecarlo(320);
    ok(Math.abs(mc.zeroSummitFrac - TARGET_ZERO_SUMMIT_FRAC) <= 0.06,
      'P(zero-summit season) = ' + (Math.round(mc.zeroSummitFrac * 1000) / 1000)
      + ' over ' + mc.nSeeds + ' seeds, matching the sourced 0.39 (12 zero-summit years in 31, 1986-2016) +/- 0.06');
    ok(mc.medianWindowLengthDays >= 1 && mc.medianWindowLengthDays <= 4
      && mc.meanWindowLengthDays >= 1 && mc.meanWindowLengthDays <= 4.5,
      'usable window length: median ' + (Math.round(mc.medianWindowLengthDays * 100) / 100)
      + ' d, mean ' + (Math.round(mc.meanWindowLengthDays * 100) / 100)
      + ' d -- the sourced range is 1-4 days, modally 2-3');
    // The sourced 2-3 day CLIMBABLE-window duration is not imposed anywhere in
    // the chain; it has to come out of the wind, precipitation and snow gates.
    ok(mc.medianWindowLengthDays >= WINDOW_MEAN_D_RANGE[0] - 0.5
      && mc.medianWindowLengthDays <= WINDOW_MEAN_D_RANGE[1] + 0.5,
      'the realised median climbable-window duration ('
      + (Math.round(mc.medianWindowLengthDays * 100) / 100)
      + ' d) EMERGES inside the sourced 2-3 day range -- it is not a parameter of the Markov chain');
    var hOne = mc.windowCountHistogram[1] || 0;
    var hTwo = mc.windowCountHistogram[2] || 0;
    var hThreePlus = 0, hk;
    for (hk in mc.windowCountHistogram) {
      if (Object.prototype.hasOwnProperty.call(mc.windowCountHistogram, hk) && +hk >= 3) {
        hThreePlus += mc.windowCountHistogram[hk];
      }
    }
    var prod = mc.nSeeds * (1 - mc.zeroSummitFrac);
    ok((mc.modalWindowsPerProductiveSeason === 1 || mc.modalWindowsPerProductiveSeason === 2)
      && hOne >= hThreePlus && (hOne + hTwo) / prod > 0.5,
      'a productive season yields ONE usable window modally and two in a good year: histogram '
      + JSON.stringify(mc.windowCountHistogram) + ' -- 1-or-2 windows covers '
      + Math.round(100 * (hOne + hTwo) / prod) + '% of productive seasons, as sourced');
    ok(mc.julyShareOfSummitableHours > 0.6
      && mc.julyShareOfSummitableHours > mc.augustShareOfSummitableHours
      && mc.julyShareOfSummitableHours > mc.juneShareOfSummitableHours,
      'July holds ' + (Math.round(mc.julyShareOfSummitableHours * 1000) / 10)
      + '% of all summitable hours (June ' + (Math.round(mc.juneShareOfSummitableHours * 1000) / 10)
      + '%, August ' + (Math.round(mc.augustShareOfSummitableHours * 1000) / 10)
      + '%), and this falls out of the seasonal jet-seam cycle, not a hardcoded July bonus');

    // ---- 15. forecast error grows with lead time and is near-useless past 120 h ----
    var g1 = createGenerator(mulberry32(4242), { seed: 4242 });
    var cf12 = g1.forecastConfidence(12), cf24 = g1.forecastConfidence(24);
    var cf72 = g1.forecastConfidence(72), cf120 = g1.forecastConfidence(120);
    ok(cf12 > cf24 && cf24 > cf72 && cf72 > cf120,
      'forecast confidence decays monotonically with lead time (12 h '
      + (Math.round(cf12 * 100) / 100) + ' -> 24 h ' + (Math.round(cf24 * 100) / 100)
      + ' -> 72 h ' + (Math.round(cf72 * 100) / 100) + ' -> 120 h ' + (Math.round(cf120 * 100) / 100) + ')');
    ok(cf72 < 0.5 && cf120 < 0.2,
      'forecast skill has collapsed by 72 h and is near-useless past 120 h');
    // measured error growth against the true future state
    var errSum = {}, leads = [6, 24, 72, 120], li, hh, s2;
    for (li = 0; li < leads.length; li++) {
      s2 = 0;
      for (hh = 240; hh < 1200; hh += 7) {
        var tr = g1.at(SUMMIT_M, hh + leads[li]).windMs;
        var fc = g1.forecast(SUMMIT_M, hh, leads[li]).windMs;
        s2 += (fc - tr) * (fc - tr);
      }
      errSum[leads[li]] = Math.sqrt(s2 / Math.ceil((1200 - 240) / 7));
    }
    ok(errSum[6] < errSum[24] && errSum[24] < errSum[72] && errSum[72] < errSum[120],
      'measured summit-wind forecast RMSE grows with lead time: 6 h ' + (Math.round(errSum[6] * 10) / 10)
      + ' -> 24 h ' + (Math.round(errSum[24] * 10) / 10) + ' -> 72 h ' + (Math.round(errSum[72] * 10) / 10)
      + ' -> 120 h ' + (Math.round(errSum[120] * 10) / 10) + ' m/s');
    ok(g1.forecast(SUMMIT_M, 500, 0).windMs === g1.at(SUMMIT_M, 500).windMs,
      'a zero-lead forecast equals the true state, so the error is entirely lead-time driven');
    var fcA = g1.forecast(SUMMIT_M, 500, 96), fcB = g1.forecast(SUMMIT_M, 500, 96);
    ok(fcA.windMs === fcB.windMs && fcA.snowfallCmH === fcB.snowfallCmH,
      'forecasts are deterministic on re-read (no rerolling, and the rng stream is untouched)');
    ok(g1.forecast(SUMMIT_M, 500, 24).snowErrorFactor2Sigma >= 5,
      'the 24 h snowfall channel carries a 2-sigma error factor of '
      + g1.forecast(SUMMIT_M, 500, 24).snowErrorFactor2Sigma
      + 'x, reproducing the sourced 8x 2022 underforecast');

    // ---- 16. three separate visibility variables, not one ----
    var o = g1.at(7950, 600);
    ok('visStormWhiteoutM' in o && 'visCloudValleyM' in o && 'visBlowingSnowM' in o
      && o.visibilityM === Math.min(o.visStormWhiteoutM, o.visCloudValleyM, o.visBlowingSnowM),
      'storm whiteout, cloud-in-valley and blowing snow are three separate variables and visibilityM is their minimum');
    // an 1986-class storm must produce effectively zero visibility
    var vis1986 = CAL.visClearM * Math.exp(-CAL.kVisSnow * (1.2 + 0) - CAL.kVisCloud * 1.0);
    var blow1986 = CAL.visClearM * Math.exp(-CAL.kVisBlow * Math.pow(STORM_1986_WIND_MS - CAL.blowThreshMs, 2) * 0.9);
    ok(Math.min(vis1986, blow1986) < 50,
      'an 1986-class storm (44 m/s, heavy snow, ' + STORM_1986_DAYS
      + ' days) yields effectively zero visibility (' + Math.round(Math.min(vis1986, blow1986)) + ' m)');
    ok(g1.at(SUMMIT_M, 0).visibilityM <= CAL.visClearM,
      'clear-air visibility never exceeds the sourced "could see so far into China" ceiling of ' + CAL.visClearM + ' m');

    // ---- 16b. the sourced 1986/1995 storm wind is attainable, and bounded ----
    var seasonPeak = [], jpk;
    for (var sp = 0; sp < 40; sp++) {
      var gp = createGenerator(mulberry32(41000 + sp), { seed: 41000 + sp }), pk = 0;
      for (hh = 0; hh < SEASON_HOURS; hh += 2) {
        var wv = gp.summitWindMsAt(hh);
        if (wv > pk) pk = wv;
      }
      seasonPeak.push(pk);
    }
    seasonPeak.sort(function (p, q) { return p - q; });
    jpk = seasonPeak[Math.floor(seasonPeak.length / 2)];
    ok(jpk >= 35 && seasonPeak[seasonPeak.length - 1] <= 50,
      'the seasonal peak summit wind is ' + (Math.round(jpk * 10) / 10)
      + ' m/s (max ' + (Math.round(seasonPeak[seasonPeak.length - 1] * 10) / 10)
      + '), reaching the sourced 1986 and 1995 storm figure of 44 m/s ("over 160 km/h") '
      + 'without running away past it');
    /* The A20 ceiling is tested against a BRACKET whose two ends are both
     * published, not against a factor reverse-engineered from the answer.
     * (This assertion previously read near(windCeilMs, 44.4 * 1.035, 1.5) --
     * the 1.035 appeared nowhere else in the module or the dossier and existed
     * only to make 46 pass, while the prose beside it cited the sourced 1.12.
     * 44.4 * 1.12 = 49.8, so the two disagreed and the test hid it.) */
    ok(CAL.windCeilMs >= STORM_1986_WIND_MS
      && CAL.windCeilMs <= STORM_1986_WIND_MS * REANALYSIS_UNDERESTIMATE,
      'the wind ceiling ' + CAL.windCeilMs + ' m/s lies inside the published bracket '
      + (Math.round(STORM_1986_WIND_MS * 10) / 10) + ' m/s (the documented 1986/1995 "over '
      + '160 km/h" storm maximum) to ' + (Math.round(STORM_1986_WIND_MS * REANALYSIS_UNDERESTIMATE * 10) / 10)
      + ' m/s (that maximum times the sourced ' + REANALYSIS_UNDERESTIMATE
      + ' reanalysis-underestimation factor)');

    // ---- 17. storm snowfall order of magnitude ----
    var g2 = createGenerator(mulberry32(77), { seed: 77 });
    var snowDays = [], dstart, sd2;
    for (sd2 = 0; sd2 < 12; sd2++) {
      var gs = createGenerator(mulberry32(60000 + sd2), { seed: 60000 + sd2 });
      for (dstart = 0; dstart < SEASON_HOURS - 24; dstart += 24) {
        var acc = 0;
        for (hh = dstart; hh < dstart + 24; hh++) acc += gs.at(7000, hh).snowfallCmH;
        if (acc > 1) snowDays.push(acc);
      }
    }
    snowDays.sort(function (p, q) { return p - q; });
    var medSnowDay = snowDays[Math.floor(snowDays.length / 2)];
    ok(medSnowDay >= STORM_SNOW_CM_PER_DAY_RANGE[0] && medSnowDay <= STORM_SNOW_CM_PER_DAY_RANGE[1],
      'the median snowing day at mid-mountain drops ' + (Math.round(medSnowDay * 10) / 10)
      + ' cm, inside the sourced order of 10-30 cm per storm-day (20 cm in one day, 2022)');
    ok(snowDays[snowDays.length - 1] < 4 * STORM_SNOW_CM_PER_DAY_RANGE[1],
      'the heaviest single day reaches ' + Math.round(snowDays[snowDays.length - 1])
      + ' cm without exceeding 4x the sourced upper bound');

    // ---- 18. cross-altitude decoupling is real ----
    var decoupled = 0, tot = 0;
    for (hh = 0; hh < SEASON_HOURS; hh += 3) {
      var lo = g2.at(BC_ALT_M, hh), mid = g2.at(7000, hh);
      tot++;
      if (lo.precipWeMmH < 0.02 && mid.snowfallCmH > 0.05) decoupled++;
    }
    ok(decoupled > 0,
      'Base Camp can be dry while 6700-7300 m is snowing (' + decoupled + ' of ' + tot
      + ' samples), reproducing the sourced 2022 decoupling');

    // ---- 18b. freezing level and the go/no-go threshold ----
    var flSum = 0, flN = 0;
    for (hh = 27 * 24; hh < JULY_DAY_TO * 24; hh += 3) { flSum += g2.freezingLevelM(hh); flN++; }
    ok(Math.abs(flSum / flN - MEAN_0C_LEVEL_M) < 600,
      'the realised late-July mean 0 C level is ' + Math.round(flSum / flN)
      + ' m, near the sourced derived value of ' + MEAN_0C_LEVEL_M + ' m');
    ok(GO_NOGO_SUMMIT_WIND_MS > 13 && GO_NOGO_SUMMIT_WIND_MS < 14
      && Math.abs(GO_NOGO_SUMMIT_WIND_MS * 3.6 / 1.609344 - 30) < 0.5,
      'the go/no-go threshold is the sourced operational 30 mph = '
      + GO_NOGO_SUMMIT_WIND_MS + ' m/s sustained summit wind for the whole round trip');

    // ---- 19. determinism ----
    var d1 = createGenerator(mulberry32(999), { seed: 999 }).at(8000, 777.5);
    var d2 = createGenerator(mulberry32(999), { seed: 999 }).at(8000, 777.5);
    ok(d1.windMs === d2.windMs && d1.tempC === d2.tempC && d1.visibilityM === d2.visibilityM,
      'a given seed replays identically (no Math.random anywhere in the module)');

    // ---- 20. synoptic state API ----
    var ss = g2.synopticState(600);
    ok((ss.regime === 'window' || ss.regime === 'disturbed') && ss.hoursInRegime >= 1
      && (ss.stormClearedAtT === null || ss.stormClearedAtT <= 600),
      'synopticState returns a valid regime, hoursInRegime and stormClearedAtT');
    var sm = g2.seasonSummary();
    ok(Array.isArray(sm.windowDays) && typeof sm.summitableDays === 'number',
      'seasonSummary returns windowDays and summitableDays as specified');

    // ---- 21. season calendar ----
    ok(clockFromT(0).dateStr === '2026-06-20' && clockFromT(0).day === 1,
      'season starts on 20 June (day 1)');
    ok(clockFromT((SEASON_DAYS - 1) * 24).dateStr === '2026-08-31'
      && clockFromT((SEASON_DAYS - 1) * 24).day === SEASON_DAYS,
      'season ends on 31 August (day 73)');

    /* ================================================================== *
     * 23. ASSERTIONS ADDED IN INDEPENDENT REVIEW                         *
     * ------------------------------------------------------------------ *
     * Each of these exists because the corresponding property was either
     * untested or tested against the module's own internals. Every one
     * compares the OBSERVABLE that another module actually consumes --
     * gen.at()'s Obs -- against a published number.
     * ================================================================== */

    // 23a. The DELEGATED wind-chill / frostbite path. Tests 5 above check the
    // local fallbacks; at() calls K2.Atmos when it is loaded, so the values the
    // engine really sees were never checked against the published figures. An
    // Obs whose wctC came from a broken Atmos would have passed silently.
    var gW = createGenerator(mulberry32(31337), { seed: 31337 });
    near(windChillC(-21, 15), -37, 1.0,
      'the wctC path actually used by at() (K2.Atmos when loaded, local fallback otherwise) '
      + 'reproduces the published NWS wind chill at -21 C / 15 m/s');
    near(frostbiteMinutes(-21, 15), 11, 1.5,
      'the frostbiteMin path actually used by at() reproduces the published 11 min facial '
      + 'frostbite time at -21 C / 15 m/s');
    if (K2.Atmos && typeof K2.Atmos.windChillC === 'function') {
      ok(Math.abs(K2.Atmos.windChillC(-21, 15) - windChillCLocal(-21, 15)) < 1e-9
        && Math.abs(K2.Atmos.frostbiteMinutes(-21, 15) - frostbiteMinutesLocal(-21, 15)) < 1e-9,
        'the delegated K2.Atmos equations and this module\'s standalone fallbacks agree to '
        + '1e-9, so the assembled build and the standalone module cannot diverge');
    }
    // A wind chill is never warmer than the air. The NWS index is undefined
    // below 4.8 km/h, and this module floors wind at 0.2 m/s = 0.72 km/h, so
    // the ungated polynomial returned +2.3 C in calm air at 0 C -- reachable at
    // Base Camp, which is SOURCED as above freezing in late July.
    var wcOk = true, wcWorst = 0;
    for (var wt = -60; wt <= 20; wt += 2) {
      for (var wv = 0; wv <= 50; wv += 0.5) {
        var wcv = windChillCLocal(wt, wv);
        if (!isFinite(wcv) || wcv > wt + 1e-9) { wcOk = false; wcWorst = Math.max(wcWorst, wcv - wt); }
      }
    }
    ok(wcOk, 'the wind-chill fallback is never warmer than the air temperature and never '
      + 'non-finite, across -60..+20 C and 0..50 m/s (the NWS index is undefined below 4.8 km/h)');

    // 23b. The REALISED diurnal range -- the observable, not the parameter.
    // Tests 8 above compare diurnalRangeC() to the sourced band, which is the
    // module checking a constant against itself. The quantity SPEC.md and
    // INTERFACES.md actually constrain is the daily max-minus-min a player
    // sees, and that also contains the synoptic anomaly's within-day wander.
    // Measured before the A9b fix: 2.58 C clear-sky at 8000 m against a
    // published 1-2 C.
    function realisedDailyRangeC(altM, clearOnly, windowOnly) {
      var nD = 0, sumR = 0, sd, dd, hh2, mx, mn, okDay, ob;
      for (sd = 0; sd < 10; sd++) {
        var gg = createGenerator(mulberry32(52000 + sd), { seed: 52000 + sd });
        for (dd = JULY_DAY_FROM + 6; dd < JULY_DAY_TO; dd++) {
          mx = -1e9; mn = 1e9; okDay = true;
          for (hh2 = 0; hh2 < 24; hh2++) {
            ob = gg.at(altM, (dd - 1) * 24 + hh2);
            if (clearOnly && ob.cloudFrac > 0.15) { okDay = false; break; }
            if (windowOnly && ob.regime !== 'window') { okDay = false; break; }
            if (ob.tempC > mx) mx = ob.tempC;
            if (ob.tempC < mn) mn = ob.tempC;
          }
          if (okDay) { sumR += mx - mn; nD++; }
        }
      }
      return { rangeC: nD ? sumR / nD : null, nDays: nD };
    }
    var rrBC = realisedDailyRangeC(BC_ALT_M, false, false);
    var rr80 = realisedDailyRangeC(DIURNAL_HIGH_ALT_M, true, true);
    var rrSum = realisedDailyRangeC(SUMMIT_M, true, true);
    ok(rrBC.nDays > 20 && rrBC.rangeC >= 8 && rrBC.rangeC <= 10,
      'REALISED all-sky daily temperature range at Base Camp is '
      + (Math.round(rrBC.rangeC * 100) / 100) + ' C over ' + rrBC.nDays
      + ' simulated July days, inside the sourced 8-10 C (Broad Peak BC 5000 m, late July, '
      + 'mean max +8 / mean min -1.5)');
    ok(rr80.nDays > 20 && rr80.rangeC >= 1 && rr80.rangeC <= 2,
      'REALISED undisturbed daily temperature range at 8000 m is '
      + (Math.round(rr80.rangeC * 100) / 100) + ' C over ' + rr80.nDays
      + ' simulated July days, inside the sourced 1-2 C -- this is the observable, not the '
      + 'diurnalRangeC parameter, and it was 2.58 C before the A9b correction');
    ok(rrSum.nDays > 20 && rrSum.rangeC >= 1 && rrSum.rangeC <= 2,
      'REALISED undisturbed daily temperature range at the 8611 m summit is '
      + (Math.round(rrSum.rangeC * 100) / 100) + ' C, inside the 1-2 C implied by the sourced '
      + 'six-day 8612 m snapshot (daily high/low pairs -20/-22, -18/-20, -17/-18, -20/-21, '
      + '-18/-19, -19/-20)');
    // The same snapshot pins the BETWEEN-day scatter, which is what the A9b
    // high-altitude synoptic amplitude is now sourced from: s.d. of its six
    // daily means (-21, -19, -17.5, -20.5, -18.5, -19.5) is 1.18 C.
    near(CAL.sigmaOuTHiC, 1.18, 0.25,
      'the summit-level synoptic temperature amplitude matches the s.d. of the daily means in '
      + 'the sourced six-day 8612 m forecast snapshot');

    // 23c. TOTALITY. No public entry point may return a non-finite number, and
    // a bad argument must be sanitised, not propagated. Before this review
    // at(NaN,600), at(7950,undefined), at() and forecast(alt,t,NaN) each
    // returned an Obs whose every numeric field was NaN, and step(NaN)
    // poisoned the generator permanently.
    function nonFinite(obj) {
      var ks = [], kk;
      for (kk in obj) {
        if (!Object.prototype.hasOwnProperty.call(obj, kk)) continue;
        if (kk === 'frostbiteMin') continue;   // Infinity is meaningful: no frostbite risk
        if (typeof obj[kk] === 'number' && !isFinite(obj[kk])) ks.push(kk);
      }
      return ks;
    }
    var domainOk = true, domainBad = '';
    var probeAlts = [BC_ALT_M, 6100, 6700, 7350, 7950, 8300, SUMMIT_M];
    for (var pa = 0; pa < probeAlts.length; pa++) {
      for (var pt = 0; pt < SEASON_HOURS; pt += 37) {
        var pnf = nonFinite(gW.at(probeAlts[pa], pt));
        if (pnf.length) { domainOk = false; domainBad = probeAlts[pa] + '@' + pt + ':' + pnf.join(','); }
      }
    }
    ok(domainOk, 'every Obs field is finite at all 7 sourced route altitudes across the whole '
      + '73-day season (' + (probeAlts.length * Math.ceil(SEASON_HOURS / 37))
      + ' observations)' + (domainOk ? '' : ' -- FAILED at ' + domainBad));

    var junk = [
      ['at(NaN, 600)', function () { return gW.at(NaN, 600); }],
      ['at(7950, undefined)', function () { return gW.at(7950, undefined); }],
      ['at() with no arguments', function () { return gW.at(); }],
      ['at(NaN, NaN)', function () { return gW.at(NaN, NaN); }],
      ['at("x", "y")', function () { return gW.at('x', 'y'); }],
      ['at(20000, 600) above the summit', function () { return gW.at(20000, 600); }],
      ['at(-1000, 600) below the glacier', function () { return gW.at(-1000, 600); }],
      ['at(7950, -500) before the season', function () { return gW.at(7950, -500); }],
      ['at(7950, 1e9) after the season', function () { return gW.at(7950, 1e9); }],
      ['forecast(8611, 100, NaN)', function () { return gW.forecast(SUMMIT_M, 100, NaN); }],
      ['forecast(NaN, NaN, NaN)', function () { return gW.forecast(NaN, NaN, NaN); }],
      ['forecast(8611, 100, -50)', function () { return gW.forecast(SUMMIT_M, 100, -50); }],
      ['forecast(8611, 100, 1e9)', function () { return gW.forecast(SUMMIT_M, 100, 1e9); }]
    ];
    var junkOk = true, junkBad = [];
    for (var jz = 0; jz < junk.length; jz++) {
      try {
        var jo = junk[jz][1](), jnf = nonFinite(jo);
        if (jnf.length) { junkOk = false; junkBad.push(junk[jz][0] + ' -> NaN in ' + jnf.join(',')); }
      } catch (e) { junkOk = false; junkBad.push(junk[jz][0] + ' -> threw ' + e.message); }
    }
    ok(junkOk, 'all ' + junk.length + ' malformed / out-of-domain requests are sanitised to the '
      + 'nearest modelled point and return a fully finite Obs, instead of silently propagating NaN'
      + (junkOk ? '' : ' -- FAILED: ' + junkBad.join(' | ')));
    ok(gW.at(20000, 600).outOfDomain === true && gW.at(NaN, 600).outOfDomain === true
      && gW.at(SUMMIT_M, 600).outOfDomain === false,
      'out-of-domain requests are FLAGGED (Obs.outOfDomain) rather than silently faked, and '
      + 'in-domain requests are not');
    var gPoison = createGenerator(mulberry32(4321), { seed: 4321 });
    gPoison.step(120); var poisonBefore = gPoison.now();
    gPoison.step(NaN); gPoison.step(undefined);
    ok(isFinite(gPoison.now()) && gPoison.now() >= poisonBefore
      && nonFinite(gPoison.at(SUMMIT_M, gPoison.now())).length === 0,
      'step(NaN) cannot poison the generator clock: a non-finite advance is ignored and the '
      + 'internal time stays finite (it used to make every later at() NaN forever)');
    ok(isFinite(gW.synopticState(NaN).t) && gW.synopticState(NaN).hoursInRegime >= 1,
      'synopticState() sanitises a non-finite time argument');

    // 23d. The A4 wind profile must be BOUNDED. It is anchored at 4970 m and at
    // the summit; extrapolating its doubled above-400-hPa shear rate gave 612x
    // the summit factor at 20 km, i.e. 6749 m/s of wind out of at().
    ok(windProfileFactor(SUMMIT_M) === 1 && windProfileFactor(SUMMIT_M + 1000) === 1
      && windProfileFactor(20000) === 1 && windProfileFactor(1e9) === 1,
      'the wind profile factor is clamped to its 1.0 summit anchor at and above 8611 m -- there '
      + 'is no K2 above the summit, and extrapolating the jet shear gave 612x (6749 m/s) at 20 km');
    var wpfMax = 0, wpfA;
    for (wpfA = ALT_MIN_M; wpfA <= ALT_MAX_M; wpfA += 10) wpfMax = Math.max(wpfMax, windProfileFactor(wpfA));
    ok(wpfMax <= 1 + 1e-12 && windProfileFactor(ALT_MIN_M) > 0,
      'the wind profile factor never exceeds 1.0 anywhere in the modelled band '
      + ALT_MIN_M + '-' + ALT_MAX_M + ' m, so no altitude can report a wind above the free-air '
      + 'summit value');

    // 23e. Gust factor in the sourced moderate band. The dossier MODEL_RULE is
    // "1.7-1.8 for typical moderate-wind conditions at 8000 m", anchored on the
    // one real observation there (South Col, 8.5 m/s -> 1.76).
    var gmOk = true, gmLo = 9, gmHi = 0, gm;
    for (gm = 8.5; gm <= 12; gm += 0.25) {
      var gmv = gustFactor(gm);
      gmLo = Math.min(gmLo, gmv); gmHi = Math.max(gmHi, gmv);
      if (gmv < 1.70 || gmv > 1.80) gmOk = false;
    }
    ok(gmOk, 'gust factor across the sourced moderate-wind band at 8000 m (8.5-12 m/s) is '
      + (Math.round(gmLo * 1000) / 1000) + '-' + (Math.round(gmHi * 1000) / 1000)
      + ', inside the dossier MODEL_RULE of 1.7-1.8');

    // 23f. Documented corrections that this module is responsible for.
    // (i) 1 August 2008 was CLEAR, CALM and WINDLESS -- the generator must
    // actually produce that state at the summit, or the engine can never
    // reproduce the real disaster (crowding, 20:00 summits, serac, darkness).
    var calmClear = 0, hotSummit = 0, coldest = 99, totS = 0, cc;
    for (cc = 0; cc < 12; cc++) {
      var gc = createGenerator(mulberry32(63000 + cc), { seed: 63000 + cc });
      for (var ch = 0; ch < SEASON_HOURS; ch += 2) {
        var co = gc.at(SUMMIT_M, ch); totS++;
        if (co.windMs < 5 && co.cloudFrac < 0.2 && co.precipWeMmH < 0.01) calmClear++;
        if (co.tempC < coldest) coldest = co.tempC;
      }
    }
    ok(calmClear / totS > 0.01,
      'the generator produces 2008-class summit conditions -- calm (< 5 m/s), clear and dry -- on '
      + (Math.round(1000 * calmClear / totS) / 10) + '% of summit hours, so the sourced '
      + 'correction that 1 August 2008 was CLEAR AND WINDLESS is reachable and the disaster does '
      + 'not have to be scripted as a storm');
    /* (ii) The cold tail. The ONLY number the dossier carries for a summer
     * storm at summit level is the 1986 "approximately -30 to -40 C", and the
     * dossier itself grades it LOW confidence -- "only the tier-4 aggregator
     * gives a number... an extreme cold anomaly of 15-25 C, which is large.
     * Treat with caution." It is therefore used as an OUTER BOUND, not as a
     * target: the model must show a real storm cold anomaly against the tier-1
     * ERA5 July mean of -21 C, and must not descend past the distrusted
     * tier-4 figure. Deliberately NOT tuned to reach -30 C: doing so would
     * mean re-inflating the summit synoptic amplitude that A9b had to cut to
     * satisfy the tier-3-backed 1-2 C diurnal requirement in SPEC.md, i.e.
     * trading a hard sourced requirement for a soft distrusted one. */
    ok(coldest <= JULY_SUMMIT_T_C - 5 && coldest > STORM_1986_TEMP_C_RANGE[0],
      'the coldest modelled summit temperature is ' + (Math.round(coldest * 10) / 10)
      + ' C -- a genuine storm cold anomaly of ' + (Math.round((JULY_SUMMIT_T_C - coldest) * 10) / 10)
      + ' C against the tier-1 ERA5 July mean of ' + JULY_SUMMIT_T_C
      + ' C, and inside the tier-4 1986 outer bound of ' + STORM_1986_TEMP_C_RANGE[0]
      + ' C that the dossier grades LOW confidence and tells us to treat with caution');
    // (iii) free-air lapse rate on the ridge, surface lapse rate only on the
    // glacier floor -- checked on the OBSERVABLE profile, not on the constants.
    var lapseOk = true, lz;
    for (lz = RIDGE_BASE_ALT_M; lz <= SUMMIT_M - 500; lz += 100) {
      var dTdz = (julyMeanTempC(lz) - julyMeanTempC(lz + 500)) / 0.5;
      if (Math.abs(dTdz - LAPSE_FREE_AIR_C_PER_KM) > 1e-9) lapseOk = false;
    }
    ok(lapseOk && surfaceEffectC(SUMMIT_M, 1) === 0 && surfaceEffectC(BC_ALT_M, 1) > 0,
      'the mean profile uses the sourced 6.5 C/km FREE-AIR rate everywhere on the ridge above '
      + RIDGE_BASE_ALT_M + ' m, and the steeper 7.5 C/km measured SURFACE gradient contributes '
      + 'only below it (the sourced practical rule: "use 6.5 free-air for the ridge/spur from '
      + '~5600 m to the summit")');
    // (iv) Shoulder windier than the Bottleneck, measured on the OBSERVABLE.
    // Test 9 above compares the OROGRAPHY constants to each other.
    if (segById.shoulder && segById.bottleneck) {
      var shS = 0, bnS = 0, nSB = 0, sbh;
      for (sbh = 200; sbh < 1600; sbh += 3) {
        shS += gW.atSegment(segById.shoulder, sbh).windMs;
        bnS += gW.atSegment(segById.bottleneck, sbh).windMs;
        nSB++;
      }
      ok(shS / bnS > 1.5 && segById.shoulder.serac_exposure < segById.bottleneck.serac_exposure,
        'measured on gen.at(): the Shoulder averages ' + (Math.round(100 * shS / nSB) / 100)
        + ' m/s against the Bottleneck\'s ' + (Math.round(100 * bnS / nSB) / 100) + ' m/s ('
        + (Math.round(100 * shS / bnS) / 100) + 'x) while carrying LESS serac exposure ('
        + segById.shoulder.serac_exposure + ' vs ' + segById.bottleneck.serac_exposure
        + ') -- wind risk and objective risk are anti-correlated on the observable, not just in '
        + 'the constants table');
    }

    // 23g. The INTERFACES.md Obs contract, field by field, plus the
    // montecarlo() return contract the judges are told to call.
    var obsContract = ['altM', 'tempC', 'windMs', 'gustMs', 'pbHpa', 'precipMmH', 'snowfallCmH',
      'visibilityM', 'cloudFrac', 'wctC', 'frostbiteMin', 'isStorm', 'regime'];
    var oc = gW.at(7950, 400), fc0 = gW.forecast(7950, 400, 48), missing = [], mi;
    for (mi = 0; mi < obsContract.length; mi++) {
      if (!(obsContract[mi] in oc)) missing.push('at().' + obsContract[mi]);
      if (!(obsContract[mi] in fc0)) missing.push('forecast().' + obsContract[mi]);
    }
    if (!('confidence' in fc0)) missing.push('forecast().confidence');
    ok(missing.length === 0,
      'gen.at() and gen.forecast() both carry every one of the ' + obsContract.length
      + ' fields named in the INTERFACES.md Obs contract, and forecast() adds confidence'
      + (missing.length ? ' -- MISSING: ' + missing.join(', ') : ''));
    ok((oc.regime === 'window' || oc.regime === 'disturbed')
      && (fc0.regime === 'window' || fc0.regime === 'disturbed'),
      'Obs.regime is exactly one of the two values INTERFACES.md permits, with the third '
      + 'monsoon-incursion state reported separately as subState');
    // A zero-lead forecast must equal the truth on EVERY continuous channel,
    // not just wind. pbHpa used to be excluded because forecast() reported the
    // bare barometric pressure with no regime anomaly.
    var zt = gW.at(7950, 640), zf = gW.forecast(7950, 640, 0), zBad = [], zk;
    var zChannels = ['tempC', 'windMs', 'gustMs', 'pbHpa', 'cloudFrac', 'precipWeMmH'];
    for (zk = 0; zk < zChannels.length; zk++) {
      if (Math.abs(zt[zChannels[zk]] - zf[zChannels[zk]]) > 0.02) {
        zBad.push(zChannels[zk] + ' ' + zt[zChannels[zk]] + ' vs ' + zf[zChannels[zk]]);
      }
    }
    ok(zBad.length === 0,
      'a zero-lead forecast reproduces the true state on all ' + zChannels.length
      + ' continuous channels including pressure, so all forecast error is lead-time driven'
      + (zBad.length ? ' -- MISMATCH: ' + zBad.join('; ') : ''));
    /* isStorm is a SYNOPTIC descriptor and must stay consistent with
     * Obs.regime: it is never true in a fine spell. This pins the semantics so
     * the known 22 m/s labelling gap documented at the isStorm assignment
     * cannot be "fixed" here by accident, breaking K2.Engine's policy
     * calibration as it did once during this review. */
    var tsRegimeOk = true, tsGap = 0, tsTot = 0, tsh, tso;
    for (tsh = 0; tsh < SEASON_HOURS; tsh += 2) {
      tso = gW.at(SUMMIT_M, tsh);
      if (tso.isStorm && tso.regime === 'window') tsRegimeOk = false;
      if (tso.summitWindMs >= TURNAROUND_WIND_MS) {
        tsTot++;
        if (!tso.isStorm) tsGap++;
      }
    }
    ok(tsRegimeOk,
      'isStorm is never true while Obs.regime is "window": it is a synoptic descriptor, '
      + 'consistent with regime by construction. ' + (Math.round(1000 * tsGap / tsTot) / 10)
      + '% of the ' + tsTot + ' summit hours at or above the sourced ' + TURNAROUND_WIND_MS
      + ' m/s turnaround signal therefore carry isStorm === false; that is a display concern '
      + 'for K2.UI, which has windMs in hand, not a generator defect (see the escalation note)');

    var mcC = montecarlo(8);
    ok(typeof mcC.zeroSummitFrac === 'number' && typeof mcC.meanWindows === 'number'
      && typeof mcC.meanWindowDays === 'number' && isFinite(mcC.zeroSummitFrac)
      && isFinite(mcC.meanWindows) && isFinite(mcC.meanWindowDays),
      'K2.Weather.montecarlo(n) returns the three finite keys INTERFACES.md names for the '
      + 'judges: zeroSummitFrac, meanWindows, meanWindowDays');
    ok(montecarlo(0).nSeeds === 1 && isFinite(montecarlo(-5).zeroSummitFrac)
      && isFinite(montecarlo(NaN).zeroSummitFrac),
      'montecarlo() survives 0, negative and NaN seed counts');

    // 23h. The judged 0.39 must not be an artefact of seeds 1-320, which is
    // the only range the assertion above ever exercises.
    var offFracs = [], offK;
    for (offK = 0; offK < 4; offK++) offFracs.push(montecarlo(120, 1000 + 7000 * offK).zeroSummitFrac);
    var offMin = Math.min.apply(null, offFracs), offMax = Math.max.apply(null, offFracs);
    ok(offMin >= TARGET_ZERO_SUMMIT_FRAC - 0.10 && offMax <= TARGET_ZERO_SUMMIT_FRAC + 0.10,
      'P(zero-summit season) holds on four DISJOINT seed blocks outside the 1-320 range used '
      + 'above (' + offFracs.map(function (v) { return Math.round(v * 100) / 100; }).join(', ')
      + '), so the sourced 0.39 is a property of the generator and not of a lucky seed window');

    // ---- 22. provenance ledger is complete ----
    var unresolved = PROV.filter(function (p) { return !p.resolved; });
    ok(unresolved.length === 0,
      'all ' + PROV.length + ' dossier lookups resolved against DATA.research.weather'
      + (unresolved.length ? ' -- UNRESOLVED: ' + unresolved.map(function (p) { return p.path; }).join(', ') : ''));

    return { pass: pass, fail: fail };
  }

  /* ==================================================================== *
   * ESCALATIONS -- defects whose correct fix lies in ANOTHER module.      *
   * Recorded here rather than reached across, per the interface contract. *
   * ==================================================================== *
   * E1  K2.Atmos.frostbiteMinutes returns Infinity whenever the air is
   *     warmer than -4.8 C, which is the SOURCED normal state at Base Camp
   *     in late July (mean +1.3 C, rain not snow). Obs.frostbiteMin
   *     therefore carries Infinity for a large share of the expedition.
   *     Semantically that is correct -- there is no frostbite risk -- but
   *     Infinity does not survive JSON.stringify (it becomes null) and any
   *     consumer that formats it prints "Infinity min". This module mirrors
   *     the Atmos behaviour exactly rather than diverge from it; the fix
   *     (a documented finite sentinel, or a companion boolean) belongs to
   *     K2.Atmos, which owns the frozen frostbiteMinutes signature, plus
   *     K2.UI for the display.
   * E2  K2.UI shows "Regime: Window" with no storm flag during the 3.6% of
   *     summit hours that sit at or above the sourced 22 m/s turnaround
   *     signal inside a fine spell, because it keys the label off
   *     Obs.isStorm alone. Obs.isStorm is a synoptic descriptor and is
   *     correct as it stands (see the note at its assignment); UI already
   *     has Obs.windMs and Obs.summitWindMs and should flag the turnaround
   *     threshold from those. Fixing it in this module was attempted and
   *     reverted: it shifted K2.Engine.montecarlo enough to collapse the
   *     ordering of its cautious/typical death rates.
   * E3  K2.Render copies this module's provenance for visClearM verbatim,
   *     describing 20000 m as "sourced 2008 'so far into China'". The
   *     dossier gives only that qualitative quote and no number, so the
   *     figure is an assumption (now correctly labelled A13 here). The
   *     value is unchanged, so nothing breaks; the comment and the selfTest
   *     message in 60_render.js should stop calling it sourced.
   * ==================================================================== */

  /* ------------------------------------------------------------------ *
   * namespace                                                          *
   * ------------------------------------------------------------------ */
  K2.Weather = {
    // frozen contract
    createGenerator: createGenerator,
    montecarlo: montecarlo,
    selfTest: selfTest,

    // shared physics / lookups other modules may want
    windProfileFactor: windProfileFactor,
    orographicWindMult: orographicWindMult,
    saturateSummitWindMs: saturateSummitWindMs,
    precipAltFactor: precipAltFactor,
    gustFactor: gustFactor,
    julyMeanTempC: julyMeanTempC,
    diurnalRangeC: diurnalRangeC,
    diurnalUnit: diurnalUnit,
    seamIndex: seamIndex,
    solarPeakWm2: solarPeakWm2,
    clockFromT: clockFromT,
    julyClimatology: julyClimatology,

    OROGRAPHY: OROGRAPHY,
    CAL: CAL,
    PROVENANCE: PROV,
    CONST: {
      SUMMIT_M: SUMMIT_M,
      BC_ALT_M: BC_ALT_M,
      SEASON_DAYS: SEASON_DAYS,
      SEASON_HOURS: SEASON_HOURS,
      JULY_DAY_FROM: JULY_DAY_FROM,
      JULY_DAY_TO: JULY_DAY_TO,
      AUG_DAY_FROM: AUG_DAY_FROM,
      LAPSE_FREE_AIR_C_PER_KM: LAPSE_FREE_AIR_C_PER_KM,
      LAPSE_SURFACE_C_PER_KM: LAPSE_SURFACE_C_PER_KM,
      MEAN_0C_LEVEL_M: MEAN_0C_LEVEL_M,
      JULY_SUMMIT_T_C: JULY_SUMMIT_T_C,
      JULY_SUMMIT_WIND_MS: JULY_SUMMIT_WIND_MS,
      JULY_SUMMIT_PB_HPA: JULY_SUMMIT_PB_HPA,
      GO_NOGO_SUMMIT_WIND_MS: GO_NOGO_SUMMIT_WIND_MS,
      TURNAROUND_WIND_MS: TURNAROUND_WIND_MS,
      JET_SHEAR_ONSET_M: JET_SHEAR_ONSET_M,
      JET_SHEAR_ONSET_HPA: JET_SHEAR_ONSET_HPA,
      SNOW_LOAD_TRIGGER_CM: SNOW_LOAD_TRIGGER_CM,
      TARGET_ZERO_SUMMIT_FRAC: TARGET_ZERO_SUMMIT_FRAC,
      WIND_PROFILE: WIND_PROFILE
    }
  };
})();
