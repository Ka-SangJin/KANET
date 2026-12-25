import {
  ipNumber,
  prefix
} from './engine.mjs';

const MAX_RECORDS = 100;
const MAX_AI_RECORDS = 15;

const VALID_MODES = new Set([
  'user',
  'priv',
  'config',
  'interface',
  'line',
  'auth'
]);

function safeMode(mode) {
  return VALID_MODES.has(mode)
    ? mode
    : 'unknown';
}

function safeIdentifier(value) {
  return (
    typeof value === 'string' &&
    /^[a-zA-Z0-9_./-]{1,40}$/.test(value)
  )
    ? value
    : null;
}

function matches(token, full) {
  return Boolean(token) &&
    full.startsWith(token);
}

function matchesCommand(tokens, expected) {
  return (
    tokens.length === expected.length &&
    expected.every(
      (word, index) =>
        matches(tokens[index], word)
    )
  );
}

function isIP(value) {
  return (
    typeof value === 'string' &&
    ipNumber(value) !== null
  );
}

function isMask(value) {
  return (
    typeof value === 'string' &&
    prefix(value) !== null
  );
}

function isInterface(value) {
  return (
    typeof value === 'string' &&
    /^(g|gi|gig|gigabitethernet)\d+\/\d+$/
      .test(value)
  );
}

export function sanitizeCommand(
  command,
  mode
) {
  if (mode === 'auth') {
    return null;
  }

  if (typeof command !== 'string') {
    return null;
  }

  const raw = command.trim();

  if (!raw) {
    return null;
  }

  if (raw.length > 160) {
    return '[UNSUPPORTED COMMAND]';
  }

  const tokens = raw
    .toLowerCase()
    .split(/\s+/);

  const [first, second, third, fourth] =
    tokens;

  const normalized = tokens.join(' ');

  // Enable password 및 secret 보호
  if (
    matches(first, 'enable') &&
    (
      matches(second, 'password') ||
      matches(second, 'secret')
    )
  ) {
    return 'enable credential [REDACTED]';
  }

  // Console 및 VTY 비밀번호 보호
  if (
    mode === 'line' &&
    matches(first, 'password')
  ) {
    return 'password [REDACTED]';
  }

  // 비밀번호 제거 명령어
  if (
    first === 'no' &&
    matches(second, 'enable') &&
    (
      matches(third, 'password') ||
      matches(third, 'secret')
    )
  ) {
    return 'no enable credential';
  }

  if (
    first === 'no' &&
    matches(second, 'password')
  ) {
    return 'no password';
  }

  // 사용자 작성 문자열 제외
  if (matches(first, 'description')) {
    return 'description [TEXT]';
  }

  if (matches(first, 'hostname')) {
    return 'hostname [NAME]';
  }

  if (matches(first, 'banner')) {
    return 'banner [TEXT]';
  }

  // 도움말
  if (raw === '?' || raw === 'help') {
    return 'help';
  }

  if (raw.endsWith(' ?')) {
    return 'command help';
  }

  // do 명령어 처리
  if (first === 'do' && tokens.length > 1) {
    const nested = tokens.slice(1);

    const allowedExec = [
      'show',
      'ping',
      'traceroute',
      'copy',
      'write'
    ];

    if (
      !allowedExec.some(
        full => matches(nested[0], full)
      )
    ) {
      return '[UNSUPPORTED COMMAND]';
    }

    const sanitized = sanitizeCommand(
      nested.join(' '),
      'priv'
    );

    if (
      !sanitized ||
      sanitized === '[UNSUPPORTED COMMAND]'
    ) {
      return '[UNSUPPORTED COMMAND]';
    }

    return `do ${sanitized}`;
  }

  // 인수가 없는 기본 명령어
  const simpleCommands = [
    'enable',
    'disable',
    'exit',
    'end',
    'shutdown'
  ];

  if (tokens.length === 1) {
    const matched = simpleCommands.find(
      full => matches(first, full)
    );

    if (matched) {
      return matched;
    }
  }

  // 고정된 명령어 및 축약형 처리
  const fixedCommands = [
    ['configure', 'terminal'],
    ['show', 'ip', 'interface', 'brief'],
    ['show', 'ip', 'route'],
    ['show', 'interfaces'],
    ['show', 'interfaces', 'description'],
    ['show', 'running-config'],
    ['show', 'startup-config'],
    ['no', 'shutdown'],
    ['no', 'description'],
    ['no', 'ip', 'address'],
    ['copy', 'running-config', 'startup-config'],
    ['write'],
    ['write', 'memory'],
    ['line', 'console', '0'],
    ['line', 'vty', '0', '4'],
    ['login'],
    ['no', 'login']
  ];

  if (
    fixedCommands.some(
      expected =>
        matchesCommand(tokens, expected)
    )
  ) {
    return normalized;
  }

  // 특정 인터페이스 조회
  if (
    tokens.length === 3 &&
    matches(first, 'show') &&
    matches(second, 'interfaces') &&
    isInterface(third)
  ) {
    return normalized;
  }

  // 인터페이스 선택
  if (
    tokens.length === 2 &&
    matches(first, 'interface') &&
    isInterface(second)
  ) {
    return normalized;
  }

  // IP 주소 설정
  if (
    tokens.length === 4 &&
    first === 'ip' &&
    matches(second, 'address') &&
    isIP(third) &&
    isMask(fourth)
  ) {
    return normalized;
  }

  // 정적 경로 설정 및 제거
  const routeTokens = first === 'no'
    ? tokens.slice(1)
    : tokens;

  if (
    routeTokens.length === 5 &&
    routeTokens[0] === 'ip' &&
    matches(routeTokens[1], 'route') &&
    isIP(routeTokens[2]) &&
    isMask(routeTokens[3]) &&
    isIP(routeTokens[4])
  ) {
    return normalized;
  }

  // 통신 시험
  if (
    tokens.length === 2 &&
    (
      matches(first, 'ping') ||
      matches(first, 'traceroute')
    ) &&
    isIP(second)
  ) {
    return normalized;
  }

  // 지원하지 않는 입력 원문 제외
  return '[UNSUPPORTED COMMAND]';
}

export function classifyCommandResult(
  output
) {
  if (!Array.isArray(output)) {
    return 'unknown';
  }

  const lines = output.filter(
    line => typeof line === 'string'
  );

  const hasError = lines.some(
    line =>
      line.startsWith('%') &&
      !line.startsWith('%LINK')
  );

  if (hasError) {
    return 'error';
  }

  if (
    lines.some(
      line =>
        line.includes(
          'Success rate is 0 percent'
        )
    )
  ) {
    return 'connectivity-failed';
  }

  if (
    lines.some(
      line =>
        line.includes(
          'Success rate is 100 percent'
        )
    )
  ) {
    return 'connectivity-success';
  }

  if (
    lines.some(
      line => line.trim() === '[OK]'
    )
  ) {
    return 'configuration-saved';
  }

  if (
    lines.some(
      line => line.startsWith('%LINK')
    )
  ) {
    return 'interface-changed';
  }

  return 'executed';
}

export function createCommandHistory({
  maxRecords = MAX_RECORDS
} = {}) {
  if (
    !Number.isInteger(maxRecords) ||
    maxRecords < 1 ||
    maxRecords > 1000
  ) {
    throw new Error(
      'Invalid command history limit'
    );
  }

  let records = [];
  let sequence = 0;

  function record({
    routerId,
    command,
    modeBefore,
    modeAfter,
    output = []
  } = {}) {
    const sanitized = sanitizeCommand(
      command,
      modeBefore
    );

    if (sanitized === null) {
      return null;
    }

    const entry = {
      sequence: ++sequence,

      routerId:
        safeIdentifier(routerId),

      command: sanitized,

      modeBefore:
        safeMode(modeBefore),

      modeAfter:
        safeMode(modeAfter),

      result:
        classifyCommandResult(output)
    };

    records.push(entry);

    if (records.length > maxRecords) {
      records.splice(
        0,
        records.length - maxRecords
      );
    }

    return { ...entry };
  }

  function getRecords() {
    return records.map(
      entry => ({ ...entry })
    );
  }

  function getRecent(
    limit = MAX_AI_RECORDS
  ) {
    if (
      !Number.isInteger(limit) ||
      limit < 1
    ) {
      return [];
    }

    return records
      .slice(-Math.min(limit, maxRecords))
      .map(entry => ({ ...entry }));
  }

  function getStatistics() {
    return {
      total: records.length,

      totalRecorded: sequence,

      errors: records.filter(
        entry => entry.result === 'error'
      ).length,

      failedConnectivity: records.filter(
        entry =>
          entry.result === 'connectivity-failed'
      ).length,

      successfulConnectivity: records.filter(
        entry =>
          entry.result === 'connectivity-success'
      ).length,

      configurationSaves: records.filter(
        entry =>
          entry.result === 'configuration-saved'
      ).length,

      interfaceChanges: records.filter(
        entry =>
          entry.result === 'interface-changed'
      ).length
    };
  }

  function getAIContext() {
    return {
      recentCommands: getRecent(),

      statistics: getStatistics()
    };
  }

  function clear() {
    records = [];
    sequence = 0;
  }

  return {
    record,
    getRecords,
    getRecent,
    getStatistics,
    getAIContext,
    clear
  };
}