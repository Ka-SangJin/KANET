export function findClosestOfficeNPC(player,npcs){
  let closestNPC = null;
  let closestDistance = 45;

  // 가장 가까운 NPC 검색
  for (const npc of npcs) {
    const distance = Math.hypot(
      player.x - npc.x,
      player.y - npc.y
    );

    if (distance < closestDistance) {
      closestDistance = distance;
      closestNPC = npc;
    }
  }


  return closestNPC;
}

export function getNPCDisplayName(npc,showActivity=false){
  return showActivity&&npc.activityLabel
    ? `${npc.name} ${npc.rank} · ${npc.activityLabel}`
    : `${npc.name} ${npc.rank}`;
}
