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
 if(!dataset)return {role:'assistant',mode:'local_tools',content:summarizeResults(results,dataset)+'\\n\\n以上是基于当前数据执行的统计结果。你可以继续追问具体行业、比较差异或要求进一步分析。',steps,results};
}
function summarizeResults(results:ToolResult[],dataset:Dataset):string{
 const lines:string[]=[];
 for(const r of results){
  if(r.tool==='group_summary'){
   const groups=(r.groups as Array<{group:string;count:number}>|undefined)??[];
   const total=groups.reduce((n,g)=>n+g.count,0);
   lines.push('按“'+String(r.group_by)+'”统计，共有 '+groups.length+' 个类别，覆盖 '+total+' 条记录。');
   if(groups.length)lines.push('数量排名靠前的类别：'+groups.slice(0,5).map((g,i)=>(i+1)+'. '+g.group+'（'+g.count+'）').join('；')+'。');
   if(r.value_field)lines.push('同时对数值字段“'+String(r.value_field)+'”进行了汇总。');
  }else if(r.tool==='profile_dataset'){
   const fields=(r.fields as Array<{name:string;missing:number}>|undefined)??[];
   const missing=fields.filter(x=>x.missing>0);
   lines.push('数据检查完成：'+Number(r.row_count).toLocaleString()+' 条记录、'+Number(r.column_count)+' 个字段。');
   lines.push(missing.length?'存在缺失值的字段：'+missing.slice(0,8).map(x=>x.name+'（缺失 '+x.missing+'）').join('、')+'。':'本次检查的字段没有发现缺失值。');
  }else if(r.tool==='numeric_summary'){
   const fields=(r.fields as Array<{field:string;sum:number;mean:number;min:number;max:number}>|undefined)??[];
   lines.push('数值统计完成：'+fields.slice(0,6).map(x=>x.field+'总量 '+x.sum.toLocaleString()+'，均值 '+x.mean.toFixed(2)+'，范围 '+x.min+'—'+x.max).join('；')+'。');
  }else if(r.tool==='trend_analysis'){
   const points=(r.points as Array<{year:number;value:number;yoy_percent:number|null}>|undefined)??[];
   lines.push(points.length?'年度趋势：'+points.map(p=>p.year+'年均值 '+p.value.toFixed(2)+(p.yoy_percent===null?'':'（同比 '+p.yoy_percent.toFixed(1)+'%）')).join('；')+'。':'没有足够的有效年份和数值记录计算趋势。');
  }else if(r.tool==='spatial_readiness'){
   lines.push(r.ready_for_metric_analysis?'空间数据已声明坐标参考信息，仍需核验准确性后开展空间计算。':'暂不适合进行面积、距离或空间叠加分析：坐标参考信息缺失或数据没有空间几何。');
  }
 }
 if(dataset.sourceNote)lines.push('数据口径提醒：'+dataset.sourceNote);
 return lines.join('\\n\\n');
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
