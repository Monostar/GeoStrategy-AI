import type {EnterpriseRecord,IndicatorRecord,SpatialFeatureCollection} from './schema';
// 嘉定试点数据入口：初始保持为空，仅核验来源后方可进入分析。
export const indicators:IndicatorRecord[]=[];
export const enterprises:EnterpriseRecord[]=[];
export const emptySpatialData:SpatialFeatureCollection={type:'FeatureCollection',features:[]};
export const dataCoverage={indicators:indicators.length,enterprises:enterprises.length,spatialFeatures:emptySpatialData.features.length,sources:0};