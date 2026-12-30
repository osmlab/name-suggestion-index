import geojsonPrecision from 'geojson-precision';
import GeometryFactory from 'jsts/org/locationtech/jts/geom/GeometryFactory.js';
import GeoJSONReader from 'jsts/org/locationtech/jts/io/GeoJSONReader.js';
import IsValidOp from 'jsts/org/locationtech/jts/operation/valid/IsValidOp.js';
import { isDeepStrictEqual } from 'node:util';
import type { Polygon, MultiPolygon } from 'geojson';


const reader = new GeoJSONReader(new GeometryFactory());

export function roundGeometry(geometry: Polygon | MultiPolygon, filepath: string): Polygon | MultiPolygon {
  const rounded = geojsonPrecision(structuredClone(geometry), 5);
  if (isDeepStrictEqual(geometry.coordinates, rounded.coordinates)) return rounded;

  const error = new IsValidOp(reader.read(rounded)).getValidationError();
  if (error && IsValidOp.isValid(reader.read(geometry))) {
    throw new Error(`Coordinate rounding made ${filepath} invalid: ${error.getMessage()}`);
  }
  return rounded;
}
