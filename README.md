# GeoStrategy AI｜产业与空间决策分析平台

面向政府园区管理部门、园区运营机构与区域战略咨询团队的产业研究和 GIS 决策分析平台。当前试点：上海市嘉定区，重点产业为汽车、生物医药、机器人。

## 0.2 Foundation
- 前端：React + TypeScript + Vite
- 地图：MapLibre GL JS（仅加载底图，不叠加虚构空间要素）
- 图表：Apache ECharts（无数据时明确显示空状态）
- 后端：FastAPI 服务骨架
- GIS：GeoPandas、Shapely；后续连接 PostGIS
- 数据：空白 CSV 模板、统一字段类型和来源追溯结构

## 本地运行
前端：
```bash
npm install
npm run dev
```
生产构建：`npm run build`，产物位于 `dist/`。

后端：
```bash
python -m venv .venv
pip install -r backend/requirements.txt
uvicorn app.main:app --app-dir backend --reload --port 8000
```
API：`/api/health`、`/api/datasets`。

## 数据原则
当前新前端业务数据集为空。请使用 `data/templates/` 中的 CSV 模板准备数据。企业坐标、行政区/园区边界、地块、交通网络等空间数据需保留坐标系、数据时间、来源和授权信息。没有来源或未核验的数据不能用于正式结论。旧版公开数据底稿保留在仓库中作历史参考，新前端不加载它们。

## 目录结构
- `src/`：React 前端、地图、图表、类型与数据入口
- `backend/`：FastAPI 与 GIS 服务骨架
- `data/templates/`：空白数据导入模板
- `.github/workflows/pages.yml`：前端自动构建和 GitHub Pages 部署

## 当前边界
这是工程化基础版本，不宣称已实现企业级 GIS 分析、产业链测算、地块适配评分或 AI 自动研判。上述能力将在真实数据、指标定义、分析方法和验证流程到位后逐步启用。