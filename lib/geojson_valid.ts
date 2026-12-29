import type { Position, Polygon, MultiPolygon } from 'geojson';

type Ring = Position[];
type PolygonGeometry = Polygon | MultiPolygon;

/** Check the linear-ring conditions that coordinate rounding can violate. */
export function isValidPolygonGeometry(geometry: PolygonGeometry): boolean {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  return polygons.every(polygon => polygon.every(isValidRing));
}

function isValidRing(ring: Ring): boolean {
  if (ring.length < 4) return false;

  const first = ring[0];
  const last = ring[ring.length - 1];
  if (!first || !last || !samePoint(first, last)) return false;

  const vertices = ring.slice(0, -1);
  const distinctVertices = vertices.filter((point, index) => {
    return vertices.findIndex(other => samePoint(point, other)) === index;
  });
  if (distinctVertices.length < 3) return false;

  let area = 0;
  for (let index = 0; index < ring.length - 1; index++) {
    const point = ring[index];
    const next = ring[index + 1];
    if (!point || !next) return false;
    area += point[0]! * next[1]! - next[0]! * point[1]!;
  }
  if (area === 0) return false;

  for (let firstIndex = 0; firstIndex < ring.length - 1; firstIndex++) {
    const firstStart = ring[firstIndex];
    const firstEnd = ring[firstIndex + 1];
    if (!firstStart || !firstEnd) return false;

    for (let secondIndex = firstIndex + 1; secondIndex < ring.length - 1; secondIndex++) {
      const secondStart = ring[secondIndex];
      const secondEnd = ring[secondIndex + 1];
      if (!secondStart || !secondEnd) return false;

      const adjacent = secondIndex === firstIndex + 1;
      const closesRing = firstIndex === 0 && secondIndex === ring.length - 2;
      if (!adjacent && !closesRing && segmentsIntersect(firstStart, firstEnd, secondStart, secondEnd)) {
        return false;
      }
    }
  }

  return true;
}

function samePoint(first: Position, second: Position): boolean {
  return first[0] === second[0] && first[1] === second[1];
}

function segmentsIntersect(firstStart: Position, firstEnd: Position, secondStart: Position, secondEnd: Position): boolean {
  const firstOrientation = orientation(firstStart, firstEnd, secondStart);
  const secondOrientation = orientation(firstStart, firstEnd, secondEnd);
  const thirdOrientation = orientation(secondStart, secondEnd, firstStart);
  const fourthOrientation = orientation(secondStart, secondEnd, firstEnd);

  if (firstOrientation === 0 && onSegment(firstStart, secondStart, firstEnd)) return true;
  if (secondOrientation === 0 && onSegment(firstStart, secondEnd, firstEnd)) return true;
  if (thirdOrientation === 0 && onSegment(secondStart, firstStart, secondEnd)) return true;
  if (fourthOrientation === 0 && onSegment(secondStart, firstEnd, secondEnd)) return true;

  return firstOrientation !== secondOrientation && thirdOrientation !== fourthOrientation;
}

function orientation(first: Position, second: Position, third: Position): number {
  const value = (second[1]! - first[1]!) * (third[0]! - second[0]!) -
    (second[0]! - first[0]!) * (third[1]! - second[1]!);
  return Math.sign(value);
}

function onSegment(first: Position, point: Position, second: Position): boolean {
  return point[0]! >= Math.min(first[0]!, second[0]!) &&
    point[0]! <= Math.max(first[0]!, second[0]!) &&
    point[1]! >= Math.min(first[1]!, second[1]!) &&
    point[1]! <= Math.max(first[1]!, second[1]!);
}
