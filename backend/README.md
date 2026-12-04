# GeoStrategy AI Backend

Python API and GIS processing service foundation.

```bash
python -m venv .venv
pip install -r backend/requirements.txt
uvicorn app.main:app --app-dir backend --reload --port 8000
```

Endpoints: GET /api/health and GET /api/datasets. Production analysis endpoints are intentionally disabled until validated data and analysis definitions are supplied. Database credentials must be provided through environment variables and never committed.