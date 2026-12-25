
export const MENTOR_STORAGE_KEY =
  'router-academy-mentor-v1';

export const MENTOR_STORE_VERSION = 1;

export const MAX_MENTOR_RECORDS = 100;

export const MENTOR_TTL =
  7 * 24 * 60 * 60 * 1000;

const MAX_TEXT_LENGTH = 2000;

const MAX_CONTEXT_LENGTH = 12000;

function isObject(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
  );
}

function isValidMissionId(value) {
  return (
    typeof value === 'string' &&
    /^[a-zA-Z0-9_./-]{1,80}$/.test(value)
  );
}

function isValidLevel(value) {
  return (
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 3
  );
}

function canonicalize(value) {
  if (Array.isArray(value)) {
    return value.map(canonicalize);
  }

  if (isObject(value)) {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map(key => [
          key,
          canonicalize(value[key])
        ])
    );
  }

  return value;
}

export async function createMentorCacheKey(context) {
  if (!isObject(context)) {
    throw new Error('Invalid mentor context');
  }

  const missionId =
    context.network?.mission?.id;

  const hintLevel =
    context.hintLevel;

  if (!isValidMissionId(missionId)) {
    throw new Error('Invalid mission ID');
  }

  if (!isValidLevel(hintLevel)) {
    throw new Error('Invalid hint level');
  }

  const serialized = JSON.stringify(
    canonicalize(context)
  );

  if (serialized.length > MAX_CONTEXT_LENGTH) {
    throw new Error('Mentor context is too large');
  }

  if (!globalThis.crypto?.subtle) {
    throw new Error(
      'Secure context hashing is unavailable'
    );
  }

  const bytes =
    new TextEncoder().encode(serialized);

  const digest =
    await globalThis.crypto.subtle.digest(
      'SHA-256',
      bytes
    );

  const hash = Array.from(
    new Uint8Array(digest)
  )
    .map(byte =>
      byte.toString(16).padStart(2, '0')
    )
    .join('');

  return `${missionId}:${hintLevel}:${hash}`;
}

function parseCacheKey(key) {
  if (typeof key !== 'string') {
    return null;
  }

  const match = key.match(
    /^([a-zA-Z0-9_./-]{1,80}):([1-3]):([a-f0-9]{64})$/
  );

  if (!match) {
    return null;
  }

  return {
    missionId: match[1],
    hintLevel: Number(match[2]),
    hash: match[3]
  };
}

function isValidRecord(record, now) {
  if (!isObject(record)) {
    return false;
  }

  const parsed =
    parseCacheKey(record.key);

  if (!parsed) {
    return false;
  }

  if (
    record.missionId !== parsed.missionId ||
    record.hintLevel !== parsed.hintLevel
  ) {
    return false;
  }

  if (
    typeof record.text !== 'string' ||
    !record.text.trim() ||
    record.text.length > MAX_TEXT_LENGTH
  ) {
    return false;
  }

  if (record.source !== 'gemini') {
    return false;
  }

  if (
    !Number.isFinite(record.createdAt) ||
    !Number.isFinite(record.lastUsedAt) ||
    !Number.isFinite(record.expiresAt)
  ) {
    return false;
  }

  if (
    record.createdAt > now ||
    record.lastUsedAt < record.createdAt ||
    record.lastUsedAt > now ||
    record.expiresAt <= now ||
    record.expiresAt <= record.createdAt ||
    record.expiresAt - record.createdAt > MENTOR_TTL
  ) {
    return false;
  }

  return true;
}

function cloneRecord(record) {
  return {
    key: record.key,
    missionId: record.missionId,
    hintLevel: record.hintLevel,
    text: record.text,
    source: record.source,
    createdAt: record.createdAt,
    lastUsedAt: record.lastUsedAt,
    expiresAt: record.expiresAt
  };
}

function resolveStorage() {
  try {
    return globalThis.localStorage ?? null;

  } catch {
    return null;
  }
}

export function createMentorStore({
  storage = resolveStorage(),
  now = () => Date.now(),
  maxRecords = MAX_MENTOR_RECORDS,
  ttl = MENTOR_TTL
} = {}) {
  if (
    !Number.isInteger(maxRecords) ||
    maxRecords < 1 ||
    maxRecords > MAX_MENTOR_RECORDS
  ) {
    throw new Error('Invalid mentor store limit');
  }

  if (
    !Number.isFinite(ttl) ||
    ttl <= 0 ||
    ttl > MENTOR_TTL
  ) {
    throw new Error('Invalid mentor store TTL');
  }

  let records = [];

  let persistent = Boolean(storage);

  function cleanup() {
    const currentTime = now();

    const unique = new Map();

    for (const record of records) {
      if (!isValidRecord(record, currentTime)) {
        continue;
      }

      const previous =
        unique.get(record.key);

      if (
        !previous ||
        record.lastUsedAt >= previous.lastUsedAt
      ) {
        unique.set(
          record.key,
          cloneRecord(record)
        );
      }
    }

    records = [...unique.values()]
      .sort(
        (a, b) =>
          b.lastUsedAt - a.lastUsedAt ||
          b.createdAt - a.createdAt
      )
      .slice(0, maxRecords);
  }

  function load() {
    if (!persistent) {
      cleanup();
      return;
    }

    try {
      const raw = storage.getItem(
        MENTOR_STORAGE_KEY
      );

      if (!raw) {
        records = [];
        return;
      }

      const data = JSON.parse(raw);

      if (
        data.version !== MENTOR_STORE_VERSION ||
        !Array.isArray(data.records)
      ) {
        records = [];
        return;
      }

      records = data.records;

    } catch {
      records = [];
    }

    cleanup();
  }

  function persist() {
    cleanup();

    if (!persistent) {
      return false;
    }

    try {
      storage.setItem(
        MENTOR_STORAGE_KEY,

        JSON.stringify({
          version: MENTOR_STORE_VERSION,
          records
        })
      );

      return true;

    } catch {
      persistent = false;

      return false;
    }
  }

  function get(key) {
    if (!parseCacheKey(key)) {
      return null;
    }

    load();

    const record = records.find(
      item => item.key === key
    );

    if (!record) {
      persist();

      return null;
    }

    record.lastUsedAt = now();

    persist();

    return cloneRecord(record);
  }

  function save(key, result) {
    const parsed = parseCacheKey(key);

    if (!parsed || !isObject(result)) {
      return false;
    }

    if (
      result.source !== 'gemini' ||
      typeof result.text !== 'string'
    ) {
      return false;
    }

    const text = result.text.trim();

    if (
      !text ||
      text.length > MAX_TEXT_LENGTH
    ) {
      return false;
    }

    load();

    const currentTime = now();

    const record = {
      key,

      missionId: parsed.missionId,

      hintLevel: parsed.hintLevel,

      text,

      source: 'gemini',

      createdAt: currentTime,

      lastUsedAt: currentTime,

      expiresAt: currentTime + ttl
    };

    records = records.filter(
      item => item.key !== key
    );

    records.push(record);

    persist();

    return true;
  }

  function remove(key) {
    load();

    const previousLength =
      records.length;

    records = records.filter(
      record => record.key !== key
    );

    persist();

    return records.length !== previousLength;
  }

  function clearMission(missionId) {
    if (!isValidMissionId(missionId)) {
      return 0;
    }

    load();

    const previousLength =
      records.length;

    records = records.filter(
      record =>
        record.missionId !== missionId
    );

    persist();

    return previousLength - records.length;
  }

  function clear() {
    records = [];

    if (!persistent) {
      return;
    }

    try {
      storage.removeItem(
        MENTOR_STORAGE_KEY
      );

    } catch {
      persistent = false;
    }
  }

  function list() {
    load();

    return records.map(cloneRecord);
  }

  function getStatistics() {
    load();

    return {
      total: records.length,

      maxRecords,

      persistent,

      missions: new Set(
        records.map(
          record => record.missionId
        )
      ).size,

      ttl
    };
  }

  load();

  return {
    get,
    save,
    remove,
    clearMission,
    clear,
    list,
    getStatistics
  };
}
