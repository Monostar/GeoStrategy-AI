# 嘉定空间数据接入基线

## 当前数据资产

| 来源文件 | 已识别内容 | 处理状态 |
|---|---|---|
| `嘉定区.gdb.rar` | `产业用地`，8,524 个面要素 | 原始压缩包已收到；RAR 解压/逐层复核仍需完成 |
| `产业专项数据库221114.gdb.zip` | 90 个图层 | ZIP 已解压并由 Fiona 读取图层清单 |
| `产业专项数据库221114.gdb.zip` | `一零四地块`，105 个面要素 | reader 未识别 CRS；内部元数据包含 `SH_LocationCoord` |
| `产业专项数据库221114.gdb.zip` | `高新技术企业2018_2020关联四经普`，17,005 个点要素 | reader 未识别 CRS；需进一步核验图层元数据 |

原始文件不提交 Git 仓库。两个 GDB 的来源项目不同；用户在 QGIS 中观察到它们能够叠加。此观察支持空间位置一致性的工作假设，但不构成 CRS 身份证明。

## 已发现的内部坐标参考元数据

第二个 GDB 的内部元数据清单包含三组 WKT 定义：

### 1. `SHANGHAI_LOCAL_COORDINATE`

- Geographic CS: `GCS_SHANGHAIDT_CGCS2000`
- Ellipsoid: `SHANGHAIEL`，长半轴 6,378,245 m，反扁率 298.3
- Projection: Transverse Mercator
- Central meridian: 121.4666666666667°
- False easting: 0 m
- False northing: -3,457,000 m
- Scale factor: 1
- Latitude of origin: 0°
- Linear unit: metre
- 元数据关联图层：包含 20 个条目，见原始内部元数据盘点

### 2. `SH_LocationCoord`

- Geographic CS: `GCS_Beijing_1954`
- Ellipsoid: Krasovsky 1940，长半轴 6,378,245 m，反扁率 298.3
- Projection: Gauss-Kruger
- Central meridian: 121.4659304°
- False easting: 0 m
- False northing: -3,457,142 m
- Scale factor: 1
- Latitude of origin: 0°
- Linear unit: metre
- 元数据关联图层包括：`一零四地块`、`开发区边界_手册`、`开发区边界_手册_Dissolve`、`开发区边界_手册注记`

### 3. `shanghaicity`

- Geographic CS: `GCS_Beijing_1954`
- Ellipsoid: Krasovsky 1940
- Projection: Transverse Mercator
- Central meridian: 121.2751921°
- False easting: -3,457,147.81 m
- False northing: 0 m
- Scale factor: 1
- Latitude of origin: 0°
- Linear unit: metre
- 元数据关联图层：`产业基地`、`产业社区`、`全市河道`

**重要：** 上述是 GDB 内部元数据记录的原文参数摘要，不代表已经确认这些图层实际采用的坐标系。Fiona 对 90 个图层均未暴露 CRS/WKT。元数据标签与图层几何的对应关系、是否为历史/中间坐标系，以及与用户所称“上海2000”的关系仍需核验。不要把名称 `SHANGHAI_LOCAL_COORDINATE` 自动等同于官方上海2000定义。

## 当前处理规则

1. 原始 GDB 与压缩包只读保留，不覆盖、不重投影。
2. 图层 CRS 分为：reader 已识别、内部元数据候选、未知/冲突；不能只按 GDB 文件名或项目名称赋值。
3. 两个数据集在 QGIS 中可叠加，记录为“用户观察到空间吻合”，不升级为 CRS 已确认。
4. CRS 未核实前，可以做字段盘点、属性统计、缺失值检查、非空间分类分析。
5. CRS 未核实前，禁止进行依赖真实单位和投影参数的面积、距离、缓冲区、空间连接或跨 CRS 转换；若做探索性叠加，必须标记为未经坐标验证。
6. 正式入库时同时保留原始坐标、来源文件、图层名、原始 CRS 声明、CRS 证据、数据年份/口径和处理日志。
7. 不将 466 MB 原始 GDB 压缩包提交到 Git。生产存储应使用对象存储保存原件，PostGIS 保存可查询空间数据，仓库仅保存代码、规范和脱敏/轻量元数据。

## 可重复生成图层清单

安装后端依赖后运行：

```bash
pip install -r backend/requirements.txt
python scripts/inspect_gdb.py /path/to/产业专项数据库221114.gdb.zip /path/to/another.gdb --output data/jiading/generated
```

脚本只生成图层、字段、要素数、几何类型、范围和 reader CRS 清单；不推断或修改 CRS。当前脚本接受解压后的 .gdb 目录或包含单个 .gdb 的 ZIP。RAR 需先在本地解压，再把 .gdb 目录作为参数传入。
