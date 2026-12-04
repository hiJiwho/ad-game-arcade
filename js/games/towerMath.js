// Game 2: 타워 숫자 먹기 (Hero Wars Ad-Style Tower Math Puzzle)
window.TowerMathGame = (() => {
  const PRESET_STAGES = [
    {
      name: '초보 용사의 첫 탑',
      heroPower: 15,
      towers: [
        [
          { type: 'enemy', emoji: '👺', name: '고블린', power: 10 },
          { type: 'enemy', emoji: '🧟', name: '좀비', power: 20 },
          { type: 'boss', emoji: '🐉', name: '베이비 드래곤', power: 40 }
        ]
      ]
    },
    {
      name: '무기 강화의 맛',
      heroPower: 12,
      towers: [
        [
          { type: 'enemy', emoji: '👺', name: '고블린', power: 8 },
          { type: 'buff', emoji: '⚔️', name: '강철검', op: 'add', val: 15 },
          { type: 'enemy', emoji: '👹', name: '오크 전사', power: 30 }
        ],
        [
          { type: 'enemy', emoji: '💀', name: '해골 기사', power: 55 },
          { type: 'boss', emoji: '🔥', name: '화염 마왕', power: 110 }
        ]
      ]
    },
    {
      name: '곱셈과 함정',
      heroPower: 10,
      towers: [
        [
          { type: 'enemy', emoji: '🦇', name: '박쥐', power: 7 },
          { type: 'buff', emoji: '⚡', name: '번개 버프', op: 'mul', val: 2 },
          { type: 'trap', emoji: '☠️', name: '독 함정', op: 'sub', val: 8 }
        ],
        [
          { type: 'enemy', emoji: '🛡️', name: '철갑 기사', power: 25 },
          { type: 'enemy', emoji: '😈', name: '데몬 로드', power: 50 },
          { type: 'boss', emoji: '🐲', name: '고대 드래곤', power: 100 }
        ]
      ]
    },
    {
      name: '99%가 틀리는 3탑 퍼즐',
      heroPower: 20,
      towers: [
        [
          { type: 'enemy', emoji: '👺', name: '고블린 대장', power: 15 },
          { type: 'buff', emoji: '🗡️', name: '성검', op: 'mul', val: 2 }
        ],
        [
          { type: 'enemy', emoji: '👹', name: '트롤', power: 60 },
          { type: 'trap', emoji: '💣', name: '폭탄', op: 'sub', val: 25 },
          { type: 'enemy', emoji: '🧙', name: '흑마법사', power: 95 }
        ],
        [
          { type: 'enemy', emoji: '🤖', name: '골렘', power: 190 },
          { type: 'boss', emoji: '👑', name: '암흑 황제', power: 380 }
        ]
      ]
    }
  ];

  function generateInfiniteStage(stageNum) {
    let simPower = 15 + stageNum * 5;
    const startPower = simPower;
    const rooms = [];
    const totalRooms = 6 + Math.min(4, Math.floor(stageNum / 2));

    for (let i = 0; i < totalRooms - 1; i++) {
      if (i === 2 && Math.random() < 0.6) {
        const val = 2;
        rooms.push({ type: 'buff', emoji: '⚡', name: '2배 각성', op: 'mul', val });
        simPower *= val;
      } else {
        const enemyP = Math.max(1, Math.floor(simPower * (0.55 + Math.random() * 0.32)));
        const emojis = ['👺', '🧟', '👹', '💀', '😈', '🛡️', '🧙'];
        rooms.push({
          type: 'enemy',
          emoji: emojis[i % emojis.length],
          name: `몬스터 Lv.${stageNum + i}`,
          power: enemyP
        });
        simPower += enemyP;
      }
    }

    const bossPower = Math.floor(simPower * 0.85);
    const bossRoom = { type: 'boss', emoji: '🐉', name: `무한 드래곤 #${stageNum}`, power: bossPower };

    // Shuffle non-boss rooms across 2 towers
    for (let i = rooms.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [rooms[i], rooms[j]] = [rooms[j], rooms[i]];
    }
    const mid = Math.ceil(rooms.length / 2);
    const t1 = rooms.slice(0, mid);
    const t2 = rooms.slice(mid);
    t2.push(bossRoom);

    return {
      name: `무한 랜덤 타워 #${stageNum}`,
      heroPower: startPower,
      towers: [t1, t2]
    };
  }

  function create(container) {
    let stageNum = 1;
    let heroPower = 15;
    let towers = [];
    let stageName = '';
    let message = '내 숫자보다 작은 방을 클릭해 흡수하세요!';
    let locked = false;

    function loadStage(num) {
      stageNum = num;
      locked = false;
      const blueprint =
        num <= PRESET_STAGES.length
          ? JSON.parse(JSON.stringify(PRESET_STAGES[num - 1]))
          : generateInfiniteStage(num);
      stageName = blueprint.name;
      heroPower = blueprint.heroPower;
      towers = blueprint.towers.map((col) =>
        col.map((r) => ({ ...r, cleared: false }))
      );
      message = `STAGE ${stageNum}: ${stageName} — 내 전투력보다 낮은 방을 공략하세요!`;
      window.Arcade.updateScore('towerMath', stageNum);
      render();
    }

    function removeOverlay() {
      const ov = container.querySelector('.stage-overlay');
      if (ov) ov.remove();
    }

    function showOverlay(title, desc, btnText, onClick) {
      removeOverlay();
      const ov = document.createElement('div');
      ov.className = 'stage-overlay';
      ov.innerHTML = `
        <div class="overlay-card">
          <h3>${title}</h3>
          <p>${desc}</p>
          <button class="primary-btn" id="tmOvBtn">${btnText}</button>
        </div>
      `;
      container.appendChild(ov);
      ov.querySelector('#tmOvBtn').addEventListener('click', onClick);
    }

    function handleRoomClick(tIdx, rIdx) {
      if (locked) return;
      const room = towers[tIdx][rIdx];
      if (!room || room.cleared) return;

      if (room.type === 'buff') {
        if (room.op === 'add') heroPower += room.val;
        if (room.op === 'mul') heroPower *= room.val;
        room.cleared = true;
        window.SFX.coin();
        message = `✨ ${room.name} 획득! 전투력이 ${heroPower}로 상승했습니다!`;
      } else if (room.type === 'trap') {
        if (room.op === 'sub') heroPower = Math.max(1, heroPower - room.val);
        room.cleared = true;
        window.SFX.bad();
        message = `💥 ${room.name} 발동! 전투력이 ${heroPower}로 감소했습니다.`;
      } else {
        // enemy or boss
        if (heroPower > room.power) {
          heroPower += room.power;
          room.cleared = true;
          window.SFX.good();
          message = `⚔️ ${room.name}(${room.power}) 격파! 전투력 ${heroPower} 달성!`;
        } else {
          locked = true;
          window.SFX.boom();
          render();
          showOverlay(
            '💥 전투력 부족! 패배!',
            `내 전투력(${heroPower})이 ${room.name}(${room.power})보다 낮습니다.<br/>광고처럼 일부러 쎈 놈부터 누른 건 아니죠?`,
            '이 스테이지 다시하기',
            () => loadStage(stageNum)
          );
          return;
        }
      }

      render();

      // Check victory (all enemies & bosses cleared)
      const remainingEnemies = towers
        .flat()
        .filter((r) => !r.cleared && (r.type === 'enemy' || r.type === 'boss'));
      if (remainingEnemies.length === 0) {
        locked = true;
        window.SFX.levelUp();
        window.Arcade.updateScore('towerMath', stageNum + 1);
        showOverlay(
          `🏆 STAGE ${stageNum} 정복!`,
          `최종 전투력 ${heroPower}로 탑을 완전히 제압했습니다!`,
          `STAGE ${stageNum + 1} 도전 ▶`,
          () => loadStage(stageNum + 1)
        );
      }
    }

    function render() {
      const towersHtml = towers
        .map((col, tIdx) => {
          const roomsHtml = col
            .map((r, rIdx) => {
              const cls = [
                'tower-room',
                r.cleared ? 'cleared' : '',
                r.type === 'buff' ? 'buff-room' : '',
                r.type === 'trap' ? 'trap-room' : '',
                r.type === 'boss' ? 'boss-room' : ''
              ]
                .filter(Boolean)
                .join(' ');

              let label = '';
              let pCls = 'safe';
              if (r.type === 'buff') {
                label = r.op === 'mul' ? `×${r.val}` : `+${r.val}`;
                pCls = 'safe';
              } else if (r.type === 'trap') {
                label = `-${r.val}`;
                pCls = 'danger';
              } else {
                label = `${r.power}`;
                pCls = heroPower > r.power ? 'safe' : 'danger';
              }

              return `
                <button class="${cls}" data-t="${tIdx}" data-r="${rIdx}" ${r.cleared ? 'disabled' : ''}>
                  <span class="room-emoji">${r.cleared ? '✅' : r.emoji}</span>
                  <span class="room-power ${pCls}">${r.cleared ? 'CLEAR' : label}</span>
                </button>
              `;
            })
            .join('');

          return `
            <div class="tower-col">
              ${roomsHtml}
              <div class="tower-roof enemy-roof">적 타워 ${tIdx + 1}</div>
            </div>
          `;
        })
        .join('');

      container.innerHTML = `
        <div class="tower-wrap">
          <div class="hud-bar" style="max-width:100%;">
            <div class="hud-chip">STAGE ${stageNum} · ${stageName}</div>
            <div class="hud-chip" style="color:#fde047;">⚔️ 내 전투력: ${heroPower}</div>
          </div>
          <div class="tower-arena">
            <div class="tower-col">
              <div class="tower-room hero-room">
                <span class="room-emoji">🦸‍♂️</span>
                <span class="room-power hero-p">${heroPower}</span>
              </div>
              <div class="tower-roof hero-roof">내 영웅</div>
            </div>
            ${towersHtml}
          </div>
          <div class="tower-log">${message}</div>
        </div>
      `;

      container.querySelectorAll('.tower-room[data-t]').forEach((btn) => {
        btn.addEventListener('click', () => {
          handleRoomClick(Number(btn.dataset.t), Number(btn.dataset.r));
        });
      });
    }

    loadStage(1);

    return {
      destroy() {
        container.innerHTML = '';
      }
    };
  }

  return { create };
})();
