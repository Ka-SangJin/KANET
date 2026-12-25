
const API_URL = '/api/gemini';

async function requestAI(type, context) {
  try {
    const response = await fetch(API_URL, {
      method: 'POST',

      headers: {
        'Content-Type': 'application/json'
      },

      signal: AbortSignal.timeout(25000),

      body: JSON.stringify({
        type,
        context
      })
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      return {
        success: false,
        text: null,
        error:
          data.error ??
          'AI 요청에 실패했습니다.'
      };
    }

    return {
      success: true,
      text: data.text,
      error: null
    };

  } catch (error) {
    console.error('KANET AI:', error);

    return {
      success: false,
      text: null,
      error: 'AI 서버에 연결할 수 없습니다.'
    };
  }
}

export async function generateMissionStory(context) {
  return requestAI('mission', context);
}

export async function generateHint(context) {
  return requestAI('hint', context);
}

export async function generateReview(context) {
  return requestAI('review', context);
}
