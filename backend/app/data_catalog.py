"""Curated metadata for Jiading source geodatabases; not a loaded feature store."""
from __future__ import annotations
from typing import Any

LAYERS: list[dict[str, Any]] = [
 {"id":"jiading_high_tech_enterprises_2018_2020_census","name":"高新技术企业2018_2020关联四经普","source":"产业专项数据库221114.gdb","geometry_type":"Point","source_feature_count":17005,"jiading_record_count":983,"vintage":"认定时间字段覆盖2018、2019、2021；具体统计口径需按记录解释","scope":"上海全市；可按分区2=嘉定区筛选","themes":["企业","高新技术","汽车","先进制造","研发"],"key_fields":["企业名称","证书编号","认定时间","有效期","从业人数","行业门类","大类","中类","小类","产业类型","分区1","分区2","分区3"],"supported_analyses":["企业数量统计","行业结构分析","认定年份分布","企业名录筛选"],"limitations":["历史认定记录，不代表2026年存续企业名录","空间CRS未确认，暂不执行点落园区分析"],"crs_status":"unknown_reader_crs_internal_metadata_to_verify"},
 {"id":"jiading_104_parcels","name":"一零四地块","source":"产业专项数据库221114.gdb","geometry_type":"MultiPolygon","source_feature_count":105,"jiading_record_count":5,"vintage":"字段明确包含2017年工业用地面积及工业总产值指标","scope":"上海全市；筛选出5条嘉定相关记录","themes":["产业用地","园区","工业产值","土地绩效"],"key_fields":["NAME","开发区名称","工业用地面积2017_平方千米","工业总产值_万元","工业总产值_亿元","单位土地工业产值_亿元每平方千米"],"supported_analyses":["历史园区指标比较","园区名称筛选","历史土地绩效字段汇总"],"limitations":["历史指标，不代表现状","面积和密度字段按源数据引用，不重新测算","CRS未确认"],"crs_status":"unknown_reader_crs_internal_metadata_SH_LocationCoord_candidate"},
 {"id":"jiading_park_performance_manual","name":"手册地均绩效经济总规模统计数据","source":"产业专项数据库221114.gdb","geometry_type":"MultiPolygon","source_feature_count":132,"jiading_record_count":None,"vintage":"统计期和字段单位尚需逐项核实","scope":"园区级记录；需依据属性字段识别嘉定范围","themes":["园区绩效","经济规模","就业","研发","专利","土地利用"],"key_fields":["工业总产值","营业收入","利润","税金","从业人员","规划工业用地","建成工业用地","高新技术企业数","研发人员","研发费用","发明专利"],"supported_analyses":["园区指标画像","指标缺失检查","同口径园区比较（核实单位与年份后）"],"limitations":["统计期、单位、覆盖范围尚未核实","CRS未确认"],"crs_status":"unknown_reader_crs"},
 {"id":"jiading_above_scale_industry_classification","name":"规上行业分类","source":"产业专项数据库221114.gdb","geometry_type":"MultiPolygon","source_feature_count":56,"jiading_record_count":None,"vintage":"需核实统计年份","scope":"园区级记录；需依据属性字段识别嘉定范围","themes":["汽车制造","医药制造","生命健康","先进制造","园区产业结构"],"key_fields":["汽车制造","医药制造","生命健康相关","先进制造相关"],"supported_analyses":["园区产业结构描述","行业指标对比（核实分类口径后）"],"limitations":["分类字段可能存在交叉，不可默认互斥","单位、统计期及CRS尚未核实"],"crs_status":"unknown_reader_crs"},
 {"id":"jiading_industry_spatial_concentration","name":"规上企业行业工业总产值空间集聚度","source":"产业专项数据库221114.gdb","geometry_type":"MultiPolygon","source_feature_count":56,"jiading_record_count":None,"vintage":"需核实统计年份","scope":"园区级记录；需依据属性字段识别嘉定范围","themes":["产业集聚","行业结构","园区比较"],"key_fields":["区占比相关字段","空间集聚相关字段"],"supported_analyses":["源指标分布和排序","指标字段质量检查"],"limitations":["计算公式和分母范围未核实，不直接称为标准区位熵LQ","CRS未确认"],"crs_status":"unknown_reader_crs"},
 {"id":"jiading_industrial_land","name":"产业用地","source":"嘉定区.gdb","geometry_type":"MultiPolygonZ","source_feature_count":8524,"jiading_record_count":8524,"vintage":"源文件时间及属性年份待核实","scope":"嘉定区","themes":["产业用地","土地利用","空间规划"],"key_fields":[],"supported_analyses":["字段盘点","属性筛选","数据质量检查"],"limitations":["RAR原始文件尚待在可用环境解压复核","CRS未知；暂不重新计算面积或空间关系"],"crs_status":"unknown_reader_crs"}
]

def list_layers(query: str | None = None, theme: str | None = None) -> list[dict[str, Any]]:
 q=(query or "").strip().casefold()
 t=(theme or "").strip().casefold()
 results=[]
 for layer in LAYERS:
  haystack=" ".join([layer["id"],layer["name"],layer["source"],layer["vintage"],layer["scope"],*layer["themes"],*layer["key_fields"]]).casefold()
  if q and q not in haystack: continue
  if t and not any(t in item.casefold() for item in layer["themes"]): continue
  results.append(layer)
 return results

def get_layer(layer_id: str) -> dict[str, Any] | None:
 for layer in LAYERS:
  if layer["id"] == layer_id: return layer
 return None
