// Game 15: 수박 머지 PRO (Suika Drop — Evolution Chart, Combo Scale, Danger Pulse)
window.FruitMergeGame = (() => {
  const TIERS = [
    { name: '체리', emoji: '🍒', r: 16, color: '#f43f5e', score: 2 },
    { name: '딸기', emoji: '🍓', r: 21, color: '#fb7185', score: 4 },
    { name: '포도', emoji: '🍇', r: 27, color: '#a855f7', score: 8 },
    { name: '귤', emoji: '🍊', r: 33, color: '#fb923c', score: 16 },
    { name: '사과', emoji: '🍎', r: 40, color: '#ef4444', score: 32 },
    { name: '배', emoji: '🍐', r: 47, color: '#a3e635', score: 64 },
    { name: '복숭아', emoji: '🍑', r: 54, color: '#f9a8d4', score: 128 },
    { name: '파인애플', emoji: '🍍', r: 62, color: '#facc15', score: 256 },
    { name: '멜론', emoji: '🍈', r: 72, color: '#4ade80', score: 512 },
    { name: '수박', emoji: '🍉', r: 84, color: '#16a34a', score: 1024 }
  ];

  function create(container) {
    const W = 400;
    const H = 540;
    const DANGER_Y = 90;

    container.innerHTML = `
      <div class="canvas-wrap" id="fmWrap" style="position:relative;">
        <div class="hud-bar">
          <div class="hud-chip" id="fmScore" style="color:#fde047;">점수: 0</div>
          <div class="hud-chip" id="fmNext">다음: 🍒</div>
        </div>
        <canvas class="game-canvas" id="fmCanvas" width="${W}" height="${H}"></canvas>
        <div class="evo-strip">${TIERS.map((t) => t.emoji).join(' → ')}</div>
      </div>
    `;

    const wrapEl = container.querySelector('#fmWrap');
    const canvas = container.querySelector('#fmCanvas');
    const ctx = canvas.getContext('2d');
    const scoreEl = container.querySelector('#fmScore');
    const nextEl = container.querySelector('#fmNext');

    let fruits = [];
    let particles = [];
    let score = 0;
    let curTier = 0;
    let nextTier = 1;
    let aimX = W / 2;
    let dropCd = 0;
    let frame = 0;
    let state = 'playing';
    let destroyed = false;
    let rafId = null;

    function pickDropTier() { return Math.floor(Math.random() * 4); }
    function updateNextLabel() { nextEl.textContent = `다음 과일: ${TIERS[nextTier].emoji} ${TIERS[nextTier].name}`; }

    function dropFruit() {
      if (state !== 'playing' || dropCd > 0) return;
      const t = TIERS[curTier];
      const x = Math.max(t.r + 6, Math.min(W - t.r - 6, aimX));
      fruits.push({ x, y: 52, vx: (Math.random() - 0.5) * 0.4, vy: 0, tier: curTier, r: t.r, age: 0, merged: false, pop: 1 });
      curTier = nextTier;
      nextTier = pickDropTier();
      updateNextLabel();
      dropCd = 11;
      window.SFX.shoot();
    }

    function burst(x, y, color) {
      for (let i = 0; i < 12; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 1.5 + Math.random() * 3.8;
        particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, color, life: 24 });
      }
    }

    function triggerGameOver() {
      if (state !== 'playing') return;
      state = 'gameover';
      window.SFX.boom();
      window.Arcade.updateScore('fruitMerge', score);
      const ov = document.createElement('div');
      ov.className = 'stage-overlay';
      ov.innerHTML = `<div class="overlay-card"><h3>🍉 상자가 넘쳤습니다!</h3><p>최종 점수: <b>${score.toLocaleString()}점</b></p><button class="primary-btn" id="fmRetry">다시 도전하기</button></div>`;
      container.appendChild(ov);
      ov.querySelector('#fmRetry').addEventListener('click', () => window.Arcade.openGame('fruitMerge'));
    }

    function update() {
      frame++;
      if (state !== 'playing') return;
      if (dropCd > 0) dropCd--;

      for (const f of fruits) {
        f.age++;
        f.vy += 0.48;
        f.x += f.vx; f.y += f.vy; f.vx *= 0.99;
        if (f.pop > 1) f.pop = Math.max(1, f.pop - 0.04);
        if (f.x - f.r < 6) { f.x = 6 + f.r; f.vx *= -0.35; }
        if (f.x + f.r > W - 6) { f.x = W - 6 - f.r; f.vx *= -0.35; }
        if (f.y + f.r > H - 6) { f.y = H - 6 - f.r; f.vy *= -0.22; f.vx *= 0.92; }
      }

      for (let iter = 0; iter < 3; iter++) {
        for (let i = 0; i < fruits.length; i++) {
          const a = fruits[i];
          if (a.merged) continue;
          for (let j = i + 1; j < fruits.length; j++) {
            const b = fruits[j];
            if (b.merged) continue;
            const dx = b.x - a.x, dy = b.y - a.y;
            const dist = Math.hypot(dx, dy);
            const minD = a.r + b.r;
            if (dist < minD) {
              if (a.tier === b.tier && a.tier < TIERS.length - 1) {
                b.merged = true;
                a.tier += 1;
                const nt = TIERS[a.tier];
                a.r = nt.r;
                a.x = (a.x + b.x) / 2;
                a.y = (a.y + b.y) / 2;
                a.vy = -2.8;
                a.pop = 1.28;
                score += nt.score;
                scoreEl.textContent = `점수: ${score.toLocaleString()}`;
                window.Arcade.updateScore('fruitMerge', score);
                burst(a.x, a.y, nt.color);
                window.SFX.combo(Math.min(8, a.tier));
                if (a.tier >= 7) window.Juice.banner(wrapEl, `${nt.emoji} ${nt.name} 완성!!`, '#fde047');
              } else {
                const nx = dist > 0.001 ? dx / dist : 1;
                const ny = dist > 0.001 ? dy / dist : 0;
                const overlap = (minD - dist) * 0.5;
                a.x -= nx * overlap; a.y -= ny * overlap;
                b.x += nx * overlap; b.y += ny * overlap;
                const sep = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
                if (sep < 0) {
                  const imp = -sep * 0.4;
                  a.vx -= nx * imp; a.vy -= ny * imp;
                  b.vx += nx * imp; b.vy += ny * imp;
                }
              }
            }
          }
        }
      }

      for (let i = fruits.length - 1; i >= 0; i--) if (fruits[i].merged) fruits.splice(i, 1);

      for (const f of fruits) {
        if (f.age > 95 && f.y - f.r < DANGER_Y && Math.abs(f.vy) < 1.2) {
          triggerGameOver();
          return;
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx; p.y += p.vy; p.life--;
        if (p.life <= 0) particles.splice(i, 1);
      }
    }

    function drawFruit(x, y, tier, pop = 1) {
      const t = TIERS[tier];
      const r = t.r * pop;
      const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.12, x, y, r);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.28, t.color);
      grad.addColorStop(1, '#111827');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.38)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.font = `${Math.max(14, Math.floor(r * 0.95))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(t.emoji, x, y + 2);
    }

    function draw() {
      ctx.fillStyle = '#0f162c';
      ctx.fillRect(0, 0, W, H);

      const nearTop = fruits.some((f) => f.age > 55 && f.y - f.r < DANGER_Y + 35);
      ctx.strokeStyle = nearTop && frame % 16 < 8 ? '#fb7185' : 'rgba(244, 63, 94, 0.5)';
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = nearTop ? 3 : 2;
      ctx.beginPath();
      ctx.moveTo(0, DANGER_Y);
      ctx.lineTo(W, DANGER_Y);
      ctx.stroke();
      ctx.setLineDash([]);

      if (state === 'playing' && dropCd === 0) {
        const t = TIERS[curTier];
        const px = Math.max(t.r + 6, Math.min(W - t.r - 6, aimX));
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.beginPath();
        ctx.moveTo(px, 52);
        ctx.lineTo(px, H);
        ctx.stroke();
        drawFruit(px, 52, curTier, 1);
      }

      for (const f of fruits) drawFruit(f.x, f.y, f.tier, f.pop);

      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life / 24);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    function loop() {
      if (destroyed) return;
      update();
      draw();
      rafId = requestAnimationFrame(loop);
    }

    function setAim(e) {
      const rect = canvas.getBoundingClientRect();
      const cx = e.touches ? e.touches[0].clientX : e.clientX;
      aimX = ((cx - rect.left) / rect.width) * W;
    }

    const onMove = (e) => setAim(e);
    const onUp = () => dropFruit();

    canvas.addEventListener('mousemove', onMove);
    canvas.addEventListener('mouseup', onUp);
    canvas.addEventListener('touchstart', onMove, { passive: true });
    canvas.addEventListener('touchmove', onMove, { passive: true });
    canvas.addEventListener('touchend', onUp);

    curTier = pickDropTier();
    nextTier = pickDropTier();
    updateNextLabel();
    loop();

    return {
      destroy() {
        destroyed = true;
        if (rafId) cancelAnimationFrame(rafId);
        canvas.removeEventListener('mousemove', onMove);
        canvas.removeEventListener('mouseup', onUp);
        canvas.removeEventListener('touchstart', onMove);
        canvas.removeEventListener('touchmove', onMove);
        canvas.removeEventListener('touchend', onUp);
      }
    };
  }

  return { create };
})();
