export function getOfflineStatusText(status) {
  if (!status) return '오프라인 준비 중';

  if (
    status.ready === true &&
    Number.isInteger(status.total) &&
    status.total > 0 &&
    status.cached === status.total
  ) {
    return '오프라인 플레이 준비 완료';
  }

  return '오프라인 리소스 확인 필요';
}

export function queryOfflineStatus(
  worker,
  timeout = 5000
) {
  return new Promise((resolve, reject) => {
    if (!worker) {
      reject(new Error('No active service worker'));
      return;
    }

    const channel = new MessageChannel();

    let timer;

    function cleanup() {
      clearTimeout(timer);
      channel.port1.close();
    }

    timer = setTimeout(() => {
      cleanup();
      reject(new Error('Offline status timeout'));
    }, timeout);

    channel.port1.onmessage = event => {
      cleanup();

      const data = event.data;

      if (data?.type !== 'KANET_OFFLINE_STATUS') {
        reject(new Error('Invalid offline status'));
        return;
      }

      resolve(data);
    };

    try {
      worker.postMessage(
        { type: 'KANET_OFFLINE_STATUS' },
        [channel.port2]
      );
    } catch (error) {
      cleanup();
      channel.port2.close();
      reject(error);
    }
  });
}

export function installPWAInterface() {
  const root = document.createElement('section');
  root.id = 'kanet-pwa-panel';

  const connection = document.createElement('span');
  const status = document.createElement('span');
  const notice = document.createElement('span');

  const install = document.createElement('button');
  const refresh = document.createElement('button');

  install.type = 'button';
  install.textContent = '앱 설치';
  install.hidden = true;

  refresh.type = 'button';
  refresh.textContent = '준비 상태 확인';

  status.textContent = '오프라인 준비 중';

  root.append(
    connection,
    status,
    notice,
    install,
    refresh
  );

  const title = document.getElementById('title-screen');

  (title || document.body).appendChild(root);

  let installPrompt = null;
  let registration = null;
  let checking = false;

  function updateConnection() {
    connection.textContent = navigator.onLine
      ? 'ONLINE'
      : 'OFFLINE';

    connection.dataset.online =
      String(navigator.onLine);
  }

  function updateWaiting() {
    notice.textContent = registration?.waiting
      ? '업데이트 준비 완료 · 모든 게임 창을 닫고 다시 실행하세요.'
      : '';
  }

  async function checkStatus() {
    if (checking) return;

    checking = true;
    refresh.disabled = true;

    try {
      const worker = navigator.serviceWorker.controller
        || registration?.active;

      if (!worker) {
        status.textContent = '오프라인 다운로드 준비 중';
        status.dataset.ready = 'false';
        return;
      }

      const result = await queryOfflineStatus(worker);

      status.textContent = getOfflineStatusText(result);

      status.dataset.ready = String(
        result.ready === true &&
        result.total > 0 &&
        result.cached === result.total
      );

      status.title =
        `${result.cached}/${result.total} resources`;

      updateWaiting();
    } catch {
      status.textContent = '오프라인 준비 상태 확인 실패';
      status.dataset.ready = 'false';
    } finally {
      checking = false;
      refresh.disabled = false;
    }
  }

  window.addEventListener('online', () => {
    updateConnection();
    checkStatus();

    registration?.update().catch(() => {});
  });

  window.addEventListener('offline', () => {
    updateConnection();
    checkStatus();
  });

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();

    installPrompt = event;
    install.hidden = false;
  });

  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    install.hidden = true;
  });

  install.addEventListener('click', async () => {
    if (!installPrompt) return;

    const prompt = installPrompt;

    installPrompt = null;
    install.hidden = true;

    try {
      await prompt.prompt();
      await prompt.userChoice;
    } catch {
      notice.textContent = '브라우저 메뉴에서 앱 설치를 시도하세요.';
    }
  });

  refresh.addEventListener('click', checkStatus);

  updateConnection();

  if (!('serviceWorker' in navigator)) {
    status.textContent = '이 브라우저는 오프라인 설치를 지원하지 않습니다.';
    refresh.disabled = true;
    return;
  }

  navigator.serviceWorker.addEventListener(
    'controllerchange',
    checkStatus
  );

  navigator.serviceWorker.register('./sw.js', {
    scope: './',
    updateViaCache: 'none'
  }).then(async result => {
    registration = result;

    registration.addEventListener('updatefound', () => {
      const worker = registration.installing;

      worker?.addEventListener('statechange', () => {
        updateWaiting();
        checkStatus();
      });
    });

    updateWaiting();

    await navigator.serviceWorker.ready;

    await checkStatus();
  }).catch(() => {
    status.textContent = '오프라인 다운로드를 시작할 수 없습니다.';
    status.dataset.ready = 'false';
  });
}

if (
  typeof document !== 'undefined' &&
  typeof window !== 'undefined'
) {
  installPWAInterface();
}