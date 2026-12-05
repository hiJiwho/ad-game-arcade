// Game 8: 핀 뽑기 탈출 (Pull the Pin — Water, Lava & Treasure Physics Puzzle)
window.PullThePinGame = (() => {
  const LEVELS = [
    {
      name: '보물 먼저? 용암 먼저?',
      hint: '보물 핀을 뽑아 용사에게 금화를 전달하세요! (용암 핀은 건드리지 마세요)',
      hero: { x: 210, y: 455 },
      chambers: [
        // Left chamber: Lava (blocked by pin 0)
        { x: 75, y: 120, w: 110, h: 110, type: 'lava', count: 24 },
        // Right chamber: Gold coins (blocked by pin 1)
        { x: 235, y: 120, w: 110, h: 110, type: 'gold', count: 26 }
      ],
      walls: [
        { x: 65, y: 100, w: 10, h: 390 },
        { x: 345, y: 100, w: 10, h: 390 },
        { x: 65, y: 485, w: 290, h: 14 },
        { x: 205, y: 100, w: 10, h: 150 }
      ],
      pins: [
        { id: 0, x: 75, y: 235, w: 130, h: 14, dir: -1 },
        { id: 1, x: 215, y: 235, w: 130, h: 14, dir: 1 }
      ]
    },
    {
      name: '물로 용암을 식혀라!',
      hint: '먼저 물 핀을 뽑아 용암을 돌로 굳힌 뒤, 보물을 떨어뜨리세요!',
      hero: { x: 210, y: 455 },
      chambers: [
        { x: 145, y: 70, w: 130, h: 80, type: 'water', count: 28 },
        { x: 145, y: 195, w: 130, h: 75, type: 'lava', count: 22 },
        { x: 145, y: 315, w: 130, h: 70, type: 'gold', count: 24 }
      ],
      walls: [
        { x: 135, y: 60, w: 10, h: 430 },
        { x: 275, y: 60, w: 10, h: 430 },
        { x: 135, y: 485, w: 150, h: 14 }
      ],
      pins: [
        { id: 0, x: 145, y: 162, w: 130, h: 14, dir: 1 },
        { id: 1, x: 145, y: 282, w: 130, h: 14, dir: -1 },
        { id: 2, x: 145, y: 395, w: 130, h: 14, dir: 1 }
      ]
    },
    {
      name: '이중 함정 금고',
      hint: '오른쪽 물을 중앙 용암으로 보내 굳힌 뒤, 왼쪽 보물을 안전하게 내리세요!',
      hero: { x: 210, y: 455 },
      chambers: [
        { x: 75, y: 95, w: 95, h: 90, type: 'gold', count: 24 },
        { x: 250, y: 95, w: 95, h: 90, type: 'water', count: 28 },
        { x: 155, y: 240, w: 110, h: 75, type: 'lava', count: 22 }
      ],
      walls: [
        { x: 65, y: 80, w: 10, h: 410 },
        { x: 345, y: 80, w: 10, h: 410 },
        { x: 65, y: 485, w: 290, h: 14 },
        { x: 170, y: 80, w: 10, h: 120 },
        { x: 240, y: 80, w: 10, h: 120 }
      ],
      pins: [
        { id: 0, x: 75, y: 196, w: 95, h: 14, dir: -1 },
        { id: 1, x: 250, y: 196, w: 95, h: 14, dir: 1 },
        { id: 2, x: 140, y: 332, w: 140, h: 14, dir: 1 }
      ]
    }
  ];

  function create(container) {
    const W = 420;
    const H = 520;

    container.innerHTML = `
      <div class="canvas-wrap">
        <div class="hud-bar">
          <div class="hud-chip" id="ptpStage">STAGE 1</div>
          <div class="hud-chip" id="ptpHint" style="color:#fde68a;">핀을 클릭해서 뽑으세요!</div>
        </div>
        <canvas class="game-canvas" id="ptpCanvas" width="${W}" height="${H}"></canvas>
      </div>
    `;

    const canvas = container.querySelector('#ptpCanvas');
    const ctx = canvas.getContext('2d');
    const stageEl = container.querySelector('#ptpStage');
    const hintEl = container.querySelector('#ptpHint');

    let stageIdx = 0;
    let level = null;
    let particles = [];
    let pins = [];
    let collectedGold = 0;
    let totalGold = 0;
    let state = 'playing';
    let destroyed = false;
    let rafId = null;

    function loadStage(idx) {
      stageIdx = idx % LEVELS.length;
      const ov = container.querySelector('.stage-overlay');
      if (ov) ov.remove();

      level = JSON.parse(JSON.stringify(LEVELS[stageIdx]));
      pins = level.pins.map((p) => ({ ...p, pulled: false, offset: 0 }));
      particles = [];
      collectedGold = 0;
      totalGold = 0;
      state = 'playing';

      for (const ch of level.chambers) {
        if (ch.type === 'gold') totalGold += ch.count;
        for (let i = 0; i < ch.count; i++) {
          particles.push({
            x: ch.x + 14 + Math.random() * (ch.w - 28),
            y: ch.y + 14 + Math.random() * (ch.h - 28),
            vx: (Math.random() - 0.5) * 0.6,
            vy: 0,
            r: 6.5,
            type: ch.type,
            collected: false
          });
        }
      }

      stageEl.textContent = `STAGE ${idx + 1} · ${level.name}`;
      hintEl.textContent = level.hint;
      window.Arcade.updateScore('pullThePin', idx + 1);
    }

    let absoluteStage = 0;

    function showResult(win, title, desc, btnText, nextAction) {
      if (state !== 'playing') return;
      state = win ? 'win' : 'lose';
      if (win) window.SFX.levelUp(); else window.SFX.boom();
      const ov = document.createElement('div');
      ov.className = 'stage-overlay';
      ov.innerHTML = `<div class="overlay-card"><h3>${title}</h3><p>${desc}</p><button class="primary-btn" id="ptpOvBtn">${btnText}</button></div>`;
      container.appendChild(ov);
      ov.querySelector('#ptpOvBtn').addEventListener('click', nextAction);
    }

    function collideRect(p, rect) {
      const closestX = Math.max(rect.x, Math.min(p.x, rect.x + rect.w));
      const closestY = Math.max(rect.y, Math.min(p.y, rect.y + rect.h));
      const dx = p.x - closestX;
      const dy = p.y - closestY;
      const d2 = dx * dx + dy * dy;
      if (d2 < p.r * p.r) {
        const d = Math.sqrt(d2) || 0.01;
        const nx = dx / d;
        const ny = dy / d;
        const pen = p.r - d;
        p.x += nx * pen;
        p.y += ny * pen;
        const vn = p.vx * nx + p.vy * ny;
        if (vn < 0) {
          p.vx -= 1.2 * vn * nx;
          p.vy -= 1.2 * vn * ny;
        }
      }
    }

    function update() {
      if (state !== 'playing') return;

      // Animate pulled pins
      for (const pin of pins) {
        if (pin.pulled && Math.abs(pin.offset) < 170) {
          pin.offset += pin.dir * 12;
        }
      }

      const activeRects = [...level.walls];
      for (const pin of pins) {
        if (Math.abs(pin.offset) < 140) {
          activeRects.push({ x: pin.x + pin.offset, y: pin.y, w: pin.w, h: pin.h });
        }
      }

      // Update particles
      for (const p of particles) {
        if (p.collected) continue;
        p.vy += 0.28;
        p.vx *= 0.985;
        p.x += p.vx;
        p.y += p.vy;

        for (const r of activeRects) collideRect(p, r);

        // Hero collision
        const hd = Math.hypot(p.x - level.hero.x, p.y - level.hero.y);
        if (hd < 26) {
          if (p.type === 'lava') {
            showResult(false, '🔥 용사가 용암에 닿았습니다!', '물로 용암을 먼저 식히거나 용암 핀을 피해 보세요!', '다시 도전하기', () => loadStage(absoluteStage));
            return;
          } else if (p.type === 'gold') {
            p.collected = true;
            collectedGold++;
            window.SFX.coin();
          }
        }
      }

      // Particle-particle collisions & Water+Lava -> Stone reaction
      for (let i = 0; i < particles.length; i++) {
        const a = particles[i];
        if (a.collected) continue;
        for (let j = i + 1; j < particles.length; j++) {
          const b = particles[j];
          if (b.collected) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy);
          const minD = a.r + b.r;
          if (d < minD) {
            if ((a.type === 'water' && b.type === 'lava') || (a.type === 'lava' && b.type === 'water')) {
              a.type = 'stone';
              b.type = 'stone';
              window.SFX.hit();
            }
            const nx = d > 0.01 ? dx / d : 1;
            const ny = d > 0.01 ? dy / d : 0;
            const ov = (minD - d) * 0.5;
            a.x -= nx * ov; a.y -= ny * ov;
            b.x += nx * ov; b.y += ny * ov;
          }
        }
      }

      if (collectedGold >= Math.max(10, Math.floor(totalGold * 0.65))) {
        absoluteStage++;
        window.Arcade.updateScore('pullThePin', absoluteStage + 1);
        showResult(
          true,
          `🏆 STAGE ${absoluteStage} 보물 획득!`,
          '용사가 무사히 황금 보물을 차지했습니다!',
          '다음 스테이지 ▶',
          () => loadStage(absoluteStage)
        );
      }
    }

    function draw() {
      ctx.fillStyle = '#0f162c';
      ctx.fillRect(0, 0, W, H);

      // Walls
      ctx.fillStyle = '#334155';
      for (const w of level.walls) {
        ctx.beginPath();
        ctx.roundRect(w.x, w.y, w.w, w.h, 4);
        ctx.fill();
      }

      // Hero
      ctx.font = '34px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🦸‍♂️', level.hero.x, level.hero.y);

      // Particles
      for (const p of particles) {
        if (p.collected) continue;
        ctx.fillStyle =
          p.type === 'gold' ? '#facc15' :
          p.type === 'water' ? '#38bdf8' :
          p.type === 'lava' ? '#f43f5e' : '#94a3b8';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Golden Pins
      for (const pin of pins) {
        const px = pin.x + pin.offset;
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.roundRect(px, pin.y, pin.w, pin.h, 7);
        ctx.fill();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Pull ring handle
        const hx = pin.dir > 0 ? px + pin.w + 10 : px - 10;
        ctx.beginPath();
        ctx.arc(hx, pin.y + pin.h / 2, 11, 0, Math.PI * 2);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 4;
        ctx.stroke();
      }
    }

    function loop() {
      if (destroyed) return;
      update();
      draw();
      rafId = requestAnimationFrame(loop);
    }

    function onClick(e) {
      if (state !== 'playing') return;
      const rect = canvas.getBoundingClientRect();
      const mx = ((e.clientX - rect.left) / rect.width) * W;
      const my = ((e.clientY - rect.top) / rect.height) * H;
      for (const pin of pins) {
        if (pin.pulled) continue;
        if (mx >= pin.x - 26 && mx <= pin.x + pin.w + 26 && my >= pin.y - 14 && my <= pin.y + pin.h + 14) {
          pin.pulled = true;
          window.SFX.good();
          return;
        }
      }
    }

    canvas.addEventListener('click', onClick);
    loadStage(0);
    loop();

    return {
      destroy() {
        destroyed = true;
        if (rafId) cancelAnimationFrame(rafId);
        canvas.removeEventListener('click', onClick);
      }
    };
  }

  return { create };
})();
