import { describe, it } from 'bun:test';
import assert from 'node:assert/strict';
import geojsonPrecision from 'geojson-precision';
import type { Polygon } from 'geojson';

import { isValidPolygonGeometry } from '../lib/geojson_valid.ts';

describe('isValidPolygonGeometry', () => {
  it('rejects a hole that collapses after rounding', () => {
    const source = {
      type: 'Polygon',
      coordinates: [
        [[126, 33], [127, 33], [127, 34], [126, 34], [126, 33]],
        [[126.58654145, 33.52557311], [126.58657698, 33.52557461], [126.58654160, 33.52557320], [126.58654145, 33.52557311]],
      ],
    } as Polygon;
    const rounded = geojsonPrecision(structuredClone(source), 5) as Polygon;

    assert.equal(isValidPolygonGeometry(source), true);
    assert.equal(isValidPolygonGeometry(rounded), false);
  });

  it('rejects a self-intersection introduced by rounding', () => {
    const source = {
      type: 'Polygon',
      coordinates: [[
        [0, 0], [2, 0], [2, 2], [1.999996, 1], [0, 2], [0, 0],
      ]],
    } as Polygon;
    const rounded = geojsonPrecision(structuredClone(source), 5) as Polygon;

    assert.equal(isValidPolygonGeometry(source), true);
    assert.equal(isValidPolygonGeometry(rounded), false);
  });
});
