# Decisions

## Preset builders are pure functions

`buildIDPresets()` and `buildJOSMPresets()` do no I/O, print nothing, and don't mutate their input; the caller decides how to serialize and write. That makes them testable against fixtures and usable by downstream apps, not just by `scripts/dist.ts`. `buildJOSMPresets()` returns a wrapper with `.end({ prettyPrint })` so its call sites stayed the same across the XML library switch.

## `buildIDPresets()` adds a name field only if there is a name

When an item preserves `^name`, the preset shows the `brand`/`operator` field and, since 9.1, the `name` field only if the iD preset or the NSI item has a name ([#13509](https://github.com/osmlab/name-suggestion-index/pull/13509)). Before, about 1,600 presets (charging stations, parcel lockers) showed an empty name field, which some mappers objected to. Only the fields changed, not the tags.

## What goes in the changelog

`CHANGELOG.md` is for things that downstream projects need to know about: API, types, file formats, and changes to many items at once. Adding, fixing or removing items isn't listed, and neither are changed preset ids. Ids change whenever an item's name, category or `locationSet` does.

## `fast-xml-builder` for XML output

The JOSM presets and the sitemap build XML from plain JS objects with `fast-xml-builder`. It replaced `xmlbuilder2`, which is kept out of `dependencies` entirely.

## The match index is keyed by name

An item can match its own key/value, its `matchTags`, and generic pairs like `shop/yes` and `building/yes`. The index used to be keyed by key/value and then by name, so it held each name four or five times: 364,000 `Set`s, nearly all with one item in them, for 80,000 names (December 2026). Now it's keyed by name, and each item under a name has the Set of key/values that it can match, which the items of a category share. The longest list under one name is 46 items. Most names that an editor asks about aren't in the index, and one lookup settles that, for the match groups too.

- **The location is looked up last**, only once a name and key/value match, because `locationSetsAt()` costs more than the rest of the match.
- **`getWarnings()` does the check for names in more than one tree** (NSI#5625). Only the build script needs it, so editors don't pay for it.
- **Tried and left out**, each worth under 10 ms of about 80 in Chrome: joining a category's exclude patterns into one RegExp (a pattern with a backreference would break without an error), and shortcuts in `simplify()` for plain ASCII names.

## Matcher delegates location lookups to LocationConflation

Since LC v3, the matcher registers locationSets with LC (`registerLocationSets()`) and keeps only an item → `locationSetID` map. At match time it asks LC which sets cover a point and how big they are. The rejected alternative was the matcher building and exposing its own resolved polygons and `which-polygon` index. That duplicated LC's work and forced Rapid to monkey-patch the matcher to share a cache.

Our `LocationResolver` type describes only the LC methods that the matcher calls, so an app can still pass in an older LC instance (v4 works with NSI 9.1, which depends on v5).

## Library build: externals for Node, bundled for browsers

`scripts/build_js.ts` builds the ES module (`nsi.mjs`) with Bun's `packages: 'external'`, which bundles relative imports but leaves bare package specifiers external. The IIFE browser build bundles everything. Relative JSON imports from `config/` are inlined either way, which avoids depending on Node's JSON-import support (stable only from Node 22).

## Two tsconfigs

`tsconfig.json` is broad and `noEmit`: it's used for type-checking (`bun run check:types`). `tsconfig.build.json` extends it, narrows `include` to the public API (`src/nsi.ts`), and only emits `.d.ts` files (`bun run build:ts`). The build config also sets `isolatedDeclarations`, so everything reachable from the public API needs explicit types, and the published types can't change by accident.

## Type naming in `lib/types.ts`

- `*JSON` types (`NsiJSON`, `NsiTreesJSON`, `NsiWikidataJSON`, …) describe file shapes; other types describe in-memory structures.
- `NsiPath` is a semantic alias for the `tree/key/value` string used throughout.
- `IDPreset.locationSet` and `IDPreset.matchScore` are optional. They're NSI extensions that `buildIDPresets()` writes, and the source iD presets passed in don't have them.
- `NsiCategory.templates` is optional. It's present only in data loaded with `fileTree.read()`, not in the published `nsi.json`. Consumers guard with `category.templates || []`.

## ESM-only package, with its own `Preset` types

Since v9 the package ships only an ES module (`dist/js/nsi.mjs`); the `require` export condition points at it too, which works on Node 20.19+ / 22.12+. There's deliberately no `engines.node` (Yarn 1 fails installs on a mismatch); the README states the minimum. The IIFE (`dist/js/nsi.iife.js`) and the nsi.guide bundle (`dist/js/nsiguide.js`) stay at their paths, because CDN users and nsi.guide load them by URL. `exports` maps `"./dist/js/*"` to `null`, so those scripts can't be imported by subpath (they aren't ES modules), while `"./dist/*"` keeps the JSON and other data files importable.

`lib/types.ts` declares `Preset` / `Presets` / `RelationSchema` itself, mirroring id-tagging-schema v7, so the published `.d.ts` files don't import from that 72 MB package. `scripts/dist.ts` and the tests pass the upstream type to `buildIDPresets()`, which catches drift. `bun run package` (publint + arethetypeswrong on the packed tarball) runs as part of `bun run all`.

## `noUncheckedIndexedAccess` conventions

The flag is on, so every index into a record or array may be `undefined`. The patterns used across the codebase:
- Iterate with `Object.entries()` / `Object.values()` instead of `Object.keys()` followed by `obj[key]`.
- Split paths with a tuple cast: `const [t, k, v] = tkv.split('/', 3) as [NsiTree, string, string];`. Paths come from validated data, so the cast documents the assumption once instead of guarding every use.
- In tests, `assert.ok(x)` narrows a lookup, and `result[0]!` is fine right after a length assertion. Prefer `!` over `?.` there, so a missing element fails loudly instead of passing an `undefined` comparison.

## Tests use `node:assert/strict`

`bun:assert` has no type declarations (only `bun:test`, `bun:ffi` and `bun:bundle` are declared in `bun-types`). `node:assert/strict` is typed through `@types/node` and has the same strict-equality semantics.

## Linting with oxlint

ESLint and typescript-eslint were replaced with oxlint (`.oxlintrc.json`) in November 2026. typescript-eslint doesn't support TypeScript 7 yet, and oxlint has a much smaller dependency tree and runs in milliseconds. The config keeps the old ESLint rules wherever oxlint has them. Formatting rules were dropped (`.editorconfig` covers whitespace), as were rules oxlint lacks (`dot-notation`, which oxlint only has as type-aware, `no-undef-init`, `require-atomic-updates`) and deprecated ones. None of them flagged anything at the time.

`"plugins"` is set explicitly, which replaces oxlint's default plugin list, so oxlint's own `oxc` and `unicorn` rules are not on.

`.oxlintrc.json` lists only what differs from oxlint's defaults. It doesn't repeat rules the `correctness` category already turns on, set `"off"` on rules no category turns on, or give options that match a rule's defaults. Option names are oxlint's (`preferInline`), which aren't always ESLint's (`prefer-inline`).

## `no-undef` is off

TypeScript already checks for undefined variables, and the linter's version doesn't understand TS type globals like `GeoJSON` or `RequestInit`. In oxlint it's a `nursery` rule, which no enabled category turns on, so `.oxlintrc.json` doesn't need to mention it. Don't turn it on.

## No reference on NSI identifier (P8253) claims

`scripts/wikidata.ts` used to add `stated in` (P248) = `name suggestion index` (Q62108705) to every P8253 claim it managed (NSI#4648). In November 2026 a Wikidata editor removed those references in bulk as redundant on an external identifier, which is the usual Wikidata convention. Re-adding them meant about 36,000 edits per run (NSI#13076) and an edit war, so the script no longer adds or checks references.

The script also matches existing claims to NSI ids by value, not by sorted position, so adding or removing one id is one edit instead of an update to every claim after it.

## JSTS for geometry checks in the build

JSTS does all the build-time geometry work, so we don't need a separate small package for each task. `scripts/round_geometry.ts` rounds feature coordinates with its `GeometryPrecisionReducer`, because plain rounding can turn a valid polygon into an invalid one (NSI#13479). It's a dev dependency only. JSTS hasn't ported the newer JTS reducer (OverlayNG): it repairs with `buffer(0)`, which can silently drop part of a shape, so we also check that the area stays within 1%. The rejected alternative was to fail the build whenever rounding breaks a geometry, which leaves the contributor to fix a file that was valid. `@placemarkio/check-geojson` doesn't check topology, so it missed these problems.
