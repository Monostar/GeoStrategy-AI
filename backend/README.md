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

The analysis functions use only the values supplied in the request. They do not read or invent a Jiading baseline. A score is withheld when coverage is below the requested threshold or hard constraints fail.

Example trend request:

```json
{"observations":[{"year":2022,"value":100},{"year":2023,"value":110}]}
```

Run unit tests from the repository root with `cd backend && python -m unittest discover -s tests -v`.

Database credentials must be provided through environment variables and never committed. Production persistence, authentication, and GIS overlay endpoints are not yet enabled.
