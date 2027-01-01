export const ADVANCED_LABS=Object.freeze([
  {
    id:'standard-acl',
    title:'Standard ACL',
    task:'R1의 g0/0 입력 방향에 표준 ACL을 적용하여 PC-A(10.10.10.10)를 차단하고 나머지 PC의 통신을 허용하세요.'
  },
  {
    id:'extended-acl',
    title:'Extended ACL',
    task:'R1의 g0/0 입력 방향에 확장 ACL을 적용하세요. PC-A에서 외부 서버로 향하는 TCP 80번 포트만 차단하고 나머지는 허용하세요.'
  },
  {
    id:'static-nat',
    title:'Static NAT',
    task:'PC-A의 주소 10.10.10.10을 203.0.113.10으로 변환하세요. R1의 g0/0은 inside, g0/2는 outside입니다.'
  },
  {
    id:'dynamic-nat',
    title:'Dynamic NAT',
    task:'10.10.10.0/24에 대해 203.0.113.10~203.0.113.11 주소 풀을 사용하세요. Overload 없이 구성하세요.'
  },
  {
    id:'pat',
    title:'PAT / NAT Overload',
    task:'10.10.10.0/24의 PC들이 공인 주소 하나를 공유하도록 구성하세요. 203.0.113.10 주소 풀 또는 R1의 g0/2 인터페이스를 사용하세요.'
  },
  {
    id:'ospf',
    title:'OSPF 동적 라우팅',
    task:'R1, R2, R3에 OSPF를 구성하세요. 모든 연결 네트워크를 Area 0에 포함하고 내부 PC와 외부 서버의 통신을 복구하세요.'
  },
  {
    id:'integrated',
    title:'복합 네트워크 장애 복구',
    task:'Area 0 OSPF, PAT 및 Extended ACL을 구성하세요. PC-A의 HTTP만 차단하고 HTTPS와 다른 PC의 통신은 허용하세요.'
  }
].map(Object.freeze));

export const ADVANCED_RECOVERY_LABS=Object.freeze([
  {id:'egress-acl',title:'외부망 송신 ACL 정책',
    task:'R3 g0/1 출력 방향에 확장 ACL을 적용하세요. 게스트망 10.20.20.0/24의 서버 HTTPS만 차단하고 나머지 통신은 허용하세요.'},
  {id:'pat-recovery',title:'PAT 인터페이스 장애 복구',
    task:'기존 인터페이스 PAT 구성에서 inside/outside 설정 오류를 복구하세요. g0/0은 inside, g0/2는 outside이며 외부 인터페이스 주소를 공유합니다.'},
  {id:'ospf-area-recovery',title:'OSPF Area 불일치 복구',
    task:'기존 OSPF 설정에서 인접 관계 장애 원인을 찾아 모든 연결 네트워크를 Area 0으로 복구하세요.'},
  {id:'ospf-passive',title:'OSPF Passive Interface',
    task:'모든 연결 네트워크를 Area 0에 포함하세요. R1 g0/0, g0/1 및 R3 g0/1을 passive-interface로 구성하고 라우터 간 인접 관계는 유지하세요.'}
].map(Object.freeze));

export const COMPLETE_ADVANCED_LABS=Object.freeze([
  ...ADVANCED_LABS,
  ...ADVANCED_RECOVERY_LABS
]);

const clone=v=>JSON.parse(JSON.stringify(v));

const hosts=Object.freeze({
  'PC-A':{ip:'10.10.10.10',router:'R1',port:'g0/0'},
  'PC-B':{ip:'10.10.10.11',router:'R1',port:'g0/0'},
  'PC-C':{ip:'10.10.10.12',router:'R1',port:'g0/0'},
  'PC-G':{ip:'10.20.20.10',router:'R1',port:'g0/1'}
});

const SERVER='198.51.100.10';

const links=[
  ['R1','g0/2','R2','g0/0'],
  ['R2','g0/1','R3','g0/0']
];

const natLabs=['static-nat','dynamic-nat','pat','integrated','pat-recovery'];

export const ADVANCED_DEVICES=Object.freeze([
  'R1','R2','R3','PC-A','PC-B','PC-C','PC-G'
]);

function ip(v){
  if(typeof v!=='string')return null;

  const p=v.split('.');

  if(p.length!==4||p.some(x=>
    !/^\d{1,3}$/.test(x)||Number(x)>255
  ))return null;

  return p.reduce((n,x)=>n*256+Number(x),0)>>>0;
}

function textIP(n){
  return [24,16,8,0].map(s=>(n>>>s)&255).join('.');
}

function validIP(v){
  return ip(v)!==null;
}

function match(address,network,wildcard){
  if(![address,network,wildcard].every(validIP))return false;

  return (((ip(address)^ip(network))&~ip(wildcard))>>>0)===0;
}

function maskValid(mask){
  if(!validIP(mask))return false;

  const inverse=(~ip(mask))>>>0;
  return (inverse&(inverse+1))===0;
}

function sameNetwork(a,b,mask){
  return validIP(a)&&validIP(b)&&maskValid(mask)&&
    ((ip(a)&ip(mask))>>>0)===((ip(b)&ip(mask))>>>0);
}

function iface(address,mask){
  return {address,mask,up:true,nat:null,acl:{}};
}

function router(interfaces){
  return {
    mode:'user',
    current:null,
    interfaces,
    acl:{},
    statics:{},
    pools:{},
    rule:null,
    ospf:null,
    saved:null
  };
}

export function makeAdvancedLab(id){
  if(!COMPLETE_ADVANCED_LABS.some(x=>x.id===id)){
    throw new Error('Unknown advanced lab');
  }

  const lab={
    id,
    dynamicRouting:[
      'ospf','integrated','ospf-area-recovery','ospf-passive'
    ].includes(id),
    sessions:[],
    routers:{
      R1:router({
        'g0/0':iface('10.10.10.1','255.255.255.0'),
        'g0/1':iface('10.20.20.1','255.255.255.0'),
        'g0/2':iface('192.0.2.1','255.255.255.252')
      }),
      R2:router({
        'g0/0':iface('192.0.2.2','255.255.255.252'),
        'g0/1':iface('192.0.2.5','255.255.255.252')
      }),
      R3:router({
        'g0/0':iface('192.0.2.6','255.255.255.252'),
        'g0/1':iface('198.51.100.1','255.255.255.0')
      })
    }
  };

  if(id==='pat-recovery'){
    const r=lab.routers.R1;
    r.interfaces['g0/0'].nat='outside';
    r.interfaces['g0/2'].nat='inside';
    r.acl[1]=[
      parseAdvancedACL('access-list 1 permit 10.10.10.0 0.0.0.255').rule
    ];
    r.rule={acl:1,pool:null,interface:'g0/2',overload:true};
    r.saved=config(r);
  }

  if(id==='ospf-area-recovery'){
    for(const [name,r] of Object.entries(lab.routers)){
      r.ospf={
        process:1,
        routerId:null,
        networks:Object.entries(r.interfaces).map(([port,f])=>({
          network:textIP((ip(f.address)&ip(f.mask))>>>0),
          wildcard:textIP((~ip(f.mask))>>>0),
          area:name==='R2'&&port==='g0/0'?1:0
        }))
      };
      r.saved=config(r);
    }
  }

  return lab;
}

function readAddress(tokens,index){
  if(tokens[index]==='any'){
    return [{network:'0.0.0.0',wildcard:'255.255.255.255'},index+1];
  }

  if(tokens[index]==='host'&&validIP(tokens[index+1])){
    return [{
      network:tokens[index+1],
      wildcard:'0.0.0.0'
    },index+2];
  }

  if(validIP(tokens[index])&&validIP(tokens[index+1])){
    return [{
      network:tokens[index],
      wildcard:tokens[index+1]
    },index+2];
  }

  return null;
}

function standard(n){
  return Number.isInteger(n)&&(
    (n>=1&&n<=99)||(n>=1300&&n<=1999)
  );
}

function extended(n){
  return Number.isInteger(n)&&(
    (n>=100&&n<=199)||(n>=2000&&n<=2699)
  );
}

function portNumber(v){
  const names={www:80,http:80,https:443,domain:53,ssh:22};
  const n=Object.hasOwn(names,v)?names[v]:Number(v);

  return Number.isInteger(n)&&n>=1&&n<=65535?n:null;
}

export function parseAdvancedACL(command){
  const t=command.trim().toLowerCase().split(/\s+/);
  const n=Number(t[1]);

  if(t[0]!=='access-list'||!['permit','deny'].includes(t[2])){
    return null;
  }

  const rule={action:t[2],protocol:'ip'};

  if(standard(n)){
    const a=readAddress(t,3);

    if(!a||a[1]!==t.length)return null;

    return {number:n,rule:{...rule,source:a[0]}};
  }

  if(!extended(n)||!['ip','tcp','udp','icmp'].includes(t[3])){
    return null;
  }

  rule.protocol=t[3];

  const source=readAddress(t,4);
  if(!source)return null;

  const dest=readAddress(t,source[1]);
  if(!dest)return null;

  rule.source=source[0];
  rule.destination=dest[0];

  let end=dest[1];

  if(t[end]==='eq'){
    if(!['tcp','udp'].includes(rule.protocol))return null;

    rule.port=portNumber(t[end+1]);
    if(rule.port===null)return null;

    end+=2;
  }

  if(end!==t.length)return null;

  return {number:n,rule};
}

export function evaluateAdvancedACL(rules,packet){
  for(const rule of rules??[]){
    if(rule.protocol!=='ip'&&rule.protocol!==packet.protocol)continue;

    if(!match(packet.src,rule.source.network,rule.source.wildcard)){
      continue;
    }

    if(rule.destination&&!match(
      packet.dst,
      rule.destination.network,
      rule.destination.wildcard
    ))continue;

    if(rule.port!==undefined&&rule.port!==packet.dport)continue;

    return rule.action==='permit';
  }

  return false;
}

function aclPass(r,port,direction,p){
  const number=r.interfaces[port]?.acl[direction];

  return number===undefined||
    evaluateAdvancedACL(r.acl[number],p);
}

function area(r,port){
  const f=r.interfaces[port];

  if(!f?.up||!r.ospf)return null;

  const n=r.ospf.networks.find(n=>
    match(f.address,n.network,n.wildcard)
  );

  return n?.area??null;
}

function edgeActive(lab,link,ospf){
  const [a,pa,b,pb]=link;
  const ra=lab.routers[a],rb=lab.routers[b];
  const ia=ra.interfaces[pa],ib=rb.interfaces[pb];

  if(!ia.up||!ib.up||
    ia.mask!==ib.mask||
    !sameNetwork(ia.address,ib.address,ia.mask)
  )return false;

  if(!ospf)return true;

  const aa=area(ra,pa),ab=area(rb,pb);

  if(aa===null||aa!==ab)return false;

  if(ra.ospf.passive?.includes(pa)||
     rb.ospf.passive?.includes(pb))return false;

  if(ra.ospf.routerId&&
    ra.ospf.routerId===rb.ospf.routerId)return false;

  return true;
}

export function advancedNeighbors(lab,id){
  return links.filter(l=>
    (l[0]===id||l[2]===id)&&edgeActive(lab,l,true)
  ).map(l=>l[0]===id?l[2]:l[0]);
}

function findPath(lab,start,end,ospf){
  const queue=[{id:start,path:[]}];
  const seen=new Set([start]);

  while(queue.length){
    const item=queue.shift();

    if(item.id===end)return item.path;

    for(const link of links){
      if(!edgeActive(lab,link,ospf))continue;

      let edge=null;

      if(link[0]===item.id)edge=link.slice();
      if(link[2]===item.id){
        edge=[link[2],link[3],link[0],link[1]];
      }

      if(!edge||seen.has(edge[2]))continue;

      seen.add(edge[2]);

      queue.push({
        id:edge[2],
        path:[...item.path,edge]
      });
    }
  }

  return null;
}

function routePath(lab,start,end,targetPort,publicReturn=false){
  const target=lab.routers[end].interfaces[targetPort];

  if(!target?.up)return null;

  if(start===end)return [];

  // Public return routes are pre-provisioned by the simulated ISP.
  if(publicReturn)return findPath(lab,start,end,false);

  if(lab.dynamicRouting){
    if(area(lab.routers[end],targetPort)===null)return null;
    return findPath(lab,start,end,true);
  }

  // NAT exercises intentionally have no ISP route to the private LAN.
  if(natLabs.includes(lab.id)&&start==='R3'&&end==='R1'){
    return null;
  }

  return findPath(lab,start,end,false);
}

function translate(lab,packet,inside,outside){
  const r=lab.routers.R1;

  if(r.interfaces[inside]?.nat!=='inside'||
    r.interfaces[outside]?.nat!=='outside'){
    return {ok:true,packet,translation:null};
  }

  const mapped=r.statics[packet.src];

  if(mapped){
    return {
      ok:true,
      packet:{...packet,src:mapped},
      translation:{kind:'static',inside:packet.src,publicIP:mapped,
        originalPort:packet.sport,publicPort:packet.sport}
    };
  }

  const rule=r.rule;

  if(!rule||!evaluateAdvancedACL(r.acl[rule.acl],packet)){
    return {ok:true,packet,translation:null};
  }

  const key=JSON.stringify([
    packet.protocol,packet.src,packet.sport,
    packet.dst,packet.dport
  ]);

  const old=lab.sessions.find(s=>s.key===key);

  if(old)return {
    ok:true,
    packet:{...packet,src:old.publicIP,sport:old.publicPort},
    translation:old
  };

  if(lab.sessions.length>=256){
    return {ok:false,reason:'NAT_TABLE_FULL'};
  }

  let candidates=[];

  if(rule.interface){
    const f=r.interfaces[rule.interface];

    if(!f?.up||f.nat!=='outside'){
      return {ok:false,reason:'NAT_INTERFACE'};
    }

    candidates=[f.address];
  }
  else{
    const pool=r.pools[rule.pool];

    if(!pool)return {ok:false,reason:'NAT_POOL_MISSING'};

    for(let n=ip(pool.start);n<=ip(pool.end);n++){
      candidates.push(textIP(n));
    }
  }

  const reserved=new Set(Object.values(r.statics));

  candidates=candidates.filter(v=>!reserved.has(v));

  let publicIP=null;
  let publicPort=packet.sport;

  if(rule.overload){
    publicIP=candidates[0];

    if(!publicIP)return {ok:false,reason:'NAT_POOL_EXHAUSTED'};

    while(lab.sessions.some(s=>
      s.publicIP===publicIP&&
      s.protocol===packet.protocol&&
      s.publicPort===publicPort
    )){
      publicPort++;

      if(publicPort>65535){
        return {ok:false,reason:'PAT_PORT_EXHAUSTED'};
      }
    }
  }
  else{
    publicIP=lab.sessions.find(s=>s.inside===packet.src)?.publicIP;

    if(!publicIP){
      publicIP=candidates.find(candidate=>
        !lab.sessions.some(s=>s.publicIP===candidate)
      );
    }

    if(!publicIP)return {ok:false,reason:'NAT_POOL_EXHAUSTED'};
  }

  const session={
    key,
    kind:rule.overload?'pat':'dynamic',
    protocol:packet.protocol,
    inside:packet.src,
    publicIP,
    originalPort:packet.sport,
    publicPort
  };

  lab.sessions.push(session);

  return {
    ok:true,
    packet:{...packet,src:publicIP,sport:publicPort},
    translation:session
  };
}

function publicReachable(address){
  return match(address,'203.0.113.0','0.0.0.255')||
    address==='192.0.2.1';
}

export function traceAdvanced(lab,source,options={}){
  const h=hosts[source];

  const protocol=options.protocol??'icmp';
  const dport=options.port??(
    protocol==='icmp'?0:80
  );
  const sport=options.sourcePort??40000;
  const target=options.target??SERVER;

  const result={
    success:false,
    reason:null,
    path:[],
    returnPath:[],
    translation:null
  };

  const fail=(reason,device=null,port=null,direction=null)=>({
    ...result,reason,
    ...(device?{failureAt:{device,port,direction}}:{})
  });

  if(!h||target!==SERVER||
    !['icmp','tcp','udp'].includes(protocol)||
    !Number.isInteger(dport)||dport<0||dport>65535||
    !Number.isInteger(sport)||sport<1||sport>65535){
    return fail('INVALID_PACKET');
  }

  const r1=lab.routers.R1;

  if(!r1.interfaces[h.port].up)return fail('LINK_DOWN');

  let packet={
    src:h.ip,dst:target,protocol,sport,dport
  };

  if(!aclPass(r1,h.port,'in',packet))return fail('ACL','R1',h.port,'in');

  const path=routePath(lab,'R1','R3','g0/1');

  if(path===null)return fail('NO_ROUTE');

  result.path=['R1',...path.map(e=>e[2])];

  for(const [a,pa,b,pb] of path){
    if(a==='R1'){
      const translated=translate(lab,packet,h.port,pa);

      if(!translated.ok)return fail(translated.reason);

      packet=translated.packet;
      result.translation=translated.translation;
    }

    if(!aclPass(lab.routers[a],pa,'out',packet)){
      return fail('ACL',a,pa,'out');
    }
    if(!aclPass(lab.routers[b],pb,'in',packet)){
      return fail('ACL',b,pb,'in');
    }
  }

  if(!aclPass(lab.routers.R3,'g0/1','out',packet)){
    return fail('ACL','R3','g0/1','out');
  }

  const translated=result.translation;

  if(translated&&!publicReachable(translated.publicIP)){
    return fail('NO_PUBLIC_RETURN_ROUTE');
  }

  const reverse=routePath(
    lab,'R3','R1',h.port,Boolean(translated)
  );

  if(reverse===null)return fail('NO_RETURN_ROUTE');

  let reply={
    src:SERVER,
    dst:packet.src,
    protocol,
    sport:packet.dport,
    dport:packet.sport
  };

  if(!aclPass(lab.routers.R3,'g0/1','in',reply)){
    return fail('RETURN_ACL','R3','g0/1','in');
  }

  result.returnPath=['R3',...reverse.map(e=>e[2])];

  for(const [a,pa,b,pb] of reverse){
    if(!aclPass(lab.routers[a],pa,'out',reply)){
      return fail('RETURN_ACL',a,pa,'out');
    }
    if(!aclPass(lab.routers[b],pb,'in',reply)){
      return fail('RETURN_ACL',b,pb,'in');
    }

    if(b==='R1'&&translated){
      if(lab.routers.R1.interfaces[pb].nat!=='outside'){
        return fail('NAT_INTERFACE');
      }

      reply={
        ...reply,
        dst:translated.inside,
        dport:translated.originalPort
      };
    }
  }

  if(reply.dst!==h.ip)return fail('RETURN_TRANSLATION');

  if(!aclPass(r1,h.port,'out',reply)){
    return fail('RETURN_ACL','R1',h.port,'out');
  }

  return {...result,success:true,reason:'OK'};
}

function config(r){
  return JSON.stringify({
    interfaces:r.interfaces,
    acl:r.acl,
    statics:r.statics,
    pools:r.pools,
    rule:r.rule,
    ospf:r.ospf
  });
}

export function advancedPrompt(lab,id){
  const r=lab.routers[id];

  if(!r)return id+'>';

  const suffix={
    user:'>',
    privileged:'#',
    config:'(config)#',
    interface:'(config-if)#',
    ospf:'(config-router)#'
  };

  return id+(suffix[r.mode]??'>');
}

function showRoutes(lab,id){
  const r=lab.routers[id];
  const rows=[];

  for(const [name,f] of Object.entries(r.interfaces)){
    if(f.up)rows.push('C '+f.address+' '+f.mask+' '+name);
  }

  for(const [owner,device] of Object.entries(lab.routers)){
    if(owner===id)continue;

    for(const [port,f] of Object.entries(device.interfaces)){
      const route=routePath(lab,id,owner,port);

      if(!route?.length)continue;

      const network=textIP((ip(f.address)&ip(f.mask))>>>0);

      if(Object.values(r.interfaces).some(local=>local.up&&
        sameNetwork(local.address,f.address,f.mask)
      ))continue;

      rows.push((lab.dynamicRouting?'O ':'S ')+
        network+' '+f.mask+' via '+route[0][2]);
    }
  }

  return [...new Set(rows)].join('\n')||'No routes';
}

function packetOutput(result){
  const rows=[
    result.success?'SUCCESS: Reply received':'FAILED: '+result.reason
  ];

  if(result.failureAt){
    const f=result.failureAt;
    rows.push('Drop: '+f.device+' '+f.port+' '+f.direction);
  }

  if(result.path.length)rows.push('Path: '+result.path.join(' -> '));

  if(result.translation){
    rows.push(
      'NAT: '+result.translation.inside+' -> '+
      result.translation.publicIP+':'+result.translation.publicPort
    );
  }

  if(result.returnPath.length){
    rows.push('Return: '+result.returnPath.join(' -> '));
  }

  return rows.join('\n');
}

export function executeAdvanced(lab,id,input){
  if(typeof input!=='string'||input.length>512){
    return '% Invalid command';
  }

  const raw=input.trim().toLowerCase().replace(/\s+/g,' ');

  if(!raw)return '';

  const t=raw.split(' ');
  const r=lab.routers[id];

  if(!r){
    if(!Object.hasOwn(hosts,id))return '% Unknown device';

    if(raw==='?'){
      return 'ping 198.51.100.10\n'+
        'tcp 198.51.100.10 80\n'+
        'tcp 198.51.100.10 443\n'+
        'udp 198.51.100.10 53\nipconfig';
    }

    if(raw==='ipconfig')return hosts[id].ip+' /24';

    if(t[0]==='ping'&&t.length===2){
      return packetOutput(traceAdvanced(lab,id,{target:t[1]}));
    }

    if(['tcp','udp'].includes(t[0])&&t.length===3){
      const port=portNumber(t[2]);

      if(port===null)return '% Invalid port';

      return packetOutput(traceAdvanced(lab,id,{
        target:t[1],protocol:t[0],port
      }));
    }

    return '% Invalid PC command';
  }

  if(raw==='?'){
    return ({
      user:'enable',
      privileged:'configure terminal | show ip route | show access-lists | show ip nat translations | show ip ospf neighbor | show ip ospf interface | show running-config | write memory | clear ip nat translation *',
      config:'interface g0/0 | access-list NUMBER permit/deny ... | ip nat pool NAME START END netmask MASK | ip nat inside source static LOCAL GLOBAL | ip nat inside source list NUMBER pool NAME [overload] | router ospf ID | end',
      interface:'ip access-group NUMBER in/out | ip nat inside/outside | shutdown | no shutdown | exit | end',
      ospf:'network IP WILDCARD area AREA | router-id IP | passive-interface PORT | no passive-interface PORT | exit | end'
    })[r.mode];
  }

  if(['enable','en'].includes(raw)&&r.mode==='user'){
    r.mode='privileged';return 'OK';
  }

  if(['configure terminal','conf t'].includes(raw)&&
    r.mode==='privileged'){
    r.mode='config';return 'OK';
  }

  if(raw==='end'&&['config','interface','ospf'].includes(r.mode)){
    r.mode='privileged';r.current=null;return 'OK';
  }

  if(raw==='exit'){
    if(['interface','ospf'].includes(r.mode)){
      r.mode='config';r.current=null;
    }
    else if(r.mode==='config')r.mode='privileged';
    else if(r.mode==='privileged')r.mode='user';

    return 'OK';
  }

  const command=raw.replace(/^do /,'');

  const canShow=['user','privileged'].includes(r.mode)||
    raw.startsWith('do ');

  if(canShow){
    if(command==='show ip route'||command==='sh ip route'){
      return showRoutes(lab,id);
    }

    if(command==='show access-lists'||command==='show ip access-lists'){
      return JSON.stringify(r.acl,null,2);
    }

    if(command==='show ip ospf neighbor'){
      return advancedNeighbors(lab,id).join('\n')||'No neighbors';
    }

    if(command==='show ip ospf interface'){
      if(!r.ospf)return 'OSPF not configured';

      return Object.keys(r.interfaces).map(port=>{
        const a=area(r,port);
        const passive=r.ospf.passive?.includes(port);

        return port+' Area '+(a??'unassigned')+
          ' '+(passive?'PASSIVE':'ACTIVE');
      }).join('\n');
    }

    if(command==='show ip nat translations'){
      return JSON.stringify({
        static:r.statics,
        sessions:id==='R1'?lab.sessions:[]
      },null,2);
    }

    if(command==='show ip nat statistics'){
      return 'Dynamic translations: '+(
        id==='R1'?lab.sessions.length:0
      );
    }

    if(command==='show ip interface brief'){
      return Object.entries(r.interfaces).map(([name,f])=>
        name+' '+f.address+' '+(f.up?'up':'down')
      ).join('\n');
    }

    if(command==='show running-config'&&r.mode!=='user'){
      return JSON.stringify(JSON.parse(config(r)),null,2);
    }
  }

  if(r.mode==='privileged'){
    if(['wr','write','write memory','copy running-config startup-config']
      .includes(raw)){
      r.saved=config(r);return '[OK] Configuration saved';
    }

    if(raw==='clear ip nat translation *'&&id==='R1'){
      lab.sessions=[];return 'Translations cleared';
    }
  }

  if(r.mode==='config'){
    if(['interface','int'].includes(t[0])&&t.length===2){
      const name=t[1].replace(/^gigabitethernet/,'g');

      if(!Object.hasOwn(r.interfaces,name))return '% Unknown interface';

      r.current=name;r.mode='interface';return 'OK';
    }

    if(t[0]==='access-list'){
      const parsed=parseAdvancedACL(raw);

      if(!parsed)return '% Invalid ACL';

      const rules=r.acl[parsed.number]??=[];

      if(rules.length>=100)return '% ACL capacity reached';

      if(!rules.some(x=>JSON.stringify(x)===JSON.stringify(parsed.rule))){
        rules.push(parsed.rule);
        if(id==='R1')lab.sessions=[];
      }

      return 'OK';
    }

    if(t[0]==='no'&&t[1]==='access-list'&&t.length===3){
      if(!standard(Number(t[2]))&&!extended(Number(t[2]))){
        return '% Invalid ACL number';
      }

      delete r.acl[t[2]];
      if(id==='R1')lab.sessions=[];
      return 'OK';
    }

    if(t[0]==='router'&&t[1]==='ospf'&&t.length===3){
      const process=Number(t[2]);

      if(!Number.isInteger(process)||process<1||process>65535){
        return '% Invalid OSPF process';
      }

      if(r.ospf&&r.ospf.process!==process){
        return '% Only one OSPF process supported';
      }

      r.ospf??={process,routerId:null,networks:[]};
      r.mode='ospf';return 'OK';
    }

    if(raw==='no router ospf '+r.ospf?.process&&r.ospf){
      r.ospf=null;return 'OK';
    }

    if(id==='R1'){
      if(t.slice(0,3).join(' ')==='ip nat pool'&&
        t.length===8&&t[6]==='netmask'){
        const [, , ,name,start,end, ,mask]=t;

        if(!/^[a-z][a-z0-9_-]{0,31}$/.test(name)||
          !validIP(start)||!validIP(end)||!maskValid(mask)||
          ip(end)<ip(start)||ip(end)-ip(start)>63||
          !sameNetwork(start,end,mask)){
          return '% Invalid NAT pool';
        }

        r.pools[name]={start,end,mask};
        lab.sessions=[];return 'OK';
      }

      if(t.slice(0,5).join(' ')==='ip nat inside source static'&&
        t.length===7){
        const local=t[5],global=t[6];

        if(!validIP(local)||!validIP(global))return '% Invalid IP address';

        if(Object.entries(r.statics).some(([k,v])=>
          k!==local&&v===global
        ))return '% Duplicate static NAT address';

        r.statics[local]=global;
        lab.sessions=[];return 'OK';
      }

      if(t.slice(0,5).join(' ')==='ip nat inside source list'){
        const n=Number(t[5]);

        if(!standard(n)||!['pool','interface'].includes(t[6])||
          !t[7]||t.length<8||t.length>9||
          (t.length===9&&t[8]!=='overload')){
          return '% Invalid NAT rule';
        }

        if(t[6]==='interface'&&(
          !Object.hasOwn(r.interfaces,t[7])||t[8]!=='overload'
        ))return '% Invalid PAT interface';

        if(t[6]==='pool'&&!Object.hasOwn(r.pools,t[7])){
          return '% NAT pool not found';
        }

        r.rule={
          acl:n,
          pool:t[6]==='pool'?t[7]:null,
          interface:t[6]==='interface'?t[7]:null,
          overload:t[8]==='overload'
        };

        lab.sessions=[];return 'OK';
      }

      if(t.slice(0,6).join(' ')==='no ip nat inside source static'&&
        t.length===8&&r.statics[t[6]]===t[7]){
        delete r.statics[t[6]];
        lab.sessions=[];return 'OK';
      }

      if(t.slice(0,6).join(' ')==='no ip nat inside source list'&&
        r.rule&&Number(t[6])===r.rule.acl&&
        t[7]===(r.rule.pool?'pool':'interface')&&
        t[8]===(r.rule.pool??r.rule.interface)&&
        t.length===(r.rule.overload?10:9)&&
        (!r.rule.overload||t[9]==='overload')){
        r.rule=null;lab.sessions=[];return 'OK';
      }

      if(t.slice(0,4).join(' ')==='no ip nat pool'&&t.length===5){
        if(r.rule?.pool===t[4])return '% Pool is in use';

        delete r.pools[t[4]];
        lab.sessions=[];return 'OK';
      }
    }
  }

  if(r.mode==='interface'){
    const f=r.interfaces[r.current];

    if(['shutdown','shut','no shutdown','no shut'].includes(raw)){
      f.up=raw.startsWith('no ');
      return 'OK';
    }

    if(['ip nat inside','ip nat outside'].includes(raw)&&id==='R1'){
      f.nat=t[2];lab.sessions=[];return 'OK';
    }

    if(raw==='no ip nat inside'||raw==='no ip nat outside'){
      if(f.nat===t[3])f.nat=null;
      lab.sessions=[];return 'OK';
    }

    if(t[0]==='ip'&&t[1]==='access-group'&&t.length===4){
      const n=Number(t[2]);

      if((!standard(n)&&!extended(n))||
        !['in','out'].includes(t[3])){
        return '% Invalid access group';
      }

      f.acl[t[3]]=n;return 'OK';
    }

    if(t.slice(0,3).join(' ')==='no ip access-group'&&t.length===5){
      if(f.acl[t[4]]===Number(t[3]))delete f.acl[t[4]];
      return 'OK';
    }
  }

  if(r.mode==='ospf'){
    if(t[0]==='router-id'&&t.length===2&&validIP(t[1])){
      r.ospf.routerId=t[1];return 'OK';
    }

    const removing=t[0]==='no';
    const p=removing?t.slice(1):t;

    if(p[0]==='passive-interface'&&p.length===2){
      const port=p[1].replace(/^gigabitethernet/,'g');

      if(!Object.hasOwn(r.interfaces,port)){
        return '% Unknown interface';
      }

      if(removing){
        if(r.ospf.passive){
          r.ospf.passive=r.ospf.passive.filter(x=>x!==port);
        }
      }else{
        r.ospf.passive??=[];
        if(!r.ospf.passive.includes(port))r.ospf.passive.push(port);
      }

      return 'OK';
    }

    if(p[0]==='network'&&p.length===5&&p[3]==='area'){
      const a=Number(p[4]);

      if(!validIP(p[1])||!validIP(p[2])||
        !Number.isInteger(a)||a<0||a>4294967295){
        return '% Invalid OSPF network';
      }

      const n={network:p[1],wildcard:p[2],area:a};

      const same=x=>JSON.stringify(x)===JSON.stringify(n);

      if(removing){
        r.ospf.networks=r.ospf.networks.filter(x=>!same(x));
      }
      else if(!r.ospf.networks.some(same)){
        if(r.ospf.networks.length>=32)return '% Too many networks';

        r.ospf.networks.push(n);
      }

      return 'OK';
    }
  }

  return '% Invalid command or incorrect mode';
}

export function evaluateAdvancedLab(lab){
  if(!COMPLETE_ADVANCED_LABS.some(x=>x.id===lab?.id)){
    return {checks:[{label:'Unknown lab',ok:false}],success:false};
  }
  // Grading never modifies the player's running lab.
  const work=clone(lab);
  work.sessions=[];

  const packet=(source,protocol='icmp',port=0)=>
    traceAdvanced(work,source,{protocol,port});

  const checks=[];

  function add(label,ok){
    checks.push({label,ok:Boolean(ok)});
  }

  const denied=r=>!r.success&&r.reason==='ACL';

  if(lab.id==='egress-acl'){
    const blocked=packet('PC-G','tcp',443);

    add('Guest HTTPS blocked',denied(blocked)&&
      blocked.failureAt?.device==='R3'&&
      blocked.failureAt?.port==='g0/1'&&
      blocked.failureAt?.direction==='out');

    add('Guest HTTP permitted',packet('PC-G','tcp',80).success);
    add('Guest ICMP permitted',packet('PC-G').success);
    add('Other HTTPS permitted',
      ['PC-A','PC-B','PC-C'].every(h=>packet(h,'tcp',443).success));
    add('Extended outbound ACL',
      extended(work.routers.R3.interfaces['g0/1'].acl.out));
  }

  if(lab.id==='pat-recovery'){
    const r=work.routers.R1;

    add('Correct NAT roles',
      r.interfaces['g0/0'].nat==='inside'&&
      r.interfaces['g0/2'].nat==='outside');

    add('Interface PAT rule',
      r.rule?.interface==='g0/2'&&r.rule.overload===true);
  }

  if(lab.id==='standard-acl'){
    add('PC-A blocked',denied(packet('PC-A')));
    add('PC-A TCP blocked',denied(packet('PC-A','tcp',443)));
    add('PC-B permitted',packet('PC-B').success);
    add('PC-C permitted',packet('PC-C').success);
    add('Guest permitted',packet('PC-G').success);
    add('Standard inbound ACL',
      standard(work.routers.R1.interfaces['g0/0'].acl.in));
  }

  if(['extended-acl','integrated'].includes(lab.id)){
    add('PC-A HTTP blocked',denied(packet('PC-A','tcp',80)));
    add('PC-A HTTPS permitted',packet('PC-A','tcp',443).success);
    add('PC-A ICMP permitted',packet('PC-A').success);
    add('PC-A UDP permitted',packet('PC-A','udp',53).success);
    add('PC-B HTTP permitted',packet('PC-B','tcp',80).success);
    add('Extended inbound ACL',
      extended(work.routers.R1.interfaces['g0/0'].acl.in));
  }

  if(lab.id==='static-nat'){
    const a=packet('PC-A');

    add('Static translation',a.success&&
      a.translation?.kind==='static'&&
      a.translation.publicIP==='203.0.113.10');

    add('Unmapped PC cannot reach ISP',!packet('PC-B').success);
  }

  if(lab.id==='dynamic-nat'){
    const a=packet('PC-A','tcp',443);
    const b=packet('PC-B','tcp',443);
    const c=packet('PC-C','tcp',443);

    const pool=['203.0.113.10','203.0.113.11'];

    add('Dynamic address allocation',a.success&&b.success&&
      a.translation?.kind==='dynamic'&&
      b.translation?.kind==='dynamic'&&
      pool.includes(a.translation.publicIP)&&
      pool.includes(b.translation.publicIP));

    add('No address collision',
      a.translation?.publicIP!==b.translation?.publicIP);

    add('Pool exhaustion',!c.success&&c.reason==='NAT_POOL_EXHAUSTED');

    work.sessions=[];

    add('Released addresses reusable',packet('PC-C').success);
  }

  if(['pat','integrated','pat-recovery'].includes(lab.id)){
    work.sessions=[];

    const a=packet('PC-A','tcp',443);
    const b=packet('PC-B','tcp',443);
    const c=packet('PC-C','tcp',443);

    add('Three successful PAT sessions',
      [a,b,c].every(x=>x.success&&x.translation?.kind==='pat'));

    add('One public IP',
      new Set([a,b,c].map(x=>x.translation?.publicIP)).size===1&&
      ['203.0.113.10','192.0.2.1'].includes(a.translation?.publicIP));

    add('Distinct translated ports',
      new Set([a,b,c].map(x=>x.translation?.publicPort)).size===3);
  }

  if(['ospf','integrated','ospf-area-recovery','ospf-passive'].includes(lab.id)){
    add('OSPF neighbors established',
      advancedNeighbors(work,'R1').includes('R2')&&
      advancedNeighbors(work,'R2').includes('R3'));

    add('All networks in Area 0',
      Object.values(work.routers).every(r=>
        Object.keys(r.interfaces).every(p=>area(r,p)===0)
      ));

    const p=packet('PC-B');

    add('End-to-end routing',p.success&&
      p.path.join(',')==='R1,R2,R3');

    if(['ospf','ospf-area-recovery','ospf-passive'].includes(lab.id)){
      add('Guest network reachable',packet('PC-G').success);
    }
  }

  if(lab.id==='ospf-passive'){
    add('LAN passive interfaces',
      work.routers.R1.ospf?.passive?.includes('g0/0')&&
      work.routers.R1.ospf?.passive?.includes('g0/1')&&
      work.routers.R3.ospf?.passive?.includes('g0/1'));
  }

  const required=lab.dynamicRouting?['R1','R2','R3']:
    lab.id==='egress-acl'?['R3']:['R1'];

  add('Configuration saved',required.every(id=>
    lab.routers[id].saved===config(lab.routers[id])
  ));

  return {
    checks,
    success:checks.every(x=>x.ok)
  };
}

export const ADVANCED_STORAGE_KEY='kanet-advanced-network-v1';

export function createAdvancedProgress(storage){
  function snapshot(){
    try{
      const data=JSON.parse(
        storage.getItem(ADVANCED_STORAGE_KEY)??'{}'
      );

      return Object.fromEntries(
        COMPLETE_ADVANCED_LABS.filter(x=>data?.[x.id]===true)
          .map(x=>[x.id,true])
      );
    }
    catch{return {};}
  }

  function complete(lab){
    if(!evaluateAdvancedLab(lab).success)return false;

    try{
      const data=snapshot();

      data[lab.id]=true;

      storage.setItem(ADVANCED_STORAGE_KEY,JSON.stringify(data));

      return true;
    }
    catch{return false;}
  }

  return {snapshot,complete};
}
