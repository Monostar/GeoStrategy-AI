from typing import Any
import os

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from app.analysis import calculate_trend, minmax_normalize, weighted_score
from app.spatial import point_in_polygon
from app.agent import run_agent
from app.data_catalog import get_layer, list_layers

app = FastAPI(
    title="GeoStrategy AI API",
    version="0.6.0",
    description="General-purpose AI analysis API with a curated Jiading source-data catalog.",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in os.getenv(
        "GEOSTRATEGY_CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,https://monostar.github.io",
    ).split(",") if origin.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "geostrategy-api", "data_ready": False, "catalog_ready": True}


@app.get("/api/datasets")
def datasets():
    return {
        "region": "310114",
        "region_name": "上海市嘉定区",
        "catalog_status": "metadata_catalog_only",
        "data_persisted": False,
        "datasets": [
            {
                "id": item["id"],
                "label": item["name"],
                "source": item["source"],
                "source_feature_count": item["source_feature_count"],
                "jiading_record_count": item["jiading_record_count"],
                "status": "cataloged_not_loaded",
                "crs_status": item["crs_status"],
            }
            for item in list_layers()
        ],
    }


@app.get("/api/catalog/layers")
def catalog_layers(
    q: str | None = Query(default=None, max_length=120),
    theme: str | None = Query(default=None, max_length=80),
):
    result = list_layers(q, theme)
    return {"count": len(result), "layers": result, "data_persisted": False}


@app.get("/api/catalog/layers/{layer_id}")
def catalog_layer_detail(layer_id: str):
    item = get_layer(layer_id)
    if item is None:
        raise HTTPException(status_code=404, detail="layer not found in metadata catalog")
    return {**item, "data_persisted": False, "queryable_features": False}


@app.post("/api/analysis/trend")
def analysis_trend(payload: dict[str, Any]):
    observations = payload.get("observations")
    if not isinstance(observations, list):
        raise HTTPException(status_code=422, detail="observations must be a list")
    try:
        return calculate_trend(observations)
    except (TypeError, ValueError) as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/api/analysis/normalize")
def analysis_normalize(payload: dict[str, Any]):
    values = payload.get("values")
    direction = payload.get("direction", "positive")
    if not isinstance(values, list):
        raise HTTPException(status_code=422, detail="values must be a list")
    try:
        return {"values": minmax_normalize(values, direction)}
    except (TypeError, ValueError) as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/api/analysis/score")
def analysis_score(payload: dict[str, Any]):
    criteria = payload.get("criteria")
    if not isinstance(criteria, list):
        raise HTTPException(status_code=422, detail="criteria must be a list")
    try:
        return weighted_score(
            criteria,
            min_coverage=payload.get("min_coverage", 0.8),
            hard_constraints_pass=payload.get("hard_constraints_pass", False),
        )
    except (TypeError, ValueError) as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/api/spatial/point-in-polygon")
def spatial_point_in_polygon(payload: dict[str, Any]):
    zones = payload.get("zones")
    points = payload.get("points")
    if not isinstance(zones, list) or not isinstance(points, list):
        raise HTTPException(status_code=422, detail="zones and points must both be lists")
    try:
        return point_in_polygon(zones, points)
    except (TypeError, ValueError) as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.get("/api/agent/capabilities")
def agent_capabilities():
    return {
        "agent": "GeoStrategy AI",
        "mode": "llm_agent" if os.getenv("OPENAI_API_KEY") else "local_tools",
        "model_configured": bool(os.getenv("OPENAI_API_KEY")),
        "tools": [
            {"id": "profile_dataset", "label": "数据画像与质量检查"},
            {"id": "numeric_summary", "label": "数值描述统计"},
            {"id": "group_summary", "label": "分组与结构分析"},
            {"id": "trend_analysis", "label": "年度趋势分析"},
            {"id": "spatial_readiness", "label": "空间数据与 CRS 预检"},
        ],
        "limits": {"max_rows": 3000, "max_columns": 100, "max_message_chars": 8000},
        "metadata_catalog": {"available": True, "search_endpoint": "/api/catalog/layers", "detail_endpoint": "/api/catalog/layers/{layer_id}", "source_features_loaded": False},
        "persistence": "上传数据不持久化；嘉定GDB目前仅建立元数据目录，尚未入库",
    }


@app.post("/api/agent/chat")
def agent_chat(payload: dict[str, Any]):
    message = payload.get("message")
    if not isinstance(message, str):
        raise HTTPException(status_code=422, detail="message must be a string")
    try:
        return run_agent(message, payload.get("dataset"), payload.get("history"))
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
