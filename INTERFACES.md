# Module interface contract — BINDING

Seven modules are built in parallel. These signatures are frozen. If you believe a
signature is wrong, implement it as specified anyway and note the objection in a
`// INTERFACE-OBJECTION:` comment. Do not unilaterally change a signature — another agent
is calling it.

Global: `window.K2`. Each module assigns exactly one property. Order of load is
`00_data, 10_atmos, 20_weather, 30_hazard, 40_gear, 50_engine, 60_render, 70_ui`.
A module may call anything loaded before it. **Never** call a later module at load time.

Every module also exports `selfTest() -> {pass:string[], fail:string[]}`.

Shared conventions: altitudes `altM`, temperature `tempC`, wind `windMs` (m/s, 10 m
reference), pressure `pbHpa`, time `t` = hours since expedition start (float),
`clock` = `{day:int(1-based), hour:float(0-24), dateStr:'2026-06-20'}`.
Season start is **20 June**; the season ends **31 August** (day 73).

---

## `K2.Atmos` — 10_atmos.js

```js
pbMmHg(altM)                  // West 1996. 8611 -> 261.0
pbHpa(altM)                   // 8611 -> 348
pio2MmHg(altM, fio2)          // fio2 default 0.2094
paco2MmHg(altM, acclim)       // acclim 0..1; CXE-anchored
pao2MmHg(altM, fio2, acclim)
spo2Pct(altM, {acclim, fio2, exertion})   // 0..100
vo2maxFrac(altM)              // fraction of sea-level VO2max, PB-interpolated (OEII)
vo2maxAbs(altM, seaLevelVo2max)
maxAscentRateMh(altM, {seaLevelVo2max, acclim, loadKg, o2Lmin})
windChillC(tempC, windMs)
frostbiteMinutes(tempC, windMs)          // negative => instantaneous
o2EquivalentAltM(altM, o2Lmin)           // supplemental O2 -> equivalent ambient altitude
lakeLouiseScore(state)        // {score, hasAms, items:{headache,gi,fatigue,dizziness}}
amsRisk(altM, sleepAltGainMPerDay, acclim)
haceRisk(state); hapeRisk(state)
heatBalanceW(state)           // net W; negative => cooling
coreTempDeltaC(state, dtH)
acclimStep(acclim, sleepAltM, dtH)       // ventilatory + Hb mass, day-7 +3.7%, day-16 +7.6%
cognitionFactor(spo2Pct, sleepDebtH, altM)   // 0..1 multiplier on decision quality
deteriorationStep(state, dtH)            // weight, muscle, sleep debt above 7000 m
selfTest()
```

`state` is the engine's climber object (see below). Read it; never mutate it — return
values and let the engine apply them.

## `K2.Weather` — 20_weather.js

```js
createGenerator(rng, {seed})   // -> gen
gen.step(dtH)                  // advance internal synoptic state
gen.at(altM, t)                // -> Obs
gen.forecast(altM, tNow, leadH)// -> Obs with error growing past 72 h; include `confidence` 0..1
gen.synopticState()            // -> {regime:'window'|'disturbed', hoursInRegime, stormClearedAtT|null}
gen.seasonSummary()            // -> {windowDays:[[t0,t1],...], summitableDays:int}
```

`Obs = {altM, tempC, windMs, gustMs, pbHpa, precipMmH, snowfallCmH, visibilityM,
        cloudFrac, wctC, frostbiteMin, isStorm, regime}`

Hard requirements: free-air lapse 6.5 °C/km; July summit mean −21 °C / 15 ± 3 m/s /
347 hPa; bimodal wind (3–8 vs 25–45 m/s); gust factor 1.4–1.8 at 8000 m; diurnal range
8–10 °C at BC → 1–2 °C at 8000 m; Base Camp above freezing in late July (rain, not snow);
two-state Markov on a 3–4 day timescale; **P(zero-summit season) ≈ 0.39** over ≥300 seeds.
Expose `K2.Weather.montecarlo(nSeeds)` returning `{zeroSummitFrac, meanWindows, meanWindowDays}`
so the judges can check that number.

## `K2.Hazard` — 30_hazard.js

```js
segmentHazards(segment, {obs, clock, gen, state})  // -> [{kind, pPerHour, note}]
rollExposure(rng, hazards, dtH)                    // -> [{kind, note}] events that fired
consequence(rng, event, {segment, state, obs})     // -> {severity, injury, dead, description}
avalancheFactor(gen, clock)                        // post-storm 12-36 h peak
rockfallFactor(clock, obs)                         // ~0 at night, rising from dawn
seracLambdaPerHour(segment)                        // memoryless
visibilityRisk(obs, segment)                       // navigation failure on the Shoulder
tentSurvival(rng, tentSpec, gustMs, dtH)           // -> {destroyed, damaged}
rescueAvailable(altM, obs)                         // FALSE above 6300 m, always. Hard rule.
selfTest()
```

## `K2.Gear` — 40_gear.js

```js
CATALOG                        // {tents:[], bags:[], pads:[], suits:[], boots:[], hardware:[],
                               //  stoves:[], fuel:[], o2:[], food:[], meds:[], comms:[]}
                               // every item: {id,name,massKg,spec:{},source:'<url>'}
loadoutMass(items)             // kg
pandolfWatts({bodyKg, loadKg, speedMs, gradeFrac, terrainFactor})
speedPenaltyFromLoad(loadKg, bodyKg)      // multiplier 0..1
snowMeltKj(litres, snowTempC, altM)       // ~700 kJ/L from -20 C at C4
fuelGramsForWater(litres, altM, snowTempC, stoveId)
boilingPointC(altM)                       // 75.2 at 7950
stoveWorks(fuelId, tempC)                 // isobutane fails < -12 C, propane < -42 C
o2BottleHours(bottleId, flowLmin)         // 3 L Poisk: 12/6/4/3 h at 1/2/3/4
o2Consume(bottle, flowLmin, dtH)          // -> {litresLeft, empty}
insulationClo(loadout, wetFrac)
padRValue(pads)                           // additive; snow baseline needs >= 4.8
shelterQuality(shelterState, obs)         // -> {insideTempC, windProtection 0..1, habitable}
snowCave({diggerCount, snowDepthM})       // -> {hoursToDig, insideTempDeltaC:40, viable}
selfTest()
```

## `K2.Engine` — 50_engine.js

```js
K2.rng                          // seeded PRNG, set by Engine.newGame. Everyone uses this.
newGame({seed, difficulty, loadout})   // -> game
game.state                      // see below
game.actions()                  // -> [{id, label, hours, enabled, why, risk:'low|med|high|extreme'}]
game.perform(actionId, opts)    // -> {events:[], log:[], dead, ended}
game.tick(dtH)                  // advance without a player action (used by rest/sleep)
game.forecastPanel()            // -> array of daily forecasts with confidence
game.afterAction()              // -> {outcome, summited, dead, cause, timeline:[], verdict:string}
K2.Engine.montecarlo(n, policy) // -> {summitFrac, deathFrac, causes:{}}  (for judging)
```

`game.state` (the object passed to Atmos/Hazard as `state`):
```js
{ t, clock, seed,
  pos: {segmentId, altM, progressFrac},
  body: {acclim, spo2, coreTempC, hydrationL, energyKcal, sleepDebtH, weightKg,
         frostbite:{face,hands,feet}, ams, hace, hape, injury, dead, causeOfDeath},
  o2:  {bottles:[], flowLmin, maskOn},
  carried: {items:[], massKg},
  caches: {C1:[], C2:[], C3:[], C4:[]},
  camps:  {C1:{tent,pitched}, ...},
  shelter: {kind:'none|tent|snowcave|bivy', quality},
  fixedRope: {highestAltM, teamProgressRate},
  others: {teamsOnRoute, queueAtSegment:{}},
  weather: Obs, forecast: [...],
  history: [{t, event, detail}] }
```

## `K2.Render` — 60_render.js

```js
init(canvas)                    // sizes to devicePixelRatio, handles resize
draw(game)                      // full frame from state; must be idempotent and side-effect free
drawTerrain(ctx, view)          // real DEM silhouette from DATA.terrain.skyline_from_south
drawRoute(ctx, view, game)       // route ridge with segment shading + camps + player marker
drawSkyAndLight(ctx, clock, obs) // day/night/alpenglow from clock; whiteout when visibility low
selfTest()
```

Requirements: use the **real** skyline (33 points) and **real** traced ridge (28 points),
not a hand-drawn curve. Show the serac above the Bottleneck. Visibility must visibly
degrade in a whiteout. Night is genuinely dark — headlamp radius only. No emoji.

## `K2.UI` — 70_ui.js

```js
mount(root, game)               // build DOM, bind events, start loop
refresh()                       // re-read game.state and update panels
log(msg, cls)                   // append to the log
showAfterAction(report)
selfTest()
```

Panels required: altitude/segment readout with slope and terrain; body status (SpO2, core
temp, AMS/HACE/HAPE, frostbite, hydration, energy, sleep debt); weather now + forecast with
visible confidence decay; inventory and carried mass; oxygen remaining in hours at current
flow; shelter state; fixed-rope progress; action list with honest risk labels and *why*
an action is disabled; expedition calendar showing days remaining in the season.

Style: dark, restrained, monospace numerals, no emoji, no gradients-as-decoration.
Every number the player sees should be a real modelled quantity.

## `src/shell.html`

Minimal HTML5 skeleton, `<style>` with all CSS, a `<canvas id="view">`, a `<div id="ui">`,
`{{SCRIPTS}}` placeholder, then a boot script that calls
`K2.UI.mount(document.getElementById('ui'), K2.Engine.newGame({seed: <from URL or 1>}))`
inside a try/catch that renders the error into the page. Also expose
`K2.runAllSelfTests()` and print a summary to the console on load.
