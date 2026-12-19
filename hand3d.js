/* three.js로 그린 로봇손 + 손목 3축
   손목 순서(손 쪽부터): 롤 → 피치 → 요. 피치 축은 앞으로 오프셋되어 손을 아래로 돌려도 기둥에 닿지 않음 */
window.JM = window.JM || {};
(function (JM) {
  const D = Math.PI / 180;

  JM.Hand = function (host) {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 1, 1000);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(renderer.domElement);

    const controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minDistance = 30;
    controls.maxDistance = 160;
    controls.target.set(0, 42, 0);
    const home = () => { camera.position.set(48, 58, 100); controls.target.set(0, 42, 0); controls.update(); };
    home();

    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7f76, 0.75));
    const sun = new THREE.DirectionalLight(0xffffff, 0.85);
    sun.position.set(30, 70, 50);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 80, bottom: -10, near: 10, far: 200 });
    scene.add(sun);

    const M = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.55, metalness: 0.05 }, o));
    const mat = {
      acrylic: M(0x1c1c1e, { roughness: 0.3, metalness: 0.15 }),
      servo: M(0x2e2c2b, { roughness: 0.6 }),
      alu: M(0xb9b9be, { roughness: 0.35, metalness: 0.7 }),
      stand: M(0xf2efea),
      base: M(0x3a3734),
      palm: M(0xc9c4bc),
      cap: M(0xff8a1c),
      mg: M(0x2f6bd6),
      pin: M(0xd8d8dc, { metalness: 0.8, roughness: 0.3 }),
      ground: M(0xe2ddd5, { roughness: 1 })
    };
    const hl = M(0xff4a1c, { emissive: 0xff4a1c, emissiveIntensity: 0.35 });

    const box = (w, h, d, m, x = 0, y = 0, z = 0) => {
      const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o;
    };
    const cyl = (r, h, m, axis = 'y') => {
      const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 20), m);
      if (axis === 'x') o.rotation.z = Math.PI / 2;
      if (axis === 'z') o.rotation.x = Math.PI / 2;
      o.castShadow = true; return o;
    };
    const servo = (w, h, d) => {   // 서보 몸통 + 귀
      const g = new THREE.Group();
      g.add(box(w, h, d, mat.servo));
      g.add(box(w + 1.6, 0.25, d, mat.servo, 0, h * 0.28, 0));
      return g;
    };

    // 바닥과 받침대
    const ground = new THREE.Mesh(new THREE.CircleGeometry(400, 64), new THREE.ShadowMaterial({ opacity: 0.18 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
    const base = cyl(9, 1, mat.base); base.position.y = 0.5; scene.add(base);
    scene.add(box(4.2, 22, 4.2, mat.stand, 0, 12, 0));          // 기둥
    const yawBody = servo(4, 4, 2.2); yawBody.position.y = 25; scene.add(yawBody);
    const servoNodes = {};                                      // 채널 → 강조할 몸체

    // 요 (세로축)
    const yawG = new THREE.Group(); yawG.position.y = 27.2; scene.add(yawG);
    yawG.add(cyl(1.6, 0.5, mat.alu));
    const pitchBody = servo(2.2, 4, 4); pitchBody.position.set(0, 2.3, 0); yawG.add(pitchBody);
    servoNodes[10] = yawBody; servoNodes[9] = pitchBody;

    // 피치 (가로축) - L 브래킷으로 앞쪽(+Z)에 오프셋
    const pitchG = new THREE.Group(); pitchG.position.set(0, 3.2, 0); yawG.add(pitchG);
    const ax = cyl(0.6, 5.4, mat.alu, 'x'); pitchG.add(ax);
    [-2.5, 2.5].forEach(x => { pitchG.add(box(0.35, 1.2, 4.6, mat.alu, x, 0.4, 1.9)); });
    pitchG.add(box(5.35, 0.35, 2.2, mat.alu, 0, 0.9, 3.9));
    const rollBody = servo(4, 2.2, 4); rollBody.position.set(0, 2.2, 3.9); pitchG.add(rollBody);
    servoNodes[8] = rollBody;

    // 롤 (손의 긴 축)
    const rollG = new THREE.Group(); rollG.position.set(0, 3.5, 3.9); pitchG.add(rollG);
    rollG.add(cyl(1.4, 0.6, mat.alu));
    const handG = new THREE.Group(); handG.position.y = 0.6; rollG.add(handG);

    // 손바닥: 앞면(+Z)이 손바닥, 뒷면은 아크릴과 굽힘 막대
    handG.add(box(8.4, 9.4, 1.4, mat.acrylic, 0, 4.7, 0));
    const palmFace = box(7.4, 8, 0.15, mat.palm, 0, 4.6, 0.75); palmFace.castShadow = false; handG.add(palmFace);
    [-2.7, -0.9, 0.9, 2.7].forEach(x => {
      handG.add(box(0.25, 5.4, 0.25, mat.pin, x, 4.8, -0.95));
      const cap = cyl(0.42, 0.9, mat.cap); cap.position.set(x, 7.9, -0.95); handG.add(cap);
    });
    // MG90S (검지·약지 벌림, 엄지 자세) - 손등 쪽
    const mgIdx = box(1.2, 2.3, 1, mat.mg, -2.1, 7.4, -1.3);
    const mgRing = box(1.2, 2.3, 1, mat.mg, 1.8, 7.4, -1.3);
    const mgTh = box(1.2, 2.3, 1, mat.mg, -3.2, 2.2, -1.3);
    handG.add(mgIdx, mgRing, mgTh);
    servoNodes[5] = mgIdx; servoNodes[6] = mgRing; servoNodes[7] = mgTh;

    // 손가락 (뿌리 그룹: 벌림 Z축 회전 → 마디 3개: X축 굽힘)
    const makeFinger = (x, y, lens, w) => {
      const root = new THREE.Group(); root.position.set(x, y, 0); handG.add(root);
      const joints = []; let parent = root;
      lens.forEach((L, i) => {
        const j = new THREE.Group(); if (i) j.position.y = lens[i - 1]; parent.add(j);
        const pin = cyl(w * 0.28, w + 0.3, mat.pin, 'x'); j.add(pin);
        j.add(box(w, L - 0.2, 1.3, mat.acrylic, 0, L / 2, 0));
        joints.push(j); parent = j;
      });
      return { root, joints, segs: joints.map(j => j.children[1]) };
    };
    const fingers = [
      makeFinger(-2.7, 9.4, [3.3, 2.2, 1.9], 1.5),
      makeFinger(-0.9, 9.4, [3.7, 2.4, 2.1], 1.5),
      makeFinger(0.9, 9.4, [3.4, 2.3, 1.9], 1.5),
      makeFinger(2.7, 9.4, [2.7, 1.8, 1.5], 1.4)
    ];
    const thumbRoot = new THREE.Group(); thumbRoot.position.set(-3.9, 2.6, 0.3); handG.add(thumbRoot);
    const thumb = (() => {
      const joints = []; let parent = thumbRoot;
      [3.3, 2.7].forEach((L, i) => {
        const j = new THREE.Group(); if (i) j.position.y = 3.3; parent.add(j);
        j.add(cyl(0.45, 1.9, mat.pin, 'x'));
        j.add(box(1.6, L - 0.2, 1.4, mat.acrylic, 0, L / 2, 0));
        joints.push(j); parent = j;
      });
      return { joints, segs: joints.map(j => j.children[1]) };
    })();
    // 채널 0~4 강조용
    servoNodes[0] = thumb.segs; servoNodes[1] = fingers[0].segs; servoNodes[2] = fingers[1].segs;
    servoNodes[3] = fingers[2].segs; servoNodes[4] = fingers[3].segs;

    function apply(p) {
      const curl = [p[1], p[2], p[3], p[4]];
      fingers.forEach((f, i) => {
        const c = curl[i] / 100;
        f.root.rotation.z = i === 0 ? p[5] / 100 * 20 * D : i === 2 ? -p[6] / 100 * 20 * D : 0;
        f.joints[0].rotation.x = c * 80 * D; f.joints[1].rotation.x = c * 95 * D; f.joints[2].rotation.x = c * 70 * D;
      });
      const tp = p[7] / 100, tc = p[0] / 100;
      thumbRoot.rotation.set(0, -55 * D * tp, (40 - 115 * tp) * D, 'YXZ');
      thumbRoot.position.z = 0.3 + 1.1 * tp;
      thumb.joints[0].rotation.x = tc * 55 * D; thumb.joints[1].rotation.x = tc * 65 * D;
      rollG.rotation.y = p[8] * D;
      pitchG.rotation.x = p[9] * D;
      yawG.rotation.y = p[10] * D;
    }

    // 강조 (개발 도구에서 고른 채널)
    let lit = null;
    const setMat = (node, m) => {
      const list = Array.isArray(node) ? node : [node];
      list.forEach(n => n.traverse ? n.traverse(o => { if (o.isMesh) { o.userData.m0 = o.userData.m0 || o.material; o.material = m || o.userData.m0; } }) : 0);
    };
    function highlight(ch) {
      if (lit != null) setMat(servoNodes[lit], null);
      lit = ch == null ? null : ch;
      if (lit != null) setMat(servoNodes[lit], hl);
    }

    // 동작: 목표 자세로 부드럽게
    let shown = JM.REST.slice(), target = JM.REST.slice(), last = performance.now();
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function frame(t) {
      const dt = Math.min(0.1, (t - last) / 1000); last = t;
      const k = reduce ? 1 : 1 - Math.exp(-dt * 8);
      for (let i = 0; i < 11; i++) shown[i] += (target[i] - shown[i]) * k;
      apply(shown);
      controls.update();
      renderer.render(scene, camera);
      requestAnimationFrame(frame);
    }
    const ro = new ResizeObserver(() => {
      const w = host.clientWidth, h = host.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    });
    ro.observe(host);
    requestAnimationFrame(frame);

    // 지금 자세에서 손끝·손바닥 방향 (실제 축 기준)
    function info() {
      handG.updateWorldMatrix(true, false);
      const q = new THREE.Quaternion(); handG.getWorldQuaternion(q);
      const d = new THREE.Vector3(0, 1, 0).applyQuaternion(q), n = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
      const dir = d.y > .7 ? '위' : d.y < -.7 ? '아래' : d.x > .7 ? '오른쪽' : d.x < -.7 ? '왼쪽' : d.z > .7 ? '보는 사람 쪽' : '비스듬히';
      const pal = n.z > .5 ? '보는 사람 쪽' : n.z < -.5 ? '반대쪽' : n.y < -.5 ? '아래' : n.y > .5 ? '위' : '옆';
      return { dir, pal };
    }

    return {
      setTarget: p => { target = p.slice(); },
      snap: p => { target = p.slice(); shown = p.slice(); },
      highlight, info, home
    };
  };
})(window.JM);
