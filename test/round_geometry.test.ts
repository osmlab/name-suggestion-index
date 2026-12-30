import { describe, it } from 'bun:test';
import assert from 'node:assert/strict';
import { roundGeometry } from '../scripts/round_geometry.ts';


describe('roundGeometry', () => {
  const shell = [[0, 0], [5, 0], [5, 5], [0, 5], [0, 0]];

  it('rounds a valid polygon without changing the source', () => {
    const ring = [[0, 0], [5.000004, 0], [5, 5], [0, 5], [0, 0]];
    const result = roundGeometry({ type: 'Polygon', coordinates: [ring] }, 'simple.geojson');
    assert.deepEqual(result.coordinates, [shell]);
    assert.deepEqual(ring[1], [5.000004, 0]);
  });

  it('rejects a hole reduced to two distinct points in a MultiPolygon', () => {
    const hole = [[1, 1], [1.000003, 1.000001], [1.00004, 1], [1, 1]];
    assert.throws(() => roundGeometry({
      type: 'MultiPolygon', coordinates: [[shell, hole]]
    }, 'hole.geojson'), /hole\.geojson.*Too few distinct points/);
  });

  it('rejects edges that cross after rounding', () => {
    const ring = [[0, 0.999996], [4, 2.999996], [4, 5], [1.00001, 1.500004], [0, 5], [0, 0.999996]];
    assert.throws(() => roundGeometry({
      type: 'Polygon', coordinates: [ring]
    }, 'cross.geojson'), /cross\.geojson.*Self-intersection/);
  });

  it('rejects a hole that rounds onto the exterior along an edge', () => {
    const hole = [[0.000004, 1], [0.000004, 2], [1, 1], [0.000004, 1]];
    assert.throws(() => roundGeometry({
      type: 'Polygon', coordinates: [shell, hole]
    }, 'edge.geojson'), /edge\.geojson.*Self-intersection/);
  });
});
