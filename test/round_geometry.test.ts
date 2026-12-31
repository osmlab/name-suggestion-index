import { describe, it } from 'bun:test';
import assert from 'node:assert/strict';
import { roundGeometry } from '../scripts/round_geometry.ts';


describe('roundGeometry', () => {
  const shell = [[0, 0], [0, 5], [5, 5], [5, 0], [0, 0]];   // clockwise

  it('rounds a valid polygon without changing the source', () => {
    const ring = [[0, 0], [0, 5.000004], [5, 5], [5, 0], [0, 0]];
    const result = roundGeometry({ type: 'Polygon', coordinates: [ring] });
    assert.deepEqual(result, { type: 'Polygon', coordinates: [shell] });
    assert.deepEqual(ring[1], [0, 5.000004]);
  });

  it('winds exterior rings clockwise and holes counterclockwise', () => {
    const hole = [[1, 1], [2, 1], [2, 2], [1, 2], [1, 1]];
    const result = roundGeometry({ type: 'Polygon', coordinates: [shell.toReversed(), hole.toReversed()] });
    assert.deepEqual(result, { type: 'Polygon', coordinates: [shell, hole] });
  });

  it('removes repeated points', () => {
    const ring = [[0, 0], [0, 5], [0, 5.000001], [5, 5], [5, 0], [0, 0]];
    const result = roundGeometry({ type: 'Polygon', coordinates: [ring] });
    assert.deepEqual(result, { type: 'Polygon', coordinates: [shell] });
  });

  // from KR-49, see #13479
  it('removes a hole that collapses to a line', () => {
    const jeju = [[126, 33], [126, 34], [127, 34], [127, 33], [126, 33]];
    const hole = [[126.58654145, 33.52557311], [126.58657698, 33.52557461], [126.5865416, 33.5255732], [126.58654145, 33.52557311]];
    const result = roundGeometry({ type: 'MultiPolygon', coordinates: [[jeju, hole]] });
    assert.deepEqual(result, { type: 'MultiPolygon', coordinates: [[jeju]] });
  });

  // from KR-46, see #13479
  it('repairs edges that cross after rounding', () => {
    const ring = [
      [126.40588653, 35.39326741], [126.40052688, 35.39340834], [126.40054718, 35.39346867],
      [126.40018168, 35.39351163], [126.40023099, 35.39342258], [126.40024279, 35.39341581],
      [126.0728607, 35.4020245], [126.2, 35.2], [126.40588653, 35.39326741]
    ];
    const result = roundGeometry({ type: 'Polygon', coordinates: [ring] });
    assert.deepEqual(result, { type: 'Polygon', coordinates: [[
      [126.40023, 35.39342], [126.40018, 35.39351], [126.40055, 35.39347], [126.40053, 35.39341],
      [126.40589, 35.39327], [126.2, 35.2], [126.07286, 35.40202], [126.40023, 35.39342]
    ]] });
  });

  it('merges a hole that rounds onto the exterior', () => {
    const hole = [[0.000004, 1], [0.000004, 2], [1, 1], [0.000004, 1]];
    const result = roundGeometry({ type: 'Polygon', coordinates: [shell, hole] });
    assert.deepEqual(result, { type: 'Polygon', coordinates: [
      [[0, 0], [0, 1], [1, 1], [0, 2], [0, 5], [5, 5], [5, 0], [0, 0]]
    ] });
  });

  it('throws if a repair would drop part of the shape', () => {
    const bowtie = [[0, 0], [2, 2], [2, 0], [0, 2], [0, 0]];
    assert.throws(() => roundGeometry({ type: 'Polygon', coordinates: [bowtie] }), /area/);
  });

  it('throws if the whole shape collapses', () => {
    const tiny = [[0, 0], [0.000001, 0], [0.000001, 0.000001], [0, 0]];
    assert.throws(() => roundGeometry({ type: 'Polygon', coordinates: [tiny] }), /area/);
  });

  it('throws if a ring is not closed', () => {
    const open = [[0, 0], [5, 0], [5, 5], [0, 5]];
    assert.throws(() => roundGeometry({ type: 'Polygon', coordinates: [open] }));
  });
});
