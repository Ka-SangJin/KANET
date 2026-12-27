
import {
  generateHint
} from './ai-client.mjs';

import {
  createMentorContext,
  HINT_LEVELS
} from './mentor-context.mjs';

import {
  createMentorCacheKey,
  createMentorStore,
  MENTOR_TTL
} from './mentor-store.mjs';

const MAX_CACHE_SIZE = 30;

const INITIAL_MESSAGE =
  '현재 네트워크 상태를 분석하여 ' +
  '장애 해결 방향을 안내합니다.';

const LEVEL_DESCRIPTIONS = {
  1: '전체적인 점검 방향을 안내합니다.',

  2: '점검할 장비와 설정 항목을 안내합니다.',

  3: '필요한 조치와 검증 방법을 안내합니다.'
};

function createContextKey(context) {
  return JSON.stringify(context);
}

export function createMentorUI({
  getLab,
  getRouterId,
  getCommandHistory
}) {
  const panel =
    document.getElementById('mentor-panel');

  const levelSelect =
    document.getElementById('mentor-level');

  const description =
    document.getElementById('mentor-description');

  const requestButton =
    document.getElementById('mentor-request');

  const status =
    document.getElementById('mentor-status');

  const message =
    document.getElementById('mentor-message');

  const source =
    document.getElementById('mentor-source');

  const requiredElements = [
    panel,
    levelSelect,
    description,
    requestButton,
    status,
    message,
    source
  ];

  if (
    requiredElements.some(
      element => !element
    )
  ) {
    throw new Error(
      'Mentor UI elements are missing'
    );
  }

  const cache = new Map();

  const mentorStore = createMentorStore();

  let loading = false;

  let hintsUsed = 0;

  const usedHintKeys = new Set();

  function recordHintUse(key) {
    if (!usedHintKeys.has(key)) {
      usedHintKeys.add(key);
      hintsUsed++;
    }
  }

  let requestSequence = 0;

  let displayedKey = null;

  let activeRequestKey = null;

  let currentResult = null;

  let displayedSource = null;

  function getLevel() {
    return Number(levelSelect.value);
  }

  function getContext() {
    return createMentorContext({
      lab: getLab(),

      routerId: getRouterId(),

      commandHistory:
        getCommandHistory(),

      hintLevel: getLevel()
    });
  }

  function getCurrentKey() {
    return createContextKey(
      getContext()
    );
  }

  function setStatus(
    text,
    state = 'idle'
  ) {
    status.textContent = text;

    status.dataset.state = state;
  }

  function setMessage(
    text,
    state = 'idle'
  ) {
    message.textContent = text;

    message.dataset.state = state;
  }

  function setSource(text = '') {
    source.textContent = text;

    source.hidden = !text;
  }

  function updateDescription() {
    description.textContent =
      LEVEL_DESCRIPTIONS[getLevel()] ??
      LEVEL_DESCRIPTIONS[1];
  }

  function updateControls() {
    requestButton.disabled = loading;

    levelSelect.disabled = loading;

    panel.setAttribute(
      'aria-busy',
      String(loading)
    );

    panel.classList.toggle(
      'is-loading',
      loading
    );

    requestButton.textContent = loading
      ? '네트워크 분석 중...'
      : 'AI 분석 요청';
  }

  function saveCache(key, result) {
    cache.delete(key);

    cache.set(key, {
      ...result
    });

    while (cache.size > MAX_CACHE_SIZE) {
      const oldestKey =
        cache.keys().next().value;

      cache.delete(oldestKey);
    }
  }

  function getCache(key) {
    const result = cache.get(key);

    if (!result) {
      return null;
    }

    if (
      result.expiresAt &&
      result.expiresAt <= Date.now()
    ) {
      cache.delete(key);

      return null;
    }

    cache.delete(key);

    cache.set(key, result);

    return {
      ...result
    };
  }

  async function getPersistentKey(context) {
    try {
      return await createMentorCacheKey(
        context
      );

    } catch {
      // 해시 생성 실패 시 메모리 캐시만 사용
      return null;
    }
  }

  function showResult(
    result,
    key,
    resultSource = 'gemini'
  ) {
    displayedKey = key;

    currentResult = {
      ...result
    };

    displayedSource = resultSource;

    setStatus(
      '분석 완료',
      'success'
    );

    setMessage(
      result.text,
      'success'
    );

    if (result.source === 'local') {
      setSource(
        '게임 엔진 완료 안내'
      );

    } else if (
      resultSource === 'persistent'
    ) {
      setSource(
        '저장된 AI 분석 결과 재사용'
      );

    } else if (
      resultSource === 'memory'
    ) {
      setSource(
        '이전 AI 분석 결과 재사용'
      );

    } else {
      setSource(
        'Gemini AI 분석'
      );
    }
  }

  function showError(text) {
    displayedKey = null;

    currentResult = null;

    displayedSource = null;

    setStatus(
      '분석 실패',
      'error'
    );

    setMessage(
      text +
      '\n기존 힌트를 이용하거나 ' +
      '잠시 후 다시 요청해 주세요.',

      'error'
    );

    setSource();
  }

  function showChangedState() {
    displayedKey = null;

    currentResult = null;

    displayedSource = null;

    setStatus(
      '상태 변경',
      'outdated'
    );

    setMessage(
      '분석 중 네트워크 상태가 변경되었습니다. ' +
      '현재 상태를 다시 분석해 주세요.',

      'outdated'
    );

    setSource();
  }

  function markOutdated() {
    if (!currentResult) {
      return;
    }

    setStatus(
      '이전 분석',
      'outdated'
    );

    setMessage(
      currentResult.text,
      'outdated'
    );

    setSource(
      '네트워크 상태 또는 CLI 기록이 변경되었습니다.'
    );
  }

  function showLocalCompletion(key) {
    showResult(
      {
        text:
          '모든 업무 완료 조건을 충족했습니다. ' +
          '업무 결과를 확인해 주세요.',

        source: 'local'
      },

      key,

      'local'
    );
  }

  function refresh() {
    updateDescription();

    updateControls();

    let context;

    try {
      context = getContext();

    } catch {
      return;
    }

    const key =
      createContextKey(context);

    if (loading) {
      if (key !== activeRequestKey) {
        setStatus(
          '이전 상태 분석 중',
          'outdated'
        );

      } else {
        setStatus(
          '분석 중',
          'loading'
        );
      }

      return;
    }

    if (
      context.network.evaluation
        .missionSolved
    ) {
      showLocalCompletion(key);

      return;
    }

    // 현재 표시된 분석이 유효하면 출처 유지
    if (
      displayedKey === key &&
      currentResult &&
      (
        !currentResult.expiresAt ||
        currentResult.expiresAt > Date.now()
      )
    ) {
      showResult(
        currentResult,
        key,
        displayedSource
      );

      return;
    }

    const cached = getCache(key);

    if (cached) {
      showResult(
        cached,
        key,
        'memory'
      );

      return;
    }

    if (displayedKey && currentResult) {
      markOutdated();
    }
  }

  async function requestHint() {
    if (loading) {
      return;
    }

    let context;

    try {
      context = getContext();

    } catch {
      showError(
        '네트워크 분석 정보를 생성하지 못했습니다.'
      );

      return;
    }

    const key =
      createContextKey(context);

    if (
      context.network.evaluation
        .missionSolved
    ) {
      showLocalCompletion(key);

      return;
    }

    // 1. 메모리 캐시 확인
    const memoryResult = getCache(key);

    if (memoryResult) {
      if (memoryResult.source === 'gemini') {
        recordHintUse(key);
      }
      showResult(
        memoryResult,
        key,
        'memory'
      );

      return;
    }

    const requestId =
      ++requestSequence;

    loading = true;

    activeRequestKey = key;

    setStatus(
      '분석 준비 중',
      'loading'
    );

    setMessage(
      '저장된 네트워크 분석 결과를 확인하고 있습니다.',

      'loading'
    );

    setSource();

    updateControls();

    try {
      // 2. 영구 저장용 SHA-256 키 생성
      const persistentKey =
        await getPersistentKey(context);

      if (
        requestId !== requestSequence
      ) {
        return;
      }

      // 해시 생성 도중 상태가 변경되면 요청 중단
      if (getCurrentKey() !== key) {
        showChangedState();

        return;
      }

      // 3. 영구 저장소 확인
      if (persistentKey) {
        const storedResult =
          mentorStore.get(persistentKey);

        if (storedResult) {
          recordHintUse(key);
          const restoredResult = {
            text: storedResult.text,

            source: storedResult.source,

            generatedAt:
              storedResult.createdAt,

            expiresAt:
              storedResult.expiresAt
          };

          saveCache(
            key,
            restoredResult
          );

          showResult(
            restoredResult,
            key,
            'persistent'
          );

          return;
        }
      }

      // 4. 저장된 결과가 없을 때만 Gemini 호출
      setStatus(
        '분석 중',
        'loading'
      );

      setMessage(
        '선임 엔지니어가 현재 네트워크 상태와 ' +
        'CLI 실행 기록을 분석하고 있습니다.',

        'loading'
      );

      const result =
        await generateHint(context);

      if (
        requestId !== requestSequence
      ) {
        return;
      }

      const latestKey =
        getCurrentKey();

      if (
        !result.success ||
        typeof result.text !== 'string' ||
        !result.text.trim()
      ) {
        if (latestKey !== key) {
          showChangedState();

          return;
        }

        showError(
          result.error ??
          'AI 분석에 실패했습니다.'
        );

        return;
      }

      const generatedAt =
        Date.now();

      const savedResult = {
        text: result.text.trim(),

        source:
          result.source === 'local'
            ? 'local'
            : 'gemini',

        generatedAt,

        expiresAt:
          generatedAt + MENTOR_TTL
      };

      // 5. 성공한 Gemini 응답만 캐시 저장
      if (savedResult.source === 'gemini') {
        saveCache(
          key,
          savedResult
        );

        if (persistentKey) {
          mentorStore.save(
            persistentKey,
            savedResult
          );
        }
      }

      // 6. 응답 도착 시 네트워크 상태 재검증
      if (latestKey !== key) {
        displayedKey = key;

        currentResult = savedResult;

        displayedSource = savedResult.source;

        markOutdated();

        return;
      }

      if (savedResult.source === 'gemini') {
        recordHintUse(key);
      }

      showResult(
        savedResult,
        key,

        savedResult.source === 'local'
          ? 'local'
          : 'gemini'
      );

    } catch {
      if (
        requestId !== requestSequence
      ) {
        return;
      }

      showError(
        'AI 분석 중 오류가 발생했습니다.'
      );

    } finally {
      if (
        requestId === requestSequence
      ) {
        loading = false;

        activeRequestKey = null;

        updateControls();

        refresh();
      }
    }
  }

  function reset() {
    requestSequence++;

    loading = false;

    activeRequestKey = null;

    displayedKey = null;

    currentResult = null;

    displayedSource = null;

    cache.clear();

    hintsUsed = 0;

    usedHintKeys.clear();

    // 영구 저장소는 초기화하지 않음

    levelSelect.value = '1';

    setStatus(
      '대기 중',
      'idle'
    );

    setMessage(
      INITIAL_MESSAGE,
      'idle'
    );

    setSource();

    updateDescription();

    updateControls();
  }

  levelSelect.addEventListener(
    'change',
    refresh
  );

  requestButton.addEventListener(
    'click',
    requestHint
  );

  reset();

  return {
    refresh,

    reset,

    requestHint,

    getLevel,

    isLoading() {
      return loading;
    },

    getCurrentResult() {
      return currentResult
        ? { ...currentResult }
        : null;
    },

    getLevelInfo() {
      return HINT_LEVELS[getLevel()];
    },

    getHintsUsed() {
      return hintsUsed;
    },

    getCacheStatistics() {
      return {
        memory: cache.size,

        ...mentorStore.getStatistics()
      };
    }
  };
}
