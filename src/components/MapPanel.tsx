import {useEffect,useRef,useState} from 'react';import maplibregl,{type Map as MapLibreMap} from 'maplibre-gl';export default function MapPanel(){
 const container=useRef<HTMLDivElement>(null);const map=useRef<MapLibreMap|null>(null);const[mapReady,setMapReady]=useState(false);
 useEffect(()=>{if(!container.current||map.current)return;const instance=new maplibregl.Map({container:container.current,center:[121.25,31.38],zoom:10,style:{version:8,sources:{osm:{type:'raster',tiles:['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],tileSize:256,attribution:'© OpenStreetMap contributors'}},layers:[{id:'osm',type:'raster',source:'osm'}]}});instance.addControl(new maplibregl.NavigationControl(),'top-right');instance.once('load',()=>setMapReady(true));map.current=instance;return()=>{instance.remove();map.current=null}},[]);
 return <section className="panel map-panel map-panel-primary">
  <div className="panel-heading"><div><h2>GIS 地图工作区</h2><p>地图常驻 · 图层管理 · 空间分析结果可视化</p></div><span className="tag">嘉定区项目</span></div>
  <div className="map-frame"><div ref={container} className="map-canvas"/>{!mapReady&&<div className="map-loading">正在加载地图底图…</div>}</div>
  <div className="map-layer-list"><div className="map-layer-head"><b>项目空间图层</b><span>数据已识别 · 坐标待核验</span></div>
   <div className="map-layer-row"><span className="layer-symbol boundary-symbol"/><span><b>一零四地块</b><small>嘉定区 5 个园区面要素 · 2017 年指标</small></span><em>待 CRS 核验</em></div>
   <div className="map-layer-row"><span className="layer-symbol polygon-symbol"/><span><b>产业用地</b><small>8,524 个面要素 · 嘉定区 GDB</small></span><em>待 CRS 核验</em></div>
   <div className="map-layer-row"><span className="layer-symbol point-symbol"/><span><b>高新技术企业</b><small>嘉定区 983 条历史企业记录</small></span><em>坐标待核验</em></div>
  </div>
  <div className="map-footnote">当前已恢复地图底图和项目图层目录。由于源 GDB 图层未声明有效 CRS，暂不把原始坐标强行叠加到在线底图；完成坐标核验后再启用真实空间叠加，避免地图错位。</div>
 </section>;
}
