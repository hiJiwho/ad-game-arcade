// Game 4: 3D 블랙홀 먹방 PRO (Hole.io 3D — City Roads, Level-Up Banners, All-Clear Bonus)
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
          <div class="hud-chip" id="hoSize" style="color:#7dd3fc;">Lv.1 (1.1m)</div>
        </div>
        <div class="stage-prog-bar"><div class="stage-prog-fill" id="hoProg" style="width:0%"></div></div>
        <div class="three-host" id="hoHost" style="width:${W}px;height:${H}px;"></div>
      </div>
    `;

    const host = container.querySelector('#hoHost');
    const timeEl = container.querySelector('#hoTime');
    const scoreEl = container.querySelector('#hoScore');
    const sizeEl = container.querySelector('#hoSize');
    const progEl = container.querySelector('#hoProg');

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c1328);

    const camera = new THREE.PerspectiveCamera(48, W / H, 0.1, 140);
    camera.position.set(0, 14, 11);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(W, H);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    host.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 1.2));
    const dl = new THREE.DirectionalLight(0xffffff, 1.25);
    dl.position.set(12, 26, 14);
    dl.castShadow = true;
    scene.add(dl);

    // City ground + cross roads
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(ARENA * 2.4, ARENA * 2.4),
      new THREE.MeshStandardMaterial({ color: 0x172038, roughness: 0.9 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const roadMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });
    [-10, 0, 10].forEach((pos) => {
      const rh = new THREE.Mesh(new THREE.PlaneGeometry(ARENA * 2.1, 2.6), roadMat);
      rh.rotation.x = -Math.PI / 2;
      rh.position.set(0, 0.01, pos);
      scene.add(rh);
      const rv = new THREE.Mesh(new THREE.PlaneGeometry(2.6, ARENA * 2.1), roadMat);
      rv.rotation.x = -Math.PI / 2;
      rv.position.set(pos, 0.012, 0);
      scene.add(rv);
    });

    // Black Hole with dual glowing vortex rings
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
    const outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.22, 0.04, 8, 36),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 })
    );
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.y = 0.04;
    holeGroup.add(voidDisc, rimRing, outerRing);
    holeGroup.position.set(0, 0.04, 0);
    scene.add(holeGroup);

    const props = [];
    const tiers = [
      { count: 48, minR: 0.45, w: 0.45, h: 0.72, d: 0.45, color: 0xfb923c, pts: 10, grow: 0.045 },
      { count: 36, minR: 0.85, w: 0.85, h: 1.45, d: 0.85, color: 0x4ade80, pts: 25, grow: 0.075 },
      { count: 24, minR: 1.35, w: 1.1, h: 0.82, d: 1.85, color: 0x38bdf8, pts: 55, grow: 0.11 },
      { count: 16, minR: 2.05, w: 2.0, h: 2.4, d: 2.0, color: 0xfacc15, pts: 120, grow: 0.16 },
      { count: 10, minR: 2.9, w: 2.7, h: 5.4, d: 2.7, color: 0xf43f5e, pts: 300, grow: 0.24 }
    ];

    for (const t of tiers) {
      const geo = new THREE.BoxGeometry(t.w, t.h, t.d);
      const mat = new THREE.MeshStandardMaterial({ color: t.color, roughness: 0.38 });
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
    const totalProps = props.length;

    let hx = 0, hz = 0;
    let holeR = 1.05;
    let holeLv = 1;
    let eaten = 0;
    let score = 0;
    let framesLeft = 60 * 60;
    let state = 'playing';
    let destroyed = false;
    let rafId = null;

    const keys = {};
    let ptrActive = false;
    let ptrNX = 0, ptrNZ = 0;

    function finishGame(allClear = false) {
      if (state !== 'playing') return;
      state = 'gameover';
      if (allClear) score += 1000;
      window.SFX.levelUp();
      window.Arcade.updateScore('holeIo', score);
      const ov = document.createElement('div');
      ov.className = 'stage-overlay';
      ov.innerHTML = `
        <div class="overlay-card">
          <h3>${allClear ? '🌌 도시 완전 정복!! (+1,000)' : '🕳️ 60초 도시 먹방 종료!'}</h3>
          <p>최종 점수: <b>${score.toLocaleString()}점</b> · 흡수: <b>${eaten}/${totalProps}</b> · 최종 크기: <b>${holeR.toFixed(1)}m</b></p>
          <button class="primary-btn" id="hoRetry">다시 먹방하기</button>
        </div>
      `;
      container.appendChild(ov);
      ov.querySelector('#hoRetry').addEventListener('click', () => window.Arcade.openGame('holeIo'));
    }

    function update() {
      if (state !== 'playing') return;
      framesLeft--;
      if (framesLeft <= 0) { finishGame(false); return; }

      let vx = 0, vz = 0;
      if (keys.ArrowLeft || keys.a || keys.A) vx -= 1;
      if (keys.ArrowRight || keys.d || keys.D) vx += 1;
      if (keys.ArrowUp || keys.w || keys.W) vz -= 1;
      if (keys.ArrowDown || keys.s || keys.S) vz += 1;
      if (vx === 0 && vz === 0 && ptrActive) { vx = ptrNX; vz = ptrNZ; }
      const len = Math.hypot(vx, vz);
      if (len > 0.05) { vx /= len; vz /= len; }

      const speed = 0.17 + holeR * 0.018;
      hx = Math.max(-ARENA, Math.min(ARENA, hx + vx * speed));
      hz = Math.max(-ARENA, Math.min(ARENA, hz + vz * speed));
      holeGroup.position.set(hx, 0.04, hz);
      holeGroup.scale.set(holeR, 1, holeR);
      rimRing.rotation.z += 0.06;
      outerRing.rotation.z -= 0.04;

      for (let i = props.length - 1; i >= 0; i--) {
        const pr = props[i];
        if (!pr.falling) {
          const d = Math.hypot(pr.mesh.position.x - hx, pr.mesh.position.z - hz);
          if (holeR >= pr.reqR && d < holeR * 0.85) {
            pr.falling = true;
            eaten++;
            score += pr.pts;
            holeR = Math.min(5.6, holeR + pr.grow);
            const newLv = Math.floor(holeR);
            if (newLv > holeLv) {
              holeLv = newLv;
              window.SFX.levelUp();
              window.Juice.banner(host, `🕳️ 블랙홀 진화! Lv.${holeLv}`, '#c084fc');
            } else {
              window.SFX.coin();
            }
            if (pr.pts >= 55) window.Juice.floatText(host, `+${pr.pts}`, 50, 44, '#fde047');
            window.Arcade.updateScore('holeIo', score);
          }
        } else {
          pr.vy += 0.036;
          pr.mesh.position.y -= pr.vy;
          pr.mesh.position.x += (hx - pr.mesh.position.x) * 0.22;
          pr.mesh.position.z += (hz - pr.mesh.position.z) * 0.22;
          pr.mesh.rotation.x += 0.16;
          pr.mesh.scale.multiplyScalar(0.92);
          if (pr.mesh.position.y < -3) {
            scene.remove(pr.mesh);
            props.splice(i, 1);
            if (props.length === 0) { finishGame(true); return; }
          }
        }
      }

      const camH = 11 + holeR * 3.4;
      const camBack = 9 + holeR * 2.5;
      camera.position.x += (hx - camera.position.x) * 0.1;
      camera.position.y += (camH - camera.position.y) * 0.08;
      camera.position.z += (hz + camBack - camera.position.z) * 0.1;
      camera.lookAt(hx, 0, hz);

      timeEl.textContent = `⏱️ ${Math.ceil(framesLeft / 60)}초`;
      scoreEl.textContent = `점수: ${score.toLocaleString()}`;
      sizeEl.textContent = `Lv.${holeLv} (${holeR.toFixed(1)}m)`;
      progEl.style.width = `${Math.min(100, (eaten / totalProps) * 100)}%`;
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
