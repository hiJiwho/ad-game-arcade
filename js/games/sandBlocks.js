// Game 6: 모래 블록 PRO (Sandtris — Ghost Drop Guide, Sparkling Clear Particles, Combo Banners)
window.SandBlocksGame = (() => {
  const COLS = 80;
  const ROWS = 128;
  const SCALE = 4;
  const CELL_GRAIN = 8;

  const PALETTE = [
    null,
    ['#facc15', '#eab308', '#fde047'],
    ['#38bdf8', '#0ea5e9', '#7dd3fc'],
    ['#fb7185', '#f43f5e', '#fda4af'],
    ['#4ade80', '#22c55e', '#86efac']
  ];

  const SHAPES = [
    [[1, 1, 1, 1]],
    [[1, 1], [1, 1]],
    [[0, 1, 0], [1, 1, 1]],
    [[1, 0, 0], [1, 1, 1]],
    [[0, 0, 1], [1, 1, 1]],
    [[1, 1, 0], [0, 1, 1]],
    [[0, 1, 1], [1, 1, 0]]
  ];

  function rotateMatrix(mat) {
    const h = mat.length, w = mat[0].length;
    const res = Array.from({ length: w }, () => Array(h).fill(0));
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) res[c][h - 1 - r] = mat[r][c];
    return res;
  }

  function create(container) {
    container.innerHTML = `
      <div class="canvas-wrap" id="sbWrap" style="position:relative;">
        <div class="hud-bar">
          <div class="hud-chip" id="sbScore" style="color:#fde047;">점수: 0</div>
          <div class="hud-chip" id="sbCombo">콤보: 0</div>
          <div class="hud-chip" id="sbNext">다음: ●</div>
        </div>
        <canvas class="game-canvas" id="sbCanvas" width="${COLS * SCALE}" height="${ROWS * SCALE}"></canvas>
        <div class="ctrl-row">
          <button class="small-btn" id="sbLeft">◀ 왼쪽</button>
          <button class="small-btn" id="sbRot">↻ 회전</button>
          <button class="small-btn" id="sbRight">오른쪽 ▶</button>
          <button class="small-btn" id="sbDrop">⬇ 급강하</button>
        </div>
      </div>
    `;

    const wrapEl = container.querySelector('#sbWrap');
    const canvas = container.querySelector('#sbCanvas');
    const ctx = canvas.getContext('2d');
    const scoreEl = container.querySelector('#sbScore');
    const comboEl = container.querySelector('#sbCombo');
    const nextEl = container.querySelector('#sbNext');

    const grid = new Uint8Array(COLS * ROWS);
    const shade = new Uint8Array(COLS * ROWS);

    let score = 0;
    let combo = 0;
    let state = 'playing';
    let clearMask = null;
    let clearFlash = 0;
    let sparkles = [];
    let nextColor = 1 + Math.floor(Math.random() * (score >= 3000 ? 4 : 3));
    let piece = null;
    let frame = 0;
    let destroyed = false;
    let rafId = null;
    const keys = {};

    const idx = (x, y) => y * COLS + x;

    function spawnPiece() {
      const shape = SHAPES[Math.floor(Math.random() * SHAPES.length)];
      const color = nextColor;
      nextColor = 1 + Math.floor(Math.random() * (score >= 3000 ? 4 : 3));
      nextEl.innerHTML = `다음 색: <span style="color:${PALETTE[nextColor][0]};font-size:1.15rem;">●</span>`;
      const pw = shape[0].length * CELL_GRAIN;
      piece = { shape, color, x: Math.floor((COLS - pw) / 2), y: 0 };
      if (!canPlace(piece.shape, piece.x, piece.y)) triggerGameOver();
    }

    function canPlace(shape, px, py) {
      for (let r = 0; r < shape.length; r++) {
        for (let c = 0; c < shape[0].length; c++) {
          if (!shape[r][c]) continue;
          for (let dy = 0; dy < CELL_GRAIN; dy++) {
            for (let dx = 0; dx < CELL_GRAIN; dx++) {
              const gx = px + c * CELL_GRAIN + dx;
              const gy = py + r * CELL_GRAIN + dy;
              if (gx < 0 || gx >= COLS || gy >= ROWS) return false;
              if (gy >= 0 && grid[idx(gx, gy)] !== 0) return false;
            }
          }
        }
      }
      return true;
    }

    function getGhostY() {
      if (!piece) return 0;
      let gy = piece.y;
      while (canPlace(piece.shape, piece.x, gy + 2)) gy += 2;
      while (canPlace(piece.shape, piece.x, gy + 1)) gy += 1;
      return gy;
    }

    function solidifyPiece() {
      if (!piece) return;
      for (let r = 0; r < piece.shape.length; r++) {
        for (let c = 0; c < piece.shape[0].length; c++) {
          if (!piece.shape[r][c]) continue;
          for (let dy = 0; dy < CELL_GRAIN; dy++) {
            for (let dx = 0; dx < CELL_GRAIN; dx++) {
              const gx = piece.x + c * CELL_GRAIN + dx;
              const gy = piece.y + r * CELL_GRAIN + dy;
              if (gx >= 0 && gx < COLS && gy >= 0 && gy < ROWS) {
                grid[idx(gx, gy)] = piece.color;
                shade[idx(gx, gy)] = Math.floor(Math.random() * 3);
              }
            }
          }
        }
      }
      window.SFX.hit();
      piece = null;
      combo = 0;
    }

    function stepSandPhysics() {
      for (let y = ROWS - 2; y >= 0; y--) {
        const leftToRight = (y + frame) % 2 === 0;
        for (let i = 0; i < COLS; i++) {
          const x = leftToRight ? i : COLS - 1 - i;
          const id = idx(x, y);
          const col = grid[id];
          if (col === 0) continue;
          const below = idx(x, y + 1);
          if (grid[below] === 0) {
            grid[below] = col; shade[below] = shade[id]; grid[id] = 0;
          } else {
            const dir = Math.random() < 0.5 ? -1 : 1;
            const x1 = x + dir, x2 = x - dir;
            if (x1 >= 0 && x1 < COLS && grid[idx(x1, y + 1)] === 0) {
              const dst = idx(x1, y + 1);
              grid[dst] = col; shade[dst] = shade[id]; grid[id] = 0;
            } else if (x2 >= 0 && x2 < COLS && grid[idx(x2, y + 1)] === 0) {
              const dst = idx(x2, y + 1);
              grid[dst] = col; shade[dst] = shade[id]; grid[id] = 0;
            }
          }
        }
      }
    }

    function checkSpanningClear() {
      const visited = new Uint8Array(COLS * ROWS);
      const toClear = [];
      for (let y = 0; y < ROWS; y++) {
        const startId = idx(0, y);
        const col = grid[startId];
        if (col === 0 || visited[startId]) continue;
        const queue = [startId];
        visited[startId] = 1;
        let touchedRight = false;
        let head = 0;
        while (head < queue.length) {
          const cur = queue[head++];
          const cx = cur % COLS;
          const cy = (cur - cx) / COLS;
          if (cx === COLS - 1) touchedRight = true;
          const neighbors = [
            cx > 0 ? cur - 1 : -1,
            cx < COLS - 1 ? cur + 1 : -1,
            cy > 0 ? cur - COLS : -1,
            cy < ROWS - 1 ? cur + COLS : -1
          ];
          for (const n of neighbors) {
            if (n >= 0 && !visited[n] && grid[n] === col) {
              visited[n] = 1;
              queue.push(n);
            }
          }
        }
        if (touchedRight) for (const cell of queue) toClear.push(cell);
      }

      if (toClear.length > 0) {
        clearMask = toClear;
        clearFlash = 16;
        state = 'clearing';
        combo++;
        const pts = toClear.length * combo;
        score += pts;
        scoreEl.textContent = `점수: ${score.toLocaleString()}`;
        comboEl.textContent = `콤보: ${combo}🔥`;
        window.Arcade.updateScore('sandBlocks', score);
        window.SFX.combo(combo + 1);
        window.Juice.banner(wrapEl, `🏖️ 모래 폭파! +${pts.toLocaleString()}`, '#fde047');

        // Spawn sparkling particles along cleared vein
        for (let i = 0; i < toClear.length; i += Math.max(1, Math.floor(toClear.length / 36))) {
          const c = toClear[i];
          const cx = (c % COLS) * SCALE;
          const cy = Math.floor(c / COLS) * SCALE;
          sparkles.push({ x: cx, y: cy, vx: (Math.random() - 0.5) * 4, vy: -1 - Math.random() * 3, life: 28 });
        }
        return true;
      }
      return false;
    }

    function triggerGameOver() {
      state = 'gameover';
      window.SFX.boom();
      window.Arcade.updateScore('sandBlocks', score);
      const ov = document.createElement('div');
      ov.className = 'stage-overlay';
      ov.innerHTML = `<div class="overlay-card"><h3>🏖️ 모래가 꼭대기까지 찼습니다!</h3><p>최종 점수: <b>${score.toLocaleString()}점</b></p><button class="primary-btn" id="sbRetry">다시 플레이</button></div>`;
      container.appendChild(ov);
      ov.querySelector('#sbRetry').addEventListener('click', () => window.Arcade.openGame('sandBlocks'));
    }

    function movePiece(dx) {
      if (state !== 'playing' || !piece) return;
      if (canPlace(piece.shape, piece.x + dx, piece.y)) piece.x += dx;
    }

    function rotateCurrent() {
      if (state !== 'playing' || !piece) return;
      const rot = rotateMatrix(piece.shape);
      if (canPlace(rot, piece.x, piece.y)) { piece.shape = rot; window.SFX.click(); }
      else if (canPlace(rot, piece.x - CELL_GRAIN, piece.y)) { piece.x -= CELL_GRAIN; piece.shape = rot; window.SFX.click(); }
      else if (canPlace(rot, piece.x + CELL_GRAIN, piece.y)) { piece.x += CELL_GRAIN; piece.shape = rot; window.SFX.click(); }
    }

    function hardDrop() {
      if (state !== 'playing' || !piece) return;
      piece.y = getGhostY();
      solidifyPiece();
    }

    function update() {
      frame++;
      for (let i = sparkles.length - 1; i >= 0; i--) {
        const s = sparkles[i];
        s.x += s.vx; s.y += s.vy; s.vy += 0.14; s.life--;
        if (s.life <= 0) sparkles.splice(i, 1);
      }
      if (state === 'gameover') return;
      if (state === 'clearing') {
        clearFlash--;
        if (clearFlash <= 0 && clearMask) {
          for (const c of clearMask) grid[c] = 0;
          clearMask = null;
          state = 'playing';
        }
        return;
      }

      stepSandPhysics();
      stepSandPhysics();
      if (frame % 10 === 0 && checkSpanningClear()) return;
      if (!piece) { spawnPiece(); return; }

      if (frame % 3 === 0) {
        if (keys.ArrowLeft || keys.a) movePiece(-2);
        if (keys.ArrowRight || keys.d) movePiece(2);
      }

      const fallStep = (keys.ArrowDown || keys.s) ? 3 : 1;
      if (frame % 1 === 0) {
        for (let s = 0; s < fallStep; s++) {
          if (canPlace(piece.shape, piece.x, piece.y + 1)) piece.y += 1;
          else { solidifyPiece(); break; }
        }
      }
    }

    function draw() {
      ctx.fillStyle = '#0c1226';
      ctx.fillRect(0, 0, COLS * SCALE, ROWS * SCALE);
      ctx.fillStyle = 'rgba(244, 63, 94, 0.28)';
      ctx.fillRect(0, CELL_GRAIN * 2 * SCALE, COLS * SCALE, 2);

      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          const id = idx(x, y);
          const col = grid[id];
          if (col === 0) continue;
          ctx.fillStyle = PALETTE[col][shade[id]];
          ctx.fillRect(x * SCALE, y * SCALE, SCALE, SCALE);
        }
      }

      if (state === 'clearing' && clearMask) {
        ctx.fillStyle = clearFlash % 4 < 2 ? '#ffffff' : '#fde047';
        for (const c of clearMask) {
          ctx.fillRect((c % COLS) * SCALE, Math.floor(c / COLS) * SCALE, SCALE, SCALE);
        }
      }

      if (piece) {
        const gy = getGhostY();
        ctx.globalAlpha = 0.22;
        ctx.fillStyle = PALETTE[piece.color][0];
        for (let r = 0; r < piece.shape.length; r++) {
          for (let c = 0; c < piece.shape[0].length; c++) {
            if (!piece.shape[r][c]) continue;
            ctx.fillRect((piece.x + c * CELL_GRAIN) * SCALE, (gy + r * CELL_GRAIN) * SCALE, CELL_GRAIN * SCALE, CELL_GRAIN * SCALE);
          }
        }
        ctx.globalAlpha = 1;

        const baseColor = PALETTE[piece.color][0];
        const hiColor = PALETTE[piece.color][2];
        for (let r = 0; r < piece.shape.length; r++) {
          for (let c = 0; c < piece.shape[0].length; c++) {
            if (!piece.shape[r][c]) continue;
            const px = (piece.x + c * CELL_GRAIN) * SCALE;
            const py = (piece.y + r * CELL_GRAIN) * SCALE;
            const sz = CELL_GRAIN * SCALE;
            ctx.fillStyle = baseColor;
            ctx.fillRect(px, py, sz, sz);
            ctx.strokeStyle = hiColor;
            ctx.lineWidth = 2;
            ctx.strokeRect(px + 1, py + 1, sz - 2, sz - 2);
          }
        }
      }

      for (const s of sparkles) {
        ctx.globalAlpha = Math.max(0, s.life / 28);
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(s.x, s.y, 3.2, 0, Math.PI * 2);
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

    const onKD = (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', ' '].includes(e.key)) e.preventDefault();
      keys[e.key] = true;
      if (e.key === 'ArrowUp' || e.key === 'w') rotateCurrent();
      if (e.key === ' ') hardDrop();
    };
    const onKU = (e) => { keys[e.key] = false; };

    container.querySelector('#sbLeft').addEventListener('click', () => movePiece(-CELL_GRAIN));
    container.querySelector('#sbRight').addEventListener('click', () => movePiece(CELL_GRAIN));
    container.querySelector('#sbRot').addEventListener('click', rotateCurrent);
    container.querySelector('#sbDrop').addEventListener('click', hardDrop);
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);

    spawnPiece();
    loop();

    return {
      destroy() {
        destroyed = true;
        if (rafId) cancelAnimationFrame(rafId);
        window.removeEventListener('keydown', onKD);
        window.removeEventListener('keyup', onKU);
      }
    };
  }

  return { create };
})();
