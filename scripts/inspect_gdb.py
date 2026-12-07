#!/usr/bin/env python3
"""Create a non-destructive inventory of FileGDB layers.

This tool intentionally does not assign, transform, or export geometries when
CRS metadata is missing. It records the reader-reported CRS and geometry bounds
so the source can be audited before spatial processing.
"""
from __future__ import annotations

import argparse
import json
import os
import tempfile
import zipfile
from pathlib import Path
from typing import Any

import fiona


def open_gdb_path(source: Path, temp_root: Path) -> Path:
    if source.is_dir() and source.suffix.lower() == ".gdb":
        return source
    if source.suffix.lower() == ".zip":
        with zipfile.ZipFile(source) as archive:
            archive.extractall(temp_root)
        candidates = list(temp_root.rglob("*.gdb"))
        if len(candidates) != 1:
            raise RuntimeError(f"Expected exactly one .gdb in ZIP, found {len(candidates)}")
        return candidates[0]
    raise ValueError("Source must be an extracted .gdb directory or a .zip containing one .gdb")


def inventory_gdb(path: Path, source_label: str) -> dict[str, Any]:
    layer_rows = []
    for layer_name in fiona.listlayers(str(path)):
        with fiona.open(str(path), layer=layer_name) as collection:
            layer_rows.append({
                "layer": layer_name,
                "feature_count": len(collection),
                "geometry_type": collection.schema.get("geometry"),
                "fields": [{"name": key, "type": value}
                           for key, value in collection.schema.get("properties", {}).items()],
                "reader_crs": collection.crs.to_string() if collection.crs else None,
                "reader_crs_wkt": collection.crs_wkt or None,
                "bounds": list(collection.bounds) if collection.bounds else None,
            })
    return {
        "source": source_label,
        "gdb": path.name,
        "layer_count": len(layer_rows),
        "reader_crs_missing_layers": sum(row["reader_crs"] is None for row in layer_rows),
        "layers": layer_rows,
        "safety_note": (
            "Inventory only. No CRS is inferred or assigned. Do not calculate area/distance "
            "or transform geometries until each layer's source CRS is verified."
        ),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("sources", nargs="+", help="One or more .gdb directories or .zip files")
    parser.add_argument("--output", default="data/jiading/generated", help="Output directory")
    args = parser.parse_args()

    output = Path(args.output)
    output.mkdir(parents=True, exist_ok=True)
    combined = {"inventory_version": 1, "sources": []}
    for source_text in args.sources:
        source = Path(source_text).resolve()
        with tempfile.TemporaryDirectory(prefix="geostrategy-gdb-") as tmp:
            gdb_path = open_gdb_path(source, Path(tmp))
            combined["sources"].append(inventory_gdb(gdb_path, source.name))

    json_path = output / "gdb_inventory.json"
    json_path.write_text(json.dumps(combined, ensure_ascii=False, indent=2), encoding="utf-8")
    csv_path = output / "gdb_layers.csv"
    import csv
    with csv_path.open("w", newline="", encoding="utf-8-sig") as handle:
        writer = csv.DictWriter(handle, fieldnames=[
            "source", "gdb", "layer", "feature_count", "geometry_type",
            "reader_crs", "bounds", "field_count"
        ])
        writer.writeheader()
        for item in combined["sources"]:
            for layer in item["layers"]:
                writer.writerow({
                    "source": item["source"],
                    "gdb": item["gdb"],
                    "layer": layer["layer"],
                    "feature_count": layer["feature_count"],
                    "geometry_type": layer["geometry_type"],
                    "reader_crs": layer["reader_crs"],
                    "bounds": json.dumps(layer["bounds"], ensure_ascii=False),
                    "field_count": len(layer["fields"]),
                })
    print(f"Wrote {json_path} and {csv_path}")


if __name__ == "__main__":
    main()
