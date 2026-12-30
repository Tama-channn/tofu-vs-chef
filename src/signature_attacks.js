(function () {
  window.TofuGame = window.TofuGame || {};

  const CONFIG = window.TofuGame.CONFIG;

  const TYPES = [
    'water_wheel',
    'hinokami_dance',
    'giyu_dead_calm',
    'water_dragon',
    'thunderclap_flash',
    'thunder_sixfold',
    'oni_giri',
    'phoenix_cannon',
    'dismantle',
    'malevolent_shrine'
  ];

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function randRange(min, max) {
    return min + Math.random() * (max - min);
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  // Helper: saturated anime-grade material (NormalBlending prevents whiteout on bright wood!)
  function solidMat(color, opacity, emissive, emissiveIntensity) {
    return new THREE.MeshBasicMaterial({
      color: color,
      transparent: opacity < 1,
      opacity: opacity,
      side: THREE.DoubleSide,
      depthWrite: false
    });
  }

  function stdMat(color, emissive, emissiveIntensity, opacity) {
    return new THREE.MeshStandardMaterial({
      color: color,
      emissive: emissive !== undefined ? emissive : color,
      emissiveIntensity: emissiveIntensity !== undefined ? emissiveIntensity : 0.45,
      roughness: 0.25,
      metalness: 0.08,
      transparent: opacity !== undefined && opacity < 1,
      opacity: opacity !== undefined ? opacity : 1,
      side: THREE.DoubleSide
    });
  }

  function buildGuideStrip(x, width, color, opacity) {
    const startZ = CONFIG.CHEF_Z + 0.85;
    const endZ = CONFIG.PLAYER_Z + 1.1;
    const len = endZ - startZ;
    const mat = solidMat(color, opacity);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, len), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.022, (startZ + endZ) * 0.5);
    return { mesh, mat, baseOpacity: opacity };
  }

  // Crisp 3-layer anime blade (dark saturated rim + vivid primary body + thin white highlight)
  function buildAnimeBlade(x, centerY, angle, length, primaryHex, rimHex, coreHex, widthScale) {
    const ws = widthScale || 1;
    const holder = new THREE.Group();
    holder.position.set(x, centerY, 0);
    holder.rotation.z = angle;

    const rimMat = solidMat(rimHex, 0.92);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.32 * ws, length * 1.04, 0.28), rimMat);
    holder.add(rim);

    const bodyMat = solidMat(primaryHex, 0.96);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.2 * ws, length * 1.02, 0.46), bodyMat);
    body.position.z = 0.04;
    holder.add(body);

    const coreMat = solidMat(coreHex !== undefined ? coreHex : 0xffffff, 0.95);
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.065 * ws, length * 0.98, 0.22), coreMat);
    core.position.z = 0.16;
    holder.add(core);

    const trailMat = solidMat(primaryHex, 0.42);
    const trail = new THREE.Mesh(new THREE.PlaneGeometry(1.5, length * 0.95), trailMat);
    trail.rotation.y = Math.PI / 2;
    trail.position.z = -0.82;
    holder.add(trail);

    return {
      holder,
      materials: [
        { mat: rimMat, base: 0.92 },
        { mat: bodyMat, base: 0.96 },
        { mat: coreMat, base: 0.95 },
        { mat: trailMat, base: 0.42 }
      ]
    };
  }

  // Zigzag electric bolt builder (vivid golden yellow / cyan for Zenitsu!)
  function buildZigzagBolt(x, centerY, angle, length, boltHex, rimHex, coreHex) {
    const holder = new THREE.Group();
    holder.position.set(x, centerY, 0);
    holder.rotation.z = angle;

    const segments = 6;
    const segLen = length / segments;
    const materials = [];
    const rimMat = solidMat(rimHex, 0.94);
    const bodyMat = solidMat(boltHex, 0.98);
    const coreMat = solidMat(coreHex, 0.98);
    materials.push({ mat: rimMat, base: 0.94 }, { mat: bodyMat, base: 0.98 }, { mat: coreMat, base: 0.98 });

    let prevX = 0;
    for (let i = 0; i < segments; i++) {
      const y0 = -length * 0.5 + i * segLen;
      const y1 = y0 + segLen;
      const nextX = i === segments - 1 ? 0 : (i % 2 === 0 ? 0.22 : -0.22);
      const dx = nextX - prevX;
      const dy = segLen;
      const segHyp = Math.sqrt(dx * dx + dy * dy);
      const segAng = -Math.atan2(dx, dy);
      const mx = (prevX + nextX) * 0.5;
      const my = (y0 + y1) * 0.5;

      const outer = new THREE.Mesh(new THREE.BoxGeometry(0.26, segHyp * 1.06, 0.22), rimMat);
      outer.position.set(mx, my, 0);
      outer.rotation.z = segAng;
      holder.add(outer);

      const mid = new THREE.Mesh(new THREE.BoxGeometry(0.16, segHyp * 1.04, 0.3), bodyMat);
      mid.position.set(mx, my, 0.08);
      mid.rotation.z = segAng;
      holder.add(mid);

      const core = new THREE.Mesh(new THREE.BoxGeometry(0.06, segHyp, 0.36), coreMat);
      core.position.set(mx, my, 0.14);
      core.rotation.z = segAng;
      holder.add(core);

      prevX = nextX;
    }

    return { holder, materials };
  }

  // Domain / Mirror Safe-Pocket visual (forces player to RUN INTO the glowing safe circle!)
  function buildSafePocketDomain(safeX, safeHalfW, domainColor, accentColor, ringColor, slashColor, isShrine) {
    const holder = new THREE.Group();
    const boardW = CONFIG.BOARD_WIDTH * 0.96;
    const depth = 3.2;

    // Flooded danger plane across the entire cutting board width
    const floodMat = solidMat(domainColor, isShrine ? 0.56 : 0.48);
    const flood = new THREE.Mesh(new THREE.PlaneGeometry(boardW, depth), floodMat);
    flood.rotation.x = -Math.PI / 2;
    flood.position.set(0, 0.03, 0);
    holder.add(flood);

    // Safe Sanctuary Ring where the player is 100% protected!
    const safeFillMat = solidMat(ringColor, 0.52);
    const safeFill = new THREE.Mesh(new THREE.CircleGeometry(safeHalfW, 28), safeFillMat);
    safeFill.rotation.x = -Math.PI / 2;
    safeFill.position.set(safeX, 0.055, 0);
    holder.add(safeFill);

    const safeRingMat = solidMat(isShrine ? 0xfacc15 : 0xe0f2fe, 0.98);
    const safeRing = new THREE.Mesh(new THREE.RingGeometry(safeHalfW - 0.1, safeHalfW + 0.06, 28), safeRingMat);
    safeRing.rotation.x = -Math.PI / 2;
    safeRing.position.set(safeX, 0.07, 0);
    holder.add(safeRing);

    // Rising gentle pillar halo around the safe sanctuary so player spots it instantly
    const haloMat = solidMat(ringColor, 0.22);
    const halo = new THREE.Mesh(new THREE.CylinderGeometry(safeHalfW, safeHalfW, 2.2, 24, 1, true), haloMat);
    halo.position.set(safeX, 1.1, 0);
    holder.add(halo);

    // Expanding danger ripples / sigil rings
    const rippleMats = [];
    const ripples = [];
    for (let i = 0; i < 2; i++) {
      const rm = solidMat(accentColor, 0.72);
      const rMesh = new THREE.Mesh(new THREE.RingGeometry(0.45 + i * 0.65, 0.55 + i * 0.65, 32), rm);
      rMesh.rotation.x = -Math.PI / 2;
      rMesh.position.set(0, 0.045, 0);
      holder.add(rMesh);
      ripples.push(rMesh);
      rippleMats.push(rm);
    }

    // Hidden omni-slashes that violently snap across the danger zone on detonation
    const slashBurstGroup = new THREE.Group();
    slashBurstGroup.visible = false;
    const burstMat = solidMat(slashColor, 0.96);
    const burstCoreMat = solidMat(isShrine ? 0x09090b : 0xffffff, 0.92);
    for (let i = -3; i <= 3; i++) {
      const sx = i * 0.82;
      if (Math.abs(sx - safeX) < safeHalfW * 0.7) continue;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.8, 0.14), burstMat);
      bar.position.set(sx, 1.25, (i % 2) * 0.3);
      bar.rotation.z = (i % 2 === 0 ? 0.52 : -0.52);
      slashBurstGroup.add(bar);

      const core = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.9, 0.18), burstCoreMat);
      core.position.copy(bar.position);
      core.rotation.z = bar.rotation.z;
      slashBurstGroup.add(core);
    }
    holder.add(slashBurstGroup);

    // Shrine obsidian corner pillars for Sukuna
    if (isShrine) {
      const pillarMat = stdMat(0x18181b, 0x991b1b, 0.55, 0.92);
      const pCoords = [[-2.75, -1.2], [2.75, -1.2], [-2.75, 1.2], [2.75, 1.2]];
      for (let i = 0; i < pCoords.length; i++) {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.0, 0.24), pillarMat);
        pil.position.set(pCoords[i][0], 1.5, pCoords[i][1]);
        holder.add(pil);
      }
    }

    const materials = [
      { mat: floodMat, base: isShrine ? 0.56 : 0.48 },
      { mat: safeFillMat, base: 0.52 },
      { mat: safeRingMat, base: 0.98 },
      { mat: haloMat, base: 0.22 },
      ...rippleMats.map(m => ({ mat: m, base: 0.72 }))
    ];

    return { holder, materials, ripples, safeRing, halo, slashBurstGroup, burstMat, burstCoreMat };
  }

  const SignatureAttacks = {
    TYPES: TYPES,

    has: function (type) {
      return TYPES.indexOf(type) !== -1;
    },

    spawn: function (type, ctx) {
      const manager = ctx.manager;
      const bounds = ctx.playerBounds;
      const params = ctx.params;
      const startZ = ctx.startZ;
      const group = ctx.group;
      const waveGroup = ctx.waveGroup;
      const rails = ctx.rails;
      const bladeMats = ctx.bladeMats;
      const lanes = ctx.lanes;

      const maxX = CONFIG.PLAYER_MAX_X - 0.18;
      const targetX = manager._pickTargetX(bounds, 0.72);
      const diffTele = (manager.difficultyConfig && manager.difficultyConfig.telegraphMult) || 1.0;

      let damage = 20;
      let chefSide = 'right';
      let isInstantZone = false;
      let instantWindup = 0.85;
      let travelSpeed = params.travelSpeed;
      let diceZone = null;
      let safeZone = null;
      let sigData = {};

      // ============================================================
      // 1. TANJIRO — THỦY XA (Water Wheel): Spinning bouncing royal-blue wheel!
      // ============================================================
      if (type === 'water_wheel') {
        damage = 20;
        chefSide = 'right';
        travelSpeed = params.travelSpeed * 0.96;

        const rail = buildGuideStrip(targetX, 0.48, 0x0055ff, 0.42);
        group.add(rail.mesh);
        rails.push(rail);

        const wheel = new THREE.Group();
        wheel.position.set(targetX, 0.78, 0);

        const blueRim = stdMat(0x0055ff, 0x0033cc, 0.7, 0.95);
        const cyanRing = stdMat(0x00d2ff, 0x00a8ff, 0.8, 0.92);
        const foamMat = solidMat(0xffffff, 0.96);

        const torus = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.16, 12, 28), blueRim);
        torus.rotation.y = Math.PI / 2;
        wheel.add(torus);

        const inner = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.08, 8, 24), cyanRing);
        inner.rotation.y = Math.PI / 2;
        wheel.add(inner);

        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.28, 12), foamMat);
        hub.rotation.z = Math.PI / 2;
        wheel.add(hub);

        // 10 crisp white foam wave fins around the wheel rim
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          const fin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.24), foamMat);
          fin.position.set(0, Math.sin(a) * 0.84, Math.cos(a) * 0.84);
          fin.rotation.x = a;
          wheel.add(fin);
        }

        waveGroup.add(wheel);
        bladeMats.push({ mat: blueRim, base: 0.95 }, { mat: cyanRing, base: 0.92 }, { mat: foamMat, base: 0.96 });
        lanes.push({ x: targetX, y: 0.82, angle: 0, halfW: 0.34, length: 1.85 });

        sigData = { kind: 'water_wheel', wheel: wheel, baseX: targetX, bouncePhase: 0 };
        manager._callChefTelegraph('vertical', targetX, 0, false);
      }

      // ============================================================
      // 2. TANJIRO — HỎA THẦN THẦN LẠC: VIÊN VŨ (Sweeping Flame Arc!)
      // ============================================================
      else if (type === 'hinokami_dance') {
        damage = 23;
        chefSide = 'both';
        travelSpeed = params.travelSpeed * 1.04;

        const dir = Math.random() < 0.5 ? 1 : -1;
        const startX = clamp(targetX - dir * 1.35, -maxX, maxX);
        const endX = clamp(targetX + dir * 0.85, -maxX, maxX);
        const angle = dir * -0.56;

        const rail = buildGuideStrip(endX, 0.42, 0xff2a00, 0.45);
        group.add(rail.mesh);
        rails.push(rail);

        const blade = buildAnimeBlade(startX, 1.02, angle, 3.3, 0xff5a00, 0xb91c1c, 0xffe066, 1.18);
        waveGroup.add(blade.holder);
        bladeMats.push(...blade.materials);

        // Trailing crimson & golden flame embers
        const embers = [];
        const emberColors = [0xff1e00, 0xff7b00, 0xffd000];
        for (let i = 0; i < 12; i++) {
          const em = solidMat(emberColors[i % 3], 0.92);
          const eMesh = new THREE.Mesh(new THREE.SphereGeometry(0.11 + (i % 3) * 0.04, 8, 6), em);
          eMesh.position.set(
            randRange(-0.45, 0.45),
            randRange(-1.2, 1.2),
            -randRange(0.2, 1.35)
          );
          blade.holder.add(eMesh);
          embers.push({ mesh: eMesh, baseZ: eMesh.position.z, phase: i * 0.9 });
          bladeMats.push({ mat: em, base: 0.92 });
        }

        const lane = { x: startX, y: 1.02, angle: angle, halfW: 0.24, length: 3.3 };
        lanes.push(lane);
        sigData = { kind: 'hinokami_dance', holder: blade.holder, lane: lane, startX: startX, endX: endX, embers: embers };
        manager._callChefTelegraph('diagonal', targetX, angle, false);
      }

      // ============================================================
      // 3. GIYU — THẬP NHẤT THỨC: LẶNG (Deep-Blue Mirror Lake SAFE POCKET!)
      // ============================================================
      else if (type === 'giyu_dead_calm') {
        damage = 22;
        chefSide = 'both';
        isInstantZone = true;
        instantWindup = clamp(1.38 * diffTele, 1.1, 1.65);
        waveGroup.position.set(0, 0, CONFIG.PLAYER_Z);

        const safeHalfW = 0.95;
        const safeX = clamp(bounds.x + (Math.random() < 0.5 ? -1.45 : 1.45), -CONFIG.PLAYER_MAX_X + safeHalfW, CONFIG.PLAYER_MAX_X - safeHalfW);

        const domain = buildSafePocketDomain(safeX, safeHalfW, 0x0044cc, 0x00b4ff, 0x38bdf8, 0x00a8ff, false);
        waveGroup.add(domain.holder);
        bladeMats.push(...domain.materials);

        safeZone = { x: safeX, halfW: safeHalfW };
        sigData = { kind: 'giyu_dead_calm', domain: domain, safeX: safeX };
        manager._callChefTelegraph('giyu_dead_calm', safeX, 0, false);
      }

      // ============================================================
      // 4. GIYU — SINH SINH LƯU CHUYỂN (Full S-Curve Royal-Blue Water Dragon!)
      // ============================================================
      else if (type === 'water_dragon') {
        damage = 22;
        chefSide = 'right';
        travelSpeed = params.travelSpeed * 0.96;

        const endX = clamp(targetX, -maxX, maxX);
        const rail = buildGuideStrip(endX, 0.44, 0x0066ff, 0.4);
        group.add(rail.mesh);
        rails.push(rail);

        const dragonGroup = new THREE.Group();
        const segCount = 10;
        const segs = [];
        const bodyMat = stdMat(0x0066ff, 0x0044cc, 0.65, 0.96);
        const cyanMat = stdMat(0x00e5ff, 0x00a8ff, 0.7, 0.95);
        const eyeMat = solidMat(0xffffff, 1.0);
        bladeMats.push({ mat: bodyMat, base: 0.96 }, { mat: cyanMat, base: 0.95 }, { mat: eyeMat, base: 1.0 });

        for (let i = 0; i < segCount; i++) {
          const isHead = i === 0;
          const r = isHead ? 0.38 : Math.max(0.14, 0.34 - i * 0.02);
          const seg = new THREE.Mesh(
            new THREE.SphereGeometry(r, 12, 10),
            i % 2 === 0 ? bodyMat : cyanMat
          );
          seg.position.set(endX, 0.56, -i * 0.34);
          if (isHead) {
            // Glowing fierce white eyes + horns
            const eL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), eyeMat);
            eL.position.set(-0.18, 0.14, 0.28);
            const eR = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), eyeMat);
            eR.position.set(0.18, 0.14, 0.28);
            seg.add(eL, eR);
          }
          dragonGroup.add(seg);
          segs.push(seg);
        }

        waveGroup.add(dragonGroup);
        const lane = { x: endX, y: 0.62, angle: 0, halfW: 0.36, length: 1.4 };
        lanes.push(lane);

        sigData = { kind: 'water_dragon', segs: segs, lane: lane, endX: endX, amp: Math.random() < 0.5 ? 1.55 : -1.55 };
        manager._callChefTelegraph('diagonal', endX, 0, false);
      }

      // ============================================================
      // 5. ZENITSU — PHÍCH LỊCH NHẤT THIỂM (INSTANT GOLDEN LIGHTNING BLINK!)
      // ============================================================
      else if (type === 'thunderclap_flash') {
        damage = 23;
        chefSide = 'right';
        isInstantZone = true;
        instantWindup = clamp(0.76 * diffTele, 0.58, 0.92);
        waveGroup.position.set(0, 0, CONFIG.PLAYER_Z);

        const strikeX = clamp(targetX, -maxX, maxX);
        const rail = buildGuideStrip(strikeX, 0.62, 0xffd600, 0.58);
        group.add(rail.mesh);
        rails.push(rail);

        // Full lane golden lightning bolt corridor (charges then FLASHES!)
        const bolt = buildZigzagBolt(strikeX, 0.55, 0, 2.3, 0xffe600, 0xd97706, 0xffffff);
        waveGroup.add(bolt.holder);
        bladeMats.push(...bolt.materials);

        // Electric golden ground ring right at strike point
        const ringMat = solidMat(0xffd600, 0.95);
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.68, 24), ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(strikeX, 0.045, 0);
        waveGroup.add(ring);
        bladeMats.push({ mat: ringMat, base: 0.95 });

        // Bright golden-white flash cylinder on detonation
        const flashMat = solidMat(0xffe600, 0.0);
        const flashCol = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.8, 1.3), flashMat);
        flashCol.position.set(strikeX, 1.25, 0);
        waveGroup.add(flashCol);

        diceZone = { x: strikeX, halfW: 0.58 };
        sigData = { kind: 'thunderclap_flash', boltHolder: bolt.holder, ring: ring, flashMat: flashMat, strikeX: strikeX };
        manager._callChefTelegraph('thunderclap_flash', strikeX, 0, false);
      }

      // ============================================================
      // 6. ZENITSU — LỤC LIÊN (Twin Vivid Golden-Yellow & Sky-Blue Lightning!)
      // ============================================================
      else if (type === 'thunder_sixfold') {
        damage = 21;
        chefSide = 'both';
        travelSpeed = params.travelSpeed * 1.38;

        const rail = buildGuideStrip(targetX, 0.5, 0xffd600, 0.48);
        group.add(rail.mesh);
        rails.push(rail);

        const b1 = buildZigzagBolt(targetX, 1.0, -0.58, 3.4, 0xffe600, 0xd97706, 0xffffff);
        const b2 = buildZigzagBolt(targetX, 1.0, 0.58, 3.4, 0x38bdf8, 0x0284c7, 0xffe600);
        waveGroup.add(b1.holder, b2.holder);
        bladeMats.push(...b1.materials, ...b2.materials);

        lanes.push(
          { x: targetX, y: 1.0, angle: -0.58, halfW: 0.2, length: 3.4 },
          { x: targetX, y: 1.0, angle: 0.58, halfW: 0.2, length: 3.4 }
        );
        sigData = { kind: 'thunder_sixfold', holders: [b1.holder, b2.holder] };
        manager._callChefTelegraph('thunder_sixfold', targetX, 0.58, true);
      }

      // ============================================================
      // 7. ZORO — TAM KIẾM PHÁI: QUỶ TRẢM (CONVERGING 3-SWORD HAKI CROSS!)
      // ============================================================
      else if (type === 'oni_giri') {
        damage = 24;
        chefSide = 'both';
        travelSpeed = params.travelSpeed * 1.06;

        const cx = clamp(targetX, -1.25, 1.25);
        const rail = buildGuideStrip(cx, 0.56, 0x16a34a, 0.46);
        group.add(rail.mesh);
        rails.push(rail);

        // Sword 1 (Enma purple Haki) sweeps from left
        const s1 = buildAnimeBlade(cx - 1.3, 1.02, -0.62, 3.2, 0x9333ea, 0x3b0764, 0xf3e8ff, 1.05);
        // Sword 2 (Emerald green Haki) sweeps from right
        const s2 = buildAnimeBlade(cx + 1.3, 1.02, 0.62, 3.2, 0x16a34a, 0x064e3b, 0xdcfce7, 1.05);
        // Sword 3 (Wado Ichimonji center white-green horizontal slash)
        const s3 = buildAnimeBlade(cx, 0.92, Math.PI / 2, 2.2, 0x22c55e, 0x111827, 0xffffff, 0.9);
        waveGroup.add(s1.holder, s2.holder, s3.holder);
        bladeMats.push(...s1.materials, ...s2.materials, ...s3.materials);

        const l1 = { x: cx - 1.3, y: 1.02, angle: -0.62, halfW: 0.18, length: 3.2 };
        const l2 = { x: cx + 1.3, y: 1.02, angle: 0.62, halfW: 0.18, length: 3.2 };
        const l3 = { x: cx, y: 0.92, angle: Math.PI / 2, halfW: 0.15, length: 2.2 };
        lanes.push(l1, l2, l3);

        sigData = { kind: 'oni_giri', s1: s1.holder, s2: s2.holder, l1, l2, cx: cx };
        manager._callChefTelegraph('oni_giri', cx, 0.62, true);
      }

      // ============================================================
      // 8. ZORO — BÁCH BÁT PHIỀN NÃO PHƯỢNG (Expanding Emerald Tornado!)
      // ============================================================
      else if (type === 'phoenix_cannon') {
        damage = 22;
        chefSide = 'both';
        travelSpeed = params.travelSpeed * 0.98;

        const cx = clamp(targetX, -1.65, 1.65);
        const rail = buildGuideStrip(cx, 1.9, 0x10b981, 0.36);
        group.add(rail.mesh);
        rails.push(rail);

        const vortex = new THREE.Group();
        vortex.position.set(cx, 0.72, 0);

        const emMat = stdMat(0x10b981, 0x059669, 0.7, 0.92);
        const goldMat = solidMat(0xfacc15, 0.95);
        const arc = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.18, 10, 26, Math.PI), emMat);
        arc.rotation.z = 0;
        vortex.add(arc);

        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.08, 8, 22), goldMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = -0.2;
        vortex.add(ring);

        waveGroup.add(vortex);
        bladeMats.push({ mat: emMat, base: 0.92 }, { mat: goldMat, base: 0.95 });

        lanes.push({ x: cx, y: 0.85, angle: Math.PI / 2, halfW: 0.45, length: 2.0 });
        sigData = { kind: 'phoenix_cannon', vortex: vortex, ring: ring };
        manager._callChefTelegraph('xcross', cx, 0, true);
      }

      // ============================================================
      // 9. SUKUNA — GIẢI / DISMANTLE (Pitch-Black & Blood-Red Spatial Tear!)
      // ============================================================
      else if (type === 'dismantle') {
        damage = 22;
        chefSide = Math.random() < 0.5 ? 'right' : 'left';
        travelSpeed = params.travelSpeed * 1.42;

        const angle = pick([-0.68, -0.35, 0, 0.35, 0.68]);
        const rail = buildGuideStrip(targetX, 0.36, 0xdc2626, 0.48);
        group.add(rail.mesh);
        rails.push(rail);

        const blade = buildAnimeBlade(targetX, 1.04, angle, 3.6, 0xdc2626, 0x09090b, 0xffd6d6, 0.95);
        waveGroup.add(blade.holder);
        bladeMats.push(...blade.materials);

        lanes.push({ x: targetX, y: 1.04, angle: angle, halfW: 0.19, length: 3.6 });
        sigData = { kind: 'dismantle' };
        manager._callChefTelegraph('vertical', targetX, angle, chefSide === 'left');
      }

      // ============================================================
      // 10. SUKUNA — PHỤC MA NGỰ TRÙ TỬ (Blood-Red Domain Safe Sanctuary!)
      // ============================================================
      else if (type === 'malevolent_shrine') {
        damage = 26;
        chefSide = 'both';
        isInstantZone = true;
        instantWindup = clamp(1.42 * diffTele, 1.15, 1.7);
        waveGroup.position.set(0, 0, CONFIG.PLAYER_Z);

        const safeHalfW = 0.88;
        const safeX = clamp(bounds.x + (Math.random() < 0.5 ? -1.55 : 1.55), -CONFIG.PLAYER_MAX_X + safeHalfW, CONFIG.PLAYER_MAX_X - safeHalfW);

        const domain = buildSafePocketDomain(safeX, safeHalfW, 0x7f1d1d, 0xef4444, 0xfacc15, 0xdc2626, true);
        waveGroup.add(domain.holder);
        bladeMats.push(...domain.materials);

        safeZone = { x: safeX, halfW: safeHalfW };
        sigData = { kind: 'malevolent_shrine', domain: domain, safeX: safeX };
        manager._callChefTelegraph('malevolent_shrine', safeX, 0, true);
      }

      if (manager.scene) manager.scene.add(group);

      return {
        id: manager.nextId++,
        type: type,
        isSignature: true,
        group: group,
        waveGroup: waveGroup,
        rails: rails,
        bladeMats: bladeMats,
        lanes: lanes,
        diceZone: diceZone,
        safeZone: safeZone,
        damage: damage,
        chefSide: chefSide,
        isInvisible: false,
        isInstantZone: isInstantZone,
        state: 'windup',
        timer: 0,
        windup: isInstantZone ? instantWindup : (params.windup * 0.92),
        travelSpeed: travelSpeed,
        z: isInstantZone ? CONFIG.PLAYER_Z : startZ,
        prevZ: isInstantZone ? CONFIG.PLAYER_Z : startZ,
        hitChecked: false,
        hitPlayer: false,
        dodgeCounted: false,
        fadeDuration: isInstantZone ? 0.34 : 0.24,
        sigData: sigData
      };
    },

    update: function (atk, scaledDt) {
      const d = atk.sigData;
      if (!d) return;
      const startZ = CONFIG.CHEF_Z + 0.95;
      const tp = clamp((atk.z - startZ) / Math.max(1, CONFIG.PLAYER_Z - startZ), 0, 1);

      if (d.kind === 'water_wheel') {
        d.wheel.rotation.x += scaledDt * 12.0;
        d.bouncePhase += scaledDt * 6.8;
        d.wheel.position.y = 0.78 + Math.abs(Math.sin(d.bouncePhase)) * 0.28;
      } else if (d.kind === 'hinokami_dance') {
        const nx = d.startX + (d.endX - d.startX) * Math.sin(tp * Math.PI * 0.5);
        d.holder.position.x = nx;
        d.lane.x = nx;
        for (let i = 0; i < d.embers.length; i++) {
          const e = d.embers[i];
          e.mesh.position.z = e.baseZ + Math.sin(atk.timer * 14 + e.phase) * 0.22;
        }
      } else if (d.kind === 'water_dragon') {
        for (let i = 0; i < d.segs.length; i++) {
          const lag = Math.max(0, tp - i * 0.045);
          const waveX = d.endX + Math.sin(lag * Math.PI * 2.0) * d.amp * (1 - lag * 0.85);
          const waveY = 0.52 + Math.abs(Math.cos(lag * Math.PI * 3.0)) * 0.26;
          d.segs[i].position.x = waveX;
          d.segs[i].position.y = waveY;
        }
        d.lane.x = d.segs[0].position.x;
      } else if (d.kind === 'thunderclap_flash') {
        if (atk.state === 'windup') {
          d.boltHolder.position.x = d.strikeX + (Math.random() - 0.5) * 0.14;
          const sc = 0.92 + Math.random() * 0.16;
          d.ring.scale.set(sc, sc, 1);
        } else if (atk.state === 'fade') {
          const fp = clamp(atk.timer / atk.fadeDuration, 0, 1);
          d.flashMat.opacity = (1 - fp) * 0.92;
        }
      } else if (d.kind === 'oni_giri') {
        const x1 = (d.cx - 1.3) + 1.15 * tp;
        const x2 = (d.cx + 1.3) - 1.15 * tp;
        d.s1.position.x = x1;
        d.s2.position.x = x2;
        d.l1.x = x1;
        d.l2.x = x2;
      } else if (d.kind === 'phoenix_cannon') {
        const widen = 0.72 + tp * 0.62;
        d.vortex.scale.set(widen, 0.85 + tp * 0.35, 1);
        d.ring.rotation.z += scaledDt * 10.0;
      } else if (d.kind === 'giyu_dead_calm' || d.kind === 'malevolent_shrine') {
        const dom = d.domain;
        for (let i = 0; i < dom.ripples.length; i++) {
          const sc = 1 + ((atk.timer * 1.4 + i * 0.5) % 1.0) * 2.4;
          dom.ripples[i].scale.set(sc, sc, 1);
        }
        const haloPulse = 1 + Math.sin(atk.timer * 8) * 0.08;
        dom.safeRing.scale.set(haloPulse, haloPulse, 1);
        if (atk.state === 'fade') {
          dom.slashBurstGroup.visible = true;
          const fp = clamp(atk.timer / atk.fadeDuration, 0, 1);
          dom.burstMat.opacity = (1 - fp);
          dom.burstCoreMat.opacity = (1 - fp);
        }
      }
    }
  };

  window.TofuGame.SignatureAttacks = SignatureAttacks;
})();
