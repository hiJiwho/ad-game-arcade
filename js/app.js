// Arcade Hub Router & Score Manager (16-in-1 3D Ultra Edition)
window.Arcade = (() => {
  const STORAGE_KEY = 'ad_game_arcade_scores_v3';
  const GAMES = {
    gateRunner: {
      title: '🏃‍♂️ 3D 게이트 러너 (Gate Runner 3D)',
      hint: '마우스·터치 드래그 또는 ← → 키로 이동하세요. 파란/빨간 게이트를 쏴서 숫자를 키울 수 있어요!',
      mount: () => window.GateRunner3DGame
    },
    cube2048: {
      title: '🧊 3D 숫자 큐브 2048 (Chain Cube 3D)',
      hint: '마우스·터치로 좌우 조준 후 클릭/떼기로 발사! 같은 숫자 큐브끼리 부딪히면 합체됩니다.',
      mount: () => window.Cube20483DGame
    },
    helixJump: {
      title: '🌀 3D 헬릭스 점프 (Helix Jump 3D)',
      hint: '마우스·터치 드래그 또는 ← → 키로 3D 기둥을 돌려 틈새로 떨어지세요! 빨간 발판은 피하세요.',
      mount: () => window.HelixJump3DGame
    },
    holeIo: {
      title: '🕳️ 3D 블랙홀 먹방 (Hole.io 3D)',
      hint: '마우스·터치 드래그 또는 WASD로 블랙홀을 움직여 작은 물체부터 빌딩까지 삼키세요!',
      mount: () => window.HoleIo3DGame
    },
    miniSurvivor: {
      title: '🔫 3D 탕탕 웨이브 (Mini Survivor 3D)',
      hint: 'WASD / 방향키 / 마우스·터치 드래그로 3D 아레나를 이동하세요. 사격은 자동입니다!',
      mount: () => window.MiniSurvivor3DGame
    },
    sandBlocks: {
      title: '🏖️ 모래 블록 (Sandtris)',
      hint: '← → 이동, ↑ 회전, ↓ 빠르게 내리기! 같은 색 모래를 왼쪽 벽에서 오른쪽 벽까지 연결하면 폭파됩니다.',
      mount: () => window.SandBlocksGame
    },
    blockBlast: {
      title: '🧩 블록 블라스트 (Block Blast)',
      hint: '아래 3개 블록 중 하나를 고르고 8×8 보드에 놓으세요. 가로·세로 한 줄을 채우면 클리어!',
      mount: () => window.BlockBlastGame
    },
    pullThePin: {
      title: '📌 핀 뽑기 탈출 (Pull the Pin)',
      hint: '황금 핀을 클릭해서 뽑으세요! 물로 용암을 굳히고 보물을 용사에게 전달하면 성공입니다.',
      mount: () => window.PullThePinGame
    },
    waterSort: {
      title: '🧪 컬러 워터 소트 (Water Sort)',
      hint: '시험관을 클릭해 같은 색 용액끼리 부어 모든 시험관을 한 가지 색으로 통일하세요!',
      mount: () => window.WaterSortGame
    },
    towerMath: {
      title: '🏰 타워 숫자 먹기 (Hero Tower Math)',
      hint: '내 전투력보다 낮은 몬스터나 버프 방을 클릭해서 점점 강해지세요!',
      mount: () => window.TowerMathGame
    },
    screwSort: {
      title: '🔩 너트 컬러 정렬 (Nut Sort)',
      hint: '볼트를 클릭해 맨 위 너트를 집고, 빈 볼트나 같은 색 너트 위로 옮겨 색깔을 통일하세요!',
      mount: () => window.ScrewSortGame
    },
    parkingJam: {
      title: '🚗 주차장 탈출 잼 (Parking Jam)',
      hint: '차량을 클릭해서 장애물 없이 주차장 밖으로 빼내세요!',
      mount: () => window.ParkingJamGame
    },
    ballzBreaker: {
      title: '🧱 볼즈 벽돌 슈터 (Ballz Breaker)',
      hint: '화면을 드래그해 조준선을 맞추고 떼면 수십 개의 공이 발사됩니다! 초록 +1 구슬을 먹으세요.',
      mount: () => window.BallzBreakerGame
    },
    saveTheDog: {
      title: '🐶 강아지 지켜! (Save the Doge)',
      hint: '마우스·터치로 강아지 주위에 방어선을 그리세요! 벌떼 공격을 5초 버티면 클리어!',
      mount: () => window.SaveTheDogGame
    },
    fruitMerge: {
      title: '🍉 수박 머지 (Suika Drop)',
      hint: '마우스/터치로 위치를 맞추고 클릭해 과일을 떨어뜨리세요. 같은 과일끼리 합쳐져 수박까지 진화합니다!',
      mount: () => window.FruitMergeGame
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
      gateRunner: 1, cube2048: 0, helixJump: 0, holeIo: 0, miniSurvivor: 0,
      sandBlocks: 0, blockBlast: 0, pullThePin: 1, waterSort: 1, towerMath: 1,
      screwSort: 1, parkingJam: 1, ballzBreaker: 1, saveTheDog: 1, fruitMerge: 0, idleVip: 100
    };
  }

  function saveScores() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(scores)); } catch (_) {}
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
    const map = {
      gateRunner: `최고: Stage ${scores.gateRunner || 1}`,
      cube2048: `최고: ${formatKoreanNum(scores.cube2048 || 0)}점`,
      helixJump: `최고: ${formatKoreanNum(scores.helixJump || 0)}점`,
      holeIo: `최고: ${formatKoreanNum(scores.holeIo || 0)}점`,
      miniSurvivor: `최고: ${scores.miniSurvivor || 0}초`,
      sandBlocks: `최고: ${formatKoreanNum(scores.sandBlocks || 0)}점`,
      blockBlast: `최고: ${formatKoreanNum(scores.blockBlast || 0)}점`,
      pullThePin: `최고: Stage ${scores.pullThePin || 1}`,
      waterSort: `최고: Stage ${scores.waterSort || 1}`,
      towerMath: `최고: Stage ${scores.towerMath || 1}`,
      screwSort: `최고: Stage ${scores.screwSort || 1}`,
      parkingJam: `최고: Stage ${scores.parkingJam || 1}`,
      ballzBreaker: `최고: Stage ${scores.ballzBreaker || 1}`,
      saveTheDog: `최고: Stage ${scores.saveTheDog || 1}`,
      fruitMerge: `최고: ${formatKoreanNum(scores.fruitMerge || 0)}점`,
      idleVip: `전투력: ${formatKoreanNum(scores.idleVip || 100)}`
    };
    Object.entries(map).forEach(([k, txt]) => {
      const el = document.getElementById(`score-${k}`);
      if (el) el.textContent = txt;
    });
    const hp = document.getElementById('hubPower');
    if (hp) {
      const total =
        (scores.gateRunner || 1) * 500 + (scores.cube2048 || 0) * 2 + (scores.helixJump || 0) * 4 +
        (scores.holeIo || 0) * 3 + (scores.miniSurvivor || 0) * 50 + (scores.sandBlocks || 0) * 3 +
        (scores.blockBlast || 0) * 5 + (scores.pullThePin || 1) * 700 + (scores.waterSort || 1) * 500 +
        (scores.towerMath || 1) * 600 + (scores.screwSort || 1) * 400 + (scores.parkingJam || 1) * 400 +
        (scores.ballzBreaker || 1) * 500 + (scores.saveTheDog || 1) * 600 + (scores.fruitMerge || 0) * 2 +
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
      '🔥 [대규모 업데이트] 3D 헬릭스 점프 · 3D 블랙홀 · 핀 뽑기 · 강아지 지켜 6종 추가!',
      '🧊 [3D WebGL] 이제 5종의 리얼 3D 게임을 설치 없이 즐길 수 있습니다!',
      '🐝 [도전] 강아지 지켜! 1획으로 벌떼를 완벽하게 막아보세요!',
      '🧪 [힐링] 컬러 워터 소트 & 너트 정렬 무한 스테이지 오픈!'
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

    document.querySelectorAll('.filter-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.filter-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const cat = btn.dataset.cat;
        document.querySelectorAll('.game-card').forEach((c) => {
          c.classList.toggle('hidden', cat !== 'all' && c.dataset.cat !== cat);
        });
      });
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

  return { updateScore, setIdlePower, formatKoreanNum, openGame, goHub };
})();
