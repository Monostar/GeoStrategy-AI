from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
app = FastAPI(title="GeoStrategy AI API", version="0.2.0", description="Industry intelligence and geospatial analysis API. Empty-data foundation.")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173"], allow_credentials=True, allow_methods=["*"], allow_headers=["*"])
@app.get("/api/health")
def health():
    return {"status":"ok","service":"geostrategy-api","data_ready":False}
@app.get("/api/datasets")
def datasets():
    return {"region":"310114","region_name":"上海市嘉定区","datasets":[{"id":"indicators","label":"区域与产业指标","records":0,"status":"empty"},{"id":"enterprises","label":"企业名录","records":0,"status":"empty"},{"id":"industry-chain","label":"产业链关系","records":0,"status":"empty"},{"id":"boundaries","label":"行政区与园区边界","records":0,"status":"empty"},{"id":"parcels","label":"土地与规划地块","records":0,"status":"empty"},{"id":"transport","label":"交通网络","records":0,"status":"empty"}]}
