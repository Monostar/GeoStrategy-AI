# GDB -> GeoParquet -> PostGIS

The source GDB archives are intentionally not committed to Git. Keep originals in controlled object storage or local secured storage.

## 1. Export FileGDB to GeoParquet

Install backend dependencies, including PyArrow:

```bash
python -m pip install -r backend/requirements.txt
python scripts/export_gdb_geoparquet.py "/path/to/产业专项数据库221114.gdb.zip" --output "/data/jiading/geoparquet"
```

Export selected layers only:

```bash
python scripts/export_gdb_geoparquet.py "/path/to/source.gdb" --layer "一零四地块" --layer "高新技术企业2018_2020关联四经普" --output "/data/jiading/geoparquet"
```

The exporter writes one GeoParquet file per layer plus `manifest.json`. It verifies row counts after writing. Reader-declared CRS is preserved; missing CRS remains unknown. It does not infer, assign, reproject, repair, simplify, or otherwise alter geometries.

## 2. Load to PostGIS

Only after the source CRS has been verified:

```bash
export DATABASE_URL='postgresql+psycopg://USER:PASSWORD@HOST:5432/DATABASE'
python scripts/load_geoparquet_postgis.py /data/jiading/geoparquet/yi_ling_si_di_kuai.parquet
```

The loader refuses GeoParquet without CRS by default. It never sets an SRID or transforms coordinates. The optional `--allow-unknown-crs` flag is for controlled raw-coordinate staging only; such tables must not be used for area, distance, buffering, overlays, or spatial joins.

## Operational cautions

- Do not commit source archives, exported GeoParquet, database URLs, passwords, or API keys.
- Exporting all 90 layers may require substantial disk space and memory; start with a small set using repeated `--layer` flags.
- Validate CRS per layer. A GDB can contain layers with different spatial references.
- Keep the manifest with each export so source name, feature count, schema, bounds, and CRS evidence remain auditable.
- This pipeline is code only. It does not mean the user's GDB files have already been converted, uploaded, or loaded into a live database.
