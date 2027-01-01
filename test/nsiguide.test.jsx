import { describe, expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { AppContext } from '../nsiguide/AppContext';
import { Category } from '../nsiguide/Category';
import { Overview } from '../nsiguide/Overview';


const item = {
  id: 'bank-1234abcd',
  tkv: 'brands/amenity/bank',
  displayName: 'Bank',
  tags: { amenity: 'bank', brand: 'Bank', 'brand:wikidata': 'Q123' },
  locationSet: { include: ['001'] },
};


function render(Component, { url, params, path, wikidata = {} }) {
  const context = {
    index: { path: path, id: { [item.id]: item } },
    icons: {},
    dissolved: {},
    wikidata: wikidata,
    hash: '',
    params: params,
    isLoading: () => false,
  };

  return renderToStaticMarkup(
    <AppContext.Provider value={context}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path='*' element={<Component />} />
        </Routes>
      </MemoryRouter>
    </AppContext.Provider>
  );
}


function hrefs(html) {
  return [...html.matchAll(/href="([^"]*)"/g)]
    .map((match) => match[1].replaceAll('&amp;', '&'));
}


function indexHtmlCount(href) {
  return href.split('index.html').length - 1;
}


describe('nsi.guide links', () => {
  test('category links do not repeat index.html', () => {
    const html = render(Overview, {
      url: '/index.html?t=*',
      params: { t: '*' },
      path: { 'brands/amenity/bank': [item] },
    });

    expect(hrefs(html)).toContain('/index.html?t=*&k=amenity&v=bank');
    for (const href of hrefs(html)) {
      expect(indexHtmlCount(href)).toBeLessThanOrEqual(1);
    }
  });


  test('back links do not repeat index.html', () => {
    const html = render(Category, {
      url: '/index.html?t=brands&k=amenity&v=bank',
      params: { t: 'brands', k: 'amenity', v: 'bank' },
      path: { 'brands/amenity/bank': [item] },
    });

    expect(hrefs(html)).toContain('/index.html?t=brands');
    for (const href of hrefs(html)) {
      expect(indexHtmlCount(href)).toBeLessThanOrEqual(1);
    }
  });
});


describe('nsi.guide incomplete filter', () => {
  const transit = {
    id: 'transit-1234abcd',
    tkv: 'transit/amenity/bank',
    displayName: 'Transit',
    tags: { amenity: 'bank', network: 'Transit', 'network:wikidata': 'Q456', 'operator:wikidata': 'Q789' },
    locationSet: { include: ['001'] },
  };
  const path = { 'brands/amenity/bank': [item], 'transit/amenity/bank': [transit] };
  const logos = { wikidata: 'https://example.com/logo.svg' };

  function isHidden(html, id) {
    const row = html.split('<tr').find((tr) => tr.includes(`id="${id}"`));
    return row.startsWith(' class="hide"');
  }

  for (const t of ['brands', '*']) {
    test(`hides an item that has a logo (t=${t})`, () => {
      const params = { t: t, k: 'amenity', v: 'bank', inc: 'true' };
      const html = render(Category, { url: '/', params, path, wikidata: { Q123: { logos } } });
      expect(isHidden(html, item.id)).toBe(true);
    });

    test(`shows an item that has no logo (t=${t})`, () => {
      const params = { t: t, k: 'amenity', v: 'bank', inc: 'true' };
      const html = render(Category, { url: '/', params, path });
      expect(isHidden(html, item.id)).toBe(false);
    });
  }

  test('all trees: checks the wikidata tag of the tree that the item is in', () => {
    const wikidata = { Q123: { logos }, Q789: { logos } };   // Q789 is only the operator
    const params = { t: '*', k: 'amenity', v: 'bank', inc: 'true' };
    const html = render(Category, { url: '/', params, path, wikidata });
    expect(isHidden(html, item.id)).toBe(true);
    expect(isHidden(html, transit.id)).toBe(false);

    const overview = render(Overview, { url: '/', params: { t: '*', inc: 'true' }, path, wikidata });
    expect(overview).toContain('(1/2)');
  });
});
