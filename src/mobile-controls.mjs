export function isMobilePhone(
  nav = globalThis.navigator
) {
  if (!nav) return false;

  const ua = nav.userAgent || '';

  if (
    /Windows NT|Macintosh|iPad|CrOS/i.test(ua)
  ) {
    return false;
  }

  if (!(nav.maxTouchPoints > 0)) {
    return false;
  }

  if (/iPhone|iPod/i.test(ua)) {
    return true;
  }

  if (/Android/i.test(ua)) {
    return /Mobile/i.test(ua);
  }

  return nav.userAgentData?.mobile === true;
}

// Touch gameplay policy: phones and tablets, but not touch laptops.
export function isTouchGameDevice(nav = globalThis.navigator) {
  if (!nav || !(nav.maxTouchPoints > 0)) return false;
  const ua = nav.userAgent || '';
  if (/Windows NT|CrOS/i.test(ua)) return false;
  if (isMobilePhone(nav)) return true;
  if (/iPad|Android/i.test(ua)) return true;
  if (/^Android$/i.test(nav.userAgentData?.platform || '')) return true;
  // iPadOS desktop sites commonly identify as Macintosh.
  return /Macintosh/i.test(ua) && nav.maxTouchPoints > 1;
}

export function getJoystickDirection(
  dx,
  dy,
  deadzone = 10
) {
  if (
    !Number.isFinite(dx) ||
    !Number.isFinite(dy)
  ) {
    return [];
  }

  const distance = Math.hypot(dx, dy);

  if (distance <= deadzone) {
    return [];
  }

  const x = dx / distance;
  const y = dy / distance;

  const result = [];

  const threshold = Math.sin(Math.PI / 8);

  if (y < -threshold) result.push('KeyW');
  if (y > threshold) result.push('KeyS');
  if (x < -threshold) result.push('KeyA');
  if (x > threshold) result.push('KeyD');

  return result;
}

export function clampJoystick(dx, dy, radius) {
  if (
    !Number.isFinite(dx) ||
    !Number.isFinite(dy) ||
    !Number.isFinite(radius) ||
    radius <= 0
  ) {
    return { x: 0, y: 0 };
  }

  const distance = Math.hypot(dx, dy);

  if (distance <= radius) {
    return { x: dx, y: dy };
  }

  return {
    x: dx / distance * radius,
    y: dy / distance * radius
  };
}

export function installMobileControls({
  keys,
  getState
}) {
  const preview = new URLSearchParams(
    window.location.search
  ).get('mobilePreview') === '1';

  if (!preview && !isTouchGameDevice()) {
    return null;
  }

  if (document.getElementById('kanet-mobile-controls')) {
    return null;
  }

  const root = document.createElement('div');

  root.id = 'kanet-mobile-controls';

  root.innerHTML = `
    <div
      id="mobile-joystick"
      aria-label="캐릭터 이동"
    >
      <div class="mobile-stick-ring"></div>

      <span class="mobile-arrow mobile-up">▲</span>
      <span class="mobile-arrow mobile-down">▼</span>
      <span class="mobile-arrow mobile-left">◀</span>
      <span class="mobile-arrow mobile-right">▶</span>

      <div id="mobile-stick"></div>
    </div>

    <div id="mobile-actions">
      <button
        type="button"
        id="mobile-escape"
        aria-label="취소"
      >ESC</button>

      <button
        type="button"
        id="mobile-interact"
        aria-label="상호작용"
      >E</button>
    </div>
  `;

  root.hidden = true;

  document.body.append(root);

  document.documentElement.classList.add(
    'kanet-mobile'
  );

  installMobileViewport();

  const joystick =
    root.querySelector('#mobile-joystick');

  const stick =
    root.querySelector('#mobile-stick');

  const interact =
    root.querySelector('#mobile-interact');

  const escape =
    root.querySelector('#mobile-escape');

  let pointerId = null;

  const heldKeys = new Set();

  function clearMovement() {
    for (const code of heldKeys) {
      keys.delete(code);
    }

    heldKeys.clear();
  }

  function releaseJoystick() {
    const previousPointer = pointerId;

    pointerId = null;

    clearMovement();

    if (
      previousPointer !== null &&
      joystick.hasPointerCapture(previousPointer)
    ) {
      joystick.releasePointerCapture(previousPointer);
    }

    stick.style.transform =
      'translate(-50%, -50%)';

    joystick.classList.remove('active');
  }

  function updateJoystick(event) {
    if (event.pointerId !== pointerId) {
      return;
    }

    if (!getState().canMove) {
      releaseJoystick();
      return;
    }

    const rect = joystick.getBoundingClientRect();

    const dx =
      event.clientX - rect.left - rect.width / 2;

    const dy =
      event.clientY - rect.top - rect.height / 2;

    const radius = rect.width * 0.32;

    const position = clampJoystick(
      dx,
      dy,
      radius
    );

    stick.style.transform =
      `translate(-50%, -50%) ` +
      `translate(${position.x}px, ${position.y}px)`;

    const directions = getJoystickDirection(
      dx,
      dy,
      rect.width * 0.075
    );

    clearMovement();

    for (const code of directions) {
      heldKeys.add(code);
      keys.add(code);
    }
  }

  joystick.addEventListener('pointerdown', event => {
    if (
      pointerId !== null ||
      !getState().canMove
    ) {
      return;
    }

    event.preventDefault();

    pointerId = event.pointerId;

    joystick.setPointerCapture(pointerId);

    joystick.classList.add('active');

    updateJoystick(event);
  });

  joystick.addEventListener(
    'pointermove',
    updateJoystick
  );

  for (const name of [
    'pointerup',
    'pointercancel',
    'lostpointercapture'
  ]) {
    joystick.addEventListener(name, event => {
      if (event.pointerId === pointerId) {
        releaseJoystick();
      }
    });
  }

  function dispatchKey(code, key) {
    for (const type of ['keydown', 'keyup']) {
      window.dispatchEvent(
        new KeyboardEvent(type, {
          code,
          key,
          bubbles: true,
          cancelable: true,
          repeat: false
        })
      );
    }
  }

  const dialogueFooter = document.querySelector(
    '#dialogue-box .dialogue-footer'
  );

  if (dialogueFooter) {
    dialogueFooter.replaceChildren();

    for (const action of [
      {
        label: '종료',
        code: 'Escape',
        key: 'Escape'
      },
      {
        label: '다음 ▼',
        code: 'Space',
        key: ' '
      }
    ]) {
      const button = document.createElement('button');

      button.type = 'button';
      button.textContent = action.label;
      button.className = 'mobile-dialogue-button';

      button.addEventListener('click', event => {
        event.stopPropagation();

        dispatchKey(
          action.code,
          action.key
        );
      });

      dialogueFooter.append(button);
    }
  }

  function bindAction(button, code, key) {
    let pressed = null;

    button.addEventListener('pointerdown', event => {
      if (pressed !== null) return;

      event.preventDefault();

      if (!getState().visible) return;

      pressed = event.pointerId;

      button.setPointerCapture(pressed);

      button.classList.add('pressed');

      dispatchKey(code, key);
    });

    function release(event) {
      if (
        event &&
        event.pointerId !== pressed
      ) {
        return;
      }

      pressed = null;

      button.classList.remove('pressed');
    }

    for (const type of [
      'pointerup',
      'pointercancel',
      'lostpointercapture'
    ]) {
      button.addEventListener(type, release);
    }

    button.addEventListener('click', event => {
      if (
        event.detail === 0 &&
        getState().visible
      ) {
        dispatchKey(code, key);
      }
    });

    return () => release();
  }

  const releaseE =
    bindAction(interact, 'KeyE', 'e');

  const releaseEsc =
    bindAction(escape, 'Escape', 'Escape');

  function reset() {
    releaseJoystick();
    releaseE();
    releaseEsc();
  }

  function update() {
    const state = getState();

    if (!state.visible) {
      if (!root.hidden) {
        reset();
        root.hidden = true;
      }

      return;
    }

    root.hidden = false;

    joystick.hidden = !state.canMove;

    if (!state.canMove && pointerId !== null) {
      releaseJoystick();
    }
  }

  window.addEventListener('blur', reset);
  window.addEventListener('resize', reset);
  window.addEventListener('pagehide', reset);

  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) reset();
    }
  );

  root.addEventListener('contextmenu', event => {
    event.preventDefault();
  });

  update();

  console.log('[KANET] Mobile controls enabled');

  return Object.freeze({
    update,
    reset
  });
}
export function getMobileControlState({
  blocked = false,
  talking = false,
  questExpanded = false
} = {}) {
  const enabled =
    !blocked &&
    !talking &&
    !questExpanded;

  return {
    visible: enabled,
    canMove: enabled
  };
}

export function getMobileViewport(
  viewport,
  fallbackWidth,
  fallbackHeight
) {
  const positive = (value, fallback) =>
    Number.isFinite(value) && value > 0
      ? value
      : Math.max(1, fallback || 1);

  const offset = value =>
    Number.isFinite(value)
      ? Math.max(0, value)
      : 0;

  return {
    width: positive(
      viewport?.width,
      fallbackWidth
    ),

    height: positive(
      viewport?.height,
      fallbackHeight
    ),

    top: offset(viewport?.offsetTop),
    left: offset(viewport?.offsetLeft)
  };
}

export function installMobileViewport() {
  const root = document.documentElement;

  function update() {
    const viewport = getMobileViewport(
      window.visualViewport,
      window.innerWidth,
      window.innerHeight
    );

    const values = {
      '--kanet-vw': viewport.width,
      '--kanet-vh': viewport.height,
      '--kanet-vtop': viewport.top,
      '--kanet-vleft': viewport.left
    };

    for (const [name, value] of Object.entries(values)) {
      root.style.setProperty(name, `${value}px`);
    }
  }

  window.addEventListener('resize', update);

  window.visualViewport?.addEventListener(
    'resize',
    update
  );

  window.visualViewport?.addEventListener(
    'scroll',
    update
  );

  update();

  return update;
}