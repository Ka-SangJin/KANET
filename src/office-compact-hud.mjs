export function getOfficeGuide({
  mapId='office',
  activeQuest=null,
  nextTraining=null,
  trainingCompleted=false
}={}){
  if(activeQuest){
    const requester=typeof activeQuest.requester==='string'
      ?activeQuest.requester:'업무 의뢰인';

    const tower=activeQuest.clientId==='sky-tower';

    if(activeQuest.stage>=2){
      return {
        title:'업무 완료',
        detail:'완료 보상과 업무 결과를 확인하세요.'
      };
    }

    if(activeQuest.stage===1){
      return {
        title:'업무 완료 보고',
        detail:tower
          ?'고객사 사무실의 네트워크 담당자에게 결과를 보고하세요.'
          :requester+'에게 돌아가 업무 완료를 보고하세요.'
      };
    }

    return {
      title:'네트워크 실습',
      detail:tower
        ?'스카이타워 고객사 서버실 콘솔에서 네트워크를 복구하고 설정을 저장하세요.'
        :mapId==='office'
          ?'업무용 컴퓨터 가까이에서 E 또는 모바일 상호작용 버튼을 눌러 실습하세요. 설정 저장과 통신 검증을 잊지 마세요.'
          :'사무실 업무용 컴퓨터로 이동해 네트워크 실습을 진행하세요.'
    };
  }

  if(nextTraining){
    const requester=nextTraining.requester||'업무 담당자';

    return {
      title:'다음 교육 업무: '+nextTraining.title,
      detail:(mapId==='office'?'':'먼저 회사 사무실로 이동하세요. ')
        +requester
        +'에게 다가가 E 또는 모바일 상호작용 버튼으로 업무를 수락하세요. '
        +'이동은 WASD/방향키 또는 가상 조이스틱을 사용하세요.'
    };
  }

  if(trainingCompleted){
    return {
      title:'자유 업무 및 자기계발',
      detail:'사무실 직원에게 새 업무를 문의하거나 교육센터에서 자격증 공부를 진행하세요. 도시의 생활 시설도 자유롭게 이용할 수 있습니다.'
    };
  }

  return {
    title:'회사 생활 안내',
    detail:'사무실 직원과 대화하여 가능한 교육 업무를 확인하세요. 네트워크 매뉴얼을 참고하고 교육센터에서 실습을 연습할 수 있습니다.'
  };
}

export function initializeCompactHUD({getMap,isBusy,getGuide}) {
  const get = id => document.getElementById(id);

  const root = document.documentElement;

  const originalHUD = get('game-hud');
  const questHUD = get('quest-hud');
  const guidePanel = get('office-guide-panel');
  const guideTitle = get('office-guide-title');
  const guideText = get('office-guide-text');
  const questHint = get('quest-guide-hint');
  const guideClose = get('office-guide-close');
  const title = get('title-screen');

  const bar = get('kanet-topbar');
  const showButton = get('compact-hud-show');
  const hideButton = get('compact-hud-hide');

  const questButton = get('compact-quest-button');
  const questLabel = get('compact-quest-label');
  const questDot = get('compact-quest-dot');

  const xpFill = get('compact-exp-fill');

  const locationName = get('compact-location');
  const locationEnglish = get('compact-location-en');

  if (
    !guidePanel || !guideTitle || !guideText ||
    !questHint || !guideClose ||
    !originalHUD ||
    !questHUD ||
    !title ||
    !bar ||
    !showButton ||
    !hideButton ||
    !questButton ||
    !questLabel ||
    !questDot ||
    !xpFill ||
    !locationName ||
    !locationEnglish
  ) {
    console.warn('[KANET HUD] Required elements missing');
    return;
  }

  const fields = [
    ['hud-name', 'compact-name'],
    ['hud-rank', 'compact-rank'],
    ['hud-xp', 'compact-xp'],
    ['hud-money', 'compact-money'],
    ['hud-day', 'compact-day'],
    ['hud-time', 'compact-time']
  ];

  let manuallyHidden = false;
  let questExpanded = false;
  let previousHasQuest = false;
  let previousMap = null;

  function isPlaying() {
    return (
      title.hidden &&
      !originalHUD.hidden
    );
  }

  function updateText(element, value) {
    if (
      element &&
      element.textContent !== value
    ) {
      element.textContent = value;
    }
  }

  function syncPlayerInfo() {
    for (const [sourceId, targetId] of fields) {
      const source = get(sourceId);
      const target = get(targetId);

      if (!source || !target) {
        continue;
      }

      updateText(
        target,
        source.textContent.trim()
      );
    }

    const originalFill = get('exp-fill');

    if (originalFill) {
      const width = originalFill.style.width;

      if (width && xpFill.style.width !== width) {
        xpFill.style.width = width;
      }
    }

    const originalRank = get('hud-rank');
    const compactRank = get('compact-rank');

    if (originalRank && compactRank) {
      compactRank.style.color =
        originalRank.style.color || '';
    }
  }

  function syncLocation() {
    const map = getMap();

    if (!map) {
      return;
    }

    if (map.id !== previousMap) {
      previousMap = map.id;

      questExpanded = false;

      updateText(locationName, map.name);
      updateText(locationEnglish, map.englishName);
    }
  }

  function syncVisibility() {
    const playing = isPlaying();

    const visible =
      playing && !manuallyHidden;

    const hasQuest =
      playing && !questHUD.hidden;

    if (
      !visible ||
      isBusy() ||
      previousHasQuest !== hasQuest
    ) {
      questExpanded = false;
    }

    previousHasQuest = hasQuest;

    const guideVisible =
      visible && !hasQuest && questExpanded;

    guidePanel.hidden = !guideVisible;

    if(visible && questExpanded){
      const guide=getGuide();

      if(hasQuest){
        updateText(questHint,guide.detail);
      }else{
        updateText(guideTitle,guide.title);
        updateText(guideText,guide.detail);
      }
    }

    root.classList.toggle(
      'kanet-playing',
      playing
    );

    root.classList.toggle(
      'kanet-hud-active',
      visible
    );

    root.classList.toggle(
      'kanet-quest-expanded',
      visible && hasQuest && questExpanded
    );

    bar.hidden = !visible;

    showButton.hidden =
      !playing || !manuallyHidden;

    questButton.disabled = !playing;

    questButton.setAttribute(
      'aria-controls',
      hasQuest ? 'quest-hud' : 'office-guide-panel'
    );

    questButton.setAttribute(
      'aria-label',
      hasQuest ? '업무 1' : '업무 안내'
    );

    questButton.setAttribute(
      'aria-expanded',
      String(questExpanded)
    );

    questButton.title = hasQuest
      ? '현재 업무 확인'
      : '다음 업무 및 게임 이용 안내';

    questDot.hidden =
      !hasQuest || questExpanded;

    updateText(
      questLabel,
      hasQuest ? '업무 1' : '안내'
    );
  }

  function refresh() {
    syncPlayerInfo();
    syncLocation();
    syncVisibility();
  }

  function setHUDHidden(hidden) {
    if (!isPlaying()) {
      return;
    }

    manuallyHidden = hidden;

    questExpanded = false;

    syncVisibility();
  }

  questButton.addEventListener('click', () => {
    if (
      !isPlaying() ||
      isBusy()
    ) {
      return;
    }

    questExpanded = !questExpanded;

    syncVisibility();

    questButton.blur();
  });

  guideClose.addEventListener('click', () => {
    questExpanded=false;
    syncVisibility();
    guideClose.blur();
  });

  hideButton.addEventListener('click', () => {
    setHUDHidden(true);

    hideButton.blur();
  });

  showButton.addEventListener('click', () => {
    setHUDHidden(false);

    showButton.blur();
  });

  // HUD 외부 클릭 시 업무창 닫기

  document.addEventListener('pointerdown', event => {
    if (!questExpanded) {
      return;
    }

    if (
      questHUD.contains(event.target) ||
      guidePanel.contains(event.target) ||
      questButton.contains(event.target)
    ) {
      return;
    }

    questExpanded = false;

    syncVisibility();
  });

  // Tab HUD 표시 및 숨김

  window.addEventListener(
    'keydown',
    event => {
      if (!isPlaying() || isBusy()) {
        return;
      }

      if (
        event.isComposing ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.shiftKey
      ) {
        return;
      }

      if (
        event.target?.matches?.(
          'input, textarea, select, [contenteditable="true"]'
        )
      ) {
        return;
      }

      if (event.code === 'Tab') {
        event.preventDefault();
        event.stopImmediatePropagation();

        if (!event.repeat) {
          setHUDHidden(!manuallyHidden);
        }

        return;
      }

      if (
        event.code === 'Escape' &&
        questExpanded
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();

        questExpanded = false;

        syncVisibility();
      }
    },
    true
  );

  // 기존 HUD 변경 데이터 감지

  const playerObserver = new MutationObserver(() => {
    syncPlayerInfo();
    syncVisibility();
  });

  playerObserver.observe(originalHUD, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: [
      'style',
      'hidden'
    ]
  });

  const visibilityObserver = new MutationObserver(() => {
    refresh();
  });

  for (const element of [
    title,
    questHUD,
    get('computer-overlay'),
    get('quest-overlay'),
    get('reward-overlay'),
    get('promotion-overlay'),
    get('dialogue-box'),
    get('map-transition-overlay')
  ]) {
    if (!element) {
      continue;
    }

    visibilityObserver.observe(element, {
      attributes: true,
      attributeFilter: ['hidden']
    });
  }

  const locationSource = get('map-location-name');

  if (locationSource) {
    const locationObserver = new MutationObserver(() => {
      syncLocation();
      syncVisibility();
    });

    locationObserver.observe(locationSource, {
      childList: true,
      characterData: true,
      subtree: true
    });
  }

  refresh();

  root.classList.add('kanet-hud-ready');

  console.log('[KANET HUD] Compact HUD initialized');
}
