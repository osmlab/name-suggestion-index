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


function render(Component, { url, params, path }) {
  const context = {
    index: { path: path, id: { [item.id]: item } },
    icons: {},
    dissolved: {},
    wikidata: {},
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
