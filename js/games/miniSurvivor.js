// Game 3: 탕탕 웨이브 (Mini Survivor / Vampire Survivors Ad-Style)
window.MiniSurvivorGame = (() => {
  const SKILLS = [
    { id: 'multishot', emoji: '🔫', name: '멀티샷 +1', desc: '동시 발사 투사체 증가' },
    { id: 'blades', emoji: '⚔️', name: '회전 칼날', desc: '주위를 도는 칼날 추가' },
    { id: 'lightning', emoji: '⚡', name: '연쇄 번개', desc: '주기적으로 적에게 낙뢰' },
    { id: 'firerate', emoji: '🔥', name: '공속 강화', desc: '자동 사격 속도 +22%' },
    { id: 'speed', emoji: '👟', name: '기동력 업', desc: '이동 속도 +18%' },
    { id: 'magnet', emoji: '🧲', name: '초강력 자석', desc: '보석 흡수 범위 대폭 증가' },
    { id: 'heal', emoji: '❤️', name: '긴급 회복', desc: '체력 +40 & 최대체력 +15' }
  ];

  function create(container) {
    const W = 520;
    const H = 560;

    container.innerHTML = `
      <div class="canvas-wrap">
        <div class="hud-bar">
          <div class="hud-chip" id="msTime">⏱️ 0초</div>
          <div class="hud-chip" id="msLevel">Lv.1</div>
          <div class="hud-chip" id="msKills">💀 0킬</div>
          <div class="hud-chip" id="msHp">❤️ 100/100</div>
        </div>
        <canvas class="game-canvas" id="msCanvas" width="${W}" height="${H}"></canvas>
      </div>
    `;

    const canvas = container.querySelector('#msCanvas');
    const ctx = canvas.getContext('2d');
    const timeEl = container.querySelector('#msTime');
    const lvEl = container.querySelector('#msLevel');
    const killEl = container.querySelector('#msKills');
    const hpEl = container.querySelector('#msHp');

    let destroyed = false;
    let rafId = null;

    let state = 'playing'; // playing | levelup | gameover
    let frame = 0;
    let kills = 0;

    const player = {
      x: W / 2,
      y: H / 2,
      r: 14,
      hp: 100,
      maxHp: 100,
      speed: 3.1,
      xp: 0,
      nextXp: 8,
      level: 1,
      multishot: 1,
      fireDelay: 24,
      blades: 0,
      lightning: 0,
      magnet: 68,
      invuln: 0
    };

    let bullets = [];
    let enemies = [];
    let gems = [];
    let bolts = [];
    let particles = [];

    let shootCd = 0;
    let lightningCd = 90;
    let spawnCd = 30;
    let bladeAngle = 0;

    const keys = {};
    let pointerActive = false;
    let pointerX = W / 2;
    let pointerY = H / 2;

    function removeOverlay() {
      const ov = container.querySelector('.stage-overlay');
      if (ov) ov.remove();
    }

    function addBurst(x, y, color, count = 6) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 1 + Math.random() * 3;
        particles.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          color,
          life: 18 + Math.random() * 10
        });
      }
    }

    function spawnEnemy() {
      const sec = Math.floor(frame / 60);
      const side = Math.floor(Math.random() * 4);
      let x = 0, y = 0;
      if (side === 0) { x = Math.random() * W; y = -20; }
      else if (side === 1) { x = W + 20; y = Math.random() * H; }
      else if (side === 2) { x = Math.random() * W; y = H + 20; }
      else { x = -20; y = Math.random() * H; }

      const isElite = sec > 15 && Math.random() < 0.12;
      const hp = isElite ? 12 + Math.floor(sec / 4) : 2 + Math.floor(sec / 14);
      enemies.push({
        x, y,
        r: isElite ? 18 : 11,
        hp,
        maxHp: hp,
        speed: (isElite ? 1.05 : 1.35) + Math.min(1.2, sec * 0.012),
        color: isElite ? '#a855f7' : '#ef4444',
        xp: isElite ? 5 : 1
      });
    }

    function openLevelUp() {
      state = 'levelup';
      window.SFX.levelUp();
      const pool = [...SKILLS].sort(() => Math.random() - 0.5).slice(0, 3);
      removeOverlay();
      const ov = document.createElement('div');
      ov.className = 'stage-overlay';
      ov.innerHTML = `
        <div class="overlay-card">
          <h3>⬆️ LEVEL ${player.level} 달성!</h3>
          <p>강화할 스킬을 1개 선택하세요</p>
          <div class="skill-grid">
            ${pool
              .map(
                (s) => `
              <button class="skill-card" data-skill="${s.id}">
                <span class="skill-emoji">${s.emoji}</span>
                <span class="skill-name">${s.name}</span>
                <span class="skill-desc">${s.desc}</span>
              </button>
            `
              )
              .join('')}
          </div>
        </div>
      `;
      container.appendChild(ov);
      ov.querySelectorAll('.skill-card').forEach((btn) => {
        btn.addEventListener('click', () => {
          applySkill(btn.dataset.skill);
          removeOverlay();
          state = 'playing';
        });
      });
    }

    function applySkill(id) {
      window.SFX.good();
      if (id === 'multishot') player.multishot += 1;
      else if (id === 'blades') player.blades += 1;
      else if (id === 'lightning') player.lightning += 1;
      else if (id === 'firerate') player.fireDelay = Math.max(6, Math.floor(player.fireDelay * 0.78));
      else if (id === 'speed') player.speed = Math.min(6.2, player.speed * 1.18);
      else if (id === 'magnet') player.magnet += 42;
      else if (id === 'heal') {
        player.maxHp += 15;
        player.hp = Math.min(player.maxHp, player.hp + 40);
      }
    }

    function triggerGameOver() {
      state = 'gameover';
      window.SFX.boom();
      const sec = Math.floor(frame / 60);
      window.Arcade.updateScore('miniSurvivor', sec);
      removeOverlay();
      const ov = document.createElement('div');
      ov.className = 'stage-overlay';
      ov.innerHTML = `
        <div class="overlay-card">
          <h3>💀 생존 종료!</h3>
          <p>생존 시간: <b>${sec}초</b> · 처치: <b>${kills}마리</b> · 도달 레벨: <b>Lv.${player.level}</b></p>
          <button class="primary-btn" id="msRetry">다시 생존하기</button>
        </div>
      `;
      container.appendChild(ov);
      ov.querySelector('#msRetry').addEventListener('click', () => {
        window.Arcade.openGame('miniSurvivor');
      });
    }

    function killEnemy(idx) {
      const e = enemies[idx];
      if (!e) return;
      kills++;
      addBurst(e.x, e.y, e.color, 7);
      gems.push({ x: e.x, y: e.y, xp: e.xp });
      enemies.splice(idx, 1);
      if (Math.random() < 0.35) window.SFX.hit();
    }

    function update() {
      if (state !== 'playing') return;
      frame++;
      const sec = Math.floor(frame / 60);
      if (frame % 60 === 0) window.Arcade.updateScore('miniSurvivor', sec);

      // Movement
      let vx = 0, vy = 0;
      if (keys.ArrowLeft || keys.a || keys.A) vx -= 1;
      if (keys.ArrowRight || keys.d || keys.D) vx += 1;
      if (keys.ArrowUp || keys.w || keys.W) vy -= 1;
      if (keys.ArrowDown || keys.s || keys.S) vy += 1;

      if (vx === 0 && vy === 0 && pointerActive) {
        const dx = pointerX - player.x;
        const dy = pointerY - player.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 8) {
          vx = dx / dist;
          vy = dy / dist;
        }
      } else if (vx !== 0 || vy !== 0) {
        const len = Math.hypot(vx, vy);
        vx /= len;
        vy /= len;
      }

      player.x = Math.max(player.r, Math.min(W - player.r, player.x + vx * player.speed));
      player.y = Math.max(player.r, Math.min(H - player.r, player.y + vy * player.speed));
      if (player.invuln > 0) player.invuln--;

      // Spawn enemies
      spawnCd--;
      if (spawnCd <= 0) {
        const batch = 1 + Math.floor(sec / 20);
        for (let i = 0; i < batch; i++) spawnEnemy();
        spawnCd = Math.max(12, 42 - Math.floor(sec * 0.45));
      }

      // Auto-shoot nearest enemy
      shootCd--;
      if (shootCd <= 0 && enemies.length > 0) {
        shootCd = player.fireDelay;
        let nearest = enemies[0];
        let bestD = Infinity;
        for (const e of enemies) {
          const d = (e.x - player.x) ** 2 + (e.y - player.y) ** 2;
          if (d < bestD) { bestD = d; nearest = e; }
        }
        const baseAngle = Math.atan2(nearest.y - player.y, nearest.x - player.x);
        for (let i = 0; i < player.multishot; i++) {
          const offset = (i - (player.multishot - 1) / 2) * 0.18;
          const a = baseAngle + offset;
          bullets.push({
            x: player.x,
            y: player.y,
            vx: Math.cos(a) * 7.5,
            vy: Math.sin(a) * 7.5,
            life: 70
          });
        }
        if (Math.random() < 0.3) window.SFX.shoot();
      }

      // Orbiting blades
      bladeAngle += 0.085;
      if (player.blades > 0) {
        const orbitR = 54;
        for (let b = 0; b < player.blades; b++) {
          const a = bladeAngle + (b * Math.PI * 2) / player.blades;
          const bx = player.x + Math.cos(a) * orbitR;
          const by = player.y + Math.sin(a) * orbitR;
          for (let j = enemies.length - 1; j >= 0; j--) {
            const e = enemies[j];
            if ((bx - e.x) ** 2 + (by - e.y) ** 2 < (e.r + 10) ** 2) {
              e.hp -= 0.35;
              if (e.hp <= 0) killEnemy(j);
            }
          }
        }
      }

      // Chain lightning
      if (player.lightning > 0) {
        lightningCd--;
        if (lightningCd <= 0 && enemies.length > 0) {
          lightningCd = Math.max(35, 95 - player.lightning * 10);
          const strikes = Math.min(enemies.length, player.lightning + 1);
          for (let s = 0; s < strikes; s++) {
            const idx = Math.floor(Math.random() * enemies.length);
            const e = enemies[idx];
            if (!e) continue;
            bolts.push({ x: e.x, y: e.y, life: 14 });
            e.hp -= 4 + player.lightning * 2;
            if (e.hp <= 0) killEnemy(idx);
          }
          window.SFX.good();
        }
      }

      // Bullets
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.x += b.vx;
        b.y += b.vy;
        b.life--;
        if (b.life <= 0 || b.x < -10 || b.x > W + 10 || b.y < -10 || b.y > H + 10) {
          bullets.splice(i, 1);
          continue;
        }
        for (let j = enemies.length - 1; j >= 0; j--) {
          const e = enemies[j];
          if ((b.x - e.x) ** 2 + (b.y - e.y) ** 2 < (e.r + 5) ** 2) {
            e.hp -= 1.5;
            bullets.splice(i, 1);
            if (e.hp <= 0) killEnemy(j);
            break;
          }
        }
      }

      // Enemies move & collide player
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        const a = Math.atan2(player.y - e.y, player.x - e.x);
        e.x += Math.cos(a) * e.speed;
        e.y += Math.sin(a) * e.speed;

        if ((e.x - player.x) ** 2 + (e.y - player.y) ** 2 < (e.r + player.r) ** 2) {
          if (player.invuln <= 0) {
            player.hp -= 12;
            player.invuln = 28;
            window.SFX.bad();
            addBurst(player.x, player.y, '#fda4af', 8);
            if (player.hp <= 0) {
              player.hp = 0;
              triggerGameOver();
            }
          }
        }
      }

      // XP Gems magnetic pull
      for (let i = gems.length - 1; i >= 0; i--) {
        const g = gems[i];
        const dx = player.x - g.x;
        const dy = player.y - g.y;
        const d = Math.hypot(dx, dy);
        if (d < player.magnet) {
          g.x += (dx / Math.max(1, d)) * 6.5;
          g.y += (dy / Math.max(1, d)) * 6.5;
        }
        if (d < player.r + 8) {
          player.xp += g.xp;
          gems.splice(i, 1);
          window.SFX.coin();
          if (player.xp >= player.nextXp) {
            player.xp -= player.nextXp;
            player.level++;
            player.nextXp = Math.floor(player.nextXp * 1.38 + 4);
            openLevelUp();
          }
        }
      }

      // Visual FX timers
      for (let i = bolts.length - 1; i >= 0; i--) {
        bolts[i].life--;
        if (bolts[i].life <= 0) bolts.splice(i, 1);
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life--;
        if (p.life <= 0) particles.splice(i, 1);
      }

      timeEl.textContent = `⏱️ ${sec}초`;
      lvEl.textContent = `Lv.${player.level}`;
      killEl.textContent = `💀 ${kills}킬`;
      hpEl.textContent = `❤️ ${Math.ceil(player.hp)}/${player.maxHp}`;
    }

    function draw() {
      ctx.fillStyle = '#0f1629';
      ctx.fillRect(0, 0, W, H);

      // Subtle arena grid
      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 40) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
      }
      for (let y = 0; y < H; y += 40) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }

      // XP Gems
      for (const g of gems) {
        ctx.fillStyle = g.xp > 1 ? '#facc15' : '#4ade80';
        ctx.beginPath();
        ctx.moveTo(g.x, g.y - 5);
        ctx.lineTo(g.x + 5, g.y);
        ctx.lineTo(g.x, g.y + 5);
        ctx.lineTo(g.x - 5, g.y);
        ctx.closePath();
        ctx.fill();
      }

      // Enemies
      for (const e of enemies) {
        ctx.fillStyle = e.color;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Bullets
      ctx.fillStyle = '#38bdf8';
      for (const b of bullets) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Orbiting blades
      if (player.blades > 0) {
        const orbitR = 54;
        for (let b = 0; b < player.blades; b++) {
          const a = bladeAngle + (b * Math.PI * 2) / player.blades;
          const bx = player.x + Math.cos(a) * orbitR;
          const by = player.y + Math.sin(a) * orbitR;
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.arc(bx, by, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }

      // Lightning bolts
      for (const bolt of bolts) {
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(bolt.x, 0);
        ctx.lineTo(bolt.x + (Math.random() - 0.5) * 18, bolt.y * 0.5);
        ctx.lineTo(bolt.x, bolt.y);
        ctx.stroke();
      }

      // Player
      ctx.fillStyle = player.invuln > 0 && frame % 4 < 2 ? '#fda4af' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(player.x, player.y, player.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Player mini HP bar
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(player.x - 18, player.y + 18, 36, 5);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(player.x - 18, player.y + 18, 36 * (player.hp / player.maxHp), 5);

      // XP bar along top of canvas
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(0, 0, W, 6);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(0, 0, W * Math.min(1, player.xp / player.nextXp), 6);

      // Particles
      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life / 25);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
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

    function setPointer(e, active) {
      pointerActive = active;
      if (!active) return;
      const rect = canvas.getBoundingClientRect();
      const cx = e.touches ? e.touches[0].clientX : e.clientX;
      const cy = e.touches ? e.touches[0].clientY : e.clientY;
      pointerX = ((cx - rect.left) / rect.width) * W;
      pointerY = ((cy - rect.top) / rect.height) * H;
    }

    const onDown = (e) => setPointer(e, true);
    const onMove = (e) => { if (pointerActive) setPointer(e, true); };
    const onUp = () => { pointerActive = false; };
    const onKeyDown = (e) => { keys[e.key] = true; };
    const onKeyUp = (e) => { keys[e.key] = false; };

    canvas.addEventListener('mousedown', onDown);
    canvas.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    canvas.addEventListener('touchstart', onDown, { passive: true });
    canvas.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    loop();

    return {
      destroy() {
        destroyed = true;
        if (rafId) cancelAnimationFrame(rafId);
        canvas.removeEventListener('mousedown', onDown);
        canvas.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        canvas.removeEventListener('touchstart', onDown);
        canvas.removeEventListener('touchmove', onMove);
        window.removeEventListener('touchend', onUp);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
      }
    };
  }

  return { create };
})();
