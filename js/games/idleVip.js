// Game 16: 전투력 999만 방치형 PRO (Idle VIP 999 — Ultimate Skill Burst + Gacha Flash)
window.IdleVipGame = (() => {
  const SAVE_KEY = 'ad_game_arcade_idle_v1';
  const BOSSES = [
    { name: '과금 유도 슬라임', emoji: '🟢' },
    { name: '광고 속 1레벨 고블린', emoji: '👺' },
    { name: 'VIP 10 화염 드래곤', emoji: '🐉' },
    { name: '서버 1위 랭커의 분신', emoji: '⚔️' },
    { name: '전설의 마왕 진시황', emoji: '👑' }
  ];

  const GACHA_TABLE = [
    { tier: 'R', color: '#94a3b8', name: '녹슨 양산검', mult: 1.05, prob: 0.45 },
    { tier: 'SR', color: '#38bdf8', name: '빛나는 강화창', mult: 1.15, prob: 0.30 },
    { tier: 'SSR', color: '#c084fc', name: '용살자의 대검', mult: 1.35, prob: 0.16 },
    { tier: 'UR', color: '#facc15', name: '천마신공 비급', mult: 1.75, prob: 0.07 },
    { tier: '신화', color: '#fb7185', name: '전투력 999만 갓블레이드', mult: 2.5, prob: 0.02 }
  ];

  function create(container) {
    let state = loadState();
    let timer = null;
    let ultCd = 0;

    function defaultState() {
      return {
        gold: 50, gems: 300, stage: 1, bossHp: 100, bossMaxHp: 100,
        atkLv: 1, critLv: 1, spdLv: 1, rebirth: 0, vip: 1, gachaMult: 1, couponUsed: false
      };
    }

    function loadState() {
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (raw) return { ...defaultState(), ...JSON.parse(raw) };
      } catch (_) {}
      return defaultState();
    }

    function saveState() {
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (_) {}
    }

    function getAtk() {
      return Math.floor(
        (12 + state.atkLv * 18 * Math.pow(1.14, state.atkLv)) *
        state.gachaMult * (1 + state.rebirth * 2.5) * (1 + state.vip * 0.25)
      );
    }

    function getCritRate() { return Math.min(0.85, 0.12 + state.critLv * 0.05); }

    function getCombatPower() {
      const p = Math.floor(getAtk() * (1 + getCritRate() * 3) * (1 + state.spdLv * 0.4) * (1 + state.vip * 0.5) * 12);
      window.Arcade.setIdlePower(p);
      return p;
    }

    function atkCost() { return Math.floor(25 * Math.pow(1.32, state.atkLv)); }
    function critCost() { return Math.floor(40 * Math.pow(1.42, state.critLv)); }
    function spdCost() { return Math.floor(60 * Math.pow(1.5, state.spdLv)); }

    container.innerHTML = `
      <div class="idle-wrap">
        <div class="idle-panel">
          <div class="idle-power-banner">
            <div>
              <div style="font-size:0.75rem;color:#fde68a;font-weight:800;">⚡ 총 전투력 (VIP <span id="ivVip">1</span>)</div>
              <div class="idle-power-val" id="ivPower">0</div>
            </div>
            <div style="text-align:right;font-size:0.82rem;font-weight:800;">
              <div>💰 <span id="ivGold">0</span></div>
              <div>💎 <span id="ivGems">0</span></div>
            </div>
          </div>

          <div class="idle-arena" id="ivArena" title="클릭해서 폭딜 넣기!">
            <div class="idle-fighter">
              <div class="idle-sprite" id="ivHeroSprite">🦸‍♂️</div>
              <div style="font-size:0.78rem;font-weight:800;color:#7dd3fc;">양산형 용사</div>
            </div>
            <div class="idle-fighter">
              <div class="idle-sprite" id="ivBossSprite">🟢</div>
              <div style="font-size:0.78rem;font-weight:800;color:#fda4af;" id="ivBossName">STAGE 1 보스</div>
              <div class="idle-hp-bar"><div class="idle-hp-fill" id="ivHpFill" style="width:100%"></div></div>
              <div style="font-size:0.72rem;color:#cbd5f5;" id="ivHpText">100 / 100</div>
            </div>
          </div>

          <button class="gacha-btn red-dot" id="ivUlt" style="background:linear-gradient(135deg,#f43f5e,#f97316);color:#fff;">
            🔥 필살기 [천마섬 1500%] 발동!
          </button>

          <div class="gacha-row">
            <button class="gacha-btn red-dot" id="ivGacha10">🎰 무료 10연차 (💎 100)</button>
            <button class="gacha-btn coupon-btn red-dot" id="ivCoupon">🎁 쿠폰 [VIP777] 입력</button>
          </div>
          <div class="gacha-log" id="ivLog">🔥 접속 환영! 필살기 [천마섬]과 10연차 신화 뽑기로 전투력을 폭주시킬 수 있습니다.</div>
        </div>

        <div class="idle-panel">
          <h3 style="font-size:1rem;">📈 끝없는 스펙업 (빨간 점 필수)</h3>
          <div class="upgrade-list">
            <button class="upgrade-btn" id="upAtk">
              <div><strong>⚔️ 공격력 강화</strong> <span id="upAtkLv">Lv.1</span><div style="font-size:0.74rem;color:#9aa6cc;">기본 데미지 폭발 상승</div></div>
              <span id="upAtkCost" style="color:#fde047;font-weight:900;">💰 25</span>
            </button>
            <button class="upgrade-btn" id="upCrit">
              <div><strong>💥 치명타 확률</strong> <span id="upCritLv">Lv.1</span><div style="font-size:0.74rem;color:#9aa6cc;">화려한 크리티컬 배수</div></div>
              <span id="upCritCost" style="color:#fde047;font-weight:900;">💰 40</span>
            </button>
            <button class="upgrade-btn" id="upSpd">
              <div><strong>⚡ 자동 공속</strong> <span id="upSpdLv">Lv.1</span><div style="font-size:0.74rem;color:#9aa6cc;">가만히 있어도 폭딜</div></div>
              <span id="upSpdCost" style="color:#fde047;font-weight:900;">💰 60</span>
            </button>
            <button class="upgrade-btn" id="upVip">
              <div><strong>👑 무료 VIP 승급</strong> <span id="upVipLv">VIP 1</span><div style="font-size:0.74rem;color:#9aa6cc;">0원으로 VIP 999까지!</div></div>
              <span style="color:#86efac;font-weight:900;">무료 승급</span>
            </button>
            <button class="upgrade-btn" id="upRebirth">
              <div><strong>🌀 환생 (Stage 5+ 가능)</strong> <span id="upRebirthLv">0회</span><div style="font-size:0.74rem;color:#9aa6cc;">영구 공격력 +250% 중첩</div></div>
              <span id="upRebirthStatus" style="color:#c084fc;font-weight:900;">Stage 5 필요</span>
            </button>
          </div>
          <button class="small-btn btn-secondary" id="ivResetBtn" style="margin-top:auto;">🗑️ 세이브 초기화</button>
        </div>
      </div>
    `;

    const arena = container.querySelector('#ivArena');
    const heroSprite = container.querySelector('#ivHeroSprite');
    const bossSprite = container.querySelector('#ivBossSprite');
    const logEl = container.querySelector('#ivLog');
    const ultBtn = container.querySelector('#ivUlt');

    function pushLog(html) {
      const div = document.createElement('div');
      div.innerHTML = html;
      logEl.prepend(div);
      while (logEl.children.length > 18) logEl.lastChild.remove();
    }

    function spawnFloat(text, isCrit) {
      const el = document.createElement('div');
      el.className = 'float-dmg';
      el.textContent = text;
      el.style.left = `${54 + (Math.random() - 0.5) * 28}%`;
      el.style.top = `${38 + (Math.random() - 0.5) * 24}%`;
      el.style.fontSize = isCrit ? '1.35rem' : '0.95rem';
      el.style.color = isCrit ? '#facc15' : '#fff';
      arena.appendChild(el);
      setTimeout(() => el.remove(), 750);
    }

    function dealDamage(mult = 1, forceCrit = false) {
      const isCrit = forceCrit || Math.random() < getCritRate();
      const dmg = Math.floor(getAtk() * mult * (isCrit ? 3.2 : 1) * (0.9 + Math.random() * 0.2));
      state.bossHp -= dmg;

      heroSprite.style.transform = 'translateX(14px) scale(1.12)';
      bossSprite.style.transform = 'scale(0.86)';
      setTimeout(() => { heroSprite.style.transform = ''; bossSprite.style.transform = ''; }, 85);

      spawnFloat(isCrit ? `💥 ${window.Arcade.formatKoreanNum(dmg)} CRIT!!` : window.Arcade.formatKoreanNum(dmg), isCrit);

      if (state.bossHp <= 0) {
        const rewardGold = Math.floor(35 * Math.pow(1.48, state.stage));
        const rewardGems = 20 + state.stage * 5;
        state.gold += rewardGold;
        state.gems += rewardGems;
        state.stage++;
        state.bossMaxHp = Math.floor(100 * Math.pow(1.55, state.stage - 1));
        state.bossHp = state.bossMaxHp;
        window.SFX.coin();
        pushLog(`🏆 <b>STAGE ${state.stage - 1}</b> 격파! 💰+${window.Arcade.formatKoreanNum(rewardGold)} · 💎+${rewardGems}`);
      }
      saveState();
      renderUI();
    }

    function renderUI() {
      const boss = BOSSES[(state.stage - 1) % BOSSES.length];
      container.querySelector('#ivVip').textContent = state.vip;
      container.querySelector('#ivPower').textContent = window.Arcade.formatKoreanNum(getCombatPower());
      container.querySelector('#ivGold').textContent = window.Arcade.formatKoreanNum(state.gold);
      container.querySelector('#ivGems').textContent = window.Arcade.formatKoreanNum(state.gems);
      bossSprite.textContent = boss.emoji;
      container.querySelector('#ivBossName').textContent = `STAGE ${state.stage} · ${boss.name}`;
      container.querySelector('#ivHpFill').style.width = `${Math.max(0, (state.bossHp / state.bossMaxHp) * 100)}%`;
      container.querySelector('#ivHpText').textContent = `${window.Arcade.formatKoreanNum(Math.max(0, state.bossHp))} / ${window.Arcade.formatKoreanNum(state.bossMaxHp)}`;

      const aC = atkCost(), cC = critCost(), sC = spdCost();
      const bAtk = container.querySelector('#upAtk');
      const bCrit = container.querySelector('#upCrit');
      const bSpd = container.querySelector('#upSpd');
      const bVip = container.querySelector('#upVip');
      const bReb = container.querySelector('#upRebirth');
      const bGacha = container.querySelector('#ivGacha10');
      const bCoupon = container.querySelector('#ivCoupon');

      container.querySelector('#upAtkLv').textContent = `Lv.${state.atkLv}`;
      container.querySelector('#upAtkCost').textContent = `💰 ${window.Arcade.formatKoreanNum(aC)}`;
      bAtk.disabled = state.gold < aC;
      bAtk.classList.toggle('red-dot', state.gold >= aC);

      container.querySelector('#upCritLv').textContent = `Lv.${state.critLv} (${Math.round(getCritRate() * 100)}%)`;
      container.querySelector('#upCritCost').textContent = `💰 ${window.Arcade.formatKoreanNum(cC)}`;
      bCrit.disabled = state.gold < cC;
      bCrit.classList.toggle('red-dot', state.gold >= cC);

      container.querySelector('#upSpdLv').textContent = `Lv.${state.spdLv}`;
      container.querySelector('#upSpdCost').textContent = `💰 ${window.Arcade.formatKoreanNum(sC)}`;
      bSpd.disabled = state.gold < sC;
      bSpd.classList.toggle('red-dot', state.gold >= sC);

      container.querySelector('#upVipLv').textContent = `VIP ${state.vip}`;
      bVip.classList.toggle('red-dot', state.vip < state.stage);

      container.querySelector('#upRebirthLv').textContent = `${state.rebirth}회`;
      const canRebirth = state.stage >= 5;
      bReb.disabled = !canRebirth;
      bReb.classList.toggle('red-dot', canRebirth);
      container.querySelector('#upRebirthStatus').textContent = canRebirth ? '지금 환생!' : 'Stage 5 필요';

      bGacha.classList.toggle('red-dot', state.gems >= 100);
      bCoupon.classList.toggle('red-dot', !state.couponUsed);
      bCoupon.textContent = state.couponUsed ? '🎁 일일 보너스 💎+150' : '🎁 쿠폰 [VIP777] 입력';

      ultBtn.disabled = ultCd > 0;
      ultBtn.classList.toggle('red-dot', ultCd === 0);
      ultBtn.textContent = ultCd > 0 ? `⏳ 필살기 쿨타임 (${Math.ceil(ultCd)}초)` : '🔥 필살기 [천마섬 1500%] 발동!';
    }

    arena.addEventListener('click', () => { window.SFX.hit(); dealDamage(1.35); });
    ultBtn.addEventListener('click', () => {
      if (ultCd > 0) return;
      ultCd = 6;
      window.SFX.smash();
      window.Juice.flash(arena, 'rgba(249, 115, 22, 0.5)');
      window.Juice.banner(arena, '🔥 천마섬 극의!!', '#fde047');
      dealDamage(15, true);
    });

    container.querySelector('#upAtk').addEventListener('click', () => {
      const c = atkCost();
      if (state.gold >= c) { state.gold -= c; state.atkLv++; window.SFX.good(); saveState(); renderUI(); }
    });
    container.querySelector('#upCrit').addEventListener('click', () => {
      const c = critCost();
      if (state.gold >= c) { state.gold -= c; state.critLv++; window.SFX.good(); saveState(); renderUI(); }
    });
    container.querySelector('#upSpd').addEventListener('click', () => {
      const c = spdCost();
      if (state.gold >= c) { state.gold -= c; state.spdLv++; window.SFX.good(); saveState(); renderUI(); }
    });
    container.querySelector('#upVip').addEventListener('click', () => {
      state.vip += 1;
      window.SFX.levelUp();
      pushLog(`👑 축하합니다! 0원으로 <b>VIP ${state.vip}</b> 달성!`);
      saveState(); renderUI();
    });
    container.querySelector('#upRebirth').addEventListener('click', () => {
      if (state.stage < 5) return;
      state.rebirth += 1; state.stage = 1; state.gold = 100; state.atkLv = 1;
      state.bossMaxHp = 100; state.bossHp = 100; state.gems += 200;
      window.SFX.gacha();
      window.Juice.banner(arena, `🌀 ${state.rebirth}차 환생 각성!!`, '#c084fc');
      pushLog(`🌀 <b>${state.rebirth}차 환생 완료!</b> 영구 공격력 +250% + 💎200 지급!`);
      saveState(); renderUI();
    });
    container.querySelector('#ivGacha10').addEventListener('click', () => {
      if (state.gems < 100) {
        window.SFX.bad();
        pushLog('❌ 보석이 부족합니다! 쿠폰 버튼으로 무료 보석을 받아보세요.');
        return;
      }
      state.gems -= 100;
      window.SFX.gacha();
      let best = GACHA_TABLE[0];
      let totalBoost = 1;
      for (let i = 0; i < 10; i++) {
        let r = Math.random();
        let picked = GACHA_TABLE[0];
        for (const item of GACHA_TABLE) { r -= item.prob; if (r <= 0) { picked = item; break; } }
        if (picked.mult > best.mult) best = picked;
        totalBoost *= 1 + (picked.mult - 1) * 0.22;
      }
      state.gachaMult = Math.min(1e9, state.gachaMult * totalBoost);
      if (best.mult >= 1.35) {
        window.Juice.flash(arena, 'rgba(250,204,21,0.45)');
        window.Juice.banner(arena, `✨ [${best.tier}] ${best.name}!`, best.color);
      }
      pushLog(`🎰 10연차 최고 획득: <span style="color:${best.color};font-weight:900;">[${best.tier}] ${best.name}</span>!`);
      saveState(); renderUI();
    });
    container.querySelector('#ivCoupon').addEventListener('click', () => {
      window.SFX.gacha();
      if (!state.couponUsed) {
        state.couponUsed = true; state.gems += 777;
        pushLog('🎁 쿠폰 <b>VIP777</b> 적용 완료! 💎 777 보석 즉시 지급!');
      } else {
        state.gems += 150;
        pushLog('🎁 무료 보너스 💎 150 보석 지급!');
      }
      saveState(); renderUI();
    });
    container.querySelector('#ivResetBtn').addEventListener('click', () => {
      state = defaultState(); saveState(); renderUI(); pushLog('🗑️ 세이브가 초기화되었습니다.');
    });

    let tickAccum = 0;
    timer = setInterval(() => {
      if (ultCd > 0) ultCd = Math.max(0, ultCd - 0.22);
      tickAccum += 1 + state.spdLv * 0.35;
      if (tickAccum >= 3) { tickAccum = 0; dealDamage(1); }
      else renderUI();
    }, 220);

    renderUI();

    return { destroy() { if (timer) clearInterval(timer); } };
  }

  return { create };
})();
