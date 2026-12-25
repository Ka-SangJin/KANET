import {
  ipNumber,
  prefix
} from '../src/engine.mjs';

import {
  sanitizeCommand
} from '../src/command-history.mjs';

const MAX_CONTEXT_LENGTH = 12000;

const VALID_MODES = new Set([
  'user',
  'priv',
  'config',
  'interface',
  'line',
  'auth',
  'unknown'
]);

const VALID_RESULTS = new Set([
  'unknown',
  'error',
  'executed',
  'connectivity-failed',
  'connectivity-success',
  'configuration-saved',
  'interface-changed'
]);

const VALID_FINDINGS = new Set([
  'interface-disabled',
  'interface-address-missing',
  'link-down',
  'subnet-mismatch',
  'gateway-mismatch',
  'next-hop-unreachable',
  'next-hop-no-response',
  'connectivity-failed',
  'configuration-incomplete',
  'configuration-not-saved',
  'repeated-command-errors',
  'last-connectivity-test-failed',
  'mission-solved',
  'no-command-history'
]);

const VALID_PRIORITIES = new Set([
  'high',
  'medium',
  'low',
  'info'
]);

function isObject(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
  );
}

function safeIdentifier(value) {
  return (
    typeof value === 'string' &&
    /^[a-zA-Z0-9_./-]{1,80}$/.test(value)
  )
    ? value
    : null;
}

function safeIP(value) {
  return (
    typeof value === 'string' &&
    ipNumber(value) !== null
  )
    ? value
    : null;
}

function safeMask(value) {
  return (
    typeof value === 'string' &&
    prefix(value) !== null
  )
    ? value
    : null;
}

function safeInteger(
  value,
  min = 0,
  max = 1000000
) {
  return (
    Number.isInteger(value) &&
    value >= min &&
    value <= max
  )
    ? value
    : null;
}

function safeMode(value) {
  return VALID_MODES.has(value)
    ? value
    : 'unknown';
}

function safeList(value, limit) {
  return Array.isArray(value)
    ? value.slice(0, limit)
    : [];
}

function sanitizeInterface(port) {
  return {
    name: safeIdentifier(port.name),

    ip: safeIP(port.ip),

    mask: safeMask(port.mask),

    enabled: port.enabled === true,

    hasDescription:
      port.hasDescription === true
  };
}

function sanitizeRoute(route) {
  return {
    network: safeIP(route.network),

    mask: safeMask(route.mask),

    nextHop: safeIP(route.nextHop)
  };
}

function sanitizeRouter(router) {
  return {
    id: safeIdentifier(router.id),

    hostname: safeIdentifier(router.id),

    saved: router.saved === true,

    interfaces: safeList(
      router.interfaces,
      16
    )
      .filter(isObject)
      .map(sanitizeInterface),

    staticRoutes: safeList(
      router.staticRoutes,
      32
    )
      .filter(isObject)
      .map(sanitizeRoute)
  };
}

function sanitizeHost(host) {
  return {
    id: safeIdentifier(host.id),

    ip: safeIP(host.ip),

    mask: safeMask(host.mask),

    gateway: safeIP(host.gateway)
  };
}

function sanitizeEndpoint(endpoint) {
  if (!isObject(endpoint)) {
    return null;
  }

  return {
    device:
      safeIdentifier(endpoint.device),

    port:
      safeIdentifier(endpoint.port)
  };
}

function sanitizeLink(link) {
  return {
    from:
      sanitizeEndpoint(link.from),

    to:
      sanitizeEndpoint(link.to),

    status:
      link.status === 'up'
        ? 'up'
        : link.status === 'down'
          ? 'down'
          : 'unknown'
  };
}

function sanitizeSession(session) {
  if (!isObject(session)) {
    return null;
  }

  return {
    routerId:
      safeIdentifier(session.routerId),

    mode:
      safeMode(session.mode),

    selectedInterface:
      safeIdentifier(
        session.selectedInterface
      )
  };
}

function sanitizeEvaluation(evaluation) {
  const connectivity =
    evaluation.connectivity ?? {};

  return {
    connected:
      evaluation.connected === true,

    configurationComplete:
      evaluation.configurationComplete === true,

    configurationSaved:
      evaluation.configurationSaved === true,

    missionSolved:
      evaluation.missionSolved === true,

    connectivity: {
      success:
        connectivity.success === true,

      path: safeList(
        connectivity.path,
        16
      )
        .map(safeIdentifier)
        .filter(Boolean)
    }
  };
}

function sanitizeStatistics(
  statistics,
  fields
) {
  const result = {};

  if (!isObject(statistics)) {
    return result;
  }

  for (const field of fields) {
    const value = safeInteger(
      statistics[field]
    );

    if (value !== null) {
      result[field] = value;
    }
  }

  return result;
}

function sanitizeNetwork(network) {
  const mission = network.mission ?? {};

  return {
    version: 1,

    mission: {
      id: safeIdentifier(mission.id),

      type:
        mission.type === 'dynamic'
          ? 'dynamic'
          : 'training',

      difficulty:
        safeInteger(
          mission.difficulty,
          1,
          5
        )
    },

    activeSession:
      sanitizeSession(
        network.activeSession
      ),

    routers: safeList(
      network.routers,
      8
    )
      .filter(isObject)
      .map(sanitizeRouter),

    hosts: safeList(
      network.hosts,
      16
    )
      .filter(isObject)
      .map(sanitizeHost),

    links: safeList(
      network.links,
      32
    )
      .filter(isObject)
      .map(sanitizeLink)
      .filter(link =>
        link.from && link.to
      ),

    endpoints: safeList(
      network.endpoints,
      8
    )
      .map(safeIdentifier)
      .filter(Boolean),

    evaluation:
      sanitizeEvaluation(
        network.evaluation
      ),

    statistics:
      sanitizeStatistics(
        network.statistics,
        [
          'routerCount',
          'interfaceCount',
          'enabledInterfaces',
          'disabledInterfaces',
          'unassignedInterfaces',
          'activeLinks',
          'inactiveLinks',
          'unsavedRouters',
          'staticRouteCount'
        ]
      )
  };
}

function sanitizeRecordedCommand(
  command,
  mode
) {
  if (
    typeof command !== 'string' ||
    mode === 'auth'
  ) {
    return null;
  }

  const safePlaceholders = new Set([
    'enable credential [REDACTED]',
    'password [REDACTED]',
    'no enable credential',
    'no password',
    'description [TEXT]',
    'hostname [NAME]',
    'banner [TEXT]',
    'help',
    'command help',
    '[UNSUPPORTED COMMAND]'
  ]);

  if (safePlaceholders.has(command)) {
    return command;
  }

  return sanitizeCommand(
    command,
    mode
  );
}

function sanitizeHistory(history) {
  const recentCommands = safeList(
    history.recentCommands,
    15
  )
    .filter(isObject)
    .map(entry => {
      const modeBefore =
        safeMode(entry.modeBefore);

      const command =
        sanitizeRecordedCommand(
          entry.command,
          modeBefore
        );

      if (command === null) {
        return null;
      }

      return {
        sequence:
          safeInteger(entry.sequence),

        routerId:
          safeIdentifier(entry.routerId),

        command,

        modeBefore,

        modeAfter:
          safeMode(entry.modeAfter),

        result:
          VALID_RESULTS.has(entry.result)
            ? entry.result
            : 'unknown'
      };
    })
    .filter(Boolean);

  return {
    recentCommands,

    statistics:
      sanitizeStatistics(
        history.statistics,
        [
          'total',
          'totalRecorded',
          'errors',
          'failedConnectivity',
          'successfulConnectivity',
          'configurationSaves',
          'interfaceChanges'
        ]
      )
  };
}

function sanitizeFinding(finding) {
  if (
    !VALID_FINDINGS.has(finding.type) ||
    !VALID_PRIORITIES.has(
      finding.priority
    )
  ) {
    return null;
  }

  const result = {
    type: finding.type,
    priority: finding.priority
  };

  const identifierFields = [
    'routerId',
    'hostId',
    'interface'
  ];

  for (const field of identifierFields) {
    const value = safeIdentifier(
      finding[field]
    );

    if (value !== null) {
      result[field] = value;
    }
  }

  const destination = safeIP(
    finding.destination
  );

  if (destination !== null) {
    result.destination = destination;
  }

  const count = safeInteger(
    finding.count,
    0,
    100
  );

  if (count !== null) {
    result.count = count;
  }

  if (isObject(finding.from)) {
    result.from =
      sanitizeEndpoint(finding.from);
  }

  if (isObject(finding.to)) {
    result.to =
      sanitizeEndpoint(finding.to);
  }

  return result;
}

function invalid(error) {
  return {
    valid: false,
    error
  };
}

export function validateMentorContext(
  context
) {
  if (!isObject(context)) {
    return invalid(
      'AI 분석 데이터가 올바르지 않습니다.'
    );
  }

  if (context.version !== 1) {
    return invalid(
      '지원하지 않는 분석 데이터 버전입니다.'
    );
  }

  if (
    !Number.isInteger(context.hintLevel) ||
    context.hintLevel < 1 ||
    context.hintLevel > 3
  ) {
    return invalid(
      '힌트 단계가 올바르지 않습니다.'
    );
  }

  const { network, history, findings } =
    context;

  if (
    !isObject(network) ||
    !isObject(network.mission) ||
    !isObject(network.evaluation) ||
    !isObject(history) ||
    !Array.isArray(findings)
  ) {
    return invalid(
      '필수 네트워크 분석 정보가 없습니다.'
    );
  }

  if (
    !Array.isArray(network.routers) ||
    network.routers.length === 0 ||
    network.routers.length > 8 ||
    !network.routers.every(isObject)
  ) {
    return invalid(
      '라우터 정보가 올바르지 않습니다.'
    );
  }

  if (
    !Array.isArray(network.hosts) ||
    !Array.isArray(network.links) ||
    !Array.isArray(history.recentCommands)
  ) {
    return invalid(
      '네트워크 구성 정보가 올바르지 않습니다.'
    );
  }

  if (
    !safeIdentifier(network.mission.id)
  ) {
    return invalid(
      '업무 식별자가 올바르지 않습니다.'
    );
  }

  const evaluationFields = [
    'connected',
    'configurationComplete',
    'configurationSaved',
    'missionSolved'
  ];

  if (
    !evaluationFields.every(
      field =>
        typeof network.evaluation[field] ===
        'boolean'
    )
  ) {
    return invalid(
      '네트워크 평가 정보가 올바르지 않습니다.'
    );
  }

  const safeContext = {
    version: 1,

    hintLevel: context.hintLevel,

    network:
      sanitizeNetwork(network),

    history:
      sanitizeHistory(history),

    findings: safeList(
      findings,
      12
    )
      .filter(isObject)
      .map(sanitizeFinding)
      .filter(Boolean)
  };

  if (
    JSON.stringify(safeContext).length >
    MAX_CONTEXT_LENGTH
  ) {
    return invalid(
      'AI 분석 데이터가 너무 큽니다.'
    );
  }

  return {
    valid: true,
    context: safeContext
  };
}