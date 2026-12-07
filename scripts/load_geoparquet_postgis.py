#!/usr/bin/env python3
"""Load GeoParquet layers into PostGIS after CRS validation.

This loader refuses unknown CRS by default. It never assigns or transforms a
CRS. Set --allow-unknown-crs only for a deliberate raw-coordinate staging
table, which must not be used for spatial measurements or overlays.
"""
from __future__ import annotations

import argparse
import os
from pathlib import Path

import geopandas as gpd
from sqlalchemy import create_engine


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("parquet", nargs="+", help="GeoParquet files to load")
    parser.add_argument("--schema", default="staging")
    parser.add_argument("--if-exists", choices=["fail", "replace", "append"], default="fail")
    parser.add_argument("--allow-unknown-crs", action="store_true")
    args = parser.parse_args()

    database_url = os.getenv("DATABASE_URL")
    if not database_url:
        raise SystemExit("DATABASE_URL is required; do not commit credentials to the repository")
    engine = create_engine(database_url)
    try:
        with engine.connect() as connection:
            connection.exec_driver_sql("CREATE EXTENSION IF NOT EXISTS postgis")
        for item in args.parquet:
            path = Path(item)
            frame = gpd.read_parquet(path)
            if frame.crs is None and not args.allow_unknown_crs:
                raise SystemExit(f"Refusing {path}: CRS is unknown. Verify the source CRS before loading.")
            table = path.stem.lower().replace("-", "_")
            frame.to_postgis(
                name=table,
                con=engine,
                schema=args.schema,
                if_exists=args.if_exists,
                index=False,
            )
            print(f"Loaded {len(frame)} features into {args.schema}.{table}; CRS={frame.crs}")
    finally:
        engine.dispose()


if __name__ == "__main__":
    main()
