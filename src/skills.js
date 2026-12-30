(function () {
  window.TofuGame = window.TofuGame || {};

  const CONFIG = window.TofuGame.CONFIG;

  function disposeMesh(mesh) {
    if (!mesh) return;
    try {
      if (mesh.geometry) mesh.geometry.dispose();
    } catch (e) {}
    try {
      if (mesh.material) {
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach(m => m && m.dispose());
        } else {
          mesh.material.dispose();
        }
      }
    } catch (e) {}
  }

  class SkillManager {
    constructor() {
      this.states = {};
      this.shieldCharges = 0;
      this.timeSlowFactor = 1.0;
      this.lastPlayer = null;
      this.effects = [];
      this.reset();
    }

    _getSkillLevel(skillId) {
      const storage = window.TofuGame && window.TofuGame.Storage;
      if (storage && typeof storage.getSkillLevel === 'function') {
        const lv = Number(storage.getSkillLevel(skillId));
        return isNaN(lv) ? 0 : Math.max(0, lv);
      }
      return 0;
    }

    _getSkillStats(skillId, level) {
      if (level <= 0) return null;
      if (typeof CONFIG.getSkillStats === 'function') {
        return CONFIG.getSkillStats(skillId, level);
      }
      return { level: level, cooldown: 12, duration: 3 };
    }

    reset() {
      this._clearEffects();
      this.states = {};
      const skills = CONFIG.SKILLS || [];
      for (let i = 0; i < skills.length; i++) {
        const s = skills[i];
        const lv = this._getSkillLevel(s.id);
        const stats = this._getSkillStats(s.id, lv);
        this.states[s.id] = {
          id: s.id,
          key: s.key,
          cooldown: 0,
          maxCooldown: stats ? stats.cooldown : s.baseCooldown,
          active: false,
          activeRemaining: 0
        };
      }
      this.shieldCharges = 0;
      this.timeSlowFactor = 1.0;
      if (this.lastPlayer && typeof this.lastPlayer.setShieldVisual === 'function') {
        try {
          this.lastPlayer.setShieldVisual(0);
        } catch (e) {}
      }
      this.lastPlayer = null;
    }

    _clearEffects() {
      for (let i = 0; i < this.effects.length; i++) {
        const fx = this.effects[i];
        if (fx.scene && fx.mesh) {
          fx.scene.remove(fx.mesh);
        }
        disposeMesh(fx.mesh);
      }
      this.effects.length = 0;
    }

    _spawnRingEffect(scene, x, y, z, color, startScale, endScale, duration) {
      if (!scene || typeof THREE === 'undefined') return;
      const geo = new THREE.RingGeometry(0.32, 0.5, 24);
      const mat = new THREE.MeshBasicMaterial({
        color: color,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x, Math.max(0.05, y + 0.06), z);
      mesh.scale.setScalar(startScale);
      scene.add(mesh);
      this.effects.push({
        scene,
        mesh,
        mat,
        age: 0,
        duration: duration || 0.4,
        startScale: startScale || 0.5,
        endScale: endScale || 2.1
      });
    }

    _toast(context, message) {
      if (context && typeof context.onToast === 'function') {
        try {
          context.onToast(message);
        } catch (e) {}
      }
    }

    _getPlayerX(player) {
      if (!player) return 0;
      if (typeof player.x === 'number') return player.x;
      if (typeof player.getBounds === 'function') {
        const b = player.getBounds();
        if (b && typeof b.x === 'number') return b.x;
      }
      return 0;
    }

    _getPlayerZ(player) {
      if (!player) return CONFIG.PLAYER_Z;
      if (typeof player.z === 'number') return player.z;
      if (typeof player.getBounds === 'function') {
        const b = player.getBounds();
        if (b && typeof b.z === 'number') return b.z;
      }
      return CONFIG.PLAYER_Z;
    }

    update(dt) {
      const delta = Math.max(0, dt || 0);
      let timeScale = 1.0;

      const skills = CONFIG.SKILLS || [];
      for (let i = 0; i < skills.length; i++) {
        const id = skills[i].id;
        const st = this.states[id];
        if (!st) continue;

        if (st.cooldown > 0) {
          st.cooldown = Math.max(0, st.cooldown - delta);
        }

        if (st.active) {
          st.activeRemaining = Math.max(0, st.activeRemaining - delta);
          if (id === 'time_slow' && st.activeRemaining > 0) {
            timeScale = this.timeSlowFactor;
          }
          if (st.activeRemaining <= 0) {
            st.active = false;
            st.activeRemaining = 0;
            if (id === 'time_slow') {
              this.timeSlowFactor = 1.0;
            }
            if (id === 'iron_shield') {
              this.shieldCharges = 0;
              if (this.lastPlayer && typeof this.lastPlayer.setShieldVisual === 'function') {
                try {
                  this.lastPlayer.setShieldVisual(0);
                } catch (e) {}
              }
            }
          }
        }
      }

      // Update lightweight visual ring bursts
      for (let i = this.effects.length - 1; i >= 0; i--) {
        const fx = this.effects[i];
        fx.age += delta;
        const p = Math.min(1, fx.age / fx.duration);
        const s = fx.startScale + (fx.endScale - fx.startScale) * p;
        fx.mesh.scale.setScalar(s);
        fx.mat.opacity = Math.max(0, 0.9 * (1 - p));
        if (fx.age >= fx.duration) {
          if (fx.scene && fx.mesh) fx.scene.remove(fx.mesh);
          disposeMesh(fx.mesh);
          this.effects.splice(i, 1);
        }
      }

      return { timeScale };
    }

    tryActivate(skillId, context) {
      const ctx = context || {};
      const player = ctx.player || null;
      const attacks = ctx.attacks || null;
      const scene = ctx.scene || null;
      const audio = ctx.audio || (window.TofuGame && window.TofuGame.Audio) || null;
      const skillDef = CONFIG.getSkill(skillId);

      if (!skillDef || skillDef.id !== skillId) return false;

      if (player) this.lastPlayer = player;

      const level = this._getSkillLevel(skillId);
      if (level <= 0) {
        this._toast(ctx, `Kỹ năng "${skillDef.name}" chưa mở khóa!`);
        return false;
      }

      const st = this.states[skillId];
      if (!st) return false;

      if (st.cooldown > 0.01) {
        this._toast(ctx, `${skillDef.shortName} hồi sau ${Math.ceil(st.cooldown)}s`);
        return false;
      }

      const stats = this._getSkillStats(skillId, level);
      st.maxCooldown = stats.cooldown;

      if (skillId === 'time_slow') {
        this.timeSlowFactor = stats.slowFactor || 0.38;
        st.active = true;
        st.activeRemaining = stats.duration || 3.5;
        st.cooldown = stats.cooldown;
        if (audio && typeof audio.playTimeSlow === 'function') audio.playTimeSlow();
        this._spawnRingEffect(scene, this._getPlayerX(player), 0.02, this._getPlayerZ(player), 0x3b82f6, 0.5, 4.2, 0.55);
        this._toast(ctx, `⏳ Làm Chậm Thời Gian (${st.activeRemaining.toFixed(1)}s)`);
        return true;
      }

      if (skillId === 'teleport') {
        const curX = this._getPlayerX(player);
        const curZ = this._getPlayerZ(player);
        const safeX = attacks && typeof attacks.getSafestX === 'function'
          ? attacks.getSafestX(curX)
          : (curX > 0 ? -CONFIG.PLAYER_MAX_X * 0.7 : CONFIG.PLAYER_MAX_X * 0.7);

        this._spawnRingEffect(scene, curX, 0.02, curZ, 0x8b5cf6, 0.35, 1.85, 0.36);
        if (player) {
          if (typeof player.teleportTo === 'function') {
            player.teleportTo(safeX);
          } else if (typeof player.x === 'number') {
            player.x = safeX;
          }
          if (typeof player.setInvulnerable === 'function') {
            player.setInvulnerable(stats.duration || 0.45);
          }
        }
        this._spawnRingEffect(scene, safeX, 0.02, curZ, 0xc4b5fd, 1.6, 0.4, 0.36);

        st.active = true;
        st.activeRemaining = stats.duration || 0.45;
        st.cooldown = stats.cooldown;
        if (audio && typeof audio.playTeleport === 'function') audio.playTeleport();
        this._toast(ctx, '⚡ Dịch Chuyển Tức Thời!');
        return true;
      }

      if (skillId === 'iron_shield') {
        const charges = stats.charges || 1;
        this.shieldCharges = charges;
        st.active = true;
        st.activeRemaining = stats.duration || 6.0;
        st.cooldown = stats.cooldown;
        if (player && typeof player.setShieldVisual === 'function') {
          player.setShieldVisual(charges);
        }
        this._spawnRingEffect(scene, this._getPlayerX(player), 0.02, this._getPlayerZ(player), 0x06b6d4, 0.45, 2.0, 0.4);
        if (audio && typeof audio.playShieldBlock === 'function') audio.playShieldBlock();
        this._toast(ctx, `🛡️ Khiên Thép (${charges} lần chặn)`);
        return true;
      }

      if (skillId === 'tofu_regen') {
        if (
          player &&
          typeof player.hp === 'number' &&
          typeof player.maxHp === 'number' &&
          player.hp >= player.maxHp
        ) {
          this._toast(ctx, 'Đậu hũ đang nguyên vẹn 100%!');
          return false;
        }
        const healAmt = stats.heal || 22;
        if (player && typeof player.heal === 'function') {
          player.heal(healAmt);
        }
        this._spawnRingEffect(scene, this._getPlayerX(player), 0.02, this._getPlayerZ(player), 0x22c55e, 0.35, 2.3, 0.48);
        st.active = false;
        st.activeRemaining = 0;
        st.cooldown = stats.cooldown;
        if (audio && typeof audio.playRegen === 'function') audio.playRegen();
        this._toast(ctx, `💚 Hồi phục +${healAmt} nguyên vẹn!`);
        return true;
      }

      return false;
    }

    consumeShieldHit(optionalPlayer) {
      const targetPlayer = optionalPlayer || this.lastPlayer;
      const st = this.states['iron_shield'];
      if (!st || !st.active || this.shieldCharges <= 0) {
        return false;
      }
      this.shieldCharges = Math.max(0, this.shieldCharges - 1);
      if (this.shieldCharges === 0) {
        st.active = false;
        st.activeRemaining = 0;
      }
      if (targetPlayer && typeof targetPlayer.setShieldVisual === 'function') {
        try {
          targetPlayer.setShieldVisual(this.shieldCharges);
        } catch (e) {}
      }
      return true;
    }

    getShieldCharges() {
      return this.shieldCharges;
    }

    getTimeSlowActive() {
      const st = this.states['time_slow'];
      return Boolean(st && st.active && st.activeRemaining > 0);
    }

    getStates() {
      const skills = CONFIG.SKILLS || [];
      return skills.map(s => {
        const lv = this._getSkillLevel(s.id);
        const unlocked = lv > 0;
        const st = this.states[s.id] || {
          id: s.id,
          key: s.key,
          cooldown: 0,
          maxCooldown: s.baseCooldown,
          active: false,
          activeRemaining: 0
        };
        const stats = this._getSkillStats(s.id, lv);
        const maxCd = stats ? stats.cooldown : st.maxCooldown;
        const ready = unlocked && st.cooldown <= 0.01;
        return {
          id: s.id,
          key: s.key,
          level: lv,
          unlocked: unlocked,
          cooldown: Number(st.cooldown.toFixed(2)),
          maxCooldown: maxCd,
          active: Boolean(st.active),
          activeRemaining: Number(st.activeRemaining.toFixed(2)),
          ready: ready,
          shieldCharges: s.id === 'iron_shield' ? this.shieldCharges : 0
        };
      });
    }
  }

  window.TofuGame.SkillManager = SkillManager;
})();
