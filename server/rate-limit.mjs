
export const AI_LIMITS = Object.freeze({
  perMinute: 5,
  perDay: 50
});

export function createRateLimiter({
  perMinute = AI_LIMITS.perMinute,
  perDay = AI_LIMITS.perDay,
  now = Date.now
} = {}) {
  const minuteMs = 60 * 1000;
  const dayMs = 24 * 60 * 60 * 1000;

  let requests = [];

  function cleanup(time) {
    requests = requests.filter(
      timestamp => time - timestamp < dayMs
    );
  }

  function getUsage() {
    const time = now();

    cleanup(time);

    return {
      minute: requests.filter(
        timestamp => time - timestamp < minuteMs
      ).length,

      day: requests.length,

      minuteLimit: perMinute,
      dayLimit: perDay
    };
  }

  function consume() {
    const time = now();

    cleanup(time);

    const recent = requests.filter(
      timestamp => time - timestamp < minuteMs
    );

    if (requests.length >= perDay) {
      return {
        allowed: false,
        reason: 'daily-limit',

        retryAfter: Math.max(
          1,
          Math.ceil(
            (requests[0] + dayMs - time) / 1000
          )
        )
      };
    }

    if (recent.length >= perMinute) {
      return {
        allowed: false,
        reason: 'minute-limit',

        retryAfter: Math.max(
          1,
          Math.ceil(
            (recent[0] + minuteMs - time) / 1000
          )
        )
      };
    }

    requests.push(time);

    return {
      allowed: true,
      reason: null,
      retryAfter: 0
    };
  }

  return {
    consume,
    getUsage
  };
}

export const aiRateLimiter =
  createRateLimiter();
