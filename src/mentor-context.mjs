import {
  createNetworkContext
} from './network-context.mjs';

import {
  ipNumber
} from './engine.mjs';

export const MAX_HINT_LEVEL = 3;

export const MAX_MENTOR_CONTEXT_LENGTH = 12000;

export const HINT_LEVELS = Object.freeze({
  1: {
    name: '점검 방향',
    description: '전체적인 점검 방향을 안내합니다.'
  },

  2: {
    name: '장애 범위 분석',
    description: '의심되는 장비와 설정을 안내합니다.'
  },

  3: {
    name: '구체적인 조치 방향',
    description: '필요한 작업과 검증 방법을 안내합니다.'
  }
});

function sameSubnet(ipA, ipB, mask) {
  const a = ipNumber(ipA);
  const b = ipNumber(ipB);
  const m = ipNumber(mask);

  if (
    a === null ||
    b === null ||
    m === null
  ) {
    return false;
  }

  return (a & m) === (b & m);
}

function findInterface(
  context,
  deviceId,
  portName
) {
  const router = context.routers.find(
    router => router.id === deviceId
  );

  if (router) {
    return router.interfaces.find(
      port => port.name === portName
    ) ?? null;
  }

  const host = context.hosts.find(
    host => host.id === deviceId
  );

  if (host && portName === 'eth0') {
    return {
      name: 'eth0',
      ip: host.ip,
      mask: host.mask,
      enabled: true
    };
  }

  return null;
}

function createFinding(
  type,
  priority,
  details = {}
) {
  return {
    type,
    priority,
    ...details
  };
}

function analyzeInterfaces(context) {
  const findings = [];

  for (const router of context.routers) {
    for (const port of router.interfaces) {
      if (!port.enabled) {
        findings.push(
          createFinding(
            'interface-disabled',
            'high',
            {
              routerId: router.id,
              interface: port.name
            }
          )
        );
      }

      if (!port.ip || !port.mask) {
        findings.push(
          createFinding(
            'interface-address-missing',
            'high',
            {
              routerId: router.id,
              interface: port.name
            }
          )
        );
      }
    }
  }

  return findings;
}

function analyzeLinks(context) {
  const findings = [];

  for (const link of context.links) {
    const from = findInterface(
      context,
      link.from.device,
      link.from.port
    );

    const to = findInterface(
      context,
      link.to.device,
      link.to.port
    );

    if (!from || !to) {
      continue;
    }

    if (link.status === 'down') {
      findings.push(
        createFinding(
          'link-down',
          'high',
          {
            from: link.from,
            to: link.to
          }
        )
      );

      continue;
    }

    if (
      from.ip &&
      from.mask &&
      to.ip &&
      to.mask
    ) {
      const forwardCompatible = sameSubnet(
        from.ip,
        to.ip,
        from.mask
      );

      const reverseCompatible = sameSubnet(
        from.ip,
        to.ip,
        to.mask
      );

      if (
        !forwardCompatible ||
        !reverseCompatible
      ) {
        findings.push(
          createFinding(
            'subnet-mismatch',
            'high',
            {
              from: link.from,
              to: link.to
            }
          )
        );
      }
    }
  }

  return findings;
}

function analyzeGateways(context) {
  const findings = [];

  for (const host of context.hosts) {
    const link = context.links.find(
      link =>
        link.from.device === host.id ||
        link.to.device === host.id
    );

    if (!link) {
      continue;
    }

    const peer =
      link.from.device === host.id
        ? link.to
        : link.from;

    const port = findInterface(
      context,
      peer.device,
      peer.port
    );

    if (!port) {
      continue;
    }

    if (
      !host.gateway ||
      host.gateway !== port.ip
    ) {
      findings.push(
        createFinding(
          'gateway-mismatch',
          'high',
          {
            hostId: host.id,
            routerId: peer.device,
            interface: peer.port
          }
        )
      );
    }
  }

  return findings;
}

function analyzeRoutes(context) {
  const findings = [];

  for (const router of context.routers) {
    for (const route of router.staticRoutes) {
      const candidatePorts =
        router.interfaces.filter(
          port =>
            port.enabled &&
            port.ip &&
            port.mask &&
            sameSubnet(
              port.ip,
              route.nextHop,
              port.mask
            )
        );

      if (candidatePorts.length === 0) {
        findings.push(
          createFinding(
            'next-hop-unreachable',
            'high',
            {
              routerId: router.id,
              destination: route.network
            }
          )
        );

        continue;
      }

      const reachablePeer =
        candidatePorts.some(port => {
          const link = context.links.find(
            link =>
              link.status === 'up' &&
              (
                (
                  link.from.device === router.id &&
                  link.from.port === port.name
                ) ||
                (
                  link.to.device === router.id &&
                  link.to.port === port.name
                )
              )
          );

          if (!link) {
            return false;
          }

          const peer =
            link.from.device === router.id
              ? link.to
              : link.from;

          const remote = findInterface(
            context,
            peer.device,
            peer.port
          );

          return Boolean(
            remote &&
            remote.enabled &&
            remote.ip === route.nextHop
          );
        });

      if (!reachablePeer) {
        findings.push(
          createFinding(
            'next-hop-no-response',
            'high',
            {
              routerId: router.id,
              destination: route.network
            }
          )
        );
      }
    }
  }

  return findings;
}

function analyzeCompletion(context) {
  const findings = [];

  const evaluation = context.evaluation;

  if (evaluation.missionSolved) {
    findings.push(
      createFinding(
        'mission-solved',
        'info'
      )
    );

    return findings;
  }

  if (!evaluation.connected) {
    findings.push(
      createFinding(
        'connectivity-failed',
        'high'
      )
    );
  }

  if (!evaluation.configurationComplete) {
    findings.push(
      createFinding(
        'configuration-incomplete',
        'medium'
      )
    );
  }

  if (!evaluation.configurationSaved) {
    findings.push(
      createFinding(
        'configuration-not-saved',
        evaluation.connected
          ? 'high'
          : 'low'
      )
    );
  }

  return findings;
}

function analyzeCommands(historyContext) {
  const findings = [];

  const recent = historyContext.recentCommands;

  const errors = recent.filter(
    entry => entry.result === 'error'
  );

  if (errors.length >= 3) {
    findings.push(
      createFinding(
        'repeated-command-errors',
        'medium',
        {
          count: errors.length
        }
      )
    );
  }

  const last = recent.at(-1);

  if (
    last?.result ===
    'connectivity-failed'
  ) {
    findings.push(
      createFinding(
        'last-connectivity-test-failed',
        'medium',
        {
          routerId: last.routerId
        }
      )
    );
  }

  if (recent.length === 0) {
    findings.push(
      createFinding(
        'no-command-history',
        'info'
      )
    );
  }

  return findings;
}

function sortFindings(findings) {
  const priorityOrder = {
    high: 0,
    medium: 1,
    low: 2,
    info: 3
  };

  return findings.sort(
    (a, b) =>
      priorityOrder[a.priority] -
      priorityOrder[b.priority]
  );
}

export function analyzeNetworkContext(
  context,
  historyContext = {
    recentCommands: [],
    statistics: {}
  }
) {
  if (context.evaluation.missionSolved) {
    return [
      createFinding(
        'mission-solved',
        'info'
      )
    ];
  }

  const findings = [
    ...analyzeInterfaces(context),
    ...analyzeLinks(context),
    ...analyzeGateways(context),
    ...analyzeRoutes(context),
    ...analyzeCompletion(context),
    ...analyzeCommands(historyContext)
  ];

  return sortFindings(findings);
}

export function createMentorContext({
  lab,
  routerId,
  commandHistory,
  hintLevel = 1
} = {}) {
  if (
    !Number.isInteger(hintLevel) ||
    hintLevel < 1 ||
    hintLevel > MAX_HINT_LEVEL
  ) {
    throw new Error(
      'Invalid hint level'
    );
  }

  const network = createNetworkContext(
    lab,
    routerId
  );

  const history =
    commandHistory?.getAIContext?.() ?? {
      recentCommands: [],
      statistics: {}
    };

  const findings = analyzeNetworkContext(
    network,
    history
  );

  const context = {
    version: 1,

    hintLevel,

    network,

    history: {
      recentCommands:
        history.recentCommands.slice(-15),

      statistics:
        history.statistics
    },

    findings: findings.slice(0, 12)
  };

  // 요청 크기 제한
  while (
    JSON.stringify(context).length >
      MAX_MENTOR_CONTEXT_LENGTH &&
    context.history.recentCommands.length > 0
  ) {
    context.history.recentCommands.shift();
  }

  if (
    JSON.stringify(context).length >
    MAX_MENTOR_CONTEXT_LENGTH
  ) {
    throw new Error(
      'Mentor context is too large'
    );
  }

  return context;
}