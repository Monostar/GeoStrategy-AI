# GeoStrategy AI｜产业与空间决策分析平台

面向政府园区管理部门、园区运营机构与区域战略咨询团队的产业研究和 GIS 决策分析平台。当前试点：上海市嘉定区，重点产业为汽车、生物医药、机器人。

## 当前版本：0.4

### 前端
- React + TypeScript + Vite
- MapLibre 地图工作区
- ECharts 图表组件（按需加载）
- CSV 数据接入：指标、企业名录、数据来源的字段校验与有效行预览
- GeoJSON FeatureCollection 结构校验与要素计数
- 空白 CSV 模板下载
- 分析方法库与可配置多指标评价权重

### 分析后端
- FastAPI
- 产业趋势：同比与复合增长率（CAGR）
- 指标标准化：正向/负向 Min-Max
- 多指标加权评价：数据覆盖率门槛、缺失值处理、硬约束拦截
- GeoPandas、Shapely 依赖已配置，为后续真实空间分析做准备

## 在线访问
https://monostar.github.io/GeoStrategy-AI/

## 本地运行

前端：
```bash
npm install
npm run dev
npm run build
```

后端：
```bash
python -m venv .venv
pip install -r backend/requirements.txt
uvicorn app.main:app --app-dir backend --reload --port 8000
```

API 文档启动后可在 `/docs` 查看。当前计算接口：
- `POST /api/analysis/trend`
- `POST /api/analysis/normalize`
- `POST /api/analysis/score`

后端单元测试：
```bash
cd backend
python -m unittest discover -s tests -v
```

## 数据模板
- `public/templates/indicators.template.csv`
- `public/templates/enterprises.template.csv`
- `public/templates/sources.template.csv`

## 数据与分析边界
- 新前端数据集默认为空，不将旧版演示数值或假设评分加载为真实数据。
- CSV/GeoJSON 上传目前在浏览器中进行结构与基础字段校验；文件内容不会上传服务器，也不会在刷新后保留。
- GeoJSON 当前只做结构检查和要素计数，不执行空间叠加、核密度或地块分析。
- SHP/GPKG 实际解析、PostGIS 持久化、企业坐标地理编码、产业链关系识别、空间统计和 AI 工具调用尚未接入。
- Python 计算接口已经实现并通过单元测试，但尚未部署为公网 API，也未连接 GitHub Pages 前端。
- 所有分析必须标注数据来源、时间、口径、空间参考系、算法和参数；关键数据缺失时应输出证据不足，不生成虚假排名。

## 项目结构
- `src/`：React 前端、地图、数据接入、方法库与评价模型
- `backend/app/`：FastAPI 与分析计算函数
- `backend/tests/`：分析引擎单元测试
- `data/templates/`、`public/templates/`：数据导入模板
- `docs/ANALYSIS_METHODS.md`：分析方法与数据质量规范
- `.github/workflows/`：自动构建、验证和 Pages 部署
