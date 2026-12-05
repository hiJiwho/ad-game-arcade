// Game 3: 3D 헬릭스 점프 PRO (Helix Jump 3D — Shattering Debris, Squash/Stretch, Multi-Stage)
window.HelixJump3DGame = (() => {
  const THEMES = [
    { bg: 0x0b1024, normal: 0x38bdf8, hazard: 0xf43f5e },
    { bg: 0x160b29, normal: 0xc084fc, hazard: 0xf97316 },
    { bg: 0x071f1c, normal: 0x2dd4bf, hazard: 0xef4444 }
  ];

  function create(container) {
    const W = 460;
    const H = 600;
    const SECTORS = 12;
    const FLOOR_GAP = 3.2;

    container.innerHTML = `
      <div class="canvas-wrap">
        <div class="hud-bar">
          <div class="hud-chip" id="hjStage">STAGE 1</div>
          <div class="hud-chip" id="hjScore" style="color:#fde047;">점수: 0</div>
          <div class="hud-chip" id="hjCombo">콤보: 0</div>
        </div>
        <div class="stage-prog-bar"><div class="stage-prog-fill" id="hjProg" style="width:0%"></div></div>
        <div class="three-host" id="hjHost" style="width:${W}px;height:${H}px;"></div>
      </div>
    `;

    const host = container.querySelector('#hjHost');
    const stageEl = container.querySelector('#hjStage');
    const scoreEl = container.querySelector('#hjScore');
    const comboEl = container.querySelector('#hjCombo');
    const progEl = container.querySelector('#hjProg');

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(48, W / H, 0.1, 100);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(W, H);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    host.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 1.25));
    const dl = new THREE.DirectionalLight(0xffffff, 1.2);
    dl.position.set(6, 15, 10);
    scene.add(dl);

    const towerGroup = new THREE.Group();
    scene.add(towerGroup);

    const ballMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, roughness: 0.18 });
    const fireMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, roughness: 0.1 });
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.46, 20, 20), ballMat);
    ball.position.set(0, 1.8, 2.25);
    scene.add(ball);

    const arcAngle = (Math.PI * 2) / SECTORS;
    const sectorGeo = new THREE.CylinderGeometry(3.2, 3.2, 0.45, 8, 1, false, 0, arcAngle * 0.94);

    let stage = 1;
    let totalFloors = 24;
    let floors = [];
    let debris = [];
    let finishY = 0;
    let ballY = 1.8;
    let ballVy = 0;
    let rotY = 0;
    let score = 0;
    let streak = 0;
    let currentFloor = 0;
    let state = 'playing';
    let dragging = false;
    let lastX = 0;
    let destroyed = false;
    let rafId = null;
    const keys = {};

    function removeOverlay() {
      const ov = container.querySelector('.stage-overlay');
      if (ov) ov.remove();
    }

    function showOverlay(title, desc, btnText, onClick) {
      removeOverlay();
      const ov = document.createElement('div');
      ov.className = 'stage-overlay';
      ov.innerHTML = `<div class="overlay-card"><h3>${title}</h3><p>${desc}</p><button class="primary-btn" id="hjBtn">${btnText}</button></div>`;
      container.appendChild(ov);
      ov.querySelector('#hjBtn').addEventListener('click', onClick);
    }

    function buildStage(st) {
      stage = st;
      removeOverlay();
      while (towerGroup.children.length > 0) towerGroup.remove(towerGroup.children[0]);
      debris.forEach((d) => scene.remove(d.mesh));
      debris = [];
      floors = [];

      const theme = THEMES[(st - 1) % THEMES.length];
      scene.background = new THREE.Color(theme.bg);
      scene.fog = new THREE.Fog(theme.bg, 16, 42);

      totalFloors = 22 + Math.min(12, st * 2);
      const pillarH = totalFloors * FLOOR_GAP + 14;
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(1.15, 1.15, pillarH, 20),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.25 })
      );
      pillar.position.y = -pillarH / 2 + 4;
      towerGroup.add(pillar);

      const normalMat = new THREE.MeshStandardMaterial({ color: theme.normal, roughness: 0.3, metalness: 0.12 });
      const hazardMat = new THREE.MeshStandardMaterial({ color: theme.hazard, emissive: 0x7f1d1d, roughness: 0.28 });
      const finishMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x15803d, roughness: 0.3 });

      for (let f = 0; f < totalFloors; f++) {
        const y = -f * FLOOR_GAP;
        const types = new Array(SECTORS).fill('normal');
        const gapStart = Math.floor(Math.random() * SECTORS);
        const gapSize = f === 0 ? 3 : 2 + (Math.random() < 0.35 ? 1 : 0);
        for (let g = 0; g < gapSize; g++) types[(gapStart + g) % SECTORS] = 'gap';
        if (f > 0) {
          const hazards = Math.min(4, 1 + Math.floor((f + st * 2) / 7));
          for (let h = 0; h < hazards; h++) {
            const idx = (gapStart + gapSize + 1 + h * 2) % SECTORS;
            if (types[idx] === 'normal') types[idx] = 'hazard';
          }
        }
        const fGroup = new THREE.Group();
        fGroup.position.y = y;
        for (let s = 0; s < SECTORS; s++) {
          if (types[s] === 'gap') continue;
          const m = new THREE.Mesh(sectorGeo, types[s] === 'hazard' ? hazardMat : normalMat);
          m.rotation.y = s * arcAngle;
          fGroup.add(m);
        }
        towerGroup.add(fGroup);
        floors.push({ y, types, group: fGroup, cleared: false });
      }

      finishY = -totalFloors * FLOOR_GAP;
      const finishDisk = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 0.6, 28), finishMat);
      finishDisk.position.y = finishY;
      towerGroup.add(finishDisk);

      ballY = 1.8;
      ballVy = 0;
      rotY = 0;
      streak = 0;
      currentFloor = 0;
      state = 'playing';
      camera.position.set(0, 5.5, 11.5);
      camera.lookAt(0, 0, 0);
      stageEl.textContent = `STAGE ${stage}`;
      progEl.style.width = '0%';
    }

    function shatterFloor(fl) {
      const children = [...fl.group.children];
      towerGroup.remove(fl.group);
      for (const m of children) {
        const worldAngle = m.rotation.y + rotY;
        const clone = m.clone();
        clone.position.set(Math.sin(worldAngle) * 1.4, fl.y, Math.cos(worldAngle) * 1.4);
        clone.rotation.y = worldAngle;
        scene.add(clone);
        debris.push({
          mesh: clone,
          vx: Math.sin(worldAngle) * (0.14 + Math.random() * 0.1),
          vy: 0.08 + Math.random() * 0.12,
          vz: Math.cos(worldAngle) * (0.14 + Math.random() * 0.1),
          rx: (Math.random() - 0.5) * 0.15,
          rz: (Math.random() - 0.5) * 0.15,
          life: 32
        });
      }
    }

    function getSectorAtBall() {
      let a = (-rotY) % (Math.PI * 2);
      if (a < 0) a += Math.PI * 2;
      return Math.floor(a / arcAngle) % SECTORS;
    }

    function update() {
      // Animate debris even during win/lose
      for (let i = debris.length - 1; i >= 0; i--) {
        const d = debris[i];
        d.mesh.position.x += d.vx;
        d.mesh.position.y += d.vy;
        d.mesh.position.z += d.vz;
        d.mesh.rotation.x += d.rx;
        d.mesh.rotation.z += d.rz;
        d.vy -= 0.018;
        d.life--;
        if (d.life <= 0) { scene.remove(d.mesh); debris.splice(i, 1); }
      }

      if (state !== 'playing') return;

      if (keys.ArrowLeft || keys.a) rotY -= 0.068;
      if (keys.ArrowRight || keys.d) rotY += 0.068;
      towerGroup.rotation.y = rotY;

      ballVy -= 0.0185;
      ballY += ballVy;

      // Squash & stretch recovery
      ball.scale.x += (1 - ball.scale.x) * 0.2;
      ball.scale.y += (1 - ball.scale.y) * 0.2;
      ball.scale.z += (1 - ball.scale.z) * 0.2;

      while (currentFloor < totalFloors && ballY < floors[currentFloor].y - 0.5) {
        const fl = floors[currentFloor];
        if (!fl.cleared) {
          fl.cleared = true;
          shatterFloor(fl);
          streak++;
          score += 10 * streak;
          window.Arcade.updateScore('helixJump', score);
          window.SFX.combo(streak);
        }
        currentFloor++;
      }

      if (currentFloor < totalFloors) {
        const fl = floors[currentFloor];
        const surfaceY = fl.y + 0.68;
        if (ballY <= surfaceY && ballVy < 0) {
          const sec = getSectorAtBall();
          const type = fl.types[sec];
          if (type !== 'gap') {
            if (streak >= 2) {
              fl.cleared = true;
              shatterFloor(fl);
              currentFloor++;
              score += 60;
              streak = 0;
              ballVy = 0.34;
              ball.scale.set(1.35, 0.65, 1.35);
              window.SFX.smash();
              window.Juice.banner(host, '🔥 파이어볼 스매시!', '#fb923c');
            } else if (type === 'hazard') {
              state = 'gameover';
              window.SFX.boom();
              window.Juice.flash(host, 'rgba(244,63,94,0.4)');
              window.Arcade.updateScore('helixJump', score);
              showOverlay('💥 빨간 발판 충돌!', `STAGE ${stage} · 점수: <b>${score.toLocaleString()}점</b>`, '다시 도전하기', () => buildStage(stage));
              return;
            } else {
              ballY = surfaceY;
              ballVy = 0.335;
              ball.scale.set(1.3, 0.72, 1.3);
              streak = 0;
              window.SFX.hit();
            }
          }
        }
      } else if (ballY <= finishY + 0.75) {
        state = 'win';
        score += 300 * stage;
        window.Arcade.updateScore('helixJump', score);
        window.SFX.levelUp();
        window.Juice.flash(host, 'rgba(74,222,128,0.35)');
        showOverlay(`🏆 STAGE ${stage} 완주!`, `점수: <b>${score.toLocaleString()}점</b>`, `STAGE ${stage + 1} 출발 ▶`, () => buildStage(stage + 1));
        return;
      }

      ball.position.y = ballY;
      ball.material = streak >= 2 ? fireMat : ballMat;
      const targetCamY = Math.min(camera.position.y, ballY + 4.8);
      camera.position.y += (targetCamY - camera.position.y) * 0.14;
      camera.lookAt(0, camera.position.y - 4.2, 0);

      scoreEl.textContent = `점수: ${score.toLocaleString()}`;
      comboEl.textContent = streak >= 2 ? `🔥 파이어볼 ×${streak}` : `콤보: ${streak}`;
      progEl.style.width = `${Math.min(100, (currentFloor / totalFloors) * 100)}%`;
    }

    function loop() {
      if (destroyed) return;
      update();
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(loop);
    }

    const onDown = (e) => { dragging = true; lastX = e.touches ? e.touches[0].clientX : e.clientX; };
    const onMove = (e) => {
      if (!dragging) return;
      const cx = e.touches ? e.touches[0].clientX : e.clientX;
      rotY += (cx - lastX) * 0.012;
      lastX = cx;
    };
    const onUp = () => { dragging = false; };
    const onKD = (e) => { keys[e.key] = true; };
    const onKU = (e) => { keys[e.key] = false; };

    renderer.domElement.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    renderer.domElement.addEventListener('touchstart', onDown, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onUp);
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);

    buildStage(1);
    loop();

    return {
      destroy() {
        destroyed = true;
        if (rafId) cancelAnimationFrame(rafId);
        renderer.domElement.removeEventListener('mousedown', onDown);
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        renderer.domElement.removeEventListener('touchstart', onDown);
        window.removeEventListener('touchmove', onMove);
        window.removeEventListener('touchend', onUp);
        window.removeEventListener('keydown', onKD);
        window.removeEventListener('keyup', onKU);
        renderer.dispose();
      }
    };
  }

  return { create };
})();
