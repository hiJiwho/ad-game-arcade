// Game 9: 주차장 탈출 잼 (Parking Jam 3D-Styled Escape Puzzle)
window.ParkingJamGame = (() => {
  const GRID = 6;
  const LEVELS = [
    [
      { x: 1, y: 1, len: 2, dir: 'h', color: '#38bdf8' },
      { x: 3, y: 0, len: 2, dir: 'v', color: '#fb7185' },
      { x: 1, y: 3, len: 3, dir: 'h', color: '#facc15' },
      { x: 4, y: 2, len: 2, dir: 'v', color: '#4ade80' },
      { x: 0, y: 4, len: 2, dir: 'v', color: '#c084fc' }
    ],
    [
      { x: 0, y: 0, len: 2, dir: 'h', color: '#facc15' },
      { x: 2, y: 0, len: 3, dir: 'v', color: '#fb7185' },
      { x: 3, y: 1, len: 2, dir: 'h', color: '#38bdf8' },
      { x: 1, y: 3, len: 3, dir: 'h', color: '#4ade80' },
      { x: 4, y: 3, len: 2, dir: 'v', color: '#c084fc' },
      { x: 0, y: 4, len: 2, dir: 'v', color: '#fb923c' }
    ],
    [
      { x: 1, y: 0, len: 2, dir: 'v', color: '#38bdf8' },
      { x: 2, y: 1, len: 3, dir: 'h', color: '#fb7185' },
      { x: 0, y: 2, len: 2, dir: 'h', color: '#facc15' },
      { x: 3, y: 2, len: 2, dir: 'v', color: '#4ade80' },
      { x: 4, y: 3, len: 2, dir: 'h', color: '#c084fc' },
      { x: 1, y: 4, len: 2, dir: 'h', color: '#fb923c' },
      { x: 0, y: 4, len: 2, dir: 'v', color: '#2dd4bf' }
    ]
  ];

  function create(container) {
    const W = 440;
    const H = 440;
    const PAD = 38;
    const CELL = (W - PAD * 2) / GRID;

    container.innerHTML = `
      <div class="canvas-wrap">
        <div class="hud-bar">
          <div class="hud-chip" id="pjStage">STAGE 1</div>
          <div class="hud-chip" id="pjLeft" style="color:#fde047;">남은 차량: 0대</div>
          <div class="hud-chip" id="pjMsg">차량을 클릭해 탈출시키세요!</div>
        </div>
        <canvas class="game-canvas" id="pjCanvas" width="${W}" height="${H}"></canvas>
      </div>
    `;

    const canvas = container.querySelector('#pjCanvas');
    const ctx = canvas.getContext('2d');
    const stageEl = container.querySelector('#pjStage');
    const leftEl = container.querySelector('#pjLeft');
    const msgEl = container.querySelector('#pjMsg');

    let stage = 1;
    let cars = [];
    let animating = [];
    let shake = 0;
    let destroyed = false;
    let rafId = null;

    function generateRandomLevel(st) {
      const colors = ['#38bdf8', '#fb7185', '#facc15', '#4ade80', '#c084fc', '#fb923c', '#2dd4bf'];
      const occ = Array.from({ length: GRID }, () => Array(GRID).fill(false));
      const res = [];
      const target = Math.min(8, 5 + Math.floor(st / 2));
      for (let tries = 0; tries < 80 && res.length < target; tries++) {
        const dir = Math.random() < 0.5 ? 'h' : 'v';
        const len = Math.random() < 0.72 ? 2 : 3;
        const x = dir === 'h' ? Math.floor(Math.random() * (GRID - len + 1)) : Math.floor(Math.random() * GRID);
        const y = dir === 'v' ? Math.floor(Math.random() * (GRID - len + 1)) : Math.floor(Math.random() * GRID);
        let free = true;
        for (let k = 0; k < len; k++) {
          const cx = dir === 'h' ? x + k : x;
          const cy = dir === 'v' ? y + k : y;
          if (occ[cy][cx]) free = false;
        }
        if (free) {
          for (let k = 0; k < len; k++) {
            occ[dir === 'v' ? y + k : y][dir === 'h' ? x + k : x] = true;
          }
          res.push({ x, y, len, dir, color: colors[res.length % colors.length] });
        }
      }
      return res;
    }

    function loadStage(st) {
      stage = st;
      const ov = container.querySelector('.stage-overlay');
      if (ov) ov.remove();
      const raw = st <= LEVELS.length ? JSON.parse(JSON.stringify(LEVELS[st - 1])) : generateRandomLevel(st);
      cars = raw.map((c, i) => ({ ...c, id: i, px: PAD + c.x * CELL, py: PAD + c.y * CELL }));
      animating = [];
      stageEl.textContent = `STAGE ${stage}`;
      leftEl.textContent = `남은 차량: ${cars.length}대`;
      msgEl.textContent = '차량을 클릭하면 앞/뒤 열린 쪽으로 탈출합니다!';
      window.Arcade.updateScore('parkingJam', stage);
    }

    function buildOcc(excludeId) {
      const occ = Array.from({ length: GRID }, () => Array(GRID).fill(false));
      for (const c of cars) {
        if (c.id === excludeId) continue;
        for (let k = 0; k < c.len; k++) {
          occ[c.dir === 'v' ? c.y + k : c.y][c.dir === 'h' ? c.x + k : c.x] = true;
        }
      }
      return occ;
    }

    function canEscapeDir(car, sign) {
      const occ = buildOcc(car.id);
      if (car.dir === 'h') {
        let x = sign > 0 ? car.x + car.len : car.x - 1;
        while (x >= 0 && x < GRID) {
          if (occ[car.y][x]) return false;
          x += sign;
        }
        return true;
      } else {
        let y = sign > 0 ? car.y + car.len : car.y - 1;
        while (y >= 0 && y < GRID) {
          if (occ[y][car.x]) return false;
          y += sign;
        }
        return true;
      }
    }

    function onClick(e) {
      const rect = canvas.getBoundingClientRect();
      const mx = ((e.clientX - rect.left) / rect.width) * W;
      const my = ((e.clientY - rect.top) / rect.height) * H;

      for (let i = 0; i < cars.length; i++) {
        const c = cars[i];
        const cw = (c.dir === 'h' ? c.len : 1) * CELL;
        const ch = (c.dir === 'v' ? c.len : 1) * CELL;
        if (mx >= c.px && mx <= c.px + cw && my >= c.py && my <= c.py + ch) {
          // Check positive or negative exit
          const posOk = canEscapeDir(c, 1);
          const negOk = canEscapeDir(c, -1);
          if (posOk || negOk) {
            const sign = posOk ? 1 : -1;
            cars.splice(i, 1);
            animating.push({
              ...c,
              vx: c.dir === 'h' ? sign * 12 : 0,
              vy: c.dir === 'v' ? sign * 12 : 0
            });
            window.SFX.good();
            leftEl.textContent = `남은 차량: ${cars.length}대`;
            msgEl.textContent = '🚗 부릉~ 차량 탈출 성공!';
            if (cars.length === 0) {
              setTimeout(() => {
                if (destroyed) return;
                window.SFX.levelUp();
                window.Arcade.updateScore('parkingJam', stage + 1);
                const ov = document.createElement('div');
                ov.className = 'stage-overlay';
                ov.innerHTML = `
                  <div class="overlay-card">
                    <h3>🅿️ STAGE ${stage} 주차장 클리어!</h3>
                    <p>모든 차량이 무사히 탈출했습니다!</p>
                    <button class="primary-btn" id="pjNext">STAGE ${stage + 1} 출발 ▶</button>
                  </div>
                `;
                container.appendChild(ov);
                ov.querySelector('#pjNext').addEventListener('click', () => loadStage(stage + 1));
              }, 350);
            }
          } else {
            shake = 8;
            window.SFX.bad();
            msgEl.textContent = '💥 앞뒤가 막혀 있습니다! 다른 차부터 빼세요.';
          }
          return;
        }
      }
    }

    function drawCar(c) {
      const w = (c.dir === 'h' ? c.len : 1) * CELL - 8;
      const h = (c.dir === 'v' ? c.len : 1) * CELL - 8;
      const x = c.px + 4;
      const y = c.py + 4;

      // 3D drop shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.roundRect(x + 4, y + 6, w, h, 10);
      ctx.fill();

      // Car body
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Roof / windshield highlight
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.beginPath();
      if (c.dir === 'h') ctx.roundRect(x + 12, y + 8, w - 24, h - 16, 6);
      else ctx.roundRect(x + 8, y + 12, w - 16, h - 24, 6);
      ctx.fill();

      // Direction arrows
      ctx.fillStyle = '#fff';
      ctx.font = '800 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(c.dir === 'h' ? '◀ ▶' : '▲▼', x + w / 2, y + h / 2);
    }

    function loop() {
      if (destroyed) return;
      ctx.save();
      if (shake > 0.3) {
        ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
        shake *= 0.82;
      }

      // Road border
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, W, H);

      // Parking lot surface
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(PAD - 4, PAD - 4, CELL * GRID + 8, CELL * GRID + 8, 12);
      ctx.fill();

      // Parking grid lines
      ctx.strokeStyle = 'rgba(255,255,255,0.1)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i <= GRID; i++) {
        ctx.beginPath();
        ctx.moveTo(PAD + i * CELL, PAD);
        ctx.lineTo(PAD + i * CELL, PAD + GRID * CELL);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(PAD, PAD + i * CELL);
        ctx.lineTo(PAD + GRID * CELL, PAD + i * CELL);
        ctx.stroke();
      }

      for (const c of cars) drawCar(c);

      for (let i = animating.length - 1; i >= 0; i--) {
        const a = animating[i];
        a.px += a.vx;
        a.py += a.vy;
        drawCar(a);
        if (a.px < -200 || a.px > W + 200 || a.py < -200 || a.py > H + 200) {
          animating.splice(i, 1);
        }
      }

      ctx.restore();
      rafId = requestAnimationFrame(loop);
    }

    canvas.addEventListener('click', onClick);
    loadStage(1);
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
