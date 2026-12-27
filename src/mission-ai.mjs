import { isOffline } from './offline-mentor.mjs';


import {
  generateMissionStory
} from './ai-client.mjs';

import {
  createMissionStore
} from './mission-store.mjs';

const pendingRequests = new Map();

const MISSION_SYMPTOMS = Object.freeze({
  link:
    '일부 사내 네트워크 연결이 정상적으로 작동하지 않습니다.',

  address:
    '서버망의 네트워크 통신에 문제가 발생했습니다.',

  routing:
    '서로 다른 네트워크 구간 사이의 통신이 원활하지 않습니다.',

  'default-route':
    '외부 네트워크에 접속할 수 없습니다.',

  'wrong-route':
    '일부 목적지 네트워크와 통신할 수 없습니다.',

  inventory:
    '네트워크 장비 설정을 점검하고 정리해야 합니다.',

  'multi-3':
    '여러 네트워크 장비를 거치는 통신 구간에서 장애가 발생했습니다.',

  'multi-4':
    '여러 네트워크 장비를 거치는 통신 구간에서 장애가 발생했습니다.'
});

export function getMissionSymptom(templateId) {
  return MISSION_SYMPTOMS[templateId] ??
    '사내 네트워크 통신에 문제가 발생하여 점검이 필요합니다.';
}

export function createMissionContext(
  quest,
  record
) {
  return {
    missionId: record.id,
    title: record.title,
    requester: quest.requester,
    department: quest.department,
    difficulty: record.difficulty,
    templateId: record.templateId,

    symptom: getMissionSymptom(
      record.templateId
    )
  };
}

export async function prepareMissionStory(
  quest,
  storage = globalThis.localStorage
) {
  if (!quest?.dynamic) {
    return quest?.description ?? '';
  }

  const fallback =
    quest.originalDescription ??
    quest.description ??
    '';

  if (pendingRequests.has(quest.id)) {
    return pendingRequests.get(quest.id);
  }

  const task = (async () => {
    try {
      const store = createMissionStore(storage);

      const record = store.get(quest.id);

      if (!record) {
        return fallback;
      }

      if (record.aiStory) {
        return record.aiStory;
      }

      if (record.aiStoryAttempted || isOffline()) {
        return fallback;
      }

      const started = store.markAIStoryAttempt(
        quest.id
      );

      if (!started) {
        return fallback;
      }

      const context = createMissionContext(
        quest,
        record
      );

      console.log(
        '[KANET AI] 업무 요청 생성:',
        quest.id
      );

      const result = await generateMissionStory(
        context
      );

      if (!result.success || !result.text) {
        console.warn(
          '[KANET AI] 기본 업무 설명 사용:',
          result.error
        );

        return fallback;
      }

      if (typeof result.text !== 'string') {
        return fallback;
      }

      const text = result.text.trim();

      if (!text || text.length > 2000) {
        return fallback;
      }

      const saved = store.saveAIStory(
        quest.id,
        text
      );

      if (!saved) {
        return fallback;
      }

      console.log(
        '[KANET AI] 업무 요청 생성 완료'
      );

      return text;

    } catch (error) {
      console.error(
        '[KANET AI] 업무 생성 실패:',
        error
      );

      return fallback;
    }
  })();

  pendingRequests.set(quest.id, task);

  try {
    return await task;
  } finally {
    pendingRequests.delete(quest.id);
  }
}
