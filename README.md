# Vedik / Dr Strange

North Indian kundali, up to ten retrospective major-event hypotheses, and selected significant turning points over the next ten years. The five highest ranked future candidates lead the shared calendar. Months without selected events are hidden.

## Run

Use Node 24 and run `npm ci` to install the build tools.

- `npm run dev` serves the editable files in `src/` with Vite.
- `npm run typecheck` checks TypeScript. Existing JavaScript modules can be migrated as they are edited.
- `npm test` runs the Node test suite against the source.
- `npm run build` checks types and produces the optimized static site in `dist/`. Use `npm run preview` to serve that build locally.

The GitHub Actions workflow also deploys successful `main` builds to the Vedim
EC2 instance through S3 and AWS CodeDeploy. See [EC2 deployment](deploy/README.md)
for the runtime configuration, health checks and rollback setup.

Manage Google OAuth credentials and the app origin through private local JSON
files and AWS Secrets Manager. See [runtime secrets](secrets/README.md) for the
upload command and file layout.

Vercel builds the app from the GitHub repository using the settings in `vercel.json`. The default build uses manual and browser-saved profiles. Public releases use that default build. The optional `npm run build:owner` includes separately stored presets and is intended for deployments restricted to the site owner.

## Forecast calculations

- Sidereal annual solar return: solve the Sun's longitude equal to its natal longitude. Bisection reaches 100 ms numerical tolerance. That tolerance is not a claim about the astronomical accuracy of this implementation.
- Masa Pravesha: solve natal solar longitude + 30 degrees per solar month. These are real root-solved return instants, not twelve equal-duration divisions of a year.
- Muntha: natal ascendant longitude plus 30 degrees per completed solar year. This version uses annual Muntha only, not a monthly progressed Muntha.
- Return charts: use the selected residence coordinates, fixed across the forecast. Birth coordinates remain separate. Whole-sign houses, approximate Lahiri adjustment and mean lunar nodes are retained from the first release.
- Geometric Tajika aspects: same-sign conjunction and sign-supported sextile, square, trine or opposition, with average planetary orbs. Sun 15, Moon 12, Mars 8, Mercury/Venus 7, Jupiter/Saturn 9 degrees. No Rahu/Ketu aspects are scored.
- Annual/monthly interpretation: a theme must have a matching positive or negative signal in both charts. Selected planet-house rules and annual Muntha are scored separately for support and pressure. Moon is counted only when waxing and not in the same sign as Sun, Mars or Saturn. Friendly Jupiter/Venus contacts add support; hard Mars/Saturn contacts add pressure.
- Calendar coverage: twelve consecutive month-length windows from the selected start date, using UTC midnight boundaries. Month-end anchors clamp to the final calendar day without drifting subsequent anchors. Every intersecting solar-month and annual chart contributes, weighted by its share of the window. Birthdays do not leave gaps or reuse the previous annual chart.
- Output: five distinct domains ranked by their strongest supported monthly score. Headlines show that window, not a specific event day. Each month selects the strongest positive and negative domain. Opposing readings in one domain are explicitly marked mixed. Missing signals produce a clear no-signal message, not invented events.

All numerical weights, domain groupings, calendar aggregation and modern English phrasing are **editorial heuristics**, not a classical strength calculation or calibrated probabilities. Positive and negative evidence is retained in downloadable calculation JSON.

## Scope and accuracy

This is a **core Tajika subset**, not a full classical Varshaphala implementation. It does not elect the year/month lord, calculate Panchavargiya Bala, sahams, dashas, divisional confirmation or the full sixteen yogas. Geometric aspects are not tested for application, separation, prohibition or eventual perfection. The forecast is therefore incomplete by classical standards.

Astronomy Engine supplies astronomical positions, but the custom sidereal adjustment and ascendant have not been independently benchmarked against an ephemeris fixture set. Dates supported for birth: 1900–2100. Forecast must begin after birth and finish by 2100. Latitude is restricted to ±65°. Historical UTC offsets must be supplied manually. Indian city presets use +05:30, which is not correct for every historical date.

Astrological predictions are interpretations, not established future facts or scientifically validated forecasts. We do not generate death, disease, pregnancy, investment-return or other high-stakes event predictions. Direct wording must not be confused with measured certainty.

## Source references

Balabhadra, *Hayanaratna*, Martin Gansten's Sanskrit-English critical edition (Brill, 2020), accessible translation:

- Solar return, chapter 1.6: https://www.wisdomlib.org/hinduism/book/hayanaratna-the-jewel-of-annual-astrology/d/doc1500887.html
- Monthly 30-degree steps, chapter 8.2: https://www.wisdomlib.org/hinduism/book/hayanaratna-the-jewel-of-annual-astrology/d/doc1500994.html
- Planetary orbs, chapter 3.1: https://www.wisdomlib.org/hinduism/book/hayanaratna-the-jewel-of-annual-astrology/d/doc1500903.html
- Muntha, chapters 5.1 and 5.3: https://www.wisdomlib.org/hinduism/book/hayanaratna-the-jewel-of-annual-astrology/d/doc1500929.html and https://www.wisdomlib.org/hinduism/book/hayanaratna-the-jewel-of-annual-astrology/d/doc1500931.html
- Annual/monthly house judgements and conjunction of indications, chapter 8.6: https://www.wisdomlib.org/hinduism/book/hayanaratna-the-jewel-of-annual-astrology/d/doc1500998.html

Modern, nonliteral wording deliberately omits the source's severe deterministic claims. It should not be presented as a verbatim classical prediction.

## Code map

- `src/engine.js`: birth chart, exported instant-based `chartAt` calculation and legacy natal reading API.
- `src/forecast.js`: pure annual/monthly return solver, Tajika aspects, Muntha, evidence and report assembly.
- `src/app.js`: form, SVG chart, forecast view and local downloads.
- `src/styles.css`: responsive presentation.
- `src/vendor/astronomy.js`: Astronomy Engine, MIT license retained. Source: https://github.com/cosinekitty/astronomy/blob/master/source/js/astronomy.browser.min.js
- `tests/`: UTC conversion, validation, ascendant geometry, house wrap, return residual, annual/monthly coverage, leap dates, Muntha, orbs, residence changes, evidence, ranking and mixed-signal tests.

Charts remain data-first, so a future optional 3D renderer can share the same model.

## Privacy and validation

No birth details are stored or sent to a backend. Computation happens in browser memory. A clearly labelled example loads first. The calculation download contains dates and chart coordinates, so users should treat it as personal data. Google Fonts is optional with system fallbacks; hosting may retain normal access logs.

Tests establish internal mathematical and behavioral consistency, not predictive accuracy. Next work: independent reference fixtures, historical timezone lookup, complete classical strength/year-lord/yoga implementations, expert rule review, and prospective evaluation that records both hits and misses.

## Major past turning points (v4)

The calendar scans completed solar-month windows from age twelve. It ranks up to ten distinct, non-routine event hypotheses and never reads a person's known life events. A graduation candidate means a completed major qualification, not school attendance. The rule catalogue also covers formal partnership, first substantial role, first child, major career and income changes, financial shocks, a serious home disruption and a sustained relationship rupture. Every claim must be checked against the actual event, consequence and window.

Stronger matches require two relevant domains in both annual and monthly return charts, distinct evidence from two named planets per chart and a net score of at least eight. Exploratory matches have a broader two-domain threshold and require partial stellar-period support. They are labeled separately; the extra entries have weaker evidential support. Selection allows up to two distinct claims per solar year, one of each one-time milestone, and at most four of a repeatable type separated by two years. Ten is a ceiling, not an accuracy claim.

Historical residences are unknown, so past returns use the birthplace. The calendar shows month-long windows rather than exact event days. A private local check against five user-supplied milestone windows matched **0/5** before this change; rerun the same check after changes. Benchmark dates remain outside the repository. The calculation is not independently validated as predictive.

`src/history-worker.js` runs the scan in a module Web Worker. The calendar and review cards support match/miss/unsure feedback, optional notes and a JSON export, all kept in tab memory until refresh. Feedback never changes calculated claims.

## Partial KP timing check

`src/kp.js` calculates nakshatra star/sub lords and Vimshottari major/sub periods from the natal Moon. Its event-house support currently uses the app’s approximate Lahiri longitudes and whole-sign natal houses. It does **not** calculate KP ayanamsa, Placidus cusps, cuspal sub-lord promises, node agency or ruling planets. It is a partial KP-inspired timing check, not an independent validation. The annual and monthly forecast cards show its support, mixed signal or lack of support. The past calendar ranks stronger Tajika matches first; lower-threshold exploratory matches need at least partial KP timing support and are identified as such. Ten is a maximum for profiles with enough candidates, never proof of ten actual events.

## Unified calendar interface

The past and next-ten-year readings share one calendar. It starts with the first calculated past candidate and shows only months containing a selected event. Past and future details remain hidden until their calendar item is clicked. The highest ranked future headlines stay above the calendar. Past review counts are in a disclosure below the detail panel.

On screens up to 760 px wide, selecting a calendar item opens its past review or future turning point in an animated bottom drawer. The drawer closes with its close button, backdrop, or Escape, and restores the calendar scroll position. Desktop keeps the inline detail panel. Review notes and verdicts use the same in-memory state in both views.

## Ten-year outlook

`src/long-term.js` scans annual Tajika returns and solar-month windows for ten years from the selected date. It uses the same multi-domain event rules and partial KP timing check as retrospective candidates, but excludes one-time firsts (marriage, graduation, first job, first child) because the app does not ask whether they already occurred. It selects at most eight major candidates, at most two per event type and one per solar year, then shows up to five leading headlines. These are unvalidated hypotheses; there is no guaranteed event or monthly quota. The user-selected residence is assumed constant for all future return charts. The older twelve-month theme engine remains in `src/forecast.js` for calculation regression tests, but the UI no longer presents it.

## Ranked life windows

The shared calendar also shows up to five ranked windows each for formal partnership, a child joining the family, substantial income increase, and starting an independent business. `src/windows.js` scans annual and solar-month Tajika return signals, ranks candidates within each type, and spaces selected windows at least eighteen months apart. Marriage windows are limited to ages 21–40. Rank labels compare this engine’s signals, not measured chances; categories may have fewer than five. Past user confirmations are never fed into ranking. The partial KP indicator is displayed but is not independent validation.

The four ranked window types are retrospective hypotheses and can miss known events. A past event is never inserted from user confirmation or relaxed into a match after the fact. The current signals require both mapped life areas to have net-positive annual/monthly support; a neutral annual relationship chart or a conflicting fifth-house signal can exclude a real marriage or birth. The calendar distinguishes past ranked windows (blue), positive future windows (green), and cautions (terracotta). Per-window details state the relative score, age, evidence areas and partial KP status. No score is a measured likelihood.

## Browser profiles

Named profiles are saved under `vedik-profiles-v2` in localStorage. Save captures birth details, city/custom coordinates, UTC offset, and the selected return-chart residence. Load restores the whole form and submits it to recalculate. Profiles can be switched or deleted. The previous single-profile key migrates to `My profile` on the same browser. Browser storage is device- and origin-specific; profiles are not synced or sent to a server.

## At-a-glance dashboard

The dashboard summarizes the top marriage, income and business windows, and the annual year with the highest combined career and money signal. It does not assert a total number of children; it shows the number of selected child-related windows instead. Two yearly SVG line graphs plot relative annual return signals: career plus money, and workload plus home. The latter is a health-related theme label, not an actual health measure, diagnosis or medical forecast. Neither graph is a probability, rupee amount, or validated outcome. The SVG includes accessible labels and per-point values.

## Known timing limitation

The annual/monthly domain scorer is an editorial heuristic. It can entirely discard a real marriage when the annual relationship and home rows have no positive signal, and a real childbirth when fifth-house and home signals conflict. The partial KP module cannot rescue these cases because it lacks KP cuspal promise, KP ayanamsa and Placidus houses. Do not tune thresholds against one known biography and present the resulting dates as predictive validation. The marriage dashboard pill is explicitly labeled a timing hypothesis. Independent chart reference checks and out-of-sample retrospective benchmarks are required before describing event timing as reliable.

### Independent event calibration check

In Event Calibration, mark one or more dated events as reserved. The search and ranking only use the remaining fitting events; reserved events are evaluated at the current time and each returned candidate after selection. This reports strong, mid, weak and missing matches separately. It is a retrospective check of the rule set, not independent evidence that the selected birth time or astrological predictions are correct. Avoid using reserved results to repeatedly retune the rule set or select a new time without new held-out events.

### Unknown birth time discovery

Select “I don’t know my birth time” in the birth dial to search the entire local day with Event Calibration. Candidate ranges are grouped by the same Lagna and event signal levels; their midpoint is a representative time, not a known minute. Match percentage counts only Strong or Super Strong fitting events divided by all fitting events; reserved events are excluded. All matching time ranges, including low matches, are shown. The percentage is a descriptive fit to the current astrology rules, not a probability or evidence of true birth time. More dated events and independent checks help avoid overfitting.

### Year-only event dates

Use “I only know the year” per event rather than entering an invented month. If at least one fitting event has an exact month, year-only events are evaluated separately at the returned candidate times and do not change the score or ranking. If all fitting events are year-only, search using those broader windows, display the percentage as a year-only match rather than a strong birth-time claim, with no minimum filter. Reserved year-only checks are also separate from reserved exact-month results.

## Durable profile architecture

Keep charts, predictions and guest calculations client-side. Signed-in profile
operations flow via same-origin HTTP endpoints into a profile application
service. The service receives an authenticated subject from the server-side
identity provider and passes it to the repository on every operation.

```text
Browser / Google sign-in
    -> NestJS on EC2 (verify session, validate request)
       -> AuthGateway / openid-client / DynamoDB account store
       -> ProfileService
          -> ProfileRepository [port]
             -> DynamoDBProfileRepository [adapter]
                -> Vedim DynamoDB tables

Chart engine and prediction rules remain independent of the API and database.
```

The runtime uses DynamoDB for account and profile persistence. Configure
`AWS_REGION` and all three `DYNAMODB_*_TABLE` variables. Google sign-in uses
`openid-client` for discovery, PKCE, state, nonce, audience, issuer, expiry
and ID-token signature validation. User creation and the Google identity mapping
are written in one conditional transaction. Returning sign-ins reuse the same
UUID and preserve stored names. Equal email addresses never link accounts.

The account store uses the three existing tables. Persistent identities have
keys such as `google:<sub>`. Temporary session, OAuth-state and rate-limit items
share the identities table with `session:`, `oauth:` and `rate:` prefixes.
Session tokens are stored as SHA-256 hashes. OAuth tokens are discarded after
sign-in. Temporary items use the `expiresAtEpoch` TTL attribute, and expired
sessions and OAuth flows are rejected immediately even before DynamoDB deletes
their rows. Browser cookies are HttpOnly, SameSite=Lax and Secure on HTTPS.

Kundali profile keys are `(userId, profileId)`. Every operation uses the verified
session's user ID. Conditional updates cannot create missing profiles or update
another user's records. Lists query `userId-updatedAt-index` newest first and
follow all result pages. This index is eventually consistent. The browser
retains successful save responses immediately and sorts them by `updatedAt`.

See [DynamoDB configuration and tests](deploy/dynamodb.md) for setup details.
Account services remain unavailable when Google credentials or a valid origin
are missing. Guest calculations continue to work.

### API development and tests

`server/runtime.ts` composes the DynamoDB account store, Google OIDC provider and
profile repository. The profile domain and repository contract stay independent
of HTTP and AWS. Guest calculations stay local. Configure the canonical
`APP_ORIGIN` explicitly and register `<APP_ORIGIN>/api/auth/callback/google` in
Google Console. Google credentials are managed through the private JSON and
Secrets Manager workflow described above.

For local development, run `npm run dev:api` on port 3001 and `npm run dev` for
the frontend. Vite proxies `/api` to Nest. Run `npm run test:api`, `npm test` and
`npm run build` for the API, application and type/build checks.

`npm run test:dynamodb` exercises the real Nest API, DynamoDB repositories and
OIDC client against a local DynamoDB container with signed synthetic Google
tokens. Only the external Google HTTP responses are simulated. It verifies
account creation, session persistence and revocation, token validation, profile
ownership, updates, sorting and pagination. GitHub Actions runs this integration
suite before deploying. See [DynamoDB verification](deploy/dynamodb.md) for the
local endpoint configuration and the live EC2 smoke check.

### Maraka activation windows

The Life signals dashboard includes a separate monthly Maraka activation chart and
a ranked windows table for self, father and mother. The native's whole-sign
reference houses are 1, 9 and 4, respectively; each subject's derived 2nd and
7th houses supply the lord and occupant candidates. The D12 check for parents
uses the native's Dwadashamsha with the same derived reference convention, not
a separate parental nativity. Vimshottari MD/AD calculation reuses the existing
period generator. Transits are sampled at each monthly midpoint and monthly
intervals are split at computed Antardasha boundaries.

The model checks additional natal and transit contacts and parental D12
agreement and tempers activation with benefic contacts. Whole-sign conjunctions,
seventh aspects and the special Mars, Jupiter and Saturn aspects are included;
nodes use conjunctions only. Strong and moderate activation thresholds are
editorial, not classical quantitative scores or validated predictions.
Adjacent intervals of equal qualifying level merge; rank uses level, peak
rule score, duration and earliest start. No qualifying window is invented.
The annual health-theme graph overlays strong self windows where it has plotted
trend segments; the monthly chart and table use the same full-horizon interval
data. No medical or mortality risk can be inferred from these categories.

### Prospective validation

Blind Replay supports a separate future-forecast mode. Choose up to 12
complete upcoming calendar months within the event's existing age gates.
The same unranked event-calibration rule, threshold and chart are frozen
before the period starts. A local JSON download preserves the actual
monthly signals, rule version, creation date, and salted SHA-256 digest;
nothing is stored or uploaded automatically. Import the file after the
last month ends, record known outcomes, then reveal and score the original
signals with the existing hit/miss, false-alarm and coverage metrics.

The recorded device timestamp, rule version and review cutoff are displayed.
A separately retained checksum can optionally be entered when importing; a
mismatch is rejected before observations are accepted. The checksum detects
changes relative to a separately retained checksum;
it is not independent timestamping, encryption, or proof that the forecast
was created before the period. The file contains readable private chart
inputs and predictions. Avoid looking at the data before recording outcomes,
and retain the checksum separately if auditing the experiment. The device
clock determines the local calendar cutoff. Prospective self-reports can
help evaluate rules, but do not establish predictive accuracy.

### Pratyantardasha timeline

Time Machine now shows the active Mahadasha, Antardasha and Pratyantardasha,
with a third progress ring and all nine Pratyantardasha intervals inside the
selected Antardasha. Following [BPHS 51.1](https://www.siva.sh/brihat-parashara-hora-shastra/51/1)
and [51.2](https://www.siva.sh/brihat-parashara-hora-shastra/51/2), the first
subperiod has the Antardasha lord and subsequent lords follow the Vimshottari
cycle; each duration is the parent interval multiplied by the planet's years
divided by 120. Cumulative millisecond boundaries tile the parent exactly:
inclusive start, exclusive end. The app retains its 365.2425-day year and
birth UTC offset convention. Displayed times are truncated to seconds;
precision of numerical dates does not imply predictive precision.
The existing KP and event-calibration scores are unchanged.

### Birth perspective in 3D

Offplane includes a five-stop WebGL journey from a schematic Milky Way through
the Solar System, Earth and the birthplace to an observer's local sky. Open
**Birth perspective** in the sidebar, use the numbered stops, or play the journey.
Select a world to inspect its globe. Orbit playback advances 30 days per second
and returns to the birth instant on leaving the Solar System.

`birth-sky-model.js` uses the same `birthInstant` and vendored Astronomy Engine
as the chart. Heliocentric positions retain astronomical direction while display
distances are compressed. The local sky uses topocentric equatorial coordinates
of date, geometric altitude/azimuth and a north/east/up observer basis. Cardinal
markers and the horizon belong to that local frame. An unknown birth time is an
explicit noon preview. The model does not simulate relativistic physics.

The renderer loads separately when the view approaches the viewport. It redraws
on camera or data changes, pauses offscreen and in background tabs, caps device
pixel ratio, and respects reduced-motion settings. Browsers without WebGL 2
retain the chart, navigation and a textual table of sky positions.

Planet surfaces are original procedural illustrations, not spacecraft images.
Earth coastlines reuse the bundled public-domain Natural Earth topology.
Planet/figure sizes, orbit guides, the Milky Way and background stars are
illustrative. The local surface is a reference plane, not mapped buildings or
terrain. Refraction, weather, daylight visibility and real apparent planet sizes
are outside this visual model.

Run `node --test tests/birth-sky.test.mjs` for timestamp, observer, heliocentric
frame and coastline checks. Browser review also covers all five stops, Saturn
inspection, orbit reset, profile updates, unknown time, reduced motion, Hindi
planet selection, narrow layouts and the WebGL fallback.


### Divisional chart conventions

D2 (Hora) uses the classical Sun–Moon convention: each sign has two
15° portions. Odd-numbered signs start with Sun Hora (Leo), then Moon
Hora (Cancer); even-numbered signs reverse the order
([BPHS 6.6](https://www.siva.sh/brihat-parashara-hora-shastra/6/6)).
Only Cancer and Leo appear in this convention; alternative D2 schemes are
not used. Wealth is the traditional topic
([BPHS 7.1](https://www.siva.sh/brihat-parashara-hora-shastra/7/1)), not a
financial forecast.

D3 (Drekkana) divides every natal sign into three 10° intervals, mapped to
the first, fifth and ninth signs counted from the natal sign
([BPHS 6.8](https://www.siva.sh/brihat-parashara-hora-shastra/6/8)).
D4 (Chaturthamsha) divides it into four 7.5° intervals, mapped to the
first, fourth, seventh and tenth signs
([BPHS 6.9](https://www.siva.sh/brihat-parashara-hora-shastra/6/9)).
[BPHS 7.2](https://www.siva.sh/brihat-parashara-hora-shastra/7/2) associates
these divisions with siblings and fortune respectively. The app calculates
each divisional Lagna and whole-sign house independently from the birth
longitudes, treats intervals as start-inclusive/end-exclusive, and compares
all supported divisions. These are traditional mappings and do not add to
or change event prediction or birth-time calibration scores.

D16 (Shodashamsha) divides each sign into 1°52′30″ portions; count
forwards from Aries, Leo or Sagittarius for movable, fixed or dual signs
respectively ([BPHS 6.16](https://www.siva.sh/brihat-parashara-hora-shastra/6/16)).
D24 (Chaturvimshamsha) uses 1°15′ portions and counts forwards from Leo
for odd signs and Cancer for even signs ([BPHS 6.22](https://www.siva.sh/brihat-parashara-hora-shastra/6/22)).
Classical topics are conveyances/comforts and learning respectively
([BPHS 7.3–4](https://www.siva.sh/brihat-parashara-hora-shastra/7/1-5)).
Both can be particularly sensitive to birth time and are not separate
validated predictions.

### Ojayugma Rashi-amsha Bala

Following [BPHS 27.5](https://www.parasharahora.app/learn/bphs/read/27),
Moon and Venus obtain 15 Virupas in even signs; the other five classical
planets obtain 15 in odd signs (Aries is sign 1). The same rule applies
independently to Rasi and Navamsha, so the component ranges from 0 to 30.
The strength panel shows both placements and contributions separately. Nodes
are excluded. This is not a complete Shadbala or an event-prediction weight.

### Public-profile adult-life review

Explore Profiles opens the public chart's retrospective overview for elapsed ages
20–60 (the 61st birthday is the exclusive end; younger adults stop at today).
The same retrospective candidates and score rules are used for all profiles; a
second generic date-range selection ranks the adult review without names,
biography, outcomes, or calibration. Life Signals are a projection of the
canonical past calendar windows; annual graphs use the same net-signal formula
as future graphs. Reviewers can switch to the normal past-and-future outlook
and choose the lifetime calendar. Private and guest defaults are unchanged.

### Kendradi Bala

[BPHS 27.5](https://www.siva.sh/brihat-parashara-hora-shastra/27/5) gives
full, half and quarter Rupa respectively to angular, succedent and cadent
placements. [BPHS 7.33–34](https://www.siva.sh/brihat-parashara-hora-shastra/7/31-35)
defines the houses: 1/4/7/10, 2/5/8/11 and 3/6/9/12. These correspond
to 60, 30 and 15 Virupas. The strength panel compares D1 whole-sign,
Sripati Chalit and equal-centred Chalit using the same natal longitudes and
existing house algorithms. These are alternative house conventions, not
three separate contributions. The seven classical planets are displayed;
no nodes, total Shadbala or prediction weighting are introduced.
