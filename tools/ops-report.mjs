import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {METRIC_PREFIX} from '../server/api-metrics.mjs';
const endpoints=new Set(['gemini','cloud']);
function percentile(values,p){return values.length?values[Math.max(0,Math.ceil(values.length*p)-1)]:null;}
export function summarizeMetrics(text){
  const events=[];
  for(const line of String(text).split(/\r?\n/)){
    const i=line.indexOf(METRIC_PREFIX);
    if(i<0)continue;
    let e;try{e=JSON.parse(line.slice(i+METRIC_PREFIX.length));}catch{continue;}
    if(e?.version===1&&endpoints.has(e.endpoint)&&Number.isInteger(e.status)&&e.status>=100&&e.status<=599&&Number.isFinite(e.durationMs)&&e.durationMs>=0&&
      typeof e.code==='string'&&/^[A-Z_]{1,50}$/.test(e.code))events.push(e);
  }
  const byEndpoint={};
  for(const endpoint of endpoints){
    const rows=events.filter(e=>e.endpoint===endpoint),times=rows.map(e=>e.durationMs).sort((a,b)=>a-b);
    const statuses={},codes={};
    for(const row of rows){statuses[row.status]=(statuses[row.status]||0)+1;codes[row.code]=(codes[row.code]||0)+1;}
    byEndpoint[endpoint]={requests:rows.length,success:rows.filter(e=>e.status>=200&&e.status<300).length,rateLimited:rows.filter(e=>e.status===429).length,
      p50Ms:percentile(times,.5),p95Ms:percentile(times,.95),statusCounts:statuses,codeCounts:codes};
  }
  return {version:1,requests:events.length,endpoints:byEndpoint};
}
function decode(buffer){return buffer[0]===0xff&&buffer[1]===0xfe?buffer.subarray(2).toString('utf16le'):buffer.toString('utf8').replace(/^\uFEFF/,'');}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const text=process.argv[2]?decode(readFileSync(process.argv[2])):decode(readFileSync(0));
  console.log(JSON.stringify(summarizeMetrics(text),null,2));
}