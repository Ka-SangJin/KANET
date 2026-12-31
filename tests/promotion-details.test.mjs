import {readOfficeHTMLForTest} from './office-html-test-helper.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

import {
  RANKS,
  getRank
} from '../src/career.mjs';

import {
  getPromotionDetails,
  getRankPermissions
} from '../src/career-permissions.mjs';

const source = readFileSync(
  new URL('../src/office.mjs', import.meta.url),
  'utf8'
);

const html = readOfficeHTMLForTest();

for (const id of [
  'promotion-title',
  'promotion-details',
  'promotion-levels',
  'promotion-salary-change',
  'promotion-difficulty-change',
  'promotion-current-xp',
  'promotion-unlocks',
  'promotion-unlock-count',
  'promotion-next-rank',
  'promotion-next-xp'
]) {
  test(`Unique element: ${id}`, () => {
    assert.equal(
      html.split(`id="${id}"`).length - 1,
      1
    );
  });
}

for (let i = 1; i < RANKS.length; i++) {
  const oldRank = RANKS[i - 1];
  const newRank = RANKS[i];

  test(`Promotion: ${oldRank.id} -> ${newRank.id}`, () => {
    const details = getPromotionDetails(
      oldRank.id,
      newRank.id,
      newRank.xp
    );

    assert.ok(details);
    assert.equal(details.levelsGained, 1);

    assert.equal(
      details.salaryIncrease,
      newRank.salary - oldRank.salary
    );

    assert.equal(
      details.difficultyIncrease,
      newRank.difficulty - oldRank.difficulty
    );

    assert.equal(
      details.unlockedPermissions.length,
      getRankPermissions(newRank.xp).length -
      getRankPermissions(oldRank.xp).length
    );
  });
}

test('Intern promotion increases salary by 40000', () => {
  const result = getPromotionDetails(
    'intern',
    'entry',
    150
  );

  assert.equal(result.salaryIncrease, 40000);
  assert.equal(result.difficultyIncrease, 0);

  assert.deepEqual(
    result.unlockedPermissions.map(item => item.id),
    ['maintenance']
  );
});

test('Junior promotion unlocks server and routing', () => {
  const result = getPromotionDetails(
    'entry',
    'junior',
    400
  );

  assert.deepEqual(
    result.unlockedPermissions.map(item => item.id),
    ['server', 'routing']
  );

  assert.equal(result.difficultyIncrease, 1);
});

test('Multiple rank promotion', () => {
  const result = getPromotionDetails(
    'intern',
    'senior',
    1950
  );

  assert.equal(result.levelsGained, 4);
  assert.equal(result.salaryIncrease, 220000);
  assert.equal(result.difficultyIncrease, 3);
  assert.equal(result.unlockedPermissions.length, 6);
  assert.equal(result.remainingXP, 2050);
});

test('Direct promotion to highest rank', () => {
  const result = getPromotionDetails(
    'intern',
    'architect',
    8000
  );

  assert.equal(result.levelsGained, 6);
  assert.equal(result.unlockedPermissions.length, 9);
  assert.equal(result.salaryIncrease, 470000);
  assert.equal(result.isMaxRank, true);
  assert.equal(result.nextRank, null);
  assert.equal(result.remainingXP, 0);
});

test('Next promotion uses actual XP', () => {
  const result = getPromotionDetails(
    'entry',
    'junior',
    550
  );

  assert.equal(result.remainingXP, 250);
  assert.equal(result.currentXP, 550);
});

test('Same rank is not a promotion', () => {
  assert.equal(
    getPromotionDetails('junior', 'junior', 500),
    null
  );
});

test('Demotion is rejected', () => {
  assert.equal(
    getPromotionDetails('senior', 'junior', 500),
    null
  );
});

test('Unknown rank is rejected', () => {
  assert.equal(
    getPromotionDetails('unknown', 'junior', 400),
    null
  );
});

test('Insufficient XP rejected', () => {
  assert.equal(
    getPromotionDetails('entry', 'junior', 399),
    null
  );
});

test('Mismatched rank and XP rejected', () => {
  assert.equal(
    getPromotionDetails('intern', 'entry', 800),
    null
  );
});

test('Invalid XP rejected', () => {
  for (const xp of [
    -1,
    NaN,
    Infinity,
    150.5,
    '150'
  ]) {
    assert.equal(
      getPromotionDetails('intern', 'entry', xp),
      null
    );
  }
});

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
    style: {},
    textContent: '',
    className: '',
    hidden: true,
    scrollTop: 100,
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

    focus() {
      this.focused = true;
    }
  };
}

function setup(xp) {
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

  const promotionOverlay = element();
  const promotionConfirm = element();

  const keys = new Set(['KeyW']);

  const player = {
    moving: true,
    walkFrame: 3
  };

  const context = vm.createContext({
    minigamePanel: { hidden: true },
    document,
    career,
    promotionOverlay,
    promotionConfirm,
    keys,
    player,
    isPromotionOpen: false,
    interactionUI: element(),
    computerInteraction: element(),
    getPromotionDetails,

    formatEconomyMoney(amount) {
      return `${amount.toLocaleString('ko-KR')}원`;
    }
  });

  vm.runInContext(
    [
      'renderPromotionDetails',
      'showPromotion',
      'closePromotion'
    ].map(extract).join('\n'),
    context
  );

  return {
    career,
    context,
    player,
    keys,
    promotionOverlay,
    promotionConfirm,

    render(oldXP, newXP) {
      return context.renderPromotionDetails(
        getRank(oldXP),
        getRank(newXP)
      );
    },

    show(oldXP, newXP) {
      context.showPromotion(
        getRank(oldXP),
        getRank(newXP)
      );
    },

    get: id => document.getElementById(id),

    text: id =>
      document.getElementById(id).textContent
  };
}

test('Salary increase rendered', () => {
  const game = setup(150);

  assert.equal(game.render(0, 150), true);

  assert.equal(
    game.text('promotion-salary-change'),
    '+40,000원'
  );
});

test('Unchanged difficulty rendered', () => {
  const game = setup(150);

  game.render(0, 150);

  assert.equal(
    game.text('promotion-difficulty-change'),
    '★ 1 유지'
  );
});

test('Increased difficulty rendered', () => {
  const game = setup(400);

  game.render(150, 400);

  assert.equal(
    game.text('promotion-difficulty-change'),
    '★ 1 → 2'
  );
});

test('New permission names rendered', () => {
  const game = setup(400);

  game.render(150, 400);

  const rows = game.get(
    'promotion-unlocks'
  ).children;

  assert.equal(rows.length, 2);

  assert.equal(
    rows[0].children[1].textContent,
    '서버망 관리'
  );

  assert.equal(
    rows[1].children[1].textContent,
    '라우팅 관리'
  );

  assert.equal(
    game.text('promotion-unlock-count'),
    '2개 해금'
  );
});

test('Multiple promotions rendered', () => {
  const game = setup(1950);

  game.render(0, 1900);

  assert.equal(
    game.text('promotion-levels'),
    '4단계 특별 승진'
  );

  assert.equal(
    game.get('promotion-unlocks').children.length,
    6
  );
});

test('Next rank and remaining XP rendered', () => {
  const game = setup(550);

  game.render(150, 400);

  assert.equal(
    game.text('promotion-next-rank'),
    '네트워크 엔지니어'
  );

  assert.equal(
    game.text('promotion-next-xp'),
    '다음 승진까지 250 XP'
  );
});

test('Maximum rank rendered', () => {
  const game = setup(8000);

  game.render(4000, 8000);

  assert.equal(
    game.text('promotion-next-rank'),
    '최고 직급 달성'
  );

  assert.equal(
    game.text('promotion-next-xp'),
    '모든 직급 및 업무 권한 해금 완료'
  );
});

test('Repeated render does not duplicate permissions', () => {
  const game = setup(400);

  game.render(150, 400);
  game.render(150, 400);

  assert.equal(
    game.get('promotion-unlocks').children.length,
    2
  );
});

test('Previous promotion details are cleared', () => {
  const game = setup(400);

  game.render(150, 400);

  game.career.xp = 800;

  game.render(400, 800);

  const rows = game.get(
    'promotion-unlocks'
  ).children;

  assert.equal(rows.length, 1);

  assert.equal(
    rows[0].children[1].textContent,
    '복합 장애 대응'
  );
});

test('Invalid promotion hides additional details', () => {
  const game = setup(150);

  game.render(0, 150);

  assert.equal(
    game.render(150, 150),
    false
  );

  assert.equal(
    game.get('promotion-details').hidden,
    true
  );

  assert.equal(
    game.get('promotion-unlocks').children.length,
    0
  );
});

test('Promotion popup opens and stops movement', () => {
  const game = setup(150);

  game.show(0, 150);

  assert.equal(game.context.isPromotionOpen, true);
  assert.equal(game.promotionOverlay.hidden, false);
  assert.equal(game.player.moving, false);
  assert.equal(game.player.walkFrame, 0);
  assert.equal(game.keys.size, 0);
  assert.equal(game.promotionConfirm.focused, true);

  assert.equal(
    game.get('promotion-window').scrollTop,
    0
  );
});

test('Promotion popup closes normally', () => {
  const game = setup(150);

  game.show(0, 150);
  game.context.closePromotion();

  assert.equal(game.context.isPromotionOpen, false);
  assert.equal(game.promotionOverlay.hidden, true);
});

test('Rendering does not modify career XP', () => {
  const game = setup(550);

  game.render(150, 400);

  assert.equal(game.career.xp, 550);
});

test('Permission rendering uses textContent', () => {
  const render = extract('renderPromotionDetails');

  assert.ok(render.includes('label.textContent'));
  assert.ok(!render.includes('innerHTML'));
});

test('Meeting promotion call preserved', () => {
  assert.ok(
    /closeMeetingBriefing\(\);\s*showPromotion\(oldRank, newRank\)/
      .test(source)
  );
});

test('Mission reward promotion call preserved', () => {
  assert.ok(
    /pendingPromotion = null;\s*showPromotion\(oldRank, newRank\)/
      .test(source)
  );
});

test('Accessible and scrollable promotion popup', () => {
  assert.ok(
    html.includes('aria-labelledby="promotion-title"')
  );

  assert.ok(
    html.includes('.kanet-mobile #promotion-details')
  );

  assert.ok(
    html.includes('max-height: 88dvh')
  );
});