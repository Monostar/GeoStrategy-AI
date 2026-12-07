# GeoStrategy AI Agent 使用与部署

## 1. 当前可用能力

工作台内的 Agent 支持：
- 上传 CSV 表格（最大 2 MB，最多 3,000 条记录、100 个字段）。
- 上传 GeoJSON FeatureCollection（最大 2 MB，最多读取 3,000 个要素）。
- 数据画像：字段、推断类型、非空数、缺失数、样例。
- 数值描述统计：计数、合计、均值、中位数、最小值、最大值。
- 分组统计：类别数量；连接后端时还支持数值字段合计和均值。
- 年度趋势：同一年多条记录取均值，仅对连续年份计算同比。
- 空间预检：检查 GeoJSON 是否显式声明 CRS；未确认 CRS 时不执行面积、距离和叠加计算。
- 对话上下文：服务端大模型模式会把最近 10 轮用户/Agent 文本带入下一轮；当前会话数据每次请求重新提交，不落库。

## 2. 两种运行模式

### 浏览器本地工具模式
GitHub Pages 打开即可使用，不依赖后端：
1. 打开 https://monostar.github.io/GeoStrategy-AI/
2. 可点击“载入嘉定示范数据”立即测试，也可以上传自己的 CSV 或 GeoJSON。
3. 输入“检查数据质量和缺失值”“按行业分组统计企业数量”“统计企业数量的均值和总量”等任务。
4. 展开工具执行结果，查看实际计算字段和输出。

本地模式使用浏览器内的确定性代码执行工具，不调用大模型。内置嘉定示范数据是从历史高新技术企业图层整理出的15个已核对行业类别摘要，不是完整983条企业明细；只用于验证分组统计和数值分析流程。刷新页面后上传数据和对话不会持久保存。

### 服务端 Agent 模式（可选）
先部署 FastAPI 后端，再在 Agent 的“连接设置”中填写后端根地址，例如 `https://api.example.com`（不要在末尾添加 `/api`）。

接口：
- `GET /api/agent/capabilities`
- `POST /api/agent/chat`

服务端不配置模型密钥时，使用 Python 确定性工具；配置 OpenAI 兼容模型后，启用模型工具编排。

## 3. 配置大模型服务

复制 `backend/.env.example` 中的变量到部署平台的环境变量设置中。**不要把密钥写入 GitHub 仓库、前端代码或浏览器输入框。**

- `OPENAI_API_KEY`：服务端密钥。
- `OPENAI_BASE_URL`：OpenAI 兼容 API 根地址，默认 `https://api.openai.com/v1`。
- `OPENAI_MODEL`：模型名，默认 `gpt-4o-mini`。
- `GEOSTRATEGY_CORS_ORIGINS`：允许访问 API 的前端来源，默认含本项目 GitHub Pages 地址和本地开发地址。

模型模式下，Agent 可以选择注册工具并请求 Python 执行，单轮最多 4 次工具调用。当前注册工具包括：
1. `profile_dataset`
2. `numeric_summary`
3. `group_summary`
4. `trend_analysis`
5. `spatial_readiness`

## 4. 本地启动

```bash
python -m venv .venv
pip install -r backend/requirements.txt
uvicorn app.main:app --app-dir backend --reload --port 8000
```

在前端 Agent 的“连接设置”里填写 `http://localhost:8000`。

检查：
```bash
curl http://localhost:8000/api/agent/capabilities
```

## 5. 当前限制与安全边界

- GitHub Pages 只托管前端；本次提交不会自动部署 Python 后端。
- GDB、SHP、GPKG、PDF、DOCX、XLSX 解析尚未接入 Agent。当前 Agent 上传入口只接受 CSV、JSON / GeoJSON。
- 当前单次数据集请求限制 3 MB、3,000 行、100 列；浏览器上传文件限制 2 MB。
- 不提供数据库持久化、账号体系、团队权限、项目级数据隔离或后台任务队列。
- 上传数据只在当前浏览器会话或单次 API 请求内处理，不写入服务端数据库；如果配置外部模型服务，数据样本和任务文本会发送给该模型服务商。
- 目前没有身份认证和速率限制，不应将未加访问控制的后端直接用于敏感或机密数据。
- 统计工具不推断数据单位、年份或统计口径；空间预检不等于完整 GIS 运算。
