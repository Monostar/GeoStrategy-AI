"""GeoJSON spatial operations using explicit WGS84 coordinates (RFC 7946)."""
from __future__ import annotations

from math import isfinite
from typing import Any

from shapely.geometry import Point, shape
from shapely.geometry.base import BaseGeometry


def _valid_id(value: Any, label: str) -> str:
    if value is None or str(value).strip() == "":
        raise ValueError(f"{label} is required")
    return str(value)


def _polygon_geometry(value: Any, label: str) -> BaseGeometry:
    if not isinstance(value, dict) or value.get("type") not in {"Polygon", "MultiPolygon"}:
        raise ValueError(f"{label} must be a GeoJSON Polygon or MultiPolygon geometry")
    try:
        geometry = shape(value)
    except Exception as exc:
        raise ValueError(f"{label} is not valid GeoJSON: {exc}") from exc
    if geometry.is_empty or not geometry.is_valid:
        raise ValueError(f"{label} must be non-empty and topologically valid")
    return geometry


def point_in_polygon(
    zones: list[dict[str, Any]],
    points: list[dict[str, Any]],
) -> dict[str, Any]:
    """Assign WGS84 longitude/latitude points to every covering polygon.

    Boundary points count as covered. Overlapping zones are reported as
    ambiguous rather than silently choosing one. Coordinates are never
    reprojected; callers must supply RFC 7946 longitude/latitude.
    """
    if not isinstance(zones, list) or not zones:
        raise ValueError("zones must be a non-empty list")
    if not isinstance(points, list):
        raise ValueError("points must be a list")

    prepared = []
    zone_ids: set[str] = set()
    counts: dict[str, int] = {}
    for index, zone in enumerate(zones):
        if not isinstance(zone, dict):
            raise ValueError(f"zones[{index}] must be an object")
        zone_id = _valid_id(zone.get("id"), f"zones[{index}].id")
        if zone_id in zone_ids:
            raise ValueError(f"duplicate zone id: {zone_id}")
        zone_ids.add(zone_id)
        geometry = _polygon_geometry(zone.get("geometry"), f"zones[{index}].geometry")
        prepared.append((zone_id, zone.get("name"), geometry))
        counts[zone_id] = 0

    results = []
    unmatched = []
    ambiguous = []
    for index, item in enumerate(points):
        if not isinstance(item, dict):
            raise ValueError(f"points[{index}] must be an object")
        point_id = _valid_id(item.get("id"), f"points[{index}].id")
        coordinates = item.get("coordinates")
        if not isinstance(coordinates, (list, tuple)) or len(coordinates) < 2:
            raise ValueError(f"points[{index}].coordinates must contain longitude and latitude")
        try:
            longitude, latitude = float(coordinates[0]), float(coordinates[1])
        except (TypeError, ValueError):
            raise ValueError(f"points[{index}].coordinates must be numeric") from None
        if not isfinite(longitude) or not isfinite(latitude) or not -180 <= longitude <= 180 or not -90 <= latitude <= 90:
            raise ValueError(f"points[{index}] coordinates are outside valid WGS84 ranges")
        point = Point(longitude, latitude)
        matches = [
            {"id": zone_id, "name": name}
            for zone_id, name, geometry in prepared
            if geometry.covers(point)
        ]
        record = {
            "id": point_id,
            "coordinates": [longitude, latitude],
            "matched_zones": matches,
            "status": "unmatched" if not matches else ("ambiguous" if len(matches) > 1 else "matched"),
        }
        if matches:
            for match in matches:
                counts[match["id"]] += 1
        else:
            unmatched.append(point_id)
        if len(matches) > 1:
            ambiguous.append(point_id)
        results.append(record)

    return {
        "operation": "point_in_polygon",
        "crs": "OGC:CRS84 (GeoJSON longitude/latitude; equivalent axis order to EPSG:4326)",
        "boundary_rule": "covered points, including polygon boundaries, are included",
        "overlap_rule": "all matching zones are returned; multiple matches are marked ambiguous",
        "zone_counts": [
            {"id": zone_id, "name": name, "point_count": counts[zone_id]}
            for zone_id, name, _ in prepared
        ],
        "matched_count": sum(1 for item in results if item["status"] == "matched"),
        "unmatched_count": len(unmatched),
        "ambiguous_count": len(ambiguous),
        "unmatched_point_ids": unmatched,
        "ambiguous_point_ids": ambiguous,
        "results": results,
    }
