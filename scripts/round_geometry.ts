import Coordinate from 'jsts/org/locationtech/jts/geom/Coordinate.js';
import GeoJSONReader from 'jsts/org/locationtech/jts/io/GeoJSONReader.js';
import GeoJSONWriter from 'jsts/org/locationtech/jts/io/GeoJSONWriter.js';
import GeometryFactory from 'jsts/org/locationtech/jts/geom/GeometryFactory.js';
import GeometryPrecisionReducer from 'jsts/org/locationtech/jts/precision/GeometryPrecisionReducer.js';
import IsValidOp from 'jsts/org/locationtech/jts/operation/valid/IsValidOp.js';
import Orientation from 'jsts/org/locationtech/jts/algorithm/Orientation.js';
import PrecisionModel from 'jsts/org/locationtech/jts/geom/PrecisionModel.js';
import type { Polygon, MultiPolygon, Position } from 'geojson';


const DECIMALS = 5;
const MAX_AREA_CHANGE = 0.01;   // 1%

const reader = new GeoJSONReader(new GeometryFactory());
const writer = new GeoJSONWriter();
const precisionModel = new PrecisionModel(10 ** DECIMALS);


/**
 * Rounds the coordinates of a geometry to 5 decimals, and repairs it if that makes it invalid.
 * Exterior rings are wound clockwise and holes counterclockwise, like the other features.
 *
 * @param   geometry - The geometry to round (not modified)
 * @returns A new, valid geometry
 * @throws  Throws Error if the geometry can't be read, or can't be repaired without changing its shape
 */
export function roundGeometry(geometry: Polygon | MultiPolygon): Polygon | MultiPolygon {
  const before = reader.read(geometry);
  const after = GeometryPrecisionReducer.reduce(before, precisionModel);

  const error = new IsValidOp(after).getValidationError();
  if (error) {
    throw new Error(`Invalid geometry: ${error.getMessage()}`);
  }

  // The reducer repairs with `buffer(0)`, which can silently drop part of a shape (e.g. half of a bowtie).
  // These areas are in square degrees, which is fine for comparing a shape with itself.
  const areaBefore = before.getArea();
  const areaAfter = after.getArea();
  if (!areaAfter || Math.abs(areaAfter - areaBefore) > areaBefore * MAX_AREA_CHANGE) {
    throw new Error('Invalid geometry: repairing it would change its area by more than 1%');
  }

  const rounded = writer.write(after) as Polygon | MultiPolygon;
  const polygons = rounded.type === 'Polygon' ? [rounded.coordinates] : rounded.coordinates;
  polygons.forEach(rewind);
  return rounded;
}


// Winds the exterior ring clockwise and the holes counterclockwise.
// (JSTS's `normalize()` does this too, but it also reorders the points.)
function rewind(rings: Position[][]): void {
  rings.forEach((ring, i) => {
    const isHole = i > 0;
    const coords = ring.map(([x, y]) => new Coordinate(x, y));
    if (Orientation.isCCW(coords) !== isHole) ring.reverse();
  });
}
