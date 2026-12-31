# What's New

**name-suggestion-index** is an open source project. You can submit bug reports, help out,
or learn more by visiting our project page on GitHub:  :octocat: https://github.com/osmlab/name-suggestion-index

Please star our project on GitHub to show your support! ⭐️

_Breaking changes, which may affect downstream projects, are marked with a_ ⚠️


<!--
# A.B.C
##### YYYY-MMM-DD

[#xxxxx]: https://github.com/osmlab/name-suggestion-index/issues/xxxxx
-->

# 9.1.YYYYMMDD
##### 2026-12-31
  * The `Matcher` is faster and smaller, and gives the same matches: its index is now keyed by name, instead of storing each item under every key/value pair that it can match ([#13266], [#13567])
    * In Chrome, `buildMatchIndex` takes less than half the time, `match` about a quarter, and the index about a third of the memory.
    * `buildLocationIndex` registers all the items in one call to `registerLocationSets`.
    * `getWarnings` looks for duplicate names when it's called, not while the index is built, and reports each one once.
  * New: `Matcher.addToMatchIndex(data: NsiData)` adds some of the categories to the match index, so that an editor can build it in several short tasks instead of one long one ([#13266], [#13567])
  * ⚠️  Removed the `MatchIndexBranch` type, which described the old (private) index.
  * Bump to [`@rapideditor/location-conflation`](https://github.com/rapideditor/location-conflation) v5, which makes `locationSetsAt` faster.
    * In the `LocationResolver` type, `locationSetsAt` now returns a `ReadonlyMap`. `Matcher.buildLocationIndex` still accepts a location-conflation v4 instance.
    * The `area` of a match is no longer rounded to 2 decimals.
  * `buildIDPresets` no longer adds the `name` field to a preset just because its item preserves the `name` tag. The iD preset or the NSI item must also have a name ([#13509])
    * This removes an empty name field from about 1,600 presets, mostly charging stations and charge points, but also e.g. parcel lockers. Their tags are the same.
  * `simplify` now also strips fullwidth brackets, dashes and other fullwidth punctuation, so `中國人壽(海外)` matches `中國人壽（海外）` ([#13254])
  * All the items for schools, colleges, kindergartens etc. now also have an `education=*` tag, e.g. `amenity=school` + `education=school` ([#13544])
  * Fix: `buildIDPresets` no longer lists the same field twice in a preset's `fields` and `moreFields` ([#13513])
  * Fix: `featureCollection.json` no longer contains invalid polygons, which rounding the coordinates could cause ([#13479], [#13553])

[#13254]: https://github.com/osmlab/name-suggestion-index/pull/13254
[#13266]: https://github.com/osmlab/name-suggestion-index/issues/13266
[#13479]: https://github.com/osmlab/name-suggestion-index/issues/13479
[#13509]: https://github.com/osmlab/name-suggestion-index/pull/13509
[#13513]: https://github.com/osmlab/name-suggestion-index/pull/13513
[#13544]: https://github.com/osmlab/name-suggestion-index/pull/13544
[#13553]: https://github.com/osmlab/name-suggestion-index/pull/13553
[#13567]: https://github.com/osmlab/name-suggestion-index/pull/13567


# 9.0.YYYYMMDD
##### 2026-Nov-21
  * ⚠️  The package is now ESM-only. The CommonJS build (`dist/js/nsi.cjs`) has been removed. `require('name-suggestion-index')` still works, and loads the ES module, on Node 20.19+ or 22.12+.
  * ⚠️  Files under `dist/js/` can no longer be imported by subpath (e.g. `name-suggestion-index/dist/js/nsi.iife.js`). Import the package itself instead. Loading these files from a CDN by URL still works, and files elsewhere under `dist/` (e.g. `dist/json/`) can still be imported.
  * The published TypeScript types no longer import from `@openstreetmap/id-tagging-schema`. NSI now exports its own `Preset`, `Presets` and `RelationSchema` types, which mirror id-tagging-schema v7.
  * `@types/geojson` and `@types/diacritics` are no longer installed as dependencies, since the published types don't use them.
  * Internal: switched from ESLint to oxlint ([#13109]), upgraded to TypeScript 7 with stricter checks ([#13110]), and added publint and arethetypeswrong checks of the packed tarball.

[#13109]: https://github.com/osmlab/name-suggestion-index/pull/13109
[#13110]: https://github.com/osmlab/name-suggestion-index/pull/13110


# 8.0.YYYYMMDD
##### 2026-Jul-28
  * ⚠️  Bump to [`openstreetmap/id-tagging-schema`](https://github.com/openstreetmap/id-tagging-schema) v7 — downstream consumers must upgrade simultaneously ([#12449])
  * ⚠️  With the id-tagging-schema v7 release, our generated `nsi-id-presets.json` and `nsi-id-presets.min.json` files have grown too big.  Downstream consumers that need iD presets will need to generate them using the `buildIDPresets()` function. ([#12465])

[#12449]: https://github.com/osmlab/name-suggestion-index/pull/12449
[#12465]: https://github.com/osmlab/name-suggestion-index/pull/12465


# 7.2.YYYYMMDD
##### 2026-May-15
  * Replaced `xmlbuilder2` with `fast-xml-builder` for XML generation.
  * ⚠️  `buildJOSMPresets` now returns a serializer wrapper instead of an `XMLBuilder` instance
    * `buildJOSMPresets(data: NsiData, opts: BuildJOSMPresetsOptions): JOSMPresetsSerializer` - Generates JOSM presets XML
    * Call `result.serialize({ prettyPrint: true })` for pretty output, `result.serialize()` for minified output.


# 7.1.YYYYMMDD
##### 2026-Apr-27
* ⚠️  Bump to [`@rapideditor/location-conflation`](https://github.com/rapideditor/location-conflation) v3 — downstream consumers must upgrade simultaneously ([#12119])
* ⚠️ `Matcher.buildLocationIndex(data: NsiData, loco?: LocationConflation)` now expects a `LocationConflation` v3 instance.
  * Consumers who call `matcher.buildLocationIndex(data, loco)` should now pass in their own configured `LocationConflation` instance so indexing and lookups share the same cache
  * This eliminates the need for downstream apps (e.g. Rapid) to monkey-patch the matcher to use a shared `LocationConflation` cache!
  * Removed the `which-polygon` dependency — location lookups are now handled inside `LocationConflation` v3.
  * Note that the `loco` param is optional — if omitted, the `Matcher` can create its own local `LocationConflation` resolver.
* New: Preset generating functions are now exported from `name-suggestion-index` as pure, in-memory functions ([#12131])
  * `buildIDPresets(data: NsiData, opts: BuildIDPresetsOptions): BuildIDPresetsResult` - Generates iD presets JSON
  * `buildJOSMPresets(data: NsiData, opts: BuildJOSMPresetsOptions): XMLBuilder` - Generated JOSM presets XML
  * These accept NSI data, source iD presets, wikidata, dissolutions) as arguments — no file I/O, no console output, no input mutation
  * Suitable for downstream apps (e.g. Rapid) that fetch NSI data on-the-fly and want to generate presets in the browser
  * `dist.ts` now wraps these functions for the file-writing CLI behavior (we still provide the presets under `dist/presets/` as before)
* New: Project now provides a complete set of TypeScript types to cover all data structures and file shapes.

[#12119]: https://github.com/osmlab/name-suggestion-index/pull/12119
[#12131]: https://github.com/osmlab/name-suggestion-index/pull/12131


# 7.0.YYYYMMDD
##### 2025-Oct-31
* Various dependencies updated
* Converted a bunch of the project to TypeScript and generate d.ts files under `./dist/ts`
* This project uses [`bun`](https://bun.com/) now, for simpler developer tooling ([#11483],[#11488])
* ⚠️  Exported files under `/dist` have changed:
  * _Generated files are no longer checked into git, but they are published to npm and available on JSDelivr CDN._
  * Most JSON files are now under `/dist/json/*`
  * JavaScript files are now under `/dist/js/*`
  * TypeScript files are now under `/dist/ts/*`
  * iD/JOSM preset files are now under `/dist/presets/*`
  * Wikidata files are now under `/dist/wikidata/*`

[#11483]: https://github.com/osmlab/name-suggestion-index/issues/11483
[#11488]: https://github.com/osmlab/name-suggestion-index/issues/11488


# 6.0.YYYYMMDD
##### 2021-Jun-24
* Bump to location-conflation v1.0.2 / country-coder v5.0.3
* ⚠️  Replace rollup/parcel/babel with [esbuild](https://esbuild.github.io/) for super fast build speed. Package exports are now:
  * `"module": "./index.mjs"` - ESM, modern JavaScript, works with `import`
  * `"main": "./dist/javascript/nsi.cjs"` - CJS bundle, modern JavaScript, works with `require()`
  * `Matcher()` is a class now.  Instantiate it like: `matcher = new Matcher();`
  * No longer distributing ES5 builds
* ⚠️  name-suggestion-index is marked as `"type": "module"` now
* ⚠️  Dropped support for old browsers like Internet Explorer on https://nsi.guide


# 5.0.YYYYMMDD
##### 2021-Mar-22
* ⚠️  Significant refactor ([#4543], [#4964]):
  * Add support for multiple trees (brands, operators, flags, transit) ([#4231], [#4745])
  * Major changes to the name matching code, match generic patterns too ([#4924])
  * Change file format to store per-category exclude patterns ([#4906])
  * Add support for generated unique identifiers ([#3995])
  * Add support for template-generated categories ([#2883])

[#2883]: https://github.com/osmlab/name-suggestion-index/issues/2883
[#3995]: https://github.com/osmlab/name-suggestion-index/issues/3995
[#4231]: https://github.com/osmlab/name-suggestion-index/issues/4231
[#4543]: https://github.com/osmlab/name-suggestion-index/issues/4543
[#4745]: https://github.com/osmlab/name-suggestion-index/issues/4745
[#4906]: https://github.com/osmlab/name-suggestion-index/issues/4906
[#4924]: https://github.com/osmlab/name-suggestion-index/issues/4924
[#4964]: https://github.com/osmlab/name-suggestion-index/issues/4964


<!-- sync:
version=1
source=https://github.com/rapideditor/agent-practices/blob/main/templates/CHANGELOG.md
instructions="Create only if missing, substituting the project name and repo details for this project; never overwrite the details of an existing changelog."
-->
