import {
  evaluate,
  linkStatus,
  ipNumber,
  prefix
} from './engine.mjs';

const MAX_ROUTERS = 8;
const MAX_HOSTS = 16;
const MAX_PORTS = 16;
const MAX_ROUTES = 32;
const MAX_LINKS = 32;

const VALID_MODES = new Set([
  'user',
  'priv',
  'config',
  'interface',
  'line',
  'auth'
]);

function safeIdentifier(value) {
  if (typeof value !== 'string') {
    return null;
  }

  return /^[a-zA-Z0-9_./-]{1,80}$/.test(value)
    ? value
    : null;
}

function safeIP(value) {
  if (
    typeof value !== 'string' ||
    ipNumber(value) === null
  ) {
    return null;
  }

  return value;
}

function safeMask(value) {
  if (
    typeof value !== 'string' ||
    prefix(value) === null
  ) {
    return null;
  }

  return value;
}

function safeList(value, limit) {
  return Array.isArray(value)
    ? value.slice(0, limit)
    : [];
}

function collectInterfaces(router) {
  return safeList(
    router.ports,
    MAX_PORTS
  ).map(port => ({
    name: safeIdentifier(port.name),

    ip: safeIP(port.ip),

    mask: safeMask(port.mask),

    enabled: port.up === true,

    hasDescription:
      typeof port.description === 'string' &&
      port.description.trim().length > 0
  }));
}

function collectRoutes(router) {
  return safeList(
    router.routes,
    MAX_ROUTES
  ).map(route => ({
    network: safeIP(route.network),

    mask: safeMask(route.mask),

    nextHop: safeIP(route.via)
  }));
}

function collectRouters(lab) {
  return safeList(
    lab.routers,
    MAX_ROUTERS
  ).map(router => ({
    id: safeIdentifier(router.id),

    hostname: safeIdentifier(
      router.hostname || router.id
    ),

    saved: router.saved === true,

    interfaces: collectInterfaces(router),

    staticRoutes: collectRoutes(router)
  }));
}

function collectHosts(lab) {
  return safeList(
    lab.hosts,
    MAX_HOSTS
  ).map(host => ({
    id: safeIdentifier(host.id),

    ip: safeIP(host.ip),

    mask: safeMask(host.mask),

    gateway: safeIP(host.gateway)
  }));
}

function collectLinks(lab) {
  return safeList(
    lab.links,
    MAX_LINKS
  ).filter(link =>
    Array.isArray(link) &&
    link.length === 2 &&
    link.every(endpoint =>
      Array.isArray(endpoint) &&
      endpoint.length === 2
    )
  ).map(link => ({
    from: {
      device: safeIdentifier(link[0][0]),
      port: safeIdentifier(link[0][1])
    },

    to: {
      device: safeIdentifier(link[1][0]),
      port: safeIdentifier(link[1][1])
    },

    status: linkStatus(lab, link)
  }));
}

function collectSession(lab, routerId) {
  const session = lab.sessions?.[routerId];

  if (!session) {
    return null;
  }

  return {
    routerId: safeIdentifier(routerId),

    mode: VALID_MODES.has(session.mode)
      ? session.mode
      : 'unknown',

    selectedInterface:
      safeIdentifier(session.port)
  };
}

function collectEvaluation(lab) {
  const result = evaluate(lab);

  return {
    connected: result.connected === true,

    configurationComplete:
      result.configOK === true,

    configurationSaved:
      result.saved === true,

    missionSolved:
      result.success === true,

    connectivity: {
      success: result.test?.ok === true,

      reason:
        typeof result.test?.reason === 'string'
          ? result.test.reason.slice(0, 200)
          : null,

      path: safeList(
        result.test?.path,
        16
      ).map(safeIdentifier)
    }
  };
}

function collectStatistics(routers, links) {
  const interfaces = routers.flatMap(
    router => router.interfaces
  );

  return {
    routerCount: routers.length,

    interfaceCount: interfaces.length,

    enabledInterfaces: interfaces.filter(
      port => port.enabled
    ).length,

    disabledInterfaces: interfaces.filter(
      port => !port.enabled
    ).length,

    unassignedInterfaces: interfaces.filter(
      port => !port.ip
    ).length,

    activeLinks: links.filter(
      link => link.status === 'up'
    ).length,

    inactiveLinks: links.filter(
      link => link.status === 'down'
    ).length,

    unsavedRouters: routers.filter(
      router => !router.saved
    ).length,

    staticRouteCount: routers.reduce(
      (total, router) =>
        total + router.staticRoutes.length,
      0
    )
  };
}

export function createNetworkContext(
  lab,
  routerId
) {
  if (
    !lab ||
    !Array.isArray(lab.routers) ||
    !Array.isArray(lab.hosts) ||
    !Array.isArray(lab.links)
  ) {
    throw new Error(
      'Invalid network lab'
    );
  }

  const routers = collectRouters(lab);
  const hosts = collectHosts(lab);
  const links = collectLinks(lab);

  return {
    version: 1,

    mission: {
      id: safeIdentifier(lab.id),

      type: lab.dynamic
        ? 'dynamic'
        : 'training',

      difficulty:
        Number.isInteger(lab.difficulty)
          ? lab.difficulty
          : null
    },

    activeSession:
      collectSession(lab, routerId),

    routers,

    hosts,

    links,

    endpoints: safeList(
      lab.endpoints,
      8
    ).map(safeIdentifier),

    evaluation:
      collectEvaluation(lab),

    statistics:
      collectStatistics(routers, links)
  };
}