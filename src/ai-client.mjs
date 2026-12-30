import { createLocalHint, isOffline } from './offline-mentor.mjs';

const API_URL = '/api/gemini';

const REQUEST_TIMEOUT = 30000;

async function requestAI(type, context) {
  if (isOffline()) {
    return {
      success: false,
      text: null,
      source: null,
      status: null,
      reason: 'offline',
      error: '오프라인 상태입니다.'
    };
  }

  const controller = new AbortController();

  const disconnect = () => controller.abort();

  globalThis.addEventListener?.('offline', disconnect);

  const timer = setTimeout(
    () => controller.abort(),
    REQUEST_TIMEOUT
  );

  try {
    const response = await fetch(API_URL, {
      method: 'POST',

      headers: {
        'Content-Type': 'application/json'
      },

      signal: controller.signal,

      body: JSON.stringify({
        type,
        context
      })
    });

    let data;

    try {
      data = await response.json();

    } catch {
      return {
        success: false,

        text: null,

        source: null,

        status: response.status,

        error:
          'AI 서버 응답을 확인할 수 없습니다.'
      };
    }

    if (!response.ok || !data?.success) {
      return {
        success: false,

        text: null,

        source: null,

        status: response.status,

        reason: data?.reason ?? null,

        retryAfter:
          response.headers.get(
            'Retry-After'
          ),

        error:
          data?.error ??
          'AI 요청에 실패했습니다.'
      };
    }

    if (
      typeof data.text !== 'string' ||
      !data.text.trim()
    ) {
      return {
        success: false,

        text: null,

        source: null,

        status: response.status,

        error:
          'AI 응답 내용이 올바르지 않습니다.'
      };
    }

    return {
      success: true,

      text: data.text.trim(),

      source:
        data.source === 'local'
          ? 'local'
          : 'gemini',

      status: response.status,

      error: null
    };

  } catch (error) {
    const timedOut =
      error.name === 'TimeoutError' ||
      error.name === 'AbortError';

    console.error(
      'KANET AI:',
      error.name
    );

    return {
      success: false,

      text: null,

      source: null,

      status: null,

      error: timedOut
        ? 'AI 분석 시간이 초과되었습니다.'
        : 'AI 서버에 연결할 수 없습니다.'
    };
  } finally {
    clearTimeout(timer);
    globalThis.removeEventListener?.('offline', disconnect);
  }
}

export async function generateMissionStory(
  context
) {
  return requestAI(
    'mission',
    context
  );
}

export async function generateHint(
  context
) {
  const result = await requestAI(
    'hint',
    context
  );

  if (result.success) {
    return result;
  }

  const text = createLocalHint(context);

  if (!text) {
    return result;
  }

  return {
    success: true,
    source: 'local',
    text,
    status: result.status,
    reason: result.reason ?? 'ai-unavailable',
    error: null
  };
}

export async function generateReview(
  context
) {
  return requestAI(
    'review',
    context
  );
}

export async function generateCertificationQuestion(context){
  return requestAI('certification',context);
}
