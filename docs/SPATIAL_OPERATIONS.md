# GeoJSON 点位—面空间关联

接口：`POST /api/spatial/point-in-polygon`

请求示例：

```json
{
  "zones": [
    {
      "id": "park-a",
      "name": "示例园区",
      "geometry": {
        "type": "Polygon",
        "coordinates": [[[121.0, 31.0], [121.1, 31.0], [121.1, 31.1], [121.0, 31.1], [121.0, 31.0]]]
      }
    }
  ],
  "points": [
    { "id": "enterprise-001", "coordinates": [121.05, 31.05] }
  ]
}
```

- 输入坐标必须是 GeoJSON 规范的经度、纬度顺序（WGS84 / OGC:CRS84）；本接口不自动猜测或转换坐标系。
- 支持 Polygon 与 MultiPolygon。
- 使用 `covers` 判断，落在多边形边界上的点也计入。
- 如果点同时落入多个面，返回全部匹配并标记为 `ambiguous`，不擅自选择归属。
- 输出各面点位计数、未匹配点和重叠歧义点。
- 该操作只建立几何包含关系，不代表企业行政归属、实际经营地址核验或园区规划管辖关系。
