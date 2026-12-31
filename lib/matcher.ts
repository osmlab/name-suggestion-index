import { LocationConflation } from '@rapideditor/location-conflation';
import { simplify } from './simplify.ts';

import type { HasLocationSet, HasLocationSetID, LocationSetID, Vec2 } from '@rapideditor/location-conflation';
import type { MatchHit, NsiData, NsiMatchGroupsJSON, NsiTree, NsiTreeProperties } from './types.ts';

// Imported JSON (will be inlined by bun)
import matchGroupsJSON from '../config/matchGroups.json' with {type: 'json'};
import genericWordsJSON from '../config/genericWords.json' with {type: 'json'};
import treesJSON from '../config/trees.json' with {type: 'json'};

/** Match-group definitions keyed by group name. */
const matchGroups: NsiMatchGroupsJSON['matchGroups'] = matchGroupsJSON.matchGroups;

/** Tree configuration keyed by tree name (e.g. `brands`, `operators`). */
const trees: Record<NsiTree, NsiTreeProperties> = treesJSON.trees;

/** For each `key/value` in a match group, the other pairs considered equivalent to it, in the order to try them. */
const equivalentKVs = new Map<string, string[]>();
for (const matchGroup of Object.values(matchGroups)) {
  for (const kv of matchGroup) {
    const others = matchGroup.filter(otherkv => otherkv !== kv);
    equivalentKVs.set(kv, (equivalentKVs.get(kv) ?? []).concat(others));
  }
}

// There are a few exceptions to the name matching regexes.
// Usually a tag suffix contains a language code like `name:en`, `name:ru`
// but we want to exclude things like `operator:type`, `name:etymology`, etc..
const notName = /:(colou?r|type|forward|backward|left|right|etymology|pronunciation|signed|wikipedia)$/i;

/** Which kind of name a tag holds: `primary` for tags like `name`, `alternate` for tags like `alt_name`, `brand`. */
type NameKind = 'primary' | 'alternate';

/** Returns the first of the patterns that matches the given name, if any. */
function findMatch(patterns: Map<string, RegExp>, n: string): RegExp | undefined {
  for (const regex of patterns.values()) {
    if (regex.test(n)) return regex;
  }
  return undefined;
}

/** What the match index keeps about an item. */
interface IndexedItem {
  id: string;
  tree: NsiTree;
  /** The `key/value` pairs that this item can match (items of a category share one Set, if they can) */
  kvs: Set<string>;
}

/** The names to exclude for a `key/value` pair, each a Map of pattern string → RegExp. */
interface MatchExclusions {
  named: Map<string, RegExp>;
  generic: Map<string, RegExp>;
}

/** The match index, see the comment in the {@link Matcher} constructor. */
interface MatchIndex {
  primary: Map<string, IndexedItem[]>;
  alternate: Map<string, IndexedItem[]>;
  exclude: Map<string, MatchExclusions>;
}


//  This is an unfortunate TypeScript-ism, essentially it does not consider a class instance
//  with private or protected members to be type-compatible with itself.
//  The workaround is to define an interface type so that instead of saying
//   "buildLocationIndex accepts a LocationConflation instance"
//  we need to say
//   "buildLocationIndex accepts something that looks like a LocationConflation instance"
// @see https://www.reddit.com/r/typescript/comments/wv3d5m/private_properties_different_versions_of_same/
// @see https://github.com/microsoft/TypeScript/issues/18499 (and related)
/** LocationConflation _structural_ type - see name-suggestion-index#12150 **/
export interface LocationResolver {
  registerLocationSets<T extends HasLocationSet>(objects: T[]): (T & HasLocationSetID)[];
  locationSetsAt(loc: Vec2): ReadonlyMap<LocationSetID, number>;
  getLocationSetArea(locationSetID: LocationSetID): number | undefined;
}


/**
 * Matches OpenStreetMap `[key, value, name]` tuples against the
 * Name Suggestion Index (NSI) canonical items.
 *
 * Typical usage:
 * ```ts
 * const matcher = new Matcher();
 * matcher.buildMatchIndex(data);
 * matcher.buildLocationIndex(data, loco);   // optional
 * const hits = matcher.match('amenity', 'bank', 'Wells Fargo', [-122.4, 37.8]);
 * ```
 */
export class Matcher {
  /** The names of all the items, and the names to exclude (set by {@link addToMatchIndex}). */
  private matchIndex: MatchIndex | undefined;
  /** Map of generic-word pattern strings to compiled RegExp objects. */
  private genericWords = new Map<string, RegExp>();
  /** The location resolver used to resolve locationSets (set by {@link buildLocationIndex}). */
  private loco: LocationResolver | undefined;
  /** Map of item id → locationSetID, populated by {@link buildLocationIndex}. */
  private itemLocationSetID: Map<string, LocationSetID> | undefined;
  /** Warnings collected during index building (e.g. duplicate cache keys). */
  private warnings: Array<string> = [];


  /**
   * Creates a new Matcher and initialises the generic-word regex table
   * from `config/genericWords.json`.
   */
  constructor() {
    // The `matchIndex` is a specialized structure that allows us to quickly answer
    //   _"Given a [key/value tagpair, name, location], what canonical items (brands etc) can match it?"_
    //
    // The index is keyed by simplified name.  Each item under a name has the Set of k/v tagpairs that it can match.
    // Most names we're asked about aren't in the index, and one lookup is enough to know that.
    // matchIndex:
    // {
    //   'primary':    Map (String 'nsimple' -> Array [items…]),   // matches for tags like `name`, `name:xx`, etc.
    //   'alternate':  Map (String 'nsimple' -> Array [items…]),   // matches for tags like `alt_name`, `brand`, etc.
    //   'exclude':    Map (String 'k/v' -> {
    //     'named':      Map (String 'pattern' -> RegExp),
    //     'generic':    Map (String 'pattern' -> RegExp)
    //   })
    // }
    //
    // {
    //   'primary': {
    //     'firstbank':              [ { id: "firstbank-978cca", kvs: Set ("amenity/bank", "amenity/yes", "building/yes", …) }, … ],
    //     'coop':                   [ { id: "coop-76454b", kvs: Set ("shop/supermarket", "shop/yes", …) }, … ],
    //     'coopfood':               [ { id: "coopfood-a8278b", … }, … ],
    //     …
    //   },
    //   'alternate': {
    //     '1stbank':                [ { id: "firstbank-f17495", … } ],
    //     'coop':                   [ { id: "coopfood-a8278b", … }, … ],
    //     'federatedcooperatives':  [ { id: "coop-76454b", … }, … ],
    //     'thecooperative':         [ { id: "coopfood-a8278b", … }, … ],
    //     …
    //   }
    // }
    //
    this.matchIndex = undefined;

    // The `genericWords` structure matches the contents of genericWords.json to instantiated RegExp objects
    // Map (String 'pattern' -> RegExp),
    this.genericWords = new Map();
    for (const s of (genericWordsJSON.genericWords || [])) {
      this.genericWords.set(s, new RegExp(s, 'i'));
    }

    // A reference to the `LocationConflation` instance supplied to `buildLocationIndex`.
    // At match time we call `loco.locationSetsAt(point)` and `loco.getLocationSetArea(id)`
    // instead of maintaining our own parallel indexes.
    this.loco = undefined;
    this.itemLocationSetID = undefined;

    // Array of match conflict pairs (currently unused)
    this.warnings = [];
  }


  /**
   * Builds the primary match index from NSI category data.
   * After calling this method the matcher is ready to use via {@link match}.
   *
   * `data` must be an object keyed by `tree/key/value` paths, e.g.:
   * ```json
   * {
   *   "brands/amenity/bank": { "properties": {}, "items": [ … ] },
   *   "brands/amenity/bar":  { "properties": {}, "items": [ … ] }
   * }
   * ```
   * (typically the cache built by `fileTree.read` or loaded from `dist/nsi.json`)
   *
   * @param data - NSI category data indexed by `tree/key/value` path
   */
  buildMatchIndex(data: NsiData): void {
    if (this.matchIndex) return;   // it was built already
    this.addToMatchIndex(data);
  }


  /**
   * Adds some of the NSI categories to the match index.  An editor can call this several times with
   * a few categories each, instead of calling {@link buildMatchIndex} once with all of them, to
   * avoid one long task.  The result is the same.
   *
   * {@link match} works after the first call, but it only knows about the categories added so far.
   * Each category should be added once.
   *
   * @param data - NSI category data indexed by `tree/key/value` path
   */
  addToMatchIndex(data: NsiData): void {
    const matchIndex = this.matchIndex ??= { primary: new Map(), alternate: new Map(), exclude: new Map() };

    // For certain categories we do not want to match generic KV pairs like `building/yes` or `amenity/yes`
    const skipGenericKVMatches = (t: string, k: string, v: string): boolean => {
      return (
        t === 'flags' ||
        t === 'transit' ||
        k === 'landuse' ||
        v === 'atm' ||
        v === 'bicycle_parking' ||
        v === 'car_sharing' ||
        v === 'caravan_site' ||
        v === 'charging_station' ||
        v === 'dog_park' ||
        v === 'parking' ||
        v === 'phone' ||
        v === 'playground' ||
        v === 'post_box' ||
        v === 'public_bookcase' ||
        v === 'recycling' ||
        v === 'vending_machine'
      );
    };

    // Insert this item into the matchIndex
    const insertName = (which: NameKind, nsimple: string, item: IndexedItem) => {
      const names = matchIndex[which];
      const indexed = names.get(nsimple);
      if (!indexed) {
        names.set(nsimple, [item]);
      } else if (indexed[indexed.length - 1] !== item) {   // an item's names are inserted together, so it would be last
        indexed.push(item);
      }
    };

    // Is this the name of the item that we're inserting now?
    const isInserted = (which: NameKind, nsimple: string, item: IndexedItem): boolean => {
      const indexed = matchIndex[which].get(nsimple);
      return indexed !== undefined && indexed[indexed.length - 1] === item;
    };

    // Which kind of name does each OSM key hold, if any?  (there are only a few hundred different keys)
    const nameKinds = new Map<NsiTree, Map<string, NameKind | null>>();

    for (const [tkv, category] of Object.entries(data)) {
      const [t, k, v] = tkv.split('/', 3) as [NsiTree, string, string];     // tkv = "tree/key/value"
      const thiskv = `${k}/${v}`;
      const tree = trees[t];

      let exclusions = matchIndex.exclude.get(thiskv);
      if (!exclusions) {
        exclusions = { named: new Map(), generic: new Map() };
        matchIndex.exclude.set(thiskv, exclusions);
      }

      // ADD EXCLUSIONS
      const properties = category.properties || {};
      const exclude = properties.exclude || {};
      for (const s of (exclude.generic || [])) exclusions.generic.set(s, new RegExp(s, 'i'));
      for (const s of (exclude.named || []))   exclusions.named.set(s, new RegExp(s, 'i'));
      const excludeRegexes = [...exclusions.generic.values(), ...exclusions.named.values()];


      // ADD ITEMS
      const items = category.items;
      if (!Array.isArray(items) || !items.length) continue;


      // Primary name patterns, match tags to take first
      //  e.g. `name`, `name:ru`
      const primaryName = new RegExp(tree.nameTags.primary, 'i');

      // Alternate name patterns, match tags to consider after primary
      //  e.g. `alt_name`, `short_name`, `brand`, `brand:ru`, etc..
      const alternateName = new RegExp(tree.nameTags.alternate, 'i');

      let kinds = nameKinds.get(t);
      if (!kinds) {
        kinds = new Map();
        nameKinds.set(t, kinds);
      }

      // For certain categories we do not want to match generic KV pairs like `building/yes` or `amenity/yes`
      const skipGenericKV = skipGenericKVMatches(t, k, v);

      // We will collect the generic KV pairs anyway (for the purpose of filtering them out of matchTags)
      const genericKV = new Set([`${k}/yes`, `building/yes`]);

      // Collect alternate tagpairs for this kv category from matchGroups.
      // We might also pick up a few more generic KVs (like `shop/yes`)
      const matchGroupKV = new Set(equivalentKVs.get(thiskv));
      for (const otherkv of matchGroupKV) {
        const otherk = otherkv.split('/', 2)[0];   // we might pick up a `shop/yes`
        genericKV.add(`${otherk}/yes`);
      }

      // key/value tagpairs that every item in this category can match..
      const categoryKVs = new Set([thiskv]);
      if (!skipGenericKV) {
        for (const kv of genericKV) categoryKVs.add(kv);  // #3454 - match some generic tags
      }

      // For each item, insert all [key, value, name] combinations into the match index
      for (const item of items) {
        if (!item.id) continue;

        // Automatically remove redundant `matchTags` - #3417, #8137
        // (i.e. This kv is already covered by matchGroups, so it doesn't need to be in `item.matchTags`
        //  or this kv is the primary kv, so it doesn't need to be duplicated in `item.matchTags`)
        if (Array.isArray(item.matchTags) && item.matchTags.length) {
          item.matchTags = item.matchTags
            .filter(matchTag => !matchGroupKV.has(matchTag) && (matchTag !== thiskv) && !genericKV.has(matchTag));

          if (!item.matchTags.length) delete item.matchTags;
        }

        // key/value tagpairs that this item can match..
        const kvs = item.matchTags ? new Set([...categoryKVs, ...item.matchTags]) : categoryKVs;
        const indexedItem: IndexedItem = { id: item.id, tree: t, kvs: kvs };

        // Index all the namelike tag values
        for (const [osmkey, osmvalue] of Object.entries(item.tags)) {
          let kind = kinds.get(osmkey);
          if (kind === undefined) {
            kind = notName.test(osmkey) ? null    // osmkey is not a namelike tag
              : primaryName.test(osmkey) ? 'primary'
              : alternateName.test(osmkey) ? 'alternate'
              : null;
            kinds.set(osmkey, kind);
          }
          if (!kind) continue;
          if (!osmvalue || excludeRegexes.some(regex => regex.test(osmvalue))) continue;   // osmvalue missing or excluded

          const nsimple = simplify(osmvalue);
          if (nsimple) {
            insertName(kind, nsimple, indexedItem);
          } else {
            this.warnings.push(`Warning: skipping empty ${kind} name for item ${tkv}: ${item.id}`);
          }
        }

        // Index `matchNames` after indexing all other names..
        const keepMatchNames = new Set<string>();
        for (const matchName of (item.matchNames || [])) {
          // If this matchname isn't already indexed, add it to the alternate index
          const nsimple = simplify(matchName);
          if (!nsimple) {
            this.warnings.push(`Warning: skipping empty alternate name for item ${tkv}: ${item.id}`);
            keepMatchNames.add(matchName);
          } else if (!isInserted('primary', nsimple, indexedItem) && !isInserted('alternate', nsimple, indexedItem)) {
            insertName('alternate', nsimple, indexedItem);
            keepMatchNames.add(matchName);
          }
        }

        // Automatically remove redundant `matchNames` - #3417
        // (i.e. This name got indexed some other way, so it doesn't need to be in `item.matchNames`)
        if (keepMatchNames.size) {
          item.matchNames = Array.from(keepMatchNames);
        } else {
          delete item.matchNames;
        }

      }   // each item
    }   // each tkv
  }


  /**
   * Registers every item's `locationSet` with the supplied {@link LocationConflation}
   * instance so that {@link match} can do location-aware filtering.  This is optional —
   * skip it if you don't need location-aware matching.
   *
   * Under the hood this just calls `loco.registerLocationSets(items)`, which:
   *   - assigns `item.locationSetID` in place (e.g. `'+[Q30]'`),
   *   - builds an inverted spatial index without resolving combined polygons,
   *   - is tolerant of bad/empty locationSets (falls back to world).
   *
   * `data` must be an object keyed by `tree/key/value` paths (same format as
   * {@link buildMatchIndex}).
   *
   * @param data - NSI category data indexed by `tree/key/value` path
   * @param loco - Optional `LocationConflation` instance used to index locationSets.
   *   If omitted, a new bare instance is created internally.  Callers that have their
   *   own configured instance (e.g. with a FeatureCollection of custom `.geojson`
   *   features) should pass it in so indexing and lookups share the same cache.
   *   Whichever instance is used, the matcher keeps a reference and delegates
   *   `locationSetsAt` / `getLocationSetArea` calls to it at match time.
   */
  buildLocationIndex(data: NsiData, loco?: LocationResolver): void {
    loco = loco ?? new LocationConflation();
    this.loco = loco;

    const itemLocationSetID = new Map<string, LocationSetID>();
    this.itemLocationSetID = itemLocationSetID;

    // Register all the items at once. The spatial index is rebuilt later, when `locationSetsAt` next needs it.
    const items = Object.values(data).flatMap(category => category.items ?? []);
    for (const item of loco.registerLocationSets(items)) {
      itemLocationSetID.set(item.id, item.locationSetID);
    }
  }


  /**
   * Matches a `[key, value, name]` tuple against the index and returns results.
   *
   * **Case 1 — canonical match:**
   * Returns an array of {@link Hit} objects sorted by match quality:
   *   - `"primary"` hits (matches `name` tag) come first,
   *   - `"alternate"` hits (matches `alt_name`, `brand`, etc.) come second.
   *
   * Within each group, results are sorted by area:
   *   - **area descending** (worldwide → local) when no `loc` is given,
   *   - **area ascending** (local → worldwide) when `loc` is given.
   *
   * Each hit includes the item's `area` in km².
   *
   * **Case 2 — exclude match:**
   * Returns a single-element array with either:
   *   - `{ match: 'excludeGeneric', pattern, kv }` — a generic word (e.g. "Food Court")
   *     that is probably not a real name.
   *   - `{ match: 'excludeNamed', pattern, kv }` — a real but common name (e.g. "Kebabai")
   *     that is not a brand.
   *
   * **Case 3 — no match:**
   * Returns `null`.
   *
   * @param   k   - OSM key (e.g. `"amenity"`)
   * @param   v   - OSM value (e.g. `"bank"`)
   * @param   n   - A name-like string to look up (e.g. `"Wells Fargo"`)
   * @param   loc - Optional `[lon, lat]` coordinate to restrict results by location
   * @returns An array of {@link Hit} results, or `null` if nothing matched.
   * @throws  {Error} If the match index has not been built yet.
   */
  match(k: string, v: string, n: string, loc?: Vec2): Array<MatchHit> | null {
    if (!this.matchIndex) {
      throw new Error('match:  matchIndex not built.');
    }
    const matchIndex = this.matchIndex;
    const loco = this.loco;
    const itemLocationSetID = this.itemLocationSetID;

    // If we were supplied a location, and the location index has been set up,
    // get the locationSetIDs that are valid there so we can filter results.
    // (This is slower than the rest of the match, so only do it if there are results to filter.)
    const checkLocation = Array.isArray(loc) && loco;
    let validHere: ReadonlyMap<LocationSetID, number> | undefined;

    const kv = `${k}/${v}`;
    const otherkvs = equivalentKVs.get(kv) ?? [];
    const nsimple = simplify(n);

    const seen = new Set<string>();
    const results: Array<MatchHit> = [];

    // Sort smaller (more local) locations first.
    const byAreaAscending = (hitA: MatchHit, hitB: MatchHit): number => {
      return (hitA.area || 0) - (hitB.area || 0);
    };
    // Sort larger (more worldwide) locations first.
    const byAreaDescending = (hitA: MatchHit, hitB: MatchHit): number => {
      return (hitB.area || 0) - (hitA.area || 0);
    };

    const tryMatch = (which: NameKind, indexed: IndexedItem[], kv: string): boolean => {
      // Prepare the results, calculate areas (if location index was set up)
      const hits: Array<MatchHit> = [];
      for (const item of indexed) {
        if (!item.kvs.has(kv)) continue;

        // If we get here, we matched something..
        const setID = itemLocationSetID?.get(item.id);

        // Filter the match to include only results valid in the requested `loc`..
        if (checkLocation) {
          validHere ??= loco.locationSetsAt(loc);
          if (!setID || !validHere.has(setID)) continue;
        }

        const area = setID ? loco?.getLocationSetArea(setID) ?? Infinity : Infinity;
        hits.push({ match: which, itemID: item.id, area: area, kv: kv, nsimple: nsimple });
      }

      if (!hits.length) return false;

      // push results
      for (const hit of hits.sort(checkLocation ? byAreaAscending : byAreaDescending)) {
        if (seen.has(hit.itemID!)) continue;
        seen.add(hit.itemID!);
        results.push(hit);
      }

      return true;
    };

    const gatherResults = (which: NameKind): void => {
      const indexed = matchIndex[which].get(nsimple);
      if (!indexed) return;

      // First try an exact match on k/v
      if (tryMatch(which, indexed, kv)) return;

      // If that didn't work, look in match groups for other pairs considered equivalent to k/v..
      for (const otherkv of otherkvs) {
        if (tryMatch(which, indexed, otherkv)) return;
      }
    };

    // Test name `n` against named and generic exclude patterns
    const tryExclude = (kv: string): void => {
      const exclusions = matchIndex.exclude.get(kv);
      if (!exclusions) return;

      let regex = findMatch(exclusions.named, n);
      if (regex) {
        results.push({ match: 'excludeNamed', pattern: String(regex), kv: kv });
        return;
      }
      regex = findMatch(exclusions.generic, n);
      if (regex) {
        results.push({ match: 'excludeGeneric', pattern: String(regex), kv: kv });
      }
    };

    gatherResults('primary');
    gatherResults('alternate');
    if (results.length) return results;

    tryExclude(kv);
    for (const otherkv of otherkvs) {
      tryExclude(otherkv);
    }

    // Also try the global `genericWords.json` patterns
    const regex = findMatch(this.genericWords, n);
    if (regex) {
      results.push({ match: 'excludeGeneric', pattern: String(regex) });  // note no `kv`
    }

    return results.length ? results : null;
  }


  /**
   * Returns any warnings about the names in the match index
   * (e.g. the same name for the same `key/value` in more than one tree).
   *
   * @returns An array of warning message strings (may be empty).
   */
  getWarnings(): Array<string> {
    const warnings = [...this.warnings];
    if (!this.matchIndex) return warnings;

    // warn if the same [k, v, nsimple] appears in multiple trees - #5625
    // This is only for people who edit the index, so we check here and not each time an index is built.
    const { primary, alternate } = this.matchIndex;
    for (const nsimple of new Set([...primary.keys(), ...alternate.keys()])) {
      const items = new Set([...(primary.get(nsimple) ?? []), ...(alternate.get(nsimple) ?? [])]);
      const trees = new Set(Array.from(items, item => item.tree));
      if (trees.size < 2) continue;

      for (const kv of new Set(Array.from(items, item => [...item.kvs]).flat())) {
        if (/yes$/.test(kv)) continue;  // ignore genericKV like amenity/yes, building/yes, etc

        const kvItems = [...items].filter(item => item.kvs.has(kv));
        const kvTrees = new Set(kvItems.map(item => `"${item.tree}"`));
        if (kvTrees.size < 2) continue;
        warnings.push(`Duplicate cache key "${kv}/${nsimple}" in trees ${[...kvTrees].join(' and ')}, check items: ${kvItems.map(item => item.id)}`);
      }
    }

    return warnings;
  }
}
