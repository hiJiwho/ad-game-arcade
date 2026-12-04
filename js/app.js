// Arcade Hub Router & Score Manager
window.Arcade = (() => {
  const STORAGE_KEY = 'ad_game_arcade_scores_v1';
  const GAMES = {
    gateRunner: {
      title: '🏃‍♂️ 게이트 러너 (Gate Runner)',
      hint: '마우스/터치 드래그 또는 ← → 키로 이동하세요. 파란 게이트를 쏴서 숫자를 키울 수도 있어요!',
      mount: () => window.GateRunnerGame
    },
    towerMath: {
      title: '🏰 타워 숫자 먹기 (Hero Tower Math)',
      hint: '내 전투력보다 낮은 몬스터나 버프 방을 클릭해서 점점 강해지세요!',
      mount: () => window.TowerMathGame
    },
    miniSurvivor: {
      title: '🔫 탕탕 웨이브 (Mini Survivor)',
      hint: 'WASD / 방향키 / 마우스·터치 드래그로 이동하세요. 사격은 자동입니다!',
      mount: () => window.MiniSurvivorGame
    },
    idleVip: {
      title: '👑 전투력 999만 방치형 (Idle VIP 999)',
      hint: '가만히 둬도 자동 사냥! 화면을 광클하거나 10연차 뽑기로 전투력을 폭발시키세요.',
      mount: () => window.IdleVipGame
    }
  };

  let scores = loadScores();
  let currentKey = null;
  let currentInstance = null;

  function loadScores() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return {
      gateRunner: 1,
      towerMath: 1,
      miniSurvivor: 0,
      idleVip: 100
    };
  }

  function saveScores() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(scores));
    } catch (_) {}
    renderHubScores();
  }

  function updateScore(gameKey, value) {
    if (value > (scores[gameKey] || 0)) {
      scores[gameKey] = value;
      saveScores();
    }
  }

  function setIdlePower(power) {
    scores.idleVip = Math.max(scores.idleVip || 100, Math.floor(power));
    saveScores();
  }

  function formatKoreanNum(n) {
    if (n >= 1e8) return (n / 1e8).toFixed(2) + '억';
    if (n >= 1e4) return (n / 1e4).toFixed(1) + '만';
    return Math.floor(n).toLocaleString('ko-KR');
  }

  function renderHubScores() {
    const gr = document.getElementById('score-gateRunner');
    const tm = document.getElementById('score-towerMath');
    const ms = document.getElementById('score-miniSurvivor');
    const iv = document.getElementById('score-idleVip');
    const hp = document.getElementById('hubPower');
    if (gr) gr.textContent = `최고: Stage ${scores.gateRunner || 1}`;
    if (tm) tm.textContent = `최고: Stage ${scores.towerMath || 1}`;
    if (ms) ms.textContent = `최고: ${scores.miniSurvivor || 0}초`;
    if (iv) iv.textContent = `전투력: ${formatKoreanNum(scores.idleVip || 100)}`;
    if (hp) {
      const total =
        (scores.gateRunner || 1) * 500 +
        (scores.towerMath || 1) * 800 +
        (scores.miniSurvivor || 0) * 50 +
        (scores.idleVip || 100);
      hp.textContent = formatKoreanNum(total);
    }
  }

  function cleanupCurrent() {
    if (currentInstance && typeof currentInstance.destroy === 'function') {
      currentInstance.destroy();
    }
    currentInstance = null;
    const stage = document.getElementById('gameStage');
    if (stage) stage.innerHTML = '';
  }

  function openGame(key) {
    const meta = GAMES[key];
    if (!meta) return;
    cleanupCurrent();
    currentKey = key;

    document.getElementById('hubView').classList.add('hidden');
    document.getElementById('gameView').classList.remove('hidden');
    document.getElementById('backToHubBtn').classList.remove('hidden');
    document.getElementById('activeGameTitle').textContent = meta.title;
    document.getElementById('activeGameHint').textContent = meta.hint;

    const stage = document.getElementById('gameStage');
    const factory = meta.mount();
    if (factory && typeof factory.create === 'function') {
      currentInstance = factory.create(stage);
    }
    window.SFX.good();
  }

  function goHub() {
    cleanupCurrent();
    currentKey = null;
    document.getElementById('gameView').classList.add('hidden');
    document.getElementById('backToHubBtn').classList.add('hidden');
    document.getElementById('hubView').classList.remove('hidden');
    renderHubScores();
  }

  function initTicker() {
    const msgs = [
      '🔥 [공지] 신규 유저 777연차 무료 지급 중 (진짜 무료)',
      '⚡ [축하] hiJiwho님이 신화 등급 [전설의 양산검]을 획득했습니다!',
      '💎 [이벤트] 지금 접속하면 VIP 999 즉시 승급 (과금 0원)',
      '🐉 [속보] 99%가 3스테이지에서 실패한다는 그 타워 퍼즐!'
    ];
    let idx = 0;
    const el = document.getElementById('fakeTicker');
    setInterval(() => {
      idx = (idx + 1) % msgs.length;
      if (el) el.textContent = msgs[idx];
    }, 4500);
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderHubScores();
    initTicker();

    document.querySelectorAll('.game-card').forEach((card) => {
      card.addEventListener('click', () => openGame(card.dataset.game));
    });

    document.getElementById('homeBtn').addEventListener('click', goHub);
    document.getElementById('backToHubBtn').addEventListener('click', goHub);
    document.getElementById('exitGameBtn').addEventListener('click', goHub);
    document.getElementById('restartGameBtn').addEventListener('click', () => {
      if (currentKey) openGame(currentKey);
    });

    const soundBtn = document.getElementById('soundToggle');
    soundBtn.addEventListener('click', () => {
      const on = window.SFX.toggle();
      soundBtn.textContent = on ? '🔊 소리 ON' : '🔇 소리 OFF';
    });
  });

  return {
    updateScore,
    setIdlePower,
    formatKoreanNum,
    openGame,
    goHub
  };
})();
