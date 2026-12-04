// Game 1: 게이트 러너 (Classic Mobile Ad Bridge Runner)
window.GateRunnerGame = (() => {
  function create(container) {
    const W = 420;
    const H = 600;

    container.innerHTML = `
      <div class="canvas-wrap">
        <div class="hud-bar">
          <div class="hud-chip" id="grStage">STAGE 1</div>
          <div class="hud-chip" id="grSquad">병사: 5명</div>
          <div class="hud-chip" id="grProgress">진행: 0%</div>
        </div>
        <canvas class="game-canvas" id="grCanvas" width="${W}" height="${H}"></canvas>
      </div>
    `;

    const canvas = container.querySelector('#grCanvas');
    const ctx = canvas.getContext('2d');
    const stageEl = container.querySelector('#grStage');
    const squadEl = container.querySelector('#grSquad');
    const progEl = container.querySelector('#grProgress');

    let rafId = null;
    let destroyed = false;

    const ROAD_LEFT = 46;
    const ROAD_RIGHT = W - 46;
    const ROAD_W = ROAD_RIGHT - ROAD_LEFT;

    let stage = 1;
    let squad = 5;
    let playerX = W / 2;
    let targetX = W / 2;
    const playerY = H - 86;

    let distance = 0;
    let stageLength = 2600;
    let roadOffset = 0;
    let shootTimer = 0;
    let spawnTimer = 0;
    let boss = null;
    let state = 'playing'; // playing | clear | gameover
    let shake = 0;

    let bullets = [];
    let gates = [];
    let enemies = [];
    let particles = [];
    let popups = [];

    const keys = { left: false, right: false };

    function resetStage(nextStage) {
      stage = nextStage;
      squad = Math.max(5, Math.min(25, 4 + stage * 2));
      distance = 0;
      stageLength = 2400 + stage * 450;
      bullets = [];
      gates = [];
      enemies = [];
      particles = [];
      popups = [];
      boss = null;
      state = 'playing';
      spawnTimer = 20;
      stageEl.textContent = `STAGE ${stage}`;
      removeOverlay();
      window.Arcade.updateScore('gateRunner', stage);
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
          <button class="primary-btn" id="grOverlayBtn">${btnText}</button>
        </div>
      `;
      container.appendChild(ov);
      ov.querySelector('#grOverlayBtn').addEventListener('click', onClick);
    }

    function addPopup(x, y, text, color) {
      popups.push({ x, y, text, color, life: 45 });
    }

    function addBurst(x, y, color, count = 10) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 1.5 + Math.random() * 4;
        particles.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          r: 2.5 + Math.random() * 3,
          color,
          life: 24 + Math.random() * 14
        });
      }
    }

    function spawnWave() {
      const roll = Math.random();
      if (roll < 0.56) {
        // Pair of left/right gates
        const mid = ROAD_LEFT + ROAD_W / 2;
        const leftGood = Math.random() < 0.5;
        const makeGate = (isGood, side) => {
          const x = side === 'left' ? ROAD_LEFT + 4 : mid + 4;
          const w = ROAD_W / 2 - 8;
          if (isGood) {
            const mult = Math.random() < 0.34;
            return {
              x, y: -56, w, h: 48,
              op: mult ? 'mul' : 'add',
              val: mult ? 2 : (3 + Math.floor(Math.random() * (6 + stage * 2))),
              shootable: !mult,
              used: false
            };
          } else {
            const div = Math.random() < 0.3;
            return {
              x, y: -56, w, h: 48,
              op: div ? 'div' : 'sub',
              val: div ? 2 : (4 + Math.floor(Math.random() * (6 + stage * 2))),
              shootable: !div,
              used: false
            };
          }
        };
        const pairId = Math.random();
        const gL = makeGate(leftGood, 'left');
        const gR = makeGate(!leftGood, 'right');
        gL.pairId = pairId;
        gR.pairId = pairId;
        gates.push(gL, gR);
      } else {
        // Enemy horde or armored barrel
        const count = 3 + Math.floor(Math.random() * 4);
        const laneX = ROAD_LEFT + 35 + Math.random() * (ROAD_W - 70);
        for (let i = 0; i < count; i++) {
          const hp = Math.max(2, Math.floor((2 + stage * 1.4) * (0.8 + Math.random() * 0.6)));
          enemies.push({
            x: Math.max(ROAD_LEFT + 18, Math.min(ROAD_RIGHT - 18, laneX + (Math.random() - 0.5) * 90)),
            y: -30 - Math.random() * 65,
            r: 14,
            hp,
            maxHp: hp,
            speed: 2.25 + stage * 0.12
          });
        }
      }
    }

    function spawnBoss() {
      const hp = Math.floor(55 + stage * 45 + squad * 1.8);
      boss = {
        x: W / 2,
        y: -70,
        r: 44,
        hp,
        maxHp: hp,
        speed: 1.05
      };
      addPopup(W / 2, 140, '⚠️ 거대 보스 출현!', '#fda4af');
      window.SFX.bad();
    }

    function applyGate(g) {
      if (g.used) return;
      // Mark pair as used so player can't hit both
      gates.forEach((other) => {
        if (other.pairId === g.pairId) other.used = true;
      });
      const prev = squad;
      if (g.op === 'add') squad += g.val;
      else if (g.op === 'mul') squad *= g.val;
      else if (g.op === 'sub') squad -= g.val;
      else if (g.op === 'div') squad = Math.floor(squad / g.val);

      squad = Math.min(250, squad);
      const diff = squad - prev;
      if (diff >= 0) {
        window.SFX.good();
        addBurst(playerX, playerY, '#38bdf8', 14);
        addPopup(playerX, playerY - 30, `+${diff} 병사!`, '#7dd3fc');
      } else {
        window.SFX.bad();
        shake = 8;
        addBurst(playerX, playerY, '#f43f5e', 14);
        addPopup(playerX, playerY - 30, `${diff} 병사`, '#fda4af');
      }
      if (squad <= 0) {
        squad = 0;
        triggerGameOver();
      }
    }

    function triggerGameOver() {
      if (state !== 'playing') return;
      state = 'gameover';
      window.SFX.boom();
      showOverlay(
        '💀 부대 전멸!',
        `STAGE ${stage}에서 병사가 모두 쓰러졌습니다.<br/>광고처럼 빨간 게이트로 들어간 건 아니죠? ㅋㅋ`,
        '다시 도전하기',
        () => resetStage(stage)
      );
    }

    function triggerClear() {
      if (state !== 'playing') return;
      state = 'clear';
      window.SFX.levelUp();
      window.Arcade.updateScore('gateRunner', stage + 1);
      showOverlay(
        `🏆 STAGE ${stage} 클리어!`,
        `생존 병사 ${squad}명으로 보스를 격파했습니다!`,
        `STAGE ${stage + 1} 출발 ▶`,
        () => resetStage(stage + 1)
      );
    }

    function update() {
      if (state !== 'playing') return;

      // Keyboard movement
      if (keys.left) targetX -= 6.5;
      if (keys.right) targetX += 6.5;
      targetX = Math.max(ROAD_LEFT + 26, Math.min(ROAD_RIGHT - 26, targetX));
      playerX += (targetX - playerX) * 0.24;

      roadOffset = (roadOffset + 5) % 44;
      if (shake > 0) shake *= 0.85;

      // Distance & Boss
      if (!boss) {
        distance += 4.2;
        spawnTimer--;
        if (spawnTimer <= 0 && distance < stageLength - 220) {
          spawnWave();
          spawnTimer = Math.max(46, 78 - stage * 3);
        }
        if (distance >= stageLength) {
          spawnBoss();
        }
      }

      // Auto-shoot from squad
      shootTimer--;
      const fireDelay = Math.max(4, 12 - Math.floor(Math.sqrt(squad)));
      if (shootTimer <= 0 && squad > 0) {
        shootTimer = fireDelay;
        const volleys = Math.min(5, 1 + Math.floor(squad / 12));
        const dmg = 1 + Math.floor(squad / 18);
        for (let i = 0; i < volleys; i++) {
          const spread = (i - (volleys - 1) / 2) * 11;
          bullets.push({
            x: playerX + spread,
            y: playerY - 18,
            vy: -11,
            dmg
          });
        }
        if (Math.random() < 0.35) window.SFX.shoot();
      }

      // Move bullets
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.y += b.vy;
        if (b.y < -20) {
          bullets.splice(i, 1);
          continue;
        }

        // Hit shootable gates (classic ad mechanic: shooting upgrades gate!)
        let consumed = false;
        for (const g of gates) {
          if (!g.used && g.shootable && b.x > g.x && b.x < g.x + g.w && b.y > g.y && b.y < g.y + g.h) {
            if (g.op === 'add') g.val += 1;
            else if (g.op === 'sub') {
              g.val -= 1;
              if (g.val <= 0) {
                g.op = 'add';
                g.val = 1;
              }
            }
            addBurst(b.x, b.y, '#fde047', 3);
            bullets.splice(i, 1);
            consumed = true;
            break;
          }
        }
        if (consumed) continue;

        // Hit enemies
        for (let j = enemies.length - 1; j >= 0; j--) {
          const e = enemies[j];
          const dx = b.x - e.x;
          const dy = b.y - e.y;
          if (dx * dx + dy * dy < (e.r + 5) * (e.r + 5)) {
            e.hp -= b.dmg;
            bullets.splice(i, 1);
            consumed = true;
            addBurst(e.x, e.y, '#fb7185', 4);
            if (e.hp <= 0) {
              enemies.splice(j, 1);
              window.SFX.hit();
              addBurst(e.x, e.y, '#f43f5e', 10);
            }
            break;
          }
        }
        if (consumed) continue;

        // Hit boss
        if (boss) {
          const dx = b.x - boss.x;
          const dy = b.y - boss.y;
          if (dx * dx + dy * dy < (boss.r + 6) * (boss.r + 6)) {
            boss.hp -= b.dmg;
            bullets.splice(i, 1);
            addBurst(b.x, b.y, '#facc15', 4);
            if (boss.hp <= 0) {
              addBurst(boss.x, boss.y, '#facc15', 32);
              boss = null;
              triggerClear();
            }
          }
        }
      }

      // Move gates
      for (let i = gates.length - 1; i >= 0; i--) {
        const g = gates[i];
        g.y += 3.2;
        if (!g.used && g.y + g.h >= playerY - 12 && g.y <= playerY + 18 && playerX >= g.x && playerX <= g.x + g.w) {
          applyGate(g);
        }
        if (g.y > H + 60) gates.splice(i, 1);
      }

      // Move enemies
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        e.y += e.speed;
        const dx = e.x - playerX;
        const dy = e.y - playerY;
        if (dx * dx + dy * dy < 34 * 34) {
          squad -= Math.max(1, Math.ceil(e.hp / 2));
          enemies.splice(i, 1);
          shake = 6;
          window.SFX.bad();
          addBurst(playerX, playerY, '#f43f5e', 8);
          if (squad <= 0) {
            squad = 0;
            triggerGameOver();
          }
        } else if (e.y > H + 40) {
          enemies.splice(i, 1);
        }
      }

      // Move boss
      if (boss) {
        boss.y += boss.speed;
        boss.x += (playerX - boss.x) * 0.025;
        if (boss.y + boss.r >= playerY - 14) {
          squad = 0;
          triggerGameOver();
        }
      }

      // Particles & popups
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life--;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const p = popups[i];
        p.y -= 1.1;
        p.life--;
        if (p.life <= 0) popups.splice(i, 1);
      }

      // HUD
      squadEl.textContent = `병사: ${squad}명`;
      const pct = Math.min(100, Math.floor((distance / stageLength) * 100));
      progEl.textContent = boss ? '⚠️ BOSS전!' : `진행: ${pct}%`;
    }

    function draw() {
      ctx.save();
      if (shake > 0.5) {
        ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }

      // Background & Road
      ctx.fillStyle = '#0c1226';
      ctx.fillRect(0, 0, W, H);

      // Bridge rails
      ctx.fillStyle = '#1e2948';
      ctx.fillRect(ROAD_LEFT, 0, ROAD_W, H);
      ctx.fillStyle = '#334168';
      ctx.fillRect(ROAD_LEFT - 6, 0, 6, H);
      ctx.fillRect(ROAD_RIGHT, 0, 6, H);

      // Dashed center line
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 3;
      ctx.setLineDash([20, 24]);
      ctx.lineDashOffset = -roadOffset;
      ctx.beginPath();
      ctx.moveTo(W / 2, 0);
      ctx.lineTo(W / 2, H);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw Gates
      for (const g of gates) {
        if (g.used) continue;
        const good = g.op === 'add' || g.op === 'mul';
        ctx.fillStyle = good ? 'rgba(56, 189, 248, 0.32)' : 'rgba(244, 63, 94, 0.34)';
        ctx.strokeStyle = good ? '#38bdf8' : '#f43f5e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(g.x, g.y, g.w, g.h, 10);
        ctx.fill();
        ctx.stroke();

        const label =
          g.op === 'add' ? `+${g.val}` :
          g.op === 'mul' ? `×${g.val}` :
          g.op === 'sub' ? `-${g.val}` : `÷${g.val}`;
        ctx.fillStyle = '#fff';
        ctx.font = '900 22px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, g.x + g.w / 2, g.y + g.h / 2);
      }

      // Draw Enemies
      for (const e of enemies) {
        ctx.fillStyle = '#e11d48';
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fda4af';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#fff';
        ctx.font = '800 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(e.hp, e.x, e.y);
      }

      // Draw Boss
      if (boss) {
        ctx.fillStyle = '#991b1b';
        ctx.beginPath();
        ctx.arc(boss.x, boss.y, boss.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 4;
        ctx.stroke();

        ctx.font = '32px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('👹', boss.x, boss.y - 4);

        // Boss HP Bar
        const bw = 96;
        ctx.fillStyle = '#111827';
        ctx.fillRect(boss.x - bw / 2, boss.y - boss.r - 18, bw, 10);
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(boss.x - bw / 2, boss.y - boss.r - 18, bw * Math.max(0, boss.hp / boss.maxHp), 10);
        ctx.fillStyle = '#fff';
        ctx.font = '800 12px sans-serif';
        ctx.fillText(`HP ${boss.hp}`, boss.x, boss.y + boss.r + 14);
      }

      // Draw Bullets
      ctx.fillStyle = '#fde047';
      for (const b of bullets) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw Player Squad cluster
      const drawCount = Math.min(28, squad);
      for (let i = 0; i < drawCount; i++) {
        const ring = i === 0 ? 0 : Math.ceil(Math.sqrt(i));
        const angle = i * 2.399;
        const rad = i === 0 ? 0 : Math.min(34, ring * 7.5);
        const sx = playerX + Math.cos(angle) * rad;
        const sy = playerY + Math.sin(angle) * rad * 0.72;
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(sx, sy, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Squad count badge
      ctx.fillStyle = 'rgba(11, 14, 26, 0.85)';
      ctx.beginPath();
      ctx.roundRect(playerX - 28, playerY + 26, 56, 22, 999);
      ctx.fill();
      ctx.fillStyle = '#7dd3fc';
      ctx.font = '900 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(squad, playerX, playerY + 37);

      // Particles
      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life / 35);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Popups
      for (const p of popups) {
        ctx.globalAlpha = Math.max(0, p.life / 45);
        ctx.fillStyle = p.color;
        ctx.font = '900 16px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(p.text, p.x, p.y);
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    function loop() {
      if (destroyed) return;
      update();
      draw();
      rafId = requestAnimationFrame(loop);
    }

    function pointerMove(e) {
      const rect = canvas.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const relX = ((clientX - rect.left) / rect.width) * W;
      targetX = Math.max(ROAD_LEFT + 26, Math.min(ROAD_RIGHT - 26, relX));
    }

    function onKeyDown(e) {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
    }

    function onKeyUp(e) {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
    }

    canvas.addEventListener('mousemove', pointerMove);
    canvas.addEventListener('touchmove', pointerMove, { passive: true });
    canvas.addEventListener('touchstart', pointerMove, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    resetStage(1);
    loop();

    return {
      destroy() {
        destroyed = true;
        if (rafId) cancelAnimationFrame(rafId);
        canvas.removeEventListener('mousemove', pointerMove);
        canvas.removeEventListener('touchmove', pointerMove);
        canvas.removeEventListener('touchstart', pointerMove);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
      }
    };
  }

  return { create };
})();
