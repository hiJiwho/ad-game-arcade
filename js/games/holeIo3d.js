// Game 4: 3D 블랙홀 먹방 (Hole.io 3D City Swallower - Three.js WebGL)
window.HoleIo3DGame = (() => {
  function create(container) {
    const W = 540;
    const H = 560;
    const ARENA = 22;

    container.innerHTML = `
      <div class="canvas-wrap">
        <div class="hud-bar">
          <div class="hud-chip" id="hoTime">⏱️ 60초</div>
          <div class="hud-chip" id="hoScore" style="color:#fde047;">점수: 0</div>
          <div class="hud-chip" id="hoSize" style="color:#7dd3fc;">블랙홀 Lv.1</div>
        </div>
        <div class="three-host" id="hoHost" style="width:${W}px;height:${H}px;"></div>
      </div>
    `;

    const host = container.querySelector('#hoHost');
    const timeEl = container.querySelector('#hoTime');
    const scoreEl = container.querySelector('#hoScore');
    const sizeEl = container.querySelector('#hoSize');

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c1328);

    const camera = new THREE.PerspectiveCamera(48, W / H, 0.1, 140);
    camera.position.set(0, 14, 11);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(W, H);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    host.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 1.15));
    const dl = new THREE.DirectionalLight(0xffffff, 1.2);
    dl.position.set(12, 26, 14);
    dl.castShadow = true;
    scene.add(dl);

    // City ground
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(ARENA * 2.4, ARENA * 2.4),
      new THREE.MeshStandardMaterial({ color: 0x172038, roughness: 0.9 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
    scene.add(new THREE.GridHelper(ARENA * 2.1, 24, 0x334155, 0x1e293b));

    // Black Hole visual (dark void disc + glowing purple ring)
    const holeGroup = new THREE.Group();
    const voidDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1, 0.08, 32),
      new THREE.MeshBasicMaterial({ color: 0x020617 })
    );
    const rimRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.04, 0.1, 10, 36),
      new THREE.MeshBasicMaterial({ color: 0xa855f7 })
    );
    rimRing.rotation.x = Math.PI / 2;
    rimRing.position.y = 0.06;
    holeGroup.add(voidDisc, rimRing);
    holeGroup.position.set(0, 0.04, 0);
    scene.add(holeGroup);

    // Spawn miniature city props of escalating sizes
    const props = [];
    const tiers = [
      { count: 48, minR: 0.45, w: 0.45, h: 0.7, d: 0.45, color: 0xfb923c, pts: 10, grow: 0.045 }, // cones/hydrants
      { count: 36, minR: 0.85, w: 0.85, h: 1.4, d: 0.85, color: 0x4ade80, pts: 25, grow: 0.075 }, // trees/bushes
      { count: 24, minR: 1.35, w: 1.1, h: 0.8, d: 1.8, color: 0x38bdf8, pts: 55, grow: 0.11 },   // cars
      { count: 16, minR: 2.05, w: 2.0, h: 2.3, d: 2.0, color: 0xfacc15, pts: 120, grow: 0.16 },  // houses
      { count: 10, minR: 2.95, w: 2.7, h: 5.2, d: 2.7, color: 0xf43f5e, pts: 300, grow: 0.24 }   // skyscrapers
    ];

    for (const t of tiers) {
      const geo = new THREE.BoxGeometry(t.w, t.h, t.d);
      const mat = new THREE.MeshStandardMaterial({ color: t.color, roughness: 0.4 });
      for (let i = 0; i < t.count; i++) {
        let px = (Math.random() - 0.5) * (ARENA * 1.9);
        let pz = (Math.random() - 0.5) * (ARENA * 1.9);
        if (Math.hypot(px, pz) < 3.2) px += 4.5;
        const m = new THREE.Mesh(geo, mat);
        m.position.set(px, t.h / 2, pz);
        m.rotation.y = Math.random() * Math.PI;
        m.castShadow = true;
        scene.add(m);
        props.push({ mesh: m, reqR: t.minR, pts: t.pts, grow: t.grow, falling: false, vy: 0 });
      }
    }

    let hx = 0, hz = 0;
    let holeR = 1.05;
    let score = 0;
    let framesLeft = 60 * 60;
    let state = 'playing';
    let destroyed = false;
    let rafId = null;

    const keys = {};
    let ptrActive = false;
    let ptrNX = 0, ptrNZ = 0;

    function finishGame() {
      state = 'gameover';
      window.SFX.levelUp();
      window.Arcade.updateScore('holeIo', score);
      const ov = document.createElement('div');
      ov.className = 'stage-overlay';
      ov.innerHTML = `
        <div class="overlay-card">
          <h3>🕳️ 60초 도시 먹방 종료!</h3>
          <p>최종 점수: <b>${score.toLocaleString()}점</b> · 최종 블랙홀 크기: <b>${holeR.toFixed(1)}m</b></p>
          <button class="primary-btn" id="hoRetry">다시 먹방하기</button>
        </div>
      `;
      container.appendChild(ov);
      ov.querySelector('#hoRetry').addEventListener('click', () => window.Arcade.openGame('holeIo'));
    }

    function update() {
      if (state !== 'playing') return;
      framesLeft--;
      if (framesLeft <= 0) { finishGame(); return; }

      let vx = 0, vz = 0;
      if (keys.ArrowLeft || keys.a || keys.A) vx -= 1;
      if (keys.ArrowRight || keys.d || keys.D) vx += 1;
      if (keys.ArrowUp || keys.w || keys.W) vz -= 1;
      if (keys.ArrowDown || keys.s || keys.S) vz += 1;
      if (vx === 0 && vz === 0 && ptrActive) { vx = ptrNX; vz = ptrNZ; }
      const len = Math.hypot(vx, vz);
      if (len > 0.05) { vx /= len; vz /= len; }

      const speed = 0.16 + holeR * 0.018;
      hx = Math.max(-ARENA, Math.min(ARENA, hx + vx * speed));
      hz = Math.max(-ARENA, Math.min(ARENA, hz + vz * speed));
      holeGroup.position.set(hx, 0.04, hz);
      holeGroup.scale.set(holeR, 1, holeR);
      rimRing.rotation.z += 0.05;

      // Swallow check
      for (let i = props.length - 1; i >= 0; i--) {
        const pr = props[i];
        if (!pr.falling) {
          const d = Math.hypot(pr.mesh.position.x - hx, pr.mesh.position.z - hz);
          if (holeR >= pr.reqR && d < holeR * 0.82) {
            pr.falling = true;
            score += pr.pts;
            holeR = Math.min(5.5, holeR + pr.grow);
            window.Arcade.updateScore('holeIo', score);
            window.SFX.coin();
          }
        } else {
          pr.vy += 0.035;
          pr.mesh.position.y -= pr.vy;
          pr.mesh.position.x += (hx - pr.mesh.position.x) * 0.2;
          pr.mesh.position.z += (hz - pr.mesh.position.z) * 0.2;
          pr.mesh.rotation.x += 0.15;
          pr.mesh.scale.multiplyScalar(0.92);
          if (pr.mesh.position.y < -3) {
            scene.remove(pr.mesh);
            props.splice(i, 1);
          }
        }
      }

      // Smooth dynamic camera zoom as hole grows
      const camH = 11 + holeR * 3.4;
      const camBack = 9 + holeR * 2.5;
      camera.position.x += (hx - camera.position.x) * 0.1;
      camera.position.y += (camH - camera.position.y) * 0.08;
      camera.position.z += (hz + camBack - camera.position.z) * 0.1;
      camera.lookAt(hx, 0, hz);

      timeEl.textContent = `⏱️ ${Math.ceil(framesLeft / 60)}초`;
      scoreEl.textContent = `점수: ${score.toLocaleString()}`;
      sizeEl.textContent = `크기: ${holeR.toFixed(1)}m`;
    }

    function loop() {
      if (destroyed) return;
      update();
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(loop);
    }

    function setPtr(e, active) {
      ptrActive = active;
      if (!active) return;
      const rect = renderer.domElement.getBoundingClientRect();
      const cx = e.touches ? e.touches[0].clientX : e.clientX;
      const cy = e.touches ? e.touches[0].clientY : e.clientY;
      ptrNX = ((cx - rect.left) / rect.width) * 2 - 1;
      ptrNZ = ((cy - rect.top) / rect.height) * 2 - 1;
    }

    const onDown = (e) => setPtr(e, true);
    const onMove = (e) => { if (ptrActive) setPtr(e, true); };
    const onUp = () => { ptrActive = false; };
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
