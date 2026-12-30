const MASK='255.255.255.0';

export const SWITCHING_LABS=Object.freeze([
  {
    id:'vlan-create',
    title:'스위치 VLAN 생성',
    task:'S2에 누락된 VLAN 10을 생성하고 설정을 저장하세요.'
  },
  {
    id:'access',
    title:'Access 포트 복구',
    task:'PC-A를 VLAN 10에 연결하고 PC-C와 통신을 복구하세요.'
  },
  {
    id:'trunk',
    title:'Trunk 허용 VLAN 복구',
    task:'S1과 S2 사이에서 VLAN 10과 VLAN 20이 모두 전달되도록 설정하세요.'
  },
  {
    id:'isolation',
    title:'VLAN 분리 구성',
    task:'PC-B를 VLAN 20으로 이동하고 VLAN 간 분리를 검증하세요.'
  },
  {
    id:'inter-vlan',
    title:'Router-on-a-Stick',
    task:'R1의 g0/0을 활성화하고 VLAN 10과 VLAN 20의 서브인터페이스 및 게이트웨이를 구성하세요.'
  },
  {
    id:'dhcp',
    title:'DHCP 서버 구성',
    task:'R1에서 VLAN 20 DHCP 풀을 구성하고 PC-D에 IP 주소를 자동 할당하세요.'
  }
].map(Object.freeze));

const clone=value=>JSON.parse(JSON.stringify(value));

function access(vlan){
  return {mode:'access',vlan,allowed:[],up:true};
}

function trunk(){
  return {mode:'trunk',vlan:1,allowed:[10,20],up:true};
}

function makeSwitch(routerLink=false){
  const ports={
    'fa0/1':access(10),
    'fa0/2':access(20),
    'gi0/1':trunk()
  };

  if(routerLink)ports['gi0/2']=trunk();

  return {
    vlans:{1:'default',10:'STAFF',20:'SERVER'},
    ports,
    saved:false,
    startup:null
  };
}

function subinterface(vlan){
  return {
    vlan,
    ip:vlan===10?'10.10.10.1':'10.20.20.1',
    mask:MASK,
    up:true
  };
}

export function makeSwitchingLab(id){
  if(!SWITCHING_LABS.some(l=>l.id===id))
    throw Error('Unknown switching lab');

  const lab={
    id,
    switches:{
      S1:makeSwitch(true),
      S2:makeSwitch()
    },
    router:{
      up:false,
      sub:{},
      pools:{},
      excluded:[],
      saved:false,
      startup:null
    },
    hosts:{
      'PC-A':{
        switch:'S1',port:'fa0/1',
        ip:'10.10.10.10',
        mask:MASK,gateway:'10.10.10.1'
      },
      'PC-B':{
        switch:'S1',port:'fa0/2',
        ip:'10.20.20.10',
        mask:MASK,gateway:'10.20.20.1'
      },
      'PC-C':{
        switch:'S2',port:'fa0/1',
        ip:'10.10.10.11',
        mask:MASK,gateway:'10.10.10.1'
      },
      'PC-D':{
        switch:'S2',port:'fa0/2',
        ip:'10.20.20.11',
        mask:MASK,gateway:'10.20.20.1'
      }
    },
    required:['S1','S2'],
    sessions:{}
  };

  for(const device of ['S1','S2','R1']){
    lab.sessions[device]={mode:'user',target:null};
  }

  switch(id){
    case 'vlan-create':
      delete lab.switches.S2.vlans[10];
      lab.required=['S2'];
      break;

    case 'access':
      lab.switches.S1.ports['fa0/1'].vlan=1;
      lab.required=['S1'];
      break;

    case 'trunk':
      lab.switches.S2.ports['gi0/1'].allowed=[20];
      lab.required=['S2'];
      break;

    case 'isolation':
      lab.switches.S1.ports['fa0/2'].vlan=10;
      lab.required=['S1'];
      break;

    case 'inter-vlan':
      lab.required=['R1'];
      break;

    case 'dhcp':
      lab.router.up=true;
      lab.router.sub={
        10:subinterface(10),
        20:subinterface(20)
      };

      lab.hosts['PC-D'].ip=null;
      lab.hosts['PC-D'].gateway=null;
      lab.hosts['PC-D'].dhcp=true;
      lab.required=['R1'];
      break;
  }

  return lab;
}

function ipv4(value){
  const p=String(value).split('.');

  if(p.length!==4||
     p.some(n=>!/^\d{1,3}$/.test(n)||Number(n)>255))
    return null;

  return p.reduce((a,n)=>a*256+Number(n),0);
}

function sameSubnet(a,b){
  const x=ipv4(a);
  const y=ipv4(b);

  return x!==null&&y!==null&&
    Math.floor(x/256)===Math.floor(y/256);
}

function hostVlan(lab,id){
  const host=lab.hosts[id];

  if(!host)return null;

  const sw=lab.switches[host.switch];
  const p=sw.ports[host.port];

  return p.up&&p.mode==='access'&&
    Object.hasOwn(sw.vlans,p.vlan)
    ?p.vlan:null;
}

function trunkPass(lab,id,port,vlan){
  const sw=lab.switches[id];
  const p=sw.ports[port];

  return Boolean(
    p?.up&&p.mode==='trunk'&&
    p.allowed.includes(vlan)&&
    Object.hasOwn(sw.vlans,vlan)
  );
}

function layer2(lab,from,to,vlan){
  if(from===to)return true;

  return trunkPass(lab,'S1','gi0/1',vlan)&&
    trunkPass(lab,'S2','gi0/1',vlan);
}

function routerPath(lab,host,vlan){
  return trunkPass(lab,'S1','gi0/2',vlan)&&
    layer2(lab,host.switch,'S1',vlan);
}

function gatewayReady(lab,host,vlan){
  const sub=Object.values(lab.router.sub)
    .find(p=>p.vlan===vlan);

  return Boolean(
    lab.router.up&&sub?.up&&
    sub.ip===host.gateway&&
    sub.mask===MASK&&
    sameSubnet(host.ip,sub.ip)&&
    routerPath(lab,host,vlan)
  );
}

export function switchingPing(lab,source,target){
  const a=lab.hosts[source];

  const b=lab.hosts[target]??
    Object.values(lab.hosts).find(h=>h.ip===target);

  if(!a?.ip||!b?.ip)return false;
  if(a===b)return true;

  const bId=Object.keys(lab.hosts)
    .find(id=>lab.hosts[id]===b);

  const va=hostVlan(lab,source);
  const vb=hostVlan(lab,bId);

  if(va===null||vb===null)return false;

  if(va===vb){
    return sameSubnet(a.ip,b.ip)&&
      layer2(lab,a.switch,b.switch,va);
  }

  if(sameSubnet(a.ip,b.ip))return false;

  return gatewayReady(lab,a,va)&&
    gatewayReady(lab,b,vb);
}

export function renewDHCP(lab,id){
  const host=lab.hosts[id];

  if(!host?.dhcp)return false;

  const vlan=hostVlan(lab,id);

  const sub=Object.values(lab.router.sub)
    .find(p=>p.vlan===vlan);

  if(!lab.router.up||!sub?.up||
     !routerPath(lab,host,vlan))return false;

  const pool=Object.values(lab.router.pools)
    .find(p=>p.mask===MASK&&
      sameSubnet(sub.ip,p.network)&&
      p.gateway===sub.ip
    );

  if(!pool)return false;

  const base=pool.network.split('.')
    .slice(0,3).join('.');

  for(let i=100;i<=199;i++){
    const candidate=base+'.'+i;
    const number=ipv4(candidate);

    if(candidate===sub.ip)continue;

    if(lab.router.excluded.some(r=>
      number>=r.start&&number<=r.end
    ))continue;

    if(Object.values(lab.hosts).some(h=>
      h!==host&&h.ip===candidate
    ))continue;

    host.ip=candidate;
    host.mask=MASK;
    host.gateway=pool.gateway;

    return true;
  }

  return false;
}

export function evaluateSwitchingLab(lab){
  const known=SWITCHING_LABS.some(l=>l.id===lab.id);

  if(!known)return {success:false};

  const vlanOK=
    hostVlan(lab,'PC-A')===10&&
    hostVlan(lab,'PC-C')===10&&
    hostVlan(lab,'PC-B')===20&&
    hostVlan(lab,'PC-D')===20;

  const sameVlan=
    switchingPing(lab,'PC-A','PC-C')&&
    switchingPing(lab,'PC-B','PC-D');

  const routed=['inter-vlan','dhcp'].includes(lab.id);

  const interVlan=switchingPing(lab,'PC-A','PC-B');

  const routingOK=routed
    ?interVlan&&switchingPing(lab,'PC-C','PC-D')
    :!interVlan;

  const dhcpOK=lab.id!=='dhcp'||Boolean(
    lab.hosts['PC-D'].ip&&
    lab.hosts['PC-D'].gateway==='10.20.20.1'&&
    Object.values(lab.router.pools).some(p=>
      p.network==='10.20.20.0'&&p.mask===MASK&&
      p.gateway==='10.20.20.1'
    )
  );

  const saved=lab.required.every(id=>
    id==='R1'
      ?lab.router.saved
      :lab.switches[id].saved
  );

  return {
    vlanOK,sameVlan,routingOK,dhcpOK,saved,
    success:vlanOK&&sameVlan&&routingOK&&dhcpOK&&saved
  };
}

function deviceState(lab,id){
  return id==='R1'?lab.router:lab.switches[id];
}

function configOf(device){
  const data=clone(device);

  delete data.startup;
  delete data.saved;

  return data;
}

export function switchingPrompt(lab,id){
  if(lab.hosts[id])return id+'>';

  const mode=lab.sessions[id]?.mode;

  const suffix={
    user:'>',
    priv:'#',
    config:'(config)#',
    vlan:'(config-vlan)#',
    interface:'(config-if)#',
    pool:'(dhcp-config)#'
  };

  return id+(suffix[mode]??'>');
}

export function executeSwitching(lab,id,input){
  const command=String(input).trim().toLowerCase();

  const t=command.split(/\s+/);

  const changed=()=>{
    device.saved=false;
    return 'OK';
  };

  if(lab.hosts[id]){
    const host=lab.hosts[id];

    if(command==='ipconfig'){
      return 'IP: '+(host.ip??'Unassigned')+
        '\nMask: '+host.mask+
        '\nGateway: '+(host.gateway??'Unassigned');
    }

    if(command==='ipconfig /renew'){
      return renewDHCP(lab,id)
        ?'DHCP assigned: '+host.ip
        :'DHCP request failed';
    }

    if(t[0]==='ping'&&t[1]){
      return switchingPing(lab,id,t[1])
        ?'Ping successful (4/4)'
        :'Request timed out';
    }

    return 'Supported: ipconfig, ipconfig /renew, ping <IP>';
  }

  const device=deviceState(lab,id);
  const s=lab.sessions[id];

  if(!device||!s)return 'Unknown device';

  if(command==='?'){
    return id==='R1'
      ?'enable, conf t, interface g0/0, interface g0/0.10, encapsulation dot1q, ip address, ip dhcp pool, network, default-router, show, wr'
      :'enable, conf t, vlan, interface, switchport mode, switchport access vlan, switchport trunk allowed vlan, show, wr';
  }

  if(['enable','en'].includes(command)&&s.mode==='user'){
    s.mode='priv';
    return 'OK';
  }

  if(command==='end'&&s.mode!=='user'){
    s.mode='priv';
    s.target=null;
    return 'OK';
  }

  if(command==='exit'){
    if(s.mode==='priv')s.mode='user';
    else if(s.mode==='config')s.mode='priv';
    else if(s.mode!=='user')s.mode='config';

    s.target=null;
    return 'OK';
  }

  if(s.mode==='priv'&&
     ['conf t','configure terminal'].includes(command)){
    s.mode='config';
    return 'OK';
  }

  if(s.mode==='priv'&&[
    'wr','write memory',
    'copy running-config startup-config',
    'copy run start'
  ].includes(command)){
    device.startup=configOf(device);
    device.saved=true;
    return '[OK] Configuration saved';
  }

  if(s.mode==='priv'&&
     /^(show|sh) /.test(command)){

    const query=command.replace(/^sh /,'show ');

    if(query==='show running-config'){
      return JSON.stringify(configOf(device),null,2);
    }

    if(query==='show startup-config'){
      return JSON.stringify(device.startup,null,2);
    }

    if(id!=='R1'&&query==='show vlan brief'){
      return Object.entries(device.vlans).map(([v,name])=>
        v+' '+name+' '+Object.entries(device.ports)
          .filter(([,p])=>p.mode==='access'&&p.vlan===Number(v))
          .map(([name])=>name).join(', ')
      ).join('\n');
    }

    if(id!=='R1'&&query==='show interfaces trunk'){
      return Object.entries(device.ports)
        .filter(([,p])=>p.mode==='trunk')
        .map(([name,p])=>name+' allowed '+p.allowed.join(','))
        .join('\n');
    }

    if(id==='R1'&&query==='show ip interface brief'){
      return ['g0/0 '+(device.up?'up':'down'),
        ...Object.entries(device.sub).map(([n,p])=>
          'g0/0.'+n+' '+(p.ip??'unassigned')+
          ' '+(p.up?'up':'down')
        )].join('\n');
    }

    if(id==='R1'&&query==='show ip dhcp pool'){
      return JSON.stringify(device.pools,null,2);
    }

    if(id==='R1'&&query==='show ip dhcp binding'){
      return Object.entries(lab.hosts)
        .filter(([,h])=>h.dhcp&&h.ip)
        .map(([name,h])=>name+' '+h.ip)
        .join('\n')||'No bindings';
    }

    return '% Unsupported show command';
  }

  if(s.mode==='config'){
    if(id!=='R1'&&t[0]==='vlan'){
      const v=Number(t[1]);

      if(!Number.isInteger(v)||v<1||v>4094)
        return '% Invalid VLAN';

      device.vlans[v]??='VLAN'+v;

      s.mode='vlan';
      s.target=v;

      return changed();
    }

    if(['interface','int'].includes(t[0])){
      const port=t[1]??'';

      if(id==='R1'){
        if(port==='g0/0'){
          s.target=port;
          s.mode='interface';
          return 'OK';
        }

        const match=/^g0\/0\.(\d+)$/.exec(port);
        const n=Number(match?.[1]);

        if(!match||n<1||n>4094)return '% Invalid interface';

        device.sub[n]??={
          vlan:null,ip:null,mask:null,up:true
        };

        s.target=n;
      }else{
        if(!Object.hasOwn(device.ports,port))
          return '% Interface not found';

        s.target=port;
      }

      s.mode='interface';

      return changed();
    }

    if(id==='R1'&&t[0]==='ip'&&t[1]==='dhcp'){
      if(t[2]==='pool'&&/^[a-z0-9_-]+$/.test(t[3]??'')){
        device.pools[t[3]]??={
          network:null,mask:null,gateway:null
        };

        s.target=t[3];
        s.mode='pool';

        return changed();
      }

      if(t[2]==='excluded-address'){
        const start=ipv4(t[3]);
        const end=ipv4(t[4]??t[3]);

        if(start===null||end===null||end<start)
          return '% Invalid address range';

        device.excluded.push({start,end});

        return changed();
      }
    }
  }

  if(s.mode==='vlan'&&t[0]==='name'&&t[1]){
    device.vlans[s.target]=t.slice(1).join(' ').toUpperCase();
    return changed();
  }

  if(s.mode==='interface'){
    if(id==='R1'){

      const p=s.target==='g0/0'
        ?null:device.sub[s.target];

      if(['no shutdown','no shut','shutdown'].includes(command)){
        const up=command!=='shutdown';

        if(p)p.up=up;
        else device.up=up;

        return changed();
      }

      if(p&&t[0]==='encapsulation'&&t[1]==='dot1q'){
        const vlan=Number(t[2]);

        if(!Number.isInteger(vlan)||vlan<1||vlan>4094)
          return '% Invalid VLAN';

        p.vlan=vlan;
        return changed();
      }

      if(p&&t[0]==='ip'&&t[1]==='address'){
        if(ipv4(t[2])===null||t[3]!==MASK)
          return '% This lab requires a valid /24 address';

        p.ip=t[2];
        p.mask=t[3];
        return changed();
      }

    }else{
      const p=device.ports[s.target];

      if(['no shutdown','no shut','shutdown'].includes(command)){
        p.up=command!=='shutdown';
        return changed();
      }

      if(['switchport','sw'].includes(t[0])){

        if(t[1]==='mode'&&['access','trunk'].includes(t[2])){
          p.mode=t[2];
          return changed();
        }

        if(t[1]==='access'&&t[2]==='vlan'){
          const v=Number(t[3]);

          if(!Object.hasOwn(device.vlans,v))
            return '% VLAN does not exist';

          p.vlan=v;
          return changed();
        }

        if(t[1]==='trunk'&&t[2]==='allowed'&&t[3]==='vlan'){
          const list=(t[4]??'').split(',').map(Number);

          if(!list.length||list.some(v=>
            !Number.isInteger(v)||v<1||v>4094
          ))return '% Invalid VLAN list';

          p.allowed=[...new Set(list)];
          return changed();
        }
      }
    }
  }

  if(id==='R1'&&s.mode==='pool'){
    const pool=device.pools[s.target];

    if(t[0]==='network'&&
       ipv4(t[1])!==null&&t[2]===MASK&&
       Number(t[1].split('.')[3])===0){

      pool.network=t[1];
      pool.mask=t[2];

      return changed();
    }

    if(t[0]==='default-router'&&ipv4(t[1])!==null){
      pool.gateway=t[1];
      return changed();
    }
  }

  return '% Invalid or unsupported command';
}

export function isValidSwitchingState(state){
  return Boolean(
    state&&typeof state==='object'&&
    !Array.isArray(state)&&
    state.completed&&typeof state.completed==='object'&&
    !Array.isArray(state.completed)&&
    Object.entries(state.completed).every(([id,at])=>
      SWITCHING_LABS.some(l=>l.id===id)&&
      Number.isSafeInteger(at)&&at>=0
    )
  );
}