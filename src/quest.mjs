import {
  EXECUTIVE_MISSIONS,
  getExecutiveMissionAccess
} from './mission-generator.mjs';

import { evaluateMissionAccess } from './career-permissions.mjs';
import {
  createMissionDispatcher
} from './mission-dispatcher.mjs';

import {
  createMissionStore
} from './mission-store.mjs';


const QUEST_SAVE_KEY = 'router-academy-quests-v1';
const dispatcher = createMissionDispatcher();
let departmentAssignments=false;
export function enableDepartmentAssignments(){departmentAssignments=true;}
const missionStore = createMissionStore();

const CAREER_SAVE_KEY = 'router-academy-v1';

const quests = {
  sales_network: {
    id: 'sales_network',
    missionId: 'link',
    npcId: 'sales',
    title: '영업부 연결 복구',
    requester: '김민수 대리',
    difficulty: 1,
    xp: 150,
    money: 30000,
    description: '영업팀에서 사내 서버에 접속하지 못하고 있습니다. 라우터 인터페이스 상태를 확인하고 연결을 복구하세요.',
    prerequisite: null,
    status: 'available',
    stage: 0
  },

  server_network: {
    id: 'server_network',
    missionId: 'address',
    npcId: 'developer',
    title: '신규 서버망 배치',
    requester: '이서연 사원',
    difficulty: 1,
    xp: 250,
    money: 50000,
    description: '신규 개발 서버를 구축했습니다. 서버망에 필요한 IP 주소와 인터페이스를 설정하세요.',
    prerequisite: 'sales_network',
    status: 'available',
    stage: 0
  },

  branch_network: {
    id: 'branch_network',
    missionId: 'routing',
    npcId: 'manager',
    title: '두 지사 연결',
    requester: '박지훈 팀장',
    difficulty: 2,
    xp: 400,
    money: 80000,
    description: '본사와 지사 사이의 통신이 필요합니다. 라우팅을 설정하여 두 네트워크를 연결하세요.',
    prerequisite: 'server_network',
    status: 'available',
    stage: 0
  },

  internet_network: {
    id: 'internet_network',
    missionId: 'default-route',
    npcId: 'sales',
    title: '외부망 기본 경로 복구',
    requester: '김민수 대리',
    difficulty: 2,
    xp: 350,
    money: 70000,
    description: '사내 네트워크는 정상이나 외부 인터넷에 접속할 수 없습니다. 기본 경로를 점검하세요.',
    prerequisite: 'branch_network',
    status: 'available',
    stage: 0
  },

  routing_error: {
    id: 'routing_error',
    missionId: 'wrong-route',
    npcId: 'developer',
    title: '오류 경로 장애 처리',
    requester: '이서연 사원',
    difficulty: 3,
    xp: 450,
    money: 90000,
    description: '잘못된 라우팅 설정으로 통신 장애가 발생했습니다. 오류 경로를 찾아 수정하세요.',
    prerequisite: 'internet_network',
    status: 'available',
    stage: 0
  },

  device_inventory: {
    id: 'device_inventory',
    missionId: 'inventory',
    npcId: 'manager',
    title: '장비 표준화 및 인수인계',
    requester: '박지훈 팀장',
    difficulty: 2,
    xp: 300,
    money: 60000,
    description: '네트워크 장비의 설정을 표준화하고 다음 담당자가 관리할 수 있도록 정리하세요.',
    prerequisite: 'routing_error',
    status: 'available',
    stage: 0
  }
};

export let activeQuest = null;
export function isTrainingCompleted() {
  return Object.values(quests).every(
    quest => quest.status === 'completed'
  );
}

function getCareerXP() {
  try {
    const saved = JSON.parse(
      localStorage.getItem(CAREER_SAVE_KEY)
    );

    return Math.max(0, Number(saved?.xp) || 0);
  } catch {
    return 0;
  }
}

export function getQuestAccess(quest, xp = getCareerXP()) {
  if (!quest) {
    return {
      allowed: false,
      reason: 'invalid-mission'
    };
  }

  return evaluateMissionAccess({
    xp,
    difficulty: quest.difficulty,
    permission: quest.permission ?? null
  });
}

function canAccessQuest(quest) {
  return getQuestAccess(quest).allowed;
}

export function ensureDynamicQuest() {
  if (activeQuest || !isTrainingCompleted()) {
    return null;
  }

  const quest = dispatcher.dispatch(getCareerXP(),departmentAssignments);

  return canAccessQuest(quest) ? quest : null;
}

export function syncActiveQuest() {
  if (!activeQuest?.dynamic) {
    return activeQuest;
  }

  const latest = dispatcher.getActiveQuest();

  if (latest?.id === activeQuest.id) {
    activeQuest = latest;
  }

  return activeQuest;
}

// 업무 저장
export function saveQuests() {
  const data = {
    activeQuestId: activeQuest?.id ?? null,

    quests: Object.values(quests).map(quest => ({
      id: quest.id,
      status: quest.status,
      stage: quest.stage
    }))
  };

  localStorage.setItem(
    QUEST_SAVE_KEY,
    JSON.stringify(data)
  );
}

// 업무 불러오기
export function loadQuests() {
  try {
    const saved = JSON.parse(
      localStorage.getItem(QUEST_SAVE_KEY)
    );

    for (const item of saved?.quests ?? []) {
      const quest = quests[item.id];

      if (!quest) continue;

      quest.status = item.status;
      quest.stage = item.stage ?? 0;
    }

    activeQuest =
      quests[saved?.activeQuestId] ?? null;

    if (!activeQuest && isTrainingCompleted()) {
      activeQuest = dispatcher.getActiveQuest();
    }

  } catch (error) {
    console.error('업무 불러오기 실패:', error);
  }
}

// NPC 업무 확인
export function getExecutiveOffers(affinity = 0) {
  const history = dispatcher.getExecutiveQuests();
  const xp = getCareerXP();

  return EXECUTIVE_MISSIONS.map(definition => {
    const existing = history.find(
      quest => quest.executiveType === definition.id
    );

    const access = getExecutiveMissionAccess(
      definition.id, xp, affinity
    );

    let reason = access.allowed ? null : access.reason;

    if (!isTrainingCompleted()) {
      reason = 'training-required';
    }

    if (activeQuest || dispatcher.getActiveQuest()) {
      reason = 'active-quest';
    }

    if (existing?.status === 'completed') {
      reason = 'completed';
    }

    return {
      ...definition,
      allowed: reason === null,
      reason,
      status: existing?.status ?? 'new'
    };
  });
}

export function requestExecutiveQuest(id, affinity = 0) {
  const offer = getExecutiveOffers(affinity)
    .find(item => item.id === id);

  if (!offer?.allowed) {
    return null;
  }

  return dispatcher.dispatchExecutive(
    id, getCareerXP(), affinity
  );
}

export function getClientQuest(){
  if(activeQuest||!isTrainingCompleted())return null;

  const quest=dispatcher.dispatchClient(getCareerXP());

  return canAccessQuest(quest)?quest:null;
}

export function getQuestByNPC(npcId) {
  if(npcId==='tower_client')return getClientQuest();
  if(npcId==='tower_reception')return null;

  if (npcId === 'ceo'||npcId === 'academy_tutor') {
    return null;
  }
  if (activeQuest) {
    return null;
  }

  const trainingQuest = Object.values(quests)
    .find(quest =>
      quest.npcId === npcId &&
      quest.status === 'available' &&
      isQuestUnlocked(quest) &&
      canAccessQuest(quest)
    );

  if (trainingQuest) {
    return trainingQuest;
  }

  if (!isTrainingCompleted()) {
    return null;
  }

  ensureDynamicQuest();

  const dynamicQuest = dispatcher.getQuestByNPC(npcId);

  return canAccessQuest(dynamicQuest)
    ? dynamicQuest
    : null;
}

// 업무 수락
export function acceptQuest(questId, affinity = 0) {
  if (activeQuest) {
    return false;
  }

  const quest = quests[questId];

  // 기존 교육 미션
  if (quest) {
    if (
      quest.status !== 'available' ||
      !isQuestUnlocked(quest) ||
      !canAccessQuest(quest)
    ) {
      return false;
    }

    quest.status = 'active';
    quest.stage = 0;

    activeQuest = quest;

    saveQuests();

    return true;
  }

  // 동적 미션
  if (!isTrainingCompleted()) {
    return false;
  }

  const record = missionStore.get(questId);

  if (
    !record ||
    record.status !== 'available' ||
    !canAccessQuest(record)
  ) {
    return false;
  }

  if (
    record.executive === true &&
    !getExecutiveMissionAccess(
      record.executiveType,
      getCareerXP(),
      affinity
    ).allowed
  ) {
    return false;
  }

  if (!dispatcher.acceptQuest(questId)) {
    return false;
  }

  activeQuest = dispatcher.getActiveQuest();

  saveQuests();

  return true;
}

// 업무 진행
export function advanceQuest() {
  if (!activeQuest) {
    return false;
  }

  if (activeQuest.dynamic) {
    if (
      activeQuest.stage === 0 &&
      dispatcher.isQuestSolved(activeQuest.id)
    ) {
      activeQuest.stage = 1;

      saveQuests();

      return true;
    }

    if (
      activeQuest.stage === 1 &&
      dispatcher.isQuestSolved(activeQuest.id)
    ) {
      activeQuest.stage = 2;

      saveQuests();

      return true;
    }

    return false;
  }

  if (activeQuest.stage >= 2) {
    return false;
  }

  activeQuest.stage++;

  saveQuests();

  return true;
}

// 업무 완료
export function completeQuest() {
  if (!activeQuest || activeQuest.stage !== 2) {
    return null;
  }

  const completedQuest = activeQuest;

  if (completedQuest.dynamic) {
    if (!dispatcher.completeQuest(completedQuest.id)) {
      return null;
    }
  }

  completedQuest.status = 'completed';

  activeQuest = null;

  saveQuests();

  return completedQuest;
}

// 게임 실행 시 업무 복원
loadQuests();

export function resetQuests() {
  activeQuest = null;

  for (const quest of Object.values(quests)) {
    quest.status = 'available';
    quest.stage = 0;
  }

  missionStore.clear();

  localStorage.removeItem(QUEST_SAVE_KEY);
}
export function getNPCQuestState(npcId) {
  const npcQuests = Object.values(quests).filter(
    quest => quest.npcId === npcId
  );

  if (activeQuest?.npcId === npcId) {
    return activeQuest.stage === 1
      ? 'report'
      : 'progress';
  }

  if (getQuestByNPC(npcId)) {
    return 'available';
  }

  if (
    npcQuests.length > 0 &&
    npcQuests.every(q => q.status === 'completed')
  ) {
    return 'completed';
  }

  return 'none';
}

export function getNextTrainingQuest() {
  const next=Object.values(quests).find(quest=>
    quest.status==='available' &&
    isQuestUnlocked(quest) &&
    canAccessQuest(quest)
  );

  if(!next)return null;

  return {
    id:next.id,
    title:next.title,
    npcId:next.npcId,
    requester:next.requester
  };
}

function isQuestUnlocked(quest) {
  if (!quest.prerequisite) {
    return true;
  }

  return quests[quest.prerequisite]?.status === 'completed';
}

export function getExecutiveAwardProgress() {
  const completed = dispatcher.getExecutiveQuests()
    .filter(quest => quest.status === 'completed');

  return {
    trainingCompleted: isTrainingCompleted(),
    completedMissions: new Set(
      completed.map(quest => quest.executiveType)
    ).size
  };
}