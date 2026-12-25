
import {
  createMissionStore
} from './mission-store.mjs';

const REQUESTERS = [
  {
    npcId: 'sales',
    name: '김민수 대리',
    department: '영업부'
  },
  {
    npcId: 'developer',
    name: '이서연 사원',
    department: '개발부'
  },
  {
    npcId: 'manager',
    name: '박지훈 팀장',
    department: '네트워크 관리팀'
  }
];

function getRequester(lab) {
  switch (lab.templateId) {
    case 'link':
      return REQUESTERS[0];

    case 'address':
      return REQUESTERS[1];

    default:
      return REQUESTERS[2];
  }
}

export function createMissionDispatcher(
  storage = globalThis.localStorage
) {
  const store = createMissionStore(storage);

  function toQuest(record) {
    const lab = record.original;
    const requester = getRequester(lab);

    return {
      id: record.id,
      missionId: record.id,

      npcId: requester.npcId,
      requester: requester.name,
      department: requester.department,

      title: record.title,

      description:
        record.aiStory || lab.brief,

      originalDescription: lab.brief,

      aiGenerated: Boolean(record.aiStory),

      aiStoryAttempted:
        Boolean(record.aiStoryAttempted),

      difficulty: record.difficulty,
      xp: record.xp,
      money: record.money,

      dynamic: true,
      prerequisite: null,

      status: record.status,

      stage: record.status === 'completed'
        ? 2
        : record.status === 'active' &&
          store.isSolved(record.id)
          ? 1
          : 0
    };
  }

  function dispatch(xp = 0) {
    const active = store.list('active')[0];

    if (active) {
      return toQuest(active);
    }

    const available = store.list('available')[0];

    if (available) {
      return toQuest(available);
    }

    return toQuest(store.create(xp));
  }

  function getQuestByNPC(npcId) {
    if (store.list('active').length > 0) {
      return null;
    }

    const record = store.list('available')
      .find(record =>
        getRequester(record.original).npcId === npcId
      );

    return record ? toQuest(record) : null;
  }

  function acceptQuest(id) {
    if (store.list('active').length > 0) {
      return false;
    }

    return store.accept(id);
  }

  function getActiveQuest() {
    const record = store.list('active')[0];

    return record ? toQuest(record) : null;
  }

  function completeQuest(id) {
    return store.complete(id);
  }

  function isQuestSolved(id) {
    return store.isSolved(id);
  }

  return {
    dispatch,
    getQuestByNPC,
    acceptQuest,
    getActiveQuest,
    completeQuest,
    isQuestSolved
  };
}
