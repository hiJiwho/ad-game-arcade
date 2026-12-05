// Game 2: 3D 숫자 큐브 2048 PRO (Chain Cube 3D — Magnet Snap, Shockwave Rings, Chain Combos)
window.Cube20483DGame = (() => {
  const COLORS = {
    2: '#38bdf8', 4: '#818cf8', 8: '#c084fc', 16: '#f472b6', 32: '#fb7185',
    64: '#fb923c', 128: '#facc15', 256: '#4ade80', 512: '#2dd4bf', 1024: '#f97316', 2048: '#ef4444'
  };

  const texCache = {};
  function getCubeMaterial(val) {
    if (!texCache[val]) {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 256;
      const ctx = c.getContext('2d');
      const bg = COLORS[val] || '#e11d48';
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 256, 256);
      const grad = ctx.createLinearGradient(0, 0, 256, 256);
      grad.addColorStop(0, 'rgba(255,255,255,0.28)');
      grad.addColorStop(1, 'rgba(0,0,0,0.18)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 18;
      ctx.strokeRect(9, 9, 238, 238);
      ctx.fillStyle = '#ffffff';
      ctx.font = val >= 1024 ? '900 84px sans-serif' : val >= 128 ? '900 100px sans-serif' : '900 124px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(val), 128, 134);
      const tex = new THREE.CanvasTexture(c);
      texCache[val] = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.22, metalness: 0.14 });
    }
    return texCache[val];
  }

  function create(container) {
    const W = 480;
    const H = 600;

    container.innerHTML = `
      <div class="canvas-wrap">
        <div class="hud-bar">
          <div class="hud-chip" id="c2048Score" style="color:#fde047;">점수: 0</div>
          <div class="hud-chip" id="c2048Max">최대 큐브: 4</div>
          <div class="hud-chip" id="c2048Next">다음 발사: 2</div>
        </div>
        <div class="three-host" id="c2048Host" style="width:${W}px;height:${H}px;"></div>
      </div>
    `;

    const host = container.querySelector('#c2048Host');
    const scoreEl = container.querySelector('#c2048Score');
    const maxEl = container.querySelector('#c2048Max');
    const nextEl = container.querySelector('#c2048Next');

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090f24);
    scene.fog = new THREE.Fog(0x090f24, 18, 42);

    const camera = new THREE.PerspectiveCamera(48, W / H, 0.1, 100);
    camera.position.set(0, 9.5, 11.2);
    camera.lookAt(0, 0.4, -2.5);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(W, H);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    host.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 1.2));
    const dl = new THREE.DirectionalLight(0xffffff, 1.25);
    dl.position.set(5, 14, 8);
    dl.castShadow = true;
    scene.add(dl);

    const LANE_W = 6.6;
    const LANE_LEN = 15;
    const BACK_Z = -9.5;
    const LAUNCH_Z = 4.6;
    const DANGER_Z = 2.6;

    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(LANE_W, 0.4, LANE_LEN),
      new THREE.MeshStandardMaterial({ color: 0x17203d, roughness: 0.65 })
    );
    floor.position.set(0, -0.2, -2);
    floor.receiveShadow = true;
    scene.add(floor);

    const wallMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4 });
    [-LANE_W / 2 - 0.2, LANE_W / 2 + 0.2].forEach((wx) => {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.2, LANE_LEN), wallMat);
      w.position.set(wx, 0.4, -2);
      scene.add(w);
    });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(LANE_W + 0.8, 1.4, 0.4), wallMat);
    backWall.position.set(0, 0.5, BACK_Z - 0.2);
    scene.add(backWall);

    const dangerLine = new THREE.Mesh(
      new THREE.BoxGeometry(LANE_W, 0.05, 0.14),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e })
    );
    dangerLine.position.set(0, 0.03, DANGER_Z);
    scene.add(dangerLine);

    const aimLine = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.04, 11.5),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.6 })
    );
    aimLine.position.set(0, 0.05, -0.8);
    scene.add(aimLine);

    const CUBE_SIZE = 1.15;
    const cubeGeo = new THREE.BoxGeometry(CUBE_SIZE, CUBE_SIZE, CUBE_SIZE);
    const sparkGeo = new THREE.BoxGeometry(0.2, 0.2, 0.2);
    const ringGeo = new THREE.TorusGeometry(0.7, 0.08, 8, 28);

    let score = 0;
    let maxVal = 4;
    let aimX = 0;
    let state = 'playing';
    let cubes = [];
    let sparks = [];
    let rings = [];
    let activeCube = null;
    let shootCooldown = 0;
    let chainCount = 0;
    let chainResetTimer = 0;
    let destroyed = false;
    let rafId = null;

    function pickSpawnVal() {
      const opts = maxVal >= 64 ? [2, 4, 8, 16] : maxVal >= 16 ? [2, 4, 8] : [2, 4];
      return opts[Math.floor(Math.random() * opts.length)];
    }

    function createCubeObj(val, x, y, z) {
      const mesh = new THREE.Mesh(cubeGeo, getCubeMaterial(val));
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
      return { mesh, val, vx: 0, vy: 0, vz: 0, age: 0, merged: false, popScale: 1 };
    }

    function prepareLauncher() {
      const val = pickSpawnVal();
      activeCube = createCubeObj(val, aimX, CUBE_SIZE / 2, LAUNCH_Z);
      nextEl.textContent = `다음 발사: ${val}`;
    }

    function launchCube() {
      if (state !== 'playing' || !activeCube || shootCooldown > 0) return;
      activeCube.vz = -0.56;
      cubes.push(activeCube);
      activeCube = null;
      shootCooldown = 20;
      chainCount = 0;
      window.SFX.shoot();
    }

    function spawnMergeFX(x, y, z, colorStr) {
      const mat = new THREE.MeshBasicMaterial({ color: colorStr });
      for (let i = 0; i < 14; i++) {
        const m = new THREE.Mesh(sparkGeo, mat);
        m.position.set(x, y, z);
        scene.add(m);
        sparks.push({
          mesh: m,
          vx: (Math.random() - 0.5) * 0.28,
          vy: 0.12 + Math.random() * 0.24,
          vz: (Math.random() - 0.5) * 0.28,
          life: 24
        });
      }
      const rm = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({ color: colorStr, transparent: true, opacity: 0.9 })
      );
      rm.rotation.x = Math.PI / 2;
      rm.position.set(x, 0.12, z);
      scene.add(rm);
      rings.push({ mesh: rm, life: 22 });
    }

    function triggerGameOver() {
      if (state !== 'playing') return;
      state = 'gameover';
      window.SFX.boom();
      window.Arcade.updateScore('cube2048', score);
      const ov = document.createElement('div');
      ov.className = 'stage-overlay';
      ov.innerHTML = `
        <div class="overlay-card">
          <h3>💥 레인 초과! 게임 오버</h3>
          <p>최종 점수: <b>${score.toLocaleString()}점</b> · 최대 큐브: <b>${maxVal}</b></p>
          <button class="primary-btn" id="c2048Retry">다시 도전하기</button>
        </div>
      `;
      container.appendChild(ov);
      ov.querySelector('#c2048Retry').addEventListener('click', () => window.Arcade.openGame('cube2048'));
    }

    function update() {
      if (state !== 'playing') return;

      if (chainResetTimer > 0) {
        chainResetTimer--;
        if (chainResetTimer === 0) chainCount = 0;
      }

      if (shootCooldown > 0) {
        shootCooldown--;
        if (shootCooldown === 0 && !activeCube) prepareLauncher();
      }

      if (activeCube) {
        activeCube.mesh.position.x += (aimX - activeCube.mesh.position.x) * 0.32;
        aimLine.position.x = activeCube.mesh.position.x;
        aimLine.visible = true;
      } else {
        aimLine.visible = false;
      }

      const half = CUBE_SIZE / 2;
      const boundX = LANE_W / 2 - half - 0.05;

      for (const c of cubes) {
        c.age++;
        c.vy -= 0.022;
        c.mesh.position.x += c.vx;
        c.mesh.position.y += c.vy;
        c.mesh.position.z += c.vz;

        if (c.popScale > 1) {
          c.popScale = Math.max(1, c.popScale - 0.04);
          c.mesh.scale.setScalar(c.popScale);
        }

        if (c.mesh.position.y < half) {
          c.mesh.position.y = half;
          c.vy = Math.abs(c.vy) > 0.06 ? -c.vy * 0.3 : 0;
        }
        if (c.mesh.position.x < -boundX) { c.mesh.position.x = -boundX; c.vx *= -0.5; }
        if (c.mesh.position.x > boundX) { c.mesh.position.x = boundX; c.vx *= -0.5; }
        if (c.mesh.position.z < BACK_Z + half + 0.05) {
          c.mesh.position.z = BACK_Z + half + 0.05;
          c.vz *= -0.25;
        }
        c.vx *= 0.92;
        c.vz *= 0.94;
        if (Math.abs(c.vx) < 0.002) c.vx = 0;
        if (Math.abs(c.vz) < 0.002) c.vz = 0;

        if (c.age > 55 && c.mesh.position.z > DANGER_Z && Math.abs(c.vz) < 0.05) {
          triggerGameOver();
          return;
        }
      }

      // Collisions, Magnet Snap & Merges
      for (let i = 0; i < cubes.length; i++) {
        const a = cubes[i];
        if (a.merged) continue;
        for (let j = i + 1; j < cubes.length; j++) {
          const b = cubes[j];
          if (b.merged) continue;
          const dx = b.mesh.position.x - a.mesh.position.x;
          const dz = b.mesh.position.z - a.mesh.position.z;
          const dist = Math.hypot(dx, dz);
          const minD = CUBE_SIZE * 0.98;

          // Subtle magnetic pull between identical close cubes
          if (a.val === b.val && dist < CUBE_SIZE * 1.65 && dist >= minD) {
            const pull = 0.012;
            a.vx += (dx / dist) * pull;
            a.vz += (dz / dist) * pull;
            b.vx -= (dx / dist) * pull;
            b.vz -= (dz / dist) * pull;
          }

          if (dist < minD) {
            if (a.val === b.val) {
              b.merged = true;
              a.val *= 2;
              a.mesh.material = getCubeMaterial(a.val);
              a.mesh.position.x = (a.mesh.position.x + b.mesh.position.x) / 2;
              a.mesh.position.z = (a.mesh.position.z + b.mesh.position.z) / 2;
              a.vy = 0.28;
              a.vx = (Math.random() - 0.5) * 0.06;
              a.vz = -0.05;
              a.popScale = 1.32;

              chainCount++;
              chainResetTimer = 55;
              const pts = a.val * chainCount;
              score += pts;
              if (a.val > maxVal) maxVal = a.val;
              window.Arcade.updateScore('cube2048', score);
              spawnMergeFX(a.mesh.position.x, a.mesh.position.y + 0.3, a.mesh.position.z, COLORS[a.val] || '#facc15');
              window.SFX.combo(chainCount);

              if (chainCount >= 2) {
                window.Juice.banner(host, `⚡ CHAIN ×${chainCount}! (${a.val})`, '#fde047');
              } else {
                window.Juice.floatText(host, `+${pts}`, 50, 44, COLORS[a.val] || '#fde047');
              }
              scoreEl.textContent = `점수: ${score.toLocaleString()}`;
              maxEl.textContent = `최대 큐브: ${maxVal}`;
            } else {
              const nx = dist > 0.001 ? dx / dist : 1;
              const nz = dist > 0.001 ? dz / dist : 0;
              const overlap = (minD - dist) * 0.52;
              a.mesh.position.x -= nx * overlap;
              a.mesh.position.z -= nz * overlap;
              b.mesh.position.x += nx * overlap;
              b.mesh.position.z += nz * overlap;
              const rvx = b.vx - a.vx;
              const rvz = b.vz - a.vz;
              const sep = rvx * nx + rvz * nz;
              if (sep < 0) {
                const imp = -sep * 0.65;
                a.vx -= nx * imp; a.vz -= nz * imp;
                b.vx += nx * imp; b.vz += nz * imp;
              }
            }
          }
        }
      }

      for (let i = cubes.length - 1; i >= 0; i--) {
        if (cubes[i].merged) { scene.remove(cubes[i].mesh); cubes.splice(i, 1); }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.mesh.position.x += s.vx; s.mesh.position.y += s.vy; s.mesh.position.z += s.vz;
        s.vy -= 0.015; s.life--;
        if (s.life <= 0) { scene.remove(s.mesh); sparks.splice(i, 1); }
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.mesh.scale.multiplyScalar(1.1);
        r.mesh.material.opacity *= 0.86;
        r.life--;
        if (r.life <= 0) { scene.remove(r.mesh); rings.splice(i, 1); }
      }
    }

    function loop() {
      if (destroyed) return;
      update();
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(loop);
    }

    function setAim(e) {
      const rect = renderer.domElement.getBoundingClientRect();
      const cx = e.touches ? e.touches[0].clientX : e.clientX;
      const norm = ((cx - rect.left) / rect.width) * 2 - 1;
      const maxX = LANE_W / 2 - CUBE_SIZE / 2 - 0.1;
      aimX = Math.max(-maxX, Math.min(maxX, norm * maxX));
    }

    const onMouseMove = (e) => setAim(e);
    const onMouseUp = () => launchCube();
    const onTouchMove = (e) => setAim(e);
    const onTouchEnd = () => launchCube();
    const onKeyDown = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') aimX = Math.max(-2.6, aimX - 0.45);
      if (e.key === 'ArrowRight' || e.key === 'd') aimX = Math.min(2.6, aimX + 0.45);
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); launchCube(); }
    };

    renderer.domElement.addEventListener('mousemove', onMouseMove);
    renderer.domElement.addEventListener('mouseup', onMouseUp);
    renderer.domElement.addEventListener('touchstart', onTouchMove, { passive: true });
    renderer.domElement.addEventListener('touchmove', onTouchMove, { passive: true });
    renderer.domElement.addEventListener('touchend', onTouchEnd);
    window.addEventListener('keydown', onKeyDown);

    cubes.push(createCubeObj(2, -1.3, CUBE_SIZE / 2, -6.5));
    cubes.push(createCubeObj(4, 1.3, CUBE_SIZE / 2, -7.2));
    prepareLauncher();
    loop();

    return {
      destroy() {
        destroyed = true;
        if (rafId) cancelAnimationFrame(rafId);
        renderer.domElement.removeEventListener('mousemove', onMouseMove);
        renderer.domElement.removeEventListener('mouseup', onMouseUp);
        renderer.domElement.removeEventListener('touchstart', onTouchMove);
        renderer.domElement.removeEventListener('touchmove', onTouchMove);
        renderer.domElement.removeEventListener('touchend', onTouchEnd);
        window.removeEventListener('keydown', onKeyDown);
        renderer.dispose();
      }
    };
  }

  return { create };
})();
