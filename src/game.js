(function () {
  window.TofuGame = window.TofuGame || {};

  const CONFIG = window.TofuGame.CONFIG;
  const Storage = window.TofuGame.Storage;
  const Audio = window.TofuGame.Audio;
  const UI = window.TofuGame.UI;

  const Game = {
    state: 'menu', // 'menu' | 'playing' | 'paused' | 'victory' | 'gameover'
    sceneManager: null,
    chef: null,
    defaultChef: null,
    activeBossId: 'chef',
    player: null,
    attacks: null,
    skills: null,

    currentLevel: null,
    currentDifficulty: null,
    elapsed: 0,
    lastFrameTime: 0,
    rafId: null,
    endSequenceTimer: 0,

    // Input state
    keys: Object.create(null),
    touchDir: 0,
    touchJumpQueued: false,
    pointerDragging: false,
    pointerStartX: 0,
    playerDragStartX: 0,
    lastTimeSlowActive: false,

    init: function () {
      Storage.load();
      if (Audio && typeof Audio.setMuteCallback === 'function') {
        Audio.setMuteCallback(function (muted) {
          Storage.setMuted(muted);
        });
      }

      const canvas = document.getElementById('game-canvas');
      if (typeof THREE === 'undefined') {
        console.error('Three.js chưa được tải. Hãy kiểm tra kết nối mạng.');
        if (UI && UI.toast) {
          UI.toast('Không thể tải Three.js từ CDN. Vui lòng kiểm tra kết nối Internet.', 'error');
        }
        return;
      }

      this.sceneManager = new window.TofuGame.SceneManager();
      this.sceneManager.init(canvas);

      const threeScene = this.sceneManager.getScene();
      this.defaultChef = new window.TofuGame.ChefBoss(threeScene);
      this.chef = this.defaultChef;
      this.activeBossId = 'chef';
      this.player = new window.TofuGame.PlayerTofu(threeScene);
      this.skills = new window.TofuGame.SkillManager();

      this.attacks = new window.TofuGame.AttackManager(threeScene, this.chef, Audio, {
        onPhase: (text) => {
          const isStorm = /bão|storm|tối thượng|frenzy|liên hoàn/i.test(text);
          UI.showPhaseBanner(text, isStorm);
          if (Audio) Audio.playPhaseBanner();
          if (isStorm && this.sceneManager) {
            this.sceneManager.setStormTint(true);
          }
        },
        onHit: (amount, slashX, slashAngle) => {
          this.handlePlayerHit(amount, slashX, slashAngle);
        },
        onDodge: (combo) => {
          if (combo > 0 && combo % 5 === 0) {
            UI.toast('Chuỗi né ' + combo + ' nhát liên tiếp! 🔥', 'success');
          }
        },
        onShake: (amount, duration) => {
          if (this.sceneManager) {
            this.sceneManager.shake(amount, duration);
          }
        }
      });

      // Apply initial lighting mode, settings, boss, level theme & equipped skin for live 3D menu background
      const initMode = Storage.getLightingMode ? Storage.getLightingMode() : 'night';
      const initSettings = Storage.getSettings ? Storage.getSettings() : { showFloorGuides: true };
      const initLevel = CONFIG.getLevel(Storage.getSelectedLevel());
      this.setActiveBoss(initLevel.bossId || 'chef');
      this.sceneManager.setLightingMode(initMode);
      this.attacks.setLightingMode(initMode);
      if (this.attacks.setShowFloorGuides) this.attacks.setShowFloorGuides(initSettings.showFloorGuides);
      this.sceneManager.applyLevelTheme(initLevel);
      this.player.reset(Storage.getEquippedSkin());
      this.chef.reset();

      UI.init({
        onStartLevel: (levelId, difficultyId) => this.startLevel(levelId, difficultyId),
        onResume: () => this.resume(),
        onPause: () => this.pause(),
        onRetry: () => this.retry(),
        onReturnMenu: () => this.returnToMenu(),
        onTriggerSkill: (skillId) => this.triggerSkill(skillId),
        onEquipSkin: (skinId) => this.equipSkin(skinId),
        onToggleMute: () => this.toggleMute(),
        onToggleLighting: () => this.toggleLighting(),
        onSettingsChange: (s) => {
          if (this.attacks && this.attacks.setShowFloorGuides && s) {
            this.attacks.setShowFloorGuides(s.showFloorGuides);
          }
        },
        onTouchMove: (dir) => {
          this.touchDir = dir;
        },
        onTouchJump: () => {
          this.touchJumpQueued = true;
        }
      });

      UI.refreshMeta();
      UI.showScreen('menu');

      this.bindEvents(canvas);
      this.lastFrameTime = performance.now();
      this.rafId = requestAnimationFrame((ts) => this.loop(ts));
    },

    bindEvents: function (canvas) {
      const unlockAudio = () => {
        if (Audio) Audio.unlock();
      };
      window.addEventListener('pointerdown', unlockAudio, { once: true, passive: true });
      window.addEventListener('keydown', unlockAudio, { once: true, passive: true });

      window.addEventListener('blur', () => {
        this.keys = Object.create(null);
        this.touchDir = 0;
        this.pointerDragging = false;
      });

      window.addEventListener('resize', () => {
        if (this.sceneManager) this.sceneManager.resize();
      });

      window.addEventListener('keydown', (e) => {
        const code = e.code;
        if (['ArrowLeft', 'ArrowRight', 'Space', 'ArrowUp'].indexOf(code) !== -1 && this.state === 'playing') {
          e.preventDefault();
        }
        this.keys[code] = true;

        if (code === 'Escape' || code === 'KeyP') {
          if (this.state === 'playing') {
            this.pause();
          } else if (this.state === 'paused') {
            this.resume();
          }
          return;
        }

        if (this.state !== 'playing') return;

        if (code === 'KeyQ') this.triggerSkill('time_slow');
        else if (code === 'KeyE') this.triggerSkill('teleport');
        else if (code === 'KeyR') this.triggerSkill('iron_shield');
        else if (code === 'KeyF') this.triggerSkill('tofu_regen');
      });

      window.addEventListener('keyup', (e) => {
        this.keys[e.code] = false;
      });

      // Pointer drag movement directly on the 3D board for smooth mouse/touch control
      if (canvas) {
        canvas.addEventListener('pointerdown', (e) => {
          if (this.state !== 'playing') return;
          this.pointerDragging = true;
          this.pointerStartX = e.clientX;
          this.playerDragStartX = this.player.getBounds().x;
        });

        window.addEventListener('pointermove', (e) => {
          if (!this.pointerDragging || this.state !== 'playing') return;
          const dxPx = e.clientX - this.pointerStartX;
          const worldPerPx = (CONFIG.PLAYER_MAX_X * 2.2) / Math.max(320, window.innerWidth * 0.65);
          const targetX = Math.max(-CONFIG.PLAYER_MAX_X, Math.min(CONFIG.PLAYER_MAX_X, this.playerDragStartX + dxPx * worldPerPx));
          if (this.player && typeof this.player.posX === 'number') {
            this.player.posX = targetX;
          }
        });

        const endDrag = () => {
          this.pointerDragging = false;
        };
        window.addEventListener('pointerup', endDrag);
        window.addEventListener('pointercancel', endDrag);
      }
    },

    getMoveInput: function () {
      let dir = 0;
      if (this.keys['ArrowLeft'] || this.keys['KeyA']) dir -= 1;
      if (this.keys['ArrowRight'] || this.keys['KeyD']) dir += 1;
      if (this.touchDir !== 0) dir = this.touchDir;
      return Math.max(-1, Math.min(1, dir));
    },

    wantsJump: function () {
      const want = !!(this.keys['Space'] || this.keys['ArrowUp'] || this.keys['KeyW'] || this.touchJumpQueued);
      this.touchJumpQueued = false;
      return want;
    },

    setActiveBoss: function (bossId) {
      const targetId = bossId || 'chef';
      if (this.activeBossId === targetId && this.chef) {
        if (this.attacks) this.attacks.chef = this.chef;
        return;
      }

      const threeScene = this.sceneManager ? this.sceneManager.getScene() : null;
      if (!threeScene) return;

      // Cleanly hide ChefBoss or dispose previous AnimeBoss
      if (this.activeBossId === 'chef' && this.defaultChef && this.defaultChef.root) {
        this.defaultChef.root.visible = false;
      } else if (this.chef && this.chef !== this.defaultChef && typeof this.chef.dispose === 'function') {
        try {
          this.chef.dispose();
        } catch (e) {}
      }

      if (targetId === 'chef' || !window.TofuGame.AnimeBossFactory) {
        this.chef = this.defaultChef;
        if (this.chef && this.chef.root) this.chef.root.visible = true;
        this.activeBossId = 'chef';
      } else {
        const created = window.TofuGame.AnimeBossFactory.create(targetId, threeScene);
        if (created) {
          this.chef = created;
          this.activeBossId = targetId;
        } else {
          this.chef = this.defaultChef;
          if (this.chef && this.chef.root) this.chef.root.visible = true;
          this.activeBossId = 'chef';
        }
      }

      if (this.attacks) this.attacks.chef = this.chef;
      if (this.chef && typeof this.chef.reset === 'function') this.chef.reset();
    },

    startLevel: function (levelId, difficultyId) {
      if (Audio) Audio.unlock();
      const lvl = CONFIG.getLevel(levelId || Storage.getSelectedLevel());
      const diff = CONFIG.getDifficulty(difficultyId || Storage.getSelectedDifficulty());

      Storage.setSelectedLevel(lvl.id);
      Storage.setSelectedDifficulty(diff.id);

      this.currentLevel = lvl;
      this.currentDifficulty = diff;
      this.elapsed = 0;
      this.endSequenceTimer = 0;
      this.lastTimeSlowActive = false;
      this.keys = Object.create(null);
      this.touchDir = 0;
      this.touchJumpQueued = false;
      this.pointerDragging = false;
      this.lastFrameTime = performance.now();

      this.setActiveBoss(lvl.bossId || 'chef');
      this.sceneManager.applyLevelTheme(lvl);
      this.sceneManager.setSlowMoTint(false);
      this.sceneManager.setStormTint(false);

      this.chef.reset();
      this.player.reset(Storage.getEquippedSkin());
      this.skills.reset();
      this.attacks.reset();
      this.attacks.start(lvl, diff);

      this.state = 'playing';
      UI.closeModals();
      UI.showScreen('hud');
      this.pushHUD();
    },

    pause: function () {
      if (this.state !== 'playing') return;
      this.state = 'paused';
      this.touchDir = 0;
      this.pointerDragging = false;
      UI.showScreen('paused');
    },

    resume: function () {
      if (this.state !== 'paused') return;
      this.keys = Object.create(null);
      this.touchDir = 0;
      this.pointerDragging = false;
      this.state = 'playing';
      this.lastFrameTime = performance.now();
      UI.closeModals();
      UI.showScreen('hud');
    },

    retry: function () {
      const levelId = this.currentLevel ? this.currentLevel.id : Storage.getSelectedLevel();
      const diffId = this.currentDifficulty ? this.currentDifficulty.id : Storage.getSelectedDifficulty();
      this.startLevel(levelId, diffId);
    },

    returnToMenu: function () {
      this.state = 'menu';
      this.keys = Object.create(null);
      this.touchDir = 0;
      this.pointerDragging = false;
      this.lastFrameTime = performance.now();
      UI.closeModals();
      this.attacks.stop();
      this.attacks.reset();
      this.skills.reset();
      this.chef.reset();
      this.player.reset(Storage.getEquippedSkin());
      this.sceneManager.setSlowMoTint(false);
      this.sceneManager.setStormTint(false);
      const selLvl = CONFIG.getLevel(Storage.getSelectedLevel());
      this.setActiveBoss(selLvl.bossId || 'chef');
      this.sceneManager.applyLevelTheme(selLvl);
      UI.refreshMeta();
      UI.showScreen('menu');
    },

    equipSkin: function (skinId) {
      if (this.player) {
        this.player.applySkin(skinId);
      }
      UI.refreshMeta();
    },

    toggleMute: function () {
      if (Audio) {
        const muted = Audio.toggleMute();
        Storage.setMuted(muted);
      } else {
        Storage.setMuted(!Storage.isMuted());
      }
      UI.refreshMeta();
    },

    toggleLighting: function () {
      const current = Storage.getLightingMode ? Storage.getLightingMode() : 'night';
      const next = current === 'night' ? 'day' : 'night';
      if (Storage.setLightingMode) Storage.setLightingMode(next);
      if (this.sceneManager && this.sceneManager.setLightingMode) {
        this.sceneManager.setLightingMode(next);
      }
      if (this.attacks && this.attacks.setLightingMode) {
        this.attacks.setLightingMode(next);
      }
      UI.refreshMeta();
      UI.toast(next === 'night' ? 'Đã chuyển sang Chế độ Ban Đêm 🌙' : 'Đã chuyển sang Chế độ Ban Ngày ☀️', 'info');
    },

    triggerSkill: function (skillId) {
      if (this.state !== 'playing') return;
      const ok = this.skills.tryActivate(skillId, {
        player: this.player,
        attacks: this.attacks,
        scene: this.sceneManager.getScene(),
        audio: Audio,
        onToast: (msg, type) => UI.toast(msg, type)
      });
      if (ok) {
        if (skillId === 'teleport') UI.flashScreen('teleport');
        else if (skillId === 'tofu_regen') UI.flashScreen('heal');
        else if (skillId === 'iron_shield') UI.flashScreen('shield');
        this.pushHUD();
      }
    },

    handlePlayerHit: function (amount, slashX, slashAngle) {
      if (this.state !== 'playing') return;
      if (this.player.isInvulnerable()) return;

      // Shield intercepts the hit first
      if (this.skills.consumeShieldHit(this.player)) {
        if (this.player.playShieldBlockEffect) this.player.playShieldBlockEffect();
        if (Audio) Audio.playShieldBlock();
        this.sceneManager.shake(0.18, 0.16);
        UI.flashScreen('shield');
        UI.toast('Khiên Đậu Hũ Thép đã chặn nhát chém! 🛡️', 'info');
        this.player.setInvulnerable(0.35);
        this.pushHUD();
        return;
      }

      const dmgMult = this.currentDifficulty ? this.currentDifficulty.damageMult : 1.0;
      const finalDamage = Math.max(8, Math.round(amount * dmgMult));

      this.player.takeSliceDamage(finalDamage, slashX, slashAngle);
      if (Audio) Audio.playSliceHit();
      this.sceneManager.shake(0.34, 0.28);
      UI.flashScreen('hit');

      if (this.player.getIntegrity() <= 0) {
        this.triggerGameOver();
      }
      this.pushHUD();
    },

    triggerVictory: function () {
      this.state = 'victory';
      this.attacks.stop();
      this.chef.setStormMode(false);
      this.chef.setDefeated(true);
      this.sceneManager.setSlowMoTint(false);
      this.sceneManager.setStormTint(false);
      if (Audio) Audio.playVictory();

      const integrityPct = Math.round(this.player.getIntegrity());
      const stars = integrityPct >= 80 ? 3 : integrityPct >= 45 ? 2 : 1;

      const baseCoins = Math.round(this.currentLevel.rewardCoins * this.currentDifficulty.rewardMult);
      const starBonus = stars === 3 ? Math.round(baseCoins * 0.45) : stars === 2 ? Math.round(baseCoins * 0.2) : 0;
      const comboBonus = Math.min(120, this.attacks.getCombo() * 3);
      const bonusCoins = starBonus + comboBonus;
      const coinsEarned = baseCoins + bonusCoins;
      const ticketsEarned = this.currentLevel.rewardTickets + (this.currentDifficulty.id === 'master' ? 1 : 0);

      Storage.addCoins(coinsEarned);
      Storage.addTickets(ticketsEarned);
      Storage.recordLevelClear(this.currentLevel.id, stars, integrityPct);

      const hasNext = this.currentLevel.id < CONFIG.LEVELS.length;

      UI.refreshMeta();
      UI.showVictory({
        level: this.currentLevel,
        difficulty: this.currentDifficulty,
        stars: stars,
        integrityPct: integrityPct,
        coinsEarned: coinsEarned,
        baseCoins: baseCoins,
        bonusCoins: bonusCoins,
        ticketsEarned: ticketsEarned,
        hasNext: hasNext
      });
    },

    triggerGameOver: function () {
      this.state = 'gameover';
      this.attacks.stop();
      this.sceneManager.setSlowMoTint(false);
      this.sceneManager.setStormTint(false);
      if (Audio) Audio.playGameOver();

      UI.refreshMeta();
      UI.showGameOver({
        level: this.currentLevel,
        elapsed: this.elapsed,
        duration: this.currentLevel.duration
      });
    },

    pushHUD: function () {
      if (!this.currentLevel) return;
      UI.updateHUD({
        integrity: this.player.getIntegrity(),
        elapsed: this.elapsed,
        duration: this.currentLevel.duration,
        combo: this.attacks.getCombo(),
        skills: this.skills.getStates(),
        levelName: this.currentLevel.name,
        shieldCharges: this.skills.getShieldCharges(),
        timeSlowActive: this.skills.getTimeSlowActive()
      });
    },

    loop: function (ts) {
      const rawDt = (ts - this.lastFrameTime) / 1000;
      this.lastFrameTime = ts;
      const dt = Math.min(0.05, Math.max(0.001, rawDt || 0.016));

      if (this.state === 'playing') {
        const skillResult = this.skills.update(dt);
        const timeScale = skillResult && skillResult.timeScale ? skillResult.timeScale : 1.0;

        const slowNow = this.skills.getTimeSlowActive();
        if (slowNow !== this.lastTimeSlowActive) {
          this.lastTimeSlowActive = slowNow;
          this.sceneManager.setSlowMoTint(slowNow);
        }

        // Advance level timer slightly slowed during Time Slow so it feels truly heroic
        this.elapsed += dt * (slowNow ? 0.65 : 1.0);

        const moveDir = this.getMoveInput();
        const jumpNow = this.wantsJump();
        if (jumpNow && Audio && this.player.grounded) {
          Audio.playJump();
        }
        this.player.update(dt, moveDir, jumpNow);

        this.attacks.update(dt, timeScale, this.elapsed, this.player);
        this.chef.update(dt, timeScale);
        this.sceneManager.update(dt, timeScale);

        if (this.elapsed >= this.currentLevel.duration) {
          this.triggerVictory();
        } else {
          this.pushHUD();
        }
      } else {
        // Gentle idle showcase animation in menu / paused / end screens
        const idleDt = this.state === 'paused' ? 0 : dt;
        if (this.player) this.player.update(idleDt, 0, false);
        if (this.chef) this.chef.update(idleDt, 1.0);
        if (this.sceneManager) this.sceneManager.update(idleDt, 1.0);
      }

      const renderer = this.sceneManager.getRenderer();
      const scene = this.sceneManager.getScene();
      const camera = this.sceneManager.getCamera();
      renderer.render(scene, camera);

      this.rafId = requestAnimationFrame((nextTs) => this.loop(nextTs));
    }
  };

  window.TofuGame.Game = Game;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => Game.init());
  } else {
    Game.init();
  }
})();
