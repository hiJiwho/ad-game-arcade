// Game 11: 너트 컬러 정렬 PRO (Nut Sort — +1 Extra Bolt Booster, Completed Sparkle)
window.ScrewSortGame = (() => {
  const NUT_COLORS = ['#f43f5e', '#38bdf8', '#facc15', '#4ade80', '#c084fc', '#fb923c'];
  const CAP = 4;

  function create(container) {
    let stage = 1;
    let bolts = [];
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
      const colorCount = Math.min(NUT_COLORS.length, 2 + Math.min(4, Math.ceil(st / 2)));
      const pool = [];
      for (let c = 0; c < colorCount; c++) for (let k = 0; k < CAP; k++) pool.push(c);
      for (let attempt = 0; attempt < 10; attempt++) {
        for (let i = pool.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [pool[i], pool[j]] = [pool[j], pool[i]];
        }
        bolts = [];
        for (let b = 0; b < colorCount; b++) bolts.push(pool.slice(b * CAP, (b + 1) * CAP));
        bolts.push([], []);
        if (!isSolved()) break;
      }
      window.Arcade.updateScore('screwSort', stage);
      render();
    }

    function isBoltDone(b) { return b.length === CAP && b.every((c) => c === b[0]); }
    function isSolved() { return bolts.every((b) => b.length === 0 || isBoltDone(b)); }

    function onBoltClick(idx) {
      if (selected === -1) {
        if (bolts[idx].length === 0) return;
        selected = idx;
        window.SFX.click();
        render();
        return;
      }
      if (selected === idx) { selected = -1; render(); return; }

      const src = bolts[selected];
      const dst = bolts[idx];
      const topColor = src[src.length - 1];

      if (dst.length < CAP && (dst.length === 0 || dst[dst.length - 1] === topColor)) {
        history.push(JSON.stringify(bolts));
        while (src.length > 0 && dst.length < CAP && src[src.length - 1] === topColor) dst.push(src.pop());
        moves++;
        selected = -1;
        if (isBoltDone(dst)) window.SFX.combo(5);
        else window.SFX.good();
        render();

        if (isSolved()) {
          window.SFX.levelUp();
          window.Arcade.updateScore('screwSort', stage + 1);
          const ov = document.createElement('div');
          ov.className = 'stage-overlay';
          ov.innerHTML = `<div class="overlay-card"><h3>🔩 STAGE ${stage} 완벽 정렬!</h3><p>총 <b>${moves}회</b> 이동으로 모든 너트를 색깔별로 정리했습니다!</p><button class="primary-btn" id="ssNext">STAGE ${stage + 1} 출발 ▶</button></div>`;
          container.appendChild(ov);
          ov.querySelector('#ssNext').addEventListener('click', () => generateStage(stage + 1));
        }
      } else {
        window.SFX.bad();
        selected = -1;
        render();
      }
    }

    function render() {
      const boltsHtml = bolts
        .map((stack, i) => {
          const nutsHtml = stack.map((c) => `<div class="nut-piece" style="background:${NUT_COLORS[c]};"></div>`).join('');
          const doneCls = isBoltDone(stack) ? 'done' : '';
          return `<div class="bolt-col ${selected === i ? 'selected' : ''} ${doneCls}" data-b="${i}"><div class="bolt-rod"></div><div class="bolt-base"></div>${nutsHtml}</div>`;
        })
        .join('');

      container.innerHTML = `
        <div class="canvas-wrap">
          <div class="hud-bar">
            <div class="hud-chip">STAGE ${stage}</div>
            <div class="hud-chip" style="color:#fde047;">이동: ${moves}회</div>
            <button class="small-btn" id="ssUndo" ${history.length === 0 ? 'disabled' : ''}>↩️ 되돌리기</button>
            <button class="small-btn" id="ssAddBolt" ${bonusUsed ? 'disabled' : ''}>➕ 빈 볼트</button>
            <button class="small-btn" id="ssReset">🔄 리셋</button>
          </div>
          <div class="screw-arena">${boltsHtml}</div>
        </div>
      `;

      container.querySelectorAll('.bolt-col').forEach((el) => {
        el.addEventListener('click', () => onBoltClick(Number(el.dataset.b)));
      });
      container.querySelector('#ssUndo').addEventListener('click', () => {
        if (history.length > 0) { bolts = JSON.parse(history.pop()); selected = -1; window.SFX.click(); render(); }
      });
      container.querySelector('#ssAddBolt').addEventListener('click', () => {
        if (!bonusUsed) { bonusUsed = true; bolts.push([]); window.SFX.good(); render(); }
      });
      container.querySelector('#ssReset').addEventListener('click', () => generateStage(stage));
    }

    generateStage(1);
    return { destroy() { container.innerHTML = ''; } };
  }

  return { create };
})();
