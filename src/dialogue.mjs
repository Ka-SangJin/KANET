import {getDepartmentDialogue} from './department-system.mjs';
import {
  getNPCQuestState,
  getQuestByNPC,
  activeQuest
} from './quest.mjs';

export function getDialogue(npcId, nickname) {
  const state = getNPCQuestState(npcId);
  const quest = getQuestByNPC(npcId);

  // 새로운 업무
  if (state === 'available' && quest) {
    return [
      `${nickname} 씨, 마침 부탁드릴 업무가 있어요.`,
      quest.description,
      '이 업무를 맡아주시겠어요?'
    ];
  }

  // 업무 진행 중
  if (state === 'progress') {
    return [
      `${nickname} 씨, 업무는 잘 진행되고 있나요?`,
      `현재 요청한 업무는 ${activeQuest.title}입니다.`,
      '업무용 컴퓨터에서 확인 부탁드릴게요.'
    ];
  }

  // 업무 완료 보고
  if (state === 'report') {
    return [
      '오! 문제가 해결됐군요.',
      `${activeQuest.title} 업무를 확인했습니다.`,
      `${nickname} 씨, 수고하셨습니다!`,
      '업무 보상을 지급해 드릴게요.'
    ];
  }

  // 모든 업무 완료
  if (state === 'completed') {
    return [
      `${nickname} 씨, 안녕하세요.`,
      '덕분에 업무가 순조롭게 진행되고 있어요.',
      '감사합니다!'
    ];
  }

  // 기본 NPC 대사
  const dialogues = {
    sales: [
      `안녕하세요, ${nickname} 씨!`,
      '현재 영업팀 업무를 진행하고 있어요.',
      '문제가 생기면 다시 부탁드릴게요.'
    ],

    developer: [
      `안녕하세요, ${nickname} 씨.`,
      '지금 신규 서비스 개발을 진행하고 있어요.',
      '조만간 새로운 서버망이 필요할 것 같아요.',
      '준비되면 다시 말씀드릴게요!'
    ],

    manager: [
      `${nickname} 씨, 수고가 많네.`,
      '우리 팀은 회사 전체의 네트워크를 관리하고 있지.',
      '문제가 발생하면 먼저 원인을 파악하는 게 중요하다네.',
      '다른 직원들의 업무 요청도 잘 확인하게.'
    ]
  };

  return dialogues[npcId] ?? getDepartmentDialogue(npcId,nickname) ?? [
    '안녕하세요!'
  ];
}