// KANET: deterministic, UI-independent IPv4 lab simulator.
export const VERSION = 1;
const clone = obj => JSON.parse(JSON.stringify(obj));
const iface = (name, ip, mask, up = true) => ({ name, ip, mask, up, description: '' });
const router = (id, ports, routes = []) => ({
  id,
  hostname: id,
  ports,
  routes,
  saved: false,
  startup: null,

  enablePassword: null,
  enableSecret: null,
  banner: '',
  consolePassword: null,
  vtyPassword: null,
  consoleLogin: false,
  vtyLogin: false
});
const host = (id, ip, mask, gateway) => ({id, ip, mask, gateway});
const m = '255.255.255.0', point = '255.255.255.252';

export const MISSIONS = [
  {
    id:'link', title:'영업부 연결 복구', level:'인턴', xp:150,
    brief:'영업부 PC에서 사내 서버에 접속할 수 없습니다. 라우터의 인터페이스 상태를 점검하고 통신을 복구하세요.',
    objective:'PC-A ↔ FILE-SRV 통신 복구 및 설정 저장',
    hints:['R1에서 enable을 입력해 관리자 모드로 들어가세요.','show ip interface brief로 인터페이스 상태를 확인하세요.','configure terminal → interface g0/0 → no shutdown → end → copy running-config startup-config 순서로 복구하세요.'],
    routers:[router('R1',[iface('g0/0','192.168.10.1',m,false),iface('g0/1','192.168.20.1',m)])],
    hosts:[host('PC-A','192.168.10.10',m,'192.168.10.1'),host('FILE-SRV','192.168.20.10',m,'192.168.20.1')],
    links:[[['PC-A','eth0'],['R1','g0/0']],[['R1','g0/1'],['FILE-SRV','eth0']]],
    endpoints:['PC-A','FILE-SRV'], required:['R1']
  },
  {
    id:'address', title:'신규 서버망 배치', level:'인턴', xp:250,
    brief:'서버망 주소가 변경되었습니다. 잘못된 라우터 인터페이스 주소를 수정하고 양방향 연결을 검증하세요.',
    objective:'R1 g0/1을 192.168.40.1/24로 설정하고 저장',
    hints:['show ip interface brief로 포트별 IP 주소를 확인하세요.','서버의 기본 게이트웨이는 192.168.40.1입니다.','enable → configure terminal → interface g0/1 → ip address 192.168.40.1 255.255.255.0 → end → copy r s'],
    routers:[router('R1',[iface('g0/0','192.168.30.1',m),iface('g0/1','192.168.41.1',m)])],
    hosts:[host('PC-A','192.168.30.10',m,'192.168.30.1'),host('FILE-SRV','192.168.40.10',m,'192.168.40.1')],
    links:[[['PC-A','eth0'],['R1','g0/0']],[['R1','g0/1'],['FILE-SRV','eth0']]],
    endpoints:['PC-A','FILE-SRV'], required:['R1']
  },
  {
    id:'routing', title:'두 지사 연결', level:'주니어', xp:400,
    brief:'새 지사와 본사 간 통신이 끊겨 있습니다. R1과 R2의 정적 라우팅 테이블을 구성하여 양쪽 네트워크를 연결하세요.',
    objective:'양쪽 라우터에 올바른 정적 경로를 설정하고 저장',
    hints:['R1과 R2에 직접 연결된 네트워크는 show ip route로 확인할 수 있습니다.','R1은 192.168.60.0/24로 가는 다음 홉을 10.0.0.2로 설정해야 합니다. R2는 반대 방향으로 설정하세요.','R1: ip route 192.168.60.0 255.255.255.0 10.0.0.2 / R2: ip route 192.168.50.0 255.255.255.0 10.0.0.1. 두 장비 모두 설정을 저장하세요.'],
    routers:[router('R1',[iface('g0/0','192.168.50.1',m),iface('g0/1','10.0.0.1',point)]),router('R2',[iface('g0/0','10.0.0.2',point),iface('g0/1','192.168.60.1',m)])],
    hosts:[host('PC-A','192.168.50.10',m,'192.168.50.1'),host('FILE-SRV','192.168.60.10',m,'192.168.60.1')],
    links:[[['PC-A','eth0'],['R1','g0/0']],[['R1','g0/1'],['R2','g0/0']],[['R2','g0/1'],['FILE-SRV','eth0']]],
    endpoints:['PC-A','FILE-SRV'], required:['R1','R2']
  },
  {
    id:'default-route', title:'외부망 기본 경로 복구', level:'주니어', xp:350,
    brief:'본사 PC에서 협력사 서버망에 접속할 수 없습니다. R1은 외부망 목적지별 경로 대신 기본 경로를 사용해야 합니다.',
    objective:'R1에 10.0.1.2를 다음 홉으로 하는 기본 경로를 설정하고 저장',
    hints:['R1에서 show ip route를 실행해 기본 경로가 있는지 확인하세요.','기본 경로의 목적지와 마스크는 모두 0.0.0.0입니다. 협력사 라우터에는 돌아오는 경로가 미리 설정되어 있습니다.','R1: en → conf t → ip route 0.0.0.0 0.0.0.0 10.0.1.2 → end → wr'],
    routers:[router('R1',[iface('g0/0','192.168.70.1',m),iface('g0/1','10.0.1.1',point)]),router('R2',[iface('g0/0','10.0.1.2',point),iface('g0/1','203.0.113.1',m)],[{network:'192.168.70.0',mask:m,via:'10.0.1.1'}])],
    hosts:[host('PC-A','192.168.70.10',m,'192.168.70.1'),host('FILE-SRV','203.0.113.10',m,'203.0.113.1')],
    links:[[['PC-A','eth0'],['R1','g0/0']],[['R1','g0/1'],['R2','g0/0']],[['R2','g0/1'],['FILE-SRV','eth0']]],
    endpoints:['PC-A','FILE-SRV'], required:['R1']
  },
  {
    id:'wrong-route', title:'오류 경로 장애 처리', level:'주니어', xp:450,
    brief:'변경 작업 이후 지사 연결이 중단됐습니다. R1에 잘못된 다음 홉과 기본 경로가 남아 있습니다. 잘못된 경로를 제거하고 정적 경로를 복구하세요.',
    objective:'R1의 기본 경로를 제거하고 192.168.90.0/24의 다음 홉을 10.0.2.2로 수정한 뒤 저장',
    hints:['show running-config와 show ip route로 R1의 설정과 사용 가능한 경로를 비교하세요.','no ip route <목적지> <마스크> <다음 홉>으로 잘못된 경로를 삭제하세요.','R1: no ip route 0.0.0.0 0.0.0.0 10.0.2.3 / no ip route 192.168.90.0 255.255.255.0 10.0.2.3 / ip route 192.168.90.0 255.255.255.0 10.0.2.2. end → wr'],
    routers:[router('R1',[iface('g0/0','192.168.80.1',m),iface('g0/1','10.0.2.1','255.255.255.248')],[{network:'0.0.0.0',mask:'0.0.0.0',via:'10.0.2.3'},{network:'192.168.90.0',mask:m,via:'10.0.2.3'}]),router('R2',[iface('g0/0','10.0.2.2','255.255.255.248'),iface('g0/1','192.168.90.1',m)],[{network:'192.168.80.0',mask:m,via:'10.0.2.1'}])],
    hosts:[host('PC-A','192.168.80.10',m,'192.168.80.1'),host('FILE-SRV','192.168.90.10',m,'192.168.90.1')],
    links:[[['PC-A','eth0'],['R1','g0/0']],[['R1','g0/1'],['R2','g0/0']],[['R2','g0/1'],['FILE-SRV','eth0']]],
    endpoints:['PC-A','FILE-SRV'], required:['R1']
  },
  {
    id:'inventory', title:'장비 표준화 및 인수인계', level:'주니어', xp:300,
    brief:'라우터의 통신은 정상이지만 인수인계 문서에 필요한 장비 식별 정보가 빠져 있습니다. 장비 이름과 포트 설명을 지정하고 설정을 저장하세요.',
    objective:'R1 이름을 HQ-R1, g0/0 설명을 SALES-LAN, g0/1 설명을 SERVER-LAN으로 설정하고 저장',
    hints:['전역 설정 모드의 hostname 명령으로 장비 이름을 변경할 수 있습니다.','인터페이스 설정 모드의 description 명령으로 포트 설명을 지정할 수 있습니다.','en → conf t → hostname HQ-R1 → int g0/0 → description SALES-LAN → exit → int g0/1 → description SERVER-LAN → end → wr → show startup-config'],
    routers:[router('R1',[iface('g0/0','192.168.100.1',m),iface('g0/1','192.168.110.1',m)])],
    hosts:[host('PC-A','192.168.100.10',m,'192.168.100.1'),host('FILE-SRV','192.168.110.10',m,'192.168.110.1')],
    links:[[['PC-A','eth0'],['R1','g0/0']],[['R1','g0/1'],['FILE-SRV','eth0']]],
    endpoints:['PC-A','FILE-SRV'], required:['R1']
  }
];
export function makeLab(id) {
  const mission=MISSIONS.find(m=>m.id===id);
  if (!mission) throw Error('Unknown mission');
  return {...clone(mission), sessions:Object.fromEntries(mission.routers.map(r=>[r.id,{mode:'user',port:null}])), completed:false};
}
export function ipNumber(ip){
  const p=String(ip).split('.');
  if(p.length!==4||p.some(x=>!/^\d{1,3}$/.test(x)||+x>255)) return null;
  return p.reduce((n,x)=>(n*256+Number(x))>>>0,0);
}
export const numberIP = n => [24,16,8,0].map(s=>(n>>>s)&255).join('.');
export function prefix(mask){
  const n=ipNumber(mask);
  if(n===null)return null;
  const b=n.toString(2).padStart(32,'0');
  return /^1*0*$/.test(b)?b.replace(/0/g,'').length:null;
}
function network(ip,mask) { return (ipNumber(ip)&ipNumber(mask))>>>0; }
function inNet(ip,base,mask) { return ipNumber(ip)!==null&&network(ip,mask)===network(base,mask); }
function dev(lab,id){return lab.routers.find(r=>r.id===id)||lab.hosts.find(h=>h.id===id);}
function port(lab,id,name){
  const d=dev(lab,id);
  return d?.ports?d.ports.find(p=>p.name===name):d?{name:'eth0',ip:d.ip,mask:d.mask,up:true}:null;
}
function adjacent(lab,id,name){
  const link=lab.links.find(l=>l.some(e=>e[0]===id&&e[1]===name));
  return link?.find(e=>e[0]!==id||e[1]!==name)||null;
}
export function linkStatus(lab,link){
  if(!link)return 'down';
  const [a,b]=link.map(([id,name])=>port(lab,id,name));
  return a?.up&&b?.up?'up':'down';
}
function routeTable(lab,r){
 const connected=r.ports.filter(p=>p.up&&p.ip&&p.mask&&linkStatus(lab,lab.links.find(l=>l.some(e=>e[0]===r.id&&e[1]===p.name)))==='up').map(p=>({network:numberIP(network(p.ip,p.mask)),mask:p.mask,port:p.name,type:'C'}));
 return [...connected,...r.routes.filter(v=>connected.some(c=>inNet(v.via,c.network,c.mask))).map(v=>({...v,type:'S'}))];
}
function nextRouter(lab,id,target,seen=[],ttl=12) {
 if(ttl<=0||seen.includes(id)) return {ok:false,reason:'라우팅 루프 또는 TTL 초과',path:seen};
 const d=dev(lab,id); const path=[...seen,id];
 if(!d?.ports)return {ok:d?.ip===target,reason:d?.ip===target?'':'목적지 불일치',path};
 if(d.ports.some(p=>p.up&&p.ip===target))return {ok:true,path};
 const routes=routeTable(lab,d).filter(r=>inNet(target,r.network,r.mask)).sort((a,b)=>prefix(b.mask)-prefix(a.mask)|| (a.type==='C'?-1:1));
 const rt=routes[0]; if(!rt)return {ok:false,reason:id+'에 목적지 경로가 없습니다.',path};
 const out=rt.type==='C'?d.ports.find(p=>p.name===rt.port):d.ports.find(p=>p.up&&p.ip&&p.mask&&inNet(rt.via,p.ip,p.mask)&&linkStatus(lab,lab.links.find(l=>l.some(e=>e[0]===id&&e[1]===p.name)))==='up');
 if(!out?.up)return {ok:false,reason:id+'의 다음 홉으로 갈 수 없습니다.',path};
 const peer=adjacent(lab,id,out.name); const remote=peer&&port(lab,...peer);
 const hop=rt.type==='C'?target:rt.via;
 if(!remote?.up||remote.ip!==hop||!inNet(remote.ip,out.ip,out.mask))return {ok:false,reason:id+'의 다음 홉 응답 없음',path};
 return nextRouter(lab,peer[0],target,path,ttl-1);
}
function forward(lab,source,target) {
 const d=dev(lab,source);
 if(!d)return {ok:false,reason:'출발지 없음',path:[]};
 if(d.ports)return nextRouter(lab,source,target);
 if(d.ip===target)return {ok:true,path:[source]};
 const peer=adjacent(lab,source,'eth0'), remote=peer&&port(lab,...peer);
 const hop=inNet(target,d.ip,d.mask)?target:d.gateway;
 if(!remote?.up||remote.ip!==hop||!inNet(remote.ip,d.ip,d.mask))return {ok:false,reason:source+'의 게이트웨이에 도달할 수 없습니다.',path:[source]};
 return nextRouter(lab,peer[0],target,[source]);
}
export function traceForward(lab,source,target){return forward(lab,source,target);}
export function tracePacket(lab,source,target){
 const dest=lab.hosts.find(h=>h.ip===target)||lab.routers.find(r=>r.ports.some(p=>p.ip===target&&p.up));
 if(!dest){const f={ok:false,reason:'대상 IP를 찾을 수 없습니다.',path:[]};return {forward:f,reply:null,result:f};}
 const f=forward(lab,source,target);
 if(!f.ok)return {forward:f,reply:null,result:f};
 const from=dev(lab,source);
 const sourceRoute=from?.ports&&routeTable(lab,from).filter(r=>inNet(target,r.network,r.mask)).sort((a,b)=>prefix(b.mask)-prefix(a.mask)||(a.type==='C'?-1:1))[0];
 const replyIp=from?.ip||from?.ports?.find(p=>p.up&&p.ip===target)?.ip||from?.ports?.find(p=>p.up&&p.ip&&p.mask&&(sourceRoute?.type==='C'?p.name===sourceRoute.port:sourceRoute&&inNet(sourceRoute.via,p.ip,p.mask)))?.ip;
 if(!replyIp)return {forward:f,reply:null,result:{ok:false,reason:'출발지 IP 없음',path:f.path}};
 const b=forward(lab,dest.id,replyIp);
 return {forward:f,reply:b,result:b.ok?f:{ok:false,reason:'응답 경로 실패: '+b.reason,path:f.path}};
}
export function ping(lab,source,target){return tracePacket(lab,source,target).result;}
export function inspectRouter(lab,id){
 const r=lab.routers.find(v=>v.id===id);if(!r)return null;
 const routes=routeTable(lab,r);
 return {id:r.id,hostname:r.hostname||r.id,saved:r.saved===true,
  ports:r.ports.map(p=>({name:p.name,ip:p.ip,mask:p.mask,prefix:prefix(p.mask),
   admin:p.up?'up':'down',protocol:linkStatus(lab,lab.links.find(l=>l.some(e=>e[0]===id&&e[1]===p.name))),
   description:p.description||''})),
  routes:routes.map(t=>({...t,prefix:prefix(t.mask)})),
  inactive:r.routes.filter(t=>!routes.some(a=>a.type==='S'&&a.network===t.network&&a.mask===t.mask&&a.via===t.via))
   .map(t=>({...t,prefix:prefix(t.mask)}))
 };
}
function evaluateRequirements(lab) {
  const requirements = lab.requirements ?? {};

  const interfacesOK =
    (requirements.interfaces ?? []).every(req => {
      const router = dev(lab, req.routerId);

      const port = router?.ports.find(
        p => p.name === req.port
      );

      if (!port) return false;

      return (
        (req.ip === undefined || port.ip === req.ip) &&
        (req.mask === undefined || port.mask === req.mask) &&
        (req.up === undefined || port.up === req.up)
      );
    });

  const routesOK =
    (requirements.routes ?? []).every(req => {
      const router = dev(lab, req.routerId);

      return router?.routes.some(route =>
        route.network === req.network &&
        route.mask === req.mask &&
        route.via === req.via
      ) ?? false;
    });

  const absentRoutesOK=(requirements.absentRoutes??[])
    .every(req=>{
      const router=dev(lab,req.routerId);

      if(!router?.routes)return false;

      return !router.routes.some(route=>
        route.network===req.network&&
        route.mask===req.mask&&
        (req.via===undefined||route.via===req.via)
      );
    });

  return interfacesOK && routesOK && absentRoutesOK;
}
export function evaluate(lab){
 const [a,b]=lab.endpoints, target=dev(lab,b).ip;
 const test=ping(lab,a,target);
 const addrOK=lab.id!=='address'||lab.routers[0].ports.find(p=>p.name==='g0/1').ip==='192.168.40.1'&&lab.routers[0].ports.find(p=>p.name==='g0/1').mask===m;
 const staticOK=lab.id!=='routing'||[
 ['R1','192.168.60.0','10.0.0.2'],['R2','192.168.50.0','10.0.0.1']
 ].every(([id,net,via])=>dev(lab,id).routes.some(r=>r.network===net&&r.mask===m&&r.via===via));
 const r=lab.routers[0];
 const hasRoute=(net,mask,via)=>r.routes.some(t=>t.network===net&&t.mask===mask&&t.via===via);
 const extraOK=lab.id==='default-route'?hasRoute('0.0.0.0','0.0.0.0','10.0.1.2'):
 lab.id==='wrong-route'?hasRoute('192.168.90.0',m,'10.0.2.2')&&!r.routes.some(t=>t.network==='0.0.0.0'&&t.mask==='0.0.0.0'||t.network==='192.168.90.0'&&t.mask===m&&t.via!=='10.0.2.2'):
 lab.id==='inventory'?(r.hostname||r.id).toUpperCase()==='HQ-R1'&&r.ports.find(p=>p.name==='g0/0')?.description?.toUpperCase()==='SALES-LAN'&&r.ports.find(p=>p.name==='g0/1')?.description?.toUpperCase()==='SERVER-LAN':true;
 const saved=lab.required.every(id=>dev(lab,id).saved);
 const linkOK =
  lab.id !== 'link' ||
  lab.routers[0].ports.find(p => p.name === 'g0/0')?.up === true;

const configOK = lab.dynamic
  ? evaluateRequirements(lab)
  : linkOK && addrOK && staticOK && extraOK;
 return {connected:test.ok, saved, configOK, success:test.ok&&saved&&configOK, test};
}
function hit(token,full) {return !!token&&full.startsWith(token);}
function resolvePort(r,token) {
 const normalized=String(token||'').toLowerCase().replace(/gigabitethernet|gig|gi/g,'g').replace(/\s+/g,'');
 return r.ports.find(p=>p.name===normalized);
}
export function prompt(lab, id) {
  const s = lab.sessions[id];
  const name = dev(lab, id).hostname || id;

  if (s.mode === 'auth') return 'Password:';
  if (s.mode === 'user') return name + '>';
  if (s.mode === 'priv') return name + '#';
  if (s.mode === 'config') return name + '(config)#';
  if (s.mode === 'line') return name + '(config-line)#';

  return name + '(config-if)#';
}
// Maintain stable device IDs for links and sessions; hostnames are editable labels.
function configSnapshot(r){
 return clone({
  hostname: r.hostname || r.id,
  ports: r.ports,
  routes: r.routes,
  enablePassword: r.enablePassword,
  enableSecret: r.enableSecret,
consolePassword: r.consolePassword,
consoleLogin: r.consoleLogin,
vtyPassword: r.vtyPassword,
vtyLogin: r.vtyLogin
});
}
function configLines(cfg) {
  const lines = ['hostname ' + cfg.hostname];

  if (cfg.enablePassword) {
    lines.push('enable password ********');
  }

  if (cfg.enableSecret) {
    lines.push('enable secret ********');
  }

  lines.push('!');

  for (const p of cfg.ports) {
    lines.push('interface ' + p.name);

    if (p.description) {
      lines.push(' description ' + p.description);
    }

    lines.push(
      p.ip
        ? ' ip address ' + p.ip + ' ' + p.mask
        : ' no ip address'
    );

    lines.push(p.up ? ' no shutdown' : ' shutdown');
    lines.push('!');
  }

  for (const t of cfg.routes) {
    lines.push(
      'ip route ' + t.network + ' ' + t.mask + ' ' + t.via
    );
  }

  lines.push('!');
  lines.push('line console 0');

  if (cfg.consolePassword) {
    lines.push(' password ********');
  }

  if (cfg.consoleLogin) {
    lines.push(' login');
  }

  lines.push('!');
  lines.push('line vty 0 4');

  if (cfg.vtyPassword) {
    lines.push(' password ********');
  }

  if (cfg.vtyLogin) {
    lines.push(' login');
  }

  lines.push('!');
  lines.push('end');

  return lines;
}
// Upgrade v0.1 local saves without clearing XP, missions or router settings.
export function upgradeLab(lab){
 for(const r of lab.routers){
  r.hostname??=r.id;
  r.enablePassword ??= null;
r.enableSecret ??= null;
r.banner ??= '';
r.consolePassword ??= null;
r.vtyPassword ??= null;
r.consoleLogin ??= false;
r.vtyLogin ??= false;
  for(const p of r.ports)p.description??='';
  if(!('startup' in r))r.startup=r.saved?configSnapshot(r):null;
 }
 return lab;
}
const CLI_HELP={
  line: [
  'password <password>',
  'login',
  'no password',
  'no login',
  'end / exit',
  'do <EXEC command>'
],
 user:['enable','ping <ip>','traceroute <ip>','exit'],
 priv:['configure terminal','show ip interface brief','show ip route','show interfaces [port]','show interfaces description','show running-config','show startup-config','ping <ip>','traceroute <ip>','copy running-config startup-config','write memory (wr)','disable'],
 config:['hostname <name>','interface <port>','ip route <network> <mask> <next-hop>','no ip route <network> <mask> <next-hop>','do <EXEC command>','end / exit'],
 interface:['ip address <ip> <mask>','no ip address','description <text>','no description','no shutdown','shutdown','do <EXEC command>','end / exit']
};
export function execute(lab,id,input){
 const r=dev(lab,id),s=lab.sessions[id];
 const original=input.trim(),raw=original.toLowerCase(),a=raw.split(/\s+/),[x,y,z,w]=a;
 const output=[]; const say=(...lines)=>output.push(...lines); const invalid=()=>say('% Invalid or unsupported command. Type ? for supported commands.');
 const changed=()=>{r.saved=false;};
 if(!r||!s)return ['% Unknown device'];
 upgradeLab(lab);
 if(!raw)return output;
 if (s.mode === 'auth') {
  const isConsole = s.authTarget === 'console';

  const correctPassword = isConsole
    ? r.consolePassword
    : r.enableSecret || r.enablePassword;

  if (original === correctPassword) {
    s.mode = isConsole ? 'user' : 'priv';
    s.authTarget = null;
    s.attempts = 0;
  } else {
    s.attempts++;

    if (s.attempts >= 3) {
      say('% Authentication failed');
      s.mode = isConsole ? 'auth' : 'user';
      s.attempts = 0;
    } else {
      say('% Access denied');
    }
  }

  return output;
}
 if(raw==='?'||raw==='help'){say(...CLI_HELP[s.mode]);return output;}
 if(raw.endsWith(' ?')){
  const tokens=raw.slice(0,-2).trim().split(/\s+/);
  const matches=CLI_HELP[s.mode].filter(line=>tokens.every((token,i)=>hit(token,line.toLowerCase().split(/\s+/)[i]||'')));
  say(...(matches.length?matches:['% No matching commands.']));return output;
 }
 if(x==='do'&&['config','interface','line'].includes(s.mode)&&a.length>1){
  const savedMode=s.mode,savedPort=s.port;
  const nested=original.replace(/^do\s+/i,'');
  if(!['show','ping','traceroute','copy','write'].some(full=>hit(y,full))){invalid();return output;}
  try{s.mode='priv';return execute(lab,id,nested);}finally{s.mode=savedMode;s.port=savedPort;}
 }
 if (hit(x, 'enable') && a.length === 1 && s.mode === 'user') {
  if (r.enableSecret || r.enablePassword) {
    s.mode = 'auth';
    s.authTarget = 'enable';
    s.attempts = 0;
  } else {
    s.mode = 'priv';
  }
  return output;
}
 if(hit(x,'disable')&&a.length===1&&s.mode==='priv'){s.mode='user';return output;}
 if(x==='end'&&a.length===1&&['config','interface','line'].includes(s.mode)){s.mode='priv';s.port=null;return output;}
 
 if (hit(x, 'exit') && a.length === 1) {
  if (s.mode === 'user' || s.mode === 'priv') {
  say('Connection closed.');
  say('');
  say('KANET Console');
  say('User Access Verification');

  if (r.consoleLogin && r.consolePassword) {
    s.mode = 'auth';
    s.authTarget = 'console';
    s.attempts = 0;
  } else {
    s.mode = 'user';
  }

  return output;
}
 if (s.mode === 'line') {
  s.mode = 'config';
  s.line = null;
  return output;
}
if(s.mode==='interface'){s.mode='config';s.port=null;}else if(s.mode==='config')s.mode='priv';else s.mode='user';return output;}
 if(['user','priv'].includes(s.mode)&&hit(x,'ping')&&a.length===2&&ipNumber(y)!==null){const p=ping(lab,id,y);say('Sending 5 simulated ICMP Echo requests to '+y+' ...',p.ok?'!!!!!':'.....',p.ok?'Success rate is 100 percent (5/5)':'Success rate is 0 percent (0/5)',...(p.ok?[]:[p.reason]));return output;}
 if(['user','priv'].includes(s.mode)&&hit(x,'traceroute')&&a.length===2&&ipNumber(y)!==null){
  const p=forward(lab,id,y);
  say('Tracing the simulated route to '+y,...p.path.slice(1).map((name,i)=>(i+1)+'  '+(dev(lab,name)?.hostname||name)),p.ok?'Trace complete.':'* '+p.reason);return output;
 }
 if(s.mode==='priv'){
  if(hit(x,'configure')&&hit(y,'terminal')&&a.length===2){s.mode='config';say('Enter configuration commands, one per line. End with CNTL/Z.');}
  else if(hit(x,'show')&&y==='ip'&&hit(z,'interface')&&hit(w,'brief')&&a.length===4){
   say('Interface       IP-Address       Status                  Protocol',...r.ports.map(p=>p.name.padEnd(16)+(p.ip||'unassigned').padEnd(17)+(p.up?'up':'administratively down').padEnd(24)+(linkStatus(lab,lab.links.find(l=>l.some(e=>e[0]===id&&e[1]===p.name)))==='up'?'up':'down')));
  }else if(hit(x,'show')&&y==='ip'&&hit(z,'route')&&a.length===3){
   const routes=routeTable(lab,r);
   const def=routes.find(t=>t.type==='S'&&t.mask==='0.0.0.0');
   say('Codes: C - connected, S - static, * - candidate default',def?'Gateway of last resort is '+def.via:'Gateway of last resort is not set',...routes.map(t=>(t.type==='S'&&t.mask==='0.0.0.0'?'S*':t.type)+'  '+t.network+'/'+prefix(t.mask)+(t.type==='C'?' is directly connected, '+t.port:' [1/0] via '+t.via)));
  }else if(hit(x,'show')&&hit(y,'interfaces')){
   if(hit(z,'description')&&a.length===3){
    say('Interface       Status       Description',...r.ports.map(p=>p.name.padEnd(16)+(p.up?'up':'admin down').padEnd(13)+(p.description||'')));
   }else{
    const ports=a.length===2?r.ports:[resolvePort(r,a.slice(2).join(''))].filter(Boolean);
    if(!ports.length){say('% Unknown interface');return output;}
    for(const p of ports){const state=linkStatus(lab,lab.links.find(l=>l.some(e=>e[0]===id&&e[1]===p.name)));say(p.name+' is '+(!p.up?'administratively down':state)+', line protocol is '+state,'  Internet address is '+(p.ip?p.ip+'/'+prefix(p.mask):'unassigned'),...(p.description?['  Description: '+p.description]:[]));}
   }
  }else if(hit(x,'show')&&hit(y,'running-config')&&a.length===2){say('Current configuration:',...configLines(configSnapshot(r)));}
  else if(hit(x,'show')&&hit(y,'startup-config')&&a.length===2){say(...(r.startup?['Startup configuration:',...configLines(r.startup)]:['% startup-config is not present']));}
  else if((hit(x,'copy')&&hit(y,'running-config')&&hit(z,'startup-config')&&a.length===3)||(hit(x,'write')&&(a.length===1||a.length===2&&hit(y,'memory')))){r.startup=configSnapshot(r);r.saved=true;say('Building configuration...','[OK]');}
  else invalid();return output;
 }
 if (s.mode === 'line') {
  const key = s.line === 'console' ? 'console' : 'vty';

  if (hit(x, 'password') && a.length === 2) {
    r[key + 'Password'] = original.split(/\s+/)[1];
    changed();
    return output;
  }

  if (hit(x, 'login') && a.length === 1) {
    r[key + 'Login'] = true;
    changed();
    return output;
  }

  if (x === 'no' && hit(y, 'password') && a.length === 2) {
    r[key + 'Password'] = null;
    changed();
    return output;
  }

  if (x === 'no' && hit(y, 'login') && a.length === 2) {
    r[key + 'Login'] = false;
    changed();
    return output;
  }

  invalid();
  return output;
}
 if(s.mode==='config'){
  if (hit(x, 'line') && hit(y, 'console') &&
    z === '0' && a.length === 3) {
  s.mode = 'line';
  s.line = 'console';
  return output;
}

if (hit(x, 'line') && hit(y, 'vty') &&
    z === '0' && w === '4' && a.length === 4) {
  s.mode = 'line';
  s.line = 'vty';
  return output;
}
  if (hit(x, 'enable') && a.length === 3) {
  const password = original.split(/\s+/)[2];

  if (hit(y, 'password')) {
    r.enablePassword = password;
    changed();
    return output;
  }

  if (hit(y, 'secret')) {
    r.enableSecret = password;
    changed();
    return output;
  }
}

if (x === 'no' && hit(y, 'enable') && a.length === 3) {
  if (hit(z, 'password')) {
    r.enablePassword = null;
    changed();
    return output;
  }

  if (hit(z, 'secret')) {
    r.enableSecret = null;
    changed();
    return output;
  }
}
  if(hit(x,'hostname')&&a.length===2&&/^[a-z][a-z0-9-]{0,31}$/i.test(y)){r.hostname=original.split(/\s+/)[1];changed();}
  else if(hit(x,'interface')&&a.length>=2){const p=resolvePort(r,a.slice(1).join(''));if(p){s.mode='interface';s.port=p.name;}else say('% Unknown interface');}
  else {
   const remove=x==='no',b=remove?a.slice(1):a;
   if(b[0]==='ip'&&hit(b[1],'route')&&b.length===5&&ipNumber(b[2])!==null&&prefix(b[3])!==null&&ipNumber(b[4])!==null&&numberIP(network(b[2],b[3]))===b[2]){
    const t={network:b[2],mask:b[3],via:b[4]};
    if(remove){const old=r.routes.length;r.routes=r.routes.filter(k=>!(k.network===t.network&&k.mask===t.mask&&k.via===t.via));if(old===r.routes.length){say('% Route not found');return output;}}
    else {r.routes=r.routes.filter(k=>!(k.network===t.network&&k.mask===t.mask));r.routes.push(t);}changed();
   }else invalid();
  }return output;
 }
 if(s.mode==='interface'){
  const p=r.ports.find(v=>v.name===s.port);
  if(x==='no'&&hit(y,'shutdown')&&a.length===2){p.up=true;changed();say('%LINK-5-CHANGED: Interface '+p.name+', changed state to up');}
  else if(hit(x,'shutdown')&&a.length===1){p.up=false;changed();say('%LINK-5-CHANGED: Interface '+p.name+', changed state to administratively down');}
  else if(x==='ip'&&hit(y,'address')&&a.length===4&&ipNumber(z)!==null&&prefix(w)!==null&&prefix(w)>0&&prefix(w)<32){p.ip=z;p.mask=w;changed();}
  else if(x==='no'&&y==='ip'&&hit(z,'address')&&a.length===3){p.ip=null;p.mask=null;changed();}
  else if(hit(x,'description')&&a.length>=2){const value=original.replace(/^\S+\s+/,'');if(value.length>80){say('% Description too long (maximum 80 characters)');return output;}p.description=value;changed();}
  else if(x==='no'&&hit(y,'description')&&a.length===2){p.description='';changed();}
  else invalid();return output;
 }
 invalid();return output;
}
export function initialProgress(){return {version:VERSION,xp:0,completed:[],labs:{}};}
export function claim(progress,lab){
 if(!evaluate(lab).success)return false;
 lab.completed=true;
 if(progress.completed.includes(lab.id))return false;
 progress.completed.push(lab.id);progress.xp+=lab.xp;return true;
}
