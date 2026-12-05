// Game 5: 3D 탕탕 웨이브 PRO (Mini Survivor 3D — XP Bar, Magnet Bombs, Boss Waves, Juice)
window.MiniSurvivor3DGame = (() => {
  const SKILLS = [
    { id: 'multishot', emoji: '🔫', name: '멀티샷 +1', desc: '동시 발사 투사체 증가' },
    { id: 'blades', emoji: '⚔️', name: '3D 회전 칼날', desc: '주위를 도는 황금 칼날 추가' },
    { id: 'lightning', emoji: '⚡', name: '낙뢰 체인', desc: '주기적으로 3D 번개 낙하' },
    { id: 'firerate', emoji: '🔥', name: '공속 강화', desc: '자동 사격 속도 +22%' },
    { id: 'speed', emoji: '👟', name: '기동력 업', desc: '이동 속도 +18%' },
    { id: 'magnet', emoji: '🧲', name: '보석 자석', desc: '경험치 흡수 범위 확대' },
    { id: 'heal', emoji: '❤️', name: '긴급 회복', desc: '체력 +40 & 최대체력 +15' }
  ];

  function create(container) {
    const W = 540;
    const H = 560;

    container.innerHTML = `
      <div class="canvas-wrap">
        <div class="hud-bar">
          <div class="hud-chip" id="ms3Time">⏱️ 0초</div>
          <div class="hud-chip" id="ms3Lv" style="color:#fde047;">Lv.1</div>
          <div class="hud-chip" id="ms3Kills">💀 0킬</div>
          <div class="hud-chip" id="ms3Hp" style="color:#86efac;">❤️ 100/100</div>
        </div>
        <div class="stage-prog-bar"><div class="stage-prog-fill" id="ms3XpFill" style="width:0%"></div></div>
        <div class="three-host" id="ms3Host" style="width:${W}px;height:${H}px;"></div>
      </div>
    `;

    const host = container.querySelector('#ms3Host');
    const timeEl = container.querySelector('#ms3Time');
    const lvEl = container.querySelector('#ms3Lv');
    const killEl = container.querySelector('#ms3Kills');
    const hpEl = container.querySelector('#ms3Hp');
    const xpFill = container.querySelector('#ms3XpFill');

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1122);

    const camera = new THREE.PerspectiveCamera(48, W / H, 0.1, 100);
    camera.position.set(0, 18, 12);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(W, H);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    host.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 1.15));
    const dl = new THREE.DirectionalLight(0xffffff, 1.25);
    dl.position.set(8, 20, 10);
    dl.castShadow = true;
    scene.add(dl);

    const ARENA = 14;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(ARENA * 2.4, ARENA * 2.4),
      new THREE.MeshStandardMaterial({ color: 0x111a33, roughness: 0.85 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    scene.add(new THREE.GridHelper(ARENA * 2.2, 22, 0x1e3a8a, 0x1e293b));

    const heroMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.42, 0.55, 4, 10),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0369a1, roughness: 0.25 })
    );
    heroMesh.position.y = 0.7;
    heroMesh.castShadow = true;
    scene.add(heroMesh);

    const bulletGeo = new THREE.SphereGeometry(0.19, 6, 6);
    const bulletMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
    const mobGeo = new THREE.BoxGeometry(0.8, 0.85, 0.8);
    const eliteGeo = new THREE.OctahedronGeometry(0.78, 0);
    const bossGeo = new THREE.DodecahedronGeometry(1.35, 0);
    const mobMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.4 });
    const eliteMat = new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0x581c87, roughness: 0.3 });
    const bossMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0x9a3412, roughness: 0.25 });
    const gemGeo = new THREE.OctahedronGeometry(0.24, 0);
    const gemMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x166534 });
    const goldGemMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x854d0e });
    const magnetGeo = new THREE.TorusGeometry(0.32, 0.1, 8, 16);
    const magnetMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const bladeGeo = new THREE.BoxGeometry(0.48, 0.14, 0.48);
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, metalness: 0.6 });
    const boltGeo = new THREE.CylinderGeometry(0.15, 0.15, 14, 6);
    const boltMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.85 });

    let destroyed = false;
    let rafId = null;
    let state = 'playing';
    let frame = 0;
    let kills = 0;
    let magnetAllTimer = 0;

    const p = {
      x: 0, z: 0, hp: 100, maxHp: 100, speed: 0.16,
      xp: 0, nextXp: 8, level: 1, multishot: 1, fireDelay: 22,
      blades: 0, lightning: 0, magnet: 3.4, invuln: 0
    };

    let bullets = [];
    let enemies = [];
    let gems = [];
    let pickups = [];
    let bladeMeshes = [];
    let bolts = [];

    let shootCd = 0;
    let spawnCd = 24;
    let lightningCd = 85;
    let bladeAngle = 0;

    const keys = {};
    let pointerActive = false;
    let ptrNX = 0, ptrNZ = 0;

    function syncBlades() {
      while (bladeMeshes.length < p.blades) {
        const m = new THREE.Mesh(bladeGeo, bladeMat);
        scene.add(m);
        bladeMeshes.push(m);
      }
    }

    function removeOverlay() {
      const ov = container.querySelector('.stage-overlay');
      if (ov) ov.remove();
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
          <h3>⬆️ LEVEL ${p.level} 달성!</h3>
          <p>강화할 3D 스킬을 1개 선택하세요</p>
          <div class="skill-grid">
            ${pool.map((s) => `
              <button class="skill-card" data-skill="${s.id}">
                <span class="skill-emoji">${s.emoji}</span>
                <span class="skill-name">${s.name}</span>
                <span class="skill-desc">${s.desc}</span>
              </button>
            `).join('')}
          </div>
        </div>
      `;
      container.appendChild(ov);
      ov.querySelectorAll('.skill-card').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.skill;
          window.SFX.good();
          if (id === 'multishot') p.multishot++;
          else if (id === 'blades') { p.blades++; syncBlades(); }
          else if (id === 'lightning') p.lightning++;
          else if (id === 'firerate') p.fireDelay = Math.max(6, Math.floor(p.fireDelay * 0.78));
          else if (id === 'speed') p.speed = Math.min(0.32, p.speed * 1.18);
          else if (id === 'magnet') p.magnet += 1.6;
          else if (id === 'heal') { p.maxHp += 15; p.hp = Math.min(p.maxHp, p.hp + 40); }
          removeOverlay();
          state = 'playing';
        });
      });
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
          <h3>💀 3D 아레나 생존 종료!</h3>
          <p>생존 시간: <b>${sec}초</b> · 처치: <b>${kills}마리</b> · 레벨: <b>Lv.${p.level}</b></p>
          <button class="primary-btn" id="ms3Retry">다시 생존하기</button>
        </div>
      `;
      container.appendChild(ov);
      ov.querySelector('#ms3Retry').addEventListener('click', () => window.Arcade.openGame('miniSurvivor'));
    }

    function spawnEnemy(forceBoss = false) {
      const sec = Math.floor(frame / 60);
      const a = Math.random() * Math.PI * 2;
      const r = 11 + Math.random() * 3;
      const isElite = !forceBoss && sec > 15 && Math.random() < 0.14;
      const geo = forceBoss ? bossGeo : isElite ? eliteGeo : mobGeo;
      const mat = forceBoss ? bossMat : isElite ? eliteMat : mobMat;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(
        Math.max(-ARENA, Math.min(ARENA, p.x + Math.cos(a) * r)),
        forceBoss ? 1.35 : isElite ? 0.85 : 0.45,
        Math.max(-ARENA, Math.min(ARENA, p.z + Math.sin(a) * r))
      );
      mesh.castShadow = true;
      scene.add(mesh);
      enemies.push({
        mesh,
        hp: forceBoss ? 40 + sec : isElite ? 12 + Math.floor(sec / 4) : 2 + Math.floor(sec / 12),
        speed: (forceBoss ? 0.052 : isElite ? 0.056 : 0.072) + Math.min(0.05, sec * 0.0006),
        xp: forceBoss ? 15 : isElite ? 5 : 1,
        isBoss: forceBoss,
        isElite
      });
      if (forceBoss) window.Juice.banner(host, '👹 3D 웨이브 보스 출현!', '#fb923c');
    }

    function killEnemy(idx) {
      const e = enemies[idx];
      if (!e) return;
      kills++;
      const gm = new THREE.Mesh(gemGeo, e.xp > 1 ? goldGemMat : gemMat);
      gm.position.set(e.mesh.position.x, 0.35, e.mesh.position.z);
      scene.add(gm);
      gems.push({ mesh: gm, xp: e.xp });

      // Boss or lucky elite drops Magnet Bomb!
      if (e.isBoss || (e.isElite && Math.random() < 0.35)) {
        const pm = new THREE.Mesh(magnetGeo, magnetMat);
        pm.position.set(e.mesh.position.x + 0.6, 0.45, e.mesh.position.z);
        scene.add(pm);
        pickups.push({ mesh: pm });
      }
      if (e.isBoss) {
        window.SFX.smash();
        window.Juice.banner(host, '🏆 웨이브 보스 격파!', '#fde047');
      } else if (Math.random() < 0.3) {
        window.SFX.hit();
      }
      scene.remove(e.mesh);
      enemies.splice(idx, 1);
    }

    function update() {
      if (state !== 'playing') return;
      frame++;
      const sec = Math.floor(frame / 60);
      if (frame % 60 === 0) {
        window.Arcade.updateScore('miniSurvivor', sec);
        if (sec > 0 && sec % 30 === 0) spawnEnemy(true);
      }
      if (magnetAllTimer > 0) magnetAllTimer--;

      let vx = 0, vz = 0;
      if (keys.ArrowLeft || keys.a || keys.A) vx -= 1;
      if (keys.ArrowRight || keys.d || keys.D) vx += 1;
      if (keys.ArrowUp || keys.w || keys.W) vz -= 1;
      if (keys.ArrowDown || keys.s || keys.S) vz += 1;
      if (vx === 0 && vz === 0 && pointerActive) { vx = ptrNX; vz = ptrNZ; }
      const len = Math.hypot(vx, vz);
      if (len > 0.05) { vx /= len; vz /= len; }

      p.x = Math.max(-ARENA, Math.min(ARENA, p.x + vx * p.speed));
      p.z = Math.max(-ARENA, Math.min(ARENA, p.z + vz * p.speed));
      heroMesh.position.set(p.x, 0.7 + Math.abs(Math.sin(frame * 0.22)) * 0.1, p.z);
      camera.position.x += (p.x * 0.65 - camera.position.x) * 0.1;
      camera.position.z += (p.z * 0.65 + 12 - camera.position.z) * 0.1;
      camera.lookAt(p.x * 0.65, 0, p.z * 0.65);

      if (p.invuln > 0) { p.invuln--; heroMesh.visible = frame % 4 < 2; }
      else heroMesh.visible = true;

      spawnCd--;
      if (spawnCd <= 0) {
        const batch = 1 + Math.floor(sec / 20);
        for (let i = 0; i < batch; i++) spawnEnemy(false);
        spawnCd = Math.max(12, 40 - Math.floor(sec * 0.4));
      }

      shootCd--;
      if (shootCd <= 0 && enemies.length > 0) {
        shootCd = p.fireDelay;
        let near = enemies[0], best = Infinity;
        for (const e of enemies) {
          const d = (e.mesh.position.x - p.x) ** 2 + (e.mesh.position.z - p.z) ** 2;
          if (d < best) { best = d; near = e; }
        }
        const base = Math.atan2(near.mesh.position.z - p.z, near.mesh.position.x - p.x);
        for (let i = 0; i < p.multishot; i++) {
          const a = base + (i - (p.multishot - 1) / 2) * 0.18;
          const m = new THREE.Mesh(bulletGeo, bulletMat);
          m.position.set(p.x, 0.7, p.z);
          scene.add(m);
          bullets.push({ mesh: m, vx: Math.cos(a) * 0.44, vz: Math.sin(a) * 0.44, life: 55 });
        }
        if (Math.random() < 0.25) window.SFX.shoot();
      }

      bladeAngle += 0.09;
      bladeMeshes.forEach((bm, idx) => {
        const a = bladeAngle + (idx * Math.PI * 2) / bladeMeshes.length;
        bm.position.set(p.x + Math.cos(a) * 2.2, 0.7, p.z + Math.sin(a) * 2.2);
        bm.rotation.y += 0.25;
        for (let j = enemies.length - 1; j >= 0; j--) {
          const e = enemies[j];
          if ((bm.position.x - e.mesh.position.x) ** 2 + (bm.position.z - e.mesh.position.z) ** 2 < 1.0) {
            e.hp -= 0.45;
            if (e.hp <= 0) killEnemy(j);
          }
        }
      });

      if (p.lightning > 0) {
        lightningCd--;
        if (lightningCd <= 0 && enemies.length > 0) {
          lightningCd = Math.max(35, 90 - p.lightning * 10);
          for (let s = 0; s < Math.min(enemies.length, p.lightning + 1); s++) {
            const idx = Math.floor(Math.random() * enemies.length);
            const e = enemies[idx];
            if (!e) continue;
            const bm = new THREE.Mesh(boltGeo, boltMat);
            bm.position.set(e.mesh.position.x, 7, e.mesh.position.z);
            scene.add(bm);
            bolts.push({ mesh: bm, life: 12 });
            e.hp -= 5 + p.lightning * 2;
            if (e.hp <= 0) killEnemy(idx);
          }
          window.SFX.good();
        }
      }

      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.mesh.position.x += b.vx; b.mesh.position.z += b.vz; b.life--;
        if (b.life <= 0) { scene.remove(b.mesh); bullets.splice(i, 1); continue; }
        for (let j = enemies.length - 1; j >= 0; j--) {
          const e = enemies[j];
          const hitR = e.isBoss ? 1.8 : 0.76;
          if ((b.mesh.position.x - e.mesh.position.x) ** 2 + (b.mesh.position.z - e.mesh.position.z) ** 2 < hitR) {
            e.hp -= 1.6;
            scene.remove(b.mesh);
            bullets.splice(i, 1);
            if (e.hp <= 0) killEnemy(j);
            break;
          }
        }
      }

      for (const e of enemies) {
        const a = Math.atan2(p.z - e.mesh.position.z, p.x - e.mesh.position.x);
        e.mesh.position.x += Math.cos(a) * e.speed;
        e.mesh.position.z += Math.sin(a) * e.speed;
        e.mesh.rotation.y += 0.05;
        if ((e.mesh.position.x - p.x) ** 2 + (e.mesh.position.z - p.z) ** 2 < (e.isBoss ? 1.8 : 0.85) && p.invuln <= 0) {
          p.hp -= e.isBoss ? 20 : 12;
          p.invuln = 28;
          window.SFX.bad();
          window.Juice.flash(host, 'rgba(244,63,94,0.28)');
          if (p.hp <= 0) { p.hp = 0; triggerGameOver(); return; }
        }
      }

      // Magnet pickups
      for (let i = pickups.length - 1; i >= 0; i--) {
        const pk = pickups[i];
        pk.mesh.rotation.y += 0.08;
        if (Math.hypot(p.x - pk.mesh.position.x, p.z - pk.mesh.position.z) < 1.1) {
          scene.remove(pk.mesh);
          pickups.splice(i, 1);
          magnetAllTimer = 90;
          window.SFX.levelUp();
          window.Juice.banner(host, '🧲 전체 보석 자석 발동!', '#7dd3fc');
        }
      }

      // Gems
      for (let i = gems.length - 1; i >= 0; i--) {
        const g = gems[i];
        g.mesh.rotation.y += 0.08;
        const dx = p.x - g.mesh.position.x;
        const dz = p.z - g.mesh.position.z;
        const d = Math.hypot(dx, dz);
        if (magnetAllTimer > 0 || d < p.magnet) {
          const pullSpd = magnetAllTimer > 0 ? 0.52 : 0.3;
          g.mesh.position.x += (dx / Math.max(0.1, d)) * pullSpd;
          g.mesh.position.z += (dz / Math.max(0.1, d)) * pullSpd;
        }
        if (d < 0.78) {
          p.xp += g.xp;
          scene.remove(g.mesh);
          gems.splice(i, 1);
          window.SFX.coin();
          if (p.xp >= p.nextXp) {
            p.xp -= p.nextXp;
            p.level++;
            p.nextXp = Math.floor(p.nextXp * 1.38 + 4);
            openLevelUp();
          }
        }
      }

      for (let i = bolts.length - 1; i >= 0; i--) {
        bolts[i].life--;
        if (bolts[i].life <= 0) { scene.remove(bolts[i].mesh); bolts.splice(i, 1); }
      }

      timeEl.textContent = `⏱️ ${sec}초`;
      lvEl.textContent = `Lv.${p.level}`;
      killEl.textContent = `💀 ${kills}킬`;
      hpEl.textContent = `❤️ ${Math.ceil(p.hp)}/${p.maxHp}`;
      xpFill.style.width = `${Math.min(100, (p.xp / p.nextXp) * 100)}%`;
    }

    function loop() {
      if (destroyed) return;
      update();
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(loop);
    }

    function setPtr(e, active) {
      pointerActive = active;
      if (!active) return;
      const rect = renderer.domElement.getBoundingClientRect();
      const cx = e.touches ? e.touches[0].clientX : e.clientX;
      const cy = e.touches ? e.touches[0].clientY : e.clientY;
      ptrNX = ((cx - rect.left) / rect.width) * 2 - 1;
      ptrNZ = ((cy - rect.top) / rect.height) * 2 - 1;
    }

    const onDown = (e) => setPtr(e, true);
    const onMove = (e) => { if (pointerActive) setPtr(e, true); };
    const onUp = () => { pointerActive = false; };
    const onKD = (e) => { keys[e.key] = true; };
    const onKU = (e) => { keys[e.key] = false; };

    renderer.domElement.addEventListener('mousedown', onDown);
    renderer.domElement.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    renderer.domElement.addEventListener('touchstart', onDown, { passive: true });
    renderer.domElement.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onUp);
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);

    loop();

    return {
      destroy() {
        destroyed = true;
        if (rafId) cancelAnimationFrame(rafId);
        renderer.domElement.removeEventListener('mousedown', onDown);
        renderer.domElement.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        renderer.domElement.removeEventListener('touchstart', onDown);
        renderer.domElement.removeEventListener('touchmove', onMove);
        window.removeEventListener('touchend', onUp);
        window.removeEventListener('keydown', onKD);
        window.removeEventListener('keyup', onKU);
        renderer.dispose();
      }
    };
  }

  return { create };
})();
