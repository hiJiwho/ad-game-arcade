// Game 3: 3D 헬릭스 점프 (Helix Jump 3D - Three.js WebGL)
window.HelixJump3DGame = (() => {
  function create(container) {
    const W = 460;
    const H = 600;
    const SECTORS = 12;
    const FLOOR_GAP = 3.2;
    const TOTAL_FLOORS = 26;

    container.innerHTML = `
      <div class="canvas-wrap">
        <div class="hud-bar">
          <div class="hud-chip" id="hjScore" style="color:#fde047;">점수: 0</div>
          <div class="hud-chip" id="hjFloor">남은 층: ${TOTAL_FLOORS}</div>
          <div class="hud-chip" id="hjCombo">콤보: 0</div>
        </div>
        <div class="three-host" id="hjHost" style="width:${W}px;height:${H}px;"></div>
      </div>
    `;

    const host = container.querySelector('#hjHost');
    const scoreEl = container.querySelector('#hjScore');
    const floorEl = container.querySelector('#hjFloor');
    const comboEl = container.querySelector('#hjCombo');

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1024);
    scene.fog = new THREE.Fog(0x0b1024, 16, 42);

    const camera = new THREE.PerspectiveCamera(48, W / H, 0.1, 100);
    camera.position.set(0, 5.5, 11.5);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(W, H);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    host.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 1.2));
    const dl = new THREE.DirectionalLight(0xffffff, 1.15);
    dl.position.set(6, 15, 10);
    scene.add(dl);

    const towerGroup = new THREE.Group();
    scene.add(towerGroup);

    // Central pillar
    const pillarH = TOTAL_FLOORS * FLOOR_GAP + 14;
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.15, pillarH, 20),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.25 })
    );
    pillar.position.y = -pillarH / 2 + 4;
    towerGroup.add(pillar);

    const normalMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35, metalness: 0.1 });
    const hazardMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0x881337, roughness: 0.3 });
    const finishMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x15803d, roughness: 0.3 });

    // Build floors
    const floors = [];
    const arcAngle = (Math.PI * 2) / SECTORS;
    const sectorGeo = new THREE.CylinderGeometry(3.2, 3.2, 0.45, 8, 1, false, 0, arcAngle * 0.94);

    for (let f = 0; f < TOTAL_FLOORS; f++) {
      const y = -f * FLOOR_GAP;
      const types = new Array(SECTORS).fill('normal');
      const gapStart = Math.floor(Math.random() * SECTORS);
      const gapSize = f === 0 ? 3 : 2 + (Math.random() < 0.4 ? 1 : 0);
      for (let g = 0; g < gapSize; g++) {
        types[(gapStart + g) % SECTORS] = 'gap';
      }
      if (f > 0) {
        const hazards = Math.min(3, 1 + Math.floor(f / 8));
        for (let h = 0; h < hazards; h++) {
          const idx = (gapStart + gapSize + 1 + h * 3) % SECTORS;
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

    // Finish floor at bottom
    const finishY = -TOTAL_FLOORS * FLOOR_GAP;
    const finishDisk = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 0.6, 28), finishMat);
    finishDisk.position.y = finishY;
    towerGroup.add(finishDisk);

    // Bouncing ball at fixed Z = 2.25
    const ballMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, roughness: 0.2 });
    const fireMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, roughness: 0.1 });
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 18), ballMat);
    ball.position.set(0, 1.8, 2.25);
    scene.add(ball);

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

    function showOverlay(title, desc, btnText) {
      const ov = document.createElement('div');
      ov.className = 'stage-overlay';
      ov.innerHTML = `<div class="overlay-card"><h3>${title}</h3><p>${desc}</p><button class="primary-btn" id="hjBtn">${btnText}</button></div>`;
      container.appendChild(ov);
      ov.querySelector('#hjBtn').addEventListener('click', () => window.Arcade.openGame('helixJump'));
    }

    function getSectorAtBall() {
      // Ball is at world angle 0 (+Z). Platform sector s spans [s*arc + rotY, (s+1)*arc + rotY]
      // Three.js CylinderGeometry theta=0 starts at +Z and goes counter-clockwise around +Y
      let a = (-rotY) % (Math.PI * 2);
      if (a < 0) a += Math.PI * 2;
      return Math.floor(a / arcAngle) % SECTORS;
    }

    function update() {
      if (state !== 'playing') return;

      if (keys.ArrowLeft || keys.a) rotY -= 0.065;
      if (keys.ArrowRight || keys.d) rotY += 0.065;
      towerGroup.rotation.y = rotY;

      ballVy -= 0.018;
      ballY += ballVy;

      // Check passing floors
      while (currentFloor < TOTAL_FLOORS && ballY < floors[currentFloor].y - 0.5) {
        const fl = floors[currentFloor];
        if (!fl.cleared) {
          fl.cleared = true;
          towerGroup.remove(fl.group);
          streak++;
          score += 10 * streak;
          window.Arcade.updateScore('helixJump', score);
          window.SFX.coin();
        }
        currentFloor++;
      }

      // Check collision with currentFloor top surface
      if (currentFloor < TOTAL_FLOORS) {
        const fl = floors[currentFloor];
        const surfaceY = fl.y + 0.68;
        if (ballY <= surfaceY && ballVy < 0) {
          const sec = getSectorAtBall();
          const type = fl.types[sec];
          if (type !== 'gap') {
            if (streak >= 2) {
              // FIREBALL SMASH!
              fl.cleared = true;
              towerGroup.remove(fl.group);
              currentFloor++;
              score += 50;
              streak = 0;
              ballVy = 0.34;
              window.SFX.levelUp();
            } else if (type === 'hazard') {
              state = 'gameover';
              window.SFX.boom();
              window.Arcade.updateScore('helixJump', score);
              showOverlay('💥 빨간 발판 충돌!', `점수: <b>${score.toLocaleString()}점</b>`, '다시 도전하기');
              return;
            } else {
              ballY = surfaceY;
              ballVy = 0.33;
              streak = 0;
              window.SFX.hit();
            }
          }
        }
      } else if (ballY <= finishY + 0.75) {
        state = 'win';
        score += 300;
        window.Arcade.updateScore('helixJump', score);
        window.SFX.levelUp();
        showOverlay('🏆 3D 타워 완주 성공!', `최종 점수: <b>${score.toLocaleString()}점</b>`, '새 타워 도전 ▶');
        return;
      }

      ball.position.y = ballY;
      ball.material = streak >= 2 ? fireMat : ballMat;
      const targetCamY = Math.min(camera.position.y, ballY + 4.8);
      camera.position.y += (targetCamY - camera.position.y) * 0.14;
      camera.lookAt(0, camera.position.y - 4.2, 0);

      scoreEl.textContent = `점수: ${score.toLocaleString()}`;
      floorEl.textContent = `남은 층: ${Math.max(0, TOTAL_FLOORS - currentFloor)}`;
      comboEl.textContent = streak >= 2 ? `🔥 파이어볼 ×${streak}` : `콤보: ${streak}`;
    }

    function loop() {
      if (destroyed) return;
      update();
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(loop);
    }

    const onDown = (e) => {
      dragging = true;
      lastX = e.touches ? e.touches[0].clientX : e.clientX;
    };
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
