// Game 14: 강아지 지켜! PRO (Save the Doge — 5 Stages, Impact Sparks, Star Rating)
window.SaveTheDogGame = (() => {
  const STAGES = [
    { dog: { x: 220, y: 375 }, hives: [{ x: 220, y: 90 }], bees: 10, ink: 140 },
    { dog: { x: 220, y: 360 }, hives: [{ x: 90, y: 105 }, { x: 350, y: 105 }], bees: 14, ink: 170 },
    { dog: { x: 220, y: 270 }, hives: [{ x: 85, y: 90 }, { x: 355, y: 90 }, { x: 220, y: 465 }], bees: 16, ink: 210 },
    { dog: { x: 130, y: 340 }, hives: [{ x: 340, y: 100 }, { x: 340, y: 380 }], bees: 18, ink: 185 },
    { dog: { x: 220, y: 260 }, hives: [{ x: 75, y: 90 }, { x: 365, y: 90 }, { x: 75, y: 440 }, { x: 365, y: 440 }], bees: 22, ink: 230 }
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
    let sparks = [];
    let shake = 0;
    let state = 'draw';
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
      sparks = [];
      shake = 0;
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
      const dx = x2 - x1, dy = y2 - y1;
      const len2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
      const cx = x1 + t * dx, cy = y1 + t * dy;
      return { d: Math.hypot(px - cx, py - cy), cx, cy };
    }

    function update() {
      if (shake > 0.2) shake *= 0.85;
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx; s.y += s.vy; s.life--;
        if (s.life <= 0) sparks.splice(i, 1);
      }

      if (state !== 'defend') return;
      defendFrames--;
      timerEl.textContent = `🐝 벌떼 공격 방어 중: ${(defendFrames / 60).toFixed(1)}초`;

      if (defendFrames <= 0) {
        const inkPct = Math.round(((cfg.ink - strokePts.length) / cfg.ink) * 100);
        const stars = inkPct >= 55 ? '★★★' : inkPct >= 25 ? '★★☆' : '★☆☆';
        window.Arcade.updateScore('saveTheDog', stageNum + 1);
        showEnd(true, `🐶 방어 성공! ${stars}`, `STAGE ${stageNum} 남은 잉크 ${inkPct}%로 벌떼를 완벽히 막아냈습니다!`, `STAGE ${stageNum + 1} 도전 ▶`, () => loadStage(stageNum + 1));
        return;
      }

      for (const b of bees) {
        const ang = Math.atan2(cfg.dog.y - b.y, cfg.dog.x - b.x);
        b.vx += Math.cos(ang) * 0.39 + (Math.random() - 0.5) * 0.45;
        b.vy += Math.sin(ang) * 0.39 + (Math.random() - 0.5) * 0.45;
        const sp = Math.hypot(b.vx, b.vy);
        if (sp > 5.4) { b.vx = (b.vx / sp) * 5.4; b.vy = (b.vy / sp) * 5.4; }
        b.x += b.vx; b.y += b.vy;

        for (let i = 0; i < strokePts.length - 1; i++) {
          const a = strokePts[i], c = strokePts[i + 1];
          const res = distToSegment(b.x, b.y, a.x, a.y, c.x, c.y);
          if (res.d < 13) {
            const nx = (b.x - res.cx) / (res.d || 0.1);
            const ny = (b.y - res.cy) / (res.d || 0.1);
            b.x = res.cx + nx * 13.5;
            b.y = res.cy + ny * 13.5;
            const dot = b.vx * nx + b.vy * ny;
            b.vx = (b.vx - 2 * dot * nx) * 0.85;
            b.vy = (b.vy - 2 * dot * ny) * 0.85;
            shake = 2.5;
            sparks.push({ x: res.cx, y: res.cy, vx: nx * 2.5, vy: ny * 2.5, life: 12 });
          }
        }

        if (b.x < 10 || b.x > W - 10) b.vx *= -1;
        if (b.y < 10 || b.y > H - 10) b.vy *= -1;

        if (Math.hypot(b.x - cfg.dog.x, b.y - cfg.dog.y) < 26) {
          showEnd(false, '😭 앗! 강아지가 벌에 쏘였습니다!', '강아지를 빈틈없이 둘러싸는 방어벽을 그려보세요!', '다시 지키기', () => loadStage(stageNum));
          return;
        }
      }
    }

    function draw() {
      ctx.save();
      if (shake > 0.3) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      ctx.fillStyle = '#111a32';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, H - 30, W, 30);

      ctx.font = '32px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const h of cfg.hives) ctx.fillText('🍯', h.x, h.y);

      ctx.font = '38px sans-serif';
      ctx.fillText(state === 'end' && defendFrames > 0 ? '🤕' : '🐶', cfg.dog.x, cfg.dog.y);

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

      ctx.fillStyle = '#fde047';
      for (const s of sparks) {
        ctx.globalAlpha = s.life / 12;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      ctx.font = '20px sans-serif';
      for (const b of bees) ctx.fillText('🐝', b.x, b.y);
      ctx.restore();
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

    const onDown = (e) => { if (state !== 'draw') return; drawing = true; strokePts = [getPos(e)]; };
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
    const onUp = () => { if (!drawing) return; drawing = false; if (strokePts.length > 2) startDefense(); };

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
