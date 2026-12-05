// Game 1: 3D 게이트 러너 v2.0 (Fast-Paced Balance Patch: Dense Swarms, Big Gates, Fever Laser Mode)
window.GateRunner3DGame = (() => {
  function makeGateTexture(text, isGood) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 160;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 160);
    if (isGood) {
      grad.addColorStop(0, 'rgba(14, 165, 233, 0.92)');
      grad.addColorStop(1, 'rgba(37, 99, 235, 0.72)');
    } else {
      grad.addColorStop(0, 'rgba(244, 63, 94, 0.92)');
      grad.addColorStop(1, 'rgba(159, 18, 57, 0.72)');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 160);
    ctx.strokeStyle = isGood ? '#bae6fd' : '#fecdd3';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 246, 150);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 74px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 84);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function create(container) {
    const W = 480;
    const H = 600;

    container.innerHTML = `
      <div class="canvas-wrap">
        <div class="hud-bar">
          <div class="hud-chip" id="gr3Stage">STAGE 1</div>
          <div class="hud-chip" id="gr3Squad" style="color:#7dd3fc;">병사: 10명</div>
          <div class="hud-chip" id="gr3Weapon" style="color:#fde047;">화력 Lv.1</div>
        </div>
        <div class="stage-prog-bar"><div class="stage-prog-fill" id="gr3ProgFill" style="width:0%"></div></div>
        <div class="three-host" id="gr3Host" style="width:${W}px;height:${H}px;"></div>
      </div>
    `;

    const host = container.querySelector('#gr3Host');
    const stageEl = container.querySelector('#gr3Stage');
    const squadEl = container.querySelector('#gr3Squad');
    const wepEl = container.querySelector('#gr3Weapon');
    const progFill = container.querySelector('#gr3ProgFill');

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1228);
    scene.fog = new THREE.Fog(0x0b1228, 22, 62);

    const camera = new THREE.PerspectiveCamera(54, W / H, 0.1, 120);
    camera.position.set(0, 7.2, 10.5);
    camera.lookAt(0, 0.8, -8);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(W, H);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    host.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.25));
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.3);
    dirLight.position.set(6, 16, 10);
    dirLight.castShadow = true;
    scene.add(dirLight);

    const ROAD_HALF = 4.3;
    const roadMesh = new THREE.Mesh(
      new THREE.BoxGeometry(ROAD_HALF * 2, 0.6, 90),
      new THREE.MeshStandardMaterial({ color: 0x1e2948, roughness: 0.6, metalness: 0.18 })
    );
    roadMesh.position.set(0, -0.3, -30);
    roadMesh.receiveShadow = true;
    scene.add(roadMesh);

    const railMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0c4a6e, roughness: 0.25 });
    [-ROAD_HALF - 0.18, ROAD_HALF + 0.18].forEach((rx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.7, 90), railMat);
      rail.position.set(rx, 0.35, -30);
      scene.add(rail);
    });

    const stripes = [];
    const stripeGeo = new THREE.BoxGeometry(0.22, 0.04, 2.2);
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0x64748b });
    for (let i = 0; i < 14; i++) {
      const s = new THREE.Mesh(stripeGeo, stripeMat);
      s.position.set(0, 0.02, 8 - i * 5);
      scene.add(s);
      stripes.push(s);
    }

    const soldierGeo = new THREE.CapsuleGeometry(0.23, 0.4, 4, 8);
    const soldierMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.45, roughness: 0.25 });
    const feverMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.55, roughness: 0.2 });
    const bulletGeo = new THREE.SphereGeometry(0.16, 6, 6);
    const bulletMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    const feverBulletMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const enemyGeo = new THREE.BoxGeometry(0.72, 0.92, 0.72);
    const enemyMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0x881337, roughness: 0.35 });
    const barrelGeo = new THREE.CylinderGeometry(0.58, 0.58, 1.05, 12);
    const barrelMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x854d0e, metalness: 0.5, roughness: 0.25 });
    const partGeo = new THREE.BoxGeometry(0.2, 0.2, 0.2);

    const squadGroup = new THREE.Group();
    scene.add(squadGroup);
    const soldierMeshes = [];

    function syncSquadVisuals() {
      const isFever = squad >= 40;
      const targetVis = Math.min(44, squad);
      while (soldierMeshes.length < targetVis) {
        const m = new THREE.Mesh(soldierGeo, isFever ? feverMat : soldierMat);
        m.castShadow = true;
        squadGroup.add(m);
        soldierMeshes.push(m);
      }
      while (soldierMeshes.length > targetVis) squadGroup.remove(soldierMeshes.pop());
      soldierMeshes.forEach((m, i) => {
        m.material = isFever ? feverMat : soldierMat;
        if (i === 0) m.position.set(0, 0.5, 0);
        else {
          const ring = Math.ceil(Math.sqrt(i));
          const a = i * 2.399;
          const r = Math.min(1.85, ring * 0.34);
          m.position.set(Math.cos(a) * r, 0.5, Math.sin(a) * r * 0.75);
        }
      });
    }

    let stage = 1;
    let squad = 10;
    let weaponLv = 1;
    let playerX = 0;
    let targetX = 0;
    const playerZ = 3.2;
    let distance = 0;
    let stageLength = 1900;
    let shootTimer = 0;
    let spawnTimer = 10;
    let state = 'playing';
    let shake = 0;
    let frame = 0;
    let destroyed = false;
    let rafId = null;

    let bullets = [];
    let gates = [];
    let enemies = [];
    let barrels = [];
    let particles = [];
    let boss = null;
    const keys = { left: false, right: false };

    function removeOverlay() { const ov = container.querySelector('.stage-overlay'); if (ov) ov.remove(); }
    function showOverlay(title, desc, btnText, onClick) {
      removeOverlay();
      const ov = document.createElement('div');
      ov.className = 'stage-overlay';
      ov.innerHTML = `<div class="overlay-card"><h3>${title}</h3><p>${desc}</p><button class="primary-btn" id="gr3OvBtn">${btnText}</button></div>`;
      container.appendChild(ov);
      ov.querySelector('#gr3OvBtn').addEventListener('click', onClick);
    }

    function clearEntities() {
      bullets.forEach((b) => scene.remove(b.mesh));
      gates.forEach((g) => scene.remove(g.mesh));
      enemies.forEach((e) => scene.remove(e.mesh));
      barrels.forEach((b) => scene.remove(b.mesh));
      particles.forEach((p) => scene.remove(p.mesh));
      if (boss) scene.remove(boss.mesh);
      bullets = []; gates = []; enemies = []; barrels = []; particles = []; boss = null;
    }

    function resetStage(nextStage) {
      clearEntities();
      stage = nextStage;
      squad = Math.max(10, Math.min(35, 8 + stage * 3));
      weaponLv = 1;
      distance = 0;
      stageLength = 1850 + stage * 350;
      state = 'playing';
      spawnTimer = 12;
      stageEl.textContent = `STAGE ${stage}`;
      wepEl.textContent = `화력 Lv.${weaponLv}`;
      progFill.style.width = '0%';
      syncSquadVisuals();
      removeOverlay();
      window.Arcade.updateScore('gateRunner', stage);
    }

    function burst(x, y, z, colorHex, count = 10) {
      const mat = new THREE.MeshBasicMaterial({ color: colorHex });
      for (let i = 0; i < count; i++) {
        const m = new THREE.Mesh(partGeo, mat);
        m.position.set(x, y, z);
        scene.add(m);
        particles.push({
          mesh: m,
          vx: (Math.random() - 0.5) * 0.3,
          vy: 0.1 + Math.random() * 0.25,
          vz: (Math.random() - 0.5) * 0.3,
          life: 22 + Math.random() * 12
        });
      }
    }

    function gateLabel(g) {
      if (g.op === 'add') return `+${g.val}`;
      if (g.op === 'mul') return `×${g.val}`;
      if (g.op === 'sub') return `-${g.val}`;
      return `÷${g.val}`;
    }

    function updateGateVisual(g) {
      const good = g.op === 'add' || g.op === 'mul';
      if (g.mesh.material.map) g.mesh.material.map.dispose();
      g.mesh.material.map = makeGateTexture(gateLabel(g), good);
      g.mesh.material.needsUpdate = true;
    }

    function spawnWave() {
      const roll = Math.random();
      if (roll < 0.48) {
        const pairId = Math.random();
        const leftGood = Math.random() < 0.5;
        [-ROAD_HALF / 2, ROAD_HALF / 2].forEach((gx, idx) => {
          const isGood = idx === 0 ? leftGood : !leftGood;
          let op, val, shootable;
          if (isGood) {
            const mul = Math.random() < 0.4;
            op = mul ? 'mul' : 'add';
            val = mul ? (Math.random() < 0.28 ? 3 : 2) : 8 + Math.floor(Math.random() * (10 + stage * 4));
            shootable = !mul;
          } else {
            const div = Math.random() < 0.25;
            op = div ? 'div' : 'sub';
            val = div ? 2 : 6 + Math.floor(Math.random() * (8 + stage * 3));
            shootable = !div;
          }
          const gObj = { x: gx, z: -48, w: ROAD_HALF - 0.32, op, val, shootable, pairId, used: false };
          const mat = new THREE.MeshBasicMaterial({
            map: makeGateTexture(gateLabel(gObj), isGood),
            transparent: true, opacity: 0.92, side: THREE.DoubleSide
          });
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(gObj.w, 2.35, 0.22), mat);
          mesh.position.set(gx, 1.2, -48);
          scene.add(mesh);
          gObj.mesh = mesh;
          gates.push(gObj);
        });
      } else if (roll < 0.66) {
        const bx = (Math.random() - 0.5) * (ROAD_HALF * 1.3);
        const m = new THREE.Mesh(barrelGeo, barrelMat);
        m.position.set(bx, 0.55, -48);
        m.castShadow = true;
        scene.add(m);
        barrels.push({ mesh: m, hp: 4 + stage * 3, speed: 0.34 });
      } else {
        // Dense juicy enemy swarm!
        const count = 8 + Math.floor(Math.random() * 6);
        const cx = (Math.random() - 0.5) * (ROAD_HALF * 1.15);
        for (let i = 0; i < count; i++) {
          const hp = Math.max(2, Math.floor(2 + stage * 1.6));
          const m = new THREE.Mesh(enemyGeo, enemyMat);
          const ex = Math.max(-ROAD_HALF + 0.55, Math.min(ROAD_HALF - 0.55, cx + (Math.random() - 0.5) * 3.4));
          const ez = -46 - Math.random() * 6;
          m.position.set(ex, 0.5, ez);
          m.castShadow = true;
          scene.add(m);
          enemies.push({ mesh: m, hp, speed: 0.32 + stage * 0.02 });
        }
      }
    }

    function spawnBoss() {
      const hp = Math.floor(110 + stage * 90 + squad * 3.5);
      const group = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(2.9, 3.3, 2.3),
        new THREE.MeshStandardMaterial({ color: 0xb91c1c, emissive: 0x450a0a, roughness: 0.3 })
      );
      body.position.y = 1.65;
      body.castShadow = true;
      group.add(body);
      const hornGeo = new THREE.ConeGeometry(0.4, 1.2, 6);
      const hornMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.55 });
      [-0.95, 0.95].forEach((hx) => {
        const h = new THREE.Mesh(hornGeo, hornMat);
        h.position.set(hx, 3.6, 0);
        group.add(h);
      });
      group.position.set(0, 0, -45);
      scene.add(group);
      boss = { mesh: group, hp, maxHp: hp, speed: 0.16 };
      window.Juice.banner(host, '⚠️ 거대 3D 보스 출현!', '#fda4af');
      window.SFX.bad();
    }

    function applyGate(g) {
      if (g.used) return;
      gates.forEach((other) => { if (other.pairId === g.pairId) other.used = true; });
      const prev = squad;
      if (g.op === 'add') squad += g.val;
      else if (g.op === 'mul') squad *= g.val;
      else if (g.op === 'sub') squad -= g.val;
      else if (g.op === 'div') squad = Math.floor(squad / g.val);

      squad = Math.min(400, squad);
      const diff = squad - prev;
      if (diff >= 0) {
        window.SFX.combo(Math.min(7, 1 + Math.floor(diff / 10)));
        burst(playerX, 0.8, playerZ, 0x38bdf8, 16);
        window.Juice.floatText(host, `+${diff} 병사!`, 50, 66, '#7dd3fc');
        if (prev < 40 && squad >= 40) window.Juice.banner(host, '🔥 FEVER LASER 모드!', '#fde047');
      } else {
        window.SFX.bad();
        shake = 0.45;
        burst(playerX, 0.8, playerZ, 0xf43f5e, 16);
        window.Juice.flash(host, 'rgba(244,63,94,0.32)');
        window.Juice.floatText(host, `${diff} 병사`, 50, 66, '#fda4af');
      }
      if (squad <= 0) { squad = 0; syncSquadVisuals(); triggerGameOver(); }
      else syncSquadVisuals();
    }

    function triggerGameOver() {
      if (state !== 'playing') return;
      state = 'gameover';
      window.SFX.boom();
      showOverlay('💀 부대 전멸!', `STAGE ${stage}에서 병사가 모두 쓰러졌습니다.<br/>파란 게이트와 황금 드럼통을 집중 사격해 보세요!`, '다시 도전하기', () => resetStage(stage));
    }

    function triggerClear() {
      if (state !== 'playing') return;
      state = 'clear';
      window.SFX.levelUp();
      window.Juice.flash(host, 'rgba(250,204,21,0.45)');
      window.Arcade.updateScore('gateRunner', stage + 1);
      showOverlay(`🏆 STAGE ${stage} 보스 격파!`, `생존 병사 ${squad}명 · 화력 Lv.${weaponLv}로 3D 보스를 완파했습니다!`, `STAGE ${stage + 1} 출발 ▶`, () => resetStage(stage + 1));
    }

    function update() {
      frame++;
      if (state !== 'playing') return;

      if (keys.left) targetX -= 0.25;
      if (keys.right) targetX += 0.25;
      targetX = Math.max(-ROAD_HALF + 0.9, Math.min(ROAD_HALF - 0.9, targetX));
      playerX += (targetX - playerX) * 0.25;
      squadGroup.position.set(playerX, 0, playerZ);

      soldierMeshes.forEach((m, i) => {
        const hop = Math.abs(Math.sin(frame * 0.3 + i));
        m.position.y = 0.5 + hop * 0.18;
      });

      stripes.forEach((s) => { s.position.z += 0.56; if (s.position.z > 10) s.position.z -= 70; });

      if (!boss) {
        distance += 6.2;
        spawnTimer--;
        if (spawnTimer <= 0 && distance < stageLength - 220) {
          spawnWave();
          spawnTimer = Math.max(28, 46 - stage * 2);
        }
        if (distance >= stageLength) spawnBoss();
      }

      shootTimer--;
      const isFever = squad >= 40;
      const delay = Math.max(2, (isFever ? 4 : 9) - Math.floor(Math.sqrt(squad) * 0.6) - weaponLv);
      if (shootTimer <= 0 && squad > 0) {
        shootTimer = delay;
        const volleys = Math.min(7, 2 + Math.floor(squad / 14) + Math.floor(weaponLv / 2));
        const dmg = (1 + Math.floor(squad / 14)) * weaponLv * (isFever ? 1.5 : 1);
        const mat = isFever || weaponLv >= 2 ? feverBulletMat : bulletMat;
        for (let i = 0; i < volleys; i++) {
          const offset = (i - (volleys - 1) / 2) * 0.42;
          const m = new THREE.Mesh(bulletGeo, mat);
          m.position.set(playerX + offset, 0.75, playerZ - 0.7);
          scene.add(m);
          bullets.push({ mesh: m, dmg });
        }
        if (Math.random() < 0.22) window.SFX.shoot();
      }

      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.mesh.position.z -= 1.25;
        if (b.mesh.position.z < -55) { scene.remove(b.mesh); bullets.splice(i, 1); continue; }
        let hit = false;

        for (const g of gates) {
          if (!g.used && g.shootable &&
              Math.abs(b.mesh.position.z - g.mesh.position.z) < 0.8 &&
              Math.abs(b.mesh.position.x - g.x) < g.w / 2) {
            if (g.op === 'add') g.val += 2;
            else if (g.op === 'sub') { g.val -= 2; if (g.val <= 0) { g.op = 'add'; g.val = 2; } }
            updateGateVisual(g);
            burst(b.mesh.position.x, 1.2, g.mesh.position.z, 0xfde047, 2);
            hit = true;
            break;
          }
        }
        if (hit) { scene.remove(b.mesh); bullets.splice(i, 1); continue; }

        for (let k = barrels.length - 1; k >= 0; k--) {
          const br = barrels[k];
          if (Math.abs(b.mesh.position.z - br.mesh.position.z) < 0.85 &&
              Math.abs(b.mesh.position.x - br.mesh.position.x) < 0.85) {
            br.hp -= b.dmg;
            hit = true;
            burst(br.mesh.position.x, 0.7, br.mesh.position.z, 0xfacc15, 3);
            if (br.hp <= 0) {
              weaponLv = Math.min(5, weaponLv + 1);
              wepEl.textContent = `🔥 화력 Lv.${weaponLv}`;
              window.SFX.levelUp();
              window.Juice.banner(host, `🔫 화력 UP! Lv.${weaponLv}`, '#fde047');
              burst(br.mesh.position.x, 0.8, br.mesh.position.z, 0xfacc15, 18);
              scene.remove(br.mesh);
              barrels.splice(k, 1);
            }
            break;
          }
        }
        if (hit) { scene.remove(b.mesh); bullets.splice(i, 1); continue; }

        for (let j = enemies.length - 1; j >= 0; j--) {
          const e = enemies[j];
          if (Math.abs(b.mesh.position.z - e.mesh.position.z) < 0.85 &&
              Math.abs(b.mesh.position.x - e.mesh.position.x) < 0.7) {
            e.hp -= b.dmg;
            hit = true;
            if (e.hp <= 0) {
              scene.remove(e.mesh);
              enemies.splice(j, 1);
              if (Math.random() < 0.35) window.SFX.hit();
              burst(e.mesh.position.x, 0.6, e.mesh.position.z, 0xf43f5e, 7);
            }
            break;
          }
        }
        if (hit) { scene.remove(b.mesh); bullets.splice(i, 1); continue; }

        if (boss && Math.abs(b.mesh.position.z - boss.mesh.position.z) < 1.8 &&
            Math.abs(b.mesh.position.x - boss.mesh.position.x) < 1.8) {
          boss.hp -= b.dmg;
          scene.remove(b.mesh);
          bullets.splice(i, 1);
          burst(b.mesh.position.x, 1.5, boss.mesh.position.z + 1.1, 0xfacc15, 3);
          if (boss.hp <= 0) {
            burst(boss.mesh.position.x, 1.8, boss.mesh.position.z, 0xfacc15, 36);
            scene.remove(boss.mesh);
            boss = null;
            triggerClear();
          }
        }
      }

      for (let i = barrels.length - 1; i >= 0; i--) {
        const br = barrels[i];
        br.mesh.position.z += br.speed; br.mesh.rotation.y += 0.1;
        if (br.mesh.position.z > 10) { scene.remove(br.mesh); barrels.splice(i, 1); }
      }
      for (let i = gates.length - 1; i >= 0; i--) {
        const g = gates[i];
        g.mesh.position.z += 0.46;
        if (!g.used && Math.abs(g.mesh.position.z - playerZ) < 0.75 && Math.abs(playerX - g.x) < g.w / 2 + 0.25) {
          applyGate(g); g.mesh.visible = false;
        }
        if (g.mesh.position.z > 10) { scene.remove(g.mesh); gates.splice(i, 1); }
      }
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        e.mesh.position.z += e.speed; e.mesh.rotation.y += 0.08;
        if (Math.abs(e.mesh.position.z - playerZ) < 1.1 && Math.abs(e.mesh.position.x - playerX) < 1.3) {
          squad -= Math.max(1, Math.ceil(e.hp / 2));
          scene.remove(e.mesh); enemies.splice(i, 1);
          shake = 0.35; window.SFX.bad();
          burst(playerX, 0.7, playerZ, 0xf43f5e, 7);
          if (squad <= 0) { squad = 0; syncSquadVisuals(); triggerGameOver(); }
          else syncSquadVisuals();
        } else if (e.mesh.position.z > 10) { scene.remove(e.mesh); enemies.splice(i, 1); }
      }

      if (boss) {
        boss.mesh.position.z += boss.speed;
        boss.mesh.position.x += (playerX - boss.mesh.position.x) * 0.035;
        boss.mesh.position.y = Math.abs(Math.sin(frame * 0.16)) * 0.42;
        progFill.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
        progFill.style.background = 'linear-gradient(90deg, #ef4444, #f97316)';
        if (boss.mesh.position.z >= playerZ - 1.4) { squad = 0; syncSquadVisuals(); triggerGameOver(); }
      } else {
        progFill.style.width = `${Math.min(100, (distance / stageLength) * 100)}%`;
        progFill.style.background = 'linear-gradient(90deg, #38bdf8, #a855f7, #facc15)';
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.mesh.position.x += p.vx; p.mesh.position.y += p.vy; p.mesh.position.z += p.vz;
        p.vy -= 0.016; p.life--;
        if (p.life <= 0) { scene.remove(p.mesh); particles.splice(i, 1); }
      }

      if (shake > 0.01) {
        camera.position.x = (Math.random() - 0.5) * shake;
        camera.position.y = 7.2 + (Math.random() - 0.5) * shake;
        shake *= 0.85;
      } else {
        camera.position.x += (playerX * 0.25 - camera.position.x) * 0.08;
        camera.position.y = 7.2;
      }

      squadEl.textContent = isFever ? `🔥 병사: ${squad}명` : `병사: ${squad}명`;
    }

    function loop() { if (destroyed) return; update(); renderer.render(scene, camera); rafId = requestAnimationFrame(loop); }

    function onPointer(e) {
      const rect = renderer.domElement.getBoundingClientRect();
      const cx = e.touches ? e.touches[0].clientX : e.clientX;
      targetX = (((cx - rect.left) / rect.width) * 2 - 1) * (ROAD_HALF - 0.6);
    }
    const onKD = (e) => { if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = true; if (e.key === 'ArrowRight' || e.key === 'd') keys.right = true; };
    const onKU = (e) => { if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = false; if (e.key === 'ArrowRight' || e.key === 'd') keys.right = false; };

    renderer.domElement.addEventListener('mousemove', onPointer);
    renderer.domElement.addEventListener('touchmove', onPointer, { passive: true });
    renderer.domElement.addEventListener('touchstart', onPointer, { passive: true });
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);

    resetStage(1);
    loop();

    return {
      destroy() {
        destroyed = true;
        if (rafId) cancelAnimationFrame(rafId);
        renderer.domElement.removeEventListener('mousemove', onPointer);
        renderer.domElement.removeEventListener('touchmove', onPointer);
        renderer.domElement.removeEventListener('touchstart', onPointer);
        window.removeEventListener('keydown', onKD);
        window.removeEventListener('keyup', onKU);
        renderer.dispose();
      }
    };
  }

  return { create };
})();
