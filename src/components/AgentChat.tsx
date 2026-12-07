import {useMemo,useRef,useState} from 'react';
import {jiadingIndustryDemo} from '../data/jiadingAgentDemo';

function toNumber(value:unknown):number|null{if(value===null||value===undefined||value==='')return null;const n=typeof value==='number'?value:Number(String(value).replace(/,/g,''));return Number.isFinite(n)?n:null;}

type Dataset={filename:string;columns:string[];rows:Record<string,unknown>[];kind?:string;crs?:string|null;features?:unknown[];sourceNote?:string};
type ToolResult={tool:string;[key:string]:unknown};
type Message={role:'user'|'assistant';content:string;mode?:string;steps?:string[];results?:ToolResult[]};

function parseCsv(source:string):{columns:string[];rows:Record<string,unknown>[]}{
 const records:string[][]=[];let row:string[]=[],cell='',quoted=false;
 for(let i=0;i<source.length;i++){
  const ch=source[i];
  if(quoted){if(ch==='"'&&source[i+1]==='"'){cell+='"';i++}else if(ch==='"')quoted=false;else cell+=ch}
  else if(ch==='"')quoted=true;
  else if(ch===','){row.push(cell);cell=''}
  else if(ch==='\n'){row.push(cell);records.push(row);row=[];cell=''}
  else if(ch!=='\r')cell+=ch;
 }
 row.push(cell);if(row.some(x=>x.trim()))records.push(row);
 if(records.length<2)throw new Error('CSV 至少需要一行表头和一行数据');
 const columns=records[0].map((x,i)=>x.trim()||`字段${i+1}`);
 const rows=records.slice(1,3001).filter(r=>r.some(x=>x.trim())).map(r=>Object.fromEntries(columns.map((c,i)=>[c,(r[i]??'').trim()||null])));
 return {columns,rows};
}
function parseGeoJson(source:string):Dataset{
 const json=JSON.parse(source);if(json.type!=='FeatureCollection'||!Array.isArray(json.features))throw new Error('JSON 文件不是 GeoJSON FeatureCollection');
 const features=json.features.slice(0,3000);
 const columns:string[]=Array.from(new Set<string>(features.flatMap((f:any):string[]=>Object.keys(f.properties??{}).concat(f.geometry?.type?['_geometry_type']:[]))));
 const rows=features.map((f:any)=>({...f.properties,...(f.geometry?.type?{_geometry_type:f.geometry.type}:{})}));
 const crs=json.crs?.properties?.name??null;
 return {filename:'GeoJSON 文件',columns,rows,kind:'geojson',crs,features};
}
function localAgent(message:string,dataset?:Dataset):Message{
 if(!dataset)return {role:'assistant',mode:'local_tools',content:'请先载入嘉定示范数据或上传 CSV / GeoJSON 文件，我才能计算并给出具体分析结果。'};
 const rows=dataset.rows,text=message.toLowerCase(),results:ToolResult[]=[],steps=['读取本次会话上传的数据','根据任务描述选择分析工具'];
 if(/空间|crs|坐标|地理|geojson|选址|缓冲/.test(text)){
  results.push({tool:'spatial_readiness',kind:dataset.kind??'table',feature_count:dataset.features?.length??0,crs:dataset.crs??null,ready_for_metric_analysis:Boolean(dataset.crs),warning:dataset.kind==='geojson'&&!dataset.crs?'GeoJSON 未显式声明 CRS；本工具不推断坐标系，不执行面积、距离和叠加计算。':'表格本身不包含可验证的空间几何。'});
 }
 if(/字段|数据概况|数据质量|缺失|画像|检查|看看数据/.test(text)||!results.length){
  const fields=dataset.columns.map(name=>{const values=rows.map(r=>r[name]),valid=values.filter(v=>v!==null&&v!==undefined&&v!==''),numeric=valid.filter(v=>typeof v==='number'||(typeof v==='string'&&v.trim()!==''&&Number.isFinite(Number(v))));return {name,non_empty:valid.length,missing:rows.length-valid.length,inferred_type:numeric.length===valid.length&&valid.length?'number':valid.length?'text':'unknown',examples:valid.slice(0,3).map(v=>String(v).slice(0,80))}});
  results.push({tool:'profile_dataset',row_count:rows.length,column_count:dataset.columns.length,fields});steps.push('执行字段画像与缺失值检查');
 }
 if(/分组|结构|行业|类别|分类|园区|地区/.test(text)){
  const field=dataset.columns.find(c=>/行业|类别|产业|园区|地区|区县|类型/.test(c));
  if(field){const metric=dataset.columns.find(c=>c!==field&&rows.some(r=>toNumber(r[c])!==null));const groups=new Map<string,{count:number;values:number[]}>();rows.forEach(r=>{const k=String(r[field]??'(空值)'),g=groups.get(k)??{count:0,values:[]};g.count++;const v=metric?toNumber(r[metric]):null;if(v!==null)g.values.push(v);groups.set(k,g)});results.push({tool:'group_summary',group_by:field,value_field:metric??null,groups:[...groups].sort((a,b)=>b[1].count-a[1].count).slice(0,20).map(([group,g])=>({group,count:g.count,value_count:g.values.length,sum:g.values.length?g.values.reduce((a,b)=>a+b,0):null,mean:g.values.length?g.values.reduce((a,b)=>a+b,0)/g.values.length:null}))});steps.push('按“'+field+'”分组统计'+(metric?'及汇总“'+metric+'”':''))}
 }
 if(/趋势|同比|增长|年度/.test(text)){
  const year=dataset.columns.find(c=>/年份|年度|year|时间/.test(c.toLowerCase())),metric=dataset.columns.find(c=>c!==year&&rows.some(r=>toNumber(r[c])!==null));
  if(year&&metric){const agg=new Map<number,number[]>();rows.forEach(r=>{const y=toNumber(r[year]),v=toNumber(r[metric]);if(y!==null&&v!==null){const a=agg.get(y)??[];a.push(v);agg.set(y,a)}});const points=[...agg].sort((a,b)=>a[0]-b[0]).map(([y,v],i,arr)=>({year:y,value:v.reduce((a,b)=>a+b,0)/v.length,records:v.length,yoy_percent:i&&y===arr[i-1][0]+1&&arr[i-1][1].length&&arr[i-1][1].reduce((a,b)=>a+b,0)!==0?((v.reduce((a,b)=>a+b,0)/v.length)/(arr[i-1][1].reduce((a,b)=>a+b,0)/arr[i-1][1].length)-1)*100:null}));results.push({tool:'trend_analysis',year_field:year,value_field:metric,points,note:'同一年多条记录取均值；仅连续年份计算同比。'});steps.push('计算年度趋势')}
 }
 if(/统计|数值|均值|总量|汇总/.test(text)&&!results.some(x=>x.tool==='group_summary'||x.tool==='trend_analysis')){
  const fields=dataset.columns.map(field=>{const values=rows.map(r=>toNumber(r[field])).filter((v):v is number=>v!==null);return values.length?{field,count:values.length,sum:values.reduce((a,b)=>a+b,0),mean:values.reduce((a,b)=>a+b,0)/values.length,min:Math.min(...values),max:Math.max(...values)}:null}).filter(Boolean);
  results.push({tool:'numeric_summary',fields,note:'只统计可解析数值；未推断单位。'});steps.push('计算数值字段描述统计');
 }
 return {role:'assistant',mode:'local_tools',content:summarizeResults(results,dataset)+'\n\n如果你希望，我可以继续比较重点产业，或把这些统计结果整理成产业研究判断。',steps,results};
}
function summarizeResults(results:ToolResult[],dataset:Dataset):string{
 const lines:string[]=[];
 for(const r of results){
  if(r.tool==='group_summary'){
   const groups=(r.groups as Array<{group:string;count:number;sum:number|null;mean:number|null}>|undefined)??[];
   const metric=String(r.value_field??'');
   const ranked=[...groups].sort((a,b)=>metric?(Number(b.sum??0)-Number(a.sum??0)):(b.count-a.count));
   const total=metric?ranked.reduce((n,g)=>n+Number(g.sum??0),0):ranked.reduce((n,g)=>n+g.count,0);
   lines.push('本次按“'+String(r.group_by)+'”对 '+Number(r.row_count??dataset.rows.length).toLocaleString()+' 条记录进行分组。共识别 '+groups.length+' 个类别。');
   if(ranked.length){
    const top=ranked.slice(0,5);
    lines.push((metric?'按“'+metric+'”汇总值':'按记录数')+'排名前五：'+top.map((g,i)=>{const value=metric?Number(g.sum??0):g.count;const share=total?value/total*100:0;return (i+1)+'. '+g.group+'（'+value.toLocaleString()+(metric?'，占所列类别总量 '+share.toFixed(1)+'%':' 条记录')+'）'}).join('；')+'。');
    if(metric&&total){
     const top2=ranked.slice(0,2).reduce((n,g)=>n+Number(g.sum??0),0),top5=ranked.slice(0,5).reduce((n,g)=>n+Number(g.sum??0),0);
     lines.push('结构特征：前两类合计占 '+(top2/total*100).toFixed(1)+'%，前五类合计占 '+(top5/total*100).toFixed(1)+'%。这反映所列类别中的数量集中程度，不等同于全区产业集中度。');
    }
   }
  }else if(r.tool==='profile_dataset'){
   const fields=(r.fields as Array<{name:string;missing:number}>|undefined)??[];
   const missing=fields.filter(x=>x.missing>0);
   lines.push('数据概况：共 '+Number(r.row_count).toLocaleString()+' 条记录、'+Number(r.column_count)+' 个字段。');
   lines.push(missing.length?'缺失值较多的字段：'+missing.slice(0,8).map(x=>x.name+'（缺失 '+x.missing+'）').join('、')+'。':'本次检查未发现字段缺失值。');
  }else if(r.tool==='numeric_summary'){
   const fields=(r.fields as Array<{field:string;sum:number;mean:number;min:number;max:number}>|undefined)??[];
   lines.push('数值字段统计：'+fields.slice(0,6).map(x=>x.field+'合计 '+x.sum.toLocaleString()+'、均值 '+x.mean.toFixed(2)+'、范围 '+x.min+'—'+x.max).join('；')+'。');
  }else if(r.tool==='trend_analysis'){
   const points=(r.points as Array<{year:number;value:number;yoy_percent:number|null}>|undefined)??[];
   lines.push(points.length?'年度变化：'+points.map(p=>p.year+'年均值 '+p.value.toFixed(2)+(p.yoy_percent===null?'':'（同比 '+p.yoy_percent.toFixed(1)+'%）')).join('；')+'。':'有效年份不足，无法计算趋势。');
  }else if(r.tool==='spatial_readiness'){
   lines.push(r.ready_for_metric_analysis?'数据声明了坐标参考信息，但仍需核验坐标系后才能开展面积、距离等计算。':'当前缺少可验证的空间参考信息，不应直接开展面积、距离或空间叠加分析。');
  }
 }
 if(dataset.sourceNote)lines.push('数据边界：'+dataset.sourceNote);
 return lines.join('\n\n');
}
function pretty(value:unknown){return JSON.stringify(value,null,2)}

export default function AgentChat(){
 const [messages,setMessages]=useState<Message[]>([{role:'assistant',content:'你好，我是 GeoStrategy AI 分析 Agent。你可以直接描述研究任务，也可以先上传 CSV 或 GeoJSON。我会检查数据、选择工具并展示执行步骤。'}]);
 const [input,setInput]=useState('');
 const [dataset,setDataset]=useState<Dataset>();
 const [busy,setBusy]=useState(false);
 const [apiUrl,setApiUrl]=useState(()=>typeof window!=='undefined'?(window.localStorage.getItem('geostrategy-agent-api-url')??''):'');
 const [showSettings,setShowSettings]=useState(false);
 const [error,setError]=useState('');
 const fileRef=useRef<HTMLInputElement>(null);
 const canSend=Boolean(input.trim())&&!busy;
 const toolCount=useMemo(()=>messages.reduce((n,m)=>n+(m.results?.length??0),0),[messages]);
 function loadJiadingDemo(){
  const demo:Dataset={...jiadingIndustryDemo,columns:[...jiadingIndustryDemo.columns],rows:jiadingIndustryDemo.rows.map(r=>({...r}))};
  setDataset(demo);setError('');
  setMessages(old=>[...old,{role:'assistant',content:'已载入嘉定区高新技术企业行业结构演示数据：'+demo.rows.length+' 个已核对行业类别。\n\n'+demo.sourceNote}]);
 }
 async function attach(file?:File){
  if(!file)return;setError('');
  try{
   if(file.size>2*1024*1024)throw new Error('当前版本单文件限制为 2MB。');
   const source=await file.text();
   let parsed:Dataset;
   if(file.name.toLowerCase().endsWith('.csv'))parsed={...parseCsv(source),filename:file.name,kind:'table'};
   else if(file.name.toLowerCase().endsWith('.json')||file.name.toLowerCase().endsWith('.geojson'))parsed=parseGeoJson(source),parsed.filename=file.name;
   else throw new Error('当前 Agent MVP 支持 CSV、JSON / GeoJSON。GDB、SHP、PDF 等格式将在后续接入服务端解析器。');
   if(!parsed.rows.length)throw new Error('文件中没有可读取的数据记录。');
   setDataset(parsed);
   setMessages(old=>[...old,{role:'assistant',content:`已载入 ${file.name}：${parsed.rows.length} 条记录、${parsed.columns.length} 个字段。${parsed.kind==='geojson'?' 空间参考系：'+(parsed.crs??'未声明')+'.':''} 你可以让我检查数据、做分组统计或趋势分析。`}]);
  }catch(e){setError(e instanceof Error?e.message:'文件读取失败')}
 }
 async function send(){
  if(!canSend)return;const question=input.trim();setInput('');setError('');
  const userMessage:Message={role:'user',content:question};setMessages(old=>[...old,userMessage]);setBusy(true);
  try{
   let answer:Message;
   if(apiUrl.trim()){
    const response=await fetch(apiUrl.trim().replace(/\/$/,'')+'/api/agent/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:question,dataset,history:messages.slice(-10).map(({role,content})=>({role,content}))})});
    if(!response.ok)throw new Error(`Agent API 返回 ${response.status}：${await response.text()}`);
    const data=await response.json();answer={role:'assistant',content:data.message,mode:data.mode,steps:data.steps,results:data.tool_results};
   }else answer=localAgent(question,dataset);
   setMessages(old=>[...old,answer]);
  }catch(e){setError(e instanceof Error?e.message:'Agent 执行失败');setMessages(old=>[...old,{role:'assistant',content:'本次任务未能完成。请检查 API 地址和后端服务状态；如果尚未部署后端，可以清空 API 地址，使用浏览器本地工具模式。',mode:'error'}])}
  finally{setBusy(false)}
 }
 return <section className="agent-shell">
  <div className="agent-head">
   <div><div className="eyebrow">INTERACTIVE ANALYSIS AGENT</div><h1>把研究任务交给 Agent。</h1><p>上传数据、提出问题，查看它选择了什么工具、执行了什么计算。</p></div>
   <div className="agent-head-actions"><span className="agent-state"><i/>本地工具可用</span><button onClick={()=>setShowSettings(v=>!v)}>⚙ 连接设置</button></div>
  </div>
  {showSettings&&<div className="agent-settings"><label>后端 API 地址（可选）</label><input value={apiUrl} onChange={e=>{setApiUrl(e.target.value);window.localStorage.setItem('geostrategy-agent-api-url',e.target.value)}} placeholder="例如：https://你的后端域名"/><small>留空使用浏览器本地分析工具。填写已部署的 FastAPI 地址后，可调用服务端 Agent；配置 OPENAI_API_KEY 后启用大模型工具编排。不要把 API Key 填在这里。</small></div>}
  <div className="agent-body">
   <div className="agent-toolbar"><div className="dataset-pill"><span className="dataset-dot"/><span>{dataset?dataset.filename:'尚未载入数据'}</span>{dataset&&<small>{dataset.rows.length.toLocaleString()} 行 · {dataset.columns.length} 列</small>}</div><div className="agent-toolbar-actions"><span>{toolCount} 次工具结果</span><button onClick={loadJiadingDemo}>载入嘉定示范数据</button><button onClick={()=>fileRef.current?.click()}>＋ 上传数据</button><input ref={fileRef} type="file" accept=".csv,.json,.geojson" hidden onChange={e=>attach(e.target.files?.[0])}/></div></div>
   {error&&<div className="agent-error">{error}</div>}
   <div className="agent-messages">
    {messages.map((m,i)=><article className={`agent-message ${m.role}`} key={i}>
     <div className="agent-avatar">{m.role==='assistant'?'G':'你'}</div>
     <div className="agent-message-content"><div className="agent-message-meta">{m.role==='assistant'?'GEOSTRATEGY AGENT':'YOU'}{m.mode&&<span className={m.mode==='error'?'error-mode':''}>{m.mode==='local_tools'?'本地工具模式':m.mode==='llm_agent'?'大模型 Agent':m.mode==='provider_error'?'模型服务错误':m.mode}</span>}</div>
      <p>{m.content}</p>
      {m.steps&&<div className="agent-steps"><b>执行记录</b>{m.steps.map((s,j)=><span key={j}><i>{String(j+1).padStart(2,'0')}</i>{s}</span>)}</div>}
      {m.results?.map((r,j)=><details className="agent-tool-result" key={j}><summary><span>工具执行</span><b>{r.tool}</b></summary><pre>{pretty(r)}</pre></details>)}
     </div>
    </article>)}
    {busy&&<div className="agent-thinking"><span/><span/><span/> Agent 正在执行任务…</div>}
   </div>
   <div className="agent-input-area"><textarea value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}}} placeholder="例如：检查这份企业名录的数据质量，按行业分类统计企业数量……" rows={3}/><div><span>Enter 发送 · Shift + Enter 换行 · 数据仅在本次会话处理</span><button disabled={!canSend} onClick={send}>{busy?'执行中…':'发送任务 →'}</button></div></div>
  </div>
  <div className="agent-examples"><span>你可以试试：</span>{['检查数据质量和缺失值','按行业分组统计记录数','分析年度变化趋势','检查 GeoJSON 的 CRS 是否可用于空间分析'].map(x=><button key={x} onClick={()=>setInput(x)}>{x}</button>)}</div>
  <div className="agent-disclaimer">当前版本：可实际执行本地数据工具；大模型推理需要配置服务端模型密钥。若连接后端，上传数据会发送至该后端；启用模型后，任务文本和数据样本会发送给模型服务商。暂不支持直接读取 GDB / SHP / PDF，也不会在未确认 CRS 时执行距离和面积计算。</div>
 </section>;
}
