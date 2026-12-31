
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

class Element {
  constructor(tag) {
    this.tagName = tag;
    this.children = [];
    this.parentNode = null;
    this.textContent = '';
    this.disabled = false;
    this.hidden = false;
    this.style = {};
    this.dataset = {};
    this.attributes = {};
    this.value = '';
    this.listeners = {};

    const classes = new Set();

    this.classList = {
      add(...names) {
        names.forEach(name => classes.add(name));
      },

      remove(...names) {
        names.forEach(name => classes.delete(name));
      },

      contains(name) {
        return classes.has(name);
      },

      toggle(name, force) {
        const enabled =
          force === undefined
            ? !classes.has(name)
            : Boolean(force);

        if (enabled) {
          classes.add(name);
        } else {
          classes.delete(name);
        }

        return enabled;
      }
    };
  }

  detach(node){
    if(node instanceof Element&&node.parentNode){
      const parent=node.parentNode;
      const i=parent.children.indexOf(node);

      if(i>=0)parent.children.splice(i,1);

      node.parentNode=null;
    }
  }

  append(...x) {
    for(const node of x){
      this.detach(node);

      this.children.push(node);

      if(node instanceof Element)
        node.parentNode=this;
    }
  }

  prepend(...x) {
    for(const node of [...x].reverse()){
      this.detach(node);

      this.children.unshift(node);

      if(node instanceof Element)
        node.parentNode=this;
    }
  }

  replaceChildren(...x) {
    for(const node of this.children){
      if(node instanceof Element)
        node.parentNode=null;
    }

    this.children=[];
    this.append(...x);
  }

  get parentElement(){
    return this.parentNode instanceof Element
      ?this.parentNode:null;
  }

  querySelector(selector){
    if(!selector.startsWith('#'))
      throw Error('Unsupported test selector: '+selector);

    const id=selector.slice(1);

    function search(node){
      if(!(node instanceof Element))return null;

      if(node.id===id)return node;

      for(const child of node.children){
        const found=search(child);

        if(found)return found;
      }

      return null;
    }

    for(const child of this.children){
      const found=search(child);

      if(found)return found;
    }

    return null;
  }

  replaceWith(node){
    const parent=this.parentNode;

    if(!parent||node===this)return;

    this.detach(node);

    const index=parent.children.indexOf(this);

    if(index<0)
      throw Error('Missing virtual DOM child');

    parent.children.splice(index,1,node);

    this.parentNode=null;
    node.parentNode=parent;
  }

  insertAdjacentElement(position,node){
    position=position.toLowerCase();

    if(position==='beforeend'){
      this.append(node);
      return node;
    }

    if(position==='afterbegin'){
      this.prepend(node);
      return node;
    }

    if(
      position!=='beforebegin'&&
      position!=='afterend'
    ){
      throw Error('Invalid insertion position');
    }

    const parent=this.parentNode;

    if(!parent)return null;

    this.detach(node);

    const index=parent.children.indexOf(this);

    parent.children.splice(
      index+(position==='afterend'?1:0),
      0,node
    );

    node.parentNode=parent;

    return node;
  }

  setAttribute(name, value) {
    this.attributes[name] = String(value);
  }

  getAttribute(name) {
    return this.attributes[name] ?? null;
  }

  addEventListener(name, fn) {
    this.listeners[name] = fn;
  }

  focus() {}

  scrollIntoView() {}

  showModal() {}

  close() {}
}

function createTestEnvironment({
  store = {},
  search = '',
  fetchImpl = null
} = {}) {
  const html = readFileSync(
    new URL('../dist/KANET.html', import.meta.url),
    'utf8'
  );

  const script = html
    .split('<script type="module">')[1]
    .split('</script>')[0];

  const ids = {};

  for (const match of html.matchAll(/id="([^"]+)"/g)) {
    ids[match[1]] = new Element(match[1]);
  }

  // Shared storage is provided through options.

  const body=new Element('body');

  for(const element of Object.values(ids)){
    body.append(element);
  }

  function findById(element,id){
    if(!(element instanceof Element))
      return null;

    if(element.id===id)return element;

    for(const child of element.children){
      const found=findById(child,id);

      if(found)return found;
    }

    return null;
  }

  const document = {
    body,

    getElementById: id =>
      ids[id]??findById(body,id),

    createElement: tag => new Element(tag),

    createElementNS: (namespace, tag) =>
      new Element(tag)
  };

  const ctx = {
    document,

    window: {
      location: {
        search
      }
    },

    URLSearchParams,

    console,

    confirm: () => true,

    fetch: fetchImpl ?? (() => {
      throw new Error('Unexpected API request');
    }),

    AbortSignal,

    localStorage: {
      getItem: key => store[key] || null,

      setItem: (key, value) => {
        store[key] = value;
      },

      removeItem: key => {
        delete store[key];
      }
    }
  };

  vm.createContext(ctx);

  vm.runInContext(script, ctx);

  function cmd(command) {
    ids.command.value = command;

    ids['command-form'].listeners.submit({
      preventDefault() {}
    });
  }

  function runCommands(commands) {
    for (const command of commands) {
      cmd(command);
    }
  }

  return {
    document,
    ids,
    store,
    cmd,
    runCommands
  };
}

// 기존 실습 화면 및 전체 미션 검증

test(
  'standalone UI mission navigation and command submission',
  () => {
    const {
      ids,
      store,
      runCommands
    } = createTestEnvironment();

    assert.equal(
      ids['mission-title'].textContent,
      '영업부 연결 복구'
    );

    // Mission 1

    runCommands([
      'en',
      'conf t',
      'int g0/0',
      'no shut',
      'end',
      'copy r s'
    ]);

    ids['test-btn'].onclick();

    assert.match(
      ids['path-result'].textContent,
      /PING 성공/
    );

    ids['claim-btn'].onclick();

    assert.equal(
      ids.xp.textContent,
      '150 XP'
    );

    // Mission 2

    ids['mission-list'].children[1].onclick();

    runCommands([
      'en',
      'conf t',
      'int g0/1',
      'ip address 192.168.40.1 255.255.255.0',
      'end',
      'copy r s'
    ]);

    ids['claim-btn'].onclick();

    assert.equal(
      ids.xp.textContent,
      '400 XP'
    );

    // Mission 3

    ids['mission-list'].children[2].onclick();

    runCommands([
      'en',
      'conf t',
      'ip route 192.168.60.0 255.255.255.0 10.0.0.2',
      'end',
      'copy r s'
    ]);

    ids['router-tabs'].children[1].onclick();

    runCommands([
      'en',
      'conf t',
      'ip route 192.168.50.0 255.255.255.0 10.0.0.1',
      'end',
      'copy r s'
    ]);

    ids['test-btn'].onclick();

    assert.match(
      ids['path-result'].textContent,
      /PING 성공/
    );

    ids['claim-btn'].onclick();

    assert.equal(
      ids.xp.textContent,
      '800 XP'
    );

    assert.equal(
      JSON.parse(
        store['router-academy-practice-v1']
      ).completed.length,
      3
    );

    // Mission 4

    ids['mission-list'].children[3].onclick();

    runCommands([
      'en',
      'conf t',
      'ip route 0.0.0.0 0.0.0.0 10.0.1.2',
      'end',
      'wr'
    ]);

    ids['claim-btn'].onclick();

    assert.equal(
      ids.xp.textContent,
      '1150 XP'
    );

    // Mission 5

    ids['mission-list'].children[4].onclick();

    runCommands([
      'en',
      'conf t',
      'no ip route 0.0.0.0 0.0.0.0 10.0.2.3',
      'ip route 192.168.90.0 255.255.255.0 10.0.2.2',
      'end',
      'wr'
    ]);

    ids['claim-btn'].onclick();

    assert.equal(
      ids.xp.textContent,
      '1600 XP'
    );

    // Mission 6

    ids['mission-list'].children[5].onclick();

    ids['cli-help'].onclick();

    runCommands([
      'en',
      'conf t',
      'hostname HQ-R1',
      'int g0/0',
      'description SALES-LAN',
      'exit',
      'int g0/1',
      'description SERVER-LAN',
      'end',
      'wr'
    ]);

    assert.equal(
      ids.prompt.textContent,
      'HQ-R1#'
    );

    assert.equal(
      ids['router-tabs'].children[0].textContent,
      'HQ-R1'
    );

    ids['claim-btn'].onclick();

    assert.equal(
      ids.xp.textContent,
      '1900 XP'
    );

    assert.equal(
      JSON.parse(
        store['router-academy-practice-v1']
      ).completed.length,
      6
    );
  }
);

// AI 선임 엔지니어 UI 검증

test('AI 선임 엔지니어 패널 초기화', () => {
  const { ids } = createTestEnvironment();

  assert.ok(ids['mentor-panel']);
  assert.ok(ids['mentor-level']);
  assert.ok(ids['mentor-request']);
  assert.ok(ids['mentor-message']);
  assert.ok(ids['mentor-status']);
  assert.ok(ids['mentor-source']);

  assert.equal(
    ids['mentor-level'].value,
    '1'
  );

  assert.equal(
    ids['mentor-status'].textContent,
    '대기 중'
  );

  assert.equal(
    ids['mentor-status'].dataset.state,
    'idle'
  );

  assert.equal(
    ids['mentor-request'].disabled,
    false
  );

  assert.equal(
    ids['mentor-source'].hidden,
    true
  );

  assert.equal(
    ids['mentor-panel'].getAttribute('aria-busy'),
    'false'
  );
});

test('AI 힌트 단계별 설명 변경', () => {
  const { ids } = createTestEnvironment();

  const select = ids['mentor-level'];

  const descriptions = [];

  for (const level of ['1', '2', '3']) {
    select.value = level;

    select.listeners.change();

    const description =
      ids['mentor-description'].textContent;

    assert.ok(description.length > 0);

    descriptions.push(description);
  }

  assert.equal(
    new Set(descriptions).size,
    3
  );
});

test('업무 완료 시 AI 자체 안내 표시', () => {
  const {
    ids,
    runCommands
  } = createTestEnvironment();

  runCommands([
    'en',
    'conf t',
    'int g0/0',
    'no shut',
    'end',
    'wr'
  ]);

  assert.equal(
    ids['mentor-status'].dataset.state,
    'success'
  );

  assert.match(
    ids['mentor-message'].textContent,
    /업무 완료 조건/
  );

  assert.equal(
    ids['mentor-source'].hidden,
    false
  );

  assert.equal(
    ids['mentor-source'].textContent,
    '게임 엔진 완료 안내'
  );
});

test('다른 업무 이동 시 AI 패널 초기화', () => {
  const {
    ids,
    runCommands
  } = createTestEnvironment();

  ids['mentor-level'].value = '3';

  ids['mentor-level'].listeners.change();

  runCommands([
    'en',
    'conf t',
    'int g0/0',
    'no shut',
    'end',
    'wr'
  ]);

  assert.equal(
    ids['mentor-status'].dataset.state,
    'success'
  );

  ids['claim-btn'].onclick();

  ids['mission-list'].children[1].onclick();

  assert.equal(
    ids['mentor-level'].value,
    '1'
  );

  assert.equal(
    ids['mentor-status'].dataset.state,
    'idle'
  );

  assert.equal(
    ids['mentor-source'].hidden,
    true
  );
});

test('업무 해결 후 AI 요청 시 자체 안내 유지', async () => {
  const {
    ids,
    runCommands
  } = createTestEnvironment();

  runCommands([
    'en',
    'conf t',
    'int g0/0',
    'no shut',
    'end',
    'wr'
  ]);

  await ids['mentor-request'].listeners.click();

  assert.equal(
    ids['mentor-status'].dataset.state,
    'success'
  );

  assert.equal(
    ids['mentor-source'].textContent,
    '게임 엔진 완료 안내'
  );

  assert.equal(
    ids['mentor-request'].disabled,
    false
  );

  assert.equal(
    ids['mentor-panel'].getAttribute('aria-busy'),
    'false'
  );
});


// =====================================
// Performance Review UI Integration
// =====================================

const REVIEW_KEY =
  'router-academy-reviews-v1';

const SESSION_KEY =
  'router-academy-review-sessions-v1';

const PRACTICE_KEY =
  'router-academy-practice-v1';

function solveFirstMission(env) {
  env.runCommands([
    'en',
    'sh ip int br',
    'sh ip route',
    'conf t',
    'int g0/0',
    'no shut',
    'end',
    'wr'
  ]);
}

function completeFirstMission(env) {
  solveFirstMission(env);

  assert.equal(
    env.ids['claim-btn'].disabled,
    false
  );

  env.ids['claim-btn'].onclick();
}

function getReviews(env) {
  return JSON.parse(
    env.store[REVIEW_KEY] ??
    '{"records":[]}'
  ).records;
}

function getSessions(env) {
  return JSON.parse(
    env.store[SESSION_KEY] ??
    '{"sessions":[]}'
  ).sessions;
}

function getProgress(env) {
  return JSON.parse(
    env.store[PRACTICE_KEY]
  );
}

test('Review UI 01 - panel elements exist', () => {
  const { ids } = createTestEnvironment();

  for (const id of [
    'review-panel',
    'review-score',
    'review-grade',
    'review-score-list',
    'review-accuracy',
    'review-command-count',
    'review-error-count',
    'review-ai-request'
  ]) {
    assert.ok(ids[id], `Missing element: ${id}`);
  }
});

test('Review UI 02 - initially hidden', () => {
  const { ids } = createTestEnvironment();

  assert.equal(
    ids['review-panel'].hidden,
    true
  );
});

test('Review UI 03 - unsolved mission cannot create review', () => {
  const env = createTestEnvironment();

  assert.equal(
    env.ids['claim-btn'].disabled,
    true
  );

  env.ids['claim-btn'].onclick();

  assert.equal(getReviews(env).length, 0);

  assert.equal(
    env.ids['review-panel'].hidden,
    true
  );
});

test('Review UI 04 - completed mission displays review', () => {
  const env = createTestEnvironment();

  completeFirstMission(env);

  assert.equal(
    env.ids['review-panel'].hidden,
    false
  );

  assert.equal(getReviews(env).length, 1);
});

test('Review UI 05 - score and grade match stored review', () => {
  const env = createTestEnvironment();

  completeFirstMission(env);

  const [record] = getReviews(env);

  assert.ok(record);

  const performance =
    record.context.performance;

  assert.equal(
    Number(env.ids['review-score'].textContent),
    performance.score
  );

  assert.equal(
    env.ids['review-grade'].textContent,
    performance.grade
  );

  assert.ok(performance.score >= 0);
  assert.ok(performance.score <= 100);
});

test('Review UI 06 - command statistics displayed', () => {
  const env = createTestEnvironment();

  completeFirstMission(env);

  assert.equal(
    Number.parseInt(
      env.ids['review-command-count'].textContent,
      10
    ),
    8
  );

  assert.equal(
    Number.parseInt(
      env.ids['review-error-count'].textContent,
      10
    ),
    0
  );

  assert.match(
    env.ids['review-accuracy'].textContent,
    /100/
  );
});

test('Review UI 07 - session binding saved', () => {
  const env = createTestEnvironment();

  completeFirstMission(env);

  const [record] = getReviews(env);
  const [session] = getSessions(env);

  assert.ok(session);

  assert.equal(session.mode, 'practice');
  assert.equal(session.missionId, 'link');
  assert.equal(session.reviewId, record.id);
});

test('Review UI 08 - duplicate claim does not duplicate review', () => {
  const env = createTestEnvironment();

  completeFirstMission(env);

  const firstId = getReviews(env)[0].id;

  env.ids['claim-btn'].onclick();
  env.ids['claim-btn'].onclick();

  assert.equal(getReviews(env).length, 1);

  assert.equal(
    getReviews(env)[0].id,
    firstId
  );

  assert.equal(
    env.ids.xp.textContent,
    '150 XP'
  );
});

test('Review UI 09 - restore review after reload', () => {
  const env = createTestEnvironment();

  completeFirstMission(env);

  const score =
    env.ids['review-score'].textContent;

  const grade =
    env.ids['review-grade'].textContent;

  const reopened = createTestEnvironment({
    store: env.store
  });

  assert.equal(
    reopened.ids['review-panel'].hidden,
    false
  );

  assert.equal(
    reopened.ids['review-score'].textContent,
    score
  );

  assert.equal(
    reopened.ids['review-grade'].textContent,
    grade
  );

  assert.equal(
    reopened.ids['claim-btn'].disabled,
    true
  );

  assert.equal(getReviews(reopened).length, 1);
});

test('Review UI 10 - mission navigation restores correct review', () => {
  const env = createTestEnvironment();

  completeFirstMission(env);

  const score =
    env.ids['review-score'].textContent;

  env.ids['mission-list'].children[1].onclick();

  assert.equal(
    env.ids['review-panel'].hidden,
    true
  );

  env.ids['mission-list'].children[0].onclick();

  assert.equal(
    env.ids['review-panel'].hidden,
    false
  );

  assert.equal(
    env.ids['review-score'].textContent,
    score
  );
});

test('Review UI 11 - reset removes session but preserves review', () => {
  const env = createTestEnvironment();

  completeFirstMission(env);

  const oldId = getReviews(env)[0].id;

  env.ids['reset-lab'].onclick();

  env.ids['modal-confirm'].onclick();

  assert.equal(
    env.ids['review-panel'].hidden,
    true
  );

  assert.equal(getSessions(env).length, 0);

  assert.ok(
    getReviews(env).some(
      record => record.id === oldId
    )
  );
});

test('Review UI 12 - repractice can be completed without extra XP', () => {
  const env = createTestEnvironment();

  completeFirstMission(env);

  env.ids['reset-lab'].onclick();

  env.ids['modal-confirm'].onclick();

  solveFirstMission(env);

  assert.equal(
    env.ids['claim-btn'].disabled,
    false
  );

  env.ids['claim-btn'].onclick();

  assert.equal(
    env.ids.xp.textContent,
    '150 XP'
  );

  assert.equal(
    getProgress(env).completed.length,
    1
  );

  assert.equal(getReviews(env).length, 2);
});

test('Review UI 13 - repractice uses a new review ID', () => {
  const env = createTestEnvironment();

  completeFirstMission(env);

  const firstId =
    getSessions(env)[0].reviewId;

  env.ids['reset-lab'].onclick();

  env.ids['modal-confirm'].onclick();

  completeFirstMission(env);

  const secondId =
    getSessions(env)[0].reviewId;

  assert.notEqual(firstId, secondId);

  assert.equal(getReviews(env).length, 2);

  assert.ok(
    getReviews(env).some(
      record => record.id === firstId
    )
  );
});

test('Review UI 14 - practice and training are isolated', () => {
  const practice = createTestEnvironment();

  completeFirstMission(practice);

  const training = createTestEnvironment({
    store: practice.store,
    search: '?mission=link'
  });

  assert.equal(
    training.ids['review-panel'].hidden,
    true
  );

  completeFirstMission(training);

  const sessions = getSessions(training);

  assert.equal(sessions.length, 2);

  const practiceSession = sessions.find(
    session => session.mode === 'practice'
  );

  const trainingSession = sessions.find(
    session => session.mode === 'training'
  );

  assert.ok(practiceSession);
  assert.ok(trainingSession);

  assert.notEqual(
    practiceSession.reviewId,
    trainingSession.reviewId
  );
});

test('Review UI 15 - stored AI review restored without API request', () => {
  const env = createTestEnvironment();

  completeFirstMission(env);

  const data = JSON.parse(
    env.store[REVIEW_KEY]
  );

  const record = data.records[0];

  const aiText =
    'Network recovery and configuration save verified.';

  record.aiReview = {
    source: 'gemini',
    text: aiText,
    generatedAt: record.updatedAt
  };

  env.store[REVIEW_KEY] =
    JSON.stringify(data);

  let apiCalls = 0;

  const reopened = createTestEnvironment({
    store: env.store,

    fetchImpl: async () => {
      apiCalls++;

      throw new Error(
        'Stored review must not request API'
      );
    }
  });

  assert.equal(
    reopened.ids['review-panel'].hidden,
    false
  );

  assert.equal(
    reopened.ids['review-ai-message'].textContent,
    aiText
  );

  assert.equal(
    reopened.ids['review-ai-request'].disabled,
    true
  );

  assert.equal(apiCalls, 0);
});

test('Live topology follows actual configuration and ping',()=>{
  const {ids,runCommands}=createTestEnvironment();
  const topology=ids.topology;
  const parent=topology.parentElement;

  assert.ok(parent);

  const initial=parent.querySelector(
    '#network-live-details'
  );

  assert.ok(initial);

  assert.equal(
    parent.children[parent.children.indexOf(topology)+1],
    initial
  );
  runCommands(['en','conf t','int g0/0','no shut','end']);
  ids['test-btn'].onclick();
  assert.match(ids['path-result'].textContent,/PING 성공/);
  const svg=topology.children[0];
  assert.ok(svg.children.some(n=>n.attributes.stroke==='#eac66d'));
  assert.ok(svg.children.some(n=>n.attributes.stroke==='#7acbff'));
  const detail=parent.querySelector(
    '#network-live-details'
  );

  assert.ok(detail);

  assert.equal(detail.parentElement,parent);

  assert.equal(
    parent.children.filter(
      n=>n.id==='network-live-details'
    ).length,
    1
  );
  assert.ok(detail.children.some(n=>n.textContent.includes('응답 (파란색)')));
  runCommands(['conf t','int g0/0','shutdown','end']);
  ids['test-btn'].onclick();
  assert.match(ids['path-result'].textContent,/PING 실패/);
  assert.equal(topology.children[0].children.some(n=>n.attributes.stroke==='#7acbff'),false);
});


test('Dynamic incident diagnostics remains attached',()=>{
  const env=createTestEnvironment();

  const panel=env.document.getElementById(
    'incident-diagnostics'
  );

  assert.ok(panel);

  const brief=env.ids['mission-brief'];
  const parent=brief.parentNode;

  assert.equal(panel.parentNode,parent);

  assert.equal(
    parent.children[parent.children.indexOf(brief)+1],
    panel
  );

  assert.ok(panel.children.length>0);

  env.cmd('enable');

  assert.equal(
    env.document.getElementById('incident-diagnostics'),
    panel
  );

  assert.equal(
    parent.children.filter(x=>x===panel).length,
    1
  );
});
