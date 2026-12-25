import {
  getDialogue
} from './dialogue.mjs';

import {
  getQuestByNPC
} from './quest.mjs';

import {
  prepareMissionStory
} from './mission-ai.mjs';

export async function prepareDialogue(
  npcId,
  nickname,
  onLoading = () => {}
) {
  const fallback = getDialogue(
    npcId,
    nickname
  );

  try {
    const quest = getQuestByNPC(npcId);

    // 일반 대화 및 기존 교육 업무
    if (!quest?.dynamic) {
      return fallback;
    }

    // 이미 AI 업무 설명이 생성된 경우
    if (quest.aiGenerated) {
      return fallback;
    }

    // 이전에 AI 생성에 실패한 경우
    if (quest.aiStoryAttempted) {
      return fallback;
    }

    // AI 응답 대기 표시
    onLoading();

    const story = await prepareMissionStory(
      quest
    );

    // 현재 업무가 변경되었는지 확인
    const latestQuest = getQuestByNPC(
      npcId
    );

    if (
      !latestQuest ||
      latestQuest.id !== quest.id
    ) {
      return getDialogue(npcId, nickname);
    }

    return [
      `${nickname} 씨, 마침 부탁드릴 업무가 있어요.`,
      story || quest.description,
      '이 업무를 맡아주시겠어요?'
    ];

  } catch (error) {
    console.error(
      '[KANET AI] 대화 생성 실패:',
      error
    );

    return fallback;
  }
}