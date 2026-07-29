# K2 — Abruzzi Spur Expedition Simulator

A single-file browser simulation of a full K2 expedition on the Abruzzi Spur, built on real
SRTM terrain, real ERA5-derived climatology, and published high-altitude physiology.

Open `k2.html` in a browser. No build step, no server, no dependencies. `?seed=N` selects
the expedition; the same seed replays identically.

> **Status: work in progress.** All 596 module self-tests pass and the published physics
> reproduces exactly, but the expedition-level mortality calibration is still wrong — see
> [Known defects](#known-defects). Do not read the death rates as finished numbers yet.

## What is actually real

Nothing here is a plausible-sounding invention. Every constant traces to a source, and
where a number could not be sourced it is labelled in the code as
`// ASSUMPTION: ... — not sourced` rather than dressed up as data.

**Terrain.** 301 SRTM 30 m point elevations queried from opentopodata, interpolated onto a
32×33 grid at 0.00125° (~140 m), then traced along the south-east ridge crest: 4,034 m
horizontal, 3,310 m vertical, 39.4° mean angle. The trace independently reproduces two
features it was never told about — a 6.3° step at 6,112–6,132 m exactly where Camp 1 sits,
and 20–22° summit snowfields above 8,361 m.

It also has honest limits. At 140 m grid spacing the whole 7,232–8,163 m step smears into a
single 70° face, so documented angles are used above 7,350 m; every slope readout in the
interface says which of the two it is showing. 69 of the 289 coarse grid cells were
interpolated rather than measured, because the API's daily quota ran out.

**Weather.** ERA5 1979–2019 via Szymczak et al. (IJERPH 18(6):3040). K2 summit in July:
347 ± 1 hPa, −21 ± 1 °C, 15 ± 3 m/s, wind chill −37 °C, facial frostbite in 11 minutes. The
generator is calibrated so that P(zero-summit season) ≈ 0.39, matching 12 barren years in 31
(1986–2016), with a modal one usable window per productive season.

**Physiology.** West (1996) barometric pressure — not the standard atmosphere, which is
15–17 mmHg too low across this band, a gap West called "the difference between being able to
reach the summit without oxygen and not." Operation Everest II VO₂max, Caudwell Xtreme
Everest arterial blood gases, the 2018 Lake Louise AMS score with its real item wording, the
NWS/Osczevski–Bluestein wind chill and facial-frostbite-time equations.

| check | this sim | published |
|---|---|---|
| Barometric pressure at 8,611 m | 261.0 mmHg / 348 hPa | 261.0 mmHg; ERA5 July mean 347 hPa |
| PiO₂ at 5150/6100/6700/7350/7950/8300/8611 m | 76.4 / 66.5 / 60.8 / 55.0 / 50.0 / 47.2 / 44.8 | identical |
| Wind chill, −21 °C at 15 m/s | −37.2 °C | −37 °C |
| Facial frostbite time, same | 10.7 min | 11 min |
| Ascent-rate ceiling, VO₂max 17.8 | 223.5 m/h | 223 m/h |

## Three things most climbing sims get wrong

Turned up during research, and honoured here:

1. **1 August 2008 was clear, calm and windless.** Eleven people died from window-scarcity
   crowding → queues at the Bottleneck → 20:00 summits → the serac cutting the fixed ropes →
   darkness. Not a storm. The model reproduces it with zero bad weather.
2. **Avalanche risk peaks 12–36 hours *after* a storm clears**, on the first sunny morning —
   not during the storm.
3. **The helicopter rescue ceiling is 6,300 m**, which is *below Camp 2*. Above it everything
   is human-powered. That is a hard rule in the code, not a difficulty setting.

Also: the serac above the Bottleneck has no documented correlation with temperature or time
of day, so it is modelled as memoryless — exposure *time* is the only lever a climber has.
And Base Camp at 5,150 m is above freezing in late July and gets rain, not snow.

## Layout

```
k2.html              the deliverable — open this
src/                 modules, concatenated by build.py in filename order
  00_data.js         generated data blob (route, terrain, trimmed dossiers)
  10_atmos.js        atmosphere and physiology
  20_weather.js      stochastic weather generator and forecast
  30_hazard.js       objective hazards and consequence
  40_gear.js         equipment, load carriage, fuel, oxygen, shelter
  50_engine.js       simulation core, actions, Monte Carlo
  60_render.js       canvas terrain and instruments
  70_ui.js           DOM panels and input
  shell.html         HTML skeleton and CSS
data/
  route.json         canonical 13-segment route model
  terrain_view.json  real skyline, traced ridge, DEM grid
  dem/               raw SRTM measurements and the ridge trace
  *_research.json    four sourced research dossiers (~400 KB, ~240 source URLs)
build_route.py       derives route.json from the DEM trace + documented features
build.py             generates 00_data.js and concatenates src/ into k2.html
playtest.js          headless browser playtest (Playwright)
SPEC.md              build spec, published equations, judging criteria
INTERFACES.md        frozen module interface contract
```

Rebuild with `python3 build.py`. Run the headless playtest with `node playtest.js`.
In the browser console, `K2.runAllSelfTests()` runs all 596 assertions.

## Known defects

Being explicit rather than shipping quietly:

- **Expedition mortality is far too high.** Monte Carlo gives ~31 % death for a cautious
  policy and ~44 % for a typical one; the real modern figure is a few percent per attempt.
  Hazard probabilities are compounding too aggressively over the expedition.
- **The reckless policy never summits** — 72 of 78 deaths come from a single `lead_fall`
  cause, so it leads unfixed ground constantly instead of ever climbing the mountain. A
  policy bug, not a savage mountain.
- **Cause distribution is wrong.** Avalanche and dehydration currently outrank the serac and
  falls; on the real Abruzzi it is the other way round.
- **July holds only 71 % of summitable hours**; the real figure is over 90 %.
- **The mountain does not look like K2.** The traced ridge spans ~1.8 km of longitude, so it
  renders as a thin near-vertical polyline rather than the broad pyramid the 33-point skyline
  should produce.
- **The action list is buried** below a long scroll at 1440×900, and some readouts clip at
  the right edge of the panel.

## Sources

Roughly 240 source URLs are recorded inline in `data/*_research.json`, each attached to the
number it supports. The load-bearing ones:

- Szymczak et al., *Comparison of Environmental Conditions on Summits of Mount Everest and
  K2* — IJERPH 18(6):3040 — https://www.mdpi.com/1660-4601/18/6/3040
- *Death Zone Weather Extremes Mountaineers Have Experienced in Successful Ascents* —
  Front. Physiol. — https://www.frontiersin.org/journals/physiology/articles/10.3389/fphys.2021.696335/full
- West JB (1996), barometric pressure at extreme altitude —
  https://journals.physiology.org/doi/full/10.1152/jappl.1996.81.4.1850
- Grocott et al., arterial blood gases at 8,400 m, NEJM 2009 (Caudwell Xtreme Everest)
- Huey & Eguskitza, JAMA 2000 — supplemental oxygen and descent mortality
- Wilderness Medical Society acute altitude illness guidelines, 2024 update
- SRTM 30 m elevations via opentopodata — https://api.opentopodata.org

## Provenance and honesty

The interface carries a data-provenance panel that states what is measured, what is
modelled and what is missing — including the interpolated DEM cells, which it invites you to
discount. That panel is part of the product, not documentation. A simulation that claims
realism owes the player a way to check the claim.
