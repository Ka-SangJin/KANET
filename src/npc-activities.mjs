export function getNPCActivity(mapId, npc) {
  if (
    !npc ||
    typeof npc.id !== 'string' ||
    !npc.id ||
    ['travel', 'meeting', 'lunch', 'standby'].includes(npc.activity)
  ) {
    return null;
  }

  if (mapId === 'lobby' && npc.id === 'security') {
    return {
      gameId: 'lobby-security',
      label: '출입 보안 검사 실습'
    };
  }

  if (mapId === 'hallway') {
    return {
      gameId: 'hallway-event',
      label: '돌발 상황 대응 실습'
    };
  }

  return null;
}