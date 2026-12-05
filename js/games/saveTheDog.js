// Game 14: 강아지 지켜! (Save the Doge — Draw-a-Shield Bee Defense)
window.SaveTheDogGame = (() => {
  const STAGES = [
    { dog: { x: 220, y: 370 }, hives: [{ x: 220, y: 95 }], bees: 10, ink: 140 },
    { dog: { x: 220, y: 360 }, hives: [{ x: 95, y: 110 }, { x: 345, y: 110 }], bees: 14, ink: 170 },
    { dog: { x: 220, y: 270 }, hives: [{ x: 85, y: 95 }, { x: 355, y: 95 }, { x: 220, y: 460 }], bees: 16, ink: 210 }
  ];

  function create(container) {
    const W = 440;
    const H = 520;

    container.innerHTML = `
      <div class="canvas-wrap">
        <div class="hud-bar">
          <div class="hud-chip" id="sdStage">STAGE 1</div>
          <div class="hud-chip" id="sdTimer" style="color:#fde047;">선을 그려 방어벽을 만드세요!</div>
          <div class="hud-chip" id="sdInk">잉크: 100%</div>
        </div>
        <canvas class="game-canvas" id="sdCanvas" width="${W}" height="${H}"></canvas>
      </div>
    `;

    const canvas = container.querySelector('#sdCanvas');
    const ctx = canvas.getContext('2d');
    const stageEl = container.querySelector('#sdStage');
    const timerEl = container.querySelector('#sdTimer');
    const inkEl = container.querySelector('#sdInk');

    let stageNum = 1;
    let cfg = null;
    let drawing = false;
    let strokePts = [];
    let bees = [];
    let state = 'draw'; // draw | defend | end
    let defendFrames = 5 * 60;
    let destroyed = false;
    let rafId = null;

    function loadStage(num) {
      stageNum = num;
      const ov = container.querySelector('.stage-overlay');
      if (ov) ov.remove();
      cfg = STAGES[(num - 1) % STAGES.length];
      strokePts = [];
      bees = [];
      state = 'draw';
      defendFrames = 5 * 60;
      stageEl.textContent = `STAGE ${stageNum}`;
      timerEl.textContent = '마우스·터치로 강아지 주위에 방어선을 그리세요!';
      inkEl.textContent = '잉크: 100%';
      window.Arcade.updateScore('saveTheDog', stageNum);
    }

    function startDefense() {
      if (state !== 'draw') return;
      state = 'defend';
      window.SFX.bad();
      for (let i = 0; i < cfg.bees; i++) {
        const hive = cfg.hives[i % cfg.hives.length];
        bees.push({
          x: hive.x + (Math.random() - 0.5) * 26,
          y: hive.y + (Math.random() - 0.5) * 26,
          vx: (Math.random() - 0.5) * 4,
          vy: (Math.random() - 0.5) * 4
        });
      }
    }

    function showEnd(win, title, desc, btnText, onClick) {
      if (state === 'end') return;
      state = 'end';
      if (win) window.SFX.levelUp(); else window.SFX.boom();
      const ov = document.createElement('div');
      ov.className = 'stage-overlay';
      ov.innerHTML = `<div class="overlay-card"><h3>${title}</h3><p>${desc}</p><button class="primary-btn" id="sdBtn">${btnText}</button></div>`;
      container.appendChild(ov);
      ov.querySelector('#sdBtn').addEventListener('click', onClick);
    }

    function distToSegment(px, py, x1, y1, x2, y2) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
      const cx = x1 + t * dx;
      const cy = y1 + t * dy;
      return { d: Math.hypot(px - cx, py - cy), cx, cy };
    }

    function update() {
      if (state !== 'defend') return;
      defendFrames--;
      timerEl.textContent = `🐝 벌떼 공격 방어 중: ${(defendFrames / 60).toFixed(1)}초`;

      if (defendFrames <= 0) {
        window.Arcade.updateScore('saveTheDog', stageNum + 1);
        showEnd(true, '🐶 강아지 방어 성공!', `STAGE ${stageNum} 벌떼의 맹공을 완벽하게 막아냈습니다!`, `STAGE ${stageNum + 1} 도전 ▶`, () => loadStage(stageNum + 1));
        return;
      }

      for (const b of bees) {
        const ang = Math.atan2(cfg.dog.y - b.y, cfg.dog.x - b.x);
        b.vx += Math.cos(ang) * 0.38 + (Math.random() - 0.5) * 0.45;
        b.vy += Math.sin(ang) * 0.38 + (Math.random() - 0.5) * 0.45;
        const sp = Math.hypot(b.vx, b.vy);
        if (sp > 5.2) { b.vx = (b.vx / sp) * 5.2; b.vy = (b.vy / sp) * 5.2; }
        b.x += b.vx;
        b.y += b.vy;

        // Bounce off drawn shield segments
        for (let i = 0; i < strokePts.length - 1; i++) {
          const a = strokePts[i];
          const c = strokePts[i + 1];
          const res = distToSegment(b.x, b.y, a.x, a.y, c.x, c.y);
          if (res.d < 13) {
            const nx = (b.x - res.cx) / (res.d || 0.1);
            const ny = (b.y - res.cy) / (res.d || 0.1);
            b.x = res.cx + nx * 13.5;
            b.y = res.cy + ny * 13.5;
            const dot = b.vx * nx + b.vy * ny;
            b.vx = (b.vx - 2 * dot * nx) * 0.85;
            b.vy = (b.vy - 2 * dot * ny) * 0.85;
          }
        }

        // Walls
        if (b.x < 10 || b.x > W - 10) b.vx *= -1;
        if (b.y < 10 || b.y > H - 10) b.vy *= -1;

        // Sting Doge!
        if (Math.hypot(b.x - cfg.dog.x, b.y - cfg.dog.y) < 26) {
          showEnd(false, '😭 앗! 강아지가 벌에 쏘였습니다!', '강아지를 빈틈없이 둘러싸는 방어벽을 그려보세요!', '다시 지키기', () => loadStage(stageNum));
          return;
        }
      }
    }

    function draw() {
      ctx.fillStyle = '#111a32';
      ctx.fillRect(0, 0, W, H);

      // Ground
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, H - 30, W, 30);

      // Hives
      ctx.font = '32px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const h of cfg.hives) {
        ctx.fillText('🍯', h.x, h.y);
      }

      // Doge
      ctx.font = '38px sans-serif';
      ctx.fillText(state === 'end' && defendFrames > 0 ? '🤕' : '🐶', cfg.dog.x, cfg.dog.y);

      // Drawn barrier
      if (strokePts.length > 1) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(strokePts[0].x, strokePts[0].y);
        for (let i = 1; i < strokePts.length; i++) ctx.lineTo(strokePts[i].x, strokePts[i].y);
        ctx.stroke();
      }

      // Bees
      ctx.font = '20px sans-serif';
      for (const b of bees) ctx.fillText('🐝', b.x, b.y);
    }

    function loop() {
      if (destroyed) return;
      update();
      draw();
      rafId = requestAnimationFrame(loop);
    }

    function getPos(e) {
      const rect = canvas.getBoundingClientRect();
      const cx = e.touches ? e.touches[0].clientX : e.clientX;
      const cy = e.touches ? e.touches[0].clientY : e.clientY;
      return { x: ((cx - rect.left) / rect.width) * W, y: ((cy - rect.top) / rect.height) * H };
    }

    const onDown = (e) => {
      if (state !== 'draw') return;
      drawing = true;
      strokePts = [getPos(e)];
    };
    const onMove = (e) => {
      if (!drawing || state !== 'draw') return;
      const p = getPos(e);
      const last = strokePts[strokePts.length - 1];
      if (Math.hypot(p.x - last.x, p.y - last.y) >= 8 && strokePts.length < cfg.ink) {
        strokePts.push(p);
        const pct = Math.max(0, Math.round(((cfg.ink - strokePts.length) / cfg.ink) * 100));
        inkEl.textContent = `잉크: ${pct}%`;
      }
    };
    const onUp = () => {
      if (!drawing) return;
      drawing = false;
      if (strokePts.length > 2) startDefense();
    };

    canvas.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    canvas.addEventListener('touchstart', onDown, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onUp);

    loadStage(1);
    loop();

    return {
      destroy() {
        destroyed = true;
        if (rafId) cancelAnimationFrame(rafId);
        canvas.removeEventListener('mousedown', onDown);
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        canvas.removeEventListener('touchstart', onDown);
        window.removeEventListener('touchmove', onMove);
        window.removeEventListener('touchend', onUp);
      }
    };
  }

  return { create };
})();
