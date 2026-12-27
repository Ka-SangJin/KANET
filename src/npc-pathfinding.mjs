export function canWalkSegment(from, to, collision) {
  const distance = Math.hypot(
    to.x - from.x,
    to.y - from.y
  );

  const steps = Math.max(1, Math.ceil(distance / 2));

  for (let i = 0; i <= steps; i++) {
    const ratio = i / steps;

    if (collision(
      from.x + (to.x - from.x) * ratio,
      from.y + (to.y - from.y) * ratio
    )) return false;
  }

  return true;
}

export function findNPCPath(
  start,
  goal,
  collision,
  options = {}
) {
  const {
    grid = 8,
    minX = 32,
    maxX = 576,
    minY = 44,
    maxY = 292,
    maxNodes = 6000
  } = options;

  if (
    typeof collision !== 'function' ||
    !Number.isFinite(grid) ||
    grid < 4 ||
    !Number.isInteger(maxNodes) ||
    maxNodes <= 0
  ) return [];

  function valid(point) {
    return (
      Number.isFinite(point?.x) &&
      Number.isFinite(point?.y) &&
      point.x >= minX &&
      point.x <= maxX &&
      point.y >= minY &&
      point.y <= maxY &&
      !collision(point.x, point.y)
    );
  }

  if (!valid(start) || !valid(goal)) return [];

  if (canWalkSegment(start, goal, collision)) {
    return [{ ...goal }];
  }

  const key = p => `${p.x},${p.y}`;

  const heuristic = p =>
    Math.hypot(goal.x - p.x, goal.y - p.y);

  const open = [{
    x: start.x,
    y: start.y,
    g: 0,
    f: heuristic(start),
    parent: null
  }];

  const best = new Map([[key(start), 0]]);
  const closed = new Set();

  const directions = [
    [1, 0], [-1, 0],
    [0, 1], [0, -1],
    [1, 1], [1, -1],
    [-1, 1], [-1, -1]
  ];

  let visited = 0;

  while (open.length && visited < maxNodes) {
    open.sort((a, b) => a.f - b.f);

    const current = open.shift();
    const currentKey = key(current);

    if (closed.has(currentKey)) continue;

    closed.add(currentKey);
    visited++;

    if (
      heuristic(current) <= grid * 2 &&
      canWalkSegment(current, goal, collision)
    ) {
      const path = [{ ...goal }];
      let node = current;

      while (node.parent) {
        path.push({ x: node.x, y: node.y });
        node = node.parent;
      }

      return path.reverse();
    }

    for (const [dx, dy] of directions) {
      const next = {
        x: current.x + dx * grid,
        y: current.y + dy * grid
      };

      if (!valid(next)) continue;
      if (closed.has(key(next))) continue;

      if (dx && dy) {
        if (
          !valid({ x: next.x, y: current.y }) ||
          !valid({ x: current.x, y: next.y })
        ) continue;
      }

      if (!canWalkSegment(current, next, collision)) {
        continue;
      }

      const g = current.g +
        Math.hypot(dx * grid, dy * grid);

      if (g >= (best.get(key(next)) ?? Infinity)) {
        continue;
      }

      best.set(key(next), g);

      open.push({
        ...next,
        g,
        f: g + heuristic(next),
        parent: current
      });
    }
  }

  return [];
}

export function advanceNPCAlongPath(
  npc,
  path,
  dt,
  collision,
  speed = 35
) {
  if (
    !Array.isArray(path) ||
    !Number.isFinite(dt) ||
    dt <= 0 ||
    !Number.isFinite(speed) ||
    speed <= 0
  ) return false;

  npc.moving = false;
  npc.walkFrame = 0;

  let budget = speed * dt;

  while (path.length && budget > 0) {
    const target = path[0];

    const dx = target.x - npc.x;
    const dy = target.y - npc.y;
    const distance = Math.hypot(dx, dy);

    if (distance < 0.001) {
      path.shift();
      continue;
    }

    const step = Math.min(distance, budget);

    const next = {
      x: npc.x + dx / distance * step,
      y: npc.y + dy / distance * step
    };

    if (!canWalkSegment(npc, next, collision)) {
      break;
    }

    npc.direction = Math.abs(dx) > Math.abs(dy)
      ? (dx > 0 ? 'right' : 'left')
      : (dy > 0 ? 'down' : 'up');

    npc.x = next.x;
    npc.y = next.y;
    npc.moving = true;

    budget -= step;

    if (step >= distance) path.shift();
  }

  if (npc.moving) {
    npc.walkTime = (npc.walkTime || 0) + dt;
    npc.walkFrame = Math.floor(npc.walkTime / 0.17) % 4;
  }

  return npc.moving;
}