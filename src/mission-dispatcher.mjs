import {getDepartmentRequester} from './department-system.mjs';
import {
  getExecutiveMissionAccess
} from './mission-generator.mjs';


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
  if(lab.clientId==='sky-tower'){
    return {
      npcId:'tower_client',
      name:'정현우 네트워크 담당자',
      department:'SKY TOWER'
    };
  }

  if (lab.executive === true) {
    return {
      npcId: 'ceo',
      name: '가상진 대표이사',
      department: '경영진'
    };
  }

  const staff=getDepartmentRequester(lab.templateId);
  if(staff&&staff.id===lab.requesterId){
    return {npcId:staff.id,name:staff.name+' '+staff.rank,department:staff.department};
  }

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
      ...(lab.clientId?{clientId:lab.clientId}:{}),

      ...(record.executive === true ? {
        executive: true,
        executiveType: record.executiveType
      } : {}),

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

  function dispatch(xp = 0, departments = false) {
    const active = store.list('active')[0];

    if (active) {
      return toQuest(active);
    }

    const available = store.list('available')
      .find(record => record.executive !== true&&!record.original?.clientId);

    if (available) {
      return toQuest(available);
    }

    // Alternate future departmental and original requesters.
    const count=store.list().filter(r=>r.executive!==true&&!r.original?.clientId).length;
    return toQuest(store.create(xp,departments===true&&count%2===0));
  }

  function dispatchClient(xp=0){
    if(store.list('active').length)return null;

    const record=store.createClient(xp);

    return record?toQuest(record):null;
  }

  function dispatchExecutive(id, xp, affinity) {
    if (!getExecutiveMissionAccess(id, xp, affinity).allowed) {
      return null;
    }

    if (store.list('active').length > 0) {
      return null;
    }

    const existing = store.list().find(record =>
      record.executive === true &&
      record.executiveType === id
    );

    if (existing) {
      return existing.status === 'available'
        ? toQuest(existing)
        : null;
    }

    const record = store.createExecutive(
      id, xp, affinity
    );

    return record ? toQuest(record) : null;
  }

  function getExecutiveQuests() {
    return store.list()
      .filter(record => record.executive === true)
      .map(toQuest);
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
    dispatchExecutive,
    dispatchClient,
    getExecutiveQuests,
    getQuestByNPC,
    acceptQuest,
    getActiveQuest,
    completeQuest,
    isQuestSolved
  };
}
