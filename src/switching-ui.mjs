import {
  SWITCHING_LABS,
  makeSwitchingLab,
  executeSwitching,
  switchingPrompt,
  evaluateSwitchingLab
} from './switching-system.mjs';

import {
  createCertificationStore
} from './certification-system.mjs';

export function createSwitchingUI({
  content,storage,onHome
}){
  const store=createCertificationStore(storage);

  let lab=null;
  let device='S1';
  let logs=[];

  function add(tag,text,parent=content){
    const n=document.createElement(tag);
    n.textContent=text;
    parent.append(n);
    return n;
  }

  function button(text,fn,parent=content){
    const b=add('button',text,parent);
    b.type='button';
    b.onclick=fn;
    return b;
  }

  function home(){
    content.replaceChildren();

    add('h2','스위치 및 VLAN 실습실');

    button('교육센터',onHome);

    const completed=store.snapshot().switching?.completed??{};

    add('p','실습 완료 '+Object.keys(completed).length+
      '/'+SWITCHING_LABS.length);

    for(const item of SWITCHING_LABS){
      button(
        (Object.hasOwn(completed,item.id)?'완료 · ':'')+item.title,
        ()=>start(item.id)
      ).className='academy-question';
    }
  }

  function start(id){
    lab=makeSwitchingLab(id);
    device='S1';
    logs=[];
    render();
  }

  function render(){
    content.replaceChildren();

    const task=SWITCHING_LABS.find(l=>l.id===lab.id);

    add('h2',task.title);

    button('실습 목록',home);
    button('다시 시작',()=>start(lab.id));

    add('p',task.task);

    add('pre',
      'PC-A (VLAN10) -- S1 ==== S2 -- PC-C (VLAN10)\n'+
      'PC-B (VLAN20) -- S1      S2 -- PC-D (VLAN20)\n'+
      '                 |\n'+
      '                R1'
    );

    add('p','VLAN 10: 10.10.10.0/24 · Gateway 10.10.10.1');
    add('p','VLAN 20: 10.20.20.0/24 · Gateway 10.20.20.1');

    add('p',
      'S1/S2: fa0/1, fa0/2 = PC 연결 · gi0/1 = 스위치 간 연결 · S1 gi0/2 = R1 연결'
    );

    for(const id of ['S1','S2','R1','PC-A','PC-B','PC-C','PC-D']){
      const b=button(id,()=>{
        device=id;
        render();
      });

      if(device===id)b.style.background='#327F81';
    }

    const terminal=add('pre',logs.join('\n'));

    terminal.style.minHeight='140px';
    terminal.style.maxHeight='260px';
    terminal.scrollTop=terminal.scrollHeight;

    const form=add('form','');

    add('span',switchingPrompt(lab,device),form);

    const input=add('input','',form);
    input.placeholder='CLI 명령어 입력';
    input.autocomplete='off';
    input.spellcheck=false;
    input.setAttribute('aria-label','스위치 CLI 명령어');

    const submit=add('button','실행',form);
    submit.type='submit';

    form.onsubmit=e=>{
      e.preventDefault();

      if(!input.value.trim())return;

      logs.push(
        switchingPrompt(lab,device)+' '+input.value,
        executeSwitching(lab,device,input.value)
      );

      logs=logs.slice(-120);
      render();
    };

    button('명령어 도움말',()=>{
      logs.push(executeSwitching(lab,device,'?'));
      render();
    });

    const check=evaluateSwitchingLab(lab);

    add('h3','실습 검증');

    for(const [name,ok] of [
      ['VLAN 및 Access 구성',check.vlanOK],
      ['같은 VLAN 통신',check.sameVlan],
      ['VLAN 분리 / 라우팅',check.routingOK],
      ['DHCP 구성',check.dhcpOK],
      ['필수 장비 설정 저장',check.saved]
    ]){
      const row=add('p',(ok?'✓ ':'○ ')+name);

      if(ok)row.style.color='#65D5AB';
    }

    button('최종 채점',()=>{
      const result=evaluateSwitchingLab(lab);

      if(!result.success){
        add('p','아직 충족되지 않은 실습 조건이 있습니다.');
        return;
      }

      if(store.completeSwitchingLab(lab)){
        add('h3','실습 완료!');
        button('다음 실습',home);
      }else{
        add('p','학습 기록 저장 실패');
      }
    });

    input.focus();
  }

  return {open:home};
}