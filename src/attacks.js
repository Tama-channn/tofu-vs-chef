(function () {
  window.TofuGame = window.TofuGame || {};

  const CONFIG = window.TofuGame.CONFIG;

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function randRange(min, max) {
    return min + Math.random() * (max - min);
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function disposeObjectTree(root) {
    if (!root) return;
    const geometries = new Set();
    const materials = new Set();
    root.traverse(obj => {
      if (obj.geometry) geometries.add(obj.geometry);
      if (obj.material) {
        if (Array.isArray(obj.material)) {
          obj.material.forEach(m => m && materials.add(m));
        } else {
          materials.add(obj.material);
        }
      }
    });
    geometries.forEach(g => {
      try { g.dispose(); } catch (e) {}
    });
    materials.forEach(m => {
      try { m.dispose(); } catch (e) {}
    });
  }

  function getPlayerBounds(player) {
    if (!player) {
      return { x: 0, y: 0.42, z: CONFIG.PLAYER_Z, halfW: CONFIG.PLAYER_HALF_W, halfH: 0.42 };
    }
    if (typeof player.getBounds === 'function') {
      const b = player.getBounds();
      return {
        x: typeof b.x === 'number' ? b.x : 0,
        y: typeof b.y === 'number' ? b.y : 0.42,
        z: typeof b.z === 'number' ? b.z : CONFIG.PLAYER_Z,
        halfW: typeof b.halfW === 'number' ? b.halfW : CONFIG.PLAYER_HALF_W,
        halfH: typeof b.halfH === 'number' ? b.halfH : 0.42
      };
    }
    return {
      x: typeof player.posX === 'number' ? player.posX : (typeof player.x === 'number' ? player.x : 0),
      y: typeof player.posY === 'number' ? player.posY : (typeof player.y === 'number' ? player.y : 0.42),
      z: CONFIG.PLAYER_Z,
      halfW: CONFIG.PLAYER_HALF_W,
      halfH: 0.42
    };
  }

  // Exact point-to-line distance matching Three.js rotation.z = angle
  function pointToSlashDist(px, pyCenter, lineX, lineY, angle) {
    const nx = Math.cos(angle);
    const ny = Math.sin(angle);
    const dx = px - lineX;
    const dy = pyCenter - lineY;
    const perp = Math.abs(dx * nx + dy * ny);
    const along = Math.abs(-dx * ny + dy * nx);
    return { perp, along };
  }

  class AttackManager {
    constructor(scene, chef, audio, callbacks) {
      this.scene = null;
      this.chef = null;
      this.audio = null;
      this.callbacks = {};

      this.running = false;
      this.levelConfig = null;
      this.difficultyConfig = null;
      this.lightingMode = 'night';
      this.showFloorGuides = true;

      this.attacks = [];
      this.spawnTimer = 0.65;
      this.stormSubTimer = 0;
      this.combo = 0;
      this.lastTargetX = null;

      this.firedPhases = new Set();
      this.dualWieldActivated = false;
      this.stormActivated = false;
      this.frenzyActivated = false;
      this.nextId = 1;

      if (scene) {
        this.init(scene, chef, audio, callbacks);
      }
    }

    init(scene, chef, audio, callbacks) {
      this.scene = scene;
      this.chef = chef || null;
      this.audio = audio || null;
      this.callbacks = callbacks || {};
    }

    setLightingMode(mode) {
      this.lightingMode = mode === 'day' ? 'day' : 'night';
    }

    setShowFloorGuides(show) {
      this.showFloorGuides = Boolean(show);
      for (let i = 0; i < this.attacks.length; i++) {
        const atk = this.attacks[i];
        if (!atk || !atk.rails) continue;
        for (let r = 0; r < atk.rails.length; r++) {
          if (atk.rails[r] && atk.rails[r].mesh) {
            atk.rails[r].mesh.visible = this.showFloorGuides;
          }
        }
      }
    }

    start(levelConfig, difficultyConfig) {
      this.clearAttacks();
      this.levelConfig = levelConfig || CONFIG.LEVELS[0];
      this.difficultyConfig = difficultyConfig || CONFIG.DIFFICULTIES[1];
      this.running = true;
      this.combo = 0;
      this.lastTargetX = null;
      this.firedPhases.clear();
      this.dualWieldActivated = false;
      this.stormActivated = false;
      this.frenzyActivated = false;
      this.spawnTimer = 0.6;
      this.stormSubTimer = 0;

      if (this.chef) {
        if (typeof this.chef.setDualWield === 'function') this.chef.setDualWield(false);
        if (typeof this.chef.setStormMode === 'function') this.chef.setStormMode(false);
      }

      this._checkMilestones(0);
    }

    stop() {
      this.running = false;
      this.clearAttacks();
    }

    reset() {
      this.running = false;
      this.clearAttacks();
      this.combo = 0;
      this.lastTargetX = null;
      this.firedPhases.clear();
      this.dualWieldActivated = false;
      this.stormActivated = false;
      this.frenzyActivated = false;
      this.spawnTimer = 0.6;
      this.stormSubTimer = 0;

      if (this.chef) {
        if (typeof this.chef.setDualWield === 'function') this.chef.setDualWield(false);
        if (typeof this.chef.setStormMode === 'function') this.chef.setStormMode(false);
      }
    }

    clearAttacks() {
      for (let i = 0; i < this.attacks.length; i++) {
        const atk = this.attacks[i];
        if (atk.group && this.scene) this.scene.remove(atk.group);
        disposeObjectTree(atk.group);
      }
      this.attacks.length = 0;
    }

    getCombo() {
      return this.combo;
    }

    getActiveThreatCount() {
      let count = 0;
      for (let i = 0; i < this.attacks.length; i++) {
        if (this.attacks[i].state === 'windup' || this.attacks[i].state === 'travel') count++;
      }
      return count;
    }

    _getPalette(isCrimson, isDualAccent) {
      const isNight = this.lightingMode === 'night';
      if (isCrimson) {
        return {
          core: 0xffe4e8,
          glow: 0xff1744,
          outer: isNight ? 0xff1744 : 0x991b1b,
          rail: 0xff1744,
          blending: isNight ? THREE.AdditiveBlending : THREE.NormalBlending,
          railOpacity: isNight ? 0.55 : 0.48,
          glowOpacity: isNight ? 0.85 : 0.78,
          coreOpacity: 0.98
        };
      }
      if (isNight) {
        return {
          core: 0xffffff,
          glow: isDualAccent ? 0x38bdf8 : 0xffd54f,
          outer: isDualAccent ? 0x0284c7 : 0xff9100,
          rail: isDualAccent ? 0x7dd3fc : 0xffe082,
          blending: THREE.AdditiveBlending,
          railOpacity: 0.45,
          glowOpacity: 0.88,
          coreOpacity: 1.0
        };
      }
      // Day mode: darker vermilion outer edge for crisp readability on sunlit hinoki wood
      return {
        core: 0xffffff,
        glow: isDualAccent ? 0x0369a1 : 0xd9381e,
        outer: isDualAccent ? 0x1e3a8a : 0x9a1c1c,
        rail: isDualAccent ? 0x0284c7 : 0xd9381e,
        blending: THREE.NormalBlending,
        railOpacity: 0.48,
        glowOpacity: 0.82,
        coreOpacity: 0.98
      };
    }

    _checkMilestones(elapsed) {
      if (!this.levelConfig) return;

      const phases = this.levelConfig.phases || [];
      for (let i = 0; i < phases.length; i++) {
        const ph = phases[i];
        if (elapsed >= ph.at && !this.firedPhases.has(i)) {
          this.firedPhases.add(i);
          if (typeof this.callbacks.onPhase === 'function') {
            this.callbacks.onPhase(ph.text);
          }
        }
      }

      if (
        this.levelConfig.dualWieldAt !== null &&
        this.levelConfig.dualWieldAt !== undefined &&
        elapsed >= this.levelConfig.dualWieldAt &&
        !this.dualWieldActivated
      ) {
        this.dualWieldActivated = true;
        if (this.chef && typeof this.chef.setDualWield === 'function') {
          this.chef.setDualWield(true);
        }
      }

      const hasCustomStorm = this.levelConfig.stormAt !== null && this.levelConfig.stormAt !== undefined;
      const frenzyStart = hasCustomStorm
        ? this.levelConfig.stormAt
        : Math.max(0, (this.levelConfig.duration || 45) - 10);

      if (elapsed >= frenzyStart && !this.frenzyActivated) {
        this.frenzyActivated = true;
        this.stormActivated = true;
        if (this.chef && typeof this.chef.setStormMode === 'function') {
          this.chef.setStormMode(true);
        }
        if (this.chef && typeof this.chef.setDualWield === 'function') {
          this.chef.setDualWield(true);
        }
        // Only emit default Frenzy banner if the level doesn't already have its own storm phase text at this moment
        if (!hasCustomStorm && typeof this.callbacks.onPhase === 'function') {
          this.callbacks.onPhase('🔥 FRENZY! ĐẦU BẾP SPAM LIÊN HOÀN!');
        }
      }
    }

    _callChefTelegraph(type, targetX, angle, isSecondKnife) {
      if (this.chef && typeof this.chef.telegraphPose === 'function') {
        try {
          this.chef.telegraphPose(type, targetX, angle, Boolean(isSecondKnife));
        } catch (e) {}
      }
    }

    _callChefStrike(type, side) {
      if (this.chef && typeof this.chef.strikePose === 'function') {
        try {
          this.chef.strikePose(type, side);
        } catch (e) {}
      }
    }

    _pickTargetX(playerBounds, spread) {
      const maxX = CONFIG.PLAYER_MAX_X - 0.15;
      // 60% biased near player, 40% anywhere on board
      let x;
      if (Math.random() < 0.62) {
        x = playerBounds.x + randRange(-(spread || 0.75), spread || 0.75);
      } else {
        x = randRange(-maxX, maxX);
      }
      if (this.lastTargetX !== null && Math.abs(x - this.lastTargetX) < 0.45) {
        x += (x >= 0 ? -0.75 : 0.75);
      }
      x = clamp(x, -maxX, maxX);
      this.lastTargetX = x;
      return x;
    }

    _computeWaveParams(elapsed) {
      const lvl = this.levelConfig;
      const diff = this.difficultyConfig;
      const duration = Math.max(10, lvl.duration || 45);
      const progress = clamp(elapsed / duration, 0, 1);

      const speedMult = (diff.speedMult || 1.0) * (1 + progress * 0.28);
      const teleMult = diff.telegraphMult || 1.0;

      // Smooth windup so player sees chef raise blade before slash launches forward
      const windup = clamp((0.30 - progress * 0.06) * teleMult, 0.18, 0.38);

      // Travel speed from chef (CHEF_Z + 0.9) to player (PLAYER_Z) = ~8.1 units
      const baseTravel = 7.4 + (lvl.id - 1) * 0.65 + progress * 2.2;
      const travelSpeed = clamp(baseTravel * (diff.speedMult || 1.0), 6.2, 13.8);

      const interval = Math.max(
        (lvl.minInterval || 0.75) / (diff.speedMult || 1.0),
        (lvl.baseInterval + (lvl.minInterval - lvl.baseInterval) * progress) / (diff.speedMult || 1.0)
      );

      return { progress, speedMult, windup, travelSpeed, interval };
    }

    _buildGuideRail(x, width, pal, subtle) {
      const startZ = CONFIG.CHEF_Z + 0.85;
      const endZ = CONFIG.PLAYER_Z + 1.1;
      const len = endZ - startZ;
      const mat = new THREE.MeshBasicMaterial({
        color: pal.rail,
        transparent: true,
        opacity: subtle ? 0.06 : pal.railOpacity,
        blending: pal.blending,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, len), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x, 0.022, (startZ + endZ) * 0.5);
      return { mesh, mat, baseOpacity: subtle ? 0.06 : pal.railOpacity };
    }

    _buildBladeVisual(x, centerY, angle, length, pal, subtle) {
      const holder = new THREE.Group();
      holder.position.set(x, centerY, 0);
      holder.rotation.z = angle;

      // Outer high-contrast edge/aura
      const outerMat = new THREE.MeshBasicMaterial({
        color: pal.outer,
        transparent: true,
        opacity: subtle ? 0.08 : pal.glowOpacity * 0.68,
        blending: pal.blending,
        depthWrite: false
      });
      const outer = new THREE.Mesh(new THREE.BoxGeometry(0.28, length * 1.04, 0.55), outerMat);
      holder.add(outer);

      // Mid glowing beam
      const glowMat = new THREE.MeshBasicMaterial({
        color: pal.glow,
        transparent: true,
        opacity: subtle ? 0.12 : pal.glowOpacity,
        blending: pal.blending,
        depthWrite: false
      });
      const glow = new THREE.Mesh(new THREE.BoxGeometry(0.16, length * 1.02, 1.05), glowMat);
      glow.position.z = -0.35;
      holder.add(glow);

      // Razor-sharp white core crescent blade at leading edge
      const coreMat = new THREE.MeshBasicMaterial({
        color: pal.core,
        transparent: true,
        opacity: subtle ? 0.16 : pal.coreOpacity,
        depthWrite: false
      });
      const core = new THREE.Mesh(new THREE.BoxGeometry(0.065, length, 0.22), coreMat);
      core.position.z = 0.08;
      holder.add(core);

      // Sweeping translucent trailing ribbon
      const trailMat = new THREE.MeshBasicMaterial({
        color: pal.glow,
        transparent: true,
        opacity: subtle ? 0.04 : 0.24,
        blending: pal.blending,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const trail = new THREE.Mesh(new THREE.PlaneGeometry(1.75, length * 0.96), trailMat);
      trail.rotation.y = Math.PI / 2;
      trail.position.z = -0.95;
      holder.add(trail);

      return {
        holder,
        materials: [
          { mat: outerMat, base: subtle ? 0.08 : pal.glowOpacity * 0.68, subtle: Boolean(subtle) },
          { mat: glowMat, base: subtle ? 0.12 : pal.glowOpacity, subtle: Boolean(subtle) },
          { mat: coreMat, base: subtle ? 0.16 : pal.coreOpacity, subtle: Boolean(subtle) },
          { mat: trailMat, base: subtle ? 0.04 : 0.24, subtle: Boolean(subtle) }
        ]
      };
    }

    _buildDiceCageVisual(x, width, pal) {
      const cage = new THREE.Group();
      cage.position.set(x, 0, 0);

      const height = 1.65;
      const depth = 1.45;
      const edgeMat = new THREE.LineBasicMaterial({
        color: pal.glow,
        transparent: true,
        opacity: 0.92
      });
      const boxGeo = new THREE.BoxGeometry(width, height, depth);
      const wire = new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo), edgeMat);
      wire.position.set(0, height * 0.5 + 0.03, 0);
      cage.add(wire);
      boxGeo.dispose();

      // Inner vertical & horizontal grid lines for iconic dicing cube look
      const innerLineMat = new THREE.MeshBasicMaterial({
        color: pal.core,
        transparent: true,
        opacity: 0.85,
        blending: pal.blending,
        depthWrite: false
      });
      const innerMats = [{ mat: edgeMat, base: 0.92 }, { mat: innerLineMat, base: 0.85 }];

      for (let i = -1; i <= 1; i++) {
        const vx = (i / 2) * (width * 0.68);
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.045, height, 0.045), innerLineMat);
        bar.position.set(vx, height * 0.5 + 0.03, depth * 0.5);
        cage.add(bar);
      }

      // Low jumpable horizontal laser bar along front face
      const lowMat = new THREE.MeshBasicMaterial({
        color: pal.outer,
        transparent: true,
        opacity: 0.88,
        blending: pal.blending,
        depthWrite: false
      });
      const lowBar = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, 0.14, 0.18), lowMat);
      lowBar.position.set(0, 0.34, depth * 0.52);
      cage.add(lowBar);
      innerMats.push({ mat: lowMat, base: 0.88 });

      const floorMat = new THREE.MeshBasicMaterial({
        color: pal.outer,
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(0, 0.03, 0);
      cage.add(floor);
      innerMats.push({ mat: floorMat, base: 0.32 });

      return { cage, materials: innerMats };
    }

    _spawnAttack(type, playerBounds, params) {
      const startZ = CONFIG.CHEF_Z + 0.95;
      const group = new THREE.Group();
      const waveGroup = new THREE.Group();
      waveGroup.position.set(0, 0, startZ);
      group.add(waveGroup);

      const rails = [];
      const bladeMats = [];
      const lanes = [];
      let diceZone = null;
      let damage = 18;
      let chefSide = 'right';
      let isInvisible = false;
      let isCrimson = type === 'storm';
      let isInstantZone = false;
      let instantWindup = 0.82;
      let diceFlashMat = null;
      let diceCageRef = null;
      let meteorSlab = null;
      let meteorRing = null;
      let dynamicMovers = null;

      const Sig = window.TofuGame.SignatureAttacks;
      if (Sig && Sig.has(type)) {
        const sigAtk = Sig.spawn(type, {
          manager: this,
          playerBounds,
          params,
          startZ,
          group,
          waveGroup,
          rails,
          bladeMats,
          lanes,
          dynamicMovers,
          lightingMode: this.lightingMode
        });
        if (sigAtk) {
          if (!this.showFloorGuides && sigAtk.rails) {
            for (let r = 0; r < sigAtk.rails.length; r++) {
              if (sigAtk.rails[r] && sigAtk.rails[r].mesh) sigAtk.rails[r].mesh.visible = false;
            }
          }
          this.attacks.push(sigAtk);
          if (this.audio && typeof this.audio.playWhoosh === 'function') {
            this.audio.playWhoosh();
          }
          return;
        }
      }

      const targetX = this._pickTargetX(playerBounds, type === 'storm' ? 0.55 : 0.85);

      if (type === 'vertical' || type === 'invisible' || type === 'storm') {
        const angle = type === 'storm' && Math.random() < 0.55
          ? pick([-0.68, -0.45, 0.45, 0.68])
          : 0;
        const pal = this._getPalette(isCrimson, false);
        isInvisible = type === 'invisible';
        damage = type === 'storm' ? 16 : (isInvisible ? 20 : 18);

        const rail = this._buildGuideRail(targetX, 0.28, pal, isInvisible);
        group.add(rail.mesh);
        rails.push(rail);

        const bladeLen = angle === 0 ? 2.65 : 3.4;
        const centerY = angle === 0 ? 1.32 : 1.05;
        const blade = this._buildBladeVisual(targetX, centerY, angle, bladeLen, pal, isInvisible);
        waveGroup.add(blade.holder);
        bladeMats.push(...blade.materials);

        lanes.push({ x: targetX, y: centerY, angle, halfW: 0.16, length: bladeLen });
        this._callChefTelegraph(type, targetX, angle, false);
      } else if (type === 'diagonal') {
        const angle = pick([-0.62, -0.48, 0.48, 0.62]);
        const pal = this._getPalette(false, false);
        damage = 19;

        const rail = this._buildGuideRail(targetX, 0.34, pal, false);
        group.add(rail.mesh);
        rails.push(rail);

        const bladeLen = 3.5;
        const blade = this._buildBladeVisual(targetX, 1.0, angle, bladeLen, pal, false);
        waveGroup.add(blade.holder);
        bladeMats.push(...blade.materials);

        lanes.push({ x: targetX, y: 1.0, angle, halfW: 0.17, length: bladeLen });
        this._callChefTelegraph('diagonal', targetX, angle, angle < 0);
        chefSide = angle < 0 ? 'left' : 'right';
      } else if (type === 'xcross') {
        const pal = this._getPalette(false, true);
        damage = 22;
        chefSide = 'both';

        const rail = this._buildGuideRail(targetX, 0.42, pal, false);
        group.add(rail.mesh);
        rails.push(rail);

        const angles = [-0.58, 0.58];
        for (let i = 0; i < angles.length; i++) {
          const blade = this._buildBladeVisual(targetX, 0.92, angles[i], 3.3, pal, false);
          waveGroup.add(blade.holder);
          bladeMats.push(...blade.materials);
          lanes.push({ x: targetX, y: 0.92, angle: angles[i], halfW: 0.15, length: 3.3 });
        }
        this._callChefTelegraph('xcross', targetX, 0.58, false);
      } else if (type === 'dual') {
        const pal = this._getPalette(false, true);
        damage = 20;
        chefSide = 'both';

        const maxX = CONFIG.PLAYER_MAX_X - 0.18;
        const gapHalf = randRange(0.92, 1.18);
        let centerGap = clamp(playerBounds.x + randRange(-0.9, 0.9), -maxX + gapHalf, maxX - gapHalf);
        let x1 = clamp(centerGap - gapHalf, -maxX, maxX);
        let x2 = clamp(centerGap + gapHalf, -maxX, maxX);
        if (Math.abs(x2 - x1) < 1.65) {
          x1 = -1.3;
          x2 = 1.3;
        }

        const xs = [x1, x2];
        for (let i = 0; i < xs.length; i++) {
          const rail = this._buildGuideRail(xs[i], 0.28, pal, false);
          group.add(rail.mesh);
          rails.push(rail);

          const blade = this._buildBladeVisual(xs[i], 1.3, 0, 2.6, pal, false);
          waveGroup.add(blade.holder);
          bladeMats.push(...blade.materials);
          lanes.push({ x: xs[i], y: 1.3, angle: 0, halfW: 0.16, length: 2.6 });
        }
        this._callChefTelegraph('dual', centerGap, 0, true);
      } else if (type === 'horizontal_high') {
        // Anti-jump overhead horizontal blade sweeping the full board width at jump height
        const isNight = this.lightingMode === 'night';
        const pal = {
          core: 0xe0f2fe,
          glow: isNight ? 0x22d3ee : 0x7c3aed,
          outer: isNight ? 0xa855f7 : 0x4c1d95,
          rail: isNight ? 0x67e8f9 : 0x7c3aed,
          blending: isNight ? THREE.AdditiveBlending : THREE.NormalBlending,
          railOpacity: isNight ? 0.5 : 0.44,
          glowOpacity: isNight ? 0.88 : 0.82,
          coreOpacity: 0.98
        };
        damage = 19;
        chefSide = 'both';
        const sweepWidth = CONFIG.BOARD_WIDTH * 0.96;
        const centerY = 1.24;

        // Elevated side guide rails on left & right board edges so player reads it's an overhead sweep
        const railL = this._buildGuideRail(-CONFIG.BOARD_WIDTH * 0.46, 0.22, pal, false);
        railL.mesh.position.y = centerY - 0.14;
        const railR = this._buildGuideRail(CONFIG.BOARD_WIDTH * 0.46, 0.22, pal, false);
        railR.mesh.position.y = centerY - 0.14;
        group.add(railL.mesh, railR.mesh);
        rails.push(railL, railR);

        const blade = this._buildBladeVisual(0, centerY, Math.PI / 2, sweepWidth, pal, false);
        waveGroup.add(blade.holder);
        bladeMats.push(...blade.materials);

        lanes.push({
          x: 0,
          y: centerY,
          angle: Math.PI / 2,
          halfW: 0.22,
          length: sweepWidth,
          isHighHorizontal: true,
          hitTopThreshold: 1.02
        });
        this._callChefTelegraph('diagonal', 0, Math.PI / 2, true);
      } else if (type === 'horizontal_low') {
        // Low ankle-skimming horizontal blade — player MUST JUMP to clear it!
        const isNight = this.lightingMode === 'night';
        const pal = {
          core: 0xfef9c3,
          glow: isNight ? 0x84cc16 : 0x65a30d,
          outer: isNight ? 0xfacc15 : 0x365314,
          rail: isNight ? 0xa3e635 : 0x65a30d,
          blending: isNight ? THREE.AdditiveBlending : THREE.NormalBlending,
          railOpacity: isNight ? 0.56 : 0.48,
          glowOpacity: isNight ? 0.9 : 0.84,
          coreOpacity: 1.0
        };
        damage = 18;
        chefSide = 'both';
        const sweepWidth = CONFIG.BOARD_WIDTH * 0.96;
        const centerY = 0.28;

        // Wide glowing ground strip warning "LOW SWEEP — JUMP!"
        const lowStrip = this._buildGuideRail(0, sweepWidth * 0.92, pal, false);
        lowStrip.mesh.position.y = 0.025;
        lowStrip.mat.opacity = isNight ? 0.2 : 0.16;
        lowStrip.baseOpacity = isNight ? 0.2 : 0.16;
        group.add(lowStrip.mesh);
        rails.push(lowStrip);

        const blade = this._buildBladeVisual(0, centerY, Math.PI / 2, sweepWidth, pal, false);
        waveGroup.add(blade.holder);
        bladeMats.push(...blade.materials);

        lanes.push({
          x: 0,
          y: centerY,
          angle: Math.PI / 2,
          halfW: 0.2,
          length: sweepWidth,
          isLowHorizontal: true,
          jumpClearY: 0.42
        });
        this._callChefTelegraph('diagonal', 0, Math.PI / 2, false);
      } else if (type === 'sweeper_arc') {
        // Curved magenta vertical blade that bends laterally from startX -> endX
        const isNight = this.lightingMode === 'night';
        const pal = {
          core: 0xffe4e6,
          glow: isNight ? 0xf43f5e : 0xbe123c,
          outer: isNight ? 0xec4899 : 0x831843,
          rail: isNight ? 0xf9a8d4 : 0xbe123c,
          blending: isNight ? THREE.AdditiveBlending : THREE.NormalBlending,
          railOpacity: isNight ? 0.55 : 0.46,
          glowOpacity: isNight ? 0.9 : 0.85,
          coreOpacity: 1.0
        };
        damage = 20;
        const maxX = CONFIG.PLAYER_MAX_X - 0.2;
        const endX = clamp(this._pickTargetX(playerBounds, 0.55), -maxX, maxX);
        const startX = clamp(endX + (Math.random() < 0.5 ? -2.0 : 2.0), -maxX, maxX);

        // Glowing diamond landing marker right at (endX, 0.03, PLAYER_Z)
        const targetMat = new THREE.MeshBasicMaterial({
          color: pal.glow,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        const targetMarker = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.46, 4), targetMat);
        targetMarker.rotation.x = -Math.PI / 2;
        targetMarker.position.set(endX, 0.035, CONFIG.PLAYER_Z);
        group.add(targetMarker);
        rails.push({ mesh: targetMarker, mat: targetMat, baseOpacity: 0.85 });

        const blade = this._buildBladeVisual(startX, 1.3, 0, 2.65, pal, false);
        waveGroup.add(blade.holder);
        bladeMats.push(...blade.materials);

        const lane = { x: startX, y: 1.3, angle: 0, halfW: 0.18, length: 2.65 };
        lanes.push(lane);
        dynamicMovers = [{ holder: blade.holder, lane, startX, endX, mode: 'arc' }];
        this._callChefTelegraph('vertical', startX, 0, false);
      } else if (type === 'scissor_pinch') {
        // Twin orange-gold angled blades pinching inward toward pinchCenter
        const isNight = this.lightingMode === 'night';
        const pal = {
          core: 0xfffbeb,
          glow: isNight ? 0xf97316 : 0xc2410c,
          outer: isNight ? 0xfbbf24 : 0x7c2d12,
          rail: isNight ? 0xfdba74 : 0xc2410c,
          blending: isNight ? THREE.AdditiveBlending : THREE.NormalBlending,
          railOpacity: isNight ? 0.48 : 0.42,
          glowOpacity: isNight ? 0.9 : 0.84,
          coreOpacity: 1.0
        };
        damage = 21;
        chefSide = 'both';
        const pinchCenter = clamp(playerBounds.x + randRange(-0.5, 0.5), -1.15, 1.15);
        const configs = [
          { startX: -2.4, endX: pinchCenter - 0.36, angle: -0.36 },
          { startX: 2.4, endX: pinchCenter + 0.36, angle: 0.36 }
        ];
        dynamicMovers = [];
        for (let i = 0; i < configs.length; i++) {
          const cfg = configs[i];
          const rail = this._buildGuideRail(cfg.endX, 0.3, pal, false);
          group.add(rail.mesh);
          rails.push(rail);

          const blade = this._buildBladeVisual(cfg.startX, 1.08, cfg.angle, 3.0, pal, false);
          waveGroup.add(blade.holder);
          bladeMats.push(...blade.materials);

          const lane = { x: cfg.startX, y: 1.08, angle: cfg.angle, halfW: 0.16, length: 3.0 };
          lanes.push(lane);
          dynamicMovers.push({ holder: blade.holder, lane, startX: cfg.startX, endX: cfg.endX, mode: 'linear' });
        }
        this._callChefTelegraph('xcross', pinchCenter, 0.36, true);
      } else if (type === 'meteor_chop') {
        // Massive cleaver slamming straight down from above onto target ring!
        const pal = this._getPalette(true, false);
        damage = 24;
        chefSide = 'both';
        isInstantZone = true;
        instantWindup = clamp(0.88 * (this.difficultyConfig.telegraphMult || 1.0), 0.72, 1.05);
        const strikeX = clamp(this._pickTargetX(playerBounds, 0.3), -CONFIG.PLAYER_MAX_X + 0.35, CONFIG.PLAYER_MAX_X - 0.35);

        waveGroup.position.set(0, 0, CONFIG.PLAYER_Z);

        // Pulsing ground target ring
        const ringMat = new THREE.MeshBasicMaterial({
          color: 0xff1744,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        meteorRing = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.78, 28), ringMat);
        meteorRing.rotation.x = -Math.PI / 2;
        meteorRing.position.set(strikeX, 0.04, 0);
        waveGroup.add(meteorRing);
        bladeMats.push({ mat: ringMat, base: 0.9 });

        // Descending vertical guide pillar
        const beamMat = new THREE.MeshBasicMaterial({
          color: 0xff5252,
          transparent: true,
          opacity: 0.25,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.52, 6.2, 12, 1, true), beamMat);
        beam.position.set(strikeX, 3.1, 0);
        waveGroup.add(beam);
        bladeMats.push({ mat: beamMat, base: 0.25 });

        // Heavy glowing cleaver slab held high at y = 5.6 until strike!
        const slabMat = new THREE.MeshBasicMaterial({
          color: 0xffe4e8,
          transparent: true,
          opacity: 0.95,
          depthWrite: false
        });
        meteorSlab = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.34, 1.42), slabMat);
        meteorSlab.position.set(strikeX, 5.6, 0);
        waveGroup.add(meteorSlab);
        bladeMats.push({ mat: slabMat, base: 0.95 });

        diceZone = { x: strikeX, halfW: 0.72, isMeteor: true };
        this._callChefTelegraph('vertical', strikeX, 0, true);
      } else if (type === 'dice_grid') {
        // Surprise instant dice grid cage spawning right at PLAYER_Z!
        const pal = this._getPalette(false, false);
        damage = 22;
        chefSide = 'both';
        isInstantZone = true;
        instantWindup = clamp(0.84 * (this.difficultyConfig.telegraphMult || 1.0), 0.68, 1.02);
        const width = 1.82;
        const cageX = clamp(this._pickTargetX(playerBounds, 0.35), -CONFIG.PLAYER_MAX_X + 0.45, CONFIG.PLAYER_MAX_X - 0.45);

        waveGroup.position.set(0, 0, CONFIG.PLAYER_Z);

        const dice = this._buildDiceCageVisual(cageX, width, pal);
        waveGroup.add(dice.cage);
        diceCageRef = dice.cage;
        bladeMats.push(...dice.materials);

        // Bright white burst cube triggered at the instant the cage dices
        diceFlashMat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const flashCube = new THREE.Mesh(new THREE.BoxGeometry(width * 0.96, 1.6, 1.4), diceFlashMat);
        flashCube.position.set(cageX, 0.83, 0);
        waveGroup.add(flashCube);

        diceZone = { x: cageX, halfW: width * 0.5 };
        this._callChefTelegraph('dice_grid', cageX, 0, true);
      }

      if (this.scene) this.scene.add(group);

      // Respect floor guide rail visibility setting
      if (!this.showFloorGuides) {
        for (let r = 0; r < rails.length; r++) {
          if (rails[r] && rails[r].mesh) rails[r].mesh.visible = false;
        }
      }

      const atk = {
        id: this.nextId++,
        type,
        group,
        waveGroup,
        rails,
        bladeMats,
        lanes,
        diceZone,
        diceCageRef,
        diceFlashMat,
        meteorSlab,
        meteorRing,
        dynamicMovers,
        damage,
        chefSide,
        isInvisible,
        isInstantZone,
        state: 'windup',
        timer: 0,
        windup: isInstantZone ? instantWindup : (type === 'storm' ? params.windup * 0.68 : params.windup),
        travelSpeed: type === 'storm'
          ? params.travelSpeed * 1.28
          : (type === 'horizontal_low' ? params.travelSpeed * 0.9 : (type === 'horizontal_high' ? params.travelSpeed * 0.94 : params.travelSpeed)),
        z: isInstantZone ? CONFIG.PLAYER_Z : startZ,
        prevZ: isInstantZone ? CONFIG.PLAYER_Z : startZ,
        hitChecked: false,
        hitPlayer: false,
        dodgeCounted: false,
        fadeDuration: isInstantZone ? 0.25 : 0.22
      };

      // Initially scale slightly down during windup charge
      waveGroup.scale.set(isInstantZone ? 1.0 : 0.85, isInstantZone ? 1.0 : 0.85, isInstantZone ? 1.0 : 0.7);
      this.attacks.push(atk);

      if (this.audio && typeof this.audio.playWhoosh === 'function') {
        this.audio.playWhoosh();
      }
    }

    _checkAttackHit(atk, bounds) {
      const pyCenter = bounds.y;
      const pyBottom = bounds.y - bounds.halfH;

      // Safe-pocket attacks (Giyu Dead Calm, Sukuna Malevolent Shrine): hit if player is OUTSIDE safe zone!
      if (atk.safeZone) {
        const distSafe = Math.abs(bounds.x - atk.safeZone.x);
        if (distSafe > atk.safeZone.halfW) {
          return { hit: true, hitX: bounds.x, hitAngle: (Math.random() < 0.5 ? 0.52 : -0.52) };
        }
        return { hit: false };
      }

      if (atk.diceZone) {
        const dx = Math.abs(bounds.x - atk.diceZone.x);
        if (dx <= atk.diceZone.halfW + bounds.halfW * 0.85) {
          return { hit: true, hitX: atk.diceZone.x, hitAngle: (Math.random() < 0.5 ? 0.35 : -0.35) };
        }
        return { hit: false };
      }

      for (let i = 0; i < atk.lanes.length; i++) {
        const lane = atk.lanes[i];
        if (lane.isHighHorizontal) {
          const playerTop = bounds.y + bounds.halfH;
          if (playerTop >= lane.hitTopThreshold) {
            return { hit: true, hitX: bounds.x, hitAngle: Math.PI / 2 };
          }
          continue;
        }
        if (lane.isLowHorizontal) {
          if (pyBottom < lane.jumpClearY) {
            return { hit: true, hitX: bounds.x, hitAngle: Math.PI / 2 };
          }
          continue;
        }
        const { perp, along } = pointToSlashDist(bounds.x, pyCenter, lane.x, lane.y, lane.angle);
        if (along <= lane.length * 0.5 + bounds.halfH && perp <= lane.halfW + bounds.halfW * 0.78) {
          return { hit: true, hitX: lane.x, hitAngle: lane.angle };
        }
      }
      return { hit: false };
    }

    update(dt, timeScale, elapsed, player) {
      if (!this.running || !this.levelConfig) return;

      const safeDt = Math.min(0.05, Math.max(0, dt || 0));
      const scale = timeScale !== undefined ? timeScale : 1;
      const scaledDt = safeDt * scale;
      const bounds = getPlayerBounds(player);

      this._checkMilestones(elapsed);
      const params = this._computeWaveParams(elapsed);

      const Sig = window.TofuGame.SignatureAttacks;
      const pool = this.levelConfig.attacks || ['vertical', 'diagonal', 'horizontal_high'];
      const isAnimeFloor = this.levelConfig.tier === 'anime';
      const sigPool = (isAnimeFloor && Sig) ? pool.filter(t => Sig.has(t)) : [];
      const sigTravelPool = sigPool.filter(t => t !== 'giyu_dead_calm' && t !== 'malevolent_shrine');

      // Wave spawning
      this.spawnTimer -= scaledDt;
      if (this.stormActivated) {
        this.stormSubTimer -= scaledDt;
        if (this.stormSubTimer <= 0) {
          const diffSpd = this.difficultyConfig.speedMult || 1.0;
          this.stormSubTimer = clamp(0.46 / diffSpd, 0.34, 0.58);
          const stormType = (sigTravelPool.length > 0 && Math.random() < 0.28)
            ? pick(sigTravelPool)
            : (Math.random() < 0.16 ? 'horizontal_high' : 'storm');
          this._spawnAttack(stormType, bounds, params);
        }
      }

      if (this.spawnTimer <= 0) {
        const chosen = this.stormActivated
          ? ((sigPool.length > 0 && Math.random() < 0.48)
            ? pick(sigPool)
            : (Math.random() < 0.75 ? 'storm' : pick(['horizontal_high', 'xcross', 'dual'])))
          : pick(pool);
        this._spawnAttack(chosen, bounds, params);
        this.spawnTimer = this.stormActivated
          ? clamp(0.54 / (this.difficultyConfig.speedMult || 1.0), 0.38, 0.65)
          : params.interval * (chosen === 'dice_grid' || chosen === 'xcross' || chosen === 'malevolent_shrine' || chosen === 'giyu_dead_calm' ? 1.12 : 1.0);
      }

      // Advance active traveling attacks
      for (let i = this.attacks.length - 1; i >= 0; i--) {
        const atk = this.attacks[i];
        atk.timer += scaledDt;

        if (atk.state === 'windup') {
          const p = clamp(atk.timer / Math.max(0.05, atk.windup), 0, 1);

          if (atk.isInstantZone) {
            // Instant surprise dice cage or overhead meteor chop
            const pulse = 0.7 + Math.abs(Math.sin(p * Math.PI * 6)) * 0.35;
            if (atk.diceCageRef) {
              const tighten = 1.08 - p * 0.1;
              atk.diceCageRef.scale.set(tighten, 1.0 + p * 0.06, tighten);
            }
            if (atk.meteorRing) {
              const rs = 1.15 - p * 0.35;
              atk.meteorRing.scale.set(rs, rs, 1);
            }
            if (atk.meteorSlab) {
              // Drop quickly during the final 25% of windup for visceral impact!
              const dropT = p < 0.75 ? 0 : (p - 0.75) / 0.25;
              atk.meteorSlab.position.y = 5.6 * (1 - dropT * dropT) + 0.18;
            }
            for (let m = 0; m < atk.bladeMats.length; m++) {
              atk.bladeMats[m].mat.opacity = clamp(atk.bladeMats[m].base * (0.55 + p * 0.75) * pulse, 0.25, 1.0);
            }
            if (atk.timer >= atk.windup) {
              atk.hitChecked = true;
              if (atk.meteorSlab) atk.meteorSlab.position.y = 0.18;
              this._callChefStrike(atk.type === 'meteor_chop' ? 'vertical' : 'dice_grid', 'both');
              if (this.audio && typeof this.audio.playSlash === 'function') {
                this.audio.playSlash();
              }
              if (typeof this.callbacks.onShake === 'function') {
                this.callbacks.onShake(atk.type === 'meteor_chop' ? 0.26 : 0.2, 0.18);
              }
              if (atk.diceFlashMat) atk.diceFlashMat.opacity = 0.85;

              const res = this._checkAttackHit(atk, bounds);
              if (res.hit) {
                atk.hitPlayer = true;
                this.combo = 0;
                if (typeof this.callbacks.onHit === 'function') {
                  this.callbacks.onHit(atk.damage, res.hitX, res.hitAngle);
                }
              } else {
                this.combo += 1;
                if (typeof this.callbacks.onDodge === 'function') {
                  this.callbacks.onDodge(this.combo);
                }
              }
              atk.state = 'fade';
              atk.timer = 0;
            }
          } else {
            const sc = 0.75 + p * 0.25;
            atk.waveGroup.scale.set(sc, sc, 0.7 + p * 0.3);

            // Pulse guide rails gently during windup
            for (let r = 0; r < atk.rails.length; r++) {
              const rail = atk.rails[r];
              rail.mat.opacity = rail.baseOpacity * (0.65 + p * 0.55);
            }

            if (atk.timer >= atk.windup) {
              atk.state = 'travel';
              atk.timer = 0;
              atk.waveGroup.scale.set(1, 1, 1);
              this._callChefStrike(atk.type, atk.chefSide);
              if (this.audio && typeof this.audio.playSlash === 'function') {
                this.audio.playSlash();
              }
            }
          }
        } else if (atk.state === 'travel') {
          atk.prevZ = atk.z;
          atk.z += atk.travelSpeed * scaledDt;
          atk.waveGroup.position.z = atk.z;

          // Update dynamic lateral-moving blades (sweeper_arc & scissor_pinch)
          if (atk.dynamicMovers && atk.dynamicMovers.length) {
            const startZ = CONFIG.CHEF_Z + 0.95;
            const tp = clamp((atk.z - startZ) / Math.max(1, CONFIG.PLAYER_Z - startZ), 0, 1);
            for (let dm = 0; dm < atk.dynamicMovers.length; dm++) {
              const mv = atk.dynamicMovers[dm];
              const ease = mv.mode === 'arc' ? Math.sin(tp * Math.PI * 0.5) : tp;
              const nx = mv.startX + (mv.endX - mv.startX) * ease;
              mv.holder.position.x = nx;
              mv.lane.x = nx;
            }
          }

          // Invisible slashes subtly reveal as they get close to the tofu
          if (atk.isInvisible) {
            const distToPlayer = Math.max(0, CONFIG.PLAYER_Z - atk.z);
            const reveal = clamp(1 - distToPlayer / 3.2, 0, 1);
            for (let m = 0; m < atk.bladeMats.length; m++) {
              const entry = atk.bladeMats[m];
              entry.mat.opacity = entry.base + reveal * 0.58;
            }
          }

          // Single hit evaluation when slash plane crosses PLAYER_Z
          if (!atk.hitChecked && atk.prevZ <= CONFIG.PLAYER_Z + 0.32 && atk.z >= CONFIG.PLAYER_Z - 0.32) {
            atk.hitChecked = true;
            const res = this._checkAttackHit(atk, bounds);
            if (res.hit) {
              atk.hitPlayer = true;
              this.combo = 0;
              if (typeof this.callbacks.onShake === 'function') {
                this.callbacks.onShake(0.18, 0.14);
              }
              if (typeof this.callbacks.onHit === 'function') {
                this.callbacks.onHit(atk.damage, res.hitX, res.hitAngle);
              }
            }
          }

          // Count dodge once slash cleanly passes behind player without hitting
          if (!atk.hitPlayer && !atk.dodgeCounted && atk.hitChecked && atk.z >= CONFIG.PLAYER_Z + 0.7) {
            atk.dodgeCounted = true;
            this.combo += 1;
            if (this.callbacks && typeof this.callbacks.onDodge === 'function') {
              this.callbacks.onDodge(this.combo);
            }
          }

          if (atk.z > CONFIG.PLAYER_Z + 1.8) {
            atk.state = 'fade';
            atk.timer = 0;
          }
        } else {
          const p = clamp(atk.timer / atk.fadeDuration, 0, 1);
          const fade = 1 - p;
          if (atk.diceFlashMat) atk.diceFlashMat.opacity = 0.85 * fade * fade;
          for (let r = 0; r < atk.rails.length; r++) {
            atk.rails[r].mat.opacity = atk.rails[r].baseOpacity * fade;
          }
          for (let m = 0; m < atk.bladeMats.length; m++) {
            const entry = atk.bladeMats[m];
            entry.mat.opacity = (entry.base || 0.85) * fade;
          }
          if (atk.timer >= atk.fadeDuration) {
            if (atk.group && this.scene) this.scene.remove(atk.group);
            disposeObjectTree(atk.group);
            this.attacks.splice(i, 1);
            continue;
          }
        }

        if (atk.isSignature && Sig && typeof Sig.update === 'function') {
          Sig.update(atk, scaledDt, bounds);
        }
      }
    }

    getSafestX(currentX) {
      const maxX = CONFIG.PLAYER_MAX_X;
      const samples = 25;
      const cur = typeof currentX === 'number' ? currentX : 0;

      let bestX = cur;
      let bestScore = Infinity;

      for (let s = 0; s < samples; s++) {
        const cx = -maxX + (2 * maxX * s) / (samples - 1);
        let danger = 0;

        for (let i = 0; i < this.attacks.length; i++) {
          const atk = this.attacks[i];
          if (atk.state === 'fade' || atk.z > CONFIG.PLAYER_Z + 0.5) continue;

          const distZ = Math.max(0.25, CONFIG.PLAYER_Z - atk.z);
          const urgency = atk.state === 'travel' ? clamp(4.5 / distZ, 1.0, 3.8) : 1.0;

          if (atk.safeZone) {
            const distSafe = Math.abs(cx - atk.safeZone.x);
            if (distSafe > Math.max(0.2, atk.safeZone.halfW - 0.12)) {
              danger += (3.5 + (distSafe - atk.safeZone.halfW) * 4.0) * urgency * 3.0;
            }
            continue;
          }

          if (atk.diceZone) {
            const dist = Math.abs(cx - atk.diceZone.x);
            const safeR = atk.diceZone.halfW + CONFIG.PLAYER_HALF_W + 0.3;
            const instantBoost = atk.isInstantZone ? 1.8 : 1.0;
            if (dist < safeR) {
              danger += (1.6 + (safeR - dist) * 5.0) * urgency * 2.6 * instantBoost;
            }
            continue;
          }

          for (let j = 0; j < atk.lanes.length; j++) {
            const lane = atk.lanes[j];
            if (lane.isHighHorizontal || lane.isLowHorizontal) continue; // Jump / stay-grounded sweep
            const dist = Math.abs(cx - lane.x);
            const threatW = lane.halfW + CONFIG.PLAYER_HALF_W + (Math.abs(lane.angle) > 0.05 ? 0.6 : 0.38);
            if (dist < threatW) {
              danger += (1.2 + (threatW - dist) * 5.0) * urgency * 2.2;
            } else {
              danger += (0.25 / (dist + 0.4)) * urgency;
            }
          }
        }

        const edgeRatio = Math.abs(cx) / maxX;
        danger += edgeRatio * edgeRatio * 0.14;
        if (Math.abs(cx - cur) < 0.5) danger += 0.22;

        if (danger < bestScore) {
          bestScore = danger;
          bestX = cx;
        }
      }

      return clamp(bestX, -maxX, maxX);
    }
  }

  window.TofuGame.AttackManager = AttackManager;
})();
