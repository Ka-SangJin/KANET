import {
  getDeviceReport,
  getDeviceStatusType,
  getMetricColor
} from './device-monitor.mjs';

export function createDevicePanel({
  getReport = getDeviceReport,
  onOpen = () => {},
  onClose = () => {},
  canConnectCLI = () => false,
  onConnectCLI = () => false
} = {}) {
  const dialog = document.createElement('dialog');

  dialog.id = 'device-panel';

  dialog.setAttribute(
    'aria-labelledby',
    'device-panel-name'
  );

  dialog.innerHTML = `
    <div class="device-window">

      <div class="device-header">
        <div>
          <div class="device-kicker">
            KANET · INFRASTRUCTURE MONITOR
          </div>

          <h2 id="device-panel-name"></h2>

          <div id="device-panel-english"></div>
        </div>

        <button
          id="device-panel-close"
          type="button"
          aria-label="장비 관리창 닫기">
          ×
        </button>
      </div>

      <div class="device-status-bar">
        <span id="device-panel-id"></span>

        <span id="device-panel-category"></span>

        <span id="device-panel-status"></span>
      </div>

      <div id="device-panel-metrics"></div>

      <div class="device-tabs">
        <button
          type="button"
          id="device-tab-info"
          aria-pressed="true">
          장비 정보
        </button>

        <button
          type="button"
          id="device-tab-detail"
          aria-pressed="false">
          상세 정보
        </button>
      </div>

      <div id="device-panel-content"></div>

      <div class="device-footer">
        <span id="device-data-source">
          SIMULATION · 모의 장비 데이터
        </span>

        <button
          type="button"
          id="device-panel-cli"
          class="device-cli-button"
          hidden>
          CLI 접속
        </button>

        <button
          type="button"
          id="device-panel-confirm">
          닫기
          <kbd>ESC</kbd>
        </button>
      </div>

    </div>
  `;

  document.body.append(dialog);

  const get = id =>
    dialog.querySelector('#' + id);

  let current = null;

  function renderMetrics() {
    const container = get('device-panel-metrics');

    container.replaceChildren();

    container.hidden = current.metrics.length === 0;

    container.dataset.count =
      String(current.metrics.length);

    for (const [name, value] of current.metrics) {
      const card = document.createElement('div');

      card.className = 'device-metric';

      const label = document.createElement('span');

      label.textContent = name;

      const number = document.createElement('strong');

      number.textContent = value + '%';

      const track = document.createElement('div');

      track.className = 'device-metric-track';

      const fill = document.createElement('div');

      fill.className = 'device-metric-fill';

      fill.style.width = value + '%';

      const color = getMetricColor(name, value);

      fill.dataset.color = color;
      number.dataset.status = color;

      track.append(fill);

      card.append(label, number, track);

      container.append(card);
    }
  }

  function renderTab(tab) {
    if (!current) return;

    const detail = tab === 'detail';

    get('device-tab-info').setAttribute(
      'aria-pressed',
      String(!detail)
    );

    get('device-tab-detail').setAttribute(
      'aria-pressed',
      String(detail)
    );

    const container = get('device-panel-content');

    container.replaceChildren();

    const rows = detail
      ? current.details
      : current.information;

    for (const [key, value] of rows) {
      const row = document.createElement('div');

      row.className = 'device-data-row';

      const label = document.createElement('span');

      label.textContent = key;

      const result = document.createElement('strong');

      result.textContent = value;

      result.dataset.status =
        getDeviceStatusType(value);

      row.append(label, result);

      container.append(row);
    }

    container.scrollTop = 0;
  }

  function open(id) {
    if (dialog.open) {
      return false;
    }

    const report = getReport(id);

    if (!report) {
      return false;
    }

    current = report;

    const cliButton = get('device-panel-cli');

    cliButton.hidden = report.id !== 'RACK-01';

    cliButton.disabled =
      !canConnectCLI(report);

    cliButton.title = cliButton.disabled
      ? '진행 중인 네트워크 업무가 필요합니다.'
      : '코어 라우터 CLI 접속';

    const dataSource = get('device-data-source');

    if (report.simulated) {
      dataSource.textContent =
        'SIMULATION · 모의 장비 데이터';

      dataSource.dataset.source = 'simulation';

    } else if (report.liveAvailable) {
      dataSource.textContent =
        'MISSION LINK · 현재 업무 연결됨';

      dataSource.dataset.source = 'mission';

    } else {
      dataSource.textContent =
        'DATA UNAVAILABLE · 업무 데이터 조회 실패';

      dataSource.dataset.source = 'error';
    }


    get('device-panel-name').textContent =
      report.name;

    get('device-panel-english').textContent =
      report.englishName;

    get('device-panel-id').textContent =
      report.id;

    get('device-panel-category').textContent =
      report.category;

    const status = get('device-panel-status');

    status.textContent = '● ' + report.status;

    status.dataset.status =
      getDeviceStatusType(report.status);

    get('device-tab-detail').textContent =
      report.detailName;

    renderMetrics();
    renderTab('info');

    dialog.showModal();

    onOpen(report);

    return true;
  }

  function close() {
    if (!dialog.open) {
      return false;
    }

    dialog.close();

    return true;
  }

  function isOpen() {
    return dialog.open;
  }

  get('device-tab-info').addEventListener(
    'click',
    () => renderTab('info')
  );

  get('device-tab-detail').addEventListener(
    'click',
    () => renderTab('detail')
  );

  get('device-panel-close').addEventListener(
    'click',
    close
  );

  get('device-panel-confirm').addEventListener(
    'click',
    close
  );

  get('device-panel-cli').addEventListener(
    'click',
    () => {
      if (
        !current ||
        current.id !== 'RACK-01' ||
        !canConnectCLI(current)
      ) {
        return;
      }

      const report = current;

      close();

      onConnectCLI(report);
    }
  );

  dialog.addEventListener('close', () => {
    current = null;
    onClose();
  });

  dialog.addEventListener('click', event => {
    if (event.target !== dialog) {
      return;
    }

    const bounds = dialog.getBoundingClientRect();

    if (
      event.clientX < bounds.left ||
      event.clientX > bounds.right ||
      event.clientY < bounds.top ||
      event.clientY > bounds.bottom
    ) {
      close();
    }
  });

  // 게임 조작키 차단

  window.addEventListener(
    'keydown',
    event => {
      if (!dialog.open) {
        return;
      }

      event.stopImmediatePropagation();

      if (event.code === 'Escape') {
        event.preventDefault();

        close();

        return;
      }

      if ([
        'KeyW',
        'KeyA',
        'KeyS',
        'KeyD',
        'KeyE'
      ].includes(event.code)) {
        event.preventDefault();
      }
    },
    true
  );

  return Object.freeze({
    open,
    close,
    isOpen
  });
}