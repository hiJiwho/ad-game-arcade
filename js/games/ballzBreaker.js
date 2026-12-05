// Game 13: 볼즈 벽돌 슈터 PRO (Ballz Breaker — Bounce Preview, Shatter Particles, 2x Speed Toggle)
window.BallzBreakerGame = (() => {
  function create(container) {
    const W = 400;
    const H = 560;
    const COLS = 7;
    const PAD = 10;
    const CELL = (W - PAD * 2) / COLS;

    container.innerHTML = `
      <div class="canvas-wrap">
        <div class="hud-bar">
          <div class="hud-chip" id="bzStage">STAGE 1</div>
          <div class="hud-chip" id="bzBalls" style="color:#7dd3fc;">⚪ 공: 5개</div>
          <button class="small-btn" id="bzSpeed">⏩ 1x 속도</button>
          <button class="small-btn" id="bzRecall">⏬ 회수</button>
        </div>
        <canvas class="game-canvas" id="bzCanvas" width="${W}" height="${H}"></canvas>
      </div>
    `;

    const canvas = container.querySelector('#bzCanvas');
    const ctx = canvas.getContext('2d');
    const stageEl = container.querySelector('#bzStage');
    const ballsEl = container.querySelector('#bzBalls');
    const speedBtn = container.querySelector('#bzSpeed');

    let stage = 1;
    let ballCount = 5;
    let speedMult = 1;
    let launchX = W / 2;
    const launchY = H - 22;
    let nextLaunchX = null;

    let bricks = [];
    let orbs = [];
    let balls = [];
    let sparks = [];
    let pendingShoot = 0;
    let shootAngle = -Math.PI / 2;
    let shootTimer = 0;
    let state = 'aiming';
    let aiming = false;
    let aimX = W / 2;
    let aimY = H / 2;
    let destroyed = false;
    let rafId = null;

    function addShatter(x, y, color) {
      for (let i = 0; i < 8; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 1.5 + Math.random() * 3.2;
        sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, color, life: 18 });
      }
    }

    function spawnRow() {
      for (const b of bricks) b.row++;
      for (const o of orbs) o.row++;

      if (bricks.some((b) => b.row >= 8)) {
        state = 'gameover';
        window.SFX.boom();
        window.Arcade.updateScore('ballzBreaker', stage);
        const ov = document.createElement('div');
        ov.className = 'stage-overlay';
        ov.innerHTML = `<div class="overlay-card"><h3>🧱 벽돌이 바닥에 닿았습니다!</h3><p>도달 스테이지: <b>STAGE ${stage}</b> · 보유 공: <b>${ballCount}개</b></p><button class="primary-btn" id="bzRetry">다시 도전하기</button></div>`;
        container.appendChild(ov);
        ov.querySelector('#bzRetry').addEventListener('click', () => window.Arcade.openGame('ballzBreaker'));
        return;
      }

      const orbCol = Math.floor(Math.random() * COLS);
      orbs.push({ col: orbCol, row: 1 });
      for (let c = 0; c < COLS; c++) {
        if (c === orbCol) continue;
        if (Math.random() < 0.56) {
          const hp = Math.random() < 0.25 ? stage * 2 : stage;
          bricks.push({ col: c, row: 1, hp, flash: 0 });
        }
      }
      stageEl.textContent = `STAGE ${stage}`;
      ballsEl.textContent = `⚪ 공: ${ballCount}개`;
      window.Arcade.updateScore('ballzBreaker', stage);
    }

    function finishVolley() {
      balls = [];
      pendingShoot = 0;
      if (nextLaunchX !== null) launchX = Math.max(24, Math.min(W - 24, nextLaunchX));
      nextLaunchX = null;
      stage++;
      state = 'aiming';
      spawnRow();
    }

    function stepPhysics() {
      if (pendingShoot > 0) {
        shootTimer--;
        if (shootTimer <= 0) {
          shootTimer = 2;
          pendingShoot--;
          balls.push({ x: launchX, y: launchY, vx: Math.cos(shootAngle) * 10.6, vy: Math.sin(shootAngle) * 10.6 });
          if (pendingShoot % 4 === 0) window.SFX.shoot();
        }
      }

      for (let i = balls.length - 1; i >= 0; i--) {
        const b = balls[i];
        b.x += b.vx; b.y += b.vy;
        if (b.x < 7) { b.x = 7; b.vx = Math.abs(b.vx); }
        if (b.x > W - 7) { b.x = W - 7; b.vx = -Math.abs(b.vx); }
        if (b.y < 7) { b.y = 7; b.vy = Math.abs(b.vy); }

        for (let k = orbs.length - 1; k >= 0; k--) {
          const o = orbs[k];
          const ox = PAD + o.col * CELL + CELL / 2;
          const oy = PAD + o.row * CELL + CELL / 2;
          if (Math.hypot(b.x - ox, b.y - oy) < 16) {
            orbs.splice(k, 1);
            ballCount++;
            ballsEl.textContent = `⚪ 공: ${ballCount}개`;
            addShatter(ox, oy, '#4ade80');
            window.SFX.coin();
          }
        }

        for (let j = bricks.length - 1; j >= 0; j--) {
          const br = bricks[j];
          const rx = PAD + br.col * CELL + 3;
          const ry = PAD + br.row * CELL + 3;
          const rw = CELL - 6;
          const rh = CELL - 6;
          const cx = Math.max(rx, Math.min(b.x, rx + rw));
          const cy = Math.max(ry, Math.min(b.y, ry + rh));
          const dx = b.x - cx, dy = b.y - cy;
          if (dx * dx + dy * dy < 49) {
            if (Math.abs(dx) > Math.abs(dy)) b.vx = -b.vx;
            else b.vy = -b.vy;
            br.hp--;
            br.flash = 4;
            if (br.hp <= 0) {
              addShatter(rx + rw / 2, ry + rh / 2, `hsl(${(stage * 14) % 360}, 82%, 60%)`);
              bricks.splice(j, 1);
              window.SFX.combo(3);
            } else if (Math.random() < 0.3) {
              window.SFX.hit();
            }
            break;
          }
        }

        if (b.y > launchY + 4 && b.vy > 0) {
          if (nextLaunchX === null) nextLaunchX = b.x;
          balls.splice(i, 1);
        }
      }

      if (pendingShoot === 0 && balls.length === 0) finishVolley();
    }

    function update() {
      for (const br of bricks) if (br.flash > 0) br.flash--;
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx; s.y += s.vy; s.life--;
        if (s.life <= 0) sparks.splice(i, 1);
      }
      if (state !== 'shooting') return;
      for (let s = 0; s < speedMult; s++) {
        if (state === 'shooting') stepPhysics();
      }
    }

    function drawBouncePreview(ang) {
      let x = launchX, y = launchY;
      let vx = Math.cos(ang), vy = Math.sin(ang);
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)';
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let step = 0; step < 340; step += 6) {
        x += vx * 6;
        y += vy * 6;
        if (x < 7) { x = 7; vx = Math.abs(vx); ctx.lineTo(x, y); }
        if (x > W - 7) { x = W - 7; vx = -Math.abs(vx); ctx.lineTo(x, y); }
        if (y < 7) { y = 7; break; }
      }
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    function draw() {
      ctx.fillStyle = '#0d1428';
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(0, PAD + 8 * CELL);
      ctx.lineTo(W, PAD + 8 * CELL);
      ctx.stroke();
      ctx.setLineDash([]);

      for (const br of bricks) {
        const x = PAD + br.col * CELL + 3;
        const y = PAD + br.row * CELL + 3;
        const s = CELL - 6;
        const hue = (br.hp * 14) % 360;
        ctx.fillStyle = br.flash > 0 ? '#ffffff' : `hsl(${hue}, 82%, 52%)`;
        ctx.beginPath();
        ctx.roundRect(x, y, s, s, 8);
        ctx.fill();
        ctx.fillStyle = br.flash > 0 ? '#0f172a' : '#fff';
        ctx.font = '900 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(br.hp, x + s / 2, y + s / 2);
      }

      for (const o of orbs) {
        const ox = PAD + o.col * CELL + CELL / 2;
        const oy = PAD + o.row * CELL + CELL / 2;
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(ox, oy, 11, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#86efac';
        ctx.font = '900 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('+1', ox, oy);
      }

      if (state === 'aiming' && aiming) {
        let ang = Math.atan2(aimY - launchY, aimX - launchX);
        if (ang > -0.18) ang = -0.18;
        if (ang < -Math.PI + 0.18) ang = -Math.PI + 0.18;
        drawBouncePreview(ang);
      }

      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(launchX, launchY, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      for (const b of balls) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, 6, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const s of sparks) {
        ctx.globalAlpha = Math.max(0, s.life / 18);
        ctx.fillStyle = s.color;
        ctx.fillRect(s.x - 3, s.y - 3, 6, 6);
      }
      ctx.globalAlpha = 1;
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

    const onDown = (e) => { if (state !== 'aiming') return; aiming = true; const p = getPos(e); aimX = p.x; aimY = p.y; };
    const onMove = (e) => { if (!aiming) return; const p = getPos(e); aimX = p.x; aimY = p.y; };
    const onUp = () => {
      if (!aiming || state !== 'aiming') return;
      aiming = false;
      let ang = Math.atan2(aimY - launchY, aimX - launchX);
      if (ang > -0.18) ang = -0.18;
      if (ang < -Math.PI + 0.18) ang = -Math.PI + 0.18;
      shootAngle = ang;
      pendingShoot = ballCount;
      shootTimer = 0;
      state = 'shooting';
    };

    speedBtn.addEventListener('click', () => {
      speedMult = speedMult === 1 ? 2 : 1;
      speedBtn.textContent = speedMult === 2 ? '⏩ 2x 고속' : '⏩ 1x 속도';
      window.SFX.click();
    });
    container.querySelector('#bzRecall').addEventListener('click', () => {
      if (state === 'shooting') finishVolley();
    });

    canvas.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    canvas.addEventListener('touchstart', onDown, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onUp);

    spawnRow();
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
