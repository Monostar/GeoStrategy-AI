# GeoStrategy AI Backend

Python API and GIS processing service foundation.

```bash
python -m venv .venv
pip install -r backend/requirements.txt
uvicorn app.main:app --app-dir backend --reload --port 8000
```

## Endpoints
- `GET /api/health` — service health.
- `GET /api/datasets` — current empty dataset registry.
- `POST /api/analysis/trend` — year-on-year growth and endpoint CAGR from supplied annual observations.
- `POST /api/analysis/normalize` — min-max normalization for positive/negative indicators; null values remain null.
- `POST /api/analysis/score` — weighted score with missing-data coverage threshold and hard-constraint gate.
- `POST /api/spatial/point-in-polygon` — Shapely-based GeoJSON Polygon/MultiPolygon containment for WGS84 longitude/latitude enterprise points.

The analysis functions use only the values supplied in the request. They do not read or invent a Jiading baseline. A score is withheld when coverage is below the requested threshold or hard constraints fail.

Example trend request:

```json
{"observations":[{"year":2022,"value":100},{"year":2023,"value":110}]}
```

Run unit tests from the repository root with `cd backend && python -m unittest discover -s tests -v`.

Database credentials must be provided through environment variables and never committed. ## Spatial point-in-polygon

Request body contains `zones` (`id`, optional `name`, GeoJSON `geometry`) and `points` (`id`, `coordinates: [longitude, latitude]`). The endpoint reports each zone's point count, unmatched points, and ambiguous points covered by overlapping zones. Polygon boundaries are included. The endpoint does not infer administrative jurisdiction or reproject coordinates.

The browser workbench stores the imported working set in that browser's local storage. Start this API separately, then set the backend API URL in the workbench (local default: `http://127.0.0.1:8000`). For a hosted frontend, configure `GEOSTRATEGY_CORS_ORIGINS` with the exact frontend origin(s), comma-separated. CORS is not authentication; do not expose sensitive datasets through an unauthenticated public API.

Production persistence, authentication, SHP/GPKG parsing, and full GIS overlay workflows are not yet enabled.
