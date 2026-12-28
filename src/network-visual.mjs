import {inspectRouter,tracePacket,traceForward} from './engine.mjs';

const ns='http://www.w3.org/2000/svg';
const svgEl=(tag,attrs={})=>{
  const e=document.createElementNS(ns,tag);
  for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));
  return e;
};
export function createNetworkTrace(lab,source,target,mode='ping'){
  if(mode==='trace'){
    const forward=traceForward(lab,source,target);
    return {source,target,mode,forward,reply:null,result:forward};
  }
  return {source,target,mode:'ping',...tracePacket(lab,source,target)};
}
export function createObjectiveTrace(lab){
  const [source,targetId]=lab.endpoints;
  const target=lab.hosts.find(h=>h.id===targetId)?.ip;
  return target?createNetworkTrace(lab,source,target):null;
}
export function traceFromCommand(lab,routerId,output){
  for(const line of output){
    let match=line.match(/^Sending 5 simulated ICMP Echo requests to (\d+\.\d+\.\d+\.\d+) /);
    if(match)return createNetworkTrace(lab,routerId,match[1]);
    match=line.match(/^Tracing the simulated route to (\d+\.\d+\.\d+\.\d+)$/);
    if(match)return createNetworkTrace(lab,routerId,match[1],'trace');
  }
  return null;
}
export function drawTraceOverlay(svg,positions,trace){
  if(!trace)return;
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  function lane(result,color,y){
    if(!result?.path?.length)return;
    const path=result.path.filter(id=>Number.isFinite(positions[id]));
    for(let i=1;i<path.length;i++){
      const a=positions[path[i-1]],b=positions[path[i]];
      svg.append(svgEl('line',{x1:a,y1:y,x2:b,y2:y,stroke:color,'stroke-width':4,'stroke-linecap':'round',opacity:.9}));
      const arrow=(a+b)/2,sign=b>=a?1:-1;
      svg.append(svgEl('path',{d:'M'+(arrow-5*sign)+' '+(y-4)+' L'+arrow+' '+y+' L'+(arrow-5*sign)+' '+(y+4),stroke:color,fill:'none','stroke-width':2}));
    }
    if(path.length>1&&!reduced){
      const d=path.map((id,i)=>(i?'L':'M')+positions[id]+' '+y).join(' ');
      const c=svgEl('circle',{r:5,fill:'#fff',stroke:color,'stroke-width':2});
      c.append(svgEl('animateMotion',{path:d,dur:Math.max(.7,(path.length-1)*.55)+'s',repeatCount:'1',fill:'freeze'}));
      svg.append(c);
    }
    if(!result.ok){
      const x=positions[path.at(-1)];
      svg.append(svgEl('circle',{cx:x,cy:y-35,r:6,stroke:'#ff9b91',fill:'#a73333','stroke-width':2}));
    }
  }
  lane(trace.forward,'#eac66d',64);
  lane(trace.reply,'#7acbff',82);
}
export function renderNetworkDetails(container,lab,routerId,trace){
  const panel=document.createElement('section');
  panel.id='network-live-details';
  Object.assign(panel.style,{
    boxSizing:'border-box',width:'100%',padding:'12px',
    color:'#e4edf5',background:'#142637',border:'1px solid #3e5870',
    borderRadius:'8px',font:'12px system-ui,sans-serif',overflow:'auto',maxHeight:'270px'
  });
  function text(tag,value,parent=panel){
    const e=document.createElement(tag);e.textContent=value;parent.append(e);return e;
  }
  function table(title,head,rows){
    text('h4',title);
    const wrap=document.createElement('div');wrap.style.overflowX='auto';panel.append(wrap);
    const t=document.createElement('table');Object.assign(t.style,{width:'100%',borderCollapse:'collapse',minWidth:'430px'});wrap.append(t);
    for(const [i,row] of [head,...rows].entries()){
      const tr=document.createElement('tr');t.append(tr);
      for(const v of row){
        const c=text(i?'td':'th',String(v??''),tr);
        Object.assign(c.style,{padding:'5px',textAlign:'left',borderBottom:'1px solid #344b5e'});
      }
    }
  }
  text('h3','실시간 네트워크 상태');
  if(trace){
    const name=id=>lab.routers.find(r=>r.id===id)?.hostname||id;
    const path=r=>r?.path?.length?r.path.map(name).join(' → '):'경로 없음';
    text('p','목적지 '+trace.target+' · '+(trace.result.ok?'성공':'실패'));
    text('p','요청 (노란색): '+path(trace.forward));
    if(trace.mode==='ping')text('p','응답 (파란색): '+(trace.reply?path(trace.reply):'없음'));
    if(!trace.result.ok)text('p',trace.result.reason||'통신 실패');
  }else text('p','통신 시험 또는 CLI ping / traceroute를 실행하면 경로가 표시됩니다.');
  const r=inspectRouter(lab,routerId);
  if(r){
    text('h3',r.hostname+' · '+(r.saved?'설정 저장 완료':'설정 미저장'));
    table('인터페이스',['포트','IP/Prefix','Admin','Protocol','설명'],
      r.ports.map(p=>[p.name,p.ip?p.ip+'/'+p.prefix:'미설정',p.admin,p.protocol,p.description]));
    table('활성 라우팅 테이블',['코드','목적지','출력 포트 / 다음 홉'],
      r.routes.map(t=>[t.type==='S'&&t.prefix===0?'S*':t.type,t.network+'/'+t.prefix,t.port||t.via]));
    if(r.inactive.length)table('미활성 정적 경로',['목적지','다음 홉','상태'],
      r.inactive.map(t=>[t.network+'/'+t.prefix,t.via,'연결 경로 없음']));
  }
  const previous=container.parentElement?.querySelector?.('#network-live-details');
  if(previous)previous.replaceWith(panel);
  else if(typeof container.insertAdjacentElement==='function')container.insertAdjacentElement('afterend',panel);
  else container.append(panel);
  return panel;
}