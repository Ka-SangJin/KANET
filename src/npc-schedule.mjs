const schedules = {
  barista: [
    [0, 'cafe', 'cafe-closed'],
    [8, 'cafe', 'barista-service'],
    [22, 'cafe', 'cafe-closed']
  ],
  ceo: [
    [0, 'ceo-office', 'standby'],
    [9, 'ceo-office', 'executive'],
    [10, 'meeting-room', 'meeting'],
    [11, 'ceo-office', 'executive'],
    [12, 'cafeteria', 'lunch'],
    [13, 'ceo-office', 'executive'],
    [15, 'hallway', 'patrol'],
    [16, 'ceo-office', 'executive'],
    [18, 'ceo-office', 'standby']
  ],

  infra_engineer: [
    [0, 'server-room', 'standby'],
    [9, 'server-room', 'inspection'],
    [12, 'cafeteria', 'lunch'],
    [13, 'server-room', 'maintenance'],
    [16, 'lounge', 'break'],
    [16.5, 'server-room', 'inspection'],
    [18, 'server-room', 'standby']
  ],

  project_manager: [
    [0, 'meeting-room', 'standby'],
    [9, 'meeting-room', 'planning'],
    [10, 'meeting-room', 'meeting'],
    [12, 'cafeteria', 'lunch'],
    [13, 'meeting-room', 'planning'],
    [15, 'meeting-room', 'meeting'],
    [17, 'meeting-room', 'reporting'],
    [18, 'meeting-room', 'standby']
  ],

  colleague: [
    [0, 'lounge', 'standby'],
    [9, 'server-room', 'inspection'],
    [11, 'lounge', 'break'],
    [11.5, 'server-room', 'maintenance'],
    [12, 'cafeteria', 'lunch'],
    [13, 'server-room', 'inspection'],
    [15, 'lounge', 'break'],
    [15.5, 'server-room', 'maintenance'],
    [18, 'lounge', 'standby']
  ],

  cafeteria_staff: [
    [0, 'cafeteria', 'standby'],
    [9, 'cafeteria', 'preparation'],
    [11, 'cafeteria', 'serving'],
    [14, 'cafeteria', 'cleaning'],
    [15, 'cafeteria', 'preparation'],
    [18, 'cafeteria', 'standby']
  ],

  receptionist: [
    [0, 'lobby', 'standby'],
    [9, 'lobby', 'reception'],
    [12, 'cafeteria', 'lunch'],
    [13, 'lobby', 'reception'],
    [18, 'lobby', 'standby']
  ],

  security: [
    [0, 'lobby', 'security'],
    [10, 'hallway', 'patrol'],
    [10.5, 'lobby', 'security'],
    [12.5, 'cafeteria', 'lunch'],
    [13, 'lobby', 'security'],
    [15, 'hallway', 'patrol'],
    [15.5, 'lobby', 'security']
  ]
};

export const ACTIVITY_LABELS = Object.freeze({
  'barista-service': '음료 제조 및 주문 접수',
  'cafe-closed': '영업 종료',
  executive: '경영 업무 중',
  standby: '대기 중',
  inspection: '장비 점검 중',
  maintenance: '유지보수 중',
  lunch: '식사 중',
  break: '휴식 중',
  planning: '업무 계획 중',
  meeting: '회의 중',
  reporting: '보고서 작성 중',
  preparation: '식사 준비 중',
  serving: '배식 중',
  cleaning: '정리 중',
  reception: '방문객 안내 중',
  security: '보안 업무 중',
  patrol: '순찰 중'
});

export const NPC_SCHEDULES = Object.freeze(
  Object.fromEntries(
    Object.entries(schedules).map(([id, entries]) => [
      id,
      Object.freeze(entries.map(([hour, mapId, activity]) =>
        Object.freeze({ hour, mapId, activity })
      ))
    ])
  )
);

export function normalizeHour(hour) {
  if (!Number.isFinite(hour)) return 0;
  return ((hour % 24) + 24) % 24;
}

export function getNPCSchedule(id, hour) {
  if (!Object.hasOwn(NPC_SCHEDULES,id)) return null;

  const entries = NPC_SCHEDULES[id];

  const time = normalizeHour(hour);
  let current = entries[0];

  for (const entry of entries) {
    if (entry.hour > time) break;
    current = entry;
  }

  return {
    id,
    ...current,
    label: ACTIVITY_LABELS[current.activity]
  };
}

export function getScheduledNPCs(mapId, hour) {
  return Object.keys(NPC_SCHEDULES)
    .map(id => getNPCSchedule(id, hour))
    .filter(entry => entry.mapId === mapId);
}

export function getScheduleChanges(previousHour, currentHour) {
  const changes = [];

  for (const id of Object.keys(NPC_SCHEDULES)) {
    const previous = getNPCSchedule(id, previousHour);
    const current = getNPCSchedule(id, currentHour);

    if (
      previous.mapId !== current.mapId ||
      previous.activity !== current.activity
    ) {
      changes.push({
        id,
        previous,
        current,
        moved: previous.mapId !== current.mapId
      });
    }
  }

  return changes;
}

export function getNextNPCSchedule(id,hour){
  if(!Number.isFinite(hour))return null;

  if(!Object.hasOwn(NPC_SCHEDULES,id))return null;

  const time=normalizeHour(hour);
  const current=getNPCSchedule(id,time);

  for(let dayOffset=0;dayOffset<=1;dayOffset++){
    for(const entry of NPC_SCHEDULES[id]){
      const absolute=entry.hour+24*dayOffset;

      if(absolute<=time)continue;

      if(
        entry.mapId===current.mapId&&
        entry.activity===current.activity
      )continue;

      return {
        id,
        ...entry,
        label:ACTIVITY_LABELS[entry.activity],
        dayOffset,
        afterHours:absolute-time
      };
    }
  }

  return null;
}

export function formatScheduleTime(hour){
  if(!Number.isFinite(hour))return '';

  const minutes=Math.floor(normalizeHour(hour)*60);

  return String(Math.floor(minutes/60)).padStart(2,'0')
    +':'+String(minutes%60).padStart(2,'0');
}
