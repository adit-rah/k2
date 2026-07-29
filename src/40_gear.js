/* ============================================================================
 * K2.Gear - equipment, load carriage, fuel, oxygen and shelter
 * src/40_gear.js   (plain ES2017 script, no modules, no imports)
 * ----------------------------------------------------------------------------
 * PROVENANCE
 * ----------------------------------------------------------------------------
 * Every number below is either (a) read at runtime from
 * window.K2.DATA.research.gear (or .physiology), which carries its own source
 * URL, with an identical annotated literal as fallback if the blob is absent,
 * or (b) labelled  // ASSUMPTION: <what> - <why> - not sourced.
 *
 * SOURCED - masses and specifications (every CATALOG item carries source:'<url>')
 *   - Tents: TNF VE 25 4.68 kg, TNF 2-Meter Dome 22.61 kg, MHW Trango 2
 *     4.28 kg packed, MHW EV 2 2.21 kg measured, Hilleberg Nammatj 2 3.0 kg /
 *     Nammatj 3 3.3 kg packed, BD Eldorado 2.3 kg, BD Firstlight 2P 1.16 kg,
 *     NEMO Chogori 2P 3.49 kg packed, Samaya 2.0 1.64 kg measured,
 *     Rab Storm Bivi 547 g.  gear_research.shelter.*
 *   - NO manufacturer publishes a numeric wind rating for any of them
 *     (wind_rating_published: null, all ten). Tent survival is K2.Hazard's
 *     job; this module only hands it the SOURCED Hilleberg label / Kerlon tear
 *     strength (1800 = 18 kg, 1200 = 12 kg, 1000 = 8 kg) and the sourced
 *     wall construction string, so Hazard's assumption stays visible there.
 *   - Sleeping: Western Mountaineering Bison StormShield -40 total 1.956 kg
 *     (6 ft), 1.191 kg of 850+ fill, 10 in loft. Therm-a-Rest NeoAir XTherm
 *     NXT R 7.3, 440 g regular. R-values additive (ASTM F3340); snow baseline
 *     R >= 4.8; foam R 2 + air R 4 ~ R 6 is the sourced two-pad practice.
 *   - Clothing: MHW Absolute Zero suit 1963 g total / 506.7 g of 800-fill down;
 *     Millet Everest Summit GTX 1330 g half-pair, 2660 g pair, rated -60 C;
 *     La Sportiva Olympus Mons Cube 1050 g (CONFLICTED, see CONFLICTS);
 *     Scarpa Phantom 8000 Thermic HD 1450 g at size 42 (CONFLICTED).
 *   - Hardware: Petzl Ascension 165 g, Reverso 57 g, Altitude harness
 *     150/160/170 g by size, Sarken 875 g/pair with FIL, Summit axe
 *     360/380/400 g by length, Sirocco helmet 160/170 g, Sterling 9 mm HTP
 *     static 64 g/m (200 m reel ~12.8 kg), BD Ultralight ice screws
 *     74/81/89/96 g at 13/16/19/22 cm, BD Express 121-175 g.
 *   - Snow protection strengths: top-clipped vertical picket in soft snow
 *     2.0 kN vs mid-clipped 6.7 kN vs 60 cm T-slot 6.7 kN (Bogie & Fortini,
 *     ISSW 2010, via AlpineSavvy). The biggest single safety delta in the
 *     dossier, and it is a technique choice, not a gear choice.
 *   - Stove: MSR Reactor system 428 g, 0.5 L boil in 119 s using 7.1 g of gas.
 *   - Fuel chemistry: propane boils at -42 C, isobutane at -12 C, n-butane at
 *     -1 C. MSR IsoPro is 20 % propane / 80 % isobutane.
 *   - Snow melt: latent heat of fusion 334 kJ/kg, specific heat of ice
 *     2.1 kJ/kg/K, of water 4.186 kJ/kg/K; altitude-depressed boiling points
 *     from engineeringtoolbox (78.1 C at 6706 m, 75.2 C at 7712 m, 72.6 C at
 *     8611 m). Derived from first principles here and checked against the
 *     dossier's own worked totals: 702.9 / 696.2 / 690.8 kJ/L at C2 / C3 / C4
 *     from -20 C snow, of which 334 kJ (48 %) is the phase change alone.
 *   - Oxygen: Poisk 3 L, 720 L usable, 2.6 kg full of which ~1060 g is gas,
 *     1.54 kg empty (dossier's own subtraction); 12 / 6 / 4 / 3 h at
 *     1 / 2 / 3 / 4 L/min; 4 L/min toxicity ceiling; complete system
 *     (bottle + regulator + mask) 3.5 kg; regulator increment 0.25 L/min;
 *     masks ice up and must be cleared about every 30 min; SST allocation
 *     5 x 4 L bottles per member.
 *   - Snow cave: 0 C inside at -40 C outside (40 K delta), 3-4 h to dig for
 *     2-3 people, 1.2-1.5 m snow depth needed, 0.30 m minimum wall/roof,
 *     diggers rotate every ~5 min, ceiling must be scraped each night or
 *     exhaled moisture glazes it and closes the ventilation.
 *   - Pandolf: M = 1.5*W + 2.0*(W+L)*(L/W)^2 + eta*(W+L)*(1.5*V^2 + 0.35*V*G)
 *     with the sourced terrain factors (blacktop 1.0, dirt road 1.1, soft snow
 *     15/25/35 cm = 2.5/3.3/4.1) and the sourced worked example
 *     (82 kg, 14 kg, 1.56 m/s, 0 %, eta 1.0 -> 123 + 5.6 + 350 = 478 W).
 *   - Clo: 1 clo = 0.155 m2K/W; down insulation 1.68 clo dry and "near zero"
 *     wet; PrimaLoft Gold retains 97-98 % when wet; highly insulating
 *     coveralls 1.03-1.13 clo; parka 0.7 clo; ensemble clo is additive; the
 *     simplified required-insulation equation Iclo = 0.148*(33 - Ta)/M[met].
 *   - Medical: WMS drug doses; Gamow bag 14.0-29.3 kPa giving a 1000-3000 m
 *     effective descent, treated in 1 h increments. Rescue ceiling 6300 m
 *     (5000 m winch-equipped) is recorded here too but enforced by K2.Hazard.
 *   - Food: freeze-dried portions 800-1000 kcal; macadamia 700 kcal/100 g;
 *     brazil nuts 680 kcal/100 g; expedition porridge 650 kcal/serving;
 *     near-universal hypoxic anorexia above 5000 m; daily need = BMR x 2.2-2.3.
 *   - Comms: Garmin inReach Mini 2, 1250 mAh, operating -20..60 C, charging
 *     only 0..45 C; Li-ion at about 50 % capacity at -20 C.
 *
 * ASSUMPTIONS (all also flagged inline as "// ASSUMPTION:")
 *   G1  Fuel canister nominal net-gas sizes (110 / 227 / 450 g) and canister
 *       tare masses. MSR publishes neither in the dossier.
 *   G2  White-gas density 0.75 kg/L and MSR fuel-bottle tare masses; only the
 *       11 oz / 20 oz bottle *durations* (9-10 and 18-20 days) are sourced.
 *   G3  Fuel lower heating value 46 MJ/kg, used for both the canister blend
 *       and white gas. Not in the dossier.
 *   G4  Stove thermal efficiency is BACK-DERIVED from the one sourced Reactor
 *       measurement (7.1 g of gas per 0.5 L boil) assuming a 10 C start
 *       temperature and a 100 C sea-level boiling point, giving eta 0.577.
 *       The dossier states plainly that no field efficiency at altitude is
 *       published. Wind and pot-lid effects are not modelled at all.
 *   G5  Poisk 4 L capacity, gas mass and empty mass, scaled 4/3 from the
 *       sourced 3 L figures. Only the 3 L bottle's numbers are published.
 *   G6  Snow-picket mass 0.32 kg. Sourced as a gap ("picket_weights_g": null);
 *       the strengths that actually drive the decision ARE sourced.
 *   G7  Freeze-dried pouch mass 0.18 kg for a 900 kcal portion (5.0 kcal/g dry)
 *       and porridge 0.13 kg. Pouch weights are recorded as not published.
 *   G8  Medication and small-item masses (drug strips, mask spares, etc.).
 *   G9  An 8000 m down suit is modelled as 1.68 clo of down plus 1.13 clo of
 *       highly insulating coverall = 2.81 clo, because the dossier records
 *       "8000m_suit_clo": null and says to derive rather than assume. Base +
 *       mid layering is taken as 1.0 clo (per-garment weights and clo are
 *       explicitly not published anywhere located).
 *   G10 Tent inside-air temperature rise over ambient: 8 K double-wall,
 *       5 K single-wall at two occupants, scaled linearly with occupancy and
 *       capped at 12 K; wind protection 0.90 / 0.80 pitched, halved when
 *       damaged. Nothing numeric is published for any of this. The snow cave's
 *       40 K IS sourced, which is the point of the mechanic.
 *   G11 Snow-cave wind protection 1.00, and digging effort outside the sourced
 *       2-3 digger band scaled by person-hours from the 2-digger point.
 *   G12 Down loft degradation rate: 30 g of moisture into the bag per night
 *       and a loft loss of 0.5 x (moisture mass / down fill mass). The one
 *       on-point study (PubMed 15513717) was unreachable behind reCAPTCHA, so
 *       BOTH numbers are invented. Only the direction is sourced.
 *   G13 Pandolf terrain factor for rock, mixed and hard-ice route terrain.
 *       Only the three soft-snow depths and blacktop/dirt are sourced.
 *   G14 speedPenaltyFromLoad holds metabolic rate constant at the 478 W of
 *       Pandolf's own sourced worked example and inverts Pandolf for velocity
 *       on route-mean grade in 15 cm soft snow. The dossier says explicitly
 *       that Pandolf "can be algebraically inverted to solve for V ... but no
 *       source located does this or validates it above 5000 m. Any such
 *       relationship in the simulation must be labelled as a model." This is
 *       that label.
 *   G15 Descent is modelled at G = 0 (no downhill credit, no eccentric
 *       penalty) because Santee's 2001 negative-grade correction could not be
 *       obtained from either located source.
 *   G16 Boiling is treated as no longer a sterilisation guarantee whenever the
 *       boiling point is below 100 C. The *consequence* is sourced verbatim;
 *       no time-temperature pasteurisation threshold is in the dossier, so the
 *       flag is qualitative and is surfaced to the player as such.
 *
 * DELIBERATELY NOT MODELLED, and why
 *   - Tent wind ratings and tent destruction. No manufacturer publishes a
 *     number; K2.Hazard.tentSurvival owns that assumption and labels it. This
 *     module hands over only sourced fabric/label data.
 *   - Per-camp sleeping-bag ratings, per-camp food rations in grams, pack
 *     weights carried between named camps on K2, gas per person per day at
 *     C2-C4, mitt models, goggles, a rock rack for the Black Pyramid, radio
 *     models, Gamow bag mass, mask/regulator mass, picket masses. Every one of
 *     these is recorded in the dossier as an explicit gap. Items that exist
 *     but have no published mass are carried with massKg: null and
 *     massUnknown: true rather than being given an invented weight, and
 *     loadoutDetail() reports them.
 *   - Any altitude term inside Pandolf. There is none, by construction: the
 *     equation was derived on treadmills near sea level. Pandolf gives the
 *     metabolic COST of moving a load; K2.Atmos.maxAscentRateMh gives the
 *     achievable SPEED from the hypoxic VO2max ceiling. The two must be
 *     combined by the Engine and must never be conflated. selfTest asserts
 *     that pandolfWatts returns bit-identical values at 5150 m and 8611 m.
 *   - Randomness of any kind. Every function here is pure and deterministic;
 *     K2.rng is never touched and Math.random() is never called.
 * ==========================================================================*/

(function (root) {
  'use strict';

  var K2 = root.K2 = root.K2 || {};

  /* ------------------------------------------------------------------ *
   * Runtime provenance access                                          *
   * ------------------------------------------------------------------ */

  var MISSING = [];

  function resGear() {
    return (K2.DATA && K2.DATA.research && K2.DATA.research.gear) || null;
  }
  function resPhys() {
    return (K2.DATA && K2.DATA.research && K2.DATA.research.physiology) || null;
  }

  function walk(node, path) {
    if (!node) return undefined;
    var parts = path.split('.');
    for (var i = 0; i < parts.length; i++) {
      if (node === null || typeof node !== 'object' || !(parts[i] in node)) return undefined;
      node = node[parts[i]];
    }
    return node;
  }

  /* Read a value out of the gear dossier at runtime so the provenance stays
   * attached to the number. `fallback` is the identical literal, annotated at
   * its call site with the same source, used only if the blob is absent. */
  function dv(path, fallback) {
    var v = walk(resGear(), path);
    if (v !== undefined && v !== null) return v;
    if (MISSING.indexOf('gear.' + path) < 0) MISSING.push('gear.' + path);
    return fallback;
  }
  function dp(path, fallback) {
    var v = walk(resPhys(), path);
    if (v !== undefined && v !== null) return v;
    if (MISSING.indexOf('physiology.' + path) < 0) MISSING.push('physiology.' + path);
    return fallback;
  }

  /* Find one entry of a dossier array by its `model` (or `family`) field, so
   * that reordering the dossier cannot silently repoint a mass. */
  function dItem(path, model) {
    var arr = walk(resGear(), path);
    if (!arr || typeof arr.length !== 'number') return null;
    for (var i = 0; i < arr.length; i++) {
      var e = arr[i];
      if (!e) continue;
      if (e.model === model || e.family === model) return e;
    }
    return null;
  }

  /* First non-null of a list of keys on a dossier entry. */
  function pick(entry, keys, fallback) {
    if (entry) {
      for (var i = 0; i < keys.length; i++) {
        var v = walk(entry, keys[i]);
        if (v !== undefined && v !== null) return v;
      }
    }
    return fallback;
  }

  /* ------------------------------------------------------------------ *
   * Small numeric helpers                                              *
   * ------------------------------------------------------------------ */

  function clamp(x, lo, hi) { return x < lo ? lo : (x > hi ? hi : x); }
  function clamp01(x) { return clamp(x, 0, 1); }
  function num(x, d) { return (typeof x === 'number' && isFinite(x)) ? x : d; }
  function g2kg(grams) { return num(grams, 0) / 1000; }

  /* Piecewise-linear interpolation on an increasing x table [[x,y],...],
   * clamped at both ends. */
  function interp(table, x) {
    var n = table.length;
    if (n === 0) return 0;
    if (x <= table[0][0]) return table[0][1];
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

  /* ------------------------------------------------------------------ *
   * Recorded data conflicts. Where the dossier flags a conflict, BOTH   *
   * values are carried here together with which one this module uses    *
   * and why. The dossier's own conflict register is read at runtime and *
   * merged in, so the list cannot drift out of step with the research.  *
   * ------------------------------------------------------------------ */

  var CONFLICTS = [
    {
      id: 'poisk-3l-pressure-vs-capacity',
      subject: 'Poisk 3 L bottle: cylinder pressure vs usable gas volume',
      values: [
        { value: '320 bar', source: 'https://www.mounteverest.net/expguide/oztech.htm' },
        { value: '720 L usable at STP', source: 'https://www.mounteverest.net/expguide/oztech.htm' }
      ],
      arithmetic: '3 L water volume x 320 bar would be about 960 L at STP; 3 L x 240 bar is 720 L.',
      used: '720 L usable, implying about 240 bar.',
      why: 'The 720 L figure is the one that reconciles with the published duration table ' +
           '(720 L at 1 L/min = 720 min = 12 h, and 12/6/4/3 h at 1/2/3/4 L/min all follow ' +
           'exactly). The 320 bar figure cannot be made consistent with any of those four ' +
           'durations, so it is recorded and not used.'
    },
    {
      id: 'olympus-mons-cube-mass',
      subject: 'La Sportiva Olympus Mons Cube boot mass: half-pair or pair',
      values: [
        { value: '1050 g total', source: 'https://www.lasportivausa.com/olympus-mons-cube.html' },
        { value: '37 oz (1049 g) per pair', source: 'https://www.lasportivausa.com/olympus-mons-cube.html' }
      ],
      arithmetic: '37 oz = 1049 g, so the same page states the same number as both "total" and "per pair".',
      used: '1050 g per boot, i.e. 2.10 kg per pair, carried as massConflicted: true.',
      why: 'A 1.05 kg pair of 8000 m double boots is not physically credible next to the ' +
           'Millet Everest Summit GTX, whose source publishes half-pair 1330 g and pair ' +
           '2660 g explicitly. The dossier reaches the same reading. It is NOT confirmed, ' +
           'so the pair mass is flagged on the item and the Millet boot is the catalog ' +
           'default because its source is unambiguous.'
    },
    {
      id: 'scarpa-phantom-8000-mass',
      subject: 'Scarpa Phantom 8000 Thermic HD mass: half-pair or pair',
      values: [
        { value: '1450 g at size 42, half-pair vs pair not stated', source: 'https://scarpa.com/products/phantom-8000-thermic-hd-high-altitude-high-attitude-87403-500-1' }
      ],
      used: '1450 g per boot, 2.90 kg per pair, carried as massConflicted: true.',
      why: 'Scarpa conventionally publishes half-pair, but the page does not say so.'
    },
    {
      id: 'fuel-grams-per-litre-low-altitude',
      subject: 'Grams of gas per litre of water boiled at low altitude',
      values: [
        { value: '14.2 g/L (MSR Reactor; 7.1 g measured for 0.5 L, 1 L linearly extrapolated by the reviewer)', source: 'https://www.outdoorgearlab.com/reviews/camping-and-hiking/backpacking-stove/msr-reactor' },
        { value: '8.3 g/L (unnamed stove; 23.6 g for 2.84 L at 150 m)', source: 'https://www.summitpost.org/fuel-consumption-how-much-fuel-to-bring/754460' }
      ],
      arithmetic: '8.3 g/L implies a thermal efficiency near unity for any plausible start ' +
                  'temperature, which is impossible, so the two measurements cannot both be right.',
      used: 'The Reactor figure, 14.2 g/L.',
      why: 'It is the measured stove in this catalog, it is the conservative (higher) number, ' +
           'and the SummitPost datapoint names no stove and no start temperature.'
    },
    {
      id: 'camp-4-altitude',
      subject: 'Camp 4 altitude, which sets the C4 boiling point',
      values: [
        { value: '7712 m (Madison)', source: 'https://madisonmountaineering.com/expedition/k2/' },
        { value: '7900 m (Furtenbach)', source: 'https://www.furtenbachadventures.com/en/trips/k2/' },
        { value: '7950 m (Seven Summit Treks)', source: 'https://sevensummittreks.com/page/mt-k2-expedition-8611m.html' }
      ],
      used: 'Neither. boilingPointC(altM) takes an altitude, so the caller decides.',
      why: 'The published 75.2 C "at C4" corresponds to 7712 m. At 7950 m the same sourced ' +
           'table gives 74.4 C. Both are asserted in selfTest against the source, and the ' +
           'INTERFACE-OBJECTION below records the mismatch rather than bending the physics.'
    },
    {
      id: 'daily-calorie-requirement',
      subject: 'Daily calorie requirement at altitude',
      values: [
        { value: 'BMR x 2.2-2.3', source: 'https://uphillathlete.com/expedition-nutrition-tips' },
        { value: '8000-10000 kcal/day, reported by the source itself as hearsay', source: 'https://alpenglowexpeditions.com/blog/food-on-everest-what-to-eat-and-how-it-gets-to-the-mountain' }
      ],
      used: 'The multiplier formula.',
      why: 'The dossier calls it the defensible one; the hearsay figure is roughly double ' +
           'the measured TEE range in the physiology dossier (3250-4636 kcal/day).'
    }
  ];

  /* Merge the dossier's own register so nothing it flags can be dropped here. */
  (function mergeDossierConflicts() {
    var reg = walk(resGear(), 'known_data_conflicts');
    if (!reg || typeof reg.length !== 'number') return;
    for (var i = 0; i < reg.length; i++) {
      CONFLICTS.push({
        id: 'dossier-' + i,
        subject: reg[i].conflict,
        values: reg[i].values,
        used: reg[i].resolution,
        why: 'Verbatim from gear_research.known_data_conflicts.',
        fromDossier: true
      });
    }
  })();

  /* ------------------------------------------------------------------ *
   * INTERFACE-OBJECTION                                                *
   * ------------------------------------------------------------------ *
   * INTERFACES.md annotates `boilingPointC(altM) // 75.2 at 7950`. The
   * sourced boiling-point table (engineeringtoolbox, via
   * gear_research.stoves_and_fuel.snow_melting_physics) gives 75.4 C at
   * 7620 m and 75.0 C at 7772 m, hence 75.2 C at 7712 m - which is
   * Madison's published Camp 4 altitude. At 7950 m (Seven Summit Treks'
   * Camp 4) the same table gives 74.4 C. Both figures are asserted in
   * selfTest against the source. The signature is implemented exactly as
   * specified - it takes an altitude and returns the sourced boiling point
   * for it - so no caller is affected; only the comment is wrong, and
   * bending the table to satisfy it would have been a fabrication.
   *
   * A second objection, recorded and not acted on: pandolfWatts takes
   * `gradeFrac` while Pandolf's published G is in PERCENT. The conversion
   * (G = 100*gradeFrac) is done inside, so the frozen signature is honoured.
   * ------------------------------------------------------------------ */

  /* ------------------------------------------------------------------ *
   * Catalog construction                                               *
   * ------------------------------------------------------------------ *
   * Each definition names the dossier array and the model string, then the
   * mass keys to try in order. The mass is read at RUNTIME from the dossier
   * so the provenance stays attached; the literal in `massKg` is the same
   * number, annotated with the same source, and is used only if the data
   * blob is absent. Items whose mass is genuinely unpublished get
   * massKg: null and massUnknown: true - never an invented weight.
   * ------------------------------------------------------------------ */

  function mkItem(def) {
    var entry = def.dossierPath && def.model ? dItem(def.dossierPath, def.model) : null;
    var massKg = def.massKg;
    if (def.massKeysKg && entry) massKg = pick(entry, def.massKeysKg, massKg);
    if (def.massKeysG && entry) {
      var gg = pick(entry, def.massKeysG, null);
      if (gg !== null) massKg = g2kg(gg);
    }
    if (typeof massKg === 'number' && !isFinite(massKg)) massKg = null;
    var spec = {};
    var k;
    if (def.spec) for (k in def.spec) spec[k] = def.spec[k];
    if (entry) {
      /* Keep the whole dossier entry attached so a reviewer can see the
       * source fields this item was built from without leaving the object. */
      spec.dossier = entry;
      if (spec.wall_construction === undefined && entry.wall_construction !== undefined) {
        spec.wall_construction = entry.wall_construction;
      }
      if (spec.label === undefined && entry.label !== undefined) spec.label = entry.label;
    }
    return {
      id: def.id,
      name: def.name,
      category: def.category,
      massKg: (massKg === null || massKg === undefined) ? null : massKg,
      massUnknown: (massKg === null || massKg === undefined),
      massConflicted: !!def.massConflicted,
      conflictId: def.conflictId || null,
      role: def.role || null,
      cloDry: num(def.cloDry, 0),
      wetRetention: num(def.wetRetention, null),
      rValue: num(def.rValue, null),
      spec: spec,
      note: def.note || null,
      source: def.source
    };
  }

  /* SOURCED: Hilleberg label system - Kerlon 1800 = 18 kg tear strength,
   * 1200 = 12 kg, 1000 = 8 kg.
   * https://ultralightoutdoorgear.co.uk/blog/the-hilleberg-label-system-explained/
   * This is a FABRIC TEAR FORCE, not a wind rating. It is passed through to
   * K2.Hazard.tentSurvival, which owns (and labels) the conversion. */
  var KERLON_TEAR_KG = {
    black: dv('shelter.hilleberg_label_system.black_label.tear_strength_kg', 18),
    red: dv('shelter.hilleberg_label_system.red_label.tear_strength_kg', 12),
    yellow: dv('shelter.hilleberg_label_system.yellow_label.tear_strength_kg', 8)
  };

  var TENT_DEFS = [
    { id: 'tent-tnf-2m-dome', name: 'The North Face 2-Meter Dome', category: 'tents',
      role: 'bc-mess', massKg: 22.61,
      spec: { capacity_persons: 8, floor_area_m2: 15.5, packed_size_cm: [78.7, 50],
              wall_construction: 'double wall dome (canopy plus fly, per the published fabric list)',
              wall_construction_note: 'TNF publishes canopy_fly and floor fabrics but no explicit ' +
                'wall count; "double wall" is inferred from the separate fly, and flagged here.',
              wind_rating_published: null,
              use: 'Expedition command centre at Base Camp. TNF cites Everest BC and Denali.' },
      source: 'https://www.thenorthface.com/en-us/p/bags-and-gear/camp-shop-829877/2-meter-dome-tent-NF0A8AV0' },

    { id: 'tent-ve25', name: 'The North Face VE 25', category: 'tents', role: 'bc-c2',
      dossierPath: 'shelter.tents', model: 'The North Face VE 25',
      massKeysKg: ['weight_total_kg'], massKg: 4.68,
      spec: { capacity_persons: 3, floor_area_m2: 4.5, wind_rating_published: null,
              wall_construction: 'double wall, dome, DAC poles, poled vestibule',
              cold_spec: 'PU port window tested to -51 C' },
      source: 'https://www.thenorthface.com/en-us/p/bags-and-gear/camp-shop/mountaineering-829880/ve-25-tent-NF0A8BDT' },

    { id: 'tent-trango2', name: 'Mountain Hardwear Trango 2', category: 'tents', role: 'c1-c3',
      dossierPath: 'shelter.tents', model: 'Mountain Hardwear Trango 2',
      massKeysKg: ['weight_packed_kg'], massKg: 4.28,
      spec: { capacity_persons: 2, floor_area_m2: 3.7, wind_rating_published: null,
              wall_construction: 'double wall, DAC Featherlight NSL poles, bathtub floor' },
      source: 'https://www.mountainhardwear.com/p/trango-2-person-tent-2102711.html' },

    { id: 'tent-nammatj2', name: 'Hilleberg Nammatj 2', category: 'tents', role: 'c1-c3',
      dossierPath: 'shelter.tents', model: 'Hilleberg Nammatj 2',
      massKeysKg: ['weight_packed_kg'], massKg: 3.0,
      spec: { capacity_persons: 2, inner_tent_area_m2: 2.8, label: 'Black Label',
              wall_construction: 'double wall tunnel, Kerlon 1800 outer',
              outer_fabric: 'Kerlon 1800', tear_strength_kg: KERLON_TEAR_KG.black,
              wind_rating_published: null,
              caveat: 'Tunnel geometry: must be pitched end-on to the wind and is not freestanding.' },
      source: 'https://hilleberg.com/eng/tent/black-label-tents/nammatj/' },

    { id: 'tent-nammatj3', name: 'Hilleberg Nammatj 3', category: 'tents', role: 'c1-c2',
      dossierPath: 'shelter.tents', model: 'Hilleberg Nammatj 3',
      massKeysKg: ['weight_packed_kg'], massKg: 3.3,
      spec: { capacity_persons: 3, inner_tent_area_m2: 3.4, label: 'Black Label',
              wall_construction: 'double wall tunnel, Kerlon 1800 outer',
              outer_fabric: 'Kerlon 1800', tear_strength_kg: KERLON_TEAR_KG.black,
              wind_rating_published: null },
      source: 'https://hilleberg.com/eng/tent/black-label-tents/nammatj/' },

    { id: 'tent-chogori2p', name: 'NEMO Chogori 2P', category: 'tents', role: 'c1-c3',
      dossierPath: 'shelter.tents', model: 'NEMO Chogori 2P',
      massKeysKg: ['weight_packed_kg'], massKg: 3.49,
      spec: { capacity_persons: 2, floor_area_m2: 3.73, freestanding: true,
              wall_construction: 'double wall, freestanding, external pole structure',
              wind_rating_published: null,
              note: "Named after K2's Balti name, Chogori." },
      source: 'https://www.rei.com/product/252068/nemo-chogori-2p-tent' },

    { id: 'tent-ev2', name: 'Mountain Hardwear EV 2', category: 'tents', role: 'c3-c4',
      dossierPath: 'shelter.tents', model: 'Mountain Hardwear EV 2',
      massKeysKg: ['weight_measured_kg'], massKg: 2.21,
      spec: { capacity_persons: 2, floor_area_m2: 2.88, wind_rating_published: null,
              wall_construction: 'single wall with integrated vestibule; internal poles',
              wind_performance_qualitative: 'Second strongest single-wall tent in OutdoorGearLab test group.' },
      source: 'https://www.outdoorgearlab.com/reviews/camping-and-hiking/4-season-tent/mountain-hardwear-ev2' },

    { id: 'tent-eldorado', name: 'Black Diamond Eldorado', category: 'tents', role: 'c3-c4',
      dossierPath: 'shelter.tents', model: 'Black Diamond Eldorado',
      massKeysKg: ['weight_kg'], massKg: 2.3,
      spec: { capacity_persons: 2, wind_rating_published: null,
              wall_construction: 'single wall ToddTex, two internal aluminium poles',
              note: 'Internal poles: can be pitched from inside, which matters on a small platform in wind.' },
      source: 'https://blackdiamondequipment.com/products/eldorado-tent' },

    { id: 'tent-firstlight2p', name: 'Black Diamond Firstlight 2P', category: 'tents', role: 'c4',
      dossierPath: 'shelter.tents', model: 'Black Diamond Firstlight 2P',
      massKeysKg: ['weight_kg'], massKg: 1.16,
      spec: { capacity_persons: 2, wind_rating_published: null,
              wall_construction: 'single wall NanoShield polyester, internal poles',
              caveat: 'NanoShield is not fully waterproof and condenses heavily; used for speed ' +
                      'ascents and emergency high camps rather than as a multi-night C4.' },
      source: 'https://blackdiamondequipment.com/products/firstlight-2-person-tent' },

    { id: 'tent-samaya2', name: 'Samaya 2.0', category: 'tents', role: 'c4',
      dossierPath: 'shelter.tents', model: 'Samaya 2.0',
      massKeysKg: ['weight_measured_kg'], massKg: 1.64,
      spec: { capacity_persons: 2, floor_area_m2: 2.5, wind_rating_published: null,
              wall_construction: 'single wall, 3 poles, Nanovent 3-layer roof',
              caveat: '2.5 m2 floor is genuinely tight for two in down suits.' },
      source: 'https://www.outdoorgearlab.com/reviews/camping-and-hiking/4-season-tent/samaya2-0' },

    { id: 'bivy-rab-storm', name: 'Rab Storm Bivi', category: 'tents', role: 'emergency',
      dossierPath: 'shelter.snow_shelters', model: 'Rab Storm Bivi',
      massKg: g2kg(dv('shelter.snow_shelters.bivouac_sack.weight_g', 547)),
      cloDry: 0,
      spec: { wall_construction: 'single wall bivouac sack',
              hydrostatic_head_mm: dv('shelter.snow_shelters.bivouac_sack.hydrostatic_head_mm', 10000),
              length_cm: dv('shelter.snow_shelters.bivouac_sack.length_cm', 230),
              wind_rating_published: null,
              clo_note: 'A bivi sack is credited with 0 clo here: its value is wind and moisture ' +
                        'blocking, not insulation. See shelterQuality windProtection (ASSUMPTION G10).' },
      source: 'https://rab.equipment/us/storm-bivi-ss22' }
  ];

  /* Recorded but NOT given a mass: Kailas BC tent is confirmed in use on K2 by
   * Seven Summit Treks, but no model number, weight, packed size or wind
   * rating was published on any located source. It is carried with
   * massUnknown so the gap is visible rather than filled in. */
  TENT_DEFS.push({
    id: 'tent-kailas-bc', name: 'Kailas base-camp tent (model not published)',
    category: 'tents', role: 'bc-personal', massKg: null,
    spec: { capacity_persons: null, wind_rating_published: null },
    note: 'GAP: confirmed in use as a K2 base-camp personal tent by Seven Summit Treks ' +
          '("Yak Mountain or Kailas tent"), but no model, mass or packed size is published, ' +
          'so no mass is recorded.',
    source: 'https://sevensummittreks.com/page/mt-k2-expedition-8611m.html'
  });

  var BAG_DEFS = [
    { id: 'bag-wm-bison-40', name: 'Western Mountaineering Bison StormShield -40', category: 'bags',
      role: 'high-altitude', dossierPath: 'sleep_systems.sleeping_bags',
      model: 'Western Mountaineering Bison StormShield (STS) -40',
      massKg: dv('sleep_systems.sleeping_bags.0.total_weight_kg.6ft', 1.956),
      /* DERIVED clo: a bag rated to -40 C is, by definition, supplying the
       * insulation a resting (1 met) person needs at -40 C. Evaluating the
       * SOURCED simplified required-insulation equation
       *   Iclo = 0.148 * (33 - Ta) / M[met]
       * (physiology dossier, https://lipidity.com/clo/required/) at Ta = -40,
       * M = 1 met gives 0.148 * 73 = 10.80 clo. Labelled DERIVED, not sourced. */
      cloDry: 0.148 * (33 - (-40)) / 1,
      /* SOURCED: down insulation is "near zero" clo when wet. */
      wetRetention: 0,
      spec: { temp_rating_c: -40, down_fill_kg: 1.191, fill_power: '850+ goose down',
              loft_cm: 25.4, compressed_volume_l: 24.6,
              camp_placement: 'The -40 class bag is the high-camp / summit-camp bag: C3 and C4.',
              clo_basis: 'DERIVED from the sourced required-clo equation at -40 C and 1 met.' },
      source: 'https://www.rei.com/product/241891/western-mountaineering-bison-sts-40-sleeping-bag' },

    { id: 'bag-bc-minus29', name: 'Base-camp bag rated -20 F (-29 C)', category: 'bags',
      role: 'bc', massKg: null,
      cloDry: 0.148 * (33 - (-29)) / 1, wetRetention: 0,
      spec: { temp_rating_c: -29, temp_rating_f: -20,
              requirement: 'Madison Mountaineering specify a BC bag rated to at least -20 F ' +
                           'and a mountain bag rated to at least -40 F. No model is named, so no ' +
                           'mass is published and none is invented here.',
              clo_basis: 'DERIVED from the sourced required-clo equation at -29 C and 1 met.' },
      note: 'GAP: operator requirement, not a product. No model is named so no mass is ' +
            'published. massUnknown by design.',
      source: 'https://madisonmountaineering.com/expedition/k2/' },

    { id: 'bag-wm-puma', name: 'Western Mountaineering Puma GWS Expedition', category: 'bags',
      role: 'high-altitude', massKg: null, wetRetention: 0,
      note: "GAP: Western Mountaineering's product page returned HTTP 429 on every attempt. " +
            'Commonly cited as the -25 F class bag one step below the Bison, but that was not ' +
            'verified against a primary source, so no rating, mass or clo is recorded.',
      spec: { temp_rating_c: null },
      source: 'https://www.westernmountaineering.com/product/puma-gws/' }
  ];

  var PAD_DEFS = [
    { id: 'pad-xtherm-nxt', name: 'Therm-a-Rest NeoAir XTherm NXT (regular)', category: 'pads',
      massKg: g2kg(dv('sleep_systems.sleeping_pads.0.weight_g.regular', 440)),
      rValue: dv('sleep_systems.sleeping_pads.0.r_value', 7.3),
      spec: { thickness_cm: 7.6, standard: 'ASTM F3340', inflatable: true,
              construction: 'Triangular Core Matrix with ThermaCapture reflective layers' },
      source: 'https://www.rei.com/product/241037/therm-a-rest-neoair-xtherm-nxt-sleeping-pad' },

    { id: 'pad-foam-r2', name: 'Closed-cell foam pad (R 2)', category: 'pads',
      /* SOURCED R-value: "closed-cell foam (R 2) under an air pad (R 4) gives about R 6".
       * ASSUMPTION G-pad: mass 0.41 kg. No mass is published for the foam pad in
       * that source, and no foam-pad model is named anywhere in the dossier. */
      massKg: 0.41,
      rValue: 2,
      spec: { inflatable: false, puncture_proof: true,
              practice: 'Two pads are standard on snow: a foam pad for redundancy ' +
                        '(puncture-proof) plus an inflatable for warmth.',
              mass_status: 'ASSUMPTION - no foam pad model or mass is published in the dossier.' },
      note: 'ASSUMPTION: mass 0.41 kg - no named model or published mass exists - not sourced.',
      source: 'https://www.whittakermountaineering.com/blogs/whittaker-mountaineering-blog/guide-to-sleep-systems' },

    { id: 'pad-air-r4', name: 'Inflatable air pad (R 4)', category: 'pads',
      /* SOURCED R-value 4 from the same layered example. ASSUMPTION mass 0.40 kg. */
      massKg: 0.40, rValue: 4,
      spec: { inflatable: true,
              mass_status: 'ASSUMPTION - the source names no model, so no mass is published.' },
      note: 'ASSUMPTION: mass 0.40 kg - source names R 4 but no model - not sourced.',
      source: 'https://www.whittakermountaineering.com/blogs/whittaker-mountaineering-blog/guide-to-sleep-systems' }
  ];

  var SUIT_DEFS = [
    { id: 'suit-mhw-absolute-zero', name: 'Mountain Hardwear Absolute Zero Suit', category: 'suits',
      role: '8000m', dossierPath: 'clothing.down_suits',
      model: "Mountain Hardwear Absolute Zero Suit (men's)",
      massKeysG: ['total_weight_g'], massKg: 1.963,
      /* ASSUMPTION G9: 8000 m suit clo = 1.68 (down insulation, SOURCED) +
       * 1.13 (upper bound of "highly insulating coveralls", SOURCED) = 2.81 clo.
       * The dossier records 8000m_suit_clo: null and instructs deriving rather
       * than assuming a value; this composition is the assumption. */
      cloDry: dp('8_hypothermia_and_heat_balance.clothing_insulation.measured_component_values.down_insulation_dry_clo', 1.68) +
              1.13,
      wetRetention: 0,
      spec: { insulation_weight_g: 506.7, fill_power: 800, baffle: 'box wall',
              features: ['oxygen-mask-compatible collar with stow feature',
                         'insulated fixed low-profile hood',
                         'extended underarm vent zippers',
                         'internal suspender system'],
              operator_requirement: 'Madison Mountaineering require a down suit for all climbing above Camp 2.',
              clo_basis: 'ASSUMPTION G9 - 1.68 clo down + 1.13 clo coverall; no lab clo exists.' },
      source: 'https://www.mountainhardwear.com/p/mens-absolute-zero-suit-1899101.html' },

    { id: 'suit-rab-expedition-8000', name: 'Rab Expedition 8000 Suit', category: 'suits',
      role: '8000m', massKg: null, wetRetention: 0,
      cloDry: dp('8_hypothermia_and_heat_balance.clothing_insulation.measured_component_values.down_insulation_dry_clo', 1.68) + 1.13,
      spec: { fill_power: 850, shell: 'Pertex Quantum Pro' },
      note: "GAP: Rab's US product page publishes no suit weight; only fill power, fabric and " +
            'price. Carried with massUnknown rather than an invented mass.',
      source: 'https://rab.equipment/us/expedition-8000-suit' },

    { id: 'layers-base-mid', name: 'Base and mid layers (set)', category: 'suits',
      role: 'all', massKg: null,
      /* ASSUMPTION G9: 1.0 clo for the whole base + mid set. The dossier states
       * "No source located publishes a complete K2 layering system with
       * per-garment weights"; clo per garment is equally unpublished. */
      cloDry: 1.0, wetRetention: 0.5,
      spec: { clo_basis: 'ASSUMPTION G9 - 1.0 clo for base plus mid; not sourced.',
              mass_status: 'Not published. Operator gear lists name the items and omit masses.' },
      note: 'ASSUMPTION: 1.0 clo, mass unpublished - no per-garment data exists - not sourced.',
      source: 'https://madisonmountaineering.com/expedition/k2/' },

    { id: 'parka-belay', name: 'Belay parka (0.7 clo)', category: 'suits', role: 'all',
      massKg: null,
      /* SOURCED clo: engineeringtoolbox lists a parka at 0.7 clo. */
      cloDry: 0.7, wetRetention: 0,
      spec: { clo_basis: 'SOURCED: parka 0.7 clo.', mass_status: 'No model named, so no mass.' },
      source: 'https://www.engineeringtoolbox.com/clo-clothing-thermal-insulation-d_732.html' },

    { id: 'mitts-expedition', name: 'Expedition mitts (model not published)', category: 'suits',
      role: 'all', massKg: null, cloDry: 0,
      note: 'GENUINE GAP. No mitt model, insulation mass or weight could be located; ' +
            'direct product-URL attempts returned 404. Operator gear lists require expedition ' +
            'mitts but do not enumerate models. Extremity insulation is not modelled (see ' +
            'boots note); K2.Atmos owns frostbite.',
      spec: {},
      source: 'https://madisonmountaineering.com/expedition/k2/' }
  ];

  var BOOT_DEFS = [
    { id: 'boots-millet-everest-summit-gtx', name: 'Millet Everest Summit GTX (pair)',
      category: 'boots', role: '8000m',
      dossierPath: 'clothing.boots', model: 'Millet Everest Summit GTX',
      massKeysG: ['weight_g_pair'], massKg: 2.66,
      /* Core-body clo is 0: boots insulate the feet, and no clo figure for
       * footwear exists in either dossier. Foot insulation and frostbite are
       * K2.Atmos's business; see "DELIBERATELY NOT MODELLED". */
      cloDry: 0,
      spec: { temp_rating_c: -60, weight_g_half_pair: 1330, weight_g_pair: 2660,
              type: 'double boot, rigid, integrated gaiter, lock-off lacing',
              crampon_compatibility: 'automatic',
              why_default: 'The only boot in the dossier whose source publishes half-pair AND ' +
                           'pair mass explicitly, and the only one with a published temperature rating.' },
      source: 'https://weighmyrack.com/MountaineeringBoot/millet-everest-summit-gtx' },

    { id: 'boots-olympus-mons-cube', name: 'La Sportiva Olympus Mons Cube (pair)',
      category: 'boots', role: '8000m',
      /* CONFLICT: see CONFLICTS['olympus-mons-cube-mass']. La Sportiva state
       * "1050 g total (37 oz per pair)" and 37 oz = 1049 g, so the page says the
       * same number is both the total and the pair mass. Used: 1050 g per boot
       * -> 2.10 kg per pair, flagged massConflicted. */
      massKg: 2 * g2kg(dv('clothing.boots.0.weight_g', 1050)),
      massConflicted: true, conflictId: 'olympus-mons-cube-mass', cloDry: 0,
      spec: { temp_rating_c: null,
              temp_rating_note: 'La Sportiva publish no temperature rating for this boot.',
              weight_published: '1050 g total (37 oz per pair) - internally inconsistent',
              inner: 'dual removable thermal booties, 6 mm plus 4 mm PE+EVA',
              insulation: '3 mm Carbon Tech honeycomb plus 3 mm PrimaLoft Gold Aerogel' },
      note: 'MASS CONFLICTED - both published readings recorded in CONFLICTS.',
      source: 'https://www.lasportivausa.com/olympus-mons-cube.html' },

    { id: 'boots-scarpa-phantom-8000', name: 'Scarpa Phantom 8000 Thermic HD (pair)',
      category: 'boots', role: '8000m',
      /* CONFLICT: 1450 g at size 42, half-pair vs pair unstated. Used as
       * half-pair per Scarpa's convention -> 2.90 kg/pair, flagged. */
      massKg: 2 * g2kg(dv('clothing.boots.2.weight_g', 1450)),
      massConflicted: true, conflictId: 'scarpa-phantom-8000-mass', cloDry: 0,
      spec: { temp_rating_c: null, weight_reference_size: 42,
              heating_system_g: 160, heating_runtime_modes_hours: [16, 8, 4],
              waterproof_claim: 'Marketed as the only 100 % waterproof high-altitude boot' },
      note: 'MASS CONFLICTED - half-pair vs pair not stated by the source.',
      source: 'https://scarpa.com/products/phantom-8000-thermic-hd-high-altitude-high-attitude-87403-500-1' }
  ];

  /* SOURCED snow-protection strengths. This is the biggest single safety delta
   * in the whole gear dossier and it is a TECHNIQUE choice, not a purchase:
   * the same picket is 2.0 kN top-clipped and 6.7 kN mid-clipped in soft snow.
   * Attributed to Mark Smiley, citing Bogie & Fortini, "Snow Anchors for
   * Belaying and Rescue", International Snow Science Workshop 2010. */
  var PICKET_STRENGTH_KN = {
    topClippedVerticalSoftSnow: dv('hardware.snow_protection.picket_strengths_measured.top_clipped_vertical_soft_snow.kn', 2.0),
    midClippedVertical: dv('hardware.snow_protection.picket_strengths_measured.mid_clipped_vertical.kn', 6.7),
    tSlotBuriedDeadman: dv('hardware.snow_protection.picket_strengths_measured.t_slot_buried_deadman.kn', 6.7),
    tSlotBurialDepthCm: dv('hardware.snow_protection.picket_strengths_measured.t_slot_buried_deadman.burial_depth_cm', 60),
    fieldTest: dv('hardware.snow_protection.picket_strengths_measured.field_test_for_placement_choice',
      'If it takes 10+ solid hammer strikes to drive the picket to its deepest hole the snow is ' +
      'firm enough for a vertical placement; fewer strikes means build a T-slot instead.'),
    source: 'https://www.alpinesavvy.com/blog/snow-anchors-vertical-picket-or-buried-deadman'
  };

  var HARDWARE_DEFS = [
    { id: 'ascender-petzl-ascension', name: 'Petzl Ascension handled ascender', category: 'hardware',
      dossierPath: 'hardware.ascenders', model: 'Petzl Ascension (handled ascender)',
      massKeysG: ['weight_g'], massKg: 0.165,
      spec: { rope_diameter_mm: [8, 13], certification: 'CE EN 567, UIAA, NFPA 2500' },
      source: 'https://www.petzl.com/US/en/Sport/Ascenders/ASCENSION' },

    { id: 'descender-petzl-reverso', name: 'Petzl Reverso', category: 'hardware',
      dossierPath: 'hardware.descenders', model: 'Petzl Reverso',
      massKeysG: ['weight_g'], massKg: 0.057,
      spec: { certification: 'EN 15151-2, UIAA' },
      source: 'https://www.petzl.com/US/en/Sport/Belay-devices-and-descenders/REVERSO' },

    { id: 'harness-petzl-altitude', name: 'Petzl Altitude harness (M/L)', category: 'hardware',
      massKg: g2kg(dv('hardware.harnesses.0.weight_g_by_size.M/L', 160)),
      spec: { weight_g_by_size: dv('hardware.harnesses.0.weight_g_by_size', { 'S/M': 150, 'M/L': 160, 'L/XL': 170 }),
              certification: 'CE EN 12277 type C, UIAA',
              feature: 'Can be put on over skis or crampons; single tie-in point.' },
      source: 'https://www.petzl.com/US/en/Sport/Harnesses/ALTITUDE' },

    { id: 'crampons-petzl-sarken', name: 'Petzl Sarken crampons (pair, FIL)', category: 'hardware',
      massKg: g2kg(dv('hardware.crampons.0.weight_g_per_pair.with_FIL', 875)),
      spec: { points: 12, weight_g_per_pair_with_FIL: 875, weight_g_per_pair_with_FIL_FLEX: 905,
              certification: 'CE EN 893, UKCA, UIAA', binding: 'LEVERLOCK UNIVERSEL' },
      source: 'https://www.petzl.com/US/en/Sport/Crampons/SARKEN' },

    { id: 'crampons-grivel-g12', name: 'Grivel G12 crampons (pair)', category: 'hardware',
      massKg: g2kg(dv('hardware.crampons.1.weight_g_per_pair', 861)),
      spec: { points: 12, certification: 'CE EN 893, UIAA 153' },
      source: 'https://grivel.com/products/g12' },

    { id: 'axe-petzl-summit-52', name: 'Petzl Summit ice axe (52 cm)', category: 'hardware',
      massKg: g2kg(dv('hardware.ice_axes_and_tools.0.weight_g_by_length_cm.52', 360)),
      spec: { weight_g_by_length_cm: dv('hardware.ice_axes_and_tools.0.weight_g_by_length_cm',
                { '52': 360, '59': 380, '66': 400 }),
              type: 'classic mountaineering axe', certification: 'CE, UIAA, UKCA' },
      source: 'https://www.petzl.com/US/en/Sport/Ice-axes/SUMMIT' },

    { id: 'axe-petzl-summit-66', name: 'Petzl Summit ice axe (66 cm)', category: 'hardware',
      massKg: g2kg(dv('hardware.ice_axes_and_tools.0.weight_g_by_length_cm.66', 400)),
      spec: { length_cm: 66 },
      source: 'https://www.petzl.com/US/en/Sport/Ice-axes/SUMMIT' },

    { id: 'helmet-petzl-sirocco', name: 'Petzl Sirocco helmet (S/M)', category: 'hardware',
      massKg: g2kg(dv('hardware.helmets.0.weight_g_by_size.S/M', 160)),
      spec: { weight_g_by_size: dv('hardware.helmets.0.weight_g_by_size', { 'S/M': 160, 'M/L': 170 }),
              certification: 'CE EN 12492, UIAA',
              construction: 'polycarbonate shell over EPP lateral and EPS top foam' },
      source: 'https://www.petzl.com/US/en/Sport/Helmets/SIROCCO' },

    { id: 'rope-9mm-static-per-m', name: 'Sterling 9 mm HTP static rope (per metre)',
      category: 'hardware',
      massKg: g2kg(dv('hardware.ropes.representative_static_rope_spec.mass_g_per_m', 64)),
      spec: { perMetre: true, diameter_mm: 9,
              mass_g_per_m: dv('hardware.ropes.representative_static_rope_spec.mass_g_per_m', 64),
              mbs_kn: 20.0, construction: 'polyester core / polyester sheath',
              fixing_rope_gap: 'No source publishes the diameter or total metreage of fixed rope ' +
                'actually installed on the Abruzzi Spur. This is a REPRESENTATIVE spec.' },
      source: 'https://sterlingrope.com/9-mm-htp-static-rope/' },

    { id: 'rope-9mm-static-200m', name: 'Sterling 9 mm HTP static rope (200 m reel)',
      category: 'hardware', massKg: 12.8,
      spec: { diameter_mm: 9, length_m: 200,
              load_implication: 'A 200 m reel of 9 mm HTP masses about 12.8 kg, which is a full ' +
                                'high-altitude porter load on its own.' },
      source: 'https://sterlingrope.com/9-mm-htp-static-rope/' },

    { id: 'screw-bd-ultralight-13', name: 'Black Diamond Ultralight ice screw 13 cm',
      category: 'hardware',
      massKg: g2kg(dv('hardware.ice_screws.0.weight_g_by_length_cm.13', 74)),
      spec: { strength_kn: 10, length_cm: 13, material: '80 % aluminium / 20 % steel',
              weight_g_by_length_cm: dv('hardware.ice_screws.0.weight_g_by_length_cm',
                { '13': 74, '16': 81, '19': 89, '22': 96 }) },
      source: 'https://blackdiamondequipment.com/products/ultralight-ice-screw' },

    { id: 'screw-bd-ultralight-19', name: 'Black Diamond Ultralight ice screw 19 cm',
      category: 'hardware',
      massKg: g2kg(dv('hardware.ice_screws.0.weight_g_by_length_cm.19', 89)),
      spec: { strength_kn: 10, length_cm: 19 },
      source: 'https://blackdiamondequipment.com/products/ultralight-ice-screw' },

    { id: 'screw-bd-express-16', name: 'Black Diamond Express ice screw 16 cm',
      category: 'hardware',
      massKg: g2kg(dv('hardware.ice_screws.1.weight_g_by_length_cm.16', 146)),
      spec: { strength_kn: 10, length_cm: 16, material: '90 % steel / 10 % aluminium',
              weight_g_by_length_cm: dv('hardware.ice_screws.1.weight_g_by_length_cm',
                { '10': 121, '13': 138, '16': 146, '19': 159, '22': 175 }) },
      source: 'https://blackdiamondequipment.com/products/express-ice-screw' },

    { id: 'picket-snow-60cm', name: 'Snow picket, 60 cm', category: 'hardware',
      /* ASSUMPTION G6: mass 0.32 kg. The dossier records
       * "picket_weights_g": null - SMC's page was robots-disallowed and
       * Mountain Equipment's did not render. The STRENGTHS, which are what
       * actually drive the decision, are sourced. */
      massKg: 0.32,
      spec: { strengths_kn: PICKET_STRENGTH_KN,
              placement_advice: PICKET_STRENGTH_KN.fieldTest,
              mass_status: 'ASSUMPTION G6 - no picket mass is published in any located source.' },
      note: 'ASSUMPTION: mass 0.32 kg - picket weights are an explicit dossier gap - not sourced.',
      source: PICKET_STRENGTH_KN.source }
  ];

  /* ------------------------------------------------------------------ *
   * Stoves and fuel                                                    *
   * ------------------------------------------------------------------ */

  /* SOURCED fuel-component boiling points. THIS IS CHEMISTRY, NOT A
   * RELIABILITY ROLL: a component cannot vaporise below its boiling point, so
   * a cold canister does not light - no dice are involved anywhere in
   * stoveWorks(). https://cascadedesigns.com/blogs/msr-gear-guides/ins-outs-canister-fuels */
  var FUEL_BP_C = {
    propane: dv('stoves_and_fuel.fuel_chemistry_and_cold_performance.boiling_points.propane_c', -42),
    isobutane: dv('stoves_and_fuel.fuel_chemistry_and_cold_performance.boiling_points.isobutane_c', -12),
    nButane: dv('stoves_and_fuel.fuel_chemistry_and_cold_performance.boiling_points.n_butane_c', -1)
  };

  /* ASSUMPTION G3: lower heating value 46 MJ/kg for both the propane/isobutane
   * blend and white gas. Not in the dossier. The difference between real
   * hydrocarbon fuels (roughly 44-46 MJ/kg) is far smaller than the
   * uncertainty in the back-derived stove efficiency below, so one number is
   * used for both rather than inventing two. */
  var FUEL_LHV_KJ_PER_G = 46.0;

  var STOVE_DEFS = [
    { id: 'stove-msr-reactor', name: 'MSR Reactor Stove System', category: 'stoves',
      massKg: g2kg(dv('stoves_and_fuel.stoves.0.system_weight_g', 428)),
      spec: { fuelType: 'canister',
              boil_time_0_5l_s: dv('stoves_and_fuel.stoves.0.boil_time_0_5l_s', 119),
              fuel_per_0_5l_boil_g: dv('stoves_and_fuel.stoves.0.fuel_per_0_5l_boil_g', 7.1),
              fuel_per_1l_extrapolated_g: dv('stoves_and_fuel.stoves.0.fuel_per_1l_extrapolated_g', 14.2),
              fuel_extrapolation_caveat: "The 1 L figure is the reviewer's linear extrapolation, not a measurement.",
              wind_resistance_score: '9.2/10; radiant burner fully enclosed by the heat exchanger',
              snow_melting_quantified: null,
              snow_melting_note: 'Reviewers describe faster snow melt than anything else tested but ' +
                                 'publish no snow-melt measurement.' },
      source: 'https://www.outdoorgearlab.com/reviews/camping-and-hiking/backpacking-stove/msr-reactor' },

    { id: 'stove-liquid-fuel-generic', name: 'Liquid-fuel (white gas) expedition stove',
      category: 'stoves', massKg: null,
      spec: { fuelType: 'liquid',
              why_it_matters: 'A pump-pressurised liquid stove does not depend on the fuel own ' +
                'vapour pressure, so it is not defeated by cold the way a canister is.',
              sourcing_status: "MSR's canister article gives no temperature at which they " +
                'recommend switching to liquid fuel, and no specific liquid stove model was ' +
                'fetched, so no mass is recorded.' },
      note: 'GAP: no liquid-fuel stove model or mass was sourced. massUnknown by design.',
      source: 'https://cascadedesigns.com/blogs/msr-gear-guides/ins-outs-canister-fuels' }
  ];

  var FUEL_DEFS = [
    { id: 'fuel-msr-isopro-227', name: 'MSR IsoPro canister, 227 g net', category: 'fuel',
      /* ASSUMPTION G1: 227 g nominal net gas and a 150 g steel canister tare.
       * MSR publishes neither in the dossier. The BLEND (20 % propane /
       * 80 % isobutane) and both component boiling points ARE sourced. */
      massKg: 0.227 + 0.150,
      spec: { fuelType: 'canister', netGasG: 227, tareG: 150,
              blend: dv('stoves_and_fuel.fuel_chemistry_and_cold_performance.msr_isopro_blend',
                '20% propane / 80% isobutane; manufacturing tolerance allows up to 6% n-butane ' +
                'but it typically falls below 2%.'),
              propaneFrac: 0.20, isobutaneFrac: 0.80,
              boilingPointsC: FUEL_BP_C,
              lhv_kj_per_g: FUEL_LHV_KJ_PER_G,
              cold_failure_mode: dv('stoves_and_fuel.fuel_chemistry_and_cold_performance.physical_consequence',
                'A fuel component cannot vaporise below its boiling point.'),
              mass_status: 'ASSUMPTION G1 - nominal 227 g net plus 150 g tare; neither published.' },
      note: 'ASSUMPTION: net-gas size and canister tare - not published by MSR - not sourced.',
      source: 'https://cascadedesigns.com/blogs/msr-gear-guides/ins-outs-canister-fuels' },

    { id: 'fuel-msr-isopro-450', name: 'MSR IsoPro canister, 450 g net', category: 'fuel',
      massKg: 0.450 + 0.210,   // ASSUMPTION G1: nominal net gas and tare - not sourced
      spec: { fuelType: 'canister', netGasG: 450, tareG: 210,
              propaneFrac: 0.20, isobutaneFrac: 0.80, boilingPointsC: FUEL_BP_C,
              lhv_kj_per_g: FUEL_LHV_KJ_PER_G,
              mass_status: 'ASSUMPTION G1 - nominal 450 g net plus 210 g tare; neither published.' },
      note: 'ASSUMPTION: net-gas size and canister tare - not sourced.',
      source: 'https://cascadedesigns.com/blogs/msr-gear-guides/ins-outs-canister-fuels' },

    { id: 'fuel-white-gas-20oz', name: 'White gas, 20 oz bottle', category: 'fuel',
      /* SOURCED: an 11 oz bottle lasts 9-10 days and a 20 oz bottle 18-20 days
       * in the SummitPost consumption note. ASSUMPTION G2: 20 US fl oz =
       * 0.591 L, white-gas density 0.75 kg/L -> 0.443 kg of fuel, plus a
       * 0.17 kg bottle tare. Neither the density nor the tare is in the dossier. */
      massKg: 0.443 + 0.17,
      spec: { fuelType: 'liquid', netFuelG: 443, tareG: 170,
              volume_l: 0.591, duration_days_sourced: [18, 20],
              lhv_kj_per_g: FUEL_LHV_KJ_PER_G,
              works_at_any_temperature: true,
              temperature_note: 'A pump-pressurised liquid stove is not limited by fuel vapour ' +
                'pressure. The physical argument is standard but the dossier records that no ' +
                'source it located states a crossover temperature.',
              mass_status: 'ASSUMPTION G2 - density 0.75 kg/L and 0.17 kg tare; only the ' +
                'bottle duration in days is sourced.' },
      note: 'ASSUMPTION: white-gas density and bottle tare - not sourced.',
      source: 'https://www.summitpost.org/fuel-consumption-how-much-fuel-to-bring/754460' },

    { id: 'fuel-white-gas-11oz', name: 'White gas, 11 oz bottle', category: 'fuel',
      massKg: 0.244 + 0.11,   // ASSUMPTION G2 - see fuel-white-gas-20oz
      spec: { fuelType: 'liquid', netFuelG: 244, tareG: 110, volume_l: 0.325,
              duration_days_sourced: [9, 10], lhv_kj_per_g: FUEL_LHV_KJ_PER_G,
              works_at_any_temperature: true,
              mass_status: 'ASSUMPTION G2 - see the 20 oz bottle.' },
      note: 'ASSUMPTION: white-gas density and bottle tare - not sourced.',
      source: 'https://www.summitpost.org/fuel-consumption-how-much-fuel-to-bring/754460' }
  ];

  /* ------------------------------------------------------------------ *
   * Oxygen                                                             *
   * ------------------------------------------------------------------ */

  /* SOURCED, all from mounteverest.net's oxygen technology page unless noted:
   *   3 L Poisk holds about 720 L of usable gas at STP
   *   2.6 kg full, of which about 1060 g is the oxygen itself
   *   1.54 kg empty (the dossier's own subtraction, 2.6 - 1.06)
   *   12 / 6 / 4 / 3 h at 1 / 2 / 3 / 4 L/min
   *   flow must not exceed 4 L/min because of oxygen toxicity
   *   masks clog with ice and must be squeezed clear roughly every 30 min
   * The published 320 bar is NOT used - see CONFLICTS. */
  var O2 = {
    poisk3: {
      usableL: dv('oxygen_systems.bottles.0.gas_capacity_l_stp', 720),
      massFullKg: dv('oxygen_systems.bottles.0.weight_full_kg', 2.6),
      gasMassG: dv('oxygen_systems.bottles.0.oxygen_mass_g', 1060),
      massEmptyKg: dv('oxygen_systems.bottles.0.weight_empty_kg', 1.54)
    },
    maxFlowLmin: dv('oxygen_systems.bottles.1.regulator_max_l_per_min', 4),
    regulatorIncrementLmin: dv('oxygen_systems.bottles.1.regulator_increment_l_per_min', 0.25),
    systemMassKg: dv('oxygen_systems.bottles.1.system_weight_kg', 3.5),
    maskClearIntervalMin: 30,
    toxicityCeilingNote: dv('oxygen_systems.duration_table_3l_poisk_720l.safety_ceiling',
      'Flow should not exceed 4 L/min due to oxygen toxicity risk.'),
    maskIcingNote: dv('oxygen_systems.masks_and_regulators.documented_failure_mode',
      'Masks tend to clog with ice in extreme cold; the rubber parts must be squeezed roughly ' +
      'every 30 minutes to clear them.'),
    allocationBottlesPerMember: dv('oxygen_systems.k2_specific_allocation.seven_summit_treks.bottles_per_member', 5),
    allocationBottleSizeL: dv('oxygen_systems.k2_specific_allocation.seven_summit_treks.bottle_size_l', 4),
    bottleCostUsd: dv('oxygen_systems.k2_specific_allocation.bottle_cost_usd', 600),
    source: 'https://www.mounteverest.net/expguide/oztech.htm'
  };

  /* DERIVED: grams of oxygen per usable litre, 1060 g / 720 L. This is what
   * makes a bottle get LIGHTER as it empties, which is a real and significant
   * effect: 1.06 kg of the 2.6 kg is consumable. */
  var O2_GAS_G_PER_L = O2.poisk3.gasMassG / O2.poisk3.usableL;

  var O2_DEFS = [
    { id: 'o2-poisk-3l', name: 'Poisk 3 L oxygen bottle', category: 'o2',
      massKg: O2.poisk3.massFullKg,
      spec: { waterVolumeL: 3, usableL: O2.poisk3.usableL,
              massFullKg: O2.poisk3.massFullKg, massEmptyKg: O2.poisk3.massEmptyKg,
              gasMassG: O2.poisk3.gasMassG, gasGramsPerL: O2_GAS_G_PER_L,
              durationsH: { '1': 12, '2': 6, '3': 4, '4': 3 },
              pressure_bar_published: 320,
              pressure_bar_implied: 240,
              pressure_conflict: 'RECORDED AND NOT USED - see CONFLICTS poisk-3l-pressure-vs-capacity. ' +
                '3 L x 320 bar would be ~960 L at STP; 3 L x 240 bar is 720 L, and only 720 L ' +
                'reproduces all four published durations, so 240 bar is the implied pressure.',
              maxFlowLmin: O2.maxFlowLmin },
      source: 'https://www.mounteverest.net/expguide/oztech.htm' },

    { id: 'o2-poisk-4l', name: 'Poisk 4 L oxygen bottle', category: 'o2',
      /* SOURCED: Poisk publish 3 L and 4 L water volumes, and Seven Summit
       * Treks allocate 5 x 4 L bottles per member on K2.
       * ASSUMPTION G5: capacity, gas mass and empty mass scaled 4/3 from the
       * 3 L bottle, because only the 3 L bottle's numbers are published. */
      massKg: (O2.poisk3.massEmptyKg * 4 / 3) + (O2.poisk3.gasMassG * 4 / 3) / 1000,
      spec: { waterVolumeL: 4,
              usableL: O2.poisk3.usableL * 4 / 3,
              massEmptyKg: O2.poisk3.massEmptyKg * 4 / 3,
              gasMassG: O2.poisk3.gasMassG * 4 / 3,
              gasGramsPerL: O2_GAS_G_PER_L,
              maxFlowLmin: O2.maxFlowLmin,
              mass_status: 'ASSUMPTION G5 - every mass and the capacity are scaled 4/3 from the ' +
                'sourced 3 L figures. Only the 4 L water volume and the SST allocation are sourced.',
              allocation: '5 bottles of this size per member (Seven Summit Treks), plus 2 per ' +
                'high-altitude Sherpa.' },
      note: 'ASSUMPTION: 4 L capacity and masses scaled from the 3 L bottle - not sourced.',
      source: 'http://en.poisk-ltd.com/goods/climbers/climbers_25.html' },

    { id: 'o2-mask-regulator-poisk', name: 'Poisk mask and regulator', category: 'o2',
      /* DERIVED: the complete Poisk system (bottle + regulator + mask) is
       * 3.5 kg and the 3 L bottle is 2.6 kg, so mask plus regulator is 0.9 kg.
       * The dossier records mask_weights_g: null - "Genuine gap" - so this
       * subtraction is the only defensible figure available. */
      massKg: O2.systemMassKg - O2.poisk3.massFullKg,
      spec: { regulatorIncrementLmin: O2.regulatorIncrementLmin,
              maxFlowLmin: O2.maxFlowLmin,
              maskClearIntervalMin: O2.maskClearIntervalMin,
              icingFailureMode: O2.maskIcingNote,
              heritage: 'Climbing masks were originally developed for Russian fighter pilots.',
              hoseHazard: 'Hoses must be routed carefully to avoid crampon damage.',
              mass_status: 'DERIVED: 3.5 kg complete system minus 2.6 kg bottle. Mask and ' +
                'regulator masses are individually unpublished ("Genuine gap").' },
      source: 'https://www.alanarnette.com/2013/08/19/oxygen-on-everest-reviewing-the-options/' },

    { id: 'o2-mask-topout', name: 'TopOut mask (reservoir/economiser design)', category: 'o2',
      massKg: null,
      spec: { design: 'Uses a reservoir so a variable flow is buffered and inhaled as a bolus ' +
                'rather than wasted during exhalation.',
              mass_status: 'No TopOut cylinder or mask weights were sourced.' },
      note: 'GAP: no mass published. massUnknown by design.',
      source: 'https://www.alanarnette.com/2013/08/19/oxygen-on-everest-reviewing-the-options/' }
  ];

  /* ------------------------------------------------------------------ *
   * Food                                                               *
   * ------------------------------------------------------------------ */

  var FOOD = {
    dailyNeedFormula: dv('food.energy_requirements.daily_need_formula',
      'Sea-level basal metabolic rate multiplied by 2.2 to 2.3.'),
    bmrMultiplier: [2.2, 2.3],
    snackingTargetKcalPer2h: dv('food.energy_requirements.snacking_target_kcal_per_2h', [200, 300]),
    metabolicUpliftPct: dv('food.energy_requirements.metabolic_uplift_pct', 10),
    anorexiaAboveM: dv('food.appetite_and_palatability.near_universal_anorexia_above_m', 5000),
    appetiteDeclineOnsetM: dv('food.appetite_and_palatability.appetite_decline_onset_m', [3000, 4000]),
    digestionConstraint: dv('food.appetite_and_palatability.digestion_constraint',
      'At altitude digestion is impaired because blood is prioritised to essential organs.'),
    typicalLossKg: dv('food.weight_loss_on_expedition.typical_loss_kg', [5, 10]),
    /* Genuinely null in the dossier - read directly rather than through dv()
     * so it is not reported as a missing path. There IS no sourced
     * litres-per-day figure and none is invented. */
    hydrationLPerDay: null,
    hydrationNote: dv('food.hydration.note',
      'No sourced litres-per-day figure was obtained. The only sourced hydration datapoint on K2 ' +
      'is that Wilco van Rooijen carried 2 L to the summit in 2008 and finished with blisters on ' +
      'tongue and lips from dehydration.'),
    /* SOURCED, and the only quantitative fuel-budget figure in either dossier:
     * a practitioner allowance of 120 mL of white gas per person per day in
     * summer and 200 mL on a winter expedition. The gear dossier records the
     * gas-per-person-per-day question as unsourced, so this is the independent
     * number the fuel model is validated against in selfTest. */
    whiteGasMlPerPersonPerDaySummer: dp('9_energy_and_hydration.snow_melt_water_production_at_c3_c4.fuel_budget_practitioner_figures.white_gas_ml_per_person_per_day_summer', 120),
    whiteGasMlPerPersonPerDayWinter: dp('9_energy_and_hydration.snow_melt_water_production_at_c3_c4.fuel_budget_practitioner_figures.white_gas_ml_per_person_per_day_winter_expedition', 200),
    fuelBudgetSource: 'https://www.andy-kirkpatrick.com/blog/view/snow-melting-nazi',
    /* SOURCED: the only altitude-specific intake figure located anywhere -
     * summit-day practice is gels and chocolate with "one or one and a half
     * litres of available water". */
    summitDayWaterL: [1, 1.5],
    summitDayWaterSource: 'https://www.mdpi.com/1660-4601/20/4/3186',
    /* SOURCED: measured (doubly labelled water) TEE at extreme altitude. */
    teeKcalPerDay: dp('9_energy_and_hydration.daily_energy_expenditure.doubly_labelled_water_extreme_altitude_kcal_per_day', [3250, 4636]),
    source: 'https://uphillathlete.com/expedition-nutrition-tips'
  };

  var FOOD_DEFS = [
    { id: 'food-freeze-dried-meal', name: 'Freeze-dried meal, 900 kcal portion', category: 'food',
      /* SOURCED: Uphill Athlete recommend 800-1000 kcal portions.
       * ASSUMPTION G7: 0.18 kg dry pouch (5.0 kcal/g). The dossier states
       * plainly that pouch weights were not obtainable, so kcal/g "cannot be
       * computed from this source". */
      massKg: 0.18,
      spec: { kcal: 900, kcalRangeSourced: dv('food.calorie_density.freeze_dried_meal_kcal_per_portion', [800, 1000]),
              kcalPerG: 5.0,
              cooking_constraint: 'At C4 water boils near 75 C, so rehydration degrades and ' +
                'pasta and rice will not cook properly.',
              mass_status: 'ASSUMPTION G7 - pouch weight is explicitly not published.' },
      note: 'ASSUMPTION: 0.18 kg pouch mass - pouch weights not published - not sourced.',
      source: 'https://uphillathlete.com/expedition-nutrition-tips' },

    { id: 'food-macadamia-100g', name: 'Macadamia nuts, 100 g', category: 'food',
      massKg: 0.1,
      spec: { kcal: dv('food.calorie_density.macadamia_nuts_kcal_per_100g', 700),
              kcalPerG: dv('food.calorie_density.macadamia_kcal_per_g', 7.0),
              ceiling_note: 'Pure fat is 9 kcal/g; 7 kcal/g is close to the practical maximum ' +
                            'for real food.' },
      source: 'https://uphillathlete.com/expedition-nutrition-tips' },

    { id: 'food-brazil-100g', name: 'Brazil nuts, 100 g', category: 'food',
      massKg: 0.1,
      spec: { kcal: dv('food.calorie_density.brazil_nuts_kcal_per_100g', 680),
              kcalPerG: dv('food.calorie_density.brazil_kcal_per_g', 6.8) },
      source: 'https://uphillathlete.com/expedition-nutrition-tips' },

    { id: 'food-porridge-serving', name: 'Expedition porridge, one serving', category: 'food',
      massKg: 0.13,   // ASSUMPTION G7: serving mass not published - not sourced
      spec: { kcal: dv('food.calorie_density.expedition_porridge_kcal_per_serving', 650),
              mass_status: 'ASSUMPTION G7 - serving mass not published.' },
      note: 'ASSUMPTION: 0.13 kg serving mass - not sourced.',
      source: 'https://uphillathlete.com/expedition-nutrition-tips' },

    { id: 'food-summit-day-snacks', name: 'Summit-day snacks (bars, gels, cheese, salami)',
      category: 'food', massKg: null,
      spec: { items: dv('food.what_is_eaten_by_camp.on_the_move_and_summit_day.items',
                ['candy bars', 'nuts', 'crackers', 'sports bars', 'sports jelly',
                 'boiled eggs wrapped with salt in a plastic bag', 'salami', 'cheese', 'bread']),
              gap: 'No source publishes a per-camp food ration in grams and kcal for K2.' },
      note: 'GAP: per-camp rations in grams are not published. massUnknown by design.',
      source: 'https://www.mounteverest.net/expguide/food.htm' }
  ];

  /* ------------------------------------------------------------------ *
   * Medical                                                            *
   * ------------------------------------------------------------------ */

  var MED_DOSES = dv('medical.altitude_illness_drug_doses_wms', {
    acetazolamide: { ams_prevention_adult: '125 mg every 12 h', ams_treatment_adult: '250 mg every 12 h' },
    dexamethasone: { ams_treatment_adult: '4 mg every 6 h', hace_treatment_adult: '8 mg once, then 4 mg every 6 h' },
    nifedipine_hape: '30 mg extended-release every 12 h, or 20 mg ER every 8 h',
    descent_guidance: { ams_hace_m: [300, 1000], hape_m: 1000 }
  });

  var MED_DEFS = [
    { id: 'med-acetazolamide', name: 'Acetazolamide, 15 days at treatment dose', category: 'meds',
      massKg: 0.05,   // ASSUMPTION G8: blister-strip mass - not sourced
      spec: { doses: MED_DOSES.acetazolamide,
              kit_requirement: '250 mg breakable tablets (not 500 mg capsules), at least 15 days supply',
              mass_status: 'ASSUMPTION G8 - packaging mass is not published anywhere.' },
      note: 'ASSUMPTION: 0.05 kg packaged mass - not sourced.',
      source: 'https://mountainguides.com/pdf/WMS-Altitude-Guidelines.pdf' },

    { id: 'med-dexamethasone', name: 'Dexamethasone (emergency use)', category: 'meds',
      massKg: 0.03,   // ASSUMPTION G8 - not sourced
      spec: { doses: MED_DOSES.dexamethasone,
              caution: 'Emergency use; serious side effects, not routine for AMS.',
              descent_guidance_m: MED_DOSES.descent_guidance,
              mass_status: 'ASSUMPTION G8.' },
      note: 'ASSUMPTION: 0.03 kg packaged mass - not sourced.',
      source: 'https://mountainguides.com/pdf/WMS-Altitude-Guidelines.pdf' },

    { id: 'med-nifedipine', name: 'Nifedipine ER (HAPE, emergency use)', category: 'meds',
      massKg: 0.03,   // ASSUMPTION G8 - not sourced
      spec: { dose: MED_DOSES.nifedipine_hape,
              alternatives: { tadalafil: '10 mg every 12 h', sildenafil: '50 mg every 8 h' },
              caution: 'Associated with dangerous blood pressure drops.',
              mass_status: 'ASSUMPTION G8.' },
      note: 'ASSUMPTION: 0.03 kg packaged mass - not sourced.',
      source: 'https://mountainguides.com/pdf/WMS-Altitude-Guidelines.pdf' },

    { id: 'med-gamow-bag', name: 'Gamow bag (portable hyperbaric chamber)', category: 'meds',
      massKg: null,
      spec: { operating_pressure_kpa: dv('medical.gamow_bag_portable_hyperbaric.operating_pressure_kpa', [14.0, 29.3]),
              effective_altitude_drop_m: dv('medical.gamow_bag_portable_hyperbaric.effective_altitude_drop_m', [1000, 3000]),
              treatment_increment: '1-hour increments',
              operational_significance: dv('medical.gamow_bag_portable_hyperbaric.operational_significance',
                'A 1000-3000 m effective descent can convert a HACE/HAPE emergency at C2-C3 into ' +
                'a survivable evacuation, but the patient still has to be physically moved down ' +
                'the Abruzzi under their own or others power.'),
              rescueCeilingM: dv('medical.rescue_and_evacuation_reality_pakistan.maximum_operational_ceiling_m', 6300),
              rescueCeilingWinchM: dv('medical.rescue_and_evacuation_reality_pakistan.winch_equipped_ceiling_m', 5000),
              mass_status: 'GENUINE GAP - Wikipedia omits it, Chinook did not render its ' +
                'specification block, TrekSafe was robots-disallowed.' },
      note: 'GAP: mass could not be sourced. massUnknown by design. The 6300 m rescue ceiling ' +
            'is recorded here for the player-facing text but is ENFORCED by K2.Hazard.rescueAvailable.',
      source: 'https://en.wikipedia.org/wiki/Portable_hyperbaric_bag' },

    { id: 'med-kit-general', name: 'General expedition medication kit', category: 'meds',
      massKg: null,
      spec: { contents: dv('medical.expedition_kit_contents', {}),
              gaps: 'This is a guided-client medication list, not an expedition doctor kit. No ' +
                'sourced inventory of airway equipment, IV fluids, splints, wound management, ' +
                'oximeters or quantities was located.' },
      note: 'GAP: no mass. massUnknown by design.',
      source: 'https://www.alpineascents.com/blog/medications-prescriptions-for-mountain-climbing/' }
  ];

  /* ------------------------------------------------------------------ *
   * Communications                                                     *
   * ------------------------------------------------------------------ */

  var COMMS_DEFS = [
    { id: 'comms-inreach-mini-2', name: 'Garmin inReach Mini 2', category: 'comms',
      massKg: null,
      spec: { battery_mah: dv('communications_and_navigation.satellite_devices.0.battery.capacity_mah', 1250),
              operating_temperature_c: dv('communications_and_navigation.satellite_devices.0.operating_temperature_c', [-20, 60]),
              charging_temperature_c: dv('communications_and_navigation.satellite_devices.0.charging_temperature_c', [0, 45]),
              charging_constraint: dv('communications_and_navigation.satellite_devices.0.charging_constraint_significance',
                'Charging is only permitted at 0 C and above, so the device must be warmed inside ' +
                'a suit or bag before it will accept charge, and a solar panel in ambient cold ' +
                'will not charge it.'),
              liIonCapacityAtMinus20Pct: dv('communications_and_navigation.battery_performance_in_cold.li_ion_capacity_at_minus_20c_pct', 50),
              chargingProhibitedBelow0C: true,
              insurance_link: 'The Pakistan helicopter-rescue system expects climbers to carry ' +
                'inReach devices and to maintain a competent home-based support team.',
              mass_status: 'The Garmin specification section fetched does not include weight.' },
      note: 'GAP: mass not published in the located source. massUnknown by design.',
      source: 'https://www8.garmin.com/manuals/webhelp/GUID-802DEF62-EBB2-463C-8C51-C58FB29F89E3/EN-US/GUID-5D201E16-5AA1-4AB7-8BAA-9C5786B518FE.html' },

    { id: 'comms-vhf-radio', name: 'VHF radio (model not published)', category: 'comms',
      massKg: null,
      spec: { provision: 'Madison Mountaineering supply VHF radios for all members as group equipment.',
              gap: 'No model, weight, output power or battery capacity used on K2 could be sourced.' },
      note: 'GENUINE GAP. massUnknown by design.',
      source: 'https://madisonmountaineering.com/expedition/k2/' }
  ];

  /* ------------------------------------------------------------------ *
   * Assemble the catalog                                               *
   * ------------------------------------------------------------------ */

  function buildCategory(defs) {
    var out = [];
    for (var i = 0; i < defs.length; i++) out.push(mkItem(defs[i]));
    return out;
  }

  var CATALOG = {
    tents: buildCategory(TENT_DEFS),
    bags: buildCategory(BAG_DEFS),
    pads: buildCategory(PAD_DEFS),
    suits: buildCategory(SUIT_DEFS),
    boots: buildCategory(BOOT_DEFS),
    hardware: buildCategory(HARDWARE_DEFS),
    stoves: buildCategory(STOVE_DEFS),
    fuel: buildCategory(FUEL_DEFS),
    o2: buildCategory(O2_DEFS),
    food: buildCategory(FOOD_DEFS),
    meds: buildCategory(MED_DEFS),
    comms: buildCategory(COMMS_DEFS)
  };

  var BY_ID = (function () {
    var m = {};
    for (var cat in CATALOG) {
      for (var i = 0; i < CATALOG[cat].length; i++) m[CATALOG[cat][i].id] = CATALOG[cat][i];
    }
    return m;
  })();

  function item(idOrItem) {
    if (!idOrItem) return null;
    if (typeof idOrItem === 'string') return BY_ID[idOrItem] || null;
    if (idOrItem.id && BY_ID[idOrItem.id]) {
      /* An engine-side instance (e.g. a partly used bottle) overrides the
       * catalog entry field by field. */
      var base = BY_ID[idOrItem.id], merged = {}, k;
      for (k in base) merged[k] = base[k];
      for (k in idOrItem) if (idOrItem[k] !== undefined) merged[k] = idOrItem[k];
      return merged;
    }
    return idOrItem;
  }

  function allItems() {
    var out = [];
    for (var cat in CATALOG) out = out.concat(CATALOG[cat]);
    return out;
  }

  /* ------------------------------------------------------------------ *
   * Load carriage                                                      *
   * ------------------------------------------------------------------ */

  /* `items` may be an array of ids, of catalog items, of engine instances, or
   * of {id|item, qty, metres} wrappers. Anything with massUnknown contributes
   * nothing to the total and is reported by loadoutDetail() instead - an
   * invented mass would be worse than a visible gap. */
  function loadoutDetail(items) {
    var massKg = 0, unknown = [], counted = [], conflicted = [];
    if (!items) return { massKg: 0, unknownItems: [], countedItems: [], conflictedItems: [] };
    for (var i = 0; i < items.length; i++) {
      var raw = items[i];
      if (!raw) continue;
      var qty = 1, metres = null, ref = raw;
      if (typeof raw === 'object' && (raw.qty !== undefined || raw.metres !== undefined ||
          raw.item !== undefined)) {
        qty = num(raw.qty, 1);
        metres = num(raw.metres, null);
        ref = raw.item !== undefined ? raw.item : (raw.id !== undefined ? raw.id : raw);
      }
      var it = item(ref);
      if (!it) continue;
      if (it.massUnknown || it.massKg === null) { unknown.push(it.id || it.name); continue; }
      var m = it.massKg * qty;
      if (metres !== null && it.spec && it.spec.perMetre) m = it.massKg * metres;
      massKg += m;
      counted.push({ id: it.id, massKg: m });
      if (it.massConflicted) conflicted.push(it.id);
    }
    return {
      massKg: massKg,
      unknownItems: unknown,
      countedItems: counted,
      conflictedItems: conflicted
    };
  }

  function loadoutMass(items) { return loadoutDetail(items).massKg; }

  /* ------------------------------------------------------------------ *
   * Pandolf (1977) load carriage                                       *
   * ------------------------------------------------------------------ *
   * SOURCED verbatim from gear_research.load_carrying.pandolf_load_carriage_equation:
   *
   *   M = 1.5*W + 2.0*(W+L)*(L/W)^2 + eta*(W+L)*(1.5*V^2 + 0.35*V*G)
   *
   *   M   metabolic rate, W          W  body mass, kg      L  load mass, kg
   *   V   velocity, m/s              G  grade, PERCENT     eta terrain factor
   *
   * ####################################################################
   * # PANDOLF HAS NO ALTITUDE TERM. It was derived on treadmills near   #
   * # sea level. The dossier is explicit: "Above 7000 m, where maximum  #
   * # sustainable metabolic rate is itself severely reduced by hypoxia, #
   * # Pandolf predicts the energy cost of a load but says nothing about #
   * # whether the climber can supply that rate. Using it unmodified to  #
   * # predict ascent rate on K2 is not supported by the sources."       #
   * #                                                                   #
   * # THE SPLIT, which the Engine must respect:                         #
   * #   pandolfWatts()             -> metabolic COST of moving a load   #
   * #   K2.Atmos.maxAscentRateMh() -> achievable SPEED (hypoxic ceiling)#
   * # Cost comes from here, speed comes from there, and the two are     #
   * # combined by the Engine. selfTest asserts that pandolfWatts is     #
   * # bit-identical at 5150 m and 8611 m, because it must be.           #
   * ####################################################################
   *
   * Stated limitations, carried over verbatim: under-predicts for higher loads
   * and speeds, under-predicts in bulky protective clothing (which an 8000 m
   * down suit certainly is), and under-predicts over prolonged periods. So the
   * numbers this returns are, if anything, optimistic. */

  var PANDOLF = {
    baselineCoeff: 1.5,
    loadCoeff: 2.0,
    velCoeff: 1.5,
    gradeCoeff: 0.35,
    equation: dv('load_carrying.pandolf_load_carriage_equation.equation',
      'M = 1.5*W + 2.0*(W+L)*(L/W)^2 + eta*(W+L)*(1.5*V^2 + 0.35*V*G)'),
    sources: dv('load_carrying.pandolf_load_carriage_equation.sources',
      ['https://en.wikipedia.org/wiki/Pandolf_equation',
       'https://ruckauthority.com/guides/pandolf-equation-rucking']),
    altitudeCaveat: dv('load_carrying.pandolf_load_carriage_equation.critical_altitude_caveat',
      'Pandolf contains no altitude or hypoxia term at all.'),
    limitations: dv('load_carrying.pandolf_load_carriage_equation.stated_limitations',
      ['Known to under-predict metabolic rate for higher loads and speeds.',
       'Under-predicts for soldiers in explosive ordnance disposal protective clothing.',
       'Under-predicts over prolonged periods.']),
    santeeNote: dv('load_carrying.pandolf_load_carriage_equation.santee_note',
      "Santee's 2001 correction added a downhill term for negative grades. The exact formula was " +
      'not obtainable from either located source; both reference it without stating it.')
  };

  /* SOURCED terrain factors. Only these five exist in the dossier. */
  var TERRAIN_FACTORS = dv('load_carrying.pandolf_load_carriage_equation.terrain_factors', {
    blacktop_or_treadmill: 1.0,
    dirt_road: 1.1,
    soft_snow_15cm: 2.5,
    soft_snow_25cm: 3.3,
    soft_snow_35cm: 4.1
  });

  /* ASSUMPTION G13: mapping route.json terrain strings onto Pandolf terrain
   * factors. The three soft-snow values and blacktop/dirt ARE sourced; the
   * assignment of a route terrain class to one of them is not, and there is no
   * published Pandolf eta for rock, mixed ground or hard water ice at all.
   * Pandolf is a WALKING model: on House's Chimney (5.6 rock, 88 degrees) it
   * does not apply in any form, and the value below is a placeholder that
   * exists only so the Engine gets a finite number. */
  var ROUTE_TERRAIN_ETA = {
    glacier: TERRAIN_FACTORS.soft_snow_15cm,            // sourced value, assumed mapping
    mixed_snow_scree: TERRAIN_FACTORS.soft_snow_15cm,   // sourced value, assumed mapping
    rock_ledge: TERRAIN_FACTORS.dirt_road,              // sourced value, assumed mapping
    mixed_rock_ice: 1.2,                                // ASSUMPTION G13 - not sourced
    rock_chimney: 1.5,                                  // ASSUMPTION G13 - Pandolf does not apply here at all
    snow_slope: TERRAIN_FACTORS.soft_snow_15cm,         // sourced value, assumed mapping
    snow_ice: TERRAIN_FACTORS.soft_snow_15cm,           // sourced value, assumed mapping
    broad_snow: TERRAIN_FACTORS.soft_snow_25cm,         // sourced value, assumed mapping
    ice_couloir: 1.5,                                   // ASSUMPTION G13 - not sourced
    hard_ice_ledge: 1.5,                                // ASSUMPTION G13 - not sourced
    deep_snow: TERRAIN_FACTORS.soft_snow_35cm           // sourced value, assumed mapping
  };

  /* Soft-snow depth is the one axis the dossier actually resolves, so expose
   * it directly: 15 / 25 / 35 cm -> 2.5 / 3.3 / 4.1, interpolated between. */
  function terrainFactorForSnowDepth(depthCm) {
    return interp([[15, TERRAIN_FACTORS.soft_snow_15cm],
                   [25, TERRAIN_FACTORS.soft_snow_25cm],
                   [35, TERRAIN_FACTORS.soft_snow_35cm]], num(depthCm, 15));
  }

  function terrainFactorFor(terrainName, snowDepthCm) {
    if (typeof snowDepthCm === 'number' && isFinite(snowDepthCm) && snowDepthCm > 0) {
      var snowy = { glacier: 1, mixed_snow_scree: 1, snow_slope: 1, snow_ice: 1,
                    broad_snow: 1, deep_snow: 1 };
      if (snowy[terrainName]) return terrainFactorForSnowDepth(snowDepthCm);
    }
    var v = ROUTE_TERRAIN_ETA[terrainName];
    /* ASSUMPTION G13: unknown terrain string falls back to the sourced
     * dirt-road factor rather than to 1.0, because nothing on the Abruzzi is
     * a treadmill. */
    return num(v, TERRAIN_FACTORS.dirt_road);
  }

  function pandolfWatts(opts) {
    opts = opts || {};
    var W = num(opts.bodyKg, BODY_REF_KG);
    var L = Math.max(0, num(opts.loadKg, 0));
    var V = Math.max(0, num(opts.speedMs, 0));
    var etaT = num(opts.terrainFactor, TERRAIN_FACTORS.soft_snow_15cm);
    /* INTERFACE-OBJECTION (recorded, not acted on): the frozen signature takes
     * `gradeFrac` but Pandolf's G is in percent. Converted here. */
    var gradeFrac = num(opts.gradeFrac, 0);
    var G = gradeFrac * 100;
    /* ASSUMPTION G15: negative grades are clamped to 0. Santee's 2001 downhill
     * correction could not be obtained from either located source, so a
     * descent is charged the same movement cost as level ground - no downhill
     * credit and no eccentric-loading penalty. */
    if (G < 0) G = 0;
    if (W <= 0) return 0;

    var term1 = PANDOLF.baselineCoeff * W;
    var term2 = PANDOLF.loadCoeff * (W + L) * (L / W) * (L / W);
    var term3 = etaT * (W + L) * (PANDOLF.velCoeff * V * V + PANDOLF.gradeCoeff * V * G);
    return term1 + term2 + term3;
  }

  function pandolfDetail(opts) {
    opts = opts || {};
    var W = num(opts.bodyKg, BODY_REF_KG);
    var L = Math.max(0, num(opts.loadKg, 0));
    var V = Math.max(0, num(opts.speedMs, 0));
    var etaT = num(opts.terrainFactor, TERRAIN_FACTORS.soft_snow_15cm);
    var G = Math.max(0, num(opts.gradeFrac, 0) * 100);
    var t1 = PANDOLF.baselineCoeff * W;
    var t2 = W > 0 ? PANDOLF.loadCoeff * (W + L) * (L / W) * (L / W) : 0;
    var t3 = etaT * (W + L) * (PANDOLF.velCoeff * V * V + PANDOLF.gradeCoeff * V * G);
    return {
      baselineW: t1, loadPenaltyW: t2, movementW: t3, totalW: t1 + t2 + t3,
      kcalPerH: wattsToKcalPerH(t1 + t2 + t3),
      gradePct: G, terrainFactor: etaT,
      hasAltitudeTerm: false,
      note: 'Metabolic COST only. Achievable speed comes from K2.Atmos.maxAscentRateMh.'
    };
  }

  /* 1 W sustained for 1 h = 3600 J = 3.6 kJ; 1 kcal = 4.184 kJ.
   * Check against the sourced worked example: 478 W -> 411 kcal/h. */
  function wattsToKcalPerH(watts) { return num(watts, 0) * 3.6 / 4.184; }

  /* SOURCED reference body mass 70 kg, from the physiology dossier's own
   * derived power ceiling at 8611 m (17.8 ml/kg/min x 70 kg = 435 W). */
  var BODY_REF_KG = dp('8_hypothermia_and_heat_balance.metabolic_heat_production.vo2max_derived_power_ceiling_at_8611m.body_mass_kg', 70);

  /* Route-mean grade, in percent, computed from route.json at load time:
   * sum of vertical gain over sum of horizontal run, where each segment's
   * horizontal run is sqrt(length^2 - dz^2) from its published path length. */
  var ROUTE_GRADE_PCT = (function () {
    var segs = (K2.DATA && K2.DATA.route && K2.DATA.route.segments) || null;
    if (segs && segs.length) {
      var dz = 0, dx = 0;
      for (var i = 0; i < segs.length; i++) {
        var s = segs[i];
        var rise = num(s.alt_to, 0) - num(s.alt_from, 0);
        var len = num(s.length_m, 0);
        var run = (len > Math.abs(rise)) ? Math.sqrt(len * len - rise * rise) : 0;
        dz += rise; dx += run;
      }
      if (dx > 0) return 100 * dz / dx;
    }
    /* Fallback: SPEC totals, 3461 m vertical over 7412 m of path. */
    var v = 3461, p = 7412;
    return 100 * v / Math.sqrt(p * p - v * v);
  })();

  /* Solve Pandolf for velocity at a given available metabolic power.
   *   term3 = eta*(W+L)*(1.5*V^2 + 0.35*V*G) = M - term1 - term2
   * so with X = (M - term1 - term2)/(eta*(W+L)):
   *   1.5*V^2 + 0.35*G*V - X = 0
   *   V = (-0.35*G + sqrt((0.35*G)^2 + 6*X)) / 3
   * Returns 0 when there is no power left over for movement. */
  function pandolfSpeedMs(opts) {
    opts = opts || {};
    var W = num(opts.bodyKg, BODY_REF_KG);
    var L = Math.max(0, num(opts.loadKg, 0));
    var M = num(opts.wattsAvailable, 0);
    var etaT = num(opts.terrainFactor, TERRAIN_FACTORS.soft_snow_15cm);
    var G = Math.max(0, num(opts.gradeFrac, 0) * 100);
    if (W <= 0 || etaT <= 0) return 0;
    var t1 = PANDOLF.baselineCoeff * W;
    var t2 = PANDOLF.loadCoeff * (W + L) * (L / W) * (L / W);
    var X = (M - t1 - t2) / (etaT * (W + L));
    if (!(X > 0)) return 0;
    var b = PANDOLF.gradeCoeff * G;
    var disc = b * b + 4 * PANDOLF.velCoeff * X;
    if (!(disc > 0)) return 0;
    return (-b + Math.sqrt(disc)) / (2 * PANDOLF.velCoeff);
  }

  /* ------------------------------------------------------------------ *
   * speedPenaltyFromLoad - A MODEL, NOT A MEASUREMENT (ASSUMPTION G14) *
   * ------------------------------------------------------------------ *
   * The dossier records:
   *   pack_weight_vs_vertical_speed.published_relationship: null
   *   "Pandolf ... can be algebraically inverted to solve for V at a fixed M,
   *    but no source located does this or validates it above 5000 m. Any such
   *    relationship in the simulation must be labelled as a model, not as a
   *    documented measurement."
   * This is that label. The construction:
   *   - hold metabolic rate constant at 478 W, which is Pandolf's OWN sourced
   *     worked-example total, so at least the operating point is not invented;
   *   - grade = the route-mean grade computed from route.json;
   *   - terrain factor = 2.5, the sourced soft-snow-15cm value;
   *   - invert Pandolf for velocity with and without the load and take the ratio.
   * Everything in the construction is sourced; holding M constant is the model.
   *
   * WARNING TO THE ENGINE: K2.Atmos.maxAscentRateMh already applies its own
   * load term (its assumption A3b, the mechanics ratio W/(W+L)). Applying both
   * that and this multiplier would double-count the load. Use one. */
  var PANDOLF_REF_WATTS = dv('load_carrying.pandolf_load_carriage_equation.worked_example.total_w', 478);

  function speedPenaltyFromLoad(loadKg, bodyKg) {
    var W = num(bodyKg, BODY_REF_KG);
    var L = Math.max(0, num(loadKg, 0));
    if (W <= 0) return 0;
    var common = {
      bodyKg: W,
      wattsAvailable: PANDOLF_REF_WATTS,
      gradeFrac: ROUTE_GRADE_PCT / 100,
      terrainFactor: TERRAIN_FACTORS.soft_snow_15cm
    };
    var v0 = pandolfSpeedMs({ bodyKg: W, loadKg: 0, wattsAvailable: common.wattsAvailable,
                              gradeFrac: common.gradeFrac, terrainFactor: common.terrainFactor });
    if (!(v0 > 0)) return 0;
    var vL = pandolfSpeedMs({ bodyKg: W, loadKg: L, wattsAvailable: common.wattsAvailable,
                              gradeFrac: common.gradeFrac, terrainFactor: common.terrainFactor });
    return clamp01(vL / v0);
  }

  /* ------------------------------------------------------------------ *
   * Water: boiling point, melt energy, fuel                            *
   * ------------------------------------------------------------------ */

  /* SOURCED thermodynamic constants (gear_research.stoves_and_fuel.snow_melting_physics).
   * The dossier is honest that these are textbook constants it did not fetch
   * from a located page, so they are treated as textbook values rather than as
   * claims with a URL:
   *   latent heat of fusion of water   334   kJ/kg  (333.55 more precisely)
   *   specific heat of ice             2.1   kJ/kg/K
   *   specific heat of water           4.186 kJ/kg/K
   * The brief's 2.09 and 4.18 are the same constants to three figures; using
   * the dossier's 2.1 / 4.186 reproduces its worked totals exactly, which is
   * the check that matters. */
  var THERMO = {
    latentFusionKjPerKg: dv('stoves_and_fuel.snow_melting_physics.latent_heat_of_fusion_of_water_kj_per_kg', 334),
    cIceKjPerKgK: dv('stoves_and_fuel.snow_melting_physics.specific_heat_of_ice_kj_per_kg_k', 2.1),
    cWaterKjPerKgK: dv('stoves_and_fuel.snow_melting_physics.specific_heat_of_water_kj_per_kg_k', 4.186),
    /* SOURCED assumption stated by the dossier itself: 1 L of water = 1 kg. */
    kgPerLitre: 1.0
  };

  /* SOURCED altitude-depressed boiling points, engineeringtoolbox, read out of
   * the dossier table at runtime. Keys are of the form "7620m".
   * https://www.engineeringtoolbox.com/boiling-points-water-altitude-d_1344.html */
  var BOIL_TABLE = (function () {
    var tbl = dv('stoves_and_fuel.snow_melting_physics.altitude_depressed_boiling_points_c', {
      '5486m': 81.8, '5639m': 81.3, '6020m': 80.2, '6096m': 79.9, '6706m': 78.1,
      '7010m': 77.2, '7163m': 76.8, '7315m': 76.3, '7468m': 75.9, '7620m': 75.4,
      '7772m': 75.0, '7925m': 74.5, '8077m': 74.1, '8230m': 73.7, '8534m': 72.8,
      '8687m': 72.4
    });
    var rows = [];
    /* Textbook anchor at sea level: water boils at 100 C at 1 atm. Needed
     * because the sourced table starts at 5486 m and the sim's fuel model is
     * validated against a 150 m and a 3048 m datapoint. Linear interpolation
     * between 0 m and 5486 m gives 89.9 C at 3048 m against a real value of
     * about 90 C, so the error this introduces is a tenth of a degree. */
    rows.push([0, 100]);
    for (var k in tbl) {
      var m = /^(\d+)m$/.exec(k);
      if (m) rows.push([parseFloat(m[1]), tbl[k]]);
    }
    rows.sort(function (a, b) { return a[0] - b[0]; });
    return rows;
  })();

  function boilingPointC(altM) {
    return interp(BOIL_TABLE, num(altM, 0));
  }

  /* SOURCED consequence, verbatim: "At C4 water boils around 75 C. Rehydrating
   * freeze-dried food and killing pathogens both degrade; boiling is no longer
   * a sterilisation guarantee and pasta/rice will not cook properly."
   * ASSUMPTION G16: the boolean is qualitative. No time-temperature
   * pasteurisation threshold appears anywhere in the dossiers, so this reports
   * "not a guarantee below 100 C" and hands the player the sourced sentence
   * rather than inventing a kill-curve. */
  function waterTreatment(altM) {
    var bp = boilingPointC(altM);
    return {
      boilingPointC: bp,
      sterilisationGuaranteed: bp >= 100,
      cookingDegraded: bp < 100,
      playerText: 'Water boils at ' + bp.toFixed(1) + ' C here. Boiling is no longer a ' +
        'sterilisation guarantee, and pasta or rice will not cook properly.',
      sourcedConsequence: dv('stoves_and_fuel.snow_melting_physics.altitude_depressed_boiling_points_c.cooking_consequence',
        'At C4 water boils around 75 C. Rehydrating freeze-dried food and killing pathogens both ' +
        'degrade; boiling is no longer a sterilisation guarantee and pasta/rice will not cook properly.'),
      thresholdStatus: 'ASSUMPTION G16 - qualitative. No time-temperature threshold is sourced.',
      source: 'https://www.engineeringtoolbox.com/boiling-points-water-altitude-d_1344.html'
    };
  }

  /* Energy to turn snow at snowTempC into water at the local boiling point,
   * DERIVED FROM FIRST PRINCIPLES in three steps:
   *   1. warm the ice to 0 C          cIce   * (0 - snowTempC)
   *   2. melt it                      latent heat of fusion
   *   3. heat the water to boiling    cWater * (boilingPointC(altM) - 0)
   * Melting dominates and cannot be economised around: of the ~700 kJ/L,
   * 334 kJ (48 %) is the phase change alone. Dropping the target from boiling
   * to 60 C saves only about 10 %.
   *
   * If snowTempC >= 0 the input is liquid water, so steps 1 and 2 are skipped -
   * that is what makes the model reproduce the sourced (counterintuitive)
   * result that boiling water takes LESS fuel at 3048 m than at 150 m. */
  function snowMeltKjDetail(litres, snowTempC, altM, opts) {
    opts = opts || {};
    var kg = Math.max(0, num(litres, 0)) * THERMO.kgPerLitre;
    var tSnow = num(snowTempC, -20);
    var bp = boilingPointC(altM);
    var target = num(opts.targetTempC, bp);
    if (target > bp) target = bp;             // cannot exceed the local boiling point
    var warmIce = 0, melt = 0;
    if (tSnow < 0) {
      warmIce = THERMO.cIceKjPerKgK * (0 - tSnow) * kg;
      melt = THERMO.latentFusionKjPerKg * kg;
    }
    var startWater = tSnow < 0 ? 0 : tSnow;
    var heatWater = THERMO.cWaterKjPerKgK * Math.max(0, target - startWater) * kg;
    var total = warmIce + melt + heatWater;
    return {
      totalKj: total,
      warmIceKj: warmIce,
      latentKj: melt,
      heatWaterKj: heatWater,
      latentFraction: total > 0 ? melt / total : 0,
      boilingPointC: bp,
      targetTempC: target
    };
  }

  function snowMeltKj(litres, snowTempC, altM) {
    return snowMeltKjDetail(litres, snowTempC, altM).totalKj;
  }

  /* Stove thermal efficiency, BACK-DERIVED (ASSUMPTION G4).
   * The dossier states: "No source located gives a field thermal efficiency
   * for the Reactor at altitude, so kJ cannot be converted to grams of gas
   * from first principles here."  The one measurement available is 7.1 g of
   * gas for a 0.5 L boil (OutdoorGearLab, altitude unstated, from liquid
   * water). Inverting it needs two invented inputs - a 10 C start temperature
   * and a 100 C boiling point - plus the invented 46 MJ/kg heating value:
   *   energy needed = 0.5 kg * 4.186 * (100 - 10)  = 188.4 kJ
   *   energy burnt  = 7.1 g * 46 kJ/g              = 326.6 kJ
   *   eta                                          = 0.577
   * NOT modelled at all: any altitude, wind or pot-lid effect on efficiency.
   * None is published, and inventing one would push a made-up number straight
   * into the player's fuel budget. */
  var STOVE_CAL = {
    litres: 0.5,
    fuelG: dv('stoves_and_fuel.stoves.0.fuel_per_0_5l_boil_g', 7.1),
    startTempC: 10,        // ASSUMPTION G4 - not stated by the reviewer
    boilTempC: 100,        // ASSUMPTION G4 - review altitude not stated; taken as sea level
    lhvKjPerG: FUEL_LHV_KJ_PER_G
  };

  var STOVE_EFFICIENCY = (function () {
    var needKj = STOVE_CAL.litres * THERMO.kgPerLitre * THERMO.cWaterKjPerKgK *
                 (STOVE_CAL.boilTempC - STOVE_CAL.startTempC);
    var burntKj = STOVE_CAL.fuelG * STOVE_CAL.lhvKjPerG;
    return burntKj > 0 ? needKj / burntKj : 0.5;
  })();

  function stoveEfficiency(stoveId) {
    var st = item(stoveId);
    /* Only the Reactor has a measurement. ASSUMPTION G4: every other stove is
     * given the same efficiency, because assigning a different number to an
     * unmeasured stove would be an invention on top of an invention. */
    if (st && st.spec && st.spec.efficiency) return st.spec.efficiency;
    return STOVE_EFFICIENCY;
  }

  function fuelGramsForWater(litres, altM, snowTempC, stoveId) {
    var e = snowMeltKjDetail(litres, snowTempC, altM);
    var eff = stoveEfficiency(stoveId);
    if (!(eff > 0)) return 0;
    return e.totalKj / (eff * FUEL_LHV_KJ_PER_G);
  }

  function fuelDetail(litres, altM, snowTempC, stoveId) {
    var e = snowMeltKjDetail(litres, snowTempC, altM);
    var grams = fuelGramsForWater(litres, altM, snowTempC, stoveId);
    return {
      energyKj: e.totalKj,
      latentKj: e.latentKj,
      latentFraction: e.latentFraction,
      boilingPointC: e.boilingPointC,
      fuelGrams: grams,
      stoveEfficiency: stoveEfficiency(stoveId),
      efficiencyStatus: 'ASSUMPTION G4 - back-derived from one measurement; no field ' +
        'efficiency at altitude is published.',
      lowAltitudeReference: 'The sourced Reactor figure is about 14.2 g per litre of LIQUID ' +
        'water at low altitude. Melting snow at C4 costs roughly twice that, because the latent ' +
        'heat of fusion is 334 of the ~690 kJ and no stove can economise around it.'
    };
  }

  /* ------------------------------------------------------------------ *
   * stoveWorks - CHEMISTRY, NOT A RELIABILITY ROLL                     *
   * ------------------------------------------------------------------ *
   * A fuel component cannot vaporise below its boiling point. Propane boils at
   * -42 C and isobutane at -12 C (both SOURCED). Below -12 C the 80 %
   * isobutane fraction of an IsoPro canister stops contributing meaningful
   * vapour pressure, and the dossier calls this "the dominant failure mode for
   * canister stoves" at C2-C4 ambient temperatures on K2.
   *
   * No rng is consulted here, ever. A cold canister does not light because of
   * physics, not because of a dice roll.
   *
   * The nuance, recorded rather than glossed: a FRESH 80/20 canister still has
   * propane above its own boiling point down to -42 C, so in reality it lights
   * weakly and then fails as the propane preferentially burns off, leaving an
   * isobutane-rich residue. The dossier documents that mechanism qualitatively
   * and says explicitly that MSR "publishes no quantified performance-loss
   * figure" and "no numeric threshold". So the isobutane boiling point is used
   * as the hard threshold - the conservative reading, and the one the physics
   * summary calls for - while partialPropaneVapour flags the window in which a
   * brand-new canister might still light. The Engine should pass the FUEL
   * temperature, not the ambient temperature: warming a canister inside a suit
   * or a sleeping bag is exactly how this is beaten in the field.
   *
   * Liquid fuel is pump-pressurised and so is not limited by vapour pressure
   * at all. The dossier records that the physical argument is standard but that
   * no source it located states a crossover temperature, so no temperature
   * limit is applied to liquid fuel. */
  function stoveWorksDetail(fuelId, tempC) {
    var f = item(fuelId);
    var t = num(tempC, 0);
    var type = (f && f.spec && f.spec.fuelType) || 'canister';
    if (type === 'liquid') {
      return {
        works: true, fuelType: 'liquid', tempC: t,
        reason: 'Liquid fuel is pressurised by a pump, not by its own vapour pressure, so it is ' +
                'not defeated by cold.',
        limitStatus: 'No crossover temperature is published in any located source, so no ' +
                     'temperature limit is applied.',
        partialPropaneVapour: false,
        thresholdC: null
      };
    }
    var isoFrac = num(f && f.spec && f.spec.isobutaneFrac, 0.80);
    var propFrac = num(f && f.spec && f.spec.propaneFrac, 0.20);
    var works = t >= FUEL_BP_C.isobutane;
    var out = {
      works: works,
      fuelType: 'canister',
      tempC: t,
      thresholdC: FUEL_BP_C.isobutane,
      boilingPointsC: FUEL_BP_C,
      blendIsobutaneFrac: isoFrac,
      blendPropaneFrac: propFrac,
      partialPropaneVapour: (!works && t >= FUEL_BP_C.propane),
      reason: works
        ? 'Both components are above their boiling points, so the canister vaporises normally.'
        : (t >= FUEL_BP_C.propane
            ? 'Below ' + FUEL_BP_C.isobutane + ' C the isobutane fraction (' +
              Math.round(isoFrac * 100) + ' % of the blend) cannot vaporise. A brand-new canister ' +
              'still holds propane vapour down to ' + FUEL_BP_C.propane + ' C, but it burns off ' +
              'preferentially and leaves an isobutane-rich residue that will not light.'
            : 'Below ' + FUEL_BP_C.propane + ' C neither propane nor isobutane can vaporise. ' +
              'The canister is inert.'),
      sourcedMechanism: dv('stoves_and_fuel.fuel_chemistry_and_cold_performance.physical_consequence',
        'A fuel component cannot vaporise below its boiling point.'),
      quantifiedPenaltyStatus: 'MSR publishes no quantified performance-loss figure and no ' +
        'numeric lowest-usable temperature, so no partial-power curve is modelled.',
      fieldCountermeasure: 'Warm the canister against the body or in a sleeping bag. Pass the ' +
        'FUEL temperature to this function, not the ambient temperature.',
      source: 'https://cascadedesigns.com/blogs/msr-gear-guides/ins-outs-canister-fuels'
    };
    return out;
  }

  function stoveWorks(fuelId, tempC) { return stoveWorksDetail(fuelId, tempC).works; }

  /* ------------------------------------------------------------------ *
   * Oxygen use                                                         *
   * ------------------------------------------------------------------ */

  function o2BottleUsableL(bottleId) {
    var b = item(bottleId);
    if (b && b.spec && typeof b.spec.usableL === 'number') return b.spec.usableL;
    return O2.poisk3.usableL;
  }

  /* SOURCED: 720 L at 1 / 2 / 3 / 4 L/min gives 12 / 6 / 4 / 3 h exactly.
   * Flow above 4 L/min is not offered: the ceiling is a published safety limit
   * (oxygen toxicity), not a balance knob, so it is clamped and flagged. */
  function o2BottleHours(bottleId, flowLmin) {
    var flow = num(flowLmin, 0);
    if (flow <= 0) return Infinity;
    if (flow > O2.maxFlowLmin) flow = O2.maxFlowLmin;
    return o2BottleUsableL(bottleId) / flow / 60;
  }

  /* A bottle gets LIGHTER as it empties: 1060 g of the 2.6 kg is consumable
   * gas, which is 41 % of the mass of a full bottle. */
  function o2BottleMassKg(bottleId, litresLeft) {
    var b = item(bottleId);
    var emptyKg = num(b && b.spec && b.spec.massEmptyKg, O2.poisk3.massEmptyKg);
    var gPerL = num(b && b.spec && b.spec.gasGramsPerL, O2_GAS_G_PER_L);
    var usable = o2BottleUsableL(bottleId);
    var left = clamp(num(litresLeft, usable), 0, usable);
    return emptyKg + (left * gPerL) / 1000;
  }

  /* `bottle` is an engine instance: {id, litresLeft}. Never mutated - a new
   * object is returned and the Engine applies it. */
  function o2Consume(bottle, flowLmin, dtH) {
    var id = (bottle && bottle.id) || 'o2-poisk-3l';
    var usable = o2BottleUsableL(id);
    var left = clamp(num(bottle && bottle.litresLeft, usable), 0, usable);
    var requested = num(flowLmin, 0);
    var flow = Math.max(0, requested);
    var clamped = false;
    if (flow > O2.maxFlowLmin) { flow = O2.maxFlowLmin; clamped = true; }
    var dt = Math.max(0, num(dtH, 0));
    var wanted = flow * 60 * dt;
    var used = Math.min(left, wanted);
    var newLeft = left - used;
    return {
      id: id,
      litresLeft: newLeft,
      litresUsed: used,
      litresShort: wanted - used,
      empty: newLeft <= 0,
      ranOutDuringStep: (wanted > used),
      massKg: o2BottleMassKg(id, newLeft),
      flowLmin: flow,
      flowRequestedLmin: requested,
      flowClampedToCeiling: clamped,
      hoursRemaining: flow > 0 ? newLeft / flow / 60 : Infinity,
      maskClearIntervalMin: O2.maskClearIntervalMin,
      maskClearsDue: dt * 60 / O2.maskClearIntervalMin,
      toxicityCeilingLmin: O2.maxFlowLmin,
      toxicityNote: clamped ? O2.toxicityCeilingNote : null
    };
  }

  function o2LoadoutMassKg(bottles) {
    var total = 0;
    if (!bottles) return 0;
    for (var i = 0; i < bottles.length; i++) {
      var b = bottles[i];
      if (!b) continue;
      total += o2BottleMassKg(b.id || 'o2-poisk-3l', b.litresLeft);
    }
    return total;
  }

  /* ------------------------------------------------------------------ *
   * Insulation                                                         *
   * ------------------------------------------------------------------ */

  /* SOURCED: 1 clo = 0.155 m2K/W; ensemble clo is additive; down insulation is
   * 1.68 clo dry and "near zero" wet; PrimaLoft Gold retains 97-98 % of its clo
   * when wet. The dossier records 8000m_suit_clo as null and instructs deriving
   * rather than assuming - see ASSUMPTION G9 on the suit item. */
  var CLO = {
    oneCloM2KPerW: dp('8_hypothermia_and_heat_balance.clothing_insulation.clo_definition.one_clo_m2K_per_W', 0.155),
    downDryClo: dp('8_hypothermia_and_heat_balance.clothing_insulation.measured_component_values.down_insulation_dry_clo', 1.68),
    downWetClo: 'near zero',
    primaloftWetRetentionPct: dp('8_hypothermia_and_heat_balance.clothing_insulation.measured_component_values.primaloft_gold_pct_clo_retained_when_wet', [97, 98]),
    coverallsClo: dp('8_hypothermia_and_heat_balance.clothing_insulation.measured_component_values.highly_insulating_coveralls_clo', [1.03, 1.13]),
    parkaClo: dp('8_hypothermia_and_heat_balance.clothing_insulation.measured_component_values.parka_clo', 0.7),
    additivity: dp('8_hypothermia_and_heat_balance.clothing_insulation.additivity',
      'An ensemble clo value is obtained by summing the clo values of the individual garments worn.'),
    /* SOURCED: the dossier's own statement that a realistic 8000 m ensemble is
     * "on the order of 3-5 clo". Used only as a selfTest sanity band. */
    realisticEnsembleBand: [3, 5],
    sources: ['https://www.engineeringtoolbox.com/clo-clothing-thermal-insulation-d_732.html',
              'https://soldiersystems.net/2021/08/21/arctic-environment-why-the-insulation-in-your-clothing-system-is-critical-to-mission-success/']
  };

  /* ASSUMPTION (unlabelled elsewhere): an item with no published wet-retention
   * figure retains half its clo when saturated. Down (0) and PrimaLoft (0.975)
   * ARE sourced; anything else is this fallback. */
  var DEFAULT_WET_RETENTION = 0.5;

  function insulationCloDetail(loadout, wetFrac, opts) {
    opts = opts || {};
    var wet = clamp01(num(wetFrac, 0));
    var loft = clamp01(num(opts.downLoftFactor, 1));
    var total = 0, parts = [];
    if (loadout) {
      for (var i = 0; i < loadout.length; i++) {
        var it = item(loadout[i] && loadout[i].item !== undefined ? loadout[i].item : loadout[i]);
        if (!it || !(it.cloDry > 0)) continue;
        var ret = (it.wetRetention === null || it.wetRetention === undefined)
          ? DEFAULT_WET_RETENTION : it.wetRetention;
        /* Linear in wetFrac between dry clo and the sourced wet retention. */
        var eff = it.cloDry * ((1 - wet) + wet * ret);
        /* Down items also lose loft to accumulated expedition moisture. */
        if (ret === 0) eff *= loft;
        total += eff;
        parts.push({ id: it.id, cloDry: it.cloDry, cloEffective: eff, wetRetention: ret });
      }
    }
    return {
      clo: total,
      parts: parts,
      wetFrac: wet,
      downLoftFactor: loft,
      additivity: CLO.additivity,
      realisticEnsembleBand: CLO.realisticEnsembleBand
    };
  }

  function insulationClo(loadout, wetFrac) {
    return insulationCloDetail(loadout, wetFrac).clo;
  }

  /* SOURCED: R-values of stacked pads add, provided there is no complete air
   * gap between them (ASTM F3340). Snow baseline is R >= 4.8; the sourced
   * two-pad practice is closed-cell foam (R 2) under an air pad (R 4) for
   * about R 6, "enough for most glacier conditions", and a foam pad is carried
   * for puncture-proof redundancy as much as for warmth. */
  var PAD_SNOW_BASELINE_R = dv('sleep_systems.pad_r_value_physics.snow_camping_thresholds.baseline_r_for_snow', 4.8);

  function padDetail(pads) {
    var total = 0, n = 0, ids = [];
    if (pads) {
      for (var i = 0; i < pads.length; i++) {
        var p = item(pads[i]);
        if (!p) continue;
        var r = num(p.rValue, null);
        if (r === null) continue;
        total += r; n++; ids.push(p.id);
      }
    }
    return {
      rValue: total,
      padCount: n,
      ids: ids,
      snowBaselineR: PAD_SNOW_BASELINE_R,
      meetsSnowBaseline: total >= PAD_SNOW_BASELINE_R,
      twoPadPractice: 'Closed-cell foam (R 2) under an air pad (R 4) gives about R 6. Two pads ' +
        'are standard on snow: foam for puncture-proof redundancy plus an inflatable for warmth.',
      quantifiedHeatLossStatus: 'NOT MODELLED HERE. The dossier records that no source gives a ' +
        'watts-per-square-metre heat loss as a function of pad R-value against snow. ' +
        'K2.Atmos.heatBalanceW converts R-value to clo and owns that step.',
      standard: 'ASTM F3340',
      source: 'https://sectionhiker.com/new-sleeping-pad-r-value-standard-astm-ff3340/'
    };
  }

  function padRValue(pads) { return padDetail(pads).rValue; }

  /* ------------------------------------------------------------------ *
   * Down loft degradation - RATE IS AN ASSUMPTION (G12)                *
   * ------------------------------------------------------------------ *
   * SOURCED, qualitatively and only qualitatively:
   *   - "Moisture, not temperature, is what limits down bag performance on a
   *     long expedition."
   *   - Hydrophobic treatments only delay absorption; once saturated, treated
   *     down behaves like untreated down and performance drops sharply.
   *   - A clean dry bag lofts higher than a dirty one.
   *   - Whittaker "explicitly does not publish progressive loft-loss-per-day data".
   * The one on-point study - "Moisture accumulation in sleeping bags at -7 C
   * and -20 C in relation to cover material and method of use", PubMed
   * 15513717 - was unreachable: both PubMed and ResearchGate blocked automated
   * retrieval behind reCAPTCHA / HTTP 429. No gram-per-night figure and no
   * insulation-loss percentage could be extracted.
   *
   * So BOTH numbers below are invented, and the direction is the only thing
   * that is sourced:
   *   ASSUMPTION G12a  30 g of moisture enters the bag per night slept.
   *   ASSUMPTION G12b  loft factor = 1 - 0.5 * (moisture mass / down fill mass),
   *                    floored at 0.35.
   * With the Bison's sourced 1.191 kg of down that gives a loft factor of about
   * 0.62 after 30 nights, which is severe but not fatal - the K2 record's
   * documented failure mode is dehydration and lack of shelter, not measured
   * loft collapse, and the model should not invent a death mechanism the
   * sources do not support. */
  var LOFT = {
    moistureGPerNight: 30,          // ASSUMPTION G12a - not sourced
    lossPerMassRatio: 0.5,          // ASSUMPTION G12b - not sourced
    floorFactor: 0.35,              // ASSUMPTION G12b - not sourced
    studyUnreachable: 'https://pubmed.ncbi.nlm.nih.gov/15513717/',
    qualitativeSource: 'https://www.whittakermountaineering.com/blogs/whittaker-mountaineering-blog/guide-to-sleep-systems'
  };

  function moistureAccumKg(nightsSlept, opts) {
    opts = opts || {};
    var gPerNight = num(opts.moistureGPerNight, LOFT.moistureGPerNight);
    var dryOutNights = Math.max(0, num(opts.dryOutNights, 0));
    /* ASSUMPTION G12a: a night spent drying the bag (sun at Base Camp) removes
     * one night's accumulation. Not sourced; the direction is. */
    var net = Math.max(0, num(nightsSlept, 0) - dryOutNights);
    return net * gPerNight / 1000;
  }

  function downLoftFactor(moistureKg, downFillKg) {
    var fill = num(downFillKg, num(walk(BY_ID['bag-wm-bison-40'], 'spec.down_fill_kg'), 1.191));
    if (!(fill > 0)) return 1;
    var ratio = Math.max(0, num(moistureKg, 0)) / fill;
    return clamp(1 - LOFT.lossPerMassRatio * ratio, LOFT.floorFactor, 1);
  }

  /* ------------------------------------------------------------------ *
   * Shelter                                                            *
   * ------------------------------------------------------------------ */

  /* SOURCED snow-cave figures (Wikipedia, snow cave):
   *   interior 0 C or warmer with -40 C outside  -> a 40 K delta
   *   3-4 h to construct, for a 2-3 person cave
   *   1.2-1.5 m of snow depth required
   *   0.30 m minimum wall/roof thickness
   *   diggers rotate at about 5-minute intervals inside the cave
   *   the ceiling glazes with exhaled moisture and must be scraped each night
   *     or ventilation closes and suffocation risk rises
   *   keep a ski-pole air hole as backup against the entrance drifting shut
   * This is the correct answer to a lost or destroyed tent, and the sourced
   * 40 K delta is what makes it a genuinely viable strategy rather than a
   * consolation prize: at a -40 C ambient it is a 0 C shelter, which is warmer
   * than any tent this module can honestly claim. */
  var SNOW_CAVE = {
    insideTempC: dv('shelter.snow_shelters.snow_cave.interior_temperature_c', 0),
    deltaTC: dv('shelter.snow_shelters.snow_cave.delta_t_c_max_documented', 40),
    constructionHours: dv('shelter.snow_shelters.snow_cave.construction_time_hours', [3, 4]),
    constructionBasis: dv('shelter.snow_shelters.snow_cave.construction_time_basis',
      'For a 2-3 person cave.'),
    snowDepthRequiredM: dv('shelter.snow_shelters.snow_cave.snow_depth_required_m', [1.2, 1.5]),
    roofThicknessMinM: dv('shelter.snow_shelters.snow_cave.wall_roof_thickness_m_min', 0.3),
    diggerRotationMin: 5,
    ceilingScrapeIntervalH: 24,
    hazards: dv('shelter.snow_shelters.snow_cave.hazards', [
      'Ice crust forms on the ceiling from exhaled moisture, cutting ventilation and raising ' +
      'suffocation risk; scrape a thin layer off the ceiling each night.',
      'Entrance drifting shut; keep a ski-pole air hole as backup.'
    ]),
    source: 'https://en.wikipedia.org/wiki/Snow_cave'
  };

  function snowCave(opts) {
    opts = opts || {};
    var n = Math.max(0, Math.floor(num(opts.diggerCount, 2)));
    var depth = num(opts.snowDepthM, 0);
    var lo = SNOW_CAVE.constructionHours[0], hi = SNOW_CAVE.constructionHours[1];
    var minDepth = SNOW_CAVE.snowDepthRequiredM[0];

    /* Sourced band mapped onto the sourced party size: 4 h with 2 diggers,
     * 3 h with 3. ASSUMPTION G11: outside 2-3 diggers, scale by person-hours
     * from the 2-digger point (8 person-hours), and refuse 0 diggers. */
    var hours;
    if (n <= 0) hours = Infinity;
    else if (n === 1) hours = hi * 2;                 // ASSUMPTION G11
    else if (n === 2) hours = hi;                     // SOURCED upper end of 3-4 h
    else if (n === 3) hours = lo;                     // SOURCED lower end of 3-4 h
    else hours = (hi * 2) / n;                        // ASSUMPTION G11

    var viable = depth >= minDepth && n >= 1;
    return {
      hoursToDig: hours,
      insideTempDeltaC: SNOW_CAVE.deltaTC,
      viable: viable,
      why: viable ? null : (n < 1
        ? 'Nobody to dig.'
        : 'Snow depth ' + depth.toFixed(2) + ' m is below the ' + minDepth +
          ' m minimum needed to excavate a cave.'),
      snowDepthRequiredM: SNOW_CAVE.snowDepthRequiredM,
      roofThicknessMinM: SNOW_CAVE.roofThicknessMinM,
      diggerRotationMin: SNOW_CAVE.diggerRotationMin,
      ceilingScrapeIntervalH: SNOW_CAVE.ceilingScrapeIntervalH,
      hazards: SNOW_CAVE.hazards,
      /* The same COST vs CAPACITY split as Pandolf: these are sea-level-ish
       * digging times from a general mountaineering source with no altitude
       * term. Above 8000 m the Engine must charge the effort through
       * pandolfWatts / Atmos's power ceiling; no hypoxic digging-rate penalty
       * is invented here because none is published. */
      altitudeCaveat: 'Digging time carries no altitude term. Charge the effort through ' +
        'pandolfWatts and the Atmos power ceiling; do not treat these hours as achievable ' +
        'above 8000 m without doing so.',
      source: SNOW_CAVE.source
    };
  }

  /* ASSUMPTION G10, in full. Nothing numeric is published anywhere in the
   * dossiers about the inside-air temperature of an expedition tent, or about
   * how much wind a pitched tent keeps off its occupants. The snow cave's 40 K
   * is sourced; every tent number below is invented:
   *   double-wall  +8 K over ambient at two occupants
   *   single-wall  +5 K over ambient at two occupants
   *   bivouac sack +1 K
   *   scaled linearly with occupancy from the two-occupant figure, capped +12 K
   *   wind protection 0.90 double-wall, 0.80 single-wall, 0.60 bivi, pitched;
   *   both halved when the tent is damaged; 0 when there is no shelter.
   * They are set so that a tent is clearly better than nothing and clearly
   * worse than a snow cave in a real storm, which is the sourced qualitative
   * ordering, and no more is claimed for them than that.
   * Tent DESTRUCTION is not decided here - K2.Hazard.tentSurvival owns it. */
  var SHELTER_ASSUMPTION = {
    doubleWallDeltaK: 8,
    singleWallDeltaK: 5,
    bivyDeltaK: 1,
    maxDeltaK: 12,
    windProtDouble: 0.90,
    windProtSingle: 0.80,
    windProtBivy: 0.60,
    windProtSnowCave: 1.00,
    damagedFactor: 0.5,
    status: 'ASSUMPTION G10 - no tent thermal or wind-protection figure is published anywhere ' +
            'in the dossiers. The snow cave 40 K delta IS sourced.'
  };

  function shelterQuality(shelterState, obs) {
    var st = shelterState || {};
    var o = obs || {};
    var ambientC = num(o.tempC, num(st.ambientTempC, -20));
    var kind = st.kind || 'none';
    var occupants = Math.max(1, num(st.occupants, 1));
    var damaged = !!st.damaged;
    var notes = [];

    if (kind === 'none') {
      return {
        kind: 'none', insideTempC: ambientC, windProtection: 0, habitable: false,
        ventilationOk: true, padRValue: 0, meetsSnowBaseline: false,
        notes: ['No shelter. The sourced K2 record for forced open bivouacs above 8000 m is ' +
                'survival at the cost of digits: 1986 Camp IV survivors lost multiple fingers ' +
                'and toes, 2008 van Rooijen lost tissue in all toes and both feet. The recurring ' +
                'proximate cause is no water, not lack of insulation.'],
        assumptionStatus: SHELTER_ASSUMPTION.status
      };
    }

    if (kind === 'snowcave') {
      /* SOURCED: 0 C inside at -40 C outside. Implemented as the ambient plus
       * the sourced 40 K delta, capped at the sourced 0 C interior - snow
       * cannot hold an interior above freezing without melting the walls. */
      var insideC = Math.min(SNOW_CAVE.insideTempC, ambientC + SNOW_CAVE.deltaTC);
      var roof = num(st.roofThicknessM, SNOW_CAVE.roofThicknessMinM);
      var sinceScrapeH = num(st.hoursSinceCeilingScrape, 0);
      var ventOk = sinceScrapeH <= SNOW_CAVE.ceilingScrapeIntervalH;
      var roofOk = roof >= SNOW_CAVE.roofThicknessMinM;
      if (!roofOk) notes.push('Roof is thinner than the sourced 0.30 m minimum and may collapse.');
      if (!ventOk) {
        notes.push('Ceiling has not been scraped for ' + sinceScrapeH.toFixed(0) + ' h. Exhaled ' +
          'moisture glazes the ceiling into an ice crust, ventilation closes and suffocation ' +
          'risk rises. Scrape a thin layer off each night.');
      }
      notes.push('Snow cave: ' + SNOW_CAVE.deltaTC + ' K warmer than outside (sourced), so ' +
        insideC.toFixed(0) + ' C inside at ' + ambientC.toFixed(0) + ' C ambient. Wind is ' +
        'irrelevant inside.');
      var pd = padDetail(st.pads);
      return {
        kind: 'snowcave', insideTempC: insideC,
        windProtection: SHELTER_ASSUMPTION.windProtSnowCave,
        habitable: roofOk && ventOk,
        ventilationOk: ventOk, roofOk: roofOk,
        padRValue: pd.rValue, meetsSnowBaseline: pd.meetsSnowBaseline,
        notes: notes, source: SNOW_CAVE.source,
        assumptionStatus: 'The 40 K delta, 0 C interior, 0.30 m roof and nightly ceiling scrape ' +
          'are all SOURCED. Only windProtection = 1.00 is an assumption (G11).'
      };
    }

    /* Tent or bivouac sack. */
    var tent = item(st.tent);
    var wall = String((tent && tent.spec && tent.spec.wall_construction) || '');
    var isBivy = kind === 'bivy' || /bivouac/i.test(wall);
    var isDouble = /double/i.test(wall);
    var baseDelta = isBivy ? SHELTER_ASSUMPTION.bivyDeltaK
      : (isDouble ? SHELTER_ASSUMPTION.doubleWallDeltaK : SHELTER_ASSUMPTION.singleWallDeltaK);
    var baseProt = isBivy ? SHELTER_ASSUMPTION.windProtBivy
      : (isDouble ? SHELTER_ASSUMPTION.windProtDouble : SHELTER_ASSUMPTION.windProtSingle);
    var pitched = (st.pitched === undefined) ? true : !!st.pitched;
    if (!pitched) {
      notes.push('Tent is carried but not pitched: it provides nothing until it is up.');
      return {
        kind: kind, insideTempC: ambientC, windProtection: 0, habitable: false,
        ventilationOk: true, padRValue: 0, meetsSnowBaseline: false, notes: notes,
        assumptionStatus: SHELTER_ASSUMPTION.status
      };
    }
    var deltaK = Math.min(SHELTER_ASSUMPTION.maxDeltaK, baseDelta * occupants / 2);
    var prot = baseProt;
    if (damaged) {
      deltaK *= SHELTER_ASSUMPTION.damagedFactor;
      prot *= SHELTER_ASSUMPTION.damagedFactor;
      notes.push('Tent is damaged: warmth and wind protection are halved (assumption G10).');
    }
    /* Snow walls are standard practice and are sourced only qualitatively for
     * snow shelters, so no thermal credit is given - only a small wind credit,
     * which is ASSUMPTION G10. */
    if (st.snowWalls) {
      prot = clamp01(prot + 0.05);
      notes.push('Snow walls built: small wind credit (assumption G10, not sourced).');
    }
    var pd2 = padDetail(st.pads);
    if (!pd2.meetsSnowBaseline) {
      notes.push('Pad R-value ' + pd2.rValue.toFixed(1) + ' is below the sourced snow baseline of ' +
        PAD_SNOW_BASELINE_R + '. Conductive loss to the snow is the problem, not the air.');
    }
    if (tent && tent.spec && tent.spec.wind_rating_published === null) {
      notes.push('No manufacturer publishes a numeric wind rating for this tent. Survival ' +
        'against gusts is modelled by K2.Hazard.tentSurvival and is labelled an assumption there.');
    }
    return {
      kind: isBivy ? 'bivy' : 'tent',
      insideTempC: ambientC + deltaK,
      windProtection: prot,
      habitable: true,
      ventilationOk: true,
      doubleWall: isDouble,
      deltaK: deltaK,
      padRValue: pd2.rValue,
      meetsSnowBaseline: pd2.meetsSnowBaseline,
      notes: notes,
      assumptionStatus: SHELTER_ASSUMPTION.status
    };
  }

  /* ------------------------------------------------------------------ *
   * Loadout presets                                                    *
   * ------------------------------------------------------------------ *
   * The COMPOSITION of these lists is a modelling choice built from operator
   * gear lists (Madison require a down suit above Camp 2; SST allocate 5 O2
   * bottles per member; both supply group hardware); the MASSES are all
   * sourced or explicitly flagged on the items. The dossier records that no
   * source publishes measured pack weights between named camps on K2 - "This
   * was the single hardest item on the brief and it could not be sourced. ...
   * Do not invent a table." - so these are labelled starting kits, not a
   * reproduction of what anyone actually carried. */
  var PRESETS = {
    'summit-push': {
      label: 'Summit push from Camp 4',
      items: ['suit-mhw-absolute-zero', 'layers-base-mid', 'boots-millet-everest-summit-gtx',
              'harness-petzl-altitude', 'crampons-petzl-sarken', 'axe-petzl-summit-52',
              'helmet-petzl-sirocco', 'ascender-petzl-ascension', 'descender-petzl-reverso',
              { id: 'o2-poisk-3l', qty: 2 }, 'o2-mask-regulator-poisk',
              'bivy-rab-storm', { id: 'food-macadamia-100g', qty: 2 },
              'comms-inreach-mini-2'],
      basis: 'Down suit required above Camp 2 (Madison). Two bottles is 24 h at 1 L/min or 12 h ' +
             'at 2 L/min against a documented summit-day requirement of up to 18 h.'
    },
    'carry-to-c3': {
      label: 'Load carry to Camp 3',
      items: ['tent-ev2', 'bag-wm-bison-40', 'pad-xtherm-nxt', 'pad-foam-r2',
              'stove-msr-reactor', { id: 'fuel-msr-isopro-227', qty: 2 },
              { id: 'food-freeze-dried-meal', qty: 3 }, 'food-porridge-serving',
              'harness-petzl-altitude', 'crampons-petzl-sarken', 'axe-petzl-summit-52',
              'helmet-petzl-sirocco', 'ascender-petzl-ascension', 'descender-petzl-reverso'],
      basis: 'Single-wall assault tent plus the two-pad snow system (R 7.3 + R 2 = R 9.3).'
    },
    'establish-c2': {
      label: 'Establish Camp 2',
      items: ['tent-trango2', 'bag-wm-bison-40', 'pad-xtherm-nxt', 'pad-foam-r2',
              'stove-msr-reactor', { id: 'fuel-msr-isopro-450', qty: 1 },
              { id: 'food-freeze-dried-meal', qty: 4 },
              { id: 'rope-9mm-static-per-m', metres: 60 },
              { id: 'screw-bd-ultralight-13', qty: 4 }, { id: 'picket-snow-60cm', qty: 2 },
              'harness-petzl-altitude', 'crampons-petzl-sarken', 'axe-petzl-summit-52',
              'helmet-petzl-sirocco', 'ascender-petzl-ascension', 'descender-petzl-reverso'],
      basis: 'Double-wall tent for a multi-night camp on the C2 ledge (6 platforms per route.json).'
    },
    'base-camp': {
      label: 'Base camp',
      items: ['tent-tnf-2m-dome', 'tent-ve25', 'bag-bc-minus29', 'pad-xtherm-nxt',
              'stove-msr-reactor', 'med-kit-general', 'med-acetazolamide',
              'med-gamow-bag', 'comms-inreach-mini-2', 'comms-vhf-radio'],
      basis: 'Operators provide a per-member BC tent plus shared dining, kitchen, communications, ' +
             'toilet and shower tents; only the dome mess tent has a published mass.'
    }
  };

  function presetLoadout(name) {
    var p = PRESETS[name];
    return p ? p.items.slice() : [];
  }

  /* ------------------------------------------------------------------ *
   * selfTest                                                           *
   * ------------------------------------------------------------------ *
   * Every assertion compares this module against a SOURCED value read out of
   * the dossier (or a published check value from SPEC.md), never against its
   * own output. Where a number is an assumption, the assertion checks the
   * assumption is applied consistently and says so in its label. */
  function selfTest() {
    var pass = [], fail = [];
    function ok(label, cond) { (cond ? pass : fail).push(label); }
    function near(label, got, want, tol) {
      var d = Math.abs(num(got, NaN) - num(want, NaN));
      if (isFinite(d) && d <= tol) pass.push(label + ' (' + got + ' vs ' + want + ')');
      else fail.push(label + ': got ' + got + ', want ' + want + ' +/-' + tol);
    }
    function inRange(label, got, lo, hi) {
      if (num(got, NaN) >= lo && num(got, NaN) <= hi) pass.push(label + ' (' + got + ')');
      else fail.push(label + ': got ' + got + ', want ' + lo + '..' + hi);
    }

    /* ---- 1. Pandolf, term by term, against the dossier's worked example ---- */
    var we = dv('load_carrying.pandolf_load_carriage_equation.worked_example', {
      inputs: { W_kg: 82, L_kg: 14, V_m_s: 1.56, G_pct: 0, eta: 1.0 },
      term1_baseline_w: 123, term2_load_penalty_w: 5.6, term3_movement_w: 350,
      total_w: 478, total_kcal_per_hour: 411
    });
    var wi = we.inputs;
    var pd = pandolfDetail({ bodyKg: wi.W_kg, loadKg: wi.L_kg, speedMs: wi.V_m_s,
                             gradeFrac: wi.G_pct / 100, terrainFactor: wi.eta });
    near('Pandolf baseline term 1.5*W', pd.baselineW, we.term1_baseline_w, 0.01);
    near('Pandolf load-penalty term 2.0*(W+L)*(L/W)^2', pd.loadPenaltyW, we.term2_load_penalty_w, 0.05);
    near('Pandolf movement term eta*(W+L)*(1.5V^2+0.35VG)', pd.movementW, we.term3_movement_w, 0.5);
    near('Pandolf total for the published worked example', pd.totalW, we.total_w, 1.5);
    near('the sourced worked-example total of ' + we.total_w + ' W converts to the sourced ' +
         we.total_kcal_per_hour + ' kcal/h', wattsToKcalPerH(we.total_w), we.total_kcal_per_hour, 0.5);
    near('pandolfDetail reports the same total in kcal/h', pd.kcalPerH,
         wattsToKcalPerH(pd.totalW), 1e-9);

    /* ---- 2. Pandolf terrain factors are the sourced ones ---- */
    var tf = dv('load_carrying.pandolf_load_carriage_equation.terrain_factors', {});
    near('terrain factor, soft snow 15 cm', terrainFactorForSnowDepth(15), num(tf.soft_snow_15cm, 2.5), 1e-9);
    near('terrain factor, soft snow 25 cm', terrainFactorForSnowDepth(25), num(tf.soft_snow_25cm, 3.3), 1e-9);
    near('terrain factor, soft snow 35 cm', terrainFactorForSnowDepth(35), num(tf.soft_snow_35cm, 4.1), 1e-9);

    /* ---- 3. Pandolf HAS NO ALTITUDE TERM. This is the load-bearing check
     *         for the cost/speed split demanded by SPEC.md. ---- */
    var pLow = pandolfWatts({ bodyKg: 70, loadKg: 20, speedMs: 0.3, gradeFrac: 0.5,
                              terrainFactor: 2.5, altM: 5150 });
    var pHigh = pandolfWatts({ bodyKg: 70, loadKg: 20, speedMs: 0.3, gradeFrac: 0.5,
                               terrainFactor: 2.5, altM: 8611 });
    ok('Pandolf is bit-identical at 5150 m and 8611 m: it has no altitude term, so metabolic ' +
       'COST comes from here and achievable SPEED from Atmos.maxAscentRateMh', pLow === pHigh);
    ok('pandolfDetail declares hasAltitudeTerm false', pandolfDetail({}).hasAltitudeTerm === false);

    /* ---- 4. Snow melt derived from first principles, checked against the
     *         dossier's own worked per-litre totals ---- */
    var wb = dv('stoves_and_fuel.snow_melting_physics.worked_energy_budget_per_litre', {
      step1_warm_snow_to_0c_kj: 42.0, step2_melt_kj: 334.0,
      total_kj_per_litre_to_boiling: { c2: 702.9, c3: 696.2, c4: 690.8 },
      total_kj_per_litre_to_drinkable_60c: 627.2
    });
    var m2 = snowMeltKjDetail(1, -20, 6706);
    var m3 = snowMeltKjDetail(1, -20, 7254);
    var m4 = snowMeltKjDetail(1, -20, 7712);
    near('melt energy 1 L from -20 C snow at C2 6706 m', m2.totalKj, wb.total_kj_per_litre_to_boiling.c2, 0.5);
    near('melt energy 1 L from -20 C snow at C3 7254 m', m3.totalKj, wb.total_kj_per_litre_to_boiling.c3, 0.5);
    near('melt energy 1 L from -20 C snow at C4 7712 m', m4.totalKj, wb.total_kj_per_litre_to_boiling.c4, 0.5);
    near('warming ice from -20 C to 0 C', m4.warmIceKj, wb.step1_warm_snow_to_0c_kj, 0.05);
    near('latent heat of fusion of 1 kg', m4.latentKj, wb.step2_melt_kj, 0.05);
    inRange('SPEC check: about 700 kJ per litre from -20 C snow at Camp 4', m4.totalKj, 685, 705);
    near('SPEC check: latent heat is 48 % of the total', m4.latentFraction, 0.48, 0.01);
    near('to drinkable 60 C rather than boiling', snowMeltKjDetail(1, -20, 7712, { targetTempC: 60 }).totalKj,
         wb.total_kj_per_litre_to_drinkable_60c, 0.5);
    ok('reducing the target from boiling to 60 C saves about 10 %, so there is no way to ' +
       'economise around the latent heat',
       Math.abs(1 - snowMeltKjDetail(1, -20, 7712, { targetTempC: 60 }).totalKj / m4.totalKj - 0.092) < 0.02);
    ok('SOURCED: melting dominates - the latent heat is the single largest term, larger than ' +
       'heating the liquid to boiling and far larger than warming the ice',
       m4.latentKj > m4.heatWaterKj && m4.latentKj > m4.warmIceKj);
    inRange('SOURCED: only about 45 % of the total is sensible heating of the liquid',
            m4.heatWaterKj / m4.totalKj, 0.43, 0.47);
    ok('liquid water above 0 C incurs no latent-heat cost',
       snowMeltKjDetail(1, 10, 7712).latentKj === 0);

    /* ---- 5. Boiling points against the sourced table ---- */
    var bt = dv('stoves_and_fuel.snow_melting_physics.altitude_depressed_boiling_points_c', {});
    var ci = dv('stoves_and_fuel.snow_melting_physics.altitude_depressed_boiling_points_c.camp_interpolations', {});
    near('SPEC check: boiling point 78.1 C at C2 (6706 m, tabulated)', boilingPointC(6706),
         num(bt['6706m'], 78.1), 0.02);
    near('SPEC check: boiling point 75.2 C at C4 (7712 m, sourced interpolation)',
         boilingPointC(7712), num(ci.c4_7712m_approx_c, 75.2), 0.05);
    near('SPEC check: boiling point 72.6 C at the summit (8611 m)', boilingPointC(8611),
         num(ci.summit_8611m_approx_c, 72.6), 0.05);
    near('boiling point 74.4 C at the SST Camp 4 altitude of 7950 m (see INTERFACE-OBJECTION)',
         boilingPointC(7950), num(ci.c4_sst_7950m_approx_c, 74.4), 0.06);
    near('boiling point 80.0 C at C1 (6065 m)', boilingPointC(6065), num(ci.c1_6065m_approx_c, 80.0), 0.15);
    ok('boiling no longer sterilises above Base Camp, and the player is told so',
       waterTreatment(7712).sterilisationGuaranteed === false &&
       /sterilisation/.test(waterTreatment(7712).playerText));

    /* ---- 6. Fuel ---- */
    var reactorGPerL = dv('stoves_and_fuel.stoves.0.fuel_per_1l_extrapolated_g', 14.2);
    near('the back-derived stove efficiency reproduces the sourced Reactor measurement of ' +
         '14.2 g per litre of liquid water at low altitude',
         fuelGramsForWater(1, 150, 10, 'stove-msr-reactor'), reactorGPerL, 0.6);
    ok('melting snow at C4 costs roughly twice as much gas per litre as boiling liquid water ' +
       'at low altitude, because of the latent heat',
       fuelGramsForWater(1, 7712, -20, 'stove-msr-reactor') >
       1.6 * fuelGramsForWater(1, 150, 10, 'stove-msr-reactor'));
    ok('sourced counterintuitive result reproduced: boiling liquid water takes LESS fuel at ' +
       '3048 m than at 150 m, because the boiling point is lower',
       fuelGramsForWater(2.84, 3048, 10, 'stove-msr-reactor') <
       fuelGramsForWater(2.84, 150, 10, 'stove-msr-reactor'));
    /* INDEPENDENT CROSS-CHECK. The back-derived efficiency (assumption G4) was
     * calibrated on a single low-altitude liquid-water boil. This checks the
     * resulting snow-melt fuel budget against a completely separate SOURCED
     * practitioner figure from the physiology dossier - 120 mL of white gas per
     * person per day in summer, which at the assumed 0.75 kg/L is 90 g/day -
     * for a 3 L/day water production. Nothing in the model was tuned to it. */
    var budgetG = FOOD.whiteGasMlPerPersonPerDaySummer * 0.75;
    var modelG = fuelGramsForWater(3, 7712, -20, 'stove-msr-reactor');
    inRange('the fuel model reproduces the independently sourced practitioner budget of ' +
            FOOD.whiteGasMlPerPersonPerDaySummer + ' mL of white gas per person per day ' +
            '(about ' + budgetG.toFixed(0) + ' g) for 3 L/day of melted water, to within 40 %',
            modelG / budgetG, 0.6, 1.4);
    ok('a winter budget is larger than a summer one in the sourced practitioner figures, and ' +
       'the model agrees in direction because colder snow costs more energy',
       FOOD.whiteGasMlPerPersonPerDayWinter > FOOD.whiteGasMlPerPersonPerDaySummer &&
       fuelGramsForWater(3, 7712, -40, 'stove-msr-reactor') > modelG);

    /* ---- 7. stoveWorks is chemistry, not a roll ---- */
    var bp = dv('stoves_and_fuel.fuel_chemistry_and_cold_performance.boiling_points', {});
    var isoC = num(bp.isobutane_c, -12), propC = num(bp.propane_c, -42);
    ok('canister stove works at 1 K above the sourced isobutane boiling point',
       stoveWorks('fuel-msr-isopro-227', isoC + 1) === true);
    ok('canister stove does not light 1 K below the sourced isobutane boiling point of ' +
       isoC + ' C - chemistry, not a reliability roll',
       stoveWorks('fuel-msr-isopro-227', isoC - 1) === false);
    ok('between the isobutane and propane boiling points a fresh canister is flagged as ' +
       'holding partial propane vapour',
       stoveWorksDetail('fuel-msr-isopro-227', -20).partialPropaneVapour === true);
    ok('below the sourced propane boiling point of ' + propC + ' C the canister is inert',
       stoveWorksDetail('fuel-msr-isopro-227', propC - 1).partialPropaneVapour === false &&
       stoveWorks('fuel-msr-isopro-227', propC - 1) === false);
    ok('liquid fuel is pump-pressurised and is not defeated by cold',
       stoveWorks('fuel-white-gas-20oz', -50) === true);

    /* ---- 8. Oxygen ---- */
    var dt = dv('oxygen_systems.duration_table_3l_poisk_720l',
      { '1_lpm_hours': 12, '2_lpm_hours': 6, '3_lpm_hours': 4, '4_lpm_hours': 3 });
    near('3 L Poisk lasts 12 h at 1 L/min', o2BottleHours('o2-poisk-3l', 1), num(dt['1_lpm_hours'], 12), 1e-9);
    near('3 L Poisk lasts 6 h at 2 L/min', o2BottleHours('o2-poisk-3l', 2), num(dt['2_lpm_hours'], 6), 1e-9);
    near('3 L Poisk lasts 4 h at 3 L/min', o2BottleHours('o2-poisk-3l', 3), num(dt['3_lpm_hours'], 4), 1e-9);
    near('3 L Poisk lasts 3 h at 4 L/min', o2BottleHours('o2-poisk-3l', 4), num(dt['4_lpm_hours'], 3), 1e-9);
    near('3 L Poisk usable gas volume', o2BottleUsableL('o2-poisk-3l'),
         dv('oxygen_systems.bottles.0.gas_capacity_l_stp', 720), 1e-9);
    near('full 3 L Poisk mass', o2BottleMassKg('o2-poisk-3l', 720),
         dv('oxygen_systems.bottles.0.weight_full_kg', 2.6), 0.01);
    near('empty 3 L Poisk mass', o2BottleMassKg('o2-poisk-3l', 0),
         dv('oxygen_systems.bottles.0.weight_empty_kg', 1.54), 0.01);
    near('mass of gas in a full bottle', 1000 * (o2BottleMassKg('o2-poisk-3l', 720) - o2BottleMassKg('o2-poisk-3l', 0)),
         dv('oxygen_systems.bottles.0.oxygen_mass_g', 1060), 1);
    ok('a bottle gets lighter as it empties: half-full is lighter than full and heavier than empty',
       o2BottleMassKg('o2-poisk-3l', 360) < o2BottleMassKg('o2-poisk-3l', 720) &&
       o2BottleMassKg('o2-poisk-3l', 360) > o2BottleMassKg('o2-poisk-3l', 0));
    var used = o2Consume({ id: 'o2-poisk-3l', litresLeft: 720 }, 4, 3);
    ok('3 h at 4 L/min empties a 3 L Poisk exactly', used.empty === true && used.litresLeft === 0);
    ok('flow above the sourced 4 L/min toxicity ceiling is clamped and flagged',
       o2Consume({ id: 'o2-poisk-3l', litresLeft: 720 }, 6, 1).flowLmin ===
       dv('oxygen_systems.bottles.1.regulator_max_l_per_min', 4) &&
       o2Consume({ id: 'o2-poisk-3l', litresLeft: 720 }, 6, 1).flowClampedToCeiling === true);
    ok('o2Consume does not mutate the bottle it is given',
       (function () { var b = { id: 'o2-poisk-3l', litresLeft: 720 }; o2Consume(b, 2, 2); return b.litresLeft === 720; })());
    near('mask clearing interval', O2.maskClearIntervalMin, 30, 1e-9);
    ok('the 320 bar / 720 L conflict is recorded with both values and a stated resolution',
       (function () {
         for (var i = 0; i < CONFLICTS.length; i++) {
           if (CONFLICTS[i].id === 'poisk-3l-pressure-vs-capacity' &&
               CONFLICTS[i].values.length === 2 && /240 bar/.test(CONFLICTS[i].used)) return true;
         }
         return false;
       })());

    /* ---- 9. Pads ---- */
    near('snow baseline R-value', PAD_SNOW_BASELINE_R,
         dv('sleep_systems.pad_r_value_physics.snow_camping_thresholds.baseline_r_for_snow', 4.8), 1e-9);
    near('sourced two-pad example: foam R 2 plus air R 4 adds to about R 6',
         padRValue(['pad-foam-r2', 'pad-air-r4']), 6, 1e-9);
    near('XTherm NXT R-value', padRValue(['pad-xtherm-nxt']),
         dv('sleep_systems.sleeping_pads.0.r_value', 7.3), 1e-9);
    ok('a single foam pad (R 2) does not meet the sourced snow baseline of 4.8',
       padDetail(['pad-foam-r2']).meetsSnowBaseline === false);
    ok('the XTherm NXT alone does meet the sourced snow baseline',
       padDetail(['pad-xtherm-nxt']).meetsSnowBaseline === true);
    near('R-values are additive: XTherm 7.3 plus foam 2 is 9.3',
         padRValue(['pad-xtherm-nxt', 'pad-foam-r2']), 9.3, 1e-9);

    /* ---- 10. Catalog masses, against the dossier ---- */
    near('TNF 2-Meter Dome mass', BY_ID['tent-tnf-2m-dome'].massKg,
         dv('shelter.base_camp_infrastructure.dome_mess_tent.weight_kg', 22.61), 0.001);
    near('MHW Trango 2 packed mass', BY_ID['tent-trango2'].massKg, 4.28, 0.001);
    near('Hilleberg Nammatj 2 packed mass', BY_ID['tent-nammatj2'].massKg, 3.0, 0.001);
    near('NEMO Chogori 2P packed mass', BY_ID['tent-chogori2p'].massKg, 3.49, 0.001);
    near('MHW EV 2 measured mass', BY_ID['tent-ev2'].massKg, 2.21, 0.001);
    near('BD Eldorado mass', BY_ID['tent-eldorado'].massKg, 2.3, 0.001);
    near('BD Firstlight 2P mass', BY_ID['tent-firstlight2p'].massKg, 1.16, 0.001);
    near('Rab Storm Bivi mass', BY_ID['bivy-rab-storm'].massKg,
         g2kg(dv('shelter.snow_shelters.bivouac_sack.weight_g', 547)), 0.001);
    near('-40 C bag total mass', BY_ID['bag-wm-bison-40'].massKg,
         dv('sleep_systems.sleeping_bags.0.total_weight_kg.6ft', 1.956), 0.001);
    near('XTherm NXT mass', BY_ID['pad-xtherm-nxt'].massKg,
         g2kg(dv('sleep_systems.sleeping_pads.0.weight_g.regular', 440)), 0.001);
    near('MHW Absolute Zero down suit mass', BY_ID['suit-mhw-absolute-zero'].massKg,
         g2kg(dv('clothing.down_suits.0.total_weight_g', 1963)), 0.001);
    near('Millet Everest Summit GTX pair mass', BY_ID['boots-millet-everest-summit-gtx'].massKg,
         g2kg(dv('clothing.boots.1.weight_g_pair', 2660)), 0.001);
    near('Millet Everest Summit GTX temperature rating', BY_ID['boots-millet-everest-summit-gtx'].spec.temp_rating_c,
         dv('clothing.boots.1.temp_rating_c', -60), 1e-9);
    near('Petzl Ascension mass', BY_ID['ascender-petzl-ascension'].massKg, 0.165, 0.0001);
    near('Petzl Reverso mass', BY_ID['descender-petzl-reverso'].massKg, 0.057, 0.0001);
    inRange('Petzl Altitude harness mass is within the published 150-170 g range',
            BY_ID['harness-petzl-altitude'].massKg, 0.150, 0.170);
    near('Petzl Sarken pair mass', BY_ID['crampons-petzl-sarken'].massKg,
         g2kg(dv('hardware.crampons.0.weight_g_per_pair.with_FIL', 875)), 0.0001);
    inRange('Petzl Summit axe mass is within the published 360-400 g range',
            BY_ID['axe-petzl-summit-52'].massKg, 0.360, 0.400);
    inRange('Petzl Sirocco helmet mass is within the published 160-170 g range',
            BY_ID['helmet-petzl-sirocco'].massKg, 0.160, 0.170);
    near('9 mm static rope linear mass', BY_ID['rope-9mm-static-per-m'].massKg,
         g2kg(dv('hardware.ropes.representative_static_rope_spec.mass_g_per_m', 64)), 1e-9);
    near('MSR Reactor system mass', BY_ID['stove-msr-reactor'].massKg,
         g2kg(dv('stoves_and_fuel.stoves.0.system_weight_g', 428)), 0.001);
    near('BD Ultralight 13 cm ice screw mass', BY_ID['screw-bd-ultralight-13'].massKg,
         g2kg(dv('hardware.ice_screws.0.weight_g_by_length_cm.13', 74)), 1e-9);

    /* ---- 11. Provenance hygiene ---- */
    var items = allItems(), noSource = [], unlabelledAssumption = [];
    for (var i = 0; i < items.length; i++) {
      if (!items[i].source || String(items[i].source).indexOf('http') !== 0) noSource.push(items[i].id);
      if (items[i].note && !/ASSUMPTION|GAP|CONFLICT/.test(items[i].note)) {
        unlabelledAssumption.push(items[i].id);
      }
    }
    ok('every one of the ' + items.length + ' catalog items carries a source URL',
       noSource.length === 0);
    ok('every catalog note is labelled ASSUMPTION, GAP or CONFLICT', unlabelledAssumption.length === 0);
    ok('items with no published mass are carried as massUnknown rather than given an invented ' +
       'weight (Gamow bag, inReach, VHF radio, mitts, Rab suit)',
       BY_ID['med-gamow-bag'].massUnknown === true &&
       BY_ID['comms-inreach-mini-2'].massUnknown === true &&
       BY_ID['comms-vhf-radio'].massUnknown === true &&
       BY_ID['mitts-expedition'].massUnknown === true &&
       BY_ID['suit-rab-expedition-8000'].massUnknown === true);
    ok('the Olympus Mons Cube half-pair / pair conflict is recorded on the item AND in CONFLICTS',
       BY_ID['boots-olympus-mons-cube'].massConflicted === true &&
       (function () {
         for (var j = 0; j < CONFLICTS.length; j++) if (CONFLICTS[j].id === 'olympus-mons-cube-mass') return true;
         return false;
       })());
    ok('no tent in the catalog claims a numeric wind rating, because no manufacturer publishes one',
       (function () {
         for (var j = 0; j < CATALOG.tents.length; j++) {
           var s = CATALOG.tents[j].spec;
           if (s && s.wind_rating_published !== undefined && s.wind_rating_published !== null) return false;
         }
         return true;
       })());
    near('Kerlon 1800 tear strength passed through to Hazard', KERLON_TEAR_KG.black,
         dv('shelter.hilleberg_label_system.black_label.tear_strength_kg', 18), 1e-9);
    ok('the Hilleberg tent carries the label and fabric fields K2.Hazard.tentSurvival reads',
       BY_ID['tent-nammatj2'].spec.label === 'Black Label' &&
       BY_ID['tent-nammatj2'].spec.tear_strength_kg === KERLON_TEAR_KG.black);

    /* ---- 12. Loadout mass ---- */
    var l1 = loadoutDetail(['tent-ev2', 'bag-wm-bison-40', 'pad-xtherm-nxt']);
    near('loadout mass is the sum of the item masses',
         l1.massKg, BY_ID['tent-ev2'].massKg + BY_ID['bag-wm-bison-40'].massKg +
         BY_ID['pad-xtherm-nxt'].massKg, 1e-9);
    near('quantities multiply', loadoutMass([{ id: 'o2-poisk-3l', qty: 3 }]),
         3 * BY_ID['o2-poisk-3l'].massKg, 1e-9);
    near('rope is charged per metre: 200 m of 9 mm HTP is about 12.8 kg',
         loadoutMass([{ id: 'rope-9mm-static-per-m', metres: 200 }]), 12.8, 0.01);
    ok('unknown-mass items are reported rather than silently counted as zero',
       loadoutDetail(['med-gamow-bag']).unknownItems.length === 1 &&
       loadoutDetail(['med-gamow-bag']).massKg === 0);
    inRange('the summit-push preset comes out at a credible carried mass',
            loadoutMass(presetLoadout('summit-push')), 8, 20);

    /* ---- 13. Insulation ---- */
    near('1 clo in m2K/W', CLO.oneCloM2KPerW,
         dp('8_hypothermia_and_heat_balance.clothing_insulation.clo_definition.one_clo_m2K_per_W', 0.155), 1e-9);
    var band = CLO.realisticEnsembleBand;
    inRange('the 8000 m clothing ensemble falls inside the sourced 3-5 clo band',
            insulationClo(['suit-mhw-absolute-zero', 'layers-base-mid'], 0), band[0], band[1]);
    ok('sourced: wet down is worth near zero, so a saturated suit provides no insulation',
       insulationClo(['suit-mhw-absolute-zero'], 1) < 0.01);
    ok('insulation falls monotonically with wetness',
       insulationClo(['suit-mhw-absolute-zero'], 0) > insulationClo(['suit-mhw-absolute-zero'], 0.5) &&
       insulationClo(['suit-mhw-absolute-zero'], 0.5) > insulationClo(['suit-mhw-absolute-zero'], 1));
    near('a -40 C bag supplies the insulation the sourced required-clo equation demands at ' +
         '-40 C and 1 met', BY_ID['bag-wm-bison-40'].cloDry, 0.148 * (33 - (-40)) / 1, 0.001);
    ok('accumulated expedition moisture degrades down loft, and the rate is labelled an ' +
       'assumption because the one on-point study was unreachable',
       downLoftFactor(moistureAccumKg(30), 1.191) < 1 &&
       downLoftFactor(moistureAccumKg(30), 1.191) > LOFT.floorFactor &&
       downLoftFactor(0, 1.191) === 1);

    /* ---- 14. Shelter and the snow cave ---- */
    var sc = snowCave({ diggerCount: 2, snowDepthM: 1.4 });
    near('snow cave interior delta', sc.insideTempDeltaC,
         dv('shelter.snow_shelters.snow_cave.delta_t_c_max_documented', 40), 1e-9);
    var ch = dv('shelter.snow_shelters.snow_cave.construction_time_hours', [3, 4]);
    inRange('snow cave dig time with 2 diggers is inside the sourced 3-4 h band',
            sc.hoursToDig, ch[0], ch[1]);
    inRange('snow cave dig time with 3 diggers is inside the sourced 3-4 h band',
            snowCave({ diggerCount: 3, snowDepthM: 1.4 }).hoursToDig, ch[0], ch[1]);
    near('snow cave minimum roof thickness', sc.roofThicknessMinM,
         dv('shelter.snow_shelters.snow_cave.wall_roof_thickness_m_min', 0.3), 1e-9);
    ok('a snow cave needs the sourced 1.2 m of snow depth: viable at 1.2 m, not at 1.0 m',
       snowCave({ diggerCount: 2, snowDepthM: 1.2 }).viable === true &&
       snowCave({ diggerCount: 2, snowDepthM: 1.0 }).viable === false);
    var cave40 = shelterQuality({ kind: 'snowcave', pads: ['pad-xtherm-nxt', 'pad-foam-r2'] }, { tempC: -40 });
    near('SOURCED: a snow cave is 0 C inside when it is -40 C outside', cave40.insideTempC,
         dv('shelter.snow_shelters.snow_cave.interior_temperature_c', 0), 1e-9);
    ok('a snow cave is a genuinely viable answer to a destroyed tent: warmer inside than any ' +
       'tent this module claims, and full wind protection',
       cave40.insideTempC > shelterQuality({ kind: 'tent', tent: 'tent-ev2', occupants: 2 }, { tempC: -40 }).insideTempC &&
       cave40.windProtection >= shelterQuality({ kind: 'tent', tent: 'tent-ev2', occupants: 2 }, { tempC: -40 }).windProtection);
    ok('an unscraped snow-cave ceiling closes the ventilation and the shelter stops being habitable',
       shelterQuality({ kind: 'snowcave', hoursSinceCeilingScrape: 30 }, { tempC: -40 }).habitable === false);
    ok('a snow cave with less than the sourced 0.30 m of roof is not habitable',
       shelterQuality({ kind: 'snowcave', roofThicknessM: 0.2 }, { tempC: -40 }).habitable === false);
    ok('no shelter means ambient temperature and zero wind protection',
       (function () {
         var s = shelterQuality({ kind: 'none' }, { tempC: -30 });
         return s.insideTempC === -30 && s.windProtection === 0 && s.habitable === false;
       })());
    ok('a carried but unpitched tent provides nothing',
       shelterQuality({ kind: 'tent', tent: 'tent-ev2', pitched: false }, { tempC: -30 }).windProtection === 0);
    ok('a double-wall tent is warmer than a single-wall one (assumption G10, labelled as such)',
       shelterQuality({ kind: 'tent', tent: 'tent-trango2', occupants: 2 }, { tempC: -25 }).insideTempC >
       shelterQuality({ kind: 'tent', tent: 'tent-ev2', occupants: 2 }, { tempC: -25 }).insideTempC);

    /* ---- 15. Load and speed ---- */
    near('no load means no speed penalty', speedPenaltyFromLoad(0, 70), 1, 1e-9);
    ok('the load speed penalty is monotone decreasing in load',
       speedPenaltyFromLoad(10, 70) > speedPenaltyFromLoad(20, 70) &&
       speedPenaltyFromLoad(20, 70) > speedPenaltyFromLoad(30, 70));
    inRange('a 20 kg load on the route-mean grade costs a plausible fraction of speed',
            speedPenaltyFromLoad(20, 70), 0.5, 0.95);
    ok('the speed penalty stays inside 0..1 even for an absurd load',
       speedPenaltyFromLoad(200, 70) >= 0 && speedPenaltyFromLoad(200, 70) <= 1);
    inRange('route-mean grade computed from route.json', ROUTE_GRADE_PCT, 30, 80);

    /* ---- 16. Snow protection: the biggest single safety delta in the dossier ---- */
    near('top-clipped vertical picket in soft snow', PICKET_STRENGTH_KN.topClippedVerticalSoftSnow,
         dv('hardware.snow_protection.picket_strengths_measured.top_clipped_vertical_soft_snow.kn', 2.0), 1e-9);
    near('mid-clipped vertical picket', PICKET_STRENGTH_KN.midClippedVertical,
         dv('hardware.snow_protection.picket_strengths_measured.mid_clipped_vertical.kn', 6.7), 1e-9);
    ok('mid-clipping is more than three times stronger than top-clipping, which is a technique ' +
       'choice rather than a purchase',
       PICKET_STRENGTH_KN.midClippedVertical / PICKET_STRENGTH_KN.topClippedVerticalSoftSnow > 3);

    /* ---- 17. Rescue ceiling, recorded here and enforced by Hazard ---- */
    near('rescue ceiling 6300 m', BY_ID['med-gamow-bag'].spec.rescueCeilingM,
         dv('medical.rescue_and_evacuation_reality_pakistan.maximum_operational_ceiling_m', 6300), 1e-9);

    return { pass: pass, fail: fail, missingDossierPaths: MISSING.slice() };
  }

  /* ------------------------------------------------------------------ *
   * Export - exactly one object on the namespace                       *
   * ------------------------------------------------------------------ */

  K2.Gear = {
    /* frozen interface */
    CATALOG: CATALOG,
    loadoutMass: loadoutMass,
    pandolfWatts: pandolfWatts,
    speedPenaltyFromLoad: speedPenaltyFromLoad,
    snowMeltKj: snowMeltKj,
    fuelGramsForWater: fuelGramsForWater,
    boilingPointC: boilingPointC,
    stoveWorks: stoveWorks,
    o2BottleHours: o2BottleHours,
    o2Consume: o2Consume,
    insulationClo: insulationClo,
    padRValue: padRValue,
    shelterQuality: shelterQuality,
    snowCave: snowCave,
    selfTest: selfTest,

    /* detail forms and helpers the Engine and UI will want */
    item: item,
    allItems: allItems,
    byId: BY_ID,
    loadoutDetail: loadoutDetail,
    pandolfDetail: pandolfDetail,
    pandolfSpeedMs: pandolfSpeedMs,
    wattsToKcalPerH: wattsToKcalPerH,
    terrainFactorFor: terrainFactorFor,
    terrainFactorForSnowDepth: terrainFactorForSnowDepth,
    snowMeltKjDetail: snowMeltKjDetail,
    fuelDetail: fuelDetail,
    stoveEfficiency: stoveEfficiency,
    stoveWorksDetail: stoveWorksDetail,
    waterTreatment: waterTreatment,
    o2BottleUsableL: o2BottleUsableL,
    o2BottleMassKg: o2BottleMassKg,
    o2LoadoutMassKg: o2LoadoutMassKg,
    insulationCloDetail: insulationCloDetail,
    padDetail: padDetail,
    moistureAccumKg: moistureAccumKg,
    downLoftFactor: downLoftFactor,
    presetLoadout: presetLoadout,

    /* reference data, kept attached to its provenance */
    PRESETS: PRESETS,
    CONFLICTS: CONFLICTS,
    THERMO: THERMO,
    BOIL_TABLE: BOIL_TABLE,
    FUEL_BP_C: FUEL_BP_C,
    FUEL_LHV_KJ_PER_G: FUEL_LHV_KJ_PER_G,
    STOVE_EFFICIENCY: STOVE_EFFICIENCY,
    STOVE_CAL: STOVE_CAL,
    O2: O2,
    O2_GAS_G_PER_L: O2_GAS_G_PER_L,
    CLO: CLO,
    LOFT: LOFT,
    PAD_SNOW_BASELINE_R: PAD_SNOW_BASELINE_R,
    SNOW_CAVE: SNOW_CAVE,
    SHELTER_ASSUMPTION: SHELTER_ASSUMPTION,
    PANDOLF: PANDOLF,
    TERRAIN_FACTORS: TERRAIN_FACTORS,
    ROUTE_TERRAIN_ETA: ROUTE_TERRAIN_ETA,
    ROUTE_GRADE_PCT: ROUTE_GRADE_PCT,
    PANDOLF_REF_WATTS: PANDOLF_REF_WATTS,
    BODY_REF_KG: BODY_REF_KG,
    PICKET_STRENGTH_KN: PICKET_STRENGTH_KN,
    KERLON_TEAR_KG: KERLON_TEAR_KG,
    MED_DOSES: MED_DOSES,
    FOOD: FOOD,
    missingDossierPaths: function () { return MISSING.slice(); }
  };

})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
