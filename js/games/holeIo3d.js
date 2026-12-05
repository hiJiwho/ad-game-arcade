// Game 4: 3D 블랙홀 먹방 v2.0 (2x Denser City, 2x Snowball Growth, Rapid Eat Frenzy Multiplier)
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
          <div class="hud-chip" id="hoSize" style="color:#7dd3fc;">Lv.1 (1.2m)</div>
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

    const camera = new THREE.PerspectiveCamera(48, W / H, 0.1, 160);
    camera.position.set(0, 14, 11);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(W, H);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    host.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 1.25));
    const dl = new THREE.DirectionalLight(0xffffff, 1.25);
    dl.position.set(12, 26, 14);
    dl.castShadow = true;
    scene.add(dl);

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
      rh.rotation.x = -Math.PI / 2; rh.position.set(0, 0.01, pos); scene.add(rh);
      const rv = new THREE.Mesh(new THREE.PlaneGeometry(2.6, ARENA * 2.1), roadMat);
      rv.rotation.x = -Math.PI / 2; rv.position.set(pos, 0.012, 0); scene.add(rv);
    });

    const holeGroup = new THREE.Group();
    const voidDisc = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.08, 32), new THREE.MeshBasicMaterial({ color: 0x020617 }));
    const rimRing = new THREE.Mesh(new THREE.TorusGeometry(1.04, 0.1, 10, 36), new THREE.MeshBasicMaterial({ color: 0xa855f7 }));
    rimRing.rotation.x = Math.PI / 2; rimRing.position.y = 0.06;
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(1.24, 0.045, 8, 36), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.7 }));
    outerRing.rotation.x = Math.PI / 2; outerRing.position.y = 0.04;
    holeGroup.add(voidDisc, rimRing, outerRing);
    holeGroup.position.set(0, 0.04, 0);
    scene.add(holeGroup);

    // Dense 210-prop city with rapid snowballing growth!
    const props = [];
    const tiers = [
      { count: 72, minR: 0.5, w: 0.48, h: 0.72, d: 0.48, color: 0xfb923c, pts: 15, grow: 0.075 },
      { count: 54, minR: 1.0, w: 0.88, h: 1.45, d: 0.88, color: 0x4ade80, pts: 35, grow: 0.11 },
      { count: 40, minR: 1.45, w: 1.12, h: 0.85, d: 1.85, color: 0x38bdf8, pts: 75, grow: 0.14 },
      { count: 26, minR: 2.1, w: 2.0, h: 2.5, d: 2.0, color: 0xfacc15, pts: 160, grow: 0.2 },
      { count: 18, minR: 2.85, w: 2.8, h: 5.5, d: 2.8, color: 0xf43f5e, pts: 400, grow: 0.28 }
    ];

    for (const t of tiers) {
      const geo = new THREE.BoxGeometry(t.w, t.h, t.d);
      const mat = new THREE.MeshStandardMaterial({ color: t.color, roughness: 0.36 });
      for (let i = 0; i < t.count; i++) {
        let px = (Math.random() - 0.5) * (ARENA * 1.9);
        let pz = (Math.random() - 0.5) * (ARENA * 1.9);
        if (Math.hypot(px, pz) < 2.4) px += 3.5;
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
    let holeR = 1.2;
    let holeLv = 1;
    let eaten = 0;
    let score = 0;
    let frenzy = 0;
    let frenzyTimer = 0;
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
      if (allClear) score += 2000;
      window.SFX.levelUp();
      window.Arcade.updateScore('holeIo', score);
      const ov = document.createElement('div');
      ov.className = 'stage-overlay';
      ov.innerHTML = `<div class="overlay-card"><h3>${allClear ? '🌌 도시 완전 정복!! (+2,000)' : '🕳️ 60초 도시 먹방 종료!'}</h3><p>최종 점수: <b>${score.toLocaleString()}점</b> · 흡수: <b>${eaten}/${totalProps}</b> · 최종 크기: <b>${holeR.toFixed(1)}m</b></p><button class="primary-btn" id="hoRetry">다시 먹방하기</button></div>`;
      container.appendChild(ov);
      ov.querySelector('#hoRetry').addEventListener('click', () => window.Arcade.openGame('holeIo'));
    }

    function update() {
      if (state !== 'playing') return;
      framesLeft--;
      if (framesLeft <= 0) { finishGame(false); return; }
      if (frenzyTimer > 0) { frenzyTimer--; if (frenzyTimer === 0) frenzy = 0; }

      let vx = 0, vz = 0;
      if (keys.ArrowLeft || keys.a || keys.A) vx -= 1;
      if (keys.ArrowRight || keys.d || keys.D) vx += 1;
      if (keys.ArrowUp || keys.w || keys.W) vz -= 1;
      if (keys.ArrowDown || keys.s || keys.S) vz += 1;
      if (vx === 0 && vz === 0 && ptrActive) { vx = ptrNX; vz = ptrNZ; }
      const len = Math.hypot(vx, vz);
      if (len > 0.05) { vx /= len; vz /= len; }

      const speed = 0.22 + holeR * 0.025;
      hx = Math.max(-ARENA, Math.min(ARENA, hx + vx * speed));
      hz = Math.max(-ARENA, Math.min(ARENA, hz + vz * speed));
      holeGroup.position.set(hx, 0.04, hz);
      holeGroup.scale.set(holeR, 1, holeR);
      rimRing.rotation.z += 0.08;
      outerRing.rotation.z -= 0.05;

      for (let i = props.length - 1; i >= 0; i--) {
        const pr = props[i];
        if (!pr.falling) {
          const d = Math.hypot(pr.mesh.position.x - hx, pr.mesh.position.z - hz);
          if (holeR >= pr.reqR && d < holeR * 0.92) {
            pr.falling = true;
            eaten++;
            frenzy++;
            frenzyTimer = 50;
            const mult = frenzy >= 10 ? 3 : frenzy >= 5 ? 2 : 1;
            score += pr.pts * mult;
            holeR = Math.min(6.4, holeR + pr.grow);
            const newLv = Math.floor(holeR);
            if (newLv > holeLv) {
              holeLv = newLv;
              window.SFX.levelUp();
              window.Juice.banner(host, `🕳️ 블랙홀 진화! Lv.${holeLv}`, '#c084fc');
            } else {
              window.SFX.combo(Math.min(8, 1 + Math.floor(frenzy / 3)));
            }
            if (pr.pts >= 75) window.Juice.floatText(host, `+${pr.pts * mult}`, 50, 44, '#fde047');
            window.Arcade.updateScore('holeIo', score);
          }
        } else {
          pr.vy += 0.045;
          pr.mesh.position.y -= pr.vy;
          pr.mesh.position.x += (hx - pr.mesh.position.x) * 0.25;
          pr.mesh.position.z += (hz - pr.mesh.position.z) * 0.25;
          pr.mesh.rotation.x += 0.18;
          pr.mesh.scale.multiplyScalar(0.91);
          if (pr.mesh.position.y < -3) {
            scene.remove(pr.mesh);
            props.splice(i, 1);
            if (props.length === 0) { finishGame(true); return; }
          }
        }
      }

      const camH = 11 + holeR * 3.3;
      const camBack = 9 + holeR * 2.4;
      camera.position.x += (hx - camera.position.x) * 0.12;
      camera.position.y += (camH - camera.position.y) * 0.08;
      camera.position.z += (hz + camBack - camera.position.z) * 0.12;
      camera.lookAt(hx, 0, hz);

      timeEl.textContent = `⏱️ ${Math.ceil(framesLeft / 60)}초`;
      scoreEl.textContent = `점수: ${score.toLocaleString()}${frenzy >= 5 ? ' 🔥' : ''}`;
      sizeEl.textContent = `Lv.${holeLv} (${holeR.toFixed(1)}m)`;
      progEl.style.width = `${Math.min(100, (eaten / totalProps) * 100)}%`;
    }

    function loop() { if (destroyed) return; update(); renderer.render(scene, camera); rafId = requestAnimationFrame(loop); }
    function setPtr(e, active) {
      ptrActive = active; if (!active) return;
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
