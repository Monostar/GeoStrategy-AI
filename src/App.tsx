import {lazy,Suspense,useMemo,useState} from 'react';
import {INDUSTRIES,type IndustryId} from './data/schema';

const MapPanel=lazy(()=>import('./components/MapPanel'));
const DataWorkbench=lazy(()=>import('./components/DataWorkbench'));
const MethodLibrary=lazy(()=>import('./components/MethodLibrary'));
const ScoringWorkbench=lazy(()=>import('./components/ScoringWorkbench'));

type Tab='workspace'|'projects'|'data'|'tools';
type Counts={indicators:number;enterprises:number;sources:number;geojson:number};
const suggestions=[
  '分析一个地区的产业结构、优势产业和发展短板',
  '识别企业在园区中的空间集聚特征',
  '评估一组候选地块的开发适宜性',
  '比较多个地区的经济指标和产业竞争力',
  '阅读项目资料并形成有证据支撑的研究报告'
];
const toolGroups=[
  {title:'数据分析',desc:'从结构化数据中发现规律',items:['数据质量与字段画像','描述统计与分组比较','趋势分析与预测','相关性与回归分析','多指标综合评价']},
  {title:'空间分析',desc:'把地理位置转化为空间证据',items:['空间叠加与区域统计','缓冲区与邻近分析','核密度与空间集聚','网络可达性分析','用地与选址适宜性']},
  {title:'研究分析',desc:'支持复杂研究任务与决策',items:['产业链与企业关系识别','政策与文档证据提取','市场与竞争格局分析','情景模拟与敏感性分析','研究报告与图表生成']}
];
function planFor(task:string){
 const t=task.toLowerCase();
 const steps=['理解研究目标与分析范围','检查已连接的数据集、来源、年份和字段','选择可复核的分析方法与工具','执行计算并检查异常、缺失和口径冲突','组织地图、图表、结论与证据清单'];
 if(/空间|园区|地块|距离|地图|选址/.test(t))steps.splice(2,0,'检查坐标参考系（CRS）、几何有效性与空间范围');
 if(/产业|企业|产业链|集群|园区/.test(t))steps.splice(2,0,'识别产业分类、企业实体及产业链环节');
 if(/报告|研究|政策|文档/.test(t))steps.splice(2,0,'提取文档证据并区分来源事实、推断和待验证问题');
 return steps;
}
export default function App(){
 const[tab,setTab]=useState<Tab>('workspace');
 const[industry,setIndustry]=useState<IndustryId|'all'>('all');
 const[counts,setCounts]=useState<Counts>({indicators:0,enterprises:0,sources:0,geojson:0});
 const[task,setTask]=useState('');
 const[plan,setPlan]=useState<string[]|null>(null);
 const[selectedProject,setSelectedProject]=useState(false);
 const selectedIndustry=industry==='all'?'全部产业':INDUSTRIES.find(item=>item.id===industry)?.label;
 const coverage=useMemo(()=>[
  {label:'指标记录',value:counts.indicators,unit:'条'},
  {label:'企业记录',value:counts.enterprises,unit:'家'},
  {label:'空间要素',value:counts.geojson,unit:'个'},
  {label:'数据来源',value:counts.sources,unit:'项'}
 ],[counts]);
 function imported(kind:'indicators'|'enterprises'|'sources'|'geojson',count:number){setCounts(old=>({...old,[kind]:count}))}
 function submitTask(){if(!task.trim())return;setPlan(planFor(task));}
 const nav:[Tab,string][]=[['workspace','AI 工作台'],['projects','项目空间'],['data','数据管理'],['tools','分析工具']];
 return <div className="app-shell">
  <header className="topbar">
   <div className="brand-mark">G</div>
   <div className="brand-copy"><strong>GeoStrategy AI</strong><span>通用 AI 分析与决策平台</span></div>
   <nav className="main-nav">{nav.map(([id,label])=><button className={tab===id?'active':''} key={id} onClick={()=>{setTab(id);setPlan(null)}}>{label}</button>)}</nav>
   <div className="topbar-right"><span className="status-dot"/><span>分析引擎待连接</span><span className="version">PRODUCT FOUNDATION</span></div>
  </header>
  <main className="workspace">
   {tab==='workspace'&&<>
    <section className="ai-welcome">
     <div className="eyebrow">AI ANALYSIS WORKSPACE</div>
     <h1>从一个问题，开始一项分析。</h1>
     <p>描述你的研究目标。GeoStrategy AI 将围绕数据、方法和证据组织分析工作。</p>
     <div className="task-composer">
      <textarea value={task} onChange={e=>{setTask(e.target.value);setPlan(null)}} placeholder="例如：分析嘉定区汽车产业的空间集聚特征，识别各园区的产业分工和发展短板……"/>
      <div className="composer-footer"><span>支持数据分析、GIS 空间分析、产业研究、文档研究与决策评价</span><button onClick={submitTask} disabled={!task.trim()}>生成分析计划 <b>→</b></button></div>
     </div>
     <div className="suggestion-row"><span>试试：</span>{suggestions.slice(0,3).map(s=><button key={s} onClick={()=>{setTask(s);setPlan(null)}}>{s}</button>)}</div>
     {plan&&<section className="plan-preview">
      <div className="plan-title"><div><b>分析计划草案</b><span>根据任务描述生成 · 尚未执行</span></div><span className="tag muted-tag">规划预览</span></div>
      <ol>{plan.map((s,i)=><li key={i}><span>{String(i+1).padStart(2,'0')}</span>{s}</li>)}</ol>
      <div className="engine-notice">当前版本尚未连接公网 AI 编排引擎。此处展示的是任务规划交互原型，不代表已经调用 AI 或完成计算。下一阶段将接入真实 Agent、工具执行和运行记录。</div>
     </section>}
    </section>
    <section className="workspace-section-head"><div><h2>从项目继续</h2><p>项目保存研究目标、数据集、任务和分析成果；平台能力在不同项目间复用。</p></div><button className="text-action" onClick={()=>setTab('projects')}>查看全部项目 →</button></section>
    <section className="project-grid">
     <article className="project-card featured-project" onClick={()=>setTab('projects')} role="button" tabIndex={0} onKeyDown={e=>{if(e.key==='Enter')setTab('projects')}}>
      <div className="project-card-top"><span className="project-type">示范项目 · 区域产业研究</span><span className="tag">研究中</span></div>
      <h3>上海市嘉定区重点产业与产业空间研究</h3>
      <p>基于历史专项数据库，研究汽车、生物医药、机器人及集成电路相关产业基础与园区空间结构。</p>
      <div className="project-meta"><span>90 个 GIS 图层</span><span>4 个研究方向</span><span>CRS 待核验</span></div>
      <div className="project-open">进入项目空间 <b>→</b></div>
     </article>
     <article className="project-card new-project" onClick={()=>setTab('projects')} role="button" tabIndex={0} onKeyDown={e=>{if(e.key==='Enter')setTab('projects')}}>
      <div className="new-project-icon">＋</div><h3>创建新的分析项目</h3><p>不限地区、不限行业，也不限于 GIS。以新的问题和数据开始研究。</p>
     </article>
    </section>
    <section className="workspace-section-head"><div><h2>分析能力</h2><p>根据任务组合工具，而不是把研究限制在某一个固定专题。</p></div><button className="text-action" onClick={()=>setTab('tools')}>浏览工具箱 →</button></section>
    <section className="capability-grid">{toolGroups.map(g=><article className="capability-card" key={g.title}><h3>{g.title}</h3><p>{g.desc}</p><div>{g.items.slice(0,3).map(x=><span key={x}>{x}</span>)}</div></article>)}</section>
   </>}
   {tab==='projects'&&<section className="product-page">
    <div className="page-intro"><div><div className="eyebrow">PROJECT WORKSPACES</div><h1>项目空间</h1><p>项目是研究工作的容器，不同项目共享同一套 AI 分析能力和工具。</p></div><button className="primary-button" onClick={()=>{setTask('请帮助我建立一个新的分析项目，并梳理目标、数据和分析框架。');setTab('workspace')}}>＋ 新建项目</button></div>
    <article className="case-detail panel">
     <div className="case-header"><div><span className="project-type">PILOT CASE · REGIONAL INDUSTRY</span><h2>上海市嘉定区重点产业与产业空间研究</h2><p>首个示范项目，用于验证通用分析平台在产业研究和 GIS 决策场景中的能力。</p></div><span className="tag">研究中</span></div>
     <div className="case-metrics"><div><b>90</b><span>数据库图层</span></div><div><b>983</b><span>高新技术企业历史记录</span></div><div><b>7</b><span>园区指标记录</span></div><div><b>4</b><span>研究主题</span></div></div>
     <div className="case-warning">数据来源：过去咨询项目整理。整体年份不确定，文件名 221114 不作为统计年份。所有图层的 CRS 尚未确认；企业记录和园区指标均为历史数据，不代表当前实时情况。</div>
     <div className="case-themes">{['汽车及智能网联新能源汽车','生物医药与高端医疗器械','机器人与具身智能','集成电路及汽车芯片'].map((x,i)=><div key={x}><span>0{i+1}</span><b>{x}</b></div>)}</div>
     <div className="case-actions"><a href="https://github.com/Monostar/GeoStrategy-AI/blob/main/docs/cases/JIADING_INDUSTRY_STUDY.md" target="_blank" rel="noreferrer">阅读专题研究资料 ↗</a><a href="https://github.com/Monostar/GeoStrategy-AI/blob/main/docs/PRODUCT_VISION.md" target="_blank" rel="noreferrer">查看产品架构 ↗</a><button onClick={()=>{setTask('请继续深化嘉定区重点产业与产业空间研究。先核验数据质量和坐标系，再规划企业—园区空间分析。');setTab('workspace')}}>基于此项目发起分析 →</button></div>
    </article>
    <div className="case-next"><h3>项目可扩展方向</h3><p>城市与区域研究 · 产业园区诊断 · 企业与市场研究 · 选址与空间决策 · 政策评估 · 组织经营分析 · 文档与知识研究</p></div>
    </section>}
   {tab==='data'&&<section className="product-page">
    <div className="page-intro"><div><div className="eyebrow">DATA MANAGEMENT</div><h1>数据管理</h1><p>统一管理项目数据、文件、空间图层和来源元数据。</p></div></div>
    <div className="data-overview-grid">{coverage.map(x=><article className="metric-card panel" key={x.label}><span>{x.label}</span><strong>{x.value.toLocaleString('zh-CN')}</strong><small>{x.unit} · 当前浏览器会话导入量</small></article>)}</div>
    <div className="data-context-note"><b>当前数据状态</b><span>此工作台用于导入和基础校验。导入数据目前保存在当前浏览器本地；尚未实现服务端项目数据库、团队共享和长期文件存储。</span></div>
    <Suspense fallback={<div className="panel panel-loading">数据工作台加载中…</div>}><DataWorkbench onImported={imported}/></Suspense>
   </section>}
   {tab==='tools'&&<section className="product-page">
    <div className="page-intro"><div><div className="eyebrow">ANALYSIS TOOLKIT</div><h1>分析工具箱</h1><p>工具是 AI 分析 Agent 可以调用的专业能力，未来可按需扩展和组合。</p></div></div>
    <div className="tool-catalog">{toolGroups.map(g=><article className="tool-category panel" key={g.title}><div><h3>{g.title}</h3><p>{g.desc}</p></div><div className="tool-pills">{g.items.map(x=><span key={x}>{x}</span>)}</div></article>)}</div>
    <div className="tool-implementation"><div><b>已实现的基础模块</b><span>趋势分析 · 指标标准化 · 多指标评分 · 点面空间关联（需部署后端）</span></div><div><b>仍在建设</b><span>AI Agent 编排 · 文件解析服务 · 数据库持久化 · 长任务队列 · 报告自动生成</span></div></div>
    <Suspense fallback={<div className="panel panel-loading">方法库加载中…</div>}><MethodLibrary/></Suspense>
    <Suspense fallback={<div className="panel panel-loading">评价模型加载中…</div>}><ScoringWorkbench/></Suspense>
   </section>}
   <footer className="footer"><span>GeoStrategy AI · 通用 AI 分析产品</span><span>AI 负责理解与编排，工具负责可复核计算；结论必须能够追溯至数据来源和方法。</span></footer>
  </main>
 </div>;
}
