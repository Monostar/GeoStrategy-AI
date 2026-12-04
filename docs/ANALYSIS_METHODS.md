# GeoStrategy AI 分析方法与数据规范

## 方法启用原则
所有分析先通过数据质量门槛。数据集必须声明来源、时间、地理范围、统计口径、坐标参考系（空间数据）和许可。分析输出保存输入数据版本、参数、计算时间、算法版本和限制说明。

## 方法目录
| 分析模块 | 核心输入 | 方法 | 输出 | 最低质量门槛 |
|---|---|---|---|---|
| 产业结构趋势 | 分年产值/增加值/就业/投资 | 同比、CAGR、结构占比、贡献度 | 趋势和结构变化 | 口径一致、至少两个可比时间点 |
| 企业空间集聚 | 企业坐标、产业分类、边界 | 网格聚合、核密度、空间自相关 | 集聚热点与片区统计 | 坐标有效、样本覆盖率披露 |
| 产业链网络 | 企业主营业务、上下游证据 | 分类映射、图网络、中心性 | 关键节点与链条缺口 | 每条关系有来源和可信等级 |
| 交通可达性 | 道路/公交网络、设施点位 | 网络分析、服务区、时间阻抗 | 可达性分布 | 路网连通、出行方式和时段明确 |
| 用地适配 | 地块、规划用途、交通、环境、配套 | 硬约束过滤、指标标准化、加权评价 | 适配度与约束清单 | 关键约束齐备；缺失不排名 |
| 情景模拟 | 产业基线、参数、资源约束 | 情景假设、敏感性、区间模拟 | 多情景比较 | 假设可追溯，不冒充预测事实 |

## 综合评价建议
1. 先按法规、规划用途、环境安全等条件执行硬约束过滤。
2. 对剩余指标标注正向、负向或区间最优方向。
3. 选择 min-max、Z-score 或分档评分等标准化方法，并记录方法。
4. 权重可由专家判断、AHP 或熵权法形成；不得无依据给出“客观权重”。
5. 同时展示分项得分、综合得分、数据覆盖率和敏感性结果。
6. 关键指标缺失时输出“证据不足”，不得自动补零或生成排名。

## 数据状态
- verified：来源与口径已核验，可用于对应分析。
- needs_review：有来源但口径或内容待复核。
- missing：缺失，不参与计算。
- not_applicable：不适用，须说明原因。

## 空间数据
嘉定区试点默认先接收 GeoJSON、GeoPackage 或完整 Shapefile 文件组。导入前确认坐标系、几何有效性、字段字典、边界版本和数据许可。不同坐标系不得直接叠加；面积、距离计算须投影到适用的平面坐标系。

## 当前实现边界
前端 CSV/GeoJSON 上传只做结构和基础字段校验；当前会话不持久化上传文件，也未将上传数据送入 GIS 引擎。SHP/GPKG 解析、PostGIS 存储、空间统计和 AI 研判尚未启用。

## Backend calculation API
The current backend exposes data-independent calculation endpoints: `POST /api/analysis/trend`, `POST /api/analysis/normalize`, and `POST /api/analysis/score`. They operate only on supplied request data. Unit tests cover growth, missing-year handling, normalization direction, missing-value preservation, scoring coverage, and hard-constraint rejection.
