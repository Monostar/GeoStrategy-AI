import {useEffect,useMemo,useState} from 'react';

type DatasetKind='indicators'|'enterprises'|'sources'|'geojson';
type ImportLog={name:string;kind:string;accepted:number;rejected:number;message:string};
type Zone={id:string;name:string;geometry:{type:'Polygon'|'MultiPolygon';coordinates:unknown}};
type SpatialPoint={id:string;coordinates:[number,number]};
type SpatialResult={
  matched_count:number;unmatched_count:number;ambiguous_count:number;
  zone_counts:{id:string;name?:string|null;point_count:number}[];
  unmatched_point_ids:string[];ambiguous_point_ids:string[];
  results:{id:string;status:string;matched_zones:{id:string;name?:string|null}[]}[];
};
type Props={onImported:(kind:DatasetKind,count:number)=>void};
const STORAGE_KEY='geostrategy-spatial-workbench-v1';
const definitions:Record<Exclude<DatasetKind,'geojson'>,{label:string;required:string[];description:string;headers:string[]}>={
 indicators:{label:'产业与区域指标',required:['indicator_id','name','value','unit','year','geography_code','source_id'],description:'统计指标、产值、就业、研发投入等。数值和年份必须可解析。',headers:['indicator_id','name','value','unit','year','geography_code','geography_name','industry_id','source_id','status','notes']},
 enterprises:{label:'企业名录',required:['enterprise_id','name','industry_id','source_id'],description:'企业基本信息、行业分类、经营指标和经过核验的坐标。',headers:['enterprise_id','name','unified_social_credit_code','industry_id','sub_industry','address','longitude','latitude','revenue','employees','rd_employees','year','source_id','status']},
 sources:{label:'数据来源',required:['source_id','title','publisher','url'],description:'每批数据应关联可追溯来源、发布机构、链接和使用许可。',headers:['source_id','title','publisher','url','published_at','accessed_at','license','notes']}
};
function parseCsv(text:string){
 const rows:string[][]=[];let row:string[]=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'&&text[i+1]==='"'){cell+='"';i++}else if(c==='"')quoted=false;else cell+=c}else if(c==='"')quoted=true;else if(c===','){row.push(cell);cell=''}else if(c==='\n'){row.push(cell);rows.push(row);row=[];cell=''}else if(c!=='\r')cell+=c}
 if(quoted)throw new Error('CSV 存在未闭合的双引号');row.push(cell);if(row.some(v=>v.trim()))rows.push(row);
 if(rows.length<2)throw new Error('文件没有可导入的数据行');
 const headers=rows[0].map(v=>v.trim().replace(/^\uFEFF/,''));
 if(new Set(headers).size!==headers.length)throw new Error('CSV 表头存在重复字段');
 return rows.slice(1).filter(r=>r.some(v=>v.trim())).map(r=>Object.fromEntries(headers.map((h,i)=>[h,(r[i]??'').trim()])));
}
function validateRows(kind:Exclude<DatasetKind,'geojson'>,rows:Record<string,string>[]){
 const def=definitions[kind];const missing=def.required.filter(k=>!Object.keys(rows[0]??{}).includes(k));
 if(missing.length)throw new Error('缺少必需字段：'+missing.join('、'));
 const errors:string[]=[];
 const valid=rows.filter((r,i)=>{
  const rowNo=i+2;const empty=def.required.filter(k=>!r[k]);
  if(empty.length){errors.push(`第 ${rowNo} 行缺少 ${empty.join('、')}`);return false}
  if(kind==='indicators'&&(!Number.isFinite(Number(r.value))||!Number.isInteger(Number(r.year)))){errors.push(`第 ${rowNo} 行的 value 或 year 不是有效数字`);return false}
  if(kind==='enterprises'){
   const hasLon=!!r.longitude,hasLat=!!r.latitude;
   if(hasLon!==hasLat){errors.push(`第 ${rowNo} 行经纬度必须同时填写`);return false}
   if(hasLon&&(!Number.isFinite(Number(r.longitude))||!Number.isFinite(Number(r.latitude)))){errors.push(`第 ${rowNo} 行经纬度不是有效数字`);return false}
   if(hasLon&&(Number(r.longitude)<-180||Number(r.longitude)>180||Number(r.latitude)<-90||Number(r.latitude)>90)){errors.push(`第 ${rowNo} 行经纬度超出 WGS84 范围`);return false}
  }
  if(kind==='sources'){try{new URL(r.url)}catch{errors.push(`第 ${rowNo} 行来源 URL 无效`);return false}}
  return true;
 });
 return {valid,errors};
}
function readSaved():{zones:Zone[];points:SpatialPoint[];apiBase:string}{
 try{const raw=localStorage.getItem(STORAGE_KEY);if(raw){const value=JSON.parse(raw);return {zones:Array.isArray(value.zones)?value.zones:[],points:Array.isArray(value.points)?value.points:[],apiBase:typeof value.apiBase==='string'?value.apiBase:''}}}catch{/* Ignore stale or inaccessible browser storage */}
 return {zones:[],points:[],apiBase:window.location.hostname.endsWith('github.io')?'':'http://127.0.0.1:8000'};
}
export default function DataWorkbench({onImported}:Props){
 const[kind,setKind]=useState<DatasetKind>('indicators');const[log,setLog]=useState<ImportLog|null>(null);const[errors,setErrors]=useState<string[]>([]);
 const[preview,setPreview]=useState<Record<string,string>[]>([]);const[busy,setBusy]=useState(false);
 const[saved,setSaved]=useState(readSaved);const[spatial,setSpatial]=useState<SpatialResult|null>(null);const[spatialError,setSpatialError]=useState('');const[crsConfirmed,setCrsConfirmed]=useState(false);
 const current=kind==='geojson'?null:definitions[kind];const sample=useMemo(()=>current?.headers.join(',')??'', [current]);
 useEffect(()=>{try{localStorage.setItem(STORAGE_KEY,JSON.stringify(saved))}catch{setLog(old=>old?{...old,message:old.message+' 浏览器存储空间不足，当前数据未能持久保存。'}:old)}},[saved]);
 async function handleFile(file?:File){
  if(!file)return;setBusy(true);setErrors([]);setPreview([]);setSpatial(null);setSpatialError('');
  try{
   if(kind==='geojson'){
    const parsed=JSON.parse(await file.text());
    if(parsed.type!=='FeatureCollection'||!Array.isArray(parsed.features))throw new Error('GeoJSON 必须是 FeatureCollection，且包含 features 数组');\n    if(parsed.crs)throw new Error('文件包含旧式 CRS 声明。请先将 GeoJSON 明确重投影为 WGS84 / OGC:CRS84，并移除旧式 crs 字段后再导入。');
    const candidates=parsed.features.filter((f:Record<string,unknown>)=>f.type==='Feature'&&f.geometry&&typeof f.properties==='object'&&f.properties!==null);
    const invalid=parsed.features.length-candidates.length;if(invalid)throw new Error(`发现 ${invalid} 个结构不完整的要素`);
    const zones:Zone[]=candidates.filter((f:Record<string,any>)=>['Polygon','MultiPolygon'].includes(f.geometry.type)).map((f:Record<string,any>,i:number)=>({
      id:String(f.properties.zone_id??f.properties.id??f.id??`zone-${i+1}`),
      name:String(f.properties.name??f.properties.园区名称??f.properties.名称??f.properties.zone_name??`空间单元 ${i+1}`),
      geometry:f.geometry
    }));
    if(!zones.length)throw new Error('文件中没有 Polygon 或 MultiPolygon 面要素；本步骤需要园区或行政区边界');
    setSaved(old=>({...old,zones}));onImported('geojson',zones.length);
    setLog({name:file.name,kind:'GeoJSON 园区边界',accepted:zones.length,rejected:0,message:`已读取 ${zones.length} 个面要素。几何拓扑有效性将在后端空间分析时进一步检查。`});
   }else{
    const rows=parseCsv(await file.text());const result=validateRows(kind,rows);setPreview(result.valid.slice(0,8));setErrors(result.errors.slice(0,8));
    if(kind==='enterprises'){
     const points=result.valid.filter(r=>r.longitude&&r.latitude).map(r=>({id:r.enterprise_id,coordinates:[Number(r.longitude),Number(r.latitude)] as [number,number]}));
     setSaved(old=>({...old,points}));setSpatial(null);
     onImported(kind,result.valid.length);
     setLog({name:file.name,kind:definitions[kind].label,accepted:result.valid.length,rejected:result.errors.length,message:`有效企业记录 ${result.valid.length} 条，其中包含坐标的点位 ${points.length} 个；无坐标记录保留在导入统计中，不参与空间关联。`});
    }else{
     onImported(kind,result.valid.length);
     setLog({name:file.name,kind:definitions[kind].label,accepted:result.valid.length,rejected:result.errors.length,message:result.errors.length?'已接收有效行，异常行未计入；请根据下方提示修正。':'字段和基础格式校验通过。数据仅保留在当前页面会话中。'});
    }
   }
  }catch(e){setLog({name:file.name,kind:current?.label??'GeoJSON',accepted:0,rejected:0,message:e instanceof Error?e.message:'文件解析失败'});}
  finally{setBusy(false)}
 }
 async function runSpatial(){
  if(!saved.zones.length||!saved.points.length){setSpatialError('请先导入至少一个园区面要素和一条带经纬度的企业记录。');return}
  if(!saved.apiBase.trim()){setSpatialError('尚未配置后端 API 地址。请先启动 GeoStrategy AI FastAPI 服务，并填写可访问的 API 地址。');return}
  setBusy(true);setSpatialError('');setSpatial(null);
  try{
   const base=saved.apiBase.trim().replace(/\/$/,'');
   const response=await fetch(`${base}/api/spatial/point-in-polygon`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({zones:saved.zones,points:saved.points})});
   const payload=await response.json();
   if(!response.ok)throw new Error(typeof payload.detail==='string'?payload.detail:`API 请求失败（HTTP ${response.status}）`);
   setSpatial(payload as SpatialResult);
  }catch(e){setSpatialError(e instanceof Error?e.message:'空间分析请求失败；请检查后端服务和跨域设置。')}
  finally{setBusy(false)}
 }
 return <section className="panel workbench-panel">
  <div className="panel-heading"><div><h2>数据接入工作台</h2><p>导入并校验数据，将企业坐标与园区边界送入真实 GIS 空间计算</p></div><span className="tag">本地导入 · 后端计算</span></div>
  <div className="import-layout"><div className="import-controls">
   <label htmlFor="dataset-kind">数据类型</label>
   <select id="dataset-kind" value={kind} onChange={e=>{setKind(e.target.value as DatasetKind);setLog(null);setErrors([]);setPreview([])}}><option value="indicators">产业与区域指标 CSV</option><option value="enterprises">企业名录 CSV</option><option value="sources">数据来源 CSV</option><option value="geojson">GeoJSON 园区边界</option></select>
   <p>{current?.description??'上传包含 Polygon / MultiPolygon 的 GeoJSON FeatureCollection 作为园区边界。'}</p>
   <label className="upload-button">{busy?'正在处理…':'选择文件并导入'}<input type="file" accept={kind==='geojson'?'.geojson,.json,application/geo+json,application/json':'.csv,text/csv'} disabled={busy} onChange={e=>{void handleFile(e.currentTarget.files?.[0]);e.currentTarget.value=''}}/></label>
   <div className="template-hint">CSV 表头模板：<code>{sample||'FeatureCollection · Polygon / MultiPolygon'}</code></div>
   {kind!=='geojson'&&<div className="template-downloads"><span>下载空白模板：</span><a href={`/GeoStrategy-AI/templates/${kind==='indicators'?'indicators':kind==='enterprises'?'enterprises':'sources'}.template.csv`} download>下载 CSV 模板</a></div>}
  </div><div className="import-rules"><strong>导入前检查</strong><ul><li>保留原始来源、统计年份和行政区口径</li><li>企业经纬度需同时填写，按 GeoJSON 经度、纬度顺序解释</li><li>空间接口当前仅接受 WGS84 / OGC:CRS84 坐标</li><li>缺失值留空，不要用 0 代替未知</li><li>文件校验通过不代表数据真实性已核实</li></ul></div></div>
  {log&&<div className="import-result"><div className="result-top"><strong>{log.name}</strong><span>{log.kind}</span></div><div className="result-counts"><b>{log.accepted} <small>条通过</small></b><b>{log.rejected} <small>条未通过</small></b></div><p>{log.message}</p></div>}
  {errors.length>0&&<div className="validation-errors"><strong>需要修正（最多显示 8 条）</strong>{errors.map((e,i)=><div key={i}>{e}</div>)}</div>}
  {preview.length>0&&<div className="preview-wrap"><strong>有效数据预览（最多 8 行）</strong><div className="preview-table"><table><thead><tr>{Object.keys(preview[0]).slice(0,6).map(k=><th key={k}>{k}</th>)}</tr></thead><tbody>{preview.map((r,i)=><tr key={i}>{Object.keys(preview[0]).slice(0,6).map(k=><td key={k}>{r[k]}</td>)}</tr>)}</tbody></table></div></div>}
  <section className="spatial-workbench">
   <div className="panel-heading"><div><h3>企业—园区空间关联</h3><p>将导入的企业坐标与园区面边界进行点面包含计算</p></div><span className="tag muted-tag">Shapely GIS</span></div>
   <div className="spatial-input-status"><span>园区面：<b>{saved.zones.length}</b></span><span>企业点位：<b>{saved.points.length}</b></span></div>
   <label className="api-label" htmlFor="api-base">后端 API 地址</label>
   <input className="api-input" id="api-base" value={saved.apiBase} placeholder="例如 http://127.0.0.1:8000" onChange={e=>setSaved(old=>({...old,apiBase:e.target.value}))}/>
   <p className="api-help">空间计算由 Python 后端执行。GitHub Pages 目前是静态前端，需要先部署或启动 FastAPI，并填写可访问的地址。</p>\n   <label className="crs-confirm"><input type="checkbox" checked={crsConfirmed} onChange={e=>setCrsConfirmed(e.target.checked)}/> 我已确认园区边界与企业坐标均为 WGS84 / OGC:CRS84（经度、纬度顺序），且两者坐标基准一致。</label>
   <button className="run-spatial-button" disabled={busy||!saved.zones.length||!saved.points.length||!crsConfirmed} onClick={()=>void runSpatial()}>{busy?'正在计算…':'运行点面空间关联'}</button>
   {spatialError&&<div className="spatial-error">{spatialError}</div>}
   {spatial&&<div className="spatial-results">
    <div className="spatial-result-metrics"><div><b>{spatial.matched_count}</b><span>唯一匹配</span></div><div><b>{spatial.unmatched_count}</b><span>未匹配</span></div><div><b>{spatial.ambiguous_count}</b><span>多重匹配</span></div></div>
    <strong>园区点位统计</strong><div className="preview-table"><table><thead><tr><th>园区</th><th>包含点位数</th></tr></thead><tbody>{spatial.zone_counts.map(z=><tr key={z.id}><td>{z.name||z.id}</td><td>{z.point_count}</td></tr>)}</tbody></table></div>
    {spatial.unmatched_point_ids.length>0&&<p className="spatial-result-note">未匹配企业 ID：{spatial.unmatched_point_ids.slice(0,12).join('、')}{spatial.unmatched_point_ids.length>12?' …':''}</p>}
    {spatial.ambiguous_point_ids.length>0&&<p className="spatial-result-note">多重匹配企业 ID：{spatial.ambiguous_point_ids.slice(0,12).join('、')}{spatial.ambiguous_point_ids.length>12?' …':''}</p>}
    <p className="spatial-result-note">边界点按包含处理；重叠园区不会被擅自归入单一园区。该结果仅表示几何包含关系，不等同于行政或规划管辖认定。</p>
   </div>}
  </section>
  <div className="session-note">导入数据及空间工作集保存在当前浏览器本地存储，不会自动上传或同步到其他设备。不要在公共电脑保存敏感企业数据。SHP / GPKG 文件解析尚未实现。</div>
 </section>
}
