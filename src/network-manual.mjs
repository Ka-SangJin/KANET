const definitions = [
  ['enable','en','basic','사용자 EXEC','특권 EXEC 모드로 진입','Router> enable'],
  ['disable','dis','basic','특권 EXEC','사용자 EXEC 모드로 복귀','Router# disable'],
  ['configure terminal','conf t','basic','특권 EXEC','전역 설정 모드로 진입','Router# configure terminal'],
  ['exit','ex','basic','설정 모드','이전 설정 모드로 복귀','Router(config-if)# exit'],
  ['end','end','basic','설정 모드','특권 EXEC 모드로 복귀','Router(config)# end'],
  ['hostname','host','basic','전역 설정','장비 이름 변경','Router(config)# hostname R1'],
  ['show running-config','sh run','show','특권 EXEC','현재 실행 중인 설정 확인','Router# show running-config'],
  ['show startup-config','sh start','show','특권 EXEC','저장된 시작 설정 확인','Router# show startup-config'],
  ['show ip interface brief','sh ip int br','show','특권 EXEC','인터페이스 IP와 상태 확인','Router# show ip interface brief'],
  ['show interfaces','sh int','show','특권 EXEC','인터페이스 상세 정보 확인','Router# show interfaces'],
  ['show ip route','sh ip ro','show','특권 EXEC','라우팅 테이블 확인','Router# show ip route'],
  ['show version','sh ver','show','특권 EXEC','장비 및 IOS 정보 확인','Router# show version'],
  ['interface','int','interface','전역 설정','인터페이스 설정 모드 진입','Router(config)# interface g0/0'],
  ['ip address','ip add','interface','인터페이스 설정','IP 주소와 서브넷 마스크 설정','Router(config-if)# ip address 192.168.1.1 255.255.255.0'],
  ['no ip address','no ip add','interface','인터페이스 설정','인터페이스 IP 주소 제거','Router(config-if)# no ip address'],
  ['shutdown','shut','interface','인터페이스 설정','인터페이스 비활성화','Router(config-if)# shutdown'],
  ['no shutdown','no shut','interface','인터페이스 설정','인터페이스 활성화','Router(config-if)# no shutdown'],
  ['description','desc','interface','인터페이스 설정','인터페이스 설명 설정','Router(config-if)# description OFFICE-LAN'],
  ['ip route','ip route','routing','전역 설정','정적 경로 추가','Router(config)# ip route 192.168.2.0 255.255.255.0 10.0.0.2'],
  ['ip route 0.0.0.0 0.0.0.0','ip route 0.0.0.0 0.0.0.0','routing','전역 설정','기본 경로 설정','Router(config)# ip route 0.0.0.0 0.0.0.0 10.0.0.2'],
  ['no ip route','no ip route','routing','전역 설정','정적 경로 제거','Router(config)# no ip route 192.168.2.0 255.255.255.0 10.0.0.2'],
  ['ping','ping','diagnosis','EXEC','목적지 통신 가능 여부 확인','Router# ping 192.168.2.10'],
  ['traceroute','trace','diagnosis','EXEC','목적지까지 경유 경로 확인','Router# traceroute 192.168.2.10'],
  ['copy running-config startup-config','copy run start','save','특권 EXEC','현재 설정을 시작 설정에 저장','Router# copy running-config startup-config'],
  ['write memory','wr','save','특권 EXEC','현재 설정 저장','Router# write memory'],
  ['vlan','vlan','switching','전역 설정','VLAN 생성 및 설정','Switch(config)# vlan 10'],
  ['switchport mode access','switchport mode access','switching','인터페이스 설정','액세스 포트 설정','Switch(config-if)# switchport mode access'],
  ['switchport access vlan','switchport access vlan','switching','인터페이스 설정','액세스 VLAN 지정','Switch(config-if)# switchport access vlan 10'],
  ['switchport mode trunk','switchport mode trunk','switching','인터페이스 설정','트렁크 포트 설정','Switch(config-if)# switchport mode trunk'],
  ['show vlan brief','sh vlan br','switching','특권 EXEC','VLAN 구성 확인','Switch# show vlan brief'],
  ['ip default-gateway','ip default-gateway','routing','전역 설정','L2 스위치 관리용 기본 게이트웨이 설정','Switch(config)# ip default-gateway 192.168.1.1'],
  ['router ospf','router ospf','advanced','전역 설정','OSPF 프로세스 설정','Router(config)# router ospf 1'],
  ['network','network','advanced','OSPF 설정','OSPF 참여 인터페이스 지정','Router(config-router)# network 10.0.0.0 0.0.0.255 area 0'],
  ['show ip ospf neighbor','sh ip ospf neighbor','advanced','특권 EXEC','OSPF 이웃 상태 확인','Router# show ip ospf neighbor'],
  ['ip dhcp pool','ip dhcp pool','advanced','전역 설정','DHCP 주소 풀 생성','Router(config)# ip dhcp pool OFFICE'],
  ['access-list','access-list','advanced','전역 설정','표준 ACL 규칙 설정','Router(config)# access-list 10 permit 192.168.1.0 0.0.0.255']
];

export const MANUAL_CATEGORIES = Object.freeze({
  all:'전체',
  basic:'기본 모드',
  show:'상태 확인',
  interface:'인터페이스',
  routing:'라우팅',
  diagnosis:'장애 진단',
  save:'설정 저장',
  switching:'스위칭',
  advanced:'심화'
});

export const NETWORK_COMMANDS = Object.freeze(
  definitions.map((d,i)=>Object.freeze({
    id:`cmd-${i+1}`,
    command:d[0],
    abbreviation:d[1],
    category:d[2],
    mode:d[3],
    description:d[4],
    example:d[5]
  }))
);

export function searchCommands(query='',category='all') {
  const terms=String(query)
    .trim().toLowerCase().split(/\s+/).filter(Boolean);

  return NETWORK_COMMANDS.filter(item=>{
    if(category!=='all'&&item.category!==category) {
      return false;
    }

    const text=Object.values(item)
      .join(' ').toLowerCase();

    return terms.every(term=>text.includes(term));
  });
}

export function createManualStore(storage) {
  const key='kanet-network-manual-v1';
  const favorites=new Set();

  try {
    const saved=JSON.parse(storage.getItem(key)||'[]');

    if(Array.isArray(saved)) {
      for(const id of saved) {
        if(NETWORK_COMMANDS.some(c=>c.id===id)) {
          favorites.add(id);
        }
      }
    }
  } catch {}

  return Object.freeze({
    has:id=>favorites.has(id),
    getFavorites:()=>[...favorites],

    toggle(id) {
      if(!NETWORK_COMMANDS.some(c=>c.id===id)) {
        return false;
      }

      if(favorites.has(id)) favorites.delete(id);
      else favorites.add(id);

      try {
        storage.setItem(key,JSON.stringify([...favorites]));
      } catch {}

      return favorites.has(id);
    }
  });
}