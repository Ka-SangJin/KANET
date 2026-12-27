import { initialProgress, VERSION } from './engine.mjs';

export const MEETING_SCHEDULE = Object.freeze([
  Object.freeze({
    id: 'morning',
    title: '정기 업무 브리핑',
    start: 600,
    end: 660,
    xp: 20
  }),
  Object.freeze({
    id: 'afternoon',
    title: '프로젝트 진행 회의',
    start: 900,
    end: 960,
    xp: 30
  })
]);

const validDay = day =>
  Number.isSafeInteger(day) && day >= 1;

const validTime = (hour, minute) =>
  Number.isInteger(hour) &&
  Number.isInteger(minute) &&
  hour >= 0 && hour <= 23 &&
  minute >= 0 && minute <= 59;

export function getCurrentMeeting(hour, minute = 0) {
  if (!validTime(hour, minute)) return null;

  const time = hour * 60 + minute;

  return MEETING_SCHEDULE.find(
    meeting =>
      time >= meeting.start &&
      time < meeting.end
  ) ?? null;
}

export function getNextMeeting(hour, minute = 0) {
  if (!validTime(hour, minute)) return null;

  const time = hour * 60 + minute;

  const next = MEETING_SCHEDULE.find(
    meeting => meeting.start > time
  );

  return next
    ? { ...next, tomorrow: false }
    : { ...MEETING_SCHEDULE[0], tomorrow: true };
}

export function createMeetingStore() {
  const records = new Map();

  function getKey(day, id) {
    return `${day}:${id}`;
  }

  function hasAttended(day, id) {
    return records.has(getKey(day, id));
  }

  function attend({
    day,
    hour,
    minute = 0,
    mapId,
    meetingId
  } = {}) {
    if (!validDay(day)) return null;
    if (mapId !== 'meeting-room') return null;

    const meeting = getCurrentMeeting(hour, minute);

    if (!meeting || meeting.id !== meetingId) {
      return null;
    }

    const key = getKey(day, meeting.id);

    if (records.has(key)) return null;

    const record = {
      day,
      id: meeting.id,
      xp: meeting.xp
    };

    records.set(key, record);

    return { ...record };
  }

  function getStats() {
    const list = [...records.values()];

    return {
      attended: list.length,
      totalXP: list.reduce(
        (sum, record) => sum + record.xp,
        0
      )
    };
  }

  function serialize() {
    return {
      version: 1,
      records: [...records.values()].map(
        record => ({ ...record })
      )
    };
  }

  function restore(data) {
    records.clear();

    if (
      data?.version !== 1 ||
      !Array.isArray(data.records)
    ) return false;

    for (const record of data.records) {
      if (!validDay(record?.day)) continue;

      const meeting = MEETING_SCHEDULE.find(
        item => item.id === record.id
      );

      if (!meeting) continue;

      records.set(
        getKey(record.day, meeting.id),
        {
          day: record.day,
          id: meeting.id,
          xp: meeting.xp
        }
      );
    }

    return true;
  }

  function reset() {
    records.clear();
  }

  return Object.freeze({
    attend,
    hasAttended,
    getStats,
    serialize,
    restore,
    reset
  });
}

const briefingTopics = Object.freeze([
  {
    title: '물리 계층 점검',
    content: '통신 장애가 발생하면 케이블과 인터페이스 상태부터 확인하세요.',
    command: 'show ip interface brief'
  },
  {
    title: '라우팅 테이블 점검',
    content: '목적지 네트워크에 대한 경로와 다음 홉을 확인하세요.',
    command: 'show ip route'
  },
  {
    title: '설정 백업',
    content: '장비 설정을 변경한 후에는 정상 동작을 확인하고 저장하세요.',
    command: 'copy running-config startup-config'
  },
  {
    title: '연결성 검증',
    content: '장애 복구 후에는 목적지까지 실제 통신이 가능한지 검증하세요.',
    command: 'ping'
  },
  {
    title: '장비 설정 검토',
    content: '현재 장비 설정을 확인하고 불필요하거나 잘못된 설정을 찾아보세요.',
    command: 'show running-config'
  },
  {
    title: '서브넷 점검',
    content: 'IP 주소와 서브넷 마스크가 올바르게 구성되었는지 확인하세요.',
    command: 'show ip interface brief'
  }
]);

export function createMeetingBriefing({
  meetingId,
  day = 1,
  nickname = '엔지니어',
  rank = '인턴',
  activeQuest = null
} = {}) {
  const meeting = MEETING_SCHEDULE.find(
    item => item.id === meetingId
  );

  if (!meeting || !validDay(day)) return null;

  const offset = meetingId === 'morning' ? 0 : 3;

  const topic = briefingTopics[
    ((day - 1) % briefingTopics.length + offset)
      % briefingTopics.length
  ];

  const lines = [
    meetingId === 'morning'
      ? '좋은 아침입니다. 오늘의 업무 브리핑을 시작하겠습니다.'
      : '오후 프로젝트 진행 상황을 확인하겠습니다.',

    `${nickname} ${rank}님, 현재 담당 업무를 확인하겠습니다.`
  ];

  if (activeQuest) {
    const title =
      typeof activeQuest.title === 'string' &&
      activeQuest.title.trim()
        ? activeQuest.title.trim()
        : '현재 배정된 업무';

    lines.push(`담당 업무: ${title}`);

    if (activeQuest.stage === 1) {
      lines.push(
        '업무 처리가 완료되었습니다. 담당자에게 결과를 보고해 주세요.'
      );
    } else {
      lines.push(
        '진행 중인 업무의 장애 원인을 확인하고 해결 결과를 검증해 주세요.'
      );
    }
  } else {
    lines.push(
      '현재 배정된 업무가 없습니다. 담당 직원에게 새로운 업무를 요청해 보세요.'
    );
  }

  lines.push(
    `오늘의 기술 주제: ${topic.title}`,
    topic.content,
    `관련 명령어: ${topic.command}`,
    '이상으로 회의를 마치겠습니다. 모두 수고하세요.'
  );

  return {
    id: meeting.id,
    title: meeting.title,
    day,
    xp: meeting.xp,
    topic: { ...topic },
    lines
  };
}

export function normalizeCareerProgress(data) {
  if (data === null) return initialProgress();

  if (
    !data ||
    typeof data !== 'object' ||
    Array.isArray(data) ||
    !Number.isSafeInteger(data.xp) ||
    data.xp < 0 ||
    !Array.isArray(data.completed)
  ) {
    throw new Error('Invalid career progress');
  }

  if (
    data.version !== undefined &&
    data.version !== VERSION
  ) {
    throw new Error('Unsupported progress version');
  }

  if (
    data.labs !== undefined &&
    (
      !data.labs ||
      typeof data.labs !== 'object' ||
      Array.isArray(data.labs)
    )
  ) {
    throw new Error('Invalid lab data');
  }

  if (
    data.meetingRewards !== undefined &&
    !Array.isArray(data.meetingRewards)
  ) {
    throw new Error('Invalid meeting reward history');
  }

  return {
    ...initialProgress(),
    ...data
  };
}

export function grantMeetingXP(
  storage,
  { day, id } = {}
) {
  if (!validDay(day)) return null;

  const meeting = MEETING_SCHEDULE.find(
    item => item.id === id
  );

  if (!meeting) return null;

  const storageKey = 'router-academy-v1';

  const raw = storage.getItem(storageKey);

  const progress = normalizeCareerProgress(
    raw === null ? null : JSON.parse(raw)
  );

  if (
    !progress ||
    typeof progress !== 'object' ||
    Array.isArray(progress) ||
    !Array.isArray(progress.completed) ||
    !Number.isSafeInteger(progress.xp) ||
    progress.xp < 0
  ) {
    throw new Error('Invalid career progress');
  }

  const rewards = progress.meetingRewards ?? [];

  if (!Array.isArray(rewards)) {
    throw new Error('Invalid meeting reward history');
  }

  const rewardId = `${day}:${id}`;

  if (rewards.includes(rewardId)) {
    return {
      granted: false,
      xp: 0,
      totalXP: progress.xp
    };
  }

  const totalXP = progress.xp + meeting.xp;

  if (!Number.isSafeInteger(totalXP)) {
    throw new Error('XP overflow');
  }

  const updated = {
    ...progress,
    xp: totalXP,
    meetingRewards: [...rewards, rewardId]
  };

  storage.setItem(
    storageKey,
    JSON.stringify(updated)
  );

  return {
    granted: true,
    xp: meeting.xp,
    totalXP
  };
}