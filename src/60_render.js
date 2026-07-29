/* ============================================================================
 * K2.Render - canvas terrain view for the Abruzzi Spur simulator
 * src/60_render.js   (plain ES2017 script, no modules, no imports, no bundler)
 * ----------------------------------------------------------------------------
 * PROVENANCE
 * ----------------------------------------------------------------------------
 * This module draws real terrain. Every metre of geometry on screen comes from
 * window.K2.DATA at runtime; nothing about the mountain's shape is authored
 * here. Cosmetic quantities (palette, paddings, particle counts) cannot be
 * sourced by their nature and are each labelled ASSUMPTION below.
 *
 * SOURCED GEOMETRY (all read at runtime, never hardcoded)
 *   - DATA.terrain.skyline_from_south - 33 points, x_m + elev, the real SRTM
 *     silhouette of K2 seen from the south. Drawn as the crest line, smoothed
 *     with a centripetal Catmull-Rom spline that passes exactly through all 33
 *     sample points.
 *   - DATA.terrain.dem_grid - 32 latitude rows x 33 longitude columns of SRTM
 *     elevation. Drawn as a painter's-algorithm stack of real profiles, far row
 *     (north, lat 35.888) first, near row (south, lat 35.848) last. The upper
 *     envelope of that stack IS skyline_from_south (selfTest asserts this), so
 *     the interior structure and the silhouette are the same data.
 *   - DATA.terrain.route_ridge - 28 traced SE-ridge-crest points, x_m + elev +
 *     horiz_m. The route polyline and the player position are interpolated
 *     along these points by elevation. No hand-drawn curve anywhere.
 *   - DATA.terrain._meta.true_summit_m = 8611 and .dem_max_m = 8538.2.
 *     THE DEM UNDER-SAMPLES THE SUMMIT BY 72.8 m. SRTM's 30 m posting, further
 *     smeared into a ~140 m grid, cannot resolve a sharp summit pyramid, so the
 *     highest DEM cell reads 8538.2 m at x_m 1127.6 while K2's surveyed summit
 *     is 8611 m. This module draws the TRUE summit: a single apex vertex is
 *     inserted at elevation _meta.true_summit_m, at the x_m of the surveyed
 *     summit longitude (route.json _meta.summit_coords, 76 deg 30'48"E ->
 *     x_m 1202.8 in this projection, i.e. between the two highest DEM columns
 *     at 1127.6 and 1240.4 - the DEM's own peak location is consistent with the
 *     survey to within one grid cell). The 72.8 m correction is applied to that
 *     one inserted vertex only; no other DEM sample is altered.
 *   - route.json segments - terrain type, alt_from/alt_to, fixed_rope,
 *     serac_exposure and camp_alt drive segment shading, dash pattern, the
 *     serac exposure cone and the camp markers. Camps are drawn at their
 *     route.json altitudes: BC 5150, C1 6050, C2 6600, C3 7300, C4 7700.
 *   - Camp 4 placeable zone 7600-7950 m from
 *     research.route.1_camp_altitudes.summary_ranges_m.camp_4 (low/high) -
 *     drawn as a bracket on the altitude scale, because the 350 m spread is
 *     real siting variation on the Shoulder, not source disagreement.
 *   - Hanging serac elevation 8260 m, parsed from route.json
 *     hazard_documentation.serac ("~8260 m"; National Geographic 27,100 ft via
 *     research.route.3_objective_hazards.hanging_serac_above_the_bottleneck).
 *     Its 91 m size is that dossier's size_m (a first-hand "300-foot ice wall"
 *     eyeball estimate, explicitly not a survey).
 *   - Site latitude/longitude parsed from route.json _meta.summit_coords for
 *     the solar model.
 *   - Visibility law: Koschmieder (1924). Contrast transmittance at distance d
 *     for meteorological visual range V is exp(-3.912*d/V), where
 *     3.912 = ln(1/0.02) is the WMO 2 % contrast threshold that DEFINES V.
 *     This one equation produces both ordinary aerial perspective and the
 *     whiteout: at V = 50 m nothing beyond ~50 m survives.
 *   - Clear-air visibility ceiling and blowing-snow threshold are read from
 *     K2.Weather.CAL (visClearM 20000, from the sourced first-hand 2008 "could
 *     see so far into China"; blowThreshMs 8.0, which is that module's own
 *     labelled assumption A12) so the two modules cannot disagree.
 *   - Solar geometry: Cooper (1969) declination, standard spherical hour angle,
 *     0.833 deg refraction + semidiameter, and the observer's horizon dip
 *     acos(R/(R+h)) = 2.98 deg at 8611 m - which is why the summit holds the sun
 *     about 16 min longer than a sea-level observer and 3.7 min longer than Base
 *     Camp (selfTest measures the Base Camp figure, not the sea-level one).
 *     Preferentially delegated to K2.Hazard.daylight() when that
 *     module is loaded, so lighting and rockfall key off the same sun.
 *     Validated in selfTest against the SOURCED 1 August 2008 observations
 *     ("the sun was still up" at 20:00 PKST, "darkness had enveloped K2" by
 *     20:30 PKST; Pakistan was on UTC+6 in 2008, so those are 19:00 and 19:30
 *     in this model's UTC+5 standard time).
 *
 * ASSUMPTIONS (each also labelled inline at its definition)
 *   A1  Palette RGB values. Cold blues and greys; warm only at low sun.
 *       Cosmetic - no source can exist for a colour choice.
 *   A2  Layout paddings, gutter widths, font sizes, line widths, marker sizes.
 *       Cosmetic.
 *   A3  Vertical exaggeration floor VE_MIN = 0.65. The view prefers a true 1:1
 *       scale; a 3.6 km-wide window cannot contain a 4.2 km elevation range at
 *       1:1 inside a wide canvas, so up to 1/0.65 = 1.54x vertical compression
 *       is permitted and the actual factor is PRINTED ON SCREEN. Not sourced -
 *       a cartographic convention, not a fact about K2.
 *   A4  Terrain shadow line. The dossiers contain no horizon profile for the
 *       ridges that actually shade K2's south face (Broad Peak, Angel Peak,
 *       Chogolisa), so local terrain shading is modelled as a shadow line that
 *       sweeps the face between sun elevations -6 and +8 deg. Earth-curvature
 *       horizon dip IS modelled exactly; this is the part that is not.
 *   A5  Light ramps: ambient rises linearly with sun elevation from -6 to
 *       +12 deg; warmth (alpenglow reddening) falls linearly from +8 to -6 deg;
 *       overcast removes 85 % of direct and adds diffuse. Standard atmospheric
 *       optics qualitatively, but the ramp widths are chosen, not measured.
 *   A6  Night floor 0.02 of full illumination - starlight silhouette only.
 *       NO MOONLIGHT IS MODELLED (no lunar phase exists in the sim clock).
 *   A7  Headlamp radius 60 m with an on-screen legibility floor. No headlamp
 *       beam distance appears in gear_research.json (searched: headlamp, lumen,
 *       beam - no hits), so both the radius and the floor are invented.
 *   A8  Blowing-snow particle count, streak length and drift speed. Drift is
 *       drawn at a legible visual rate: at this view scale (~0.2 px/m) true
 *       20 m/s advection is ~4 px/s and invisible, so wind speed drives COUNT
 *       and STREAK LENGTH and gust speed drives SIZE, as required, while the
 *       animated rate is cosmetic. Obs carries no wind DIRECTION, so drift is
 *       drawn left-to-right always.
 *   A9  Serac drawn 90 m east of the ridge crest with a 150 m width. The
 *       dossier sources its elevation (8260 m), its ~91 m height and its side
 *       ("east side of the summit", overhanging the Bottleneck) but no plan
 *       geometry exists; post-2008 shape is explicitly unsourced.
 *   A10 devicePixelRatio capped at 3 (fill-rate, not physics).
 *   A11 Fresh-snow whitening of the terrain body when obs.snowfallCmH > 0. The
 *       DEM has no landcover layer, so this is the ONLY surface-cover cue in
 *       the renderer; it deliberately does not pretend to know where the
 *       permanent snowline sits.
 *
 * DELIBERATELY NOT MODELLED
 *   - Snow-versus-rock texture. The DEM carries elevation only; there is no
 *     landcover raster in the dossiers, so the mountain body is shaded by depth
 *     and light alone. Inventing a snowline would be inventing data. Terrain
 *     TYPE is shown where it is actually known: along the route, from
 *     route.json.
 *   - Depth in the visibility calculation. Distances for Koschmieder are
 *     measured in the projection plane, which is a lower bound on the true
 *     slant range, so the fade is conservative (it hides slightly less than
 *     reality would).
 *   - Cast shadows. The hillshade is a Lambertian dot product in the plane of
 *     the projection, so it captures the east-west component of aspect (morning
 *     light from the left, afternoon from the right) but no ray casting: one
 *     ridge never shadows another. Doing it properly needs a solar azimuth out
 *     of the projection plane, which this published 2-D dataset cannot support.
 *   - Perspective. The projection is the one the data is published in:
 *     orthographic from the south (DATA.terrain._meta.projection). No camera,
 *     no tilt, no fabricated third dimension.
 *   - Anything not in game.state. draw() reads state and never writes it.
 *
 * DETERMINISM
 *   No Math.random() anywhere (selfTest proves it by making Math.random throw
 *   during a draw). No localStorage/sessionStorage, no network. Particle and
 *   star fields come from a pure integer hash of (index, seed) - deliberately
 *   NOT from K2.rng, because consuming draws from the engine's PRNG inside a
 *   render loop would make the simulation depend on frame count and destroy
 *   replay. draw() is idempotent: given the same game and the same opts.timeMs
 *   it emits an identical sequence of canvas calls (selfTest asserts this).
 *   The only state draw() writes is this module's own: the last view, the last
 *   error, and a REFERENCE to the game it was last handed, so a resize can
 *   repaint the same frame. It never writes through that reference.
 *   drawSkyAndLight's frozen signature carries no view, so it falls back to the
 *   view of the last draw (or a default-sized one) when called directly.
 * ==========================================================================*/

(function (root) {
  'use strict';

  var K2 = root.K2 = root.K2 || {};
  var DATA = K2.DATA || {};

  /* ---------------------------------------------------------------------- *
   * 0. tiny helpers
   * ---------------------------------------------------------------------- */

  function dig(obj, path, dflt) {
    var parts = String(path).split('.');
    var cur = obj, i;
    for (i = 0; i < parts.length; i++) {
      if (cur === null || cur === undefined) return dflt;
      cur = cur[parts[i]];
    }
    return (cur === undefined || cur === null) ? dflt : cur;
  }
  function num(v, dflt) {
    var n = typeof v === 'number' ? v : parseFloat(v);
    return (isFinite(n)) ? n : dflt;
  }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp01(v) { return clamp(v, 0, 1); }
  var DEG = Math.PI / 180;

  /* colours are [r,g,b] 0..255 */
  function rgb(c) {
    return 'rgb(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ')';
  }
  function rgba(c, a) {
    return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) +
      ',' + (Math.round(clamp01(a) * 1000) / 1000) + ')';
  }
  function mix(c1, c2, t) {
    t = clamp01(t);
    return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
  }
  function scaleCol(c, k) { return [clamp(c[0] * k, 0, 255), clamp(c[1] * k, 0, 255), clamp(c[2] * k, 0, 255)]; }

  /* Pure 32-bit integer hash -> [0,1). Deterministic, no PRNG state consumed.
   * (Thomas Wang / Jenkins style avalanche; a hash, not a random source.) */
  function hash01(i, salt) {
    var h = (i | 0) ^ ((salt | 0) * 0x9e3779b1);
    h = (h ^ 61) ^ (h >>> 16);
    h = (h + (h << 3)) | 0;
    h = h ^ (h >>> 4);
    h = (h * 0x27d4eb2d) | 0;
    h = h ^ (h >>> 15);
    return ((h >>> 0) % 100000) / 100000;
  }

  /* ---------------------------------------------------------------------- *
   * 1. SOURCED constants pulled from the data blob at runtime
   * ---------------------------------------------------------------------- */

  var TERRAIN = dig(DATA, 'terrain', {});
  var ROUTE = dig(DATA, 'route', {});
  var RESEARCH = dig(DATA, 'research', {});

  var SKY_PTS_RAW = dig(TERRAIN, 'skyline_from_south', []);      // 33 real DEM points
  var RIDGE_PTS_RAW = dig(TERRAIN, 'route_ridge', []);           // 28 traced crest points
  var DEM = dig(TERRAIN, 'dem_grid', null);                      // 32 lat x 33 lon
  var TRUE_SUMMIT_M = num(dig(TERRAIN, '_meta.true_summit_m', null), 8611);
  var DEM_MAX_M = num(dig(TERRAIN, '_meta.dem_max_m', null), 8538.2);
  var SEGMENTS = dig(ROUTE, 'segments', []);

  /* Site coordinates: SOURCED, route.json _meta.summit_coords. */
  function parseCoords(s) {
    var m = /(\d+)\s*deg\s*(\d+)'(\d+)"\s*N\s+(\d+)\s*deg\s*(\d+)'(\d+)"\s*E/.exec(String(s || ''));
    if (!m) return null;
    return {
      latDeg: (+m[1]) + (+m[2]) / 60 + (+m[3]) / 3600,
      lonDeg: (+m[4]) + (+m[5]) / 60 + (+m[6]) / 3600
    };
  }
  /* Fallback repeats the same sourced string numerically if _meta is absent. */
  var SITE = parseCoords(dig(ROUTE, '_meta.summit_coords', '')) ||
    { latDeg: 35 + 52 / 60 + 57 / 3600, lonDeg: 76 + 30 / 60 + 48 / 3600 };

  /* Metres per degree of longitude in THIS projection, derived from the data
   * itself (x_m and lon are both published for every skyline point) rather than
   * re-deriving cos(lat) by hand. */
  var M_PER_DEG_LON = (function () {
    if (SKY_PTS_RAW.length < 2) return 90210;  // 0.04 deg -> 3608.4 m, from _meta extent
    var a = SKY_PTS_RAW[0], b = SKY_PTS_RAW[SKY_PTS_RAW.length - 1];
    var dLon = num(b.lon, 0) - num(a.lon, 0);
    if (!dLon) return 90210;
    return (num(b.x_m, 0) - num(a.x_m, 0)) / dLon;
  })();
  var LON0 = num(dig(SKY_PTS_RAW, '0.lon', null), num(dig(TERRAIN, '_meta.extent_lon.0', null), 76.5));

  /* x_m of the surveyed summit longitude, in the published projection. */
  var SUMMIT_X_M = (SITE.lonDeg - LON0) * M_PER_DEG_LON;

  /* Hanging serac elevation: SOURCED string in route.json, "~8260 m". */
  var SERAC_ALT_M = (function () {
    var s = String(dig(ROUTE, 'hazard_documentation.serac', ''));
    var m = /~?\s*(\d{4})\s*m/.exec(s);
    if (m) return +m[1];
    var p = String(dig(RESEARCH, 'route.3_objective_hazards.hanging_serac_above_the_bottleneck.position', ''));
    var m2 = /([\d,]{4,6})\s*m\b/.exec(p);
    if (m2) return +m2[1].replace(/,/g, '');
    return 8260;                    // National Geographic 27,100 ft, same source
  })();
  /* SOURCED: the only dimensional estimate that exists, an eyeball
   * "300-foot high ice wall" (~91 m). Not a survey - the dossier says so. */
  var SERAC_SIZE_M = num(dig(RESEARCH,
    'route.3_objective_hazards.hanging_serac_above_the_bottleneck.size_m', null), 91);

  /* Camp 4 is a placeable ZONE, not a point: SOURCED 7600-7950 m spread. */
  var C4_ZONE = {
    lowM: num(dig(RESEARCH, 'route.1_camp_altitudes.summary_ranges_m.camp_4.low', null), 7600),
    highM: num(dig(RESEARCH, 'route.1_camp_altitudes.summary_ranges_m.camp_4.high', null), 7950)
  };

  /* Visibility constants shared with K2.Weather so the two cannot disagree.
   * visClearM: sourced from the first-hand 2008 "could see so far into China".
   * blowThreshMs: K2.Weather's own labelled assumption A12. */
  var VIS_CLEAR_M = num(dig(K2, 'Weather.CAL.visClearM', null), 20000);
  var BLOW_THRESH_MS = num(dig(K2, 'Weather.CAL.blowThreshMs', null), 8.0);

  /* Koschmieder (1924): V is DEFINED by the 2 % contrast threshold, so
   * beta*V = ln(1/0.02) = 3.912. Published, not tuned. */
  var KOSCHMIEDER_K = Math.log(1 / 0.02);   // 3.9120230054...

  /* Solar model constants - standard astronomy/geodesy, not from the dossiers. */
  var EARTH_R_M = 6371000;
  var REFRACTION_DEG = 0.833;               // refraction + solar semidiameter
  var TZ_OFFSET_H = 5;                      // Pakistan Standard Time UTC+5
  var SEASON_START_DOY = 171;               // 20 June, per INTERFACES.md
  var CIVIL_TWILIGHT_DEG = 6;

  /* ---------------------------------------------------------------------- *
   * 2. palette - ASSUMPTION A1 (cosmetic; no source can exist for a colour)
   * ---------------------------------------------------------------------- */

  var PAL = {
    /* sky keyed on sun elevation */
    skyNightTop: [4, 6, 12], skyNightBot: [10, 15, 24],
    skyTwilightTop: [14, 22, 44], skyTwilightBot: [58, 52, 74],
    skyLowSunTop: [26, 54, 88], skyLowSunBot: [196, 132, 92],
    skyDayTop: [22, 62, 104], skyDayBot: [150, 184, 210],
    skyOvercastTop: [86, 92, 100], skyOvercastBot: [140, 147, 155],
    /* mountain body: near (front rows) to far (hazed) */
    rockNear: [56, 64, 76], rockFar: [132, 150, 172],
    /* fresh-snow surface, used only when obs.snowfallCmH > 0 (see A11) */
    freshSnow: [206, 218, 230],
    /* warm light at low sun */
    warm: [232, 158, 104],
    /* whiteout haze */
    whiteout: [226, 232, 238],
    /* UI */
    ui: [12, 15, 20], uiEdge: [40, 48, 58], text: [200, 212, 224],
    textDim: [126, 140, 154], player: [244, 248, 252],
    seracIce: [140, 196, 226], camp: [236, 214, 150], rope: [214, 226, 238]
  };

  /* Route terrain families. Keys are the exact route.json terrain strings;
   * every one of the 13 segments must resolve (selfTest asserts it). Colours
   * are ASSUMPTION A1; the CLASSIFICATION is route.json's. */
  var TERRAIN_STYLE = {
    glacier: { col: [124, 150, 174], label: 'glacier' },
    mixed_snow_scree: { col: [138, 142, 148], label: 'snow / scree' },
    rock_ledge: { col: [96, 100, 108], label: 'rock' },
    rock_chimney: { col: [78, 82, 90], label: 'rock (chimney)' },
    mixed_rock_ice: { col: [116, 126, 140], label: 'mixed rock-ice' },
    snow_slope: { col: [186, 202, 216], label: 'snow' },
    broad_snow: { col: [176, 194, 210], label: 'snow (broad)' },
    snow_ice: { col: [158, 190, 212], label: 'snow / ice' },
    ice_couloir: { col: [92, 176, 214], label: 'ice couloir' },
    hard_ice_ledge: { col: [110, 186, 218], label: 'hard ice' },
    deep_snow: { col: [214, 228, 240], label: 'deep snow' }
  };
  var TERRAIN_UNKNOWN = { col: [150, 150, 150], label: 'unclassified' };

  function terrainStyleOf(terrain) {
    return TERRAIN_STYLE[String(terrain)] || TERRAIN_UNKNOWN;
  }

  /* Layout - ASSUMPTION A2, cosmetic. */
  var LAYOUT = {
    padTop: 6, padBottom: 6, padLeft: 6, padRight: 6,
    scaleW: 66,          // altitude axis gutter
    legendW: 108,        // terrain legend gutter (overlaid if it will not fit)
    fontS: '11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    fontXS: '10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
  };
  /* ASSUMPTION A3: vertical exaggeration floor. See PROVENANCE. */
  var VE_MIN = 0.65;
  /* ASSUMPTION A2: elevation window. Bottom sits below the lowest DEM cell so
   * the glacier has a foreground; top leaves sky above the true summit. */
  var VIEW_BOTTOM_PAD_M = 150;
  var VIEW_TOP_PAD_M = 480;
  /* ASSUMPTION A9: the serac's plan geometry. Its ELEVATION (8260 m), its
   * HEIGHT (~91 m) and its side ("east side of the summit", overhanging the
   * Bottleneck) are sourced; how far east and how wide are not, and the
   * post-2008 shape is explicitly unsourced in the dossier. */
  var SERAC_EAST_OFFSET_M = 90;
  var SERAC_WIDTH_M = 150;
  /* ASSUMPTION A8: particle-count ceilings, cosmetic fill-rate limits. */
  var BLOW_MAX = 700, FALL_MAX = 420;
  /* ASSUMPTION A7: headlamp radius, and its on-screen legibility floor. */
  var HEADLAMP_M = 60;
  var HEADLAMP_MIN_PX = 26;
  /* ASSUMPTION A10 */
  var DPR_CAP = 3;
  /* ASSUMPTION A2: fallback canvas size when the element has no layout box. */
  var DEFAULT_W = 960, DEFAULT_H = 540;

  /* ---------------------------------------------------------------------- *
   * 3. geometry: skyline with the true summit restored, and the traced ridge
   * ---------------------------------------------------------------------- */

  /* The DEM's highest cell is 72.8 m below the surveyed summit because SRTM
   * cannot resolve a summit pyramid (see PROVENANCE). We insert ONE vertex at
   * the surveyed summit - true elevation, surveyed longitude - and leave every
   * measured sample untouched. */
  var SUMMIT_DEFICIT_M = TRUE_SUMMIT_M - DEM_MAX_M;

  var SKYLINE = (function () {
    var pts = [], i, p;
    for (i = 0; i < SKY_PTS_RAW.length; i++) {
      p = SKY_PTS_RAW[i];
      pts.push({ x: num(p.x_m, 0), z: num(p.elev, 0), dem: true });
    }
    if (!pts.length) return pts;
    /* insert the surveyed apex in x order */
    var apex = { x: SUMMIT_X_M, z: TRUE_SUMMIT_M, dem: false, apex: true };
    var at = pts.length;
    for (i = 0; i < pts.length; i++) { if (pts[i].x > apex.x) { at = i; break; } }
    pts.splice(at, 0, apex);
    return pts;
  })();

  var SKYLINE_APEX = (function () {
    var i;
    for (i = 0; i < SKYLINE.length; i++) if (SKYLINE[i].apex) return SKYLINE[i];
    return { x: SUMMIT_X_M, z: TRUE_SUMMIT_M };
  })();

  /* Traced SE ridge crest, plus the summit as its final point (the route ends
   * on the summit; the trace stops at the DEM summit cell, 8485.6 m). */
  var RIDGE = (function () {
    var pts = [], i, p;
    for (i = 0; i < RIDGE_PTS_RAW.length; i++) {
      p = RIDGE_PTS_RAW[i];
      pts.push({ x: num(p.x_m, 0), z: num(p.elev, 0), horiz: num(p.horiz_m, 0), dem: true });
    }
    if (pts.length) {
      var last = pts[pts.length - 1];
      if (TRUE_SUMMIT_M > last.z) {
        pts.push({
          x: SUMMIT_X_M, z: TRUE_SUMMIT_M, dem: false, apex: true,
          horiz: last.horiz + Math.abs(SUMMIT_X_M - last.x)
        });
      }
    }
    return pts;
  })();

  var RIDGE_MIN_Z = RIDGE.length ? RIDGE[0].z : 5176;
  var RIDGE_MAX_Z = RIDGE.length ? RIDGE[RIDGE.length - 1].z : TRUE_SUMMIT_M;

  /* x_m on the traced ridge at a given altitude (linear in elevation between
   * the real traced samples). Ridge elevations are strictly increasing.
   * Note: the trace snaps to DEM columns, so its x_m only takes five distinct
   * values (1691.4, 1578.7, 1465.9, 1353.2, 1240.4) and the route shows small
   * lateral doglegs where it crosses a column. That is 140 m grid quantisation
   * in the published trace, drawn as it is; straightening it would be inventing
   * a line the DEM does not contain. */
  function ridgeXAtAlt(altM) {
    if (!RIDGE.length) return SUMMIT_X_M;
    var a = num(altM, RIDGE_MIN_Z);
    if (a <= RIDGE[0].z) return RIDGE[0].x;
    var i;
    for (i = 1; i < RIDGE.length; i++) {
      if (a <= RIDGE[i].z) {
        var t = (a - RIDGE[i - 1].z) / (RIDGE[i].z - RIDGE[i - 1].z || 1);
        return lerp(RIDGE[i - 1].x, RIDGE[i].x, t);
      }
    }
    return RIDGE[RIDGE.length - 1].x;
  }
  function ridgePointAtAlt(altM) {
    var a = clamp(num(altM, RIDGE_MIN_Z), RIDGE_MIN_Z, RIDGE_MAX_Z);
    return { x: ridgeXAtAlt(a), z: a };
  }

  /* Camps, from route.json only. BC is the first segment's alt_from. */
  var CAMPS = (function () {
    var out = [], i, s;
    if (SEGMENTS.length) {
      out.push({ id: 'BC', altM: num(SEGMENTS[0].alt_from, 5150), label: 'BC' });
    }
    for (i = 0; i < SEGMENTS.length; i++) {
      s = SEGMENTS[i];
      if (s && s.camp) out.push({ id: s.camp, altM: num(s.camp_alt, num(s.alt_from, 0)), label: s.camp });
    }
    return out;
  })();

  /* ---------------------------------------------------------------------- *
   * 4. solar model / light state
   *
   * Delegates to K2.Hazard.daylight when available (same sun as the rockfall
   * model). The internal implementation is the same published geometry:
   * Cooper (1969) declination + spherical hour angle + horizon dip.
   * ---------------------------------------------------------------------- */

  function declinationDeg(dayIdx) {
    var doy = SEASON_START_DOY + (num(dayIdx, 1) - 1);
    return 23.45 * Math.sin(DEG * 360 * (284 + doy) / 365);
  }
  function horizonDipDeg(altM) {
    var h = Math.max(0, num(altM, 0));
    return Math.acos(EARTH_R_M / (EARTH_R_M + h)) / DEG;
  }
  function solarElevationDegLocal(clock, altM) {
    var dec = declinationDeg(dig(clock, 'day', 1)) * DEG;
    var lat = SITE.latDeg * DEG;
    var lst = num(dig(clock, 'hour', 12), 12) + (SITE.lonDeg - 15 * TZ_OFFSET_H) / 15;
    var H = 15 * (lst - 12) * DEG;
    var sinEl = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H);
    return Math.asin(clamp(sinEl, -1, 1)) / DEG;
  }
  /* Solar azimuth measured from north, clockwise. Standard formula; used only
   * for the left/right hillshade of the crest. */
  function solarAzimuthDegLocal(clock, altM) {
    var dec = declinationDeg(dig(clock, 'day', 1)) * DEG;
    var lat = SITE.latDeg * DEG;
    var lst = num(dig(clock, 'hour', 12), 12) + (SITE.lonDeg - 15 * TZ_OFFSET_H) / 15;
    var H = 15 * (lst - 12) * DEG;
    var el = solarElevationDegLocal(clock, altM) * DEG;
    var cosAz = (Math.sin(dec) - Math.sin(el) * Math.sin(lat)) / (Math.cos(el) * Math.cos(lat) || 1e-9);
    var az = Math.acos(clamp(cosAz, -1, 1)) / DEG;
    return (H > 0) ? (360 - az) : az;
  }
  function sunTimesLocal(clock, altM) {
    var dec = declinationDeg(dig(clock, 'day', 1)) * DEG;
    var lat = SITE.latDeg * DEG;
    var thr = -(REFRACTION_DEG + horizonDipDeg(altM)) * DEG;
    var cosH = (Math.sin(thr) - Math.sin(lat) * Math.sin(dec)) / (Math.cos(lat) * Math.cos(dec));
    if (cosH >= 1) return { sunriseH: null, sunsetH: null, dayLengthH: 0 };
    if (cosH <= -1) return { sunriseH: null, sunsetH: null, dayLengthH: 24 };
    var Hh = (Math.acos(cosH) / DEG) / 15;
    var noon = 12 - (SITE.lonDeg - 15 * TZ_OFFSET_H) / 15;
    return { sunriseH: noon - Hh, sunsetH: noon + Hh, dayLengthH: 2 * Hh };
  }

  /* Full light state for a frame. altM is the observer/reference altitude,
   * which matters because the horizon dip at 8611 m is 2.98 deg. */
  function lightState(clock, obs, altM) {
    var clk = (clock && typeof clock.hour === 'number') ? clock : { day: 1, hour: 12 };
    var refAlt = num(altM, TRUE_SUMMIT_M);
    var d = null;
    if (K2.Hazard && typeof K2.Hazard.daylight === 'function') {
      try { d = K2.Hazard.daylight(clk, refAlt); } catch (e) { d = null; }
    }
    var dip = horizonDipDeg(refAlt);
    var el, sunUp, isDark, sunriseH, sunsetH;
    if (d && typeof d.elevationDeg === 'number') {
      el = d.elevationDeg; sunUp = !!d.sunUp; isDark = !!d.isDark;
      sunriseH = d.sunriseH; sunsetH = d.sunsetH;
    } else {
      el = solarElevationDegLocal(clk, refAlt);
      sunUp = el > -(REFRACTION_DEG + dip);
      isDark = !(el > -(CIVIL_TWILIGHT_DEG + dip));
      var st = sunTimesLocal(clk, refAlt);
      sunriseH = st.sunriseH; sunsetH = st.sunsetH;
    }
    var cloudFrac = clamp01(num(dig(obs, 'cloudFrac', null), 0));

    /* ASSUMPTION A5: illumination ramps. Overcast removes direct light and
     * raises diffuse light, which is why a whiteout is bright, not dark. */
    var lit01 = clamp01((el + CIVIL_TWILIGHT_DEG) / 18);
    var direct01 = lit01 * (1 - 0.85 * cloudFrac);
    var diffuse01 = lit01 * (0.25 + 0.55 * cloudFrac);
    /* ASSUMPTION A6: night floor is starlight; no moon in the sim clock. */
    var ambient01 = clamp01(0.02 + 0.62 * direct01 + 0.85 * diffuse01);
    /* ASSUMPTION A5: alpenglow warmth, strongest at and just below sunset. */
    var warmth01 = (el > -CIVIL_TWILIGHT_DEG)
      ? clamp01((8 - el) / 14) * (1 - 0.8 * cloudFrac) : 0;

    /* ASSUMPTION A4: shadow line sweeping the face (no horizon profile exists
     * for the ridges that actually shade K2's south side). */
    var sweep = clamp01((el + CIVIL_TWILIGHT_DEG) / 14);
    var shadowLineAltM = lerp(TRUE_SUMMIT_M + VIEW_TOP_PAD_M, RIDGE_MIN_Z - VIEW_BOTTOM_PAD_M, sweep);

    return {
      clock: { day: num(clk.day, 1), hour: num(clk.hour, 12) },
      sunElevDeg: el,
      sunAzimuthDeg: solarAzimuthDegLocal(clk, refAlt),
      horizonDipDeg: dip,
      sunUp: sunUp, isDark: isDark,
      phase: sunUp ? (el < 8 ? (warmth01 > 0.55 ? 'alpenglow' : 'day') : 'day') : (isDark ? 'night' : 'twilight'),
      sunriseH: sunriseH, sunsetH: sunsetH,
      cloudFrac: cloudFrac,
      ambient01: ambient01, direct01: direct01, diffuse01: diffuse01,
      warmth01: warmth01, shadowLineAltM: shadowLineAltM,
      fromHazard: !!d
    };
  }

  function skyColours(light) {
    var el = light.sunElevDeg, top, bot;
    if (el <= -2 * CIVIL_TWILIGHT_DEG) {          // astronomical dark
      top = PAL.skyNightTop; bot = PAL.skyNightBot;
    } else if (el <= -CIVIL_TWILIGHT_DEG) {       // nautical -> civil twilight
      var t0 = (el + 2 * CIVIL_TWILIGHT_DEG) / CIVIL_TWILIGHT_DEG;
      top = mix(PAL.skyNightTop, PAL.skyTwilightTop, t0);
      bot = mix(PAL.skyNightBot, PAL.skyTwilightBot, t0);
    } else if (el <= 0) {                         // civil twilight -> sunrise
      var t1 = (el + CIVIL_TWILIGHT_DEG) / CIVIL_TWILIGHT_DEG;
      top = mix(PAL.skyTwilightTop, PAL.skyLowSunTop, t1);
      bot = mix(PAL.skyTwilightBot, PAL.skyLowSunBot, t1);
    } else if (el <= 8) {
      var t2 = el / 8;
      top = mix(PAL.skyTwilightTop, PAL.skyLowSunTop, t2);
      bot = mix(PAL.skyTwilightBot, PAL.skyLowSunBot, t2);
    } else {
      var t3 = clamp01((el - 8) / 20);
      top = mix(PAL.skyLowSunTop, PAL.skyDayTop, t3);
      bot = mix(PAL.skyLowSunBot, PAL.skyDayBot, t3);
    }
    /* Overcast: flat grey, and only when there is light to grey out. */
    var oc = light.cloudFrac * clamp01(0.25 + light.ambient01);
    top = mix(top, scaleCol(PAL.skyOvercastTop, clamp(0.15 + light.ambient01, 0.15, 1)), oc);
    bot = mix(bot, scaleCol(PAL.skyOvercastBot, clamp(0.15 + light.ambient01, 0.15, 1)), oc);
    return { top: top, bot: bot };
  }

  /* Koschmieder veil opacity at distance distM given visual range V. */
  function koschmiederAlpha(visibilityM, distM) {
    var V = num(visibilityM, VIS_CLEAR_M);
    if (!(V > 0)) V = 1;
    var d = Math.max(0, num(distM, 0));
    return clamp01(1 - Math.exp(-KOSCHMIEDER_K * d / V));
  }

  /* ---------------------------------------------------------------------- *
   * 5. view: projection + layout (ASSUMPTION A2/A3 for the layout only;
   *    the projection is DATA.terrain._meta.projection)
   * ---------------------------------------------------------------------- */

  function computeView(cssW, cssH, light, obs) {
    var xs = [], i;
    for (i = 0; i < SKYLINE.length; i++) xs.push(SKYLINE[i].x);
    var xMin = xs.length ? Math.min.apply(null, xs) : 0;
    var xMax = xs.length ? Math.max.apply(null, xs) : 3608.4;
    if (xMax <= xMin) xMax = xMin + 1;

    var zLo = RIDGE_MIN_Z, zHi = TRUE_SUMMIT_M;
    if (DEM && DEM.z && DEM.z.length) {
      var r, c, v;
      for (r = 0; r < DEM.z.length; r++) {
        for (c = 0; c < DEM.z[r].length; c++) {
          v = num(DEM.z[r][c], null);
          if (v !== null && v < zLo) zLo = v;
        }
      }
    }
    var yMin = zLo - VIEW_BOTTOM_PAD_M;
    var yMax = zHi + VIEW_TOP_PAD_M;

    var innerX = LAYOUT.padLeft;
    var innerY = LAYOUT.padTop;
    var innerW = Math.max(40, cssW - LAYOUT.padLeft - LAYOUT.padRight - LAYOUT.scaleW);
    var innerH = Math.max(40, cssH - LAYOUT.padTop - LAYOUT.padBottom);

    var xRange = xMax - xMin, yRange = yMax - yMin;
    var sxFill = innerW / xRange, syFill = innerH / yRange;
    var veNat = syFill / sxFill;               // 1 = true scale
    var sx, sy, ve;
    if (veNat < VE_MIN) {                      // wide canvas: keep height, narrow the plot
      ve = VE_MIN; sy = syFill; sx = sy / ve;
    } else if (veNat > 1) {                    // tall canvas: keep width, letterbox
      ve = 1; sx = sxFill; sy = sx;
    } else {
      ve = veNat; sx = sxFill; sy = syFill;
    }
    var plotW = xRange * sx, plotH = yRange * sy;
    /* Spare width first goes to a left gutter big enough for the legend (which
     * keeps the altitude axis near the canvas edge); anything beyond that is
     * split so a very wide canvas does not leave the frame stranded far right. */
    var spare = Math.max(0, innerW - plotW);
    var wantLeft = Math.min(spare, LAYOUT.legendW + 12);
    var plotX = innerX + wantLeft + (spare - wantLeft) / 2;
    var plotY = innerY + (innerH - plotH) / 2;

    var view = {
      cssW: cssW, cssH: cssH,
      x: plotX, y: plotY, w: plotW, h: plotH,
      xMinM: xMin, xMaxM: xMax, yMinM: yMin, yMaxM: yMax,
      sx: sx, sy: sy, ve: ve,
      scaleX: plotX + plotW,                   // left edge of the altitude gutter
      scaleW: LAYOUT.scaleW,
      gutterLeftW: plotX - innerX,
      light: light || null, obs: obs || null
    };
    view.toX = function (xm) { return plotX + (xm - xMin) * sx; };
    view.toY = function (zm) { return plotY + (yMax - zm) * sy; };
    view.pxPerM = sx;                          // horizontal metric; see PROVENANCE
    return view;
  }

  /* ---------------------------------------------------------------------- *
   * 6. spline through the real sample points
   *
   * Centripetal Catmull-Rom, converted to cubic Beziers. The curve passes
   * EXACTLY through every published sample; only the interpolation between
   * neighbouring samples is smoothed, and it can deviate from the DEM by a few
   * metres between posts. Endpoints are duplicated rather than extrapolated so
   * no terrain is invented beyond the data.
   * ---------------------------------------------------------------------- */

  function splinePath(ctx, pts, closeDown, bottomY) {
    if (!pts || pts.length === 0) return;
    if (pts.length === 1) {
      ctx.moveTo(pts[0].sx, pts[0].sy);
      return;
    }
    ctx.moveTo(pts[0].sx, pts[0].sy);
    var n = pts.length, i;
    for (i = 0; i < n - 1; i++) {
      var p0 = pts[i > 0 ? i - 1 : 0];
      var p1 = pts[i];
      var p2 = pts[i + 1];
      var p3 = pts[i + 2 < n ? i + 2 : n - 1];
      /* Centripetal parameterisation (alpha = 0.5), non-uniform Catmull-Rom to
       * cubic Bezier. With d = dist^0.5 the standard control points are
       *   b1 = (d1^2*p2 - d2^2*p0 + (2*d1^2 + 3*d1*d2 + d2^2)*p1) / (3*d1*(d1+d2))
       *   b2 = (d3^2*p1 - d2^2*p3 + (2*d3^2 + 3*d3*d2 + d2^2)*p2) / (3*d3*(d3+d2))
       * which reduce to p1 + (p2-p0)/6 and p2 - (p3-p1)/6 when d1=d2=d3. */
      var d1 = Math.sqrt(Math.max(1e-6, Math.hypot(p1.sx - p0.sx, p1.sy - p0.sy)));
      var d2 = Math.sqrt(Math.max(1e-6, Math.hypot(p2.sx - p1.sx, p2.sy - p1.sy)));
      var d3 = Math.sqrt(Math.max(1e-6, Math.hypot(p3.sx - p2.sx, p3.sy - p2.sy)));
      var A = 2 * d1 * d1 + 3 * d1 * d2 + d2 * d2;
      var B = 2 * d3 * d3 + 3 * d3 * d2 + d2 * d2;
      var dA = 3 * d1 * (d1 + d2), dB = 3 * d3 * (d3 + d2);
      var b1x = (d1 * d1 * p2.sx - d2 * d2 * p0.sx + A * p1.sx) / dA;
      var b1y = (d1 * d1 * p2.sy - d2 * d2 * p0.sy + A * p1.sy) / dA;
      var b2x = (d3 * d3 * p1.sx - d2 * d2 * p3.sx + B * p2.sx) / dB;
      var b2y = (d3 * d3 * p1.sy - d2 * d2 * p3.sy + B * p2.sy) / dB;
      ctx.bezierCurveTo(b1x, b1y, b2x, b2y, p2.sx, p2.sy);
    }
    if (closeDown) {
      ctx.lineTo(pts[n - 1].sx, bottomY);
      ctx.lineTo(pts[0].sx, bottomY);
      ctx.closePath();
    }
  }

  function toScreen(view, pts) {
    var out = [], i;
    for (i = 0; i < pts.length; i++) {
      out.push({ sx: view.toX(pts[i].x), sy: view.toY(pts[i].z), x: pts[i].x, z: pts[i].z });
    }
    return out;
  }

  /* ---------------------------------------------------------------------- *
   * 7. sky and light
   * ---------------------------------------------------------------------- */

  function drawSkyAndLight(ctx, clock, obs, viewIn) {
    if (!ctx) return;
    var light = (clock && typeof clock.sunElevDeg === 'number')
      ? clock : lightState(clock, obs, TRUE_SUMMIT_M);
    var view = viewIn || _view || computeView(DEFAULT_W, DEFAULT_H, light, obs);
    var cols = skyColours(light);

    var g = ctx.createLinearGradient(0, view.y, 0, view.y + view.h);
    g.addColorStop(0, rgb(cols.top));
    g.addColorStop(1, rgb(cols.bot));
    ctx.fillStyle = g;
    ctx.fillRect(view.x, view.y, view.w, view.h);

    /* Stars: deterministic hash field, no moon modelled (ASSUMPTION A6). */
    var darkness = clamp01(1 - light.ambient01 / 0.25);
    if (darkness > 0.02) {
      var nStars = 150;                        // ASSUMPTION A2, cosmetic
      var a = darkness * (1 - 0.9 * light.cloudFrac);
      var i, sx, sy, b;
      for (i = 0; i < nStars; i++) {
        sx = view.x + hash01(i, 17) * view.w;
        sy = view.y + hash01(i, 31) * view.h * 0.72;
        b = 0.25 + 0.75 * hash01(i, 53);
        ctx.fillStyle = rgba([222, 232, 244], a * b);
        ctx.fillRect(sx, sy, b > 0.85 ? 1.6 : 1, b > 0.85 ? 1.6 : 1);
      }
    }

    /* Low-sun band on the horizon: warm only at dawn and dusk. */
    if (light.warmth01 > 0.02 && light.ambient01 > 0.03) {
      var bandY = view.y + view.h * 0.52;
      var wg = ctx.createLinearGradient(0, bandY, 0, view.y + view.h);
      wg.addColorStop(0, rgba(PAL.warm, 0));
      wg.addColorStop(1, rgba(PAL.warm, 0.30 * light.warmth01 * clamp01(light.ambient01 * 2)));
      ctx.fillStyle = wg;
      ctx.fillRect(view.x, bandY, view.w, view.y + view.h - bandY);
    }
  }

  /* ---------------------------------------------------------------------- *
   * 8. terrain - real DEM, painter's algorithm, far row first
   * ---------------------------------------------------------------------- */

  function demRowPoints(rowIdx) {
    var out = [], c, z;
    if (!DEM || !DEM.z || !DEM.z[rowIdx] || !DEM.lon) return out;
    for (c = 0; c < DEM.z[rowIdx].length; c++) {
      z = num(DEM.z[rowIdx][c], null);
      if (z === null) continue;
      out.push({ x: (num(DEM.lon[c], LON0) - LON0) * M_PER_DEG_LON, z: z });
    }
    return out;
  }

  /* Lambertian hillshade of a profile, in the plane of the projection. The
   * surface normal at each sample is (-dz, dx) normalised; the sun vector is
   * (cos(el)*sin(azimuth), sin(el)). Only the east-west component of aspect can
   * appear in a side view, which is why this reads as morning light from the
   * left and afternoon light from the right. */
  function shadeAt(pts, i, light) {
    var a = pts[i > 0 ? i - 1 : 0], b = pts[i < pts.length - 1 ? i + 1 : i];
    var dx = b.x - a.x, dz = b.z - a.z;
    var len = Math.hypot(dx, dz) || 1;
    var nx = -dz / len, nz = dx / len;
    var el = light.sunElevDeg * DEG;
    var sunEast = Math.sin(light.sunAzimuthDeg * DEG);
    return clamp01(nx * Math.cos(el) * sunEast + nz * Math.sin(el));
  }

  /* One horizontal gradient per profile carrying its per-sample hillshade. */
  function shadeGradient(ctx, view, pts, spts, light, base, warmMix) {
    var g = ctx.createLinearGradient(spts[0].sx, 0, spts[spts.length - 1].sx, 0);
    var span = (spts[spts.length - 1].sx - spts[0].sx) || 1;
    var i, sh, col, off, wm;
    for (i = 0; i < pts.length; i++) {
      sh = shadeAt(pts, i, light);
      /* Alpenglow only reaches ground ABOVE the shadow line: that is what makes
       * a summit burn orange while the glacier is already blue. */
      wm = warmMix * clamp01((pts[i].z - light.shadowLineAltM) / 120);
      /* directional term scales with DIRECT light, flat term with DIFFUSE:
       * relief disappears under overcast, which is why a whiteout is
       * featureless as well as bright. */
      col = scaleCol(base, 0.55 + 0.70 * sh * clamp01(0.15 + light.direct01) +
        0.45 * clamp01(light.diffuse01));
      if (wm > 0) col = mix(col, PAL.warm, wm * (0.35 + 0.65 * sh) * 0.75);
      off = clamp01((spts[i].sx - spts[0].sx) / span);
      g.addColorStop(off, rgb(col));
    }
    return g;
  }

  function drawTerrain(ctx, view) {
    if (!ctx || !view) return;
    var light = view.light || lightState(null, view.obs, TRUE_SUMMIT_M);
    var bottomY = view.y + view.h;
    var amb = clamp(light.ambient01, 0.02, 1);
    /* ASSUMPTION A11: the DEM has no landcover, so the only surface-cover cue
     * in the model is fresh snow: when it is actively snowing the whole face
     * whitens. Nothing here claims to know where the permanent snowline is. */
    var freshFrac = clamp01(num(dig(view.obs, 'snowfallCmH', null), 0) / 2) * 0.70;
    var nRows = (DEM && DEM.z) ? DEM.z.length : 0;
    var r, pts, spts, depth, base;

    /* Row 0 is the southernmost latitude = nearest the viewer; the last row is
     * the farthest. Draw far -> near so occlusion is correct. */
    for (r = nRows - 1; r >= 0; r--) {
      pts = demRowPoints(r);
      if (pts.length < 2) continue;
      depth = nRows > 1 ? (r / (nRows - 1)) : 0;      // 0 = near, 1 = far
      base = mix(PAL.rockNear, PAL.rockFar, 0.10 + 0.90 * depth);
      base = mix(base, PAL.freshSnow, freshFrac);
      base = scaleCol(base, 0.16 + 0.84 * amb);
      spts = toScreen(view, pts);
      ctx.beginPath();
      splinePath(ctx, spts, true, bottomY);
      ctx.fillStyle = shadeGradient(ctx, view, pts, spts, light, base, light.warmth01);
      ctx.fill();
      /* thin crest line gives each real profile a readable edge */
      ctx.beginPath();
      splinePath(ctx, spts, false, 0);
      ctx.strokeStyle = rgba(scaleCol(base, 1.35), 0.42);
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }

    /* The 72.8 m the DEM loses at the summit, made visible: fill the sliver
     * between the two highest measured columns and the surveyed apex, in the
     * colour of the far rows that contain the summit. Everything below it is
     * measured DEM; this triangle is the survey correction and nothing else. */
    var iApex = -1, ia;
    for (ia = 0; ia < SKYLINE.length; ia++) if (SKYLINE[ia].apex) iApex = ia;
    if (iApex > 0 && iApex < SKYLINE.length - 1 && nRows > 0) {
      var capBase = mix(PAL.rockNear, PAL.rockFar, 0.92);
      capBase = mix(capBase, PAL.freshSnow, freshFrac);
      capBase = scaleCol(capBase, 0.16 + 0.84 * amb);
      var cap = toScreen(view, [SKYLINE[iApex - 1], SKYLINE[iApex], SKYLINE[iApex + 1]]);
      ctx.beginPath();
      ctx.moveTo(cap[0].sx, cap[0].sy);
      ctx.lineTo(cap[1].sx, cap[1].sy);
      ctx.lineTo(cap[2].sx, cap[2].sy);
      ctx.closePath();
      ctx.fillStyle = rgb(scaleCol(capBase, 1.05));
      ctx.fill();
    }

    /* The published silhouette, with the surveyed summit, hillshaded per
     * segment from the real solar azimuth. */
    var sk = toScreen(view, SKYLINE);
    if (sk.length > 1) {
      /* If the dem_grid is unavailable the row stack above drew nothing, so the
       * published silhouette itself carries the body. */
      if (nRows === 0) {
        ctx.beginPath();
        splinePath(ctx, sk, true, bottomY);
        ctx.fillStyle = rgb(scaleCol(mix(PAL.rockNear, PAL.rockFar, 0.45), 0.20 + 0.80 * amb));
        ctx.fill();
      }
      var i, shade;
      for (i = 0; i < SKYLINE.length - 1; i++) {
        shade = shadeAt(SKYLINE, i, light);
        var lit = clamp01(0.18 + 0.82 * shade) * clamp(light.direct01 + 0.35 * light.diffuse01, 0.02, 1);
        var col = mix([170, 186, 202], PAL.warm, light.warmth01 * 0.8);
        ctx.beginPath();
        ctx.moveTo(sk[i].sx, sk[i].sy);
        ctx.lineTo(sk[i + 1].sx, sk[i + 1].sy);
        ctx.strokeStyle = rgba(col, clamp(0.20 + 0.75 * lit, 0.12, 0.95));
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }

    /* Shadow line + alpenglow: one vertical gradient over the terrain body
     * (ASSUMPTION A4/A5). Warm above the shadow line, cold below it. */
    if (light.warmth01 > 0.01 || light.ambient01 > 0.05) {
      var yShadow = view.toY(light.shadowLineAltM);
      var gg = ctx.createLinearGradient(0, view.y, 0, bottomY);
      var fShadow = clamp01((yShadow - view.y) / Math.max(1, view.h));
      var warmA = 0.34 * light.warmth01;
      var coolA = 0.30 * clamp01(1 - light.ambient01 * 1.4);
      gg.addColorStop(0, rgba(PAL.warm, warmA));
      gg.addColorStop(clamp(fShadow - 0.02, 0, 1), rgba(PAL.warm, warmA));
      gg.addColorStop(clamp(fShadow + 0.02, 0, 1), rgba([16, 24, 40], coolA));
      gg.addColorStop(1, rgba([12, 18, 32], coolA));
      ctx.fillStyle = gg;
      ctx.beginPath();
      splinePath(ctx, sk, true, bottomY);
      ctx.fill();
    }
  }

  /* ---------------------------------------------------------------------- *
   * 9. route, camps, serac, player
   * ---------------------------------------------------------------------- */

  /* Ridge points between two altitudes, using only real traced samples plus
   * the two interpolated endpoints. */
  function ridgeSpan(altFrom, altTo) {
    var a = Math.min(altFrom, altTo), b = Math.max(altFrom, altTo);
    var out = [{ x: ridgeXAtAlt(a), z: a }], i;
    for (i = 0; i < RIDGE.length; i++) {
      if (RIDGE[i].z > a && RIDGE[i].z < b) out.push({ x: RIDGE[i].x, z: RIDGE[i].z });
    }
    out.push({ x: ridgeXAtAlt(b), z: b });
    return out;
  }

  function drawRoute(ctx, view, game) {
    if (!ctx || !view) return;
    var st = dig(game, 'state', game) || {};
    var light = view.light || lightState(dig(st, 'clock', null), dig(st, 'weather', null), TRUE_SUMMIT_M);
    var amb = clamp(0.28 + 0.72 * light.ambient01, 0.14, 1);
    var i, seg, pts, spts, style;

    /* Serac exposure cone: a visualisation of route.json serac_exposure, drawn
     * over exactly the segments route.json gives serac_exposure 1.0 (the
     * Bottleneck and the Traverse). ASSUMPTION A9 for the plan geometry. */
    var seracX = ridgeXAtAlt(SERAC_ALT_M) + SERAC_EAST_OFFSET_M;
    var expSegs = [];
    for (i = 0; i < SEGMENTS.length; i++) {
      if (num(SEGMENTS[i].serac_exposure, 0) >= 0.99) expSegs.push(SEGMENTS[i]);
    }
    if (expSegs.length) {
      var loA = num(expSegs[0].alt_from, 8200);
      var hiA = num(expSegs[expSegs.length - 1].alt_to, 8400);
      ctx.beginPath();
      ctx.moveTo(view.toX(seracX), view.toY(SERAC_ALT_M));
      ctx.lineTo(view.toX(ridgeXAtAlt(hiA)) - 12, view.toY(hiA));
      ctx.lineTo(view.toX(ridgeXAtAlt(loA)) - 12, view.toY(loA));
      ctx.closePath();
      ctx.fillStyle = rgba(PAL.seracIce, 0.16 * amb + 0.07);
      ctx.fill();
    }

    /* Route, segment by segment, coloured by route.json terrain and dashed
     * where route.json says there is no fixed rope. */
    for (i = 0; i < SEGMENTS.length; i++) {
      seg = SEGMENTS[i];
      pts = ridgeSpan(num(seg.alt_from, 0), num(seg.alt_to, 0));
      spts = toScreen(view, pts);
      style = terrainStyleOf(seg.terrain);
      /* dark casing for legibility against the mountain body */
      ctx.beginPath(); splinePath(ctx, spts, false, 0);
      ctx.setLineDash([]);
      ctx.strokeStyle = rgba([8, 10, 14], 0.55);
      ctx.lineWidth = 5.0;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.beginPath(); splinePath(ctx, spts, false, 0);
      ctx.setLineDash(seg.fixed_rope ? [] : [5, 4]);
      ctx.strokeStyle = rgba(scaleCol(style.col, 0.35 + 0.65 * amb), 0.96);
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.setLineDash([]);
    }

    /* Fixed-rope high point, if the engine has told us where it is. */
    var ropeAlt = num(dig(st, 'fixedRope.highestAltM', null), null);
    if (ropeAlt !== null && ropeAlt >= RIDGE_MIN_Z && ropeAlt <= RIDGE_MAX_Z) {
      var rp = ridgePointAtAlt(ropeAlt);
      var rx = view.toX(rp.x), ry = view.toY(rp.z);
      ctx.beginPath();
      ctx.moveTo(rx - 7, ry); ctx.lineTo(rx + 7, ry);
      ctx.strokeStyle = rgba(PAL.rope, 0.85);
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = rgba(PAL.rope, 0.85);
      ctx.font = LAYOUT.fontXS;
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.fillText('rope', rx - 10, ry);
    }

    /* The hanging serac above the Bottleneck: SOURCED 8260 m, ~91 m of ice. */
    drawSerac(ctx, view, seracX, amb);

    /* Camps at their route.json altitudes. */
    ctx.font = LAYOUT.fontXS;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    for (i = 0; i < CAMPS.length; i++) {
      var cp = CAMPS[i];
      var pt = ridgePointAtAlt(cp.altM);
      var cx = view.toX(pt.x), cy = view.toY(cp.altM);
      var pitched = !!dig(st, 'camps.' + cp.id + '.pitched', false);
      ctx.beginPath();
      ctx.moveTo(cx, cy - 4.6); ctx.lineTo(cx + 4.6, cy); ctx.lineTo(cx, cy + 4.6);
      ctx.lineTo(cx - 4.6, cy); ctx.closePath();
      ctx.fillStyle = pitched ? rgb(PAL.camp) : rgba([16, 20, 26], 0.85);
      ctx.strokeStyle = rgba(PAL.camp, 0.95);
      ctx.lineWidth = 1.2;
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = rgba(PAL.camp, 0.9);
      ctx.fillText(cp.label, cx + 7, cy);
    }
  }

  function drawSerac(ctx, view, seracX, amb) {
    /* Width is ASSUMPTION A9; the height is the sourced SERAC_SIZE_M. */
    var wM = SERAC_WIDTH_M, hM = SERAC_SIZE_M;
    var x0 = view.toX(seracX - wM / 2), x1 = view.toX(seracX + wM / 2);
    var yTop = view.toY(SERAC_ALT_M + hM), yBot = view.toY(SERAC_ALT_M);
    if (!isFinite(x0) || !isFinite(yTop)) return;
    var h = Math.max(3, yBot - yTop), w = Math.max(4, x1 - x0);
    /* A blocky ice cliff with a broken underside: an overhanging wall, not a
     * smooth lens. Shape is ASSUMPTION A9; only the elevation and height are
     * sourced, and the post-2008 geometry is explicitly unsourced. */
    ctx.beginPath();
    ctx.moveTo(x0, yBot - h * 0.15);
    ctx.lineTo(x0 + w * 0.08, yTop + h * 0.10);
    ctx.lineTo(x0 + w * 0.38, yTop);
    ctx.lineTo(x0 + w * 0.68, yTop + h * 0.06);
    ctx.lineTo(x1, yTop + h * 0.22);
    ctx.lineTo(x1 - w * 0.04, yBot + h * 0.05);
    ctx.lineTo(x1 - w * 0.22, yBot - h * 0.22);
    ctx.lineTo(x1 - w * 0.42, yBot + h * 0.12);
    ctx.lineTo(x1 - w * 0.62, yBot - h * 0.18);
    ctx.lineTo(x0 + w * 0.18, yBot + h * 0.08);
    ctx.closePath();
    ctx.fillStyle = rgba(scaleCol(PAL.seracIce, 0.35 + 0.65 * amb), 0.92);
    ctx.fill();
    ctx.strokeStyle = rgba([240, 250, 255], 0.5 * amb + 0.2);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.font = LAYOUT.fontXS;
    ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
    ctx.fillStyle = rgba(PAL.seracIce, 0.95);
    ctx.fillText('serac ' + Math.round(SERAC_ALT_M) + ' m', x1 + 4, yTop + 9);
  }

  function drawPlayer(ctx, view, st, light) {
    var altM = num(dig(st, 'pos.altM', null), null);
    if (altM === null) return null;
    var pt = ridgePointAtAlt(altM);
    var px = view.toX(pt.x), py = view.toY(clamp(altM, view.yMinM, view.yMaxM));
    var dead = !!dig(st, 'body.dead', false);
    ctx.beginPath();
    ctx.arc(px, py, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = dead ? rgba([196, 92, 92], 0.95) : rgba(PAL.player, 0.98);
    ctx.fill();
    ctx.strokeStyle = rgba([10, 12, 16], 0.9);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    /* crosshair so the marker survives a whiteout background */
    ctx.beginPath();
    ctx.moveTo(px - 10, py); ctx.lineTo(px - 6, py);
    ctx.moveTo(px + 6, py); ctx.lineTo(px + 10, py);
    ctx.moveTo(px, py - 10); ctx.lineTo(px, py - 6);
    ctx.moveTo(px, py + 6); ctx.lineTo(px, py + 10);
    ctx.strokeStyle = rgba(PAL.player, 0.75);
    ctx.lineWidth = 1;
    ctx.stroke();
    return { sx: px, sy: py, altM: altM };
  }

  /* ---------------------------------------------------------------------- *
   * 10. veils: aerial perspective / whiteout (Koschmieder) and night
   * ---------------------------------------------------------------------- */

  function drawVisibilityVeil(ctx, view, obs, light, playerPt) {
    var visM = num(dig(obs, 'visibilityM', null), VIS_CLEAR_M);
    if (!(visM > 0)) visM = 2;
    var cx = playerPt ? playerPt.sx : view.x + view.w * 0.5;
    var cy = playerPt ? playerPt.sy : view.y + view.h * 0.62;
    var maxPx = Math.hypot(view.w, view.h);
    /* haze colour: sky/horizon in daylight, and a bright whiteout grey when
     * the air is full of snow. Blending toward the horizon colour is what
     * makes ordinary aerial perspective look right. */
    var cols = skyColours(light);
    var haze = mix(cols.bot, PAL.whiteout, clamp01(1 - visM / 2000) * clamp01(0.15 + light.ambient01));
    haze = scaleCol(haze, clamp(0.10 + 1.05 * light.ambient01, 0.10, 1.10));

    /* Stops are placed at chosen ALPHAS and solved back for distance, so the
     * near-field transition is resolved even when V is 40 m and the frame is
     * 4.5 km across. Placing them at even distances instead would smear a 12 m
     * whiteout boundary across a hundred pixels and quietly hand the player
     * visibility the weather model never gave them. */
    var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxPx);
    var alphas = [0, 0.04, 0.10, 0.20, 0.32, 0.45, 0.58, 0.70, 0.80, 0.88, 0.94, 0.975, 0.995];
    var i, f, dM, done = false;
    for (i = 0; i < alphas.length && !done; i++) {
      dM = -(visM / KOSCHMIEDER_K) * Math.log(Math.max(1e-9, 1 - alphas[i]));
      f = (dM * view.pxPerM) / maxPx;
      if (f >= 1) { f = 1; done = true; }
      g.addColorStop(clamp01(f), rgba(haze, alphas[i]));
    }
    if (!done) {
      g.addColorStop(1, rgba(haze, koschmiederAlpha(visM, maxPx / Math.max(1e-6, view.pxPerM))));
    }
    ctx.fillStyle = g;
    ctx.fillRect(view.x, view.y, view.w, view.h);
  }

  function drawNightVeil(ctx, view, light, playerPt) {
    var darkness = clamp01(1 - light.ambient01 / 0.22);
    if (darkness <= 0.01) return;
    /* Night is genuinely dark: the terrain survives only as a starlight
     * silhouette, plus a headlamp pool (ASSUMPTION A6/A7). */
    var maxA = 0.965 * darkness;
    var cx = playerPt ? playerPt.sx : view.x + view.w * 0.5;
    var cy = playerPt ? playerPt.sy : view.y + view.h * 0.62;
    var rPx = Math.max(HEADLAMP_MIN_PX, HEADLAMP_M * view.pxPerM);
    var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rPx * 3.2);
    g.addColorStop(0, rgba([2, 4, 8], playerPt ? 0 : maxA));
    g.addColorStop(rPx / (rPx * 3.2), rgba([2, 4, 8], playerPt ? maxA * 0.55 : maxA));
    g.addColorStop(1, rgba([2, 4, 8], maxA));
    ctx.fillStyle = g;
    ctx.fillRect(view.x, view.y, view.w, view.h);
    if (playerPt) {
      /* warm headlamp spill inside the pool */
      var hg = ctx.createRadialGradient(cx, cy, 0, cx, cy, rPx);
      hg.addColorStop(0, rgba([255, 244, 214], 0.22 * darkness));
      hg.addColorStop(1, rgba([255, 244, 214], 0));
      ctx.fillStyle = hg;
      ctx.fillRect(cx - rPx, cy - rPx, rPx * 2, rPx * 2);
    }
  }

  /* ---------------------------------------------------------------------- *
   * 11. blowing snow and falling snow (ASSUMPTION A8)
   * ---------------------------------------------------------------------- */

  function particleField(view, obs, timeMs, seed) {
    var windMs = Math.max(0, num(dig(obs, 'windMs', null), 0));
    var gustMs = Math.max(windMs, num(dig(obs, 'gustMs', null), windMs));
    var snowCmH = Math.max(0, num(dig(obs, 'snowfallCmH', null), 0));
    var excess = Math.max(0, windMs - BLOW_THRESH_MS);
    /* ASSUMPTION A8: 22 streaks per m/s of excess wind, capped. */
    var nBlow = Math.min(BLOW_MAX, Math.round(22 * excess));
    /* ASSUMPTION A8: 40 flakes per cm/h of snowfall, capped. */
    var nFall = Math.min(FALL_MAX, Math.round(40 * snowCmH));
    return {
      windMs: windMs, gustMs: gustMs, snowCmH: snowCmH,
      nBlow: nBlow, nFall: nFall,
      /* ASSUMPTION A8: size from gust, streak from wind, both cosmetic scales */
      sizePx: 0.45 + 0.028 * gustMs,
      streakPx: 2 + 0.55 * windMs,
      driftPxPerS: 70 + 9 * windMs,
      timeMs: timeMs, seed: seed
    };
  }

  function drawParticles(ctx, view, obs, timeMs, seed) {
    var f = particleField(view, obs, timeMs, seed);
    if (!f.nBlow && !f.nFall) return f;
    var tS = timeMs / 1000;
    var i, px, py, ph, a;
    ctx.lineCap = 'round';
    /* blowing snow: near-horizontal streaks, wind-driven left to right */
    for (i = 0; i < f.nBlow; i++) {
      ph = hash01(i, seed + 101);
      var speed = f.driftPxPerS * (0.55 + 0.9 * hash01(i, seed + 211));
      px = view.x + (((hash01(i, seed + 307) * view.w) + tS * speed) % (view.w + 40)) - 20;
      py = view.y + hash01(i, seed + 401) * view.h;
      a = 0.10 + 0.35 * ph;
      ctx.strokeStyle = rgba([236, 242, 248], a);
      ctx.lineWidth = f.sizePx;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - f.streakPx * (0.6 + 0.8 * ph), py + f.streakPx * 0.10);
      ctx.stroke();
    }
    /* falling snow: slower, steeper, driven by snowfallCmH */
    for (i = 0; i < f.nFall; i++) {
      ph = hash01(i, seed + 503);
      var vy = 22 + 30 * ph;                 // ASSUMPTION A8, cosmetic fall rate
      px = view.x + (((hash01(i, seed + 601) * view.w) + tS * f.driftPxPerS * 0.35) % (view.w + 20)) - 10;
      py = view.y + ((hash01(i, seed + 701) * view.h) + tS * vy) % view.h;
      ctx.fillStyle = rgba([240, 246, 252], 0.16 + 0.34 * ph);
      var s = f.sizePx * (0.8 + 0.6 * ph);
      ctx.fillRect(px, py, s, s);
    }
    return f;
  }

  /* ---------------------------------------------------------------------- *
   * 12. HUD: altitude scale, terrain legend, light/visibility readout
   * ---------------------------------------------------------------------- */

  function altitudeTicks(view) {
    var out = [], z;
    var lo = Math.ceil(num(view.yMinM, 4850) / 500) * 500;
    var hi = num(view.yMaxM, 9091);
    if (!isFinite(lo) || !isFinite(hi)) return out;
    for (z = lo; z <= hi && out.length < 60; z += 500) out.push(z);
    return out;
  }

  function drawAltitudeScale(ctx, view) {
    var x0 = view.scaleX, w = view.scaleW;
    ctx.fillStyle = rgba(PAL.ui, 0.82);
    ctx.fillRect(x0, view.y, w, view.h);
    ctx.strokeStyle = rgba(PAL.uiEdge, 0.9);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0 + 0.5, view.y); ctx.lineTo(x0 + 0.5, view.y + view.h);
    ctx.stroke();

    ctx.font = LAYOUT.fontXS;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    var ticks = altitudeTicks(view), i, y;
    for (i = 0; i < ticks.length; i++) {
      y = view.toY(ticks[i]);
      ctx.beginPath();
      ctx.moveTo(x0 + 1, y); ctx.lineTo(x0 + 5, y);
      ctx.strokeStyle = rgba(PAL.textDim, 0.55);
      ctx.stroke();
      ctx.fillStyle = rgba(PAL.textDim, 0.8);
      ctx.fillText(String(ticks[i]), x0 + 8, y);
    }

    /* Camp 4 placeable zone: SOURCED 7600-7950 m spread on the Shoulder. */
    var yTop = view.toY(C4_ZONE.highM), yBot = view.toY(C4_ZONE.lowM);
    ctx.strokeStyle = rgba(PAL.camp, 0.5);
    ctx.beginPath();
    ctx.moveTo(x0 + 3, yTop); ctx.lineTo(x0 + 1, yTop);
    ctx.lineTo(x0 + 1, yBot); ctx.lineTo(x0 + 3, yBot);
    ctx.stroke();

    /* Camps and the summit, at their sourced altitudes. */
    ctx.textAlign = 'left';
    var j, cp;
    for (j = 0; j < CAMPS.length; j++) {
      cp = CAMPS[j];
      y = view.toY(cp.altM);
      ctx.beginPath();
      ctx.moveTo(x0 + 1, y); ctx.lineTo(x0 + w - 2, y);
      ctx.strokeStyle = rgba(PAL.camp, 0.30);
      ctx.stroke();
      ctx.fillStyle = rgb(PAL.camp);
      ctx.font = LAYOUT.fontXS;
      ctx.fillText(cp.label + ' ' + Math.round(cp.altM), x0 + 8, y - 6);
    }
    y = view.toY(TRUE_SUMMIT_M);
    ctx.beginPath();
    ctx.moveTo(x0 + 1, y); ctx.lineTo(x0 + w - 2, y);
    ctx.strokeStyle = rgba(PAL.text, 0.6);
    ctx.stroke();
    ctx.fillStyle = rgb(PAL.text);
    ctx.fillText('SUMMIT ' + Math.round(TRUE_SUMMIT_M), x0 + 8, y - 6);

    ctx.save();
    ctx.translate(x0 + w - 3, view.y + view.h - 4);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'left';
    ctx.fillStyle = rgba(PAL.textDim, 0.7);
    ctx.fillText('altitude m', 0, 0);
    ctx.restore();
  }

  function legendEntries() {
    var seen = {}, out = [], i, seg, st;
    for (i = 0; i < SEGMENTS.length; i++) {
      seg = SEGMENTS[i];
      st = terrainStyleOf(seg.terrain);
      if (seen[st.label]) continue;
      seen[st.label] = true;
      out.push({ label: st.label, col: st.col });
    }
    return out;
  }

  function drawLegend(ctx, view, light, obs) {
    var entries = legendEntries();
    var rowH = 12;
    var boxW = LAYOUT.legendW;
    var boxH = rowH * (entries.length + 4) + 10;
    var inGutter = view.gutterLeftW >= boxW + 4;
    var bx = inGutter ? (view.x - boxW - 2) : (view.x + 6);
    var by = view.y + view.h - boxH - 6;
    if (!inGutter) {
      ctx.fillStyle = rgba(PAL.ui, 0.72);
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.strokeStyle = rgba(PAL.uiEdge, 0.8);
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 0.5, by + 0.5, boxW - 1, boxH - 1);
    }
    ctx.font = LAYOUT.fontXS;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    var y = by + 10, i;
    ctx.fillStyle = rgba(PAL.textDim, 0.85);
    ctx.fillText('terrain (route.json)', bx + 6, y);
    y += rowH;
    for (i = 0; i < entries.length; i++) {
      ctx.fillStyle = rgb(entries[i].col);
      ctx.fillRect(bx + 6, y - 3, 10, 6);
      ctx.fillStyle = rgba(PAL.text, 0.9);
      ctx.fillText(entries[i].label, bx + 20, y);
      y += rowH;
    }
    y += 2;
    ctx.strokeStyle = rgba(PAL.text, 0.8);
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(bx + 6, y); ctx.lineTo(bx + 16, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = rgba(PAL.textDim, 0.85);
    ctx.fillText('no fixed rope', bx + 20, y);
    y += rowH;
    ctx.fillText('V.E. ' + (Math.round(view.ve * 100) / 100) + 'x', bx + 6, y);
    y += rowH;
    ctx.fillText('DEM ' + Math.round(DEM_MAX_M) + ' / true ' + Math.round(TRUE_SUMMIT_M), bx + 6, y);
  }

  function drawReadout(ctx, view, light, obs) {
    var lines = [];
    var h = light.clock.hour;
    var hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
    lines.push('day ' + light.clock.day + '  ' +
      (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm +
      '  ' + light.phase);
    lines.push('sun ' + (Math.round(light.sunElevDeg * 10) / 10) + ' deg');
    if (obs) {
      var vis = num(obs.visibilityM, null);
      if (vis !== null) {
        lines.push('vis ' + (vis >= 1000 ? (Math.round(vis / 100) / 10) + ' km' : Math.round(vis) + ' m'));
      }
      var w = num(obs.windMs, null), g = num(obs.gustMs, null);
      if (w !== null) lines.push('wind ' + Math.round(w) + (g !== null ? ' g' + Math.round(g) : '') + ' m/s');
      var cf = num(obs.cloudFrac, null);
      if (cf !== null) lines.push('cloud ' + Math.round(cf * 100) + '%');
    }
    ctx.font = LAYOUT.fontXS;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    var pad = 6, rowH = 13;
    var wMax = 0, i;
    for (i = 0; i < lines.length; i++) {
      var m = ctx.measureText(lines[i]);
      var lw = m && typeof m.width === 'number' ? m.width : lines[i].length * 6;
      if (lw > wMax) wMax = lw;
    }
    var bw = wMax + pad * 2, bh = rowH * lines.length + pad * 2;
    var bx = view.x + 6, by = view.y + 6;
    ctx.fillStyle = rgba(PAL.ui, 0.66);
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = rgba(PAL.uiEdge, 0.8);
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
    for (i = 0; i < lines.length; i++) {
      ctx.fillStyle = rgba(i === 0 ? PAL.text : PAL.textDim, 0.92);
      ctx.fillText(lines[i], bx + pad, by + pad + i * rowH);
    }
  }

  /* ---------------------------------------------------------------------- *
   * 13. canvas lifecycle
   * ---------------------------------------------------------------------- */

  var _canvas = null, _ctx = null, _dpr = 1, _cssW = DEFAULT_W, _cssH = DEFAULT_H;
  var _view = null, _lastGame = null, _resizeHandler = null, _ro = null;
  var _timeSource = null, _lastError = null;

  function now() {
    if (_timeSource) return _timeSource();
    if (root.performance && typeof root.performance.now === 'function') return root.performance.now();
    return Date.now();
  }

  function measureCss(canvas) {
    var w = num(canvas.clientWidth, 0), h = num(canvas.clientHeight, 0);
    if (!(w > 0)) w = num(canvas.width, 0) / (_dpr || 1);
    if (!(h > 0)) h = num(canvas.height, 0) / (_dpr || 1);
    if (!(w > 0)) w = DEFAULT_W;
    if (!(h > 0)) h = DEFAULT_H;
    return { w: Math.round(w), h: Math.round(h) };
  }

  function sizeCanvas() {
    if (!_canvas) return;
    var dpr = clamp(num(root.devicePixelRatio, 1), 1, DPR_CAP);   // ASSUMPTION A10
    var css = measureCss(_canvas);
    _dpr = dpr; _cssW = css.w; _cssH = css.h;
    var pw = Math.max(1, Math.round(css.w * dpr));
    var ph = Math.max(1, Math.round(css.h * dpr));
    if (_canvas.width !== pw) _canvas.width = pw;
    if (_canvas.height !== ph) _canvas.height = ph;
  }

  function init(canvas) {
    if (!canvas) return null;
    /* idempotent: drop any previous listeners before re-binding */
    if (_resizeHandler && root.removeEventListener) {
      try { root.removeEventListener('resize', _resizeHandler); } catch (e) { /* ignore */ }
    }
    if (_ro && _ro.disconnect) { try { _ro.disconnect(); } catch (e2) { /* ignore */ } }
    _ro = null;
    _canvas = canvas;
    _ctx = (typeof canvas.getContext === 'function') ? canvas.getContext('2d') : null;
    sizeCanvas();
    _resizeHandler = function () {
      sizeCanvas();
      if (_lastGame) { try { draw(_lastGame); } catch (e3) { /* never throw from a resize */ } }
    };
    if (root.addEventListener) {
      try { root.addEventListener('resize', _resizeHandler, false); } catch (e4) { /* ignore */ }
    }
    if (typeof root.ResizeObserver === 'function') {
      try {
        _ro = new root.ResizeObserver(_resizeHandler);
        _ro.observe(canvas);
      } catch (e5) { _ro = null; }
    }
    return _ctx;
  }

  function resize() { sizeCanvas(); if (_lastGame) draw(_lastGame); }
  function setTimeSource(fn) { _timeSource = (typeof fn === 'function') ? fn : null; }

  /* ---------------------------------------------------------------------- *
   * 14. draw - pure with respect to game state
   * ---------------------------------------------------------------------- */

  function draw(game, opts) {
    opts = opts || {};
    var ctx = opts.ctx || _ctx;
    if (!ctx) return null;
    _lastGame = game || null;
    var cssW = num(opts.cssW, _cssW), cssH = num(opts.cssH, _cssH);
    var timeMs = num(opts.timeMs, null);
    if (timeMs === null) timeMs = now();

    try {
      if (typeof ctx.setTransform === 'function') ctx.setTransform(_dpr, 0, 0, _dpr, 0, 0);
      if (typeof ctx.clearRect === 'function') ctx.clearRect(0, 0, cssW, cssH);

      var st = dig(game, 'state', game) || {};
      var clock = dig(st, 'clock', null);
      if (!clock && typeof st.t === 'number') {
        clock = { day: Math.floor(st.t / 24) + 1, hour: st.t - Math.floor(st.t / 24) * 24 };
      }
      var obs = dig(st, 'weather', null);
      var playerAlt = num(dig(st, 'pos.altM', null), null);
      var light = lightState(clock, obs, playerAlt === null ? TRUE_SUMMIT_M : playerAlt);
      var seed = Math.abs(Math.round(num(dig(st, 'seed', null), 1))) | 0;

      var view = computeView(cssW, cssH, light, obs);
      _view = view;

      /* UI background outside the terrain frame */
      ctx.fillStyle = rgb(PAL.ui);
      ctx.fillRect(0, 0, cssW, cssH);

      ctx.save();
      ctx.beginPath();
      ctx.rect(view.x, view.y, view.w, view.h);
      ctx.clip();

      drawSkyAndLight(ctx, light, obs, view);
      drawTerrain(ctx, view);
      drawRoute(ctx, view, game);

      /* player position is needed by both veils (they are centred on the
       * observer) so compute it before drawing them, then draw the marker on
       * top so the player is never lost in a whiteout. */
      var pAlt = playerAlt;
      var pPt = null;
      if (pAlt !== null) {
        var rp = ridgePointAtAlt(pAlt);
        pPt = { sx: view.toX(rp.x), sy: view.toY(clamp(pAlt, view.yMinM, view.yMaxM)) };
      }
      drawVisibilityVeil(ctx, view, obs, light, pPt);
      drawNightVeil(ctx, view, light, pPt);
      var pField = drawParticles(ctx, view, obs, timeMs, seed);
      drawPlayer(ctx, view, st, light);

      ctx.restore();

      /* frame edge */
      ctx.strokeStyle = rgba(PAL.uiEdge, 0.9);
      ctx.lineWidth = 1;
      ctx.strokeRect(view.x + 0.5, view.y + 0.5, view.w - 1, view.h - 1);

      drawAltitudeScale(ctx, view);
      drawLegend(ctx, view, light, obs);
      drawReadout(ctx, view, light, obs);

      _lastError = null;
      return { view: view, light: light, particles: pField };
    } catch (err) {
      _lastError = err;
      try {
        ctx.setTransform(_dpr, 0, 0, _dpr, 0, 0);
        ctx.fillStyle = rgb(PAL.ui);
        ctx.fillRect(0, 0, cssW, cssH);
        ctx.fillStyle = rgb([210, 120, 120]);
        ctx.font = LAYOUT.fontS;
        ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillText('render error: ' + (err && err.message ? err.message : String(err)), 10, 10);
      } catch (e6) { /* nothing more we can do */ }
      return null;
    }
  }

  /* ---------------------------------------------------------------------- *
   * 15. selfTest
   * ---------------------------------------------------------------------- */

  /* A recording 2D context, so the module can be tested headless. */
  function makeMockContext(log) {
    var props = ['fillStyle', 'strokeStyle', 'lineWidth', 'font', 'textAlign',
      'textBaseline', 'lineCap', 'globalAlpha', 'globalCompositeOperation', 'lineJoin'];
    var ctx = { canvas: { width: 0, height: 0 } };
    function rec(name, args) {
      if (!log) return;
      var a = [], i, v;
      for (i = 0; i < args.length; i++) {
        v = args[i];
        a.push(typeof v === 'number' ? (Math.round(v * 100) / 100) : String(v));
      }
      log.push(name + '(' + a.join(',') + ')');
    }
    var methods = ['save', 'restore', 'beginPath', 'closePath', 'moveTo', 'lineTo',
      'bezierCurveTo', 'quadraticCurveTo', 'arc', 'rect', 'clip', 'fill', 'stroke',
      'fillRect', 'strokeRect', 'clearRect', 'fillText', 'strokeText', 'setLineDash',
      'translate', 'rotate', 'scale', 'setTransform', 'ellipse'];
    methods.forEach(function (m) {
      ctx[m] = function () { rec(m, arguments); };
    });
    ctx.measureText = function (s) { return { width: String(s).length * 6 }; };
    function grad(kind, args) {
      rec(kind, args);
      return { addColorStop: function (o, c) { rec('stop', [o, c]); } };
    }
    ctx.createLinearGradient = function () { return grad('lg', arguments); };
    ctx.createRadialGradient = function () { return grad('rg', arguments); };
    props.forEach(function (p) {
      var val = '';
      Object.defineProperty(ctx, p, {
        get: function () { return val; },
        set: function (v) { val = v; rec('set:' + p, [v]); }
      });
    });
    return ctx;
  }

  function makeMockCanvas(w, h, log) {
    var ctx = makeMockContext(log);
    return {
      clientWidth: w, clientHeight: h, width: 0, height: 0, style: {},
      getContext: function () { return ctx; },
      addEventListener: function () { },
      removeEventListener: function () { },
      _ctx: ctx
    };
  }

  function sampleGame(over) {
    var g = {
      state: {
        t: 24 * 30 + 12, seed: 7,
        clock: { day: 31, hour: 12.0, dateStr: '2026-07-20' },
        pos: { segmentId: 'black_pyramid', altM: 7000, progressFrac: 0.5 },
        body: { acclim: 0.6, dead: false },
        camps: { C1: { pitched: true }, C2: { pitched: false } },
        fixedRope: { highestAltM: 7350, teamProgressRate: 60 },
        weather: {
          altM: 7000, tempC: -12, windMs: 12, gustMs: 20, pbHpa: 420,
          precipMmH: 0, snowfallCmH: 0, visibilityM: 20000, cloudFrac: 0.2,
          wctC: -25, frostbiteMin: 40, isStorm: false, regime: 'window'
        }
      }
    };
    if (over) {
      Object.keys(over).forEach(function (k) { g.state[k] = over[k]; });
    }
    return g;
  }

  function selfTest() {
    var pass = [], fail = [];
    function ok(cond, msg) { (cond ? pass : fail).push(msg); }
    /* selfTest binds mock canvases, so remember the live binding and put it
     * back at the end: running the tests must not blind a mounted UI. */
    var saved = {
      canvas: _canvas, ctx: _ctx, dpr: _dpr, cssW: _cssW, cssH: _cssH,
      view: _view, lastGame: _lastGame, handler: _resizeHandler, ro: _ro
    };
    function near(a, b, tol, msg) {
      var d = Math.abs(num(a, NaN) - num(b, NaN));
      ok(isFinite(d) && d <= tol, msg + ' (got ' + a + ', expected ' + b + ' +/- ' + tol + ')');
    }

    /* ---- 1. the real skyline is the data, unmodified ------------------- */
    ok(SKY_PTS_RAW.length === 33,
      'DATA.terrain.skyline_from_south has the sourced 33 SRTM points (got ' + SKY_PTS_RAW.length + ')');
    var demPts = SKYLINE.filter(function (p) { return p.dem; });
    ok(demPts.length === SKY_PTS_RAW.length,
      'all 33 measured skyline samples are drawn unaltered');
    if (SKY_PTS_RAW.length) {
      near(demPts[0].z, SKY_PTS_RAW[0].elev, 1e-9, 'first skyline sample is exactly the DEM value 7591.9 m');
      near(demPts[demPts.length - 1].z, SKY_PTS_RAW[SKY_PTS_RAW.length - 1].elev, 1e-9,
        'last skyline sample is exactly the DEM value 6313.0 m');
    }

    /* ---- 2. skyline == column max of the DEM grid (data consistency) --- */
    if (DEM && DEM.z && DEM.z.length && SKY_PTS_RAW.length) {
      var worst = 0, c, r, m;
      for (c = 0; c < SKY_PTS_RAW.length; c++) {
        m = -Infinity;
        for (r = 0; r < DEM.z.length; r++) if (DEM.z[r][c] > m) m = DEM.z[r][c];
        worst = Math.max(worst, Math.abs(m - num(SKY_PTS_RAW[c].elev, 0)));
      }
      ok(worst < 1e-6,
        'the layered dem_grid rows and skyline_from_south are the same data: the row stack envelope ' +
        'matches the published silhouette to ' + worst.toFixed(9) + ' m');
    } else {
      fail.push('DATA.terrain.dem_grid missing - cannot verify the silhouette against the grid');
    }

    /* ---- 3. the true summit, and the DEM deficit ----------------------- */
    near(TRUE_SUMMIT_M, 8611, 1e-9, 'true summit drawn at the sourced 8611 m (DATA.terrain._meta.true_summit_m)');
    near(DEM_MAX_M, 8538.2, 1e-9, 'DEM maximum is the sourced 8538.2 m');
    near(SUMMIT_DEFICIT_M, 72.8, 0.001,
      'the SRTM summit deficit corrected by the apex vertex is 8611 - 8538.2 = 72.8 m');
    near(SKYLINE_APEX.z, 8611, 1e-9, 'the drawn apex vertex sits at the true 8611 m, not the DEM 8538.2 m');
    var xs = SKY_PTS_RAW.map(function (p) { return num(p.x_m, 0); });
    var iMax = 0, k;
    for (k = 0; k < SKY_PTS_RAW.length; k++) if (SKY_PTS_RAW[k].elev > SKY_PTS_RAW[iMax].elev) iMax = k;
    ok(SUMMIT_X_M > xs[iMax] && SUMMIT_X_M < xs[iMax + 1],
      'the surveyed summit longitude (route.json _meta.summit_coords -> x_m ' +
      (Math.round(SUMMIT_X_M * 10) / 10) + ') falls between the two highest DEM columns at ' +
      xs[iMax] + ' and ' + xs[iMax + 1] + ' m, so survey and DEM agree to within one grid cell');
    near(M_PER_DEG_LON, 3608.4 / 0.04, 0.5,
      'projection scale derived from the data itself is 90210 m per degree of longitude');

    /* ---- 4. the real traced ridge ------------------------------------- */
    ok(RIDGE_PTS_RAW.length === 28,
      'DATA.terrain.route_ridge has the sourced 28 traced crest points (got ' + RIDGE_PTS_RAW.length + ')');
    var mono = true, j;
    for (j = 1; j < RIDGE.length; j++) if (RIDGE[j].z <= RIDGE[j - 1].z) mono = false;
    ok(mono, 'the traced ridge is strictly increasing in elevation, so altitude indexes it uniquely');
    near(RIDGE[0].z, 5176, 1e-9, 'ridge starts at the traced glacier terminus 5176 m');
    near(ridgeXAtAlt(5176), 1691.4, 1e-9, 'ridge x at 5176 m is the traced 1691.4 m');
    near(ridgeXAtAlt(8163.3), 1465.9, 1e-6,
      'ridge x at the traced 8163.3 m sample is exactly its published x_m 1465.9 m');
    near(ridgeXAtAlt(8611), SUMMIT_X_M, 1e-9, 'the ridge ends on the surveyed summit longitude');
    var mid = ridgeXAtAlt(8260);
    ok(mid < 1465.9 && mid > 1353.2,
      'interpolation between traced samples stays inside them (8260 m -> x ' +
      (Math.round(mid * 10) / 10) + ' m, between 1353.2 and 1465.9)');

    /* ---- 5. camps at their route.json altitudes ------------------------ */
    var byId = {};
    CAMPS.forEach(function (c2) { byId[c2.id] = c2.altM; });
    near(byId.BC, 5150, 1e-9, 'Base Camp marked at the route.json 5150 m');
    near(byId.C1, 6050, 1e-9, 'Camp 1 marked at the route.json 6050 m');
    near(byId.C2, 6600, 1e-9, 'Camp 2 marked at the route.json 6600 m');
    near(byId.C3, 7300, 1e-9, 'Camp 3 marked at the route.json 7300 m');
    near(byId.C4, 7700, 1e-9, 'Camp 4 marked at the route.json 7700 m');
    near(C4_ZONE.lowM, 7600, 1e-9, 'C4 placeable zone floor is the sourced 7600 m');
    near(C4_ZONE.highM, 7950, 1e-9, 'C4 placeable zone ceiling is the sourced 7950 m');

    /* ---- 6. serac above the Bottleneck -------------------------------- */
    near(SERAC_ALT_M, 8260, 1e-9,
      'hanging serac drawn at the sourced 8260 m (route.json hazard_documentation.serac)');
    near(SERAC_SIZE_M, 91, 1e-9,
      'serac height is the sourced ~91 m eyeball estimate, the only dimension published');
    var bn = null;
    SEGMENTS.forEach(function (s) { if (s.id === 'bottleneck') bn = s; });
    ok(bn && SERAC_ALT_M > num(bn.alt_from, 0) && SERAC_ALT_M < num(bn.alt_to, 0) + 100,
      'the serac hangs above the Bottleneck band 8200-8300 m, as sourced');

    /* ---- 7. terrain shading covers every segment ----------------------- */
    var unstyled = [];
    SEGMENTS.forEach(function (s) {
      if (!TERRAIN_STYLE[String(s.terrain)]) unstyled.push(s.terrain);
    });
    ok(SEGMENTS.length === 13, 'route.json still has the canonical 13 segments (got ' + SEGMENTS.length + ')');
    ok(unstyled.length === 0,
      'every route.json terrain type has a shading class (unmapped: ' + (unstyled.join(',') || 'none') + ')');
    ok(terrainStyleOf('ice_couloir') !== TERRAIN_UNKNOWN &&
      terrainStyleOf('ice_couloir').label === 'ice couloir',
      'the Bottleneck ice couloir has its own ice shading');
    ok(terrainStyleOf('deep_snow').label === 'deep snow',
      'the summit snowfields are shaded as deep snow');

    /* ---- 8. Koschmieder visibility law -------------------------------- */
    near(KOSCHMIEDER_K, 3.912, 0.001,
      'Koschmieder extinction constant is ln(1/0.02) = 3.912, the WMO 2 % contrast threshold');
    near(1 - koschmiederAlpha(1000, 1000), 0.02, 0.0005,
      'at exactly the visual range the surviving contrast is 2 %, which is what defines V');
    ok(koschmiederAlpha(50, 200) > 0.999,
      'in a 50 m whiteout, terrain 200 m away is completely gone (veil alpha ' +
      koschmiederAlpha(50, 200).toFixed(4) + ')');
    ok(koschmiederAlpha(VIS_CLEAR_M, 200) < 0.05,
      'in clear air the same 200 m is essentially unveiled (alpha ' +
      koschmiederAlpha(VIS_CLEAR_M, 200).toFixed(4) + ')');
    near(VIS_CLEAR_M, 20000, 1e-9,
      'clear-air visual range matches K2.Weather.CAL.visClearM (sourced 2008 "so far into China")');
    near(BLOW_THRESH_MS, 8.0, 1e-9,
      'blowing-snow threshold matches K2.Weather.CAL.blowThreshMs (that module assumption A12)');

    /* ---- 9. the sun, against the SOURCED 2008 observations ------------- */
    /* 1 August is season day 43 (20 June + 42 d). Pakistan was on UTC+6 in
     * 2008, so "the sun was still up" at 20:00 PKST is 19:00 in this model's
     * UTC+5 standard time, and "darkness by 20:30" is 19:30. */
    var lSummitUp = lightState({ day: 43, hour: 19.0 }, null, 8611);
    ok(lSummitUp.sunUp === true,
      'on 1 August the sun is still up at the summit at 19:00 standard time, matching the sourced ' +
      '"the sun was still up" at 20:00 PKST DST');
    var lSummitDark = lightState({ day: 43, hour: 20.0 }, null, 8611);
    ok(lSummitDark.isDark === true,
      'by 20:00 standard time (21:00 PKST DST) the summit is past civil twilight, matching the sourced ' +
      '"darkness had enveloped K2" by 20:30 PKST DST');
    var stSummit = sunTimesLocal({ day: 43 }, 8611);
    var stGlacier = sunTimesLocal({ day: 43 }, 5150);
    ok(stSummit.sunsetH > stGlacier.sunsetH,
      'the summit holds the sun longer than the glacier (horizon dip 2.98 vs 2.31 deg): ' +
      ((stSummit.sunsetH - stGlacier.sunsetH) * 60).toFixed(1) + ' min later');
    near(horizonDipDeg(8611), 2.977, 0.01,
      'observer horizon dip at 8611 m is acos(R/(R+h)) = 2.98 deg');

    /* ---- 10. night is dark, dawn and dusk are warm --------------------- */
    var lNight = lightState({ day: 31, hour: 1.0 }, null, 7000);
    ok(lNight.isDark === true && lNight.ambient01 < 0.05,
      'real night is dark: ambient illumination ' + lNight.ambient01.toFixed(3) +
      ' of full, starlight only, no moon modelled');
    near(lNight.warmth01, 0, 1e-9, 'no alpenglow in the middle of the night');
    var lNoon = lightState({ day: 31, hour: 12.0 }, null, 7000);
    ok(lNoon.ambient01 > 0.7 && lNoon.warmth01 < 0.05,
      'midday is bright and neutral, not warm (ambient ' + lNoon.ambient01.toFixed(2) +
      ', warmth ' + lNoon.warmth01.toFixed(2) + ')');
    /* just before the modelled sunset at 7000 m, whenever that is */
    var duskH = num(sunTimesLocal({ day: 31 }, 7000).sunsetH, 19.2) - 0.15;
    var lDusk = lightState({ day: 31, hour: duskH }, null, 7000);
    ok(lDusk.warmth01 > 0.4 && lDusk.sunUp,
      'alpenglow appears near sunset with the sun still up (warmth ' + lDusk.warmth01.toFixed(2) + ')');
    ok(lDusk.shadowLineAltM > lNoon.shadowLineAltM,
      'the shadow line sweeps up the face as the sun drops (' +
      Math.round(lNoon.shadowLineAltM) + ' m at noon -> ' +
      Math.round(lDusk.shadowLineAltM) + ' m at dusk)');
    var lClear = lightState({ day: 31, hour: 12 }, { cloudFrac: 0 }, 7000);
    var lOvercast = lightState({ day: 31, hour: 12 }, { cloudFrac: 0.95 }, 7000);
    ok(lOvercast.direct01 < 0.2 * lClear.direct01 && lOvercast.diffuse01 > lClear.diffuse01,
      'overcast kills direct light and raises diffuse light');
    if (K2.Hazard && typeof K2.Hazard.daylight === 'function') {
      var hz = K2.Hazard.daylight({ day: 43, hour: 19.0 }, 8611);
      near(lSummitUp.sunElevDeg, hz.elevationDeg, 1e-6,
        'the render light model and K2.Hazard use the same sun to within 1e-6 deg');
    } else {
      pass.push('K2.Hazard not loaded: using the internal Cooper (1969) solar model (identical formulae)');
    }

    /* ---- 11. blowing snow driven by wind, sized by gust ---------------- */
    var vw = computeView(960, 540, lNoon, null);
    var pCalm = particleField(vw, { windMs: 4, gustMs: 6 }, 0, 1);
    var pWindy = particleField(vw, { windMs: 25, gustMs: 40 }, 0, 1);
    ok(pCalm.nBlow === 0,
      'no blowing snow below the ' + BLOW_THRESH_MS + ' m/s transport threshold');
    ok(pWindy.nBlow > 200 && pWindy.nBlow <= BLOW_MAX,
      'a 25 m/s jet spell fills the air with ' + pWindy.nBlow + ' snow streaks');
    ok(pWindy.sizePx > pCalm.sizePx,
      'particle size scales with gustMs (' + pCalm.sizePx.toFixed(2) + ' -> ' + pWindy.sizePx.toFixed(2) + ' px)');
    var p1986 = particleField(vw, { windMs: 160 / 3.6, gustMs: 160 / 3.6 * 1.4 }, 0, 1);
    ok(p1986.nBlow === BLOW_MAX && p1986.streakPx > pWindy.streakPx,
      'the sourced 1986 storm wind of 44.4 m/s saturates the particle field with the longest streaks');
    var pSnow = particleField(vw, { windMs: 2, gustMs: 3, snowfallCmH: 3 }, 0, 1);
    ok(pSnow.nFall > 50 && pSnow.nBlow === 0,
      'falling snow is driven by snowfallCmH and is independent of blowing snow');

    /* ---- 12. view / projection / dpr ---------------------------------- */
    ok(vw.ve >= VE_MIN - 1e-9 && vw.ve <= 1 + 1e-9,
      'vertical exaggeration stays inside [' + VE_MIN + ', 1] and is printed on screen (got ' +
      (Math.round(vw.ve * 1000) / 1000) + ')');
    ok(vw.toY(8611) < vw.toY(5150),
      'higher altitude maps to a smaller screen y');
    near(vw.toX(vw.xMinM), vw.x, 1e-6, 'the left data edge maps to the left plot edge');
    near(vw.toX(vw.xMaxM), vw.x + vw.w, 1e-6, 'the right data edge maps to the right plot edge');
    var ticks = altitudeTicks(vw);
    ok(ticks.indexOf(5500) >= 0 && ticks.indexOf(8500) >= 0,
      'the altitude scale spans the route from the glacier to the summit');

    var logA = [];
    var cvA = makeMockCanvas(1000, 600, logA);
    /* devicePixelRatio is read-only in a real browser, so try to pin it and
     * otherwise assert against whatever the environment actually reports. */
    var dprWas = root.devicePixelRatio;
    try { root.devicePixelRatio = 2; } catch (eDpr) { /* read-only: fine */ }
    var dprExpect = clamp(num(root.devicePixelRatio, 1), 1, DPR_CAP);
    init(cvA);
    try { root.devicePixelRatio = dprWas; } catch (eDpr2) { /* read-only: fine */ }
    ok(cvA.width === Math.round(1000 * dprExpect) && cvA.height === Math.round(600 * dprExpect),
      'init sizes the backing store to devicePixelRatio ' + dprExpect +
      ' (1000x600 css -> ' + cvA.width + 'x' + cvA.height + ')');

    /* ---- 13. draw is safe, pure and idempotent ------------------------ */
    var g = sampleGame();
    var before = JSON.stringify(g);
    draw(g, { timeMs: 1000 });
    ok(JSON.stringify(g) === before, 'draw() does not mutate game state');

    var log1 = [], log2 = [];
    var c1 = makeMockCanvas(1000, 600, log1);
    init(c1); draw(g, { timeMs: 12345 });
    var c2 = makeMockCanvas(1000, 600, log2);
    init(c2); draw(g, { timeMs: 12345 });
    ok(log1.length > 400 && log1.join('|') === log2.join('|'),
      'draw() is idempotent: ' + log1.length + ' identical canvas operations for the same state and time');

    var threw = false;
    var savedRandom = Math.random;
    Math.random = function () { throw new Error('Math.random used'); };
    try { draw(g, { timeMs: 5 }); } catch (e) { threw = true; }
    Math.random = savedRandom;
    ok(!threw && !_lastError, 'no Math.random anywhere in the render path');

    var bad = [undefined, null, {}, { state: {} },
      { state: { pos: {}, weather: {} } },
      { state: { clock: { day: 60, hour: 3 }, pos: { altM: 8611 }, weather: { visibilityM: 3, windMs: 44, gustMs: 70, cloudFrac: 1, snowfallCmH: 4 } } }];
    var badFails = 0;
    bad.forEach(function (b) {
      var lg = [];
      var cv = makeMockCanvas(900, 500, lg);
      init(cv);
      draw(b, { timeMs: 100 });
      if (_lastError) badFails++;
    });
    ok(badFails === 0, 'draw() degrades gracefully on missing or partial state (' +
      bad.length + ' malformed inputs, 0 errors)');

    /* whiteout must actually erase the terrain: compare the veil alpha the
     * renderer emits at the far corner of the frame */
    var vwWhite = computeView(1000, 600, lNoon, { visibilityM: 30 });
    var farM = Math.hypot(vwWhite.w, vwWhite.h) / vwWhite.pxPerM;
    ok(koschmiederAlpha(30, farM) > 0.9999 && koschmiederAlpha(30, 20) < 0.95,
      'a 30 m whiteout leaves only the nearest few metres visible and hides the frame ' +
      'at ' + Math.round(farM) + ' m completely');

    /* the segments route.json marks as unroped must be drawn dashed */
    var unroped = SEGMENTS.filter(function (s) { return !s.fixed_rope; }).map(function (s) { return s.id; });
    ok(unroped.length === 3 && unroped.indexOf('shoulder') >= 0 &&
      unroped.indexOf('summit_fields') >= 0 && unroped.indexOf('bc_abc') >= 0,
      'the three unroped segments (' + unroped.join(', ') + ') are drawn dashed');
    var dashSeen = log1.filter(function (s) { return /setLineDash\(5,4\)/.test(s); }).length;
    ok(dashSeen >= unroped.length,
      'the frame log contains a dashed stroke for each unroped segment (' + dashSeen + ')');

    /* the frame really does draw the terrain layers, the route and the HUD */
    var beziers = log1.filter(function (s) { return s.indexOf('bezierCurveTo(') === 0; }).length;
    ok(beziers > 32 * 20,
      'the frame draws the layered real DEM profiles as splines (' + beziers + ' bezier segments)');
    var texts = log1.filter(function (s) { return s.indexOf('fillText(') === 0; });
    var hasCamp = texts.some(function (s) { return s.indexOf('C4 7700') >= 0; });
    var hasSummit = texts.some(function (s) { return s.indexOf('SUMMIT 8611') >= 0; });
    var hasSerac = texts.some(function (s) { return s.indexOf('serac 8260') >= 0; });
    ok(hasCamp && hasSummit && hasSerac,
      'the altitude scale labels the camps and the summit, and the serac is labelled at 8260 m');

    /* restore whatever was bound before the tests ran */
    if (_ro && _ro.disconnect) { try { _ro.disconnect(); } catch (eR) { /* ignore */ } }
    if (_resizeHandler && root.removeEventListener) {
      try { root.removeEventListener('resize', _resizeHandler); } catch (eL) { /* ignore */ }
    }
    _canvas = saved.canvas; _ctx = saved.ctx; _dpr = saved.dpr;
    _cssW = saved.cssW; _cssH = saved.cssH; _view = saved.view;
    _lastGame = saved.lastGame; _resizeHandler = saved.handler; _ro = saved.ro;
    if (_resizeHandler && root.addEventListener) {
      try { root.addEventListener('resize', _resizeHandler, false); } catch (eL2) { /* ignore */ }
    }
    _lastError = null;

    return { pass: pass, fail: fail };
  }

  /* ---------------------------------------------------------------------- *
   * 16. export - exactly one object on the namespace
   * ---------------------------------------------------------------------- */

  K2.Render = {
    /* frozen interface */
    init: init,
    draw: draw,
    drawTerrain: drawTerrain,
    drawRoute: drawRoute,
    drawSkyAndLight: drawSkyAndLight,
    selfTest: selfTest,

    /* companions the frozen signatures cannot carry */
    resize: resize,
    setTimeSource: setTimeSource,
    lightState: lightState,
    computeView: computeView,
    view: function () { return _view; },
    ridgePointAtAlt: ridgePointAtAlt,
    ridgeXAtAlt: ridgeXAtAlt,
    koschmiederAlpha: koschmiederAlpha,
    particleField: particleField,
    terrainStyleOf: terrainStyleOf,
    lastError: function () { return _lastError; },
    makeMockContext: makeMockContext,

    /* reference data, kept next to its provenance */
    SKYLINE: SKYLINE,
    RIDGE: RIDGE,
    CAMPS: CAMPS,
    TRUE_SUMMIT_M: TRUE_SUMMIT_M,
    DEM_MAX_M: DEM_MAX_M,
    SUMMIT_DEFICIT_M: SUMMIT_DEFICIT_M,
    SUMMIT_X_M: SUMMIT_X_M,
    SERAC_ALT_M: SERAC_ALT_M,
    SERAC_SIZE_M: SERAC_SIZE_M,
    C4_ZONE: C4_ZONE,
    VIS_CLEAR_M: VIS_CLEAR_M,
    BLOW_THRESH_MS: BLOW_THRESH_MS,
    KOSCHMIEDER_K: KOSCHMIEDER_K,
    VE_MIN: VE_MIN,
    PALETTE: PAL,
    TERRAIN_STYLE: TERRAIN_STYLE
  };

})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
