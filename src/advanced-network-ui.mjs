import {
  ADVANCED_RECOVERY_LABS,COMPLETE_ADVANCED_LABS,
  ADVANCED_DEVICES,
  makeAdvancedLab,
  executeAdvanced,
  advancedPrompt,
  evaluateAdvancedLab,
  createAdvancedProgress
} from './advanced-network-system.mjs';

const LABELS={
  'Guest HTTPS blocked':'게스트 HTTPS 차단',
  'Guest HTTP permitted':'게스트 HTTP 허용',
  'Guest ICMP permitted':'게스트 ICMP 허용',
  'Other HTTPS permitted':'다른 PC HTTPS 허용',
  'Extended outbound ACL':'확장 출력 ACL 적용',
  'Correct NAT roles':'NAT 방향 설정 복구',
  'Interface PAT rule':'인터페이스 PAT 설정',
  'LAN passive interfaces':'LAN Passive Interface 적용',
  'PC-A blocked':'PC-A 차단',
  'PC-A TCP blocked':'PC-A TCP 차단',
  'PC-B permitted':'PC-B 통신 허용',
  'PC-C permitted':'PC-C 통신 허용',
  'Guest permitted':'게스트 통신 허용',
  'Standard inbound ACL':'표준 ACL 적용',
  'Extended inbound ACL':'확장 ACL 적용',
  'PC-A HTTP blocked':'HTTP 차단',
  'PC-A HTTPS permitted':'HTTPS 허용',
  'PC-A ICMP permitted':'ICMP 허용',
  'PC-A UDP permitted':'UDP 허용',
  'PC-B HTTP permitted':'다른 PC의 HTTP 허용',
  'Static translation':'정적 주소 변환',
  'Unmapped PC cannot reach ISP':'미변환 주소 차단',
  'Dynamic address allocation':'동적 주소 할당',
  'No address collision':'주소 충돌 방지',
  'Pool exhaustion':'주소 풀 고갈 처리',
  'Released addresses reusable':'해제된 주소 재사용',
  'Three successful PAT sessions':'PAT 다중 연결',
  'One public IP':'공인 IP 공유',
  'Distinct translated ports':'변환 포트 충돌 방지',
  'OSPF neighbors established':'OSPF 인접 관계',
  'All networks in Area 0':'Area 0 구성',
  'End-to-end routing':'종단 간 라우팅',
  'Guest network reachable':'게스트 네트워크 연결',
  'Configuration saved':'필수 장비 설정 저장'
};

export function createAdvancedNetworkUI({content,storage,onHome}){
  const store=createAdvancedProgress(storage);

  let lab=null;
  let device='R1';
  let logs=[];

  function add(tag,text,parent=content){
    const node=document.createElement(tag);
    node.textContent=text;
    parent.append(node);
    return node;
  }

  function button(text,fn,parent=content){
    const b=add('button',text,parent);
    b.type='button';
    b.onclick=fn;
    return b;
  }

  function home(){
    content.replaceChildren();

    add('h2','네트워크 심화 실습실');
    button('교육센터',onHome);

    const done=store.snapshot();

    add('p','실습 완료 '+Object.keys(done).length+'/'+COMPLETE_ADVANCED_LABS.length);

    for(const task of COMPLETE_ADVANCED_LABS){
      if(task.id===ADVANCED_RECOVERY_LABS[0].id){
        add('h3','장애 복구 및 심화 실습');
      }
      button(
        (done[task.id]?'완료 · ':'')+task.title,
        ()=>start(task.id)
      ).className='academy-question';
    }
  }

  function start(id){
    lab=makeAdvancedLab(id);
    device='R1';
    logs=[];

    render();
  }

  function render(focus=false){
    content.replaceChildren();

    const task=COMPLETE_ADVANCED_LABS.find(x=>x.id===lab.id);

    add('h2',task.title);

    button('실습 목록',home);
    button('다시 시작',()=>start(lab.id));

    add('p',task.task);

    const diagram=add('pre',
      'PC-A / PC-B / PC-C\n'+
      '       |\n'+
      '    R1 g0/0                 R3 g0/1\n'+
      'PC-G -- R1 ===== R2 ===== R3 -- SERVER\n'
    );

    diagram.style.whiteSpace='pre-wrap';

    const topology=add('pre',
      'PC-A/B/C: 10.10.10.10 / .11 / .12\n'+
      'PC-G: 10.20.20.10\n'+
      'R1 g0/0: 10.10.10.1/24\n'+
      'R1 g0/1: 10.20.20.1/24\n'+
      'R1 g0/2: 192.0.2.1/30\n'+
      'R2 g0/0: 192.0.2.2/30\n'+
      'R2 g0/1: 192.0.2.5/30\n'+
      'R3 g0/0: 192.0.2.6/30\n'+
      'R3 g0/1: 198.51.100.1/24\n'+
      'SERVER: 198.51.100.10'
    );

    topology.style.whiteSpace='pre-wrap';

    const tools=add('div','');

    tools.style.cssText='display:flex;flex-wrap:wrap;gap:6px';

    for(const id of ADVANCED_DEVICES){
      const b=button(id,()=>{
        device=id;
        render();
      },tools);

      b.setAttribute('aria-pressed',String(device===id));

      if(device===id)b.style.background='#327f81';
    }

    const terminal=add('pre',logs.join('\n'));

    terminal.style.cssText=
      'min-height:140px;max-height:260px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere';

    terminal.scrollTop=terminal.scrollHeight;

    const form=add('form','');

    add('span',advancedPrompt(lab,device),form);

    const input=add('input','',form);

    input.placeholder='CLI 명령어 입력';
    input.autocomplete='off';
    input.spellcheck=false;
    input.maxLength=512;
    input.setAttribute('aria-label','심화 네트워크 CLI');

    const submit=add('button','실행',form);
    submit.type='submit';

    form.onsubmit=e=>{
      e.preventDefault();

      if(!input.value.trim())return;

      logs.push(
        advancedPrompt(lab,device)+' '+input.value,
        executeAdvanced(lab,device,input.value)
      );

      logs=logs.slice(-120);

      render(true);
    };

    button('명령어 도움말',()=>{
      logs.push(executeAdvanced(lab,device,'?'));
      logs=logs.slice(-120);
      render();
    });

    add('h3','실습 검증');

    for(const check of evaluateAdvancedLab(lab).checks){
      const row=add('p',
        (check.ok?'✓ ':'○ ')+(LABELS[check.label]??check.label)
      );

      if(check.ok)row.style.color='#65d5ab';
    }

    const status=add('p','');
    status.setAttribute('role','status');

    button('최종 채점',()=>{
      if(!evaluateAdvancedLab(lab).success){
        status.textContent='아직 충족되지 않은 실습 조건이 있습니다.';
        return;
      }

      if(store.complete(lab)){
        status.textContent='실습 완료! 학습 기록이 저장되었습니다.';
      }
      else{
        status.textContent='학습 기록 저장 실패';
      }
    });

    if(focus)input.focus();
  }

  return {open:home};
}
