import {
  evaluate
} from './engine.mjs';

export const SIGNAL_STATES = Object.freeze({
  NORMAL: 'normal',
  FAULT: 'fault',
  UNSAVED: 'unsaved',
  CONFIG: 'config',
  UNKNOWN: 'unknown',
  STANDBY: 'standby'
});

const SIGNAL_INFO = Object.freeze({
  normal: {
    label: '정상',
    english: 'ONLINE',
    color: '#65efaf'
  },

  fault: {
    label: '통신 장애',
    english: 'FAULT',
    color: '#ff6565'
  },

  unsaved: {
    label: '설정 미저장',
    english: 'UNSAVED',
    color: '#ffae54'
  },

  config: {
    label: '구성 확인 필요',
    english: 'CHECK',
    color: '#efcf65'
  },

  unknown: {
    label: '상태 확인 불가',
    english: 'UNKNOWN',
    color: '#a5b5c4'
  },

  standby: {
    label: '대기 중',
    english: 'STANDBY',
    color: '#78b9dc'
  }
});

export function createSignal(
  state,
  extra = {}
) {
  const valid = Object.hasOwn(SIGNAL_INFO, state)
    ? state
    : SIGNAL_STATES.UNKNOWN;

  return {
    connected: null,
    saved: null,
    configOK: null,
    success: false,

    routers: [],

    ...extra,

    state: valid,

    ...SIGNAL_INFO[valid]
  };
}

export function classifyEvaluation(result) {
  if (
    !result ||
    typeof result.connected !== 'boolean' ||
    typeof result.configOK !== 'boolean' ||
    typeof result.saved !== 'boolean' ||
    typeof result.success !== 'boolean'
  ) {
    return SIGNAL_STATES.UNKNOWN;
  }

  if (!result.connected) {
    return SIGNAL_STATES.FAULT;
  }

  if (!result.configOK) {
    return SIGNAL_STATES.CONFIG;
  }

  if (!result.saved) {
    return SIGNAL_STATES.UNSAVED;
  }

  return result.success
    ? SIGNAL_STATES.NORMAL
    : SIGNAL_STATES.UNKNOWN;
}

export function analyzeServerSignal(lab) {
  try {
    if (
      !lab ||
      !Array.isArray(lab.routers) ||
      lab.routers.length === 0
    ) {
      return createSignal(SIGNAL_STATES.UNKNOWN);
    }

    const routers = lab.routers.map(router => {
      if (
        typeof router.id !== 'string' ||
        typeof router.saved !== 'boolean' ||
        !Array.isArray(router.ports) ||
        !router.ports.length
      ) {
        throw new Error('Invalid router');
      }

      return {
        id: router.id,
        saved: router.saved,

        ports: router.ports.map(port => {
          if (
            typeof port.name !== 'string' ||
            typeof port.up !== 'boolean'
          ) {
            throw new Error('Invalid interface');
          }

          return {
            name: port.name,
            up: port.up
          };
        })
      };
    });

    const result = evaluate(lab);

    const state = classifyEvaluation(result);

    if (state === SIGNAL_STATES.UNKNOWN) {
      return createSignal(state);
    }

    return createSignal(state, {
      connected: result.connected,
      saved: result.saved,
      configOK: result.configOK,
      success: result.success,
      routers
    });

  } catch {
    return createSignal(SIGNAL_STATES.UNKNOWN);
  }
}

export function getServerSignal(quest, store) {
  if (!quest?.dynamic) {
    return createSignal(SIGNAL_STATES.STANDBY);
  }

  try {
    const id = quest.missionId ?? quest.id;

    if (
      typeof id !== 'string' ||
      !id ||
      (quest.id && quest.id !== id)
    ) {
      return createSignal(SIGNAL_STATES.UNKNOWN);
    }

    const record = store.get(id);

    if (
      !record ||
      record.id !== id ||
      record.status !== 'active' ||
      record.working?.id !== id
    ) {
      return createSignal(SIGNAL_STATES.UNKNOWN);
    }

    return analyzeServerSignal(record.working);

  } catch {
    return createSignal(SIGNAL_STATES.UNKNOWN);
  }
}

// ========================================
// 장비 상태 캐싱
// ========================================

export function createServerSignalCache({
  interval = 1000,
  now = Date.now
} = {}) {
  if (
    !Number.isFinite(interval) ||
    interval <= 0
  ) {
    throw new Error('Invalid cache interval');
  }

  let cached = null;
  let previousKey = null;
  let lastUpdate = -Infinity;

  function read(quest, store, force = false) {
    const time = now();

    const key = quest?.dynamic
      ? JSON.stringify([
          quest.id,
          quest.missionId
        ])
      : 'standby';

    if (
      !force &&
      cached &&
      key === previousKey &&
      time >= lastUpdate &&
      time - lastUpdate < interval
    ) {
      return cached;
    }

    cached = getServerSignal(quest, store);

    lastUpdate = time;
    previousKey = key;

    return cached;
  }

  function invalidate() {
    cached = null;
    previousKey = null;
    lastUpdate = -Infinity;
  }

  return Object.freeze({
    read,
    invalidate
  });
}

// ========================================
// 기존 관리창에 엔진 판정 결과 추가
// ========================================

export function attachServerSignal(report, signal) {
  if (
    !report ||
    !report.liveAvailable ||
    !signal ||
    signal.state === 'standby'
  ) {
    return report;
  }

  const connection =
    signal.connected === null
      ? '확인 불가'
      : signal.connected
        ? '통신 성공'
        : '통신 실패';

  const configuration =
    signal.configOK === null
      ? '확인 불가'
      : signal.configOK
        ? '충족'
        : '미충족';

  const saved =
    signal.saved === null
      ? '확인 불가'
      : signal.saved
        ? '완료'
        : '미저장';

  return {
    ...report,

    status: signal.label,

    information: [
      ['양방향 통신', connection],
      ['필수 구성', configuration],
      ['필수 장비 설정 저장', saved],

      ...report.information.filter(
        row => row[0] !== '통신 확인'
      )
    ]
  };
}

// ========================================
// 서버 랙 상태 시각화
// ========================================

function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;

  ctx.fillRect(
    Math.round(x),
    Math.round(y),
    Math.round(w),
    Math.round(h)
  );
}

function drawText(ctx, value, x, y, color, size = 8) {
  ctx.fillStyle = color;

  ctx.font = `bold ${size}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillText(value, x, y);
}

export function isSignalLit(signal, time) {
  if (signal?.state === 'fault') {
    return Math.floor(time / 450) % 2 === 0;
  }

  return true;
}

export function drawRackSignal(ctx, signal, time) {
  if (!signal || signal.state === 'standby') {
    return;
  }

  ctx.save();

  try {
    const x = 88;
    const y = 78;

    const lit = isSignalLit(signal, time);

    const color = lit
      ? signal.color
      : '#843d48';

    // 랙 위 상태 표시

    rect(ctx, x - 2, y - 17, 76, 14, '#0d1b26');

    rect(ctx, x - 2, y - 17, 76, 1, color);

    rect(ctx, x - 2, y - 4, 76, 1, color);

    rect(ctx, x + 3, y - 12, 4, 4, color);

    drawText(
      ctx,
      signal.english,
      x + 39,
      y - 10,
      color,
      8
    );

    // 기존 모의 장비 슬롯을 실제 포트 표시로 교체

    rect(ctx, x + 9, y + 16, 54, 68, '#0c1720');

    if (signal.state === 'unknown') {
      drawText(
        ctx,
        'NO DATA',
        x + 36,
        y + 48,
        '#93a7b8',
        8
      );

      return;
    }

    const routers = signal.routers.slice(0, 4);

    routers.forEach((router, index) => {
      const sy = y + 17 + index * 16;

      rect(ctx, x + 10, sy, 52, 14, '#344b5a');

      rect(ctx, x + 11, sy + 1, 50, 1, '#587182');

      drawText(
        ctx,
        router.id.slice(0, 3),
        x + 18,
        sy + 7,
        '#c0dae9',
        7
      );

      // 포트 표시

      for (let p = 0; p < 4; p++) {
        const port = router.ports[p];

        const px = x + 26 + p * 7;

        rect(ctx, px, sy + 5, 6, 6, '#101b25');

        if (!port) {
          rect(ctx, px + 1, sy + 6, 4, 3, '#243744');
          continue;
        }

        const portColor = port.up
          ? '#68e6a1'
          : '#ff6262';

        rect(ctx, px + 1, sy + 6, 4, 3, portColor);

        // 장비 활동 LED는 시각 효과용

        if (
          port.up &&
          Math.floor(time / 180 + p + index) % 3 === 0
        ) {
          rect(ctx, px + 2, sy + 2, 2, 2, '#75ceff');
        }
      }

      // 설정 저장 상태

      rect(
        ctx,
        x + 56,
        sy + 4,
        3,
        6,
        router.saved
          ? '#62d9a0'
          : '#edb55d'
      );
    });

    // 미사용 랙 슬롯

    for (let i = routers.length; i < 4; i++) {
      const sy = y + 17 + i * 16;

      rect(ctx, x + 10, sy, 52, 14, '#1a2c39');

      for (let j = 0; j < 10; j++) {
        rect(
          ctx,
          x + 13 + j * 5,
          sy + 4,
          2,
          6,
          '#304553'
        );
      }
    }

    // 랙 상태 표시등

    rect(ctx, x + 9, y + 13, 54, 2, color);

    if (signal.state === 'fault') {
      rect(ctx, x + 66, y + 6, 4, 8, color);
    }

  } finally {
    ctx.restore();
  }
}

// ========================================
// 관제 콘솔 경고 표시
// ========================================

export function drawConsoleSignal(ctx, signal, time) {
  if (!signal || signal.state === 'standby') {
    return;
  }

  ctx.save();

  try {
    const lit = isSignalLit(signal, time);

    const color = lit
      ? signal.color
      : '#9b5057';

    rect(ctx, 261, 205, 118, 12, '#0a1c29');

    rect(ctx, 261, 205, 118, 1, color);

    rect(ctx, 265, 209, 4, 4, color);

    drawText(
      ctx,
      'NOC / ' + signal.english,
      324,
      211,
      color,
      8
    );

    // 중앙 모니터의 통신 상태

    rect(ctx, 304, 221, 32, 23, '#112b38');

    const centerColor =
      signal.connected === true
        ? '#69dfaa'
        : signal.connected === false
          ? color
          : '#95a9b8';

    const status =
      signal.connected === true
        ? 'OK'
        : signal.connected === false
          ? 'FAIL'
          : 'N/A';

    drawText(
      ctx,
      status,
      320,
      230,
      centerColor,
      9
    );

    rect(ctx, 309, 238, 22, 2, centerColor);

  } finally {
    ctx.restore();
  }
}