#!/usr/bin/env python3
"""Non-destructive FileGDB -> GeoParquet exporter.

CRS is never inferred or assigned. A layer with missing CRS is exported with
unknown CRS metadata and must not be used for metric/spatial operations.
"""
from __future__ import annotations

import argparse
import json
import re
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
import zipfile

import fiona
import geopandas as gpd


def resolve_gdb(source: Path, temp_dir: Path) -> Path:
    if source.is_dir() and source.suffix.lower() == ".gdb":
        return source
    if source.is_file() and source.suffix.lower() == ".zip":
        with zipfile.ZipFile(source) as archive:
            archive.extractall(temp_dir)
        candidates = list(temp_dir.rglob("*.gdb"))
        if len(candidates) != 1:
            raise ValueError(f"Expected exactly one .gdb in ZIP; found {len(candidates)}")
        return candidates[0]
    raise ValueError("Source must be an extracted .gdb directory or a ZIP containing exactly one .gdb")


def safe_name(value: str) -> str:
    return re.sub(r"[^A-Za-z0-9_.-]+", "_", value).strip("._") or "layer"


def export_layer(gdb: Path, layer_name: str, output: Path, source_label: str) -> dict[str, Any]:
    with fiona.open(str(gdb), layer=layer_name) as src:
        reader_crs = src.crs.to_string() if src.crs else None
        reader_wkt = src.crs_wkt or None
        source_count = len(src)
        geometry_type = src.schema.get("geometry")
        fields = [{"name": key, "type": value} for key, value in src.schema.get("properties", {}).items()]
        bounds = list(src.bounds) if src.bounds else None

    frame = gpd.read_file(gdb, layer=layer_name, engine="fiona")
    if len(frame) != source_count:
        raise RuntimeError(f"Feature count mismatch for {layer_name}: Fiona={source_count}, GeoPandas={len(frame)}")
    if reader_crs is None and frame.crs is not None:
        raise RuntimeError(f"Unexpected CRS appeared while reading {layer_name}; refusing implicit CRS mutation")

    output.mkdir(parents=True, exist_ok=True)
    parquet_path = output / f"{safe_name(layer_name)}.parquet"
    frame.to_parquet(parquet_path, index=False, compression="zstd")
    check = gpd.read_parquet(parquet_path)
    if len(check) != source_count:
        raise RuntimeError(f"GeoParquet round-trip feature count mismatch for {layer_name}")
    if reader_crs is None and check.crs is not None:
        raise RuntimeError(f"Unknown CRS was not preserved for {layer_name}")

    return {
        "source": source_label,
        "gdb": gdb.name,
        "layer": layer_name,
        "output": parquet_path.name,
        "feature_count": source_count,
        "geometry_type": geometry_type,
        "fields": fields,
        "bounds": bounds,
        "reader_crs": reader_crs,
        "reader_crs_wkt": reader_wkt,
        "crs_status": "reader_declared" if reader_crs else "unknown_not_assigned",
        "round_trip_validated": True,
        "bytes": parquet_path.stat().st_size,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", help="GDB directory or ZIP containing one GDB")
    parser.add_argument("--output", required=True, help="Output directory for GeoParquet and manifest")
    parser.add_argument("--layer", action="append", dest="layers", help="Layer to export; repeat. Default: all layers")
    args = parser.parse_args()

    source = Path(args.source).resolve()
    output = Path(args.output).resolve()
    output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="geostrategy-gdb-") as tmp:
        gdb = resolve_gdb(source, Path(tmp))
        available = fiona.listlayers(str(gdb))
        selected = args.layers or available
        missing = sorted(set(selected) - set(available))
        if missing:
            raise ValueError(f"Requested layers not found: {missing}")
        rows = [export_layer(gdb, name, output, source.name) for name in selected]

    manifest = {
        "manifest_version": 1,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "source_path_label": source.name,
        "format": "GeoParquet",
        "crs_policy": "Preserve reader-declared CRS only. Missing CRS stays unknown; no CRS is inferred, assigned, or transformed.",
        "layers": rows,
    }
    manifest_path = output / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Exported {len(rows)} layers. Manifest: {manifest_path}")


if __name__ == "__main__":
    main()
