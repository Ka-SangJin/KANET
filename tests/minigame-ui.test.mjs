import {readOfficeHTMLForTest} from './office-html-test-helper.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

import {
  createMinigameStore,
  getMinigamesByMap,
  settleMinigameResult
} from '../src/minigame-system.mjs';

import {
  createEconomyStore
} from '../src/economy-system.mjs';

const source = readFileSync(
  new URL('../src/office.mjs', import.meta.url),
  'utf8'
);

const html = readOfficeHTMLForTest();

function extract(name) {
  const pattern = new RegExp(
    `^function ${name}\\([^\\n]*\\) \\{[\\s\\S]*?^\\}`,
    'm'
  );

  const result = source.match(pattern)?.[0];

  assert.ok(result, name);

  return result;
}

function element() {
  return {
    children: [],
    dataset: {},
    listeners: {},
    textContent: '',
    className: '',
    hidden: true,
    disabled: false,
    focused: false,

    append(...children) {
      this.children.push(...children);
    },

    appendChild(child) {
      this.children.push(child);
    },

    replaceChildren() {
      this.children = [];
    },

    addEventListener(name, callback) {
      this.listeners[name] = callback;
    },

    focus() {
      this.focused = true;
    }
  };
}

function setup() {
  const elements = new Map();

  const document = {
    getElementById(id) {
      if (!elements.has(id)) {
        elements.set(id, element());
      }

      return elements.get(id);
    },

    createElement() {
      return element();
    }
  };

  const minigameStore = createMinigameStore();
  const economyStore = createEconomyStore();

  const career = { money: 10000 };
  const gameTime = { day: 1 };

  const player = {
    moving: true,
    walkFrame: 3
  };

  const keys = new Set(['KeyW']);

  const minigamePanel = element();
  const minigameOpenButton = element();
  const minigameCloseButton = element();
  const minigameMenu = element();
  const minigamePlayArea = element();
  const minigameFeedback = element();

  const economyPanel = element();
  const careerPanel = element();

  const economyOpenButton = element();
  const careerOpenButton = element();

  let mapId = 'lounge';
  let allowed = true;
  let saveCount = 0;

  const context = vm.createContext({
    document,
    minigameStore,
    economyStore,
    career,
    gameTime,
    player,
    keys,

    minigamePanel,
    minigameOpenButton,
    minigameCloseButton,
    minigameMenu,
    minigamePlayArea,
    minigameFeedback,

    economyPanel,
    careerPanel,
    economyOpenButton,
    careerOpenButton,

    minigameControllers: new Map(),
    currentMinigameController: null,
    currentMinigameToken: null,
    selectedActivityGameId: null,

    console: {
      warn() {},
      error() {}
    },

    canOpenEconomy: () => allowed,

    getCurrentMinigames() {
      return getMinigamesByMap(mapId);
    },

    formatEconomyMoney(amount) {
      return `${amount.toLocaleString('ko-KR')}원`;
    },

    startOfficeMinigame(id) {
      return minigameStore.start({
        id,
        mapId,
        day: gameTime.day
      });
    },

    cancelOfficeMinigame(token) {
      return minigameStore.cancel(token);
    },

    finishOfficeMinigame(token, score) {
      return settleMinigameResult({
        minigameStore,
        economyStore,
        career,
        token,
        score,
        mapId,
        day: gameTime.day,

        save() {
          saveCount++;
          return true;
        }
      });
    },

    updateEconomyAccess() {
      economyOpenButton.hidden = !allowed;
    },

    updateCareerAccess() {
      careerOpenButton.hidden = !allowed;
    }
  });

  vm.runInContext(
    [
      'registerMinigameController',
      'canOpenMinigamePanel',
      'setMinigameFeedback',
      'renderMinigameMenu',
      'disposeCurrentMinigame',
      'showMinigameResult',
      'launchMinigame',
      'openMinigamePanel',
      'closeMinigamePanel',
      'updateMinigameAccess'
    ].map(extract).join('\n'),
    context
  );

  return {
    context,
    career,
    player,
    keys,
    gameTime,
    minigameStore,
    economyStore,

    minigamePanel,
    minigameOpenButton,
    minigameCloseButton,
    minigameMenu,
    minigamePlayArea,
    minigameFeedback,

    economyPanel,
    careerPanel,
    economyOpenButton,
    careerOpenButton,

    setMap(value) {
      mapId = value;
    },

    setAllowed(value) {
      allowed = value;
    },

    getSaveCount: () => saveCount,

    text(id) {
      return document.getElementById(id).textContent;
    }
  };
}

for (const id of [
  'minigame-open',
  'minigame-panel',
  'minigame-close',
  'minigame-title',
  'minigame-total-attempts',
  'minigame-total-successes',
  'minigame-total-reward',
  'minigame-total-played',
  'minigame-feedback',
  'minigame-menu',
  'minigame-play-area'
]) {
  test(`Unique element: ${id}`, () => {
    assert.equal(
      html.split(`id="${id}"`).length - 1,
      1
    );
  });
}

test('Lounge shows two games', () => {
  const game = setup();

  game.context.renderMinigameMenu();

  assert.equal(
    game.minigameMenu.children.length,
    2
  );
});

test('Server room shows two games', () => {
  const game = setup();

  game.setMap('server-room');

  game.context.renderMinigameMenu();

  assert.equal(
    game.minigameMenu.children.length,
    2
  );
});

test('All seven locations display correct games', () => {
  const game = setup();

  for (const map of [
    'cafeteria',
    'lounge',
    'restroom',
    'meeting-room',
    'server-room',
    'lobby',
    'hallway'
  ]) {
    game.setMap(map);

    game.context.renderMinigameMenu();

    assert.equal(
      game.minigameMenu.children.length,
      getMinigamesByMap(map).length
    );
  }
});

test('Office does not offer minigames', () => {
  const game = setup();

  game.setMap('office');

  assert.equal(
    game.context.canOpenMinigamePanel(),
    false
  );
});

test('Opening menu pauses player movement', () => {
  const game = setup();

  game.context.openMinigamePanel();

  assert.equal(game.minigamePanel.hidden, false);
  assert.equal(game.player.moving, false);
  assert.equal(game.player.walkFrame, 0);
  assert.equal(game.keys.size, 0);
  assert.equal(game.minigameCloseButton.focused, true);
});

test('Closing menu restores access buttons', () => {
  const game = setup();

  game.context.openMinigamePanel();
  game.context.closeMinigamePanel();

  assert.equal(game.minigamePanel.hidden, true);
  assert.equal(game.minigameOpenButton.hidden, true);
  assert.equal(game.economyOpenButton.hidden, false);
  assert.equal(game.careerOpenButton.hidden, false);
});

test('Blocked gameplay prevents opening', () => {
  const game = setup();

  game.setAllowed(false);

  game.context.openMinigamePanel();

  assert.equal(game.minigamePanel.hidden, true);
});

test('Career modal prevents opening', () => {
  const game = setup();

  game.careerPanel.hidden = false;

  assert.equal(
    game.context.canOpenMinigamePanel(),
    false
  );
});

test('Economy modal prevents opening', () => {
  const game = setup();

  game.economyPanel.hidden = false;

  assert.equal(
    game.context.canOpenMinigamePanel(),
    false
  );
});

test('Unimplemented games cannot launch', () => {
  const game = setup();

  game.context.openMinigamePanel();

  for (const card of game.minigameMenu.children) {
    assert.equal(card.children.at(-1).disabled, true);

    assert.equal(
      card.children.at(-1).textContent,
      '준비 중'
    );
  }

  assert.equal(
    game.context.launchMinigame('lounge-memory'),
    false
  );

  assert.equal(
    game.minigameStore.getActiveSession(),
    null
  );
});

test('Controller registration validation', () => {
  const game = setup();

  assert.equal(
    game.context.registerMinigameController(
      'lounge-memory',
      null
    ),
    false
  );

  assert.equal(
    game.context.registerMinigameController(
      'lounge-memory',
      () => ({})
    ),
    true
  );

  assert.equal(
    game.context.registerMinigameController(
      'lounge-memory',
      () => ({})
    ),
    false
  );
});

test('Registered controller enables play button', () => {
  const game = setup();

  game.context.registerMinigameController(
    'lounge-memory',
    () => ({})
  );

  game.context.renderMinigameMenu();

  const button =
    game.minigameMenu.children[0].children.at(-1);

  assert.equal(button.disabled, false);
  assert.equal(button.textContent, '플레이');
});

function registerMock(game) {
  let callbacks;
  let disposeCount = 0;

  game.context.registerMinigameController(
    'lounge-memory',
    options => {
      callbacks = options;

      return {
        dispose() {
          disposeCount++;
        }
      };
    }
  );

  return {
    callbacks: () => callbacks,
    disposeCount: () => disposeCount
  };
}

test('Launch creates a real session', () => {
  const game = setup();

  registerMock(game);

  game.context.openMinigamePanel();

  assert.equal(
    game.context.launchMinigame('lounge-memory'),
    true
  );

  assert.ok(game.minigameStore.getActiveSession());

  assert.equal(game.minigameMenu.hidden, true);
  assert.equal(game.minigamePlayArea.hidden, false);
});

test('Cannot launch while another game is active', () => {
  const game = setup();

  registerMock(game);

  game.context.openMinigamePanel();

  game.context.launchMinigame('lounge-memory');

  assert.equal(
    game.context.launchMinigame('lounge-memory'),
    false
  );
});

test('Controller completion settles reward', () => {
  const game = setup();
  const mock = registerMock(game);

  game.context.openMinigamePanel();
  game.context.launchMinigame('lounge-memory');

  assert.equal(
    mock.callbacks().complete(100),
    true
  );

  assert.equal(game.career.money, 12000);
  assert.equal(game.getSaveCount(), 1);
  assert.equal(mock.disposeCount(), 1);

  assert.equal(
    game.minigameStore.getActiveSession(),
    null
  );

  assert.equal(game.minigameMenu.hidden, false);
  assert.equal(game.minigamePlayArea.hidden, true);

  assert.equal(
    game.minigameFeedback.dataset.state,
    'success'
  );
});

test('Duplicate completion callback is rejected', () => {
  const game = setup();
  const mock = registerMock(game);

  game.context.openMinigamePanel();
  game.context.launchMinigame('lounge-memory');

  const complete = mock.callbacks().complete;

  assert.equal(complete(100), true);
  assert.equal(complete(100), false);

  assert.equal(game.career.money, 12000);
  assert.equal(game.getSaveCount(), 1);
});

test('Cancel does not award money', () => {
  const game = setup();
  const mock = registerMock(game);

  game.context.openMinigamePanel();
  game.context.launchMinigame('lounge-memory');

  assert.equal(mock.callbacks().cancel(), true);

  assert.equal(game.career.money, 10000);
  assert.equal(mock.disposeCount(), 1);

  assert.equal(
    game.minigameStore.getActiveSession(),
    null
  );

  assert.equal(
    game.minigameStore.getSummary().attempts,
    0
  );
});

test('Closing panel cancels active game', () => {
  const game = setup();
  const mock = registerMock(game);

  game.context.openMinigamePanel();
  game.context.launchMinigame('lounge-memory');

  game.context.closeMinigamePanel();

  assert.equal(mock.disposeCount(), 1);

  assert.equal(
    game.minigameStore.getActiveSession(),
    null
  );

  assert.equal(
    mock.callbacks().complete(100),
    false
  );

  assert.equal(game.career.money, 10000);
});

test('Old callbacks cannot finish new sessions', () => {
  const game = setup();
  const mock = registerMock(game);

  game.context.openMinigamePanel();
  game.context.launchMinigame('lounge-memory');

  const previous = mock.callbacks().complete;

  mock.callbacks().cancel();

  game.context.launchMinigame('lounge-memory');

  assert.equal(previous(100), false);

  assert.equal(
    mock.callbacks().complete(100),
    true
  );

  assert.equal(game.career.money, 12000);
});

test('Controller error cleans up session', () => {
  const game = setup();

  game.context.registerMinigameController(
    'lounge-memory',
    () => {
      throw new Error('Controller failed');
    }
  );

  game.context.openMinigamePanel();

  assert.equal(
    game.context.launchMinigame('lounge-memory'),
    false
  );

  assert.equal(
    game.minigameStore.getActiveSession(),
    null
  );

  assert.equal(game.minigameMenu.hidden, false);

  assert.equal(
    game.minigameFeedback.dataset.state,
    'error'
  );
});

test('Invalid score cannot earn rewards', () => {
  const game = setup();
  const mock = registerMock(game);

  game.context.openMinigamePanel();
  game.context.launchMinigame('lounge-memory');

  assert.equal(
    mock.callbacks().complete(999),
    false
  );

  assert.equal(game.career.money, 10000);

  assert.equal(
    game.minigameStore.getActiveSession(),
    null
  );
});

test('Statistics update after successful game', () => {
  const game = setup();
  const mock = registerMock(game);

  game.context.openMinigamePanel();
  game.context.launchMinigame('lounge-memory');

  mock.callbacks().complete(100);

  assert.equal(
    game.text('minigame-total-attempts'),
    '1회'
  );

  assert.equal(
    game.text('minigame-total-successes'),
    '1회'
  );

  assert.equal(
    game.text('minigame-total-reward'),
    '2,000원'
  );

  assert.equal(
    game.text('minigame-total-played'),
    '1 / 9'
  );
});

test('Daily limit switches to practice mode', () => {
  const game = setup();
  const mock = registerMock(game);

  game.context.openMinigamePanel();

  for (let i = 0; i < 3; i++) {
    game.context.launchMinigame('lounge-memory');
    mock.callbacks().complete(100);
  }

  const card = game.minigameMenu.children[0];
  const button = card.children.at(-1);

  assert.equal(button.textContent, '연습하기');
  assert.equal(button.disabled, false);

  game.context.launchMinigame('lounge-memory');
  mock.callbacks().complete(100);

  assert.equal(game.career.money, 16000);

  assert.equal(
    game.minigameStore.getSummary().attempts,
    4
  );
});

test('New day restores reward availability', () => {
  const game = setup();
  const mock = registerMock(game);

  game.context.openMinigamePanel();

  for (let i = 0; i < 3; i++) {
    game.context.launchMinigame('lounge-memory');
    mock.callbacks().complete(100);
  }

  game.gameTime.day = 2;

  game.context.renderMinigameMenu();

  assert.equal(
    game.minigameMenu.children[0].children.at(-1).textContent,
    '플레이'
  );
});

test('Repeated rendering does not duplicate cards', () => {
  const game = setup();

  for (let i = 0; i < 5; i++) {
    game.context.renderMinigameMenu();
  }

  assert.equal(game.minigameMenu.children.length, 2);
});

test('Access loss closes panel and cancels game', () => {
  const game = setup();

  registerMock(game);

  game.context.openMinigamePanel();
  game.context.launchMinigame('lounge-memory');

  game.setAllowed(false);

  game.context.updateMinigameAccess();

  assert.equal(game.minigamePanel.hidden, true);

  assert.equal(
    game.minigameStore.getActiveSession(),
    null
  );
});

test('Minigame panel pauses main game loop', () => {
  assert.ok(
    /if \(!minigamePanel.hidden\)\s*\{[^}]*keys.clear\(\);[^}]*requestAnimationFrame\(gameLoop\);[^}]*return;/
      .test(extract('gameLoop'))
  );
});

test('Other modal open functions have guards', () => {
  for (const name of [
    'openCareer',
    'openEconomy',
    'canOpenCafeteria',
    'canOpenLounge',
    'canOpenRestroom'
  ]) {
    assert.ok(
      extract(name).includes('!minigamePanel.hidden'),
      name
    );
  }
});

test('Menu rendering uses safe text nodes', () => {
  assert.ok(
    extract('renderMinigameMenu').includes('textContent')
  );

  assert.ok(
    !extract('renderMinigameMenu').includes('innerHTML')
  );
});

test('Access refreshed in render loop', () => {
  assert.ok(
    /updateCareerAccess\(\);\s*updateMinigameAccess\(\);/
      .test(source)
  );
});

test('Accessible mobile modal', () => {
  assert.ok(
    html.includes('aria-labelledby="minigame-title"')
  );

  assert.ok(
    html.includes('aria-live="polite"')
  );

  assert.ok(
    html.includes('.kanet-mobile .minigame-window')
  );
});