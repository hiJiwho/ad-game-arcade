// Game 3: 모래 블록 (Sandtris — Cellular Automata Falling Sand Tetris)
window.SandBlocksGame = (() => {
  const COLS = 80;
  const ROWS = 128;
  const SCALE = 4; // 320 x 512 canvas
  const CELL_GRAIN = 8; // Each tetromino block is 8x8 sand grains

  const PALETTE = [
    null,
    ['#facc15', '#eab308', '#fde047'], // 1: Gold sand
    ['#38bdf8', '#0ea5e9', '#7dd3fc'], // 2: Sky sand
    ['#fb7185', '#f43f5e', '#fda4af'], // 3: Coral sand
    ['#4ade80', '#22c55e', '#86efac']  // 4: Mint sand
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
    const h = mat.length;
    const w = mat[0].length;
    const res = Array.from({ length: w }, () => Array(h).fill(0));
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        res[c][h - 1 - r] = mat[r][c];
      }
    }
    return res;
  }

  function create(container) {
    container.innerHTML = `
      <div class="canvas-wrap">
        <div class="hud-bar">
          <div class="hud-chip" id="sbScore" style="color:#fde047;">점수: 0</div>
          <div class="hud-chip" id="sbCombo">콤보: 0</div>
          <div class="hud-chip" id="sbNext">다음 색: ●</div>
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

    const canvas = container.querySelector('#sbCanvas');
    const ctx = canvas.getContext('2d');
    const scoreEl = container.querySelector('#sbScore');
    const comboEl = container.querySelector('#sbCombo');
    const nextEl = container.querySelector('#sbNext');

    // Grid stores color index (0 = empty, 1..4 = sand color)
    const grid = new Uint8Array(COLS * ROWS);
    // Shade index (0..2) for realistic sparkling sand texture
    const shade = new Uint8Array(COLS * ROWS);

    let score = 0;
    let combo = 0;
    let state = 'playing'; // playing | clearing | gameover
    let clearMask = null;
    let clearFlash = 0;
    let nextColor = 1 + Math.floor(Math.random() * 4);
    let piece = null;
    let frame = 0;
    let destroyed = false;
    let rafId = null;
    const keys = {};

    const idx = (x, y) => y * COLS + x;

    function spawnPiece() {
      const shape = SHAPES[Math.floor(Math.random() * SHAPES.length)];
      const color = nextColor;
      nextColor = 1 + Math.floor(Math.random() * 4);
      nextEl.innerHTML = `다음 색: <span style="color:${PALETTE[nextColor][0]};font-size:1.1rem;">●</span>`;
      const pw = shape[0].length * CELL_GRAIN;
      const startX = Math.floor((COLS - pw) / 2);
      piece = { shape, color, x: startX, y: 0 };
      if (!canPlace(piece.shape, piece.x, piece.y)) {
        triggerGameOver();
      }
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
      let moved = false;
      for (let y = ROWS - 2; y >= 0; y--) {
        const leftToRight = (y + frame) % 2 === 0;
        for (let i = 0; i < COLS; i++) {
          const x = leftToRight ? i : COLS - 1 - i;
          const id = idx(x, y);
          const col = grid[id];
          if (col === 0) continue;

          const below = idx(x, y + 1);
          if (grid[below] === 0) {
            grid[below] = col;
            shade[below] = shade[id];
            grid[id] = 0;
            moved = true;
          } else {
            const dir = Math.random() < 0.5 ? -1 : 1;
            const x1 = x + dir;
            const x2 = x - dir;
            if (x1 >= 0 && x1 < COLS && grid[idx(x1, y + 1)] === 0) {
              const dst = idx(x1, y + 1);
              grid[dst] = col;
              shade[dst] = shade[id];
              grid[id] = 0;
              moved = true;
            } else if (x2 >= 0 && x2 < COLS && grid[idx(x2, y + 1)] === 0) {
              const dst = idx(x2, y + 1);
              grid[dst] = col;
              shade[dst] = shade[id];
              grid[id] = 0;
              moved = true;
            }
          }
        }
      }
      return moved;
    }

    function checkSpanningClear() {
      // BFS from all left-edge cells (x=0) for each color; if any component touches x=COLS-1, clear it!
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

        if (touchedRight) {
          for (const cell of queue) toClear.push(cell);
        }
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
        window.SFX.levelUp();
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
      ov.innerHTML = `
        <div class="overlay-card">
          <h3>🏖️ 모래가 꼭대기까지 찼습니다!</h3>
          <p>최종 점수: <b>${score.toLocaleString()}점</b></p>
          <button class="primary-btn" id="sbRetry">다시 플레이</button>
        </div>
      `;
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
      if (canPlace(rot, piece.x, piece.y)) {
        piece.shape = rot;
        window.SFX.shoot();
      } else if (canPlace(rot, piece.x - CELL_GRAIN, piece.y)) {
        piece.x -= CELL_GRAIN;
        piece.shape = rot;
        window.SFX.shoot();
      } else if (canPlace(rot, piece.x + CELL_GRAIN, piece.y)) {
        piece.x += CELL_GRAIN;
        piece.shape = rot;
        window.SFX.shoot();
      }
    }

    function hardDrop() {
      if (state !== 'playing' || !piece) return;
      while (canPlace(piece.shape, piece.x, piece.y + 1)) piece.y++;
      solidifyPiece();
    }

    function update() {
      frame++;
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

      // Run 2 sand physics ticks per frame for buttery-smooth flow
      stepSandPhysics();
      stepSandPhysics();

      if (frame % 10 === 0) {
        if (checkSpanningClear()) return;
      }

      if (!piece) {
        spawnPiece();
        return;
      }

      if (frame % 3 === 0) {
        if (keys.ArrowLeft || keys.a) movePiece(-2);
        if (keys.ArrowRight || keys.d) movePiece(2);
      }

      const fallStep = (keys.ArrowDown || keys.s) ? 2 : 1;
      if (frame % 2 === 0) {
        for (let s = 0; s < fallStep; s++) {
          if (canPlace(piece.shape, piece.x, piece.y + 1)) {
            piece.y += 1;
          } else {
            solidifyPiece();
            break;
          }
        }
      }
    }

    function draw() {
      ctx.fillStyle = '#0c1226';
      ctx.fillRect(0, 0, COLS * SCALE, ROWS * SCALE);

      // Danger top line
      ctx.fillStyle = 'rgba(244, 63, 94, 0.25)';
      ctx.fillRect(0, CELL_GRAIN * 2 * SCALE, COLS * SCALE, 2);

      // Draw settled sand
      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          const id = idx(x, y);
          const col = grid[id];
          if (col === 0) continue;
          ctx.fillStyle = PALETTE[col][shade[id]];
          ctx.fillRect(x * SCALE, y * SCALE, SCALE, SCALE);
        }
      }

      // Flash clearing vein
      if (state === 'clearing' && clearMask) {
        ctx.fillStyle = clearFlash % 4 < 2 ? '#ffffff' : '#fde047';
        for (const c of clearMask) {
          const cx = c % COLS;
          const cy = (c - cx) / COLS;
          ctx.fillRect(cx * SCALE, cy * SCALE, SCALE, SCALE);
        }
      }

      // Draw active falling piece
      if (piece) {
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
