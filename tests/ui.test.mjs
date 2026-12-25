
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

class Element {
  constructor(tag) {
    this.tagName = tag;
    this.children = [];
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

  append(...x) {
    this.children.push(...x);
  }

  prepend(...x) {
    this.children.unshift(...x);
  }

  replaceChildren(...x) {
    this.children = x;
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

  showModal() {}

  close() {}
}

function createTestEnvironment() {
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

  const store = {};

  const document = {
    body: new Element('body'),

    getElementById: id => ids[id],

    createElement: tag => new Element(tag),

    createElementNS: (namespace, tag) =>
      new Element(tag)
  };

  const ctx = {
    document,

    window: {
      location: {
        search: ''
      }
    },

    URLSearchParams,

    console,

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
