import {
  isMobilePhone,
  isTouchGameDevice,
  installMobileViewport,
  getMobileViewport
} from './mobile-controls.mjs';

export function isMobileLab(
  nav = globalThis.navigator,
  search = ''
) {
  return (
    new URLSearchParams(search)
      .get('mobilePreview') === '1' ||
    isMobilePhone(nav)
  );
}

// Preserve the original phone-only helper; actual touch controls also support tablets.
export function shouldEnableMobileLabControls(
  nav = globalThis.navigator,
  search = ''
) {
  return isMobileLab(nav, search) || isTouchGameDevice(nav);
}

export function getMobileHistoryKey(
  direction,
  inputType
) {
  if (inputType === 'password') {
    return null;
  }

  if (direction === 'previous') {
    return 'ArrowUp';
  }

  if (direction === 'next') {
    return 'ArrowDown';
  }

  return null;
}

export function needsCommandScroll(
  rect,
  viewport,
  margin = 8
) {
  return (
    rect.top < viewport.top + margin ||
    rect.bottom >
      viewport.top + viewport.height - margin
  );
}

export function installMobileLabControls() {
  if (
    !globalThis.window ||
    !globalThis.document
  ) {
    return false;
  }

  if (!shouldEnableMobileLabControls(
    globalThis.navigator,
    globalThis.window.location?.search ?? ''
  )) {
    return false;
  }

  const field =
    document.getElementById('command');

  const form =
    document.getElementById('command-form');

  const terminalPanel =
    document.querySelector('.terminal-panel');

  const sidebar =
    document.querySelector('.sidebar');

  const missionHead =
    document.querySelector('.mission-head');

  if (!field || !form || !terminalPanel) {
    return false;
  }

  document.documentElement.classList.add(
    'kanet-lab-mobile'
  );

  installMobileViewport();

  field.setAttribute('autocorrect', 'off');
  field.setAttribute('autocapitalize', 'off');
  field.setAttribute('enterkeyhint', 'send');

  // Keep the existing keyboard open only
  // when the command field already has focus.

  function preserveFocus(button) {
    button?.addEventListener(
      'pointerdown',
      event => {
        if (document.activeElement === field) {
          event.preventDefault();
        }
      }
    );
  }

  preserveFocus(
    form.querySelector('.terminal-submit')
  );

  // Touch command history

  const history = document.createElement('div');

  history.className = 'mobile-cli-history';

  const historyButtons = [];

  for (const action of [
    {
      direction: 'previous',
      label: '↑ 이전 명령어'
    },
    {
      direction: 'next',
      label: '↓ 다음 명령어'
    }
  ]) {
    const button = document.createElement('button');

    button.type = 'button';
    button.textContent = action.label;

    preserveFocus(button);

    button.addEventListener('click', () => {
      const key = getMobileHistoryKey(
        action.direction,
        field.type
      );

      if (!key) return;

      field.dispatchEvent(
        new KeyboardEvent('keydown', {
          key,
          code: key,
          bubbles: true,
          cancelable: true
        })
      );
    });

    historyButtons.push(button);
    history.append(button);
  }

  form.after(history);

  function updateHistoryState() {
    const disabled = field.type === 'password';

    for (const button of historyButtons) {
      button.disabled = disabled;
    }
  }

  new MutationObserver(updateHistoryState)
    .observe(field, {
      attributes: true,
      attributeFilter: ['type']
    });

  updateHistoryState();

  // Quick navigation

  if (missionHead) {
    const navigation = document.createElement('div');

    navigation.className = 'mobile-cli-navigation';

    for (const action of [
      {
        label: 'CLI로 이동',
        target: terminalPanel
      },
      {
        label: '업무 목록',
        target: sidebar
      }
    ]) {
      if (!action.target) continue;

      const button = document.createElement('button');

      button.type = 'button';
      button.textContent = action.label;

      button.addEventListener('click', () => {
        action.target.scrollIntoView({
          block: 'start',
          behavior: 'auto'
        });
      });

      navigation.append(button);
    }

    missionHead.after(navigation);
  }

  // Keep command form inside the visible viewport.

  let scrollFrame = null;

  function ensureCommandVisible() {
    if (document.activeElement !== field) {
      return;
    }

    if (scrollFrame !== null) {
      cancelAnimationFrame(scrollFrame);
    }

    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = null;

      if (document.activeElement !== field) {
        return;
      }

      const viewport = getMobileViewport(
        window.visualViewport,
        window.innerWidth,
        window.innerHeight
      );

      const rect = form.getBoundingClientRect();

      if (needsCommandScroll(rect, viewport)) {
        form.scrollIntoView({
          block: 'nearest',
          inline: 'nearest',
          behavior: 'auto'
        });
      }
    });
  }

  field.addEventListener(
    'focus',
    ensureCommandVisible
  );

  window.addEventListener(
    'resize',
    ensureCommandVisible
  );

  window.visualViewport?.addEventListener(
    'resize',
    ensureCommandVisible
  );

  console.log('[KANET] Mobile CLI enabled');

  return true;
}