import {getDepartmentRequester} from './department-system.mjs';

import {
  generateMission,
  generateDepartmentWork,
  generateExecutiveMission,
  generateClientMission
} from './mission-generator.mjs';

import {
  evaluate
} from './engine.mjs';

export const MISSION_STORE_KEY =
  'router-academy-dynamic-missions-v1';

const STORE_VERSION = 1;

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function createEmptyStore() {
  return {
    version: STORE_VERSION,
    missions: {}
  };
}

export function createMissionStore(
  storage = globalThis.localStorage
) {
  let store = createEmptyStore();

  // 저장 데이터 불러오기
  function load() {
    const raw = storage.getItem(
      MISSION_STORE_KEY
    );

    if (!raw) return;

    const data = JSON.parse(raw);

    if (
      data.version !== STORE_VERSION ||
      !data.missions ||
      typeof data.missions !== 'object' ||
      Array.isArray(data.missions)
    ) {
      throw new Error('Invalid mission store');
    }

    store = data;
  }

  // 저장 성공 후 메모리 상태 반영
  function commit(nextStore) {
    storage.setItem(
      MISSION_STORE_KEY,
      JSON.stringify(nextStore)
    );

    store = nextStore;
  }

  // 새로운 미션 생성 및 등록
  function create(xp = 0, department = false, incidentType = null) {
    const lab=department===true
      ?generateDepartmentWork(xp,incidentType)
      :generateMission(xp);
    const staff=department===true?getDepartmentRequester(lab.templateId):null;
    if(staff)lab.requesterId=staff.id;
    return registerLab(lab);
  }

  function createClient(xp=0){
    refresh();

    const records=Object.values(store.missions);

    if(records.some(r=>r.status==='active'))return null;

    const existing=records.find(r=>
      r.status==='available'&&
      r.original?.clientId==='sky-tower'
    );

    if(existing)return clone(existing);

    const count=records.filter(r=>
      r.original?.clientId==='sky-tower'
    ).length;

    return registerLab(generateClientMission(xp,count));
  }

  function createExecutive(id, xp, affinity) {
    refresh();

    const existing = Object.values(store.missions)
      .find(record =>
        record.executive === true &&
        record.executiveType === id
      );

    if (existing) {
      return null;
    }

    if (Object.values(store.missions).some(
      record => record.status === 'active'
    )) {
      return null;
    }

    return registerLab(
      generateExecutiveMission(id, xp, affinity)
    );
  }

  function registerLab(lab) {
    refresh();

    const record = {
      id: lab.id,
      templateId: lab.templateId,
      ...(lab.clientId?{clientId:lab.clientId}:{}),

      ...(lab.executive === true ? {
        executive: true,
        executiveType: lab.executiveType,
        requesterId: 'ceo'
      } : {}),
      ...(lab.executive!==true&&lab.requesterId?{requesterId:lab.requesterId}:{}),
      title: lab.title,
      difficulty: lab.difficulty,
      xp: lab.xp,
      money: lab.money,

      status: 'available',

      createdAt: Date.now(),
      updatedAt: Date.now(),
      completedAt: null,

      aiStory: null,
      aiStoryAttempted: false,
      aiStoryGeneratedAt: null,

      original: clone(lab),
      working: clone(lab)
    };

    const next = clone(store);

    next.missions[lab.id] = record;

    commit(next);

    return clone(record);
  }

  // 미션 정보 조회
  function get(id) {
    refresh();

    const record = store.missions[id];

    return record ? clone(record) : null;
  }

  // 전체 미션 조회
  function list(status = null) {
    refresh();

    return Object.values(store.missions)
      .filter(record =>
        status === null ||
        record.status === status
      )
      .sort(
        (a, b) => b.createdAt - a.createdAt
      )
      .map(clone);
  }

  // AI 업무 생성 시도 기록
  function markAIStoryAttempt(id) {
    refresh();

    const record = store.missions[id];

    if (
      !record ||
      record.status === 'completed' ||
      record.aiStory ||
      record.aiStoryAttempted
    ) {
      return false;
    }

    const next = clone(store);

    next.missions[id].aiStoryAttempted = true;
    next.missions[id].updatedAt = Date.now();

    commit(next);

    return true;
  }

  // AI 업무 설명 저장
  function saveAIStory(id, story) {
    refresh();

    const record = store.missions[id];

    if (
      !record ||
      record.status === 'completed' ||
      record.aiStory ||
      !record.aiStoryAttempted ||
      typeof story !== 'string'
    ) {
      return false;
    }

    const text = story.trim();

    if (!text || text.length > 2000) {
      return false;
    }

    const next = clone(store);

    next.missions[id].aiStory = text;

    next.missions[id].aiStoryGeneratedAt =
      Date.now();

    next.missions[id].updatedAt = Date.now();

    commit(next);

    return true;
  }

  // 미션 수락
  function accept(id) {
    refresh();

    const record = store.missions[id];

    if (!record || record.status !== 'available') {
      return false;
    }

    const next = clone(store);

    next.missions[id].status = 'active';
    next.missions[id].updatedAt = Date.now();

    commit(next);

    return true;
  }

  // 작업 중인 네트워크 불러오기
  function getLab(id) {
    refresh();

    const record = store.missions[id];

    return record
      ? clone(record.working)
      : null;
  }

  // 작업 중인 네트워크 저장
  function saveLab(id, lab) {
    refresh();

    const record = store.missions[id];

    if (
      !record ||
      record.status !== 'active' ||
      lab.id !== id
    ) {
      return false;
    }

    const next = clone(store);

    next.missions[id].working = clone(lab);
    next.missions[id].updatedAt = Date.now();

    commit(next);

    return true;
  }

  // 최초 장애 상태로 초기화
  function resetLab(id) {
    refresh();

    const record = store.missions[id];

    if (!record || record.status !== 'active') {
      return false;
    }

    const next = clone(store);

    next.missions[id].working =
      clone(record.original);

    next.missions[id].updatedAt = Date.now();

    commit(next);

    return true;
  }

  // 최신 저장 데이터 동기화
  function refresh() {
    store = createEmptyStore();
    load();
  }

  // 미션 해결 여부 확인
  function isSolved(id) {
    refresh();

    const record = store.missions[id];

    if (!record) {
      return false;
    }

    return evaluate(record.working).success;
  }

  // 해결된 미션 완료 처리
  function complete(id) {
    refresh();

    const record = store.missions[id];

    if (
      !record ||
      record.status !== 'active'
    ) {
      return false;
    }

    if (!evaluate(record.working).success) {
      return false;
    }

    const next = clone(store);

    next.missions[id].status = 'completed';
    next.missions[id].working.completed = true;
    next.missions[id].completedAt = Date.now();
    next.missions[id].updatedAt = Date.now();

    commit(next);

    return true;
  }

  // 미션 통계
  function getStats() {
    refresh();

    const records = Object.values(
      store.missions
    );

    return {
      total: records.length,

      available: records.filter(
        r => r.status === 'available'
      ).length,

      active: records.filter(
        r => r.status === 'active'
      ).length,

      completed: records.filter(
        r => r.status === 'completed'
      ).length
    };
  }

  // 새 게임 시작 시 초기화
  function clear() {
    commit(createEmptyStore());
  }

  load();

  return {
    create,
    createExecutive,
    createClient,
    get,
    list,
    markAIStoryAttempt,
    saveAIStory,
    accept,
    getLab,
    saveLab,
    resetLab,
    getStats,
    refresh,
    isSolved,
    complete,
    clear
  };
}
