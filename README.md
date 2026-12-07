# GeoStrategy AI｜通用 AI 分析与决策平台

GeoStrategy AI 是一个面向研究、咨询、规划、运营和管理决策场景的通用 AI 分析产品。用户以自然语言提出问题，平台围绕项目数据规划分析步骤、调用专业工具、检查证据，并组织地图、图表、表格和报告。

**嘉定区产业研究只是首个示范项目，不是产品边界。** 平台能力面向不同地区、行业和研究任务复用，也不局限于 GIS。

## 产品能力方向

- AI 工作台：自然语言任务入口、任务规划、工具调用、结果解释和报告交付。
- 项目空间：管理项目目标、数据集、分析任务、结果和交付物。
- 数据管理：CSV、GeoJSON、空间文件、文档和数据库接入，来源与质量管理。
- 分析工具箱：表格统计、趋势分析、评价模型、GIS 空间分析、产业链分析、文档研究、情景分析等。
- 证据链：保留来源、时间、口径、空间参考系、算法、参数和运行记录。

## 当前技术栈

### 前端
- React + TypeScript + Vite
- MapLibre GL JS
- ECharts
- CSV / GeoJSON 基础接入与校验
- 项目空间、分析工作台、方法库和评价模型的前端骨架

### 后端
- FastAPI
- 趋势分析、指标标准化、多指标评分
- GeoPandas / Shapely 空间分析基础
- 点面空间关联 API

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

API 文档启动后可在 `/docs` 查看。现有接口包括：
- `POST /api/analysis/trend`
- `POST /api/analysis/normalize`
- `POST /api/analysis/score`
- `POST /api/spatial/point-in-polygon`

后端测试：
```bash
cd backend
python -m unittest discover -s tests -v
```

## 示范项目

- [上海市嘉定区重点产业与产业空间研究](docs/cases/JIADING_INDUSTRY_STUDY.md)
- [嘉定案例结构化配置](data/cases/jiading-case-profile.json)

嘉定专项数据库来源为过去咨询项目整理的数据，整体时间不确定；文件名中的 `221114` 不能直接视为统计年份。当前读取的 90 个图层均未暴露可识别的 CRS / CRS WKT，空间叠加和距离计算必须等待坐标系核验。

## 产品设计文档

- [产品定位与总体架构](docs/PRODUCT_VISION.md)
- [数据来源与质量规范](DATA_SOURCES.md)
- [分析方法](docs/ANALYSIS_METHODS.md)
- [空间操作规范](docs/SPATIAL_OPERATIONS.md)

## 当前实现边界

目前前端已具备项目/任务入口原型、数据接入工作台、方法库和评价模型；后端具备若干确定性分析接口。但以下能力尚未完成：
- 公网 AI Agent / 大模型连接与安全密钥管理。
- 任务规划、真实工具编排、运行队列和任务状态持久化。
- 服务端项目数据库、用户权限、团队协作和对象存储。
- SHP / GDB / GPKG 的完整解析与 CRS 识别。
- PostGIS、企业地理编码、产业链关系识别和完整空间统计。
- 自动生成带证据引用的报告和可下载交付物。

前端“分析计划草案”是交互原型，不代表 AI 已经执行任务。GitHub Pages 仅托管静态前端；FastAPI 后端尚未部署为公网服务。CSV / GeoJSON 上传目前在浏览器本地进行基础校验，数据不会自动上传服务器或跨设备同步。

## 数据与分析原则

- 不将演示数值或假设评分当作真实数据。
- 不把历史数据描述为当前现状。
- 缺失值保持为空，不用 0 替代未知。
- 不混合不同年份、空间范围和统计口径的数据。
- 空间分析前必须确认 CRS、坐标顺序、单位和几何有效性。
- 不从空间邻近关系直接推断供应链或业务关系。
- AI 可以提出假设，但事实、推断和待验证问题必须明确区分。
