// Game 4: 블록 블라스트 (Block Blast 8x8 Combo Puzzle)
window.BlockBlastGame = (() => {
  const N = 8;
  const COLORS = ['#38bdf8', '#a855f7', '#fb7185', '#facc15', '#4ade80', '#fb923c'];
  const PIECES = [
    [[1]],
    [[1, 1]],
    [[1], [1]],
    [[1, 1, 1]],
    [[1], [1], [1]],
    [[1, 1, 1, 1]],
    [[1], [1], [1], [1]],
    [[1, 1], [1, 1]],
    [[1, 1, 1], [1, 1, 1], [1, 1, 1]],
    [[1, 0], [1, 1]],
    [[0, 1], [1, 1]],
    [[1, 1], [1, 0]],
    [[1, 1], [0, 1]],
    [[1, 1, 1], [0, 1, 0]],
    [[1, 1, 0], [0, 1, 1]],
    [[0, 1, 1], [1, 1, 0]],
    [[1, 0, 0], [1, 1, 1]],
    [[0, 0, 1], [1, 1, 1]]
  ];

  function create(container) {
    let board = Array.from({ length: N }, () => Array(N).fill(null));
    let tray = [];
    let selectedIdx = 0;
    let score = 0;
    let combo = 0;
    let hoverR = -1;
    let hoverC = -1;

    container.innerHTML = `
      <div class="bb-wrap">
        <div class="hud-bar">
          <div class="hud-chip" id="bbScore" style="color:#fde047;">점수: 0</div>
          <div class="hud-chip" id="bbCombo">콤보: 0</div>
          <div class="hud-chip" id="bbStatus">블록을 고르고 보드에 놓으세요!</div>
        </div>
        <div class="bb-board" id="bbBoard"></div>
        <div class="bb-tray" id="bbTray"></div>
      </div>
    `;

    const boardEl = container.querySelector('#bbBoard');
    const trayEl = container.querySelector('#bbTray');
    const scoreEl = container.querySelector('#bbScore');
    const comboEl = container.querySelector('#bbCombo');
    const statusEl = container.querySelector('#bbStatus');

    const cells = [];
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const div = document.createElement('div');
        div.className = 'bb-cell';
        div.dataset.r = r;
        div.dataset.c = c;
        div.addEventListener('mouseenter', () => { hoverR = r; hoverC = c; renderBoard(); });
        div.addEventListener('click', () => tryPlace(r, c));
        boardEl.appendChild(div);
        cells.push(div);
      }
    }
    boardEl.addEventListener('mouseleave', () => { hoverR = -1; hoverC = -1; renderBoard(); });

    function refillTray() {
      tray = Array.from({ length: 3 }, () => ({
        shape: PIECES[Math.floor(Math.random() * PIECES.length)],
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        used: false
      }));
      selectedIdx = 0;
      renderTray();
    }

    function canPlace(shape, r0, c0) {
      for (let r = 0; r < shape.length; r++) {
        for (let c = 0; c < shape[0].length; c++) {
          if (!shape[r][c]) continue;
          const nr = r0 + r;
          const nc = c0 + c;
          if (nr < 0 || nr >= N || nc < 0 || nc >= N) return false;
          if (board[nr][nc]) return false;
        }
      }
      return true;
    }

    function hasAnyValidMove() {
      for (const item of tray) {
        if (item.used) continue;
        for (let r = 0; r < N; r++) {
          for (let c = 0; c < N; c++) {
            if (canPlace(item.shape, r, c)) return true;
          }
        }
      }
      return false;
    }

    function tryPlace(r0, c0) {
      const item = tray[selectedIdx];
      if (!item || item.used) return;
      if (!canPlace(item.shape, r0, c0)) {
        window.SFX.bad();
        return;
      }

      let placedBlocks = 0;
      for (let r = 0; r < item.shape.length; r++) {
        for (let c = 0; c < item.shape[0].length; c++) {
          if (item.shape[r][c]) {
            board[r0 + r][c0 + c] = item.color;
            placedBlocks++;
          }
        }
      }
      item.used = true;
      score += placedBlocks * 10;
      window.SFX.hit();

      // Check full rows and columns simultaneously
      const fullRows = [];
      const fullCols = [];
      for (let r = 0; r < N; r++) {
        if (board[r].every((v) => v !== null)) fullRows.push(r);
      }
      for (let c = 0; c < N; c++) {
        let ok = true;
        for (let r = 0; r < N; r++) if (!board[r][c]) ok = false;
        if (ok) fullCols.push(c);
      }

      const lines = fullRows.length + fullCols.length;
      if (lines > 0) {
        combo++;
        const bonus = lines * 100 * combo;
        score += bonus;
        statusEl.textContent = lines >= 2 ? `💥 ${lines}줄 동시 블라스트!! (+${bonus})` : `✨ 라인 클리어! (+${bonus})`;
        window.SFX.levelUp();
        fullRows.forEach((r) => { for (let c = 0; c < N; c++) board[r][c] = null; });
        fullCols.forEach((c) => { for (let r = 0; r < N; r++) board[r][c] = null; });
      } else {
        combo = 0;
        statusEl.textContent = '배치 완료! 다음 블록을 놓으세요.';
      }

      scoreEl.textContent = `점수: ${score.toLocaleString()}`;
      comboEl.textContent = `콤보: ${combo}${combo >= 2 ? '🔥' : ''}`;
      window.Arcade.updateScore('blockBlast', score);

      if (tray.every((t) => t.used)) {
        refillTray();
      } else {
        selectedIdx = tray.findIndex((t) => !t.used);
        renderTray();
      }
      renderBoard();

      if (!hasAnyValidMove()) {
        window.SFX.boom();
        const ov = document.createElement('div');
        ov.className = 'stage-overlay';
        ov.innerHTML = `
          <div class="overlay-card">
            <h3>🧩 더 이상 놓을 곳이 없습니다!</h3>
            <p>최종 점수: <b>${score.toLocaleString()}점</b></p>
            <button class="primary-btn" id="bbRetry">다시 도전하기</button>
          </div>
        `;
        container.appendChild(ov);
        ov.querySelector('#bbRetry').addEventListener('click', () => window.Arcade.openGame('blockBlast'));
      }
    }

    function renderBoard() {
      const item = tray[selectedIdx];
      const previewSet = new Set();
      let previewValid = false;
      if (item && !item.used && hoverR >= 0 && hoverC >= 0) {
        previewValid = canPlace(item.shape, hoverR, hoverC);
        for (let r = 0; r < item.shape.length; r++) {
          for (let c = 0; c < item.shape[0].length; c++) {
            if (item.shape[r][c]) {
              const nr = hoverR + r;
              const nc = hoverC + c;
              if (nr >= 0 && nr < N && nc >= 0 && nc < N) previewSet.add(`${nr},${nc}`);
            }
          }
        }
      }

      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const el = cells[r * N + c];
          const col = board[r][c];
          el.className = 'bb-cell';
          el.style.background = col || '';
          if (col) el.classList.add('filled');
          if (previewSet.has(`${r},${c}`)) {
            el.classList.add(previewValid ? 'preview-ok' : 'preview-bad');
          }
        }
      }
    }

    function renderTray() {
      trayEl.innerHTML = '';
      tray.forEach((item, idx) => {
        const btn = document.createElement('div');
        btn.className = `bb-piece ${idx === selectedIdx ? 'selected' : ''} ${item.used ? 'used' : ''}`;
        btn.style.gridTemplateColumns = `repeat(${item.shape[0].length}, 20px)`;
        for (let r = 0; r < item.shape.length; r++) {
          for (let c = 0; c < item.shape[0].length; c++) {
            const cell = document.createElement('div');
            cell.className = item.shape[r][c] ? 'bb-mini on' : 'bb-mini';
            if (item.shape[r][c]) cell.style.background = item.color;
            btn.appendChild(cell);
          }
        }
        btn.addEventListener('click', () => {
          if (item.used) return;
          selectedIdx = idx;
          window.SFX.shoot();
          renderTray();
          renderBoard();
        });
        trayEl.appendChild(btn);
      });
    }

    refillTray();
    renderBoard();

    return {
      destroy() { container.innerHTML = ''; }
    };
  }

  return { create };
})();
