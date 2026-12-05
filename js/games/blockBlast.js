// Game 7: 블록 블라스트 PRO (Block Blast — True Drag-and-Drop, Gold Line-Clear Preview, Praise Banners)
window.BlockBlastGame = (() => {
  const N = 8;
  const COLORS = ['#38bdf8', '#a855f7', '#fb7185', '#facc15', '#4ade80', '#fb923c'];
  const PRAISE = ['', 'NICE!', 'GREAT!!', 'EXCELLENT!!', 'UNBELIEVABLE!! 🔥'];
  const PIECES = [
    [[1]], [[1, 1]], [[1], [1]], [[1, 1, 1]], [[1], [1], [1]],
    [[1, 1, 1, 1]], [[1], [1], [1], [1]], [[1, 1], [1, 1]],
    [[1, 1, 1], [1, 1, 1], [1, 1, 1]],
    [[1, 0], [1, 1]], [[0, 1], [1, 1]], [[1, 1], [1, 0]], [[1, 1], [0, 1]],
    [[1, 1, 1], [0, 1, 0]], [[1, 1, 0], [0, 1, 1]], [[0, 1, 1], [1, 1, 0]],
    [[1, 0, 0], [1, 1, 1]], [[0, 0, 1], [1, 1, 1]]
  ];

  function create(container) {
    let board = Array.from({ length: N }, () => Array(N).fill(null));
    let tray = [];
    let selectedIdx = 0;
    let score = 0;
    let combo = 0;
    let hoverR = -1;
    let hoverC = -1;
    let draggingIdx = -1;
    let ghostEl = null;

    container.innerHTML = `
      <div class="bb-wrap" id="bbWrap" style="position:relative;">
        <div class="hud-bar">
          <div class="hud-chip" id="bbScore" style="color:#fde047;">점수: 0</div>
          <div class="hud-chip" id="bbCombo">콤보: 0</div>
          <div class="hud-chip" id="bbStatus">드래그하거나 클릭해서 배치하세요!</div>
        </div>
        <div class="bb-board" id="bbBoard"></div>
        <div class="bb-tray" id="bbTray"></div>
      </div>
    `;

    const wrapEl = container.querySelector('#bbWrap');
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
        div.addEventListener('mouseenter', () => {
          if (draggingIdx === -1) { hoverR = r; hoverC = c; renderBoard(); }
        });
        div.addEventListener('click', () => tryPlace(selectedIdx, r, c));
        boardEl.appendChild(div);
        cells.push(div);
      }
    }
    boardEl.addEventListener('mouseleave', () => {
      if (draggingIdx === -1) { hoverR = -1; hoverC = -1; renderBoard(); }
    });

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

    function getWouldClearLines(shape, r0, c0) {
      const clearRows = new Set();
      const clearCols = new Set();
      for (let r = 0; r < N; r++) {
        let full = true;
        for (let c = 0; c < N; c++) {
          const placed = r >= r0 && r < r0 + shape.length && c >= c0 && c < c0 + shape[0].length && shape[r - r0][c - c0];
          if (!board[r][c] && !placed) { full = false; break; }
        }
        if (full) clearRows.add(r);
      }
      for (let c = 0; c < N; c++) {
        let full = true;
        for (let r = 0; r < N; r++) {
          const placed = r >= r0 && r < r0 + shape.length && c >= c0 && c < c0 + shape[0].length && shape[r - r0][c - c0];
          if (!board[r][c] && !placed) { full = false; break; }
        }
        if (full) clearCols.add(c);
      }
      return { clearRows, clearCols };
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

    function tryPlace(pieceIdx, r0, c0) {
      const item = tray[pieceIdx];
      if (!item || item.used) return false;
      if (!canPlace(item.shape, r0, c0)) {
        window.SFX.bad();
        return false;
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

      const fullRows = [];
      const fullCols = [];
      for (let r = 0; r < N; r++) if (board[r].every((v) => v !== null)) fullRows.push(r);
      for (let c = 0; c < N; c++) {
        let ok = true;
        for (let r = 0; r < N; r++) if (!board[r][c]) ok = false;
        if (ok) fullCols.push(c);
      }

      const lines = fullRows.length + fullCols.length;
      if (lines > 0) {
        combo++;
        const bonus = lines * 120 * combo;
        score += bonus;
        const praise = PRAISE[Math.min(PRAISE.length - 1, Math.max(lines, combo))];
        statusEl.textContent = `💥 ${lines}줄 동시 클리어! (+${bonus})`;
        window.SFX.combo(combo + lines - 1);
        window.Juice.banner(wrapEl, `${praise} COMBO ×${combo}`, '#fde047');
        window.Juice.flash(boardEl, 'rgba(250,204,21,0.35)');
        fullRows.forEach((r) => { for (let c = 0; c < N; c++) board[r][c] = null; });
        fullCols.forEach((c) => { for (let r = 0; r < N; r++) board[r][c] = null; });
      } else {
        combo = 0;
        statusEl.textContent = '배치 완료! 다음 블록을 놓으세요.';
      }

      scoreEl.textContent = `점수: ${score.toLocaleString()}`;
      comboEl.textContent = `콤보: ${combo}${combo >= 2 ? '🔥' : ''}`;
      window.Arcade.updateScore('blockBlast', score);

      if (tray.every((t) => t.used)) refillTray();
      else {
        selectedIdx = tray.findIndex((t) => !t.used);
        renderTray();
      }
      hoverR = -1; hoverC = -1;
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
      return true;
    }

    function renderBoard() {
      const activeIdx = draggingIdx !== -1 ? draggingIdx : selectedIdx;
      const item = tray[activeIdx];
      const previewSet = new Set();
      let previewValid = false;
      let clearRows = new Set();
      let clearCols = new Set();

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
        if (previewValid) {
          const res = getWouldClearLines(item.shape, hoverR, hoverC);
          clearRows = res.clearRows;
          clearCols = res.clearCols;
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
          if (clearRows.has(r) || clearCols.has(c)) {
            el.classList.add('preview-clear');
          }
        }
      }
    }

    function getCellFromClient(clientX, clientY, shape) {
      const rect = boardEl.getBoundingClientRect();
      const pad = 10;
      const cellW = (rect.width - pad * 2) / N;
      const cellH = (rect.height - pad * 2) / N;
      const cx = clientX - rect.left - pad;
      const cy = clientY - rect.top - pad - 18;
      if (cx < -cellW || cy < -cellH || cx > rect.width || cy > rect.height) return null;
      const r = Math.round(cy / cellH - shape.length / 2 + 0.5);
      const c = Math.round(cx / cellW - shape[0].length / 2 + 0.5);
      return { r, c };
    }

    function startDrag(idx, e) {
      const item = tray[idx];
      if (!item || item.used) return;
      selectedIdx = idx;
      draggingIdx = idx;
      window.SFX.click();
      renderTray();

      ghostEl = document.createElement('div');
      ghostEl.className = 'bb-drag-ghost';
      ghostEl.style.gridTemplateColumns = `repeat(${item.shape[0].length}, 26px)`;
      for (let r = 0; r < item.shape.length; r++) {
        for (let c = 0; c < item.shape[0].length; c++) {
          const sq = document.createElement('div');
          sq.style.width = '26px';
          sq.style.height = '26px';
          sq.style.borderRadius = '6px';
          if (item.shape[r][c]) {
            sq.style.background = item.color;
            sq.style.boxShadow = 'inset 0 2px 0 rgba(255,255,255,0.4)';
          }
          ghostEl.appendChild(sq);
        }
      }
      document.body.appendChild(ghostEl);
      moveDrag(e);
    }

    function moveDrag(e) {
      if (draggingIdx === -1 || !ghostEl) return;
      const cx = e.touches ? e.touches[0].clientX : e.clientX;
      const cy = e.touches ? e.touches[0].clientY : e.clientY;
      ghostEl.style.left = `${cx}px`;
      ghostEl.style.top = `${cy}px`;
      const pos = getCellFromClient(cx, cy, tray[draggingIdx].shape);
      if (pos) { hoverR = pos.r; hoverC = pos.c; }
      else { hoverR = -1; hoverC = -1; }
      renderBoard();
    }

    function endDrag() {
      if (draggingIdx === -1) return;
      const idx = draggingIdx;
      draggingIdx = -1;
      if (ghostEl) { ghostEl.remove(); ghostEl = null; }
      if (hoverR >= 0 && hoverC >= 0) {
        tryPlace(idx, hoverR, hoverC);
      } else {
        renderBoard();
      }
    }

    window.addEventListener('mousemove', moveDrag);
    window.addEventListener('mouseup', endDrag);
    window.addEventListener('touchmove', moveDrag, { passive: true });
    window.addEventListener('touchend', endDrag);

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
        btn.addEventListener('mousedown', (e) => startDrag(idx, e));
        btn.addEventListener('touchstart', (e) => startDrag(idx, e), { passive: true });
        trayEl.appendChild(btn);
      });
    }

    // Seed a fun half-filled starter pattern so players can score combos right away!
    for (let c = 0; c < N; c++) {
      if (c !== 3 && c !== 4) board[6][c] = COLORS[c % COLORS.length];
      if (c < 5) board[7][c] = COLORS[(c + 2) % COLORS.length];
    }
    refillTray();
    renderBoard();

    return {
      destroy() {
        if (ghostEl) ghostEl.remove();
        window.removeEventListener('mousemove', moveDrag);
        window.removeEventListener('mouseup', endDrag);
        window.removeEventListener('touchmove', moveDrag);
        window.removeEventListener('touchend', endDrag);
        container.innerHTML = '';
      }
    };
  }

  return { create };
})();
