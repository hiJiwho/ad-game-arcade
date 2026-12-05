// Game 9: 컬러 워터 소트 PRO (Water Sort — +1 Empty Tube Booster, Completed Tube Glow, Pour SFX)
window.WaterSortGame = (() => {
  const LIQUID_COLORS = ['#38bdf8', '#f43f5e', '#facc15', '#4ade80', '#c084fc', '#fb923c', '#2dd4bf'];
  const CAP = 4;

  function create(container) {
    let stage = 1;
    let tubes = [];
    let selected = -1;
    let moves = 0;
    let history = [];
    let bonusUsed = false;

    function generateStage(st) {
      stage = st;
      moves = 0;
      selected = -1;
      history = [];
      bonusUsed = false;
      const colorCount = Math.min(LIQUID_COLORS.length, 3 + Math.min(4, Math.floor((st + 1) / 2)));
      const pool = [];
      for (let c = 0; c < colorCount; c++) for (let k = 0; k < CAP; k++) pool.push(c);
      for (let attempt = 0; attempt < 12; attempt++) {
        for (let i = pool.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [pool[i], pool[j]] = [pool[j], pool[i]];
        }
        tubes = [];
        for (let t = 0; t < colorCount; t++) tubes.push(pool.slice(t * CAP, (t + 1) * CAP));
        tubes.push([], []);
        if (!isSolved()) break;
      }
      window.Arcade.updateScore('waterSort', stage);
      render();
    }

    function isTubeDone(t) { return t.length === CAP && t.every((c) => c === t[0]); }
    function isSolved() { return tubes.every((t) => t.length === 0 || isTubeDone(t)); }

    function onTubeClick(idx) {
      if (selected === -1) {
        if (tubes[idx].length === 0) return;
        selected = idx;
        window.SFX.click();
        render();
        return;
      }
      if (selected === idx) { selected = -1; render(); return; }

      const src = tubes[selected];
      const dst = tubes[idx];
      const top = src[src.length - 1];

      if (dst.length < CAP && (dst.length === 0 || dst[dst.length - 1] === top)) {
        history.push(JSON.stringify(tubes));
        while (src.length > 0 && dst.length < CAP && src[src.length - 1] === top) dst.push(src.pop());
        moves++;
        selected = -1;
        if (isTubeDone(dst)) window.SFX.combo(4);
        else window.SFX.pour();
        render();

        if (isSolved()) {
          window.SFX.levelUp();
          window.Arcade.updateScore('waterSort', stage + 1);
          const ov = document.createElement('div');
          ov.className = 'stage-overlay';
          ov.innerHTML = `<div class="overlay-card"><h3>🧪 STAGE ${stage} 완벽 분류!</h3><p>총 <b>${moves}회</b> 부어서 모든 용액을 정리했습니다!</p><button class="primary-btn" id="wsNext">STAGE ${stage + 1} 출발 ▶</button></div>`;
          container.appendChild(ov);
          ov.querySelector('#wsNext').addEventListener('click', () => generateStage(stage + 1));
        }
      } else {
        window.SFX.bad();
        selected = -1;
        render();
      }
    }

    function render() {
      const html = tubes
        .map((stack, i) => {
          const layers = stack.map((c) => `<div class="ws-layer" style="background:${LIQUID_COLORS[c]};"></div>`).join('');
          const doneCls = isTubeDone(stack) ? 'done' : '';
          return `<div class="ws-tube ${selected === i ? 'selected' : ''} ${doneCls}" data-t="${i}">${layers}</div>`;
        })
        .join('');

      container.innerHTML = `
        <div class="canvas-wrap">
          <div class="hud-bar">
            <div class="hud-chip">STAGE ${stage}</div>
            <div class="hud-chip" style="color:#fde047;">이동: ${moves}회</div>
            <button class="small-btn" id="wsUndo" ${history.length === 0 ? 'disabled' : ''}>↩️ 되돌리기</button>
            <button class="small-btn" id="wsAddTube" ${bonusUsed ? 'disabled' : ''}>➕ 빈 시험관</button>
            <button class="small-btn" id="wsReset">🔄 리셋</button>
          </div>
          <div class="ws-arena">${html}</div>
        </div>
      `;

      container.querySelectorAll('.ws-tube').forEach((el) => {
        el.addEventListener('click', () => onTubeClick(Number(el.dataset.t)));
      });
      container.querySelector('#wsUndo').addEventListener('click', () => {
        if (history.length > 0) { tubes = JSON.parse(history.pop()); selected = -1; window.SFX.click(); render(); }
      });
      container.querySelector('#wsAddTube').addEventListener('click', () => {
        if (!bonusUsed) { bonusUsed = true; tubes.push([]); window.SFX.good(); render(); }
      });
      container.querySelector('#wsReset').addEventListener('click', () => generateStage(stage));
    }

    generateStage(1);
    return { destroy() { container.innerHTML = ''; } };
  }

  return { create };
})();
