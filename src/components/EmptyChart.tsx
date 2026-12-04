import ReactECharts from 'echarts-for-react';
export default function EmptyChart(){const option={animation:false,title:{text:'暂无可用指标数据',left:'center',top:'middle',textStyle:{color:'#8793a5',fontSize:13,fontWeight:400}},xAxis:{show:false,type:'category',data:[]},yAxis:{show:false,type:'value'},series:[]};return <ReactECharts option={option} style={{height:220}}/>}
