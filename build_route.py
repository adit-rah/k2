#!/usr/bin/env python3
"""Build the canonical K2 Abruzzi Spur route model.

Geometry backbone: SRTM 30m DEM (301 measured points, opentopodata) traced along
the SE ridge crest.  Feature classification, technical grades, hazard rates and
timings: documented sources in data/route_research.json.

Every segment records `angle_source` so the provenance of each slope angle is
auditable: "dem" = derived from the traced DEM profile, "documented" = taken from
literature because the 140 m DEM grid cannot resolve the feature.
"""
import json, math, os

HERE = os.path.dirname(os.path.abspath(__file__))
D = os.path.join(HERE, "data")

trace = json.load(open(os.path.join(D, "dem", "ridge_trace.json")))[::-1]  # base -> summit


def dem_angle(a0, a1):
    """Mean DEM slope angle over an altitude band, or None if unresolved."""
    dz = dh = 0.0
    for k in range(1, len(trace)):
        lo, hi = sorted((trace[k - 1]["elev"], trace[k]["elev"]))
        ov = min(hi, a1) - max(lo, a0)
        if ov <= 0 or hi == lo:
            continue
        f = ov / (hi - lo)
        dz += f * (trace[k]["elev"] - trace[k - 1]["elev"])
        dh += f * abs(trace[k]["horiz_m"] - trace[k - 1]["horiz_m"])
    if dz <= 0:
        return None
    return round(math.degrees(math.atan2(dz, dh)), 1) if dh else 90.0


# ---------------------------------------------------------------------------
# Segments.  angle=None -> take from DEM.  angle=<n> -> documented override.
# rock/ice/snow fractions drive gear requirements and fall consequence.
# haz: per-hour probabilities at BASE risk (weather multipliers applied at runtime)
# ---------------------------------------------------------------------------
SEG = [
    dict(id="bc_abc", name="Godwin-Austen Glacier", a0=5150, a1=5300, angle=None,
         terrain="glacier", grade=None, fixed=False, protect="rope team",
         haz=dict(crevasse=0.010), exposure=0.05,
         desc="Crevassed glacier flat below the spur. Roped travel; the only ground on the route where a rope team, not a fixed line, is the protection."),
    dict(id="spur_base", name="Base of the Spur", a0=5300, a1=6050, angle=None,
         terrain="mixed_snow_scree", grade="AD- snow/scree", fixed=True, protect="fixed rope",
         haz=dict(avalanche=0.006, rockfall=0.010), exposure=0.35,
         desc="Loose scree and snow at ~35-40 deg. Climbers hug the left side near the rocks to reduce avalanche exposure. A Pakistani HAP was killed here on 18 July 2025 when a slide cut the fixed rope he was clipped to."),
    dict(id="c1", name="Camp 1", a0=6050, a1=6100, angle=None, camp="C1",
         terrain="rock_ledge", grade=None, fixed=True, protect="fixed rope",
         haz=dict(rockfall=0.004), exposure=0.20,
         desc="Exposed rocky shelf. The DEM shows a genuine 6 deg step here at 6112-6132 m - the only low-angle ground between the glacier and Camp 2.",
         platforms=8),
    dict(id="buttress", name="First Rock Buttress", a0=6100, a1=6550, angle=45,
         angle_src="documented", terrain="mixed_rock_ice", grade="4th/low 5th class",
         fixed=True, protect="fixed rope",
         haz=dict(rockfall=0.022), exposure=0.55,
         desc="The most rockfall-exposed band on the route. 45 deg mixed ground, 3-4 h from Camp 1 to the foot of the chimney."),
    dict(id="houses_chimney", name="House's Chimney", a0=6550, a1=6600, angle=88,
         angle_src="documented", terrain="rock_chimney", grade="5.6-5.7 YDS",
         fixed=True, protect="fixed rope + cable ladder", length_override=30,
         haz=dict(rockfall=0.015, gear_failure=0.004), exposure=0.95,
         desc="A 24-30 m near-vertical shoulder-width chimney at 6600 m, first climbed free by Bill House on 14 July 1938. Fixed with old rope and a cable ladder. A descent bottleneck: 2 h for a queue to clear."),
    dict(id="c2", name="Camp 2", a0=6600, a1=6700, angle=35, angle_src="documented", camp="C2",
         terrain="rock_ledge", grade=None, fixed=True, protect="fixed rope",
         haz=dict(rockfall=0.005), exposure=0.30,
         desc="Cramped rock and snow ledges just above the chimney. Tent platforms are the limiting resource, not space.",
         platforms=6),
    dict(id="black_pyramid", name="The Black Pyramid", a0=6700, a1=7300, angle=None,
         terrain="mixed_rock_ice", grade="class 4 to mid class 5, sustained",
         fixed=True, protect="fixed rope",
         haz=dict(rockfall=0.018, gear_failure=0.003), exposure=0.85,
         desc="600 m of sustained mixed rock and ice - the technical crux of the Abruzzi. 4.5 h for a fast team, up to 9 h for a commercial rope. Rockfall worsens sharply after dawn. Three hours of rappels on descent."),
    dict(id="c3", name="Camp 3", a0=7300, a1=7350, angle=32, angle_src="documented", camp="C3",
         terrain="snow_slope", grade=None, fixed=True, protect="fixed rope",
         haz=dict(avalanche=0.008), exposure=0.45,
         desc="Platforms cut into a 25-40 deg snowfield in the funnel between K2 and Broad Peak. Routinely buried, scoured or destroyed; ~2 m of storm load wiped this camp out in 2016.",
         platforms=6),
    dict(id="c3_c4", name="Slopes to the Shoulder", a0=7350, a1=7700, angle=50,
         angle_src="documented", terrain="snow_ice", grade="steep snow/ice",
         fixed=True, protect="fixed rope",
         haz=dict(avalanche=0.007), exposure=0.60,
         desc="400 m of 50 deg snow and ice onto the Shoulder. The DEM cannot resolve this: at 140 m grid spacing the whole 7232-8163 m step reads as a single 70 deg face, so the documented angle is used."),
    dict(id="shoulder", name="The Shoulder", a0=7700, a1=8200, angle=12,
         angle_src="documented", terrain="broad_snow", grade="non-technical at 7700-8000 m",
         fixed=False, protect="none - unroped snow plateau", camp="C4", camp_alt=7700,
         haz=dict(cornice=0.004, navigation=0.012), exposure=0.30,
         desc="A broad, almost flat snow shoulder - and the most lethal ground on K2 for reasons that have nothing to do with difficulty. Both the 1986 and 1995 storm deaths happened here: it is fully wind-exposed, featureless in a whiteout, and there is nothing to clip to. Camp 4 is pitched anywhere between 7600 and 7950 m depending on the operator.",
         platforms=10),
    dict(id="bottleneck", name="The Bottleneck", a0=8200, a1=8300, angle=55,
         angle_src="documented", terrain="ice_couloir", grade="50-60 deg live ice",
         fixed=True, protect="fixed rope", length_override=100,
         haz=dict(serac=0.055, fall=0.012), exposure=1.00,
         desc="A 100 m couloir of 50-60 deg live ice, 400 m below the summit, running directly beneath the hanging serac. 13 of the last 14 K2 fatalities happened at or near here. Crampons skate on the ice; the fixed line is the only thing between a slip and the SE face."),
    dict(id="traverse", name="The Traverse", a0=8300, a1=8400, angle=55,
         angle_src="documented", terrain="hard_ice_ledge", grade="hard ice traverse",
         fixed=True, protect="fixed rope", length_override=100,
         haz=dict(serac=0.075, fall=0.016), exposure=1.00,
         desc="100 m leftward on hard ice across a ledge described as ten inches wide, directly under the serac for its entire length. There is no alternative - vertical ice blocks the direct line. A fall here is unarrestable. On 1 August 2008 the serac cut every fixed rope on this section and it became undescendable in the dark; eleven people died."),
    dict(id="summit_fields", name="Summit Snowfields", a0=8400, a1=8611, angle=None,
         terrain="deep_snow", grade="steep snow at 8400-8611 m",
         fixed=False, protect="none - trail breaking",
         haz=dict(cornice=0.006, fall=0.008), exposure=0.75,
         desc="Snow ramps to the summit, frequently deep and unconsolidated. The DEM gives 20-22 deg here, consistent with the documented 40-50 deg ramps being short steps within lower-angle fields. Trail-breaking at 8500 m is where summit-day time budgets are actually lost."),
]

SUMMIT = 8611.0
HAZ_DOC = {
    "serac": "The hanging serac above the Bottleneck, ~8260 m. No documented correlation with temperature or time of day - modelled as memoryless, so exposure TIME is the only lever a climber has. Collapsed 1 Aug 2008 after hanging in place for decades.",
    "avalanche": "Peaks 12-36 h AFTER a storm clears, on the first sunny morning - not during the storm.",
    "rockfall": "Safe at night, worsens from dawn as the sun loosens the face. Worse in dry seasons.",
    "crevasse": "Godwin-Austen glacier; mitigated by roped travel, not by fixed line.",
    "cornice": "Ridge-edge collapse. Qualitative only - no sourced dimensions exist.",
    "navigation": "Route loss in whiteout on the featureless Shoulder.",
    "fall": "Unroped or unclipped slip on steep ice.",
    "gear_failure": "Old fixed rope, anchor pull, ladder failure.",
}

out = []
for s in SEG:
    a0, a1 = float(s["a0"]), float(s["a1"])
    dz = a1 - a0
    ang = s.get("angle")
    src = s.get("angle_src", "documented")
    if ang is None:
        ang = dem_angle(a0, a1)
        src = "dem"
        if ang is None:
            ang, src = 30.0, "fallback"
    length = s.get("length_override") or (dz / math.sin(math.radians(ang)) if ang > 0.5 else dz * 20)
    out.append(dict(
        id=s["id"], name=s["name"], alt_from=a0, alt_to=a1, vertical_m=round(dz, 1),
        slope_deg=ang, angle_source=src, length_m=round(length, 1),
        terrain=s["terrain"], grade=s.get("grade"), fixed_rope=s["fixed"],
        protection=s["protect"], serac_exposure=s.get("exposure", 0.0),
        hazards=s.get("haz", {}), camp=s.get("camp"),
        camp_alt=s.get("camp_alt", a0 if s.get("camp") else None),
        platforms=s.get("platforms"), description=s["desc"],
    ))

model = dict(
    _meta=dict(
        title="K2 Abruzzi Spur - canonical route model",
        summit_m=SUMMIT,
        summit_coords="35 deg 52'57\"N 76 deg 30'48\"E",
        geometry_provenance=("Backbone traced along the SE ridge crest through a 32x33 grid at 0.00125 deg "
                             "(~140 m) interpolated from 301 SRTM 30m point measurements (opentopodata). "
                             "Traced profile: 4034 m horizontal, 3310 m vertical, 39.4 deg mean. DEM summit cell "
                             "8486 m vs true 8611 m (SRTM under-samples sharp summits); DEM glacier terminus 5176 m "
                             "vs documented Base Camp 5150 m. 69 of 289 coarse grid cells were interpolated, not "
                             "measured, because the API daily quota was exhausted."),
        dem_validation=("The trace independently reproduces two features it was not told about: a 6.3 deg step at "
                        "6112-6132 m where Camp 1 actually sits, and 20-22 deg summit snowfields above 8361 m. "
                        "It fails on the Shoulder, where 140 m grid spacing smears the 7232-8163 m step into a "
                        "single 70 deg face - documented angles are used above 7350 m and flagged as such. "
                        "The Camp 2 and Camp 3 bands are also overridden: both are known ledge/snowfield terrain "
                        "(35 deg and 25-40 deg documented) but their 100 m and 50 m altitude bands straddle the "
                        "steep steps above them, so the DEM returned 51 deg and 72 deg."),
        angle_source_legend=dict(dem="derived from the traced SRTM profile",
                                 documented="from literature; DEM cannot resolve the feature"),
    ),
    segments=out,
    hazard_documentation=HAZ_DOC,
)
json.dump(model, open(os.path.join(D, "route.json"), "w"), indent=1)

tv = sum(s["vertical_m"] for s in out)
tl = sum(s["length_m"] for s in out)
print(f"{len(out)} segments  vertical {tv:.0f} m  path length {tl:.0f} m")
for s in out:
    c = f" [{s['camp']}]" if s["camp"] else ""
    print(f"  {s['alt_from']:6.0f}-{s['alt_to']:6.0f}  {s['slope_deg']:5.1f}deg ({s['angle_source']:10s}) "
          f"{s['length_m']:7.0f}m  {s['name']}{c}")
