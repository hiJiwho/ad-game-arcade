// Game 1: 3D 게이트 러너 (Three.js WebGL Bridge Squad Runner)
window.GateRunner3DGame = (() => {
  function makeGateTexture(text, isGood) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 160;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 160);
    if (isGood) {
      grad.addColorStop(0, 'rgba(14, 165, 233, 0.85)');
      grad.addColorStop(1, 'rgba(37, 99, 235, 0.65)');
    } else {
      grad.addColorStop(0, 'rgba(244, 63, 94, 0.88)');
      grad.addColorStop(1, 'rgba(159, 18, 57, 0.68)');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 160);
    ctx.strokeStyle = isGood ? '#bae6fd' : '#fecdd3';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 246, 150);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 72px sans-serif';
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
          <div class="hud-chip" id="gr3Squad" style="color:#7dd3fc;">병사: 6명</div>
          <div class="hud-chip" id="gr3Prog">진행: 0%</div>
        </div>
        <div class="three-host" id="gr3Host" style="width:${W}px;height:${H}px;"></div>
      </div>
    `;

    const host = container.querySelector('#gr3Host');
    const stageEl = container.querySelector('#gr3Stage');
    const squadEl = container.querySelector('#gr3Squad');
    const progEl = container.querySelector('#gr3Prog');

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

    // Lights
    scene.add(new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.1));
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.25);
    dirLight.position.set(6, 16, 10);
    dirLight.castShadow = true;
    scene.add(dirLight);

    // 3D Bridge & Rails
    const ROAD_HALF = 4.2;
    const roadMesh = new THREE.Mesh(
      new THREE.BoxGeometry(ROAD_HALF * 2, 0.6, 90),
      new THREE.MeshStandardMaterial({ color: 0x1e2948, roughness: 0.65, metalness: 0.15 })
    );
    roadMesh.position.set(0, -0.3, -30);
    roadMesh.receiveShadow = true;
    scene.add(roadMesh);

    const railMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0c4a6e, roughness: 0.3 });
    [-ROAD_HALF - 0.18, ROAD_HALF + 0.18].forEach((rx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.7, 90), railMat);
      rail.position.set(rx, 0.35, -30);
      scene.add(rail);
    });

    // Moving road stripes
    const stripes = [];
    const stripeGeo = new THREE.BoxGeometry(0.22, 0.04, 2.2);
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0x64748b });
    for (let i = 0; i < 14; i++) {
      const s = new THREE.Mesh(stripeGeo, stripeMat);
      s.position.set(0, 0.02, 8 - i * 5);
      scene.add(s);
      stripes.push(s);
    }

    // Shared geometries/materials
    const soldierGeo = new THREE.CapsuleGeometry(0.24, 0.42, 4, 8);
    const soldierMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.35, roughness: 0.3 });
    const bulletGeo = new THREE.SphereGeometry(0.14, 6, 6);
    const bulletMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    const enemyGeo = new THREE.BoxGeometry(0.75, 0.95, 0.75);
    const enemyMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0x881337, roughness: 0.4 });
    const partGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);

    // Squad group
    const squadGroup = new THREE.Group();
    scene.add(squadGroup);
    const soldierMeshes = [];

    function syncSquadVisuals() {
      const targetVis = Math.min(30, squad);
      while (soldierMeshes.length < targetVis) {
        const m = new THREE.Mesh(soldierGeo, soldierMat);
        m.castShadow = true;
        squadGroup.add(m);
        soldierMeshes.push(m);
      }
      while (soldierMeshes.length > targetVis) {
        const m = soldierMeshes.pop();
        squadGroup.remove(m);
      }
      soldierMeshes.forEach((m, i) => {
        if (i === 0) {
          m.position.set(0, 0.5, 0);
        } else {
          const ring = Math.ceil(Math.sqrt(i));
          const a = i * 2.399;
          const r = Math.min(1.65, ring * 0.36);
          m.position.set(Math.cos(a) * r, 0.5, Math.sin(a) * r * 0.75);
        }
      });
    }

    let stage = 1;
    let squad = 6;
    let playerX = 0;
    let targetX = 0;
    const playerZ = 3.2;
    let distance = 0;
    let stageLength = 2600;
    let shootTimer = 0;
    let spawnTimer = 20;
    let state = 'playing';
    let shake = 0;
    let frame = 0;
    let destroyed = false;
    let rafId = null;

    let bullets = [];
    let gates = [];
    let enemies = [];
    let particles = [];
    let boss = null;
    const keys = { left: false, right: false };

    function removeOverlay() {
      const ov = container.querySelector('.stage-overlay');
      if (ov) ov.remove();
    }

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
      particles.forEach((p) => scene.remove(p.mesh));
      if (boss) scene.remove(boss.mesh);
      bullets = [];
      gates = [];
      enemies = [];
      particles = [];
      boss = null;
    }

    function resetStage(nextStage) {
      clearEntities();
      stage = nextStage;
      squad = Math.max(6, Math.min(24, 4 + stage * 2));
      distance = 0;
      stageLength = 2400 + stage * 450;
      state = 'playing';
      spawnTimer = 22;
      stageEl.textContent = `STAGE ${stage}`;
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
          vx: (Math.random() - 0.5) * 0.28,
          vy: 0.08 + Math.random() * 0.24,
          vz: (Math.random() - 0.5) * 0.28,
          life: 24 + Math.random() * 14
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
      if (Math.random() < 0.58) {
        const pairId = Math.random();
        const leftGood = Math.random() < 0.5;
        [-ROAD_HALF / 2, ROAD_HALF / 2].forEach((gx, idx) => {
          const isGood = idx === 0 ? leftGood : !leftGood;
          let op, val, shootable;
          if (isGood) {
            const mul = Math.random() < 0.34;
            op = mul ? 'mul' : 'add';
            val = mul ? 2 : 4 + Math.floor(Math.random() * (6 + stage * 2));
            shootable = !mul;
          } else {
            const div = Math.random() < 0.28;
            op = div ? 'div' : 'sub';
            val = div ? 2 : 5 + Math.floor(Math.random() * (6 + stage * 2));
            shootable = !div;
          }
          const gObj = { x: gx, z: -48, w: ROAD_HALF - 0.35, op, val, shootable, pairId, used: false };
          const mat = new THREE.MeshBasicMaterial({
            map: makeGateTexture(gateLabel(gObj), isGood),
            transparent: true,
            opacity: 0.92,
            side: THREE.DoubleSide
          });
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(gObj.w, 2.3, 0.22), mat);
          mesh.position.set(gx, 1.2, -48);
          scene.add(mesh);
          gObj.mesh = mesh;
          gates.push(gObj);
        });
      } else {
        const count = 4 + Math.floor(Math.random() * 4);
        const cx = (Math.random() - 0.5) * (ROAD_HALF * 1.3);
        for (let i = 0; i < count; i++) {
          const hp = Math.max(2, Math.floor(2 + stage * 1.5));
          const m = new THREE.Mesh(enemyGeo, enemyMat);
          const ex = Math.max(-ROAD_HALF + 0.6, Math.min(ROAD_HALF - 0.6, cx + (Math.random() - 0.5) * 2.4));
          const ez = -46 - Math.random() * 5;
          m.position.set(ex, 0.5, ez);
          m.castShadow = true;
          scene.add(m);
          enemies.push({ mesh: m, hp, speed: 0.22 + stage * 0.015 });
        }
      }
    }

    function spawnBoss() {
      const hp = Math.floor(65 + stage * 55 + squad * 2.2);
      const group = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 3.0, 2.2),
        new THREE.MeshStandardMaterial({ color: 0xb91c1c, emissive: 0x450a0a, roughness: 0.35 })
      );
      body.position.y = 1.5;
      body.castShadow = true;
      group.add(body);

      const hornGeo = new THREE.ConeGeometry(0.35, 1.1, 6);
      const hornMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.5 });
      [-0.85, 0.85].forEach((hx) => {
        const h = new THREE.Mesh(hornGeo, hornMat);
        h.position.set(hx, 3.35, 0);
        group.add(h);
      });

      group.position.set(0, 0, -44);
      scene.add(group);
      boss = { mesh: group, hp, maxHp: hp, speed: 0.12 };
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

      squad = Math.min(250, squad);
      if (squad >= prev) {
        window.SFX.good();
        burst(playerX, 0.8, playerZ, 0x38bdf8, 14);
      } else {
        window.SFX.bad();
        shake = 0.45;
        burst(playerX, 0.8, playerZ, 0xf43f5e, 14);
      }
      if (squad <= 0) {
        squad = 0;
        syncSquadVisuals();
        triggerGameOver();
      } else {
        syncSquadVisuals();
      }
    }

    function triggerGameOver() {
      if (state !== 'playing') return;
      state = 'gameover';
      window.SFX.boom();
      showOverlay(
        '💀 부대 전멸!',
        `STAGE ${stage}에서 3D 병사들이 모두 쓰러졌습니다.<br/>파란 게이트를 쏴서 숫자를 키워 보세요!`,
        '다시 도전하기',
        () => resetStage(stage)
      );
    }

    function triggerClear() {
      if (state !== 'playing') return;
      state = 'clear';
      window.SFX.levelUp();
      window.Arcade.updateScore('gateRunner', stage + 1);
      showOverlay(
        `🏆 STAGE ${stage} 보스 격파!`,
        `생존 병사 ${squad}명으로 3D 보스를 무찔렀습니다!`,
        `STAGE ${stage + 1} 출발 ▶`,
        () => resetStage(stage + 1)
      );
    }

    function update() {
      frame++;
      if (state !== 'playing') return;

      if (keys.left) targetX -= 0.22;
      if (keys.right) targetX += 0.22;
      targetX = Math.max(-ROAD_HALF + 0.9, Math.min(ROAD_HALF - 0.9, targetX));
      playerX += (targetX - playerX) * 0.22;
      squadGroup.position.set(playerX, 0, playerZ);

      // Running bounce animation
      soldierMeshes.forEach((m, i) => {
        m.position.y = 0.5 + Math.abs(Math.sin(frame * 0.25 + i)) * 0.16;
      });

      // Scroll stripes
      stripes.forEach((s) => {
        s.position.z += 0.38;
        if (s.position.z > 10) s.position.z -= 70;
      });

      if (!boss) {
        distance += 4.5;
        spawnTimer--;
        if (spawnTimer <= 0 && distance < stageLength - 260) {
          spawnWave();
          spawnTimer = Math.max(46, 76 - stage * 3);
        }
        if (distance >= stageLength) spawnBoss();
      }

      // Auto-shoot
      shootTimer--;
      const delay = Math.max(4, 12 - Math.floor(Math.sqrt(squad)));
      if (shootTimer <= 0 && squad > 0) {
        shootTimer = delay;
        const volleys = Math.min(5, 1 + Math.floor(squad / 12));
        const dmg = 1 + Math.floor(squad / 16);
        for (let i = 0; i < volleys; i++) {
          const offset = (i - (volleys - 1) / 2) * 0.42;
          const m = new THREE.Mesh(bulletGeo, bulletMat);
          m.position.set(playerX + offset, 0.75, playerZ - 0.7);
          scene.add(m);
          bullets.push({ mesh: m, dmg });
        }
        if (Math.random() < 0.28) window.SFX.shoot();
      }

      // Update bullets
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.mesh.position.z -= 1.05;
        if (b.mesh.position.z < -55) {
          scene.remove(b.mesh);
          bullets.splice(i, 1);
          continue;
        }
        let hit = false;
        for (const g of gates) {
          if (!g.used && g.shootable &&
              Math.abs(b.mesh.position.z - g.mesh.position.z) < 0.7 &&
              Math.abs(b.mesh.position.x - g.x) < g.w / 2) {
            if (g.op === 'add') g.val += 1;
            else if (g.op === 'sub') {
              g.val -= 1;
              if (g.val <= 0) { g.op = 'add'; g.val = 1; }
            }
            updateGateVisual(g);
            burst(b.mesh.position.x, 1.2, g.mesh.position.z, 0xfde047, 3);
            hit = true;
            break;
          }
        }
        if (hit) { scene.remove(b.mesh); bullets.splice(i, 1); continue; }

        for (let j = enemies.length - 1; j >= 0; j--) {
          const e = enemies[j];
          if (Math.abs(b.mesh.position.z - e.mesh.position.z) < 0.75 &&
              Math.abs(b.mesh.position.x - e.mesh.position.x) < 0.65) {
            e.hp -= b.dmg;
            hit = true;
            burst(e.mesh.position.x, 0.6, e.mesh.position.z, 0xfb7185, 4);
            if (e.hp <= 0) {
              scene.remove(e.mesh);
              enemies.splice(j, 1);
              window.SFX.hit();
              burst(e.mesh.position.x, 0.6, e.mesh.position.z, 0xf43f5e, 10);
            }
            break;
          }
        }
        if (hit) { scene.remove(b.mesh); bullets.splice(i, 1); continue; }

        if (boss && Math.abs(b.mesh.position.z - boss.mesh.position.z) < 1.6 &&
            Math.abs(b.mesh.position.x - boss.mesh.position.x) < 1.6) {
          boss.hp -= b.dmg;
          scene.remove(b.mesh);
          bullets.splice(i, 1);
          burst(b.mesh.position.x, 1.5, boss.mesh.position.z + 1.1, 0xfacc15, 4);
          if (boss.hp <= 0) {
            burst(boss.mesh.position.x, 1.8, boss.mesh.position.z, 0xfacc15, 30);
            scene.remove(boss.mesh);
            boss = null;
            triggerClear();
          }
        }
      }

      // Update gates
      for (let i = gates.length - 1; i >= 0; i--) {
        const g = gates[i];
        g.mesh.position.z += 0.34;
        if (!g.used && Math.abs(g.mesh.position.z - playerZ) < 0.65 && Math.abs(playerX - g.x) < g.w / 2 + 0.25) {
          applyGate(g);
          g.mesh.visible = false;
        }
        if (g.mesh.position.z > 10) {
          scene.remove(g.mesh);
          gates.splice(i, 1);
        }
      }

      // Update enemies
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        e.mesh.position.z += e.speed;
        e.mesh.rotation.y += 0.05;
        if (Math.abs(e.mesh.position.z - playerZ) < 1.1 && Math.abs(e.mesh.position.x - playerX) < 1.25) {
          squad -= Math.max(1, Math.ceil(e.hp / 2));
          scene.remove(e.mesh);
          enemies.splice(i, 1);
          shake = 0.35;
          window.SFX.bad();
          burst(playerX, 0.7, playerZ, 0xf43f5e, 8);
          if (squad <= 0) { squad = 0; syncSquadVisuals(); triggerGameOver(); }
          else syncSquadVisuals();
        } else if (e.mesh.position.z > 10) {
          scene.remove(e.mesh);
          enemies.splice(i, 1);
        }
      }

      // Boss
      if (boss) {
        boss.mesh.position.z += boss.speed;
        boss.mesh.position.x += (playerX - boss.mesh.position.x) * 0.03;
        boss.mesh.position.y = Math.abs(Math.sin(frame * 0.14)) * 0.35;
        if (boss.mesh.position.z >= playerZ - 1.4) {
          squad = 0;
          syncSquadVisuals();
          triggerGameOver();
        }
      }

      // Particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.mesh.position.x += p.vx;
        p.mesh.position.y += p.vy;
        p.mesh.position.z += p.vz;
        p.vy -= 0.015;
        p.life--;
        if (p.life <= 0) {
          scene.remove(p.mesh);
          particles.splice(i, 1);
        }
      }

      // Camera shake
      if (shake > 0.01) {
        camera.position.x = (Math.random() - 0.5) * shake;
        camera.position.y = 7.2 + (Math.random() - 0.5) * shake;
        shake *= 0.86;
      } else {
        camera.position.x += (playerX * 0.25 - camera.position.x) * 0.08;
        camera.position.y = 7.2;
      }

      squadEl.textContent = `병사: ${squad}명`;
      const pct = Math.min(100, Math.floor((distance / stageLength) * 100));
      progEl.textContent = boss ? `👹 BOSS HP: ${boss.hp}` : `진행: ${pct}%`;
    }

    function loop() {
      if (destroyed) return;
      update();
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(loop);
    }

    function onPointer(e) {
      const rect = renderer.domElement.getBoundingClientRect();
      const cx = e.touches ? e.touches[0].clientX : e.clientX;
      const norm = ((cx - rect.left) / rect.width) * 2 - 1;
      targetX = norm * (ROAD_HALF - 0.6);
    }
    const onKD = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
    };
    const onKU = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
    };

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
