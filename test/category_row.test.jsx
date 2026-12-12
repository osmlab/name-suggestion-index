import { describe, it } from 'bun:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { AppContext } from '../nsiguide/AppContext';
import { CategoryRow } from '../nsiguide/CategoryRow';


function overpassQuery(tree, tags) {
  const context = {
    params: { t: tree, k: 'shop', v: 'wholesale' },
    isLoading: () => false,
    dissolved: {},
    wikidata: {}
  };
  const item = { tkv: 'brands/shop/wholesale', tags };
  const html = renderToStaticMarkup(
    <AppContext.Provider value={context}><CategoryRow item={item} /></AppContext.Provider>
  );
  const match = html.match(/href="(https:\/\/overpass-turbo\.eu\/[^"]+)"/);
  assert.ok(match, 'row has an Overpass Turbo link');
  return new URL(match[1]).searchParams.get('Q');
}

describe('CategoryRow Overpass link', () => {
  for (const tree of ['brands', '*']) {
    it(`searches by brand when the entry has no name (t=${tree})`, () => {
      const query = overpassQuery(tree, { brand: 'S&R Membership Shopping' });
      assert.ok(query.includes('nwr["brand"="S&R Membership Shopping"]'));
    });

    it(`searches by name when the entry has a name (t=${tree})`, () => {
      const query = overpassQuery(tree, { brand: 'Bestway', name: 'Bestway' });
      assert.ok(query.includes('nwr["name"="Bestway"]'));
    });
  }
});
