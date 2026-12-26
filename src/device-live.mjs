import {
  getDeviceReport
} from './device-monitor.mjs';

export const LIVE_DEVICE_IDS = Object.freeze([
  'RACK-01',
  'NOC-01'
]);

function unavailableReport(base) {
  return {
    ...base,

    simulated: false,
    liveAvailable: false,

    status: '조회 불가',

    metrics: [],

    information: [
      ['업무 데이터', '조회할 수 없습니다.'],
      ['확인 방법', '점검창을 다시 열어 주세요.']
    ],

    detailName: '상태',

    details: [
      ['장비 정보', '확인 불가']
    ]
  };
}

function safeAddress(value) {
  if (
    typeof value !== 'string' ||
    !/^\d{1,3}(\.\d{1,3}){3}$/.test(value)
  ) {
    return '미설정';
  }

  if (
    value.split('.').some(
      part => Number(part) > 255
    )
  ) {
    return '주소 오류';
  }

  return value;
}

export function getRoomReport(id, quest, store) {
  const base = getDeviceReport(id);

  if (!base) {
    return null;
  }

  if (
    !quest?.dynamic ||
    !LIVE_DEVICE_IDS.includes(id)
  ) {
    return base;
  }

  try {
    const key = quest.missionId ?? quest.id;

    if (
      typeof key !== 'string' ||
      !key ||
      (quest.id && quest.id !== key)
    ) {
      return unavailableReport(base);
    }

    const record = store.get(key);
    const lab = record?.working;
    const routers = lab?.routers;

    if (
      record?.id !== key ||
      record.status !== 'active' ||
      lab?.id !== key ||
      !Array.isArray(routers) ||
      !routers.length
    ) {
      return unavailableReport(base);
    }

    let totalPorts = 0;
    let activePorts = 0;
    let savedRouters = 0;
    let totalRoutes = 0;

    const portRows = [];
    const routerRows = [];

    for (const router of routers) {
      if (
        typeof router?.id !== 'string' ||
        !router.id ||
        !Array.isArray(router.ports) ||
        !router.ports.length ||
        !Array.isArray(router.routes) ||
        typeof router.saved !== 'boolean'
      ) {
        return unavailableReport(base);
      }

      let routerActivePorts = 0;

      for (const port of router.ports) {
        if (
          typeof port?.name !== 'string' ||
          !port.name ||
          typeof port.up !== 'boolean'
        ) {
          return unavailableReport(base);
        }

        totalPorts++;

        if (port.up) {
          activePorts++;
          routerActivePorts++;
        }

        const portName =
          router.id + ' · ' + port.name;

        portRows.push([
          portName,
          port.up ? 'UP' : 'DOWN'
        ]);

        portRows.push([
          'IP 주소',
          safeAddress(port.ip)
        ]);

        portRows.push([
          '서브넷 마스크',
          safeAddress(port.mask)
        ]);
      }

      if (router.saved) {
        savedRouters++;
      }

      totalRoutes += router.routes.length;

      routerRows.push([
        router.id + ' · 활성 포트',
        routerActivePorts + ' / ' + router.ports.length
      ]);

      routerRows.push([
        router.id + ' · 정적 경로',
        router.routes.length + '개'
      ]);

      routerRows.push([
        router.id + ' · 설정 저장',
        router.saved ? '완료' : '미저장'
      ]);
    }

    const inactivePorts = totalPorts - activePorts;

    const portPercent = Math.round(
      activePorts * 100 / totalPorts
    );

    const savePercent = Math.round(
      savedRouters * 100 / routers.length
    );

    const isNOC = id === 'NOC-01';

    let status = '포트 활성';

    if (inactivePorts > 0) {
      status = 'DOWN 포트 있음';
    } else if (savedRouters < routers.length) {
      status = '미저장';
    }

    return {
      ...base,

      simulated: false,
      liveAvailable: true,

      missionId: key,

      status,

      metrics: [
        ['포트 활성률', portPercent],
        ['설정 저장률', savePercent]
      ],

      information: [
        [
          '진행 업무',
          record.title || quest.title || '동적 업무'
        ],

        ['라우터 수', routers.length + '대'],

        ['전체 인터페이스', totalPorts + '개'],

        ['활성 인터페이스', activePorts + '개'],

        ['비활성 인터페이스', inactivePorts + '개'],

        ['등록된 정적 경로', totalRoutes + '개'],

        [
          '설정 저장 장비',
          savedRouters + ' / ' + routers.length
        ],

        [
          '통신 확인',
          '업무용 컴퓨터에서 통신 시험'
        ],

        ...(!isNOC ? routerRows : [])
      ],

      detailName:
        isNOC
          ? '라우터별 현황'
          : '인터페이스',

      details:
        isNOC
          ? routerRows
          : portRows,

      statistics: {
        routerCount: routers.length,
        totalPorts,
        activePorts,
        inactivePorts,
        savedRouters,
        totalRoutes
      }
    };

  } catch {
    return unavailableReport(base);
  }
}