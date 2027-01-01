# Lessons

## Deleting an item isn't enough to remove it

`bun run build` merges in names collected from OSM, so a deleted brand comes back as a worldwide item without a Wikidata tag. Add its name to `exclude.named` in the same category file (Hellweg, NSI#13028), then build and check that it stays gone. The collected names come from an old planet scan, so this happens even if the brand has since disappeared from OSM.

## A new category file can fill up with collected names

The first build after adding `brands/office/accountant` also added Fiducial, worldwide and without a Wikidata tag. Look at what the build added before committing, and finish or exclude those items. This only happens for the keys that nsi-collector collects for that tree (`POIKEYS`, `OPERATORKEYS` and `NETWORKKEYS` in its `collect_osm.js`). For example, it doesn't collect `landuse` or `tourism` operators, so `skipCollection` makes no difference there today.

## Check the templates before adding an item

Some requests are already covered, because templates create items from another category: ATMs from banks, post boxes from post offices, and poles, towers and minor lines from `operators/power/line`. Search the expanded `dist/json/nsi.json`, not only `data/`.

## Two green pull requests can break `main` together

CI tests each pull request on its own, and a clean merge only means that the text doesn't conflict. When merging several that touch the same code, run `bun run all` on the combined result before pushing.
