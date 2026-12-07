# GeoStrategy AI｜通用 AI 分析与决策平台

GeoStrategy AI 是一个面向研究、咨询、规划、运营和管理决策场景的通用 AI 分析产品。用户以自然语言提出问题，平台围绕项目数据规划分析步骤、调用专业工具、检查证据，并组织地图、图表、表格和报告。

**嘉定区产业研究只是首个示范项目，不是产品边界。** 平台能力面向不同地区、行业和研究任务复用，也不局限于 GIS。

## 产品能力方向

- AI 工作台：交互式 Agent 对话、数据上传、工具选择与执行记录；可选接入 OpenAI 兼容模型服务。
- 项目空间：管理项目目标、数据集、分析任务、结果和交付物。
- 数据管理：CSV、GeoJSON、空间文件、文档和数据库接入，来源与质量管理。
- 分析工具箱：表格统计、趋势分析、评价模型、GIS 空间分析、产业链分析、文档研究、情景分析等。
- 证据链：保留来源、时间、口径、空间参考系、算法、参数和运行记录。

## 当前技术栈

### 前端
- React + TypeScript + Vite
- MapLibre GL JS
- ECharts
- Agent 支持 CSV / GeoJSON 导入、数据画像、描述统计、分组与趋势工具
- 项目空间、分析工作台、方法库和评价模型的前端骨架

### 后端
- FastAPI
- 趋势分析、指标标准化、多指标评分
- GeoPandas / Shapely 空间分析基础
- 点面空间关联 API\n- Agent API：`GET /api/agent/capabilities`、`POST /api/agent/chat`\n- Agent 工具：数据画像、数值统计、分组统计、趋势分析、空间 CRS 预检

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

API 文档启动后可在 `/docs` 查看。现有接口包括：\n- `GET /api/agent/capabilities`\n- `POST /api/agent/chat`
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

## Agent 使用\n\n- [交互式 Agent 使用与部署指南](docs/AGENT_SETUP.md)\n\n## 产品设计文档

- [产品定位与总体架构](docs/PRODUCT_VISION.md)
- [数据来源与质量规范](DATA_SOURCES.md)
- [分析方法](docs/ANALYSIS_METHODS.md)
- [空间操作规范](docs/SPATIAL_OPERATIONS.md)

## 当前实现边界

当前前端已具备可操作的 Agent 对话界面，支持 CSV / GeoJSON 导入和浏览器本地确定性分析工具；后端新增 Agent API、工具注册表和可选 OpenAI 兼容模型工具调用。未配置模型密钥时，界面明确标注本地工具模式，不冒充大模型推理。

仍未完成：
- FastAPI 公网部署和生产环境监控。
- 用户认证、访问控制、速率限制和团队权限。
- GDB / SHP / GPKG / PDF / DOCX / XLSX 完整解析。
- PostGIS、企业地理编码、产业链关系识别和完整 GIS 分析。
- 项目数据库、文件对象存储、后台任务队列与长期运行记录。
- 自动生成带证据引用的报告和可下载交付物。

GitHub Pages 仅托管静态前端。浏览器本地模式无需后端即可执行当前有限工具；连接 FastAPI 后可使用服务端 Agent。具体部署和模型配置见 [Agent 使用与部署指南](docs/AGENT_SETUP.md)。当前不应将未加访问控制的后端用于敏感或机密数据。

## 数据与分析原则

- 不将演示数值或假设评分当作真实数据。
- 不把历史数据描述为当前现状。
- 缺失值保持为空，不用 0 替代未知。
- 不混合不同年份、空间范围和统计口径的数据。
- 空间分析前必须确认 CRS、坐标顺序、单位和几何有效性。
- 不从空间邻近关系直接推断供应链或业务关系。
- AI 可以提出假设，但事实、推断和待验证问题必须明确区分。


## 嘉定空间数据接入

- [嘉定空间数据接入基线与 CRS 核验记录](docs/data/JIADING_SPATIAL_DATA.md)
- [嘉定数据字典（第一版）](docs/data/JIADING_DATA_DICTIONARY.md)
- 元数据目录 API：GET /api/catalog/layers、GET /api/catalog/layers/{layer_id}（仅目录，不代表原始要素已入库）
- 使用 `python scripts/inspect_gdb.py <source.gdb.zip|source.gdb> --output data/jiading/generated` 生成可重复的图层清单。脚本不会推断、指定或转换 CRS。
