import {readOfficeHTMLForTest} from './office-html-test-helper.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

import {
  RANKS,
  getNextRank,
  getRankProgress
} from '../src/career.mjs';

import {
  getCareerAccess
} from '../src/career-permissions.mjs';

const source = readFileSync(
  new URL('../src/office.mjs', import.meta.url),
  'utf8'
);

const html = readOfficeHTMLForTest();

for (const id of [
  'career-open',
  'career-panel',
  'career-close',
  'career-title',
  'career-current-rank',
  'career-current-xp',
  'career-current-salary',
  'career-current-difficulty',
  'career-next-rank',
  'career-next-xp',
  'career-progress',
  'career-rank-list',
  'career-permission-count',
  'career-permission-list'
]) {
  test(`Unique element: ${id}`, () => {
    assert.equal(
      html.split(`id="${id}"`).length - 1,
      1
    );
  });
}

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
    style: {},
    textContent: '',
    className: '',
    value: 0,
    hidden: true,

    append(...children) {
      this.children.push(...children);
    },

    appendChild(child) {
      this.children.push(child);
    },

    replaceChildren() {
      this.children = [];
    },

    focus() {}
  };
}

function setup(xp = 0) {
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

  const career = { xp };

  const careerRankList =
    document.getElementById('career-rank-list');

  const careerPermissionList =
    document.getElementById('career-permission-list');

  const context = vm.createContext({
    minigamePanel: { hidden: true },
    document,
    career,
    careerRankList,
    careerPermissionList,
    getCareerAccess,
    getNextRank,
    getRankProgress,
    CAREER_RANKS: RANKS,

    formatEconomyMoney(amount) {
      return `${amount.toLocaleString('ko-KR')}원`;
    }
  });

  vm.runInContext(
    extract('renderCareerPanel'),
    context
  );

  return {
    career,
    careerRankList,
    careerPermissionList,

    render: () => context.renderCareerPanel(),

    text: id =>
      document.getElementById(id).textContent,

    value: id =>
      document.getElementById(id).value
  };
}

test('Intern career information', () => {
  const game = setup();

  assert.equal(game.render(), true);
  assert.equal(game.text('career-current-rank'), '인턴');
  assert.equal(game.text('career-current-xp'), '0 XP');
  assert.equal(game.text('career-current-salary'), '80,000원');
  assert.equal(game.text('career-current-difficulty'), '★☆☆☆☆');
});

test('Next promotion information', () => {
  const game = setup(100);

  game.render();

  assert.equal(
    game.text('career-next-rank'),
    '신입 엔지니어'
  );

  assert.equal(
    game.text('career-next-xp'),
    '승진까지 50 XP'
  );

  assert.ok(
    Math.abs(
      game.value('career-progress') - 100 / 150 * 100
    ) < 0.001
  );
});

test('All seven ranks displayed', () => {
  const game = setup();

  game.render();

  assert.equal(game.careerRankList.children.length, 7);
});

test('Exactly one current rank', () => {
  const game = setup(800);

  game.render();

  const rows = game.careerRankList.children;

  assert.equal(
    rows.filter(
      row => row.dataset.state === 'current'
    ).length,
    1
  );

  assert.equal(rows[3].dataset.state, 'current');
});

test('Rank roadmap states', () => {
  const game = setup(800);

  game.render();

  const rows = game.careerRankList.children;

  assert.equal(
    rows.filter(
      row => row.dataset.state === 'completed'
    ).length,
    3
  );

  assert.equal(
    rows.filter(
      row => row.dataset.state === 'locked'
    ).length,
    3
  );
});

test('All ten permissions displayed', () => {
  const game = setup();

  game.render();

  assert.equal(game.careerPermissionList.children.length, 10);
});

test('Intern has one unlocked permission', () => {
  const game = setup();

  game.render();

  assert.equal(game.text('career-permission-count'), '1 / 10');

  assert.equal(
    game.careerPermissionList.children.filter(
      row => row.dataset.state === 'unlocked'
    ).length,
    1
  );
});

test('Junior permissions displayed', () => {
  const game = setup(400);

  game.render();

  assert.equal(game.text('career-permission-count'), '4 / 10');
  assert.equal(game.text('career-current-difficulty'), '★★☆☆☆');
});

test('Locked permission shows rank requirement', () => {
  const game = setup();

  game.render();

  const architecture =
    game.careerPermissionList.children[9];

  assert.equal(architecture.dataset.state, 'locked');

  assert.equal(
    architecture.children[0].children[1].textContent,
    '네트워크 아키텍트 · 8,000 XP'
  );
});

test('Architect has all permissions', () => {
  const game = setup(8000);

  game.render();

  assert.equal(game.text('career-permission-count'), '10 / 10');
  assert.equal(game.text('career-next-rank'), '최고 직급 달성');
  assert.equal(game.value('career-progress'), 100);
});

test('XP update refreshes rank and permissions', () => {
  const game = setup();

  game.render();

  game.career.xp = 1900;

  game.render();

  assert.equal(game.text('career-current-rank'), '선임 엔지니어');
  assert.equal(game.text('career-current-salary'), '300,000원');
  assert.equal(game.text('career-permission-count'), '7 / 10');
});

test('Repeated rendering does not duplicate rows', () => {
  const game = setup(400);

  game.render();
  game.render();
  game.render();

  assert.equal(game.careerRankList.children.length, 7);
  assert.equal(game.careerPermissionList.children.length, 10);
});

test('Rendering does not modify player XP', () => {
  const game = setup(1500);

  game.render();

  assert.equal(game.career.xp, 1500);
});

test('Invalid XP handled safely', () => {
  const game = setup(-1);

  assert.equal(game.render(), false);
});

test('Safe text rendering', () => {
  const render = extract('renderCareerPanel');

  assert.ok(render.includes('textContent'));
  assert.ok(!render.includes('innerHTML'));
});

test('Finance and career modals cannot overlap', () => {
  assert.ok(
    extract('canOpenCareer').includes(
      'economyPanel.hidden'
    )
  );

  assert.ok(
    extract('openEconomy').includes(
      '!careerPanel.hidden'
    )
  );
});

test('Finance button hidden during career modal', () => {
  assert.ok(
    extract('updateEconomyAccess').includes(
      '!careerPanel.hidden'
    )
  );
});

test('Facility access blocked during career modal', () => {
  for (const name of [
    'canOpenCafeteria',
    'canOpenLounge',
    'canOpenRestroom'
  ]) {
    assert.ok(
      extract(name).includes('careerPanel.hidden'),
      name
    );

    assert.ok(
      extract(name).includes('economyPanel.hidden'),
      name
    );
  }
});

test('Career panel pauses gameplay', () => {
  assert.ok(
    /if \(!careerPanel.hidden\)\s*\{[^}]*keys.clear\(\);[^}]*requestAnimationFrame\(gameLoop\);[^}]*return;/
      .test(extract('gameLoop'))
  );
});

test('Career access refreshed by render', () => {
  assert.ok(
    /updateRestroomAccess\(\);\s*updateEconomyAccess\(\);\s*updateCareerAccess\(\);/
      .test(source)
  );
});

test('Career buttons connected', () => {
  assert.ok(
    source.includes(
      "careerOpenButton.addEventListener('click', openCareer)"
    )
  );

  assert.ok(
    source.includes(
      "careerCloseButton.addEventListener('click', closeCareer)"
    )
  );
});

test('Accessible modal and mobile layout', () => {
  assert.ok(
    html.includes('aria-labelledby="career-title"')
  );

  assert.ok(
    html.includes('.kanet-mobile .career-window')
  );

  assert.ok(
    html.includes('#career-panel[hidden]')
  );
});

test('Modal closes without recursive access updates', () => {
  assert.ok(
    !extract('closeCareer').includes('updateCareerAccess()')
  );
});

test('Repeated open is blocked', () => {
  assert.ok(
    extract('openCareer').includes('!careerPanel.hidden')
  );
});

test('Career modal open and close behavior', () => {
  const careerPanel = element();
  const careerOpenButton = element();
  const careerCloseButton = element();
  const economyOpenButton = element();
  const economyPanel = element();

  const keys = new Set(['KeyW']);

  const player = {
    moving: true,
    walkFrame: 3
  };

  let allowed = true;
  let renderCount = 0;

  const context = vm.createContext({
    minigamePanel: { hidden: true },
    careerPanel,
    careerOpenButton,
    careerCloseButton,
    economyOpenButton,
    economyPanel,
    keys,
    player,

    canOpenEconomy: () => allowed,

    renderCareerPanel() {
      renderCount++;
      return true;
    },

    updateEconomyAccess() {
      economyOpenButton.hidden =
        !allowed || !careerPanel.hidden;
    }
  });

  vm.runInContext(
    [
      'canOpenCareer',
      'openCareer',
      'closeCareer',
      'updateCareerAccess'
    ].map(extract).join('\n'),
    context
  );

  context.openCareer();

  assert.equal(careerPanel.hidden, false);
  assert.equal(careerOpenButton.hidden, true);
  assert.equal(economyOpenButton.hidden, true);
  assert.equal(keys.size, 0);
  assert.equal(player.moving, false);
  assert.equal(player.walkFrame, 0);

  context.openCareer();

  assert.equal(renderCount, 1);

  context.closeCareer();

  assert.equal(careerPanel.hidden, true);
  assert.equal(careerOpenButton.hidden, false);
  assert.equal(economyOpenButton.hidden, false);

  economyPanel.hidden = false;

  context.openCareer();

  assert.equal(careerPanel.hidden, true);

  economyPanel.hidden = true;

  context.openCareer();

  allowed = false;

  context.updateCareerAccess();

  assert.equal(careerPanel.hidden, true);
  assert.equal(careerOpenButton.hidden, true);
});