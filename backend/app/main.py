from typing import Any
import os

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.analysis import calculate_trend, minmax_normalize, weighted_score
from app.spatial import point_in_polygon
from app.agent import run_agent

app = FastAPI(
    title="GeoStrategy AI API",
    version="0.4.0",
    description="Industry intelligence and geospatial analysis API. Analysis endpoints operate only on supplied observations.",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in os.getenv("GEOSTRATEGY_CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173,https://monostar.github.io").split(",") if origin.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "geostrategy-api", "data_ready": False}


@app.get("/api/datasets")
def datasets():
    return {
        "region": "310114",
        "region_name": "上海市嘉定区",
        "datasets": [
            {"id": "indicators", "label": "区域与产业指标", "records": 0, "status": "empty"},
            {"id": "enterprises", "label": "企业名录", "records": 0, "status": "empty"},
            {"id": "industry-chain", "label": "产业链关系", "records": 0, "status": "empty"},
            {"id": "boundaries", "label": "行政区与园区边界", "records": 0, "status": "empty"},
            {"id": "parcels", "label": "土地与规划地块", "records": 0, "status": "empty"},
            {"id": "transport", "label": "交通网络", "records": 0, "status": "empty"},
        ],
    }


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
        "persistence": "本轮请求内存处理，不保存上传数据",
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
